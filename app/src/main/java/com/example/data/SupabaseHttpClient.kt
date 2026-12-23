package com.example.data

import com.google.firebase.Timestamp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

data class SupabaseHttpResponse(
    val statusCode: Int,
    val body: String
) {
    val isSuccessful: Boolean get() = statusCode in 200..299

    fun asJsonObject(): JSONObject =
        runCatching { JSONObject(body.ifBlank { "{}" }) }.getOrDefault(JSONObject())

    fun asJsonArray(): JSONArray =
        runCatching { JSONArray(body.ifBlank { "[]" }) }.getOrDefault(JSONArray())

    fun errorMessage(fallback: String = "Request failed ($statusCode)"): String {
        val obj = asJsonObject()
        val msg = obj.optString("message").ifBlank {
            obj.optString("error_description").ifBlank {
                obj.optString("msg").ifBlank {
                    obj.optString("error").ifBlank {
                        obj.optString("details")
                    }
                }
            }
        }
        return msg.ifBlank { fallback }
    }
}

/**
 * Lightweight zero-extra-dependency HTTP client for Supabase Auth, PostgREST, Postgres RPCs,
 * and Edge Functions using standard Android HttpURLConnection + org.json.
 */
object SupabaseHttpClient {
    private const val CONNECT_TIMEOUT_MS = 12_000
    private const val READ_TIMEOUT_MS = 18_000

    fun urlEncode(value: String): String =
        URLEncoder.encode(value, Charsets.UTF_8.name())

    fun newRequestId(prefix: String = "req"): String =
        "${prefix}_${UUID.randomUUID()}"

    fun parseIsoToTimestamp(iso: String?): Timestamp? {
        if (iso.isNullOrBlank()) return null
        val ms = parseIsoToMillis(iso) ?: return null
        return Timestamp(Date(ms))
    }

    fun parseIsoToMillis(iso: String?): Long? {
        if (iso.isNullOrBlank()) return null
        val cleaned = iso.trim()
            .replace(" ", "T")
            .replace(Regex("\\+00:00$"), "Z")
            .replace(Regex("\\+00$"), "Z")
        // Normalize fractional seconds to 3 digits for SimpleDateFormat on all API levels (API 24+)
        val normalized = cleaned.replace(Regex("\\.(\\d{1,9})(?=Z|[+-]\\d{2}:?\\d{2}|$)")) { m ->
            val frac = m.groupValues[1].padEnd(3, '0').take(3)
            ".$frac"
        }
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
            "yyyy-MM-dd'T'HH:mm:ssXXX"
        )
        for (pattern in patterns) {
            val sdf = SimpleDateFormat(pattern, Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
                isLenient = false
            }
            val parsed = runCatching { sdf.parse(normalized)?.time }.getOrNull()
            if (parsed != null) return parsed
        }
        return null
    }

    fun nowIsoUtc(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }
        return sdf.format(Date())
    }

    suspend fun request(
        method: String,
        fullUrl: String,
        bodyJson: String? = null,
        accessToken: String? = null,
        extraHeaders: Map<String, String> = emptyMap(),
        retryOnAuth401: Boolean = true
    ): SupabaseHttpResponse = withContext(Dispatchers.IO) {
        if (!SupabaseConfig.isConfigured()) {
            return@withContext SupabaseHttpResponse(
                503,
                JSONObject().put("message", "Supabase anon key is not configured yet.").toString()
            )
        }

        val tokenToUse = accessToken ?: SupabaseAuthManager.getValidAccessToken()
        val first = executeRaw(method, fullUrl, bodyJson, tokenToUse, extraHeaders)

        if (first.statusCode == 401 && retryOnAuth401 && accessToken == null) {
            val refreshed = SupabaseAuthManager.forceRefreshToken()
            if (!refreshed.isNullOrBlank() && refreshed != tokenToUse) {
                return@withContext executeRaw(method, fullUrl, bodyJson, refreshed, extraHeaders)
            }
        }
        first
    }

    private fun executeRaw(
        method: String,
        fullUrl: String,
        bodyJson: String?,
        bearerToken: String?,
        extraHeaders: Map<String, String>
    ): SupabaseHttpResponse {
        var conn: HttpURLConnection? = null
        return try {
            val effectiveMethod = if (method == "PATCH") "POST" else method
            conn = (URL(fullUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = effectiveMethod
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doInput = true
                setRequestProperty("apikey", SupabaseConfig.anonKey)
                setRequestProperty("Accept", "application/json")
                if (!bearerToken.isNullOrBlank()) {
                    setRequestProperty("Authorization", "Bearer $bearerToken")
                } else {
                    setRequestProperty("Authorization", "Bearer ${SupabaseConfig.anonKey}")
                }
                if (method == "PATCH") {
                    setRequestProperty("X-HTTP-Method-Override", "PATCH")
                }
                extraHeaders.forEach { (k, v) -> setRequestProperty(k, v) }
                if (bodyJson != null) {
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    doOutput = true
                }
            }
            if (bodyJson != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(bodyJson) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
            val text = stream?.let { s ->
                BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { it.readText() }
            }.orEmpty()
            SupabaseHttpResponse(code, text)
        } catch (e: Exception) {
            SupabaseHttpResponse(
                0,
                JSONObject().put("message", e.message ?: "Network error").toString()
            )
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun getRest(
        table: String,
        queryParams: String = "",
        publicAnonOnly: Boolean = false
    ): SupabaseHttpResponse {
        val qs = if (queryParams.isNotBlank()) "?$queryParams" else ""
        return request(
            method = "GET",
            fullUrl = SupabaseConfig.restUrl("$table$qs"),
            accessToken = if (publicAnonOnly) SupabaseConfig.anonKey else null
        )
    }

    suspend fun postRest(
        table: String,
        payload: JSONObject,
        prefer: String = "return=representation",
        queryParams: String = ""
    ): SupabaseHttpResponse {
        val qs = if (queryParams.isNotBlank()) "?$queryParams" else ""
        return request(
            method = "POST",
            fullUrl = SupabaseConfig.restUrl("$table$qs"),
            bodyJson = payload.toString(),
            extraHeaders = mapOf("Prefer" to prefer)
        )
    }

    suspend fun patchRest(
        table: String,
        queryParams: String,
        payload: JSONObject,
        prefer: String = "return=minimal"
    ): SupabaseHttpResponse {
        val qs = if (queryParams.isNotBlank()) "?$queryParams" else ""
        return request(
            method = "PATCH",
            fullUrl = SupabaseConfig.restUrl("$table$qs"),
            bodyJson = payload.toString(),
            extraHeaders = mapOf("Prefer" to prefer)
        )
    }

    suspend fun deleteRest(
        table: String,
        queryParams: String
    ): SupabaseHttpResponse {
        val qs = if (queryParams.isNotBlank()) "?$queryParams" else ""
        return request(
            method = "DELETE",
            fullUrl = SupabaseConfig.restUrl("$table$qs"),
            extraHeaders = mapOf("Prefer" to "return=minimal")
        )
    }

    suspend fun rpc(
        functionName: String,
        params: JSONObject = JSONObject()
    ): SupabaseHttpResponse = request(
        method = "POST",
        fullUrl = SupabaseConfig.rpcUrl(functionName),
        bodyJson = params.toString()
    )

    suspend fun invokeEdgeFunction(
        functionName: String,
        body: JSONObject
    ): SupabaseHttpResponse = request(
        method = "POST",
        fullUrl = SupabaseConfig.functionsUrl(functionName),
        bodyJson = body.toString()
    )

    /**
     * Uploads a compressed `data:image/...;base64,...` image to a Supabase Storage bucket
     * under `<folder>/<timestamp>_<uuid>.<ext>` and returns its public HTTPS URL.
     * Falls back cleanly to the original DataURL if storage is unreachable or not configured.
     */
    suspend fun uploadStorageDataUrl(
        bucket: String,
        folder: String,
        dataUrlOrUrl: String?
    ): String? = withContext(Dispatchers.IO) {
        val raw = dataUrlOrUrl?.trim().orEmpty()
        if (raw.isEmpty()) return@withContext null
        if (raw.startsWith("https://") || raw.startsWith("http://")) return@withContext raw
        if (!raw.startsWith("data:image/") || !SupabaseConfig.isConfigured()) return@withContext raw

        val commaIdx = raw.indexOf(',')
        if (commaIdx <= 0) return@withContext raw
        val header = raw.substring(5, commaIdx)
        val mime = header.substringBefore(';').ifBlank { "image/jpeg" }
        val base64Body = raw.substring(commaIdx + 1)
        val bytes = runCatching {
            android.util.Base64.decode(base64Body, android.util.Base64.DEFAULT)
        }.getOrNull() ?: return@withContext raw
        if (bytes.isEmpty() || bytes.size > 5 * 1024 * 1024) return@withContext raw

        val ext = when {
            mime.contains("png", ignoreCase = true) -> "png"
            mime.contains("webp", ignoreCase = true) -> "webp"
            mime.contains("gif", ignoreCase = true) -> "gif"
            else -> "jpg"
        }
        val safeFolder = folder.replace(Regex("[^a-zA-Z0-9_-]"), "").ifBlank { "shared" }
        val objectPath = "$safeFolder/${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(8)}.$ext"
        val bearer = SupabaseAuthManager.getValidAccessToken() ?: SupabaseConfig.anonKey

        var conn: HttpURLConnection? = null
        try {
            conn = (URL(SupabaseConfig.storageObjectUrl(bucket, objectPath)).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                doInput = true
                doOutput = true
                setRequestProperty("apikey", SupabaseConfig.anonKey)
                setRequestProperty("Authorization", "Bearer $bearer")
                setRequestProperty("Content-Type", mime)
                setRequestProperty("x-upsert", "false")
            }
            conn.outputStream.use { it.write(bytes) }
            val code = conn.responseCode
            if (code in 200..299) {
                SupabaseConfig.storagePublicUrl(bucket, objectPath)
            } else {
                raw
            }
        } catch (_: Exception) {
            raw
        } finally {
            conn?.disconnect()
        }
    }
}

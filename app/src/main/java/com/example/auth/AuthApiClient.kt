package com.example.auth

import com.example.localization.AuthSuiteCopy
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Real HTTP client targeting the deployed Cloud Function `authApi`.
 * Set AUTH_API_BASE_URL after deploying `/functions` with live SMTP secrets.
 * Never simulates or fakes OTP delivery.
 */
object AuthApiClient {
    const val AUTH_API_BASE_URL: String = ""

    data class ApiResult(
        val ok: Boolean,
        val statusCode: Int,
        val errorCode: String = "",
        val retryAfterSeconds: Int = 0,
        val json: JSONObject = JSONObject()
    )

    private fun isValidHttpsEndpoint(base: String): Boolean {
        return base.startsWith("https://") && !base.contains(" ")
    }

    private suspend fun postJson(path: String, body: JSONObject): ApiResult = withContext(Dispatchers.IO) {
        val base = AUTH_API_BASE_URL.trim().trimEnd('/')
        if (base.isBlank() || !isValidHttpsEndpoint(base)) {
            return@withContext ApiResult(
                ok = false,
                statusCode = 503,
                errorCode = "EMAIL_SERVICE_NOT_CONFIGURED"
            )
        }
        var conn: HttpURLConnection? = null
        try {
            val url = URL("$base$path")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 20_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Accept", "application/json")
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(body.toString())
                writer.flush()
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val rawText = stream?.bufferedReader(Charsets.UTF_8)?.use(BufferedReader::readText).orEmpty()
            val parsed = runCatching {
                if (rawText.isNotBlank()) JSONObject(rawText) else JSONObject()
            }.getOrDefault(JSONObject())
            ApiResult(
                ok = code in 200..299 && parsed.optBoolean("ok", true),
                statusCode = code,
                errorCode = parsed.optString("error", ""),
                retryAfterSeconds = parsed.optInt("retryAfter", parsed.optInt("retryAfterSeconds", 0)),
                json = parsed
            )
        } catch (_: Exception) {
            ApiResult(
                ok = false,
                statusCode = 0,
                errorCode = "NETWORK_ERROR"
            )
        } finally {
            conn?.disconnect()
        }
    }

    suspend fun resolveUsername(username: String): ApiResult =
        postJson(
            "/auth/resolve-username",
            JSONObject().put("username", username.trim().lowercase())
        )

    suspend fun registerRequestOtp(
        fullName: String,
        username: String,
        email: String,
        dateOfBirth: String,
        password: String,
        promoCode: String,
        language: String
    ): ApiResult = postJson(
        "/auth/register/request-otp",
        JSONObject()
            .put("fullName", fullName.trim())
            .put("username", username.trim().lowercase())
            .put("email", email.trim().lowercase())
            .put("dateOfBirth", dateOfBirth.trim())
            .put("password", password)
            .put("promoCode", promoCode.trim().uppercase())
            .put("acceptedTerms", true)
            .put("language", language)
    )

    suspend fun registerVerifyOtp(email: String, otp: String, password: String): ApiResult = postJson(
        "/auth/register/verify-otp",
        JSONObject()
            .put("email", email.trim().lowercase())
            .put("otp", otp.trim())
            .put("password", password)
    )

    suspend fun resetRequestOtp(email: String, language: String): ApiResult = postJson(
        "/auth/reset/request-otp",
        JSONObject()
            .put("email", email.trim().lowercase())
            .put("language", language)
    )

    suspend fun resetVerifyOtp(email: String, otp: String): ApiResult = postJson(
        "/auth/reset/verify-otp",
        JSONObject()
            .put("email", email.trim().lowercase())
            .put("otp", otp.trim())
    )

    suspend fun resetConfirm(
        email: String,
        resetToken: String,
        newPassword: String
    ): ApiResult = postJson(
        "/auth/reset/confirm",
        JSONObject()
            .put("email", email.trim().lowercase())
            .put("resetToken", resetToken.trim())
            .put("newPassword", newPassword)
    )

    fun mapError(result: ApiResult, copy: AuthSuiteCopy): String = when (result.errorCode) {
        "EMAIL_SERVICE_NOT_CONFIGURED" -> copy.errEmailServiceNotReady
        "EMAIL_IN_USE", "EMAIL_ALREADY_IN_USE" -> copy.errEmailInUse
        "USERNAME_IN_USE", "USERNAME_ALREADY_IN_USE" -> copy.errUsernameInUse
        "UNDERAGE_18", "UNDER_18" -> copy.errUnder18
        "INVALID_DOB" -> copy.errDobRequired
        "INVALID_EMAIL" -> copy.errEmail
        "INVALID_USERNAME" -> copy.errUsername
        "INVALID_NAME", "INVALID_FULL_NAME" -> copy.errFullName
        "WEAK_PASSWORD" -> copy.errPasswordLen
        "TERMS_REQUIRED" -> copy.errTermsRequired
        "INVALID_OTP", "OTP_INVALID" -> copy.errOtpInvalid
        "OTP_EXPIRED", "INVALID_RESET_TOKEN", "INVALID_SESSION" -> copy.errOtpExpired
        "OTP_MAX_ATTEMPTS" -> copy.errOtpMaxAttempts
        "RESEND_COOLDOWN", "OTP_COOLDOWN" -> copy.errCooldown(result.retryAfterSeconds.coerceAtLeast(1))
        else -> copy.errServer
    }

    fun isAdultDob(dobIso: String): Boolean {
        val match = Regex("""^(\d{4})-(\d{2})-(\d{2})$""").matchEntire(dobIso.trim()) ?: return false
        val year = match.groupValues[1].toIntOrNull() ?: return false
        val month = match.groupValues[2].toIntOrNull() ?: return false
        val day = match.groupValues[3].toIntOrNull() ?: return false
        if (month !in 1..12 || day !in 1..31 || year < 1900) return false
        val cal = java.util.Calendar.getInstance()
        val nowY = cal.get(java.util.Calendar.YEAR)
        val nowM = cal.get(java.util.Calendar.MONTH) + 1
        val nowD = cal.get(java.util.Calendar.DAY_OF_MONTH)
        if (year > nowY) return false
        var age = nowY - year
        if (nowM < month || (nowM == month && nowD < day)) {
            age -= 1
        }
        return age >= 18
    }

    fun isValidEmail(email: String): Boolean {
        val t = email.trim()
        return t.length <= 120 && Regex("""^[^\s@]+@[^\s@]+\.[^\s@]{2,}$""").matches(t)
    }

    fun isValidUsername(username: String): Boolean {
        return Regex("""^[a-zA-Z0-9._-]{3,32}$""").matches(username.trim())
    }
}

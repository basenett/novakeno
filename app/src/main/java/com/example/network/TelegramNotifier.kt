package com.example.network

import android.util.Base64
import com.example.model.formatIqd
import java.io.BufferedReader
import java.io.DataOutputStream
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

object TelegramNotifier {
    suspend fun sendMessage(
        botToken: String,
        chatId: String,
        text: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val token = botToken.trim()
        val chat = chatId.trim()
        if (token.isEmpty() || chat.isEmpty()) {
            return@withContext Result.failure(IllegalArgumentException("Bot Token and Chat ID are required."))
        }
        var connection: HttpURLConnection? = null
        try {
            val encodedToken = URLEncoder.encode(token, "UTF-8")
            val endpoint = URL("https://api.telegram.org/bot$encodedToken/sendMessage")
            connection = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 10_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                setRequestProperty("Accept", "application/json")
            }

            val payload = JSONObject().apply {
                put("chat_id", chat)
                put("text", text)
                put("disable_web_page_preview", true)
            }

            OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(payload.toString())
                writer.flush()
            }

            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val body = stream?.let { input ->
                BufferedReader(InputStreamReader(input, Charsets.UTF_8)).use { it.readText() }
            }.orEmpty()

            val parsed = runCatching { JSONObject(body) }.getOrNull()
            if (code !in 200..299 || parsed?.optBoolean("ok", false) == false) {
                val desc = parsed?.optString("description")?.takeIf { it.isNotBlank() }
                    ?: "Telegram HTTP $code"
                return@withContext Result.failure(IllegalStateException(desc))
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            connection?.disconnect()
        }
    }

    suspend fun sendPhoto(
        botToken: String,
        chatId: String,
        caption: String,
        imageDataUrl: String
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val token = botToken.trim()
        val chat = chatId.trim()
        if (token.isEmpty() || chat.isEmpty()) {
            return@withContext Result.failure(IllegalArgumentException("Bot Token and Chat ID are required."))
        }
        val imageBytes = decodeDataUrlToBytes(imageDataUrl)
            ?: return@withContext Result.failure(IllegalArgumentException("Invalid proof image payload."))

        val boundary = "----NovaKenoTgBoundary${System.currentTimeMillis()}"
        var connection: HttpURLConnection? = null
        try {
            val encodedToken = URLEncoder.encode(token, "UTF-8")
            val endpoint = URL("https://api.telegram.org/bot$encodedToken/sendPhoto")
            connection = (endpoint.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15_000
                readTimeout = 15_000
                doOutput = true
                useCaches = false
                setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
                setRequestProperty("Accept", "application/json")
            }

            DataOutputStream(connection.outputStream).use { out ->
                fun writeField(name: String, value: String) {
                    out.writeBytes("--$boundary\r\n")
                    out.writeBytes("Content-Disposition: form-data; name=\"$name\"\r\n\r\n")
                    out.write(value.toByteArray(Charsets.UTF_8))
                    out.writeBytes("\r\n")
                }

                writeField("chat_id", chat)
                writeField("caption", caption.take(1020))

                out.writeBytes("--$boundary\r\n")
                out.writeBytes("Content-Disposition: form-data; name=\"photo\"; filename=\"novakeno-proof.jpg\"\r\n")
                out.writeBytes("Content-Type: image/jpeg\r\n\r\n")
                out.write(imageBytes)
                out.writeBytes("\r\n")
                out.writeBytes("--$boundary--\r\n")
                out.flush()
            }

            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val body = stream?.let { input ->
                BufferedReader(InputStreamReader(input, Charsets.UTF_8)).use { it.readText() }
            }.orEmpty()

            val parsed = runCatching { JSONObject(body) }.getOrNull()
            if (code !in 200..299 || parsed?.optBoolean("ok", false) == false) {
                val desc = parsed?.optString("description")?.takeIf { it.isNotBlank() }
                    ?: "Telegram Photo HTTP $code"
                return@withContext Result.failure(IllegalStateException(desc))
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            connection?.disconnect()
        }
    }

    fun decodeDataUrlToBytes(dataUrl: String?): ByteArray? {
        if (dataUrl.isNullOrBlank()) return null
        val commaIdx = dataUrl.indexOf(',')
        if (commaIdx < 0) return null
        val base64Part = dataUrl.substring(commaIdx + 1)
        return runCatching { Base64.decode(base64Part, Base64.DEFAULT) }
            .getOrNull()
            ?.takeIf { it.isNotEmpty() }
    }

    fun formatWalletAlert(
        type: String,
        amount: Long,
        method: String,
        userName: String,
        userEmail: String,
        accountNumber: String,
        note: String
    ): String {
        val isDeposit = type.equals("DEPOSIT", ignoreCase = true)
        val header = if (isDeposit) "🟢 NEW DEPOSIT REQUEST" else "🔵 NEW WITHDRAW REQUEST"
        val timeText = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
        return buildList {
            add(header)
            add("Platform: Android App")
            add("Amount: ${formatIqd(amount)}")
            add("Payment Method: $method")
            add("Player: ${userName.ifBlank { "Nova Player" }}")
            if (userEmail.isNotBlank()) add("Email: $userEmail")
            add("Account / Phone: $accountNumber")
            if (note.isNotBlank()) add("Note: $note")
            add("Time: $timeText")
        }.joinToString("\n")
    }
}

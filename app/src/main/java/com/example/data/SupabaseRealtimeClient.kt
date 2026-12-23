package com.example.data

import android.util.Base64
import android.util.Log
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.security.SecureRandom
import java.util.concurrent.atomic.AtomicInteger
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

data class RealtimeChangeEvent(
    val table: String,
    val eventType: String,
    val newRecord: JSONObject?,
    val oldRecord: JSONObject?
)

/**
 * Pure-Kotlin RFC 6455 TLS WebSocket client for Supabase Realtime (Phoenix Channels v1)
 * with zero extra Gradle dependencies.
 *
 * Used strictly for scoped subscriptions (own wallet row, active rounds, live config, own bets).
 */
object SupabaseRealtimeClient {
    private const val TAG = "SupabaseRealtime"
    private val refCounter = AtomicInteger(1)
    private val secureRandom = SecureRandom()

    fun subscribePostgresChanges(
        channelTopic: String,
        table: String,
        filter: String? = null,
        event: String = "*"
    ): Flow<RealtimeChangeEvent> = callbackFlow {
        if (!SupabaseConfig.isConfigured()) {
            close()
            return@callbackFlow
        }

        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val workerJob = scope.launch {
            var backoffMs = 2_000L
            while (isActive) {
                var socket: SSLSocket? = null
                var heartbeatJob: Job? = null
                try {
                    val host = SupabaseConfig.realtimeHost()
                    val apiKey = SupabaseHttpClient.urlEncode(SupabaseConfig.anonKey)
                    val path = "/realtime/v1/websocket?apikey=$apiKey&vsn=1.0.0"

                    val factory = SSLSocketFactory.getDefault() as SSLSocketFactory
                    socket = (factory.createSocket(host, 443) as SSLSocket).apply {
                        soTimeout = 45_000
                        startHandshake()
                    }
                    val input = BufferedInputStream(socket.inputStream)
                    val output = socket.outputStream

                    performHandshake(host, path, input, output)
                    backoffMs = 2_000L

                    val token = SupabaseAuthManager.getValidAccessToken() ?: SupabaseConfig.anonKey
                    val pgChange = JSONObject().apply {
                        put("event", event)
                        put("schema", "public")
                        put("table", table)
                        if (!filter.isNullOrBlank()) put("filter", filter)
                    }
                    val joinPayload = JSONObject().apply {
                        put("config", JSONObject().put("postgres_changes", JSONArray().put(pgChange)))
                        put("access_token", token)
                    }
                    val joinFrame = JSONObject().apply {
                        put("topic", "realtime:$channelTopic")
                        put("event", "phx_join")
                        put("payload", joinPayload)
                        put("ref", refCounter.getAndIncrement().toString())
                    }
                    sendTextFrame(output, joinFrame.toString())

                    heartbeatJob = launch {
                        while (isActive) {
                            delay(25_000L)
                            val hb = JSONObject().apply {
                                put("topic", "phoenix")
                                put("event", "heartbeat")
                                put("payload", JSONObject())
                                put("ref", refCounter.getAndIncrement().toString())
                            }
                            runCatching { sendTextFrame(output, hb.toString()) }
                                .onFailure { break }
                        }
                    }

                    while (isActive) {
                        val text = readNextTextFrame(input, output) ?: break
                        val msg = runCatching { JSONObject(text) }.getOrNull() ?: continue
                        val evName = msg.optString("event")
                        if (evName == "postgres_changes") {
                            val data = msg.optJSONObject("payload")?.optJSONObject("data") ?: continue
                            val recTable = data.optString("table", table)
                            val recType = data.optString("type", "")
                            val newObj = data.optJSONObject("record")
                            val oldObj = data.optJSONObject("old_record")
                            trySend(
                                RealtimeChangeEvent(
                                    table = recTable,
                                    eventType = recType,
                                    newRecord = newObj,
                                    oldRecord = oldObj
                                )
                            )
                        }
                    }
                } catch (ce: CancellationException) {
                    throw ce
                } catch (t: Throwable) {
                    Log.w(TAG, "Realtime ($table) reconnect in ${backoffMs}ms: ${t.message}")
                } finally {
                    heartbeatJob?.cancel()
                    runCatching { socket?.close() }
                }
                delay(backoffMs)
                backoffMs = (backoffMs * 2L).coerceAtMost(30_000L)
            }
        }

        awaitClose {
            workerJob.cancel()
        }
    }

    private fun performHandshake(host: String, path: String, input: InputStream, output: OutputStream) {
        val keyBytes = ByteArray(16)
        secureRandom.nextBytes(keyBytes)
        val wsKey = Base64.encodeToString(keyBytes, Base64.NO_WRAP)
        val req = buildString {
            append("GET $path HTTP/1.1\r\n")
            append("Host: $host\r\n")
            append("Upgrade: websocket\r\n")
            append("Connection: Upgrade\r\n")
            append("Sec-WebSocket-Key: $wsKey\r\n")
            append("Sec-WebSocket-Version: 13\r\n")
            append("\r\n")
        }
        output.write(req.toByteArray(Charsets.UTF_8))
        output.flush()

        val headerBuf = ByteArrayOutputStream()
        var matched = 0
        while (true) {
            val b = input.read()
            if (b < 0) throw IllegalStateException("WebSocket EOF during handshake")
            headerBuf.write(b)
            matched = when {
                (matched == 0 || matched == 2) && b == '\r'.code -> matched + 1
                (matched == 1 || matched == 3) && b == '\n'.code -> matched + 1
                else -> 0
            }
            if (matched == 4) break
            if (headerBuf.size() > 16_384) throw IllegalStateException("WebSocket header too large")
        }
        val statusLine = headerBuf.toString(Charsets.UTF_8.name()).lineSequence().firstOrNull().orEmpty()
        if (!statusLine.contains("101")) {
            throw IllegalStateException("WebSocket upgrade rejected: $statusLine")
        }
    }

    @Synchronized
    private fun sendTextFrame(output: OutputStream, text: String) {
        sendFrame(output, 0x1, text.toByteArray(Charsets.UTF_8))
    }

    @Synchronized
    private fun sendFrame(output: OutputStream, opcode: Int, payload: ByteArray) {
        val mask = ByteArray(4)
        secureRandom.nextBytes(mask)
        val header = ByteArrayOutputStream()
        header.write(0x80 or (opcode and 0x0F))
        val len = payload.size
        when {
            len <= 125 -> header.write(0x80 or len)
            len <= 65_535 -> {
                header.write(0x80 or 126)
                header.write((len shr 8) and 0xFF)
                header.write(len and 0xFF)
            }
            else -> {
                header.write(0x80 or 127)
                for (i in 7 downTo 0) {
                    header.write(((len.toLong() shr (i * 8)) and 0xFF).toInt())
                }
            }
        }
        header.write(mask)
        val masked = ByteArray(len)
        for (i in 0 until len) {
            masked[i] = (payload[i].toInt() xor mask[i % 4].toInt()).toByte()
        }
        output.write(header.toByteArray())
        output.write(masked)
        output.flush()
    }

    private fun readFully(input: InputStream, size: Int): ByteArray? {
        val buf = ByteArray(size)
        var offset = 0
        while (offset < size) {
            val n = input.read(buf, offset, size - offset)
            if (n < 0) return null
            offset += n
        }
        return buf
    }

    private fun readNextTextFrame(input: InputStream, output: OutputStream): String? {
        while (true) {
            val b0 = input.read()
            if (b0 < 0) return null
            val b1 = input.read()
            if (b1 < 0) return null

            val opcode = b0 and 0x0F
            val masked = (b1 and 0x80) != 0
            var payloadLen = (b1 and 0x7F).toLong()
            if (payloadLen == 126L) {
                val ext = readFully(input, 2) ?: return null
                payloadLen = (((ext[0].toInt() and 0xFF) shl 8) or (ext[1].toInt() and 0xFF)).toLong()
            } else if (payloadLen == 127L) {
                val ext = readFully(input, 8) ?: return null
                payloadLen = 0L
                for (i in 0 until 8) {
                    payloadLen = (payloadLen shl 8) or (ext[i].toLong() and 0xFF)
                }
            }
            if (payloadLen < 0 || payloadLen > 4 * 1024 * 1024) return null

            val maskKey = if (masked) readFully(input, 4) ?: return null else null
            val payload = readFully(input, payloadLen.toInt()) ?: return null
            if (maskKey != null) {
                for (i in payload.indices) {
                    payload[i] = (payload[i].toInt() xor maskKey[i % 4].toInt()).toByte()
                }
            }

            when (opcode) {
                0x1 -> return String(payload, Charsets.UTF_8)
                0x8 -> return null // Close frame
                0x9 -> runCatching { sendFrame(output, 0xA, payload) } // Ping -> Pong
                0xA -> { /* Pong */ }
                else -> { /* Continuation / binary ignored */ }
            }
        }
    }
}

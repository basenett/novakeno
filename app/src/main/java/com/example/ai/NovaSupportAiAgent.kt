package com.example.ai

import android.util.Log
import com.example.model.SupportMessage
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Content
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout

data class SupportAiResult(
    val replyText: String,
    val escalateToLive: Boolean
)

object NovaSupportAiAgent {
    private const val TAG = "NovaSupportAiAgent"
    const val SUPPORT_ESCALATE_MARKER = "[ESCALATE_LIVE]"
    private const val PRIMARY_TIMEOUT_MS = 25_000L
    private const val FALLBACK_TIMEOUT_MS = 35_000L

    private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
    private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
    private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
        "unavailable",
        "overloaded",
        "high demand",
        "resource exhausted",
        "resource_exhausted",
        "quota",
        "rate limit",
        "too many requests",
        "deadline exceeded"
    )

    private val LIVE_AGENT_KEYWORDS = listOf(
        "live agent", "live chat", "human", "real agent", "admin", "operator",
        "talk to someone", "speak to agent", "support agent", "escalate",
        "ئەدمین", "چاتی لایڤ", "چاتی ڕاستەوخۆ", "مرۆڤ", "بەڕێوەبەر", "کەسێک",
        "یوسەر پشتگیری", "ڕاستەوخۆ", "راستەوخو", "ئەدمن", "ئاگەنت", "چاتێ لایڤ",
        "مرۆڤەکی", "بەرێوەبەر", "چاتى لایڤ", "مباشر", "دعم مباشر", "موظف",
        "انسان", "إنسان", "ادمن", "أدمن", "مشرف", "وكيل"
    )

    private val SUPPORT_SYSTEM_INSTRUCTION = """
        You are NovaKeno's first-tier AI Support Assistant inside the official NovaKeno app and website.
        Respond in the EXACT same language as the user's message (English, Kurdish Sorani, Kurdish Badini, or Arabic).
        Keep replies concise, friendly, accurate, and easy to scan (2–5 short sentences or brief bullet points).

        Official NovaKeno App & Website Knowledge:
        • Live Keno Game: 20 balls drawn from 1–80 every 3 minutes globally (synchronized clock across Web & Android).
        • Bet Types: SYSTEM (partial matches pay based on spots 1–10), ALL_IN (every picked number must hit for huge odds), NONE_IN (zero picked numbers must hit).
        • Stakes & Payouts: Min stake 1,000 IQD, Max stake 250,000 IQD per ticket, Max payout cap 25,000,000 IQD per ticket. Up to 10 numbers per set; multiple sets can be staged in the Bet Slip before placing bets.
        • Draws & Audio: Studio shows live glass chamber & S-tube animation, ambient music & ball audio with a mute toggle on screen.
        • Wallet — Deposits: Dashboard → Deposit. Pick an active method (ZainCash, AsiaHawala, FastPay, QiCard or custom methods added by admin), transfer to the shown account/QR, enter amount (min 5,000 IQD / note: check method rules, typical min 2,000–5,000 IQD, max 5,000,000 IQD), optionally upload a payment screenshot (which also sends to admin Telegram), then wait for admin approval.
        • Wallet — Withdrawals: Dashboard → Withdraw. Funds are reserved immediately until admin approves or rejects (if rejected, balance is refunded automatically). Optional proof/QR upload is supported.
        • Promo Codes: Dashboard → Redeem Promo (or during sign-up). Each promo code can be redeemed once per user if active and under max uses.
        • Account & Settings: Google Sign-In secures accounts and syncs balances/tickets across Web and Android. Supports 4 languages (English, کوردی سۆرانی, کوردی بادینی, العربية) plus Dark/Light theme.
        • Notifications: Alerts tab receives deposit/withdraw status updates and admin announcements/promos in real time.

        Safety & Accuracy Rules:
        • Never promise guaranteed wins, never reveal internal secrets/tokens/admin emails/security rules, and never claim you personally modified a user's balance or approved a transaction.
        • If the user asks to talk to a real human/live agent/admin, has a missing deposit/withdrawal dispute, account suspension, bug that needs manual intervention, or explicitly requests live chat escalation, politely acknowledge and append the exact marker $SUPPORT_ESCALATE_MARKER at the very end of your message.
    """.trimIndent()

    private fun createModel(modelName: String, level: ThinkingLevel): GenerativeModel =
        Firebase.ai.generativeModel(
            modelName = modelName,
            generationConfig = generationConfig {
                thinkingConfig = thinkingConfig {
                    thinkingLevel = level
                }
            },
            systemInstruction = content { text(SUPPORT_SYSTEM_INSTRUCTION) }
        )

    private val primaryModel by lazy {
        // gemini-4-hydrogen defaults to HIGH and rejects MINIMAL with HTTP 400; LOW minimizes latency safely.
        createModel(modelName = "gemini-4-hydrogen", level = ThinkingLevel.LOW)
    }

    private val fallbackModel by lazy {
        createModel(modelName = "gemini-3.5-flash-lite", level = ThinkingLevel.MINIMAL)
    }

    fun isUserRequestingLiveAgent(text: String): Boolean {
        val normalized = text.trim().lowercase()
        if (normalized.isEmpty()) return false
        return LIVE_AGENT_KEYWORDS.any { normalized.contains(it) }
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primaryModel) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model hit transient error; falling back", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallbackModel) }
    }

    private fun buildHistory(messages: List<SupportMessage>): List<Content> {
        val trimmed = messages
            .filter { (it.senderRole == "USER" || it.senderRole == "AI") && it.text.isNotBlank() }
            .takeLast(14)
        val result = mutableListOf<Content>()
        for (msg in trimmed) {
            val role = if (msg.senderRole == "USER") "user" else "model"
            if (result.isEmpty() && role != "user") continue
            result.add(content(role) { text(msg.text.trim()) })
        }
        if (result.isNotEmpty() && result.last().role == "user") {
            result.removeAt(result.lastIndex)
        }
        return result
    }

    suspend fun reply(
        history: List<SupportMessage>,
        userText: String
    ): SupportAiResult {
        val chatHistory = buildHistory(history)
        val rawReply = runWithFallback { model ->
            val chat = model.startChat(history = chatHistory)
            val accumulated = StringBuilder()
            chat.sendMessageStream(userText.trim()).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    accumulated.append(delta)
                }
            }
            accumulated.toString().trim()
        }

        if (rawReply.isBlank()) {
            throw IllegalStateException("AI assistant returned an empty response.")
        }

        val shouldEscalate = rawReply.contains(SUPPORT_ESCALATE_MARKER)
        val cleanText = rawReply.replace(SUPPORT_ESCALATE_MARKER, "").trim()
        return SupportAiResult(
            replyText = cleanText.ifBlank { "I'm connecting you with a live support agent now." },
            escalateToLive = shouldEscalate
        )
    }
}

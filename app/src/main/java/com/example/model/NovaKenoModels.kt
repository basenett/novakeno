package com.example.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp
import java.security.SecureRandom
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.roundToLong

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

enum class BetType(val label: String) {
    SYSTEM("SYSTEM BET"),
    ALL_IN("ALL TO BE DRAWN"),
    NONE_IN("ALL NOT TO BE DRAWN");

    companion object {
        fun fromRaw(raw: String?): BetType =
            entries.firstOrNull { it.name.equals(raw, ignoreCase = true) } ?: SYSTEM
    }
}

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "",
    val email: String = "",
    val avatarUrl: String? = null,
    val role: String = "player",
    val status: String = "active",
    val balance: Long = 0L,
    val totalWagered: Long = 0L,
    val totalWon: Long = 0L,
    val gamesPlayed: Long = 0L,
    val gamesWon: Long = 0L,
    val bestMultiplier: Double = 0.0,
    val lastRedeemedCode: String? = null,
    val createdByUid: String? = null,
    val adminTier: String? = null,
    val adminBalance: Long? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class KenoTicket(
    @DocumentId val id: String = "",
    val userId: String = "",
    val roundNumber: Long = 1L,
    val selectedNumbers: List<Int> = emptyList(),
    val drawnNumbers: List<Int> = emptyList(),
    val matchedNumbers: List<Int> = emptyList(),
    val stake: Long = 1000L,
    val multiplier: Double = 0.0,
    val betType: String = BetType.SYSTEM.name,
    val payout: Long = 0L,
    val status: String = "PENDING",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class KenoRound(
    @DocumentId val id: String = "",
    val roundNumber: Long = 1L,
    val drawnNumbers: List<Int> = emptyList(),
    val status: String = "OPEN",
    val boostMultiplier: Double = 1.0,
    val totalPool: Long = 0L,
    val createdByUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class GameConfig(
    @DocumentId val id: String = "live_settings",
    val roundDurationSeconds: Int = 180,
    val happyHourMultiplier: Double = 1.0,
    val autoDrawEnabled: Boolean = true,
    val proModeBannerText: String = "LIVE 3-MIN KENO STUDIO • IQD",
    val maintenanceMode: Boolean = false,
    val updatedByUid: String = "",
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PromoCode(
    @DocumentId val id: String = "",
    val code: String = "",
    val rewardCoins: Long = 5000L,
    val maxUses: Long = 100L,
    val usedCount: Long = 0L,
    val active: Boolean = true,
    val createdByUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class WalletRequest(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val userEmail: String = "",
    val type: String = "DEPOSIT",
    val method: String = "ZainCash",
    val methodId: String? = null,
    val amount: Long = 5000L,
    val amountSent: Long? = null,
    val accountNumber: String = "",
    val accountHolderName: String? = null,
    val senderAccountName: String? = null,
    val screenshotDataUrl: String? = null,
    val userQrDataUrl: String? = null,
    val note: String = "",
    val adminNote: String? = null,
    val processedByUid: String? = null,
    val status: String = "PENDING",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PaymentMethod(
    @DocumentId val id: String = "",
    val name: String = "",
    val logoDataUrl: String? = null,
    val accountHolderName: String = "",
    val accountNumber: String = "",
    val qrDataUrl: String? = null,
    val notes: String? = null,
    val depositEnabled: Boolean = true,
    val withdrawEnabled: Boolean = true,
    val updatedByUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class BalanceLog(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val delta: Long = 0L,
    val balanceBefore: Long = 0L,
    val balanceAfter: Long = 0L,
    val note: String = "",
    val logType: String? = null,
    val adminUid: String = "",
    val adminEmail: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class AdminMember(
    @DocumentId val id: String = "",
    val email: String = "",
    val displayName: String = "",
    val username: String? = null,
    val adminTier: String = "pro",
    val adminBalance: Long = 0L,
    val disabled: Boolean = false,
    val lastTxUserId: String? = null,
    val addedByUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class RedeemedPromo(
    @DocumentId val id: String = "",
    val userId: String = "",
    val code: String = "",
    val rewardCoins: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class TelegramBotConfig(
    @DocumentId val id: String = "telegram",
    val enabled: Boolean = false,
    val botToken: String = "",
    val chatId: String = "",
    val notifyDeposit: Boolean = true,
    val notifyWithdraw: Boolean = true,
    val updatedByUid: String = "",
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class AppNotification(
    @DocumentId val id: String = "",
    val targetType: String = "ALL",
    val targetUid: String = "",
    val targetName: String = "",
    val category: String = "ALERT",
    val title: String = "",
    val body: String = "",
    val badgeText: String? = null,
    val relatedRequestId: String? = null,
    val walletType: String? = null,
    val walletStatus: String? = null,
    val amount: Long? = null,
    val method: String? = null,
    val senderUid: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class SupportChat(
    @DocumentId val id: String = "",
    val chatId: String = "",
    val userId: String = "",
    val userName: String = "",
    val userEmail: String = "",
    val avatarUrl: String? = null,
    val platform: String = "Android",
    val mode: String = "AI",
    val status: String = "OPEN",
    val lastMessage: String = "",
    val lastSenderRole: String = "USER",
    val unreadForAdmin: Long = 0L,
    val unreadForUser: Long = 0L,
    val liveRequestedAt: Timestamp? = null,
    val closedAt: Timestamp? = null,
    val closedByUid: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class SupportMessage(
    @DocumentId val id: String = "",
    val chatId: String = "",
    val senderUid: String = "",
    val senderRole: String = "USER",
    val senderName: String = "",
    val text: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

enum class WalletMethod(val id: String, val displayName: String) {
    ZAINCASH("ZainCash", "ZainCash"),
    ASIAHAWALA("AsiaHawala", "AsiaHawala"),
    FASTPAY("FastPay", "FastPay"),
    QICARD("QiCard", "QiCard");

    companion object {
        fun fromId(raw: String?): WalletMethod =
            entries.firstOrNull { it.id.equals(raw, ignoreCase = true) } ?: ZAINCASH
    }
}

enum class WalletRequestType(val id: String) {
    DEPOSIT("DEPOSIT"),
    WITHDRAW("WITHDRAW")
}

data class StagedTicketDraft(
    val localId: String,
    val selectedNumbers: List<Int>,
    val betType: BetType,
    val stake: Long,
    val maxMultiplier: Double
)

data class LiveTicketLuck(
    val ticket: KenoTicket,
    val liveMatched: List<Int>,
    val currentMultiplier: Double,
    val potentialMaxMultiplier: Double,
    val currentPayout: Long,
    val luckScore: Double
)

fun formatIqd(amount: Long): String {
    val nf = NumberFormat.getNumberInstance(Locale.US)
    return "${nf.format(amount)} IQD"
}

object KenoPayoutEngine {
    const val MIN_STAKE_IQD = 1000L
    const val MAX_STAKE_IQD = 250_000L
    const val MAX_PAYOUT_PER_TICKET_IQD = 25_000_000L
    const val MAX_BOOST_MULTIPLIER = 1.15
    const val MIN_WALLET_IQD = 5000L
    const val MAX_WALLET_IQD = 5_000_000L

    private val secureRandom = SecureRandom()

    // Calibrated Casino Keno System Odds Table (~78%-84% RTP => 16%-22% House Edge across Spots 1..10)
    val systemOddsTable: Map<Int, Map<Int, Double>> = mapOf(
        1 to mapOf(1 to 3.3),
        2 to mapOf(1 to 1.0, 2 to 7.5),
        3 to mapOf(2 to 2.2, 3 to 37.0),
        4 to mapOf(2 to 1.2, 3 to 6.5, 4 to 90.0),
        5 to mapOf(3 to 3.0, 4 to 26.0, 5 to 420.0),
        6 to mapOf(3 to 1.6, 4 to 8.5, 5 to 85.0, 6 to 950.0),
        7 to mapOf(0 to 0.5, 4 to 4.5, 5 to 30.0, 6 to 250.0, 7 to 2800.0),
        8 to mapOf(0 to 0.8, 4 to 1.8, 5 to 10.5, 6 to 85.0, 7 to 850.0, 8 to 8000.0),
        9 to mapOf(0 to 1.2, 5 to 5.5, 6 to 40.0, 7 to 340.0, 8 to 3000.0, 9 to 22000.0),
        10 to mapOf(0 to 1.8, 5 to 3.0, 6 to 18.0, 7 to 135.0, 8 to 950.0, 9 to 6500.0, 10 to 50000.0)
    )

    val allToBeDrawnOdds: Map<Int, Double> = mapOf(
        1 to 3.3,
        2 to 13.5,
        3 to 58.0,
        4 to 265.0,
        5 to 1250.0,
        6 to 6200.0,
        7 to 33500.0,
        8 to 188000.0,
        9 to 1120000.0,
        10 to 7200000.0
    )

    val allNotToBeDrawnOdds: Map<Int, Double> = mapOf(
        1 to 1.1,
        2 to 1.48,
        3 to 1.98,
        4 to 2.68,
        5 to 3.65,
        6 to 5.0,
        7 to 6.8,
        8 to 9.2,
        9 to 12.5,
        10 to 17.5
    )

    // Preserves draw sequence order (1st drawn ball -> 20th drawn ball)
    fun drawTwentyNumbersInOrder(): List<Int> {
        val pool = (1..80).toMutableList()
        val drawn = mutableListOf<Int>()
        repeat(20) {
            val idx = secureRandom.nextInt(pool.size)
            drawn.add(pool.removeAt(idx))
        }
        return drawn
    }

    fun quickPick(count: Int): List<Int> {
        val clamped = count.coerceIn(1, 10)
        val pool = (1..80).toMutableList()
        val picks = mutableListOf<Int>()
        repeat(clamped) {
            val idx = secureRandom.nextInt(pool.size)
            picks.add(pool.removeAt(idx))
        }
        return picks.sorted()
    }

    fun perimeterPick(count: Int = 6): List<Int> {
        val borderNumbers = (1..80).filter { n ->
            val row = (n - 1) / 10
            val col = (n - 1) % 10
            row == 0 || row == 7 || col == 0 || col == 9
        }
        return borderNumbers.shuffled(secureRandom).take(count.coerceIn(1, 10)).sorted()
    }

    fun centerPick(count: Int = 6): List<Int> {
        val centerNumbers = (1..80).filter { n ->
            val row = (n - 1) / 10
            val col = (n - 1) % 10
            row in 2..5 && col in 2..7
        }
        return centerNumbers.shuffled(secureRandom).take(count.coerceIn(1, 10)).sorted()
    }

    fun maxMultiplierFor(picksCount: Int, betType: BetType, boostMultiplier: Double): Double {
        val safeBoost = boostMultiplier.coerceIn(1.0, MAX_BOOST_MULTIPLIER)
        val base = when (betType) {
            BetType.SYSTEM -> systemOddsTable[picksCount]?.values?.maxOrNull() ?: 0.0
            BetType.ALL_IN -> allToBeDrawnOdds[picksCount] ?: 0.0
            BetType.NONE_IN -> allNotToBeDrawnOdds[picksCount] ?: 0.0
        }
        val scaled = (base * safeBoost).coerceAtMost(7_200_000.0)
        return (scaled * 100.0).roundToLong() / 100.0
    }

    fun calculateMultiplier(
        picksCount: Int,
        hits: Int,
        betType: BetType,
        boostMultiplier: Double,
        isDrawFinished: Boolean = true
    ): Double {
        val safeBoost = boostMultiplier.coerceIn(1.0, MAX_BOOST_MULTIPLIER)
        val base = when (betType) {
            BetType.SYSTEM -> systemOddsTable[picksCount]?.get(hits) ?: 0.0
            BetType.ALL_IN -> if (hits == picksCount) allToBeDrawnOdds[picksCount] ?: 0.0 else 0.0
            BetType.NONE_IN -> if (isDrawFinished && hits == 0) allNotToBeDrawnOdds[picksCount] ?: 0.0 else 0.0
        }
        if (base <= 0.0) return 0.0
        val scaled = (base * safeBoost).coerceAtMost(7_200_000.0)
        return (scaled * 100.0).roundToLong() / 100.0
    }

    fun calculatePayout(stake: Long, multiplier: Double): Long {
        if (multiplier <= 0.0 || stake <= 0L) return 0L
        return (stake * multiplier).roundToLong().coerceIn(0L, MAX_PAYOUT_PER_TICKET_IQD)
    }

    fun evaluateLiveLuck(
        ticket: KenoTicket,
        drawnSoFar: List<Int>,
        boostMultiplier: Double
    ): LiveTicketLuck {
        val drawnSet = drawnSoFar.toSet()
        val matched = ticket.selectedNumbers.filter { it in drawnSet }
        val betType = BetType.fromRaw(ticket.betType)
        val picksCount = ticket.selectedNumbers.size
        val isComplete = drawnSoFar.size >= 20 || ticket.status == "SETTLED"

        val currentMult = if (ticket.status == "SETTLED") {
            ticket.multiplier
        } else {
            calculateMultiplier(
                picksCount = picksCount,
                hits = matched.size,
                betType = betType,
                boostMultiplier = boostMultiplier,
                isDrawFinished = isComplete
            )
        }
        val currentPayout = if (ticket.status == "SETTLED") {
            ticket.payout
        } else {
            calculatePayout(ticket.stake, currentMult)
        }
        val potentialMax = maxMultiplierFor(picksCount, betType, boostMultiplier)

        // Luck score prioritizes guaranteed payout, then hit ratio, then potential payout
        val hitRatio = if (picksCount > 0) matched.size.toDouble() / picksCount.toDouble() else 0.0
        val score = currentPayout.toDouble() * 10.0 +
            (if (betType == BetType.NONE_IN && matched.isEmpty()) 2500.0 else matched.size * 1000.0) +
            hitRatio * 500.0 +
            (ticket.stake / 1000.0)

        return LiveTicketLuck(
            ticket = ticket,
            liveMatched = matched,
            currentMultiplier = currentMult,
            potentialMaxMultiplier = potentialMax,
            currentPayout = currentPayout,
            luckScore = score
        )
    }
}

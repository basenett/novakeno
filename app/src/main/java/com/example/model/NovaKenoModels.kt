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
    val amount: Long = 5000L,
    val accountNumber: String = "",
    val note: String = "",
    val status: String = "PENDING",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PaymentMethod(
    @DocumentId val id: String = "",
    val name: String = "",
    val accountHolderName: String = "",
    val accountNumber: String = "",
    val notes: String? = null,
    val depositEnabled: Boolean = true,
    val withdrawEnabled: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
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
    const val MAX_STAKE_IQD = 1_850_000L
    const val MIN_WALLET_IQD = 5000L
    const val MAX_WALLET_IQD = 5_000_000L

    private val secureRandom = SecureRandom()

    // Exact Authentic Keno System Odds Table (Columns: 1..10 Selected, Rows: 0..10 Drawn)
    val systemOddsTable: Map<Int, Map<Int, Double>> = mapOf(
        1 to mapOf(1 to 3.8),
        2 to mapOf(1 to 1.0, 2 to 10.0),
        3 to mapOf(2 to 2.0, 3 to 45.0),
        4 to mapOf(2 to 1.0, 3 to 10.0, 4 to 80.0),
        5 to mapOf(2 to 1.0, 3 to 3.0, 4 to 30.0, 5 to 120.0),
        6 to mapOf(3 to 2.0, 4 to 15.0, 5 to 60.0, 6 to 500.0),
        7 to mapOf(0 to 1.0, 3 to 2.0, 4 to 4.0, 5 to 20.0, 6 to 80.0, 7 to 1000.0),
        8 to mapOf(0 to 1.0, 4 to 5.0, 5 to 15.0, 6 to 50.0, 7 to 200.0, 8 to 2000.0),
        9 to mapOf(0 to 2.0, 4 to 2.0, 5 to 10.0, 6 to 25.0, 7 to 125.0, 8 to 1000.0, 9 to 5000.0),
        10 to mapOf(0 to 2.0, 5 to 5.0, 6 to 30.0, 7 to 100.0, 8 to 300.0, 9 to 2000.0, 10 to 10000.0)
    )

    val allToBeDrawnOdds: Map<Int, Double> = mapOf(
        1 to 3.8,
        2 to 15.0,
        3 to 68.0,
        4 to 310.0,
        5 to 1473.0,
        6 to 7365.0,
        7 to 38930.0,
        8 to 218600.0,
        9 to 500000.0,
        10 to 1000000.0
    )

    val allNotToBeDrawnOdds: Map<Int, Double> = mapOf(
        1 to 1.27,
        2 to 1.7,
        3 to 2.28,
        4 to 3.08,
        5 to 4.18,
        6 to 5.7,
        7 to 7.81,
        8 to 10.0,
        9 to 14.0,
        10 to 20.0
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
        val base = when (betType) {
            BetType.SYSTEM -> systemOddsTable[picksCount]?.values?.maxOrNull() ?: 0.0
            BetType.ALL_IN -> allToBeDrawnOdds[picksCount] ?: 0.0
            BetType.NONE_IN -> allNotToBeDrawnOdds[picksCount] ?: 0.0
        }
        val scaled = (base * boostMultiplier).coerceAtMost(1_000_000.0)
        return (scaled * 100.0).roundToLong() / 100.0
    }

    fun calculateMultiplier(
        picksCount: Int,
        hits: Int,
        betType: BetType,
        boostMultiplier: Double,
        isDrawFinished: Boolean = true
    ): Double {
        val base = when (betType) {
            BetType.SYSTEM -> systemOddsTable[picksCount]?.get(hits) ?: 0.0
            BetType.ALL_IN -> if (hits == picksCount) allToBeDrawnOdds[picksCount] ?: 0.0 else 0.0
            BetType.NONE_IN -> if (isDrawFinished && hits == 0) allNotToBeDrawnOdds[picksCount] ?: 0.0 else 0.0
        }
        if (base <= 0.0) return 0.0
        val scaled = (base * boostMultiplier).coerceAtMost(1_000_000.0)
        return (scaled * 100.0).roundToLong() / 100.0
    }

    fun calculatePayout(stake: Long, multiplier: Double): Long {
        if (multiplier <= 0.0) return 0L
        return (stake * multiplier).roundToLong().coerceAtMost(1_000_000_000L)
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

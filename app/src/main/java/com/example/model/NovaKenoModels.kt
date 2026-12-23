package com.example.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp
import java.security.SecureRandom
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.floor
import kotlin.math.roundToInt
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
    val notifsReadAtMs: Long = 0L,
    val termsAcceptedAt: Timestamp? = null,
    val dateOfBirth: String? = null,
    val ageVerifiedAt: Timestamp? = null,
    val emailVerifiedAt: Timestamp? = null,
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
    val rawPayout: Long = 0L,
    val reductionPercent: Double = 0.0,
    val combinations: Int = 1,
    val stakePerCombo: Long = 0L,
    val groupSize: Int = 0,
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
    val proModeBannerText: String = "LIVE 3-MINUTE KENO STUDIO",
    val maintenanceMode: Boolean = false,
    val depositMaintenance: Boolean = false,
    val withdrawMaintenance: Boolean = false,
    val maintenanceNote: String = "",
    val minStake: Long = 1000L,
    val maxStake: Long = 50_000L,
    val maxBetsPerUserPerRound: Int = 100,
    val maxStakePerUserPerRound: Long = 500_000L,
    val maxPayoutPerUserPerRound: Long = 10_000_000L,
    val maxPayoutPerRound: Long = 10_000_000L,
    val targetRtp: Double = 0.75,
    val ballRevealSeconds: Int = 3,
    val minDepositIqd: Long = 2000L,
    val minWithdrawIqd: Long = 10_000L,
    val maxWalletIqd: Long = 5_000_000L,
    val depositProcessingTime: String = "5–30 minutes",
    val withdrawProcessingTime: String = "15–60 minutes",
    val contactEmail: String = "support@novvabet.com",
    val termsUpdatedDate: String = "2026-12-22",
    val payoutTable: Map<String, Map<String, Double>>? = null,
    val allInOdds: Map<String, Double>? = null,
    val noneInOdds: Map<String, Double>? = null,
    val updatedByUid: String = "",
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun resolvedPayoutTable(): Map<Int, Map<Int, Double>> {
        val raw = payoutTable ?: return KenoPayoutEngine.systemOddsTable
        return (1..10).associateWith { n ->
            val r = raw[n.toString()] ?: return@associateWith (KenoPayoutEngine.systemOddsTable[n] ?: emptyMap())
            val parsed = r.mapNotNull { (k, v) ->
                val ki = k.toIntOrNull()
                if (ki != null && ki in 0..n && v > 0.0) ki to v else null
            }.toMap()
            parsed.ifEmpty { KenoPayoutEngine.systemOddsTable[n] ?: emptyMap() }
        }
    }

    fun resolvedAllInOdds(): Map<Int, Double> {
        val raw = allInOdds ?: return KenoPayoutEngine.allToBeDrawnOdds
        return (1..10).associateWith { n ->
            raw[n.toString()]?.takeIf { it > 0.0 } ?: (KenoPayoutEngine.allToBeDrawnOdds[n] ?: 0.0)
        }
    }

    fun resolvedNoneInOdds(): Map<Int, Double> {
        val raw = noneInOdds ?: return KenoPayoutEngine.allNotToBeDrawnOdds
        return (1..10).associateWith { n ->
            raw[n.toString()]?.takeIf { it > 0.0 } ?: (KenoPayoutEngine.allNotToBeDrawnOdds[n] ?: 0.0)
        }
    }

    fun toFirestorePayoutTable(): Map<String, Map<String, Double>> =
        resolvedPayoutTable().mapKeys { it.key.toString() }
            .mapValues { (_, row) -> row.mapKeys { it.key.toString() } }
}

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

sealed interface BetValidationResult {
    data class Valid(
        val totalStake: Long,
        val addedSets: Int,
        val remainingSets: Int,
        val remainingStake: Long
    ) : BetValidationResult

    data class Invalid(
        val code: String,
        val limit: Long = 0L,
        val required: Long = 0L,
        val remainingSets: Int = 0,
        val remainingStake: Long = 0L
    ) : BetValidationResult
}

data class SettledTicketPlan(
    val id: String,
    val userId: String,
    val rawPayout: Long,
    val afterUserCap: Long,
    val finalPayout: Long,
    val multiplier: Double,
    val matchedNumbers: List<Int>,
    val reductionPercent: Double
)

object KenoPayoutEngine {
    const val MIN_STAKE_IQD = 1000L
    const val MAX_STAKE_IQD = 50_000L
    const val MAX_BETS_PER_USER_PER_ROUND = 100
    const val MAX_STAKE_PER_USER_PER_ROUND = 500_000L
    const val MAX_PAYOUT_PER_USER_PER_ROUND = 10_000_000L
    const val MAX_PAYOUT_PER_ROUND = 10_000_000L
    const val TARGET_RTP = 0.75
    const val BALL_REVEAL_SECONDS = 3
    const val MAX_PAYOUT_PER_TICKET_IQD = MAX_PAYOUT_PER_USER_PER_ROUND
    const val MAX_BOOST_MULTIPLIER = 1.15
    const val MIN_WALLET_IQD = 2000L
    const val MAX_WALLET_IQD = 5_000_000L

    private val secureRandom = SecureRandom()

    // Calibrated 75% RTP Payout Table (every pick count row 1..10 strictly within 74%-76% RTP)
    val systemOddsTable: Map<Int, Map<Int, Double>> = mapOf(
        1 to mapOf(1 to 3.0),
        2 to mapOf(2 to 12.5),
        3 to mapOf(2 to 1.7, 3 to 37.0),
        4 to mapOf(3 to 7.5, 4 to 140.0),
        5 to mapOf(3 to 2.3, 4 to 19.0, 5 to 510.0),
        6 to mapOf(4 to 7.5, 5 to 110.0, 6 to 1550.0),
        7 to mapOf(4 to 5.7, 5 to 23.5, 6 to 195.0, 7 to 4600.0),
        8 to mapOf(5 to 17.5, 6 to 89.0, 7 to 890.0, 8 to 18000.0),
        9 to mapOf(5 to 9.5, 6 to 34.0, 7 to 240.0, 8 to 2500.0, 9 to 36000.0),
        10 to mapOf(6 to 28.0, 7 to 140.0, 8 to 920.0, 9 to 11000.0, 10 to 110000.0)
    )

    val allToBeDrawnOdds: Map<Int, Double> = mapOf(
        1 to 3.0, 2 to 12.5, 3 to 54.0, 4 to 245.0, 5 to 1160.0,
        6 to 5800.0, 7 to 30700.0, 8 to 172000.0, 9 to 1030000.0, 10 to 6680000.0
    )

    val allNotToBeDrawnOdds: Map<Int, Double> = mapOf(
        1 to 1.0, 2 to 1.34, 3 to 1.8, 4 to 2.43, 5 to 3.3,
        6 to 4.5, 7 to 6.17, 8 to 8.5, 9 to 11.77, 10 to 16.38
    )

    fun binomial(n: Int, k: Int): Double {
        if (k < 0 || k > n) return 0.0
        var r = 1.0
        val kk = minOf(k, n - k)
        for (i in 1..kk) {
            r = (r * (n - i + 1)) / i
        }
        return r
    }

    fun countCombinations(n: Int, k: Int): Int = binomial(n, k).roundToInt()

    fun hitProbability(picks: Int, hits: Int): Double {
        if (hits < 0 || hits > picks || picks !in 1..10) return 0.0
        return (binomial(20, hits) * binomial(60, picks - hits)) / binomial(80, picks)
    }

    fun calculateRowRtp(picks: Int, row: Map<Int, Double>): Double =
        row.entries.sumOf { (hits, mult) -> if (mult > 0.0) hitProbability(picks, hits) * mult else 0.0 }

    fun calculateAllRtps(table: Map<Int, Map<Int, Double>> = systemOddsTable): Map<Int, Double> =
        (1..10).associateWith { n -> calculateRowRtp(n, table[n] ?: emptyMap()) }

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

    fun maxMultiplierFor(
        picksCount: Int,
        betType: BetType,
        boostMultiplier: Double,
        config: GameConfig = GameConfig()
    ): Double {
        val safeBoost = boostMultiplier.coerceIn(1.0, MAX_BOOST_MULTIPLIER)
        val base = when (betType) {
            BetType.SYSTEM -> config.resolvedPayoutTable()[picksCount]?.values?.maxOrNull() ?: 0.0
            BetType.ALL_IN -> config.resolvedAllInOdds()[picksCount] ?: 0.0
            BetType.NONE_IN -> config.resolvedNoneInOdds()[picksCount] ?: 0.0
        }
        val scaled = (base * safeBoost).coerceAtMost(7_200_000.0)
        return (scaled * 100.0).roundToLong() / 100.0
    }

    fun calculateMultiplier(
        picksCount: Int,
        hits: Int,
        betType: BetType,
        boostMultiplier: Double,
        isDrawFinished: Boolean = true,
        config: GameConfig = GameConfig()
    ): Double {
        val safeBoost = boostMultiplier.coerceIn(1.0, MAX_BOOST_MULTIPLIER)
        val base = when (betType) {
            BetType.SYSTEM -> config.resolvedPayoutTable()[picksCount]?.get(hits) ?: 0.0
            BetType.ALL_IN -> if (hits == picksCount) config.resolvedAllInOdds()[picksCount] ?: 0.0 else 0.0
            BetType.NONE_IN -> if (isDrawFinished && hits == 0) config.resolvedNoneInOdds()[picksCount] ?: 0.0 else 0.0
        }
        if (base <= 0.0) return 0.0
        val scaled = (base * safeBoost).coerceAtMost(7_200_000.0)
        return (scaled * 100.0).roundToLong() / 100.0
    }

    fun calculatePayout(
        stake: Long,
        multiplier: Double,
        config: GameConfig = GameConfig()
    ): Long {
        if (multiplier <= 0.0 || stake <= 0L) return 0L
        return (stake * multiplier).roundToLong().coerceIn(0L, config.maxPayoutPerUserPerRound)
    }

    fun validateBetPlacement(
        config: GameConfig,
        drafts: List<StagedTicketDraft>,
        existingRoundBetsCount: Int,
        existingRoundStake: Long,
        balance: Long
    ): BetValidationResult {
        if (drafts.isEmpty()) return BetValidationResult.Invalid("EMPTY_SLIP")
        var totalStake = 0L
        for (d in drafts) {
            if (d.selectedNumbers.size !in 1..10) return BetValidationResult.Invalid("INVALID_PICKS")
            if (d.stake < config.minStake) return BetValidationResult.Invalid("MIN_STAKE", limit = config.minStake)
            if (d.stake > config.maxStake) return BetValidationResult.Invalid("MAX_STAKE", limit = config.maxStake)
            totalStake += d.stake
        }
        val addedSets = drafts.size
        val remainingSets = (config.maxBetsPerUserPerRound - existingRoundBetsCount).coerceAtLeast(0)
        val remainingStake = (config.maxStakePerUserPerRound - existingRoundStake).coerceAtLeast(0L)
        if (existingRoundBetsCount + addedSets > config.maxBetsPerUserPerRound) {
            return BetValidationResult.Invalid(
                code = "MAX_SETS_PER_ROUND",
                limit = config.maxBetsPerUserPerRound.toLong(),
                remainingSets = remainingSets,
                remainingStake = remainingStake
            )
        }
        if (existingRoundStake + totalStake > config.maxStakePerUserPerRound) {
            return BetValidationResult.Invalid(
                code = "MAX_STAKE_PER_ROUND",
                limit = config.maxStakePerUserPerRound,
                remainingSets = remainingSets,
                remainingStake = remainingStake
            )
        }
        if (totalStake > balance) {
            return BetValidationResult.Invalid(
                code = "INSUFFICIENT_BALANCE",
                limit = balance,
                required = totalStake,
                remainingSets = remainingSets,
                remainingStake = remainingStake
            )
        }
        return BetValidationResult.Valid(
            totalStake = totalStake,
            addedSets = addedSets,
            remainingSets = remainingSets - addedSets,
            remainingStake = remainingStake - totalStake
        )
    }

    /**
     * Exact proportional settlement:
     * a) raw payout per slip = stake x multiplier
     * b) per user: cap total at maxPayoutPerUserPerRound (proportional if multiple slips)
     * c) per round: if combined total > maxPayoutPerRound, scale proportionally rounded down
     */
    fun settleRoundPayouts(
        config: GameConfig,
        tickets: List<KenoTicket>,
        drawnNumbers: List<Int>,
        boostMultiplier: Double = 1.0
    ): List<SettledTicketPlan> {
        val drawSet = drawnNumbers.toSet()
        val rawItems = tickets.map { t ->
            val matched = t.selectedNumbers.filter { it in drawSet }
            val mult = calculateMultiplier(
                picksCount = t.selectedNumbers.size,
                hits = matched.size,
                betType = BetType.fromRaw(t.betType),
                boostMultiplier = boostMultiplier,
                isDrawFinished = true,
                config = config
            )
            val raw = if (mult > 0.0) (t.stake * mult).roundToLong() else 0L
            SettledTicketPlan(
                id = t.id,
                userId = t.userId,
                rawPayout = raw,
                afterUserCap = raw,
                finalPayout = raw,
                multiplier = mult,
                matchedNumbers = matched,
                reductionPercent = 0.0
            )
        }.toMutableList()

        // Step (b): per-user cap
        val byUser = rawItems.withIndex().groupBy { it.value.userId }
        var totalAfterUserCap = 0L
        for ((_, group) in byUser) {
            val userRaw = group.sumOf { it.value.rawPayout }
            if (userRaw > config.maxPayoutPerUserPerRound && userRaw > 0L) {
                val scale = config.maxPayoutPerUserPerRound.toDouble() / userRaw.toDouble()
                for (entry in group) {
                    val capped = floor(entry.value.rawPayout * scale).toLong()
                    rawItems[entry.index] = entry.value.copy(afterUserCap = capped, finalPayout = capped)
                    totalAfterUserCap += capped
                }
            } else {
                totalAfterUserCap += userRaw
            }
        }

        // Step (c): per-round combined cap
        if (totalAfterUserCap > config.maxPayoutPerRound && totalAfterUserCap > 0L) {
            val roundScale = config.maxPayoutPerRound.toDouble() / totalAfterUserCap.toDouble()
            for (i in rawItems.indices) {
                val item = rawItems[i]
                rawItems[i] = item.copy(finalPayout = floor(item.afterUserCap * roundScale).toLong())
            }
        }

        return rawItems.map { item ->
            val pct = if (item.rawPayout > 0L && item.finalPayout < item.rawPayout) {
                (((item.rawPayout - item.finalPayout).toDouble() / item.rawPayout.toDouble()) * 10000.0).roundToLong() / 100.0
            } else 0.0
            item.copy(reductionPercent = pct)
        }
    }

    fun evaluateLiveLuck(
        ticket: KenoTicket,
        drawnSoFar: List<Int>,
        boostMultiplier: Double,
        config: GameConfig = GameConfig()
    ): LiveTicketLuck {
        val drawnSet = drawnSoFar.toSet()
        val matched = ticket.selectedNumbers.filter { it in drawnSet }
        val betType = BetType.fromRaw(ticket.betType)
        val picksCount = ticket.selectedNumbers.size
        val isComplete = drawnSoFar.size >= 20 || ticket.status == "SETTLED" || ticket.status == "WIN" || ticket.status == "LOST"

        val currentMult = if (ticket.status == "SETTLED" || ticket.status == "WIN" || ticket.status == "LOST") {
            ticket.multiplier
        } else {
            calculateMultiplier(picksCount, matched.size, betType, boostMultiplier, isComplete, config)
        }
        val currentPayout = if (ticket.status == "SETTLED" || ticket.status == "WIN" || ticket.status == "LOST") {
            ticket.payout
        } else {
            calculatePayout(ticket.stake, currentMult, config)
        }
        val potentialMax = maxMultiplierFor(picksCount, betType, boostMultiplier, config)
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

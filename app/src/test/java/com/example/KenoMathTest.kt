package com.example

import com.example.model.BetType
import com.example.model.BetValidationResult
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoTicket
import com.example.model.StagedTicketDraft
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Locale

class KenoMathTest {

    @Test
    fun payoutTableRtpWithinTargetBand() {
        val cfg = GameConfig()
        val rtps = KenoPayoutEngine.calculateAllRtps(cfg.resolvedPayoutTable())

        assertEquals("1 pick 1 hit must be exactly 3.0x", 3.0, cfg.resolvedPayoutTable()[1]?.get(1))
        for (picks in 1..10) {
            val rtp = rtps[picks] ?: 0.0
            println(String.format(Locale.US, "RTP %2dp: %.4f%%", picks, rtp * 100.0))
            assertTrue(
                "Pick count $picks RTP ${rtp * 100.0}% must be within 74%-76%",
                rtp in 0.74..0.76
            )
        }
    }

    @Test
    fun betValidationRespectsSetsAndStakeLimits() {
        val cfg = GameConfig()

        // 10 x 50,000 = 500,000 allowed, 11th rejected
        val ten50k = (1..10).map { i ->
            StagedTicketDraft("d$i", listOf(1, 2, 3, 4), BetType.SYSTEM, 50_000L, 140.0)
        }
        val ok10 = KenoPayoutEngine.validateBetPlacement(cfg, ten50k, 0, 0L, 1_000_000L)
        assertTrue(ok10 is BetValidationResult.Valid)

        val eleventh50k = listOf(StagedTicketDraft("d11", listOf(1, 2, 3, 4), BetType.SYSTEM, 50_000L, 140.0))
        val fail11 = KenoPayoutEngine.validateBetPlacement(cfg, eleventh50k, 10, 500_000L, 1_000_000L)
        assertTrue(fail11 is BetValidationResult.Invalid)
        assertEquals("MAX_STAKE_PER_ROUND", (fail11 as BetValidationResult.Invalid).code)

        // 100 x 5,000 = 500,000 allowed, 101st rejected
        val hundred5k = (1..100).map { i ->
            StagedTicketDraft("s$i", listOf(1, 2, 3), BetType.SYSTEM, 5_000L, 37.0)
        }
        val ok100 = KenoPayoutEngine.validateBetPlacement(cfg, hundred5k, 0, 0L, 1_000_000L)
        assertTrue(ok100 is BetValidationResult.Valid)

        val set101 = listOf(StagedTicketDraft("s101", listOf(1, 2, 3), BetType.SYSTEM, 5_000L, 37.0))
        val fail101 = KenoPayoutEngine.validateBetPlacement(cfg, set101, 100, 500_000L, 1_000_000L)
        assertTrue(fail101 is BetValidationResult.Invalid)
        assertEquals("MAX_SETS_PER_ROUND", (fail101 as BetValidationResult.Invalid).code)
    }

    @Test
    fun settlementSingleUserCappedAtTenMillion() {
        val cfg = GameConfig()
        val drawn = (1..20).toList()
        val tickets = (1..10).map { i ->
            KenoTicket(
                id = "t$i",
                userId = "u1",
                roundNumber = 100L,
                selectedNumbers = listOf(1, 2, 3, 4, 5, 6), // 6/6 hit => 1550x * 50k = 77.5M each
                stake = 50_000L,
                betType = BetType.SYSTEM.name,
                status = "PENDING"
            )
        }
        val settled = KenoPayoutEngine.settleRoundPayouts(cfg, tickets, drawn, 1.0)
        val totalPaid = settled.sumOf { it.finalPayout }
        assertTrue("Single user total payout must be <= 10,000,000", totalPaid <= 10_000_000L)
        assertTrue("Single user payout should hit near cap", totalPaid >= 9_999_990L)
        assertTrue("Reduction percent should be > 0", settled.first().reductionPercent > 0.0)
    }

    @Test
    fun settlementTwoUsersProportionalRoundCap() {
        val cfg = GameConfig(
            payoutTable = mapOf(
                "1" to mapOf("1" to 160.0),
                "2" to mapOf("2" to 12.5)
            )
        )
        val drawn = (1..20).toList()
        val tickets = listOf(
            // u1: 50,000 * 160 = 8,000,000
            KenoTicket(id = "u1_t", userId = "u1", roundNumber = 101L, selectedNumbers = listOf(1), stake = 50_000L, betType = BetType.SYSTEM.name),
            // u2: 37,500 * 160 = 6,000,000
            KenoTicket(id = "u2_t", userId = "u2", roundNumber = 101L, selectedNumbers = listOf(2), stake = 37_500L, betType = BetType.SYSTEM.name)
        )
        val settled = KenoPayoutEngine.settleRoundPayouts(cfg, tickets, drawn, 1.0).associateBy { it.userId }
        val p1 = settled["u1"]!!.finalPayout
        val p2 = settled["u2"]!!.finalPayout

        assertEquals(5_714_285L, p1)
        assertEquals(4_285_714L, p2)
        assertTrue("Combined total must be <= 10,000,000", p1 + p2 <= 10_000_000L)
        assertEquals(28.57, settled["u1"]!!.reductionPercent, 0.01)
    }
}

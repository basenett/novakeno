package com.example

import com.example.ui.components.STUDIO_BALL_REVEAL_THRESHOLD
import com.example.ui.components.STUDIO_GLOBE_BALL_R
import com.example.ui.components.STUDIO_GLOBE_CX
import com.example.ui.components.STUDIO_GLOBE_CY
import com.example.ui.components.STUDIO_GLOBE_R
import com.example.ui.components.STUDIO_TUBE_BALL_R
import com.example.ui.components.STUDIO_TUBE_MASK_WIDTH
import com.example.ui.components.TUBE_WAYPOINTS
import com.example.ui.components.buildArcPolyline
import com.example.ui.components.resolveSettledRevealCount
import com.example.ui.components.tubeTravelDurationMs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class KenoStudioGeometryTest {

    @Test
    fun tubeWaypointsAndConstantsMatchWebCanvas() {
        assertEquals(17, TUBE_WAYPOINTS.size)
        assertEquals(0.2725f to 0.372f, TUBE_WAYPOINTS.first())
        assertEquals(0.390f to 0.607f, TUBE_WAYPOINTS.last())

        assertEquals(0.271f, STUDIO_GLOBE_CX, 0.0001f)
        assertEquals(0.534f, STUDIO_GLOBE_CY, 0.0001f)
        assertEquals(0.095f, STUDIO_GLOBE_R, 0.0001f)
        assertEquals(0.0062f, STUDIO_GLOBE_BALL_R, 0.0001f)
        assertEquals(0.0063f, STUDIO_TUBE_BALL_R, 0.0001f)
        assertEquals(0.0150f, STUDIO_TUBE_MASK_WIDTH, 0.0001f)
        // Tube diameter fits strictly inside the clear S-tube glass mask width
        assertTrue(STUDIO_TUBE_BALL_R * 2f < STUDIO_TUBE_MASK_WIDTH)
    }

    @Test
    fun smoothBezierTubeFitsAll20Balls() {
        val w = 1206f
        val h = 636f
        val polyline = buildArcPolyline(w, h)
        assertTrue("Expected smooth curve points > 150", polyline.points.size > 150)

        for (i in 1 until polyline.cumulativeDistances.size) {
            assertTrue(
                "Cumulative distance must increase monotonically",
                polyline.cumulativeDistances[i] >= polyline.cumulativeDistances[i - 1]
            )
        }

        val ballR = STUDIO_TUBE_BALL_R * w
        val spacing = ballR * 2.04f
        val lastBallDist = polyline.totalLength - ballR * 1.15f - 19 * spacing
        assertTrue("All 20 balls must fit inside S-tube length", lastBallDist > 0f)

        val endPt = polyline.sampleAtDistance(polyline.totalLength)
        assertEquals(0.390f * w, endPt.x, 1.5f)
        assertEquals(0.607f * h, endPt.y, 1.5f)
    }

    @Test
    fun tubeFirstRevealHoldsBallUntilLanding() {
        assertEquals(0.91f, STUDIO_BALL_REVEAL_THRESHOLD, 0.0001f)

        // First ball still traveling inside S-tube -> bottom tray stays empty (0)
        assertEquals(0, resolveSettledRevealCount(isDrawing = true, queueSize = 1, currentSettled = 0, travelProgress = 0.0f))
        assertEquals(0, resolveSettledRevealCount(isDrawing = true, queueSize = 1, currentSettled = 0, travelProgress = 0.50f))
        assertEquals(0, resolveSettledRevealCount(isDrawing = true, queueSize = 1, currentSettled = 0, travelProgress = 0.90f))

        // First ball lands at >= 0.91 -> bottom tray shows 1
        assertEquals(1, resolveSettledRevealCount(isDrawing = true, queueSize = 1, currentSettled = 0, travelProgress = 0.91f))

        // Second ball traveling -> bottom tray stays at 1 until second ball lands
        assertEquals(1, resolveSettledRevealCount(isDrawing = true, queueSize = 2, currentSettled = 1, travelProgress = 0.40f))
        assertEquals(2, resolveSettledRevealCount(isDrawing = true, queueSize = 2, currentSettled = 1, travelProgress = 0.95f))

        // Not drawing -> resets to 0
        assertEquals(0, resolveSettledRevealCount(isDrawing = false, queueSize = 20, currentSettled = 20, travelProgress = 1.0f))
    }

    @Test
    fun allBallsCompleteTubeLandingBeforeNextLaunch() {
        val drawBallIntervalMs = 2700L
        for (order in 1..20) {
            val landMs = (tubeTravelDurationMs(order) * STUDIO_BALL_REVEAL_THRESHOLD).toLong()
            assertTrue(
                "Ball #$order must land ($landMs ms) before next ball launches ($drawBallIntervalMs ms)",
                landMs < drawBallIntervalMs
            )
        }
    }
}

package com.example.ui.components

import android.content.Context
import android.graphics.BitmapFactory
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.FullscreenExit
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.localization.AppLanguage
import com.example.localization.NovaPreferences
import com.example.localization.stringsFor
import com.example.model.KenoRound
import com.example.model.formatIqd
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.JetBrainsMonoFamily
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.roundToInt
import kotlin.math.sin

private val StudioBrassGold = Color(0xFFD4A847)
private val StudioGreenTimer = Color(0xFF1DB954)

private data class BallShadePalette(
    val highlight: Color,
    val base: Color,
    val deep: Color
)

private val KENO_BALL_PALETTES = listOf(
    BallShadePalette(Color(0xFF6AFF6A), Color(0xFF1CA81C), Color(0xFF074207)), // 1..10 Green
    BallShadePalette(Color(0xFFD2FF66), Color(0xFF8AD614), Color(0xFF396104)), // 11..20 Lime
    BallShadePalette(Color(0xFF70F5FF), Color(0xFF00B8D4), Color(0xFF004F5E)), // 21..30 Cyan
    BallShadePalette(Color(0xFF7596FF), Color(0xFF1B3AD6), Color(0xFF081459)), // 31..40 Royal Blue
    BallShadePalette(Color(0xFFFFF275), Color(0xFFE0BA14), Color(0xFF665104)), // 41..50 Gold Yellow
    BallShadePalette(Color(0xFFFFB066), Color(0xFFF56A00), Color(0xFF6B2A00)), // 51..60 Orange
    BallShadePalette(Color(0xFFFF666B), Color(0xFFD6181F), Color(0xFF5D0508)), // 61..70 Crimson Red
    BallShadePalette(Color(0xFFFF75CE), Color(0xFFD81B8A), Color(0xFF5E0639))  // 71..80 Magenta
)

private enum class StudioStreamQuality(val key: String, val label: String, val badge: String) {
    OFF("off", "Off", "OFF"),
    AUTO("auto", "Auto", "AUTO"),
    UHD_4K("4k", "4K HD", "4K"),
    HD_720("720p", "720p", "720P"),
    SD_480("480p", "480p", "480P"),
    LD_360("360p", "360p", "360P");

    companion object {
        fun fromKey(key: String?): StudioStreamQuality =
            entries.firstOrNull { it.key.equals(key, ignoreCase = true) } ?: AUTO
    }
}

private fun detectAutoStudioQuality(context: Context): StudioStreamQuality {
    return runCatching {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return@runCatching StudioStreamQuality.HD_720
        val network = cm.activeNetwork ?: return@runCatching StudioStreamQuality.LD_360
        val caps = cm.getNetworkCapabilities(network) ?: return@runCatching StudioStreamQuality.LD_360
        val downKbps = caps.linkDownstreamBandwidthKbps
        when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> StudioStreamQuality.UHD_4K
            downKbps >= 10_000 -> StudioStreamQuality.UHD_4K
            downKbps >= 3_000 -> StudioStreamQuality.HD_720
            downKbps >= 1_000 -> StudioStreamQuality.SD_480
            else -> StudioStreamQuality.LD_360
        }
    }.getOrDefault(StudioStreamQuality.HD_720)
}

/**
 * Authentic 8-color glossy Full HD lottery ball palette mapped by number range (1..10 .. 71..80).
 * (The 80-number picker grid in KenoArenaScreen stays in its calm 2-color design.)
 */
private fun paletteForKenoNumber(number: Int): BallShadePalette {
    val idx = ((number - 1).coerceIn(0, 79)) / 10
    return KENO_BALL_PALETTES[idx]
}

// Pixel-calibrated S-tube centerline matching docs/keno-studio.js & keno_studio_real_bg.jpg (1206x636)
internal val TUBE_WAYPOINTS = listOf(
    0.2725f to 0.372f, // Inside top suction cone of crystal globe
    0.2725f to 0.345f, // Globe throat exit into vertical glass riser
    0.2725f to 0.131f, // Vertical riser top T-cap
    0.296f  to 0.129f, // Upper arm start
    0.543f  to 0.245f, // Upper arm right end
    0.560f  to 0.260f, // Right U-bend #1 top
    0.560f  to 0.298f, // Right U-bend #1 bottom
    0.541f  to 0.310f, // Middle arm right start
    0.417f  to 0.360f, // Middle arm left end
    0.400f  to 0.376f, // Left U-bend top
    0.400f  to 0.412f, // Left U-bend bottom
    0.417f  to 0.425f, // Lower-middle arm left start
    0.542f  to 0.487f, // Lower-middle arm right end
    0.560f  to 0.502f, // Right U-bend #2 top
    0.560f  to 0.538f, // Right U-bend #2 bottom
    0.540f  to 0.551f, // Bottom collection rail right start
    0.390f  to 0.607f  // Bottom collection rail left stop (at globe housing)
)

internal const val STUDIO_GLOBE_CX = 0.271f
internal const val STUDIO_GLOBE_CY = 0.534f
internal const val STUDIO_GLOBE_R = 0.095f
internal const val STUDIO_GLOBE_BALL_R = 0.0062f
internal const val STUDIO_TUBE_BALL_R = 0.0063f
internal const val STUDIO_TUBE_MASK_WIDTH = 0.0150f
internal const val STUDIO_BALL_REVEAL_THRESHOLD = 0.90f

internal fun tubeTravelDurationMs(ballOrder: Int): Int = if (ballOrder >= 18) 1900 else 1750

internal fun resolveSettledRevealCount(
    isDrawing: Boolean,
    queueSize: Int,
    currentSettled: Int,
    travelProgress: Float
): Int {
    if (!isDrawing || queueSize <= 0) return 0
    return if (travelProgress >= STUDIO_BALL_REVEAL_THRESHOLD) {
        queueSize
    } else {
        currentSettled.coerceIn(0, (queueSize - 1).coerceAtLeast(0))
    }
}

private fun hashSeed(n: Int): Float {
    val x = sin(n * 127.1 + 311.7) * 43758.5453123
    return (x - kotlin.math.floor(x)).toFloat()
}

/**
 * Exact 3D physics ball drum matching docs/keno-studio.js:
 * 44 organic lottery balls packed along the curved lower crystal bowl with
 * pneumatic center air jet, ceiling fan-out, side downdrafts, turbulent flutter,
 * wall spin friction, multi-pass collision relaxation, and back-to-front Z sorting.
 */
private class StudioSimBall(
    val number: Int,
    var x: Float,
    var y: Float,
    var z: Float,
    var vx: Float,
    var vy: Float,
    var vz: Float,
    var prevX: Float,
    var prevY: Float,
    var rot: Float,
    var vrot: Float,
    val phase: Float,
    val freq: Float
)

private class StudioGlobePhysics {
    val balls: List<StudioSimBall> = List(44) { idx ->
        val r1 = hashSeed(idx + 1)
        val r2 = hashSeed(idx + 101)
        val r3 = hashSeed(idx + 201)
        val r4 = hashSeed(idx + 301)
        val spreadAngle = (PI * 0.14 + r1 * (PI * 0.72)).toFloat()
        val bowlRadius = 0.56f + r2 * 0.30f
        val sx = cos(spreadAngle) * bowlRadius * 0.88f
        val sy = minOf(0.84f, 0.32f + sin(spreadAngle) * bowlRadius * 0.58f)
        StudioSimBall(
            number = ((idx * 17 + 5) % 80) + 1,
            x = sx,
            y = sy,
            z = r3 * 2f - 1f,
            vx = (r4 - 0.5f) * 0.25f,
            vy = -r1 * 0.08f,
            vz = (r2 - 0.5f) * 0.45f,
            prevX = sx,
            prevY = sy,
            rot = r3 * (2f * PI).toFloat(),
            vrot = (r4 - 0.5f) * 3.8f,
            phase = r1 * (2f * PI).toFloat(),
            freq = 1.7f + r2 * 2.1f
        )
    }
    val sortedBalls: MutableList<StudioSimBall> = balls.toMutableList()
    private var timeSec: Float = 0f

    fun step(dtRaw: Float, isDrawing: Boolean) {
        val dt = dtRaw.coerceIn(0.004f, 0.032f)
        timeSec += dt
        val rNorm = 0.072f
        val maxR = 0.945f - rNorm
        val n = balls.size
        val tSec = timeSec

        for (i in 0 until n) {
            val b = balls[i]
            b.prevX = b.x
            b.prevY = b.y

            if (isDrawing) {
                b.vy += 1.45f * dt
                val inCenterJet = maxOf(0f, 1f - kotlin.math.abs(b.x) / 0.42f)
                if (inCenterJet > 0f && b.y > -0.35f) {
                    val jetPulse = 3.9f + 1.8f * sin(tSec * b.freq * 1.4f + b.phase)
                    b.vy -= jetPulse * inCenterJet * (0.45f + 0.55f * (b.y + 0.5f)) * dt
                    val fanOut = maxOf(0f, 0.2f - b.y)
                    b.vx += (if (b.x >= 0f) 1f else -1f) * (1.2f + fanOut * 2.4f) * inCenterJet * dt
                }
                if (kotlin.math.abs(b.x) > 0.34f) {
                    b.vy += 0.95f * dt
                    val signX = if (b.x >= 0f) 1f else -1f
                    b.vx -= signX * 0.72f * (if (b.y > 0.2f) 1.5f else 0.45f) * dt
                }
                b.vx += sin(tSec * b.freq * 1.9f + b.phase * 2.3f) * 0.95f * dt
                b.vy += cos(tSec * b.freq * 1.6f + b.phase * 1.7f) * 0.65f * dt
                b.vz += sin(tSec * b.freq * 1.1f + b.phase) * 0.75f * dt

                b.vx *= 0.986f
                b.vy *= 0.986f
                b.vz *= 0.96f
                val speed = hypot(b.vx, b.vy)
                if (speed > 2.25f) {
                    b.vx = (b.vx / speed) * 2.25f
                    b.vy = (b.vy / speed) * 2.25f
                }
                b.vrot += (b.vx * 1.4f - b.vrot) * 2.2f * dt
            } else {
                b.vy += 2.35f * dt
                b.vx *= 0.84f
                b.vy *= 0.86f
                b.vz *= 0.90f
                b.vrot *= 0.85f
            }

            b.x += b.vx * dt
            b.y += b.vy * dt
            b.z = (b.z + b.vz * dt).coerceIn(-1f, 1f)
            if (kotlin.math.abs(b.z) >= 0.99f) b.vz *= -0.7f
            b.rot += b.vrot * dt

            val d = hypot(b.x, b.y)
            if (d > maxR) {
                val nx = b.x / d
                val ny = b.y / d
                b.x = nx * maxR
                b.y = ny * maxR
                val vn = b.vx * nx + b.vy * ny
                if (vn > 0f) {
                    val bounce = if (isDrawing) 0.78f else 0.16f
                    b.vx -= (1f + bounce) * vn * nx
                    b.vy -= (1f + bounce) * vn * ny
                    b.vrot += (-ny * b.vx + nx * b.vy) * 0.85f
                }
            }
        }

        val minDist = rNorm * 2.02f
        val passes = if (isDrawing) 2 else 4
        for (pass in 0 until passes) {
            for (i in 0 until n) {
                for (j in i + 1 until n) {
                    val a = balls[i]
                    val b = balls[j]
                    val dx = b.x - a.x
                    val dy = b.y - a.y
                    val d = hypot(dx, dy)
                    if (d > 0.0001f && d < minDist) {
                        val nx = dx / d
                        val ny = dy / d
                        val overlap = (minDist - d) * 0.5f
                        a.x -= nx * overlap
                        a.y -= ny * overlap
                        b.x += nx * overlap
                        b.y += ny * overlap

                        val rvx = b.vx - a.vx
                        val rvy = b.vy - a.vy
                        val sep = rvx * nx + rvy * ny
                        if (sep < 0f) {
                            val imp = -sep * (if (isDrawing) 0.72f else 0.28f)
                            a.vx -= imp * nx
                            a.vy -= imp * ny
                            b.vx += imp * nx
                            b.vy += imp * ny
                        }
                    }
                }
            }
            for (i in 0 until n) {
                val b = balls[i]
                val d = hypot(b.x, b.y)
                if (d > maxR) {
                    val nx = b.x / d
                    val ny = b.y / d
                    b.x = nx * maxR
                    b.y = ny * maxR
                }
            }
        }
        sortedBalls.sortBy { it.z }
    }
}

internal data class ArcPolyline(
    val points: List<Offset>,
    val cumulativeDistances: List<Float>,
    val totalLength: Float
) {
    fun sampleAtDistance(dist: Float): Offset {
        val d = dist.coerceIn(0f, totalLength)
        for (i in 0 until points.lastIndex) {
            val d0 = cumulativeDistances[i]
            val d1 = cumulativeDistances[i + 1]
            if (d <= d1 || i == points.lastIndex - 1) {
                val segLen = (d1 - d0).coerceAtLeast(0.0001f)
                val t = ((d - d0) / segLen).coerceIn(0f, 1f)
                val p0 = points[i]
                val p1 = points[i + 1]
                return Offset(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t)
            }
        }
        return points.last()
    }
}

internal fun buildArcPolyline(
    w: Float,
    h: Float,
    cornerRadiusFrac: Float = 0.44f,
    segs: Int = 10
): ArcPolyline {
    val raw = TUBE_WAYPOINTS.map { (nx, ny) -> Offset(nx * w, ny * h) }
    val pts = mutableListOf(raw.first())
    for (i in 1 until raw.lastIndex) {
        val prev = raw[i - 1]
        val curr = raw[i]
        val next = raw[i + 1]
        val d1 = hypot(curr.x - prev.x, curr.y - prev.y)
        val d2 = hypot(next.x - curr.x, next.y - curr.y)
        val cut = minOf(d1, d2) * cornerRadiusFrac
        val pIn = Offset(
            curr.x - ((curr.x - prev.x) / d1.coerceAtLeast(0.0001f)) * cut,
            curr.y - ((curr.y - prev.y) / d1.coerceAtLeast(0.0001f)) * cut
        )
        val pOut = Offset(
            curr.x + ((next.x - curr.x) / d2.coerceAtLeast(0.0001f)) * cut,
            curr.y + ((next.y - curr.y) / d2.coerceAtLeast(0.0001f)) * cut
        )
        for (s in 0..segs) {
            val t = s.toFloat() / segs.toFloat()
            val omt = 1f - t
            pts.add(
                Offset(
                    x = omt * omt * pIn.x + 2f * omt * t * curr.x + t * t * pOut.x,
                    y = omt * omt * pIn.y + 2f * omt * t * curr.y + t * t * pOut.y
                )
            )
        }
    }
    pts.add(raw.last())

    val cum = mutableListOf(0f)
    var total = 0f
    for (i in 0 until pts.lastIndex) {
        val seg = hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)
        total += seg
        cum.add(total)
    }
    return ArcPolyline(pts, cum, total)
}

@Composable
fun KenoLiveStudioStage(
    roundNumber: Long,
    secondsRemaining: Int,
    roundDurationSeconds: Int,
    isDrawing: Boolean,
    revealedBalls: List<Int>,
    lastCompletedRound: KenoRound?,
    activeSelectedNumbers: Set<Int>,
    topThreeWinningsIqd: List<Long>,
    language: AppLanguage = AppLanguage.EN,
    isMuted: Boolean = false,
    onToggleMute: () -> Unit = {},
    onBallLaunch: (Int) -> Unit = {},
    onBallTubeDrop: (Int) -> Unit = {},
    onBallAnnounce: (Int) -> Unit = {},
    onBallLand: (Int) -> Unit = {},
    onSettledBallsChange: (List<Int>) -> Unit = {},
    isGuest: Boolean = false,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val strings = remember(language) { stringsFor(language) }
    val studioBitmap = remember(context) {
        BitmapFactory.decodeResource(context.resources, R.drawable.keno_studio_real_bg).asImageBitmap()
    }
    val canvasCache = remember { StudioCanvasCache() }

    var overlayPage by remember { mutableIntStateOf(0) } // 0 = 20-ball results, 1 = Top 3 winnings
    var manualZoomPip by remember { mutableStateOf(false) }
    var isFullscreen by remember { mutableStateOf(false) }
    var qualityMode by remember {
        mutableStateOf(StudioStreamQuality.fromKey(NovaPreferences.loadStudioQuality(context)))
    }
    var showQualityMenu by remember { mutableStateOf(false) }
    val resolvedQuality = remember(qualityMode, context) {
        if (qualityMode == StudioStreamQuality.AUTO) detectAutoStudioQuality(context) else qualityMode
    }
    val showZoomedPip = resolvedQuality != StudioStreamQuality.OFF && (isDrawing || manualZoomPip)

    // Strict tube-first reveal: a ball only enters the spotlight & bottom 20-ball tray
    // AFTER exiting the crystal globe and landing at the end of the S-tube (>= 0.91).
    val travelProgress = remember { Animatable(1f) }
    var settledRevealedCount by remember { mutableIntStateOf(0) }
    var lastDrawRound by remember { mutableStateOf<Long?>(null) }
    val latestBall = revealedBalls.lastOrNull()

    LaunchedEffect(revealedBalls.size, isDrawing, roundNumber) {
        if (!isDrawing || revealedBalls.isEmpty()) {
            settledRevealedCount = 0
            lastDrawRound = roundNumber
            travelProgress.snapTo(1f)
            return@LaunchedEffect
        }

        val ballOrder = revealedBalls.size
        if (lastDrawRound != roundNumber || ballOrder < settledRevealedCount) {
            lastDrawRound = roundNumber
            // Only pre-fill prior balls if joining genuinely mid-draw (4+ balls already elapsed)
            settledRevealedCount = if (ballOrder >= 4) ballOrder - 1 else 0
        } else if (ballOrder > 1 && settledRevealedCount < ballOrder - 1) {
            // Advance strictly one ball at a time
            settledRevealedCount = ballOrder - 1
        }

        var dropFired = false
        var announceFired = false
        var landFired = false
        val ballNumToAnnounce = revealedBalls.lastOrNull()
        onBallLaunch(ballOrder)
        travelProgress.snapTo(0f)
        travelProgress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = tubeTravelDurationMs(ballOrder), easing = LinearEasing)
        ) {
            if (!dropFired && value >= 0.36f) {
                dropFired = true
                onBallTubeDrop(ballOrder)
            }
            if (!announceFired && ballNumToAnnounce != null && value >= 0.72f) {
                announceFired = true
                onBallAnnounce(ballNumToAnnounce)
            }
            if (!landFired && value >= STUDIO_BALL_REVEAL_THRESHOLD) {
                landFired = true
                settledRevealedCount = ballOrder
                onBallLand(ballOrder)
            }
        }
        if (!landFired) {
            settledRevealedCount = ballOrder
            onBallLand(ballOrder)
        }
    }

    val settledBalls = remember(isDrawing, revealedBalls, settledRevealedCount) {
        if (isDrawing) revealedBalls.take(settledRevealedCount.coerceIn(0, revealedBalls.size))
        else emptyList()
    }

    LaunchedEffect(settledBalls, isDrawing) {
        onSettledBallsChange(settledBalls)
    }

    val infiniteTransition = rememberInfiniteTransition(label = "studioMixer")
    val airPhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = if (isDrawing) 1700 else 4400, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "globeAirSwirl"
    )

    val globePhysics = remember { StudioGlobePhysics() }
    var physicsFrameTick by remember { mutableLongStateOf(0L) }
    LaunchedEffect(isDrawing) {
        var lastNs = 0L
        var lastCommitNs = 0L
        val minFrameIntervalNs = if (isDrawing) 16_000_000L else 33_000_000L
        while (true) {
            withFrameNanos { frameNs ->
                val dt = if (lastNs == 0L) 0.016f else ((frameNs - lastNs) / 1_000_000_000f)
                lastNs = frameNs
                globePhysics.step(dt, isDrawing)
                if (frameNs - lastCommitNs >= minFrameIntervalNs) {
                    lastCommitNs = frameNs
                    physicsFrameTick++
                }
            }
        }
    }

    val displayed20Balls = remember(isDrawing, settledBalls, lastCompletedRound) {
        if (isDrawing) settledBalls
        else lastCompletedRound?.drawnNumbers.orEmpty()
    }
    val runningTotal = remember(displayed20Balls) { displayed20Balls.sum() }

    val formattedTimer = remember(secondsRemaining) {
        val m = (secondsRemaining / 60).coerceAtLeast(0)
        val s = (secondsRemaining % 60).coerceAtLeast(0)
        String.format("%02d:%02d", m, s)
    }

    val activePhaseColor = if (isDrawing) AppleGold else Color(0xFF20D060)

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp),
        shape = RoundedCornerShape(14.dp),
        color = Color(0xFF120D0A),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.10f))
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
        // 1. REAL STUDIO STAGE (Exact 1206:636 studio frame matching docs/index.html)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1206f / 636f)
                .background(Color(0xFF0C0F15))
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                // Read physics tick so Canvas redraws in sync with the 3D physics loop
                val framePulse = physicsFrameTick
                if (framePulse >= 0L) {
                    drawStudioScene(
                        studioBitmap = studioBitmap,
                        globePhysics = globePhysics,
                        revealedBalls = revealedBalls,
                        settledBalls = settledBalls,
                        latestBall = latestBall,
                        isDrawing = isDrawing,
                        showZoomedPip = showZoomedPip,
                        airPhase = airPhase,
                        travelProgress = travelProgress.value,
                        totalLabel = strings.totalLabel,
                        includeTopFade = true,
                        quality = resolvedQuality,
                        cache = canvasCache
                    )
                }
            }

            // Top Meta Row matching `.studio-top-meta` (right-aligned round pill; clean unobscured canvas!)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = Color.Black.copy(alpha = 0.72f),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.20f))
                ) {
                    Text(
                        text = "KENO KN$roundNumber",
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            // Compact 4-icon Studio Control Dock matching `.studio-controls-dock` in docs/styles.css
            StudioControlsDock(
                isMuted = isMuted,
                isZoomActive = showZoomedPip,
                isFullscreen = isFullscreen,
                qualityMode = qualityMode,
                resolvedQuality = resolvedQuality,
                showQualityMenu = showQualityMenu,
                onToggleMute = onToggleMute,
                onToggleZoom = { manualZoomPip = !manualZoomPip },
                onToggleQualityMenu = { showQualityMenu = !showQualityMenu },
                onDismissQualityMenu = { showQualityMenu = false },
                onSelectQuality = { preset ->
                    qualityMode = preset
                    NovaPreferences.saveStudioQuality(context, preset.key)
                    showQualityMenu = false
                },
                onToggleFullscreen = {
                    showQualityMenu = false
                    isFullscreen = !isFullscreen
                },
                modifier = Modifier.align(Alignment.BottomEnd)
            )

            // Bottom Green Progress Bar
            val fraction = if (roundDurationSeconds > 0) {
                (secondsRemaining.toFloat() / roundDurationSeconds.toFloat()).coerceIn(0f, 1f)
            } else 1f
            Box(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .fillMaxWidth()
                    .height(3.dp)
                    .background(Color.Black.copy(alpha = 0.5f))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(fraction)
                        .height(3.dp)
                        .background(if (isDrawing) AppleGold else StudioGreenTimer)
                )
            }
        }

        // 2. STUDIO OVERLAY HUD BELOW CANVAS (Exact match to `.studio-overlay-hud` in docs/styles.css)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        0.0f to Color(0xFF100C09).copy(alpha = 0.50f),
                        0.35f to Color(0xFF0F1116),
                        1.0f to Color(0xFF0F1116)
                    )
                )
                .padding(10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // 64dp Countdown Ring
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.72f))
                    .border(4.dp, activePhaseColor, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = formattedTimer,
                    fontFamily = JetBrainsMonoFamily,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.sp,
                    color = Color.White
                )
            }

            // Phase Pill
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = Color.Black.copy(alpha = 0.75f),
                border = BorderStroke(1.dp, activePhaseColor)
            ) {
                Text(
                    text = if (isDrawing) strings.drawingInProgress else strings.placeYourBets,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 0.8.sp,
                    color = Color.White,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                )
            }

            // Live Result Card (matching `.live-result-card`)
            val activePage = if (isGuest) 0 else overlayPage
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = Color(0xFF0F1013).copy(alpha = 0.94f),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f))
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    // Header row: title + total on left, dot switchers on top-right
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = if (activePage == 0) {
                                    if (isDrawing) "${strings.currentLiveDrawTitle} (${settledBalls.size}/20)" else strings.lastGameResultTitle
                                } else {
                                    strings.lastGameWinningsTitle
                                },
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 13.sp,
                                color = Color.White
                            )
                            Text(
                                text = if (activePage == 0) "${strings.totalLabel} $runningTotal" else strings.top3Label,
                                fontFamily = JetBrainsMonoFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = Color(0xFF8C94A4)
                            )
                        }
                        if (!isGuest) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                listOf(0, 1).forEach { idx ->
                                    Box(
                                        modifier = Modifier
                                            .minimumInteractiveComponentSize()
                                            .size(28.dp)
                                            .clickable { overlayPage = idx },
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(12.dp)
                                                .clip(CircleShape)
                                                .background(if (activePage == idx) Color.White else Color.Transparent)
                                                .border(1.5.dp, Color.White, CircleShape)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(10.dp))

                    AnimatedContent(targetState = activePage, label = "resultOverlayPage") { page ->
                        if (page == 0) {
                            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                for (rowIdx in 0..1) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        for (colIdx in 0..9) {
                                            val ballIndex = rowIdx * 10 + colIdx
                                            val ballNum = displayed20Balls.getOrNull(ballIndex)
                                            Box(
                                                modifier = Modifier.weight(1f),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                if (ballNum != null) {
                                                    val isHit = ballNum in activeSelectedNumbers
                                                    StudioRedWhiteBallBadge(
                                                        number = ballNum,
                                                        isMatched = isHit,
                                                        size = 28.dp
                                                    )
                                                } else {
                                                    Box(
                                                        modifier = Modifier
                                                            .size(28.dp)
                                                            .clip(CircleShape)
                                                            .background(Color(0xFF1A1E26))
                                                            .border(1.dp, Color(0xFF2B3240), CircleShape)
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        } else {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                val medals = listOf(
                                    Triple(1, Color(0xFFF5B718), topThreeWinningsIqd.getOrElse(0) { 205292L }),
                                    Triple(2, Color(0xFFB8C0CC), topThreeWinningsIqd.getOrElse(1) { 110166L }),
                                    Triple(3, Color(0xFFD47B3D), topThreeWinningsIqd.getOrElse(2) { 83525L })
                                )
                                medals.forEach { (rank, medalColor, amount) ->
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Box(
                                            modifier = Modifier
                                                .size(22.dp)
                                                .clip(CircleShape)
                                                .background(medalColor),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = rank.toString(),
                                                fontWeight = FontWeight.ExtraBold,
                                                fontSize = 12.sp,
                                                color = Color.Black
                                            )
                                        }
                                        Spacer(Modifier.width(10.dp))
                                        Text(
                                            text = formatIqd(amount),
                                            fontFamily = JetBrainsMonoFamily,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        }
    }

    if (isFullscreen) {
        Dialog(
            onDismissRequest = { isFullscreen = false },
            properties = DialogProperties(
                usePlatformDefaultWidth = false,
                decorFitsSystemWindows = false
            )
        ) {
            BackHandler { isFullscreen = false }
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF07090D))
                    .statusBarsPadding()
                    .navigationBarsPadding(),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "KENO  KN$roundNumber",
                            fontFamily = JetBrainsMonoFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = AppleGold
                        )
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = Color(0xFF141922),
                            border = BorderStroke(1.dp, if (isDrawing) AppleGold else StudioGreenTimer)
                        ) {
                            Text(
                                text = if (isDrawing) "${strings.liveDrawShort} • ${settledBalls.size}/20" else formattedTimer,
                                fontFamily = JetBrainsMonoFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = if (isDrawing) AppleGold else Color.White,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(1206f / 636f)
                    ) {
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val framePulse = physicsFrameTick
                            if (framePulse >= 0L) {
                                drawStudioScene(
                                    studioBitmap = studioBitmap,
                                    globePhysics = globePhysics,
                                    revealedBalls = revealedBalls,
                                    settledBalls = settledBalls,
                                    latestBall = latestBall,
                                    isDrawing = isDrawing,
                                    showZoomedPip = showZoomedPip,
                                    airPhase = airPhase,
                                    travelProgress = travelProgress.value,
                                    totalLabel = strings.totalLabel,
                                    includeTopFade = false,
                                    quality = resolvedQuality,
                                    cache = canvasCache
                                )
                            }
                        }

                        StudioControlsDock(
                            isMuted = isMuted,
                            isZoomActive = showZoomedPip,
                            isFullscreen = true,
                            qualityMode = qualityMode,
                            resolvedQuality = resolvedQuality,
                            showQualityMenu = showQualityMenu,
                            onToggleMute = onToggleMute,
                            onToggleZoom = { manualZoomPip = !manualZoomPip },
                            onToggleQualityMenu = { showQualityMenu = !showQualityMenu },
                            onDismissQualityMenu = { showQualityMenu = false },
                            onSelectQuality = { preset ->
                                qualityMode = preset
                                NovaPreferences.saveStudioQuality(context, preset.key)
                                showQualityMenu = false
                            },
                            onToggleFullscreen = {
                                showQualityMenu = false
                                isFullscreen = false
                            },
                            modifier = Modifier.align(Alignment.BottomEnd)
                        )
                    }
                }
            }
        }
    }
}

/**
 * Sleek bottom-right control dock matching `.studio-controls-dock` in docs/index.html & docs/styles.css:
 * Mute / Unmute, Zoom Ball Tube, Quality gear with golden badge (`AUTO` -> resolved `4K`/`720P`/`480P`/`360P`/`OFF`), and Fullscreen.
 */
@Composable
private fun StudioControlsDock(
    isMuted: Boolean,
    isZoomActive: Boolean,
    isFullscreen: Boolean,
    qualityMode: StudioStreamQuality,
    resolvedQuality: StudioStreamQuality,
    showQualityMenu: Boolean,
    onToggleMute: () -> Unit,
    onToggleZoom: () -> Unit,
    onToggleQualityMenu: () -> Unit,
    onDismissQualityMenu: () -> Unit,
    onSelectQuality: (StudioStreamQuality) -> Unit,
    onToggleFullscreen: () -> Unit,
    modifier: Modifier = Modifier
) {
    val qualityBadgeText = if (qualityMode == StudioStreamQuality.AUTO) {
        resolvedQuality.badge
    } else if (qualityMode == StudioStreamQuality.OFF) {
        "OFF"
    } else {
        qualityMode.badge
    }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(topStart = 10.dp))
            .background(Color(0xFF0A0D13).copy(alpha = 0.90f))
            .border(1.dp, StudioBrassGold.copy(alpha = 0.38f), RoundedCornerShape(topStart = 10.dp))
            .padding(horizontal = 4.dp, vertical = 3.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            // 1. Sound Mute / Unmute
            StudioDockButton(
                active = false,
                muted = isMuted,
                testTag = "toggle_studio_mute_button",
                onClick = onToggleMute
            ) {
                Icon(
                    imageVector = if (isMuted) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                    contentDescription = "Mute / Unmute Sound",
                    tint = if (isMuted) Color.White.copy(alpha = 0.48f) else Color.White.copy(alpha = 0.92f),
                    modifier = Modifier.size(15.dp)
                )
            }

            // 2. Zoom Ball Tube (Videocam icon matching web SVG)
            StudioDockButton(
                active = isZoomActive,
                muted = false,
                testTag = "toggle_zoom_pip_button",
                onClick = onToggleZoom
            ) {
                Icon(
                    imageVector = Icons.Rounded.Videocam,
                    contentDescription = "Zoom Ball Tube",
                    tint = if (isZoomActive) StudioBrassGold else Color.White.copy(alpha = 0.92f),
                    modifier = Modifier.size(15.dp)
                )
            }

            // 3. Quality Gear with Gold Micro-Badge
            Box {
                StudioDockButton(
                    active = showQualityMenu || qualityMode != StudioStreamQuality.AUTO,
                    muted = qualityMode == StudioStreamQuality.OFF,
                    testTag = "toggle_studio_quality_button",
                    onClick = onToggleQualityMenu
                ) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = "Video Quality",
                            tint = if (showQualityMenu) StudioBrassGold else Color.White.copy(alpha = 0.92f),
                            modifier = Modifier
                                .size(14.dp)
                                .align(Alignment.Center)
                        )
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(top = 1.dp, end = 0.dp)
                                .clip(RoundedCornerShape(2.5.dp))
                                .background(StudioBrassGold.copy(alpha = 0.96f))
                                .padding(horizontal = 2.dp, vertical = 0.5.dp)
                        ) {
                            Text(
                                text = qualityBadgeText,
                                color = Color(0xFF111111),
                                fontSize = 5.5.sp,
                                lineHeight = 6.sp,
                                fontWeight = FontWeight.ExtraBold,
                                maxLines = 1
                            )
                        }
                    }
                }
                DropdownMenu(
                    expanded = showQualityMenu,
                    onDismissRequest = onDismissQualityMenu,
                    modifier = Modifier
                        .background(Color(0xFF0E1016).copy(alpha = 0.96f))
                        .border(1.dp, StudioBrassGold.copy(alpha = 0.48f), RoundedCornerShape(10.dp))
                ) {
                    StudioStreamQuality.entries.forEach { preset ->
                        val selected = qualityMode == preset
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = preset.label,
                                    color = if (selected) Color(0xFF111216) else Color.White.copy(alpha = 0.92f),
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            },
                            onClick = { onSelectQuality(preset) },
                            modifier = Modifier
                                .padding(horizontal = 4.dp, vertical = 1.dp)
                                .clip(RoundedCornerShape(7.dp))
                                .background(if (selected) Color(0xFFE5B63C) else Color.Transparent)
                        )
                    }
                }
            }

            // 4. Fullscreen toggle
            StudioDockButton(
                active = isFullscreen,
                muted = false,
                testTag = "toggle_studio_fullscreen_button",
                onClick = onToggleFullscreen
            ) {
                Icon(
                    imageVector = if (isFullscreen) Icons.Rounded.FullscreenExit else Icons.Rounded.Fullscreen,
                    contentDescription = "Fullscreen Live Game",
                    tint = if (isFullscreen) StudioBrassGold else Color.White.copy(alpha = 0.92f),
                    modifier = Modifier.size(15.dp)
                )
            }
        }
    }
}

@Composable
private fun StudioDockButton(
    active: Boolean,
    muted: Boolean,
    testTag: String,
    onClick: () -> Unit,
    content: @Composable () -> Unit
) {
    val bg = if (active) StudioBrassGold.copy(alpha = 0.16f) else Color.Transparent
    val borderColor = if (active) StudioBrassGold.copy(alpha = 0.50f) else Color.Transparent
    Box(
        modifier = Modifier
            .size(width = 30.dp, height = 26.dp)
            .clip(RoundedCornerShape(7.dp))
            .background(bg)
            .border(1.dp, borderColor, RoundedCornerShape(7.dp))
            .clickable(onClick = onClick)
            .testTag(testTag),
        contentAlignment = Alignment.Center
    ) {
        content()
    }
}

private class StudioCanvasCache {
    val globeClipPath = Path()
    val wideTubePath = Path()
    val pipClipPath = Path()
    val pipTubePath = Path()
    val sphereClipPath = Path()
    val textBounds = android.graphics.Rect()
    val numberPaint = android.graphics.Paint().apply {
        color = android.graphics.Color.rgb(18, 18, 22)
        textAlign = android.graphics.Paint.Align.CENTER
        isFakeBoldText = true
        isAntiAlias = true
    }
    val totalPaint = android.graphics.Paint().apply {
        color = android.graphics.Color.WHITE
        isFakeBoldText = true
        isAntiAlias = true
        setShadowLayer(5f, 0f, 2f, android.graphics.Color.argb(215, 0, 0, 0))
    }
    val totalLabelPaint = android.graphics.Paint().apply {
        color = android.graphics.Color.argb(225, 225, 227, 232)
        isFakeBoldText = false
        isAntiAlias = true
        setShadowLayer(5f, 0f, 2f, android.graphics.Color.argb(215, 0, 0, 0))
    }
}

private fun easeTubeTravel(tNorm: Float): Float {
    val t = tNorm.coerceIn(0f, 1f)
    if (t < 0.16f) {
        val u = t / 0.16f
        return 0.16f * (u * u * (2.2f - 1.2f * u))
    }
    val u = (t - 0.16f) / 0.84f
    val eased = 1f - Math.pow((1f - u).toDouble(), 2.15).toFloat()
    return 0.16f + 0.84f * eased
}

private fun DrawScope.drawStudioScene(
    studioBitmap: ImageBitmap,
    globePhysics: StudioGlobePhysics,
    revealedBalls: List<Int>,
    settledBalls: List<Int>,
    latestBall: Int?,
    isDrawing: Boolean,
    showZoomedPip: Boolean,
    airPhase: Float,
    travelProgress: Float,
    totalLabel: String,
    includeTopFade: Boolean,
    quality: StudioStreamQuality,
    cache: StudioCanvasCache
) {
    val w = size.width
    val h = size.height
    val imgQuality = if (quality == StudioStreamQuality.UHD_4K || quality == StudioStreamQuality.HD_720) {
        FilterQuality.High
    } else FilterQuality.Low

    // A. Full 1:1 Uncropped Photographic Lodge Studio (preserves full brass pedestal, bronze rim, suction cone & glass S-tube!)
    drawImage(
        image = studioBitmap,
        srcOffset = IntOffset.Zero,
        srcSize = IntSize(studioBitmap.width, studioBitmap.height),
        dstOffset = IntOffset.Zero,
        dstSize = IntSize(w.roundToInt(), h.roundToInt()),
        filterQuality = imgQuality
    )

    if (quality != StudioStreamQuality.OFF && quality != StudioStreamQuality.LD_360) {
        drawChristmasLights(w = w, h = h, airPhase = airPhase)
    }

    // Permanently erase baked-in static corner icons & top watermarks using clean adjacent studio pixels
    drawImage(
        image = studioBitmap,
        srcOffset = IntOffset((0.640f * studioBitmap.width).roundToInt(), (0.855f * studioBitmap.height).roundToInt()),
        srcSize = IntSize((0.175f * studioBitmap.width).roundToInt(), (0.138f * studioBitmap.height).roundToInt()),
        dstOffset = IntOffset((0.825f * w).roundToInt(), (0.855f * h).roundToInt()),
        dstSize = IntSize((0.176f * w).roundToInt(), (0.138f * h).roundToInt()),
        filterQuality = imgQuality
    )
    drawRect(
        brush = Brush.horizontalGradient(
            colors = listOf(Color(0xFF261910).copy(alpha = 0f), Color(0xFF1C130C).copy(alpha = 0.18f)),
            startX = 0.820f * w,
            endX = 0.855f * w
        ),
        topLeft = Offset(0.820f * w, 0.855f * h),
        size = Size(0.04f * w, 0.138f * h)
    )
    // Erase top-right baked KENO KN839863 badge
    drawImage(
        image = studioBitmap,
        srcOffset = IntOffset((0.790f * studioBitmap.width).roundToInt(), (0.068f * studioBitmap.height).roundToInt()),
        srcSize = IntSize((0.210f * studioBitmap.width).roundToInt(), (0.062f * studioBitmap.height).roundToInt()),
        dstOffset = IntOffset((0.785f * w).roundToInt(), 0),
        dstSize = IntSize((0.215f * w).roundToInt(), (0.064f * h).roundToInt()),
        filterQuality = imgQuality
    )
    // Erase top-left baked TVBET + green logo watermark
    drawImage(
        image = studioBitmap,
        srcOffset = IntOffset(0, (0.062f * studioBitmap.height).roundToInt()),
        srcSize = IntSize((0.155f * studioBitmap.width).roundToInt(), (0.060f * studioBitmap.height).roundToInt()),
        dstOffset = IntOffset.Zero,
        dstSize = IntSize((0.155f * w).roundToInt(), (0.060f * h).roundToInt()),
        filterQuality = imgQuality
    )

    // B. Pixel-Measured Crystal Globe Cavity (matched 1:1 to keno_studio_real_bg.jpg & docs/keno-studio.js!)
    val globeCx = 0.2688f * w
    val globeCy = 0.5385f * h
    val globeR = 0.1112f * w
    val globeBallR = 0.0079f * w

    val globeClip = cache.globeClipPath.apply {
        reset()
        addOval(Rect(globeCx - globeR, globeCy - globeR, globeCx + globeR, globeCy + globeR))
    }
    clipPath(globeClip) {
        // Soft dark lower cradle hides static baked-in photo ball pile so only ONE living pile exists!
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(
                    Color(0xFF120D0E).copy(alpha = 0.0f),
                    Color(0xFF181011).copy(alpha = 0.62f),
                    Color(0xFF120B0D).copy(alpha = 0.88f),
                    Color(0xFF0C0809).copy(alpha = 0.94f)
                ),
                startY = globeCy + globeR * 0.05f,
                endY = globeCy + globeR * 1.02f
            ),
            topLeft = Offset(globeCx - globeR, globeCy),
            size = Size(globeR * 2f, globeR)
        )

        if (isDrawing) {
            drawCircle(
                color = Color(0xFF140E0C).copy(alpha = 0.14f),
                radius = globeR,
                center = Offset(globeCx, globeCy)
            )
        }

        val sortedBalls = globePhysics.sortedBalls
        for (i in sortedBalls.indices) {
            val b = sortedBalls[i]
            val bx = globeCx + b.x * globeR
            val by = globeCy + b.y * globeR
            val depthNorm = (b.z + 1f) * 0.5f
            val bowlShade = if (b.y > 0.45f) maxOf(0.68f, 1f - (b.y - 0.45f) * 0.52f) else 1f
            val shade = (0.64f + 0.36f * depthNorm) * bowlShade
            val drawR = globeBallR * (0.88f + 0.14f * depthNorm)

            if (isDrawing && quality != StudioStreamQuality.OFF) {
                val px = globeCx + b.prevX * globeR
                val py = globeCy + b.prevY * globeR
                val dx = bx - px
                val dy = by - py
                if (hypot(dx, dy) > 0.5f) {
                    drawRealisticMultiFaceKenoBall(
                        center = Offset(bx - dx * 1.9f, by - dy * 1.9f),
                        radius = drawR * 0.94f,
                        number = b.number,
                        rotationRad = b.rot,
                        showDigits = false,
                        glassDepthAlpha = 0.20f,
                        inGlobe = true,
                        shade = shade * 0.85f,
                        cache = cache
                    )
                }
            }

            drawRealisticMultiFaceKenoBall(
                center = Offset(bx, by),
                radius = drawR,
                number = b.number,
                rotationRad = b.rot,
                showDigits = shade >= 0.78f,
                glassDepthAlpha = (0.82f + 0.16f * depthNorm).coerceIn(0.70f, 0.98f),
                inGlobe = true,
                shade = shade,
                cache = cache
            )
        }

        // Soft frosted dome mist (keeps suction cone clearly visible!)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0xFFF8F6F2).copy(alpha = 0.15f),
                    Color(0xFFDCDEDE).copy(alpha = 0.10f),
                    Color(0xFF413A38).copy(alpha = 0.18f),
                    Color(0xFF0C0908).copy(alpha = 0.42f)
                ),
                center = Offset(globeCx - globeR * 0.16f, globeCy - globeR * 0.22f),
                radius = globeR * 1.04f
            ),
            radius = globeR,
            center = Offset(globeCx, globeCy)
        )

        // Subtle curved upper-left studio reflection arc inside glass
        drawArc(
            color = Color.White.copy(alpha = 0.26f),
            startAngle = 202f,
            sweepAngle = 58f,
            useCenter = false,
            topLeft = Offset(globeCx - globeR * 0.90f, globeCy - globeR * 0.90f),
            size = Size(globeR * 1.80f, globeR * 1.80f),
            style = Stroke(width = (globeR * 0.020f).coerceAtLeast(1.4f), cap = StrokeCap.Round)
        )

        // Dual warm studio ceiling-lamp reflections (matches uploaded video!)
        drawRoundRect(
            color = Color(0xFFFFFCF0).copy(alpha = 0.42f),
            topLeft = Offset(globeCx - globeR * 0.20f, globeCy - globeR * 0.36f),
            size = Size(globeR * 0.16f, globeR * 0.13f),
            cornerRadius = CornerRadius(globeR * 0.03f, globeR * 0.03f)
        )
        drawCircle(
            color = Color(0xFFFFFCF0).copy(alpha = 0.52f),
            radius = globeR * 0.095f,
            center = Offset(globeCx + globeR * 0.19f, globeCy - globeR * 0.28f)
        )

        // Subtle suction funnel cone guide lines when air blower is active
        if (isDrawing) {
            val coneStroke = (globeR * 0.014f).coerceAtLeast(1f)
            drawLine(
                color = Color.White.copy(alpha = 0.28f),
                start = Offset(globeCx - globeR * 0.12f, globeCy - globeR * 0.02f),
                end = Offset(globeCx - globeR * 0.055f, globeCy - globeR * 0.42f),
                strokeWidth = coneStroke
            )
            drawLine(
                color = Color.White.copy(alpha = 0.28f),
                start = Offset(globeCx + globeR * 0.12f, globeCy - globeR * 0.02f),
                end = Offset(globeCx + globeR * 0.055f, globeCy - globeR * 0.42f),
                strokeWidth = coneStroke
            )
        }
    }

    // Sleek thin modern champagne-gold crystal globe rim border (requested by user!)
    drawCircle(
        color = Color(0xFF0E0A08).copy(alpha = 0.52f),
        radius = globeR * 1.008f,
        center = Offset(globeCx, globeCy),
        style = Stroke(width = (globeR * 0.026f).coerceAtLeast(2.2f))
    )
    drawCircle(
        brush = Brush.linearGradient(
            colors = listOf(
                Color(0xFFF2D694).copy(alpha = 0.65f),
                Color(0xFFB48E48).copy(alpha = 0.36f),
                Color(0xFFE8C67A).copy(alpha = 0.58f)
            ),
            start = Offset(globeCx - globeR, globeCy - globeR),
            end = Offset(globeCx + globeR, globeCy + globeR)
        ),
        radius = globeR * 1.002f,
        center = Offset(globeCx, globeCy),
        style = Stroke(width = (globeR * 0.013f).coerceAtLeast(1.2f))
    )

    // C. Smooth Bezier S-Tube Stacking + DstIn Glass Mask (zero fake painted rails over real photo!)
    val polyline = buildArcPolyline(w, h)
    val tubeBallR = 0.0074f * w
    val ballSpacing = tubeBallR * 2.02f
    val tubeMaskWidth = 0.0176f * w

    val wideTubePath = cache.wideTubePath.apply {
        reset()
        polyline.points.forEachIndexed { idx, pt ->
            if (idx == 0) moveTo(pt.x, pt.y) else lineTo(pt.x, pt.y)
        }
    }

    val tubeBalls = if (isDrawing) revealedBalls else emptyList()
    val tubeSettledCount = if (isDrawing && travelProgress < 0.94f) {
        (tubeBalls.size - 1).coerceAtLeast(0)
    } else {
        tubeBalls.size
    }

    val wideBallPositions = mutableListOf<Pair<Offset, Int>>()
    for (i in 0 until tubeSettledCount.coerceAtMost(20)) {
        val slotDist = (polyline.totalLength - tubeBallR * 1.15f - i * ballSpacing).coerceAtLeast(0f)
        val pos = polyline.sampleAtDistance(slotDist)
        wideBallPositions.add(pos to tubeBalls[i])
    }

    var flyingPos: Offset? = null
    if (isDrawing && latestBall != null && travelProgress < 0.94f) {
        val idx = (tubeBalls.size - 1).coerceAtLeast(0)
        val targetDist = (polyline.totalLength - tubeBallR * 1.15f - idx * ballSpacing).coerceAtLeast(0f)
        val eased = easeTubeTravel(travelProgress / 0.94f)
        flyingPos = polyline.sampleAtDistance(targetDist * eased)
    }

    // Mask wide tube balls strictly inside the real glass S-tube channel via DST_IN layer
    val wideCheckpoint = drawContext.canvas.nativeCanvas.saveLayer(0f, 0f, w, h, null)
    val isLastThree = tubeBalls.size >= 18
    wideBallPositions.forEachIndexed { i, (pos, num) ->
        drawRealisticMultiFaceKenoBall(
            center = pos,
            radius = tubeBallR,
            number = num,
            rotationRad = i * 0.72f,
            showDigits = true,
            glassDepthAlpha = 0.98f,
            drawShadow = true,
            glowColor = if (i >= 17 && quality != StudioStreamQuality.OFF && quality != StudioStreamQuality.LD_360) Color(0xFFFFD60A).copy(alpha = 0.34f) else null,
            cache = cache
        )
    }
    if (flyingPos != null && latestBall != null) {
        drawRealisticMultiFaceKenoBall(
            center = flyingPos,
            radius = tubeBallR,
            number = latestBall,
            rotationRad = travelProgress * 20f,
            showDigits = true,
            glassDepthAlpha = 0.99f,
            drawShadow = true,
            glowColor = if (isLastThree && quality != StudioStreamQuality.OFF && quality != StudioStreamQuality.LD_360) Color(0xFFFFD60A).copy(alpha = 0.50f) else null,
            cache = cache
        )
    }
    drawPath(
        path = wideTubePath,
        color = Color.White,
        style = Stroke(width = tubeMaskWidth, cap = StrokeCap.Round, join = StrokeJoin.Round),
        blendMode = BlendMode.DstIn
    )
    drawContext.canvas.nativeCanvas.restoreToCount(wideCheckpoint)

    // Ultra-subtle glass sheen over active tube channel (preserves real bronze tube walls!)
    if (wideBallPositions.isNotEmpty() || flyingPos != null) {
        drawPath(
            path = wideTubePath,
            color = Color.White.copy(alpha = 0.10f),
            style = Stroke(width = tubeMaskWidth * 0.88f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )
    }

    if (includeTopFade) {
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color(0xFF0A0C12).copy(alpha = 0.36f), Color.Transparent),
                startY = 0f,
                endY = h * 0.09f
            ),
            topLeft = Offset.Zero,
            size = Size(w, h * 0.09f)
        )
    }

    // D. Zoomed S-Tube PiP Camera Inset (pixel-matched to v_03_pip_open.jpg & crop_55_spot.jpg!)
    if (showZoomedPip) {
        val cropLeftN = 0.376f
        val cropTopN = 0.312f
        val cropRightN = 0.592f
        val cropBottomN = 0.642f

        val pipLeft = 0.542f * w
        val pipTop = 0.116f * h
        val pipWidth = 0.408f * w
        val pipHeight = 0.556f * h

        val cornerPx = h * 0.020f
        val pipRect = Rect(pipLeft, pipTop, pipLeft + pipWidth, pipTop + pipHeight)
        val pipClip = cache.pipClipPath.apply {
            reset()
            addRoundRect(RoundRect(pipRect, CornerRadius(cornerPx, cornerPx)))
        }

        clipPath(pipClip) {
            val srcX = (cropLeftN * studioBitmap.width).roundToInt()
            val srcY = (cropTopN * studioBitmap.height).roundToInt()
            val srcW = ((cropRightN - cropLeftN) * studioBitmap.width).roundToInt()
            val srcH = ((cropBottomN - cropTopN) * studioBitmap.height).roundToInt()

            drawImage(
                image = studioBitmap,
                srcOffset = IntOffset(srcX, srcY),
                srcSize = IntSize(srcW, srcH),
                dstOffset = IntOffset(pipLeft.roundToInt(), pipTop.roundToInt()),
                dstSize = IntSize(pipWidth.roundToInt(), pipHeight.roundToInt()),
                filterQuality = imgQuality
            )

            val scaleX = pipWidth / ((cropRightN - cropLeftN) * w)
            val scaleY = pipHeight / ((cropBottomN - cropTopN) * h)
            val avgScale = (scaleX + scaleY) * 0.5f
            val zoomBallR = tubeBallR * avgScale * 0.96f

            fun mapToPip(widePos: Offset): Offset {
                val nx = widePos.x / w
                val ny = widePos.y / h
                return Offset(
                    x = pipLeft + ((nx - cropLeftN) / (cropRightN - cropLeftN)) * pipWidth,
                    y = pipTop + ((ny - cropTopN) / (cropBottomN - cropTopN)) * pipHeight
                )
            }

            val pipTubePath = cache.pipTubePath.apply {
                reset()
                polyline.points.forEachIndexed { idx, pt ->
                    val mp = mapToPip(pt)
                    if (idx == 0) moveTo(mp.x, mp.y) else lineTo(mp.x, mp.y)
                }
            }

            // Mask zoomed PiP balls strictly inside the real zoomed glass tube channel
            val pipCheckpoint = drawContext.canvas.nativeCanvas.saveLayer(
                pipLeft,
                pipTop,
                pipLeft + pipWidth,
                pipTop + pipHeight,
                null
            )
            wideBallPositions.forEachIndexed { idx, (pos, num) ->
                val mapped = mapToPip(pos)
                if (mapped.x > pipLeft - zoomBallR && mapped.x < pipLeft + pipWidth + zoomBallR &&
                    mapped.y > pipTop - zoomBallR && mapped.y < pipTop + pipHeight + zoomBallR
                ) {
                    drawRealisticMultiFaceKenoBall(
                        center = mapped,
                        radius = zoomBallR,
                        number = num,
                        rotationRad = idx * 0.72f,
                        showDigits = true,
                        glassDepthAlpha = 0.99f,
                        drawShadow = true,
                        glowColor = if (idx >= 17 && quality != StudioStreamQuality.OFF && quality != StudioStreamQuality.LD_360) Color(0xFFFFD60A).copy(alpha = 0.36f) else null,
                        cache = cache
                    )
                }
            }

            if (flyingPos != null && latestBall != null) {
                val mappedFly = mapToPip(flyingPos)
                if (mappedFly.x > pipLeft - zoomBallR && mappedFly.x < pipLeft + pipWidth + zoomBallR &&
                    mappedFly.y > pipTop - zoomBallR && mappedFly.y < pipTop + pipHeight + zoomBallR
                ) {
                    drawRealisticMultiFaceKenoBall(
                        center = mappedFly,
                        radius = zoomBallR,
                        number = latestBall,
                        rotationRad = travelProgress * 20f,
                        showDigits = true,
                        glassDepthAlpha = 0.99f,
                        drawShadow = true,
                        glowColor = if (isLastThree && quality != StudioStreamQuality.OFF && quality != StudioStreamQuality.LD_360) Color(0xFFFFD60A).copy(alpha = 0.54f) else null,
                        cache = cache
                    )
                }
            }
            drawPath(
                path = pipTubePath,
                color = Color.White,
                style = Stroke(width = tubeMaskWidth * avgScale, cap = StrokeCap.Round, join = StrokeJoin.Round),
                blendMode = BlendMode.DstIn
            )
            drawContext.canvas.nativeCanvas.restoreToCount(pipCheckpoint)

            if (wideBallPositions.isNotEmpty() || flyingPos != null) {
                drawPath(
                    path = pipTubePath,
                    color = Color.White.copy(alpha = 0.10f),
                    style = Stroke(width = tubeMaskWidth * avgScale * 0.88f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                )
            }

            // Pure glossy spotlight badge & auto-fitted TOTAL/سەرجەم strictly inside the open gap between S-tube arms!
            val spotBall = settledBalls.lastOrNull()
            val spotCenter = Offset(pipLeft + pipWidth * 0.18f, pipTop + pipHeight * 0.595f)
            val spotRadius = pipHeight * 0.145f

            if (spotBall != null) {
                drawCircle(
                    color = Color.Black.copy(alpha = 0.52f),
                    radius = spotRadius * 1.08f,
                    center = spotCenter.copy(y = spotCenter.y + spotRadius * 0.11f)
                )
                drawRealisticMultiFaceKenoBall(
                    center = spotCenter,
                    radius = spotRadius,
                    number = spotBall,
                    rotationRad = 0f,
                    showDigits = true,
                    isSpotlight = true,
                    glowColor = if (isLastThree && quality != StudioStreamQuality.OFF && quality != StudioStreamQuality.LD_360) Color(0xFFFFD60A).copy(alpha = 0.55f) else null,
                    cache = cache
                )
            }

            if (settledBalls.isNotEmpty()) {
                val rawLabel = totalLabel.trim()
                val isRtlLabel = rawLabel.any { it in '\u0600'..'\u06FF' }
                val sumText = settledBalls.sum().toString()
                val maxSlotW = pipWidth * 0.35f
                var textSizePx = pipHeight * 0.072f
                val labelPart = if (isRtlLabel) ": $rawLabel" else "$rawLabel: "
                var labelW = 0f
                var sumW = 0f
                while (textSizePx > 9f) {
                    cache.totalLabelPaint.textSize = textSizePx
                    cache.totalPaint.textSize = textSizePx
                    labelW = cache.totalLabelPaint.measureText(labelPart)
                    sumW = cache.totalPaint.measureText(sumText)
                    if (labelW + sumW <= maxSlotW) break
                    textSizePx -= 1f
                }

                val tx = pipLeft + pipWidth * 0.33f
                val ty = pipTop + pipHeight * 0.625f
                val native = drawContext.canvas.nativeCanvas
                if (isRtlLabel) {
                    native.drawText(sumText, tx, ty, cache.totalPaint)
                    native.drawText(labelPart, tx + sumW + 6f, ty, cache.totalLabelPaint)
                } else {
                    native.drawText(labelPart, tx, ty, cache.totalLabelPaint)
                    native.drawText(sumText, tx + labelW, ty, cache.totalPaint)
                }
            }
        }

        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFFF0D38D), Color(0xFFC4963A), Color(0xFFE7C678)),
                start = Offset(pipLeft, pipTop),
                end = Offset(pipLeft + pipWidth, pipTop + pipHeight)
            ),
            topLeft = Offset(pipLeft, pipTop),
            size = Size(pipWidth, pipHeight),
            cornerRadius = CornerRadius(cornerPx, cornerPx),
            style = Stroke(width = (h * 0.0040f).coerceAtLeast(1.8f))
        )
    }
}

/**
 * 100% IMG_0311 Multi-Color Glossy 3D Keno Ball Badge
 */
@Composable
fun StudioRedWhiteBallBadge(
    number: Int,
    isMatched: Boolean = false,
    size: Dp = 28.dp
) {
    val badgeCache = remember { StudioCanvasCache() }
    Canvas(modifier = Modifier.size(size)) {
        val r = this.size.minDimension / 2f
        val center = Offset(r, r)
        drawRealisticMultiFaceKenoBall(
            center = center,
            radius = r,
            number = number,
            rotationRad = 0f,
            showDigits = true,
            isMatchedRing = isMatched,
            isSpotlight = true,
            cache = badgeCache
        )
    }
}

/**
 * Renders a 100% IMG_0311 Multi-Color Glossy 3D Keno Ball:
 * - Color matched to the Keno row (1..10 Green, 11..20 Lime, 21..30 Cyan, 31..40 Blue, 41..50 Yellow, 51..60 Orange, 61..70 Red, 71..80 Magenta)
 * - Front circular white number face + foreshortened side/top curved white windows
 * - Glossy studio specular glare
 */
private fun DrawScope.drawFaceDisc(
    cx: Float,
    cy: Float,
    rx: Float,
    ry: Float,
    angleDeg: Float,
    label: String?,
    fontSizePx: Float,
    alpha: Float,
    cache: StudioCanvasCache
) {
    val native = drawContext.canvas.nativeCanvas
    native.save()
    native.translate(cx, cy)
    native.rotate(angleDeg)

    // Subtle brushed silver-gray ring around every printed window (matches video balls!)
    drawOval(
        color = Color(0xFFAEB3BC).copy(alpha = alpha),
        topLeft = Offset(-rx * 1.14f, -ry * 1.14f),
        size = Size(rx * 2.28f, ry * 2.28f)
    )
    drawOval(
        color = Color(0xFFF4F5F7).copy(alpha = alpha),
        topLeft = Offset(-rx, -ry),
        size = Size(rx * 2f, ry * 2f)
    )
    if (label != null && minOf(rx, ry) >= 2.2f) {
        val paint = cache.numberPaint
        paint.textSize = fontSizePx.coerceAtLeast(4f)
        paint.alpha = (alpha * 255).roundToInt().coerceIn(0, 255)
        paint.getTextBounds(label, 0, label.length, cache.textBounds)
        native.drawText(label, 0f, -cache.textBounds.exactCenterY(), paint)
        paint.alpha = 255
    }
    native.restore()
}

/**
 * 100% Video-Exact Keno Ball Renderer:
 * - Standard ball (`isSpotlight = false`): Deep ruby-crimson sphere with 5 silver-rimmed white windows
 *   showing the ball's real number from multiple foreshortened angles (front, top, bottom, left, right)!
 * - Spotlight ball (`isSpotlight = true`): Clean pure ruby-red glossy sphere + single large centered white circle!
 */
private fun DrawScope.drawRealisticMultiFaceKenoBall(
    center: Offset,
    radius: Float,
    number: Int,
    rotationRad: Float,
    showDigits: Boolean,
    isMatchedRing: Boolean = false,
    isSpotlight: Boolean = false,
    glassDepthAlpha: Float = 1.0f,
    drawShadow: Boolean = false,
    glowColor: Color? = null,
    inGlobe: Boolean = false,
    shade: Float = 1.0f,
    cache: StudioCanvasCache
) {
    val pal = paletteForKenoNumber(number)

    if (drawShadow) {
        drawOval(
            color = Color.Black.copy(alpha = 0.44f * glassDepthAlpha),
            topLeft = Offset(center.x - radius * 0.86f, center.y + radius * 0.64f),
            size = Size(radius * 1.72f, radius * 0.48f)
        )
    }

    if (glowColor != null) {
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(glowColor, Color.Transparent),
                center = center,
                radius = radius * 1.85f
            ),
            radius = radius * 1.85f,
            center = center
        )
    }

    val sphereClip = cache.sphereClipPath.apply {
        reset()
        addOval(Rect(center.x - radius, center.y - radius, center.x + radius, center.y + radius))
    }

    clipPath(sphereClip) {
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    pal.highlight.copy(alpha = glassDepthAlpha),
                    pal.base.copy(alpha = glassDepthAlpha),
                    pal.deep.copy(alpha = glassDepthAlpha)
                ),
                center = Offset(
                    center.x - radius * if (isSpotlight) 0.28f else 0.28f,
                    center.y - radius * if (isSpotlight) 0.34f else 0.32f
                ),
                radius = radius * if (isSpotlight) 1.16f else 1.24f
            ),
            radius = radius,
            center = center
        )

        val label = if (showDigits && radius >= 4.0f) number.toString() else null

        if (isSpotlight) {
            val discR = radius * 0.56f
            drawCircle(
                color = Color.White.copy(alpha = glassDepthAlpha),
                radius = discR,
                center = center
            )
            drawCircle(
                color = Color(0xFFC8D4E4).copy(alpha = 0.72f * glassDepthAlpha),
                radius = discR,
                center = center,
                style = Stroke(width = (radius * 0.025f).coerceAtLeast(0.7f))
            )
            if (label != null) {
                val paint = cache.numberPaint
                paint.textSize = discR * 1.28f
                paint.alpha = (glassDepthAlpha * 255).roundToInt().coerceIn(0, 255)
                paint.getTextBounds(label, 0, label.length, cache.textBounds)
                drawContext.canvas.nativeCanvas.drawText(
                    label,
                    center.x,
                    center.y - cache.textBounds.exactCenterY(),
                    paint
                )
                paint.alpha = 255
            }
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color.White.copy(alpha = 0.52f * glassDepthAlpha), Color.Transparent),
                    center = Offset(center.x - radius * 0.18f, center.y - radius * 0.58f),
                    radius = radius * 0.62f
                ),
                radius = radius * 0.62f,
                center = Offset(center.x - radius * 0.18f, center.y - radius * 0.58f)
            )
        } else {
            val tiltDeg = (sin(rotationRad) * 16f)
            val shiftX = sin(rotationRad * 0.9f) * radius * 0.10f
            val shiftY = cos(rotationRad * 0.7f) * radius * 0.07f

            drawFaceDisc(center.x - radius * 0.04f + shiftX * 0.6f, center.y - radius * 0.69f, radius * 0.30f, radius * 0.17f, tiltDeg * 0.4f, label, radius * 0.28f, glassDepthAlpha, cache)
            drawFaceDisc(center.x + radius * 0.06f - shiftX * 0.6f, center.y + radius * 0.71f, radius * 0.29f, radius * 0.16f, -tiltDeg * 0.4f + 180f, label, radius * 0.26f, glassDepthAlpha, cache)
            drawFaceDisc(center.x - radius * 0.72f, center.y + radius * 0.04f + shiftY, radius * 0.18f, radius * 0.30f, -90f + tiltDeg * 0.3f, label, radius * 0.28f, glassDepthAlpha, cache)
            drawFaceDisc(center.x + radius * 0.72f, center.y - radius * 0.04f - shiftY, radius * 0.18f, radius * 0.30f, 90f + tiltDeg * 0.3f, label, radius * 0.28f, glassDepthAlpha, cache)

            val discR = radius * 0.41f
            drawFaceDisc(center.x + shiftX * 0.4f, center.y + shiftY * 0.4f, discR, discR, tiltDeg * 0.22f, label, discR * 1.24f, glassDepthAlpha, cache)

            if (shade < 0.99f) {
                drawRect(
                    color = Color(0xFF04070C).copy(alpha = ((1f - shade) * 0.62f).coerceIn(0f, 0.55f) * glassDepthAlpha),
                    topLeft = Offset(center.x - radius, center.y - radius),
                    size = Size(radius * 2f, radius * 2f)
                )
            }

            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color.White.copy(alpha = (if (inGlobe) 0.58f * shade else 0.78f) * glassDepthAlpha), Color.Transparent),
                    center = Offset(center.x - radius * 0.34f, center.y - radius * 0.38f),
                    radius = radius * 0.46f
                ),
                radius = radius * 0.46f,
                center = Offset(center.x - radius * 0.34f, center.y - radius * 0.38f)
            )
        }
    }

    drawCircle(
        color = when {
            isMatchedRing -> AppleEmerald
            inGlobe -> Color(0xFFD8E4F5).copy(alpha = 0.26f)
            isSpotlight -> Color(0xFFDCE8F8).copy(alpha = 0.42f)
            else -> Color(0xFFDCE8F8).copy(alpha = 0.38f)
        },
        radius = radius,
        center = center,
        style = Stroke(width = if (isMatchedRing) 2.dp.toPx() else (if (isSpotlight) 1.0f else 0.65f).dp.toPx())
    )
}

private data class StudioChristmasLight(
    val nx: Float,
    val ny: Float,
    val colorIndex: Int,
    val phaseOffset: Float
)

private val STUDIO_CHRISTMAS_LIGHTS = listOf(
    // Left Christmas tree
    StudioChristmasLight(0.114f, 0.148f, 1, 0.2f), StudioChristmasLight(0.098f, 0.205f, 0, 1.1f),
    StudioChristmasLight(0.128f, 0.220f, 2, 2.4f), StudioChristmasLight(0.084f, 0.275f, 3, 3.3f),
    StudioChristmasLight(0.112f, 0.288f, 1, 4.1f), StudioChristmasLight(0.138f, 0.305f, 4, 0.9f),
    StudioChristmasLight(0.070f, 0.355f, 5, 1.8f), StudioChristmasLight(0.102f, 0.365f, 0, 2.9f),
    StudioChristmasLight(0.132f, 0.378f, 2, 4.7f), StudioChristmasLight(0.156f, 0.402f, 1, 5.4f),
    StudioChristmasLight(0.064f, 0.440f, 2, 0.6f), StudioChristmasLight(0.094f, 0.452f, 4, 2.1f),
    StudioChristmasLight(0.124f, 0.465f, 3, 3.8f), StudioChristmasLight(0.152f, 0.488f, 0, 1.4f),
    StudioChristmasLight(0.058f, 0.530f, 1, 4.4f), StudioChristmasLight(0.088f, 0.542f, 5, 5.1f),
    StudioChristmasLight(0.120f, 0.555f, 2, 0.3f), StudioChristmasLight(0.148f, 0.575f, 4, 2.7f),
    StudioChristmasLight(0.062f, 0.615f, 0, 3.5f), StudioChristmasLight(0.098f, 0.625f, 1, 1.9f),
    StudioChristmasLight(0.134f, 0.635f, 3, 4.9f),
    // Left vertical pillar garland
    StudioChristmasLight(0.204f, 0.095f, 1, 0.7f), StudioChristmasLight(0.224f, 0.145f, 0, 2.3f),
    StudioChristmasLight(0.198f, 0.195f, 2, 3.9f), StudioChristmasLight(0.222f, 0.250f, 3, 5.2f),
    StudioChristmasLight(0.200f, 0.310f, 4, 1.5f), StudioChristmasLight(0.220f, 0.368f, 1, 2.8f),
    StudioChristmasLight(0.196f, 0.422f, 5, 4.2f),
    // Top shelves & wreath garlands
    StudioChristmasLight(0.375f, 0.075f, 1, 1.2f), StudioChristmasLight(0.420f, 0.085f, 0, 2.6f),
    StudioChristmasLight(0.478f, 0.055f, 2, 4.0f), StudioChristmasLight(0.525f, 0.068f, 1, 5.5f),
    StudioChristmasLight(0.585f, 0.072f, 3, 0.8f), StudioChristmasLight(0.635f, 0.088f, 4, 2.2f),
    StudioChristmasLight(0.682f, 0.105f, 0, 3.7f),
    // Right vertical pillar garland
    StudioChristmasLight(0.752f, 0.085f, 1, 0.4f), StudioChristmasLight(0.772f, 0.140f, 2, 1.9f),
    StudioChristmasLight(0.748f, 0.200f, 0, 3.2f), StudioChristmasLight(0.770f, 0.260f, 4, 4.6f),
    StudioChristmasLight(0.750f, 0.325f, 3, 5.8f), StudioChristmasLight(0.772f, 0.388f, 1, 1.3f),
    StudioChristmasLight(0.748f, 0.452f, 5, 2.7f), StudioChristmasLight(0.770f, 0.515f, 2, 4.1f),
    StudioChristmasLight(0.754f, 0.578f, 0, 5.3f),
    // Right window wreath & side garland
    StudioChristmasLight(0.905f, 0.250f, 1, 2.0f), StudioChristmasLight(0.928f, 0.275f, 2, 3.6f),
    StudioChristmasLight(0.910f, 0.315f, 0, 5.0f), StudioChristmasLight(0.915f, 0.465f, 4, 1.1f),
    StudioChristmasLight(0.942f, 0.485f, 1, 3.1f)
)

private val STUDIO_LIGHT_COLORS = listOf(
    Color(0xFFFF3B30), // warm red
    Color(0xFFFFD60A), // gold
    Color(0xFF30D158), // emerald
    Color(0xFF38BDF8), // cyan blue
    Color(0xFFFF9F0A), // amber
    Color(0xFFBF5AF2)  // violet
)

private fun DrawScope.drawChristmasLights(
    w: Float,
    h: Float,
    airPhase: Float
) {
    val baseR = 0.0085f * w
    val colorShift = ((airPhase / (2f * PI.toFloat())) * 2f).toInt()
    STUDIO_CHRISTMAS_LIGHTS.forEach { light ->
        val px = light.nx * w
        val py = light.ny * h
        val pulse = 0.34f + 0.66f * (0.5f + 0.5f * sin(airPhase * 2f + light.phaseOffset))
        val col = STUDIO_LIGHT_COLORS[(light.colorIndex + colorShift) % STUDIO_LIGHT_COLORS.size]
        val haloR = baseR * (1.25f + 0.45f * pulse)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color.White.copy(alpha = 0.88f * pulse),
                    col.copy(alpha = 0.82f * pulse),
                    col.copy(alpha = 0.28f * pulse),
                    Color.Transparent
                ),
                center = Offset(px, py),
                radius = haloR
            ),
            radius = haloR,
            center = Offset(px, py),
            blendMode = BlendMode.Screen
        )
    }
}


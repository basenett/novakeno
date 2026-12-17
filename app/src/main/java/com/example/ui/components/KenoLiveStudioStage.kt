package com.example.ui.components

import android.graphics.BitmapFactory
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
import androidx.compose.ui.graphics.Path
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

/**
 * 100% IMG_0311 Multi-Color Glossy 3D Keno Ball Palette matched to the 8 rows (1..80).
 */
private fun paletteForKenoNumber(number: Int): BallShadePalette {
    return when (((number - 1).coerceIn(0, 79)) / 10) {
        0 -> BallShadePalette(Color(0xFF6AFF6A), Color(0xFF1CA81C), Color(0xFF074207)) // 1..10 Green (Ball 2)
        1 -> BallShadePalette(Color(0xFFD2FF66), Color(0xFF8AD614), Color(0xFF396104)) // 11..20 Lime (Ball 9)
        2 -> BallShadePalette(Color(0xFF70F5FF), Color(0xFF00B8D4), Color(0xFF004F5E)) // 21..30 Cyan (Ball 4)
        3 -> BallShadePalette(Color(0xFF7596FF), Color(0xFF1B3AD6), Color(0xFF081459)) // 31..40 Royal Blue (Ball 6)
        4 -> BallShadePalette(Color(0xFFFFF275), Color(0xFFE0BA14), Color(0xFF665104)) // 41..50 Yellow (Ball 3)
        5 -> BallShadePalette(Color(0xFFFFB066), Color(0xFFF56A00), Color(0xFF6B2A00)) // 51..60 Orange (Ball 7)
        6 -> BallShadePalette(Color(0xFFFF666B), Color(0xFFD6181F), Color(0xFF5D0508)) // 61..70 Crimson Red (Ball 1)
        else -> BallShadePalette(Color(0xFFFF75CE), Color(0xFFD81B8A), Color(0xFF5E0639)) // 71..80 Magenta (Ball 5)
    }
}

// Calibrated centerline waypoints strictly inside the clear S-tube channel of keno_studio_real_bg.jpg (1206x636)
private val TUBE_WAYPOINTS = listOf(
    0.273f to 0.500f, // Suction nozzle inside glass globe
    0.273f to 0.144f, // Top of vertical neck
    0.294f to 0.144f, // Elbow into top rail
    0.542f to 0.242f, // End of top rail
    0.557f to 0.258f, // U-turn 1 top
    0.557f to 0.282f, // U-turn 1 mid
    0.540f to 0.298f, // U-turn 1 exit
    0.416f to 0.352f, // End of upper-middle rail
    0.401f to 0.368f, // U-turn 2 top
    0.401f to 0.396f, // U-turn 2 mid
    0.416f to 0.414f, // U-turn 2 exit
    0.540f to 0.478f, // End of lower-middle rail
    0.557f to 0.494f, // U-turn 3 top
    0.557f to 0.518f, // U-turn 3 mid
    0.538f to 0.536f, // U-turn 3 exit
    0.392f to 0.588f  // Bottom rail stopper at right side of globe
)

private data class StudioMixingBall(
    val number: Int,
    val phaseOffset: Float,
    val lane: Float,
    val speedFactor: Float,
    val bowlAngle: Float,
    val bowlDepth: Float
)

private data class ArcPolyline(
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

private fun buildArcPolyline(w: Float, h: Float): ArcPolyline {
    val pts = TUBE_WAYPOINTS.map { (nx, ny) -> Offset(nx * w, ny * h) }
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
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val strings = remember(language) { stringsFor(language) }
    val studioBitmap = remember(context) {
        BitmapFactory.decodeResource(context.resources, R.drawable.keno_studio_real_bg).asImageBitmap()
    }

    var overlayPage by remember { mutableIntStateOf(0) } // 0 = 20-ball results, 1 = Top 3 winnings
    var manualZoomPip by remember { mutableStateOf(false) }
    val showZoomedPip = isDrawing || manualZoomPip

    // Realistic 2.25s glide along S-tube + 0.45s spotlight settle per 2.7s ball draw!
    val travelProgress = remember { Animatable(1f) }
    val latestBall = revealedBalls.lastOrNull()
    LaunchedEffect(revealedBalls.size) {
        if (revealedBalls.isNotEmpty() && isDrawing) {
            travelProgress.snapTo(0f)
            travelProgress.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 2250, easing = LinearEasing)
            )
        } else {
            travelProgress.snapTo(1f)
        }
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

    // Organic bowl-shaped coordinates so resting balls look nestled cleanly at the bottom of the smaller dome!
    val mixingBalls = remember {
        (1..42).map { idx ->
            val frac = (idx - 1) / 41f
            StudioMixingBall(
                number = ((idx * 17 + 3) % 80) + 1,
                phaseOffset = (idx * 0.57f) % (2f * PI.toFloat()),
                lane = ((idx % 7) - 3) / 3f,
                speedFactor = 0.78f + ((idx * 11) % 7) * 0.12f,
                bowlAngle = (0.22f + frac * 2.70f), // bottom arc (radians 0.22..2.92)
                bowlDepth = 0.56f + ((idx * 13) % 34) / 100f
            )
        }
    }

    val displayed20Balls = remember(isDrawing, revealedBalls, lastCompletedRound) {
        if (isDrawing || revealedBalls.isNotEmpty()) revealedBalls
        else lastCompletedRound?.drawnNumbers.orEmpty()
    }
    val runningTotal = remember(displayed20Balls) { displayed20Balls.sum() }

    val formattedTimer = remember(secondsRemaining) {
        val m = (secondsRemaining / 60).coerceAtLeast(0)
        val s = (secondsRemaining % 60).coerceAtLeast(0)
        String.format("%02d:%02d", m, s)
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(Color(0xFF0A0C10))
    ) {
        // 1. REAL STUDIO STAGE (Exact 1206:636 studio frame matching IMG_0302..0310!)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1206f / 636f)
                .clip(RoundedCornerShape(bottomStart = 6.dp, bottomEnd = 6.dp))
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val w = size.width
                val h = size.height

                // A. Real Photographic Lodge Studio + Crystal Globe + Brass Base + S-Tube
                drawImage(
                    image = studioBitmap,
                    srcOffset = IntOffset.Zero,
                    srcSize = IntSize(studioBitmap.width, studioBitmap.height),
                    dstOffset = IntOffset.Zero,
                    dstSize = IntSize(w.roundToInt(), h.roundToInt())
                )

                // Live colorful twinkling bulbs on studio Christmas trees & garlands
                drawChristmasLights(w = w, h = h, airPhase = airPhase)

                // Mask top corners cleanly so no old text peeks behind NOVAKENO / KENO KN...
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color(0xFF0B0E14).copy(alpha = 0.92f), Color.Transparent)
                    ),
                    topLeft = Offset.Zero,
                    size = Size(w, h * 0.11f)
                )

                // B. Realistic Swirling Multi-Color 3D Balls Inside the Frosted Crystal Globe
                // Slightly smaller radius & ball scale so globe feels well-proportioned and realistic
                val globeCx = 0.2685f * w
                val globeCy = 0.556f * h
                val globeR = 0.095f * w
                val globeBallR = 0.0064f * w

                val globeClip = Path().apply {
                    addOval(Rect(globeCx - globeR, globeCy - globeR, globeCx + globeR, globeCy + globeR))
                }
                clipPath(globeClip) {
                    // Subtle frosted inner darkening during active draw so swirling multi-color balls pop organically
                    if (isDrawing) {
                        drawCircle(
                            color = Color(0xFF1A1412).copy(alpha = 0.22f),
                            radius = globeR,
                            center = Offset(globeCx, globeCy)
                        )
                    }

                    mixingBalls.forEach { pt ->
                        val pos = if (isDrawing) {
                            // Turbulent 3D air-blower fountain inside the crystal globe (matches IMG_0307!)
                            val t = (airPhase * pt.speedFactor + pt.phaseOffset) % (2f * PI.toFloat())
                            val lift = sin(t)
                            val spread = cos(t * 0.72f + pt.lane)
                            val bx = globeCx + spread * (globeR * 0.76f) + pt.lane * globeR * 0.12f
                            val by = globeCy + lift * (globeR * 0.70f) + globeR * 0.10f
                            Offset(bx, by)
                        } else {
                            // Organic curved mound nestled softly at the bottom curve of the globe
                            val jitterX = sin(airPhase + pt.phaseOffset) * (globeR * 0.015f)
                            val jitterY = cos(airPhase * 1.2f + pt.phaseOffset) * (globeR * 0.012f)
                            val bx = globeCx + cos(pt.bowlAngle) * (globeR * 0.68f * pt.bowlDepth) + jitterX
                            val by = globeCy + globeR * 0.24f + sin(pt.bowlAngle) * (globeR * 0.52f * pt.bowlDepth) + jitterY
                            Offset(bx, by)
                        }
                        drawRealisticMultiFaceKenoBall(
                            center = pos,
                            radius = globeBallR,
                            number = pt.number,
                            rotationRad = if (isDrawing) airPhase * pt.speedFactor else pt.phaseOffset,
                            showDigits = true,
                            glassDepthAlpha = if (isDrawing) 0.90f else 0.78f
                        )
                    }

                    // Frosted curved glass dome mist OVER the internal balls so they sit physically INSIDE the glass!
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                Color(0xFFF3EFE8).copy(alpha = 0.28f),
                                Color(0xFFCED5DD).copy(alpha = 0.14f),
                                Color(0xFF141820).copy(alpha = 0.22f)
                            ),
                            center = Offset(globeCx - globeR * 0.25f, globeCy - globeR * 0.25f),
                            radius = globeR * 1.15f
                        ),
                        radius = globeR,
                        center = Offset(globeCx, globeCy)
                    )
                }

                // C. Arc-Length Parameterized S-Tube Stacking + Smooth 2.25s Rolling Physics
                val polyline = buildArcPolyline(w, h)
                val tubeBallR = 0.0074f * w
                val ballSpacing = tubeBallR * 2.04f

                val tubeBalls = if (isDrawing || revealedBalls.isNotEmpty()) revealedBalls else emptyList()
                val settledCount = if (isDrawing && travelProgress.value < 0.94f) {
                    (tubeBalls.size - 1).coerceAtLeast(0)
                } else {
                    tubeBalls.size
                }

                val wideBallPositions = mutableListOf<Pair<Offset, Int>>()
                for (i in 0 until settledCount.coerceAtMost(20)) {
                    val slotDist = (polyline.totalLength - tubeBallR * 0.8f - i * ballSpacing).coerceAtLeast(0f)
                    val pos = polyline.sampleAtDistance(slotDist)
                    wideBallPositions.add(pos to tubeBalls[i])
                    drawRealisticMultiFaceKenoBall(
                        center = pos,
                        radius = tubeBallR,
                        number = tubeBalls[i],
                        rotationRad = i * 0.7f,
                        showDigits = true,
                        glassDepthAlpha = 0.92f
                    )
                }

                // Active ejecting ball rolling smoothly along the full S-tube path (2.25s travel!)
                var flyingPos: Offset? = null
                if (isDrawing && latestBall != null && travelProgress.value < 0.94f) {
                    val idx = (tubeBalls.size - 1).coerceAtLeast(0)
                    val targetDist = (polyline.totalLength - tubeBallR * 0.8f - idx * ballSpacing).coerceAtLeast(0f)
                    val normalizedMove = (travelProgress.value / 0.94f).coerceIn(0f, 1f)
                    val eased = normalizedMove * normalizedMove * (3f - 2f * normalizedMove)
                    val curDist = targetDist * eased
                    val pos = polyline.sampleAtDistance(curDist)
                    flyingPos = pos
                    drawRealisticMultiFaceKenoBall(
                        center = pos,
                        radius = tubeBallR * 1.03f,
                        number = latestBall,
                        rotationRad = curDist / tubeBallR,
                        showDigits = true
                    )
                }

                // D. ZOOMED S-TUBE PiP CAMERA INSET (Calibrated cleanly to IMG_0307!)
                if (showZoomedPip) {
                    val cropLeftN = 0.386f
                    val cropTopN = 0.368f
                    val cropRightN = 0.582f
                    val cropBottomN = 0.624f

                    val pipLeft = 0.544f * w
                    val pipTop = 0.112f * h
                    val pipWidth = 0.402f * w
                    val pipHeight = 0.526f * h

                    val pipRect = Rect(pipLeft, pipTop, pipLeft + pipWidth, pipTop + pipHeight)
                    val pipClip = Path().apply {
                        addRoundRect(RoundRect(pipRect, CornerRadius(10.dp.toPx(), 10.dp.toPx())))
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
                            dstSize = IntSize(pipWidth.roundToInt(), pipHeight.roundToInt())
                        )

                        val scaleX = pipWidth / ((cropRightN - cropLeftN) * w)
                        val scaleY = pipHeight / ((cropBottomN - cropTopN) * h)
                        val zoomBallR = tubeBallR * ((scaleX + scaleY) * 0.5f) * 0.96f

                        fun mapToPip(widePos: Offset): Offset {
                            val nx = widePos.x / w
                            val ny = widePos.y / h
                            return Offset(
                                x = pipLeft + ((nx - cropLeftN) / (cropRightN - cropLeftN)) * pipWidth,
                                y = pipTop + ((ny - cropTopN) / (cropBottomN - cropTopN)) * pipHeight
                            )
                        }

                        wideBallPositions.forEachIndexed { idx, (pos, num) ->
                            val mapped = mapToPip(pos)
                            if (mapped.x > pipLeft - zoomBallR && mapped.x < pipLeft + pipWidth + zoomBallR &&
                                mapped.y > pipTop - zoomBallR && mapped.y < pipTop + pipHeight + zoomBallR
                            ) {
                                drawRealisticMultiFaceKenoBall(
                                    center = mapped,
                                    radius = zoomBallR,
                                    number = num,
                                    rotationRad = idx * 0.65f,
                                    showDigits = true,
                                    glassDepthAlpha = 0.94f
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
                                    radius = zoomBallR * 1.03f,
                                    number = latestBall,
                                    rotationRad = travelProgress.value * 18f,
                                    showDigits = true
                                )
                            }
                        }

                        // Spotlight Multi-Color 3D Ball + "TOTAL: XXX" in open gap inside PiP
                        val showSpotlight = latestBall != null && (!isDrawing || travelProgress.value >= 0.72f)
                        val spotBall = latestBall ?: tubeBalls.lastOrNull()
                        val spotCenter = Offset(pipLeft + pipWidth * 0.22f, pipTop + pipHeight * 0.515f)
                        val spotRadius = pipHeight * 0.135f

                        if (showSpotlight && spotBall != null) {
                            drawCircle(
                                color = Color.Black.copy(alpha = 0.55f),
                                radius = spotRadius * 1.1f,
                                center = spotCenter.copy(y = spotCenter.y + 3.dp.toPx())
                            )
                            drawRealisticMultiFaceKenoBall(
                                center = spotCenter,
                                radius = spotRadius,
                                number = spotBall,
                                rotationRad = 0.1f,
                                showDigits = true,
                                isSpotlight = true
                            )
                        }

                        if (tubeBalls.isNotEmpty()) {
                            val totalPaint = android.graphics.Paint().apply {
                                color = android.graphics.Color.WHITE
                                textSize = pipHeight * 0.088f
                                isFakeBoldText = true
                                isAntiAlias = true
                                setShadowLayer(4f, 0f, 2f, android.graphics.Color.BLACK)
                            }
                            drawContext.canvas.nativeCanvas.drawText(
                                "${strings.totalLabel}: ${tubeBalls.sum()}",
                                pipLeft + pipWidth * 0.35f,
                                pipTop + pipHeight * 0.54f,
                                totalPaint
                            )
                        }
                    }

                    drawRoundRect(
                        color = StudioBrassGold,
                        topLeft = Offset(pipLeft, pipTop),
                        size = Size(pipWidth, pipHeight),
                        cornerRadius = CornerRadius(10.dp.toPx(), 10.dp.toPx()),
                        style = Stroke(width = 2.dp.toPx())
                    )
                }
            }

            // Top Bar: Brand Pill | Compact Timer (when Zoom PiP open) | Round Tag
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 5.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xFF0B0E14)
                    ) {
                        Text(
                            text = "NOVAKENO",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 10.sp
                            ),
                            color = AppleGold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(StudioGreenTimer)
                            .border(1.dp, Color.White.copy(alpha = 0.7f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Text("K", fontSize = 9.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                    }
                }

                if (showZoomedPip) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = Color(0xFF0B0E14).copy(alpha = 0.88f),
                        border = BorderStroke(1.dp, if (isDrawing) AppleGold else StudioGreenTimer)
                    ) {
                        Text(
                            text = if (isDrawing) "${strings.liveDrawShort} • ${revealedBalls.size}/20" else "$formattedTimer • ${strings.placeBetsShort}",
                            fontFamily = JetBrainsMonoFamily,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isDrawing) AppleGold else Color.White,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp)
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(5.dp),
                    color = Color(0xFF0B0E14),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.25f))
                ) {
                    Text(
                        text = "KENO  KN$roundNumber",
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }

            // Center Circular Green 3-Minute Timer (Shown cleanly when Zoom PiP is closed, zero overlap!)
            if (!showZoomedPip) {
                Column(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(top = 12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF0E1318).copy(alpha = 0.88f))
                            .border(3.5.dp, StudioGreenTimer, CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = formattedTimer,
                            fontFamily = JetBrainsMonoFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = Color.White
                        )
                    }
                    Spacer(Modifier.height(3.dp))
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = Color.Black.copy(alpha = 0.80f),
                        border = BorderStroke(1.dp, StudioGreenTimer.copy(alpha = 0.85f))
                    ) {
                        Text(
                            text = if (isDrawing) strings.drawingInProgress else strings.placeYourBets,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            // Bottom-Right Studio Camera & Audio Controls (48dp touch targets)
            Row(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 2.dp, bottom = 2.dp),
                horizontalArrangement = Arrangement.spacedBy(0.dp)
            ) {
                IconButton(
                    onClick = onToggleMute,
                    modifier = Modifier.testTag("toggle_studio_mute_button")
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.62f))
                            .border(
                                1.dp,
                                if (isMuted) Color.White.copy(alpha = 0.25f) else StudioBrassGold.copy(alpha = 0.85f),
                                CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isMuted) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                            contentDescription = "Toggle Studio Sound",
                            tint = if (isMuted) Color.White.copy(alpha = 0.65f) else StudioBrassGold,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
                IconButton(
                    onClick = { manualZoomPip = !manualZoomPip },
                    modifier = Modifier.testTag("toggle_zoom_pip_button")
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.62f))
                            .border(
                                1.dp,
                                if (showZoomedPip) StudioBrassGold.copy(alpha = 0.85f) else Color.White.copy(alpha = 0.25f),
                                CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (showZoomedPip) Icons.Rounded.ZoomIn else Icons.Rounded.CameraAlt,
                            contentDescription = "Toggle Close-up Tube Zoom",
                            tint = if (showZoomedPip) StudioBrassGold else Color.White.copy(alpha = 0.9f),
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }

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

        // 2. 20-BALL LIVE RESULT BOX BELOW STAGE (Multi-colored IMG_0311 balls matching Grid!)
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 8.dp)
                .clickable { overlayPage = (overlayPage + 1) % 2 },
            shape = RoundedCornerShape(10.dp),
            color = Color(0xFF0C0E12),
            border = BorderStroke(1.dp, StudioBrassGold.copy(alpha = 0.45f))
        ) {
            Column(modifier = Modifier.padding(12.dp)) {
                AnimatedContent(targetState = overlayPage, label = "resultOverlayPage") { page ->
                    if (page == 0) {
                        Column {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = if (isDrawing) "${strings.currentLiveDrawTitle} (${revealedBalls.size}/20)" else strings.lastGameResultTitle,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    color = Color.White
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Rounded.Schedule,
                                        contentDescription = null,
                                        tint = Color.White.copy(alpha = 0.7f),
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = "${strings.totalLabel} $runningTotal",
                                        fontFamily = JetBrainsMonoFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = AppleGold
                                    )
                                }
                            }
                            Spacer(Modifier.height(10.dp))

                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                for (rowIdx in 0..1) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(5.dp)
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
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = strings.lastGameWinningsTitle,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    color = Color.White
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Rounded.EmojiEvents,
                                        contentDescription = null,
                                        tint = Color.White,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = strings.top3Label,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = Color.White
                                    )
                                }
                            }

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

                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    repeat(2) { idx ->
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 3.dp)
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(if (overlayPage == idx) Color.White else Color(0xFF474E5D))
                        )
                    }
                }
            }
        }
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
            isSpotlight = true
        )
    }
}

/**
 * Renders a 100% IMG_0311 Multi-Color Glossy 3D Keno Ball:
 * - Color matched to the Keno row (1..10 Green, 11..20 Lime, 21..30 Cyan, 31..40 Blue, 41..50 Yellow, 51..60 Orange, 61..70 Red, 71..80 Magenta)
 * - Front circular white number face + foreshortened side/top curved white windows
 * - Glossy studio specular glare
 */
private fun DrawScope.drawRealisticMultiFaceKenoBall(
    center: Offset,
    radius: Float,
    number: Int,
    rotationRad: Float,
    showDigits: Boolean,
    isMatchedRing: Boolean = false,
    isSpotlight: Boolean = false,
    glassDepthAlpha: Float = 1.0f
) {
    val pal = paletteForKenoNumber(number)

    val sphereClip = Path().apply {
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
                center = Offset(center.x - radius * 0.30f, center.y - radius * 0.32f),
                radius = radius * 1.35f
            ),
            radius = radius,
            center = center
        )

        val sideShift = sin(rotationRad) * radius * 0.12f
        if (!isSpotlight) {
            drawOval(
                color = Color(0xFFEAECEF).copy(alpha = 0.85f * glassDepthAlpha),
                topLeft = Offset(center.x - radius * 0.78f + sideShift, center.y - radius * 0.86f),
                size = Size(radius * 0.56f, radius * 0.34f)
            )
            drawOval(
                color = Color(0xFFEAECEF).copy(alpha = 0.82f * glassDepthAlpha),
                topLeft = Offset(center.x + radius * 0.44f - sideShift, center.y - radius * 0.14f),
                size = Size(radius * 0.46f, radius * 0.58f)
            )
        } else {
            drawOval(
                color = Color.White.copy(alpha = 0.72f * glassDepthAlpha),
                topLeft = Offset(center.x - radius * 0.92f, center.y - radius * 0.25f),
                size = Size(radius * 0.26f, radius * 0.46f)
            )
            drawOval(
                color = Color.White.copy(alpha = 0.72f * glassDepthAlpha),
                topLeft = Offset(center.x + radius * 0.66f, center.y - radius * 0.65f),
                size = Size(radius * 0.32f, radius * 0.28f)
            )
        }

        val discOffset = if (isSpotlight) Offset.Zero else Offset(-radius * 0.08f, radius * 0.06f)
        val discCenter = center + discOffset
        val discR = radius * if (isSpotlight) 0.54f else 0.45f
        drawCircle(
            color = Color(0xFFFAFAFA).copy(alpha = glassDepthAlpha),
            radius = discR,
            center = discCenter
        )

        if (showDigits && radius >= 4.5f) {
            val paint = android.graphics.Paint().apply {
                color = android.graphics.Color.rgb(18, 18, 22)
                textAlign = android.graphics.Paint.Align.CENTER
                textSize = discR * 1.24f
                isFakeBoldText = true
                isAntiAlias = true
            }
            val textBounds = android.graphics.Rect()
            val label = number.toString()
            paint.getTextBounds(label, 0, label.length, textBounds)
            drawContext.canvas.nativeCanvas.drawText(
                label,
                discCenter.x,
                discCenter.y - textBounds.exactCenterY(),
                paint
            )
        }

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color.White.copy(alpha = 0.78f * glassDepthAlpha), Color.Transparent),
                center = Offset(center.x - radius * 0.36f, center.y - radius * 0.38f),
                radius = radius * 0.42f
            ),
            radius = radius * 0.42f,
            center = Offset(center.x - radius * 0.36f, center.y - radius * 0.38f)
        )
    }

    drawCircle(
        color = if (isMatchedRing) AppleEmerald else Color.White.copy(alpha = 0.28f),
        radius = radius,
        center = center,
        style = Stroke(width = if (isMatchedRing) 2.dp.toPx() else 0.6.dp.toPx())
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


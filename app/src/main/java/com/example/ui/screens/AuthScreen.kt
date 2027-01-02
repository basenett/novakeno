package com.example.ui.screens

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import com.example.R
import com.example.auth.AuthApiClient
import com.example.auth.attemptAutoSignIn
import com.example.auth.completePendingOAuthIfAny
import com.example.auth.onGoogleSignInClicked
import com.example.localization.AppLanguage
import com.example.localization.ErrorFallback
import com.example.localization.authSuiteCopyFor
import com.example.localization.friendlyErrorMessage
import com.example.localization.guestAccessCopyFor
import com.example.localization.stringsFor
import com.example.model.GameConfig
import com.example.ui.components.CreateAccountModalDialog
import com.example.ui.components.ForgotPasswordModalDialog
import com.example.ui.components.LegalDocType
import com.example.ui.components.LegalDocumentDialog
import com.example.ui.components.OtpVerificationModalDialog
import com.example.ui.components.SignInModalDialog
import com.example.ui.theme.InterFontFamily
import com.example.data.SupabaseAuthManager
import com.example.data.SupabaseConfig
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private val ChipAccentBlueDark = Color(0xFF60A5FA)
private val ChipAccentBlueLight = Color(0xFF2563EB)
private val GoldAccentDark = Color(0xFFF5B731)
private val GoldAccentLight = Color(0xFFB46900)
private val AuthErrorRed = Color(0xFFFF453A)

private enum class MinimalLegalDoc {
    TERMS,
    PRIVACY
}

private data class FloatingBallSpec(
    val number: Int,
    val xFrac: Float,
    val yFrac: Float,
    val radiusDp: Float,
    val hiColor: Color,
    val loColor: Color,
    val driftPhase: Int
)

private val FLOATING_KENO_BALLS = listOf(
    FloatingBallSpec(7, 0.06f, 0.14f, 27f, Color(0xFF6EE7B7), Color(0xFF10B981), 0),
    FloatingBallSpec(24, 0.94f, 0.17f, 30f, Color(0xFF67E8F9), Color(0xFF0EA5E9), 1),
    FloatingBallSpec(38, 0.04f, 0.49f, 23f, Color(0xFFA5B4FC), Color(0xFF4F46E5), 2),
    FloatingBallSpec(46, 0.96f, 0.54f, 25f, Color(0xFFFDE047), Color(0xFFD97706), 0),
    FloatingBallSpec(59, 0.09f, 0.85f, 28f, Color(0xFFFDBA74), Color(0xFFEA580C), 1),
    FloatingBallSpec(68, 0.91f, 0.84f, 26f, Color(0xFFFB7185), Color(0xFFE11D48), 2)
)

@Composable
fun AuthScreen(
    language: AppLanguage,
    isDarkMode: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    onPrepareSignupExtras: (displayName: String?, promoCode: String?) -> Unit,
    onAuthSuccess: () -> Unit,
    onBackToLiveKeno: (() -> Unit)? = null,
    noticeMessage: String? = null
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) {
        runCatching { CredentialManager.create(context) }.getOrNull()
    }
    val strings = remember(language) { stringsFor(language) }
    val authCopy = remember(language) { authSuiteCopyFor(language) }
    val guestCopy = remember(language) { guestAccessCopyFor(language) }

    var visible by remember { mutableStateOf(false) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var modalError by remember { mutableStateOf<String?>(null) }
    var modalSuccess by remember { mutableStateOf<String?>(null) }
    var autoSignInJob by remember { mutableStateOf<Job?>(null) }

    var showLanguageMenu by remember { mutableStateOf(false) }
    var activeModal by remember { mutableStateOf<String?>(null) } // null | "signin" | "register" | "otp" | "forgot"
    var pendingRegEmail by remember { mutableStateOf("") }
    var pendingRegFullName by remember { mutableStateOf("") }
    var pendingRegUsername by remember { mutableStateOf("") }
    var pendingRegDob by remember { mutableStateOf("") }
    var pendingRegPassword by remember { mutableStateOf("") }
    var pendingRegPromo by remember { mutableStateOf("") }
    var forgotStep by remember { mutableStateOf(1) }
    var forgotEmail by remember { mutableStateOf("") }
    var forgotResetToken by remember { mutableStateOf("") }
    var activeLegalDoc by remember { mutableStateOf<MinimalLegalDoc?>(null) }

    // Gradient stops (never pure black, never pure white)
    val gradTop by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF0B1026) else Color(0xFFEEF3FF),
        animationSpec = tween(260),
        label = "auth_grad_top"
    )
    val gradMid by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF1A1240) else Color(0xFFF7F1FF),
        animationSpec = tween(260),
        label = "auth_grad_mid"
    )
    val gradBottom by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF0E2A47) else Color(0xFFE9F7F5),
        animationSpec = tween(260),
        label = "auth_grad_bottom"
    )

    val chipSurfaceColor by animateColorAsState(
        targetValue = if (isDarkMode) Color.White.copy(alpha = 0.11f) else Color.White.copy(alpha = 0.72f),
        animationSpec = tween(220),
        label = "auth_chip_bg"
    )
    val chipBorderColor by animateColorAsState(
        targetValue = if (isDarkMode) Color.White.copy(alpha = 0.20f) else Color(0xFF0F1742).copy(alpha = 0.11f),
        animationSpec = tween(220),
        label = "auth_chip_border"
    )
    val sheetSurfaceColor by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF151B38) else Color(0xFFFFFFFF),
        animationSpec = tween(220),
        label = "auth_sheet_bg"
    )
    val sheetBorderColor by animateColorAsState(
        targetValue = if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFFD5DCEB),
        animationSpec = tween(220),
        label = "auth_sheet_border"
    )
    val labelPrimary by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFFFFFFFF) else Color(0xFF0E1736),
        animationSpec = tween(220),
        label = "auth_primary_label"
    )
    val labelSecondary by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFFE2E8F6).copy(alpha = 0.80f) else Color(0xFF465373),
        animationSpec = tween(220),
        label = "auth_secondary_label"
    )
    val footerMuted by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFFB4C0D9) else Color(0xFF4B5875),
        animationSpec = tween(220),
        label = "auth_footer_muted"
    )
    val footerLink by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFFE2E8F6) else Color(0xFF1E294B),
        animationSpec = tween(220),
        label = "auth_footer_link"
    )
    val linkGoldColor = if (isDarkMode) GoldAccentDark else GoldAccentLight
    val chipIconBlue = if (isDarkMode) ChipAccentBlueDark else ChipAccentBlueLight

    // Slow gentle ambient animations (no flashing)
    val ambientTransition = rememberInfiniteTransition(label = "auth_ambient")
    val globeRotation by ambientTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 54_000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "globe_spin"
    )
    val floatA by ambientTransition.animateFloat(
        initialValue = -1f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 6_200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "float_a"
    )
    val floatB by ambientTransition.animateFloat(
        initialValue = 1f,
        targetValue = -1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 7_400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "float_b"
    )
    val floatC by ambientTransition.animateFloat(
        initialValue = -0.8f,
        targetValue = 0.8f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 6_800, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "float_c"
    )

    val ballNumberPaint = remember {
        Paint().apply {
            isAntiAlias = true
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            color = android.graphics.Color.argb(230, 22, 32, 58)
        }
    }
    val coinLabelPaint = remember {
        Paint().apply {
            isAntiAlias = true
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
    }

    LaunchedEffect(Unit) {
        visible = true
        completePendingOAuthIfAny(
            context = context,
            onAuthSuccess = onAuthSuccess,
            onAuthError = { msg -> errorMessage = friendlyErrorMessage(msg, language, ErrorFallback.SIGN_IN) },
            scope = scope
        )
        autoSignInJob = attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = onAuthSuccess,
            onUnauthenticated = {},
            scope = scope
        )
    }

    fun launchGoogleSignIn() {
        autoSignInJob?.cancel()
        autoSignInJob = null
        errorMessage = null
        modalError = null
        isLoading = true
        onPrepareSignupExtras(null, null)
        onGoogleSignInClicked(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = {
                isLoading = false
                activeModal = null
                onAuthSuccess()
            },
            onAuthError = { msg ->
                isLoading = false
                val friendly = friendlyErrorMessage(msg, language, ErrorFallback.SIGN_IN)
                if (activeModal != null) modalError = friendly else errorMessage = friendly
            },
            scope = scope,
            onAuthCancelled = { _ ->
                isLoading = false
                if (activeModal != null) modalError = strings.signInCancelled else errorMessage = strings.signInCancelled
            }
        )
    }

    fun submitEmailOrUsernameSignIn(rawIdentifier: String, rawPassword: String) {
        modalError = null
        modalSuccess = null
        if (rawIdentifier.isBlank()) {
            modalError = authCopy.errEmail
            return
        }
        if (rawPassword.length < 6) {
            modalError = authCopy.errPasswordLen
            return
        }
        scope.launch {
            isLoading = true
            try {
                var emailToUse = rawIdentifier.trim().lowercase()
                if (!emailToUse.contains("@")) {
                    val res = AuthApiClient.resolveUsername(emailToUse)
                    val resolvedEmail = res.json.optString("email", "")
                    emailToUse = if (res.ok && resolvedEmail.isNotBlank()) {
                        resolvedEmail
                    } else {
                        "${emailToUse}@${SupabaseConfig.USERNAME_SYNTHETIC_DOMAIN}"
                    }
                }
                SupabaseAuthManager.signInWithEmailPassword(emailToUse, rawPassword).getOrThrow()
                activeModal = null
                onAuthSuccess()
            } catch (_: Exception) {
                modalError = authCopy.errInvalidCredentials
            } finally {
                isLoading = false
            }
        }
    }

    fun submitRegistration(
        fullName: String,
        username: String,
        email: String,
        dobIso: String,
        password: String,
        confirmPassword: String,
        promoCode: String,
        acceptedTerms: Boolean
    ) {
        modalError = null
        when {
            fullName.trim().length < 2 -> { modalError = authCopy.errFullName; return }
            !AuthApiClient.isValidUsername(username) -> { modalError = authCopy.errUsername; return }
            !AuthApiClient.isValidEmail(email) -> { modalError = authCopy.errEmail; return }
            dobIso.isBlank() -> { modalError = authCopy.errDobRequired; return }
            !AuthApiClient.isAdultDob(dobIso) -> { modalError = authCopy.errUnder18; return }
            password.length < 6 -> { modalError = authCopy.errPasswordLen; return }
            password != confirmPassword -> { modalError = authCopy.errPasswordMatch; return }
            !acceptedTerms -> { modalError = authCopy.errTermsRequired; return }
        }
        pendingRegFullName = fullName.trim()
        pendingRegUsername = username.trim().lowercase()
        pendingRegEmail = email.trim().lowercase()
        pendingRegDob = dobIso.trim()
        pendingRegPassword = password
        pendingRegPromo = promoCode.trim().uppercase()

        scope.launch {
            isLoading = true
            val res = AuthApiClient.registerRequestOtp(
                fullName = pendingRegFullName,
                username = pendingRegUsername,
                email = pendingRegEmail,
                dateOfBirth = pendingRegDob,
                password = pendingRegPassword,
                promoCode = pendingRegPromo,
                language = language.code
            )
            isLoading = false
            if (res.ok) {
                onPrepareSignupExtras(pendingRegFullName, pendingRegPromo.ifBlank { null })
                activeModal = "otp"
            } else {
                modalError = AuthApiClient.mapError(res, authCopy)
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.linearGradient(
                    colors = listOf(gradTop, gradMid, gradBottom),
                    start = Offset.Zero,
                    end = Offset(900f, 1800f)
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        // Rich subtle pattern, cyan logo halo, rotating Keno globe, faint edge Keno balls, coins, clover & sparkles
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val baseDim = minOf(w, h)

            // 1. Subtle micro-dot background pattern (low opacity, faded in the middle so text stays crisp)
            val stepPx = 32.dp.toPx()
            val dotRadius = 1.dp.toPx()
            val dotColor = if (isDarkMode) Color.White else Color(0xFF0F1742)
            var x = stepPx * 0.5f
            while (x < w) {
                var y = stepPx * 0.5f
                while (y < h) {
                    val dx = (x - w * 0.5f) / (w * 0.5f)
                    val dy = (y - h * 0.45f) / (h * 0.5f)
                    val edgeFactor = ((dx * dx + dy * dy).coerceIn(0f, 1.3f))
                    val alpha = (if (isDarkMode) 0.055f else 0.048f) * (0.30f + 0.70f * edgeFactor)
                    drawCircle(
                        color = dotColor.copy(alpha = alpha),
                        radius = dotRadius,
                        center = Offset(x, y)
                    )
                    y += stepPx
                }
                x += stepPx
            }

            // 2. Soft glowing radial light behind logo (cyan / blue)
            val logoGlowCenter = Offset(w * 0.5f, h * 0.295f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFF38BDF8).copy(alpha = if (isDarkMode) 0.25f else 0.28f),
                        Color(0xFF3B82F6).copy(alpha = if (isDarkMode) 0.11f else 0.12f),
                        Color.Transparent
                    ),
                    center = logoGlowCenter,
                    radius = baseDim * 0.54f
                ),
                radius = baseDim * 0.54f,
                center = logoGlowCenter
            )

            // 3. Slowly rotating Keno ball-globe outline behind logo
            val globeRadius = baseDim * 0.28f
            val globeStroke = if (isDarkMode) {
                Color(0xFF93C5FD).copy(alpha = 0.14f)
            } else {
                Color(0xFF1E40AF).copy(alpha = 0.12f)
            }
            rotate(degrees = globeRotation, pivot = logoGlowCenter) {
                drawCircle(
                    color = globeStroke,
                    radius = globeRadius,
                    center = logoGlowCenter,
                    style = Stroke(
                        width = 1.dp.toPx(),
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 7.dp.toPx()), 0f)
                    )
                )
                drawOval(
                    color = globeStroke,
                    topLeft = Offset(logoGlowCenter.x - globeRadius, logoGlowCenter.y - globeRadius * 0.39f),
                    size = Size(globeRadius * 2f, globeRadius * 0.78f),
                    style = Stroke(width = 0.9.dp.toPx())
                )
                drawOval(
                    color = globeStroke,
                    topLeft = Offset(logoGlowCenter.x - globeRadius * 0.41f, logoGlowCenter.y - globeRadius),
                    size = Size(globeRadius * 0.82f, globeRadius * 2f),
                    style = Stroke(width = 0.9.dp.toPx())
                )
                drawCircle(
                    color = globeStroke.copy(alpha = globeStroke.alpha * 0.65f),
                    radius = globeRadius * 0.70f,
                    center = logoGlowCenter,
                    style = Stroke(width = 0.7.dp.toPx())
                )
            }

            // 4. Faint floating glass Keno balls (7, 24, 38, 46, 59, 68) around outer edges
            val shifts = floatArrayOf(floatA, floatB, floatC)
            val ballAlpha = if (isDarkMode) 0.24f else 0.28f
            FLOATING_KENO_BALLS.forEach { ball ->
                val s = shifts[ball.driftPhase % shifts.size]
                val bx = w * ball.xFrac + s * 5.dp.toPx()
                val by = h * ball.yFrac - s * 9.dp.toPx()
                val r = ball.radiusDp.dp.toPx()

                drawGlassKenoBall(
                    center = Offset(bx, by),
                    radius = r,
                    number = ball.number,
                    hiColor = ball.hiColor,
                    loColor = ball.loColor,
                    alpha = ballAlpha,
                    paint = ballNumberPaint
                )
            }

            // 5. Faint gold coins
            val coinAlpha = if (isDarkMode) 0.20f else 0.28f
            drawFaintGoldCoin(
                center = Offset(w * 0.14f - floatB * 4.dp.toPx(), h * 0.28f + floatB * 7.dp.toPx()),
                radius = 17.dp.toPx(),
                label = "IQD",
                alpha = coinAlpha,
                isDarkMode = isDarkMode,
                paint = coinLabelPaint
            )
            drawFaintGoldCoin(
                center = Offset(w * 0.87f + floatA * 4.dp.toPx(), h * 0.74f - floatA * 6.dp.toPx()),
                radius = 15.dp.toPx(),
                label = "★",
                alpha = coinAlpha,
                isDarkMode = isDarkMode,
                paint = coinLabelPaint
            )

            // 6. Faint lucky four-leaf clover
            val cloverCenter = Offset(w * 0.12f + floatC * 3.dp.toPx(), h * 0.72f + floatC * 6.dp.toPx())
            val cloverColor = Color(if (isDarkMode) 0xFF34D399 else 0xFF059669).copy(alpha = if (isDarkMode) 0.16f else 0.20f)
            val leafR = 5.2.dp.toPx()
            val leafOff = 4.5.dp.toPx()
            drawCircle(cloverColor, leafR, Offset(cloverCenter.x - leafOff, cloverCenter.y - leafOff))
            drawCircle(cloverColor, leafR, Offset(cloverCenter.x + leafOff, cloverCenter.y - leafOff))
            drawCircle(cloverColor, leafR, Offset(cloverCenter.x - leafOff, cloverCenter.y + leafOff))
            drawCircle(cloverColor, leafR, Offset(cloverCenter.x + leafOff, cloverCenter.y + leafOff))
            drawLine(
                color = cloverColor,
                start = Offset(cloverCenter.x, cloverCenter.y + leafOff),
                end = Offset(cloverCenter.x, cloverCenter.y + leafOff * 2.8f),
                strokeWidth = 2.dp.toPx(),
                cap = StrokeCap.Round
            )

            // 7. Faint sparkles / stars
            val goldSpark = Color(if (isDarkMode) 0xFFFDE68A else 0xFFD97706).copy(alpha = if (isDarkMode) 0.24f else 0.28f)
            val cyanSpark = Color(if (isDarkMode) 0xFF7DD3FC else 0xFF0284C7).copy(alpha = if (isDarkMode) 0.24f else 0.24f)
            drawFourPointSparkle(Offset(w * 0.82f + floatA * 3.dp.toPx(), h * 0.23f - floatA * 5.dp.toPx()), 7.5.dp.toPx(), goldSpark)
            drawFourPointSparkle(Offset(w * 0.16f - floatB * 3.dp.toPx(), h * 0.62f + floatB * 5.dp.toPx()), 6.5.dp.toPx(), cyanSpark)
            drawFourPointSparkle(Offset(w * 0.78f + floatC * 3.dp.toPx(), h * 0.70f + floatC * 5.dp.toPx()), 7.dp.toPx(), goldSpark)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .widthIn(max = 420.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Top Controls: Optional Back-to-Keno pill + Language & Theme chips
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (onBackToLiveKeno != null) {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = chipSurfaceColor,
                        border = BorderStroke(1.dp, chipBorderColor),
                        shadowElevation = if (isDarkMode) 0.dp else 2.dp,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(18.dp))
                            .clickable(onClick = onBackToLiveKeno)
                            .testTag("auth_back_to_keno_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.KeyboardArrowDown,
                                contentDescription = guestCopy.backToLiveKeno,
                                tint = chipIconBlue,
                                modifier = Modifier
                                    .size(16.dp)
                                    .graphicsLayer { rotationZ = 90f }
                            )
                            Text(
                                text = guestCopy.backToLiveKeno,
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.Medium,
                                fontSize = 12.sp,
                                color = labelPrimary
                            )
                        }
                    }
                    Spacer(modifier = Modifier.weight(1f))
                }
                Box {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = chipSurfaceColor,
                        border = BorderStroke(1.dp, chipBorderColor),
                        shadowElevation = if (isDarkMode) 0.dp else 2.dp,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(18.dp))
                            .clickable { showLanguageMenu = true }
                            .testTag("language_selector_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Language,
                                contentDescription = "Language",
                                tint = chipIconBlue,
                                modifier = Modifier.size(15.dp)
                            )
                            Text(
                                text = language.shortLabel,
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.Medium,
                                fontSize = 12.sp,
                                color = labelPrimary
                            )
                            Icon(
                                imageVector = Icons.Rounded.KeyboardArrowDown,
                                contentDescription = null,
                                tint = labelSecondary,
                                modifier = Modifier.size(14.dp)
                            )
                        }
                    }

                    DropdownMenu(
                        expanded = showLanguageMenu,
                        onDismissRequest = { showLanguageMenu = false },
                        containerColor = sheetSurfaceColor,
                        shape = RoundedCornerShape(18.dp)
                    ) {
                        AppLanguage.entries.forEach { option ->
                            val selected = option == language
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = option.displayName,
                                        fontFamily = InterFontFamily,
                                        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                        fontSize = 14.sp,
                                        color = if (selected) chipIconBlue else labelPrimary
                                    )
                                },
                                trailingIcon = if (selected) {
                                    {
                                        Icon(
                                            imageVector = Icons.Rounded.Check,
                                            contentDescription = null,
                                            tint = chipIconBlue,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                } else null,
                                onClick = {
                                    showLanguageMenu = false
                                    onSelectLanguage(option)
                                },
                                modifier = Modifier.testTag("lang_option_${option.code}")
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.width(8.dp))

                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = chipSurfaceColor,
                    border = BorderStroke(1.dp, chipBorderColor),
                    shadowElevation = if (isDarkMode) 0.dp else 2.dp,
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .clip(RoundedCornerShape(18.dp))
                        .clickable { onToggleDarkMode() }
                        .testTag("theme_toggle_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            imageVector = if (isDarkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                            contentDescription = if (isDarkMode) strings.lightLabel else strings.darkLabel,
                            tint = if (isDarkMode) GoldAccentDark else Color(0xFF3B4970),
                            modifier = Modifier.size(15.dp)
                        )
                        Text(
                            text = if (isDarkMode) strings.lightLabel else strings.darkLabel,
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = 12.sp,
                            color = labelPrimary
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.weight(0.95f))

            AnimatedVisibility(
                visible = visible,
                enter = fadeIn(tween(420, easing = FastOutSlowInEasing)) +
                    slideInVertically(tween(420, easing = FastOutSlowInEasing)) { it / 8 }
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    // 1. App logo + "NovaKeno" with soft cyan/blue glow
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Box(
                                modifier = Modifier
                                    .size(72.dp)
                                    .background(
                                        brush = Brush.radialGradient(
                                            colors = listOf(
                                                Color(0xFF38BDF8).copy(alpha = if (isDarkMode) 0.36f else 0.32f),
                                                Color(0xFF3B82F6).copy(alpha = 0.12f),
                                                Color.Transparent
                                            )
                                        )
                                    )
                            )
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = sheetSurfaceColor,
                                border = BorderStroke(
                                    1.dp,
                                    if (isDarkMode) Color.White.copy(alpha = 0.28f) else Color.White
                                ),
                                shadowElevation = 10.dp,
                                modifier = Modifier.size(48.dp)
                            ) {
                                Image(
                                    painter = painterResource(R.drawable.novakeno_app_icon_v2_1797522756589),
                                    contentDescription = stringResource(R.string.app_name),
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .clip(RoundedCornerShape(16.dp))
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = stringResource(R.string.app_name),
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 20.sp,
                            letterSpacing = (-0.3).sp,
                            color = labelPrimary
                        )
                    }

                    Spacer(modifier = Modifier.height(26.dp))

                    // 2. Updated localized headline + subtitle (exact Badini copy preserved)
                    Text(
                        text = authCopy.heroHeadline,
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 32.sp,
                        lineHeight = 40.sp,
                        letterSpacing = (-0.6).sp,
                        color = labelPrimary,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    Text(
                        text = authCopy.heroSubtitle,
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Normal,
                        fontSize = 16.sp,
                        lineHeight = 23.sp,
                        color = labelSecondary,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(34.dp))

                    // 3. Compact, sleek blue "Sign In" pill button (opens centered auth modal)
                    val signInInteractionSource = remember { MutableInteractionSource() }
                    val isSignInPressed by signInInteractionSource.collectIsPressedAsState()
                    val signInButtonScale by animateFloatAsState(
                        targetValue = if (isSignInPressed) 0.97f else 1f,
                        animationSpec = tween(120),
                        label = "signin_btn_scale"
                    )

                    Surface(
                        shape = RoundedCornerShape(50),
                        color = Color(0xFF1D8CFF),
                        border = BorderStroke(
                            width = 1.dp,
                            color = Color(0xFF60A5FA).copy(alpha = 0.55f)
                        ),
                        shadowElevation = if (isDarkMode) 12.dp else 8.dp,
                        modifier = Modifier
                            .widthIn(min = 196.dp, max = 250.dp)
                            .height(50.dp)
                            .graphicsLayer {
                                scaleX = signInButtonScale
                                scaleY = signInButtonScale
                            }
                            .clip(RoundedCornerShape(50))
                            .clickable(
                                interactionSource = signInInteractionSource,
                                indication = ripple(color = Color.White.copy(alpha = 0.20f)),
                                enabled = !isLoading
                            ) {
                                errorMessage = null
                                modalError = null
                                modalSuccess = null
                                activeModal = "signin"
                            }
                            .testTag("sign_in_open_modal_button")
                    ) {
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 32.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = authCopy.homeSignInBtn,
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 15.5.sp,
                                color = Color.White,
                                textAlign = TextAlign.Center
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    // 4. Gold/amber accent link: "Create Account"
                    TextButton(
                        onClick = {
                            errorMessage = null
                            modalError = null
                            modalSuccess = null
                            activeModal = "register"
                        },
                        enabled = !isLoading,
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("create_account_link")
                    ) {
                        Text(
                            text = authCopy.homeCreateAccount,
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = 14.sp,
                            color = linkGoldColor,
                            textAlign = TextAlign.Center
                        )
                    }

                    val bannerMsg = errorMessage?.takeIf { it.isNotBlank() } ?: noticeMessage?.takeIf { it.isNotBlank() }
                    if (!bannerMsg.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        val isErrorBanner = !errorMessage.isNullOrBlank()
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = if (isErrorBanner) AuthErrorRed.copy(alpha = 0.16f) else chipIconBlue.copy(alpha = 0.16f),
                            border = BorderStroke(
                                1.dp,
                                if (isErrorBanner) AuthErrorRed.copy(alpha = 0.38f) else chipIconBlue.copy(alpha = 0.42f)
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = bannerMsg,
                                fontFamily = InterFontFamily,
                                fontSize = 13.sp,
                                color = if (isErrorBanner) {
                                    if (isDarkMode) Color(0xFFFFB3AE) else Color(0xFFD70015)
                                } else {
                                    labelPrimary
                                },
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.weight(1.05f))

            // 5. Higher-contrast readable footer: "18+ · Play responsibly · Terms · Privacy"
            Row(
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 4.dp)
            ) {
                Text(
                    text = strings.footerAgePrefix,
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    color = footerMuted
                )
                Text(
                    text = strings.terms,
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = footerLink,
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null
                        ) { activeLegalDoc = MinimalLegalDoc.TERMS }
                        .padding(horizontal = 2.dp, vertical = 6.dp)
                        .testTag("terms_button")
                )
                Text(
                    text = " · ",
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    color = footerMuted
                )
                Text(
                    text = strings.privacy,
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = footerLink,
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null
                        ) { activeLegalDoc = MinimalLegalDoc.PRIVACY }
                        .padding(horizontal = 2.dp, vertical = 6.dp)
                        .testTag("privacy_button")
                )
            }
        }
    }

    // Complete 4-language Auth Modal Suite
    when (activeModal) {
        "signin" -> SignInModalDialog(
            language = language,
            copy = authCopy,
            isDarkMode = isDarkMode,
            isLoading = isLoading,
            errorMessage = modalError,
            successMessage = modalSuccess,
            onDismiss = {
                modalError = null
                modalSuccess = null
                activeModal = null
            },
            onSubmitSignIn = ::submitEmailOrUsernameSignIn,
            onOpenForgotPassword = {
                modalError = null
                modalSuccess = null
                forgotStep = 1
                forgotResetToken = ""
                activeModal = "forgot"
            },
            onOpenCreateAccount = {
                modalError = null
                modalSuccess = null
                activeModal = "register"
            },
            onContinueWithGoogle = ::launchGoogleSignIn
        )

        "register" -> CreateAccountModalDialog(
            language = language,
            copy = authCopy,
            isDarkMode = isDarkMode,
            isLoading = isLoading,
            errorMessage = modalError,
            termsLabel = strings.terms,
            privacyLabel = strings.privacy,
            onDismiss = {
                modalError = null
                activeModal = null
            },
            onOpenTerms = { activeLegalDoc = MinimalLegalDoc.TERMS },
            onOpenPrivacy = { activeLegalDoc = MinimalLegalDoc.PRIVACY },
            onOpenSignIn = {
                modalError = null
                modalSuccess = null
                activeModal = "signin"
            },
            onSubmitRegister = ::submitRegistration
        )

        "otp" -> OtpVerificationModalDialog(
            language = language,
            copy = authCopy,
            isDarkMode = isDarkMode,
            email = pendingRegEmail,
            isLoading = isLoading,
            errorMessage = modalError,
            onDismiss = {
                modalError = null
                activeModal = null
            },
            onBack = {
                modalError = null
                activeModal = "register"
            },
            onVerifyOtp = { code ->
                if (code.length != 6) {
                    modalError = authCopy.errOtpIncomplete
                    return@OtpVerificationModalDialog
                }
                scope.launch {
                    isLoading = true
                    modalError = null
                    val res = AuthApiClient.registerVerifyOtp(pendingRegEmail, code, pendingRegPassword)
                    if (res.ok) {
                        SupabaseAuthManager.signInWithEmailPassword(pendingRegEmail, pendingRegPassword)
                            .onSuccess {
                                activeModal = null
                                onAuthSuccess()
                            }
                            .onFailure {
                                modalError = authCopy.errServer
                            }
                    } else {
                        modalError = AuthApiClient.mapError(res, authCopy)
                    }
                    isLoading = false
                }
            },
            onResendOtp = {
                scope.launch {
                    isLoading = true
                    modalError = null
                    val res = AuthApiClient.registerRequestOtp(
                        fullName = pendingRegFullName,
                        username = pendingRegUsername,
                        email = pendingRegEmail,
                        dateOfBirth = pendingRegDob,
                        password = pendingRegPassword,
                        promoCode = pendingRegPromo,
                        language = language.code
                    )
                    if (!res.ok) {
                        modalError = AuthApiClient.mapError(res, authCopy)
                    }
                    isLoading = false
                }
            }
        )

        "forgot" -> ForgotPasswordModalDialog(
            language = language,
            copy = authCopy,
            isDarkMode = isDarkMode,
            step = forgotStep,
            email = forgotEmail,
            isLoading = isLoading,
            errorMessage = modalError,
            onDismiss = {
                modalError = null
                activeModal = null
            },
            onBack = {
                modalError = null
                if (forgotStep > 1) forgotStep -= 1 else activeModal = "signin"
            },
            onRequestOtp = { email ->
                if (!AuthApiClient.isValidEmail(email)) {
                    modalError = authCopy.errEmail
                    return@ForgotPasswordModalDialog
                }
                forgotEmail = email.trim().lowercase()
                scope.launch {
                    isLoading = true
                    modalError = null
                    val res = AuthApiClient.resetRequestOtp(forgotEmail, language.code)
                    if (res.ok) {
                        forgotStep = 2
                    } else {
                        modalError = AuthApiClient.mapError(res, authCopy)
                    }
                    isLoading = false
                }
            },
            onVerifyOtp = { code ->
                if (code.length != 6) {
                    modalError = authCopy.errOtpIncomplete
                    return@ForgotPasswordModalDialog
                }
                scope.launch {
                    isLoading = true
                    modalError = null
                    val res = AuthApiClient.resetVerifyOtp(forgotEmail, code)
                    if (res.ok) {
                        forgotResetToken = res.json.optString("resetToken", "")
                        if (forgotResetToken.isNotBlank()) {
                            forgotStep = 3
                        } else {
                            modalError = authCopy.errServer
                        }
                    } else {
                        modalError = AuthApiClient.mapError(res, authCopy)
                    }
                    isLoading = false
                }
            },
            onSaveNewPassword = { newPass, confirmPass ->
                if (newPass.length < 6) {
                    modalError = authCopy.errPasswordLen
                    return@ForgotPasswordModalDialog
                }
                if (newPass != confirmPass) {
                    modalError = authCopy.errPasswordMatch
                    return@ForgotPasswordModalDialog
                }
                scope.launch {
                    isLoading = true
                    modalError = null
                    val res = AuthApiClient.resetConfirm(forgotEmail, forgotResetToken, newPass)
                    if (res.ok) {
                        modalSuccess = authCopy.passwordResetSuccess
                        forgotResetToken = ""
                        forgotStep = 1
                        activeModal = "signin"
                    } else {
                        modalError = AuthApiClient.mapError(res, authCopy)
                    }
                    isLoading = false
                }
            }
        )
    }

    // Dynamic single-config Legal Modal (Terms / Privacy)
    activeLegalDoc?.let { doc ->
        LegalDocumentDialog(
            docType = if (doc == MinimalLegalDoc.TERMS) LegalDocType.TERMS else LegalDocType.PRIVACY,
            language = language,
            gameConfig = remember { GameConfig() },
            onDismiss = { activeLegalDoc = null }
        )
    }
}

private fun DrawScope.drawGlassKenoBall(
    center: Offset,
    radius: Float,
    number: Int,
    hiColor: Color,
    loColor: Color,
    alpha: Float,
    paint: Paint
) {
    // Soft outer blur halo
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(hiColor.copy(alpha = alpha * 0.45f), Color.Transparent),
            center = center,
            radius = radius * 1.45f
        ),
        radius = radius * 1.45f,
        center = center
    )

    // 3D translucent sphere body
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(
                hiColor.copy(alpha = alpha * 1.05f),
                loColor.copy(alpha = alpha * 0.80f),
                loColor.copy(alpha = alpha * 0.45f)
            ),
            center = Offset(center.x - radius * 0.30f, center.y - radius * 0.32f),
            radius = radius * 1.35f
        ),
        radius = radius,
        center = center
    )

    // Glass rim highlight
    drawCircle(
        color = Color.White.copy(alpha = alpha * 1.15f),
        radius = radius,
        center = center,
        style = Stroke(width = 1.dp.toPx())
    )

    // Soft top-left specular gleam
    drawCircle(
        color = Color.White.copy(alpha = alpha * 1.25f),
        radius = radius * 0.24f,
        center = Offset(center.x - radius * 0.36f, center.y - radius * 0.38f)
    )

    // Frosted inner number badge
    val discR = radius * 0.52f
    drawCircle(
        color = Color.White.copy(alpha = (alpha * 2.9f).coerceAtMost(0.86f)),
        radius = discR,
        center = center
    )

    paint.textSize = discR * 1.05f
    paint.alpha = ((alpha * 3.1f).coerceAtMost(0.85f) * 255).toInt()
    val baselineY = center.y - (paint.descent() + paint.ascent()) * 0.5f
    drawContext.canvas.nativeCanvas.drawText(number.toString(), center.x, baselineY, paint)
}

private fun DrawScope.drawFaintGoldCoin(
    center: Offset,
    radius: Float,
    label: String,
    alpha: Float,
    isDarkMode: Boolean,
    paint: Paint
) {
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(
                Color(0xFFFDE047).copy(alpha = alpha * 1.25f),
                Color(0xFFD99B16).copy(alpha = alpha * 0.65f)
            ),
            center = Offset(center.x - radius * 0.28f, center.y - radius * 0.28f),
            radius = radius * 1.25f
        ),
        radius = radius,
        center = center
    )
    drawCircle(
        color = Color(0xFFFCD34D).copy(alpha = alpha * 1.4f),
        radius = radius,
        center = center,
        style = Stroke(width = 1.2.dp.toPx())
    )
    drawCircle(
        color = Color(0xFFFFF1B8).copy(alpha = alpha * 0.85f),
        radius = radius * 0.74f,
        center = center,
        style = Stroke(width = 0.8.dp.toPx())
    )
    paint.textSize = radius * 0.58f
    paint.color = if (isDarkMode) {
        android.graphics.Color.argb((alpha * 255 * 2.2f).toInt().coerceAtMost(215), 255, 241, 184)
    } else {
        android.graphics.Color.argb((alpha * 255 * 2.2f).toInt().coerceAtMost(215), 120, 53, 15)
    }
    val baselineY = center.y - (paint.descent() + paint.ascent()) * 0.5f
    drawContext.canvas.nativeCanvas.drawText(label, center.x, baselineY, paint)
}

private fun DrawScope.drawFourPointSparkle(center: Offset, r: Float, color: Color) {
    val inner = r * 0.26f
    val path = Path().apply {
        moveTo(center.x, center.y - r)
        lineTo(center.x + inner, center.y - inner)
        lineTo(center.x + r, center.y)
        lineTo(center.x + inner, center.y + inner)
        lineTo(center.x, center.y + r)
        lineTo(center.x - inner, center.y + inner)
        lineTo(center.x - r, center.y)
        lineTo(center.x - inner, center.y - inner)
        close()
    }
    drawPath(path = path, color = color)
}

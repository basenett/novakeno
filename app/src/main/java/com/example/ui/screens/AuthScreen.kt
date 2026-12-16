package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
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
import com.example.auth.attemptAutoSignIn
import com.example.auth.onGoogleSignInClicked
import com.example.localization.AppLanguage
import com.example.localization.stringsFor
import com.example.ui.theme.InterFontFamily

// Single Apple iOS accent color, zero gradients, zero glow
private val IosAccentBlue = Color(0xFF0A84FF)
private val IosErrorRed = Color(0xFFFF453A)

private enum class MinimalLegalDoc {
    TERMS,
    PRIVACY
}

@Composable
fun AuthScreen(
    language: AppLanguage,
    isDarkMode: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    onPrepareSignupExtras: (displayName: String?, promoCode: String?) -> Unit,
    onAuthSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember { CredentialManager.create(context) }
    val strings = remember(language) { stringsFor(language) }

    var visible by remember { mutableStateOf(false) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    var showLanguageMenu by remember { mutableStateOf(false) }
    var showBonusSheet by remember { mutableStateOf(false) }
    var signupDisplayName by remember { mutableStateOf("") }
    var signupPromoCode by remember { mutableStateOf("") }
    var activeLegalDoc by remember { mutableStateOf<MinimalLegalDoc?>(null) }

    val bgColor by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF0B0B0F) else Color(0xFFF5F5F7),
        animationSpec = tween(220),
        label = "auth_bg"
    )
    val surfaceColor by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF1C1C1E) else Color(0xFFFFFFFF),
        animationSpec = tween(220),
        label = "auth_surface"
    )
    val borderColor by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF2C2C2E) else Color(0xFFE5E5EA),
        animationSpec = tween(220),
        label = "auth_border"
    )
    val labelPrimary by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFFFFFFFF) else Color(0xFF0B0B0F),
        animationSpec = tween(220),
        label = "auth_primary_label"
    )
    val labelSecondary by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF8E8E93) else Color(0xFF6E6E73),
        animationSpec = tween(220),
        label = "auth_secondary_label"
    )
    val labelTertiary by animateColorAsState(
        targetValue = if (isDarkMode) Color(0xFF636366) else Color(0xFF8E8E93),
        animationSpec = tween(220),
        label = "auth_tertiary_label"
    )

    LaunchedEffect(Unit) {
        visible = true
        attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = onAuthSuccess,
            onUnauthenticated = {},
            scope = scope
        )
    }

    fun launchGoogleSignIn(withSignupExtras: Boolean) {
        errorMessage = null
        isLoading = true
        if (withSignupExtras) {
            onPrepareSignupExtras(
                signupDisplayName.trim().ifBlank { null },
                signupPromoCode.trim().ifBlank { null }
            )
        } else {
            onPrepareSignupExtras(null, null)
        }
        onGoogleSignInClicked(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = {
                isLoading = false
                showBonusSheet = false
                onAuthSuccess()
            },
            onAuthError = { msg ->
                isLoading = false
                errorMessage = msg
            },
            scope = scope,
            onAuthCancelled = {
                isLoading = false
                errorMessage = strings.signInCancelled
            }
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(bgColor),
        contentAlignment = Alignment.Center
    ) {
        // Subtle, minimalist Keno-inspired ambient background (no clutter, full contrast)
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val cx = w * 0.5f
            val cy = h * 0.44f
            val baseRadius = minOf(w, h)

            // Soft centered studio ambient tint
            drawCircle(
                brush = Brush.radialGradient(
                    colors = if (isDarkMode) {
                        listOf(Color(0xFF172742).copy(alpha = 0.52f), Color.Transparent)
                    } else {
                        listOf(Color(0xFFDCEBFF).copy(alpha = 0.72f), Color.Transparent)
                    },
                    center = Offset(cx, cy),
                    radius = baseRadius * 0.85f
                ),
                radius = baseRadius * 0.85f,
                center = Offset(cx, cy)
            )

            // Subtle warm gold corner whisper (echoing the Keno sphere brass/gold ring)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = if (isDarkMode) {
                        listOf(Color(0xFFD4A847).copy(alpha = 0.08f), Color.Transparent)
                    } else {
                        listOf(Color(0xFFD4A847).copy(alpha = 0.10f), Color.Transparent)
                    },
                    center = Offset(w * 0.86f, h * 0.84f),
                    radius = baseRadius * 0.55f
                ),
                radius = baseRadius * 0.55f,
                center = Offset(w * 0.86f, h * 0.84f)
            )

            // Whisper-quiet concentric precision rings (frosted glass Keno sphere motif)
            val ringColor = if (isDarkMode) {
                Color.White.copy(alpha = 0.045f)
            } else {
                Color(0xFF0A84FF).copy(alpha = 0.06f)
            }
            val accentRing = if (isDarkMode) {
                Color(0xFFD4A847).copy(alpha = 0.055f)
            } else {
                Color(0xFFB8860B).copy(alpha = 0.06f)
            }
            drawCircle(
                color = ringColor,
                radius = baseRadius * 0.38f,
                center = Offset(cx, cy),
                style = Stroke(width = 1.dp.toPx())
            )
            drawCircle(
                color = accentRing,
                radius = baseRadius * 0.54f,
                center = Offset(cx, cy),
                style = Stroke(width = 1.dp.toPx())
            )
            drawCircle(
                color = ringColor,
                radius = baseRadius * 0.72f,
                center = Offset(cx, cy),
                style = Stroke(width = 1.dp.toPx())
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .padding(horizontal = 24.dp, vertical = 12.dp)
                .widthIn(max = 420.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Compact Top Controls: Small Language Switcher + Dark/Light Mode Toggle
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = surfaceColor,
                        border = BorderStroke(1.dp, borderColor),
                        shadowElevation = if (isDarkMode) 0.dp else 2.dp,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(16.dp))
                            .clickable { showLanguageMenu = true }
                            .testTag("language_selector_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Language,
                                contentDescription = "Language",
                                tint = IosAccentBlue,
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
                        containerColor = surfaceColor,
                        shape = RoundedCornerShape(16.dp)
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
                                        color = if (selected) IosAccentBlue else labelPrimary
                                    )
                                },
                                trailingIcon = if (selected) {
                                    {
                                        Icon(
                                            imageVector = Icons.Rounded.Check,
                                            contentDescription = null,
                                            tint = IosAccentBlue,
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
                    shape = RoundedCornerShape(16.dp),
                    color = surfaceColor,
                    border = BorderStroke(1.dp, borderColor),
                    shadowElevation = if (isDarkMode) 0.dp else 2.dp,
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .clip(RoundedCornerShape(16.dp))
                        .clickable { onToggleDarkMode() }
                        .testTag("theme_toggle_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            imageVector = if (isDarkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                            contentDescription = if (isDarkMode) strings.lightLabel else strings.darkLabel,
                            tint = IosAccentBlue,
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
                enter = fadeIn(tween(380, easing = FastOutSlowInEasing)) +
                    slideInVertically(tween(380, easing = FastOutSlowInEasing)) { it / 8 }
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    // 1. Real NovaKeno app icon + "NovaKeno"
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = surfaceColor,
                            border = BorderStroke(1.dp, borderColor),
                            shadowElevation = 6.dp,
                            modifier = Modifier.size(46.dp)
                        ) {
                            Image(
                                painter = painterResource(R.drawable.novakeno_app_icon_1797338246608),
                                contentDescription = stringResource(R.string.app_name),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .clip(RoundedCornerShape(14.dp))
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = stringResource(R.string.app_name),
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 19.sp,
                            letterSpacing = (-0.3).sp,
                            color = labelPrimary
                        )
                    }

                    Spacer(modifier = Modifier.height(32.dp))

                    // 2. Short headline + one short subtitle line
                    Text(
                        text = strings.headline,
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
                        text = strings.subtitle,
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Normal,
                        fontSize = 16.sp,
                        lineHeight = 23.sp,
                        color = labelSecondary,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(36.dp))

                    // 3. One large rounded "Continue with Google" button
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = Color(0xFFFFFFFF),
                        border = if (isDarkMode) null else BorderStroke(1.dp, Color(0xFFDCDCE1)),
                        shadowElevation = if (isDarkMode) 6.dp else 4.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 56.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .clickable(enabled = !isLoading) { launchGoogleSignIn(false) }
                            .testTag("google_sign_in_button")
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp, vertical = 16.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            if (isLoading) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    strokeWidth = 2.2.dp,
                                    color = Color(0xFF0B0B0F)
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                            } else {
                                Box(
                                    modifier = Modifier
                                        .size(22.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFFF2F2F7))
                                        .border(1.dp, Color(0xFFD1D1D6), CircleShape),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "G",
                                        fontFamily = InterFontFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp,
                                        color = IosAccentBlue
                                    )
                                }
                                Spacer(modifier = Modifier.width(10.dp))
                            }
                            Text(
                                text = if (isLoading) strings.signingIn else strings.continueWithGoogle,
                                fontFamily = InterFontFamily,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 16.sp,
                                letterSpacing = (-0.2).sp,
                                color = Color(0xFF0B0B0F)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    // 4. Small text link: "New here? Get 25,000 IQD bonus"
                    TextButton(
                        onClick = {
                            errorMessage = null
                            showBonusSheet = true
                        },
                        enabled = !isLoading,
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("new_here_bonus_link")
                    ) {
                        Text(
                            text = strings.newHereBonus,
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = 14.sp,
                            color = IosAccentBlue,
                            textAlign = TextAlign.Center
                        )
                    }

                    if (!errorMessage.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = IosErrorRed.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, IosErrorRed.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = errorMessage ?: "",
                                fontFamily = InterFontFamily,
                                fontSize = 13.sp,
                                color = if (isDarkMode) Color(0xFFFFB3AE) else Color(0xFFD70015),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.weight(1.05f))

            // 5. Tiny footer: "18+ · Play responsibly · Terms · Privacy"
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
                    color = labelTertiary
                )
                Text(
                    text = strings.terms,
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = labelSecondary,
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
                    color = labelTertiary
                )
                Text(
                    text = strings.privacy,
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = labelSecondary,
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

    // Minimal Welcome Bonus Sheet
    if (showBonusSheet) {
        AlertDialog(
            onDismissRequest = { if (!isLoading) showBonusSheet = false },
            containerColor = surfaceColor,
            shape = RoundedCornerShape(20.dp),
            titleContentColor = labelPrimary,
            textContentColor = labelSecondary,
            title = {
                Text(
                    text = strings.bonusTitle,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 19.sp
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = strings.bonusCopy,
                        fontFamily = InterFontFamily,
                        fontSize = 14.sp,
                        color = labelSecondary
                    )
                    OutlinedTextField(
                        value = signupDisplayName,
                        onValueChange = { if (it.length <= 40) signupDisplayName = it },
                        label = { Text(strings.nicknameOptional, fontFamily = InterFontFamily) },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = IosAccentBlue,
                            unfocusedBorderColor = borderColor,
                            focusedTextColor = labelPrimary,
                            unfocusedTextColor = labelPrimary
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("signup_name_input")
                    )
                    OutlinedTextField(
                        value = signupPromoCode,
                        onValueChange = { if (it.length <= 24) signupPromoCode = it.uppercase() },
                        label = { Text(strings.promoOptional, fontFamily = InterFontFamily) },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = IosAccentBlue,
                            unfocusedBorderColor = borderColor,
                            focusedTextColor = labelPrimary,
                            unfocusedTextColor = labelPrimary
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("signup_promo_input")
                    )
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showBonusSheet = false },
                    enabled = !isLoading
                ) {
                    Text(strings.cancel, fontFamily = InterFontFamily, color = labelSecondary)
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { launchGoogleSignIn(true) },
                    enabled = !isLoading,
                    modifier = Modifier.testTag("google_sign_up_button")
                ) {
                    Text(
                        text = strings.continueWithGoogle,
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.SemiBold,
                        color = IosAccentBlue
                    )
                }
            }
        )
    }

    // Minimal Legal Modal (Terms / Privacy)
    activeLegalDoc?.let { doc ->
        val isTerms = doc == MinimalLegalDoc.TERMS
        AlertDialog(
            onDismissRequest = { activeLegalDoc = null },
            containerColor = surfaceColor,
            shape = RoundedCornerShape(20.dp),
            titleContentColor = labelPrimary,
            textContentColor = labelSecondary,
            title = {
                Text(
                    text = if (isTerms) strings.termsTitle else strings.privacyTitle,
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 19.sp
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .heightIn(max = 320.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (isTerms) {
                        Text(
                            text = strings.termsAgeRule,
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            color = labelPrimary
                        )
                        Text(
                            text = strings.termsPlayRule,
                            fontFamily = InterFontFamily
                        )
                        Text(
                            text = strings.allRightsReserved,
                            fontFamily = InterFontFamily,
                            color = labelTertiary
                        )
                    } else {
                        Text(
                            text = strings.privacyIdentityRule,
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            color = labelPrimary
                        )
                        Text(
                            text = strings.privacySyncRule,
                            fontFamily = InterFontFamily
                        )
                        Text(
                            text = strings.allRightsReserved,
                            fontFamily = InterFontFamily,
                            color = labelTertiary
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { activeLegalDoc = null }) {
                    Text(
                        text = strings.done,
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.SemiBold,
                        color = IosAccentBlue
                    )
                }
            }
        )
    }
}

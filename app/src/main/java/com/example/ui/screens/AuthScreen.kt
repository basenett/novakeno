package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import com.example.R
import com.example.auth.attemptAutoSignIn
import com.example.auth.onGoogleSignInClicked
import com.example.ui.theme.InterFontFamily

// Clean iOS Dark Design Tokens — single accent color (#0A84FF), zero gradients, zero glow
private val IosBackground = Color(0xFF0B0B0F)
private val IosSurface = Color(0xFF1C1C1E)
private val IosSurfaceBorder = Color(0xFF2C2C2E)
private val IosAccentBlue = Color(0xFF0A84FF)
private val IosLabelPrimary = Color(0xFFFFFFFF)
private val IosLabelSecondary = Color(0xFF8E8E93)
private val IosLabelTertiary = Color(0xFF636366)
private val IosErrorRed = Color(0xFFFF453A)

private enum class MinimalLegalDoc {
    TERMS,
    PRIVACY
}

@Composable
fun AuthScreen(
    onPrepareSignupExtras: (displayName: String?, promoCode: String?) -> Unit,
    onAuthSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember { CredentialManager.create(context) }

    var visible by remember { mutableStateOf(false) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    var showBonusSheet by remember { mutableStateOf(false) }
    var signupDisplayName by remember { mutableStateOf("") }
    var signupPromoCode by remember { mutableStateOf("") }
    var activeLegalDoc by remember { mutableStateOf<MinimalLegalDoc?>(null) }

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
                errorMessage = context.getString(R.string.error_sign_in_cancelled)
            }
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(IosBackground)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 24.dp, vertical = 16.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 420.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.weight(1f))

            AnimatedVisibility(
                visible = visible,
                enter = fadeIn(tween(380, easing = FastOutSlowInEasing)) +
                    slideInVertically(tween(380, easing = FastOutSlowInEasing)) { it / 8 }
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    // 1. Small app logo + "NovaKeno"
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = IosSurface,
                            border = BorderStroke(1.dp, IosSurfaceBorder),
                            shadowElevation = 4.dp,
                            modifier = Modifier.size(40.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = "N",
                                    fontFamily = InterFontFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 18.sp,
                                    color = IosAccentBlue
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = stringResource(R.string.app_name),
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 19.sp,
                            letterSpacing = (-0.3).sp,
                            color = IosLabelPrimary
                        )
                    }

                    Spacer(modifier = Modifier.height(36.dp))

                    // 2. Short headline + one short subtitle line
                    Text(
                        text = "Live Keno.\nEvery 3 minutes.",
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 34.sp,
                        lineHeight = 40.sp,
                        letterSpacing = (-0.8).sp,
                        color = IosLabelPrimary,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    Text(
                        text = "Pick your numbers and play live IQD draws.",
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.Normal,
                        fontSize = 16.sp,
                        lineHeight = 22.sp,
                        color = IosLabelSecondary,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(40.dp))

                    // 3. One large rounded "Continue with Google" button
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = IosLabelPrimary,
                        shadowElevation = 6.dp,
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
                                    color = IosBackground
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
                                text = if (isLoading) "Signing in..." else "Continue with Google",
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
                            text = "New here? Get 25,000 IQD bonus",
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            fontSize = 14.sp,
                            color = IosAccentBlue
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
                                color = Color(0xFFFFB3AE),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.weight(1.15f))

            // 5. Tiny footer: "18+ · Play responsibly · Terms · Privacy"
            Row(
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 4.dp)
            ) {
                Text(
                    text = "18+ · Play responsibly · ",
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    color = IosLabelTertiary
                )
                Text(
                    text = "Terms",
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = IosLabelSecondary,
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
                    color = IosLabelTertiary
                )
                Text(
                    text = "Privacy",
                    fontFamily = InterFontFamily,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = IosLabelSecondary,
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

    // Minimal Welcome Bonus Sheet (New player optional Nickname + Promo before Google Sign-In)
    if (showBonusSheet) {
        AlertDialog(
            onDismissRequest = { if (!isLoading) showBonusSheet = false },
            containerColor = IosSurface,
            shape = RoundedCornerShape(20.dp),
            titleContentColor = IosLabelPrimary,
            textContentColor = IosLabelSecondary,
            title = {
                Text(
                    text = "Claim 25,000 IQD Bonus",
                    fontFamily = InterFontFamily,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 19.sp
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "New accounts receive 25,000 IQD automatically upon Google Sign-In.",
                        fontFamily = InterFontFamily,
                        fontSize = 14.sp,
                        color = IosLabelSecondary
                    )
                    OutlinedTextField(
                        value = signupDisplayName,
                        onValueChange = { if (it.length <= 40) signupDisplayName = it },
                        label = { Text("Nickname (Optional)", fontFamily = InterFontFamily) },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = IosAccentBlue,
                            unfocusedBorderColor = IosSurfaceBorder,
                            focusedTextColor = IosLabelPrimary,
                            unfocusedTextColor = IosLabelPrimary
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("signup_name_input")
                    )
                    OutlinedTextField(
                        value = signupPromoCode,
                        onValueChange = { if (it.length <= 24) signupPromoCode = it.uppercase() },
                        label = { Text("Promo Code (Optional)", fontFamily = InterFontFamily) },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = IosAccentBlue,
                            unfocusedBorderColor = IosSurfaceBorder,
                            focusedTextColor = IosLabelPrimary,
                            unfocusedTextColor = IosLabelPrimary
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
                    Text("Cancel", fontFamily = InterFontFamily, color = IosLabelSecondary)
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { launchGoogleSignIn(true) },
                    enabled = !isLoading,
                    modifier = Modifier.testTag("google_sign_up_button")
                ) {
                    Text(
                        text = "Continue with Google",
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
            containerColor = IosSurface,
            shape = RoundedCornerShape(20.dp),
            titleContentColor = IosLabelPrimary,
            textContentColor = IosLabelSecondary,
            title = {
                Text(
                    text = if (isTerms) "Terms & Conditions" else "Privacy Policy",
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
                            text = "18+ Only: NovaKeno is strictly forbidden for anyone under 18 years of age.",
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            color = IosLabelPrimary
                        )
                        Text(
                            text = "Real Keno Game: Players place IQD wagers (1,000 to 1,850,000 IQD) and win IQD payouts in synchronized 3-minute studio rounds. Play responsibly.",
                            fontFamily = InterFontFamily
                        )
                        Text(
                            text = "© 2026 NovaKeno. All Rights Reserved.",
                            fontFamily = InterFontFamily,
                            color = IosLabelTertiary
                        )
                    } else {
                        Text(
                            text = "Google Sign-In: NovaKeno authenticates solely via Google Identity and Firebase Authentication without storing passwords.",
                            fontFamily = InterFontFamily,
                            fontWeight = FontWeight.Medium,
                            color = IosLabelPrimary
                        )
                        Text(
                            text = "Your profile, IQD balance, and ticket records are encrypted and synced in Cloud Firestore across Android and Web. Users under 18 are prohibited.",
                            fontFamily = InterFontFamily
                        )
                        Text(
                            text = "© 2026 NovaKeno. All Rights Reserved.",
                            fontFamily = InterFontFamily,
                            color = IosLabelTertiary
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { activeLegalDoc = null }) {
                    Text(
                        text = "Done",
                        fontFamily = InterFontFamily,
                        fontWeight = FontWeight.SemiBold,
                        color = IosAccentBlue
                    )
                }
            }
        )
    }
}

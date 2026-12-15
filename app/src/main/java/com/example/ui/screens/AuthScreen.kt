package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.LockReset
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.SwitchAccount
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import com.example.R
import com.example.auth.attemptAutoSignIn
import com.example.auth.onGoogleSignInClicked
import com.example.ui.components.AppleGlassCard
import com.example.ui.components.ApplePillButton
import com.example.ui.components.AppleSecondaryPillButton
import com.example.ui.components.AppleSegmentedControl
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleCyan
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.ElevatedGlass
import com.example.ui.theme.GlassBorder
import com.example.ui.theme.ObsidianBg
import kotlinx.coroutines.launch

enum class AuthModeTab {
    LOGIN,
    SIGNUP,
    RECOVERY
}

@Composable
fun AuthScreen(
    onPrepareSignupExtras: (displayName: String?, promoCode: String?) -> Unit,
    onAuthSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember { CredentialManager.create(context) }

    var selectedTab by remember { mutableStateOf(AuthModeTab.LOGIN) }
    var signupDisplayName by remember { mutableStateOf("") }
    var signupPromoCode by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = onAuthSuccess,
            onUnauthenticated = {},
            scope = scope
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFF0A1224), ObsidianBg, Color(0xFF070B14))
                )
            )
            .windowInsetsPadding(WindowInsets.safeDrawing)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = 520.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                // Hero Artwork Card (Apple Keynote Style)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(190.dp)
                        .clip(RoundedCornerShape(28.dp))
                        .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(28.dp))
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.img_keno_hero_1797338246566),
                        contentDescription = "NovaKeno Pro Mode visual showcase",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    colors = listOf(
                                        Color.Black.copy(alpha = 0.15f),
                                        Color(0xFF07090F).copy(alpha = 0.90f)
                                    )
                                )
                            )
                    )
                    Column(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(20.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = AppleBlue.copy(alpha = 0.25f),
                            border = androidx.compose.foundation.BorderStroke(1.dp, AppleCyan.copy(alpha = 0.45f))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.AutoAwesome,
                                    contentDescription = null,
                                    tint = AppleGold,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(Modifier.width(5.dp))
                                Text(
                                    text = "PRO MODE STUDIO",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White
                                )
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = stringResource(R.string.app_name),
                            style = MaterialTheme.typography.displaySmall,
                            color = Color.White
                        )
                        Text(
                            text = stringResource(R.string.brand_tagline),
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.78f)
                        )
                    }
                }

                Spacer(Modifier.height(20.dp))

                // Apple-style Segmented Picker: Sign In / Sign Up / Recovery
                AppleSegmentedControl(
                    items = AuthModeTab.entries,
                    selectedItem = selectedTab,
                    labelFor = { tab ->
                        when (tab) {
                            AuthModeTab.LOGIN -> context.getString(R.string.auth_tab_login)
                            AuthModeTab.SIGNUP -> context.getString(R.string.auth_tab_signup)
                            AuthModeTab.RECOVERY -> context.getString(R.string.auth_tab_recovery)
                        }
                    },
                    onSelect = {
                        selectedTab = it
                        errorMessage = null
                    },
                    tagPrefix = "auth_tab"
                )

                Spacer(Modifier.height(16.dp))

                AppleGlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    accentGlow = when (selectedTab) {
                        AuthModeTab.LOGIN -> AppleBlue
                        AuthModeTab.SIGNUP -> AppleEmerald
                        AuthModeTab.RECOVERY -> AppleGold
                    }
                ) {
                    AnimatedContent(targetState = selectedTab, label = "authTabContent") { tab ->
                        when (tab) {
                            AuthModeTab.LOGIN -> {
                                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Box(
                                            modifier = Modifier
                                                .size(42.dp)
                                                .clip(CircleShape)
                                                .background(AppleBlue.copy(alpha = 0.18f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.VerifiedUser,
                                                contentDescription = null,
                                                tint = AppleBlue
                                            )
                                        }
                                        Spacer(Modifier.width(12.dp))
                                        Column {
                                            Text(
                                                text = "Welcome back to NovaKeno",
                                                style = MaterialTheme.typography.titleLarge,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            Text(
                                                text = "One-tap passwordless Google Sign-In",
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }

                                    Text(
                                        text = "Sync your virtual IQD wallet, live Keno sets, and Pro Dashboard instantly across sessions.",
                                        style = MaterialTheme.typography.bodyLarge,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )

                                    ApplePillButton(
                                        text = stringResource(R.string.auth_google_signin_cta),
                                        icon = Icons.AutoMirrored.Rounded.Login,
                                        tag = "google_sign_in_button",
                                        loading = isLoading,
                                        modifier = Modifier.fillMaxWidth(),
                                        onClick = {
                                            errorMessage = null
                                            isLoading = true
                                            onPrepareSignupExtras(null, null)
                                            onGoogleSignInClicked(
                                                context = context,
                                                credentialManager = credentialManager,
                                                onAuthSuccess = {
                                                    isLoading = false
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
                                    )
                                }
                            }

                            AuthModeTab.SIGNUP -> {
                                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Box(
                                            modifier = Modifier
                                                .size(42.dp)
                                                .clip(CircleShape)
                                                .background(AppleEmerald.copy(alpha = 0.18f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.PersonAdd,
                                                contentDescription = null,
                                                tint = AppleEmerald
                                            )
                                        }
                                        Spacer(Modifier.width(12.dp))
                                        Column {
                                            Text(
                                                text = "Create Pro Account",
                                                style = MaterialTheme.typography.titleLarge,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            Text(
                                                text = "Includes 25,000 IQD welcome virtual balance",
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = AppleEmerald
                                            )
                                        }
                                    }

                                    OutlinedTextField(
                                        value = signupDisplayName,
                                        onValueChange = { if (it.length <= 40) signupDisplayName = it },
                                        label = { Text("Player Nickname (Optional)") },
                                        placeholder = { Text("e.g. ZerinPro") },
                                        singleLine = true,
                                        shape = RoundedCornerShape(16.dp),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedBorderColor = AppleEmerald,
                                            unfocusedBorderColor = GlassBorder,
                                            focusedContainerColor = ElevatedGlass,
                                            unfocusedContainerColor = ElevatedGlass
                                        ),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("signup_name_input")
                                    )

                                    OutlinedTextField(
                                        value = signupPromoCode,
                                        onValueChange = { if (it.length <= 24) signupPromoCode = it.uppercase() },
                                        label = { Text("Promo Code (Optional)") },
                                        placeholder = { Text("e.g. NOVAPRO") },
                                        leadingIcon = {
                                            Icon(Icons.Rounded.ConfirmationNumber, contentDescription = null)
                                        },
                                        singleLine = true,
                                        shape = RoundedCornerShape(16.dp),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedBorderColor = AppleGold,
                                            unfocusedBorderColor = GlassBorder,
                                            focusedContainerColor = ElevatedGlass,
                                            unfocusedContainerColor = ElevatedGlass
                                        ),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("signup_promo_input")
                                    )

                                    ApplePillButton(
                                        text = stringResource(R.string.auth_google_signup_cta),
                                        icon = Icons.Rounded.PersonAdd,
                                        tag = "google_sign_up_button",
                                        loading = isLoading,
                                        gradientColors = listOf(AppleEmerald, Color(0xFF1F9E43)),
                                        contentColor = Color(0xFF041A0B),
                                        modifier = Modifier.fillMaxWidth(),
                                        onClick = {
                                            errorMessage = null
                                            isLoading = true
                                            onPrepareSignupExtras(
                                                signupDisplayName.trim().ifBlank { null },
                                                signupPromoCode.trim().ifBlank { null }
                                            )
                                            onGoogleSignInClicked(
                                                context = context,
                                                credentialManager = credentialManager,
                                                onAuthSuccess = {
                                                    isLoading = false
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
                                    )
                                }
                            }

                            AuthModeTab.RECOVERY -> {
                                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Box(
                                            modifier = Modifier
                                                .size(42.dp)
                                                .clip(CircleShape)
                                                .background(AppleGold.copy(alpha = 0.18f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.LockReset,
                                                contentDescription = null,
                                                tint = AppleGold
                                            )
                                        }
                                        Spacer(Modifier.width(12.dp))
                                        Column {
                                            Text(
                                                text = "Forgot Password & Recovery",
                                                style = MaterialTheme.typography.titleLarge,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                            Text(
                                                text = "Protected by Google Identity",
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }

                                    Text(
                                        text = "NovaKeno never stores passwords on device. If you forgot your Google Account password or want to switch accounts, use Google's official recovery flow below.",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )

                                    ApplePillButton(
                                        text = stringResource(R.string.auth_forgot_password_cta),
                                        icon = Icons.Rounded.Security,
                                        tag = "google_recovery_button",
                                        gradientColors = listOf(AppleGold, Color(0xFFD99800)),
                                        contentColor = Color(0xFF1C1400),
                                        modifier = Modifier.fillMaxWidth(),
                                        onClick = {
                                            val intent = Intent(
                                                Intent.ACTION_VIEW,
                                                Uri.parse("https://accounts.google.com/signin/recovery")
                                            )
                                            context.startActivity(intent)
                                        }
                                    )

                                    AppleSecondaryPillButton(
                                        text = "Switch Google Account",
                                        icon = Icons.Rounded.SwitchAccount,
                                        tag = "switch_account_button",
                                        tint = AppleCyan,
                                        modifier = Modifier.fillMaxWidth(),
                                        onClick = {
                                            errorMessage = null
                                            isLoading = true
                                            scope.launch {
                                                try {
                                                    credentialManager.clearCredentialState(ClearCredentialStateRequest())
                                                } catch (_: Exception) {
                                                }
                                                onGoogleSignInClicked(
                                                    context = context,
                                                    credentialManager = credentialManager,
                                                    onAuthSuccess = {
                                                        isLoading = false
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
                                        }
                                    )
                                }
                            }
                        }
                    }

                    if (!errorMessage.isNullOrBlank()) {
                        Spacer(Modifier.height(12.dp))
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = MaterialTheme.colorScheme.errorContainer,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = errorMessage ?: "",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                }

                Spacer(Modifier.height(16.dp))
                Text(
                    text = "Virtual IQD Live Keno Studio • Copyright-Free Original Brand",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
            }
        }
    }
}

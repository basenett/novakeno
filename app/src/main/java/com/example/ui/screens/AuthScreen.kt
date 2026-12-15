package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Casino
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.LockReset
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PrivacyTip
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.SwitchAccount
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleCyan
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.ElevatedGlass
import com.example.ui.theme.GlassBorder
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.ObsidianBg
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

enum class AuthModeTab {
    LOGIN,
    SIGNUP,
    RECOVERY
}

private enum class LegalDocType {
    TERMS,
    PRIVACY
}

private data class PromoBallPreview(
    val number: Int,
    val highlight: Color,
    val base: Color,
    val deep: Color
)

private val AdPreviewBalls = listOf(
    PromoBallPreview(7, Color(0xFF6AFF6A), Color(0xFF1CA81C), Color(0xFF074207)),
    PromoBallPreview(15, Color(0xFFD2FF66), Color(0xFF8AD614), Color(0xFF396104)),
    PromoBallPreview(24, Color(0xFF70F5FF), Color(0xFF00B8D4), Color(0xFF004F5E)),
    PromoBallPreview(38, Color(0xFF7596FF), Color(0xFF1B3AD6), Color(0xFF081459)),
    PromoBallPreview(46, Color(0xFFFFF275), Color(0xFFE0BA14), Color(0xFF665104)),
    PromoBallPreview(59, Color(0xFFFFB066), Color(0xFFF56A00), Color(0xFF6B2A00)),
    PromoBallPreview(68, Color(0xFFFF666B), Color(0xFFD6181F), Color(0xFF5D0508)),
    PromoBallPreview(77, Color(0xFFFF75CE), Color(0xFFD81B8A), Color(0xFF5E0639))
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AuthScreen(
    onPrepareSignupExtras: (displayName: String?, promoCode: String?) -> Unit,
    onAuthSuccess: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val scrollState = rememberScrollState()
    val credentialManager = remember { CredentialManager.create(context) }

    var selectedTab by remember { mutableStateOf(AuthModeTab.LOGIN) }
    var signupDisplayName by remember { mutableStateOf("") }
    var signupPromoCode by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var activeLegalDoc by remember { mutableStateOf<LegalDocType?>(null) }
    var authCardScrollY by remember { mutableIntStateOf(0) }

    LaunchedEffect(Unit) {
        attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = onAuthSuccess,
            onUnauthenticated = {},
            scope = scope
        )
    }

    fun launchGoogleAuth(isSignupFlow: Boolean) {
        errorMessage = null
        isLoading = true
        if (isSignupFlow) {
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
            .background(ObsidianBg)
    ) {
        // Full-bleed luxury VIP Keno AD background artwork
        Image(
            painter = painterResource(id = R.drawable.img_keno_promo_bg_1797344587775),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize()
        )
        // Multi-stop dark editorial scrim so text and controls stay crisp
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0xFF060910).copy(alpha = 0.72f),
                            Color(0xFF070A12).copy(alpha = 0.80f),
                            Color(0xFF06080E).copy(alpha = 0.94f)
                        )
                    )
                )
        )

        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
        ) {
            val isWide = maxWidth >= 780.dp

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(scrollState)
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Column(
                    modifier = Modifier.widthIn(max = 1040.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    // 1. TOP BAR: Brand + 18+ + Sign In / Create Account / Google Login right at the top
                    TopPromoHeaderBar(
                        isLoading = isLoading,
                        onQuickSignIn = {
                            selectedTab = AuthModeTab.LOGIN
                            errorMessage = null
                            if (authCardScrollY > 0) {
                                scope.launch { scrollState.animateScrollTo(authCardScrollY) }
                            }
                        },
                        onQuickCreateAccount = {
                            selectedTab = AuthModeTab.SIGNUP
                            errorMessage = null
                            if (authCardScrollY > 0) {
                                scope.launch { scrollState.animateScrollTo(authCardScrollY) }
                            }
                        },
                        onInstantGoogle = { launchGoogleAuth(false) }
                    )

                    // 2. PLAY & WIN AD HERO + AUTH ACCESS CARD
                    if (isWide) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(18.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Box(modifier = Modifier.weight(1.15f)) {
                                PlayAndWinAdHeroCard(
                                    isLoading = isLoading,
                                    onPlayWithGoogle = { launchGoogleAuth(false) },
                                    onCreateBonusAccount = {
                                        selectedTab = AuthModeTab.SIGNUP
                                        errorMessage = null
                                    }
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .weight(0.95f)
                                    .onGloballyPositioned { coords ->
                                        authCardScrollY = coords.positionInParent().y.roundToInt()
                                    }
                            ) {
                                AuthAccessCard(
                                    selectedTab = selectedTab,
                                    onSelectTab = {
                                        selectedTab = it
                                        errorMessage = null
                                    },
                                    signupDisplayName = signupDisplayName,
                                    onDisplayNameChange = { signupDisplayName = it },
                                    signupPromoCode = signupPromoCode,
                                    onPromoCodeChange = { signupPromoCode = it },
                                    isLoading = isLoading,
                                    errorMessage = errorMessage,
                                    onSignInWithGoogle = { launchGoogleAuth(false) },
                                    onSignUpWithGoogle = { launchGoogleAuth(true) },
                                    onOpenRecovery = {
                                        val intent = Intent(
                                            Intent.ACTION_VIEW,
                                            Uri.parse("https://accounts.google.com/signin/recovery")
                                        )
                                        context.startActivity(intent)
                                    },
                                    onSwitchAccount = {
                                        errorMessage = null
                                        isLoading = true
                                        scope.launch {
                                            try {
                                                credentialManager.clearCredentialState(ClearCredentialStateRequest())
                                            } catch (_: Exception) {
                                            }
                                            launchGoogleAuth(false)
                                        }
                                    }
                                )
                            }
                        }
                    } else {
                        PlayAndWinAdHeroCard(
                            isLoading = isLoading,
                            onPlayWithGoogle = { launchGoogleAuth(false) },
                            onCreateBonusAccount = {
                                selectedTab = AuthModeTab.SIGNUP
                                errorMessage = null
                                if (authCardScrollY > 0) {
                                    scope.launch { scrollState.animateScrollTo(authCardScrollY) }
                                }
                            }
                        )

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .onGloballyPositioned { coords ->
                                    authCardScrollY = coords.positionInParent().y.roundToInt()
                                }
                        ) {
                            AuthAccessCard(
                                selectedTab = selectedTab,
                                onSelectTab = {
                                    selectedTab = it
                                    errorMessage = null
                                },
                                signupDisplayName = signupDisplayName,
                                onDisplayNameChange = { signupDisplayName = it },
                                signupPromoCode = signupPromoCode,
                                onPromoCodeChange = { signupPromoCode = it },
                                isLoading = isLoading,
                                errorMessage = errorMessage,
                                onSignInWithGoogle = { launchGoogleAuth(false) },
                                onSignUpWithGoogle = { launchGoogleAuth(true) },
                                onOpenRecovery = {
                                    val intent = Intent(
                                        Intent.ACTION_VIEW,
                                        Uri.parse("https://accounts.google.com/signin/recovery")
                                    )
                                    context.startActivity(intent)
                                },
                                onSwitchAccount = {
                                    errorMessage = null
                                    isLoading = true
                                    scope.launch {
                                        try {
                                            credentialManager.clearCredentialState(ClearCredentialStateRequest())
                                        } catch (_: Exception) {
                                        }
                                        launchGoogleAuth(false)
                                    }
                                }
                            )
                        }
                    }

                    // 3. WHY PLAY AD HIGHLIGHTS STRIP
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        maxItemsInEachRow = if (isWide) 3 else 1
                    ) {
                        AdHighlightPill(
                            icon = Icons.Rounded.Casino,
                            accent = AppleGold,
                            title = "4K Live Glass Studio",
                            subtitle = "Realistic multi-color 80-ball globe & 3-tier S-tube draw every 3 minutes.",
                            modifier = if (isWide) Modifier.weight(1f) else Modifier.fillMaxWidth()
                        )
                        AdHighlightPill(
                            icon = Icons.Rounded.EmojiEvents,
                            accent = AppleEmerald,
                            title = "Bet Money & Win IQD",
                            subtitle = "Stake from 1,000 IQD up to 1,850,000 IQD per set with up to 10,000x payouts.",
                            modifier = if (isWide) Modifier.weight(1f) else Modifier.fillMaxWidth()
                        )
                        AdHighlightPill(
                            icon = Icons.Rounded.Sync,
                            accent = AppleCyan,
                            title = "Synced App & Website",
                            subtitle = "One Google Account connects your live wallet, multi-sets, and dashboard everywhere.",
                            modifier = if (isWide) Modifier.weight(1f) else Modifier.fillMaxWidth()
                        )
                    }

                    // 4. LEGAL FOOTER UNDER SCREEN: 18+ Forbidden, Real Game Notice, Terms & Conditions, Privacy Policy, All Rights Reserved
                    LegalComplianceFooter(
                        onOpenTerms = { activeLegalDoc = LegalDocType.TERMS },
                        onOpenPrivacy = { activeLegalDoc = LegalDocType.PRIVACY }
                    )
                }
            }
        }

        // TERMS & CONDITIONS / PRIVACY POLICY MODAL DIALOG
        activeLegalDoc?.let { docType ->
            LegalDocumentDialog(
                docType = docType,
                onDismiss = { activeLegalDoc = null }
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TopPromoHeaderBar(
    isLoading: Boolean,
    onQuickSignIn: () -> Unit,
    onQuickCreateAccount: () -> Unit,
    onInstantGoogle: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(22.dp),
        color = Color(0xFF0D111C).copy(alpha = 0.88f),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        FlowRow(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.align(Alignment.CenterVertically)
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(AppleGold, Color(0xFFB37B00)),
                                center = Offset(10f, 10f)
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "K",
                        fontFamily = JetBrainsMonoFamily,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF1A1200),
                        fontSize = 16.sp
                    )
                }
                Spacer(Modifier.width(10.dp))
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = stringResource(R.string.app_name),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                        Spacer(Modifier.width(6.dp))
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = AppleCoral.copy(alpha = 0.20f),
                            border = BorderStroke(1.dp, AppleCoral.copy(alpha = 0.75f))
                        ) {
                            Text(
                                text = "18+",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color(0xFFFF8A80),
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                            )
                        }
                    }
                    Text(
                        text = "LIVE 4K KENO STUDIO",
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleGold,
                        letterSpacing = 0.8.sp
                    )
                }
            }

            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = Color.White.copy(alpha = 0.08f),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f)),
                    modifier = Modifier
                        .heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(50))
                        .clickable(enabled = !isLoading, onClick = onQuickSignIn)
                        .testTag("top_sign_in_button")
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = "Sign In",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(50),
                    color = AppleEmerald.copy(alpha = 0.22f),
                    border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.7f)),
                    modifier = Modifier
                        .heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(50))
                        .clickable(enabled = !isLoading, onClick = onQuickCreateAccount)
                        .testTag("top_create_account_button")
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = "Create Account",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = AppleEmerald
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(50),
                    color = Color.White,
                    modifier = Modifier
                        .heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(50))
                        .clickable(enabled = !isLoading, onClick = onInstantGoogle)
                        .testTag("top_google_button")
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        GoogleGMark(size = 16.dp)
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "Google",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFF12151C)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun PlayAndWinAdHeroCard(
    isLoading: Boolean,
    onPlayWithGoogle: () -> Unit,
    onCreateBonusAccount: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(28.dp),
        color = Color(0xFF0C111D).copy(alpha = 0.84f),
        border = BorderStroke(
            1.2.dp,
            Brush.linearGradient(
                listOf(
                    AppleGold.copy(alpha = 0.65f),
                    AppleEmerald.copy(alpha = 0.45f),
                    AppleBlue.copy(alpha = 0.40f)
                )
            )
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Play & Win AD Ribbon
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = AppleGold.copy(alpha = 0.18f),
                    border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.65f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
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
                            text = stringResource(R.string.ad_play_win_badge),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.ExtraBold,
                            color = AppleGold
                        )
                    }
                }
            }

            Text(
                text = stringResource(R.string.ad_hero_headline),
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.ExtraBold,
                color = Color.White,
                lineHeight = 34.sp
            )

            Text(
                text = stringResource(R.string.ad_hero_subheadline),
                style = MaterialTheme.typography.bodyMedium,
                color = Color(0xFFC8D1E2),
                lineHeight = 20.sp
            )

            // Glossy 8-Color Keno Ball AD Strip
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = Color(0xFF070A11).copy(alpha = 0.86f),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.10f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    AdPreviewBalls.forEach { ball ->
                        GlossyPreviewBall(ball = ball, modifier = Modifier.size(34.dp))
                    }
                }
            }

            // 4 AD Promo Stat Chips
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    AdMetricTile(
                        value = "10,000x",
                        label = "MAX PAYOUT",
                        accent = AppleGold,
                        modifier = Modifier.weight(1f)
                    )
                    AdMetricTile(
                        value = "1,000 IQD",
                        label = "MIN STAKE",
                        accent = AppleCyan,
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    AdMetricTile(
                        value = "25,000 IQD",
                        label = "WELCOME BONUS",
                        accent = AppleEmerald,
                        modifier = Modifier.weight(1f)
                    )
                    AdMetricTile(
                        value = "EVERY 3 MIN",
                        label = "LIVE 4K DRAW",
                        accent = AppleBlue,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ApplePillButton(
                    text = "Play & Win Now",
                    icon = Icons.AutoMirrored.Rounded.Login,
                    tag = "hero_play_win_button",
                    loading = isLoading,
                    gradientColors = listOf(AppleGold, Color(0xFFD99800)),
                    contentColor = Color(0xFF1A1200),
                    modifier = Modifier.weight(1f),
                    onClick = onPlayWithGoogle
                )
                AppleSecondaryPillButton(
                    text = "Claim Bonus",
                    icon = Icons.Rounded.PersonAdd,
                    tag = "hero_claim_bonus_button",
                    tint = AppleEmerald,
                    modifier = Modifier.weight(0.92f),
                    onClick = onCreateBonusAccount
                )
            }
        }
    }
}

@Composable
private fun GlossyPreviewBall(ball: PromoBallPreview, modifier: Modifier = Modifier) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val r = size.minDimension / 2f
            val center = Offset(size.width / 2f, size.height / 2f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(ball.highlight, ball.base, ball.deep),
                    center = Offset(center.x - r * 0.28f, center.y - r * 0.30f),
                    radius = r * 1.25f
                ),
                radius = r,
                center = center
            )
            drawCircle(
                color = Color.White,
                radius = r * 0.56f,
                center = center
            )
            drawCircle(
                color = Color.White.copy(alpha = 0.55f),
                radius = r * 0.16f,
                center = Offset(center.x - r * 0.36f, center.y - r * 0.38f)
            )
        }
        Text(
            text = ball.number.toString(),
            fontFamily = JetBrainsMonoFamily,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 11.sp,
            color = Color(0xFF121318)
        )
    }
}

@Composable
private fun AdMetricTile(
    value: String,
    label: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = Color(0xFF131928).copy(alpha = 0.85f),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.30f)),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
            Text(
                text = value,
                fontFamily = JetBrainsMonoFamily,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp,
                color = accent
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = Color(0xFF9EA9BC),
                letterSpacing = 0.6.sp
            )
        }
    }
}

@Composable
private fun AuthAccessCard(
    selectedTab: AuthModeTab,
    onSelectTab: (AuthModeTab) -> Unit,
    signupDisplayName: String,
    onDisplayNameChange: (String) -> Unit,
    signupPromoCode: String,
    onPromoCodeChange: (String) -> Unit,
    isLoading: Boolean,
    errorMessage: String?,
    onSignInWithGoogle: () -> Unit,
    onSignUpWithGoogle: () -> Unit,
    onOpenRecovery: () -> Unit,
    onSwitchAccount: () -> Unit
) {
    val context = LocalContext.current
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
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
            onSelect = onSelectTab,
            tagPrefix = "auth_tab"
        )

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
                                        text = "Sign In to NovaKeno",
                                        style = MaterialTheme.typography.titleLarge,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    Text(
                                        text = "One-tap Google Sign-In • Synced Cloud Wallet",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }

                            Text(
                                text = "Log in with your Google Account to enter the live 4K Keno studio, place IQD bets, and track payouts across Android & Web.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )

                            GoogleBrandActionButton(
                                text = stringResource(R.string.auth_google_signin_cta),
                                loading = isLoading,
                                tag = "google_sign_in_button",
                                onClick = onSignInWithGoogle
                            )

                            AppleSecondaryPillButton(
                                text = "New player? Create Account with 25,000 IQD",
                                icon = Icons.Rounded.PersonAdd,
                                tag = "switch_to_signup_button",
                                tint = AppleEmerald,
                                modifier = Modifier.fillMaxWidth(),
                                onClick = { onSelectTab(AuthModeTab.SIGNUP) }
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
                                        text = "Create Account (18+)",
                                        style = MaterialTheme.typography.titleLarge,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    Text(
                                        text = "Includes 25,000 IQD welcome balance",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = AppleEmerald
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = signupDisplayName,
                                onValueChange = { if (it.length <= 40) onDisplayNameChange(it) },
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
                                onValueChange = { if (it.length <= 24) onPromoCodeChange(it.uppercase()) },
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
                                onClick = onSignUpWithGoogle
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
                                        text = "Account Recovery",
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
                                text = "NovaKeno never stores raw passwords. Use Google's official recovery flow or switch Google accounts below.",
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
                                onClick = onOpenRecovery
                            )

                            AppleSecondaryPillButton(
                                text = "Switch Google Account",
                                icon = Icons.Rounded.SwitchAccount,
                                tag = "switch_account_button",
                                tint = AppleCyan,
                                modifier = Modifier.fillMaxWidth(),
                                onClick = onSwitchAccount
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
                        text = errorMessage,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onErrorContainer,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun GoogleBrandActionButton(
    text: String,
    loading: Boolean,
    tag: String,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(50),
        color = Color.White,
        shadowElevation = 6.dp,
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clip(RoundedCornerShape(50))
            .clickable(enabled = !loading, onClick = onClick)
            .testTag(tag)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            GoogleGMark(size = 20.dp)
            Spacer(Modifier.width(10.dp))
            Text(
                text = if (loading) "Connecting to Google..." else text,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                color = Color(0xFF111318)
            )
        }
    }
}

@Composable
private fun GoogleGMark(size: androidx.compose.ui.unit.Dp) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(Color(0xFFF1F5F9))
            .border(1.dp, Color(0xFFCBD5E1), CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = "G",
            fontWeight = FontWeight.ExtraBold,
            fontSize = (size.value * 0.62f).sp,
            color = Color(0xFF1A73E8)
        )
    }
}

@Composable
private fun AdHighlightPill(
    icon: ImageVector,
    accent: Color,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = Color(0xFF0D121E).copy(alpha = 0.84f),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.11f)),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.Top
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(accent.copy(alpha = 0.16f)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(20.dp)
                )
            }
            Spacer(Modifier.width(12.dp))
            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = Color.White
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFF9EA9BC),
                    lineHeight = 17.sp
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun LegalComplianceFooter(
    onOpenTerms: () -> Unit,
    onOpenPrivacy: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(20.dp),
        color = Color(0xFF090C14).copy(alpha = 0.90f),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.12f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Under-18 Forbidden + Real Game Wagering Warning Banner
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = AppleCoral.copy(alpha = 0.14f),
                border = BorderStroke(1.dp, AppleCoral.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(AppleCoral),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "18+",
                            fontFamily = JetBrainsMonoFamily,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 11.sp,
                            color = Color.White
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    Text(
                        text = stringResource(R.string.legal_under_18_notice),
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFFFFD8D5),
                        lineHeight = 16.sp
                    )
                }
            }

            // Clickable Terms & Conditions + Privacy Policy pills
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = Color.White.copy(alpha = 0.06f),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.16f)),
                    modifier = Modifier
                        .heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(50))
                        .clickable(onClick = onOpenTerms)
                        .testTag("terms_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Description,
                            contentDescription = null,
                            tint = AppleGold,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = stringResource(R.string.legal_terms_title),
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(50),
                    color = Color.White.copy(alpha = 0.06f),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.16f)),
                    modifier = Modifier
                        .heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(50))
                        .clickable(onClick = onOpenPrivacy)
                        .testTag("privacy_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.PrivacyTip,
                            contentDescription = null,
                            tint = AppleCyan,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = stringResource(R.string.legal_privacy_title),
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White
                        )
                    }
                }
            }

            HorizontalDivider(color = Color.White.copy(alpha = 0.08f))

            Text(
                text = "${stringResource(R.string.legal_all_rights)} • NovaKeno Live Studio",
                style = MaterialTheme.typography.labelSmall,
                color = Color(0xFF9EA9BC),
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
private fun LegalDocumentDialog(
    docType: LegalDocType,
    onDismiss: () -> Unit
) {
    val isTerms = docType == LegalDocType.TERMS
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF101522),
        titleContentColor = Color.White,
        textContentColor = Color(0xFFD0D8E8),
        icon = {
            Icon(
                imageVector = if (isTerms) Icons.Rounded.WarningAmber else Icons.Rounded.PrivacyTip,
                contentDescription = null,
                tint = if (isTerms) AppleGold else AppleCyan
            )
        },
        title = {
            Text(
                text = if (isTerms) "NovaKeno Terms & Conditions" else "NovaKeno Privacy Policy",
                fontWeight = FontWeight.ExtraBold
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .heightIn(max = 380.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (isTerms) {
                    Text(
                        text = "1. STRICT 18+ AGE REQUIREMENT",
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFFFF8A80)
                    )
                    Text("Access to NovaKeno website and mobile app is strictly forbidden to anyone under 18 years of age. By signing in or creating an account, you confirm you are at least 18 years old.")
                    Text(
                        text = "2. REAL KENO WAGERING & WINNING PAYOUTS",
                        fontWeight = FontWeight.Bold,
                        color = AppleGold
                    )
                    Text("NovaKeno is a live 80-ball Keno game where players place bets in IQD (minimum 1,000 IQD per set, up to 1,850,000 IQD) and win IQD payouts based on matched numbers and official round odds (up to 10,000x). All draws run synchronously across web and Android.")
                    Text(
                        text = "3. RESPONSIBLE GAMING & FAIR PLAY",
                        fontWeight = FontWeight.Bold,
                        color = AppleEmerald
                    )
                    Text("Only wager amounts you can afford. Automated bots, multi-account abuse, or tampering with live round settlements results in permanent account suspension.")
                    Text(
                        text = "4. INTELLECTUAL PROPERTY",
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Text("© 2026 NovaKeno. All Rights Reserved. All studio visuals, odds tables, and software are protected.")
                } else {
                    Text(
                        text = "1. INFORMATION WE COLLECT",
                        fontWeight = FontWeight.Bold,
                        color = AppleCyan
                    )
                    Text("When you sign in or create an account with Google, NovaKeno receives your verified Google user ID, email address, display name, and avatar URL via Firebase Authentication.")
                    Text(
                        text = "2. HOW WE USE YOUR DATA",
                        fontWeight = FontWeight.Bold,
                        color = AppleEmerald
                    )
                    Text("Your profile, IQD balance, active Keno sets, ticket history, and promo redemptions are securely stored in Google Cloud Firestore and synchronized between the NovaKeno Android app and website.")
                    Text(
                        text = "3. SECURITY & NO PASSWORD STORAGE",
                        fontWeight = FontWeight.Bold,
                        color = AppleGold
                    )
                    Text("NovaKeno never collects or stores your Google password. All authentication tokens are encrypted and verified directly by Google Identity & Firebase.")
                    Text(
                        text = "4. UNDER-18 PROTECTION",
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFFFF8A80)
                    )
                    Text("Users under 18 are strictly prohibited. Accounts identified as belonging to minors are immediately restricted and removed.")
                    Text("© 2026 NovaKeno. All Rights Reserved.")
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("I Understand & Close", color = AppleGold, fontWeight = FontWeight.Bold)
            }
        }
    )
}

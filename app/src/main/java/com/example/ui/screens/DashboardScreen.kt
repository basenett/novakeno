package com.example.ui.screens

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.Toll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.example.localization.AppLanguage
import com.example.localization.NovaStrings
import com.example.localization.stringsFor
import androidx.compose.foundation.layout.heightIn
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.model.BalanceLog
import com.example.model.BetType
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoTicket
import com.example.model.PaymentMethod
import com.example.model.RedeemedPromo
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.WalletMethod
import com.example.model.WalletRequest
import com.example.model.WalletRequestType
import com.example.model.formatIqd
import com.example.ui.components.AppleGlassCard
import com.example.ui.components.ApplePillButton
import com.example.ui.components.AppleProfitChart
import com.example.ui.components.AppleSecondaryPillButton
import com.example.ui.components.LegalDocType
import com.example.ui.components.LegalDocumentDialog
import com.example.ui.components.LegalLinksFooter
import com.example.ui.components.AppleSegmentedControl
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleCyan
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.JetBrainsMonoFamily
import java.text.SimpleDateFormat
import java.util.Locale

enum class DashboardPage {
    OVERVIEW,
    DEPOSIT,
    WITHDRAW
}

enum class TicketFilter(val label: String) {
    ALL("All"),
    WINS("Wins"),
    LOSSES("Misses")
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DashboardScreen(
    isWideLayout: Boolean,
    language: AppLanguage,
    isDarkMode: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    profileState: UiState<UserProfile?>,
    ticketsState: UiState<List<KenoTicket>>,
    walletRequestsState: UiState<List<WalletRequest>>,
    paymentMethods: List<PaymentMethod>,
    gameConfig: GameConfig = GameConfig(),
    isAdmin: Boolean,
    isProAdmin: Boolean = false,
    isNormalAdmin: Boolean = false,
    balanceLogs: List<BalanceLog> = emptyList(),
    redeemedPromos: List<RedeemedPromo> = emptyList(),
    supportUnreadCount: Int = 0,
    onOpenSupportChat: () -> Unit = {},
    onSubmitDeposit: (String?, String, Long, String, String, String?, (Boolean, String) -> Unit) -> Unit,
    onSubmitWithdraw: (String?, String, Long, String, String, String?, (Boolean, String) -> Unit) -> Unit,
    onRedeemPromo: (String, (Boolean, String) -> Unit) -> Unit,
    onUpdateDisplayName: (String, (Boolean, String) -> Unit) -> Unit,
    onSignOut: () -> Unit
) {
    val strings = remember(language) { stringsFor(language) }
    var currentPage by remember { mutableStateOf(DashboardPage.OVERVIEW) }
    var showPastSetsModal by remember { mutableStateOf(false) }
    var showTransactionsModal by remember { mutableStateOf(false) }
    var showPromoDialog by remember { mutableStateOf(false) }
    var showEditNameDialog by remember { mutableStateOf(false) }
    var activeLegalDoc by remember { mutableStateOf<LegalDocType?>(null) }
    var depositHistoryExpanded by remember { mutableStateOf(false) }
    var withdrawHistoryExpanded by remember { mutableStateOf(false) }

    if (currentPage != DashboardPage.OVERVIEW) {
        BackHandler { currentPage = DashboardPage.OVERVIEW }
    }

    val profile = (profileState as? UiState.Success)?.data
    val tickets = (ticketsState as? UiState.Success)?.data.orEmpty()
    val walletRequests = (walletRequestsState as? UiState.Success)?.data.orEmpty()

    val totalTxCount = remember(walletRequests, balanceLogs, redeemedPromos) {
        walletRequests.size + balanceLogs.size + redeemedPromos.size
    }

    val profitCurve = remember(tickets) {
        tickets.take(16).reversed().map { it.payout - it.stake }
    }
    val depositMethods = remember(paymentMethods) {
        paymentMethods.filter { it.depositEnabled }
    }
    val withdrawMethods = remember(paymentMethods) {
        paymentMethods.filter { it.withdrawEnabled }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Top Segmented Sub-Navigation: Overview | Deposit | Withdraw
        item {
            AppleSegmentedControl(
                items = DashboardPage.entries,
                selectedItem = currentPage,
                labelFor = { page ->
                    when (page) {
                        DashboardPage.OVERVIEW -> strings.dashOverview
                        DashboardPage.DEPOSIT -> strings.dashDeposit
                        DashboardPage.WITHDRAW -> strings.dashWithdraw
                    }
                },
                onSelect = { currentPage = it },
                tagPrefix = "dashboard_page"
            )
        }

        when (currentPage) {
            DashboardPage.DEPOSIT -> {
                val depositHistory = walletRequests.filter { it.type == WalletRequestType.DEPOSIT.id }
                val depMaintOn = gameConfig.maintenanceMode || gameConfig.depositMaintenance
                if (depMaintOn && !isProAdmin) {
                    item {
                        com.example.ui.components.InlineMaintenanceCard(
                            language = language,
                            isDeposit = true,
                            customNote = gameConfig.maintenanceNote
                        )
                    }
                } else {
                    if (depMaintOn && isProAdmin) {
                        item {
                            val mc = remember(language) { com.example.ui.components.maintenanceCopyFor(language) }
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = AppleGold.copy(alpha = 0.16f),
                                border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.45f))
                            ) {
                                Text(
                                    text = mc.adminOverridePill,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFFFD86B),
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                    item {
                        WalletTransactionPage(
                            strings = strings,
                            isDeposit = true,
                            title = strings.depositTitle,
                            copy = strings.depositCopy,
                            balanceLabel = strings.depositBalLabel,
                            amountLabel = strings.depositAmtLabel,
                            accountLabel = strings.depositAcctLabel,
                            noteLabel = strings.depositNoteLabel,
                            submitLabel = strings.depositSubmitBtn,
                            backLabel = strings.backLabel,
                            currentBalance = profile?.balance ?: 0L,
                            methods = depositMethods,
                            onBack = { currentPage = DashboardPage.OVERVIEW },
                            onSubmit = onSubmitDeposit
                        )
                    }
                }
                item {
                    WalletHistoryToggleButton(
                        title = strings.depositHistoryTitle,
                        count = depositHistory.size,
                        expanded = depositHistoryExpanded,
                        testTag = "deposit_history_toggle_button",
                        onClick = { depositHistoryExpanded = !depositHistoryExpanded }
                    )
                }
                if (depositHistoryExpanded) {
                    if (depositHistory.isEmpty()) {
                        item {
                            AppleGlassCard {
                                Text(
                                    text = strings.noDepositHistory,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    } else {
                        items(depositHistory, key = { it.id }) { req ->
                            WalletRequestRowCard(req, strings)
                        }
                    }
                }
            }

            DashboardPage.WITHDRAW -> {
                val withdrawHistory = walletRequests.filter { it.type == WalletRequestType.WITHDRAW.id }
                val wdMaintOn = gameConfig.maintenanceMode || gameConfig.withdrawMaintenance
                if (wdMaintOn && !isProAdmin) {
                    item {
                        com.example.ui.components.InlineMaintenanceCard(
                            language = language,
                            isDeposit = false,
                            customNote = gameConfig.maintenanceNote
                        )
                    }
                } else {
                    if (wdMaintOn && isProAdmin) {
                        item {
                            val mc = remember(language) { com.example.ui.components.maintenanceCopyFor(language) }
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = AppleGold.copy(alpha = 0.16f),
                                border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.45f))
                            ) {
                                Text(
                                    text = mc.adminOverridePill,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFFFD86B),
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }
                    item {
                        WalletTransactionPage(
                            strings = strings,
                            isDeposit = false,
                            title = strings.withdrawTitle,
                            copy = strings.withdrawCopy,
                            balanceLabel = strings.withdrawBalLabel,
                            amountLabel = strings.withdrawAmtLabel,
                            accountLabel = strings.withdrawAcctLabel,
                            noteLabel = strings.withdrawNoteLabel,
                            submitLabel = strings.withdrawSubmitBtn,
                            backLabel = strings.backLabel,
                            currentBalance = profile?.balance ?: 0L,
                            methods = withdrawMethods,
                            onBack = { currentPage = DashboardPage.OVERVIEW },
                            onSubmit = onSubmitWithdraw
                        )
                    }
                }
                item {
                    WalletHistoryToggleButton(
                        title = strings.withdrawHistoryTitle,
                        count = withdrawHistory.size,
                        expanded = withdrawHistoryExpanded,
                        testTag = "withdraw_history_toggle_button",
                        onClick = { withdrawHistoryExpanded = !withdrawHistoryExpanded }
                    )
                }
                if (withdrawHistoryExpanded) {
                    if (withdrawHistory.isEmpty()) {
                        item {
                            AppleGlassCard {
                                Text(
                                    text = strings.noWithdrawHistory,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    } else {
                        items(withdrawHistory, key = { it.id }) { req ->
                            WalletRequestRowCard(req, strings)
                        }
                    }
                }
            }

            DashboardPage.OVERVIEW -> {
                // Hero Balance Card — Gold-Blue Gradient (Glass Premium 2027)
                item {
                    val balanceText = formatIqd(profile?.balance ?: 0L)
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(28.dp))
                            .background(
                                Brush.linearGradient(
                                    colors = listOf(
                                        Color(0xFF132247),
                                        Color(0xFF0F1B38),
                                        Color(0xFF3C2A0F)
                                    )
                                )
                            )
                            .background(
                                Brush.radialGradient(
                                    colors = listOf(
                                        AppleBlue.copy(alpha = 0.34f),
                                        Color.Transparent
                                    )
                                )
                            )
                            .testTag("dashboard_hero_balance_card")
                    ) {
                        Surface(
                            color = Color.Transparent,
                            shape = RoundedCornerShape(28.dp),
                            border = BorderStroke(
                                width = 1.dp,
                                brush = Brush.linearGradient(
                                    colors = listOf(
                                        AppleGold.copy(alpha = 0.56f),
                                        AppleBlue.copy(alpha = 0.45f),
                                        Color.White.copy(alpha = 0.14f)
                                    )
                                )
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 22.dp, vertical = 22.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = strings.dashBalance.uppercase(Locale.getDefault()),
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.Bold,
                                        color = AppleGold.copy(alpha = 0.90f),
                                        letterSpacing = 1.sp
                                    )
                                    Icon(
                                        imageVector = Icons.Rounded.AccountBalanceWallet,
                                        contentDescription = strings.dashBalance,
                                        tint = AppleGold,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                                Text(
                                    text = balanceText,
                                    fontFamily = JetBrainsMonoFamily,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 34.sp,
                                    lineHeight = 40.sp,
                                    color = Color.White
                                )
                            }
                        }
                    }
                }

                // Profile & Sync Header
                item {
                    AppleGlassCard(accentGlow = AppleBlue) {
                        when (profileState) {
                            is UiState.Loading -> {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    CircularProgressIndicator(modifier = Modifier.size(22.dp))
                                    Text(strings.loadingDashboard)
                                }
                            }

                            is UiState.Error -> {
                                Text(
                                    text = profileState.message,
                                    color = MaterialTheme.colorScheme.error
                                )
                            }

                            is UiState.Success -> {
                                val p = profileState.data
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(50.dp)
                                                .clip(CircleShape)
                                                .background(AppleBlue.copy(alpha = 0.2f)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.AccountCircle,
                                                contentDescription = "Player Avatar",
                                                tint = AppleCyan,
                                                modifier = Modifier.size(32.dp)
                                            )
                                        }
                                        Spacer(Modifier.width(12.dp))
                                        Column {
                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                Text(
                                                    text = p?.displayName?.ifBlank { "Nova Player" } ?: "Nova Player",
                                                    style = MaterialTheme.typography.titleLarge,
                                                    color = MaterialTheme.colorScheme.onSurface
                                                )
                                                IconButton(
                                                    onClick = { showEditNameDialog = true },
                                                    modifier = Modifier
                                                        .minimumInteractiveComponentSize()
                                                        .testTag("edit_name_button")
                                                ) {
                                                    Icon(
                                                        imageVector = Icons.Rounded.Edit,
                                                        contentDescription = "Edit Display Name",
                                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                                        modifier = Modifier.size(16.dp)
                                                    )
                                                }
                                            }
                                            Text(
                                                text = p?.email ?: "",
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }

                                    val roleBadgeLabel = when {
                                        isNormalAdmin -> strings.proFeatures.normalAdminBadge
                                        isAdmin -> strings.adminProBadge
                                        else -> strings.proPlayerBadge
                                    }
                                    val roleBadgeColor = when {
                                        isNormalAdmin -> AppleCyan
                                        isAdmin -> AppleGold
                                        else -> AppleEmerald
                                    }
                                    Surface(
                                        shape = RoundedCornerShape(50),
                                        color = roleBadgeColor.copy(alpha = 0.16f),
                                        border = BorderStroke(1.dp, roleBadgeColor)
                                    ) {
                                        Text(
                                            text = roleBadgeLabel,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = roleBadgeColor,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                        )
                                    }
                                }

                                Spacer(Modifier.height(14.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    ApplePillButton(
                                        text = "+ ${strings.dashDeposit}",
                                        icon = Icons.Rounded.ArrowDownward,
                                        tag = "dashboard_open_deposit_button",
                                        gradientColors = listOf(Color(0xFF16A34A), AppleEmerald),
                                        onClick = { currentPage = DashboardPage.DEPOSIT },
                                        modifier = Modifier.weight(1f)
                                    )
                                    ApplePillButton(
                                        text = strings.dashWithdraw,
                                        icon = Icons.Rounded.ArrowUpward,
                                        tag = "dashboard_open_withdraw_button",
                                        gradientColors = listOf(AppleBlue, Color(0xFF2563EB)),
                                        onClick = { currentPage = DashboardPage.WITHDRAW },
                                        modifier = Modifier.weight(1f)
                                    )
                                }

                                Spacer(Modifier.height(10.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    ApplePillButton(
                                        text = strings.dashRedeemPromo,
                                        icon = Icons.Rounded.ConfirmationNumber,
                                        tag = "dashboard_promo_button",
                                        gradientColors = listOf(Color(0xFFD97706), AppleGold),
                                        contentColor = Color(0xFF1C1304),
                                        onClick = { showPromoDialog = true },
                                        modifier = Modifier.weight(1f)
                                    )
                                    AppleSecondaryPillButton(
                                        text = strings.dashSignOut,
                                        icon = Icons.AutoMirrored.Rounded.Logout,
                                        tag = "sign_out_button",
                                        tint = AppleCoral,
                                        onClick = onSignOut,
                                        modifier = Modifier.weight(0.85f)
                                    )
                                }
                            }
                        }
                    }
                }

                // Realistic Customer Support Card (AI Assistant + Live Agent)
                item {
                    Surface(
                        onClick = onOpenSupportChat,
                        shape = RoundedCornerShape(20.dp),
                        color = AppleEmerald.copy(alpha = 0.12f),
                        border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.45f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .minimumInteractiveComponentSize()
                            .testTag("dashboard_open_support_button")
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(44.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(AppleEmerald),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.SupportAgent,
                                        contentDescription = strings.dashSupportTitle,
                                        tint = Color.White,
                                        modifier = Modifier.size(25.dp)
                                    )
                                }
                                Column {
                                    Text(
                                        text = strings.dashSupportTitle,
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    Text(
                                        text = strings.dashSupportSub,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                if (supportUnreadCount > 0) {
                                    Surface(
                                        shape = CircleShape,
                                        color = AppleCoral
                                    ) {
                                        Text(
                                            text = if (supportUnreadCount > 99) "99+" else supportUnreadCount.toString(),
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = Color.White,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                        )
                                    }
                                }
                                Surface(
                                    shape = RoundedCornerShape(50),
                                    color = AppleEmerald.copy(alpha = 0.22f)
                                ) {
                                    Text(
                                        text = strings.dashSupportCta,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = AppleEmerald,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                // Language & Dark/Light Theme Card in Dashboard
                item {
                    AppleGlassCard(accentGlow = AppleCyan, contentPadding = 16.dp) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Language,
                                    contentDescription = null,
                                    tint = AppleCyan,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = strings.dashPrefsTitle,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                            }

                            Surface(
                                onClick = onToggleDarkMode,
                                shape = RoundedCornerShape(50),
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("dashboard_theme_toggle")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(
                                        imageVector = if (isDarkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                        contentDescription = strings.dashPrefsTitle,
                                        tint = AppleGold,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = if (isDarkMode) strings.lightLabel else strings.darkLabel,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            AppLanguage.entries.forEach { lang ->
                                val selected = lang == language
                                Surface(
                                    onClick = { onSelectLanguage(lang) },
                                    shape = RoundedCornerShape(14.dp),
                                    color = if (selected) AppleBlue else MaterialTheme.colorScheme.surfaceVariant,
                                    border = BorderStroke(
                                        1.dp,
                                        if (selected) AppleBlue else MaterialTheme.colorScheme.outline
                                    ),
                                    modifier = Modifier
                                        .minimumInteractiveComponentSize()
                                        .testTag("dashboard_lang_${lang.code}")
                                ) {
                                    Text(
                                        text = lang.displayName,
                                        style = MaterialTheme.typography.labelLarge,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (selected) Color.White else MaterialTheme.colorScheme.onSurface,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                // Bento Metrics Grid
                item {
                    val gamesPlayed = profile?.gamesPlayed ?: 0L
                    val gamesWon = profile?.gamesWon ?: 0L
                    val winRate = if (gamesPlayed > 0L) "${(gamesWon * 100 / gamesPlayed)}%" else "0%"
                    val netTotal = (profile?.totalWon ?: 0L) - (profile?.totalWagered ?: 0L)
                    val netText = if (netTotal >= 0) "+${formatIqd(netTotal)}" else "-${formatIqd(-netTotal)}"

                    if (isWideLayout) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            BentoStatTile(strings.dashBalance, formatIqd(profile?.balance ?: 0L), Icons.Rounded.Toll, AppleGold, Modifier.weight(1f))
                            BentoStatTile(strings.dashWinRate, winRate, Icons.Rounded.CheckCircle, AppleEmerald, Modifier.weight(1f))
                            BentoStatTile(strings.dashBestMult, "${profile?.bestMultiplier ?: 0.0}x", Icons.Rounded.EmojiEvents, AppleCyan, Modifier.weight(1f))
                            BentoStatTile(
                                strings.dashNet,
                                netText,
                                Icons.Rounded.AutoGraph,
                                if (netTotal >= 0) AppleEmerald else AppleCoral,
                                Modifier.weight(1f)
                            )
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                BentoStatTile(strings.dashBalance, formatIqd(profile?.balance ?: 0L), Icons.Rounded.Toll, AppleGold, Modifier.weight(1f))
                                BentoStatTile(strings.dashWinRate, winRate, Icons.Rounded.CheckCircle, AppleEmerald, Modifier.weight(1f))
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                BentoStatTile(strings.dashBestMult, "${profile?.bestMultiplier ?: 0.0}x", Icons.Rounded.EmojiEvents, AppleCyan, Modifier.weight(1f))
                                BentoStatTile(
                                    strings.dashNet,
                                    netText,
                                    Icons.Rounded.AutoGraph,
                                    if (netTotal >= 0) AppleEmerald else AppleCoral,
                                    Modifier.weight(1f)
                                )
                            }
                        }
                    }
                }

                // Modern Action Buttons: View Past Sets & Transactions
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        ModernDashboardActionCard(
                            title = strings.proFeatures.dashPastSetsTitle,
                            subtitle = strings.proFeatures.dashPastSetsSub,
                            count = tickets.size,
                            icon = Icons.Rounded.History,
                            accent = AppleGold,
                            tag = "dashboard_open_past_sets_button",
                            onClick = { showPastSetsModal = true }
                        )
                        ModernDashboardActionCard(
                            title = strings.proFeatures.dashTransactionsTitle,
                            subtitle = strings.proFeatures.dashTransactionsSub,
                            count = totalTxCount,
                            icon = Icons.Rounded.ReceiptLong,
                            accent = AppleEmerald,
                            tag = "dashboard_open_transactions_button",
                            onClick = { showTransactionsModal = true }
                        )
                    }
                }

                // Profit Analytics Card
                item {
                    AppleGlassCard(accentGlow = AppleCyan) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = strings.sessionPerformance,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = "${strings.recentTrajectoryPrefix} ${profitCurve.size} ${strings.recentTrajectorySuffix}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Rounded.CloudDone,
                                    contentDescription = null,
                                    tint = AppleEmerald,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(4.dp))
                                Text(
                                    text = strings.liveSyncLabel,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = AppleEmerald
                                )
                            }
                        }
                        Spacer(Modifier.height(12.dp))
                        AppleProfitChart(netValues = profitCurve, emptyText = strings.profitChartEmpty)
                    }
                }
            }
        }

        item {
            LegalLinksFooter(
                language = language,
                onOpenTerms = { activeLegalDoc = LegalDocType.TERMS },
                onOpenPrivacy = { activeLegalDoc = LegalDocType.PRIVACY },
                modifier = Modifier.padding(top = 8.dp)
            )
        }

        item { Spacer(Modifier.height(16.dp)) }
    }

    if (showPastSetsModal) {
        PastSetsModalDialog(
            strings = strings,
            ticketsState = ticketsState,
            onDismiss = { showPastSetsModal = false }
        )
    }

    if (showTransactionsModal) {
        TransactionsModalDialog(
            strings = strings,
            walletRequests = walletRequests,
            balanceLogs = balanceLogs,
            redeemedPromos = redeemedPromos,
            onDismiss = { showTransactionsModal = false }
        )
    }

    if (showPromoDialog) {
        PromoRedeemDialog(
            strings = strings,
            onDismiss = { showPromoDialog = false },
            onRedeem = onRedeemPromo
        )
    }

    if (showEditNameDialog) {
        EditNameDialog(
            strings = strings,
            initialName = profile?.displayName ?: "",
            onDismiss = { showEditNameDialog = false },
            onSave = onUpdateDisplayName
        )
    }

    activeLegalDoc?.let { doc ->
        LegalDocumentDialog(
            docType = doc,
            language = language,
            gameConfig = gameConfig,
            onDismiss = { activeLegalDoc = null }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun WalletTransactionPage(
    strings: NovaStrings,
    isDeposit: Boolean,
    title: String,
    copy: String,
    balanceLabel: String,
    amountLabel: String,
    accountLabel: String,
    noteLabel: String,
    submitLabel: String,
    backLabel: String,
    currentBalance: Long,
    methods: List<PaymentMethod>,
    onBack: () -> Unit,
    onSubmit: (String?, String, Long, String, String, String?, (Boolean, String) -> Unit) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var selectedMethodId by remember(methods) {
        mutableStateOf(methods.firstOrNull()?.id.orEmpty())
    }
    val selectedMethod = methods.firstOrNull { it.id == selectedMethodId } ?: methods.firstOrNull()
    var amountText by remember { mutableStateOf("10000") }
    var accountNumber by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var proofDataUrl by remember { mutableStateOf<String?>(null) }
    var proofPreviewBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var encodingProof by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<Pair<Boolean, String>?>(null) }

    val pickPhotoLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        encodingProof = true
        scope.launch {
            val encoded = encodeUriToProofDataUrl(context, uri)
            encodingProof = false
            if (encoded != null) {
                proofDataUrl = encoded.first
                proofPreviewBitmap = encoded.second
                feedback = null
            } else {
                feedback = false to "Could not read selected image."
            }
        }
    }

    val accent = if (isDeposit) AppleEmerald else AppleBlue

    AppleGlassCard(accentGlow = accent) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(
                    imageVector = Icons.Rounded.AccountBalanceWallet,
                    contentDescription = null,
                    tint = accent
                )
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
            TextButton(
                onClick = onBack,
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .testTag(if (isDeposit) "deposit_back_button" else "withdraw_back_button")
            ) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = backLabel, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text(backLabel)
            }
        }

        Spacer(Modifier.height(6.dp))
        Text(
            text = copy,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        Spacer(Modifier.height(12.dp))
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surfaceVariant,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = balanceLabel,
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = formatIqd(currentBalance),
                    fontFamily = JetBrainsMonoFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = AppleGold
                )
            }
        }

        Spacer(Modifier.height(14.dp))
        Text(
            text = if (isDeposit) strings.depositChooseMethod else strings.withdrawChooseMethod,
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(8.dp))
        if (methods.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = strings.adminPmEmpty,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                )
            }
        } else {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                methods.forEach { method ->
                    val active = method.id == selectedMethod?.id
                    Surface(
                        onClick = { selectedMethodId = method.id },
                        shape = RoundedCornerShape(12.dp),
                        color = if (active) accent.copy(alpha = 0.2f) else MaterialTheme.colorScheme.surfaceVariant,
                        border = BorderStroke(1.dp, if (active) accent else MaterialTheme.colorScheme.outline),
                        modifier = Modifier.minimumInteractiveComponentSize()
                    ) {
                        Text(
                            text = method.name,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                            color = if (active) accent else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                        )
                    }
                }
            }
        }

        if (isDeposit && selectedMethod != null && selectedMethod.accountNumber.isNotBlank() && selectedMethod.accountNumber.trim() != "-") {
            Spacer(Modifier.height(10.dp))
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(1.dp, accent.copy(alpha = 0.45f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = selectedMethod.name,
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (selectedMethod.accountHolderName.isNotBlank()) {
                        Text(
                            text = selectedMethod.accountHolderName,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        text = selectedMethod.accountNumber,
                        fontFamily = JetBrainsMonoFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = AppleGold
                    )
                    if (!selectedMethod.notes.isNullOrBlank()) {
                        Text(
                            text = selectedMethod.notes,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            listOf(5000L to "5K", 10000L to "10K", 25000L to "25K", 50000L to "50K", 100000L to "100K").forEach { (preset, lbl) ->
                Surface(
                    onClick = { amountText = preset.toString() },
                    shape = RoundedCornerShape(10.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier
                        .weight(1f)
                        .minimumInteractiveComponentSize()
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(vertical = 8.dp)) {
                        Text(lbl, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = amountText,
            onValueChange = { if (it.all { ch -> ch.isDigit() } && it.length <= 7) amountText = it },
            label = { Text(amountLabel) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag(if (isDeposit) "deposit_amount_input" else "withdraw_amount_input")
        )

        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = accountNumber,
            onValueChange = { if (it.length <= 40) accountNumber = it },
            label = { Text(accountLabel) },
            placeholder = { Text("0750 123 4567") },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag(if (isDeposit) "deposit_account_input" else "withdraw_account_input")
        )

        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = note,
            onValueChange = { if (it.length <= 120) note = it },
            label = { Text(noteLabel) },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag(if (isDeposit) "deposit_note_input" else "withdraw_note_input")
        )

        Spacer(Modifier.height(12.dp))
        OutlinedButton(
            enabled = !encodingProof && !submitting,
            onClick = {
                pickPhotoLauncher.launch(
                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                )
            },
            shape = RoundedCornerShape(14.dp),
            border = BorderStroke(1.dp, accent.copy(alpha = 0.6f)),
            modifier = Modifier
                .fillMaxWidth()
                .minimumInteractiveComponentSize()
                .testTag(if (isDeposit) "deposit_pick_screenshot_btn" else "withdraw_pick_qr_btn")
        ) {
            if (encodingProof) {
                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                Spacer(Modifier.width(8.dp))
            } else {
                Icon(
                    imageVector = Icons.Rounded.AddPhotoAlternate,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(8.dp))
            }
            Text(
                text = if (isDeposit) strings.walletUploadScreenshotBtn else strings.walletUploadQrBtn,
                color = MaterialTheme.colorScheme.onSurface
            )
        }

        proofPreviewBitmap?.let { bmp ->
            Spacer(Modifier.height(10.dp))
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(1.dp, accent.copy(alpha = 0.55f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Image(
                        bitmap = bmp.asImageBitmap(),
                        contentDescription = strings.walletProofReadyLabel,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(10.dp))
                    )
                    Text(
                        text = strings.walletProofReadyLabel,
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.Medium,
                        color = accent,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(
                        onClick = {
                            proofDataUrl = null
                            proofPreviewBitmap = null
                        },
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag(if (isDeposit) "deposit_clear_proof_btn" else "withdraw_clear_proof_btn")
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = strings.walletRemoveProofBtn,
                            tint = AppleCoral
                        )
                    }
                }
            }
        }

        feedback?.let { (ok, msg) ->
            Spacer(Modifier.height(10.dp))
            Text(
                text = msg,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = if (ok) AppleEmerald else AppleCoral
            )
        }

        Spacer(Modifier.height(14.dp))
        ApplePillButton(
            text = submitLabel,
            icon = if (isDeposit) Icons.Rounded.ArrowDownward else Icons.Rounded.ArrowUpward,
            tag = if (isDeposit) "submit_deposit_button" else "submit_withdraw_button",
            enabled = !submitting && !encodingProof && selectedMethod != null,
            loading = submitting,
            gradientColors = if (isDeposit) listOf(AppleEmerald, Color(0xFF1F9E43)) else listOf(AppleBlue, Color(0xFF0060DF)),
            contentColor = if (isDeposit) Color(0xFF041A0B) else Color.White,
            modifier = Modifier.fillMaxWidth(),
            onClick = {
                val amt = amountText.toLongOrNull() ?: 0L
                val minAmt = if (isDeposit) 2000L else 10000L
                if (amt !in minAmt..KenoPayoutEngine.MAX_WALLET_IQD) {
                    feedback = false to (if (isDeposit) strings.validationDepositRange else strings.validationWithdrawRange)
                    return@ApplePillButton
                }
                if (!isDeposit && amt > currentBalance) {
                    feedback = false to "${strings.validationWithdrawInsufficient} ${formatIqd(currentBalance)})."
                    return@ApplePillButton
                }
                if (accountNumber.trim().length < 4) {
                    feedback = false to strings.validationWalletAccount
                    return@ApplePillButton
                }
                val chosen = selectedMethod ?: return@ApplePillButton
                submitting = true
                feedback = null
                onSubmit(chosen.id, chosen.name, amt, accountNumber.trim(), note.trim(), proofDataUrl) { ok, msg ->
                    submitting = false
                    feedback = ok to msg
                    if (ok) {
                        accountNumber = ""
                        note = ""
                        proofDataUrl = null
                        proofPreviewBitmap = null
                    }
                }
            }
        )
    }
}

private suspend fun encodeUriToProofDataUrl(
    context: Context,
    uri: Uri
): Pair<String, Bitmap>? = withContext(Dispatchers.IO) {
    runCatching {
        val rawBitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: return@runCatching null

        val maxDim = 800
        val longest = maxOf(rawBitmap.width, rawBitmap.height).coerceAtLeast(1)
        val initialScale = minOf(1f, maxDim.toFloat() / longest.toFloat())
        var scaled = if (initialScale < 1f) {
            Bitmap.createScaledBitmap(
                rawBitmap,
                (rawBitmap.width * initialScale).toInt().coerceAtLeast(1),
                (rawBitmap.height * initialScale).toInt().coerceAtLeast(1),
                true
            )
        } else {
            rawBitmap
        }

        val baos = ByteArrayOutputStream()
        var dataUrl = ""
        for (attempt in 0..4) {
            baos.reset()
            val quality = (82 - attempt * 12).coerceAtLeast(40)
            scaled.compress(Bitmap.CompressFormat.JPEG, quality, baos)
            val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
            val candidate = "data:image/jpeg;base64,$b64"
            dataUrl = candidate
            if (candidate.length <= 190_000) break
            scaled = Bitmap.createScaledBitmap(
                scaled,
                (scaled.width * 0.72f).toInt().coerceAtLeast(64),
                (scaled.height * 0.72f).toInt().coerceAtLeast(64),
                true
            )
        }
        if (dataUrl.length > 240_000) return@runCatching null
        dataUrl to scaled
    }.getOrNull()
}

@Composable
private fun WalletRequestRowCard(req: WalletRequest, strings: NovaStrings) {
    val dateFmt = remember { SimpleDateFormat("MMM d • HH:mm", Locale.getDefault()) }
    val timeText = req.createdAt?.toDate()?.let { dateFmt.format(it) } ?: strings.statusPending
    val statusColor = when (req.status) {
        "APPROVED" -> AppleEmerald
        "REJECTED" -> AppleCoral
        else -> AppleGold
    }
    val typeText = if (req.type == "DEPOSIT") strings.typeDeposit else strings.typeWithdraw
    val statusText = when (req.status) {
        "APPROVED" -> strings.statusApproved
        "REJECTED" -> strings.statusRejected
        else -> strings.statusPending
    }
    AppleGlassCard(accentGlow = statusColor, contentPadding = 14.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "$typeText • ${req.method}",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "${req.accountNumber} • $timeText",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = formatIqd(req.amount),
                    fontFamily = JetBrainsMonoFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Surface(
                    shape = RoundedCornerShape(50),
                    color = statusColor.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, statusColor)
                ) {
                    Text(
                        text = statusText,
                        style = MaterialTheme.typography.labelSmall,
                        color = statusColor,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun BentoStatTile(
    label: String,
    value: String,
    icon: ImageVector,
    accent: Color,
    modifier: Modifier = Modifier
) {
    AppleGlassCard(
        modifier = modifier,
        accentGlow = accent,
        contentPadding = 14.dp
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(16.dp)
            )
        }
        Spacer(Modifier.height(6.dp))
        Text(
            text = value,
            fontFamily = JetBrainsMonoFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp,
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
private fun TicketLedgerCard(ticket: KenoTicket, strings: NovaStrings) {
    val isPending = ticket.status == "PENDING"
    val isWin = ticket.payout > 0L
    val dateFormatter = remember { SimpleDateFormat("MMM d • HH:mm", Locale.getDefault()) }
    val timeText = ticket.createdAt?.toDate()?.let { dateFormatter.format(it) } ?: strings.liveWord
    val betTypeText = when (BetType.fromRaw(ticket.betType)) {
        BetType.SYSTEM -> strings.betTypeSystem
        BetType.ALL_IN -> strings.betTypeAllIn
        BetType.NONE_IN -> strings.betTypeNoneIn
    }

    AppleGlassCard(
        accentGlow = when {
            isPending -> AppleGold
            isWin -> AppleEmerald
            else -> null
        },
        contentPadding = 14.dp
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "KN${ticket.roundNumber} • $betTypeText",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "$timeText • ${ticket.matchedNumbers.size}/${ticket.selectedNumbers.size} ${strings.hitsLabel}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = when {
                        isPending -> formatIqd(ticket.stake)
                        isWin -> "+${formatIqd(ticket.payout)}"
                        else -> "-${formatIqd(ticket.stake)}"
                    },
                    fontFamily = JetBrainsMonoFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = when {
                        isPending -> AppleGold
                        isWin -> AppleEmerald
                        else -> AppleCoral
                    }
                )
                if (isPending) {
                    Text(
                        text = strings.statusPending,
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleGold
                    )
                } else if (isWin) {
                    Text(
                        text = "${ticket.multiplier}x",
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleGold
                    )
                }
            }
        }

        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            ticket.selectedNumbers.take(10).forEach { num ->
                val hit = num in ticket.matchedNumbers
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = if (hit) AppleEmerald.copy(alpha = 0.25f) else MaterialTheme.colorScheme.surfaceVariant,
                    border = BorderStroke(1.dp, if (hit) AppleEmerald else MaterialTheme.colorScheme.outline)
                ) {
                    Text(
                        text = num.toString(),
                        fontFamily = JetBrainsMonoFamily,
                        fontSize = 11.sp,
                        color = if (hit) AppleEmerald else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun EditNameDialog(
    strings: NovaStrings,
    initialName: String,
    onDismiss: () -> Unit,
    onSave: (String, (Boolean, String) -> Unit) -> Unit
) {
    var name by remember { mutableStateOf(initialName) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        title = { Text(strings.editNameTitle) },
        text = {
            OutlinedTextField(
                value = name,
                onValueChange = { if (it.length <= 40) name = it },
                label = { Text(strings.displayNameLabel) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        },
        confirmButton = {
            TextButton(
                enabled = !saving && name.trim().isNotBlank(),
                onClick = {
                    saving = true
                    onSave(name) { ok, _ ->
                        saving = false
                        if (ok) onDismiss()
                    }
                }
            ) {
                Text(if (saving) strings.savingLabel else strings.saveLabel)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(strings.cancel) }
        }
    )
}

@Composable
private fun WalletHistoryToggleButton(
    title: String,
    count: Int,
    expanded: Boolean,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        color = if (expanded) AppleBlue.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(
            1.dp,
            if (expanded) AppleBlue.copy(alpha = 0.45f) else MaterialTheme.colorScheme.outline.copy(alpha = 0.45f)
        ),
        modifier = Modifier
            .fillMaxWidth()
            .minimumInteractiveComponentSize()
            .testTag(testTag)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 13.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Surface(
                    shape = RoundedCornerShape(50),
                    color = AppleBlue.copy(alpha = 0.2f)
                ) {
                    Text(
                        text = count.toString(),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        color = AppleBlue,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
            Icon(
                imageVector = if (expanded) Icons.Rounded.KeyboardArrowUp else Icons.Rounded.KeyboardArrowDown,
                contentDescription = title,
                tint = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun ModernDashboardActionCard(
    title: String,
    subtitle: String,
    count: Int,
    icon: ImageVector,
    accent: Color,
    tag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = accent.copy(alpha = 0.11f),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.42f)),
        modifier = Modifier
            .fillMaxWidth()
            .minimumInteractiveComponentSize()
            .testTag(tag)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 13.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.weight(1f)
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(accent.copy(alpha = 0.22f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = title,
                        tint = accent,
                        modifier = Modifier.size(23.dp)
                    )
                }
                Column {
                    Text(
                        text = title,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = accent.copy(alpha = 0.24f)
                ) {
                    Text(
                        text = count.toString(),
                        fontFamily = JetBrainsMonoFamily,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = accent,
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                    )
                }
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                    contentDescription = title,
                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

private enum class PastSetsFilter { ALL, PENDING, WIN, LOST }

@Composable
private fun PastSetsModalDialog(
    strings: NovaStrings,
    ticketsState: UiState<List<KenoTicket>>,
    onDismiss: () -> Unit
) {
    var filter by remember { mutableStateOf(PastSetsFilter.ALL) }
    val allTickets = (ticketsState as? UiState.Success)?.data.orEmpty()
    val filtered = remember(allTickets, filter) {
        when (filter) {
            PastSetsFilter.ALL -> allTickets
            PastSetsFilter.PENDING -> allTickets.filter { it.status == "PENDING" }
            PastSetsFilter.WIN -> allTickets.filter { it.status != "PENDING" && it.payout > 0L }
            PastSetsFilter.LOST -> allTickets.filter { it.status != "PENDING" && it.payout == 0L }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.35f)),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 24.dp)
                .heightIn(max = 640.dp)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${strings.proFeatures.dashPastSetsTitle} (${filtered.size})",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.minimumInteractiveComponentSize()
                    ) {
                        Icon(Icons.Rounded.Close, contentDescription = strings.closeBtn)
                    }
                }

                AppleSegmentedControl(
                    items = PastSetsFilter.entries,
                    selectedItem = filter,
                    labelFor = { pf ->
                        when (pf) {
                            PastSetsFilter.ALL -> strings.filterAll
                            PastSetsFilter.PENDING -> strings.proFeatures.pastSetsFilterPending
                            PastSetsFilter.WIN -> strings.filterWins
                            PastSetsFilter.LOST -> strings.filterMisses
                        }
                    },
                    onSelect = { filter = it },
                    tagPrefix = "past_sets_filter"
                )

                when (ticketsState) {
                    is UiState.Loading -> {
                        Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                    }

                    is UiState.Error -> {
                        Text(ticketsState.message, color = MaterialTheme.colorScheme.error)
                    }

                    is UiState.Success -> {
                        if (filtered.isEmpty()) {
                            Box(Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
                                Text(
                                    text = strings.proFeatures.pastSetsEmpty,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        } else {
                            LazyColumn(
                                modifier = Modifier.weight(1f, fill = false),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                items(filtered, key = { it.id }) { ticket ->
                                    TicketLedgerCard(ticket, strings)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private enum class UnifiedTxFilter { ALL, DEPOSIT, WITHDRAW, BONUS, ADMIN }

private data class UnifiedTxItem(
    val id: String,
    val category: UnifiedTxFilter,
    val title: String,
    val subtitle: String,
    val amountDelta: Long,
    val statusBadge: String,
    val accent: Color,
    val sortSeconds: Long
)

@Composable
private fun TransactionsModalDialog(
    strings: NovaStrings,
    walletRequests: List<WalletRequest>,
    balanceLogs: List<BalanceLog>,
    redeemedPromos: List<RedeemedPromo>,
    onDismiss: () -> Unit
) {
    var filter by remember { mutableStateOf(UnifiedTxFilter.ALL) }
    val dateFmt = remember { SimpleDateFormat("dd MMM • HH:mm", Locale.US) }

    val allItems = remember(walletRequests, balanceLogs, redeemedPromos, strings) {
        val list = mutableListOf<UnifiedTxItem>()
        walletRequests.forEach { req ->
            val isDep = req.type == WalletRequestType.DEPOSIT.id
            val ts = req.createdAt?.seconds ?: 0L
            val timeText = req.createdAt?.toDate()?.let { dateFmt.format(it) }.orEmpty()
            val statusColor = when (req.status) {
                "APPROVED" -> AppleEmerald
                "REJECTED" -> AppleCoral
                else -> AppleGold
            }
            list.add(
                UnifiedTxItem(
                    id = "wr_${req.id}",
                    category = if (isDep) UnifiedTxFilter.DEPOSIT else UnifiedTxFilter.WITHDRAW,
                    title = "${if (isDep) strings.typeDeposit else strings.typeWithdraw} • ${req.method}",
                    subtitle = listOf(timeText, req.accountNumber).filter { it.isNotBlank() }.joinToString(" • "),
                    amountDelta = if (isDep) req.amount else -req.amount,
                    statusBadge = when (req.status) {
                        "APPROVED" -> strings.statusApproved
                        "REJECTED" -> strings.statusRejected
                        else -> strings.statusPending
                    },
                    accent = statusColor,
                    sortSeconds = ts
                )
            )
        }
        redeemedPromos.forEach { promo ->
            val ts = promo.createdAt?.seconds ?: 0L
            val timeText = promo.createdAt?.toDate()?.let { dateFmt.format(it) }.orEmpty()
            list.add(
                UnifiedTxItem(
                    id = "pr_${promo.id}",
                    category = UnifiedTxFilter.BONUS,
                    title = "${strings.proFeatures.txFilterBonus} • ${promo.code}",
                    subtitle = timeText,
                    amountDelta = promo.rewardCoins,
                    statusBadge = strings.proFeatures.txFilterBonus,
                    accent = AppleGold,
                    sortSeconds = ts
                )
            )
        }
        balanceLogs.forEach { log ->
            val ts = log.createdAt?.seconds ?: 0L
            val timeText = log.createdAt?.toDate()?.let { dateFmt.format(it) }.orEmpty()
            val isBonus = log.logType == "BONUS"
            val isPos = log.delta >= 0L
            list.add(
                UnifiedTxItem(
                    id = "bl_${log.id}",
                    category = if (isBonus) UnifiedTxFilter.BONUS else UnifiedTxFilter.ADMIN,
                    title = log.note.ifBlank { strings.proFeatures.txFilterAdmin },
                    subtitle = timeText,
                    amountDelta = log.delta,
                    statusBadge = if (isBonus) strings.proFeatures.txFilterBonus else strings.proFeatures.txFilterAdmin,
                    accent = if (isPos) AppleEmerald else AppleCoral,
                    sortSeconds = ts
                )
            )
        }
        list.sortedByDescending { it.sortSeconds }
    }

    val filtered = remember(allItems, filter) {
        if (filter == UnifiedTxFilter.ALL) allItems else allItems.filter { it.category == filter }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.35f)),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 24.dp)
                .heightIn(max = 640.dp)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${strings.proFeatures.dashTransactionsTitle} (${filtered.size})",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.minimumInteractiveComponentSize()
                    ) {
                        Icon(Icons.Rounded.Close, contentDescription = strings.closeBtn)
                    }
                }

                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    UnifiedTxFilter.entries.forEach { tf ->
                        val selected = tf == filter
                        val label = when (tf) {
                            UnifiedTxFilter.ALL -> strings.proFeatures.txFilterAll
                            UnifiedTxFilter.DEPOSIT -> strings.proFeatures.txFilterDeposit
                            UnifiedTxFilter.WITHDRAW -> strings.proFeatures.txFilterWithdraw
                            UnifiedTxFilter.BONUS -> strings.proFeatures.txFilterBonus
                            UnifiedTxFilter.ADMIN -> strings.proFeatures.txFilterAdmin
                        }
                        Surface(
                            onClick = { filter = tf },
                            shape = RoundedCornerShape(50),
                            color = if (selected) AppleEmerald else MaterialTheme.colorScheme.surfaceVariant,
                            border = BorderStroke(1.dp, if (selected) AppleEmerald else MaterialTheme.colorScheme.outline),
                            modifier = Modifier.minimumInteractiveComponentSize()
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                color = if (selected) Color.White else MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                            )
                        }
                    }
                }

                if (filtered.isEmpty()) {
                    Box(Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
                        Text(
                            text = strings.proFeatures.txEmpty,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier.weight(1f, fill = false),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filtered, key = { it.id }) { item ->
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
                                border = BorderStroke(1.dp, item.accent.copy(alpha = 0.35f)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Surface(
                                                shape = RoundedCornerShape(50),
                                                color = item.accent.copy(alpha = 0.18f)
                                            ) {
                                                Text(
                                                    text = item.statusBadge,
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.Bold,
                                                    color = item.accent,
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                                )
                                            }
                                            Text(
                                                text = item.title,
                                                style = MaterialTheme.typography.titleSmall,
                                                fontWeight = FontWeight.SemiBold,
                                                color = MaterialTheme.colorScheme.onSurface
                                            )
                                        }
                                        if (item.subtitle.isNotBlank()) {
                                            Spacer(Modifier.height(3.dp))
                                            Text(
                                                text = item.subtitle,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }
                                    Text(
                                        text = if (item.amountDelta >= 0L) "+${formatIqd(item.amountDelta)}" else "-${formatIqd(-item.amountDelta)}",
                                        fontFamily = JetBrainsMonoFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp,
                                        color = if (item.amountDelta >= 0L) AppleEmerald else AppleCoral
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

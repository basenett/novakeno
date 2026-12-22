package com.example.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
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
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.CreditCard
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material.icons.rounded.ManageAccounts
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.TextButton
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.ui.platform.LocalContext
import com.example.localization.AppLanguage
import com.example.localization.NovaPreferences
import com.example.localization.NovaStrings
import com.example.localization.localizeNotification
import com.example.localization.stringsFor
import com.example.model.AdminMember
import com.example.model.AppNotification
import com.example.model.BalanceLog
import com.example.model.GameConfig
import com.example.model.PaymentMethod
import com.example.model.PromoCode
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.model.TelegramBotConfig
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.WalletRequest
import com.example.model.formatIqd
import com.example.ui.components.AppleGlassCard
import com.example.ui.components.ApplePillButton
import com.example.ui.components.AppleSecondaryPillButton
import com.example.ui.theme.AppleAmber
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleCyan
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.AppleIndigo
import com.example.ui.theme.ElevatedGlass
import com.example.ui.theme.GlassBorder
import com.example.ui.theme.JetBrainsMonoFamily
import com.google.firebase.Timestamp
import kotlin.math.roundToInt

enum class AdminPage {
    HUB,
    DEPOSIT,
    WITHDRAW,
    PAYMENT_EDIT,
    USERS,
    BALANCE,
    GAME_EDIT,
    PROMOS,
    TELEGRAM,
    NOTIFY,
    NOTIF_LOGS,
    SUPPORT_OPEN,
    SUPPORT_CLOSED,
    NORMAL_ADMINS
}

@Composable
fun AdminScreen(
    isAdmin: Boolean,
    language: AppLanguage,
    gameConfig: GameConfig,
    telegramConfig: TelegramBotConfig,
    paymentMethods: List<PaymentMethod>,
    usersState: UiState<List<UserProfile>>,
    promoCodesState: UiState<List<PromoCode>>,
    walletRequestsState: UiState<List<WalletRequest>>,
    balanceLogsState: UiState<List<BalanceLog>>,
    notificationsState: UiState<List<AppNotification>>,
    supportChatsState: UiState<List<SupportChat>> = UiState.Success(emptyList()),
    selectedSupportChatId: String = "",
    selectedSupportMessages: List<SupportMessage> = emptyList(),
    currentAdminUid: String = "",
    isProAdmin: Boolean = isAdmin,
    isNormalAdmin: Boolean = false,
    normalAdminBalance: Long = 0L,
    adminMembersState: UiState<List<AdminMember>> = UiState.Success(emptyList()),
    onAdjustNormalAdminLimit: (String, String, Long, String, (Boolean, String) -> Unit) -> Unit = { _, _, _, _, _ -> },
    onToggleNormalAdminDisabled: (String, Boolean, (Boolean, String) -> Unit) -> Unit = { _, _, _ -> },
    onRemoveNormalAdmin: (String, (Boolean, String) -> Unit) -> Unit = { _, _ -> },
    onSelectSupportChat: (String) -> Unit = {},
    onSendSupportReply: (String, String, (Boolean, String) -> Unit) -> Unit = { _, _, _ -> },
    onEndSupportChat: (String, String, (Boolean, String) -> Unit) -> Unit = { _, _, _ -> },
    onSaveConfig: (Int, Double, Boolean, String, Boolean, (Boolean, String) -> Unit) -> Unit,
    onSaveFullConfig: (GameConfig, (Boolean, String) -> Unit) -> Unit = { _, _ -> },
    onTriggerLiveDraw: ((Boolean, String) -> Unit) -> Unit,
    onCreatePromo: (String, Long, Long, (Boolean, String) -> Unit) -> Unit,
    onTogglePromo: (String, Boolean) -> Unit,
    onDeletePromo: (String) -> Unit,
    onResolveWalletRequest: (String, String, String, (Boolean, String) -> Unit) -> Unit,
    onSavePaymentMethod: (String?, String, String, String, String?, Boolean, Boolean, Timestamp?, (Boolean, String) -> Unit) -> Unit,
    onDeletePaymentMethod: (String, (Boolean, String) -> Unit) -> Unit,
    onAdjustUserBalanceDelta: (String, Long, String, (Boolean, String) -> Unit) -> Unit,
    onToggleUserStatus: (String, String) -> Unit,
    onSaveTelegramConfig: (Boolean, String, String, Boolean, Boolean, (Boolean, String) -> Unit) -> Unit,
    onTestTelegramAlert: (String, String, (Boolean, String) -> Unit) -> Unit,
    onSendNotification: (String, String, String, String, String, String, String?, (Boolean, String) -> Unit) -> Unit,
    onDeleteNotification: (String, (Boolean, String) -> Unit) -> Unit
) {
    val context = LocalContext.current
    val strings = remember(language) { stringsFor(language) }
    var currentPage by remember { mutableStateOf(AdminPage.HUB) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var seenTick by remember { mutableIntStateOf(0) }

    if (!isAdmin) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            AppleGlassCard(accentGlow = AppleCoral) {
                Icon(
                    imageVector = Icons.Rounded.AdminPanelSettings,
                    contentDescription = strings.adminRestrictedTitle,
                    tint = AppleCoral,
                    modifier = Modifier.size(36.dp)
                )
                Spacer(Modifier.height(10.dp))
                Text(
                    text = strings.adminRestrictedTitle,
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = strings.adminRestrictedCopy,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        return
    }

    // Intercept Android Back inside subpages to return to the 2-column Bento Hub first
    BackHandler(enabled = currentPage != AdminPage.HUB) {
        currentPage = AdminPage.HUB
        statusMessage = null
    }

    val allRequests = (walletRequestsState as? UiState.Success)?.data.orEmpty()
    val depositRequests = remember(allRequests) { allRequests.filter { it.type == "DEPOSIT" } }
    val withdrawRequests = remember(allRequests) { allRequests.filter { it.type == "WITHDRAW" } }
    val pendingDepositsCount = remember(depositRequests) { depositRequests.count { it.status == "PENDING" } }
    val pendingWithdrawsCount = remember(withdrawRequests) { withdrawRequests.count { it.status == "PENDING" } }
    val users = (usersState as? UiState.Success)?.data.orEmpty()
    val promos = (promoCodesState as? UiState.Success)?.data.orEmpty()
    val balanceLogs = (balanceLogsState as? UiState.Success)?.data.orEmpty()
    val adminNotifications = (notificationsState as? UiState.Success)?.data.orEmpty()
    val allSupportChats = (supportChatsState as? UiState.Success)?.data.orEmpty()
    val openSupportCount = remember(allSupportChats) { allSupportChats.count { it.status != "CLOSED" } }
    val unreadOpenSupportCount = remember(allSupportChats) {
        allSupportChats.filter { it.status != "CLOSED" }.sumOf { it.unreadForAdmin.coerceAtLeast(0L) }.toInt()
    }
    val closedSupportCount = remember(allSupportChats) { allSupportChats.count { it.status == "CLOSED" } }
    val allAdmins = (adminMembersState as? UiState.Success)?.data.orEmpty()
    val normalAdmins = remember(allAdmins) { allAdmins.filter { it.adminTier == "normal" } }
    val tgActive = telegramConfig.enabled && telegramConfig.botToken.isNotBlank() && telegramConfig.chatId.isNotBlank()
    val isOnlyNormalAdmin = isNormalAdmin && !isProAdmin

    fun rawCountFor(key: String): Int = when (key) {
        "deposit" -> pendingDepositsCount
        "withdraw" -> pendingWithdrawsCount
        "notif_logs" -> adminNotifications.size
        "support_open" -> if (unreadOpenSupportCount > 0) unreadOpenSupportCount else openSupportCount
        "support_closed" -> closedSupportCount
        "normal_admins" -> normalAdmins.size
        else -> 0
    }

    fun unseenCountFor(key: String): Int {
        val raw = rawCountFor(key)
        if (currentAdminUid.isBlank()) return raw
        val seen = NovaPreferences.getAdminSeenCount(context, currentAdminUid, key)
        if (raw < seen) {
            NovaPreferences.setAdminSeenCount(context, currentAdminUid, key, raw)
            return 0
        }
        return (raw - seen).coerceAtLeast(0)
    }

    fun openPage(page: AdminPage, seenKey: String? = null) {
        if (seenKey != null && currentAdminUid.isNotBlank()) {
            NovaPreferences.setAdminSeenCount(context, currentAdminUid, seenKey, rawCountFor(seenKey))
            seenTick++
        }
        statusMessage = null
        currentPage = page
    }

    // Read seenTick so returning to HUB immediately reflects cleared badges
    @Suppress("UNUSED_EXPRESSION")
    seenTick

    fun pageTitle(page: AdminPage): String = when (page) {
        AdminPage.HUB -> if (isOnlyNormalAdmin) strings.proFeatures.normalAdminBadge else strings.adminTitle
        AdminPage.DEPOSIT -> strings.adminTileDeposit
        AdminPage.WITHDRAW -> strings.adminTileWithdraw
        AdminPage.PAYMENT_EDIT -> strings.adminTilePayments
        AdminPage.USERS -> strings.adminTileUsers
        AdminPage.BALANCE -> strings.adminTileBalance
        AdminPage.GAME_EDIT -> strings.adminTileGame
        AdminPage.PROMOS -> strings.adminTilePromos
        AdminPage.TELEGRAM -> strings.adminTileTelegram
        AdminPage.NOTIFY -> strings.adminTileNotify
        AdminPage.NOTIF_LOGS -> strings.adminTileNotifLogs
        AdminPage.SUPPORT_OPEN, AdminPage.SUPPORT_CLOSED -> strings.adminSupportTitle
        AdminPage.NORMAL_ADMINS -> strings.proFeatures.adminTileNormalAdmins
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (currentPage == AdminPage.HUB) {
            item {
                AppleGlassCard(accentGlow = if (isOnlyNormalAdmin) AppleCyan else AppleGold, contentPadding = 16.dp) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (isOnlyNormalAdmin) strings.proFeatures.normalAdminBadge else strings.adminTitle,
                                style = MaterialTheme.typography.headlineMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = if (isOnlyNormalAdmin) strings.proFeatures.normalAdminLimitHint else strings.adminSubtitle,
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (isOnlyNormalAdmin) AppleCyan else AppleGold
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.AdminPanelSettings,
                            contentDescription = strings.adminTitle,
                            tint = if (isOnlyNormalAdmin) AppleCyan else AppleGold,
                            modifier = Modifier.size(32.dp)
                        )
                    }
                }
            }

            if (isOnlyNormalAdmin) {
                // Normal Admin Credit Wallet Banner
                item {
                    AppleGlassCard(accentGlow = AppleEmerald, contentPadding = 16.dp) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = strings.proFeatures.normalAdminLimitLabel,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = formatIqd(normalAdminBalance),
                                    fontFamily = JetBrainsMonoFamily,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 24.sp,
                                    color = if (normalAdminBalance > 0L) AppleEmerald else AppleCoral
                                )
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text(
                                    text = strings.proFeatures.normalAdminUsersLabel,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = users.size.toString(),
                                    fontFamily = JetBrainsMonoFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 22.sp,
                                    color = AppleCyan
                                )
                            }
                        }
                    }
                }

                // Normal Admin Hub: Users & Balance ONLY
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTileUsers,
                            subtitle = "${users.size} ${strings.accountsWord}",
                            icon = Icons.Rounded.Group,
                            accentColor = AppleIndigo,
                            tag = "admin_tile_users",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.USERS) }
                        )
                        AdminBentoTile(
                            title = strings.adminTileBalance,
                            subtitle = strings.adminSubBalance,
                            icon = Icons.Rounded.AccountBalanceWallet,
                            accentColor = AppleEmerald,
                            tag = "admin_tile_balance",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.BALANCE) }
                        )
                    }
                }
            } else {
                // Row 1: Deposit (left) | Withdraw (right)
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTileDeposit,
                            subtitle = "$pendingDepositsCount ${strings.pendingWord}",
                            icon = Icons.Rounded.ArrowDownward,
                            accentColor = AppleEmerald,
                            badgeCount = unseenCountFor("deposit"),
                            tag = "admin_tile_deposit",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.DEPOSIT, "deposit") }
                        )
                        AdminBentoTile(
                            title = strings.adminTileWithdraw,
                            subtitle = "$pendingWithdrawsCount ${strings.pendingWord}",
                            icon = Icons.Rounded.ArrowUpward,
                            accentColor = AppleAmber,
                            badgeCount = unseenCountFor("withdraw"),
                            tag = "admin_tile_withdraw",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.WITHDRAW, "withdraw") }
                        )
                    }
                }

                // Row 2: Payment Edit (left) | Users (right)
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTilePayments,
                            subtitle = "${paymentMethods.size} • ${strings.adminSubPayments}",
                            icon = Icons.Rounded.CreditCard,
                            accentColor = AppleCyan,
                            tag = "admin_tile_payments",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.PAYMENT_EDIT) }
                        )
                        AdminBentoTile(
                            title = strings.adminTileUsers,
                            subtitle = "${users.size} ${strings.accountsWord}",
                            icon = Icons.Rounded.Group,
                            accentColor = AppleIndigo,
                            tag = "admin_tile_users",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.USERS) }
                        )
                    }
                }

                // Row 3: Balance (left) | Game Edit (right)
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTileBalance,
                            subtitle = strings.adminSubBalance,
                            icon = Icons.Rounded.AccountBalanceWallet,
                            accentColor = AppleEmerald,
                            tag = "admin_tile_balance",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.BALANCE) }
                        )
                        AdminBentoTile(
                            title = strings.adminTileGame,
                            subtitle = strings.adminSubGame,
                            icon = Icons.Rounded.Tune,
                            accentColor = AppleBlue,
                            tag = "admin_tile_game",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.GAME_EDIT) }
                        )
                    }
                }

                // Row 4: Promo Codes (left) | Telegram Bot (right)
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTilePromos,
                            subtitle = "${promos.size} • ${strings.adminSubPromos}",
                            icon = Icons.Rounded.ConfirmationNumber,
                            accentColor = AppleGold,
                            tag = "admin_tile_promos",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.PROMOS) }
                        )
                        AdminBentoTile(
                            title = strings.adminTileTelegram,
                            subtitle = strings.adminSubTelegram,
                            icon = Icons.AutoMirrored.Rounded.Send,
                            accentColor = AppleCyan,
                            statusPill = if (tgActive) "ON" else "OFF",
                            statusPillActive = tgActive,
                            tag = "admin_tile_telegram",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.TELEGRAM) }
                        )
                    }
                }

                // Row 5: Notify / Ad (left) | Sent Alerts (right)
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTileNotify,
                            subtitle = strings.adminSubNotify,
                            icon = Icons.Rounded.Campaign,
                            accentColor = AppleCoral,
                            tag = "admin_tile_notify",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.NOTIFY) }
                        )
                        AdminBentoTile(
                            title = strings.adminTileNotifLogs,
                            subtitle = strings.adminSubNotifLogs,
                            icon = Icons.Rounded.NotificationsActive,
                            accentColor = AppleGold,
                            badgeCount = unseenCountFor("notif_logs"),
                            tag = "admin_tile_notif_logs",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.NOTIF_LOGS, "notif_logs") }
                        )
                    }
                }

                // Row 6: Support Live (Open) | Closed Chats
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AdminBentoTile(
                            title = strings.adminTileSupportOpen,
                            subtitle = "$openSupportCount ${strings.supportStatusOpen}",
                            icon = Icons.Rounded.SupportAgent,
                            accentColor = AppleEmerald,
                            badgeCount = unseenCountFor("support_open"),
                            tag = "admin_tile_support_open",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.SUPPORT_OPEN, "support_open") }
                        )
                        AdminBentoTile(
                            title = strings.adminTileSupportClosed,
                            subtitle = "$closedSupportCount ${strings.supportStatusClosed}",
                            icon = Icons.Rounded.SupportAgent,
                            accentColor = AppleCyan,
                            badgeCount = unseenCountFor("support_closed"),
                            tag = "admin_tile_support_closed",
                            modifier = Modifier.weight(1f),
                            onClick = { openPage(AdminPage.SUPPORT_CLOSED, "support_closed") }
                        )
                    }
                }

                // Row 7: Wide Normal Admins Manager (Admin Pro Only)
                item {
                    AdminBentoTile(
                        title = strings.proFeatures.adminTileNormalAdmins,
                        subtitle = "${normalAdmins.size} • ${strings.proFeatures.adminSubNormalAdmins}",
                        icon = Icons.Rounded.ManageAccounts,
                        accentColor = AppleGold,
                        badgeCount = unseenCountFor("normal_admins"),
                        tag = "admin_tile_normal_admins",
                        modifier = Modifier.fillMaxWidth(),
                        onClick = { openPage(AdminPage.NORMAL_ADMINS, "normal_admins") }
                    )
                }
            }
        } else {
            // Subpage Apple Back Header Bar
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        onClick = {
                            statusMessage = null
                            currentPage = AdminPage.HUB
                        },
                        shape = RoundedCornerShape(50),
                        color = ElevatedGlass,
                        border = BorderStroke(1.dp, GlassBorder),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .heightIn(min = 48.dp)
                            .testTag("admin_back_to_hub")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                                contentDescription = strings.backLabel,
                                tint = AppleBlue,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = strings.backLabel,
                                style = MaterialTheme.typography.labelLarge,
                                color = AppleBlue
                            )
                        }
                    }

                    Text(
                        text = pageTitle(currentPage),
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )

                    if (currentPage == AdminPage.DEPOSIT && pendingDepositsCount > 0) {
                        NumericBadgePill(count = pendingDepositsCount, color = AppleCoral)
                    } else if (currentPage == AdminPage.WITHDRAW && pendingWithdrawsCount > 0) {
                        NumericBadgePill(count = pendingWithdrawsCount, color = AppleCoral)
                    }
                }
            }
        }

        if (!statusMessage.isNullOrBlank()) {
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = AppleBlue.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, AppleBlue),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = statusMessage ?: "",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }

        when (currentPage) {
            AdminPage.HUB -> Unit

            AdminPage.DEPOSIT -> {
                if (depositRequests.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noDepositQueue,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(depositRequests, key = { it.id }) { req ->
                        AdminWalletRequestCard(
                            strings = strings,
                            request = req,
                            onApprove = { note ->
                                onResolveWalletRequest(req.id, "APPROVED", note) { _, msg ->
                                    statusMessage = msg
                                }
                            },
                            onReject = { note ->
                                onResolveWalletRequest(req.id, "REJECTED", note) { _, msg ->
                                    statusMessage = msg
                                }
                            }
                        )
                    }
                }
            }

            AdminPage.WITHDRAW -> {
                if (withdrawRequests.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noWithdrawQueue,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(withdrawRequests, key = { it.id }) { req ->
                        AdminWalletRequestCard(
                            strings = strings,
                            request = req,
                            onApprove = { note ->
                                onResolveWalletRequest(req.id, "APPROVED", note) { _, msg ->
                                    statusMessage = msg
                                }
                            },
                            onReject = { note ->
                                onResolveWalletRequest(req.id, "REJECTED", note) { _, msg ->
                                    statusMessage = msg
                                }
                            }
                        )
                    }
                }
            }

            AdminPage.PAYMENT_EDIT -> {
                item {
                    PaymentMethodsManagerCard(
                        strings = strings,
                        paymentMethods = paymentMethods,
                        onSaveMethod = { existingId, name, holder, account, notes, depOn, wdOn, createdAt ->
                            onSavePaymentMethod(
                                existingId,
                                name,
                                holder,
                                account,
                                notes,
                                depOn,
                                wdOn,
                                createdAt
                            ) { _, msg ->
                                statusMessage = msg
                            }
                        },
                        onDeleteMethod = { id ->
                            onDeletePaymentMethod(id) { _, msg ->
                                statusMessage = msg
                            }
                        }
                    )
                }
            }

            AdminPage.USERS -> {
                if (users.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noPlayersYet,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(users, key = { it.id }) { user ->
                        AdminUserRowCard(
                            strings = strings,
                            user = user,
                            onToggleStatus = { onToggleUserStatus(user.userId, user.status) }
                        )
                    }
                }
            }

            AdminPage.BALANCE -> {
                if (users.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noPlayersYet,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(users, key = { "bal_${it.id}" }) { user ->
                        AdminBalanceUserCard(
                            strings = strings,
                            user = user,
                            onAdjustDelta = { delta, note ->
                                onAdjustUserBalanceDelta(user.userId, delta, note) { _, msg ->
                                    statusMessage = msg
                                }
                            }
                        )
                    }
                }

                item {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = strings.adminBalLogsTitle,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }

                if (balanceLogs.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noBalanceLogsYet,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(balanceLogs, key = { it.id }) { log ->
                        BalanceLogCard(log = log)
                    }
                }
            }

            AdminPage.GAME_EDIT -> {
                item {
                    StudioConfigCard(
                        language = language,
                        strings = strings,
                        gameConfig = gameConfig,
                        onSaveConfig = { dur, mult, auto, banner, maint ->
                            onSaveConfig(dur, mult, auto, banner, maint) { _, msg ->
                                statusMessage = msg
                            }
                        },
                        onSaveFullConfig = { updatedCfg ->
                            onSaveFullConfig(updatedCfg) { _, msg ->
                                statusMessage = msg
                            }
                        },
                        onTriggerLiveDraw = {
                            onTriggerLiveDraw { _, msg ->
                                statusMessage = msg
                            }
                        }
                    )
                }
            }

            AdminPage.PROMOS -> {
                item {
                    PromoCreatorCard(
                        strings = strings,
                        onCreatePromo = { code, reward, maxUses ->
                            onCreatePromo(code, reward, maxUses) { _, msg ->
                                statusMessage = msg
                            }
                        }
                    )
                }

                if (promos.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noPromosYet,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(promos, key = { it.id }) { promo ->
                        PromoItemCard(
                            strings = strings,
                            promo = promo,
                            onToggle = { onTogglePromo(promo.id, !promo.active) },
                            onDelete = { onDeletePromo(promo.id) }
                        )
                    }
                }
            }

            AdminPage.TELEGRAM -> {
                item {
                    TelegramBotSettingsCard(
                        strings = strings,
                        telegramConfig = telegramConfig,
                        onSave = { enabled, token, chatId, notifyDep, notifyWd ->
                            onSaveTelegramConfig(enabled, token, chatId, notifyDep, notifyWd) { _, msg ->
                                statusMessage = msg
                            }
                        },
                        onTest = { token, chatId ->
                            onTestTelegramAlert(token, chatId) { _, msg ->
                                statusMessage = msg
                            }
                        }
                    )
                }
            }

            AdminPage.NOTIFY -> {
                item {
                    AdminSendNotificationCard(
                        strings = strings,
                        users = users,
                        onSend = { targetType, targetUid, targetName, category, title, body, badgeText ->
                            onSendNotification(targetType, targetUid, targetName, category, title, body, badgeText) { _, msg ->
                                statusMessage = msg
                            }
                        }
                    )
                }
            }

            AdminPage.NOTIF_LOGS -> {
                if (adminNotifications.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.adminNotifLogsEmpty,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(adminNotifications, key = { it.id }) { notif ->
                        AdminNotificationHistoryCard(
                            language = language,
                            strings = strings,
                            notification = notif,
                            onDelete = {
                                onDeleteNotification(notif.id) { _, msg ->
                                    statusMessage = msg
                                }
                            }
                        )
                    }
                }
            }

            AdminPage.SUPPORT_OPEN, AdminPage.SUPPORT_CLOSED -> {
                item {
                    AdminSupportDeskSection(
                        strings = strings,
                        chats = allSupportChats,
                        activeTabStatus = if (currentPage == AdminPage.SUPPORT_CLOSED) "CLOSED" else "OPEN",
                        selectedChatId = selectedSupportChatId,
                        selectedMessages = selectedSupportMessages,
                        onTabChange = { tab ->
                            currentPage = if (tab == "CLOSED") AdminPage.SUPPORT_CLOSED else AdminPage.SUPPORT_OPEN
                        },
                        onSelectChat = onSelectSupportChat,
                        onSendReply = onSendSupportReply,
                        onEndChat = onEndSupportChat,
                        onStatusMessage = { msg -> statusMessage = msg }
                    )
                }
            }

            AdminPage.NORMAL_ADMINS -> {
                item {
                    AdminNormalAdminsSection(
                        strings = strings,
                        normalAdmins = normalAdmins,
                        onAdjustLimit = { uid, mode, amount, note ->
                            onAdjustNormalAdminLimit(uid, mode, amount, note) { _, msg ->
                                statusMessage = msg
                            }
                        },
                        onToggleDisabled = { uid, disabled ->
                            onToggleNormalAdminDisabled(uid, disabled) { _, msg ->
                                statusMessage = msg
                            }
                        },
                        onRemove = { uid ->
                            onRemoveNormalAdmin(uid) { _, msg ->
                                statusMessage = msg
                            }
                        }
                    )
                }
            }
        }

        item { Spacer(Modifier.height(16.dp)) }
    }
}

@Composable
private fun AdminBentoTile(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accentColor: Color,
    tag: String,
    modifier: Modifier = Modifier,
    badgeCount: Int = 0,
    statusPill: String? = null,
    statusPillActive: Boolean = false,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(24.dp),
        color = ElevatedGlass.copy(alpha = 0.72f),
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.34f)),
        modifier = modifier
            .heightIn(min = 120.dp)
            .testTag(tag)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .background(accentColor.copy(alpha = 0.16f), RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = title,
                        tint = accentColor,
                        modifier = Modifier.size(22.dp)
                    )
                }

                if (badgeCount > 0) {
                    NumericBadgePill(count = badgeCount, color = AppleCoral)
                } else if (!statusPill.isNullOrBlank()) {
                    val pillColor = if (statusPillActive) AppleEmerald else MaterialTheme.colorScheme.onSurfaceVariant
                    Surface(
                        shape = CircleShape,
                        color = pillColor.copy(alpha = 0.16f),
                        border = BorderStroke(1.dp, pillColor.copy(alpha = 0.6f))
                    ) {
                        Text(
                            text = statusPill,
                            fontFamily = JetBrainsMonoFamily,
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.sp,
                            color = pillColor,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }
                }
            }

            Spacer(Modifier.height(12.dp))

            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun NumericBadgePill(count: Int, color: Color) {
    Surface(
        shape = CircleShape,
        color = color
    ) {
        Text(
            text = if (count > 99) "99+" else count.toString(),
            fontFamily = JetBrainsMonoFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 11.sp,
            color = Color.White,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
        )
    }
}

@Composable
private fun AdminWalletRequestCard(
    strings: NovaStrings,
    request: WalletRequest,
    onApprove: (String) -> Unit,
    onReject: (String) -> Unit
) {
    var adminNote by remember(request.id) { mutableStateOf("") }
    val statusColor = when (request.status) {
        "APPROVED" -> AppleEmerald
        "REJECTED" -> AppleCoral
        else -> AppleGold
    }
    val typeLabel = if (request.type == "DEPOSIT") strings.typeDeposit else strings.typeWithdraw
    val statusText = when (request.status) {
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
                    text = "$typeLabel • ${formatIqd(request.amount)}",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "${request.method} • ${request.accountNumber} • ${request.userName}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                if (request.userEmail.isNotBlank()) {
                    Text(
                        text = request.userEmail,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (request.note.isNotBlank()) {
                    Text(
                        text = "${strings.notePrefix} ${request.note}",
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleCyan
                    )
                }
                if (!request.adminNote.isNullOrBlank()) {
                    Text(
                        text = request.adminNote,
                        style = MaterialTheme.typography.labelSmall,
                        color = statusColor
                    )
                }
            }
            Surface(
                shape = RoundedCornerShape(50),
                color = statusColor.copy(alpha = 0.16f),
                border = BorderStroke(1.dp, statusColor)
            ) {
                Text(
                    text = statusText,
                    style = MaterialTheme.typography.labelSmall,
                    color = statusColor,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                )
            }
        }
        val proofBmp: Bitmap? = remember(request.id, request.screenshotDataUrl, request.userQrDataUrl) {
            val raw = request.screenshotDataUrl?.takeIf { it.isNotBlank() }
                ?: request.userQrDataUrl?.takeIf { it.isNotBlank() }
                ?: return@remember null
            val comma = raw.indexOf(',')
            if (comma < 0) return@remember null
            runCatching {
                val bytes = Base64.decode(raw.substring(comma + 1), Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            }.getOrNull()
        }
        var showFullProof by remember(request.id) { mutableStateOf(false) }

        if (proofBmp != null) {
            Spacer(Modifier.height(10.dp))
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant,
                border = BorderStroke(1.dp, statusColor.copy(alpha = 0.4f)),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { showFullProof = true }
            ) {
                Row(
                    modifier = Modifier.padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Image(
                        bitmap = proofBmp.asImageBitmap(),
                        contentDescription = typeLabel,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(56.dp)
                            .clip(RoundedCornerShape(8.dp))
                    )
                    Text(
                        text = strings.walletProofReadyLabel,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
            if (showFullProof) {
                androidx.compose.material3.AlertDialog(
                    onDismissRequest = { showFullProof = false },
                    confirmButton = {
                        androidx.compose.material3.TextButton(onClick = { showFullProof = false }) {
                            Text(strings.closeBtn)
                        }
                    },
                    title = { Text("$typeLabel • ${request.userName}") },
                    text = {
                        Image(
                            bitmap = proofBmp.asImageBitmap(),
                            contentDescription = typeLabel,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(max = 420.dp)
                                .clip(RoundedCornerShape(12.dp))
                        )
                    }
                )
            }
        }
        if (request.status == "PENDING") {
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = adminNote,
                onValueChange = { if (it.length <= 240) adminNote = it },
                label = { Text(strings.notePrefix) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                AppleSecondaryPillButton(
                    text = strings.approveBtn,
                    tag = "admin_wallet_approve_${request.id}",
                    tint = AppleEmerald,
                    onClick = { onApprove(adminNote) },
                    modifier = Modifier.weight(1f)
                )
                AppleSecondaryPillButton(
                    text = strings.rejectBtn,
                    tag = "admin_wallet_reject_${request.id}",
                    tint = AppleCoral,
                    onClick = { onReject(adminNote) },
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun PaymentMethodsManagerCard(
    strings: NovaStrings,
    paymentMethods: List<PaymentMethod>,
    onSaveMethod: (String?, String, String, String, String?, Boolean, Boolean, Timestamp?) -> Unit,
    onDeleteMethod: (String) -> Unit
) {
    var editingMethod by remember { mutableStateOf<PaymentMethod?>(null) }
    var name by remember { mutableStateOf("") }
    var holder by remember { mutableStateOf("") }
    var account by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }
    var depEnabled by remember { mutableStateOf(true) }
    var wdEnabled by remember { mutableStateOf(true) }

    fun resetForm() {
        editingMethod = null
        name = ""
        holder = ""
        account = ""
        notes = ""
        depEnabled = true
        wdEnabled = true
    }

    fun startEdit(pm: PaymentMethod) {
        editingMethod = pm
        name = pm.name
        holder = pm.accountHolderName
        account = if (pm.accountNumber.trim() == "-") "" else pm.accountNumber
        notes = pm.notes.orEmpty()
        depEnabled = pm.depositEnabled
        wdEnabled = pm.withdrawEnabled
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        AppleGlassCard(accentGlow = AppleCyan) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = strings.adminPmTitle,
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
                if (editingMethod != null) {
                    AppleSecondaryPillButton(
                        text = strings.adminPmNewBtn,
                        icon = Icons.Rounded.Add,
                        tag = "admin_pm_new_btn",
                        tint = AppleGold,
                        onClick = { resetForm() }
                    )
                }
            }

            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = name,
                onValueChange = { if (it.length <= 60) name = it },
                label = { Text(strings.adminPmNameLabel) },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("admin_pm_name_input")
            )
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = holder,
                onValueChange = { if (it.length <= 80) holder = it },
                label = { Text(strings.adminPmHolderLabel) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = account,
                onValueChange = { if (it.length <= 80) account = it },
                label = { Text(strings.adminPmAccountLabel) },
                singleLine = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("admin_pm_account_input")
            )
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = notes,
                onValueChange = { if (it.length <= 300) notes = it },
                label = { Text(strings.adminPmNotesLabel) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(strings.adminPmDepToggle, style = MaterialTheme.typography.bodyLarge)
                Switch(checked = depEnabled, onCheckedChange = { depEnabled = it })
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(strings.adminPmWdToggle, style = MaterialTheme.typography.bodyLarge)
                Switch(checked = wdEnabled, onCheckedChange = { wdEnabled = it })
            }
            Spacer(Modifier.height(12.dp))
            ApplePillButton(
                text = strings.adminPmSaveBtn,
                icon = Icons.Rounded.Save,
                tag = "admin_pm_save_button",
                enabled = name.trim().isNotEmpty() && (!depEnabled || account.trim().isNotEmpty()),
                modifier = Modifier.fillMaxWidth(),
                onClick = {
                    val editing = editingMethod
                    onSaveMethod(
                        editing?.id,
                        name,
                        holder,
                        account,
                        notes.takeIf { it.isNotBlank() },
                        depEnabled,
                        wdEnabled,
                        editing?.createdAt
                    )
                    resetForm()
                }
            )
        }

        val depCount = paymentMethods.count { it.depositEnabled }
        val wdCount = paymentMethods.count { it.withdrawEnabled }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(50),
                color = AppleEmerald.copy(alpha = 0.14f),
                border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.45f))
            ) {
                Text(
                    text = "${strings.typeDeposit}: $depCount",
                    style = MaterialTheme.typography.labelMedium,
                    color = AppleEmerald,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                )
            }
            Surface(
                shape = RoundedCornerShape(50),
                color = AppleBlue.copy(alpha = 0.14f),
                border = BorderStroke(1.dp, AppleBlue.copy(alpha = 0.45f))
            ) {
                Text(
                    text = "${strings.typeWithdraw}: $wdCount",
                    style = MaterialTheme.typography.labelMedium,
                    color = AppleBlue,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                )
            }
        }

        if (paymentMethods.isEmpty()) {
            AppleGlassCard {
                Text(
                    text = strings.adminPmEmpty,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            paymentMethods.forEach { pm ->
                val cleanAcct = pm.accountNumber.trim().takeUnless { it.isEmpty() || it == "-" }
                AppleGlassCard(contentPadding = 14.dp) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            // Payment method name intentionally stays raw & untranslated (e.g. FIB)
                            Text(
                                text = pm.name,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = AppleGold
                            )
                            val subtitle = listOfNotNull(
                                pm.accountHolderName.trim().takeIf { it.isNotEmpty() },
                                cleanAcct
                            ).joinToString(" • ")
                            if (subtitle.isNotBlank()) {
                                Text(
                                    text = subtitle,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            if (!pm.notes.isNullOrBlank()) {
                                Text(
                                    text = pm.notes,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = { startEdit(pm) },
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("admin_pm_edit_${pm.id}")
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Edit,
                                    contentDescription = "Edit ${pm.name}",
                                    tint = AppleBlue
                                )
                            }
                            IconButton(
                                onClick = {
                                    if (editingMethod?.id == pm.id) resetForm()
                                    onDeleteMethod(pm.id)
                                },
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("admin_pm_delete_${pm.id}")
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Delete,
                                    contentDescription = "Delete ${pm.name}",
                                    tint = AppleCoral
                                )
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            onClick = {
                                onSaveMethod(
                                    pm.id,
                                    pm.name,
                                    pm.accountHolderName,
                                    pm.accountNumber.ifBlank { "-" },
                                    pm.notes,
                                    !pm.depositEnabled,
                                    pm.withdrawEnabled,
                                    pm.createdAt
                                )
                            },
                            shape = RoundedCornerShape(50),
                            color = if (pm.depositEnabled) AppleEmerald.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surfaceVariant,
                            border = BorderStroke(1.dp, if (pm.depositEnabled) AppleEmerald else MaterialTheme.colorScheme.outline),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("admin_pm_toggle_dep_${pm.id}")
                        ) {
                            Text(
                                text = "${strings.typeDeposit}: ${if (pm.depositEnabled) "ON" else "OFF"}",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (pm.depositEnabled) AppleEmerald else MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                            )
                        }
                        Surface(
                            onClick = {
                                onSaveMethod(
                                    pm.id,
                                    pm.name,
                                    pm.accountHolderName,
                                    pm.accountNumber.ifBlank { "-" },
                                    pm.notes,
                                    pm.depositEnabled,
                                    !pm.withdrawEnabled,
                                    pm.createdAt
                                )
                            },
                            shape = RoundedCornerShape(50),
                            color = if (pm.withdrawEnabled) AppleBlue.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surfaceVariant,
                            border = BorderStroke(1.dp, if (pm.withdrawEnabled) AppleBlue else MaterialTheme.colorScheme.outline),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("admin_pm_toggle_wd_${pm.id}")
                        ) {
                            Text(
                                text = "${strings.typeWithdraw}: ${if (pm.withdrawEnabled) "ON" else "OFF"}",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = if (pm.withdrawEnabled) AppleBlue else MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminBalanceUserCard(
    strings: NovaStrings,
    user: UserProfile,
    onAdjustDelta: (Long, String) -> Unit
) {
    var amountInput by remember(user.userId) { mutableStateOf("5000") }
    var noteInput by remember(user.userId) { mutableStateOf("") }

    AppleGlassCard(accentGlow = AppleEmerald, contentPadding = 14.dp) {
        Text(
            text = user.displayName.ifBlank { "Player" },
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        Text(
            text = user.email,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = "${strings.balShortLabel}: ${formatIqd(user.balance)}",
            fontFamily = JetBrainsMonoFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
            color = AppleEmerald
        )
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = amountInput,
                onValueChange = { if (it.all { c -> c.isDigit() } && it.length <= 9) amountInput = it },
                label = { Text(strings.adminBalAmountLabel) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                singleLine = true,
                modifier = Modifier
                    .weight(1f)
                    .testTag("admin_bal_amt_${user.userId}")
            )
            OutlinedTextField(
                value = noteInput,
                onValueChange = { if (it.length <= 120) noteInput = it },
                label = { Text(strings.adminBalNoteLabel) },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(10.dp))
        val parsedAmt = amountInput.toLongOrNull() ?: 0L
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AppleSecondaryPillButton(
                text = strings.adminBalAddBtn,
                tag = "admin_bal_add_${user.userId}",
                tint = AppleEmerald,
                enabled = parsedAmt > 0L,
                onClick = {
                    if (parsedAmt > 0L) {
                        onAdjustDelta(parsedAmt, noteInput.ifBlank { "Admin credit" })
                        noteInput = ""
                    }
                },
                modifier = Modifier.weight(1f)
            )
            AppleSecondaryPillButton(
                text = strings.adminBalReduceBtn,
                tag = "admin_bal_sub_${user.userId}",
                tint = AppleCoral,
                enabled = parsedAmt > 0L,
                onClick = {
                    if (parsedAmt > 0L) {
                        onAdjustDelta(-parsedAmt, noteInput.ifBlank { "Admin deduction" })
                        noteInput = ""
                    }
                },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun BalanceLogCard(log: BalanceLog) {
    val positive = log.delta >= 0L
    val color = if (positive) AppleEmerald else AppleCoral
    val deltaText = (if (positive) "+" else "") + formatIqd(log.delta)
    AppleGlassCard(contentPadding = 12.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = log.userName.ifBlank { log.userId },
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "${formatIqd(log.balanceBefore)} -> ${formatIqd(log.balanceAfter)}",
                    fontFamily = JetBrainsMonoFamily,
                    fontSize = 11.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                if (log.note.isNotBlank()) {
                    Text(
                        text = log.note,
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleCyan
                    )
                }
            }
            Text(
                text = deltaText,
                fontFamily = JetBrainsMonoFamily,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                color = color
            )
        }
    }
}

@Composable
private fun TelegramBotSettingsCard(
    strings: NovaStrings,
    telegramConfig: TelegramBotConfig,
    onSave: (Boolean, String, String, Boolean, Boolean) -> Unit,
    onTest: (String, String) -> Unit
) {
    var enabled by remember(telegramConfig) { mutableStateOf(telegramConfig.enabled) }
    var botToken by remember(telegramConfig) { mutableStateOf(telegramConfig.botToken) }
    var chatId by remember(telegramConfig) { mutableStateOf(telegramConfig.chatId) }
    var notifyDep by remember(telegramConfig) { mutableStateOf(telegramConfig.notifyDeposit) }
    var notifyWd by remember(telegramConfig) { mutableStateOf(telegramConfig.notifyWithdraw) }

    LaunchedEffect(telegramConfig) {
        enabled = telegramConfig.enabled
        botToken = telegramConfig.botToken
        chatId = telegramConfig.chatId
        notifyDep = telegramConfig.notifyDeposit
        notifyWd = telegramConfig.notifyWithdraw
    }

    AppleGlassCard(accentGlow = AppleCyan) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .background(AppleCyan.copy(alpha = 0.16f), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.Send,
                    contentDescription = strings.adminTgTitle,
                    tint = AppleCyan
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = strings.adminTgTitle,
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = strings.adminTgCopy,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        Spacer(Modifier.height(14.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(strings.adminTgEnabledLabel, style = MaterialTheme.typography.bodyLarge)
            Switch(
                checked = enabled,
                onCheckedChange = { enabled = it },
                modifier = Modifier.testTag("admin_tg_enabled_switch")
            )
        }

        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = botToken,
            onValueChange = { if (it.length <= 140) botToken = it },
            label = { Text(strings.adminTgTokenLabel) },
            placeholder = { Text("123456789:AAH...") },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("admin_tg_token_input")
        )

        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = chatId,
            onValueChange = { if (it.length <= 64) chatId = it },
            label = { Text(strings.adminTgChatLabel) },
            placeholder = { Text("-1001234567890") },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("admin_tg_chat_input")
        )

        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(strings.adminTgDepLabel, style = MaterialTheme.typography.bodyLarge)
            Switch(checked = notifyDep, onCheckedChange = { notifyDep = it })
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(strings.adminTgWdLabel, style = MaterialTheme.typography.bodyLarge)
            Switch(checked = notifyWd, onCheckedChange = { notifyWd = it })
        }

        Spacer(Modifier.height(14.dp))
        ApplePillButton(
            text = strings.adminTgSaveBtn,
            icon = Icons.Rounded.Save,
            tag = "admin_tg_save_button",
            modifier = Modifier.fillMaxWidth(),
            onClick = { onSave(enabled, botToken, chatId, notifyDep, notifyWd) }
        )
        Spacer(Modifier.height(8.dp))
        AppleSecondaryPillButton(
            text = strings.adminTgTestBtn,
            icon = Icons.AutoMirrored.Rounded.Send,
            tag = "admin_tg_test_button",
            tint = AppleCyan,
            modifier = Modifier.fillMaxWidth(),
            onClick = { onTest(botToken, chatId) }
        )
    }
}

@Composable
private fun StudioConfigCard(
    language: AppLanguage,
    strings: NovaStrings,
    gameConfig: GameConfig,
    onSaveConfig: (Int, Double, Boolean, String, Boolean) -> Unit,
    onSaveFullConfig: (GameConfig) -> Unit,
    onTriggerLiveDraw: () -> Unit
) {
    val rulesCopy = remember(language) { com.example.localization.rulesCopyFor(language) }
    var duration by remember(gameConfig) { mutableFloatStateOf(gameConfig.roundDurationSeconds.toFloat()) }
    var boost by remember(gameConfig) { mutableStateOf(gameConfig.happyHourMultiplier) }
    var autoDraw by remember(gameConfig) { mutableStateOf(gameConfig.autoDrawEnabled) }
    var maintenance by remember(gameConfig) { mutableStateOf(gameConfig.maintenanceMode) }
    var bannerText by remember(gameConfig) { mutableStateOf(gameConfig.proModeBannerText) }

    // Part 1 & 7 single-source-of-truth config fields
    var minStakeStr by remember(gameConfig) { mutableStateOf(gameConfig.minStake.toString()) }
    var maxStakeStr by remember(gameConfig) { mutableStateOf(gameConfig.maxStake.toString()) }
    var maxSetsStr by remember(gameConfig) { mutableStateOf(gameConfig.maxBetsPerUserPerRound.toString()) }
    var maxRoundStakeStr by remember(gameConfig) { mutableStateOf(gameConfig.maxStakePerUserPerRound.toString()) }
    var maxUserPayoutStr by remember(gameConfig) { mutableStateOf(gameConfig.maxPayoutPerUserPerRound.toString()) }
    var maxRoundPayoutStr by remember(gameConfig) { mutableStateOf(gameConfig.maxPayoutPerRound.toString()) }
    var targetRtpStr by remember(gameConfig) { mutableStateOf(((gameConfig.targetRtp * 100.0).roundToInt()).toString()) }
    var ballRevealStr by remember(gameConfig) { mutableStateOf(gameConfig.ballRevealSeconds.toString()) }
    var minDepositStr by remember(gameConfig) { mutableStateOf(gameConfig.minDepositIqd.toString()) }
    var minWithdrawStr by remember(gameConfig) { mutableStateOf(gameConfig.minWithdrawIqd.toString()) }
    var maxWalletStr by remember(gameConfig) { mutableStateOf(gameConfig.maxWalletIqd.toString()) }
    var contactEmailStr by remember(gameConfig) { mutableStateOf(gameConfig.contactEmail) }

    val rtpPreview = remember(gameConfig) {
        com.example.model.KenoPayoutEngine.calculateAllRtps(gameConfig.resolvedPayoutTable())
    }

    LaunchedEffect(gameConfig) {
        duration = gameConfig.roundDurationSeconds.toFloat()
        boost = gameConfig.happyHourMultiplier
        autoDraw = gameConfig.autoDrawEnabled
        maintenance = gameConfig.maintenanceMode
        bannerText = gameConfig.proModeBannerText
        minStakeStr = gameConfig.minStake.toString()
        maxStakeStr = gameConfig.maxStake.toString()
        maxSetsStr = gameConfig.maxBetsPerUserPerRound.toString()
        maxRoundStakeStr = gameConfig.maxStakePerUserPerRound.toString()
        maxUserPayoutStr = gameConfig.maxPayoutPerUserPerRound.toString()
        maxRoundPayoutStr = gameConfig.maxPayoutPerRound.toString()
        targetRtpStr = ((gameConfig.targetRtp * 100.0).roundToInt()).toString()
        ballRevealStr = gameConfig.ballRevealSeconds.toString()
        minDepositStr = gameConfig.minDepositIqd.toString()
        minWithdrawStr = gameConfig.minWithdrawIqd.toString()
        maxWalletStr = gameConfig.maxWalletIqd.toString()
        contactEmailStr = gameConfig.contactEmail
    }

    com.example.ui.components.ProAdminMaintenanceCard(
        language = language,
        gameConfig = gameConfig,
        onApplyMaintenance = { fullOn, depOn, wdOn, noteText ->
            maintenance = fullOn
            onSaveFullConfig(
                gameConfig.copy(
                    maintenanceMode = fullOn,
                    depositMaintenance = depOn,
                    withdrawMaintenance = wdOn,
                    maintenanceNote = noteText
                )
            )
        }
    )

    Spacer(Modifier.height(14.dp))

    AppleGlassCard(accentGlow = AppleBlue) {
        ApplePillButton(
            text = strings.triggerLiveDrawBtn,
            icon = Icons.Rounded.PlayCircle,
            tag = "admin_trigger_draw_button",
            gradientColors = listOf(AppleEmerald, Color(0xFF1F9E43)),
            contentColor = Color(0xFF041A0B),
            modifier = Modifier.fillMaxWidth(),
            onClick = onTriggerLiveDraw
        )

        Spacer(Modifier.height(16.dp))

        val durSec = duration.roundToInt().coerceIn(30, 300)
        Text(
            text = "${strings.roundCycleDuration}: ${durSec}s (${durSec / 60}m ${durSec % 60}s)",
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        Slider(
            value = duration.coerceIn(30f, 300f),
            onValueChange = { duration = it },
            valueRange = 30f..300f
        )

        Spacer(Modifier.height(8.dp))
        Text(
            text = strings.proBoostMult,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        Spacer(Modifier.height(6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(1.0, 1.05, 1.10, 1.15).forEach { mult ->
                val selected = kotlin.math.abs(boost - mult) < 0.01
                Surface(
                    onClick = { boost = mult },
                    shape = RoundedCornerShape(50),
                    color = if (selected) AppleGold else ElevatedGlass,
                    border = BorderStroke(1.dp, if (selected) Color.White else GlassBorder),
                    modifier = Modifier.minimumInteractiveComponentSize()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Bolt,
                            contentDescription = null,
                            tint = if (selected) Color.Black else AppleGold,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(Modifier.width(3.dp))
                        Text(
                            text = "${mult}x",
                            fontFamily = JetBrainsMonoFamily,
                            fontWeight = FontWeight.Bold,
                            color = if (selected) Color.Black else MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = bannerText,
            onValueChange = { if (it.length <= 120) bannerText = it },
            label = { Text(strings.liveBannerTextLabel) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(strings.autoCountdownLabel, style = MaterialTheme.typography.bodyLarge)
            Switch(checked = autoDraw, onCheckedChange = { autoDraw = it })
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(strings.maintenanceModeLabel, style = MaterialTheme.typography.bodyLarge)
            Switch(checked = maintenance, onCheckedChange = { maintenance = it })
        }

        Spacer(Modifier.height(14.dp))
        HorizontalDivider(color = GlassBorder)
        Spacer(Modifier.height(12.dp))

        Text(
            text = rulesCopy.adminConfigSectionTitle,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = AppleGold
        )
        Spacer(Modifier.height(8.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedTextField(
                value = minStakeStr,
                onValueChange = { minStakeStr = it.filter { ch -> ch.isDigit() } },
                label = { Text(rulesCopy.minStakeLabel) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = maxStakeStr,
                onValueChange = { maxStakeStr = it.filter { ch -> ch.isDigit() } },
                label = { Text(rulesCopy.maxStakeLabel) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedTextField(
                value = maxSetsStr,
                onValueChange = { maxSetsStr = it.filter { ch -> ch.isDigit() } },
                label = { Text(rulesCopy.maxSetsLabel) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = maxRoundStakeStr,
                onValueChange = { maxRoundStakeStr = it.filter { ch -> ch.isDigit() } },
                label = { Text(rulesCopy.maxRoundStakeLabel) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedTextField(
                value = maxUserPayoutStr,
                onValueChange = { maxUserPayoutStr = it.filter { ch -> ch.isDigit() } },
                label = { Text(rulesCopy.maxUserPayoutLabel) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = maxRoundPayoutStr,
                onValueChange = { maxRoundPayoutStr = it.filter { ch -> ch.isDigit() } },
                label = { Text(rulesCopy.maxRoundPayoutLabel) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedTextField(
                value = targetRtpStr,
                onValueChange = { targetRtpStr = it.filter { ch -> ch.isDigit() } },
                label = { Text("${rulesCopy.targetRtpLabel} (%)") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = ballRevealStr,
                onValueChange = { ballRevealStr = it.filter { ch -> ch.isDigit() } },
                label = { Text("${rulesCopy.ballRevealLabel} (s)") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedTextField(
                value = minDepositStr,
                onValueChange = { minDepositStr = it.filter { ch -> ch.isDigit() } },
                label = { Text("Min Deposit") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = minWithdrawStr,
                onValueChange = { minWithdrawStr = it.filter { ch -> ch.isDigit() } },
                label = { Text("Min Withdraw") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedTextField(
                value = maxWalletStr,
                onValueChange = { maxWalletStr = it.filter { ch -> ch.isDigit() } },
                label = { Text("Max Wallet Tx") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = contactEmailStr,
                onValueChange = { if (it.length <= 80) contactEmailStr = it },
                label = { Text("Support Email") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(Modifier.height(10.dp))
        Text(
            text = rulesCopy.adminRtpPreviewTitle,
            style = MaterialTheme.typography.labelMedium,
            color = AppleEmerald
        )
        Spacer(Modifier.height(4.dp))
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = Color(0xFF10141C),
            border = BorderStroke(1.dp, GlassBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                text = (1..10).joinToString("  •  ") { p ->
                    "${p}p: ${String.format(java.util.Locale.US, "%.2f%%", (rtpPreview[p] ?: 0.0) * 100.0)}"
                },
                fontFamily = JetBrainsMonoFamily,
                fontSize = 10.sp,
                color = Color(0xFFD6DCE8),
                modifier = Modifier.padding(10.dp)
            )
        }

        Spacer(Modifier.height(14.dp))
        ApplePillButton(
            text = rulesCopy.adminSaveAllLimitsBtn,
            icon = Icons.Rounded.Save,
            tag = "admin_save_config_button",
            modifier = Modifier.fillMaxWidth(),
            onClick = {
                val updated = gameConfig.copy(
                    roundDurationSeconds = duration.roundToInt().coerceIn(30, 300),
                    happyHourMultiplier = boost,
                    autoDrawEnabled = autoDraw,
                    proModeBannerText = bannerText.trim(),
                    maintenanceMode = maintenance,
                    depositMaintenance = gameConfig.depositMaintenance,
                    withdrawMaintenance = gameConfig.withdrawMaintenance,
                    maintenanceNote = gameConfig.maintenanceNote,
                    minStake = minStakeStr.toLongOrNull()?.coerceAtLeast(100L) ?: gameConfig.minStake,
                    maxStake = maxStakeStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.maxStake,
                    maxBetsPerUserPerRound = maxSetsStr.toIntOrNull()?.coerceIn(1, 500) ?: gameConfig.maxBetsPerUserPerRound,
                    maxStakePerUserPerRound = maxRoundStakeStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.maxStakePerUserPerRound,
                    maxPayoutPerUserPerRound = maxUserPayoutStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.maxPayoutPerUserPerRound,
                    maxPayoutPerRound = maxRoundPayoutStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.maxPayoutPerRound,
                    targetRtp = ((targetRtpStr.toDoubleOrNull() ?: 75.0) / 100.0).coerceIn(0.50, 0.99),
                    ballRevealSeconds = ballRevealStr.toIntOrNull()?.coerceIn(1, 10) ?: gameConfig.ballRevealSeconds,
                    minDepositIqd = minDepositStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.minDepositIqd,
                    minWithdrawIqd = minWithdrawStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.minWithdrawIqd,
                    maxWalletIqd = maxWalletStr.toLongOrNull()?.coerceAtLeast(1000L) ?: gameConfig.maxWalletIqd,
                    contactEmail = contactEmailStr.trim().ifBlank { "support@novvabet.com" }
                )
                onSaveFullConfig(updated)
            }
        )
    }
}

@Composable
private fun PromoCreatorCard(
    strings: NovaStrings,
    onCreatePromo: (String, Long, Long) -> Unit
) {
    var code by remember { mutableStateOf("") }
    var reward by remember { mutableStateOf("5000") }
    var maxUses by remember { mutableStateOf("100") }

    AppleGlassCard(accentGlow = AppleGold) {
        Text(
            text = strings.createPromoTitle,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = code,
            onValueChange = { if (it.length <= 24) code = it.uppercase() },
            label = { Text(strings.promoCodeHint) },
            leadingIcon = { Icon(Icons.Rounded.ConfirmationNumber, contentDescription = null) },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("admin_promo_code_input")
        )
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedTextField(
                value = reward,
                onValueChange = { if (it.all { c -> c.isDigit() } && it.length <= 7) reward = it },
                label = { Text(strings.iqdRewardLabel) },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            OutlinedTextField(
                value = maxUses,
                onValueChange = { if (it.all { c -> c.isDigit() } && it.length <= 5) maxUses = it },
                label = { Text(strings.maxUsesLabel) },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(12.dp))
        ApplePillButton(
            text = strings.publishPromoBtn,
            icon = Icons.Rounded.Add,
            tag = "admin_create_promo_button",
            gradientColors = listOf(AppleGold, Color(0xFFD99800)),
            contentColor = Color(0xFF1A1400),
            enabled = code.trim().length >= 3,
            modifier = Modifier.fillMaxWidth(),
            onClick = {
                val r = reward.toLongOrNull()?.coerceIn(1000L, 5_000_000L) ?: 5000L
                val m = maxUses.toLongOrNull()?.coerceIn(1L, 10_000L) ?: 100L
                onCreatePromo(code, r, m)
                code = ""
            }
        )
    }
}

@Composable
private fun PromoItemCard(
    strings: NovaStrings,
    promo: PromoCode,
    onToggle: () -> Unit,
    onDelete: () -> Unit
) {
    AppleGlassCard(contentPadding = 14.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = promo.code,
                    fontFamily = JetBrainsMonoFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp,
                    color = AppleGold
                )
                Text(
                    text = "+${formatIqd(promo.rewardCoins)} • ${strings.usedLabel} ${promo.usedCount}/${promo.maxUses}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Switch(checked = promo.active, onCheckedChange = { onToggle() })
                IconButton(
                    onClick = onDelete,
                    modifier = Modifier.minimumInteractiveComponentSize()
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Delete,
                        contentDescription = "Delete Promo Code",
                        tint = AppleCoral
                    )
                }
            }
        }
    }
}

@Composable
private fun AdminUserRowCard(
    strings: NovaStrings,
    user: UserProfile,
    onToggleStatus: () -> Unit
) {
    val active = user.status == "active"
    val statusText = if (active) strings.activeStatusLabel else strings.suspendedStatusLabel
    AppleGlassCard(
        accentGlow = if (active) AppleCyan else AppleCoral,
        contentPadding = 14.dp
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = user.displayName.ifBlank { "Player" },
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = user.email,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = "${strings.balShortLabel}: ${formatIqd(user.balance)} • ${strings.gamesLabel}: ${user.gamesPlayed} • ${strings.statusLabel}: $statusText",
                fontFamily = JetBrainsMonoFamily,
                fontSize = 11.sp,
                color = if (active) AppleCyan else AppleCoral
            )
        }
        Spacer(Modifier.height(10.dp))
        AppleSecondaryPillButton(
            text = if (active) strings.suspendBtn else strings.activateBtn,
            tag = "toggle_status_${user.userId}",
            tint = if (active) AppleCoral else AppleBlue,
            onClick = onToggleStatus,
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
private fun AdminSendNotificationCard(
    strings: NovaStrings,
    users: List<UserProfile>,
    onSend: (String, String, String, String, String, String, String?) -> Unit
) {
    var targetType by remember { mutableStateOf("ALL") }
    var selectedUserUid by remember { mutableStateOf("") }
    var userSearch by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("AD") }
    var badgeText by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }

    val filteredUsers = remember(users, userSearch) {
        val q = userSearch.trim().lowercase()
        if (q.isEmpty()) users
        else users.filter {
            it.displayName.lowercase().contains(q) ||
                it.email.lowercase().contains(q) ||
                it.userId.lowercase().contains(q)
        }
    }
    val selectedUser = remember(users, selectedUserUid) {
        users.firstOrNull { it.userId == selectedUserUid }
    }

    val categories = remember(strings) {
        listOf(
            "AD" to strings.notifCatAd,
            "PROMO" to strings.notifCatPromo,
            "ANNOUNCEMENT" to strings.notifCatAnnouncement,
            "ALERT" to strings.notifCatAlert
        )
    }

    AppleGlassCard(accentGlow = AppleCoral) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .background(AppleCoral.copy(alpha = 0.16f), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Campaign,
                    contentDescription = strings.adminNotifPageTitle,
                    tint = AppleCoral
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = strings.adminNotifPageTitle,
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = strings.adminNotifPageCopy,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "ALL" to strings.adminNotifTargetAll,
                "USER" to strings.adminNotifTargetUser
            ).forEach { (key, label) ->
                val active = targetType == key
                Surface(
                    onClick = { targetType = key },
                    shape = RoundedCornerShape(14.dp),
                    color = if (active) AppleBlue else ElevatedGlass,
                    border = BorderStroke(1.dp, if (active) Color.White else GlassBorder),
                    modifier = Modifier
                        .weight(1f)
                        .minimumInteractiveComponentSize()
                        .heightIn(min = 48.dp)
                        .testTag("admin_notif_target_${key.lowercase()}")
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp)) {
                        Text(
                            text = label,
                            style = MaterialTheme.typography.labelLarge,
                            color = if (active) Color.White else MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        if (targetType == "USER") {
            Spacer(Modifier.height(12.dp))
            Text(
                text = strings.adminNotifSelectUser,
                style = MaterialTheme.typography.labelLarge,
                color = AppleGold
            )
            Spacer(Modifier.height(6.dp))
            OutlinedTextField(
                value = userSearch,
                onValueChange = { userSearch = it },
                label = { Text(strings.adminTileUsers) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(Modifier.height(6.dp))
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                filteredUsers.take(8).forEach { u ->
                    val isSel = u.userId == selectedUserUid
                    Surface(
                        onClick = { selectedUserUid = u.userId },
                        shape = RoundedCornerShape(12.dp),
                        color = if (isSel) AppleEmerald.copy(alpha = 0.2f) else ElevatedGlass.copy(alpha = 0.7f),
                        border = BorderStroke(1.dp, if (isSel) AppleEmerald else GlassBorder),
                        modifier = Modifier
                            .fillMaxWidth()
                            .minimumInteractiveComponentSize()
                            .heightIn(min = 48.dp)
                            .testTag("admin_notif_pick_${u.userId}")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = u.displayName.ifBlank { "Player" },
                                    style = MaterialTheme.typography.labelLarge,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = u.email,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (isSel) {
                                Text(
                                    text = "✓",
                                    color = AppleEmerald,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        Text(
            text = strings.adminNotifCategoryLabel,
            style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(Modifier.height(6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            categories.forEach { (catKey, catLabel) ->
                val active = category == catKey
                Surface(
                    onClick = { category = catKey },
                    shape = RoundedCornerShape(12.dp),
                    color = if (active) AppleCoral else ElevatedGlass,
                    border = BorderStroke(1.dp, if (active) Color.White else GlassBorder),
                    modifier = Modifier
                        .weight(1f)
                        .minimumInteractiveComponentSize()
                        .heightIn(min = 48.dp)
                        .testTag("admin_notif_cat_${catKey.lowercase()}")
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 4.dp, vertical = 8.dp)) {
                        Text(
                            text = catLabel,
                            style = MaterialTheme.typography.labelMedium,
                            color = if (active) Color.White else MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = badgeText,
            onValueChange = { if (it.length <= 32) badgeText = it },
            label = { Text(strings.adminNotifBadgeLabel) },
            placeholder = { Text("AD / VIP / BONUS") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = title,
            onValueChange = { if (it.length <= 100) title = it },
            label = { Text(strings.adminNotifTitleLabel) },
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("admin_notif_title_input")
        )
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = body,
            onValueChange = { if (it.length <= 500) body = it },
            label = { Text(strings.adminNotifBodyLabel) },
            minLines = 3,
            maxLines = 5,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("admin_notif_body_input")
        )

        Spacer(Modifier.height(14.dp))
        val canSend = title.trim().isNotEmpty() && body.trim().isNotEmpty() &&
            (targetType == "ALL" || selectedUser != null)
        ApplePillButton(
            text = strings.adminNotifSendBtn,
            icon = Icons.AutoMirrored.Rounded.Send,
            tag = "admin_send_notif_button",
            enabled = canSend,
            modifier = Modifier.fillMaxWidth(),
            onClick = {
                val u = selectedUser
                onSend(
                    targetType,
                    if (targetType == "USER") u?.userId.orEmpty() else "",
                    if (targetType == "USER") u?.displayName?.ifBlank { u.email } ?: "Player" else "All Users",
                    category,
                    title,
                    body,
                    badgeText.takeIf { it.isNotBlank() }
                )
                title = ""
                body = ""
                badgeText = ""
            }
        )
    }
}

@Composable
private fun AdminNotificationHistoryCard(
    language: AppLanguage,
    strings: NovaStrings,
    notification: AppNotification,
    onDelete: () -> Unit
) {
    val localized = remember(notification, language) {
        localizeNotification(notif = notification, language = language, strings = strings)
    }
    val accent = when {
        notification.walletStatus == "APPROVED" -> AppleEmerald
        notification.walletStatus == "REJECTED" || notification.category == "ALERT" -> AppleCoral
        notification.category == "AD" -> AppleGold
        else -> AppleBlue
    }
    val audienceText = if (notification.targetType == "ALL") {
        strings.adminNotifTargetAll
    } else {
        "${notification.targetName.ifBlank { "Player" }} (${notification.targetUid.take(8)}…)"
    }
    AppleGlassCard(accentGlow = accent, contentPadding = 14.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = accent.copy(alpha = 0.16f),
                        border = BorderStroke(1.dp, accent.copy(alpha = 0.7f))
                    ) {
                        Text(
                            text = localized.badgeLabel,
                            style = MaterialTheme.typography.labelSmall,
                            color = accent,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                        )
                    }
                    Text(
                        text = localized.title,
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = localized.body,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = audienceText,
                    style = MaterialTheme.typography.labelSmall,
                    color = AppleCyan
                )
            }
            IconButton(
                onClick = onDelete,
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .testTag("admin_del_notif_${notification.id}")
            ) {
                Icon(
                    imageVector = Icons.Rounded.Delete,
                    contentDescription = "Delete Notification",
                    tint = AppleCoral
                )
            }
        }
    }
}

@Composable
private fun AdminNormalAdminsSection(
    strings: NovaStrings,
    normalAdmins: List<AdminMember>,
    onAdjustLimit: (String, String, Long, String) -> Unit,
    onToggleDisabled: (String, Boolean) -> Unit,
    onRemove: (String) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var targetAdminForLimit by remember { mutableStateOf<AdminMember?>(null) }
    var limitAmountText by remember { mutableStateOf("5000000") }
    var limitNoteText by remember { mutableStateOf("") }

    val filtered = remember(normalAdmins, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isBlank()) normalAdmins
        else normalAdmins.filter {
            it.displayName.lowercase().contains(q) ||
                it.email.lowercase().contains(q) ||
                it.username.orEmpty().lowercase().contains(q)
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
            placeholder = { Text(strings.proFeatures.searchNormalAdminsHint) },
            singleLine = true,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("admin_normal_search_input")
        )

        if (filtered.isEmpty()) {
            AppleGlassCard {
                Text(
                    text = strings.proFeatures.noNormalAdminsYet,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            filtered.forEach { admin ->
                val accent = if (admin.disabled) AppleCoral else AppleEmerald
                AppleGlassCard(accentGlow = accent, contentPadding = 14.dp) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = admin.displayName.ifBlank { admin.username ?: admin.email.ifBlank { "Normal Admin" } },
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = listOfNotNull(admin.username?.takeIf { it.isNotBlank() }?.let { "@$it" }, admin.email.takeIf { it.isNotBlank() }).joinToString(" • "),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "${strings.proFeatures.normalAdminLimitLabel}: ${formatIqd(admin.adminBalance)}",
                                fontFamily = JetBrainsMonoFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = if (admin.adminBalance > 0L) AppleGold else AppleCoral
                            )
                        }
                        Surface(
                            shape = CircleShape,
                            color = accent.copy(alpha = 0.16f),
                            border = BorderStroke(1.dp, accent.copy(alpha = 0.6f))
                        ) {
                            Text(
                                text = if (admin.disabled) strings.suspendedStatusLabel else strings.activeStatusLabel,
                                style = MaterialTheme.typography.labelSmall,
                                color = accent,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        ApplePillButton(
                            text = strings.adminTileBalance,
                            icon = Icons.Rounded.AccountBalanceWallet,
                            tag = "admin_na_limit_${admin.id}",
                            gradientColors = listOf(Color(0xFFD97706), AppleGold),
                            contentColor = Color(0xFF1C1304),
                            onClick = {
                                limitAmountText = "500000"
                                limitNoteText = ""
                                targetAdminForLimit = admin
                            },
                            modifier = Modifier.weight(1f)
                        )
                        AppleSecondaryPillButton(
                            text = if (admin.disabled) strings.proFeatures.enableBtn else strings.proFeatures.disableBtn,
                            icon = Icons.Rounded.Edit,
                            tag = "admin_na_toggle_${admin.id}",
                            tint = if (admin.disabled) AppleEmerald else AppleAmber,
                            onClick = { onToggleDisabled(admin.id, !admin.disabled) },
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(
                            onClick = { onRemove(admin.id) },
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("admin_na_remove_${admin.id}")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Delete,
                                contentDescription = strings.proFeatures.removeBtn,
                                tint = AppleCoral
                            )
                        }
                    }
                }
            }
        }
    }

    targetAdminForLimit?.let { admin ->
        AlertDialog(
            onDismissRequest = { targetAdminForLimit = null },
            title = {
                Text(
                    text = admin.displayName.ifBlank { admin.username ?: "Normal Admin" },
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "${strings.proFeatures.normalAdminLimitLabel}: ${formatIqd(admin.adminBalance)}",
                        fontFamily = JetBrainsMonoFamily,
                        fontWeight = FontWeight.Bold,
                        color = AppleGold
                    )
                    OutlinedTextField(
                        value = limitAmountText,
                        onValueChange = { s -> limitAmountText = s.filter { it.isDigit() } },
                        label = { Text(strings.adminBalAmountLabel) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = limitNoteText,
                        onValueChange = { limitNoteText = it },
                        label = { Text(strings.adminBalNoteLabel) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        ApplePillButton(
                            text = strings.proFeatures.addLimitBtn,
                            icon = Icons.Rounded.Add,
                            tag = "na_limit_add_btn",
                            gradientColors = listOf(Color(0xFF16A34A), AppleEmerald),
                            onClick = {
                                val amt = limitAmountText.toLongOrNull() ?: 0L
                                onAdjustLimit(admin.id, "ADD", amt, limitNoteText)
                                targetAdminForLimit = null
                            },
                            modifier = Modifier.weight(1f)
                        )
                        AppleSecondaryPillButton(
                            text = strings.proFeatures.reduceLimitBtn,
                            icon = Icons.Rounded.AccountBalanceWallet,
                            tag = "na_limit_reduce_btn",
                            tint = AppleCoral,
                            onClick = {
                                val amt = limitAmountText.toLongOrNull() ?: 0L
                                onAdjustLimit(admin.id, "REDUCE", amt, limitNoteText)
                                targetAdminForLimit = null
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    TextButton(
                        onClick = {
                            val amt = limitAmountText.toLongOrNull() ?: 0L
                            onAdjustLimit(admin.id, "SET", amt, limitNoteText)
                            targetAdminForLimit = null
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(strings.proFeatures.setLimitBtn)
                    }
                }
            },
            confirmButton = {},
            dismissButton = {
                TextButton(onClick = { targetAdminForLimit = null }) {
                    Text(strings.closeBtn)
                }
            }
        )
    }
}

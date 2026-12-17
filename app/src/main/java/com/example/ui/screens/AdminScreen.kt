package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Save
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.localization.AppLanguage
import com.example.localization.NovaStrings
import com.example.localization.stringsFor
import com.example.model.GameConfig
import com.example.model.PromoCode
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.WalletRequest
import com.example.model.formatIqd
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
import kotlin.math.roundToInt

enum class AdminSection(val label: String) {
    STUDIO("Studio"),
    PROMOS("Promos"),
    WALLET("Wallet"),
    PLAYERS("Players")
}

@Composable
fun AdminScreen(
    isAdmin: Boolean,
    language: AppLanguage,
    gameConfig: GameConfig,
    usersState: UiState<List<UserProfile>>,
    promoCodesState: UiState<List<PromoCode>>,
    walletRequestsState: UiState<List<WalletRequest>>,
    onSaveConfig: (Int, Double, Boolean, String, Boolean, (Boolean, String) -> Unit) -> Unit,
    onTriggerLiveDraw: ((Boolean, String) -> Unit) -> Unit,
    onCreatePromo: (String, Long, Long, (Boolean, String) -> Unit) -> Unit,
    onTogglePromo: (String, Boolean) -> Unit,
    onDeletePromo: (String) -> Unit,
    onResolveWalletRequest: (String, String, (Boolean, String) -> Unit) -> Unit,
    onGrantCoins: (String, Long, Long) -> Unit,
    onToggleUserStatus: (String, String) -> Unit
) {
    val strings = remember(language) { stringsFor(language) }
    var section by remember { mutableStateOf(AdminSection.STUDIO) }
    var statusMessage by remember { mutableStateOf<String?>(null) }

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
                    contentDescription = null,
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

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            AppleGlassCard(accentGlow = AppleGold, contentPadding = 16.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = strings.adminTitle,
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = strings.adminSubtitle,
                            style = MaterialTheme.typography.bodyMedium,
                            color = AppleGold
                        )
                    }
                    Icon(
                        imageVector = Icons.Rounded.AdminPanelSettings,
                        contentDescription = null,
                        tint = AppleGold,
                        modifier = Modifier.size(32.dp)
                    )
                }

                Spacer(Modifier.height(14.dp))
                AppleSegmentedControl(
                    items = AdminSection.entries,
                    selectedItem = section,
                    labelFor = { sec ->
                        when (sec) {
                            AdminSection.STUDIO -> strings.adminTabStudio
                            AdminSection.PROMOS -> strings.adminTabPromos
                            AdminSection.WALLET -> strings.adminTabWallet
                            AdminSection.PLAYERS -> strings.adminTabPlayers
                        }
                    },
                    onSelect = {
                        section = it
                        statusMessage = null
                    },
                    tagPrefix = "admin_section"
                )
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

        when (section) {
            AdminSection.STUDIO -> {
                item {
                    StudioConfigCard(
                        strings = strings,
                        gameConfig = gameConfig,
                        onSaveConfig = { dur, mult, auto, banner, maint ->
                            onSaveConfig(dur, mult, auto, banner, maint) { _, msg ->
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

            AdminSection.PROMOS -> {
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

                val promos = (promoCodesState as? UiState.Success)?.data.orEmpty()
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

            AdminSection.WALLET -> {
                val requests = (walletRequestsState as? UiState.Success)?.data.orEmpty()
                if (requests.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = strings.noWalletQueue,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(requests, key = { it.id }) { req ->
                        AdminWalletRequestCard(
                            strings = strings,
                            request = req,
                            onApprove = {
                                onResolveWalletRequest(req.id, "APPROVED") { _, msg ->
                                    statusMessage = msg
                                }
                            },
                            onReject = {
                                onResolveWalletRequest(req.id, "REJECTED") { _, msg ->
                                    statusMessage = msg
                                }
                            }
                        )
                    }
                }
            }

            AdminSection.PLAYERS -> {
                val users = (usersState as? UiState.Success)?.data.orEmpty()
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
                            onGrant5000 = { onGrantCoins(user.userId, user.balance, 5000L) },
                            onToggleStatus = { onToggleUserStatus(user.userId, user.status) }
                        )
                    }
                }
            }
        }

        item { Spacer(Modifier.height(16.dp)) }
    }
}

@Composable
private fun AdminWalletRequestCard(
    strings: NovaStrings,
    request: WalletRequest,
    onApprove: () -> Unit,
    onReject: () -> Unit
) {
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
                if (request.note.isNotBlank()) {
                    Text(
                        text = "${strings.notePrefix} ${request.note}",
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleCyan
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
        if (request.status == "PENDING") {
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                AppleSecondaryPillButton(
                    text = strings.approveBtn,
                    tag = "admin_wallet_approve_${request.id}",
                    tint = AppleEmerald,
                    onClick = onApprove,
                    modifier = Modifier.weight(1f)
                )
                AppleSecondaryPillButton(
                    text = strings.rejectBtn,
                    tag = "admin_wallet_reject_${request.id}",
                    tint = AppleCoral,
                    onClick = onReject,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun StudioConfigCard(
    strings: NovaStrings,
    gameConfig: GameConfig,
    onSaveConfig: (Int, Double, Boolean, String, Boolean) -> Unit,
    onTriggerLiveDraw: () -> Unit
) {
    var duration by remember(gameConfig) { mutableFloatStateOf(gameConfig.roundDurationSeconds.toFloat()) }
    var boost by remember(gameConfig) { mutableStateOf(gameConfig.happyHourMultiplier) }
    var autoDraw by remember(gameConfig) { mutableStateOf(gameConfig.autoDrawEnabled) }
    var maintenance by remember(gameConfig) { mutableStateOf(gameConfig.maintenanceMode) }
    var bannerText by remember(gameConfig) { mutableStateOf(gameConfig.proModeBannerText) }

    LaunchedEffect(gameConfig) {
        duration = gameConfig.roundDurationSeconds.toFloat()
        boost = gameConfig.happyHourMultiplier
        autoDraw = gameConfig.autoDrawEnabled
        maintenance = gameConfig.maintenanceMode
        bannerText = gameConfig.proModeBannerText
    }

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
        ApplePillButton(
            text = strings.saveLiveSettingsBtn,
            icon = Icons.Rounded.Save,
            tag = "admin_save_config_button",
            modifier = Modifier.fillMaxWidth(),
            onClick = {
                onSaveConfig(duration.roundToInt(), boost, autoDraw, bannerText, maintenance)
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
    onGrant5000: () -> Unit,
    onToggleStatus: () -> Unit
) {
    val active = user.status == "active"
    val statusText = if (active) strings.activeStatusLabel else strings.suspendedStatusLabel
    AppleGlassCard(
        accentGlow = if (active) AppleCyan else AppleCoral,
        contentPadding = 14.dp
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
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
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AppleSecondaryPillButton(
                text = "+5,000 IQD",
                icon = Icons.Rounded.Add,
                tag = "grant_coins_${user.userId}",
                tint = AppleEmerald,
                onClick = onGrant5000,
                modifier = Modifier.weight(1f)
            )
            AppleSecondaryPillButton(
                text = if (active) strings.suspendBtn else strings.activateBtn,
                tag = "toggle_status_${user.userId}",
                tint = if (active) AppleCoral else AppleBlue,
                onClick = onToggleStatus,
                modifier = Modifier.weight(1f)
            )
        }
    }
}

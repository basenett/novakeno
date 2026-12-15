package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.Toll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.model.BetType
import com.example.model.KenoTicket
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.formatIqd
import com.example.ui.components.AppleGlassCard
import com.example.ui.components.AppleProfitChart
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
import java.text.SimpleDateFormat
import java.util.Locale

enum class TicketFilter(val label: String) {
    ALL("All"),
    WINS("Wins"),
    LOSSES("Misses")
}

@Composable
fun DashboardScreen(
    isWideLayout: Boolean,
    profileState: UiState<UserProfile?>,
    ticketsState: UiState<List<KenoTicket>>,
    isAdmin: Boolean,
    onRedeemPromo: (String, (Boolean, String) -> Unit) -> Unit,
    onUpdateDisplayName: (String, (Boolean, String) -> Unit) -> Unit,
    onSignOut: () -> Unit
) {
    var filter by remember { mutableStateOf(TicketFilter.ALL) }
    var showPromoDialog by remember { mutableStateOf(false) }
    var showEditNameDialog by remember { mutableStateOf(false) }

    val profile = (profileState as? UiState.Success)?.data
    val tickets = (ticketsState as? UiState.Success)?.data.orEmpty()

    val filteredTickets = remember(tickets, filter) {
        when (filter) {
            TicketFilter.ALL -> tickets
            TicketFilter.WINS -> tickets.filter { it.payout > 0L }
            TicketFilter.LOSSES -> tickets.filter { it.payout == 0L }
        }
    }

    val profitCurve = remember(tickets) {
        tickets.take(16).reversed().map { it.payout - it.stake }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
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
                            Text("Loading player dashboard…")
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

                            Surface(
                                shape = RoundedCornerShape(50),
                                color = (if (isAdmin) AppleGold else AppleEmerald).copy(alpha = 0.16f),
                                border = BorderStroke(1.dp, if (isAdmin) AppleGold else AppleEmerald)
                            ) {
                                Text(
                                    text = if (isAdmin) "ADMIN PRO" else "PRO PLAYER",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (isAdmin) AppleGold else AppleEmerald,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            AppleSecondaryPillButton(
                                text = "Redeem Promo",
                                icon = Icons.Rounded.ConfirmationNumber,
                                tag = "dashboard_promo_button",
                                tint = AppleGold,
                                onClick = { showPromoDialog = true },
                                modifier = Modifier.weight(1f)
                            )
                            AppleSecondaryPillButton(
                                text = "Sign Out",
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
                    BentoStatTile("IQD Balance", formatIqd(profile?.balance ?: 25000L), Icons.Rounded.Toll, AppleGold, Modifier.weight(1f))
                    BentoStatTile("Win Rate", winRate, Icons.Rounded.CheckCircle, AppleEmerald, Modifier.weight(1f))
                    BentoStatTile("Best Mult", "${profile?.bestMultiplier ?: 0.0}x", Icons.Rounded.EmojiEvents, AppleCyan, Modifier.weight(1f))
                    BentoStatTile(
                        "Net P/L",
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
                        BentoStatTile("IQD Balance", formatIqd(profile?.balance ?: 25000L), Icons.Rounded.Toll, AppleGold, Modifier.weight(1f))
                        BentoStatTile("Win Rate", winRate, Icons.Rounded.CheckCircle, AppleEmerald, Modifier.weight(1f))
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        BentoStatTile("Best Mult", "${profile?.bestMultiplier ?: 0.0}x", Icons.Rounded.EmojiEvents, AppleCyan, Modifier.weight(1f))
                        BentoStatTile(
                            "Net P/L",
                            netText,
                            Icons.Rounded.AutoGraph,
                            if (netTotal >= 0) AppleEmerald else AppleCoral,
                            Modifier.weight(1f)
                        )
                    }
                }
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
                            text = "Session Performance",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "Recent ${profitCurve.size} rounds net trajectory",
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
                            text = "Live Sync",
                            style = MaterialTheme.typography.labelSmall,
                            color = AppleEmerald
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
                AppleProfitChart(netValues = profitCurve)
            }
        }

        // Ticket Ledger Header
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Ticket Ledger (${filteredTickets.size})",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                AppleSegmentedControl(
                    items = TicketFilter.entries,
                    selectedItem = filter,
                    labelFor = { it.label },
                    onSelect = { filter = it },
                    tagPrefix = "ticket_filter"
                )
            }
        }

        when (ticketsState) {
            is UiState.Loading -> {
                item {
                    Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                }
            }

            is UiState.Error -> {
                item {
                    AppleGlassCard {
                        Text(ticketsState.message, color = MaterialTheme.colorScheme.error)
                    }
                }
            }

            is UiState.Success -> {
                if (filteredTickets.isEmpty()) {
                    item {
                        AppleGlassCard {
                            Text(
                                text = "No Keno tickets in this filter yet. Play a round in Live Keno!",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                } else {
                    items(filteredTickets, key = { it.id }) { ticket ->
                        TicketLedgerCard(ticket)
                    }
                }
            }
        }

        item { Spacer(Modifier.height(16.dp)) }
    }

    if (showPromoDialog) {
        PromoRedeemDialog(
            onDismiss = { showPromoDialog = false },
            onRedeem = onRedeemPromo
        )
    }

    if (showEditNameDialog) {
        EditNameDialog(
            initialName = profile?.displayName ?: "",
            onDismiss = { showEditNameDialog = false },
            onSave = onUpdateDisplayName
        )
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
private fun TicketLedgerCard(ticket: KenoTicket) {
    val isPending = ticket.status == "PENDING"
    val isWin = ticket.payout > 0L
    val dateFormatter = remember { SimpleDateFormat("MMM d • HH:mm", Locale.getDefault()) }
    val timeText = ticket.createdAt?.toDate()?.let { dateFormatter.format(it) } ?: "Live"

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
                    text = "KN${ticket.roundNumber} • ${BetType.fromRaw(ticket.betType).label}",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "$timeText • ${ticket.matchedNumbers.size}/${ticket.selectedNumbers.size} hits",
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
                        text = "PENDING",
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
                    color = if (hit) AppleEmerald.copy(alpha = 0.25f) else ElevatedGlass,
                    border = BorderStroke(1.dp, if (hit) AppleEmerald else GlassBorder)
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
    initialName: String,
    onDismiss: () -> Unit,
    onSave: (String, (Boolean, String) -> Unit) -> Unit
) {
    var name by remember { mutableStateOf(initialName) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        title = { Text("Edit Player Name") },
        text = {
            OutlinedTextField(
                value = name,
                onValueChange = { if (it.length <= 40) name = it },
                label = { Text("Display Name") },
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
                Text(if (saving) "Saving..." else "Save")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}

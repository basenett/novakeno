package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.example.localization.NovaStrings
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.ui.components.AppleGlassCard
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleCyan
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.AppleIndigo
import com.example.ui.theme.ElevatedGlass
import com.example.ui.theme.GlassBorder
import java.text.SimpleDateFormat
import java.util.Locale

@Composable
fun AdminSupportDeskSection(
    strings: NovaStrings,
    chats: List<SupportChat>,
    activeTabStatus: String,
    selectedChatId: String,
    selectedMessages: List<SupportMessage>,
    onTabChange: (String) -> Unit,
    onSelectChat: (String) -> Unit,
    onSendReply: (String, String, (Boolean, String) -> Unit) -> Unit,
    onEndChat: (String, String, (Boolean, String) -> Unit) -> Unit,
    onStatusMessage: (String) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var replyDraft by remember { mutableStateOf("") }
    val msgListState = rememberLazyListState()

    val openChats = remember(chats) {
        chats.filter { it.status != "CLOSED" && it.mode == "LIVE" }
            .sortedByDescending { it.updatedAt?.toDate()?.time ?: 0L }
    }
    val closedChats = remember(chats) {
        chats.filter { it.status == "CLOSED" }
            .sortedByDescending { it.updatedAt?.toDate()?.time ?: 0L }
    }

    val visibleList = remember(openChats, closedChats, activeTabStatus, searchQuery) {
        val base = if (activeTabStatus == "CLOSED") closedChats else openChats
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) base
        else base.filter {
            it.userName.lowercase().contains(q) ||
                it.userEmail.lowercase().contains(q) ||
                it.lastMessage.lowercase().contains(q)
        }
    }

    val selectedChat = remember(chats, selectedChatId) {
        chats.firstOrNull { (it.chatId.ifBlank { it.id }) == selectedChatId }
    }

    LaunchedEffect(selectedMessages.size) {
        if (selectedMessages.isNotEmpty()) {
            msgListState.animateScrollToItem(selectedMessages.lastIndex)
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Separated Open / Closed Segmented Tabs
        AppleGlassCard(accentGlow = if (activeTabStatus == "CLOSED") AppleCyan else AppleEmerald, contentPadding = 12.dp) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                SupportDeskTabPill(
                    label = "${strings.supportTabOpen} (${openChats.size})",
                    selected = activeTabStatus != "CLOSED",
                    accent = AppleEmerald,
                    tag = "admin_support_tab_open",
                    modifier = Modifier.weight(1f),
                    onClick = { onTabChange("OPEN") }
                )
                SupportDeskTabPill(
                    label = "${strings.supportTabClosed} (${closedChats.size})",
                    selected = activeTabStatus == "CLOSED",
                    accent = AppleCyan,
                    tag = "admin_support_tab_closed",
                    modifier = Modifier.weight(1f),
                    onClick = { onTabChange("CLOSED") }
                )
            }

            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Rounded.Search,
                        contentDescription = "Search users"
                    )
                },
                placeholder = { Text("Search name, email or message…") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("admin_support_search")
            )
        }

        // Users List (newest first with profile photo / initials fallback)
        if (visibleList.isEmpty()) {
            AppleGlassCard {
                Text(
                    text = if (activeTabStatus == "CLOSED") strings.supportNoClosedChats else strings.supportNoOpenChats,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 8.dp)
                )
            }
        } else {
            AppleGlassCard(contentPadding = 10.dp) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    visibleList.forEach { chat ->
                        val cid = chat.chatId.ifBlank { chat.id }
                        AdminSupportUserRow(
                            chat = chat,
                            isSelected = cid == selectedChatId,
                            onClick = { onSelectChat(cid) }
                        )
                    }
                }
            }
        }

        // Subtle prompt when no thread is open
        if (selectedChat == null) {
            AppleGlassCard {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 8.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Rounded.SupportAgent,
                        contentDescription = null,
                        tint = AppleCyan,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(Modifier.size(8.dp))
                    Text(
                        text = strings.supportSelectChatHint,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }

    // Full-Screen Active Thread Dialog (for Admin)
    if (selectedChat != null) {
        val cid = selectedChat.chatId.ifBlank { selectedChat.id }
        val isClosed = selectedChat.status == "CLOSED"

        BackHandler { onSelectChat("") }

        Dialog(
            onDismissRequest = { onSelectChat("") },
            properties = DialogProperties(
                usePlatformDefaultWidth = false,
                decorFitsSystemWindows = false
            )
        ) {
            Surface(
                shape = RoundedCornerShape(0.dp),
                color = MaterialTheme.colorScheme.background,
                modifier = Modifier
                    .fillMaxSize()
                    .testTag("admin_support_fullscreen_dialog")
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .navigationBarsPadding()
                        .imePadding()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Thread Header: Avatar + Name + Compact End Chat + Close (X)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            SupportUserAvatar(
                                name = selectedChat.userName,
                                avatarUrl = selectedChat.avatarUrl,
                                sizeDp = 42
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = selectedChat.userName.ifBlank { "Nova Player" },
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${selectedChat.userEmail} • ${selectedChat.platform}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            if (!isClosed) {
                                Surface(
                                    onClick = {
                                        onEndChat(cid, strings.supportChatClosedMsg) { _, msg ->
                                            onStatusMessage(msg)
                                        }
                                    },
                                    shape = RoundedCornerShape(50),
                                    color = AppleCoral.copy(alpha = 0.16f),
                                    border = BorderStroke(1.dp, AppleCoral),
                                    modifier = Modifier
                                        .minimumInteractiveComponentSize()
                                        .testTag("admin_support_end_chat_button")
                                ) {
                                    Text(
                                        text = strings.supportEndChatBtn,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = AppleCoral,
                                        maxLines = 1,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                    )
                                }
                            } else {
                                SupportStatusChip(label = strings.supportStatusClosed, color = AppleCyan)
                            }

                            IconButton(
                                onClick = { onSelectChat("") },
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("admin_support_close_button")
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(CircleShape)
                                        .background(MaterialTheme.colorScheme.surfaceVariant),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Close,
                                        contentDescription = strings.closeBtn,
                                        tint = MaterialTheme.colorScheme.onSurface,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                        }
                    }

                    // Full-height Scrollable Messages List
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.surface.copy(alpha = 0.65f),
                        border = BorderStroke(1.dp, GlassBorder),
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                    ) {
                        LazyColumn(
                            state = msgListState,
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(
                                items = selectedMessages,
                                key = { it.id.ifBlank { "${it.senderUid}_${it.text.hashCode()}" } }
                            ) { msg ->
                                SupportMessageBubble(
                                    msg = msg,
                                    isViewerAdmin = true,
                                    strings = strings
                                )
                            }
                        }
                    }

                    // Admin Reply Composer (hidden when closed)
                    if (!isClosed) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = replyDraft,
                                onValueChange = { if (it.length <= 2000) replyDraft = it },
                                placeholder = {
                                    Text(
                                        text = strings.supportAdminReplyPlaceholder,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                },
                                singleLine = false,
                                maxLines = 3,
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("admin_support_reply_input")
                            )

                            Surface(
                                onClick = {
                                    val text = replyDraft.trim()
                                    if (text.isNotEmpty()) {
                                        replyDraft = ""
                                        onSendReply(cid, text) { _, msg ->
                                            onStatusMessage(msg)
                                        }
                                    }
                                },
                                shape = CircleShape,
                                color = if (replyDraft.trim().isNotEmpty()) AppleEmerald else ElevatedGlass,
                                border = BorderStroke(
                                    1.dp,
                                    if (replyDraft.trim().isNotEmpty()) AppleEmerald else GlassBorder
                                ),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .size(48.dp)
                                    .testTag("admin_support_send_button")
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.Send,
                                        contentDescription = strings.supportSendBtn,
                                        tint = if (replyDraft.trim().isNotEmpty()) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(20.dp)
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

@Composable
private fun SupportDeskTabPill(
    label: String,
    selected: Boolean,
    accent: Color,
    tag: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = if (selected) accent.copy(alpha = 0.22f) else ElevatedGlass,
        border = BorderStroke(1.dp, if (selected) accent else GlassBorder),
        modifier = modifier
            .minimumInteractiveComponentSize()
            .testTag(tag)
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp)
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                color = if (selected) accent else MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun AdminSupportUserRow(
    chat: SupportChat,
    isSelected: Boolean,
    onClick: () -> Unit
) {
    val timeLabel = remember(chat.updatedAt) {
        val dt = chat.updatedAt?.toDate() ?: return@remember ""
        SimpleDateFormat("HH:mm", Locale.US).format(dt)
    }
    val hasUnread = chat.unreadForAdmin > 0L
    val borderColor = when {
        isSelected -> AppleBlue
        hasUnread -> AppleEmerald.copy(alpha = 0.7f)
        else -> GlassBorder
    }

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = if (isSelected) AppleBlue.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
        border = BorderStroke(1.dp, borderColor),
        modifier = Modifier
            .fillMaxWidth()
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .testTag("admin_support_user_row_${chat.chatId.ifBlank { chat.id }}")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            SupportUserAvatar(
                name = chat.userName,
                avatarUrl = chat.avatarUrl,
                sizeDp = 42
            )

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = chat.userName.ifBlank { "Nova Player" },
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    if (timeLabel.isNotEmpty()) {
                        Text(
                            text = timeLabel,
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Text(
                    text = chat.lastMessage.ifBlank { "…" },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    SupportStatusChip(
                        label = chat.platform.ifBlank { "Android" },
                        color = if (chat.platform.equals("Web", ignoreCase = true)) AppleIndigo else AppleCyan
                    )
                    SupportStatusChip(
                        label = if (chat.mode == "LIVE") "LIVE" else "AI",
                        color = if (chat.mode == "LIVE") AppleEmerald else AppleGold
                    )
                    if (hasUnread) {
                        Surface(shape = CircleShape, color = AppleCoral) {
                            Text(
                                text = if (chat.unreadForAdmin > 99) "99+" else chat.unreadForAdmin.toString(),
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SupportUserAvatar(
    name: String,
    avatarUrl: String?,
    sizeDp: Int = 40
) {
    val initials = remember(name) {
        val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        when {
            parts.isEmpty() -> "U"
            parts.size == 1 -> parts[0].take(1).uppercase(Locale.US)
            else -> (parts[0].take(1) + parts[1].take(1)).uppercase(Locale.US)
        }
    }

    if (!avatarUrl.isNullOrBlank()) {
        AsyncImage(
            model = avatarUrl,
            contentDescription = "$name avatar",
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(CircleShape)
                .background(AppleBlue.copy(alpha = 0.2f))
        )
    } else {
        Box(
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(CircleShape)
                .background(Brush.linearGradient(listOf(AppleBlue, AppleIndigo))),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = initials,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.ExtraBold,
                color = Color.White
            )
        }
    }
}

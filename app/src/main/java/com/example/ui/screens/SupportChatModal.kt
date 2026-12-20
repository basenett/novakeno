package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.HeadsetMic
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.localization.AppLanguage
import com.example.localization.NovaStrings
import com.example.localization.stringsFor
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleCyan
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.ElevatedGlass
import com.example.ui.theme.GlassBorder
import java.text.SimpleDateFormat
import java.util.Locale

@Composable
fun SupportChatModal(
    language: AppLanguage,
    chat: SupportChat?,
    messages: List<SupportMessage>,
    isAiTyping: Boolean,
    errorMessage: String?,
    onDismissError: () -> Unit,
    onSendMessage: (String, String) -> Unit,
    onConnectLiveAgent: (String, String) -> Unit,
    onEndChat: (String) -> Unit,
    onClose: () -> Unit,
    isFreshReset: Boolean = false
) {
    val strings = remember(language) { stringsFor(language) }
    var draft by remember { mutableStateOf("") }
    val listState = rememberLazyListState()

    val isLive = !isFreshReset && chat?.mode == "LIVE" && chat.status != "CLOSED"
    val isClosed = !isFreshReset && chat?.status == "CLOSED"

    BackHandler { onClose() }

    LaunchedEffect(messages.size, isAiTyping) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.lastIndex)
        }
    }

    Dialog(
        onDismissRequest = onClose,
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
                .testTag("support_chat_modal")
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
                    // Header
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(13.dp))
                                    .background(
                                        Brush.linearGradient(listOf(AppleEmerald, AppleBlue))
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.SupportAgent,
                                    contentDescription = strings.supportModalTitle,
                                    tint = Color.White,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = strings.supportModalTitle,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    SupportStatusChip(
                                        label = if (isLive) strings.supportModeLive else strings.supportModeAi,
                                        color = if (isLive) AppleEmerald else AppleBlue
                                    )
                                    SupportStatusChip(
                                        label = if (isClosed) strings.supportStatusClosed else strings.supportStatusOpen,
                                        color = if (isClosed) AppleCoral else AppleCyan
                                    )
                                }
                            }
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            if (chat != null && !isClosed && !isFreshReset && messages.isNotEmpty()) {
                                Surface(
                                    onClick = { onEndChat(strings.supportUserClosedMsg) },
                                    shape = RoundedCornerShape(50),
                                    color = AppleCoral.copy(alpha = 0.16f),
                                    border = BorderStroke(1.dp, AppleCoral),
                                    modifier = Modifier
                                        .minimumInteractiveComponentSize()
                                        .testTag("support_user_end_chat_button")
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
                            }

                            IconButton(
                                onClick = onClose,
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("support_close_button")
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

                    // Quick Action Chips (including 1-tap Live Agent escalation)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (!isLive) {
                            Surface(
                                onClick = {
                                    onConnectLiveAgent(
                                        "Player requested Live Agent",
                                        strings.supportLiveConnectedMsg
                                    )
                                },
                                shape = RoundedCornerShape(50),
                                color = AppleEmerald.copy(alpha = 0.16f),
                                border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.7f)),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("support_live_agent_button")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.HeadsetMic,
                                        contentDescription = strings.supportLiveAgentBtn,
                                        tint = AppleEmerald,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Text(
                                        text = strings.supportLiveAgentBtn,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = AppleEmerald
                                    )
                                }
                            }
                        }

                        listOf(
                            "How do I deposit?",
                            "How does Keno work?",
                            "How to withdraw?"
                        ).forEachIndexed { idx, promptText ->
                            Surface(
                                onClick = {
                                    onSendMessage(promptText, strings.supportLiveConnectedMsg)
                                },
                                shape = RoundedCornerShape(50),
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.5f)),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("support_quick_chip_$idx")
                            ) {
                                Text(
                                    text = promptText,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }

                    // Error banner (real error propagation — never swallow failures)
                    if (!errorMessage.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = AppleCoral.copy(alpha = 0.14f),
                            border = BorderStroke(1.dp, AppleCoral.copy(alpha = 0.6f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.ErrorOutline,
                                    contentDescription = "Error",
                                    tint = AppleCoral,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = errorMessage,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    modifier = Modifier.weight(1f)
                                )
                                IconButton(
                                    onClick = onDismissError,
                                    modifier = Modifier.minimumInteractiveComponentSize()
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Close,
                                        contentDescription = strings.closeBtn,
                                        tint = AppleCoral,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }
                        }
                    }

                    // Messages Container
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = MaterialTheme.colorScheme.background.copy(alpha = 0.65f),
                        border = BorderStroke(1.dp, GlassBorder),
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .heightIn(min = 210.dp)
                    ) {
                        if (messages.isEmpty()) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(24.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.AutoAwesome,
                                        contentDescription = null,
                                        tint = AppleCyan,
                                        modifier = Modifier.size(32.dp)
                                    )
                                    Text(
                                        text = strings.supportEmptyMessages,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        textAlign = TextAlign.Center
                                    )
                                }
                            }
                        } else {
                            LazyColumn(
                                state = listState,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                items(
                                    items = messages,
                                    key = { it.id.ifBlank { "${it.senderUid}_${it.text.hashCode()}" } }
                                ) { msg ->
                                    SupportMessageBubble(
                                        msg = msg,
                                        isViewerAdmin = false,
                                        strings = strings
                                    )
                                }
                            }
                        }
                    }

                    if (isAiTyping) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.padding(horizontal = 4.dp)
                        ) {
                            CircularProgressIndicator(
                                strokeWidth = 2.dp,
                                color = AppleBlue,
                                modifier = Modifier.size(14.dp)
                            )
                            Text(
                                text = strings.supportAiTyping,
                                style = MaterialTheme.typography.labelMedium,
                                color = AppleBlue
                            )
                        }
                    }

                    // Message Composer
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedTextField(
                            value = draft,
                            onValueChange = { if (it.length <= 2000) draft = it },
                            placeholder = {
                                Text(
                                    text = strings.supportInputPlaceholder,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            singleLine = false,
                            maxLines = 3,
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .weight(1f)
                                .testTag("support_message_input")
                        )

                        Surface(
                            onClick = {
                                val text = draft.trim()
                                if (text.isNotEmpty() && !isAiTyping) {
                                    draft = ""
                                    onSendMessage(text, strings.supportLiveConnectedMsg)
                                }
                            },
                            shape = CircleShape,
                            color = if (draft.trim().isNotEmpty() && !isAiTyping) AppleBlue else ElevatedGlass,
                            border = BorderStroke(
                                1.dp,
                                if (draft.trim().isNotEmpty() && !isAiTyping) AppleBlue else GlassBorder
                            ),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .size(48.dp)
                                .testTag("support_send_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.Send,
                                    contentDescription = strings.supportSendBtn,
                                    tint = if (draft.trim().isNotEmpty() && !isAiTyping) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }

@Composable
fun SupportStatusChip(label: String, color: Color) {
    Surface(
        shape = RoundedCornerShape(50),
        color = color.copy(alpha = 0.16f),
        border = BorderStroke(1.dp, color.copy(alpha = 0.5f))
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
            fontWeight = FontWeight.Bold,
            color = color,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
        )
    }
}

@Composable
fun SupportMessageBubble(
    msg: SupportMessage,
    isViewerAdmin: Boolean,
    strings: NovaStrings? = null
) {
    val timeText = remember(msg.createdAt) {
        val ts = msg.createdAt?.toDate() ?: return@remember ""
        SimpleDateFormat("HH:mm", Locale.US).format(ts)
    }

    when (msg.senderRole) {
        "SYSTEM" -> {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = AppleGold.copy(alpha = 0.15f),
                    border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.45f))
                ) {
                    Text(
                        text = msg.text,
                        style = MaterialTheme.typography.labelSmall,
                        color = AppleGold,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                    )
                }
            }
        }

        else -> {
            val isMine = if (isViewerAdmin) msg.senderRole == "ADMIN" else msg.senderRole == "USER"
            val bubbleBg = when {
                isMine -> AppleBlue
                msg.senderRole == "ADMIN" -> AppleEmerald.copy(alpha = 0.18f)
                else -> MaterialTheme.colorScheme.surfaceVariant
            }
            val bubbleBorder = when {
                isMine -> AppleBlue
                msg.senderRole == "ADMIN" -> AppleEmerald.copy(alpha = 0.45f)
                else -> MaterialTheme.colorScheme.outline.copy(alpha = 0.45f)
            }
            val textColor = if (isMine) Color.White else MaterialTheme.colorScheme.onSurface
            val senderLabel = when (msg.senderRole) {
                "AI" -> strings?.supportSenderAi ?: "AI Support"
                "ADMIN" -> {
                    if (!isViewerAdmin) strings?.supportSenderSupport ?: "Support"
                    else msg.senderName.ifBlank { strings?.supportSenderSupport ?: "Support" }
                }
                else -> msg.senderName.ifBlank { "Player" }
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = if (isMine) Alignment.End else Alignment.Start
            ) {
                Text(
                    text = if (timeText.isNotEmpty()) "$senderLabel · $timeText" else senderLabel,
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                )
                Surface(
                    shape = RoundedCornerShape(
                        topStart = 16.dp,
                        topEnd = 16.dp,
                        bottomStart = if (isMine) 16.dp else 4.dp,
                        bottomEnd = if (isMine) 4.dp else 16.dp
                    ),
                    color = bubbleBg,
                    border = BorderStroke(1.dp, bubbleBorder),
                    modifier = Modifier.widthIn(max = 320.dp)
                ) {
                    Text(
                        text = msg.text,
                        style = MaterialTheme.typography.bodyMedium,
                        color = textColor,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                    )
                }
            }
        }
    }
}

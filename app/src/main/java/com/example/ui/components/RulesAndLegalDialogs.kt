package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Gavel
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.localization.AppLanguage
import com.example.localization.buildDynamicPrivacyParagraphs
import com.example.localization.buildDynamicTermsParagraphs
import com.example.localization.rulesCopyFor
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.formatIqd
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.JetBrainsMonoFamily
import kotlin.math.roundToInt

enum class LegalDocType { TERMS, PRIVACY }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RulesAndLimitsBottomSheet(
    language: AppLanguage,
    gameConfig: GameConfig,
    onDismiss: () -> Unit,
    onOpenLegal: (LegalDocType) -> Unit
) {
    val copy = remember(language) { rulesCopyFor(language) }
    val table = remember(gameConfig) { gameConfig.resolvedPayoutTable() }
    val rtps = remember(table) { KenoPayoutEngine.calculateAllRtps(table) }
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color(0xFF12151B),
        contentColor = Color.White
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 580.dp)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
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
                        imageVector = Icons.Rounded.Info,
                        contentDescription = null,
                        tint = AppleGold,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = copy.rulesTitle,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 16.sp,
                        color = Color.White
                    )
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.minimumInteractiveComponentSize()
                ) {
                    Icon(Icons.Rounded.Close, contentDescription = copy.closeBtn, tint = Color.White)
                }
            }

            // KPI Grid (all values read from single GameConfig)
            val kpis = listOf(
                copy.minStakeLabel to formatIqd(gameConfig.minStake),
                copy.maxStakeLabel to formatIqd(gameConfig.maxStake),
                copy.maxSetsLabel to gameConfig.maxBetsPerUserPerRound.toString(),
                copy.maxRoundStakeLabel to formatIqd(gameConfig.maxStakePerUserPerRound),
                copy.maxUserPayoutLabel to formatIqd(gameConfig.maxPayoutPerUserPerRound),
                copy.maxRoundPayoutLabel to formatIqd(gameConfig.maxPayoutPerRound),
                copy.targetRtpLabel to "${(gameConfig.targetRtp * 100.0).roundToInt()}%",
                copy.ballRevealLabel to "${gameConfig.ballRevealSeconds}s"
            )
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                kpis.chunked(2).forEach { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        pair.forEach { (label, value) ->
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color(0xFF1A1E26),
                                border = BorderStroke(1.dp, Color(0xFF2B3140)),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(label, fontSize = 10.sp, color = Color(0xFF9EA6B8))
                                    Text(
                                        text = value,
                                        fontFamily = JetBrainsMonoFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = AppleGold
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Proportional Cap Explanation
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = Color(0xFF1A221D),
                border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.45f))
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(copy.capExplainTitle, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = AppleEmerald)
                    Text(copy.capExplainBody, fontSize = 11.sp, color = Color(0xFFD6DCE8), lineHeight = 16.sp)
                }
            }

            // Full Admin-Editable Payout Table (1..10 picks)
            Text(
                text = copy.payoutTableHeading,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = Color(0xFF171A21),
                border = BorderStroke(1.dp, Color(0xFF2B3140))
            ) {
                Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    (1..10).forEach { picks ->
                        val row = table[picks].orEmpty().toSortedMap()
                        val summary = row.entries.joinToString("  •  ") { (h, m) ->
                            val ms = if (m >= 100.0 || m % 1.0 == 0.0) m.toInt().toString() else m.toString()
                            "$h→${ms}x"
                        }
                        val rtpStr = String.format(java.util.Locale.US, "%.2f%%", (rtps[picks] ?: 0.0) * 100.0)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${picks}p",
                                fontFamily = JetBrainsMonoFamily,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                color = AppleGold,
                                modifier = Modifier.width(30.dp)
                            )
                            Text(
                                text = summary,
                                fontFamily = JetBrainsMonoFamily,
                                fontSize = 10.sp,
                                color = Color.White,
                                modifier = Modifier.weight(1f).padding(horizontal = 6.dp)
                            )
                            Text(
                                text = rtpStr,
                                fontFamily = JetBrainsMonoFamily,
                                fontSize = 10.sp,
                                color = AppleEmerald
                            )
                        }
                        if (picks < 10) HorizontalDivider(color = Color(0xFF252A34))
                    }
                }
            }

            // Links to Terms & Privacy
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Surface(
                    onClick = { onOpenLegal(LegalDocType.TERMS) },
                    shape = RoundedCornerShape(10.dp),
                    color = Color(0xFF1E222B),
                    border = BorderStroke(1.dp, Color(0xFF333947)),
                    modifier = Modifier.weight(1f).minimumInteractiveComponentSize()
                ) {
                    Row(
                        modifier = Modifier.padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.Gavel, contentDescription = null, tint = AppleGold, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(copy.termsBtn, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    }
                }
                Surface(
                    onClick = { onOpenLegal(LegalDocType.PRIVACY) },
                    shape = RoundedCornerShape(10.dp),
                    color = Color(0xFF1E222B),
                    border = BorderStroke(1.dp, Color(0xFF333947)),
                    modifier = Modifier.weight(1f).minimumInteractiveComponentSize()
                ) {
                    Row(
                        modifier = Modifier.padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(copy.privacyBtn, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    }
                }
            }
        }
    }
}

@Composable
fun LegalDocumentDialog(
    docType: LegalDocType,
    language: AppLanguage,
    gameConfig: GameConfig,
    onDismiss: () -> Unit
) {
    val copy = remember(language) { rulesCopyFor(language) }
    val paragraphs = remember(docType, language, gameConfig) {
        if (docType == LegalDocType.TERMS) buildDynamicTermsParagraphs(language, gameConfig)
        else buildDynamicPrivacyParagraphs(language, gameConfig)
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF151922),
        titleContentColor = Color.White,
        textContentColor = Color(0xFFD6DCE8),
        shape = RoundedCornerShape(22.dp),
        title = {
            Text(
                text = if (docType == LegalDocType.TERMS) copy.termsTitle else copy.privacyTitle,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .heightIn(max = 380.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                paragraphs.forEach { (heading, body) ->
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(heading, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = AppleGold)
                        Text(body, fontSize = 12.sp, lineHeight = 18.sp, color = Color(0xFFD6DCE8))
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(copy.closeBtn, fontWeight = FontWeight.Bold, color = AppleGold)
            }
        }
    )
}

@Composable
fun TermsAcceptanceDialog(
    language: AppLanguage,
    onOpenLegal: (LegalDocType) -> Unit,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit
) {
    val copy = remember(language) { rulesCopyFor(language) }
    var checked by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF151922),
        titleContentColor = Color.White,
        textContentColor = Color(0xFFD6DCE8),
        shape = RoundedCornerShape(22.dp),
        title = {
            Text(copy.acceptTermsTitle, fontWeight = FontWeight.Bold, fontSize = 18.sp)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(copy.acceptTermsBody, fontSize = 13.sp, lineHeight = 19.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = copy.termsBtn,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppleGold,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clickable { onOpenLegal(LegalDocType.TERMS) }
                            .padding(vertical = 6.dp)
                    )
                    Text(
                        text = copy.privacyBtn,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppleGold,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clickable { onOpenLegal(LegalDocType.PRIVACY) }
                            .padding(vertical = 6.dp)
                    )
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF1D222E), RoundedCornerShape(10.dp))
                        .clickable { checked = !checked }
                        .padding(horizontal = 6.dp, vertical = 4.dp)
                ) {
                    Checkbox(
                        checked = checked,
                        onCheckedChange = { checked = it },
                        modifier = Modifier.testTag("terms_accept_checkbox")
                    )
                    Text(
                        text = copy.acceptTermsCheck,
                        fontSize = 12.sp,
                        color = Color.White,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text(copy.cancelLabel, color = Color(0xFF9EA6B8))
            }
        },
        confirmButton = {
            Button(
                onClick = onConfirm,
                enabled = checked,
                colors = ButtonDefaults.buttonColors(containerColor = AppleGold, contentColor = Color.Black),
                modifier = Modifier.testTag("terms_accept_confirm_btn")
            ) {
                Text(copy.acceptTermsConfirm, fontWeight = FontWeight.Bold)
            }
        }
    )
}

@Composable
fun LegalLinksFooter(
    language: AppLanguage,
    onOpenTerms: () -> Unit,
    onOpenPrivacy: () -> Unit,
    modifier: Modifier = Modifier,
    textColor: Color = Color(0xFF8C94A4),
    linkColor: Color = AppleGold
) {
    val copy = remember(language) { rulesCopyFor(language) }
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(copy.footerAgeTag, fontSize = 11.sp, color = textColor, textAlign = TextAlign.Center)
        Text(
            text = copy.termsBtn,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            color = linkColor,
            modifier = Modifier
                .minimumInteractiveComponentSize()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null
                ) { onOpenTerms() }
                .padding(horizontal = 4.dp, vertical = 6.dp)
                .testTag("footer_terms_link")
        )
        Text(" · ", fontSize = 11.sp, color = textColor)
        Text(
            text = copy.privacyBtn,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            color = linkColor,
            modifier = Modifier
                .minimumInteractiveComponentSize()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null
                ) { onOpenPrivacy() }
                .padding(horizontal = 4.dp, vertical = 6.dp)
                .testTag("footer_privacy_link")
        )
    }
}

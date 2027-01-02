package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ConfirmationNumber
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.Toll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.R
import com.example.audio.KenoAudioEngine
import com.example.localization.AppLanguage
import com.example.localization.NovaPreferences
import com.example.localization.NovaStrings
import com.example.localization.authSuiteCopyFor
import com.example.localization.guestAccessCopyFor
import com.example.localization.rulesCopyFor
import com.example.localization.stringsFor
import com.example.model.BetType
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoRound
import com.example.model.KenoTicket
import com.example.model.LiveTicketLuck
import com.example.model.StagedTicketDraft
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.formatIqd
import com.example.ui.components.KenoLiveStudioStage
import com.example.ui.components.LegalDocType
import com.example.ui.components.LegalDocumentDialog
import com.example.ui.components.LegalLinksFooter
import com.example.ui.components.RulesAndLimitsBottomSheet
import com.example.ui.components.StudioRedWhiteBallBadge
import com.example.ui.components.TermsAcceptanceDialog
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.viewmodel.ArenaUiState
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Locale

private val KenoGoldButton = Color(0xFFE5A419)
private val KenoDarkCard = Color(0xFF131519)
private val KenoInnerCard = Color(0xFF1C1F26)

@Composable
fun KenoArenaScreen(
    isWideLayout: Boolean,
    language: AppLanguage,
    profileState: UiState<UserProfile?>,
    ticketsState: UiState<List<KenoTicket>>,
    roundsState: UiState<List<KenoRound>>,
    gameConfig: GameConfig,
    arenaState: ArenaUiState,
    activeRoundTicketsSorted: List<LiveTicketLuck>,
    onToggleNumber: (Int) -> Unit,
    onToggleRow: (Int) -> Unit,
    onRandomCountChange: (Int) -> Unit,
    onQuickRandom: () -> Unit,
    onQuickPerimeter: () -> Unit,
    onQuickCenter: () -> Unit,
    onClear: () -> Unit,
    onBetTypeChange: (BetType) -> Unit,
    onAdjustStake: (Long) -> Unit,
    onSetStakeExact: (Long) -> Unit,
    onToggleOneClick: (Boolean) -> Unit,
    onConfirmSelection: () -> Unit,
    onAddAnotherSet: () -> Unit,
    onRemoveStagedDraft: (String) -> Unit,
    onOpenBetSlip: () -> Unit,
    onCloseBetSlip: () -> Unit,
    onPlaceAllBets: () -> Unit,
    onRedeemPromo: (String, (Boolean, String) -> Unit) -> Unit,
    onDismissBanner: () -> Unit,
    onCancelTicket: (KenoTicket) -> Unit = {},
    onAcceptTerms: () -> Unit = {},
    onDismissTerms: () -> Unit = {},
    onRebetLastRound: (List<StagedTicketDraft>) -> Unit = {},
    isGuest: Boolean = false,
    onRequireLogin: ((String?) -> Unit)? = null
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val strings = remember(language) { stringsFor(language) }
    val authCopy = remember(language) { authSuiteCopyFor(language) }
    val rulesCopy = remember(language) { rulesCopyFor(language) }
    val guestCopy = remember(language) { guestAccessCopyFor(language) }
    val profile = (profileState as? UiState.Success)?.data
    val allTickets = (ticketsState as? UiState.Success)?.data.orEmpty()
    val recentRounds = (roundsState as? UiState.Success)?.data.orEmpty()

    val effectiveBalance = arenaState.optimisticBalance ?: (profile?.balance ?: 0L)
    var prevBalance by remember { mutableLongStateOf(effectiveBalance) }
    var balanceFlash by remember { mutableIntStateOf(0) } // 1 up, -1 down, 0 neutral
    LaunchedEffect(effectiveBalance) {
        if (effectiveBalance != prevBalance) {
            balanceFlash = if (effectiveBalance > prevBalance) 1 else -1
            prevBalance = effectiveBalance
            kotlinx.coroutines.delay(650L)
            balanceFlash = 0
        }
    }
    val balanceColor by animateColorAsState(
        targetValue = when (balanceFlash) {
            1 -> AppleEmerald
            -1 -> AppleCoral
            else -> KenoGoldButton
        },
        animationSpec = tween(260),
        label = "arena_balance_flash"
    )
    val currentRoundTickets = remember(allTickets, arenaState.globalRoundNumber) {
        allTickets.filter { it.roundNumber == arenaState.globalRoundNumber && it.status != "CANCELLED" }
    }
    val existingRoundSets = currentRoundTickets.size
    val existingRoundStake = currentRoundTickets.sumOf { it.stake }

    var showPromoDialog by remember { mutableStateOf(false) }
    var showRulesSheet by remember { mutableStateOf(false) }
    var activeLegalDoc by remember { mutableStateOf<LegalDocType?>(null) }
    var outcomeTab by remember { mutableIntStateOf(0) } // 0 = TABLE, 1 = ODDS, 2 = STATS
    var bottomTab by remember(isGuest) { mutableIntStateOf(if (isGuest) 1 else 0) } // 0 = BET HISTORY, 1 = LAST RESULTS, 2 = LAST WINS

    var isMuted by remember { mutableStateOf(NovaPreferences.loadMuted(context)) }
    var settledDrawnBalls by remember { mutableStateOf<List<Int>>(emptyList()) }
    val audioEngine = remember { KenoAudioEngine() }

    LaunchedEffect(context) {
        audioEngine.initAnnouncer(context)
    }

    LaunchedEffect(isMuted) {
        audioEngine.setMuted(isMuted)
    }

    LaunchedEffect(arenaState.isDrawing) {
        audioEngine.setDrawingActive(arenaState.isDrawing)
    }

    DisposableEffect(lifecycleOwner, audioEngine) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> audioEngine.setActive(true)
                Lifecycle.Event.ON_PAUSE, Lifecycle.Event.ON_STOP -> audioEngine.setActive(false)
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        audioEngine.setActive(lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED))
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            audioEngine.release()
        }
    }

    LaunchedEffect(arenaState.statusBanner) {
        val banner = arenaState.statusBanner
        if (banner != null && banner.contains("Won", ignoreCase = true)) {
            audioEngine.playWinFanfare()
        }
    }

    val topThreeWins = remember(allTickets) {
        allTickets.map { it.payout }.filter { it > 0L }.sortedDescending().take(3)
    }

    val scrollState = rememberScrollState()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    0.0f to Color(0xFF121A2D),
                    0.55f to Color(0xFF090A0D),
                    1.0f to Color(0xFF090A0D)
                )
            )
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(top = 10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // 1. WALLET STRIP (Exact match to `.wallet-strip` in docs/styles.css)
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp),
                shape = RoundedCornerShape(12.dp),
                color = Color(0xFF0E1015),
                border = BorderStroke(1.dp, Color(0xFF262A34))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = if (isGuest) Arrangement.End else Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (!isGuest) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = strings.balanceLabel,
                                fontSize = 11.sp,
                                color = Color(0xFF8C94A4)
                            )
                            Text(
                                text = formatIqd(effectiveBalance),
                                fontFamily = JetBrainsMonoFamily,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 14.sp,
                                color = balanceColor
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        // Web `.rules-info-btn`: dark frosted pill + gold-ringed italic "i" + "Rules" label
                        Surface(
                            onClick = { showRulesSheet = true },
                            shape = RoundedCornerShape(999.dp),
                            color = Color.White.copy(alpha = 0.08f),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f)),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("arena_rules_info_button")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(18.dp)
                                        .clip(CircleShape)
                                        .background(KenoGoldButton.copy(alpha = 0.22f))
                                        .border(1.dp, KenoGoldButton.copy(alpha = 0.55f), CircleShape),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "i",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontStyle = androidx.compose.ui.text.font.FontStyle.Italic,
                                        color = Color(0xFFF4C44E)
                                    )
                                }
                                Text(
                                    text = guestCopy.rules,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFF5F7FB),
                                    maxLines = 1
                                )
                            }
                        }
                        if (!isGuest) {
                            Surface(
                                onClick = { showPromoDialog = true },
                                shape = RoundedCornerShape(999.dp),
                                color = KenoInnerCard,
                                border = BorderStroke(1.dp, KenoGoldButton),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .testTag("wallet_promo_pill")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(strings.promoChip, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                                }
                            }
                        }
                    }
                }
            }

            // Jackpot Pills Strip (hidden for guests)
            if (!isGuest) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    JackpotPill(label = "JP", amount = "15,760 IQD", modifier = Modifier.weight(1f))
                    JackpotPill(label = "JP", amount = "39,200 IQD", modifier = Modifier.weight(1f))
                }
            }

            // 2. LIVE STUDIO STAGE (Mixing Globe + Dual S-Tube Wide & Zoomed + 20-Ball Box)
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                KenoLiveStudioStage(
                    roundNumber = arenaState.drawingRoundNumber ?: arenaState.globalRoundNumber,
                    secondsRemaining = arenaState.secondsRemaining,
                    roundDurationSeconds = gameConfig.roundDurationSeconds,
                    isDrawing = arenaState.isDrawing,
                    revealedBalls = arenaState.revealedBalls,
                    lastCompletedRound = recentRounds.firstOrNull { it.roundNumber < arenaState.globalRoundNumber }
                        ?: recentRounds.firstOrNull(),
                    activeSelectedNumbers = arenaState.selectedNumbers,
                    topThreeWinningsIqd = topThreeWins,
                    language = language,
                    isMuted = isMuted,
                    onToggleMute = {
                        val next = !isMuted
                        isMuted = next
                        NovaPreferences.saveMuted(context, next)
                    },
                    onBallLaunch = { audioEngine.playBallLaunch() },
                    onBallTubeDrop = { order -> audioEngine.playBallReveal(order) },
                    onBallAnnounce = { ballNum ->
                        if (arenaState.isDrawing) {
                            audioEngine.announceBallNumber(
                                number = ballNum,
                                roundKey = (arenaState.drawingRoundNumber ?: arenaState.globalRoundNumber).toString()
                            )
                        }
                    },
                    onBallLand = { audioEngine.playBallClack() },
                    onSettledBallsChange = { newList ->
                        val prevSize = settledDrawnBalls.size
                        settledDrawnBalls = newList
                        if (arenaState.isDrawing && newList.isNotEmpty() && newList.size == prevSize + 1) {
                            audioEngine.announceBallNumber(
                                number = newList.last(),
                                roundKey = (arenaState.drawingRoundNumber ?: arenaState.globalRoundNumber).toString()
                            )
                        }
                    },
                    isGuest = isGuest
                )
            }

            AnimatedVisibility(visible = !arenaState.statusBanner.isNullOrBlank()) {
                Surface(
                    onClick = onDismissBanner,
                    shape = RoundedCornerShape(12.dp),
                    color = Color(0xFF17251C),
                    border = BorderStroke(1.dp, AppleEmerald),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = arenaState.statusBanner ?: "",
                            style = MaterialTheme.typography.labelLarge,
                            color = Color.White,
                            modifier = Modifier.weight(1f)
                        )
                        Icon(Icons.Rounded.Close, contentDescription = "Dismiss", tint = Color.White, modifier = Modifier.size(16.dp))
                    }
                }
            }

            // 2.5 ONE-CLICK RE-BET LAST ROUND BAR (shown right after a 20-ball draw completes)
            val lastCompletedTickets = remember(allTickets, arenaState.globalRoundNumber) {
                val prevRounds = allTickets
                    .filter { it.roundNumber < arenaState.globalRoundNumber && it.status != "CANCELLED" && it.selectedNumbers.isNotEmpty() }
                val latestRound = prevRounds.maxOfOrNull { it.roundNumber }
                if (latestRound == null) emptyList() else prevRounds.filter { it.roundNumber == latestRound }
            }
            AnimatedVisibility(visible = !isGuest && !arenaState.isDrawing && lastCompletedTickets.isNotEmpty()) {
                val totalStake = remember(lastCompletedTickets) { lastCompletedTickets.sumOf { it.stake } }
                Surface(
                    onClick = {
                        if (!arenaState.isBusy) {
                            val drafts = lastCompletedTickets.mapIndexed { idx, t ->
                                val bt = BetType.fromRaw(t.betType)
                                val clampedStake = t.stake.coerceIn(gameConfig.minStake, gameConfig.maxStake)
                                StagedTicketDraft(
                                    localId = "rebet_${t.roundNumber}_${idx}_${System.nanoTime()}",
                                    selectedNumbers = t.selectedNumbers.sorted(),
                                    betType = bt,
                                    stake = clampedStake,
                                    maxMultiplier = KenoPayoutEngine.maxMultiplierFor(
                                        picksCount = t.selectedNumbers.size,
                                        betType = bt,
                                        boostMultiplier = gameConfig.happyHourMultiplier,
                                        config = gameConfig
                                    )
                                )
                            }
                            onRebetLastRound(drafts)
                        }
                    },
                    shape = RoundedCornerShape(16.dp),
                    color = Color.Transparent,
                    border = BorderStroke(1.dp, Color(0xFFFBBF24).copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp)
                        .testTag("rebet_last_round_button")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.linearGradient(
                                    listOf(
                                        Color(0xFFF59E0B).copy(alpha = 0.22f),
                                        Color(0xFF2563EB).copy(alpha = 0.24f)
                                    )
                                )
                            )
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(Brush.linearGradient(listOf(Color(0xFFF59E0B), Color(0xFFD97706)))),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Replay,
                                contentDescription = authCopy.rebetTitle,
                                tint = Color(0xFF0B0F1C),
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                text = if (arenaState.isBusy) authCopy.rebetConfirming else authCopy.rebetTitle,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 14.sp,
                                color = Color(0xFFFEF3C7),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = authCopy.rebetSub(lastCompletedTickets.size, formatIqd(totalStake)),
                                fontFamily = JetBrainsMonoFamily,
                                fontSize = 11.5.sp,
                                color = Color(0xFFFDE68A).copy(alpha = 0.85f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }

            // 3. LIVE ACTIVE TICKETS ("MY SETS THIS ROUND" — Auto-Sorted by Best Luck!)
            if (!isGuest && activeRoundTicketsSorted.isNotEmpty()) {
                LiveActiveTicketsPanel(
                    strings = strings,
                    tickets = activeRoundTicketsSorted,
                    isDrawing = arenaState.isDrawing,
                    modifier = Modifier.padding(horizontal = 10.dp)
                )
            }

            // 4. SELECT NUMBERS (10x8 COLORED GRID + QUICK MODES + ROW CIRCLES)
            SelectNumbersSection(
                strings = strings,
                lockedRoundText = guestCopy.lockedForRound(arenaState.globalRoundNumber),
                arenaState = arenaState,
                settledDrawnBalls = settledDrawnBalls,
                onBetTypeChange = onBetTypeChange,
                onRandomCountChange = onRandomCountChange,
                onQuickRandom = onQuickRandom,
                onQuickPerimeter = onQuickPerimeter,
                onQuickCenter = onQuickCenter,
                onToggleNumber = onToggleNumber,
                onToggleRow = onToggleRow,
                onClear = onClear,
                onConfirm = onConfirmSelection,
                onOpenSlip = onOpenBetSlip,
                modifier = Modifier.padding(horizontal = 10.dp)
            )

            // 5. BOTTOM TABS: guests see public LAST RESULTS only (inside `.keno-card`)
            BottomHistorySection(
                strings = strings,
                language = language,
                selectedTab = if (isGuest) 1 else bottomTab,
                onSelectTab = { if (!isGuest) bottomTab = it },
                tickets = if (isGuest) emptyList() else allTickets,
                rounds = recentRounds,
                roundDurationSeconds = gameConfig.roundDurationSeconds.toLong(),
                clockTick = arenaState.secondsRemaining,
                onCancelTicket = onCancelTicket,
                isGuest = isGuest,
                modifier = Modifier.padding(horizontal = 10.dp)
            )

            // 6. ADDITIONAL OUTCOMES (TABLE / ODDS / STATS)
            AdditionalOutcomesSection(
                strings = strings,
                gameConfig = gameConfig,
                selectedTab = outcomeTab,
                onSelectTab = { outcomeTab = it },
                recentRounds = recentRounds,
                modifier = Modifier.padding(horizontal = 10.dp)
            )

            LegalLinksFooter(
                language = language,
                onOpenTerms = { activeLegalDoc = LegalDocType.TERMS },
                onOpenPrivacy = { activeLegalDoc = LegalDocType.PRIVACY },
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
            )

            Spacer(Modifier.height(108.dp))
        }

        // FLOATING BET SLIP MODAL / BOTTOM DRAWER (matching IMG_0298 & IMG_0299!)
        if (arenaState.isBetSlipOpen) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.65f))
                    .clickable(onClick = onCloseBetSlip),
                contentAlignment = Alignment.BottomCenter
            ) {
                BetSlipBottomSheetCard(
                    strings = strings,
                    language = language,
                    gameConfig = gameConfig,
                    arenaState = arenaState,
                    balance = effectiveBalance,
                    existingRoundSets = existingRoundSets,
                    existingRoundStake = existingRoundStake,
                    onAddSelection = onAddAnotherSet,
                    onRemoveDraft = onRemoveStagedDraft,
                    onToggleOneClick = onToggleOneClick,
                    onAdjustStake = { delta ->
                        onAdjustStake(delta)
                        val next = (arenaState.stake + delta).coerceIn(gameConfig.minStake, gameConfig.maxStake)
                        onSetStakeExact(next)
                    },
                    onUpdateAllDraftsStake = onSetStakeExact,
                    onPlaceBet = {
                        if (isGuest) {
                            onCloseBetSlip()
                            onRequireLogin?.invoke(guestCopy.loginToPlaceBet)
                        } else {
                            onPlaceAllBets()
                        }
                    },
                    onClose = onCloseBetSlip,
                    isGuest = isGuest,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(enabled = false, onClick = {})
                )
            }
        }
    }

    if (showRulesSheet) {
        RulesAndLimitsBottomSheet(
            language = language,
            gameConfig = gameConfig,
            onDismiss = { showRulesSheet = false },
            onOpenLegal = { doc -> activeLegalDoc = doc }
        )
    }

    if (arenaState.showTermsAcceptModal) {
        TermsAcceptanceDialog(
            language = language,
            onOpenLegal = { doc -> activeLegalDoc = doc },
            onDismiss = onDismissTerms,
            onConfirm = onAcceptTerms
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

    if (showPromoDialog) {
        PromoRedeemDialog(
            strings = strings,
            onDismiss = { showPromoDialog = false },
            onRedeem = onRedeemPromo
        )
    }
}

private fun BetType.localizedLabel(strings: NovaStrings): String = when (this) {
    BetType.SYSTEM -> strings.betTypeSystem
    BetType.ALL_IN -> strings.betTypeAllIn
    BetType.NONE_IN -> strings.betTypeNoneIn
}

@Composable
private fun JackpotPill(label: String, amount: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = KenoDarkCard,
        border = BorderStroke(1.dp, Color(0xFF262A34))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .clip(CircleShape)
                        .border(1.5.dp, KenoGoldButton, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Text(label, fontSize = 9.sp, fontWeight = FontWeight.Bold, color = KenoGoldButton, maxLines = 1, softWrap = false)
                }
                Spacer(Modifier.width(6.dp))
                Text(
                    text = amount,
                    fontFamily = JetBrainsMonoFamily,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun LiveActiveTicketsPanel(
    strings: NovaStrings,
    tickets: List<LiveTicketLuck>,
    isDrawing: Boolean,
    modifier: Modifier = Modifier
) {
    var expandedManually by remember { mutableStateOf(false) }
    val isExpanded = isDrawing || expandedManually
    val totalActiveStake = remember(tickets) { tickets.sumOf { it.ticket.stake } }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = KenoDarkCard,
        border = BorderStroke(1.dp, if (isDrawing) AppleEmerald else KenoGoldButton.copy(alpha = 0.5f))
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Star, contentDescription = null, tint = KenoGoldButton, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (isDrawing) {
                                "${strings.myActiveSets} (${tickets.size}) • ${strings.autoSortedByLuck}"
                            } else {
                                "${strings.myActiveSets} (${tickets.size})"
                            },
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = KenoGoldButton
                        )
                    }
                    if (!isDrawing) {
                        Text(
                            text = formatIqd(totalActiveStake),
                            fontFamily = JetBrainsMonoFamily,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFF9EA6B8),
                            modifier = Modifier.padding(start = 22.dp, top = 2.dp)
                        )
                    }
                }

                if (!isDrawing) {
                    Surface(
                        onClick = { expandedManually = !expandedManually },
                        shape = RoundedCornerShape(50),
                        color = KenoGoldButton.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, KenoGoldButton.copy(alpha = 0.45f)),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("toggle_active_sets_button")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text(
                                text = if (expandedManually) strings.hideSets else "${strings.showAllSets} (${tickets.size})",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = KenoGoldButton
                            )
                            Icon(
                                imageVector = if (expandedManually) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                contentDescription = null,
                                tint = KenoGoldButton,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }
            }

            AnimatedVisibility(visible = isExpanded) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    tickets.forEachIndexed { index, luck ->
                        val t = luck.ticket
                        val isTopLucky = index == 0 && (luck.liveMatched.isNotEmpty() || luck.currentPayout > 0L)
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = if (isTopLucky) Color(0xFF122719) else KenoInnerCard,
                            border = BorderStroke(
                                1.dp,
                                if (isTopLucky) AppleEmerald else Color(0xFF2B303B)
                            )
                        ) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "#${index + 1} • ${BetType.fromRaw(t.betType).localizedLabel(strings)} (${formatIqd(t.stake)})",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (isTopLucky) AppleEmerald else Color.White
                                    )
                                    Text(
                                        text = if (luck.currentPayout > 0L) {
                                            "${strings.winLabel} ${formatIqd(luck.currentPayout)} (${luck.currentMultiplier}x)"
                                        } else {
                                            "${strings.hitsLabel}: ${luck.liveMatched.size}/${t.selectedNumbers.size}"
                                        },
                                        fontFamily = JetBrainsMonoFamily,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (luck.currentPayout > 0L) AppleEmerald else KenoGoldButton
                                    )
                                }

                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    modifier = Modifier.horizontalScroll(rememberScrollState())
                                ) {
                                    t.selectedNumbers.forEach { num ->
                                        val matched = num in luck.liveMatched
                                        Box(
                                            modifier = Modifier
                                                .size(28.dp)
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(if (matched) AppleEmerald else Color(0xFF282D38))
                                                .border(
                                                    1.dp,
                                                    if (matched) Color.White else Color(0xFF3E4554),
                                                    RoundedCornerShape(6.dp)
                                                ),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = num.toString(),
                                                fontFamily = JetBrainsMonoFamily,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 11.sp,
                                                color = if (matched) Color.Black else Color.White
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
    }
}

@Composable
private fun SelectNumbersSection(
    strings: NovaStrings,
    lockedRoundText: String,
    arenaState: ArenaUiState,
    settledDrawnBalls: List<Int>,
    onBetTypeChange: (BetType) -> Unit,
    onRandomCountChange: (Int) -> Unit,
    onQuickRandom: () -> Unit,
    onQuickPerimeter: () -> Unit,
    onQuickCenter: () -> Unit,
    onToggleNumber: (Int) -> Unit,
    onToggleRow: (Int) -> Unit,
    onClear: () -> Unit,
    onConfirm: () -> Unit,
    onOpenSlip: () -> Unit,
    modifier: Modifier = Modifier
) {
    var showBetTypeMenu by remember { mutableStateOf(false) }
    var showRandomCountMenu by remember { mutableStateOf(false) }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = KenoDarkCard,
        border = BorderStroke(1.dp, Color(0xFF262A34))
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = strings.selectNumbersTitle,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 13.sp,
                    color = Color.White
                )
                if (arenaState.stagedDrafts.isNotEmpty()) {
                    Surface(
                        onClick = onOpenSlip,
                        shape = RoundedCornerShape(50),
                        color = KenoGoldButton,
                        modifier = Modifier.testTag("open_staged_slip_chip")
                    ) {
                        Text(
                            text = "${strings.slipLabel} (${arenaState.stagedDrafts.size})",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.Black,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                }
            }

            // Round Lock Banner matching `.round-lock-pill` in docs/styles.css
            val lockBg = if (arenaState.isDrawing) Color(0xFF0A84FF).copy(alpha = 0.14f) else KenoGoldButton.copy(alpha = 0.12f)
            val lockBorder = if (arenaState.isDrawing) Color(0xFF0A84FF).copy(alpha = 0.45f) else KenoGoldButton.copy(alpha = 0.42f)
            val lockText = if (arenaState.isDrawing) Color(0xFF60A5FA) else KenoGoldButton
            Surface(
                shape = RoundedCornerShape(9.dp),
                color = lockBg,
                border = BorderStroke(1.dp, lockBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = lockedRoundText,
                    fontFamily = JetBrainsMonoFamily,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = lockText,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp)
                )
            }

            // Bet Type Dropdown (SYSTEM BET / ALL TO BE DRAWN / ALL NOT TO BE DRAWN)
            Box {
                Surface(
                    onClick = { showBetTypeMenu = true },
                    shape = RoundedCornerShape(10.dp),
                    color = KenoInnerCard,
                    border = BorderStroke(1.dp, Color(0xFF2B303B)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Apps, contentDescription = null, tint = KenoGoldButton, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = arenaState.betType.localizedLabel(strings),
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                color = Color.White
                            )
                        }
                        Icon(Icons.Rounded.ExpandMore, contentDescription = null, tint = Color.White)
                    }
                }
                DropdownMenu(
                    expanded = showBetTypeMenu,
                    onDismissRequest = { showBetTypeMenu = false }
                ) {
                    BetType.entries.forEach { bt ->
                        DropdownMenuItem(
                            text = { Text(bt.localizedLabel(strings)) },
                            onClick = {
                                onBetTypeChange(bt)
                                showBetTypeMenu = false
                            }
                        )
                    }
                }
            }

            // 4 Quick Buttons Row: RANDOM | AUTO (Count) | PERIMETER | CENTER (Matches IMG_0289!)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                QuickActionTile(
                    title = strings.quickRandom,
                    badge = arenaState.randomCount.toString(),
                    onClick = onQuickRandom,
                    modifier = Modifier.weight(1f).testTag("quick_random_button")
                )
                Box(modifier = Modifier.weight(1f)) {
                    QuickActionTile(
                        title = strings.quickCount,
                        badge = arenaState.randomCount.toString(),
                        onClick = { showRandomCountMenu = true },
                        modifier = Modifier.fillMaxWidth().testTag("quick_count_button")
                    )
                    DropdownMenu(
                        expanded = showRandomCountMenu,
                        onDismissRequest = { showRandomCountMenu = false }
                    ) {
                        (1..10).forEach { cnt ->
                            DropdownMenuItem(
                                text = { Text("$cnt ${strings.numbersUnit}") },
                                onClick = {
                                    onRandomCountChange(cnt)
                                    showRandomCountMenu = false
                                }
                            )
                        }
                    }
                }
                QuickActionTile(
                    title = strings.quickPerimeter,
                    icon = Icons.Rounded.GridOn,
                    onClick = onQuickPerimeter,
                    modifier = Modifier.weight(1f).testTag("quick_perimeter_button")
                )
                QuickActionTile(
                    title = strings.quickCenter,
                    icon = Icons.Rounded.AutoAwesome,
                    onClick = onQuickCenter,
                    modifier = Modifier.weight(1f).testTag("quick_center_button")
                )
            }

            // 8 Rows x 10 Columns = 80 Color-Coded Keno Grid + Right Row Circle Selectors!
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                    val isNarrow = maxWidth < 330.dp
                    val cellGap = if (isNarrow) 2.dp else 3.dp
                    val selectorSize = if (isNarrow) 20.dp else 24.dp
                    val cellHeight = if (isNarrow) 30.dp else 34.dp
                    val cellFontSize = if (isNarrow) 10.sp else 12.sp

                    Column(verticalArrangement = Arrangement.spacedBy(if (isNarrow) 3.dp else 4.dp)) {
                        for (rowIdx in 0 until 8) {
                            val isEvenRow = rowIdx % 2 == 0
                            val rowColor = if (isEvenRow) Color(0xFF1F2D3E) else Color(0xFF214656)
                            val rowBorder = if (isEvenRow) {
                                Color(0xFF94B3D6).copy(alpha = 0.24f)
                            } else {
                                Color(0xFF74C0D6).copy(alpha = 0.28f)
                            }
                            val rowDotColor = if (isEvenRow) Color(0xFF4E6E92) else Color(0xFF4A8FA3)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(cellGap),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                for (colIdx in 1..10) {
                                    val number = rowIdx * 10 + colIdx
                                    val isSelected = number in arenaState.selectedNumbers
                                    val isDrawn = number in settledDrawnBalls
                                    val isHit = isSelected && isDrawn

                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(cellHeight)
                                            .clip(RoundedCornerShape(5.dp))
                                            .background(
                                                when {
                                                    isHit -> AppleEmerald
                                                    isSelected -> Color.White
                                                    else -> rowColor
                                                }
                                            )
                                            .border(
                                                width = if (isSelected || isDrawn) 2.dp else 1.dp,
                                                color = when {
                                                    isHit -> KenoGoldButton
                                                    isSelected -> KenoGoldButton
                                                    isDrawn -> Color.White
                                                    else -> rowBorder
                                                },
                                                shape = RoundedCornerShape(5.dp)
                                            )
                                            .clickable { onToggleNumber(number) }
                                            .testTag("keno_cell_$number"),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = number.toString(),
                                            fontFamily = JetBrainsMonoFamily,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = cellFontSize,
                                            maxLines = 1,
                                            softWrap = false,
                                            color = if (isSelected || isHit) Color.Black else Color.White
                                        )
                                    }
                                }

                                // Right-side row circle selector (Matches IMG_0289 / IMG_0296!)
                                Box(
                                    modifier = Modifier
                                        .size(selectorSize)
                                        .clip(CircleShape)
                                        .border(1.5.dp, Color(0xFF434A59), CircleShape)
                                        .clickable { onToggleRow(rowIdx) },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(if (isNarrow) 7.dp else 8.dp)
                                            .clip(CircleShape)
                                            .background(rowDotColor.copy(alpha = 0.92f))
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // CLEAR & CONFIRM GOLD PILL BUTTONS (Matches IMG_0296!)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    onClick = onClear,
                    shape = RoundedCornerShape(50),
                    color = KenoInnerCard,
                    border = BorderStroke(1.dp, Color(0xFF343A46)),
                    modifier = Modifier
                        .weight(1f)
                        .height(46.dp)
                        .testTag("clear_board_button")
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 8.dp)) {
                        Text(strings.clearBtn, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }

                Surface(
                    onClick = onConfirm,
                    shape = RoundedCornerShape(50),
                    color = KenoGoldButton,
                    modifier = Modifier
                        .weight(1f)
                        .height(46.dp)
                        .testTag("confirm_selection_button")
                ) {
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 8.dp)) {
                        Text(
                            text = if (arenaState.oneClickBet) "${strings.betBtn} (${formatIqd(arenaState.stake)})" else "${strings.confirmBtn} (${arenaState.selectedNumbers.size})",
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 12.sp,
                            color = Color.Black,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickActionTile(
    title: String,
    badge: String? = null,
    icon: androidx.compose.ui.graphics.vector.ImageVector? = null,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(8.dp),
        color = KenoInnerCard,
        border = BorderStroke(1.dp, Color(0xFF2B303C)),
        modifier = modifier.height(56.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(4.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (badge != null) {
                Surface(
                    shape = RoundedCornerShape(5.dp),
                    color = Color(0xFF2C323F)
                ) {
                    Text(
                        text = badge,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            } else if (icon != null) {
                Icon(icon, contentDescription = null, tint = Color(0xFF8B94A5), modifier = Modifier.size(20.dp))
            }
            Spacer(Modifier.height(4.dp))
            Text(
                text = title,
                fontSize = 9.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFFD2D8E4),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AdditionalOutcomesSection(
    strings: NovaStrings,
    gameConfig: GameConfig,
    selectedTab: Int,
    onSelectTab: (Int) -> Unit,
    recentRounds: List<KenoRound>,
    modifier: Modifier = Modifier
) {
    val liveTable = remember(gameConfig) { gameConfig.resolvedPayoutTable() }
    val liveAllIn = remember(gameConfig) { gameConfig.resolvedAllInOdds() }
    val liveNoneIn = remember(gameConfig) { gameConfig.resolvedNoneInOdds() }
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = KenoDarkCard,
        border = BorderStroke(1.dp, Color(0xFF252932))
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(modifier = Modifier.fillMaxWidth()) {
                listOf(strings.tabTable, strings.tabOdds, strings.tabStats).forEachIndexed { idx, label ->
                    val active = selectedTab == idx
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clickable { onSelectTab(idx) }
                            .padding(vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = label,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            color = if (active) KenoGoldButton else Color(0xFF8C94A4)
                        )
                        Spacer(Modifier.height(6.dp))
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(0.75f)
                                .height(2.dp)
                                .background(if (active) KenoGoldButton else Color.Transparent)
                        )
                    }
                }
            }

            when (selectedTab) {
                0 -> {
                    Text(
                        text = strings.oddsTableTitle,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                        color = Color.White,
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    )
                    // Column headers 1..10
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Box(modifier = Modifier.width(18.dp))
                        (1..10).forEach { col ->
                            Text(
                                text = col.toString(),
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF9EA6B8),
                                textAlign = TextAlign.Center,
                                maxLines = 1,
                                softWrap = false,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                    // Rows 0..10
                    (0..10).forEach { rowHits ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = rowHits.toString(),
                                fontSize = 9.sp,
                                color = Color(0xFF9EA6B8),
                                maxLines = 1,
                                softWrap = false,
                                modifier = Modifier.width(18.dp),
                                textAlign = TextAlign.End
                            )
                            (1..10).forEach { colPicks ->
                                val mult = liveTable[colPicks]?.get(rowHits)
                                val bg = when {
                                    mult == null -> Color(0xFF171A20)
                                    rowHits % 2 == 1 -> KenoGoldButton
                                    else -> Color(0xFF3E4450)
                                }
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(22.dp)
                                        .clip(RoundedCornerShape(3.dp))
                                        .background(bg),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (mult != null) {
                                        val txt = if (mult >= 100.0 || mult % 1.0 == 0.0) mult.toInt().toString() else mult.toString()
                                        Text(
                                            text = txt,
                                            fontSize = if (txt.length >= 4) 7.sp else 8.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1,
                                            softWrap = false,
                                            color = if (rowHits % 2 == 1) Color.Black else Color.White
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                1 -> {
                    // ODDS: ALL TO BE DRAWN vs ALL NOT TO BE DRAWN (IMG_0297!)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(strings.ballsCol, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF8C94A4), modifier = Modifier.weight(0.8f), textAlign = TextAlign.Center)
                        Text(strings.allDrawnCol, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF8C94A4), modifier = Modifier.weight(1.1f), textAlign = TextAlign.Center)
                        Text(strings.noneDrawnCol, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = Color(0xFF8C94A4), modifier = Modifier.weight(1.1f), textAlign = TextAlign.Center)
                    }
                    HorizontalDivider(color = Color(0xFF262A34))
                    (1..10).forEach { count ->
                        val allIn = liveAllIn[count] ?: 0.0
                        val noneIn = liveNoneIn[count] ?: 0.0
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(count.toString(), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White, modifier = Modifier.weight(0.8f), textAlign = TextAlign.Center)
                            Text(
                                text = if (allIn >= 100) allIn.toInt().toString() else allIn.toString(),
                                fontFamily = JetBrainsMonoFamily,
                                fontSize = 12.sp,
                                color = KenoGoldButton,
                                modifier = Modifier.weight(1.1f),
                                textAlign = TextAlign.Center
                            )
                            Text(
                                text = noneIn.toString(),
                                fontFamily = JetBrainsMonoFamily,
                                fontSize = 12.sp,
                                color = AppleEmerald,
                                modifier = Modifier.weight(1.1f),
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }

                else -> {
                    // STATS: Hot numbers from Firestore rounds
                    val freq = remember(recentRounds) {
                        val map = mutableMapOf<Int, Int>()
                        recentRounds.forEach { r -> r.drawnNumbers.forEach { n -> map[n] = (map[n] ?: 0) + 1 } }
                        map.entries.sortedByDescending { it.value }.take(10)
                    }
                    Text(strings.topHotNumbers, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    if (freq.isEmpty()) {
                        Text(strings.statsEmptyHint, fontSize = 12.sp, color = Color(0xFF8C94A4))
                    } else {
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            freq.forEach { (num, count) ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = KenoInnerCard,
                                    border = BorderStroke(1.dp, KenoGoldButton.copy(alpha = 0.4f))
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        StudioRedWhiteBallBadge(number = num, size = 22.dp)
                                        Spacer(Modifier.width(6.dp))
                                        Text("${count}x", fontFamily = JetBrainsMonoFamily, fontSize = 11.sp, color = KenoGoldButton)
                                    }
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
private fun BottomHistorySection(
    strings: NovaStrings,
    language: AppLanguage,
    selectedTab: Int,
    onSelectTab: (Int) -> Unit,
    tickets: List<KenoTicket>,
    rounds: List<KenoRound>,
    roundDurationSeconds: Long = 180L,
    clockTick: Int = 0,
    onCancelTicket: (KenoTicket) -> Unit = {},
    isGuest: Boolean = false,
    modifier: Modifier = Modifier
) {
    val rulesCopy = remember(language) { rulesCopyFor(language) }
    val dateFmt = remember { SimpleDateFormat("HH:mm", Locale.getDefault()) }
    val tabsToShow = if (isGuest) listOf(1 to strings.tabLastResults) else listOf(
        0 to strings.tabBetHistory,
        1 to strings.tabLastResults,
        2 to strings.tabLastWins
    )
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp),
        shape = RoundedCornerShape(14.dp),
        color = KenoDarkCard,
        border = BorderStroke(1.dp, Color(0xFF262A34))
    ) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth()) {
            tabsToShow.forEach { (idx, label) ->
                val active = selectedTab == idx
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onSelectTab(idx) }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = label,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.sp,
                        color = if (active) KenoGoldButton else Color(0xFF8C94A4)
                    )
                    Spacer(Modifier.height(6.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(0.85f)
                            .height(2.dp)
                            .background(if (active) KenoGoldButton else Color.Transparent)
                    )
                }
            }
        }

        when (selectedTab) {
            0 -> {
                if (tickets.isEmpty()) {
                    Surface(shape = RoundedCornerShape(10.dp), color = KenoInnerCard, modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = strings.noBetsYet,
                            fontSize = 12.sp,
                            color = Color(0xFF8C94A4),
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    tickets.take(10).forEach { ticket ->
                        val isWin = ticket.payout > 0L
                        val isPending = ticket.status == "PENDING"
                        val isCancelled = ticket.status == "CANCELLED"
                        val durSec = roundDurationSeconds.coerceIn(30L, 300L)
                        val secsLeft = remember(ticket.roundNumber, durSec, clockTick) {
                            val endMs = (ticket.roundNumber - 839850L + 1L) * durSec * 1000L
                            ((endMs - System.currentTimeMillis()) / 1000L)
                        }
                        val canCancel = isPending && secsLeft > 5L
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = KenoInnerCard,
                            border = BorderStroke(
                                1.dp,
                                when {
                                    isPending -> KenoGoldButton.copy(alpha = 0.7f)
                                    isCancelled -> Color(0xFF5D6678)
                                    isWin -> AppleEmerald.copy(alpha = 0.7f)
                                    else -> Color(0xFF3E181A)
                                }
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("KENO KN${ticket.roundNumber}", fontSize = 11.sp, color = Color(0xFF9EA6B8))
                                    Text(
                                        text = "${strings.anyOfPrefix} ${ticket.selectedNumbers.size} ${strings.selectedWord}: ${ticket.selectedNumbers.joinToString(", ")}",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = Color.White,
                                        modifier = Modifier.weight(1f).padding(horizontal = 8.dp)
                                    )
                                    Icon(
                                        imageVector = if (isWin) Icons.Rounded.Check else Icons.Rounded.Close,
                                        contentDescription = null,
                                        tint = when {
                                            isPending -> KenoGoldButton
                                            isCancelled -> Color(0xFF9EA6B8)
                                            isWin -> AppleEmerald
                                            else -> AppleCoral
                                        },
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${formatIqd(ticket.stake)} x ${ticket.multiplier}",
                                        fontFamily = JetBrainsMonoFamily,
                                        fontSize = 12.sp,
                                        color = Color.White
                                    )
                                    Text(
                                        text = when {
                                            isPending -> strings.pendingDraw
                                            isCancelled -> "CANCELLED"
                                            else -> "${strings.payoutLabel} ${formatIqd(ticket.payout)}"
                                        },
                                        fontFamily = JetBrainsMonoFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = when {
                                            isPending -> KenoGoldButton
                                            isCancelled -> Color(0xFF9EA6B8)
                                            isWin -> AppleEmerald
                                            else -> AppleCoral
                                        }
                                    )
                                }
                                if (ticket.reductionPercent > 0.0 && ticket.rawPayout > ticket.payout) {
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = KenoGoldButton.copy(alpha = 0.14f),
                                        border = BorderStroke(1.dp, KenoGoldButton.copy(alpha = 0.45f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Text(
                                            text = "${rulesCopy.reducedPayoutPrefix} (-${String.format(Locale.US, "%.2f", ticket.reductionPercent)}%): ${rulesCopy.rawLabel} ${formatIqd(ticket.rawPayout)} → ${rulesCopy.finalLabel} ${formatIqd(ticket.payout)}",
                                            fontFamily = JetBrainsMonoFamily,
                                            fontSize = 10.sp,
                                            color = KenoGoldButton,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                                if (isPending) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.End
                                    ) {
                                        Surface(
                                            onClick = { if (canCancel) onCancelTicket(ticket) },
                                            enabled = canCancel,
                                            shape = RoundedCornerShape(50),
                                            color = if (canCancel) AppleCoral.copy(alpha = 0.16f) else Color(0xFF232732),
                                            border = BorderStroke(
                                                1.dp,
                                                if (canCancel) AppleCoral else Color(0xFF3E4554)
                                            ),
                                            modifier = Modifier
                                                .minimumInteractiveComponentSize()
                                                .testTag("cancel_ticket_btn_${ticket.id}")
                                        ) {
                                            Text(
                                                text = if (canCancel) "Cancel (${secsLeft}s)" else "Locked (5s)",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = if (canCancel) AppleCoral else Color(0xFF8C94A4),
                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                if (rounds.isEmpty()) {
                    Surface(shape = RoundedCornerShape(10.dp), color = KenoInnerCard, modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = strings.waitingRounds,
                            fontSize = 12.sp,
                            color = Color(0xFF8C94A4),
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    rounds.take(6).forEach { round ->
                        val timeStr = round.createdAt?.toDate()?.let { dateFmt.format(it) } ?: strings.liveWord
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = KenoInnerCard,
                            border = BorderStroke(1.dp, Color(0xFF262A34)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("KN${round.roundNumber} • $timeStr", fontSize = 11.sp, color = Color(0xFF9EA6B8))
                                    Text(
                                        text = "${strings.totalLabel} ${round.drawnNumbers.sum()}",
                                        fontFamily = JetBrainsMonoFamily,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 11.sp,
                                        color = KenoGoldButton
                                    )
                                }
                                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    for (r in 0..1) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            for (c in 0..9) {
                                                val b = round.drawnNumbers.getOrNull(r * 10 + c)
                                                Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.Center) {
                                                    if (b != null) StudioRedWhiteBallBadge(number = b, size = 24.dp)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            else -> {
                val wins = tickets.filter { it.payout > 0L }.sortedByDescending { it.payout }.take(6)
                if (wins.isEmpty()) {
                    Surface(shape = RoundedCornerShape(10.dp), color = KenoInnerCard, modifier = Modifier.fillMaxWidth()) {
                        Text(strings.noWinsYet, fontSize = 12.sp, color = Color(0xFF8C94A4), modifier = Modifier.padding(14.dp))
                    }
                } else {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        wins.take(3).forEach { w ->
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = KenoInnerCard,
                                border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.5f)),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(
                                    text = formatIqd(w.payout),
                                    fontFamily = JetBrainsMonoFamily,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp,
                                    color = AppleEmerald,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(10.dp)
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
private fun BetSlipBottomSheetCard(
    strings: NovaStrings,
    language: AppLanguage,
    gameConfig: GameConfig,
    arenaState: ArenaUiState,
    balance: Long,
    existingRoundSets: Int,
    existingRoundStake: Long,
    onAddSelection: () -> Unit,
    onRemoveDraft: (String) -> Unit,
    onToggleOneClick: (Boolean) -> Unit,
    onAdjustStake: (Long) -> Unit,
    onUpdateAllDraftsStake: (Long) -> Unit,
    onPlaceBet: () -> Unit,
    onClose: () -> Unit,
    isGuest: Boolean = false,
    modifier: Modifier = Modifier
) {
    val rulesCopy = remember(language) { rulesCopyFor(language) }
    val nf = remember { NumberFormat.getNumberInstance(Locale.US) }
    val totalStake = arenaState.stagedDrafts.sumOf { it.stake }
    val rawPotentialWin = arenaState.stagedDrafts.sumOf { KenoPayoutEngine.calculatePayout(it.stake, it.maxMultiplier, gameConfig) }
    val potentialWin = rawPotentialWin.coerceAtMost(gameConfig.maxPayoutPerUserPerRound).coerceAtMost(gameConfig.maxPayoutPerRound)
    val remainingSets = (gameConfig.maxBetsPerUserPerRound - existingRoundSets).coerceAtLeast(0)
    val remainingStake = (gameConfig.maxStakePerUserPerRound - existingRoundStake).coerceAtLeast(0L)
    var stakeText by remember(arenaState.stake) { mutableStateOf(nf.format(arenaState.stake)) }

    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
        color = Color(0xFF15181E),
        border = BorderStroke(1.dp, Color(0xFF2D323E))
    ) {
        Column(
            modifier = Modifier
                .padding(16.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("${strings.betSlipTitle} (${arenaState.stagedDrafts.size} ${strings.setsWord})", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp, color = KenoGoldButton)
                IconButton(onClick = onClose, modifier = Modifier.minimumInteractiveComponentSize()) {
                    Icon(Icons.Rounded.Close, contentDescription = strings.closeBtn, tint = Color.White)
                }
            }

            Surface(
                onClick = onAddSelection,
                shape = RoundedCornerShape(10.dp),
                color = KenoInnerCard,
                border = BorderStroke(1.dp, KenoGoldButton.copy(alpha = 0.5f)),
                modifier = Modifier.fillMaxWidth().testTag("slip_add_selection_button")
            ) {
                Box(modifier = Modifier.padding(12.dp), contentAlignment = Alignment.Center) {
                    Text(strings.addSelectionBtn, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = KenoGoldButton)
                }
            }

            arenaState.stagedDrafts.forEach { draft ->
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = Color(0xFF111419),
                    border = BorderStroke(1.dp, AppleEmerald.copy(alpha = 0.55f))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${strings.acceptedOnRound} KN${arenaState.globalRoundNumber}", fontSize = 11.sp, color = KenoGoldButton)
                            Text(
                                text = "${draft.betType.localizedLabel(strings)}: ${draft.selectedNumbers.joinToString(", ")}",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                            val multText = if (draft.maxMultiplier % 1.0 == 0.0) {
                                draft.maxMultiplier.toInt().toString()
                            } else {
                                draft.maxMultiplier.toString()
                            }
                            Text(
                                text = "${formatIqd(draft.stake)} • ${strings.maxShort} x$multText",
                                fontFamily = JetBrainsMonoFamily,
                                fontSize = 11.sp,
                                color = AppleEmerald
                            )
                        }
                        IconButton(onClick = { onRemoveDraft(draft.localId) }) {
                            Icon(Icons.Rounded.Close, contentDescription = strings.closeBtn, tint = AppleCoral)
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(strings.oneClickBet, fontSize = 13.sp, color = Color.White)
                Switch(checked = arenaState.oneClickBet, onCheckedChange = onToggleOneClick)
            }

            // Stake Steppers & IQD Quick Chips (min 1,000 IQD enforced!)
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = Color(0xFF101217),
                border = BorderStroke(1.dp, Color(0xFF282D38))
            ) {
                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            onClick = { onAdjustStake(-1000L) },
                            shape = RoundedCornerShape(8.dp),
                            color = KenoGoldButton,
                            modifier = Modifier.minimumInteractiveComponentSize().size(40.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Rounded.Remove, contentDescription = null, tint = Color.Black)
                            }
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier.weight(1f).padding(horizontal = 8.dp)
                        ) {
                            OutlinedTextField(
                                value = stakeText,
                                onValueChange = { raw ->
                                    val digits = raw.filter { it.isDigit() }
                                    val parsed = digits.toLongOrNull()
                                    if (parsed == null) {
                                        stakeText = ""
                                    } else {
                                        val clamped = parsed.coerceAtMost(gameConfig.maxStake)
                                        stakeText = nf.format(clamped)
                                        if (clamped >= gameConfig.minStake) {
                                            onUpdateAllDraftsStake(clamped)
                                        }
                                    }
                                },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                textStyle = MaterialTheme.typography.titleMedium.copy(
                                    fontFamily = JetBrainsMonoFamily,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 16.sp,
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                ),
                                suffix = { Text("IQD", fontSize = 10.sp, color = KenoGoldButton) },
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedBorderColor = KenoGoldButton,
                                    unfocusedBorderColor = Color(0xFF353C4A),
                                    focusedTextColor = Color.White,
                                    unfocusedTextColor = Color.White
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("slip_stake_numeric_input")
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = rulesCopy.stakeMinMaxRange(formatIqd(gameConfig.minStake), formatIqd(gameConfig.maxStake)),
                                fontSize = 10.sp,
                                color = Color(0xFF8C94A4)
                            )
                        }

                        Surface(
                            onClick = { onAdjustStake(1000L) },
                            shape = RoundedCornerShape(8.dp),
                            color = KenoGoldButton,
                            modifier = Modifier.minimumInteractiveComponentSize().size(40.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Rounded.Add, contentDescription = null, tint = Color.Black)
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(1000L to "1K", 5000L to "5K", 25000L to "25K", 50000L to "50K").forEach { (amt, lbl) ->
                            val isSelected = arenaState.stake == amt
                            Surface(
                                onClick = {
                                    val next = amt.coerceIn(gameConfig.minStake, gameConfig.maxStake)
                                    stakeText = nf.format(next)
                                    onUpdateAllDraftsStake(next)
                                },
                                shape = RoundedCornerShape(8.dp),
                                color = if (isSelected) KenoGoldButton else KenoInnerCard,
                                border = BorderStroke(
                                    1.dp,
                                    if (isSelected) KenoGoldButton else Color.White.copy(alpha = 0.10f)
                                ),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("slip_chip_$lbl")
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(
                                        text = lbl,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (isSelected) Color.Black else Color.White
                                    )
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text("${strings.totalStakeLabel}: ${formatIqd(totalStake)}", fontSize = 11.sp, color = Color(0xFF9EA6B8))
                            Text("${strings.maxWinLabel}: ${formatIqd(potentialWin)}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = AppleEmerald)
                        }
                        Button(
                            onClick = onPlaceBet,
                            enabled = !arenaState.isBusy && arenaState.stagedDrafts.isNotEmpty() && (isGuest || balance >= totalStake),
                            colors = ButtonDefaults.buttonColors(containerColor = KenoGoldButton, contentColor = Color.Black),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.height(48.dp).testTag("place_bet_final_button")
                        ) {
                            Text(
                                text = if (arenaState.isBusy) strings.placingBet else strings.placeBetBtn,
                                fontWeight = FontWeight.ExtraBold
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PromoRedeemDialog(
    strings: NovaStrings = stringsFor(AppLanguage.EN),
    onDismiss: () -> Unit,
    onRedeem: (String, (Boolean, String) -> Unit) -> Unit
) {
    var code by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<String?>(null) }
    var isSuccess by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        title = { Text(strings.promoRedeemTitle) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = strings.promoRedeemCopy,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedTextField(
                    value = code,
                    onValueChange = { if (it.length <= 24) code = it.uppercase() },
                    label = { Text(strings.promoCodeLabel) },
                    placeholder = { Text("KENO5000") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("promo_code_dialog_input")
                )
                if (!feedback.isNullOrBlank()) {
                    Text(
                        text = feedback ?: "",
                        style = MaterialTheme.typography.bodyMedium,
                        color = if (isSuccess) AppleEmerald else AppleCoral
                    )
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !submitting && code.trim().length >= 3,
                onClick = {
                    submitting = true
                    onRedeem(code) { ok, msg ->
                        submitting = false
                        isSuccess = ok
                        feedback = msg
                    }
                },
                modifier = Modifier.testTag("promo_redeem_confirm_button")
            ) {
                Text(if (submitting) strings.checkingLabel else strings.redeemBtn)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(strings.closeBtn) }
        }
    )
}

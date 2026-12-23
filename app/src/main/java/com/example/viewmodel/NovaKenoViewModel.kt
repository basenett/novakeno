package com.example.viewmodel

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.NovaKenoRepository
import com.example.localization.AppLanguage
import com.example.localization.ErrorFallback
import com.example.localization.friendlyErrorMessage
import com.example.localization.friendlyMaintenanceToast
import com.example.model.AdminMember
import com.example.model.AppNotification
import com.example.model.BalanceLog
import com.example.model.BetType
import com.example.model.BetValidationResult
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoRound
import com.example.model.KenoTicket
import com.example.model.LiveTicketLuck
import com.example.model.PaymentMethod
import com.example.model.PromoCode
import com.example.model.RedeemedPromo
import com.example.model.StagedTicketDraft
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.model.TelegramBotConfig
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.WalletRequest
import com.example.model.formatIqd
import com.example.network.TelegramNotifier
import com.google.firebase.Timestamp
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArraySet
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID

data class ArenaUiState(
    val globalRoundNumber: Long = 839859L,
    val drawingRoundNumber: Long? = null,
    val secondsRemaining: Int = 180,
    val selectedNumbers: Set<Int> = setOf(6, 7, 67, 77),
    val randomCount: Int = 5,
    val betType: BetType = BetType.SYSTEM,
    val stake: Long = 1000L,
    val stagedDrafts: List<StagedTicketDraft> = emptyList(),
    val isBetSlipOpen: Boolean = false,
    val oneClickBet: Boolean = false,
    val isDrawing: Boolean = false,
    val revealedBalls: List<Int> = emptyList(),
    val statusBanner: String? = null,
    val isBusy: Boolean = false,
    val optimisticBalance: Long? = null,
    val lastObservedRound: Long? = null,
    val showTermsAcceptModal: Boolean = false,
    val pendingTermsDrafts: List<StagedTicketDraft>? = null
)

@OptIn(ExperimentalCoroutinesApi::class)
class NovaKenoViewModel(
    private val repository: NovaKenoRepository,
    private val currentUserId: String,
    private val userEmail: String,
    private val initialDisplayName: String,
    private val avatarUrl: String?,
    private val pendingSignupName: String? = null,
    private val pendingPromoCode: String? = null,
    private val onConsumeSignupExtras: () -> Unit = {}
) : ViewModel() {

    private val _appLanguage = MutableStateFlow(AppLanguage.EN)

    fun setLanguage(language: AppLanguage) {
        _appLanguage.value = language
    }

    private fun safeError(err: Throwable?, fallback: ErrorFallback = ErrorFallback.GENERIC): String =
        friendlyErrorMessage(err?.message, _appLanguage.value, fallback)

    val userProfileState: StateFlow<UiState<UserProfile?>> =
        repository.observeUserProfile(currentUserId)
            .toUiStateFlow("Failed to load player profile")

    val adminMemberState: StateFlow<AdminMember?> =
        repository.observeAdminMember(currentUserId, userEmail)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(null)
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = if (userEmail.equals(NovaKenoRepository.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)) {
                    AdminMember(id = currentUserId, email = userEmail, adminTier = "pro", disabled = false)
                } else null
            )

    val isProAdmin: StateFlow<Boolean> =
        adminMemberState.map { member ->
            val bootstrapPro = userEmail.equals(NovaKenoRepository.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)
            bootstrapPro || (member != null && !member.disabled && member.adminTier != "normal")
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = userEmail.equals(NovaKenoRepository.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)
        )

    val isNormalAdmin: StateFlow<Boolean> =
        adminMemberState.map { member ->
            val bootstrapPro = userEmail.equals(NovaKenoRepository.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)
            !bootstrapPro && member != null && !member.disabled && member.adminTier == "normal"
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = false
        )

    val normalAdminBalance: StateFlow<Long> =
        adminMemberState.map { member -> (member?.adminBalance ?: 0L).coerceAtLeast(0L) }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = 0L
            )

    val isAdmin: StateFlow<Boolean> =
        combine(isProAdmin, isNormalAdmin) { pro, normal -> pro || normal }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = userEmail.equals(NovaKenoRepository.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)
            )

    val ticketsState: StateFlow<UiState<List<KenoTicket>>> =
        repository.observeUserTickets(currentUserId)
            .toUiStateFlow("Failed to load Keno tickets")

    val userBalanceLogsState: StateFlow<List<BalanceLog>> =
        repository.observeUserBalanceLogs(currentUserId)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = emptyList()
            )

    val userRedeemedPromosState: StateFlow<List<RedeemedPromo>> =
        repository.observeUserRedeemedPromos(currentUserId)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = emptyList()
            )

    val recentRoundsState: StateFlow<UiState<List<KenoRound>>> =
        repository.observeRecentRounds()
            .toUiStateFlow("Failed to load live rounds")

    val gameConfig: StateFlow<GameConfig> =
        repository.observeGameConfig()
            .catch { error ->
                if (error is CancellationException) throw error
                Log.w(TAG, "Using default game config", error)
                emit(GameConfig())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = GameConfig()
            )

    val adminMembersState: StateFlow<UiState<List<AdminMember>>> =
        isProAdmin.flatMapLatest { pro ->
            if (pro) repository.observeAllAdmins().toUiStateFlow("Failed to load normal admins")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val adminUsersState: StateFlow<UiState<List<UserProfile>>> =
        combine(isProAdmin, isNormalAdmin) { pro, normal ->
            when {
                pro -> "pro"
                normal -> "normal"
                else -> "none"
            }
        }.flatMapLatest { tier ->
            when (tier) {
                "pro" -> repository.observeAllUsers().toUiStateFlow("Failed to load users")
                "normal" -> repository.observeUsersCreatedBy(currentUserId).toUiStateFlow("Failed to load users")
                else -> flowOf(UiState.Success(emptyList()))
            }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val adminPromoCodesState: StateFlow<UiState<List<PromoCode>>> =
        isProAdmin.flatMapLatest { pro ->
            if (pro) repository.observePromoCodes().toUiStateFlow("Failed to load promo codes")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val walletRequestsState: StateFlow<UiState<List<WalletRequest>>> =
        repository.observeUserWalletRequests(currentUserId)
            .toUiStateFlow("Failed to load wallet requests")

    val paymentMethodsState: StateFlow<List<PaymentMethod>> =
        repository.observePaymentMethods()
            .catch { error ->
                if (error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = emptyList()
            )

    val adminWalletRequestsState: StateFlow<UiState<List<WalletRequest>>> =
        isProAdmin.flatMapLatest { pro ->
            if (pro) repository.observeAllWalletRequests().toUiStateFlow("Failed to load wallet queue")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val adminBalanceLogsState: StateFlow<UiState<List<BalanceLog>>> =
        combine(isProAdmin, isNormalAdmin) { pro, normal ->
            when {
                pro -> "pro"
                normal -> "normal"
                else -> "none"
            }
        }.flatMapLatest { tier ->
            when (tier) {
                "pro" -> repository.observeBalanceLogs().toUiStateFlow("Failed to load balance logs")
                "normal" -> repository.observeAdminOwnBalanceLogs(currentUserId).toUiStateFlow("Failed to load balance logs")
                else -> flowOf(UiState.Success(emptyList()))
            }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val telegramConfigState: StateFlow<TelegramBotConfig> =
        repository.observeTelegramConfig()
            .catch { error ->
                if (error is CancellationException) throw error
                emit(TelegramBotConfig())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = TelegramBotConfig()
            )

    val userNotificationsState: StateFlow<List<AppNotification>> =
        repository.observeUserNotifications(currentUserId)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = emptyList()
            )

    val adminNotificationsState: StateFlow<UiState<List<AppNotification>>> =
        isProAdmin.flatMapLatest { pro ->
            if (pro) repository.observeAllNotifications().toUiStateFlow("Failed to load sent notifications")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    // --- Customer Support Chat Flows ---

    val userSupportChatState: StateFlow<SupportChat?> =
        repository.observeUserSupportChat(currentUserId)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(null)
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = null
            )

    val userSupportMessagesState: StateFlow<List<SupportMessage>> =
        repository.observeSupportMessages(currentUserId)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(emptyList())
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = emptyList()
            )

    val adminSupportChatsState: StateFlow<UiState<List<SupportChat>>> =
        isProAdmin.flatMapLatest { pro ->
            if (pro) repository.observeAllSupportChats().toUiStateFlow("Failed to load support chats")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    private val _selectedAdminChatId = MutableStateFlow("")
    val selectedAdminChatId: StateFlow<String> = _selectedAdminChatId.asStateFlow()

    val selectedAdminSupportMessagesState: StateFlow<List<SupportMessage>> =
        combine(isProAdmin, _selectedAdminChatId) { pro, chatId ->
            if (pro && chatId.isNotBlank()) chatId else ""
        }.flatMapLatest { chatId ->
            if (chatId.isBlank()) flowOf(emptyList())
            else repository.observeSupportMessages(chatId).catch { error ->
                if (error is CancellationException) throw error
                emit(emptyList())
            }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val _supportAiLoadingState = MutableStateFlow(false)
    val supportAiLoadingState: StateFlow<Boolean> = _supportAiLoadingState.asStateFlow()

    private val _supportErrorState = MutableStateFlow<String?>(null)
    val supportErrorState: StateFlow<String?> = _supportErrorState.asStateFlow()

    private val _arenaState = MutableStateFlow(ArenaUiState())
    val arenaState: StateFlow<ArenaUiState> = _arenaState.asStateFlow()

    /**
     * Live Active Tickets for the active/drawing round, automatically sorted so the luckiest
     * ticket (highest live payout / hit ratio) floats to the top (#1)!
     */
    val activeRoundTicketsSorted: StateFlow<List<LiveTicketLuck>> =
        combine(ticketsState, arenaState, gameConfig) { ticketsUi, arena, cfg ->
            val allTickets = (ticketsUi as? UiState.Success)?.data.orEmpty()
            val targetRound = arena.drawingRoundNumber ?: arena.globalRoundNumber
            val roundTickets = allTickets.filter { it.roundNumber == targetRound }
            val drawnSoFar = arena.revealedBalls
            roundTickets.map { ticket ->
                KenoPayoutEngine.evaluateLiveLuck(
                    ticket = ticket,
                    drawnSoFar = drawnSoFar,
                    boostMultiplier = cfg.happyHourMultiplier
                )
            }.sortedByDescending { it.luckScore }
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    private val roundNumbersCache = ConcurrentHashMap<Long, List<Int>>()
    private val roundFetchInFlight = CopyOnWriteArraySet<Long>()
    private val settledRoundsDone = CopyOnWriteArraySet<Long>()

    init {
        initializeProfile()
        startSynchronizedGlobalClock()
    }

    private fun initializeProfile() {
        viewModelScope.launch {
            val preferredName = pendingSignupName?.takeIf { it.isNotBlank() } ?: initialDisplayName
            val result = repository.ensureUserProfile(
                uid = currentUserId,
                displayName = preferredName,
                email = userEmail,
                avatarUrl = avatarUrl
            )
            result.onSuccess { profile ->
                if (!pendingSignupName.isNullOrBlank() && profile.displayName != pendingSignupName.trim()) {
                    repository.updateDisplayName(currentUserId, pendingSignupName)
                }
                if (!pendingPromoCode.isNullOrBlank()) {
                    val promoRes = repository.redeemPromoCode(currentUserId, profile.balance, pendingPromoCode)
                    promoRes.onSuccess { reward ->
                        setBanner("Welcome bonus! +${formatIqd(reward)} added via $pendingPromoCode")
                    }
                }
                onConsumeSignupExtras()
            }.onFailure { err ->
                setBanner(safeError(err, ErrorFallback.SYNC))
            }
        }
    }

    private suspend fun fetchOrCreateRoundNumbers(roundNum: Long, boost: Double): List<Int>? {
        roundNumbersCache[roundNum]?.let { cached ->
            if (cached.size == 20) return cached
        }
        if (!roundFetchInFlight.add(roundNum)) return null
        return try {
            val res = repository.getOrCreateGlobalRound(roundNum, boost)
            val nums = res.getOrNull()?.drawnNumbers
            if (nums != null && nums.size == 20) {
                roundNumbersCache[roundNum] = nums
                nums
            } else null
        } finally {
            roundFetchInFlight.remove(roundNum)
        }
    }

    /**
     * Continuous global synchronized live Keno clock:
     * - During [0 .. drawWindowMs) of each cycle, streams `currentRound - 1` ball-by-ball in real time.
     * - After `drawWindowMs`, clears S-tube cleanly for betting and settles finished PENDING tickets.
     */
    private fun startSynchronizedGlobalClock() {
        viewModelScope.launch {
            repository.syncServerClock()
            var ticks = 0
            while (true) {
                if (ticks > 0 && ticks % 300 == 0) {
                    launch { repository.syncServerClock() }
                }
                ticks++
                val cfg = gameConfig.value
                val duration = cfg.roundDurationSeconds.coerceIn(60, 300)
                val revealMs = cfg.ballRevealSeconds.coerceIn(1, 10) * 1000L
                val nowMs = repository.getServerNowMs()
                val cycleMs = duration * 1000L
                val roundNum = (nowMs / cycleMs) + 839850L
                val elapsedMs = nowMs % cycleMs
                val remaining = (duration - (elapsedMs / 1000L).toInt()).coerceAtLeast(1)

                val prevRound = _arenaState.value.lastObservedRound
                val roundChanged = prevRound != null && prevRound != roundNum
                if (roundChanged) {
                    _arenaState.value = _arenaState.value.copy(
                        selectedNumbers = emptySet(),
                        stake = cfg.minStake,
                        lastObservedRound = roundNum
                    )
                } else if (prevRound == null) {
                    _arenaState.value = _arenaState.value.copy(lastObservedRound = roundNum)
                }

                // 20 balls x ballRevealSeconds (default 3s = 60s draw window inside 180s cycle)
                val drawWindowMs = minOf(20L * revealMs, maxOf(20_000L, (duration - 4L) * 1000L))
                val ballIntervalMs = (drawWindowMs / 20L).coerceAtLeast(1000L)
                val justClosedRound = roundNum - 1L
                val autoDrawActive = cfg.autoDrawEnabled && !cfg.maintenanceMode

                if (autoDrawActive && elapsedMs < drawWindowMs) {
                    val rawTarget = ((elapsedMs / ballIntervalMs).toInt() + 1).coerceIn(1, 20)
                    val prevDrawRound = _arenaState.value.drawingRoundNumber
                    val prevBallCount = _arenaState.value.revealedBalls.size
                    val targetBallCount = when {
                        prevDrawRound != justClosedRound && elapsedMs < ballIntervalMs * 2.5 -> 1
                        prevDrawRound == justClosedRound && rawTarget > prevBallCount + 1 -> prevBallCount + 1
                        else -> rawTarget
                    }
                    val nums = fetchOrCreateRoundNumbers(justClosedRound, cfg.happyHourMultiplier)
                    if (nums != null && nums.size == 20) {
                        _arenaState.value = _arenaState.value.copy(
                            globalRoundNumber = roundNum,
                            secondsRemaining = remaining,
                            isDrawing = true,
                            drawingRoundNumber = justClosedRound,
                            revealedBalls = nums.take(targetBallCount)
                        )
                    } else {
                        _arenaState.value = _arenaState.value.copy(
                            globalRoundNumber = roundNum,
                            secondsRemaining = remaining
                        )
                    }
                } else {
                    if (autoDrawActive && !roundFetchInFlight.contains(justClosedRound) && !roundNumbersCache.containsKey(justClosedRound)) {
                        viewModelScope.launch {
                            fetchOrCreateRoundNumbers(justClosedRound, cfg.happyHourMultiplier)
                        }
                    }
                    _arenaState.value = _arenaState.value.copy(
                        globalRoundNumber = roundNum,
                        secondsRemaining = remaining,
                        isDrawing = false,
                        drawingRoundNumber = null,
                        revealedBalls = emptyList()
                    )
                }

                // Auto-settle any PENDING tickets whose draw window finished
                val profile = (userProfileState.value as? UiState.Success)?.data
                val tickets = (ticketsState.value as? UiState.Success)?.data.orEmpty()
                if (profile != null && tickets.isNotEmpty()) {
                    val finishedPendingRounds = tickets
                        .filter { t ->
                            t.status == "PENDING" &&
                                (t.roundNumber < justClosedRound || (t.roundNumber == justClosedRound && elapsedMs >= drawWindowMs))
                        }
                        .map { it.roundNumber }
                        .distinct()

                    for (rNum in finishedPendingRounds) {
                        if (settledRoundsDone.contains(rNum)) continue
                        val balls = fetchOrCreateRoundNumbers(rNum, cfg.happyHourMultiplier)
                        if (balls != null && balls.size == 20) {
                            settledRoundsDone.add(rNum)
                            val settleRes = repository.settlePendingTicketsForRound(
                                uid = currentUserId,
                                currentProfile = profile,
                                roundNumber = rNum,
                                drawnNumbers = balls,
                                boostMultiplier = cfg.happyHourMultiplier,
                                config = cfg
                            )
                            settleRes.onSuccess { totalWon ->
                                if (totalWon > 0L) {
                                    _arenaState.value = _arenaState.value.copy(
                                        statusBanner = "Round KN$rNum Won ${formatIqd(totalWon)}!"
                                    )
                                }
                            }.onFailure {
                                settledRoundsDone.remove(rNum)
                            }
                        }
                    }
                }

                delay(1000L)
            }
        }
    }

    // --- GRID & MULTI-SET BET SLIP ACTIONS ---

    fun toggleNumber(number: Int) {
        if (number !in 1..80) return
        val current = _arenaState.value.selectedNumbers
        val updated = if (number in current) {
            current - number
        } else {
            if (current.size >= 10) {
                setBanner("Maximum 10 numbers per set")
                return
            }
            current + number
        }
        _arenaState.value = _arenaState.value.copy(selectedNumbers = updated, statusBanner = null)
    }

    fun toggleRowNumbers(rowIndex: Int) {
        val start = rowIndex * 10 + 1
        val rowNums = (start..(start + 9)).toList()
        val current = _arenaState.value.selectedNumbers
        val allInRow = rowNums.all { it in current }
        val updated = if (allInRow) {
            current - rowNums.toSet()
        } else {
            val spaceLeft = (10 - current.size).coerceAtLeast(0)
            current + rowNums.filter { it !in current }.take(spaceLeft)
        }
        _arenaState.value = _arenaState.value.copy(selectedNumbers = updated)
    }

    fun setRandomCount(count: Int) {
        val clamped = count.coerceIn(1, 10)
        _arenaState.value = _arenaState.value.copy(randomCount = clamped)
    }

    fun quickPickRandom() {
        val picks = KenoPayoutEngine.quickPick(_arenaState.value.randomCount).toSet()
        _arenaState.value = _arenaState.value.copy(selectedNumbers = picks, statusBanner = null)
    }

    fun quickPickPerimeter() {
        val picks = KenoPayoutEngine.perimeterPick(_arenaState.value.randomCount).toSet()
        _arenaState.value = _arenaState.value.copy(selectedNumbers = picks, statusBanner = null)
    }

    fun quickPickCenter() {
        val picks = KenoPayoutEngine.centerPick(_arenaState.value.randomCount).toSet()
        _arenaState.value = _arenaState.value.copy(selectedNumbers = picks, statusBanner = null)
    }

    fun clearSelection() {
        _arenaState.value = _arenaState.value.copy(selectedNumbers = emptySet(), statusBanner = null)
    }

    fun setBetType(betType: BetType) {
        _arenaState.value = _arenaState.value.copy(betType = betType)
    }

    fun adjustStake(delta: Long) {
        val cfg = gameConfig.value
        val bal = (userProfileState.value as? UiState.Success)?.data?.balance ?: cfg.maxStake
        val upper = if (bal >= cfg.minStake) minOf(cfg.maxStake, bal) else cfg.maxStake
        val next = (_arenaState.value.stake + delta).coerceIn(cfg.minStake, upper)
        val updated = _arenaState.value.stagedDrafts.map { it.copy(stake = next) }
        _arenaState.value = _arenaState.value.copy(stake = next, stagedDrafts = updated)
    }

    fun setStakeExact(amount: Long) {
        val cfg = gameConfig.value
        val clamped = amount.coerceIn(cfg.minStake, cfg.maxStake)
        val updated = _arenaState.value.stagedDrafts.map { it.copy(stake = clamped) }
        _arenaState.value = _arenaState.value.copy(stake = clamped, stagedDrafts = updated)
    }

    fun toggleOneClickBet(enabled: Boolean) {
        _arenaState.value = _arenaState.value.copy(oneClickBet = enabled)
    }

    fun confirmSelectionIntoSlip() {
        val state = _arenaState.value
        val picks = state.selectedNumbers.sorted()
        if (picks.isEmpty()) {
            setBanner("Select 1 to 10 numbers first")
            return
        }
        val cfg = gameConfig.value
        val maxMult = KenoPayoutEngine.maxMultiplierFor(picks.size, state.betType, cfg.happyHourMultiplier, cfg)
        val draft = StagedTicketDraft(
            localId = UUID.randomUUID().toString(),
            selectedNumbers = picks,
            betType = state.betType,
            stake = state.stake.coerceIn(cfg.minStake, cfg.maxStake),
            maxMultiplier = maxMult
        )

        if (state.oneClickBet) {
            placeSpecificDrafts(listOf(draft))
            return
        }

        _arenaState.value = state.copy(
            stagedDrafts = state.stagedDrafts + draft,
            isBetSlipOpen = true,
            statusBanner = null
        )
    }

    fun addAnotherRandomSetToSlip() {
        val state = _arenaState.value
        val cfg = gameConfig.value
        val picks = KenoPayoutEngine.quickPick(state.randomCount)
        val maxMult = KenoPayoutEngine.maxMultiplierFor(picks.size, state.betType, cfg.happyHourMultiplier, cfg)
        val draft = StagedTicketDraft(
            localId = UUID.randomUUID().toString(),
            selectedNumbers = picks,
            betType = state.betType,
            stake = state.stake.coerceIn(cfg.minStake, cfg.maxStake),
            maxMultiplier = maxMult
        )
        _arenaState.value = state.copy(
            stagedDrafts = state.stagedDrafts + draft,
            selectedNumbers = picks.toSet(),
            isBetSlipOpen = true
        )
    }

    fun removeStagedDraft(localId: String) {
        val next = _arenaState.value.stagedDrafts.filterNot { it.localId == localId }
        _arenaState.value = _arenaState.value.copy(
            stagedDrafts = next,
            isBetSlipOpen = next.isNotEmpty()
        )
    }

    fun closeBetSlip() {
        _arenaState.value = _arenaState.value.copy(isBetSlipOpen = false)
    }

    fun openBetSlip() {
        _arenaState.value = _arenaState.value.copy(isBetSlipOpen = true)
    }

    fun updateStagedDraftsStake(newStake: Long) {
        val cfg = gameConfig.value
        val clamped = newStake.coerceIn(cfg.minStake, cfg.maxStake)
        val updated = _arenaState.value.stagedDrafts.map { it.copy(stake = clamped) }
        _arenaState.value = _arenaState.value.copy(stake = clamped, stagedDrafts = updated)
    }

    fun dismissTermsAcceptModal() {
        _arenaState.value = _arenaState.value.copy(showTermsAcceptModal = false, pendingTermsDrafts = null)
    }

    fun acceptTermsAndContinue(onError: (String) -> Unit = {}) {
        viewModelScope.launch {
            val res = repository.saveTermsAccepted(currentUserId)
            res.onSuccess {
                val pending = _arenaState.value.pendingTermsDrafts
                _arenaState.value = _arenaState.value.copy(showTermsAcceptModal = false, pendingTermsDrafts = null)
                if (!pending.isNullOrEmpty()) {
                    placeSpecificDrafts(pending, skipTermsCheck = true)
                }
            }.onFailure { err ->
                onError(safeError(err, ErrorFallback.SAVE))
            }
        }
    }

    fun placeAllStagedBets() {
        val drafts = _arenaState.value.stagedDrafts
        if (drafts.isEmpty()) {
            setBanner("Add at least 1 set to your Bet Slip")
            return
        }
        placeSpecificDrafts(drafts)
    }

    private fun placeSpecificDrafts(drafts: List<StagedTicketDraft>, skipTermsCheck: Boolean = false) {
        val profile = (userProfileState.value as? UiState.Success)?.data ?: run {
            setBanner("Loading player profile…")
            return
        }
        val cfg = gameConfig.value
        if (cfg.maintenanceMode) {
            setBanner("Studio is in Maintenance Mode")
            return
        }
        val state = _arenaState.value
        if (state.isBusy) return

        val existingTickets = (ticketsState.value as? UiState.Success)?.data.orEmpty()
            .filter { it.roundNumber == state.globalRoundNumber && it.status != "CANCELLED" }
        val existingCount = existingTickets.size
        val existingStake = existingTickets.sumOf { it.stake }
        val check = KenoPayoutEngine.validateBetPlacement(
            config = cfg,
            drafts = drafts,
            existingRoundBetsCount = existingCount,
            existingRoundStake = existingStake,
            balance = profile.balance
        )
        if (check is BetValidationResult.Invalid) {
            val msg = when (check.code) {
                "MIN_STAKE" -> "Minimum stake per slip is ${formatIqd(cfg.minStake)}."
                "MAX_STAKE" -> "Maximum stake per slip is ${formatIqd(cfg.maxStake)}."
                "MAX_SETS_PER_ROUND" -> "Sorry, you cannot buy more than ${cfg.maxBetsPerUserPerRound} sets."
                "MAX_STAKE_PER_ROUND" -> "Round limit (${formatIqd(cfg.maxStakePerUserPerRound)}) exceeded. You can still bet ${formatIqd(check.remainingStake)} or ${check.remainingSets} more sets."
                "INSUFFICIENT_BALANCE" -> "Insufficient balance (Need ${formatIqd(check.required)}). You can still bet ${formatIqd(check.remainingStake)} or ${check.remainingSets} more sets."
                else -> "Invalid bet selection."
            }
            setBanner(msg)
            return
        }

        val totalStake = (check as BetValidationResult.Valid).totalStake
        val optimisticNext = (profile.balance - totalStake).coerceAtLeast(0L)

        viewModelScope.launch {
            _arenaState.value = _arenaState.value.copy(
                isBusy = true,
                statusBanner = null,
                optimisticBalance = optimisticNext
            )
            val res = repository.placeMultiTicketsForRound(
                uid = currentUserId,
                currentProfile = profile,
                roundNumber = state.globalRoundNumber,
                drafts = drafts,
                config = cfg
            )
            res.onSuccess { count ->
                // Clear board picks, highlights, counter & typed stake after confirmed purchase
                _arenaState.value = _arenaState.value.copy(
                    isBusy = false,
                    stagedDrafts = emptyList(),
                    selectedNumbers = emptySet(),
                    stake = cfg.minStake,
                    isBetSlipOpen = false,
                    optimisticBalance = null,
                    statusBanner = "$count set(s) locked for Round KN${state.globalRoundNumber}!"
                )
            }.onFailure { err ->
                // Roll back optimistic balance; keep user picks intact!
                _arenaState.value = _arenaState.value.copy(
                    isBusy = false,
                    optimisticBalance = null,
                    statusBanner = safeError(err, ErrorFallback.BET)
                )
            }
        }
    }

    fun dismissBanner() {
        _arenaState.value = _arenaState.value.copy(statusBanner = null)
    }

    fun redeemPromo(code: String, onResult: (Boolean, String) -> Unit) {
        val profile = (userProfileState.value as? UiState.Success)?.data ?: run {
            onResult(false, "Profile still loading")
            return
        }
        viewModelScope.launch {
            val res = repository.redeemPromoCode(currentUserId, profile.balance, code)
            res.onSuccess { reward ->
                val msg = "+${formatIqd(reward)} credited!"
                setBanner(msg)
                onResult(true, msg)
            }.onFailure { err ->
                val msg = safeError(err, ErrorFallback.ACTION)
                setBanner(msg)
                onResult(false, msg)
            }
        }
    }

    fun updateProfileName(name: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.updateDisplayName(currentUserId, name)
                .onSuccess { onResult(true, "Display name updated") }
                .onFailure { onResult(false, safeError(it, ErrorFallback.SAVE)) }
        }
    }

    fun saveDateOfBirth(dobIso: String, onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            repository.saveDateOfBirth(currentUserId, dobIso)
                .onSuccess { onResult(true, null) }
                .onFailure { onResult(false, safeError(it, ErrorFallback.SAVE)) }
        }
    }

    fun rebetLastRound(drafts: List<StagedTicketDraft>) {
        if (drafts.isEmpty()) return
        placeSpecificDrafts(drafts, skipTermsCheck = true)
    }

    // --- Admin Actions ---

    fun saveAdminConfig(
        durationSeconds: Int,
        happyHourMultiplier: Double,
        autoDrawEnabled: Boolean,
        bannerText: String,
        maintenanceMode: Boolean,
        onResult: (Boolean, String) -> Unit
    ) {
        saveAdminFullConfig(
            gameConfig.value.copy(
                roundDurationSeconds = durationSeconds,
                happyHourMultiplier = happyHourMultiplier,
                autoDrawEnabled = autoDrawEnabled,
                proModeBannerText = bannerText,
                maintenanceMode = maintenanceMode
            ),
            onResult
        )
    }

    fun saveAdminFullConfig(config: GameConfig, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.saveGameConfig(
                roundDurationSeconds = config.roundDurationSeconds,
                happyHourMultiplier = config.happyHourMultiplier,
                autoDrawEnabled = config.autoDrawEnabled,
                proModeBannerText = config.proModeBannerText,
                maintenanceMode = config.maintenanceMode,
                extraConfig = config
            ).onSuccess {
                onResult(true, "Live Pro settings saved")
            }.onFailure {
                onResult(false, safeError(it, ErrorFallback.SAVE))
            }
        }
    }

    fun saveMaintenanceMode(
        maintenanceMode: Boolean,
        depositMaintenance: Boolean,
        withdrawMaintenance: Boolean,
        maintenanceNote: String,
        onResult: (Boolean, String) -> Unit = { _, _ -> }
    ) {
        if (!isProAdmin.value) {
            onResult(false, "Pro Admin only")
            return
        }
        viewModelScope.launch {
            repository.saveMaintenanceMode(
                current = gameConfig.value,
                maintenanceMode = maintenanceMode,
                depositMaintenance = depositMaintenance,
                withdrawMaintenance = withdrawMaintenance,
                maintenanceNote = maintenanceNote
            ).onSuccess {
                val anyOn = maintenanceMode || depositMaintenance || withdrawMaintenance
                onResult(
                    true,
                    if (anyOn) friendlyMaintenanceToast("saved_on", _appLanguage.value)
                    else friendlyMaintenanceToast("saved_off", _appLanguage.value)
                )
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.SAVE))
            }
        }
    }

    fun triggerInstantAdminDraw(onResult: (Boolean, String) -> Unit) {
        val targetRound = _arenaState.value.globalRoundNumber
        val cfg = gameConfig.value
        viewModelScope.launch {
            val balls = fetchOrCreateRoundNumbers(targetRound, cfg.happyHourMultiplier)
            if (balls != null) {
                onResult(true, "Round KN$targetRound pre-generated (${balls.size} balls) for live stream!")
            } else {
                onResult(false, "Unable to sync round KN$targetRound")
            }
        }
    }

    fun submitDepositRequest(
        methodId: String?,
        methodName: String,
        amount: Long,
        accountNumber: String,
        note: String,
        proofDataUrl: String? = null,
        onResult: (Boolean, String) -> Unit
    ) {
        val cfg = gameConfig.value
        if ((cfg.maintenanceMode || cfg.depositMaintenance) && !isProAdmin.value) {
            onResult(false, friendlyMaintenanceToast("deposit_locked", _appLanguage.value))
            return
        }
        val profile = (userProfileState.value as? UiState.Success)?.data ?: run {
            onResult(false, "Profile still syncing")
            return
        }
        viewModelScope.launch {
            repository.submitDepositRequest(
                uid = currentUserId,
                profile = profile,
                methodId = methodId,
                methodName = methodName,
                amount = amount,
                accountNumber = accountNumber,
                note = note,
                proofDataUrl = proofDataUrl
            ).onSuccess {
                onResult(true, "Deposit request (${formatIqd(amount)}) submitted!")
                dispatchTelegramWalletNotification(
                    type = "DEPOSIT",
                    amount = amount,
                    method = methodName,
                    userName = profile.displayName,
                    userEmail = profile.email,
                    accountNumber = accountNumber,
                    note = note,
                    proofDataUrl = proofDataUrl
                )
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.DEPOSIT))
            }
        }
    }

    fun submitWithdrawRequest(
        methodId: String?,
        methodName: String,
        amount: Long,
        accountNumber: String,
        note: String,
        proofDataUrl: String? = null,
        onResult: (Boolean, String) -> Unit
    ) {
        val cfg = gameConfig.value
        if ((cfg.maintenanceMode || cfg.withdrawMaintenance) && !isProAdmin.value) {
            onResult(false, friendlyMaintenanceToast("withdraw_locked", _appLanguage.value))
            return
        }
        val profile = (userProfileState.value as? UiState.Success)?.data ?: run {
            onResult(false, "Profile still syncing")
            return
        }
        viewModelScope.launch {
            repository.submitWithdrawRequest(
                uid = currentUserId,
                profile = profile,
                methodId = methodId,
                methodName = methodName,
                amount = amount,
                accountNumber = accountNumber,
                note = note,
                proofDataUrl = proofDataUrl
            ).onSuccess {
                onResult(true, "Withdrawal (${formatIqd(amount)}) sent! Reserved & pending approval.")
                dispatchTelegramWalletNotification(
                    type = "WITHDRAW",
                    amount = amount,
                    method = methodName,
                    userName = profile.displayName,
                    userEmail = profile.email,
                    accountNumber = accountNumber,
                    note = note,
                    proofDataUrl = proofDataUrl
                )
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.WITHDRAW))
            }
        }
    }

    private fun dispatchTelegramWalletNotification(
        type: String,
        amount: Long,
        method: String,
        userName: String,
        userEmail: String,
        accountNumber: String,
        note: String,
        proofDataUrl: String? = null
    ) {
        val cfg = telegramConfigState.value
        if (!cfg.enabled || cfg.botToken.isBlank() || cfg.chatId.isBlank()) return
        val isDeposit = type.equals("DEPOSIT", ignoreCase = true)
        if (isDeposit && !cfg.notifyDeposit) return
        if (!isDeposit && !cfg.notifyWithdraw) return

        val msg = TelegramNotifier.formatWalletAlert(
            type = type,
            amount = amount,
            method = method,
            userName = userName,
            userEmail = userEmail,
            accountNumber = accountNumber,
            note = note
        )
        viewModelScope.launch {
            if (!proofDataUrl.isNullOrBlank()) {
                val photoRes = TelegramNotifier.sendPhoto(cfg.botToken, cfg.chatId, msg, proofDataUrl)
                if (photoRes.isSuccess) return@launch
                Log.w(TAG, "Telegram sendPhoto failed, falling back to sendMessage: ${photoRes.exceptionOrNull()?.message}")
            }
            TelegramNotifier.sendMessage(cfg.botToken, cfg.chatId, msg)
                .onFailure { err -> Log.w(TAG, "Telegram alert failed: ${err.message}") }
        }
    }

    fun resolveWalletRequest(
        requestId: String,
        nextStatus: String,
        adminNote: String = "",
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.adminResolveWalletRequest(requestId, nextStatus, adminNote)
                .onSuccess { onResult(true, "Wallet request $nextStatus") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.ACTION)) }
        }
    }

    fun savePaymentMethod(
        existingId: String?,
        name: String,
        accountHolderName: String,
        accountNumber: String,
        notes: String?,
        depositEnabled: Boolean,
        withdrawEnabled: Boolean,
        existingCreatedAt: Timestamp?,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.savePaymentMethod(
                existingId = existingId,
                name = name,
                accountHolderName = accountHolderName,
                accountNumber = accountNumber,
                notes = notes,
                depositEnabled = depositEnabled,
                withdrawEnabled = withdrawEnabled,
                existingCreatedAt = existingCreatedAt
            ).onSuccess {
                onResult(true, if (existingId.isNullOrBlank()) "Payment method added!" else "Payment method updated!")
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.SAVE))
            }
        }
    }

    fun deletePaymentMethod(methodId: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.deletePaymentMethod(methodId)
                .onSuccess { onResult(true, "Payment method deleted") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.ACTION)) }
        }
    }

    fun saveTelegramConfig(
        enabled: Boolean,
        botToken: String,
        chatId: String,
        notifyDeposit: Boolean,
        notifyWithdraw: Boolean,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.saveTelegramConfig(enabled, botToken, chatId, notifyDeposit, notifyWithdraw)
                .onSuccess { onResult(true, "Telegram bot settings saved!") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.SAVE)) }
        }
    }

    fun testTelegramAlert(
        botToken: String,
        chatId: String,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            val text = "✅ NovaKeno Telegram Bot Connected!\nDeposit & Withdraw alerts are active."
            TelegramNotifier.sendMessage(botToken, chatId, text)
                .onSuccess { onResult(true, "Test message sent to your Telegram bot!") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.TELEGRAM)) }
        }
    }

    fun createPromoCode(code: String, reward: Long, maxUses: Long, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.createPromoCode(code, reward, maxUses)
                .onSuccess { onResult(true, "Promo code published") }
                .onFailure { onResult(false, safeError(it, ErrorFallback.ACTION)) }
        }
    }

    fun togglePromoCode(codeId: String, active: Boolean) {
        viewModelScope.launch {
            repository.togglePromoCode(codeId, active)
                .onFailure { setBanner(safeError(it, ErrorFallback.SAVE)) }
        }
    }

    fun deletePromoCode(codeId: String) {
        viewModelScope.launch {
            repository.deletePromoCode(codeId)
                .onFailure { setBanner(safeError(it, ErrorFallback.ACTION)) }
        }
    }

    fun grantCoinsToUser(targetUid: String, currentBalance: Long, delta: Long) {
        viewModelScope.launch {
            repository.adminAdjustUserBalance(targetUid, currentBalance + delta)
                .onFailure { setBanner(safeError(it, ErrorFallback.ACTION)) }
        }
    }

    fun adjustUserBalanceDelta(
        targetUid: String,
        delta: Long,
        note: String,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            val enforceLimit = isNormalAdmin.value && !isProAdmin.value
            repository.adminAdjustUserBalanceDelta(
                targetUid = targetUid,
                delta = delta,
                note = note,
                enforceNormalAdminLimit = enforceLimit
            )
                .onSuccess { newBal -> onResult(true, "Balance updated: ${formatIqd(newBal)}") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.ACTION)) }
        }
    }

    fun adjustNormalAdminLimit(
        targetAdminUid: String,
        mode: String,
        amount: Long,
        note: String,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.adjustNormalAdminLimit(targetAdminUid, mode, amount, note)
                .onSuccess { nextLimit -> onResult(true, "Limit updated: ${formatIqd(nextLimit)}") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.SAVE)) }
        }
    }

    fun toggleNormalAdminDisabled(
        targetAdminUid: String,
        disabled: Boolean,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.toggleNormalAdminDisabled(targetAdminUid, disabled)
                .onSuccess { onResult(true, if (disabled) "Admin disabled" else "Admin enabled") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.SAVE)) }
        }
    }

    fun removeNormalAdmin(targetAdminUid: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.removeNormalAdmin(targetAdminUid)
                .onSuccess { onResult(true, "Normal admin removed") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.ACTION)) }
        }
    }

    fun toggleUserSuspension(targetUid: String, currentStatus: String) {
        val next = if (currentStatus == "active") "suspended" else "active"
        viewModelScope.launch {
            repository.adminSetUserStatus(targetUid, next)
                .onFailure { setBanner(safeError(it, ErrorFallback.SAVE)) }
        }
    }

    fun sendCustomNotification(
        targetType: String,
        targetUid: String,
        targetName: String,
        category: String,
        title: String,
        body: String,
        badgeText: String?,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.sendCustomNotification(
                targetType = targetType,
                targetUid = targetUid,
                targetName = targetName,
                category = category,
                title = title,
                body = body,
                badgeText = badgeText
            ).onSuccess {
                onResult(true, "Notification sent successfully!")
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.ACTION))
            }
        }
    }

    fun deleteNotification(notifId: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.deleteNotification(notifId)
                .onSuccess { onResult(true, "Notification deleted") }
                .onFailure { err -> onResult(false, safeError(err, ErrorFallback.ACTION)) }
        }
    }

    // --- Customer Support Actions (Player AI + Live Escalation + Admin Desk) ---

    fun clearSupportError() {
        _supportErrorState.value = null
    }

    fun markUserSupportRead() {
        viewModelScope.launch {
            repository.markSupportReadForUser(currentUserId)
        }
    }

    fun sendSupportMessage(
        text: String,
        liveConnectedMessage: String,
        visibleHistory: List<SupportMessage>? = null
    ) {
        val cleanText = text.trim()
        if (cleanText.isEmpty()) return
        val profile = (userProfileState.value as? UiState.Success)?.data
        val userName = profile?.displayName?.ifBlank { initialDisplayName } ?: initialDisplayName
        val userEmailVal = profile?.email?.ifBlank { userEmail } ?: userEmail
        val userAvatar = profile?.avatarUrl ?: avatarUrl
        val currentChat = userSupportChatState.value
        val wasNewOrClosed = currentChat == null || currentChat.status == "CLOSED"

        _supportErrorState.value = null
        viewModelScope.launch {
            val sendRes = repository.sendUserSupportMessage(
                chatId = currentUserId,
                userName = userName,
                userEmail = userEmailVal,
                avatarUrl = userAvatar,
                text = cleanText,
                wasClosed = wasNewOrClosed,
                wasLive = true
            )
            sendRes.onSuccess {
                if (wasNewOrClosed) {
                    dispatchTelegramSupportAlert(
                        userName = userName,
                        userEmailVal = userEmailVal,
                        userId = currentUserId,
                        messageText = cleanText
                    )
                }
            }.onFailure { err ->
                _supportErrorState.value = safeError(err, ErrorFallback.SUPPORT)
            }
        }
    }

    fun cancelPendingTicket(
        ticket: com.example.model.KenoTicket,
        onResult: (Boolean, String) -> Unit = { _, _ -> }
    ) {
        viewModelScope.launch {
            val dur = gameConfig.value.roundDurationSeconds.coerceIn(30, 300)
            repository.cancelPendingTicket(currentUserId, ticket.id, dur)
                .onSuccess { refunded ->
                    val msg = "Ticket cancelled & ${formatIqd(refunded)} refunded!"
                    setBanner(msg)
                    onResult(true, msg)
                }
                .onFailure { err ->
                    val msg = safeError(err, ErrorFallback.ACTION)
                    setBanner(msg)
                    onResult(false, msg)
                }
        }
    }

    fun syncNotifsReadAtMs(readAtMs: Long) {
        viewModelScope.launch {
            repository.updateNotifsReadAtMs(currentUserId, readAtMs)
        }
    }

    fun requestLiveSupportAgent(reasonMessage: String, liveConnectedMessage: String) {
        val profile = (userProfileState.value as? UiState.Success)?.data
        val userName = profile?.displayName?.ifBlank { initialDisplayName } ?: initialDisplayName
        val userEmailVal = profile?.email?.ifBlank { userEmail } ?: userEmail
        val userAvatar = profile?.avatarUrl ?: avatarUrl
        _supportErrorState.value = null

        viewModelScope.launch {
            escalateSupportInternal(
                userName = userName,
                userEmailVal = userEmailVal,
                userAvatar = userAvatar,
                reasonMessage = reasonMessage,
                liveConnectedMessage = liveConnectedMessage
            )
        }
    }

    private suspend fun escalateSupportInternal(
        userName: String,
        userEmailVal: String,
        userAvatar: String?,
        reasonMessage: String,
        liveConnectedMessage: String
    ) {
        val res = repository.escalateSupportChatToLive(
            chatId = currentUserId,
            userName = userName,
            userEmail = userEmailVal,
            avatarUrl = userAvatar,
            connectedSystemMessage = liveConnectedMessage
        )
        res.onSuccess { transitioned ->
            if (transitioned) {
                dispatchTelegramSupportAlert(
                    userName = userName,
                    userEmailVal = userEmailVal,
                    userId = currentUserId,
                    messageText = reasonMessage
                )
            }
        }.onFailure { err ->
            _supportErrorState.value = safeError(err, ErrorFallback.SUPPORT)
        }
    }

    private fun dispatchTelegramSupportAlert(
        userName: String,
        userEmailVal: String,
        userId: String,
        messageText: String
    ) {
        val cfg = telegramConfigState.value
        if (!cfg.enabled || cfg.botToken.isBlank() || cfg.chatId.isBlank()) return
        val timeText = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
        val alert = buildList {
            add("🎧 NEW LIVE SUPPORT CHAT")
            add("Platform: Android App")
            add("Player: ${userName.ifBlank { "Nova Player" }}")
            if (userEmailVal.isNotBlank()) add("Email: $userEmailVal")
            add("UID: $userId")
            if (messageText.isNotBlank()) add("Message: ${messageText.take(400)}")
            add("Time: $timeText")
        }.joinToString("\n")
        viewModelScope.launch {
            TelegramNotifier.sendMessage(cfg.botToken, cfg.chatId, alert)
                .onFailure { err -> Log.w(TAG, "Telegram support alert failed: ${err.message}") }
        }
    }

    fun selectAdminSupportChat(chatId: String) {
        _selectedAdminChatId.value = chatId
        if (chatId.isNotBlank()) {
            viewModelScope.launch {
                repository.markSupportReadForAdmin(chatId)
            }
        }
    }

    fun endUserSupportChat(
        closedSystemMessage: String,
        preGeneratedEndMessageId: String? = null
    ) {
        _supportErrorState.value = null
        viewModelScope.launch {
            repository.userCloseSupportChat(
                chatId = currentUserId,
                closedSystemMessage = closedSystemMessage,
                preGeneratedEndMessageId = preGeneratedEndMessageId
            ).onFailure { err ->
                _supportErrorState.value = safeError(err, ErrorFallback.SUPPORT)
            }
        }
    }

    fun adminReplySupportChat(
        chatId: String,
        text: String,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.adminSendSupportReply(
                chatId = chatId,
                adminUid = currentUserId,
                adminName = "Support",
                text = text
            ).onSuccess {
                onResult(true, "Reply sent!")
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.SUPPORT))
            }
        }
    }

    fun adminEndSupportChat(
        chatId: String,
        closedSystemMessage: String,
        onResult: (Boolean, String) -> Unit
    ) {
        viewModelScope.launch {
            repository.adminCloseSupportChat(
                chatId = chatId,
                adminUid = currentUserId,
                closedSystemMessage = closedSystemMessage
            ).onSuccess {
                onResult(true, "Chat ended and moved to Closed Chats.")
            }.onFailure { err ->
                onResult(false, safeError(err, ErrorFallback.SUPPORT))
            }
        }
    }

    fun verifyUserBalance(targetUid: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.verifyUserBalance(targetUid)
                .onSuccess { json ->
                    val ok = json.optBoolean("ok", false)
                    val walletBal = json.optLong("wallet_balance", 0L)
                    val ledgerSum = json.optLong("ledger_sum", 0L)
                    val delta = json.optLong("delta", walletBal - ledgerSum)
                    val msg = if (ok) {
                        "Verified OK: ${formatIqd(walletBal)}"
                    } else {
                        "Mismatch: wallet=${formatIqd(walletBal)} vs ledger=${formatIqd(ledgerSum)} (delta=$delta)"
                    }
                    onResult(ok, msg)
                }
                .onFailure { err ->
                    onResult(false, safeError(err, ErrorFallback.ACTION))
                }
        }
    }

    fun checkAllWalletMismatches(onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.checkAllWalletMismatches()
                .onSuccess { json ->
                    val count = json.optInt("mismatch_count", 0)
                    onResult(count == 0, if (count == 0) "All wallets match ledger." else "$count wallet mismatch(es) found.")
                }
                .onFailure { err ->
                    onResult(false, safeError(err, ErrorFallback.ACTION))
                }
        }
    }

    private fun setBanner(msg: String) {
        _arenaState.value = _arenaState.value.copy(statusBanner = msg)
    }

    private fun <T> Flow<T>.toUiStateFlow(fallbackMessage: String): StateFlow<UiState<T>> =
        this.map<T, UiState<T>> { UiState.Success(it) }
            .catch { error ->
                if (error is CancellationException) throw error
                Log.w(TAG, fallbackMessage, error)
                emit(UiState.Error(error.message ?: fallbackMessage))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = UiState.Loading
            )

    private companion object {
        const val TAG = "NovaKenoVM"
        const val STOP_TIMEOUT_MILLIS = 5000L
        const val DRAW_BALL_INTERVAL_MS = 2700L
    }
}

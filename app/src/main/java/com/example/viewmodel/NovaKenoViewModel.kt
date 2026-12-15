package com.example.viewmodel

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.NovaKenoRepository
import com.example.model.BetType
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoRound
import com.example.model.KenoTicket
import com.example.model.LiveTicketLuck
import com.example.model.PromoCode
import com.example.model.StagedTicketDraft
import com.example.model.UiState
import com.example.model.UserProfile
import com.example.model.formatIqd
import com.google.firebase.firestore.FirebaseFirestoreException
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
    val isBusy: Boolean = false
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

    val userProfileState: StateFlow<UiState<UserProfile?>> =
        repository.observeUserProfile(currentUserId)
            .toUiStateFlow("Failed to load player profile")

    val isAdmin: StateFlow<Boolean> =
        repository.observeIsAdmin(currentUserId, userEmail)
            .catch { error ->
                if (error is CancellationException) throw error
                emit(false)
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = userEmail.equals(NovaKenoRepository.BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true)
            )

    val ticketsState: StateFlow<UiState<List<KenoTicket>>> =
        repository.observeUserTickets(currentUserId)
            .toUiStateFlow("Failed to load Keno tickets")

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

    val adminUsersState: StateFlow<UiState<List<UserProfile>>> =
        isAdmin.flatMapLatest { admin ->
            if (admin) repository.observeAllUsers().toUiStateFlow("Failed to load users")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val adminPromoCodesState: StateFlow<UiState<List<PromoCode>>> =
        isAdmin.flatMapLatest { admin ->
            if (admin) repository.observePromoCodes().toUiStateFlow("Failed to load promo codes")
            else flowOf(UiState.Success(emptyList()))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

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

    private var lastObservedRoundNumber: Long? = null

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
                setBanner(err.message ?: "Profile sync issue")
            }
        }
    }

    /**
     * Global 3-minute (180s) synchronized clock across all devices!
     * Whenever the epoch bucket rolls over to a new round, every client triggers & animates
     * the exact same shared Firestore `keno_rounds/round_{closedRound}` draw!
     */
    private fun startSynchronizedGlobalClock() {
        viewModelScope.launch {
            while (true) {
                val cfg = gameConfig.value
                val duration = cfg.roundDurationSeconds.coerceIn(30, 300)
                val nowSec = System.currentTimeMillis() / 1000L
                val roundNum = (nowSec / duration) + 839850L
                val remaining = (duration - (nowSec % duration)).toInt()

                val prev = lastObservedRoundNumber
                lastObservedRoundNumber = roundNum

                val current = _arenaState.value
                _arenaState.value = current.copy(
                    globalRoundNumber = roundNum,
                    secondsRemaining = remaining
                )

                if (prev != null && roundNum != prev && cfg.autoDrawEnabled && !cfg.maintenanceMode && !current.isDrawing) {
                    runSynchronizedLiveDraw(targetRoundNumber = prev)
                }

                delay(1000L)
            }
        }
    }

    fun triggerLiveDrawNow() {
        val state = _arenaState.value
        if (state.isDrawing || state.isBusy) return
        runSynchronizedLiveDraw(targetRoundNumber = state.globalRoundNumber)
    }

    private fun runSynchronizedLiveDraw(targetRoundNumber: Long) {
        val cfg = gameConfig.value
        if (cfg.maintenanceMode) return

        viewModelScope.launch {
            _arenaState.value = _arenaState.value.copy(
                isDrawing = true,
                drawingRoundNumber = targetRoundNumber,
                revealedBalls = emptyList(),
                statusBanner = "Round KN$targetRoundNumber Live Draw started!"
            )

            val roundRes = repository.getOrCreateGlobalRound(
                roundNumber = targetRoundNumber,
                boostMultiplier = cfg.happyHourMultiplier
            )

            roundRes.onSuccess { round ->
                val balls = round.drawnNumbers
                val revealed = mutableListOf<Int>()
                for (ball in balls) {
                    revealed.add(ball)
                    _arenaState.value = _arenaState.value.copy(revealedBalls = revealed.toList())
                    delay(2700L)
                }

                val profile = (userProfileState.value as? UiState.Success)?.data
                if (profile != null) {
                    val settleRes = repository.settlePendingTicketsForRound(
                        uid = currentUserId,
                        currentProfile = profile,
                        roundNumber = targetRoundNumber,
                        drawnNumbers = balls,
                        boostMultiplier = round.boostMultiplier
                    )
                    settleRes.onSuccess { totalWon ->
                        val msg = if (totalWon > 0L) {
                            "Round KN$targetRoundNumber Won ${formatIqd(totalWon)}!"
                        } else {
                            "Round KN$targetRoundNumber Complete • Total ${balls.sum()}"
                        }
                        _arenaState.value = _arenaState.value.copy(
                            isDrawing = false,
                            statusBanner = msg
                        )
                    }.onFailure { err ->
                        _arenaState.value = _arenaState.value.copy(
                            isDrawing = false,
                            statusBanner = err.message ?: "Settlement issue"
                        )
                    }
                } else {
                    _arenaState.value = _arenaState.value.copy(isDrawing = false)
                }
            }.onFailure { err ->
                _arenaState.value = _arenaState.value.copy(
                    isDrawing = false,
                    statusBanner = err.message ?: "Failed to sync live draw"
                )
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
        val next = (_arenaState.value.stake + delta)
            .coerceIn(KenoPayoutEngine.MIN_STAKE_IQD, KenoPayoutEngine.MAX_STAKE_IQD)
        _arenaState.value = _arenaState.value.copy(stake = next)
    }

    fun setStakeExact(amount: Long) {
        val clamped = amount.coerceIn(KenoPayoutEngine.MIN_STAKE_IQD, KenoPayoutEngine.MAX_STAKE_IQD)
        _arenaState.value = _arenaState.value.copy(stake = clamped)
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
        val boost = gameConfig.value.happyHourMultiplier
        val maxMult = KenoPayoutEngine.maxMultiplierFor(picks.size, state.betType, boost)
        val draft = StagedTicketDraft(
            localId = UUID.randomUUID().toString(),
            selectedNumbers = picks,
            betType = state.betType,
            stake = state.stake.coerceAtLeast(KenoPayoutEngine.MIN_STAKE_IQD),
            maxMultiplier = maxMult
        )

        if (state.oneClickBet) {
            // Immediately place this single set on the active round!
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
        val picks = KenoPayoutEngine.quickPick(state.randomCount)
        val boost = gameConfig.value.happyHourMultiplier
        val maxMult = KenoPayoutEngine.maxMultiplierFor(picks.size, state.betType, boost)
        val draft = StagedTicketDraft(
            localId = UUID.randomUUID().toString(),
            selectedNumbers = picks,
            betType = state.betType,
            stake = state.stake.coerceAtLeast(KenoPayoutEngine.MIN_STAKE_IQD),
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
        val clamped = newStake.coerceIn(KenoPayoutEngine.MIN_STAKE_IQD, KenoPayoutEngine.MAX_STAKE_IQD)
        val updated = _arenaState.value.stagedDrafts.map { it.copy(stake = clamped) }
        _arenaState.value = _arenaState.value.copy(stake = clamped, stagedDrafts = updated)
    }

    fun placeAllStagedBets() {
        val drafts = _arenaState.value.stagedDrafts
        if (drafts.isEmpty()) {
            setBanner("Add at least 1 set to your Bet Slip")
            return
        }
        placeSpecificDrafts(drafts)
    }

    private fun placeSpecificDrafts(drafts: List<StagedTicketDraft>) {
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

        val totalStake = drafts.sumOf { it.stake }
        if (profile.balance < totalStake) {
            setBanner("Insufficient balance (Need ${formatIqd(totalStake)}). Redeem a promo code!")
            return
        }

        viewModelScope.launch {
            _arenaState.value = _arenaState.value.copy(isBusy = true, statusBanner = null)
            val res = repository.placeMultiTicketsForRound(
                uid = currentUserId,
                currentProfile = profile,
                roundNumber = state.globalRoundNumber,
                drafts = drafts
            )
            res.onSuccess { count ->
                _arenaState.value = _arenaState.value.copy(
                    isBusy = false,
                    stagedDrafts = emptyList(),
                    isBetSlipOpen = false,
                    statusBanner = "$count set(s) locked for Round KN${state.globalRoundNumber}!"
                )
            }.onFailure { err ->
                _arenaState.value = _arenaState.value.copy(
                    isBusy = false,
                    statusBanner = err.message ?: "Could not place bet(s)"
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
                val msg = err.message ?: "Invalid or expired promo code"
                setBanner(msg)
                onResult(false, msg)
            }
        }
    }

    fun updateProfileName(name: String, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.updateDisplayName(currentUserId, name)
                .onSuccess { onResult(true, "Display name updated") }
                .onFailure { onResult(false, it.message ?: "Update failed") }
        }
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
        viewModelScope.launch {
            repository.saveGameConfig(
                roundDurationSeconds = durationSeconds,
                happyHourMultiplier = happyHourMultiplier,
                autoDrawEnabled = autoDrawEnabled,
                proModeBannerText = bannerText,
                maintenanceMode = maintenanceMode
            ).onSuccess {
                onResult(true, "Live Pro settings saved")
            }.onFailure {
                onResult(false, it.message ?: "Failed to save config")
            }
        }
    }

    fun triggerInstantAdminDraw(onResult: (Boolean, String) -> Unit) {
        triggerLiveDrawNow()
        onResult(true, "Live Draw KN${_arenaState.value.globalRoundNumber} started!")
    }

    fun createPromoCode(code: String, reward: Long, maxUses: Long, onResult: (Boolean, String) -> Unit) {
        viewModelScope.launch {
            repository.createPromoCode(code, reward, maxUses)
                .onSuccess { onResult(true, "Promo code published") }
                .onFailure { onResult(false, it.message ?: "Failed to create promo code") }
        }
    }

    fun togglePromoCode(codeId: String, active: Boolean) {
        viewModelScope.launch {
            repository.togglePromoCode(codeId, active)
                .onFailure { setBanner(it.message ?: "Failed to update promo") }
        }
    }

    fun deletePromoCode(codeId: String) {
        viewModelScope.launch {
            repository.deletePromoCode(codeId)
                .onFailure { setBanner(it.message ?: "Failed to delete promo") }
        }
    }

    fun grantCoinsToUser(targetUid: String, currentBalance: Long, delta: Long) {
        viewModelScope.launch {
            repository.adminAdjustUserBalance(targetUid, currentBalance + delta)
                .onFailure { setBanner(it.message ?: "Failed to adjust balance") }
        }
    }

    fun toggleUserSuspension(targetUid: String, currentStatus: String) {
        val next = if (currentStatus == "active") "suspended" else "active"
        viewModelScope.launch {
            repository.adminSetUserStatus(targetUid, next)
                .onFailure { setBanner(it.message ?: "Failed to update user status") }
        }
    }

    private fun setBanner(msg: String) {
        _arenaState.value = _arenaState.value.copy(statusBanner = msg)
    }

    private fun <T> Flow<T>.toUiStateFlow(fallbackMessage: String): StateFlow<UiState<T>> =
        this.map<T, UiState<T>> { UiState.Success(it) }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val rootError = firestoreError ?: error
                Log.w(TAG, fallbackMessage, rootError)
                emit(UiState.Error(rootError.message ?: fallbackMessage))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = UiState.Loading
            )

    private companion object {
        const val TAG = "NovaKenoVM"
        const val STOP_TIMEOUT_MILLIS = 5000L
    }
}

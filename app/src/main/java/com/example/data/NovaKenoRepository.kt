package com.example.data

import com.example.model.AdminMember
import com.example.model.AppNotification
import com.example.model.BalanceLog
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoRound
import com.example.model.KenoTicket
import com.example.model.PaymentMethod
import com.example.model.PromoCode
import com.example.model.RedeemedPromo
import com.example.model.StagedTicketDraft
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.model.TelegramBotConfig
import com.example.model.UserProfile
import com.example.model.WalletRequest
import com.example.model.formatIqd
import com.google.firebase.Timestamp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.channelFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

/**
 * Supabase PostgreSQL + Realtime implementation of NovaKenoRepository.
 *
 * Key architectural upgrades over Firestore:
 * 1. Single version-guarded BalanceStore (ONE scoped Realtime channel on own `wallets` row).
 * 2. All money mutations run inside atomic, idempotent SECURITY DEFINER Postgres RPCs
 *    (`place_bet`, `cancel_bet`, `settle_round`, `request_deposit`, `request_withdraw`,
 *    `approve_deposit`, `reject_deposit`, `approve_withdraw`, `reject_withdraw`,
 *    `apply_promo`, `admin_adjust_balance`).
 * 3. Server clock synchronization via `get_server_time` RPC (1 call per session).
 * 4. Static config & payment methods cached in memory.
 * 5. Paginated, bounded queries (20–50 rows); zero whole-table Realtime subscriptions.
 */
class NovaKenoRepository {

    companion object {
        const val BOOTSTRAP_ADMIN_EMAIL = SupabaseConfig.BOOTSTRAP_ADMIN_EMAIL
        const val CONFIG_DOC_ID = "live_settings"
        const val PUBLIC_ROUND_COLUMNS =
            "round_number,drawn_numbers,status,boost_multiplier,opens_at,closes_at,draw_started_at,settled_at,created_at,updated_at"

        @Volatile
        private var serverClockOffsetMs: Long = 0L

        @Volatile
        private var serverClockSyncedAtMs: Long = 0L

        private val cachedConfig = MutableStateFlow<GameConfig?>(null)
        private val cachedPaymentMethods = MutableStateFlow<List<PaymentMethod>?>(null)
        private val requestTypeCache = ConcurrentHashMap<String, String>()
        private val mutationTicks = MutableSharedFlow<String>(extraBufferCapacity = 32)

        private fun notifyMutation(topic: String) {
            mutationTicks.tryEmit(topic)
        }
    }

    private fun requireUserId(): String =
        SupabaseAuthManager.currentUserOrNull?.uid
            ?: throw IllegalStateException("User must be signed in before accessing NovaKeno.")

    // --- SERVER CLOCK OFFSET ---

    suspend fun syncServerClock(force: Boolean = false): Long {
        val now = System.currentTimeMillis()
        if (!force && serverClockSyncedAtMs > 0L && now - serverClockSyncedAtMs < 5 * 60 * 1000L) {
            return serverClockOffsetMs
        }
        val t0 = System.currentTimeMillis()
        val resp = SupabaseHttpClient.rpc("get_server_time")
        val t1 = System.currentTimeMillis()
        if (resp.isSuccessful) {
            val epochMs = resp.asJsonObject().optLong("epoch_ms", -1L)
            if (epochMs > 0L) {
                val rttHalf = (t1 - t0) / 2L
                serverClockOffsetMs = epochMs + rttHalf - t1
                serverClockSyncedAtMs = t1
            }
        }
        return serverClockOffsetMs
    }

    fun getServerNowMs(): Long = System.currentTimeMillis() + serverClockOffsetMs

    // --- PROFILE & SINGLE BALANCE STORE ---

    suspend fun ensureUserProfile(
        uid: String,
        displayName: String,
        email: String,
        avatarUrl: String?
    ): Result<UserProfile> {
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user changed during profile sync." }

            val delResp = SupabaseHttpClient.getRest("deleted_users", "user_id=eq.$uid&select=user_id")
            if (delResp.isSuccessful && delResp.asJsonArray().length() > 0) {
                SupabaseAuthManager.signOut()
                return Result.failure(IllegalStateException("Account has been deleted."))
            }

            val profResp = SupabaseHttpClient.getRest("profiles", "id=eq.$uid&select=*")
            val walletResp = SupabaseHttpClient.getRest("wallets", "user_id=eq.$uid&select=balance,version")
            val roleResp = SupabaseHttpClient.getRest("user_roles", "user_id=eq.$uid&select=*")

            val walletRow = walletResp.asJsonArray().optJSONObject(0)
            if (walletRow != null) {
                BalanceStore.applyServer(
                    userId = uid,
                    balance = walletRow.optLong("balance", 0L),
                    version = walletRow.optLong("version", 0L)
                )
            }
            val roleRow = roleResp.asJsonArray().optJSONObject(0)
            val profRow = profResp.asJsonArray().optJSONObject(0)
            val mapped = if (profRow != null) {
                SupabaseMappers.mapProfile(profRow, walletRow?.optLong("balance"), roleRow)
            } else {
                UserProfile(
                    id = uid,
                    userId = uid,
                    displayName = displayName.ifBlank { "Nova Player" },
                    email = email,
                    avatarUrl = avatarUrl,
                    balance = BalanceStore.currentBalance
                )
            }
            Result.success(mapped)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun observeUserProfile(uid: String): Flow<UserProfile?> = channelFlow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        var latestProfile: UserProfile? = null

        suspend fun fetchProfileAndWallet() {
            val profResp = SupabaseHttpClient.getRest("profiles", "id=eq.$uid&select=*")
            val walletResp = SupabaseHttpClient.getRest("wallets", "user_id=eq.$uid&select=balance,version")
            val roleResp = SupabaseHttpClient.getRest("user_roles", "user_id=eq.$uid&select=*")

            val wRow = walletResp.asJsonArray().optJSONObject(0)
            if (wRow != null) {
                BalanceStore.applyServer(uid, wRow.optLong("balance", 0L), wRow.optLong("version", 0L))
            }
            val rRow = roleResp.asJsonArray().optJSONObject(0)
            val pRow = profResp.asJsonArray().optJSONObject(0)
            if (pRow != null) {
                val bal = if (BalanceStore.state.value.userId == uid && BalanceStore.currentVersion >= 0L) {
                    BalanceStore.currentBalance
                } else {
                    wRow?.optLong("balance", 0L) ?: 0L
                }
                latestProfile = SupabaseMappers.mapProfile(pRow, bal, rRow)
                send(latestProfile)
            }
        }

        fetchProfileAndWallet()

        // Single authoritative BalanceStore observer (updates UI balance without touching profile)
        launch {
            BalanceStore.state.collect { snap ->
                val cur = latestProfile
                if (cur != null && snap.userId == uid && snap.version >= 0L) {
                    val updated = cur.copy(balance = snap.displayedBalance)
                    latestProfile = updated
                    send(updated)
                }
            }
        }

        // Single scoped Realtime subscription on own wallets row
        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "wallet_self_$uid",
                table = "wallets",
                filter = "user_id=eq.$uid",
                event = "*"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                val bal = rec.optLong("balance", -1L)
                val ver = rec.optLong("version", -1L)
                if (bal >= 0L) {
                    BalanceStore.applyServer(uid, bal, ver)
                }
            }
        }

        // Refresh profile metadata only when mutated locally (displayName, terms, DOB, settlement stats)
        launch {
            mutationTicks.collect { topic ->
                if (topic == "profile" || topic == "bets" || topic == "wallet") {
                    runCatching { fetchProfileAndWallet() }
                }
            }
        }
    }

    fun observeAdminMember(uid: String, email: String?): Flow<AdminMember?> = channelFlow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val isBootstrapPro = email?.equals(BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true) == true &&
            SupabaseAuthManager.currentUserOrNull?.isEmailVerified == true
        if (isBootstrapPro) {
            send(
                AdminMember(
                    id = uid,
                    email = email.orEmpty(),
                    displayName = SupabaseAuthManager.currentUserOrNull?.displayName ?: "Admin Pro",
                    adminTier = "pro",
                    adminBalance = 0L,
                    disabled = false
                )
            )
            return@channelFlow
        }

        suspend fun load() {
            val resp = SupabaseHttpClient.getRest("user_roles", "user_id=eq.$uid&select=*")
            val row = resp.asJsonArray().optJSONObject(0)
            send(if (row != null) SupabaseMappers.mapAdminMember(row) else null)
        }
        load()
        mutationTicks.collect { topic ->
            if (topic == "admins" || topic == "users" || topic == "wallet") {
                runCatching { load() }
            }
        }
    }

    fun observeIsAdmin(uid: String, email: String?): Flow<Boolean> =
        observeAdminMember(uid, email).map { member -> member != null && !member.disabled }

    // --- SCOPED REALTIME SUBSCRIPTIONS (BETS, ROUNDS, CONFIG) ---

    fun observeUserTickets(uid: String): Flow<List<KenoTicket>> = channelFlow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        var current = mutableListOf<KenoTicket>()

        suspend fun loadInitial() {
            val resp = SupabaseHttpClient.getRest(
                "bets",
                "user_id=eq.$uid&select=*&order=created_at.desc&limit=20"
            )
            if (resp.isSuccessful) {
                val list = ArrayList<KenoTicket>()
                SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapBet(it)) }
                current = list
                send(current.toList())
            }
        }

        loadInitial()

        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "bets_self_$uid",
                table = "bets",
                filter = "user_id=eq.$uid",
                event = "*"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                val mapped = SupabaseMappers.mapBet(rec)
                val idx = current.indexOfFirst { it.id == mapped.id }
                if (idx >= 0) current[idx] = mapped else current.add(0, mapped)
                current.sortByDescending { it.createdAt?.seconds ?: Long.MAX_VALUE }
                if (current.size > 40) current = current.take(40).toMutableList()
                send(current.toList())
            }
        }

        launch {
            mutationTicks.collect { topic ->
                if (topic == "bets") runCatching { loadInitial() }
            }
        }
    }

    fun observeRecentRounds(publicAnonOnly: Boolean = false): Flow<List<KenoRound>> = channelFlow {
        var current = mutableListOf<KenoRound>()

        suspend fun loadInitial() {
            val resp = SupabaseHttpClient.getRest(
                "rounds",
                "select=$PUBLIC_ROUND_COLUMNS&order=round_number.desc&limit=20",
                publicAnonOnly = publicAnonOnly
            )
            if (resp.isSuccessful) {
                val list = ArrayList<KenoRound>()
                SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapRound(it)) }
                current = list
                send(current.toList())
            }
        }

        loadInitial()

        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "live_rounds_scoped",
                table = "rounds",
                filter = null,
                event = "*"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                val mapped = SupabaseMappers.mapRound(rec)
                val idx = current.indexOfFirst { it.roundNumber == mapped.roundNumber }
                if (idx >= 0) current[idx] = mapped else current.add(0, mapped)
                current.sortByDescending { it.roundNumber }
                if (current.size > 20) current = current.take(20).toMutableList()
                send(current.toList())
            }
        }

        launch {
            mutationTicks.collect { topic ->
                if (topic == "rounds") runCatching { loadInitial() }
            }
        }
    }

    fun observeGameConfig(): Flow<GameConfig> = observePublicGameConfig()

    fun observePublicGameConfig(): Flow<GameConfig> = channelFlow {
        val mem = cachedConfig.value
        if (mem != null) {
            send(mem)
        } else {
            val resp = SupabaseHttpClient.getRest("config", "id=eq.$CONFIG_DOC_ID&select=*", publicAnonOnly = true)
            val row = resp.asJsonArray().optJSONObject(0)
            val cfg = if (row != null) SupabaseMappers.mapConfig(row) else GameConfig()
            cachedConfig.value = cfg
            send(cfg)
        }

        launch {
            cachedConfig.collect { cfg ->
                if (cfg != null) send(cfg)
            }
        }

        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "public_live_config",
                table = "config",
                filter = "id=eq.$CONFIG_DOC_ID",
                event = "*"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                val cfg = SupabaseMappers.mapConfig(rec)
                cachedConfig.value = cfg
            }
        }
    }

    // --- ATOMIC SERVER-SIDE MONEY & ROUND RPCs ---

    suspend fun placeMultiTicketsForRound(
        uid: String,
        currentProfile: UserProfile,
        roundNumber: Long,
        drafts: List<StagedTicketDraft>,
        config: GameConfig = GameConfig()
    ): Result<Int> {
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            require(currentProfile.status == "active") { "Account is currently suspended." }
            require(drafts.isNotEmpty()) { "Add at least one number set before placing bets." }

            val totalStake = drafts.sumOf { it.stake }
            require(totalStake <= currentProfile.balance) { "Insufficient IQD balance for ${drafts.size} sets." }

            val betsArray = JSONArray()
            drafts.forEach { draft ->
                require(draft.selectedNumbers.size in 1..10) { "Each set must have 1 to 10 numbers." }
                require(draft.stake in config.minStake..config.maxStake) {
                    "Stake must be ${formatIqd(config.minStake)} – ${formatIqd(config.maxStake)} per set."
                }
                val cleanNums = draft.selectedNumbers.distinct().filter { it in 1..80 }.sorted()
                betsArray.put(
                    JSONObject().apply {
                        put("picks", JSONArray(cleanNums))
                        put("stake", draft.stake)
                        put("bet_type", draft.betType.name)
                        put("combinations", 1)
                        put("stake_per_combo", draft.stake)
                        put("group_size", 0)
                    }
                )
            }

            BalanceStore.setPendingDelta(uid, -totalStake)
            val params = JSONObject().apply {
                put("p_round_number", roundNumber)
                put("p_bets", betsArray)
                put("p_request_id", SupabaseHttpClient.newRequestId("bet"))
            }
            val resp = SupabaseHttpClient.rpc("place_bet", params)
            if (!resp.isSuccessful) {
                BalanceStore.clearPendingDelta(uid)
                return Result.failure(IllegalStateException(resp.errorMessage("Failed to place bets.")))
            }
            val json = resp.asJsonObject()
            if (json.has("new_balance")) {
                BalanceStore.applyServer(
                    userId = uid,
                    balance = json.optLong("new_balance", currentProfile.balance),
                    version = json.optLong("wallet_version", BalanceStore.currentVersion + 1L)
                )
            } else {
                BalanceStore.clearPendingDelta(uid)
            }
            notifyMutation("bets")
            Result.success(drafts.size)
        } catch (e: CancellationException) {
            BalanceStore.clearPendingDelta(uid)
            throw e
        } catch (e: Exception) {
            BalanceStore.clearPendingDelta(uid)
            Result.failure(e)
        }
    }

    suspend fun getPublicRound(roundNumber: Long): KenoRound? {
        return runCatching {
            val resp = SupabaseHttpClient.getRest(
                "rounds",
                "round_number=eq.$roundNumber&select=$PUBLIC_ROUND_COLUMNS",
                publicAnonOnly = true
            )
            val row = resp.asJsonArray().optJSONObject(0) ?: return null
            SupabaseMappers.mapRound(row)
        }.getOrNull()
    }

    suspend fun getOrCreateGlobalRound(
        roundNumber: Long,
        boostMultiplier: Double
    ): Result<KenoRound> {
        return try {
            requireUserId()
            val first = SupabaseHttpClient.getRest("rounds", "round_number=eq.$roundNumber&select=$PUBLIC_ROUND_COLUMNS")
            val existingRow = first.asJsonArray().optJSONObject(0)
            if (existingRow != null) {
                val mapped = SupabaseMappers.mapRound(existingRow)
                if (mapped.drawnNumbers.size == 20) return Result.success(mapped)
            }

            // Server-side CSPRNG draw trigger if round boundary reached
            SupabaseHttpClient.rpc("ensure_round_synced")
            val retry = SupabaseHttpClient.getRest("rounds", "round_number=eq.$roundNumber&select=$PUBLIC_ROUND_COLUMNS")
            val row = retry.asJsonArray().optJSONObject(0)
            if (row != null) {
                val mapped = SupabaseMappers.mapRound(row)
                if (mapped.drawnNumbers.size == 20) {
                    notifyMutation("rounds")
                    return Result.success(mapped)
                }
            }
            Result.failure(IllegalStateException("Round $roundNumber numbers are not ready yet."))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun settlePendingTicketsForRound(
        uid: String,
        currentProfile: UserProfile,
        roundNumber: Long,
        drawnNumbers: List<Int>,
        boostMultiplier: Double,
        config: GameConfig = GameConfig()
    ): Result<Long> {
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid)
            if (drawnNumbers.size != 20) return Result.success(0L)

            val resp = SupabaseHttpClient.rpc(
                "settle_round",
                JSONObject().put("p_round_number", roundNumber)
            )
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Failed to settle round.")))
            }
            // Refresh authoritative wallet balance & own bets for this round to compute user payout
            val wResp = SupabaseHttpClient.getRest("wallets", "user_id=eq.$uid&select=balance,version")
            val wRow = wResp.asJsonArray().optJSONObject(0)
            if (wRow != null) {
                BalanceStore.applyServer(uid, wRow.optLong("balance", 0L), wRow.optLong("version", 0L))
            }
            val betsResp = SupabaseHttpClient.getRest(
                "bets",
                "user_id=eq.$uid&round_number=eq.$roundNumber&select=payout,status"
            )
            var totalWon = 0L
            SupabaseMappers.mapArray(betsResp.asJsonArray()) { row ->
                if (row.optString("status") == "WIN") {
                    totalWon += row.optLong("payout", 0L)
                }
            }
            notifyMutation("bets")
            Result.success(totalWon)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun cancelPendingTicket(
        uid: String,
        ticketId: String,
        roundDurationSeconds: Int
    ): Result<Long> {
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            val resp = SupabaseHttpClient.rpc(
                "cancel_bet",
                JSONObject()
                    .put("p_bet_id", ticketId)
                    .put("p_request_id", SupabaseHttpClient.newRequestId("cancel"))
            )
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Could not cancel ticket.")))
            }
            val obj = resp.asJsonObject()
            if (obj.has("new_balance")) {
                BalanceStore.applyServer(
                    userId = uid,
                    balance = obj.optLong("new_balance", 0L),
                    version = obj.optLong("wallet_version", BalanceStore.currentVersion + 1L)
                )
            }
            notifyMutation("bets")
            Result.success(obj.optLong("refunded_stake", 0L))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun redeemPromoCode(
        uid: String,
        currentBalance: Long,
        rawCode: String
    ): Result<Long> {
        val codeId = rawCode.trim().uppercase().replace(Regex("[^A-Z0-9_\\-]"), "")
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            require(codeId.length in 3..24) { "Promo code must be 3–24 characters." }
            val resp = SupabaseHttpClient.rpc(
                "apply_promo",
                JSONObject()
                    .put("p_code", codeId)
                    .put("p_request_id", SupabaseHttpClient.newRequestId("promo"))
            )
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Promo code redemption failed.")))
            }
            val obj = resp.asJsonObject()
            if (obj.has("new_balance")) {
                BalanceStore.applyServer(
                    userId = uid,
                    balance = obj.optLong("new_balance", currentBalance),
                    version = obj.optLong("wallet_version", BalanceStore.currentVersion + 1L)
                )
            }
            notifyMutation("wallet")
            Result.success(obj.optLong("reward_coins", 0L))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // --- OWN PROFILE UPDATES ---

    suspend fun saveTermsAccepted(uid: String): Result<Unit> = updateOwnProfile(
        uid,
        JSONObject().put("terms_accepted_at", SupabaseHttpClient.nowIsoUtc())
    )

    suspend fun saveDateOfBirth(uid: String, dobIso: String): Result<Unit> = updateOwnProfile(
        uid,
        JSONObject()
            .put("date_of_birth", dobIso.trim())
            .put("age_verified_at", SupabaseHttpClient.nowIsoUtc())
    )

    suspend fun updateNotifsReadAtMs(uid: String, readAtMs: Long): Result<Unit> = updateOwnProfile(
        uid,
        JSONObject().put("notifs_read_at_ms", readAtMs.coerceAtLeast(0L))
    )

    suspend fun updateDisplayName(uid: String, newName: String): Result<Unit> {
        val clean = newName.trim()
        if (clean.length !in 1..50) return Result.failure(IllegalArgumentException("Name must be 1 to 50 characters."))
        return updateOwnProfile(uid, JSONObject().put("display_name", clean))
    }

    private suspend fun updateOwnProfile(uid: String, patch: JSONObject): Result<Unit> = try {
        val activeUid = requireUserId()
        check(activeUid == uid)
        val resp = SupabaseHttpClient.patchRest("profiles", "id=eq.$uid", patch)
        if (!resp.isSuccessful) {
            Result.failure(IllegalStateException(resp.errorMessage("Failed to update profile.")))
        } else {
            notifyMutation("profile")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    // --- WALLET DEPOSITS & WITHDRAWALS ---

    fun observePaymentMethods(): Flow<List<PaymentMethod>> = channelFlow {
        val mem = cachedPaymentMethods.value
        if (mem != null) {
            send(mem)
        } else {
            val fresh = fetchPaymentMethodsFresh()
            cachedPaymentMethods.value = fresh
            send(fresh)
        }
        launch {
            cachedPaymentMethods.collect { list ->
                if (list != null) send(list)
            }
        }
    }

    private suspend fun fetchPaymentMethodsFresh(): List<PaymentMethod> {
        val resp = SupabaseHttpClient.getRest("payment_methods", "select=*&order=created_at.asc&limit=40")
        val list = ArrayList<PaymentMethod>()
        if (resp.isSuccessful) {
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapPaymentMethod(it)) }
        }
        return list
    }

    fun observeUserWalletRequests(uid: String): Flow<List<WalletRequest>> =
        polledOnDemandFlow(topicFilter = setOf("wallet"), intervalMs = 25_000L) {
            val depResp = SupabaseHttpClient.getRest("deposits", "user_id=eq.$uid&select=*&order=created_at.desc&limit=20")
            val wdResp = SupabaseHttpClient.getRest("withdrawals", "user_id=eq.$uid&select=*&order=created_at.desc&limit=20")
            val merged = ArrayList<WalletRequest>()
            SupabaseMappers.mapArray(depResp.asJsonArray()) {
                val r = SupabaseMappers.mapDeposit(it)
                requestTypeCache[r.id] = "DEPOSIT"
                merged.add(r)
            }
            SupabaseMappers.mapArray(wdResp.asJsonArray()) {
                val r = SupabaseMappers.mapWithdrawal(it)
                requestTypeCache[r.id] = "WITHDRAW"
                merged.add(r)
            }
            merged.sortedByDescending { it.createdAt?.seconds ?: 0L }
        }

    fun observeAllWalletRequests(): Flow<List<WalletRequest>> =
        polledOnDemandFlow(topicFilter = setOf("wallet"), intervalMs = 20_000L) {
            val depResp = SupabaseHttpClient.getRest("deposits", "select=*&order=created_at.desc&limit=40")
            val wdResp = SupabaseHttpClient.getRest("withdrawals", "select=*&order=created_at.desc&limit=40")
            val merged = ArrayList<WalletRequest>()
            SupabaseMappers.mapArray(depResp.asJsonArray()) {
                val r = SupabaseMappers.mapDeposit(it)
                requestTypeCache[r.id] = "DEPOSIT"
                merged.add(r)
            }
            SupabaseMappers.mapArray(wdResp.asJsonArray()) {
                val r = SupabaseMappers.mapWithdrawal(it)
                requestTypeCache[r.id] = "WITHDRAW"
                merged.add(r)
            }
            merged.sortedByDescending { it.createdAt?.seconds ?: 0L }
        }

    suspend fun submitDepositRequest(
        uid: String,
        profile: UserProfile,
        methodId: String?,
        methodName: String,
        amount: Long,
        accountNumber: String,
        note: String,
        proofDataUrl: String? = null
    ): Result<Unit> {
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            val cleanMethod = methodName.trim().take(60)
            require(cleanMethod.isNotEmpty()) { "Select a payment method." }
            val cleanAccount = accountNumber.trim().take(80)
            require(cleanAccount.length >= 4) { "Enter a valid sender phone / wallet number (min 4 characters)." }
            val rawProof = proofDataUrl?.takeIf {
                (it.startsWith("data:image/") && it.length <= 245_000) || it.startsWith("https://")
            }
            val cleanProof = if (rawProof != null) {
                SupabaseHttpClient.uploadStorageDataUrl("deposit-receipts", uid, rawProof)
            } else null

            val params = JSONObject().apply {
                if (!methodId.isNullOrBlank()) put("p_method_id", methodId.take(128)) else put("p_method_id", JSONObject.NULL)
                put("p_method_name", cleanMethod)
                put("p_amount", amount)
                put("p_amount_sent", amount)
                put("p_sender_account_name", profile.displayName.trim().take(80))
                put("p_account_number", cleanAccount)
                if (cleanProof != null) put("p_screenshot_data_url", cleanProof) else put("p_screenshot_data_url", JSONObject.NULL)
                put("p_note", note.trim().take(240))
                put("p_request_id", SupabaseHttpClient.newRequestId("dep"))
            }
            val resp = SupabaseHttpClient.rpc("request_deposit", params)
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Failed to submit deposit request.")))
            }
            notifyMutation("wallet")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun submitWithdrawRequest(
        uid: String,
        profile: UserProfile,
        methodId: String?,
        methodName: String,
        amount: Long,
        accountNumber: String,
        note: String,
        proofDataUrl: String? = null
    ): Result<Unit> {
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            val cleanMethod = methodName.trim().take(60)
            require(cleanMethod.isNotEmpty()) { "Select a payout method." }
            val cleanAccount = accountNumber.trim().take(80)
            require(cleanAccount.length >= 4) { "Enter a valid recipient phone / wallet number (min 4 characters)." }
            val rawProof = proofDataUrl?.takeIf {
                (it.startsWith("data:image/") && it.length <= 245_000) || it.startsWith("https://")
            }
            val cleanProof = if (rawProof != null) {
                SupabaseHttpClient.uploadStorageDataUrl("withdraw-qrs", uid, rawProof)
            } else null

            BalanceStore.setPendingDelta(uid, -amount)
            val params = JSONObject().apply {
                if (!methodId.isNullOrBlank()) put("p_method_id", methodId.take(128)) else put("p_method_id", JSONObject.NULL)
                put("p_method_name", cleanMethod)
                put("p_amount", amount)
                put("p_account_holder_name", profile.displayName.trim().take(80))
                put("p_account_number", cleanAccount)
                if (cleanProof != null) put("p_user_qr_data_url", cleanProof) else put("p_user_qr_data_url", JSONObject.NULL)
                put("p_note", note.trim().take(240))
                put("p_request_id", SupabaseHttpClient.newRequestId("wd"))
            }
            val resp = SupabaseHttpClient.rpc("request_withdraw", params)
            if (!resp.isSuccessful) {
                BalanceStore.clearPendingDelta(uid)
                return Result.failure(IllegalStateException(resp.errorMessage("Failed to submit withdrawal request.")))
            }
            val obj = resp.asJsonObject()
            if (obj.has("new_balance")) {
                BalanceStore.applyServer(
                    userId = uid,
                    balance = obj.optLong("new_balance", profile.balance),
                    version = obj.optLong("wallet_version", BalanceStore.currentVersion + 1L)
                )
            } else {
                BalanceStore.clearPendingDelta(uid)
            }
            notifyMutation("wallet")
            Result.success(Unit)
        } catch (e: CancellationException) {
            BalanceStore.clearPendingDelta(uid)
            throw e
        } catch (e: Exception) {
            BalanceStore.clearPendingDelta(uid)
            Result.failure(e)
        }
    }

    suspend fun adminResolveWalletRequest(
        requestId: String,
        nextStatus: String,
        adminNote: String = ""
    ): Result<Unit> {
        return try {
            requireUserId()
            require(nextStatus in listOf("APPROVED", "REJECTED")) { "Invalid target status." }
            var reqType = requestTypeCache[requestId]
            if (reqType == null) {
                val depCheck = SupabaseHttpClient.getRest("deposits", "id=eq.$requestId&select=id")
                reqType = if (depCheck.isSuccessful && depCheck.asJsonArray().length() > 0) "DEPOSIT" else "WITHDRAW"
                requestTypeCache[requestId] = reqType
            }
            val isDeposit = reqType == "DEPOSIT"
            val isApproved = nextStatus == "APPROVED"
            val rpcName = when {
                isDeposit && isApproved -> "approve_deposit"
                isDeposit -> "reject_deposit"
                isApproved -> "approve_withdraw"
                else -> "reject_withdraw"
            }
            val idParam = if (isDeposit) "p_deposit_id" else "p_withdrawal_id"
            val params = JSONObject().apply {
                put(idParam, requestId)
                put("p_admin_note", adminNote.trim().take(240).ifBlank { JSONObject.NULL })
            }
            val resp = SupabaseHttpClient.rpc(rpcName, params)
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Failed to resolve wallet request.")))
            }
            notifyMutation("wallet")
            notifyMutation("users")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    // --- ADMIN OPERATIONS & RECONCILIATION ---

    fun observeAllUsers(): Flow<List<UserProfile>> =
        polledOnDemandFlow(topicFilter = setOf("users", "wallet"), intervalMs = 25_000L) {
            fetchUsersWithWallets("select=*&order=updated_at.desc&limit=50")
        }

    fun observeUsersCreatedBy(adminUid: String): Flow<List<UserProfile>> =
        polledOnDemandFlow(topicFilter = setOf("users", "wallet"), intervalMs = 25_000L) {
            fetchUsersWithWallets("created_by_uid=eq.$adminUid&select=*&order=updated_at.desc&limit=50")
        }

    private suspend fun fetchUsersWithWallets(query: String): List<UserProfile> {
        val profResp = SupabaseHttpClient.getRest("profiles", query)
        if (!profResp.isSuccessful) return emptyList()
        val profArr = profResp.asJsonArray()
        if (profArr.length() == 0) return emptyList()

        val ids = ArrayList<String>(profArr.length())
        for (i in 0 until profArr.length()) {
            profArr.optJSONObject(i)?.optString("id")?.takeIf { it.isNotBlank() }?.let { ids.add(it) }
        }
        val inClause = ids.joinToString(",")
        val walletsResp = SupabaseHttpClient.getRest("wallets", "user_id=in.($inClause)&select=user_id,balance")
        val rolesResp = SupabaseHttpClient.getRest("user_roles", "user_id=in.($inClause)&select=*")

        val balMap = HashMap<String, Long>()
        SupabaseMappers.mapArray(walletsResp.asJsonArray()) { w ->
            balMap[w.optString("user_id")] = w.optLong("balance", 0L)
        }
        val roleMap = HashMap<String, JSONObject>()
        SupabaseMappers.mapArray(rolesResp.asJsonArray()) { r ->
            roleMap[r.optString("user_id")] = r
        }

        val out = ArrayList<UserProfile>(profArr.length())
        SupabaseMappers.mapArray(profArr) { p ->
            val id = p.optString("id")
            out.add(SupabaseMappers.mapProfile(p, balMap[id] ?: 0L, roleMap[id]))
        }
        return out
    }

    fun observeAllAdmins(): Flow<List<AdminMember>> =
        polledOnDemandFlow(topicFilter = setOf("admins", "users"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("user_roles", "select=*&order=created_at.desc&limit=50")
            val list = ArrayList<AdminMember>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapAdminMember(it)) }
            list
        }

    fun observePromoCodes(): Flow<List<PromoCode>> =
        polledOnDemandFlow(topicFilter = setOf("promos"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("promo_codes", "select=*&order=created_at.desc&limit=50")
            val list = ArrayList<PromoCode>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapPromo(it)) }
            list
        }

    fun observeBalanceLogs(): Flow<List<BalanceLog>> =
        polledOnDemandFlow(topicFilter = setOf("wallet", "users"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("ledger", "select=*&order=created_at.desc&limit=50")
            val list = ArrayList<BalanceLog>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapLedger(it)) }
            list
        }

    fun observeUserBalanceLogs(targetUid: String): Flow<List<BalanceLog>> =
        polledOnDemandFlow(topicFilter = setOf("wallet"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("ledger", "user_id=eq.$targetUid&select=*&order=created_at.desc&limit=50")
            val list = ArrayList<BalanceLog>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { row ->
                val type = row.optString("entry_type", row.optString("type"))
                if (type in listOf("ADMIN_ADJUST", "USER_CREATE_GRANT", "MIGRATION_OPENING")) {
                    list.add(SupabaseMappers.mapLedger(row))
                }
            }
            list
        }

    fun observeAdminOwnBalanceLogs(adminUid: String): Flow<List<BalanceLog>> =
        polledOnDemandFlow(topicFilter = setOf("wallet", "users"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("ledger", "actor_id=eq.$adminUid&select=*&order=created_at.desc&limit=50")
            val list = ArrayList<BalanceLog>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapLedger(it)) }
            list
        }

    fun observeUserRedeemedPromos(uid: String): Flow<List<RedeemedPromo>> =
        polledOnDemandFlow(topicFilter = setOf("wallet"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("promo_redemptions", "user_id=eq.$uid&select=*&order=created_at.desc&limit=20")
            val list = ArrayList<RedeemedPromo>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapRedeemedPromo(it)) }
            list
        }

    suspend fun saveGameConfig(
        roundDurationSeconds: Int,
        happyHourMultiplier: Double,
        autoDrawEnabled: Boolean,
        proModeBannerText: String,
        maintenanceMode: Boolean,
        extraConfig: GameConfig? = null
    ): Result<Unit> {
        return try {
            val uid = requireUserId()
            require(roundDurationSeconds in 30..300) { "Round duration must be 30–300 seconds." }
            val c = extraConfig ?: GameConfig()
            val payload = JSONObject().apply {
                put("id", CONFIG_DOC_ID)
                put("round_duration_seconds", roundDurationSeconds)
                put("happy_hour_multiplier", happyHourMultiplier.coerceIn(1.0, KenoPayoutEngine.MAX_BOOST_MULTIPLIER))
                put("auto_draw_enabled", autoDrawEnabled)
                put("pro_mode_banner_text", proModeBannerText.trim().take(120))
                put("maintenance_mode", maintenanceMode)
                put("deposit_maintenance", c.depositMaintenance)
                put("withdraw_maintenance", c.withdrawMaintenance)
                put("maintenance_note", c.maintenanceNote.trim().take(240))
                put("min_stake", c.minStake.coerceAtLeast(100L))
                put("max_stake", c.maxStake.coerceAtLeast(c.minStake))
                put("max_bets_per_user_per_round", c.maxBetsPerUserPerRound.coerceIn(1, 500))
                put("max_stake_per_user_per_round", c.maxStakePerUserPerRound.coerceAtLeast(c.maxStake))
                put("max_payout_per_user_per_round", c.maxPayoutPerUserPerRound.coerceAtLeast(1000L))
                put("max_payout_per_round", c.maxPayoutPerRound.coerceAtLeast(c.maxPayoutPerUserPerRound))
                put("target_rtp", c.targetRtp.coerceIn(0.1, 0.99))
                put("ball_reveal_seconds", c.ballRevealSeconds.coerceIn(1, 10))
                put("min_deposit_iqd", c.minDepositIqd.coerceAtLeast(500L))
                put("min_withdraw_iqd", c.minWithdrawIqd.coerceAtLeast(500L))
                put("max_wallet_iqd", c.maxWalletIqd.coerceAtLeast(maxOf(c.minDepositIqd, c.minWithdrawIqd)))
                put("contact_email", c.contactEmail.trim().ifEmpty { "support@novvabet.com" }.take(120))
                put("terms_updated_date", c.termsUpdatedDate.ifEmpty { "2026-12-22" }.take(40))
                put("payout_table", JSONObject(c.toFirestorePayoutTable().mapValues { (_, row) -> JSONObject(row) }))
                put("updated_by", uid)
                put("updated_at", SupabaseHttpClient.nowIsoUtc())
            }
            val resp = SupabaseHttpClient.postRest(
                "config",
                payload,
                prefer = "resolution=merge-duplicates,return=representation",
                queryParams = "on_conflict=id"
            )
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Failed to save game config.")))
            }
            resp.asJsonArray().optJSONObject(0)?.let { cachedConfig.value = SupabaseMappers.mapConfig(it) }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun saveMaintenanceMode(
        current: GameConfig,
        maintenanceMode: Boolean,
        depositMaintenance: Boolean,
        withdrawMaintenance: Boolean,
        maintenanceNote: String
    ): Result<Unit> = saveGameConfig(
        roundDurationSeconds = current.roundDurationSeconds,
        happyHourMultiplier = current.happyHourMultiplier,
        autoDrawEnabled = current.autoDrawEnabled,
        proModeBannerText = current.proModeBannerText,
        maintenanceMode = maintenanceMode,
        extraConfig = current.copy(
            depositMaintenance = depositMaintenance,
            withdrawMaintenance = withdrawMaintenance,
            maintenanceNote = maintenanceNote
        )
    )

    suspend fun triggerAdminLiveDraw(roundNumber: Long, boostMultiplier: Double): Result<KenoRound> =
        getOrCreateGlobalRound(roundNumber, boostMultiplier)

    suspend fun createPromoCode(rawCode: String, rewardCoins: Long, maxUses: Long): Result<Unit> {
        val codeId = rawCode.trim().uppercase().replace(Regex("[^A-Z0-9_\\-]"), "")
        return try {
            val uid = requireUserId()
            require(codeId.length in 3..24) { "Code must be 3–24 alphanumeric characters." }
            val payload = JSONObject().apply {
                put("code", codeId)
                put("reward_coins", rewardCoins)
                put("max_uses", maxUses)
                put("used_count", 0L)
                put("active", true)
                put("created_by", uid)
                put("updated_at", SupabaseHttpClient.nowIsoUtc())
            }
            val resp = SupabaseHttpClient.postRest("promo_codes", payload, prefer = "resolution=merge-duplicates,return=minimal", queryParams = "on_conflict=code")
            if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to create promo code.")))
            else {
                notifyMutation("promos")
                Result.success(Unit)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun togglePromoCode(codeId: String, active: Boolean): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.patchRest(
            "promo_codes",
            "code=eq.${SupabaseHttpClient.urlEncode(codeId)}",
            JSONObject().put("active", active).put("updated_at", SupabaseHttpClient.nowIsoUtc())
        )
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to update promo code.")))
        else {
            notifyMutation("promos")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun deletePromoCode(codeId: String): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.deleteRest("promo_codes", "code=eq.${SupabaseHttpClient.urlEncode(codeId)}")
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to delete promo code.")))
        else {
            notifyMutation("promos")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun adminAdjustUserBalance(targetUid: String, newBalance: Long): Result<Unit> {
        val wResp = SupabaseHttpClient.getRest("wallets", "user_id=eq.$targetUid&select=balance")
        val cur = wResp.asJsonArray().optJSONObject(0)?.optLong("balance", 0L) ?: 0L
        val delta = newBalance.coerceIn(0L, 100_000_000_000L) - cur
        if (delta == 0L) return Result.success(Unit)
        return adminAdjustUserBalanceDelta(targetUid, delta, "Admin adjustment", false).map { Unit }
    }

    suspend fun adminAdjustUserBalanceDelta(
        targetUid: String,
        delta: Long,
        note: String,
        enforceNormalAdminLimit: Boolean = false
    ): Result<Long> {
        return try {
            requireUserId()
            val params = JSONObject().apply {
                put("p_target_user_id", targetUid)
                put("p_delta", delta)
                put("p_note", note.trim().ifBlank { "Admin adjustment" }.take(240))
                put("p_request_id", SupabaseHttpClient.newRequestId("adj"))
            }
            val resp = SupabaseHttpClient.rpc("admin_adjust_balance", params)
            if (!resp.isSuccessful) {
                return Result.failure(IllegalStateException(resp.errorMessage("Balance adjustment failed.")))
            }
            val obj = resp.asJsonObject()
            val newBal = obj.optLong("new_balance", 0L)
            notifyMutation("users")
            notifyMutation("wallet")
            notifyMutation("admins")
            Result.success(newBal)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun adminSetUserStatus(targetUid: String, status: String): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.patchRest(
            "profiles",
            "id=eq.$targetUid",
            JSONObject().put("status", status)
        )
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to update user status.")))
        else {
            notifyMutation("users")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun adjustNormalAdminLimit(
        targetAdminUid: String,
        mode: String,
        amount: Long,
        note: String
    ): Result<Long> = try {
        requireUserId()
        val roleResp = SupabaseHttpClient.getRest("user_roles", "user_id=eq.$targetAdminUid&select=*")
        val row = roleResp.asJsonArray().optJSONObject(0)
            ?: return Result.failure(IllegalStateException("Normal admin not found."))
        val before = row.optLong("admin_balance", 0L).coerceAtLeast(0L)
        val computed = when (mode.uppercase()) {
            "ADD" -> (before + amount).coerceIn(0L, 100_000_000_000L)
            "REDUCE" -> (before - amount).coerceIn(0L, 100_000_000_000L)
            "SET" -> amount.coerceIn(0L, 100_000_000_000L)
            else -> before
        }
        val rpcResp = SupabaseHttpClient.rpc(
            "admin_upsert_role",
            JSONObject().apply {
                put("p_target_user_id", targetAdminUid)
                put("p_email", row.optString("email", ""))
                put("p_display_name", row.optString("display_name", ""))
                put("p_username", row.optString("username").ifBlank { JSONObject.NULL })
                put("p_admin_tier", "normal")
                put("p_admin_balance", computed)
                put("p_disabled", row.optBoolean("disabled", false))
            }
        )
        if (!rpcResp.isSuccessful) Result.failure(IllegalStateException(rpcResp.errorMessage("Failed to update admin limit.")))
        else {
            notifyMutation("admins")
            Result.success(computed)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun toggleNormalAdminDisabled(targetAdminUid: String, disabled: Boolean): Result<Unit> = try {
        requireUserId()
        val roleResp = SupabaseHttpClient.getRest("user_roles", "user_id=eq.$targetAdminUid&select=*")
        val row = roleResp.asJsonArray().optJSONObject(0)
            ?: return Result.failure(IllegalStateException("Normal admin not found."))
        val rpcResp = SupabaseHttpClient.rpc(
            "admin_upsert_role",
            JSONObject().apply {
                put("p_target_user_id", targetAdminUid)
                put("p_email", row.optString("email", ""))
                put("p_display_name", row.optString("display_name", ""))
                put("p_username", row.optString("username").ifBlank { JSONObject.NULL })
                put("p_admin_tier", row.optString("admin_tier", "normal"))
                put("p_admin_balance", row.optLong("admin_balance", 0L))
                put("p_disabled", disabled)
            }
        )
        if (!rpcResp.isSuccessful) Result.failure(IllegalStateException(rpcResp.errorMessage("Failed to update admin status.")))
        else {
            notifyMutation("admins")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun removeNormalAdmin(targetAdminUid: String): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.deleteRest("user_roles", "user_id=eq.$targetAdminUid")
        SupabaseHttpClient.patchRest("profiles", "id=eq.$targetAdminUid", JSONObject().put("role", "player"))
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to remove admin.")))
        else {
            notifyMutation("admins")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    // --- PART E: SERVER-SIDE BALANCE RECONCILIATION ---

    suspend fun verifyUserBalance(targetUid: String): Result<JSONObject> = try {
        requireUserId()
        val resp = SupabaseHttpClient.rpc("verify_user_balance", JSONObject().put("p_user_id", targetUid))
        if (resp.isSuccessful) Result.success(resp.asJsonObject())
        else Result.failure(IllegalStateException(resp.errorMessage("Balance verification failed.")))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun checkAllWalletMismatches(): Result<JSONObject> = try {
        requireUserId()
        val resp = SupabaseHttpClient.rpc("check_all_wallet_mismatches")
        if (resp.isSuccessful) Result.success(resp.asJsonObject())
        else Result.failure(IllegalStateException(resp.errorMessage("Mismatch check failed.")))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    // --- TELEGRAM & PAYMENT METHODS ---

    fun observeTelegramConfig(): Flow<TelegramBotConfig> =
        polledOnDemandFlow(topicFilter = setOf("telegram"), intervalMs = 60_000L) {
            val resp = SupabaseHttpClient.getRest("integration_settings", "id=eq.telegram&select=*")
            val row = resp.asJsonArray().optJSONObject(0)
            if (row != null) SupabaseMappers.mapTelegram(row) else TelegramBotConfig()
        }

    suspend fun saveTelegramConfig(
        enabled: Boolean,
        botToken: String,
        chatId: String,
        notifyDeposit: Boolean,
        notifyWithdraw: Boolean
    ): Result<Unit> = try {
        val uid = requireUserId()
        val payload = JSONObject().apply {
            put("id", "telegram")
            put("enabled", enabled)
            put("bot_token", botToken.trim().take(140))
            put("chat_id", chatId.trim().take(64))
            put("notify_deposit", notifyDeposit)
            put("notify_withdraw", notifyWithdraw)
            put("updated_by", uid)
            put("updated_at", SupabaseHttpClient.nowIsoUtc())
        }
        val resp = SupabaseHttpClient.postRest("integration_settings", payload, prefer = "resolution=merge-duplicates,return=minimal", queryParams = "on_conflict=id")
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to save Telegram settings.")))
        else {
            notifyMutation("telegram")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun sendTestTelegramAlert(): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.rpc("send_test_telegram")
        if (resp.isSuccessful) Result.success(Unit)
        else Result.failure(IllegalStateException(resp.errorMessage("Telegram test failed.")))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun savePaymentMethod(
        existingId: String?,
        name: String,
        accountHolderName: String,
        accountNumber: String,
        notes: String?,
        depositEnabled: Boolean,
        withdrawEnabled: Boolean,
        existingCreatedAt: Timestamp?
    ): Result<Unit> = try {
        val uid = requireUserId()
        val payload = JSONObject().apply {
            put("name", name.trim().take(60))
            put("account_holder_name", accountHolderName.trim().take(80))
            put("account_number", accountNumber.trim().ifBlank { "-" }.take(80))
            if (!notes.isNullOrBlank()) put("notes", notes.trim().take(300)) else put("notes", JSONObject.NULL)
            put("deposit_enabled", depositEnabled)
            put("withdraw_enabled", withdrawEnabled)
            put("updated_by", uid)
            put("updated_at", SupabaseHttpClient.nowIsoUtc())
        }
        val resp = if (existingId.isNullOrBlank()) {
            SupabaseHttpClient.postRest("payment_methods", payload, prefer = "return=minimal")
        } else {
            SupabaseHttpClient.patchRest("payment_methods", "id=eq.$existingId", payload)
        }
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to save payment method.")))
        else {
            cachedPaymentMethods.value = fetchPaymentMethodsFresh()
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun deletePaymentMethod(methodId: String): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.deleteRest("payment_methods", "id=eq.$methodId")
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to delete payment method.")))
        else {
            cachedPaymentMethods.value = fetchPaymentMethodsFresh()
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    // --- NOTIFICATIONS ---

    fun observeUserNotifications(uid: String): Flow<List<AppNotification>> = channelFlow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        var own = mutableListOf<AppNotification>()
        var all = mutableListOf<AppNotification>()

        suspend fun emitMerged() {
            val merged = (own + all)
                .distinctBy { it.id }
                .sortedByDescending { it.createdAt?.seconds ?: Long.MAX_VALUE }
                .take(30)
            send(merged)
        }

        val r1 = SupabaseHttpClient.getRest("notifications", "target_uid=eq.$uid&select=*&order=created_at.desc&limit=20")
        val r2 = SupabaseHttpClient.getRest("notifications", "target_type=eq.ALL&select=*&order=created_at.desc&limit=20")
        SupabaseMappers.mapArray(r1.asJsonArray()) { own.add(SupabaseMappers.mapNotification(it)) }
        SupabaseMappers.mapArray(r2.asJsonArray()) { all.add(SupabaseMappers.mapNotification(it)) }
        emitMerged()

        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "notifs_self_$uid",
                table = "notifications",
                filter = "target_uid=eq.$uid",
                event = "INSERT"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                own.add(0, SupabaseMappers.mapNotification(rec))
                own = own.distinctBy { it.id }.take(20).toMutableList()
                emitMerged()
            }
        }
        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "notifs_all_$uid",
                table = "notifications",
                filter = "target_type=eq.ALL",
                event = "INSERT"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                all.add(0, SupabaseMappers.mapNotification(rec))
                all = all.distinctBy { it.id }.take(20).toMutableList()
                emitMerged()
            }
        }
    }

    fun observeAllNotifications(): Flow<List<AppNotification>> =
        polledOnDemandFlow(topicFilter = setOf("notifications"), intervalMs = 30_000L) {
            val resp = SupabaseHttpClient.getRest("notifications", "select=*&order=created_at.desc&limit=50")
            val list = ArrayList<AppNotification>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapNotification(it)) }
            list
        }

    suspend fun sendCustomNotification(
        targetType: String,
        targetUid: String,
        targetName: String,
        category: String,
        title: String,
        body: String,
        badgeText: String?
    ): Result<Unit> = try {
        val adminUid = requireUserId()
        val safeTargetType = if (targetType == "USER") "USER" else "ALL"
        val payload = JSONObject().apply {
            put("target_type", safeTargetType)
            put("target_uid", if (safeTargetType == "USER") targetUid.trim() else JSONObject.NULL)
            put("target_name", if (safeTargetType == "USER") targetName.trim().take(80) else "All Users")
            put("category", category)
            put("title", title.trim().take(100))
            put("body", body.trim().take(500))
            put("badge_text", badgeText?.trim()?.takeIf { it.isNotEmpty() } ?: category)
            put("sender_uid", adminUid)
        }
        val resp = SupabaseHttpClient.postRest("notifications", payload, prefer = "return=minimal")
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to send notification.")))
        else {
            notifyMutation("notifications")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun deleteNotification(notifId: String): Result<Unit> = try {
        requireUserId()
        val resp = SupabaseHttpClient.deleteRest("notifications", "id=eq.$notifId")
        if (!resp.isSuccessful) Result.failure(IllegalStateException(resp.errorMessage("Failed to delete notification.")))
        else {
            notifyMutation("notifications")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    // --- CUSTOMER SUPPORT CHAT ---

    fun observeUserSupportChat(uid: String): Flow<SupportChat?> =
        polledOnDemandFlow(topicFilter = setOf("support"), intervalMs = 20_000L) {
            val resp = SupabaseHttpClient.getRest("support_chats", "chat_id=eq.$uid&select=*")
            resp.asJsonArray().optJSONObject(0)?.let { SupabaseMappers.mapSupportChat(it) }
        }

    fun observeSupportMessages(chatId: String): Flow<List<SupportMessage>> = channelFlow {
        var list = mutableListOf<SupportMessage>()
        suspend fun loadInitial() {
            val resp = SupabaseHttpClient.getRest("support_messages", "chat_id=eq.$chatId&select=*&order=created_at.asc&limit=100")
            if (resp.isSuccessful) {
                val items = ArrayList<SupportMessage>()
                SupabaseMappers.mapArray(resp.asJsonArray()) { items.add(SupabaseMappers.mapSupportMessage(it)) }
                list = items
                send(list.toList())
            }
        }
        loadInitial()
        launch {
            SupabaseRealtimeClient.subscribePostgresChanges(
                channelTopic = "support_msg_$chatId",
                table = "support_messages",
                filter = "chat_id=eq.$chatId",
                event = "INSERT"
            ).collect { ev ->
                val rec = ev.newRecord ?: return@collect
                val msg = SupabaseMappers.mapSupportMessage(rec)
                if (list.none { it.id == msg.id }) {
                    list.add(msg)
                    send(list.toList())
                }
            }
        }
        launch {
            mutationTicks.collect { topic ->
                if (topic == "support") runCatching { loadInitial() }
            }
        }
    }

    fun observeAllSupportChats(): Flow<List<SupportChat>> =
        polledOnDemandFlow(topicFilter = setOf("support"), intervalMs = 20_000L) {
            val resp = SupabaseHttpClient.getRest("support_chats", "select=*&order=updated_at.desc&limit=40")
            val list = ArrayList<SupportChat>()
            SupabaseMappers.mapArray(resp.asJsonArray()) { list.add(SupabaseMappers.mapSupportChat(it)) }
            list
        }

    suspend fun sendUserSupportMessage(
        chatId: String,
        userName: String,
        userEmail: String,
        avatarUrl: String?,
        text: String,
        wasClosed: Boolean,
        wasLive: Boolean
    ): Result<Unit> = try {
        val uid = requireUserId()
        val cleanText = text.trim().take(2000)
        require(cleanText.isNotEmpty()) { "Message cannot be empty." }
        val nowIso = SupabaseHttpClient.nowIsoUtc()
        val existingResp = SupabaseHttpClient.getRest("support_chats", "chat_id=eq.$chatId&select=unread_for_admin")
        val prevUnread = existingResp.asJsonArray().optJSONObject(0)?.optLong("unread_for_admin", 0L) ?: 0L

        SupabaseHttpClient.postRest(
            "support_chats",
            JSONObject().apply {
                put("chat_id", chatId)
                put("user_id", uid)
                put("user_name", userName.trim().ifBlank { "Nova Player" }.take(80))
                put("user_email", userEmail.trim().take(120))
                if (!avatarUrl.isNullOrBlank()) put("avatar_url", avatarUrl.take(500)) else put("avatar_url", JSONObject.NULL)
                put("platform", "Android")
                put("mode", "LIVE")
                put("status", "OPEN")
                put("last_message", cleanText.take(200))
                put("last_sender_role", "USER")
                put("unread_for_admin", prevUnread + 1L)
                put("unread_for_user", 0L)
                put("live_requested_at", nowIso)
                put("closed_at", JSONObject.NULL)
                put("closed_by", JSONObject.NULL)
                put("updated_at", nowIso)
            },
            prefer = "resolution=merge-duplicates,return=minimal",
            queryParams = "on_conflict=chat_id"
        )
        val msgResp = SupabaseHttpClient.postRest(
            "support_messages",
            JSONObject().apply {
                put("chat_id", chatId)
                put("sender_uid", uid)
                put("sender_role", "USER")
                put("sender_name", userName.trim().ifBlank { "Nova Player" }.take(80))
                put("text", cleanText)
            },
            prefer = "return=minimal"
        )
        if (!msgResp.isSuccessful) Result.failure(IllegalStateException(msgResp.errorMessage("Failed to send message.")))
        else {
            notifyMutation("support")
            Result.success(Unit)
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun appendSupportMessage(
        chatId: String,
        senderUid: String,
        senderRole: String,
        senderName: String,
        text: String,
        updateLastMessage: Boolean = true,
        incrementUserUnread: Boolean = false
    ): Result<Unit> = try {
        requireUserId()
        val cleanText = text.trim().take(2000)
        if (cleanText.isEmpty()) return Result.success(Unit)
        SupabaseHttpClient.postRest(
            "support_messages",
            JSONObject().apply {
                put("chat_id", chatId)
                put("sender_uid", senderUid)
                put("sender_role", senderRole)
                put("sender_name", senderName.trim().ifBlank { senderRole }.take(80))
                put("text", cleanText)
            },
            prefer = "return=minimal"
        )
        if (updateLastMessage) {
            val patch = JSONObject().apply {
                put("last_message", cleanText.take(200))
                put("last_sender_role", senderRole)
                put("updated_at", SupabaseHttpClient.nowIsoUtc())
            }
            if (incrementUserUnread) {
                val cur = SupabaseHttpClient.getRest("support_chats", "chat_id=eq.$chatId&select=unread_for_user")
                    .asJsonArray().optJSONObject(0)?.optLong("unread_for_user", 0L) ?: 0L
                patch.put("unread_for_user", cur + 1L)
            }
            SupabaseHttpClient.patchRest("support_chats", "chat_id=eq.$chatId", patch)
        }
        notifyMutation("support")
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun escalateSupportChatToLive(
        chatId: String,
        userName: String,
        userEmail: String,
        avatarUrl: String?,
        connectedSystemMessage: String
    ): Result<Boolean> = try {
        val uid = requireUserId()
        val nowIso = SupabaseHttpClient.nowIsoUtc()
        val existing = SupabaseHttpClient.getRest("support_chats", "chat_id=eq.$chatId&select=mode,status,unread_for_admin")
            .asJsonArray().optJSONObject(0)
        val alreadyLiveOpen = existing != null &&
            existing.optString("mode") == "LIVE" &&
            existing.optString("status") == "OPEN"
        val prevUnread = existing?.optLong("unread_for_admin", 0L) ?: 0L
        SupabaseHttpClient.postRest(
            "support_chats",
            JSONObject().apply {
                put("chat_id", chatId)
                put("user_id", uid)
                put("user_name", userName.trim().ifBlank { "Nova Player" }.take(80))
                put("user_email", userEmail.trim().take(120))
                if (!avatarUrl.isNullOrBlank()) put("avatar_url", avatarUrl.take(500)) else put("avatar_url", JSONObject.NULL)
                put("platform", "Android")
                put("mode", "LIVE")
                put("status", "OPEN")
                put("last_message", connectedSystemMessage.trim().take(200))
                put("last_sender_role", "SYSTEM")
                put("unread_for_admin", prevUnread + if (alreadyLiveOpen) 0L else 1L)
                put("unread_for_user", 0L)
                put("live_requested_at", nowIso)
                put("updated_at", nowIso)
            },
            prefer = "resolution=merge-duplicates,return=minimal",
            queryParams = "on_conflict=chat_id"
        )
        if (!alreadyLiveOpen) {
            SupabaseHttpClient.postRest(
                "support_messages",
                JSONObject().apply {
                    put("chat_id", chatId)
                    put("sender_uid", uid)
                    put("sender_role", "SYSTEM")
                    put("sender_name", "NovaKeno Support")
                    put("text", connectedSystemMessage.trim().take(2000))
                },
                prefer = "return=minimal"
            )
            notifyMutation("support")
        }
        Result.success(!alreadyLiveOpen)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun markSupportReadForUser(chatId: String): Result<Unit> = try {
        requireUserId()
        SupabaseHttpClient.patchRest("support_chats", "chat_id=eq.$chatId", JSONObject().put("unread_for_user", 0L))
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun markSupportReadForAdmin(chatId: String): Result<Unit> = try {
        requireUserId()
        SupabaseHttpClient.patchRest("support_chats", "chat_id=eq.$chatId", JSONObject().put("unread_for_admin", 0L))
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun adminSendSupportReply(
        chatId: String,
        adminUid: String,
        adminName: String,
        text: String
    ): Result<Unit> = try {
        requireUserId()
        val cleanText = text.trim().take(2000)
        require(cleanText.isNotEmpty()) { "Reply cannot be empty." }
        val curUnread = SupabaseHttpClient.getRest("support_chats", "chat_id=eq.$chatId&select=unread_for_user")
            .asJsonArray().optJSONObject(0)?.optLong("unread_for_user", 0L) ?: 0L
        SupabaseHttpClient.postRest(
            "support_messages",
            JSONObject().apply {
                put("chat_id", chatId)
                put("sender_uid", adminUid)
                put("sender_role", "ADMIN")
                put("sender_name", adminName.trim().ifBlank { "Support Agent" }.take(80))
                put("text", cleanText)
            },
            prefer = "return=minimal"
        )
        SupabaseHttpClient.patchRest(
            "support_chats",
            "chat_id=eq.$chatId",
            JSONObject().apply {
                put("mode", "LIVE")
                put("status", "OPEN")
                put("last_message", cleanText.take(200))
                put("last_sender_role", "ADMIN")
                put("unread_for_admin", 0L)
                put("unread_for_user", curUnread + 1L)
                put("updated_at", SupabaseHttpClient.nowIsoUtc())
            }
        )
        notifyMutation("support")
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun adminCloseSupportChat(
        chatId: String,
        adminUid: String,
        closedSystemMessage: String
    ): Result<Unit> = closeSupportChat(chatId, adminUid, "NovaKeno Support", closedSystemMessage, resetUserUnread = false)

    suspend fun userCloseSupportChat(
        chatId: String,
        closedSystemMessage: String,
        preGeneratedEndMessageId: String? = null
    ): Result<Unit> = closeSupportChat(chatId, requireUserId(), "Support", closedSystemMessage, resetUserUnread = true)

    private suspend fun closeSupportChat(
        chatId: String,
        actorUid: String,
        senderName: String,
        closedSystemMessage: String,
        resetUserUnread: Boolean
    ): Result<Unit> = try {
        val nowIso = SupabaseHttpClient.nowIsoUtc()
        val cleanMsg = closedSystemMessage.trim().take(2000)
        SupabaseHttpClient.postRest(
            "support_messages",
            JSONObject().apply {
                put("chat_id", chatId)
                put("sender_uid", actorUid)
                put("sender_role", "SYSTEM")
                put("sender_name", senderName)
                put("text", cleanMsg)
            },
            prefer = "return=minimal"
        )
        SupabaseHttpClient.patchRest(
            "support_chats",
            "chat_id=eq.$chatId",
            JSONObject().apply {
                put("status", "CLOSED")
                put("mode", "LIVE")
                put("last_message", cleanMsg.take(200))
                put("last_sender_role", "SYSTEM")
                put("unread_for_admin", 0L)
                if (resetUserUnread) put("unread_for_user", 0L)
                put("closed_at", nowIso)
                put("closed_by", actorUid)
                put("updated_at", nowIso)
            }
        )
        notifyMutation("support")
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    // --- HELPER: BOUNDED ON-DEMAND FLOW (ZERO WHOLE-TABLE REALTIME SUBSCRIPTIONS) ---

    private fun <T> polledOnDemandFlow(
        topicFilter: Set<String>,
        intervalMs: Long,
        loader: suspend () -> T
    ): Flow<T> = channelFlow {
        suspend fun emitFresh() {
            runCatching { loader() }.onSuccess { send(it) }
        }
        emitFresh()
        launch {
            mutationTicks.collect { topic ->
                if (topic in topicFilter) emitFresh()
            }
        }
        launch {
            while (isActive) {
                delay(intervalMs)
                emitFresh()
            }
        }
    }
}

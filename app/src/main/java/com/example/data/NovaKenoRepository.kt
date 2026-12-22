package com.example.data

import com.example.model.AdminMember
import com.example.model.AppNotification
import com.example.model.BalanceLog
import com.example.model.BetType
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
import com.example.model.WalletRequestType
import com.example.model.formatIqd
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.SetOptions
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import kotlin.math.max

class NovaKenoRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    companion object {
        const val BOOTSTRAP_ADMIN_EMAIL = "rayanitawfiq@gmail.com"
        const val CONFIG_DOC_ID = "live_settings"
    }

    private fun requireUserId(): String =
        auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")

    suspend fun ensureUserProfile(
        uid: String,
        displayName: String,
        email: String,
        avatarUrl: String?
    ): Result<UserProfile> {
        val docPath = "users/$uid"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user changed during profile sync." }
            val docRef = db.collection("users").document(uid)
            val snap = docRef.get().await()
            if (snap.exists()) {
                val existing = snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    ?: UserProfile(id = uid, userId = uid, displayName = displayName, email = email)
                Result.success(existing)
            } else {
                val cleanName = displayName.trim().ifBlank { "Nova Player" }.take(50)
                val cleanEmail = email.trim().take(120)
                val payload = mutableMapOf<String, Any>(
                    "userId" to uid,
                    "displayName" to cleanName,
                    "email" to cleanEmail,
                    "role" to "player",
                    "status" to "active",
                    "balance" to 0L,
                    "totalWagered" to 0L,
                    "totalWon" to 0L,
                    "gamesPlayed" to 0L,
                    "gamesWon" to 0L,
                    "bestMultiplier" to 0.0,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (!avatarUrl.isNullOrBlank()) {
                    payload["avatarUrl"] = avatarUrl.take(500)
                }
                docRef.set(payload).await()
                val created = docRef.get().await()
                    .toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    ?: UserProfile(id = uid, userId = uid, displayName = cleanName, email = cleanEmail)
                Result.success(created)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    fun observeUserProfile(uid: String): Flow<UserProfile?> = flow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val path = "users/$uid"
        emitAll(
            db.collection("users").document(uid)
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    } else null
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, uid)
                    throw error
                }
        )
    }

    fun observeAdminMember(uid: String, email: String?): Flow<AdminMember?> = flow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val isBootstrapPro = email?.equals(BOOTSTRAP_ADMIN_EMAIL, ignoreCase = true) == true &&
            auth.currentUser?.isEmailVerified == true
        if (isBootstrapPro) {
            emit(
                AdminMember(
                    id = uid,
                    email = email.orEmpty(),
                    displayName = auth.currentUser?.displayName ?: "Admin Pro",
                    adminTier = "pro",
                    adminBalance = 0L,
                    disabled = false
                )
            )
            return@flow
        }
        val path = "admins/$uid"
        emitAll(
            db.collection("admins").document(uid)
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(AdminMember::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?.copy(id = snap.id)
                    } else null
                }
                .catch { error ->
                    val fsErr = extractFirestoreError(error)
                    if (fsErr == null && error is CancellationException) throw error
                    if (fsErr?.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                        logStreamErrorIfActive(error, OperationType.GET, path, uid)
                    }
                    emit(null)
                }
        )
    }

    fun observeIsAdmin(uid: String, email: String?): Flow<Boolean> =
        observeAdminMember(uid, email).map { member -> member != null && !member.disabled }

    fun observeUserTickets(uid: String): Flow<List<KenoTicket>> = flow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val path = "users/$uid/tickets"
        emitAll(
            db.collection("users").document(uid).collection("tickets")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(60)
                .snapshots()
                .map { snap ->
                    snap.toObjects(KenoTicket::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeRecentRounds(): Flow<List<KenoRound>> = flow {
        val uid = requireUserId()
        val path = "keno_rounds"
        emitAll(
            db.collection(path)
                .orderBy("roundNumber", Query.Direction.DESCENDING)
                .limit(20)
                .snapshots()
                .map { snap ->
                    snap.toObjects(KenoRound::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeGameConfig(): Flow<GameConfig> = flow {
        val uid = requireUserId()
        val path = "game_config/$CONFIG_DOC_ID"
        emitAll(
            db.collection("game_config").document(CONFIG_DOC_ID)
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(GameConfig::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?: GameConfig()
                    } else GameConfig()
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.GET, path, uid)
                    throw error
                }
        )
    }

    fun observePublicGameConfig(): Flow<GameConfig> =
        db.collection("game_config").document(CONFIG_DOC_ID)
            .snapshots()
            .map { snap ->
                if (snap.exists()) {
                    snap.toObject(GameConfig::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        ?: GameConfig()
                } else GameConfig()
            }
            .catch { emit(GameConfig()) }

    /**
     * Places one or multiple staged Keno tickets (sets) for the active synchronized round.
     * Enforces minimum 1,000 IQD per set.
     */
    suspend fun placeMultiTicketsForRound(
        uid: String,
        currentProfile: UserProfile,
        roundNumber: Long,
        drafts: List<StagedTicketDraft>,
        config: GameConfig = GameConfig()
    ): Result<Int> {
        val path = "users/$uid/tickets"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            require(currentProfile.status == "active") { "Account is currently suspended." }
            require(drafts.isNotEmpty()) { "Add at least one number set before placing bets." }

            val totalStake = drafts.sumOf { it.stake }
            require(totalStake <= currentProfile.balance) { "Insufficient IQD balance for ${drafts.size} sets." }

            drafts.forEach { d ->
                require(d.selectedNumbers.size in 1..10) { "Each set must have 1 to 10 numbers." }
                require(d.stake in config.minStake..config.maxStake) {
                    "Stake must be ${formatIqd(config.minStake)} – ${formatIqd(config.maxStake)} per set."
                }
            }

            db.runTransaction { tx ->
                val userRef = db.collection("users").document(uid)
                val roundStatsRef = userRef.collection("round_stats").document("round_$roundNumber")
                val userSnap = tx.get(userRef)
                val statsSnap = tx.get(roundStatsRef)
                val bal = userSnap.getLong("balance") ?: currentProfile.balance
                val wagered = userSnap.getLong("totalWagered") ?: currentProfile.totalWagered
                val userStatus = userSnap.getString("status") ?: currentProfile.status
                check(userStatus == "active") { "Account is currently suspended." }
                check(bal >= totalStake) { "Insufficient IQD balance for ${drafts.size} sets." }

                val prevCount = (statsSnap.getLong("betsCount") ?: 0L).toInt()
                val prevStake = statsSnap.getLong("totalStake") ?: 0L
                val nextCount = prevCount + drafts.size
                val nextStake = prevStake + totalStake
                check(nextCount <= config.maxBetsPerUserPerRound) {
                    "Sorry, you cannot buy more than ${config.maxBetsPerUserPerRound} sets."
                }
                check(nextStake <= config.maxStakePerUserPerRound) {
                    val remAmt = (config.maxStakePerUserPerRound - prevStake).coerceAtLeast(0L)
                    val remSets = (config.maxBetsPerUserPerRound - prevCount).coerceAtLeast(0)
                    "Round limit exceeded. You can still bet ${formatIqd(remAmt)} or $remSets more sets."
                }

                tx.set(
                    roundStatsRef,
                    mapOf(
                        "roundNumber" to roundNumber,
                        "betsCount" to nextCount,
                        "totalStake" to nextStake,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )

                val ticketsColl = userRef.collection("tickets")
                drafts.forEach { draft ->
                    val cleanNums = draft.selectedNumbers.distinct().filter { it in 1..80 }.sorted()
                    val docRef = ticketsColl.document()
                    tx.set(
                        docRef,
                        mapOf(
                            "userId" to uid,
                            "roundNumber" to roundNumber,
                            "selectedNumbers" to cleanNums,
                            "drawnNumbers" to emptyList<Int>(),
                            "matchedNumbers" to emptyList<Int>(),
                            "stake" to draft.stake,
                            "multiplier" to 0.0,
                            "betType" to draft.betType.name,
                            "payout" to 0L,
                            "rawPayout" to 0L,
                            "reductionPercent" to 0.0,
                            "combinations" to 1,
                            "stakePerCombo" to draft.stake,
                            "groupSize" to 0,
                            "status" to "PENDING",
                            "createdAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }

                tx.update(
                    userRef,
                    mapOf(
                        "balance" to (bal - totalStake).coerceAtLeast(0L),
                        "totalWagered" to (wagered + totalStake),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()
            Result.success(drafts.size)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun saveTermsAccepted(uid: String): Result<Unit> {
        val path = "users/$uid"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid)
            db.collection("users").document(uid).update(
                mapOf(
                    "termsAcceptedAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    /**
     * Gets or atomically creates the deterministic global live round document `round_{roundNumber}`
     * so ALL players across ALL devices watch the exact same 20 balls!
     */
    suspend fun getOrCreateGlobalRound(
        roundNumber: Long,
        boostMultiplier: Double
    ): Result<KenoRound> {
        val roundId = "round_$roundNumber"
        val path = "keno_rounds/$roundId"
        return try {
            val uid = requireUserId()
            val roundRef = db.collection("keno_rounds").document(roundId)
            val existingSnap = roundRef.get().await()
            if (existingSnap.exists()) {
                val round = existingSnap.toObject(KenoRound::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                if (round != null && round.drawnNumbers.size == 20) {
                    return Result.success(round)
                }
            }

            val drawn = KenoPayoutEngine.drawTwentyNumbersInOrder()
            val payload = mapOf(
                "roundNumber" to roundNumber,
                "drawnNumbers" to drawn,
                "status" to "COMPLETED",
                "boostMultiplier" to boostMultiplier.coerceIn(1.0, KenoPayoutEngine.MAX_BOOST_MULTIPLIER),
                "totalPool" to 0L,
                "createdByUid" to uid,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            try {
                roundRef.set(payload).await()
                val created = roundRef.get().await()
                    .toObject(KenoRound::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    ?: KenoRound(id = roundId, roundNumber = roundNumber, drawnNumbers = drawn, status = "COMPLETED")
                Result.success(created)
            } catch (writeErr: Exception) {
                // Another player may have just created round_{roundNumber} concurrently -> read authoritative doc
                val fallbackSnap = roundRef.get().await()
                val round = fallbackSnap.toObject(KenoRound::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                if (round != null && round.drawnNumbers.size == 20) {
                    Result.success(round)
                } else {
                    throw writeErr
                }
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    /**
     * Settles all PENDING tickets belonging to the signed-in player for `roundNumber`.
     */
    suspend fun settlePendingTicketsForRound(
        uid: String,
        currentProfile: UserProfile,
        roundNumber: Long,
        drawnNumbers: List<Int>,
        boostMultiplier: Double,
        config: GameConfig = GameConfig()
    ): Result<Long> {
        val path = "users/$uid/tickets"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid)
            if (drawnNumbers.size != 20) return Result.success(0L)

            val pendingSnap = db.collection("users").document(uid).collection("tickets")
                .whereEqualTo("roundNumber", roundNumber)
                .whereEqualTo("status", "PENDING")
                .get()
                .await()

            val pendingTickets = pendingSnap.toObjects(KenoTicket::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            if (pendingTickets.isEmpty()) return Result.success(0L)

            val safeBoost = boostMultiplier.coerceIn(1.0, KenoPayoutEngine.MAX_BOOST_MULTIPLIER)
            val plannedById = KenoPayoutEngine.settleRoundPayouts(config, pendingTickets, drawnNumbers, safeBoost)
                .associateBy { it.id }
            var totalPayout = 0L

            for (ticket in pendingTickets) {
                var ticketPayout = 0L
                db.runTransaction { tx ->
                    val userRef = db.collection("users").document(uid)
                    val roundRef = db.collection("keno_rounds").document("round_$roundNumber")
                    val ticketRef = db.collection("users").document(uid).collection("tickets").document(ticket.id)

                    val uSnap = tx.get(userRef)
                    val rSnap = tx.get(roundRef)
                    val tSnap = tx.get(ticketRef)

                    if (!uSnap.exists() || !tSnap.exists() || !rSnap.exists()) return@runTransaction
                    if (tSnap.getString("status") != "PENDING") return@runTransaction
                    if (rSnap.getString("status") != "COMPLETED") return@runTransaction

                    val authDrawn = (rSnap.get("drawnNumbers") as? List<*>)
                        ?.mapNotNull { (it as? Number)?.toInt() }
                        ?.takeIf { it.size == 20 }
                        ?: drawnNumbers
                    val planned = plannedById[ticket.id]
                        ?: KenoPayoutEngine.settleRoundPayouts(config, listOf(ticket), authDrawn, safeBoost).first()
                    val payout = planned.finalPayout.coerceIn(0L, config.maxPayoutPerUserPerRound)
                    val rawPayout = planned.rawPayout.coerceAtLeast(0L)
                    val reductionPercent = planned.reductionPercent
                    val matched = planned.matchedNumbers
                    val mult = planned.multiplier
                    val finalStatus = if (payout > 0L) "WIN" else "LOST"
                    ticketPayout = payout

                    tx.update(
                        ticketRef,
                        mapOf(
                            "drawnNumbers" to authDrawn,
                            "matchedNumbers" to matched,
                            "multiplier" to mult,
                            "payout" to payout,
                            "rawPayout" to rawPayout,
                            "reductionPercent" to reductionPercent,
                            "status" to finalStatus,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )

                    val curBal = (uSnap.getLong("balance") ?: 0L).coerceAtLeast(0L)
                    val curWon = (uSnap.getLong("totalWon") ?: 0L).coerceAtLeast(0L)
                    val curPlayed = (uSnap.getLong("gamesPlayed") ?: 0L).coerceAtLeast(0L)
                    val curGamesWon = (uSnap.getLong("gamesWon") ?: 0L).coerceAtLeast(0L)
                    val curBest = uSnap.getDouble("bestMultiplier") ?: 0.0

                    val userPatch = hashMapOf<String, Any>(
                        "gamesPlayed" to (curPlayed + 1L),
                        "gamesWon" to (curGamesWon + if (payout > 0L) 1L else 0L),
                        "bestMultiplier" to max(curBest, mult),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    if (payout > 0L) {
                        userPatch["balance"] = (curBal + payout).coerceIn(0L, 100_000_000_000L)
                        userPatch["totalWon"] = curWon + payout
                        userPatch["lastSettledTicketId"] = ticket.id
                    }
                    tx.update(userRef, userPatch)
                }.await()
                totalPayout += ticketPayout
            }
            Result.success(totalPayout)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun cancelPendingTicket(
        uid: String,
        ticketId: String,
        roundDurationSeconds: Int
    ): Result<Long> {
        val path = "users/$uid/tickets/$ticketId"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            val dur = roundDurationSeconds.coerceIn(30, 300).toLong()
            val refundedStake = db.runTransaction { tx ->
                val uRef = db.collection("users").document(uid)
                val tRef = uRef.collection("tickets").document(ticketId)
                val uSnap = tx.get(uRef)
                val tSnap = tx.get(tRef)
                check(uSnap.exists() && tSnap.exists()) { "Ticket not found." }
                check(tSnap.getString("status") == "PENDING") { "Only pending tickets can be cancelled." }
                val roundNum = tSnap.getLong("roundNumber") ?: 0L
                val roundEndMs = (roundNum - 839850L + 1L) * dur * 1000L
                val secsLeft = (roundEndMs - System.currentTimeMillis()) / 1000L
                check(secsLeft > 5L) { "Too late to cancel (draw starts in under 5 seconds)." }
                val rRef = db.collection("keno_rounds").document("round_$roundNum")
                val rSnap = tx.get(rRef)
                if (rSnap.exists()) {
                    check(rSnap.getString("status") == "OPEN") { "Round draw has already started." }
                }
                val stake = (tSnap.getLong("stake") ?: 0L).coerceAtLeast(0L)
                val curBal = (uSnap.getLong("balance") ?: 0L).coerceAtLeast(0L)
                tx.update(
                    tRef,
                    mapOf(
                        "status" to "CANCELLED",
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.update(
                    uRef,
                    mapOf(
                        "balance" to (curBal + stake),
                        "lastCancelledTicketId" to ticketId,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                stake
            }.await()
            Result.success(refundedStake)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateNotifsReadAtMs(uid: String, readAtMs: Long): Result<Unit> = try {
        val activeUid = requireUserId()
        check(activeUid == uid)
        db.collection("users").document(uid).update(
            mapOf(
                "notifsReadAtMs" to readAtMs.coerceAtLeast(0L),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun redeemPromoCode(
        uid: String,
        currentBalance: Long,
        rawCode: String
    ): Result<Long> {
        val codeId = rawCode.trim().uppercase().replace(Regex("[^A-Z0-9_\\-]"), "")
        val promoPath = "promo_codes/$codeId"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            require(codeId.length in 3..24) { "Promo code must be 3–24 characters." }

            val promoSnap = db.collection("promo_codes").document(codeId).get().await()
            require(promoSnap.exists()) { "Promo code '$codeId' does not exist." }

            val promo = promoSnap.toObject(PromoCode::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?: error("Invalid promo code payload.")
            require(promo.active) { "Promo code '$codeId' is currently inactive." }
            require(promo.usedCount < promo.maxUses) { "Promo code '$codeId' has reached its redemption limit." }

            val redeemedRef = db.collection("users").document(uid)
                .collection("redeemed_promos").document(codeId)
            val alreadyRedeemed = redeemedRef.get().await().exists()
            require(!alreadyRedeemed) { "You already redeemed '$codeId'." }

            val newBalance = (currentBalance + promo.rewardCoins).coerceAtMost(100_000_000_000L)
            val batch = db.batch()
            batch.update(
                db.collection("promo_codes").document(codeId),
                mapOf(
                    "usedCount" to (promo.usedCount + 1L),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
            batch.set(
                redeemedRef,
                mapOf(
                    "userId" to uid,
                    "code" to codeId,
                    "rewardCoins" to promo.rewardCoins,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            )
            batch.update(
                db.collection("users").document(uid),
                mapOf(
                    "balance" to newBalance,
                    "lastRedeemedCode" to codeId,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
            batch.commit().await()
            Result.success(promo.rewardCoins)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, promoPath)
            Result.failure(e)
        }
    }

    suspend fun updateDisplayName(uid: String, newName: String): Result<Unit> {
        val docPath = "users/$uid"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid)
            val clean = newName.trim()
            require(clean.length in 1..50) { "Name must be 1 to 50 characters." }
            db.collection("users").document(uid).update(
                mapOf(
                    "displayName" to clean,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    // --- ADMIN OPERATIONS ---

    fun observeAllUsers(): Flow<List<UserProfile>> = flow {
        val uid = requireUserId()
        val path = "users"
        emitAll(
            db.collection(path)
                .orderBy("updatedAt", Query.Direction.DESCENDING)
                .limit(50)
                .snapshots()
                .map { snap ->
                    snap.toObjects(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observePromoCodes(): Flow<List<PromoCode>> = flow {
        val uid = requireUserId()
        val path = "promo_codes"
        emitAll(
            db.collection(path)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(50)
                .snapshots()
                .map { snap ->
                    snap.toObjects(PromoCode::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    suspend fun saveGameConfig(
        roundDurationSeconds: Int,
        happyHourMultiplier: Double,
        autoDrawEnabled: Boolean,
        proModeBannerText: String,
        maintenanceMode: Boolean,
        extraConfig: GameConfig? = null
    ): Result<Unit> {
        val path = "game_config/$CONFIG_DOC_ID"
        return try {
            val uid = requireUserId()
            require(roundDurationSeconds in 30..300) { "Round duration must be 30–300 seconds." }
            val safeBoost = happyHourMultiplier.coerceIn(1.0, KenoPayoutEngine.MAX_BOOST_MULTIPLIER)
            val banner = proModeBannerText.trim().take(120)
            val c = extraConfig ?: GameConfig()
            val minS = c.minStake.coerceAtLeast(100L)
            val maxS = c.maxStake.coerceAtLeast(minS)
            val maxBets = c.maxBetsPerUserPerRound.coerceIn(1, 500)
            val maxRoundS = c.maxStakePerUserPerRound.coerceAtLeast(maxS)
            val maxPayU = c.maxPayoutPerUserPerRound.coerceAtLeast(1000L)
            val maxPayR = c.maxPayoutPerRound.coerceAtLeast(maxPayU)

            db.collection("game_config").document(CONFIG_DOC_ID).set(
                mapOf(
                    "roundDurationSeconds" to roundDurationSeconds,
                    "happyHourMultiplier" to safeBoost,
                    "autoDrawEnabled" to autoDrawEnabled,
                    "proModeBannerText" to banner,
                    "maintenanceMode" to maintenanceMode,
                    "depositMaintenance" to c.depositMaintenance,
                    "withdrawMaintenance" to c.withdrawMaintenance,
                    "maintenanceNote" to c.maintenanceNote.trim().take(240),
                    "minStake" to minS,
                    "maxStake" to maxS,
                    "maxBetsPerUserPerRound" to maxBets,
                    "maxStakePerUserPerRound" to maxRoundS,
                    "maxPayoutPerUserPerRound" to maxPayU,
                    "maxPayoutPerRound" to maxPayR,
                    "targetRtp" to c.targetRtp.coerceIn(0.1, 0.99),
                    "ballRevealSeconds" to c.ballRevealSeconds.coerceIn(1, 10),
                    "minDepositIqd" to c.minDepositIqd.coerceAtLeast(500L),
                    "minWithdrawIqd" to c.minWithdrawIqd.coerceAtLeast(500L),
                    "maxWalletIqd" to c.maxWalletIqd.coerceAtLeast(maxOf(c.minDepositIqd, c.minWithdrawIqd)),
                    "contactEmail" to c.contactEmail.trim().ifEmpty { "support@novvabet.com" }.take(120),
                    "termsUpdatedDate" to c.termsUpdatedDate.ifEmpty { "2026-12-22" }.take(40),
                    "payoutTable" to c.toFirestorePayoutTable(),
                    "updatedByUid" to uid,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                SetOptions.merge()
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun saveMaintenanceMode(
        current: GameConfig,
        maintenanceMode: Boolean,
        depositMaintenance: Boolean,
        withdrawMaintenance: Boolean,
        maintenanceNote: String
    ): Result<Unit> {
        val path = "game_config/$CONFIG_DOC_ID"
        return try {
            val uid = requireUserId()
            db.collection("game_config").document(CONFIG_DOC_ID).set(
                mapOf(
                    "roundDurationSeconds" to current.roundDurationSeconds.coerceIn(30, 300),
                    "happyHourMultiplier" to current.happyHourMultiplier.coerceIn(1.0, KenoPayoutEngine.MAX_BOOST_MULTIPLIER),
                    "autoDrawEnabled" to current.autoDrawEnabled,
                    "proModeBannerText" to current.proModeBannerText.trim().take(120),
                    "maintenanceMode" to maintenanceMode,
                    "depositMaintenance" to depositMaintenance,
                    "withdrawMaintenance" to withdrawMaintenance,
                    "maintenanceNote" to maintenanceNote.trim().take(240),
                    "updatedByUid" to uid,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                SetOptions.merge()
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun triggerAdminLiveDraw(
        roundNumber: Long,
        boostMultiplier: Double
    ): Result<KenoRound> = getOrCreateGlobalRound(roundNumber, boostMultiplier)

    suspend fun createPromoCode(
        rawCode: String,
        rewardCoins: Long,
        maxUses: Long
    ): Result<Unit> {
        val codeId = rawCode.trim().uppercase().replace(Regex("[^A-Z0-9_\\-]"), "")
        val path = "promo_codes/$codeId"
        return try {
            val uid = requireUserId()
            require(codeId.length in 3..24) { "Code must be 3–24 alphanumeric characters." }
            require(rewardCoins in 1000L..5_000_000L) { "Reward must be 1,000–5,000,000 IQD." }
            require(maxUses in 1L..10_000L) { "Max uses must be 1–10,000." }

            db.collection("promo_codes").document(codeId).set(
                mapOf(
                    "code" to codeId,
                    "rewardCoins" to rewardCoins,
                    "maxUses" to maxUses,
                    "usedCount" to 0L,
                    "active" to true,
                    "createdByUid" to uid,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun togglePromoCode(codeId: String, active: Boolean): Result<Unit> {
        val path = "promo_codes/$codeId"
        return try {
            requireUserId()
            db.collection("promo_codes").document(codeId).update(
                mapOf(
                    "active" to active,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deletePromoCode(codeId: String): Result<Unit> {
        val path = "promo_codes/$codeId"
        return try {
            requireUserId()
            db.collection("promo_codes").document(codeId).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    suspend fun adminAdjustUserBalance(targetUid: String, newBalance: Long): Result<Unit> {
        val path = "users/$targetUid"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email.orEmpty().take(120)
            val clamped = newBalance.coerceIn(0L, 100_000_000_000L)
            db.runTransaction { tx ->
                val userRef = db.collection("users").document(targetUid)
                val snap = tx.get(userRef)
                check(snap.exists()) { "Player profile not found." }
                val before = snap.getLong("balance") ?: 0L
                val delta = clamped - before
                val userName = (snap.getString("displayName") ?: "Player").take(60)
                tx.update(
                    userRef,
                    mapOf(
                        "balance" to clamped,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                if (delta != 0L) {
                    val logRef = db.collection("balance_logs").document()
                    tx.set(
                        logRef,
                        mapOf(
                            "userId" to targetUid,
                            "userName" to userName,
                            "delta" to delta,
                            "balanceBefore" to before,
                            "balanceAfter" to clamped,
                            "note" to "Admin adjustment",
                            "adminUid" to adminUid,
                            "adminEmail" to adminEmail,
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
            }.await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminAdjustUserBalanceDelta(
        targetUid: String,
        delta: Long,
        note: String,
        enforceNormalAdminLimit: Boolean = false
    ): Result<Long> {
        val path = "users/$targetUid"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email.orEmpty().take(120)
            require(delta != 0L && delta in -100_000_000_000L..100_000_000_000L) {
                "Enter a non-zero IQD amount."
            }
            val cleanNote = note.trim().ifBlank { "Admin adjustment" }.take(240)
            val afterBalance = db.runTransaction { tx ->
                val userRef = db.collection("users").document(targetUid)
                val snap = tx.get(userRef)
                check(snap.exists()) { "Player profile not found." }
                val before = (snap.getLong("balance") ?: 0L).coerceAtLeast(0L)
                val after = (before + delta).coerceIn(0L, 100_000_000_000L)
                val actualDelta = after - before
                check(actualDelta != 0L) { "Balance is already at the limit." }
                val userName = (snap.getString("displayName") ?: "Player").take(60)

                if (enforceNormalAdminLimit) {
                    val createdBy = snap.getString("createdByUid") ?: ""
                    check(createdBy == adminUid) { "You can only manage users you created." }
                    val adminRef = db.collection("admins").document(adminUid)
                    val adminSnap = tx.get(adminRef)
                    check(adminSnap.exists()) { "Admin account not found." }
                    check(adminSnap.getBoolean("disabled") != true) { "Your admin account is disabled." }
                    val curLimit = (adminSnap.getLong("adminBalance") ?: 0L).coerceAtLeast(0L)
                    if (actualDelta > 0L) {
                        check(curLimit >= actualDelta) {
                            "Insufficient admin credit limit (Remaining: ${formatIqd(curLimit)})."
                        }
                    }
                    val nextLimit = (curLimit - actualDelta).coerceAtLeast(0L)
                    tx.update(
                        adminRef,
                        mapOf(
                            "adminBalance" to nextLimit,
                            "lastTxUserId" to targetUid,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }

                tx.update(
                    userRef,
                    mapOf(
                        "balance" to after,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                val logRef = db.collection("balance_logs").document()
                tx.set(
                    logRef,
                    mapOf(
                        "userId" to targetUid,
                        "userName" to userName,
                        "delta" to actualDelta,
                        "balanceBefore" to before,
                        "balanceAfter" to after,
                        "note" to cleanNote,
                        "logType" to "ADMIN_ADJUST",
                        "adminUid" to adminUid,
                        "adminEmail" to adminEmail,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
                after
            }.await()
            Result.success(afterBalance)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    fun observeBalanceLogs(): Flow<List<BalanceLog>> = flow {
        val uid = requireUserId()
        val path = "balance_logs"
        emitAll(
            db.collection(path)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(40)
                .snapshots()
                .map { snap ->
                    snap.toObjects(BalanceLog::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    emit(emptyList())
                }
        )
    }

    fun observeTelegramConfig(): Flow<TelegramBotConfig> = flow {
        val uid = requireUserId()
        val path = "integration_settings/telegram"
        emitAll(
            db.collection("integration_settings").document("telegram")
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(TelegramBotConfig::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?: TelegramBotConfig()
                    } else TelegramBotConfig()
                }
                .catch { error ->
                    val fsErr = extractFirestoreError(error)
                    if (fsErr == null && error is CancellationException) throw error
                    if (fsErr?.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                        logStreamErrorIfActive(error, OperationType.GET, path, uid)
                    }
                    emit(TelegramBotConfig())
                }
        )
    }

    suspend fun saveTelegramConfig(
        enabled: Boolean,
        botToken: String,
        chatId: String,
        notifyDeposit: Boolean,
        notifyWithdraw: Boolean
    ): Result<Unit> {
        val path = "integration_settings/telegram"
        return try {
            val uid = requireUserId()
            val cleanToken = botToken.trim().take(140)
            val cleanChatId = chatId.trim().take(64)
            if (enabled) {
                require(cleanToken.isNotEmpty() && cleanChatId.isNotEmpty()) {
                    "Enter both Bot Token and Chat ID before enabling alerts."
                }
            }
            db.collection("integration_settings").document("telegram").set(
                mapOf(
                    "enabled" to enabled,
                    "botToken" to cleanToken,
                    "chatId" to cleanChatId,
                    "notifyDeposit" to notifyDeposit,
                    "notifyWithdraw" to notifyWithdraw,
                    "updatedByUid" to uid,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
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
    ): Result<Unit> {
        val path = "payment_methods"
        return try {
            val uid = requireUserId()
            val cleanName = name.trim().take(60)
            val cleanHolder = accountHolderName.trim().take(80)
            val rawAccount = accountNumber.trim().take(80)
            val cleanAccount = if (rawAccount.isEmpty() && !depositEnabled) "-" else rawAccount
            val cleanNotes = notes?.trim()?.takeIf { it.isNotEmpty() }?.take(300)
            require(cleanName.isNotEmpty()) { "Payment method name is required." }
            require(cleanAccount.isNotEmpty()) { "Account / wallet number is required for deposit methods." }

            val docRef = if (existingId.isNullOrBlank()) {
                db.collection(path).document()
            } else {
                db.collection(path).document(existingId)
            }
            val payload = mutableMapOf<String, Any>(
                "name" to cleanName,
                "accountHolderName" to cleanHolder,
                "accountNumber" to cleanAccount,
                "depositEnabled" to depositEnabled,
                "withdrawEnabled" to withdrawEnabled,
                "updatedByUid" to uid,
                "createdAt" to (existingCreatedAt ?: FieldValue.serverTimestamp()),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (cleanNotes != null) {
                payload["notes"] = cleanNotes
            }
            docRef.set(payload, com.google.firebase.firestore.SetOptions.merge()).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun deletePaymentMethod(methodId: String): Result<Unit> {
        val path = "payment_methods/$methodId"
        return try {
            requireUserId()
            db.collection("payment_methods").document(methodId).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    suspend fun adminSetUserStatus(targetUid: String, status: String): Result<Unit> {
        val path = "users/$targetUid"
        return try {
            requireUserId()
            require(status in listOf("active", "suspended"))
            db.collection("users").document(targetUid).update(
                mapOf(
                    "status" to status,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- WALLET DEPOSIT & WITHDRAW REQUESTS ---

    fun observeUserWalletRequests(uid: String): Flow<List<WalletRequest>> = flow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val path = "wallet_requests"
        emitAll(
            db.collection(path)
                .whereEqualTo("userId", uid)
                .limit(30)
                .snapshots()
                .map { snap ->
                    snap.toObjects(WalletRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeAllWalletRequests(): Flow<List<WalletRequest>> = flow {
        val uid = requireUserId()
        val path = "wallet_requests"
        emitAll(
            db.collection(path)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(50)
                .snapshots()
                .map { snap ->
                    snap.toObjects(WalletRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observePaymentMethods(): Flow<List<PaymentMethod>> = flow {
        val uid = requireUserId()
        val path = "payment_methods"
        emitAll(
            db.collection(path)
                .orderBy("createdAt", Query.Direction.ASCENDING)
                .limit(40)
                .snapshots()
                .map { snap ->
                    snap.toObjects(PaymentMethod::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    emit(emptyList())
                }
        )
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
        val path = "wallet_requests"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            require(amount in 2000L..KenoPayoutEngine.MAX_WALLET_IQD) {
                "Deposit amount must be 2,000 – 5,000,000 IQD."
            }
            val cleanMethod = methodName.trim().take(60)
            require(cleanMethod.isNotEmpty()) { "Select a payment method." }
            val cleanAccount = accountNumber.trim().take(80)
            require(cleanAccount.length >= 4) { "Enter a valid sender phone / wallet number (min 4 characters)." }
            val cleanNote = note.trim().take(240)
            val cleanName = profile.displayName.trim().ifBlank { "Nova Player" }.take(60)
            val cleanEmail = profile.email.trim().take(120)
            val cleanProof = proofDataUrl?.takeIf { it.startsWith("data:image/") && it.length <= 245_000 }

            val docPayload = mutableMapOf<String, Any>(
                "userId" to uid,
                "userName" to cleanName,
                "userEmail" to cleanEmail,
                "type" to WalletRequestType.DEPOSIT.id,
                "method" to cleanMethod,
                "amount" to amount,
                "accountNumber" to cleanAccount,
                "note" to cleanNote,
                "status" to "PENDING",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (!methodId.isNullOrBlank()) {
                docPayload["methodId"] = methodId.take(128)
            }
            if (cleanProof != null) {
                docPayload["screenshotDataUrl"] = cleanProof
            }

            db.collection(path).document().set(docPayload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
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
        val path = "wallet_requests"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Authenticated user mismatch." }
            require(amount in 10000L..KenoPayoutEngine.MAX_WALLET_IQD) {
                "Withdraw amount must be 10,000 – 5,000,000 IQD."
            }
            val cleanMethod = methodName.trim().take(60)
            require(cleanMethod.isNotEmpty()) { "Select a payout method." }
            val cleanAccount = accountNumber.trim().take(80)
            require(cleanAccount.length >= 4) { "Enter a valid recipient phone / wallet number (min 4 characters)." }
            val cleanNote = note.trim().take(240)
            val cleanName = profile.displayName.trim().ifBlank { "Nova Player" }.take(60)
            val cleanEmail = profile.email.trim().take(120)
            val cleanProof = proofDataUrl?.takeIf { it.startsWith("data:image/") && it.length <= 245_000 }

            db.runTransaction { tx ->
                val userRef = db.collection("users").document(uid)
                val userSnap = tx.get(userRef)
                check(userSnap.exists()) { "Player profile not found." }
                val curBal = userSnap.getLong("balance") ?: 0L
                check(curBal >= amount) { "Insufficient IQD balance." }

                tx.update(
                    userRef,
                    mapOf(
                        "balance" to (curBal - amount).coerceAtLeast(0L),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )

                val reqRef = db.collection(path).document()
                val docPayload = mutableMapOf<String, Any>(
                    "userId" to uid,
                    "userName" to cleanName,
                    "userEmail" to cleanEmail,
                    "type" to WalletRequestType.WITHDRAW.id,
                    "method" to cleanMethod,
                    "amount" to amount,
                    "accountNumber" to cleanAccount,
                    "note" to cleanNote,
                    "status" to "PENDING",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (!methodId.isNullOrBlank()) {
                    docPayload["methodId"] = methodId.take(128)
                }
                if (cleanProof != null) {
                    docPayload["userQrDataUrl"] = cleanProof
                }
                tx.set(reqRef, docPayload)
            }.await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminResolveWalletRequest(
        requestId: String,
        nextStatus: String,
        adminNote: String = ""
    ): Result<Unit> {
        val path = "wallet_requests/$requestId"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email.orEmpty().take(120)
            require(nextStatus in listOf("APPROVED", "REJECTED")) { "Invalid target status." }
            val cleanAdminNote = adminNote.trim().take(240)

            val resolvedInfo = db.runTransaction { tx ->
                val reqRef = db.collection("wallet_requests").document(requestId)
                val reqSnap = tx.get(reqRef)
                check(reqSnap.exists()) { "Wallet request not found." }
                val status = reqSnap.getString("status") ?: ""
                check(status == "PENDING") { "Wallet request already processed." }

                val reqType = reqSnap.getString("type") ?: ""
                val reqUid = reqSnap.getString("userId") ?: ""
                val reqAmount = reqSnap.getLong("amount") ?: 0L
                val reqMethod = (reqSnap.getString("method") ?: "").take(60)
                val reqUserName = (reqSnap.getString("userName") ?: "Player").take(80)

                val shouldCreditUser =
                    (reqType == WalletRequestType.DEPOSIT.id && nextStatus == "APPROVED") ||
                        (reqType == WalletRequestType.WITHDRAW.id && nextStatus == "REJECTED")

                val userRef = if (reqUid.isNotBlank()) db.collection("users").document(reqUid) else null
                val userSnap = if (shouldCreditUser && userRef != null && reqAmount > 0L) tx.get(userRef) else null

                if (userSnap != null && userSnap.exists() && userRef != null) {
                    val curBal = (userSnap.getLong("balance") ?: 0L).coerceAtLeast(0L)
                    val nextBal = (curBal + reqAmount).coerceAtMost(100_000_000_000L)
                    tx.update(
                        userRef,
                        mapOf(
                            "balance" to nextBal,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                    val logDelta = nextBal - curBal
                    if (logDelta != 0L) {
                        val logNote = if (reqType == WalletRequestType.DEPOSIT.id) {
                            "Deposit approved${if (cleanAdminNote.isNotBlank()) ": $cleanAdminNote" else ""}"
                        } else {
                            "Withdraw rejected refund${if (cleanAdminNote.isNotBlank()) ": $cleanAdminNote" else ""}"
                        }.take(240)
                        tx.set(
                            db.collection("balance_logs").document(),
                            mapOf(
                                "userId" to reqUid,
                                "userName" to reqUserName.take(60),
                                "delta" to logDelta,
                                "balanceBefore" to curBal,
                                "balanceAfter" to nextBal,
                                "note" to logNote,
                                "adminUid" to adminUid,
                                "adminEmail" to adminEmail,
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }
                }

                tx.update(
                    reqRef,
                    mapOf(
                        "status" to nextStatus,
                        "adminNote" to cleanAdminNote,
                        "processedByUid" to adminUid,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )

                arrayOf(reqUid, reqUserName, reqType, reqMethod, reqAmount.toString())
            }.await()

            val targetUid = resolvedInfo[0]
            if (targetUid.isNotBlank()) {
                val targetName = resolvedInfo[1].ifBlank { "Player" }.take(80)
                val reqType = resolvedInfo[2]
                val reqMethod = resolvedInfo[3].take(60)
                val reqAmount = resolvedInfo[4].toLongOrNull()?.coerceAtLeast(0L) ?: 0L
                val isDeposit = reqType == WalletRequestType.DEPOSIT.id
                val isApproved = nextStatus == "APPROVED"

                val title = if (isDeposit) {
                    if (isApproved) "Deposit Approved" else "Deposit Rejected"
                } else {
                    if (isApproved) "Withdrawal Approved" else "Withdrawal Rejected"
                }.take(100)

                val baseBody = if (isDeposit) {
                    if (isApproved) {
                        "Your deposit of ${formatIqd(reqAmount)} ($reqMethod) has been approved and added to your balance."
                    } else {
                        "Your deposit of ${formatIqd(reqAmount)} ($reqMethod) was rejected."
                    }
                } else {
                    if (isApproved) {
                        "Your withdrawal of ${formatIqd(reqAmount)} ($reqMethod) has been approved and processed."
                    } else {
                        "Your withdrawal of ${formatIqd(reqAmount)} ($reqMethod) was rejected and refunded to your balance."
                    }
                }
                val fullBody = (if (cleanAdminNote.isNotBlank()) "$baseBody Note: $cleanAdminNote" else baseBody).take(500)

                runCatching {
                    db.collection("notifications").document().set(
                        mapOf(
                            "targetType" to "USER",
                            "targetUid" to targetUid.take(128),
                            "targetName" to targetName,
                            "category" to "WALLET_STATUS",
                            "title" to title,
                            "body" to fullBody,
                            "badgeText" to nextStatus.take(32),
                            "relatedRequestId" to requestId.take(128),
                            "walletType" to if (isDeposit) "DEPOSIT" else "WITHDRAW",
                            "walletStatus" to nextStatus,
                            "amount" to reqAmount,
                            "method" to reqMethod,
                            "senderUid" to adminUid,
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- APP NOTIFICATIONS & ADMIN ADS ---

    fun observeUserNotifications(uid: String): Flow<List<AppNotification>> = flow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val ownFlow = db.collection("notifications")
            .whereEqualTo("targetUid", uid)
            .limit(30)
            .snapshots()
            .map { snap ->
                snap.toObjects(AppNotification::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }
            .catch { error ->
                logStreamErrorIfActive(error, OperationType.LIST, "notifications", uid)
                emit(emptyList())
            }

        val allFlow = db.collection("notifications")
            .whereEqualTo("targetType", "ALL")
            .limit(30)
            .snapshots()
            .map { snap ->
                snap.toObjects(AppNotification::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }
            .catch { error ->
                logStreamErrorIfActive(error, OperationType.LIST, "notifications", uid)
                emit(emptyList())
            }

        emitAll(
            combine(ownFlow, allFlow) { own, broadcast ->
                (own + broadcast)
                    .distinctBy { it.id }
                    .sortedByDescending { it.createdAt?.seconds ?: Long.MAX_VALUE }
            }
        )
    }

    fun observeAllNotifications(): Flow<List<AppNotification>> = flow {
        val uid = requireUserId()
        val path = "notifications"
        emitAll(
            db.collection(path)
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .limit(50)
                .snapshots()
                .map { snap ->
                    snap.toObjects(AppNotification::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    emit(emptyList())
                }
        )
    }

    suspend fun sendCustomNotification(
        targetType: String,
        targetUid: String,
        targetName: String,
        category: String,
        title: String,
        body: String,
        badgeText: String?
    ): Result<Unit> {
        val path = "notifications"
        return try {
            val adminUid = requireUserId()
            val safeTargetType = if (targetType == "USER") "USER" else "ALL"
            val safeUid = if (safeTargetType == "USER") targetUid.trim().take(128) else ""
            val safeName = if (safeTargetType == "USER") targetName.trim().ifBlank { "Player" }.take(80) else "All Users"
            if (safeTargetType == "USER") {
                require(safeUid.isNotEmpty()) { "Select a target user first." }
            }
            val safeCat = if (category in listOf("AD", "PROMO", "ANNOUNCEMENT", "ALERT")) category else "AD"
            val cleanTitle = title.trim().take(100)
            val cleanBody = body.trim().take(500)
            require(cleanTitle.isNotEmpty() && cleanBody.isNotEmpty()) {
                "Notification title and message are required."
            }
            val cleanBadge = badgeText?.trim()?.takeIf { it.isNotEmpty() }?.take(32) ?: safeCat

            db.collection(path).document().set(
                mapOf(
                    "targetType" to safeTargetType,
                    "targetUid" to safeUid,
                    "targetName" to safeName,
                    "category" to safeCat,
                    "title" to cleanTitle,
                    "body" to cleanBody,
                    "badgeText" to cleanBadge,
                    "senderUid" to adminUid,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteNotification(notifId: String): Result<Unit> {
        val path = "notifications/$notifId"
        return try {
            requireUserId()
            db.collection("notifications").document(notifId).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    // --- Customer Support Chat (AI Assistant + Live Admin Desk) ---

    fun observeUserSupportChat(uid: String): Flow<SupportChat?> =
        db.collection("support_chats").document(uid)
            .snapshots()
            .map { snap -> snap.toObject(SupportChat::class.java) }
            .catch { error ->
                logStreamErrorIfActive(error, OperationType.GET, "support_chats/$uid", uid)
                emit(null)
            }

    fun observeSupportMessages(chatId: String): Flow<List<SupportMessage>> =
        db.collection("support_chats").document(chatId)
            .collection("messages")
            .orderBy("createdAt", Query.Direction.ASCENDING)
            .limit(100)
            .snapshots()
            .map { snap -> snap.documents.mapNotNull { it.toObject(SupportMessage::class.java) } }
            .catch { error ->
                logStreamErrorIfActive(
                    error,
                    OperationType.LIST,
                    "support_chats/$chatId/messages",
                    auth.currentUser?.uid.orEmpty()
                )
                emit(emptyList())
            }

    fun observeAllSupportChats(): Flow<List<SupportChat>> =
        db.collection("support_chats")
            .orderBy("updatedAt", Query.Direction.DESCENDING)
            .limit(80)
            .snapshots()
            .map { snap -> snap.documents.mapNotNull { it.toObject(SupportChat::class.java) } }
            .catch { error ->
                logStreamErrorIfActive(
                    error,
                    OperationType.LIST,
                    "support_chats",
                    auth.currentUser?.uid.orEmpty()
                )
                emit(emptyList())
            }

    suspend fun sendUserSupportMessage(
        chatId: String,
        userName: String,
        userEmail: String,
        avatarUrl: String?,
        text: String,
        wasClosed: Boolean,
        wasLive: Boolean
    ): Result<Unit> {
        val cleanText = text.trim().take(2000)
        if (cleanText.isEmpty()) return Result.failure(IllegalArgumentException("Message cannot be empty."))
        val path = "support_chats/$chatId"
        return try {
            val uid = requireUserId()
            val safeName = userName.trim().ifBlank { "Nova Player" }.take(80)
            val safeEmail = userEmail.trim().take(120)
            val safeAvatar = avatarUrl?.trim()?.takeIf { it.isNotEmpty() }?.take(1024)
            val chatRef = db.collection("support_chats").document(chatId)
            val existing = chatRef.get().await()
            val nextMode = "LIVE"
            val nextAdminUnread = (existing.getLong("unreadForAdmin") ?: 0L) + 1L
            val preview = cleanText.take(500)

            val payload = hashMapOf<String, Any?>(
                "chatId" to chatId,
                "userId" to uid,
                "userName" to safeName,
                "userEmail" to safeEmail,
                "avatarUrl" to safeAvatar,
                "platform" to "Android",
                "mode" to nextMode,
                "status" to "OPEN",
                "lastMessage" to preview,
                "lastSenderRole" to "USER",
                "unreadForAdmin" to nextAdminUnread,
                "unreadForUser" to 0L,
                "liveRequestedAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (!existing.exists()) {
                payload["createdAt"] = FieldValue.serverTimestamp()
                chatRef.set(payload).await()
            } else {
                chatRef.update(payload).await()
            }

            chatRef.collection("messages").document().set(
                mapOf(
                    "chatId" to chatId,
                    "senderUid" to uid,
                    "senderRole" to "USER",
                    "senderName" to safeName,
                    "text" to cleanText,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun appendSupportMessage(
        chatId: String,
        senderUid: String,
        senderRole: String,
        senderName: String,
        text: String,
        updateLastMessage: Boolean = true,
        incrementUserUnread: Boolean = false
    ): Result<Unit> {
        val cleanText = text.trim().take(2000)
        if (cleanText.isEmpty()) return Result.success(Unit)
        val path = "support_chats/$chatId/messages"
        return try {
            requireUserId()
            val chatRef = db.collection("support_chats").document(chatId)
            chatRef.collection("messages").document().set(
                mapOf(
                    "chatId" to chatId,
                    "senderUid" to senderUid,
                    "senderRole" to senderRole,
                    "senderName" to senderName.trim().ifBlank { senderRole }.take(80),
                    "text" to cleanText,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()

            if (updateLastMessage) {
                val updates = hashMapOf<String, Any>(
                    "lastMessage" to cleanText.take(500),
                    "lastSenderRole" to senderRole,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (incrementUserUnread) {
                    updates["unreadForUser"] = FieldValue.increment(1L)
                }
                chatRef.update(updates).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    /**
     * Escalates a player's chat into LIVE support mode.
     * Returns Result.success(true) only if it transitioned into LIVE/OPEN (so Telegram fires once).
     */
    suspend fun escalateSupportChatToLive(
        chatId: String,
        userName: String,
        userEmail: String,
        avatarUrl: String?,
        connectedSystemMessage: String
    ): Result<Boolean> {
        val path = "support_chats/$chatId"
        return try {
            val uid = requireUserId()
            val safeName = userName.trim().ifBlank { "Nova Player" }.take(80)
            val safeEmail = userEmail.trim().take(120)
            val safeAvatar = avatarUrl?.trim()?.takeIf { it.isNotEmpty() }?.take(1024)
            val chatRef = db.collection("support_chats").document(chatId)
            val existing = chatRef.get().await()
            val alreadyLiveOpen = existing.exists() &&
                existing.getString("mode") == "LIVE" &&
                existing.getString("status") == "OPEN"

            val preview = connectedSystemMessage.trim().take(500)
            if (!existing.exists()) {
                chatRef.set(
                    hashMapOf(
                        "chatId" to chatId,
                        "userId" to uid,
                        "userName" to safeName,
                        "userEmail" to safeEmail,
                        "avatarUrl" to safeAvatar,
                        "platform" to "Android",
                        "mode" to "LIVE",
                        "status" to "OPEN",
                        "lastMessage" to preview,
                        "lastSenderRole" to "SYSTEM",
                        "unreadForAdmin" to 1L,
                        "unreadForUser" to 0L,
                        "liveRequestedAt" to FieldValue.serverTimestamp(),
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                val updates = hashMapOf<String, Any?>(
                    "userName" to safeName,
                    "userEmail" to safeEmail,
                    "avatarUrl" to safeAvatar,
                    "platform" to "Android",
                    "mode" to "LIVE",
                    "status" to "OPEN",
                    "unreadForAdmin" to ((existing.getLong("unreadForAdmin") ?: 0L) + if (alreadyLiveOpen) 0L else 1L),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                if (!alreadyLiveOpen) {
                    updates["lastMessage"] = preview
                    updates["lastSenderRole"] = "SYSTEM"
                    updates["liveRequestedAt"] = FieldValue.serverTimestamp()
                }
                chatRef.update(updates).await()
            }

            if (!alreadyLiveOpen) {
                chatRef.collection("messages").document().set(
                    mapOf(
                        "chatId" to chatId,
                        "senderUid" to uid,
                        "senderRole" to "SYSTEM",
                        "senderName" to "NovaKeno Support",
                        "text" to connectedSystemMessage.trim().take(2000),
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(!alreadyLiveOpen)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun markSupportReadForUser(chatId: String): Result<Unit> = try {
        requireUserId()
        val ref = db.collection("support_chats").document(chatId)
        val snap = ref.get().await()
        if (snap.exists() && (snap.getLong("unreadForUser") ?: 0L) > 0L) {
            ref.update("unreadForUser", 0L).await()
        }
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun markSupportReadForAdmin(chatId: String): Result<Unit> = try {
        requireUserId()
        val ref = db.collection("support_chats").document(chatId)
        val snap = ref.get().await()
        if (snap.exists() && (snap.getLong("unreadForAdmin") ?: 0L) > 0L) {
            ref.update("unreadForAdmin", 0L).await()
        }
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
    ): Result<Unit> {
        val cleanText = text.trim().take(2000)
        if (cleanText.isEmpty()) return Result.failure(IllegalArgumentException("Reply cannot be empty."))
        val path = "support_chats/$chatId"
        return try {
            requireUserId()
            val chatRef = db.collection("support_chats").document(chatId)
            val snap = chatRef.get().await()
            val nextUserUnread = (snap.getLong("unreadForUser") ?: 0L) + 1L
            chatRef.collection("messages").document().set(
                mapOf(
                    "chatId" to chatId,
                    "senderUid" to adminUid,
                    "senderRole" to "ADMIN",
                    "senderName" to adminName.trim().ifBlank { "Support Agent" }.take(80),
                    "text" to cleanText,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            chatRef.update(
                mapOf(
                    "mode" to "LIVE",
                    "status" to "OPEN",
                    "lastMessage" to cleanText.take(500),
                    "lastSenderRole" to "ADMIN",
                    "unreadForAdmin" to 0L,
                    "unreadForUser" to nextUserUnread,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminCloseSupportChat(
        chatId: String,
        adminUid: String,
        closedSystemMessage: String
    ): Result<Unit> {
        val path = "support_chats/$chatId"
        return try {
            requireUserId()
            val chatRef = db.collection("support_chats").document(chatId)
            val cleanMsg = closedSystemMessage.trim().take(2000)
            chatRef.collection("messages").document().set(
                mapOf(
                    "chatId" to chatId,
                    "senderUid" to adminUid,
                    "senderRole" to "SYSTEM",
                    "senderName" to "NovaKeno Support",
                    "text" to cleanMsg,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            chatRef.update(
                mapOf(
                    "status" to "CLOSED",
                    "mode" to "LIVE",
                    "lastMessage" to cleanMsg.take(500),
                    "lastSenderRole" to "SYSTEM",
                    "unreadForAdmin" to 0L,
                    "closedAt" to FieldValue.serverTimestamp(),
                    "closedByUid" to adminUid,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun userCloseSupportChat(
        chatId: String,
        closedSystemMessage: String,
        preGeneratedEndMessageId: String? = null
    ): Result<Unit> {
        val path = "support_chats/$chatId"
        return try {
            val uid = requireUserId()
            val chatRef = db.collection("support_chats").document(chatId)
            val cleanMsg = closedSystemMessage.trim().take(2000)
            val msgDoc = if (!preGeneratedEndMessageId.isNullOrBlank()) {
                chatRef.collection("messages").document(preGeneratedEndMessageId)
            } else {
                chatRef.collection("messages").document()
            }
            msgDoc.set(
                mapOf(
                    "chatId" to chatId,
                    "senderUid" to uid,
                    "senderRole" to "SYSTEM",
                    "senderName" to "Support",
                    "text" to cleanMsg,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            chatRef.update(
                mapOf(
                    "status" to "CLOSED",
                    "mode" to "LIVE",
                    "lastMessage" to cleanMsg.take(500),
                    "lastSenderRole" to "SYSTEM",
                    "unreadForAdmin" to 0L,
                    "unreadForUser" to 0L,
                    "closedAt" to FieldValue.serverTimestamp(),
                    "closedByUid" to uid,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    fun observeAllAdmins(): Flow<List<AdminMember>> = flow {
        val uid = requireUserId()
        val path = "admins"
        emitAll(
            db.collection(path)
                .snapshots()
                .map { snap ->
                    snap.toObjects(AdminMember::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    val fsErr = extractFirestoreError(error)
                    if (fsErr == null && error is CancellationException) throw error
                    if (fsErr?.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                        logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    }
                    emit(emptyList())
                }
        )
    }

    fun observeUsersCreatedBy(adminUid: String): Flow<List<UserProfile>> = flow {
        val uid = requireUserId()
        val path = "users"
        emitAll(
            db.collection(path)
                .whereEqualTo("createdByUid", adminUid)
                .limit(100)
                .snapshots()
                .map { snap ->
                    snap.toObjects(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.updatedAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    emit(emptyList())
                }
        )
    }

    fun observeUserBalanceLogs(targetUid: String): Flow<List<BalanceLog>> = flow {
        require(targetUid.isNotBlank()) { "User ID must not be blank." }
        val path = "balance_logs"
        emitAll(
            db.collection(path)
                .whereEqualTo("userId", targetUid)
                .limit(60)
                .snapshots()
                .map { snap ->
                    snap.toObjects(BalanceLog::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    val fsErr = extractFirestoreError(error)
                    if (fsErr == null && error is CancellationException) throw error
                    if (fsErr?.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                        logStreamErrorIfActive(error, OperationType.LIST, path, targetUid)
                    }
                    emit(emptyList())
                }
        )
    }

    fun observeAdminOwnBalanceLogs(adminUid: String): Flow<List<BalanceLog>> = flow {
        require(adminUid.isNotBlank()) { "Admin ID must not be blank." }
        val path = "balance_logs"
        emitAll(
            db.collection(path)
                .whereEqualTo("adminUid", adminUid)
                .limit(60)
                .snapshots()
                .map { snap ->
                    snap.toObjects(BalanceLog::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    val fsErr = extractFirestoreError(error)
                    if (fsErr == null && error is CancellationException) throw error
                    if (fsErr?.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                        logStreamErrorIfActive(error, OperationType.LIST, path, adminUid)
                    }
                    emit(emptyList())
                }
        )
    }

    fun observeUserRedeemedPromos(uid: String): Flow<List<RedeemedPromo>> = flow {
        require(uid.isNotBlank()) { "User ID must not be blank." }
        val path = "users/$uid/redeemed_promos"
        emitAll(
            db.collection("users").document(uid).collection("redeemed_promos")
                .limit(50)
                .snapshots()
                .map { snap ->
                    snap.toObjects(RedeemedPromo::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    val fsErr = extractFirestoreError(error)
                    if (fsErr == null && error is CancellationException) throw error
                    if (fsErr?.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                        logStreamErrorIfActive(error, OperationType.LIST, path, uid)
                    }
                    emit(emptyList())
                }
        )
    }

    suspend fun adjustNormalAdminLimit(
        targetAdminUid: String,
        mode: String,
        amount: Long,
        note: String
    ): Result<Long> {
        val path = "admins/$targetAdminUid"
        return try {
            val proUid = requireUserId()
            val proEmail = auth.currentUser?.email.orEmpty().take(120)
            require(amount >= 0L) { "Amount cannot be negative." }
            val cleanNote = note.trim().ifBlank { "Admin credit limit update ($mode)" }.take(240)
            val nextLimit = db.runTransaction { tx ->
                val adminRef = db.collection("admins").document(targetAdminUid)
                val snap = tx.get(adminRef)
                check(snap.exists()) { "Normal admin not found." }
                val before = (snap.getLong("adminBalance") ?: 0L).coerceAtLeast(0L)
                val computed = when (mode.uppercase()) {
                    "ADD" -> (before + amount).coerceIn(0L, 100_000_000_000L)
                    "REDUCE" -> (before - amount).coerceIn(0L, 100_000_000_000L)
                    "SET" -> amount.coerceIn(0L, 100_000_000_000L)
                    else -> before
                }
                val displayName = (snap.getString("displayName") ?: snap.getString("username") ?: "Normal Admin").take(60)
                tx.update(
                    adminRef,
                    mapOf(
                        "adminBalance" to computed,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                val delta = computed - before
                if (delta != 0L) {
                    val logRef = db.collection("balance_logs").document()
                    tx.set(
                        logRef,
                        mapOf(
                            "userId" to targetAdminUid,
                            "userName" to displayName,
                            "delta" to delta,
                            "balanceBefore" to before,
                            "balanceAfter" to computed,
                            "note" to cleanNote,
                            "logType" to "ADMIN_LIMIT",
                            "adminUid" to proUid,
                            "adminEmail" to proEmail,
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
                computed
            }.await()
            Result.success(nextLimit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun toggleNormalAdminDisabled(targetAdminUid: String, disabled: Boolean): Result<Unit> {
        val path = "admins/$targetAdminUid"
        return try {
            requireUserId()
            db.collection("admins").document(targetAdminUid).update(
                mapOf(
                    "disabled" to disabled,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun removeNormalAdmin(targetAdminUid: String): Result<Unit> {
        val path = "admins/$targetAdminUid"
        return try {
            requireUserId()
            db.collection("admins").document(targetAdminUid).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    private fun extractFirestoreError(error: Throwable): FirebaseFirestoreException? =
        generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()

    private fun logStreamErrorIfActive(
        error: Throwable,
        op: OperationType,
        path: String,
        uid: String
    ) {
        val fsError = extractFirestoreError(error)
        if (fsError == null && error is CancellationException) throw error
        val exceptionToLog = fsError ?: (error as? Exception)
        if (exceptionToLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(exceptionToLog, op, path)
        }
    }
}

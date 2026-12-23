package com.example.data

import com.example.model.AdminMember
import com.example.model.AppNotification
import com.example.model.BalanceLog
import com.example.model.GameConfig
import com.example.model.KenoRound
import com.example.model.KenoTicket
import com.example.model.PaymentMethod
import com.example.model.PromoCode
import com.example.model.RedeemedPromo
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.model.TelegramBotConfig
import com.example.model.UserProfile
import com.example.model.WalletRequest
import org.json.JSONArray
import org.json.JSONObject

/**
 * Maps PostgreSQL snake_case JSON rows from Supabase PostgREST / Realtime
 * into the existing NovaKenoModels.kt data classes so zero Android UI code needs to change.
 */
object SupabaseMappers {

    private fun JSONObject.optStringOrNull(key: String): String? {
        if (!has(key) || isNull(key)) return null
        return optString(key).takeIf { it.isNotEmpty() && it != "null" }
    }

    private fun JSONObject.optIntList(key: String): List<Int> {
        val arr = optJSONArray(key) ?: return emptyList()
        val list = ArrayList<Int>(arr.length())
        for (i in 0 until arr.length()) {
            list.add(arr.optInt(i))
        }
        return list
    }

    private fun JSONObject.optNestedDoubleMap(key: String): Map<String, Map<String, Double>>? {
        val obj = optJSONObject(key) ?: return null
        val out = LinkedHashMap<String, Map<String, Double>>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val inner = obj.optJSONObject(k) ?: continue
            val innerMap = LinkedHashMap<String, Double>()
            val iKeys = inner.keys()
            while (iKeys.hasNext()) {
                val ik = iKeys.next()
                val v = inner.optDouble(ik, Double.NaN)
                if (!v.isNaN()) innerMap[ik] = v
            }
            out[k] = innerMap
        }
        return out.ifEmpty { null }
    }

    private fun JSONObject.optDoubleMap(key: String): Map<String, Double>? {
        val obj = optJSONObject(key) ?: return null
        val out = LinkedHashMap<String, Double>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val v = obj.optDouble(k, Double.NaN)
            if (!v.isNaN()) out[k] = v
        }
        return out.ifEmpty { null }
    }

    fun mapProfile(
        row: JSONObject,
        walletBalance: Long? = null,
        roleRow: JSONObject? = null
    ): UserProfile {
        val id = row.optString("id")
        val nestedWalletBal = row.optJSONObject("wallets")?.optLong("balance")
            ?: row.optJSONArray("wallets")?.optJSONObject(0)?.optLong("balance")
        val resolvedBalance = (walletBalance ?: nestedWalletBal ?: 0L).coerceAtLeast(0L)
        return UserProfile(
            id = id,
            userId = id,
            displayName = row.optString("display_name", "Nova Player").ifBlank { "Nova Player" },
            email = row.optString("email", ""),
            avatarUrl = row.optStringOrNull("avatar_url"),
            role = row.optString("role", "player").ifBlank { "player" },
            status = row.optString("status", "active").ifBlank { "active" },
            balance = resolvedBalance,
            totalWagered = row.optLong("total_wagered", 0L),
            totalWon = row.optLong("total_won", 0L),
            gamesPlayed = row.optLong("games_played", 0L),
            gamesWon = row.optLong("games_won", 0L),
            bestMultiplier = row.optDouble("best_multiplier", 0.0),
            lastRedeemedCode = row.optStringOrNull("last_redeemed_code"),
            createdByUid = row.optStringOrNull("created_by_uid"),
            adminTier = roleRow?.optStringOrNull("admin_tier"),
            adminBalance = roleRow?.optLong("admin_balance", 0L),
            notifsReadAtMs = row.optLong("notifs_read_at_ms", 0L),
            termsAcceptedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("terms_accepted_at")),
            dateOfBirth = row.optStringOrNull("date_of_birth"),
            ageVerifiedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("age_verified_at")),
            emailVerifiedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("email_verified_at")),
            createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
            updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
        )
    }

    fun mapAdminMember(row: JSONObject): AdminMember = AdminMember(
        id = row.optString("user_id"),
        email = row.optString("email", ""),
        displayName = row.optString("display_name", ""),
        username = row.optStringOrNull("username"),
        adminTier = row.optString("admin_tier", "pro").ifBlank { "pro" },
        adminBalance = row.optLong("admin_balance", 0L),
        disabled = row.optBoolean("disabled", false),
        lastTxUserId = row.optStringOrNull("last_tx_user_id"),
        addedByUid = row.optString("granted_by", ""),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapConfig(row: JSONObject): GameConfig = GameConfig(
        id = row.optString("id", "live_settings"),
        roundDurationSeconds = row.optInt("round_duration_seconds", 180),
        happyHourMultiplier = row.optDouble("happy_hour_multiplier", 1.0),
        autoDrawEnabled = row.optBoolean("auto_draw_enabled", true),
        proModeBannerText = row.optString("pro_mode_banner_text", "LIVE 3-MINUTE KENO STUDIO"),
        maintenanceMode = row.optBoolean("maintenance_mode", false),
        depositMaintenance = row.optBoolean("deposit_maintenance", false),
        withdrawMaintenance = row.optBoolean("withdraw_maintenance", false),
        maintenanceNote = row.optString("maintenance_note", ""),
        minStake = row.optLong("min_stake", 1000L),
        maxStake = row.optLong("max_stake", 50_000L),
        maxBetsPerUserPerRound = row.optInt("max_bets_per_user_per_round", 100),
        maxStakePerUserPerRound = row.optLong("max_stake_per_user_per_round", 500_000L),
        maxPayoutPerUserPerRound = row.optLong("max_payout_per_user_per_round", 10_000_000L),
        maxPayoutPerRound = row.optLong("max_payout_per_round", 10_000_000L),
        targetRtp = row.optDouble("target_rtp", 0.75),
        ballRevealSeconds = row.optInt("ball_reveal_seconds", 3),
        minDepositIqd = row.optLong("min_deposit_iqd", 2000L),
        minWithdrawIqd = row.optLong("min_withdraw_iqd", 10_000L),
        maxWalletIqd = row.optLong("max_wallet_iqd", 5_000_000L),
        depositProcessingTime = row.optString("deposit_processing_time", "5–30 minutes"),
        withdrawProcessingTime = row.optString("withdraw_processing_time", "15–60 minutes"),
        contactEmail = row.optString("contact_email", "support@novvabet.com"),
        termsUpdatedDate = row.optString("terms_updated_date", "2026-12-22"),
        payoutTable = row.optNestedDoubleMap("payout_table"),
        allInOdds = row.optDoubleMap("all_in_odds"),
        noneInOdds = row.optDoubleMap("none_in_odds"),
        updatedByUid = row.optString("updated_by_uid", ""),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapRound(row: JSONObject): KenoRound {
        val rn = row.optLong("round_number", 1L)
        return KenoRound(
            id = "round_$rn",
            roundNumber = rn,
            drawnNumbers = row.optIntList("numbers"),
            status = row.optString("status", "OPEN"),
            boostMultiplier = row.optDouble("boost_multiplier", 1.0),
            totalPool = row.optLong("total_pool", 0L),
            createdByUid = "",
            createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
            updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
        )
    }

    fun mapBet(row: JSONObject): KenoTicket = KenoTicket(
        id = row.optString("id"),
        userId = row.optString("user_id"),
        roundNumber = row.optLong("round_number", 1L),
        selectedNumbers = row.optIntList("picks"),
        drawnNumbers = row.optIntList("drawn_numbers"),
        matchedNumbers = row.optIntList("matched_numbers"),
        stake = row.optLong("stake", 1000L),
        multiplier = row.optDouble("multiplier", 0.0),
        betType = row.optString("bet_type", "SYSTEM"),
        payout = row.optLong("payout", 0L),
        rawPayout = row.optLong("raw_payout", 0L),
        reductionPercent = row.optDouble("reduction_percent", 0.0),
        combinations = row.optInt("combinations", 1),
        stakePerCombo = row.optLong("stake_per_combo", row.optLong("stake", 1000L)),
        groupSize = row.optInt("group_size", 0),
        status = row.optString("status", "PENDING"),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapPromo(row: JSONObject): PromoCode = PromoCode(
        id = row.optString("code"),
        code = row.optString("code"),
        rewardCoins = row.optLong("reward_coins", 5000L),
        maxUses = row.optLong("max_uses", 100L),
        usedCount = row.optLong("used_count", 0L),
        active = row.optBoolean("active", true),
        createdByUid = row.optString("created_by_uid", ""),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapRedeemedPromo(row: JSONObject): RedeemedPromo = RedeemedPromo(
        id = row.optString("id").ifBlank { row.optString("code") },
        userId = row.optString("user_id"),
        code = row.optString("code"),
        rewardCoins = row.optLong("reward_coins", 0L),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at"))
    )

    fun mapPaymentMethod(row: JSONObject): PaymentMethod = PaymentMethod(
        id = row.optString("id"),
        name = row.optString("name", ""),
        logoDataUrl = row.optStringOrNull("logo_data_url"),
        accountHolderName = row.optString("account_holder_name", ""),
        accountNumber = row.optString("account_number", "-"),
        qrDataUrl = row.optStringOrNull("qr_data_url"),
        notes = row.optStringOrNull("notes"),
        depositEnabled = row.optBoolean("deposit_enabled", true),
        withdrawEnabled = row.optBoolean("withdraw_enabled", true),
        updatedByUid = row.optString("updated_by_uid", ""),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapDeposit(row: JSONObject): WalletRequest = WalletRequest(
        id = row.optString("id"),
        userId = row.optString("user_id"),
        userName = row.optString("user_name", "Nova Player"),
        userEmail = row.optString("user_email", ""),
        type = "DEPOSIT",
        method = row.optString("method_name", ""),
        methodId = row.optStringOrNull("method_id"),
        amount = row.optLong("amount", 0L),
        amountSent = if (row.isNull("amount_sent")) null else row.optLong("amount_sent"),
        accountNumber = row.optString("account_number", ""),
        accountHolderName = null,
        senderAccountName = row.optStringOrNull("sender_account_name"),
        screenshotDataUrl = row.optStringOrNull("screenshot_data_url"),
        userQrDataUrl = null,
        note = row.optString("note", ""),
        adminNote = row.optStringOrNull("admin_note"),
        processedByUid = row.optStringOrNull("processed_by_uid"),
        status = row.optString("status", "PENDING"),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapWithdrawal(row: JSONObject): WalletRequest = WalletRequest(
        id = row.optString("id"),
        userId = row.optString("user_id"),
        userName = row.optString("user_name", "Nova Player"),
        userEmail = row.optString("user_email", ""),
        type = "WITHDRAW",
        method = row.optString("method_name", ""),
        methodId = row.optStringOrNull("method_id"),
        amount = row.optLong("amount", 0L),
        amountSent = null,
        accountNumber = row.optString("account_number", ""),
        accountHolderName = row.optStringOrNull("account_holder_name"),
        senderAccountName = null,
        screenshotDataUrl = null,
        userQrDataUrl = row.optStringOrNull("user_qr_data_url"),
        note = row.optString("note", ""),
        adminNote = row.optStringOrNull("admin_note"),
        processedByUid = row.optStringOrNull("processed_by") ?: row.optStringOrNull("processed_by_uid"),
        status = row.optString("status", "PENDING"),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapLedger(row: JSONObject): BalanceLog = BalanceLog(
        id = row.optString("id"),
        userId = row.optString("user_id"),
        userName = row.optString("user_name", "Player"),
        delta = row.optLong("amount", 0L),
        balanceBefore = row.optLong("balance_before", 0L),
        balanceAfter = row.optLong("balance_after", 0L),
        note = row.optString("note", "").ifBlank { row.optString("entry_type", row.optString("type", "")) },
        logType = row.optStringOrNull("entry_type") ?: row.optStringOrNull("type"),
        adminUid = row.optString("actor_id", row.optString("actor_uid", "")),
        adminEmail = row.optString("actor_email", ""),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at"))
    )

    fun mapTelegram(row: JSONObject): TelegramBotConfig = TelegramBotConfig(
        id = row.optString("id", "telegram"),
        enabled = row.optBoolean("enabled", false),
        botToken = row.optString("bot_token", ""),
        chatId = row.optString("chat_id", ""),
        notifyDeposit = row.optBoolean("notify_deposit", true),
        notifyWithdraw = row.optBoolean("notify_withdraw", true),
        updatedByUid = row.optString("updated_by", row.optString("updated_by_uid", "")),
        updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
    )

    fun mapNotification(row: JSONObject): AppNotification = AppNotification(
        id = row.optString("id"),
        targetType = row.optString("target_type", "ALL"),
        targetUid = row.optString("target_uid", ""),
        targetName = row.optString("target_name", ""),
        category = row.optString("category", "ALERT"),
        title = row.optString("title", ""),
        body = row.optString("body", ""),
        badgeText = row.optStringOrNull("badge_text"),
        relatedRequestId = row.optStringOrNull("related_request_id"),
        walletType = row.optStringOrNull("wallet_type"),
        walletStatus = row.optStringOrNull("wallet_status"),
        amount = if (row.isNull("amount")) null else row.optLong("amount"),
        method = row.optStringOrNull("method"),
        senderUid = row.optString("sender_uid", ""),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at"))
    )

    fun mapSupportChat(row: JSONObject): SupportChat {
        val cid = row.optString("chat_id", row.optString("id", row.optString("user_id", "")))
        return SupportChat(
            id = cid,
            chatId = cid,
            userId = row.optString("user_id", cid),
            userName = row.optString("user_name", "Player"),
            userEmail = row.optString("user_email", ""),
            avatarUrl = row.optStringOrNull("avatar_url"),
            platform = row.optString("platform", "Android"),
            mode = row.optString("mode", "LIVE"),
            status = row.optString("status", "OPEN"),
            lastMessage = row.optString("last_message", ""),
            lastSenderRole = row.optString("last_sender_role", "USER"),
            unreadForAdmin = row.optLong("unread_for_admin", 0L),
            unreadForUser = row.optLong("unread_for_user", 0L),
            liveRequestedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("live_requested_at")),
            closedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("closed_at")),
            closedByUid = row.optStringOrNull("closed_by") ?: row.optStringOrNull("closed_by_uid"),
            createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at")),
            updatedAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("updated_at"))
        )
    }

    fun mapSupportMessage(row: JSONObject): SupportMessage = SupportMessage(
        id = row.optString("id"),
        chatId = row.optString("chat_id"),
        senderUid = row.optString("sender_uid"),
        senderRole = row.optString("sender_role", "USER"),
        senderName = row.optString("sender_name", ""),
        text = row.optString("text", ""),
        createdAt = SupabaseHttpClient.parseIsoToTimestamp(row.optStringOrNull("created_at"))
    )

    fun mapArray(arr: JSONArray, mapper: (JSONObject) -> Unit) {
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            mapper(obj)
        }
    }
}

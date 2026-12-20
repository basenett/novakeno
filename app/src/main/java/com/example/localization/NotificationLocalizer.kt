package com.example.localization

import com.example.model.AppNotification
import java.text.NumberFormat
import java.util.Locale

data class LocalizedNotification(
    val title: String,
    val body: String,
    val badgeLabel: String
)

private val LEGACY_WALLET_TITLE_REGEX =
    Regex("^(Deposit|Withdrawal)\\s+(Approved|Rejected)$", RegexOption.IGNORE_CASE)

private val LEGACY_BODY_NOTE_REGEX =
    Regex("\\sNote:\\s*([\\s\\S]+)$", RegexOption.IGNORE_CASE)

private val LEGACY_AMOUNT_METHOD_REGEX =
    Regex("of\\s+([0-9,]+\\s*IQD)\\s*\\(([^)]+)\\)", RegexOption.IGNORE_CASE)

private fun formatNotifIqd(amount: Long): String {
    val nf = NumberFormat.getNumberInstance(Locale.US)
    return "${nf.format(amount.coerceAtLeast(0L))} IQD"
}

private fun localizeNotificationBadge(
    rawBadge: String?,
    category: String,
    walletStatus: String?,
    strings: NovaStrings
): String {
    val b = rawBadge?.trim().orEmpty().uppercase(Locale.US)
    val c = category.trim().uppercase(Locale.US)
    val ws = walletStatus?.trim().orEmpty().uppercase(Locale.US)
    return when (val key = b.ifEmpty { ws.ifEmpty { c } }) {
        "APPROVED" -> strings.statusApproved
        "REJECTED" -> strings.statusRejected
        "PENDING" -> strings.statusPending
        "AD" -> strings.notifCatAd
        "PROMO" -> strings.notifCatPromo
        "ANNOUNCEMENT", "NEWS" -> strings.notifCatAnnouncement
        "ALERT" -> strings.notifCatAlert
        "WALLET_STATUS" -> when (ws) {
            "APPROVED" -> strings.statusApproved
            "REJECTED" -> strings.statusRejected
            else -> strings.notifCatAlert
        }
        else -> rawBadge?.trim()?.takeIf { it.isNotEmpty() } ?: strings.notifCatAlert
    }
}

fun localizeNotification(
    notif: AppNotification,
    language: AppLanguage,
    strings: NovaStrings
): LocalizedNotification {
    val rawTitle = notif.title.trim()
    val rawBody = notif.body.trim()
    val badgeLabel = localizeNotificationBadge(
        rawBadge = notif.badgeText,
        category = notif.category,
        walletStatus = notif.walletStatus,
        strings = strings
    )

    val isWallet = notif.category.equals("WALLET_STATUS", ignoreCase = true) ||
        LEGACY_WALLET_TITLE_REGEX.matches(rawTitle)

    if (!isWallet) {
        return LocalizedNotification(
            title = rawTitle.ifEmpty { strings.notifInboxTitle },
            body = rawBody,
            badgeLabel = badgeLabel
        )
    }

    val walletType = notif.walletType?.trim().orEmpty().uppercase(Locale.US).ifEmpty {
        if (rawTitle.contains("withdraw", ignoreCase = true)) "WITHDRAW" else "DEPOSIT"
    }
    val walletStatus = notif.walletStatus?.trim().orEmpty().uppercase(Locale.US).ifEmpty {
        if (rawTitle.contains("approved", ignoreCase = true)) "APPROVED" else "REJECTED"
    }
    val isDeposit = walletType != "WITHDRAW"
    val isApproved = walletStatus == "APPROVED"

    val noteMatch = LEGACY_BODY_NOTE_REGEX.find(rawBody)
    val adminNote = noteMatch?.groupValues?.getOrNull(1)?.trim().orEmpty()

    var amountVal = notif.amount ?: 0L
    var methodStr = notif.method?.trim().orEmpty()
    if (amountVal <= 0L || methodStr.isEmpty()) {
        val m = LEGACY_AMOUNT_METHOD_REGEX.find(rawBody)
        if (m != null) {
            if (amountVal <= 0L) {
                amountVal = m.groupValues[1].filter { it.isDigit() }.toLongOrNull() ?: 0L
            }
            if (methodStr.isEmpty()) {
                methodStr = m.groupValues[2].trim()
            }
        }
    }

    val amountText = formatNotifIqd(amountVal)
    val methodText = methodStr.ifEmpty { "—" }

    val (title, bodyBase) = when (language) {
        AppLanguage.SORANI -> when {
            isDeposit && isApproved -> "پارەدانان پەسەندکرا" to
                "پارەدانانەکەت بە بڕی $amountText ($methodText) پەسەندکرا و بۆ باڵانسەکەت زیادکرا."
            isDeposit -> "پارەدانان ڕەتکرایەوە" to
                "پارەدانانەکەت بە بڕی $amountText ($methodText) ڕەتکرایەوە."
            isApproved -> "ڕاکێشان پەسەندکرا" to
                "داواکاری ڕاکێشانەکەت بە بڕی $amountText ($methodText) پەسەندکرا و جێبەجێکرا."
            else -> "ڕاکێشان ڕەتکرایەوە" to
                "داواکاری ڕاکێشانەکەت بە بڕی $amountText ($methodText) ڕەتکرایەوە و گەڕێندرایەوە سەر باڵانسەکەت."
        }

        AppLanguage.BADINI -> when {
            isDeposit && isApproved -> "پارەدانان هاتە پەسەندکرن" to
                "پارەدانانا تە ب بڕێ $amountText ($methodText) هاتە پەسەندکرن و لسەر بالانسێ تە هاتە زێدەکرن."
            isDeposit -> "پارەدانان هاتە ڕەتکرن" to
                "پارەدانانا تە ب بڕێ $amountText ($methodText) هاتە ڕەتکرن."
            isApproved -> "پارەکێشان هاتە پەسەندکرن" to
                "داخوازیا پارەکێشانا تە ب بڕێ $amountText ($methodText) هاتە پەسەندکرن و تمام بوو."
            else -> "پارەکێشان هاتە ڕەتکرن" to
                "داخوازیا پارەکێشانا تە ب بڕێ $amountText ($methodText) هاتە ڕەتکرن و بو بالانسێ تە زڤڕی."
        }

        AppLanguage.ARABIC -> when {
            isDeposit && isApproved -> "تم قبول الإيداع" to
                "تمت الموافقة على إيداعك بمبلغ $amountText ($methodText) وإضافته إلى رصيدك."
            isDeposit -> "تم رفض الإيداع" to
                "تم رفض طلب الإيداع بمبلغ $amountText ($methodText)."
            isApproved -> "تم قبول السحب" to
                "تمت الموافقة على طلب السحب بمبلغ $amountText ($methodText) وتم تنفيذه."
            else -> "تم رفض السحب" to
                "تم رفض طلب السحب بمبلغ $amountText ($methodText) وتم إرجاع المبلغ إلى رصيدك."
        }

        AppLanguage.EN -> when {
            isDeposit && isApproved -> "Deposit Approved" to
                "Your deposit of $amountText ($methodText) has been approved and added to your balance."
            isDeposit -> "Deposit Rejected" to
                "Your deposit of $amountText ($methodText) was rejected."
            isApproved -> "Withdrawal Approved" to
                "Your withdrawal of $amountText ($methodText) has been approved and processed."
            else -> "Withdrawal Rejected" to
                "Your withdrawal of $amountText ($methodText) was rejected and refunded to your balance."
        }
    }

    val fullBody = if (adminNote.isNotEmpty()) {
        "$bodyBase ${strings.notePrefix} $adminNote"
    } else {
        bodyBase
    }

    return LocalizedNotification(
        title = title,
        body = fullBody,
        badgeLabel = badgeLabel
    )
}

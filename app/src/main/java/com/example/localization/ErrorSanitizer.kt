package com.example.localization

enum class ErrorFallback {
    SIGN_IN,
    NETWORK,
    SAVE,
    SYNC,
    ACTION,
    BET,
    DEPOSIT,
    WITHDRAW,
    SUPPORT,
    TELEGRAM,
    GENERIC
}

private val TECHNICAL_ERROR_REGEX = Regex(
    pattern = """firebase|firestore|google-services|default_web_client_id|credential\s*manager|credentialmanager|googleapis|gstatic|gen-lang|firebaseapp|novakeno-7555|missing or insufficient|permission[-_ ]?denied|quota|resource-exhausted|exception|stack|networkerror|failed to fetch|timeout|deadline-exceeded|internal error|http\s*\d{3}|status\s*code|status\{|apiexception|gms|play services|unauthenticated|already exists|invalid-argument|precondition|cancelled|unavailable|err_|0x[0-9a-f]+|api[-_ ]?key|auth/|unexpected credential|activity context""",
    option = RegexOption.IGNORE_CASE
)

fun isTechnicalErrorText(raw: String?): Boolean {
    if (raw.isNullOrBlank()) return true
    return TECHNICAL_ERROR_REGEX.containsMatchIn(raw)
}

fun friendlyErrorMessage(
    raw: String?,
    language: AppLanguage,
    fallback: ErrorFallback = ErrorFallback.GENERIC
): String {
    val msg = raw?.trim().orEmpty()
    val low = msg.lowercase()

    // Classify common errors first into clean, polite 4-language messages
    val resolvedKey: ErrorFallback? = when {
        low.contains("network-request-failed") ||
            low.contains("unable to resolve host") ||
            low.contains("unknownhost") ||
            low.contains("connectexception") ||
            low.contains("sockettimeout") ||
            low.contains("network error") ||
            low.contains("offline") ||
            low.contains("unavailable") ||
            low.contains("failed to connect") -> ErrorFallback.NETWORK

        low.contains("permission-denied") ||
            low.contains("missing or insufficient") -> ErrorFallback.ACTION

        low.contains("popup-closed") ||
            low.contains("cancelled") ||
            low.contains("canceled") -> return localizedSpecialError("cancelled", language)

        low.contains("unauthorized-domain") ||
            low.contains("developer error") ||
            low.contains("default_web_client_id") ||
            low.contains("google-services") -> return localizedSpecialError("config", language)

        low.contains("invalid-credential") ||
            low.contains("wrong-password") ||
            low.contains("user-not-found") ||
            low.contains("invalid-email") -> return localizedSpecialError("invalid_cred", language)

        low.contains("email-already-in-use") -> return localizedSpecialError("email_in_use", language)

        low.contains("too-many-requests") ||
            low.contains("resource-exhausted") -> return localizedSpecialError("rate_limit", language)

        low.contains("user-disabled") -> return localizedSpecialError("disabled", language)

        low.contains("deadline-exceeded") ||
            low.contains("timed out") -> return localizedSpecialError("timeout", language)

        else -> null
    }

    if (resolvedKey != null) {
        return localizedFallback(resolvedKey, language)
    }

    // Never expose raw Firebase, Firestore, Google Play Services, or internal exception strings
    if (msg.isBlank() || isTechnicalErrorText(msg)) {
        return localizedFallback(fallback, language)
    }

    // Allow clean user-facing validation errors thrown directly by app logic
    return msg
}

private fun localizedSpecialError(key: String, language: AppLanguage): String = when (key) {
    "cancelled" -> when (language) {
        AppLanguage.BADINI -> "چوونا ژوور بەری تەمام ببیت هاتە هەلوەشاندن."
        AppLanguage.SORANI -> "چوونەژوورەوە پێش تەواوبوون هەڵوەشێندرایەوە."
        AppLanguage.ARABIC -> "تم إلغاء تسجيل الدخول قبل إكماله."
        AppLanguage.EN -> "Sign-in was cancelled before completing."
    }
    "config" -> when (language) {
        AppLanguage.BADINI -> "چوونا ژوور نوکە بەردەست نینە. هیڤیە پاشی دوبارە هەول بدە."
        AppLanguage.SORANI -> "چوونەژوورەوە لە ئێستادا بەردەست نییە. تکایە دواتر دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تسجيل الدخول غير متاح حالياً. يرجى المحاولة لاحقاً."
        AppLanguage.EN -> "Sign-in is temporarily unavailable. Please try again later."
    }
    "invalid_cred" -> when (language) {
        AppLanguage.BADINI -> "ناڤێ بکارئینەری، ئیمێل یان پەیڤا نهێنی خەلەتە."
        AppLanguage.SORANI -> "ناوی بەکارهێنەر، ئیمەیڵ یان وشەی نهێنی هەڵەیە."
        AppLanguage.ARABIC -> "اسم المستخدم أو البريد الإلكتروني أو كلمة المرور غير صحيحة."
        AppLanguage.EN -> "Incorrect username, email, or password."
    }
    "email_in_use" -> when (language) {
        AppLanguage.BADINI -> "ئەڤ ناڤێ بکارئینەری یان ئیمێلە پێشتر هاتیە تۆمارکرن."
        AppLanguage.SORANI -> "ئەم ناوی بەکارهێنەرە یان ئیمەیڵە پێشتر تۆمارکراوە."
        AppLanguage.ARABIC -> "اسم المستخدم أو البريد الإلكتروني مسجل مسبقاً."
        AppLanguage.EN -> "This username or email is already registered."
    }
    "rate_limit" -> when (language) {
        AppLanguage.BADINI -> "تە گەلەک جاران هەولدا. هیڤیە پیچەکی چاڤەرێ بە و دوبارە هەول بدە."
        AppLanguage.SORANI -> "هەوڵی زۆر دراوە. تکایە کەمێک چاوەڕێ بە و دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "محاولات كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مرة أخرى."
        AppLanguage.EN -> "Too many attempts. Please wait a moment and try again."
    }
    "disabled" -> when (language) {
        AppLanguage.BADINI -> "ئەڤ هەژمارە نوکە هاتیە راگرتن. هیڤیە دگەل سەپورتا لایف باخڤە."
        AppLanguage.SORANI -> "ئەم هەژمارە لە ئێستادا ڕاگیراوە. تکایە پەیوەندی بە پشتگیری لایڤ بکە."
        AppLanguage.ARABIC -> "هذا الحساب معطّل حالياً. يرجى التواصل مع الدعم المباشر."
        AppLanguage.EN -> "This account is currently disabled. Please contact live support."
    }
    "timeout" -> when (language) {
        AppLanguage.BADINI -> "داخوازیا تە گەلەک دەم بر. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "داواکارییەکە کاتی زۆری خایاند. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "انتهت مهلة الطلب. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "The request took too long. Please try again."
    }
    else -> localizedFallback(ErrorFallback.GENERIC, language)
}

private fun localizedFallback(fallback: ErrorFallback, language: AppLanguage): String = when (fallback) {
    ErrorFallback.SIGN_IN -> when (language) {
        AppLanguage.BADINI -> "نوکە نەشیا بچیە ژوور. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "لە ئێستادا نەتوانرا بچیتە ژوورەوە. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر تسجيل الدخول حالياً. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Unable to sign in right now. Please try again."
    }
    ErrorFallback.NETWORK -> when (language) {
        AppLanguage.BADINI -> "کێشە د هێلا ئینتەرنێتێ دا هەیە. هیڤیە ئینتەرنێتا خۆ ب پشکنە و دوبارە هەول بدە."
        AppLanguage.SORANI -> "کێشە لە هێڵی ئینتەرنێت هەیە. تکایە ئینتەرنێتەکەت بپشکنە و دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "مشكلة في الاتصال بالإنترنت. يرجى التحقق من الشبكة والمحاولة مرة أخرى."
        AppLanguage.EN -> "Connection problem. Please check your internet and try again."
    }
    ErrorFallback.SAVE -> when (language) {
        AppLanguage.BADINI -> "نوکە نەشیا گورانکاریان تۆمار بکەت. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "لە ئێستادا نەتوانرا گۆڕانکارییەکان پاشەکەوت بکرێن. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر حفظ التغييرات حالياً. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Could not save changes right now. Please try again."
    }
    ErrorFallback.SYNC -> when (language) {
        AppLanguage.BADINI -> "نوکە نەشیا زانیاریان نویکەتەڤە. هیڤیە پیچەکی چاڤەرێ بە."
        AppLanguage.SORANI -> "لە ئێستادا نەتوانرا زانیارییەکان نوێ بکرێنەوە. تکایە کەمێکی تر هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر تحديث البيانات حالياً. يرجى المحاولة بعد قليل."
        AppLanguage.EN -> "Unable to refresh data right now. Please try again shortly."
    }
    ErrorFallback.ACTION -> when (language) {
        AppLanguage.BADINI -> "نوکە ئەڤ کارە سەرکەفتی نەبوو. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "ئەم کارە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر إتمام هذا الإجراء حالياً. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Could not complete this action right now. Please try again."
    }
    ErrorFallback.BET -> when (language) {
        AppLanguage.BADINI -> "نوکە نەشیا سێت بهێتە کرین. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "لە ئێستادا نەتوانرا بلیت بکڕدرێت. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر إتمام الرهان حالياً. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Could not place your bet right now. Please try again."
    }
    ErrorFallback.DEPOSIT -> when (language) {
        AppLanguage.BADINI -> "ناردنا داخوازا پارە دانانێ سەرکەفتی نەبوو. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "ناردنی داواکاری دانانی پارە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر إرسال طلب الإيداع. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Could not submit deposit request. Please try again."
    }
    ErrorFallback.WITHDRAW -> when (language) {
        AppLanguage.BADINI -> "ناردنا داخوازا پارە راکێشانێ سەرکەفتی نەبوو. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "ناردنی داواکاری ڕاکێشانی پارە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر إرسال طلب السحب. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Could not submit withdrawal request. Please try again."
    }
    ErrorFallback.SUPPORT -> when (language) {
        AppLanguage.BADINI -> "نوکە نەشیا نامە بهێتە ناردن. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "لە ئێستادا نەتوانرا پەیام بنێردرێت. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "تعذّر إرسال الرسالة حالياً. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Could not send your message right now. Please try again."
    }
    ErrorFallback.TELEGRAM -> when (language) {
        AppLanguage.BADINI -> "ناردنا ئاگەهداریا تێلێگرام سەرکەفتی نەبوو. زانیاریێن بوتی ب پشکنە."
        AppLanguage.SORANI -> "ناردنی ئاگاداری تێلێگرام سەرکەوتوو نەبوو. ڕێکخستنی بۆت بپشکنە."
        AppLanguage.ARABIC -> "تعذّر إرسال تنبيه تيليجرام. يرجى التحقق من إعدادات البوت."
        AppLanguage.EN -> "Could not send Telegram alert. Please check your bot settings."
    }
    ErrorFallback.GENERIC -> when (language) {
        AppLanguage.BADINI -> "کێشەیەک چێبوو. هیڤیە دوبارە هەول بدە."
        AppLanguage.SORANI -> "هەڵەیەک ڕوویدا. تکایە دووبارە هەوڵبدەرەوە."
        AppLanguage.ARABIC -> "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى."
        AppLanguage.EN -> "Something went wrong. Please try again."
    }
}

fun friendlyMaintenanceToast(kind: String, language: AppLanguage): String = when (kind) {
    "deposit_locked" -> when (language) {
        AppLanguage.BADINI -> "بەشێ پارە دانانێ نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە."
        AppLanguage.SORANI -> "بەشی دانانی پارە لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە."
        AppLanguage.ARABIC -> "خدمة الإيداع قيد الصيانة حالياً. يرجى الانتظار."
        AppLanguage.EN -> "Deposits are currently under maintenance. Please wait."
    }
    "withdraw_locked" -> when (language) {
        AppLanguage.BADINI -> "بەشێ پارە راکێشانێ نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە."
        AppLanguage.SORANI -> "بەشی ڕاکێشانی پارە لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە."
        AppLanguage.ARABIC -> "خدمة السحب قيد الصيانة حالياً. يرجى الانتظار."
        AppLanguage.EN -> "Withdrawals are currently under maintenance. Please wait."
    }
    "saved_on" -> when (language) {
        AppLanguage.BADINI -> "دۆخێ چاککرنێ چالاک بوو — بەس ئەدمین پرو دشێت ببینیت."
        AppLanguage.SORANI -> "دۆخی چاککردنەوە چالاک کرا — تەنها ئەدمین پرۆ دەیبینێت."
        AppLanguage.ARABIC -> "تم تفعيل وضع الصيانة — متاح للأدمن برو فقط."
        AppLanguage.EN -> "Maintenance mode ON — visible only to Pro Admin."
    }
    "saved_off" -> when (language) {
        AppLanguage.BADINI -> "دۆخێ چاککرنێ هاتە گرتن — سایت و ئەپ ڤەبوون."
        AppLanguage.SORANI -> "دۆخی چاککردنەوە داخرا — سایت و ئەپ کرانەوە."
        AppLanguage.ARABIC -> "تم إيقاف وضع الصيانة — الموقع والتطبيق متاحان للجميع."
        AppLanguage.EN -> "Maintenance mode OFF — site & app are live."
    }
    else -> localizedFallback(ErrorFallback.ACTION, language)
}

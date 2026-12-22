package com.example.localization

import com.example.model.GameConfig
import com.example.model.formatIqd
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.roundToInt

data class RulesCopy(
    val rulesTitle: String,
    val rulesBtnDesc: String,
    val minStakeLabel: String,
    val maxStakeLabel: String,
    val maxSetsLabel: String,
    val maxRoundStakeLabel: String,
    val maxUserPayoutLabel: String,
    val maxRoundPayoutLabel: String,
    val targetRtpLabel: String,
    val ballRevealLabel: String,
    val payoutTableHeading: String,
    val picksCol: String,
    val hitsCol: String,
    val capExplainTitle: String,
    val capExplainBody: String,
    val slipCapNote: String,
    val termsBtn: String,
    val privacyBtn: String,
    val closeBtn: String,
    val acceptTermsTitle: String,
    val acceptTermsBody: String,
    val acceptTermsCheck: String,
    val acceptTermsConfirm: String,
    val reducedPayoutPrefix: String,
    val rawLabel: String,
    val finalLabel: String,
    val cancelLabel: String,
    val remainingSetsAndStake: (sets: Int, stakeIqd: String) -> String,
    val stakeMinMaxRange: (minIqd: String, maxIqd: String) -> String,
    val setsCountCapHit: (maxSets: Int) -> String,
    val footerAgeTag: String,
    val termsTitle: String,
    val privacyTitle: String,
    val adminConfigSectionTitle: String,
    val adminSaveAllLimitsBtn: String,
    val adminRtpPreviewTitle: String
)

private fun fmtNum(n: Long): String = NumberFormat.getNumberInstance(Locale.US).format(n)

fun rulesCopyFor(language: AppLanguage): RulesCopy = when (language) {
    AppLanguage.EN -> RulesCopy(
        rulesTitle = "Game Rules & Limits",
        rulesBtnDesc = "Game rules and payout table",
        minStakeLabel = "Min stake",
        maxStakeLabel = "Max per slip",
        maxSetsLabel = "Max sets / round",
        maxRoundStakeLabel = "Max stake / round",
        maxUserPayoutLabel = "Max win / user",
        maxRoundPayoutLabel = "Max win / round",
        targetRtpLabel = "Target RTP",
        ballRevealLabel = "Ball reveal",
        payoutTableHeading = "System Payout Table (x stake)",
        picksCol = "Picks",
        hitsCol = "Hits: Multiplier",
        capExplainTitle = "Proportional Payout Cap",
        capExplainBody = "Raw win = stake × multiplier. Each player's round payout is capped at the per-user limit. If combined player wins exceed the round cap, all payouts scale down proportionally (rounded down), so higher stakes still receive proportionally larger wins.",
        slipCapNote = "Round payouts are proportionally capped at the per-user and per-round limits.",
        termsBtn = "Terms",
        privacyBtn = "Privacy",
        closeBtn = "Close",
        acceptTermsTitle = "Age & Terms Confirmation",
        acceptTermsBody = "Before placing your first bet, confirm that you are 18+ years old and accept the NovaKeno Terms of Service and Privacy Policy.",
        acceptTermsCheck = "I confirm I am 18+ and accept the Terms & Privacy Policy.",
        acceptTermsConfirm = "Confirm & Place Bet",
        reducedPayoutPrefix = "Cap applied",
        rawLabel = "Raw",
        finalLabel = "Paid",
        cancelLabel = "Cancel",
        remainingSetsAndStake = { sets, stake -> "Remaining this round: $sets sets • $stake" },
        stakeMinMaxRange = { min, max -> "Min $min – Max $max" },
        setsCountCapHit = { max -> "Sorry, you cannot buy more than $max sets." },
        footerAgeTag = "18+ · Play responsibly · ",
        termsTitle = "Terms of Service",
        privacyTitle = "Privacy Policy",
        adminConfigSectionTitle = "Game Limits, RTP & Rules Config",
        adminSaveAllLimitsBtn = "Save All Rules & Limits",
        adminRtpPreviewTitle = "Exact RTP per pick count (target 74%–76%)"
    )

    AppLanguage.SORANI -> RulesCopy(
        rulesTitle = "یاساکان و سنوورەکانی یاری",
        rulesBtnDesc = "یاساکانی یاری و خشتەی بردنەوە",
        minStakeLabel = "کەمترین گرەو",
        maxStakeLabel = "زۆرترین لەسەر یەک سێت",
        maxSetsLabel = "زۆرترین سێت / گەڕ",
        maxRoundStakeLabel = "زۆرترین پارە / گەڕ",
        maxUserPayoutLabel = "زۆرترین بردنەوە / یاریزان",
        maxRoundPayoutLabel = "زۆرترین بردنەوە / گەڕ",
        targetRtpLabel = "RTPی ئامانج",
        ballRevealLabel = "دەرکەوتنی تۆپ",
        payoutTableHeading = "خشتەی بردنەوەی سیستەم (× گرەو)",
        picksCol = "هەڵبژاردن",
        hitsCol = "ڕاستەکان: چەندجارە",
        capExplainTitle = "سنووری ڕێژەیی بردنەوە",
        capExplainBody = "بردنەوەی خاو = گرەو × چەندجارە. بردنەوەی هەر یاریزانێک لە گەڕێکدا بەپێی سنووری یاریزان دەپارێزرێت. ئەگەر کۆی هەموو بردنەوەکان لە سنووری گەڕەکە تێپەڕێت، هەموو بردنەوەکان بە ڕێژەیی کەم دەکرێنەوە (بەرەو خوار خڕ دەکرێنەوە).",
        slipCapNote = "بردنەوەکانی گەڕ بە ڕێژەیی سنووردار دەکرێن بەپێی سنووری یاریزان و گەڕ.",
        termsBtn = "مەرجەکان",
        privacyBtn = "تایبەتمەندی",
        closeBtn = "داخستن",
        acceptTermsTitle = "پشتڕاستکردنەوەی تەمەن و مەرجەکان",
        acceptTermsBody = "پێش یەکەم گرەو، تکایە پشتڕاستی بکەرەوە کە تەمەنت ١٨ ساڵ یان زیاترە و مەرجەکانی خزمەتگوزاری و سیاسەتی تایبەتمەندی NovaKeno قبوڵ دەکەیت.",
        acceptTermsCheck = "پشتڕاستی دەکەمەوە کە ١٨+ ساڵم و مەرج و تایبەتمەندی قبوڵ دەکەم.",
        acceptTermsConfirm = "پشتڕاستکردنەوە و گرەوکردن",
        reducedPayoutPrefix = "سنوور جێبەجێ کرا",
        rawLabel = "خاو",
        finalLabel = "دراو",
        cancelLabel = "پاشگەزبوونەوە",
        remainingSetsAndStake = { sets, stake -> "ماوەی ئەم گەڕە: $sets سێت • $stake" },
        stakeMinMaxRange = { min, max -> "کەمترین $min – زۆرترین $max" },
        setsCountCapHit = { max -> "ببورە، ناتوانیت لە $max سێت زیاتر بکڕیت." },
        footerAgeTag = "18+ · بە بەرپرسیارییەوە یاری بکە · ",
        termsTitle = "مەرجەکانی خزمەتگوزاری",
        privacyTitle = "سیاسەتی تایبەتمەندی",
        adminConfigSectionTitle = "ڕێکخستنی سنوور و RTP و یاساکان",
        adminSaveAllLimitsBtn = "پاشەکەوتکردنی هەموو سنوورەکان",
        adminRtpPreviewTitle = "RTPی ورد بۆ هەر هەڵبژاردنێک (ئامانج 74%–76%)"
    )

    AppLanguage.BADINI -> RulesCopy(
        rulesTitle = "یاسا و سنوورێن یاریێ",
        rulesBtnDesc = "یاسایێن یاریێ و خشتێ بردنەوێ",
        minStakeLabel = "کێمترین گرەو",
        maxStakeLabel = "زۆرترین ل سەر ئێک سێت",
        maxSetsLabel = "زۆرترین سێت / گەڕ",
        maxRoundStakeLabel = "زۆرترین پارە / گەڕ",
        maxUserPayoutLabel = "زۆرترین بردنەوە / یاریزان",
        maxRoundPayoutLabel = "زۆرترین بردنەوە / گەڕ",
        targetRtpLabel = "RTP یا ئارمانج",
        ballRevealLabel = "دەرکەفتنا تەپکێ",
        payoutTableHeading = "خشتێ بردنەوێ یێ سیستەمی (× گرەو)",
        picksCol = "هەلبژاردن",
        hitsCol = "درست: چەندجارە",
        capExplainTitle = "سنوورێ ڕێژەیی یێ بردنەوێ",
        capExplainBody = "بردنەوا خاو = گرەو × چەندجارە. بردنەوا هەر یاریزانەکی د گەڕەکێدا ل گورەی سنوورێ یاریزانی دهێتە پاراستن. ئەگەر کۆما هەمی بردنەوان ژ سنوورێ گەڕێ زێدەتر بیت، هەمی بردنەوە ب ڕێژەیی دهێنە کێمکرن (بۆ خوارێ خڕ دبن).",
        slipCapNote = "بردنەوێن گەڕێ ب ڕێژەیی دهێنە سنووردارکرن ل گورەی سنوورێ یاریزانی و گەڕێ.",
        termsBtn = "مەرج",
        privacyBtn = "تایبەتمەندی",
        closeBtn = "گرتن",
        acceptTermsTitle = "پشتڕاستکرنا ژی و مەرجان",
        acceptTermsBody = "بەری گرەوا خو یا ئێکێ، هیڤیە پشتڕاست بکە کو ژیێ تە ١٨ سال یان زێدەترە و تو مەرجێن خزمەتگوزاری و سیاسەتا تایبەتمەندیا NovaKeno قەبوول دکەی.",
        acceptTermsCheck = "پشتڕاست دکەم کو ١٨+ سالم و مەرج و تایبەتمەندی قەبوول دکەم.",
        acceptTermsConfirm = "پشتڕاستکرن و گرەوکرن",
        reducedPayoutPrefix = "سنوور هاتە جێبەجێکرن",
        rawLabel = "خاو",
        finalLabel = "هاتە دان",
        cancelLabel = "پاشگەزبوون",
        remainingSetsAndStake = { sets, stake -> "ماوێ ڤێ گەڕێ: $sets سێت • $stake" },
        stakeMinMaxRange = { min, max -> "کێمترین $min – زۆرترین $max" },
        setsCountCapHit = { max -> "ببورە، تو نەشێی ژ $max سێتان زێدەتر بکڕی." },
        footerAgeTag = "18+ · ب بەرپرسیاری یاریێ بکە · ",
        termsTitle = "مەرجێن خزمەتگوزاریێ",
        privacyTitle = "سیاسەتا تایبەتمەندیێ",
        adminConfigSectionTitle = "ڕێکخستنا سنوور و RTP و یاسایان",
        adminSaveAllLimitsBtn = "پاشەکەفتکرنا هەمی سنووران",
        adminRtpPreviewTitle = "RTP یا درست بۆ هەر هەلبژاردنەکێ (ئارمانج 74%–76%)"
    )

    AppLanguage.ARABIC -> RulesCopy(
        rulesTitle = "قواعد وحدود اللعبة",
        rulesBtnDesc = "قواعد اللعبة وجدول الأرباح",
        minStakeLabel = "الحد الأدنى للرهان",
        maxStakeLabel = "الحد الأقصى للورقة",
        maxSetsLabel = "أقصى عدد أوراق / جولة",
        maxRoundStakeLabel = "أقصى رهان / جولة",
        maxUserPayoutLabel = "أقصى ربح / لاعب",
        maxRoundPayoutLabel = "أقصى ربح / جولة",
        targetRtpLabel = "نسبة RTP المستهدفة",
        ballRevealLabel = "ظهور الكرة",
        payoutTableHeading = "جدول أرباح النظام (× الرهان)",
        picksCol = "الاختيارات",
        hitsCol = "الإصابات: المضاعف",
        capExplainTitle = "السقف النسبي للأرباح",
        capExplainBody = "الربح الخام = الرهان × المضاعف. يُحدد ربح كل لاعب في الجولة وفق حد اللاعب. وإذا تجاوز مجموع أرباح جميع اللاعبين حد الجولة، يتم تقليص جميع الأرباح بالتناسب (مع التقريب للأسفل).",
        slipCapNote = "تخضع أرباح الجولة لسقف نسبي وفق حدود اللاعب والجولة.",
        termsBtn = "الشروط",
        privacyBtn = "الخصوصية",
        closeBtn = "إغلاق",
        acceptTermsTitle = "تأكيد العمر والشروط",
        acceptTermsBody = "قبل وضع رهانك الأول، يرجى التأكيد أن عمرك 18 عاماً أو أكثر وأنك توافق على شروط الخدمة وسياسة الخصوصية الخاصة بـ NovaKeno.",
        acceptTermsCheck = "أؤكد أن عمري 18+ وأوافق على الشروط وسياسة الخصوصية.",
        acceptTermsConfirm = "تأكيد ووضع الرهان",
        reducedPayoutPrefix = "تم تطبيق السقف",
        rawLabel = "الخام",
        finalLabel = "المدفوع",
        cancelLabel = "إلغاء",
        remainingSetsAndStake = { sets, stake -> "المتبقي هذه الجولة: $sets ورقات • $stake" },
        stakeMinMaxRange = { min, max -> "الأدنى $min – الأقصى $max" },
        setsCountCapHit = { max -> "عذراً، لا يمكنك شراء أكثر من $max ورقة." },
        footerAgeTag = "18+ · العب بمسؤولية · ",
        termsTitle = "شروط الخدمة",
        privacyTitle = "سياسة الخصوصية",
        adminConfigSectionTitle = "إعدادات الحدود وRTP والقواعد",
        adminSaveAllLimitsBtn = "حفظ جميع الحدود والقواعد",
        adminRtpPreviewTitle = "نسبة RTP الدقيقة لكل اختيار (الهدف 74%–76%)"
    )
}

fun buildDynamicTermsParagraphs(language: AppLanguage, config: GameConfig): List<Pair<String, String>> {
    val minS = formatIqd(config.minStake)
    val maxS = formatIqd(config.maxStake)
    val maxSets = config.maxBetsPerUserPerRound
    val maxRoundS = formatIqd(config.maxStakePerUserPerRound)
    val maxUserWin = formatIqd(config.maxPayoutPerUserPerRound)
    val maxRoundWin = formatIqd(config.maxPayoutPerRound)
    val rtpPct = (config.targetRtp * 100.0).roundToInt()
    val reveal = config.ballRevealSeconds
    val dur = config.roundDurationSeconds
    val minDep = formatIqd(config.minDepositIqd)
    val minW = formatIqd(config.minWithdrawIqd)
    val maxW = formatIqd(config.maxWalletIqd)
    val email = config.contactEmail.ifBlank { "support@novvabet.com" }

    return when (language) {
        AppLanguage.EN -> listOf(
            "1. Eligibility & Responsible Play" to "You must be at least 18 years old to use NovaKeno (novvabet.com). You agree to play responsibly and only with funds you can afford.",
            "2. Game Format & RTP" to "Each Keno round draws 20 unique balls from 1 to 80 using a cryptographic RNG. Round cycle: ${dur}s (${reveal}s per ball reveal). Target RTP: ${rtpPct}% (rows 1–10 calibrated within 74%–76%).",
            "3. Live Limits" to "Min stake: $minS • Max per slip: $maxS • Max sets per round: ${fmtNum(maxSets.toLong())} • Max stake per player per round: $maxRoundS.",
            "4. Settlement & Proportional Cap" to "Raw win = stake × multiplier. Per-user payout cap: $maxUserWin. Combined round payout cap: $maxRoundWin. If combined wins exceed the round cap, all payouts scale down proportionally (rounded down).",
            "5. Pre-Draw Cancellation" to "Pending bets may be cancelled and refunded atomically up to 5 seconds before the round starts.",
            "6. Wallet Requests" to "Min deposit: $minDep (${config.depositProcessingTime}) • Min withdraw: $minW (${config.withdrawProcessingTime}) • Max single request: $maxW.",
            "7. Support & Updates" to "Updated ${config.termsUpdatedDate}. Contact: $email."
        )
        AppLanguage.SORANI -> listOf(
            "١. تەمەن و یاری بەرپرسیارانە" to "پێویستە تەمەنت لایەنی کەم ١٨ ساڵ بێت بۆ بەکارهێنانی NovaKeno.",
            "٢. شێوازی یاری و RTP" to "لە هەر گەڕێکدا ٢٠ تۆپی جیاواز لە ١ تا ٨٠ دەردەهێنرێن. ماوەی گەڕ: ${dur} چرکە (${reveal} چرکە بۆ هەر تۆپێک). RTPی ئامانج: ${rtpPct}%.",
            "٣. سنوورە زیندووەکان" to "کەمترین گرەو: $minS • زۆرترین لەسەر سێت: $maxS • زۆرترین سێت لە گەڕێکدا: ${fmtNum(maxSets.toLong())} • زۆرترین پارە بۆ هەر یاریزانێک لە گەڕێکدا: $maxRoundS.",
            "٤. یەکلاکردنەوە و سنووری ڕێژەیی" to "بردنەوەی خاو = گرەو × چەندجارە. سنووری یاریزان: $maxUserWin. سنووری گەڕ: $maxRoundWin. ئەگەر کۆی بردنەوەکان زیاتر بێت، هەموویان بە ڕێژەیی کەم دەکرێنەوە.",
            "٥. هەڵوەشاندنەوە پێش یاری" to "دەتوانیت گرەوە چاوەڕوانەکان تا ٥ چرکە پێش دەستپێکردنی گەڕ هەڵبوەشێنیتەوە.",
            "٦. داواکارییەکانی جزدان" to "کەمترین پارەدانان: $minDep • کەمترین ڕاکێشان: $minW • زۆرترین داواکاری: $maxW.",
            "٧. پەیوەندی" to "دوایین نوێکردنەوە ${config.termsUpdatedDate}. ئیمەیڵ: $email."
        )
        AppLanguage.BADINI -> listOf(
            "١. ژی و یاریا بەرپرسیارانە" to "پێدڤیە ژیێ تە ل کێم ١٨ سال بیت بۆ بکارئینانا NovaKeno.",
            "٢. شێوازێ یاریێ و RTP" to "د هەر گەڕەکێدا ٢٠ تەپکێن جودا ژ ١ تا ٨٠ دهێنە دەرێخستن. ماوێ گەڕێ: ${dur} چرکە (${reveal} چرکە بۆ هەر تەپکەکێ). RTP یا ئارمانج: ${rtpPct}%.",
            "٣. سنوورێن زیندی" to "کێمترین گرەو: $minS • زۆرترین ل سەر سێتێ: $maxS • زۆرترین سێت د گەڕێدا: ${fmtNum(maxSets.toLong())} • زۆرترین پارە بۆ هەر یاریزانەکی د گەڕێدا: $maxRoundS.",
            "٤. حیسابکرن و سنوورێ ڕێژەیی" to "بردنەوا خاو = گرەو × چەندجارە. سنوورێ یاریزانی: $maxUserWin. سنوورێ گەڕێ: $maxRoundWin. ئەگەر کۆما بردنەوان زێدەتر بیت، هەمی ب ڕێژەیی دهێنە کێمکرن.",
            "٥. هەلوەشاندن بەری یاریێ" to "تو دشێی گرەوێن ل هێڤیێ تا ٥ چرکان بەری دەسپێکرنا گەڕێ هەلبوەشینی.",
            "٦. داخوازیێن جزدانێ" to "کێمترین پارەدانان: $minDep • کێمترین ڕاکێشان: $minW • زۆرترین داخوازی: $maxW.",
            "٧. پەیوەندی" to "دووماهیک نووکرن ${config.termsUpdatedDate}. ئیمەیل: $email."
        )
        AppLanguage.ARABIC -> listOf(
            "1. الأهلية واللعب المسؤول" to "يجب أن يكون عمرك 18 عاماً على الأقل لاستخدام NovaKeno.",
            "2. نظام اللعبة وRTP" to "يتم سحب 20 كرة فريدة من 1 إلى 80 في كل جولة. مدة الجولة: ${dur} ثانية (${reveal} ثوانٍ لكل كرة). نسبة RTP المستهدفة: ${rtpPct}%.",
            "3. الحدود المباشرة" to "الحد الأدنى: $minS • الحد الأقصى للورقة: $maxS • أقصى عدد أوراق/جولة: ${fmtNum(maxSets.toLong())} • أقصى رهان للاعب/جولة: $maxRoundS.",
            "4. التسوية والسقف النسبي" to "الربح الخام = الرهان × المضاعف. سقف اللاعب: $maxUserWin. سقف الجولة: $maxRoundWin. إذا تجاوز مجموع الأرباح سقف الجولة، يتم التقليص بالتناسب.",
            "5. الإلغاء قبل السحب" to "يمكن إلغاء الرهانات المعلقة واسترداد مبلغها قبل 5 ثوانٍ من بدء الجولة.",
            "6. طلبات المحفظة" to "الحد الأدنى للإيداع: $minDep • الحد الأدنى للسحب: $minW • الحد الأقصى للطلب: $maxW.",
            "7. الدعم" to "آخر تحديث ${config.termsUpdatedDate}. التواصل: $email."
        )
    }
}

fun buildDynamicPrivacyParagraphs(language: AppLanguage, config: GameConfig): List<Pair<String, String>> {
    val email = config.contactEmail.ifBlank { "support@novvabet.com" }
    return when (language) {
        AppLanguage.EN -> listOf(
            "1. Account Data" to "We store your Google Sign-In profile (UID, display name, email, avatar) to manage your NovaKeno account, balance, and terms acceptance timestamp.",
            "2. Game & Wallet Records" to "Your Keno tickets, round statistics, wallet requests, balance logs, and support chat messages are securely stored in Google Firebase Firestore with strict access rules.",
            "3. Security & Privacy" to "All connections are encrypted. We never sell your personal data to third parties or display unauthorized advertising.",
            "4. Data Requests" to "Updated ${config.termsUpdatedDate}. For deletion or privacy inquiries, email $email."
        )
        AppLanguage.SORANI -> listOf(
            "١. زانیاری هەژمار" to "پرۆفایلی Google (UID، ناو، ئیمەیڵ، وێنە) بۆ بەڕێوەبردنی هەژمار و باڵانس و کاتی قبوڵکردنی مەرجەکان هەڵدەگیرێت.",
            "٢. تۆماری یاری و جزدان" to "تیکیتەکان و داواکارییەکانی جزدان و چاتی پاڵپشتی بە شێوەیەکی پارێزراو لە Firebase Firestore هەڵدەگیرێن.",
            "٣. پاراستن" to "زانیارییە کەسییەکانت بە هیچ لایەنێکی سێیەم نافرۆشرێن.",
            "٤. پەیوەندی" to "دوایین نوێکردنەوە ${config.termsUpdatedDate}. ئیمەیڵ: $email."
        )
        AppLanguage.BADINI -> listOf(
            "١. زانیاریێن هەژمارێ" to "پرۆفایلێ Google (UID، ناڤ، ئیمەیل، وێنە) بۆ برێڤەبرنا هەژمارێ و باڵانس و دەمێ قەبوولکرنا مەرجان دهێنە پاراستن.",
            "٢. تۆمارێن یاریێ و جزدانێ" to "تیکیت و داخوازیێن جزدانێ و چاتێ پشتەڤانیێ ب پارێزراوی د Firebase Firestore دا دهێنە هەلگرتن.",
            "٣. پاراستن" to "زانیاریێن تە یێن کەسی بۆ چ ئالیێن سێیێ ناهێنە فرۆتن.",
            "٤. پەیوەندی" to "دووماهیک نووکرن ${config.termsUpdatedDate}. ئیمەیل: $email."
        )
        AppLanguage.ARABIC -> listOf(
            "1. بيانات الحساب" to "نحفظ بيانات تسجيل الدخول عبر Google (المعرف والاسم والبريد والصورة) لإدارة حسابك ورصيدك وتاريخ الموافقة على الشروط.",
            "2. سجلات اللعب والمحفظة" to "تُحفظ تذاكرك وطلبات المحفظة ورسائل الدعم بشكل آمن في Firebase Firestore بقواعد وصول صارمة.",
            "3. الأمان والخصوصية" to "لا نبيع بياناتك الشخصية لأي طرف ثالث وتكون جميع الاتصالات مشفرة.",
            "4. طلبات البيانات" to "آخر تحديث ${config.termsUpdatedDate}. للتواصل: $email."
        )
    }
}

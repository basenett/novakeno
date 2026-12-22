package com.example.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.localization.AppLanguage
import com.example.model.GameConfig
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.GlassBorder

data class MaintenanceCopy(
    val badge: String,
    val fullTitle: String,
    val fullMessage: String,
    val depositTitle: String,
    val depositMessage: String,
    val withdrawTitle: String,
    val withdrawMessage: String,
    val waitLabel: String,
    val adminAccessBtn: String,
    val signOutBtn: String,
    val nonAdminNote: String,
    val proBannerFull: String,
    val proBannerPartial: String,
    val turnOffBtn: String,
    val adminOverridePill: String,
    val adminCardTitle: String,
    val adminCardDesc: String,
    val liveBadge: String,
    val maintBadge: String,
    val fullLabel: String,
    val fullSub: String,
    val depLabel: String,
    val depSub: String,
    val wdLabel: String,
    val wdSub: String,
    val noteLabel: String,
    val notePlaceholder: String,
    val applyBtn: String
)

fun maintenanceCopyFor(lang: AppLanguage): MaintenanceCopy = when (lang) {
    AppLanguage.BADINI -> MaintenanceCopy(
        badge = "د دۆخێ چاککرنێدایە",
        fullTitle = "سایت و ئەپ کار لسەر دهێتە کرن",
        fullMessage = "سایت و ئەپ نوکە کار لسەر دهێتە کرن و چاککرن. هیڤیە چاڤەرێ بە — دێ ب زوترین دەم ڤەگەڕین.",
        depositTitle = "پارە دانان کار لسەر دهێتە کرن",
        depositMessage = "بەشێ پارە دانانێ نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە و پاشی دوبارە هەول بدە.",
        withdrawTitle = "پارە راکێشان کار لسەر دهێتە کرن",
        withdrawMessage = "بەشێ پارە راکێشانێ نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە و پاشی دوبارە هەول بدە.",
        waitLabel = "هیڤیە چاڤەرێ بە...",
        adminAccessBtn = "چوونە ژوور یا ئەدمین پرو",
        signOutBtn = "دەرکەفتن",
        nonAdminNote = "ل دەمێ چاککرنێدا بەس ئەدمین پرو دشێت بچیتە د ناف سایت و ئەپی دا.",
        proBannerFull = "مەینتێنەنس چالاکە — بەس ئەدمین پرو دشێت ببینیت و دەستکاریێ بکەت",
        proBannerPartial = "چاککرنا بەشەکی چالاکە — بەس ئەدمین پرو دشێت ببینیت",
        turnOffBtn = "گرتن (OFF)",
        adminOverridePill = "چاککرن چالاکە (بەس بو ئەدمین پرو دیارە)",
        adminCardTitle = "کونترۆلا مەینتێنەنسێ (چاککرن)",
        adminCardDesc = "بەس بو ئەدمین پرو. دەمێ چالاک بیت کەسێ دی نەشێت ببینیت و دەستکاریێ بکەت.",
        liveBadge = "ڤەکریە",
        maintBadge = "چاککرن",
        fullLabel = "مەینتێنەنس بو هەمی سایت و ئەپی",
        fullSub = "هەمی سکرینان بو یوسەر و ئەدمینێ نورمال دگریت",
        depLabel = "چاککرنا پارە دانانێ",
        depSub = "سکرینا پارە دانانێ و ناردنێ دگریت",
        wdLabel = "چاککرنا پارە راکێشانێ",
        wdSub = "سکرینا راکێشانێ و ناردنێ دگریت",
        noteLabel = "نامەیا تایبەت (ئارەزومەندانە)",
        notePlaceholder = "نموونە: دێ پشتی ١٥ دەقان ڤەگەڕین...",
        applyBtn = "جێبەجێکرنا دۆخێ چاککرنێ"
    )
    AppLanguage.SORANI -> MaintenanceCopy(
        badge = "لەژێر چاککردنەوەدایە",
        fullTitle = "سایت و ئەپ کار لەسەر دەکرێت",
        fullMessage = "سایت و ئەپ لە ئێستادا لەژێر چاککردنەوە و پەرەپێدانن. تکایە چاوەڕێ بە — بە زووترین کات دەگەڕێینەوە.",
        depositTitle = "دانانی پارە کار لەسەر دەکرێت",
        depositMessage = "بەشی دانانی پارە لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە و دواتر دووبارە هەوڵبدەرەوە.",
        withdrawTitle = "ڕاکێشانی پارە کار لەسەر دەکرێت",
        withdrawMessage = "بەشی ڕاکێشانی پارە لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە و دواتر دووبارە هەوڵبدەرەوە.",
        waitLabel = "تکایە چاوەڕێ بە...",
        adminAccessBtn = "چوونەژوورەوەی ئەدمین پرۆ",
        signOutBtn = "چوونەدەرەوە",
        nonAdminNote = "لە کاتی چاککردنەوەدا تەنها ئەدمین پرۆ دەتوانێت بچێتە ناو سایت و ئەپ.",
        proBannerFull = "دۆخی چاککردنەوە چالاکە — تەنها ئەدمین پرۆ دەتوانێت بیبینێت",
        proBannerPartial = "چاککردنەوەی بەشەکان چالاکە — تەنها ئەدمین پرۆ دەتوانێت بیبینێت",
        turnOffBtn = "داخستن (OFF)",
        adminOverridePill = "چاککردنەوە چالاکە (تەنها بۆ ئەدمین پرۆ دیارە)",
        adminCardTitle = "کۆنتڕۆڵی چاککردنەوە",
        adminCardDesc = "تەنها بۆ ئەدمین پرۆ. کاتێک چالاک بێت تەنها تۆ سایت و ئەپ دەبینیت.",
        liveBadge = "کراوەیە",
        maintBadge = "چاککردنەوە",
        fullLabel = "چاککردنەوەی تەواوی سایت و ئەپ",
        fullSub = "هەموو شاشەکان بۆ بەکارهێنەر و ئەدمینی ئاسایی دادەخات",
        depLabel = "چاککردنەوەی دانانی پارە",
        depSub = "شاشەی دانانی پارە دادەخات",
        wdLabel = "چاککردنەوەی ڕاکێشانی پارە",
        wdSub = "شاشەی ڕاکێشانی پارە دادەخات",
        noteLabel = "پەیامی تایبەت (ئارەزوومەندانە)",
        notePlaceholder = "نموونە: دوای ١٥ خولەکی تر دەگەڕێینەوە...",
        applyBtn = "جێبەجێکردنی دۆخی چاککردنەوە"
    )
    AppLanguage.ARABIC -> MaintenanceCopy(
        badge = "تحت الصيانة",
        fullTitle = "الموقع والتطبيق قيد الصيانة",
        fullMessage = "نعمل حالياً على تحديث وتطوير الموقع والتطبيق. يرجى الانتظار — سنعود إليكم في أقرب وقت.",
        depositTitle = "الإيداع قيد الصيانة",
        depositMessage = "خدمة الإيداع متوقفة مؤقتاً للصيانة. يرجى الانتظار والمحاولة لاحقاً.",
        withdrawTitle = "السحب قيد الصيانة",
        withdrawMessage = "خدمة السحب متوقفة مؤقتاً للصيانة. يرجى الانتظار والمحاولة لاحقاً.",
        waitLabel = "يرجى الانتظار...",
        adminAccessBtn = "دخول الأدمن برو",
        signOutBtn = "تسجيل الخروج",
        nonAdminNote = "الوصول مقتصر حالياً على الأدمن برو فقط أثناء الصيانة.",
        proBannerFull = "وضع الصيانة مفعّل — مرئي ومتاح للأدمن برو فقط",
        proBannerPartial = "صيانة أحد الأقسام مفعّلة — مرئية للأدمن برو فقط",
        turnOffBtn = "إيقاف (OFF)",
        adminOverridePill = "الصيانة مفعّلة (مرئي للأدمن برو فقط)",
        adminCardTitle = "إعدادات وضع الصيانة",
        adminCardDesc = "للأدمن برو فقط. عند التفعيل لا يرى الموقع والتطبيق إلا أنت فقط.",
        liveBadge = "متاح",
        maintBadge = "صيانة",
        fullLabel = "صيانة كاملة للموقع والتطبيق",
        fullSub = "يخفي جميع الشاشات عن المستخدمين والأدمن العادي",
        depLabel = "صيانة الإيداع",
        depSub = "يغلق صفحة الإيداع وإرسال الطلبات",
        wdLabel = "صيانة السحب",
        wdSub = "يغلق صفحة السحب وإرسال الطلبات",
        noteLabel = "رسالة مخصصة (اختياري)",
        notePlaceholder = "مثال: نعود خلال 15 دقيقة...",
        applyBtn = "تطبيق حالة الصيانة"
    )
    AppLanguage.EN -> MaintenanceCopy(
        badge = "UNDER MAINTENANCE",
        fullTitle = "Site & App Under Maintenance",
        fullMessage = "We are currently updating and improving NovaKeno. Please wait — we will be back online shortly.",
        depositTitle = "Deposits Under Maintenance",
        depositMessage = "The deposit service is temporarily under maintenance. Please wait and try again shortly.",
        withdrawTitle = "Withdrawals Under Maintenance",
        withdrawMessage = "The withdrawal service is temporarily under maintenance. Please wait and try again shortly.",
        waitLabel = "Please wait...",
        adminAccessBtn = "Pro Admin Access",
        signOutBtn = "Sign Out",
        nonAdminNote = "Access is currently restricted to Pro Admin only during maintenance.",
        proBannerFull = "Full Maintenance is ON — visible & editable only by Pro Admin",
        proBannerPartial = "Module Maintenance is ON — visible only to Pro Admin",
        turnOffBtn = "Turn OFF",
        adminOverridePill = "Maintenance ON (visible only to Pro Admin)",
        adminCardTitle = "Maintenance Mode Controls",
        adminCardDesc = "Pro Admin only. When ON, only you can view and use the site & app — nobody else.",
        liveBadge = "LIVE",
        maintBadge = "MAINTENANCE",
        fullLabel = "Full Site & App Maintenance",
        fullSub = "Locks all screens for users & normal admins",
        depLabel = "Deposit Maintenance",
        depSub = "Locks deposit screen & submissions",
        wdLabel = "Withdraw Maintenance",
        wdSub = "Locks withdrawal screen & submissions",
        noteLabel = "Optional Custom Message",
        notePlaceholder = "e.g. Updating servers, back in 15 minutes...",
        applyBtn = "Apply Maintenance Status"
    )
}

@Composable
private fun AnimatedMaintenanceEmblem(compact: Boolean = false) {
    val inf = rememberInfiniteTransition(label = "maint_emblem")
    val spin by inf.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(8500, easing = LinearEasing), RepeatMode.Restart),
        label = "gear_spin"
    )
    val pulse by inf.animateFloat(
        initialValue = 1f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(tween(1900), RepeatMode.Reverse),
        label = "ring_pulse"
    )
    val ringAlpha by inf.animateFloat(
        initialValue = 0.55f,
        targetValue = 0.14f,
        animationSpec = infiniteRepeatable(tween(1900), RepeatMode.Reverse),
        label = "ring_alpha"
    )

    val outer = if (compact) 74.dp else 96.dp
    val inner = if (compact) 54.dp else 72.dp
    val iconSize = if (compact) 28.dp else 36.dp

    Box(modifier = Modifier.size(outer), contentAlignment = Alignment.Center) {
        Box(
            modifier = Modifier
                .size(outer)
                .scale(pulse)
                .alpha(ringAlpha)
                .clip(CircleShape)
                .background(Color.Transparent)
        ) {
            Surface(
                shape = CircleShape,
                color = Color.Transparent,
                border = BorderStroke(2.dp, AppleGold),
                modifier = Modifier.fillMaxSize()
            ) {}
        }
        Surface(
            shape = RoundedCornerShape(if (compact) 18.dp else 22.dp),
            color = Color.Transparent,
            border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.55f)),
            modifier = Modifier.size(inner)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                AppleGold.copy(alpha = 0.24f),
                                AppleBlue.copy(alpha = 0.20f)
                            )
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Settings,
                    contentDescription = "Maintenance",
                    tint = AppleGold,
                    modifier = Modifier
                        .size(iconSize)
                        .rotate(spin)
                )
            }
        }
    }
}

@Composable
private fun MaintenanceShimmerBar(modifier: Modifier = Modifier) {
    val inf = rememberInfiniteTransition(label = "maint_bar")
    val shift by inf.animateFloat(
        initialValue = -0.5f,
        targetValue = 1.5f,
        animationSpec = infiniteRepeatable(tween(1800, easing = LinearEasing), RepeatMode.Restart),
        label = "shimmer_shift"
    )
    Box(
        modifier = modifier
            .fillMaxWidth()
            .widthIn(max = 260.dp)
            .height(6.dp)
            .clip(RoundedCornerShape(50))
            .background(Color.White.copy(alpha = 0.10f))
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val barW = size.width * 0.46f
            val x = (size.width * shift) - (barW * 0.5f)
            drawRect(
                brush = Brush.horizontalGradient(
                    colors = listOf(Color.Transparent, AppleGold, AppleBlue, Color.Transparent),
                    startX = x,
                    endX = x + barW
                ),
                topLeft = Offset(x, 0f),
                size = androidx.compose.ui.geometry.Size(barW, size.height)
            )
        }
    }
}

@Composable
private fun MaintenanceStatusPill(text: String) {
    val inf = rememberInfiniteTransition(label = "maint_dot")
    val dotAlpha by inf.animateFloat(
        initialValue = 1f,
        targetValue = 0.35f,
        animationSpec = infiniteRepeatable(tween(900), RepeatMode.Reverse),
        label = "dot_alpha"
    )
    Surface(
        shape = RoundedCornerShape(50),
        color = AppleGold.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.45f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .alpha(dotAlpha)
                    .clip(CircleShape)
                    .background(AppleGold)
            )
            Text(
                text = text,
                fontSize = 11.sp,
                fontWeight = FontWeight.ExtraBold,
                color = Color(0xFFFFD86B),
                letterSpacing = 0.5.sp
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FullScreenMaintenanceOverlay(
    language: AppLanguage,
    customNote: String,
    isSignedInNonAdmin: Boolean,
    isAdminAuthLoading: Boolean = false,
    onSelectLanguage: (AppLanguage) -> Unit,
    onProAdminSignInClick: () -> Unit,
    onSignOutClick: () -> Unit
) {
    val copy = remember(language) { maintenanceCopyFor(language) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.linearGradient(
                    colors = listOf(Color(0xFF070A11), Color(0xFF0F1729), Color(0xFF06090F))
                )
            )
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .testTag("maintenance_fullscreen_overlay")
    ) {
        // Subtle ambient orbs
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(AppleGold.copy(alpha = 0.22f), Color.Transparent),
                    center = Offset(size.width * 0.15f, size.height * 0.16f),
                    radius = size.minDimension * 0.55f
                ),
                radius = size.minDimension * 0.55f,
                center = Offset(size.width * 0.15f, size.height * 0.16f)
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(AppleBlue.copy(alpha = 0.24f), Color.Transparent),
                    center = Offset(size.width * 0.85f, size.height * 0.82f),
                    radius = size.minDimension * 0.6f
                ),
                radius = size.minDimension * 0.6f,
                center = Offset(size.width * 0.85f, size.height * 0.82f)
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Surface(
                shape = RoundedCornerShape(28.dp),
                color = Color(0xFF101624).copy(alpha = 0.88f),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.14f)),
                tonalElevation = 12.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 460.dp)
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = 22.dp, vertical = 26.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val langs = listOf(
                            AppLanguage.EN to "EN",
                            AppLanguage.BADINI to "بادینی",
                            AppLanguage.SORANI to "سۆرانی",
                            AppLanguage.ARABIC to "العربية"
                        )
                        langs.forEach { (lang, label) ->
                            val active = language == lang
                            Surface(
                                onClick = { onSelectLanguage(lang) },
                                shape = RoundedCornerShape(50),
                                color = if (active) AppleGold else Color.White.copy(alpha = 0.06f),
                                border = BorderStroke(
                                    1.dp,
                                    if (active) Color(0xFFFFE9A2) else Color.White.copy(alpha = 0.14f)
                                ),
                                modifier = Modifier.minimumInteractiveComponentSize()
                            ) {
                                Text(
                                    text = label,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (active) Color(0xFF151003) else Color(0xFFCDD7EA),
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }

                    AnimatedMaintenanceEmblem(compact = false)
                    MaintenanceStatusPill(copy.badge)

                    Text(
                        text = copy.fullTitle,
                        fontSize = 23.sp,
                        lineHeight = 30.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFFF6F8FC),
                        textAlign = TextAlign.Center
                    )

                    Text(
                        text = copy.fullMessage,
                        fontSize = 14.5.sp,
                        lineHeight = 23.sp,
                        color = Color(0xFFB7C3DA),
                        textAlign = TextAlign.Center
                    )

                    if (customNote.isNotBlank()) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = AppleGold.copy(alpha = 0.11f),
                            border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.34f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = customNote,
                                fontSize = 13.sp,
                                lineHeight = 20.sp,
                                color = Color(0xFFFFE39A),
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                            )
                        }
                    }

                    Spacer(Modifier.height(2.dp))
                    MaintenanceShimmerBar()
                    Text(
                        text = copy.waitLabel,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF8FA0BE)
                    )

                    Surface(
                        shape = RoundedCornerShape(50),
                        color = Color.White.copy(alpha = 0.05f),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.09f))
                    ) {
                        Text(
                            text = "NovaKeno • novvabet.com",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFFCDD7EA),
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                        )
                    }

                    Spacer(Modifier.height(4.dp))
                    if (isSignedInNonAdmin) {
                        Text(
                            text = copy.nonAdminNote,
                            fontSize = 11.5.sp,
                            color = Color(0xFFFF9F94),
                            textAlign = TextAlign.Center
                        )
                        OutlinedButton(
                            onClick = onSignOutClick,
                            shape = RoundedCornerShape(50),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f)),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("maint_signout_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Logout,
                                contentDescription = copy.signOutBtn,
                                tint = Color(0xFFB7C3DA),
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(copy.signOutBtn, color = Color(0xFFCDD7EA), fontSize = 12.sp)
                        }
                    } else {
                        OutlinedButton(
                            onClick = onProAdminSignInClick,
                            enabled = !isAdminAuthLoading,
                            shape = RoundedCornerShape(50),
                            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f)),
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("maint_pro_admin_signin_button")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Shield,
                                contentDescription = copy.adminAccessBtn,
                                tint = AppleGold,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(copy.adminAccessBtn, color = Color(0xFFCDD7EA), fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun InlineMaintenanceCard(
    language: AppLanguage,
    isDeposit: Boolean,
    customNote: String
) {
    val copy = remember(language) { maintenanceCopyFor(language) }
    Surface(
        shape = RoundedCornerShape(22.dp),
        color = Color(0xFF101624).copy(alpha = 0.92f),
        border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.36f)),
        modifier = Modifier
            .fillMaxWidth()
            .testTag(if (isDeposit) "deposit_maintenance_card" else "withdraw_maintenance_card")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(AppleGold.copy(alpha = 0.12f), Color.Transparent)
                    )
                )
                .padding(horizontal = 20.dp, vertical = 26.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            AnimatedMaintenanceEmblem(compact = true)
            MaintenanceStatusPill(copy.badge)
            Text(
                text = if (isDeposit) copy.depositTitle else copy.withdrawTitle,
                fontSize = 19.sp,
                fontWeight = FontWeight.ExtraBold,
                color = Color(0xFFF6F8FC),
                textAlign = TextAlign.Center
            )
            Text(
                text = if (isDeposit) copy.depositMessage else copy.withdrawMessage,
                fontSize = 13.5.sp,
                lineHeight = 21.sp,
                color = Color(0xFFB7C3DA),
                textAlign = TextAlign.Center
            )
            if (customNote.isNotBlank()) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = AppleGold.copy(alpha = 0.11f),
                    border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.34f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = customNote,
                        fontSize = 12.5.sp,
                        color = Color(0xFFFFE39A),
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp)
                    )
                }
            }
            MaintenanceShimmerBar()
            Text(
                text = copy.waitLabel,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF8FA0BE)
            )
        }
    }
}

@Composable
fun ProAdminMaintenanceBanner(
    language: AppLanguage,
    isFullMaintenance: Boolean,
    onTurnOffAll: () -> Unit
) {
    val copy = remember(language) { maintenanceCopyFor(language) }
    Surface(
        color = Color(0xFFD99513),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("pro_admin_maintenance_banner")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .windowInsetsPadding(WindowInsets.statusBars)
                .padding(horizontal = 14.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(
                    imageVector = Icons.Rounded.AdminPanelSettings,
                    contentDescription = null,
                    tint = Color(0xFF1A1202),
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = if (isFullMaintenance) copy.proBannerFull else copy.proBannerPartial,
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color(0xFF1A1202),
                    lineHeight = 15.sp
                )
            }
            Spacer(Modifier.width(8.dp))
            Button(
                onClick = onTurnOffAll,
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF1A1202),
                    contentColor = Color(0xFFFFD86B)
                ),
                shape = RoundedCornerShape(50),
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .testTag("pro_admin_turn_off_maint_button")
            ) {
                Text(copy.turnOffBtn, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
            }
        }
    }
}

@Composable
fun ProAdminMaintenanceCard(
    language: AppLanguage,
    gameConfig: GameConfig,
    onApplyMaintenance: (Boolean, Boolean, Boolean, String) -> Unit
) {
    val copy = remember(language) { maintenanceCopyFor(language) }
    var fullOn by remember(gameConfig) { mutableStateOf(gameConfig.maintenanceMode) }
    var depOn by remember(gameConfig) { mutableStateOf(gameConfig.depositMaintenance) }
    var wdOn by remember(gameConfig) { mutableStateOf(gameConfig.withdrawMaintenance) }
    var note by remember(gameConfig) { mutableStateOf(gameConfig.maintenanceNote) }

    LaunchedEffect(
        gameConfig.maintenanceMode,
        gameConfig.depositMaintenance,
        gameConfig.withdrawMaintenance,
        gameConfig.maintenanceNote
    ) {
        fullOn = gameConfig.maintenanceMode
        depOn = gameConfig.depositMaintenance
        wdOn = gameConfig.withdrawMaintenance
        note = gameConfig.maintenanceNote
    }

    val anyActive = fullOn || depOn || wdOn

    Surface(
        shape = RoundedCornerShape(20.dp),
        color = Color(0xFF131926),
        border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.36f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = copy.adminCardTitle,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = AppleGold,
                    modifier = Modifier.weight(1f)
                )
                Surface(
                    shape = RoundedCornerShape(50),
                    color = if (anyActive) AppleGold.copy(alpha = 0.2f) else AppleEmerald.copy(alpha = 0.16f),
                    border = BorderStroke(1.dp, if (anyActive) AppleGold else AppleEmerald)
                ) {
                    Text(
                        text = if (anyActive) copy.maintBadge else copy.liveBadge,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (anyActive) Color(0xFFFFD86B) else AppleEmerald,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }

            Text(
                text = copy.adminCardDesc,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            MaintenanceToggleRow(
                title = copy.fullLabel,
                subtitle = copy.fullSub,
                checked = fullOn,
                tag = "admin_maint_full_switch",
                onCheckedChange = { fullOn = it }
            )
            MaintenanceToggleRow(
                title = copy.depLabel,
                subtitle = copy.depSub,
                checked = depOn,
                tag = "admin_maint_deposit_switch",
                onCheckedChange = { depOn = it }
            )
            MaintenanceToggleRow(
                title = copy.wdLabel,
                subtitle = copy.wdSub,
                checked = wdOn,
                tag = "admin_maint_withdraw_switch",
                onCheckedChange = { wdOn = it }
            )

            OutlinedTextField(
                value = note,
                onValueChange = { if (it.length <= 240) note = it },
                label = { Text(copy.noteLabel) },
                placeholder = { Text(copy.notePlaceholder) },
                singleLine = false,
                maxLines = 2,
                modifier = Modifier.fillMaxWidth()
            )

            Button(
                onClick = { onApplyMaintenance(fullOn, depOn, wdOn, note.trim()) },
                colors = ButtonDefaults.buttonColors(
                    containerColor = AppleGold,
                    contentColor = Color(0xFF151003)
                ),
                shape = RoundedCornerShape(50),
                modifier = Modifier
                    .fillMaxWidth()
                    .minimumInteractiveComponentSize()
                    .testTag("admin_apply_maint_button")
            ) {
                Icon(
                    imageVector = Icons.Rounded.CheckCircle,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(8.dp))
                Text(copy.applyBtn, fontWeight = FontWeight.ExtraBold)
            }
        }
    }
}

@Composable
private fun MaintenanceToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    tag: String,
    onCheckedChange: (Boolean) -> Unit
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = Color.White.copy(alpha = 0.04f),
        border = BorderStroke(1.dp, GlassBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                Text(
                    text = title,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = subtitle,
                    fontSize = 11.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Switch(
                checked = checked,
                onCheckedChange = onCheckedChange,
                colors = SwitchDefaults.colors(
                    checkedThumbColor = Color(0xFF151003),
                    checkedTrackColor = AppleGold
                ),
                modifier = Modifier.testTag(tag)
            )
        }
    }
}

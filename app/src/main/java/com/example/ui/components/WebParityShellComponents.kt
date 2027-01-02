package com.example.ui.components

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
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
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.FormatListBulleted
import androidx.compose.material.icons.rounded.HeadsetMic
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.localization.AppLanguage
import com.example.localization.guestAccessCopyFor
import com.example.localization.stringsFor
import com.example.model.formatIqd
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.JetBrainsMonoFamily

private val WebNavBlueStart = Color(0xFF0A84FF)
private val WebNavBlueEnd = Color(0xFF38BDF8)
private val WebDrawerIconDark = Color(0xFF94C5FF)
private val WebDrawerIconLight = Color(0xFF0284C7)
private val WebDrawerGoldDark = Color(0xFFF5C542)
private val WebDrawerGoldLight = Color(0xFFB45309)

data class WebNavItemSpec(
    val id: String,
    val label: String,
    val icon: ImageVector,
    val selected: Boolean,
    val badgeCount: Int = 0,
    val testTag: String,
    val onClick: () -> Unit
)

/**
 * Sticky glass header matching `.top-nav-bar` in docs/styles.css:
 * App icon (28dp, rounded 9dp) + "NovaKeno" on start, circular Bell + Menu button on end.
 */
@Composable
fun WebStyleTopBar(
    isDarkMode: Boolean,
    language: AppLanguage,
    unreadNotifCount: Int,
    onBellClick: () -> Unit,
    onMenuClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val guestCopy = remember(language) { guestAccessCopyFor(language) }
    val bgColor = if (isDarkMode) Color(0xFF0B0D12).copy(alpha = 0.82f) else Color.White.copy(alpha = 0.90f)
    val borderColor = if (isDarkMode) Color.White.copy(alpha = 0.08f) else Color(0xFF0F172A).copy(alpha = 0.09f)
    val fgColor = if (isDarkMode) Color(0xFFF8FAFC) else Color(0xFF0F172A)
    val bellBg = if (isDarkMode) Color.White.copy(alpha = 0.08f) else Color(0xFF0F172A).copy(alpha = 0.06f)
    val bellBorder = if (isDarkMode) Color.White.copy(alpha = 0.12f) else Color(0xFF0F172A).copy(alpha = 0.10f)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(bgColor)
            .windowInsetsPadding(WindowInsets.statusBars)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 60.dp)
                .padding(horizontal = 14.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(9.dp)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.novakeno_app_icon_v2_1797522756589),
                    contentDescription = "NovaKeno",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(28.dp)
                        .clip(RoundedCornerShape(9.dp))
                        .border(
                            1.dp,
                            if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFF0F172A).copy(alpha = 0.10f),
                            RoundedCornerShape(9.dp)
                        )
                )
                Text(
                    text = "NovaKeno",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = (-0.3).sp,
                    color = fgColor,
                    maxLines = 1
                )
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    IconButton(
                        onClick = onBellClick,
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("top_bar_bell_button")
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(bellBg)
                                .border(1.dp, bellBorder, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Notifications,
                                contentDescription = guestCopy.notifications,
                                tint = fgColor,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                    if (unreadNotifCount > 0) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .offset(x = (-4).dp, y = 4.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(AppleCoral)
                                .border(1.5.dp, if (isDarkMode) Color(0xFF0B0D12) else Color.White, RoundedCornerShape(999.dp))
                                .padding(horizontal = 5.dp, vertical = 1.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (unreadNotifCount > 99) "99+" else unreadNotifCount.toString(),
                                color = Color.White,
                                fontSize = 9.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                maxLines = 1
                            )
                        }
                    }
                }

                IconButton(
                    onClick = onMenuClick,
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .testTag("top_bar_menu_button")
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Menu,
                        contentDescription = guestCopy.menu,
                        tint = fgColor,
                        modifier = Modifier.size(23.dp)
                    )
                }
            }
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(borderColor)
        )
    }
}

/**
 * Floating glass pill bottom navigation bar matching `.nav-tabs#main-nav-tabs` (mobile) in docs/styles.css.
 */
@Composable
fun WebStyleFloatingBottomNav(
    items: List<WebNavItemSpec>,
    isDarkMode: Boolean,
    modifier: Modifier = Modifier
) {
    val barBg = if (isDarkMode) Color(0xFF0E1119).copy(alpha = 0.90f) else Color.White.copy(alpha = 0.93f)
    val barBorder = if (isDarkMode) Color.White.copy(alpha = 0.16f) else Color(0xFF0F172A).copy(alpha = 0.10f)
    val inactiveColor = if (isDarkMode) Color(0xFFE2E8F0).copy(alpha = 0.76f) else Color(0xFF0F172A).copy(alpha = 0.72f)
    val activeBrush = remember {
        Brush.linearGradient(listOf(WebNavBlueStart.copy(alpha = 0.96f), WebNavBlueEnd.copy(alpha = 0.88f)))
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.navigationBars)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        contentAlignment = Alignment.Center
    ) {
        Row(
            modifier = Modifier
                .widthIn(max = 560.dp)
                .fillMaxWidth()
                .shadow(
                    elevation = 16.dp,
                    shape = RoundedCornerShape(999.dp),
                    ambientColor = Color.Black.copy(alpha = 0.45f),
                    spotColor = Color.Black.copy(alpha = 0.45f)
                )
                .clip(RoundedCornerShape(999.dp))
                .background(barBg)
                .border(1.dp, barBorder, RoundedCornerShape(999.dp))
                .padding(horizontal = 6.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            items.forEach { item ->
                val pillModifier = if (item.selected) {
                    Modifier
                        .background(activeBrush, RoundedCornerShape(999.dp))
                        .border(1.dp, Color.White.copy(alpha = 0.24f), RoundedCornerShape(999.dp))
                } else {
                    Modifier.background(Color.Transparent, RoundedCornerShape(999.dp))
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .minimumInteractiveComponentSize()
                        .heightIn(min = 48.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .then(pillModifier)
                        .clickable(onClick = item.onClick)
                        .padding(horizontal = 6.dp, vertical = 6.dp)
                        .testTag(item.testTag),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Box(contentAlignment = Alignment.TopEnd) {
                            Icon(
                                imageVector = item.icon,
                                contentDescription = item.label,
                                tint = if (item.selected) Color.White else inactiveColor,
                                modifier = Modifier.size(19.dp)
                            )
                            if (item.badgeCount > 0) {
                                Box(
                                    modifier = Modifier
                                        .offset(x = 8.dp, y = (-4).dp)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(AppleCoral)
                                        .padding(horizontal = 4.dp, vertical = 0.5.dp)
                                ) {
                                    Text(
                                        text = if (item.badgeCount > 99) "99+" else item.badgeCount.toString(),
                                        color = Color.White,
                                        fontSize = 8.5.sp,
                                        fontWeight = FontWeight.ExtraBold
                                    )
                                }
                            }
                        }
                        Text(
                            text = item.label,
                            color = if (item.selected) Color.White else inactiveColor,
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

/**
 * Full-height slide-in glass side drawer matching `#side-drawer` in docs/index.html & docs/styles.css.
 * Guests see ONLY: Rules, Language (2x2 grid), Appearance/Theme, Terms of Use, Privacy Policy,
 * and a big blue gradient "Login / Sign up" button.
 */
@Composable
fun WebStyleSideDrawer(
    visible: Boolean,
    isGuest: Boolean,
    isAdmin: Boolean,
    isDarkMode: Boolean,
    language: AppLanguage,
    userName: String = "",
    userEmail: String = "",
    userBalance: Long = 0L,
    supportUnreadCount: Int = 0,
    onDismiss: () -> Unit,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    onOpenRules: () -> Unit,
    onOpenTerms: () -> Unit,
    onOpenPrivacy: () -> Unit,
    onOpenLogin: () -> Unit,
    onOpenAdmin: () -> Unit = {},
    onOpenProfile: () -> Unit = {},
    onOpenTransactions: () -> Unit = {},
    onOpenSupport: () -> Unit = {},
    onLogout: () -> Unit = {}
) {
    val strings = remember(language) { stringsFor(language) }
    val copy = remember(language) { guestAccessCopyFor(language) }
    val isRtl = LocalLayoutDirection.current == LayoutDirection.Rtl

    val drawerBg = if (isDarkMode) Color(0xFF0D121C).copy(alpha = 0.96f) else Color(0xFFFCFDFF).copy(alpha = 0.98f)
    val fgColor = if (isDarkMode) Color(0xFFF8FAFC) else Color(0xFF0F172A)
    val subtleColor = if (isDarkMode) Color(0xFFE2E8F0).copy(alpha = 0.68f) else Color(0xFF0F172A).copy(alpha = 0.62f)
    val dividerColor = if (isDarkMode) Color.White.copy(alpha = 0.08f) else Color(0xFF0F172A).copy(alpha = 0.08f)
    val iconTint = if (isDarkMode) WebDrawerIconDark else WebDrawerIconLight
    val goldText = if (isDarkMode) WebDrawerGoldDark else WebDrawerGoldLight
    val backdropColor = if (isDarkMode) Color.Black.copy(alpha = 0.56f) else Color(0xFF0F172A).copy(alpha = 0.36f)

    if (visible) {
        BackHandler(onBack = onDismiss)
    }

    Box(modifier = Modifier.fillMaxSize()) {
        AnimatedVisibility(
            visible = visible,
            enter = fadeIn(tween(220)),
            exit = fadeOut(tween(180))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(backdropColor)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onDismiss
                    )
            )
        }

        AnimatedVisibility(
            visible = visible,
            enter = slideInHorizontally(tween(240)) { fullW -> if (isRtl) -fullW else fullW },
            exit = slideOutHorizontally(tween(200)) { fullW -> if (isRtl) -fullW else fullW },
            modifier = Modifier.align(Alignment.CenterEnd)
        ) {
            BoxWithConstraints(modifier = Modifier.fillMaxHeight()) {
                val drawerW = (maxWidth * 0.86f).coerceAtMost(332.dp)
                Column(
                    modifier = Modifier
                        .width(drawerW)
                        .fillMaxHeight()
                        .shadow(24.dp)
                        .background(drawerBg)
                        .border(1.dp, dividerColor)
                        .windowInsetsPadding(WindowInsets.statusBars)
                        .windowInsetsPadding(WindowInsets.navigationBars)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            onClick = {}
                        )
                ) {
                    // Drawer header
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(9.dp)
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.novakeno_app_icon_v2_1797522756589),
                                contentDescription = "NovaKeno",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(RoundedCornerShape(9.dp))
                            )
                            Text(
                                text = "NovaKeno",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = fgColor
                            )
                        }
                        IconButton(
                            onClick = onDismiss,
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("drawer_close_button")
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .background(if (isDarkMode) Color.White.copy(alpha = 0.09f) else Color(0xFF0F172A).copy(alpha = 0.06f))
                                    .border(1.dp, dividerColor, CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Close, contentDescription = strings.closeBtn, tint = fgColor, modifier = Modifier.size(20.dp))
                            }
                        }
                    }
                    HorizontalDivider(color = dividerColor)

                    // User info block (logged-in only)
                    if (!isGuest) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(
                                    Brush.linearGradient(
                                        listOf(
                                            Color(0xFF0A84FF).copy(alpha = if (isDarkMode) 0.14f else 0.09f),
                                            Color(0xFF30D158).copy(alpha = if (isDarkMode) 0.07f else 0.05f)
                                        )
                                    )
                                )
                                .padding(horizontal = 16.dp, vertical = 14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(46.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF0A84FF).copy(alpha = 0.18f))
                                    .border(1.dp, Color(0xFF38BDF8).copy(alpha = 0.34f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Person, contentDescription = null, tint = iconTint, modifier = Modifier.size(24.dp))
                            }
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    text = userName.ifBlank { "Nova Player" },
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = fgColor,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (userEmail.isNotBlank()) {
                                    Text(
                                        text = userEmail,
                                        fontSize = 12.sp,
                                        color = subtleColor,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Text(
                                    text = formatIqd(userBalance),
                                    fontFamily = JetBrainsMonoFamily,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = goldText
                                )
                            }
                        }
                        HorizontalDivider(color = dividerColor)
                    }

                    // Scrollable items
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .verticalScroll(rememberScrollState())
                            .padding(vertical = 4.dp)
                    ) {
                        if (!isGuest) {
                            if (isAdmin) {
                                DrawerRowItem(
                                    icon = Icons.Rounded.AdminPanelSettings,
                                    label = strings.navAdmin,
                                    iconTint = iconTint,
                                    textColor = fgColor,
                                    dividerColor = dividerColor,
                                    testTag = "drawer_item_admin",
                                    onClick = { onDismiss(); onOpenAdmin() }
                                )
                            }
                            DrawerRowItem(
                                icon = Icons.Rounded.Person,
                                label = copy.profile,
                                iconTint = iconTint,
                                textColor = fgColor,
                                dividerColor = dividerColor,
                                testTag = "drawer_item_profile",
                                onClick = { onDismiss(); onOpenProfile() }
                            )
                            DrawerRowItem(
                                icon = Icons.Rounded.FormatListBulleted,
                                label = copy.transactions,
                                iconTint = iconTint,
                                textColor = fgColor,
                                dividerColor = dividerColor,
                                testTag = "drawer_item_transactions",
                                onClick = { onDismiss(); onOpenTransactions() }
                            )
                            DrawerRowItem(
                                icon = Icons.Rounded.HeadsetMic,
                                label = copy.support,
                                iconTint = iconTint,
                                textColor = fgColor,
                                dividerColor = dividerColor,
                                badgeCount = supportUnreadCount,
                                testTag = "drawer_item_support",
                                onClick = { onDismiss(); onOpenSupport() }
                            )
                        }

                        // Rules (guest + logged-in)
                        DrawerRowItem(
                            icon = Icons.Rounded.Info,
                            label = copy.rules,
                            iconTint = iconTint,
                            textColor = fgColor,
                            dividerColor = dividerColor,
                            testTag = "drawer_item_rules",
                            onClick = { onDismiss(); onOpenRules() }
                        )

                        // Language 2x2 grid (matches website `.drawer-lang-grid`)
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(13.dp)
                            ) {
                                Icon(Icons.Rounded.Language, contentDescription = null, tint = iconTint, modifier = Modifier.size(21.dp))
                                Text(
                                    text = strings.dashPrefsTitle,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = fgColor
                                )
                            }
                            val langRows = remember {
                                listOf(
                                    listOf(AppLanguage.BADINI, AppLanguage.SORANI),
                                    listOf(AppLanguage.EN, AppLanguage.ARABIC)
                                )
                            }
                            Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                langRows.forEach { pair ->
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(7.dp)
                                    ) {
                                        pair.forEach { lang ->
                                            val active = language == lang
                                            Surface(
                                                onClick = { onSelectLanguage(lang) },
                                                shape = RoundedCornerShape(11.dp),
                                                color = if (active) Color.Transparent else if (isDarkMode) Color.White.copy(alpha = 0.06f) else Color(0xFF0F172A).copy(alpha = 0.05f),
                                                border = BorderStroke(
                                                    1.dp,
                                                    if (active) Color.White.copy(alpha = 0.28f) else dividerColor
                                                ),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .minimumInteractiveComponentSize()
                                                    .testTag("drawer_lang_${lang.code}")
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .then(
                                                            if (active) Modifier.background(Brush.linearGradient(listOf(WebNavBlueStart, WebNavBlueEnd)))
                                                            else Modifier
                                                        )
                                                        .padding(vertical = 10.dp, horizontal = 8.dp),
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Text(
                                                        text = lang.shortLabel,
                                                        fontSize = 13.sp,
                                                        fontWeight = FontWeight.SemiBold,
                                                        color = if (active) Color.White else fgColor,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        HorizontalDivider(color = dividerColor)

                        // Appearance / Theme row with right-hand pill
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 52.dp)
                                .clickable(onClick = onToggleDarkMode)
                                .padding(horizontal = 16.dp, vertical = 10.dp)
                                .testTag("drawer_item_theme"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(13.dp)
                        ) {
                            Icon(
                                imageVector = if (isDarkMode) Icons.Rounded.DarkMode else Icons.Rounded.LightMode,
                                contentDescription = null,
                                tint = iconTint,
                                modifier = Modifier.size(21.dp)
                            )
                            Text(
                                text = copy.appearance,
                                fontSize = 14.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = fgColor,
                                modifier = Modifier.weight(1f)
                            )
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = if (isDarkMode) Color.White.copy(alpha = 0.10f) else Color(0xFF0F172A).copy(alpha = 0.07f),
                                border = BorderStroke(1.dp, dividerColor)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(
                                        imageVector = if (isDarkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                        contentDescription = null,
                                        tint = if (isDarkMode) Color(0xFFFCD34D) else Color(0xFF334155),
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = if (isDarkMode) strings.lightLabel else strings.darkLabel,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = fgColor
                                    )
                                }
                            }
                        }
                        HorizontalDivider(color = dividerColor)

                        // Terms of Use
                        DrawerRowItem(
                            icon = Icons.Rounded.Description,
                            label = copy.termsOfUse,
                            iconTint = iconTint,
                            textColor = fgColor,
                            dividerColor = dividerColor,
                            testTag = "drawer_item_terms",
                            onClick = { onDismiss(); onOpenTerms() }
                        )

                        // Privacy Policy
                        DrawerRowItem(
                            icon = Icons.Rounded.Security,
                            label = copy.privacyPolicy,
                            iconTint = iconTint,
                            textColor = fgColor,
                            dividerColor = dividerColor,
                            testTag = "drawer_item_privacy",
                            onClick = { onDismiss(); onOpenPrivacy() }
                        )
                    }

                    // Footer CTA
                    HorizontalDivider(color = dividerColor)
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 14.dp)
                    ) {
                        if (isGuest) {
                            Surface(
                                onClick = { onDismiss(); onOpenLogin() },
                                shape = RoundedCornerShape(14.dp),
                                color = Color.Transparent,
                                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.24f)),
                                shadowElevation = 6.dp,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 50.dp)
                                    .testTag("drawer_item_login")
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(Brush.linearGradient(listOf(WebNavBlueStart, WebNavBlueEnd)))
                                        .padding(vertical = 13.dp, horizontal = 16.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.Login,
                                        contentDescription = null,
                                        tint = Color.White,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(Modifier.width(9.dp))
                                    Text(
                                        text = copy.loginSignup,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        } else {
                            val logoutBg = if (isDarkMode) Color(0xFFFF453A).copy(alpha = 0.16f) else Color(0xFFDC2626).copy(alpha = 0.10f)
                            val logoutBorder = if (isDarkMode) Color(0xFFFF453A).copy(alpha = 0.42f) else Color(0xFFDC2626).copy(alpha = 0.32f)
                            val logoutFg = if (isDarkMode) Color(0xFFFF6961) else Color(0xFFDC2626)
                            Surface(
                                onClick = { onDismiss(); onLogout() },
                                shape = RoundedCornerShape(14.dp),
                                color = logoutBg,
                                border = BorderStroke(1.dp, logoutBorder),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .testTag("drawer_item_logout")
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 12.dp, horizontal = 16.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.Logout,
                                        contentDescription = null,
                                        tint = logoutFg,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(Modifier.width(9.dp))
                                    Text(
                                        text = copy.logout,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = logoutFg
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
private fun DrawerRowItem(
    icon: ImageVector,
    label: String,
    iconTint: Color,
    textColor: Color,
    dividerColor: Color,
    badgeCount: Int = 0,
    testTag: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp)
            .testTag(testTag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(13.dp)
    ) {
        Icon(imageVector = icon, contentDescription = null, tint = iconTint, modifier = Modifier.size(21.dp))
        Text(
            text = label,
            fontSize = 14.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = textColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f)
        )
        if (badgeCount > 0) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(AppleCoral)
                    .padding(horizontal = 7.dp, vertical = 2.dp)
            ) {
                Text(
                    text = if (badgeCount > 99) "99+" else badgeCount.toString(),
                    color = Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }
        Icon(
            imageVector = Icons.Rounded.ChevronRight,
            contentDescription = null,
            tint = textColor.copy(alpha = 0.42f),
            modifier = Modifier.size(20.dp)
        )
    }
    HorizontalDivider(color = dividerColor)
}

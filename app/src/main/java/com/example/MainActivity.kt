package com.example

import android.Manifest
import android.app.Application
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Casino
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Casino
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Gavel
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.PrivacyTip
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.auth.signOutUser
import com.example.data.NovaKenoRepository
import com.example.data.SupabaseAuthManager
import com.example.data.SupabaseAuthUser
import com.example.firebase.configureAppCheck
import com.example.localization.AppLanguage
import com.example.localization.NovaPreferences
import com.example.localization.authSuiteCopyFor
import com.example.localization.guestAccessCopyFor
import com.example.localization.localizeNotification
import com.example.localization.stringsFor
import com.example.model.AppNotification
import com.example.model.BetType
import com.example.model.GameConfig
import com.example.model.KenoPayoutEngine
import com.example.model.KenoRound
import com.example.model.StagedTicketDraft
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.model.UiState
import com.example.notifications.NovaNotificationHelper
import com.example.ui.components.LegalDocType
import com.example.ui.components.LegalDocumentDialog
import com.example.ui.components.RulesAndLimitsBottomSheet
import com.example.ui.components.WebNavItemSpec
import com.example.ui.components.WebStyleFloatingBottomNav
import com.example.ui.components.WebStyleSideDrawer
import com.example.ui.components.WebStyleTopBar
import com.example.ui.screens.AdminScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.KenoArenaScreen
import com.example.ui.screens.NotificationsInboxScreen
import com.example.ui.screens.SupportChatModal
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.AppleCoral
import com.example.ui.theme.AppleEmerald
import com.example.ui.theme.AppleGold
import com.example.ui.theme.MidnightSurface
import com.example.ui.theme.NovaKenoTheme
import com.example.ui.theme.ObsidianBg
import com.example.viewmodel.ArenaUiState
import com.example.viewmodel.NovaKenoViewModel
import java.util.UUID
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch

enum class NovaTab(
    val labelRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val tag: String
) {
    ARENA(R.string.nav_arena, Icons.Rounded.Casino, Icons.Outlined.Casino, "nav_tab_arena"),
    DASHBOARD(R.string.nav_dashboard, Icons.Rounded.Dashboard, Icons.Outlined.Dashboard, "nav_tab_dashboard"),
    ALERTS(R.string.nav_alerts, Icons.Rounded.Notifications, Icons.Outlined.Notifications, "nav_tab_alerts"),
    ADMIN(R.string.nav_admin, Icons.Rounded.AdminPanelSettings, Icons.Outlined.AdminPanelSettings, "nav_tab_admin")
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        SupabaseAuthManager.init(this)
        try {
            if (NovaKenoApp.ensureFirebaseInitialized(this)) {
                configureAppCheck(this, intent)
            } else {
                Log.w("MainActivity", "Firebase not initialized onCreate; continuing to safe UI.")
            }
        } catch (t: Throwable) {
            Log.e("MainActivity", "Startup Firebase/AppCheck setup failed", t)
        }
        try {
            enableEdgeToEdge()
        } catch (t: Throwable) {
            Log.e("MainActivity", "enableEdgeToEdge failed", t)
        }
        try {
            setContent {
                AppContent()
            }
        } catch (t: Throwable) {
            Log.e("MainActivity", "Fatal UI startup error", t)
            CrashReportActivity.launch(this, android.util.Log.getStackTraceString(t))
            finish()
        }
    }
}

@Composable
fun AppContent() {
    val context = LocalContext.current
    val view = LocalView.current
    remember(context) {
        SupabaseAuthManager.init(context)
        true
    }
    val currentUser by SupabaseAuthManager.currentUser.collectAsStateWithLifecycle()

    val publicConfigFlow = remember {
        NovaKenoRepository().observePublicGameConfig()
    }
    val publicGameConfig by publicConfigFlow.collectAsStateWithLifecycle(initialValue = com.example.model.GameConfig())

    var selectedLanguage by remember { mutableStateOf(runCatching { NovaPreferences.loadLanguage(context) }.getOrDefault(AppLanguage.EN)) }
    LaunchedEffect(Unit) {
        if (!NovaPreferences.hasManualLanguage(context)) {
            val geoLang = runCatching { NovaPreferences.detectLanguageFromGeoIfNeeded(context) }.getOrNull()
            if (geoLang != null && !NovaPreferences.hasManualLanguage(context)) {
                selectedLanguage = geoLang
            }
        }
    }
    var isDarkMode by remember { mutableStateOf(runCatching { NovaPreferences.loadDarkMode(context) }.getOrDefault(true)) }
    var pendingSignupName by remember { mutableStateOf<String?>(null) }
    var pendingPromoCode by remember { mutableStateOf<String?>(null) }
    var maintAdminAuthLoading by remember { mutableStateOf(false) }
    var showGuestAuth by remember { mutableStateOf(false) }
    var guestAuthNotice by remember { mutableStateOf<String?>(null) }
    var pendingPostLoginTab by remember { mutableStateOf<NovaTab?>(null) }
    val rootScope = rememberCoroutineScope()
    val rootCredManager = remember(context) {
        runCatching { CredentialManager.create(context) }.getOrNull()
    }

    val user = currentUser
    SideEffect {
        runCatching {
            val window = (context as? android.app.Activity)?.window
            if (window != null) {
                val useLightStatusIcons = !isDarkMode
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = useLightStatusIcons
                WindowCompat.getInsetsController(window, view).isAppearanceLightNavigationBars = useLightStatusIcons
            }
        }
    }

    val layoutDirection = if (selectedLanguage.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr
    NovaKenoTheme(darkTheme = isDarkMode) {
        CompositionLocalProvider(LocalLayoutDirection provides layoutDirection) {
            if (user == null) {
                if (publicGameConfig.maintenanceMode) {
                    com.example.ui.components.FullScreenMaintenanceOverlay(
                        language = selectedLanguage,
                        customNote = publicGameConfig.maintenanceNote,
                        isSignedInNonAdmin = false,
                        isAdminAuthLoading = maintAdminAuthLoading,
                        onSelectLanguage = { lang ->
                            selectedLanguage = lang
                            NovaPreferences.saveLanguage(context, lang)
                        },
                        onProAdminSignInClick = {
                            if (!maintAdminAuthLoading) {
                                maintAdminAuthLoading = true
                                com.example.auth.onGoogleSignInClicked(
                                    context = context,
                                    credentialManager = rootCredManager,
                                    onAuthSuccess = { maintAdminAuthLoading = false },
                                    onAuthError = { maintAdminAuthLoading = false },
                                    scope = rootScope,
                                    onAuthCancelled = { maintAdminAuthLoading = false }
                                )
                            }
                        },
                        onSignOutClick = {}
                    )
                } else if (showGuestAuth) {
                    BackHandler {
                        showGuestAuth = false
                        guestAuthNotice = null
                        pendingPostLoginTab = null
                    }
                    AuthScreen(
                        language = selectedLanguage,
                        isDarkMode = isDarkMode,
                        onSelectLanguage = { lang ->
                            selectedLanguage = lang
                            NovaPreferences.saveLanguage(context, lang)
                        },
                        onToggleDarkMode = {
                            val next = !isDarkMode
                            isDarkMode = next
                            NovaPreferences.saveDarkMode(context, next)
                        },
                        onPrepareSignupExtras = { name, promo ->
                            pendingSignupName = name
                            pendingPromoCode = promo
                        },
                        onAuthSuccess = {
                            showGuestAuth = false
                            guestAuthNotice = null
                        },
                        onBackToLiveKeno = {
                            showGuestAuth = false
                            guestAuthNotice = null
                            pendingPostLoginTab = null
                        },
                        noticeMessage = guestAuthNotice
                    )
                } else {
                    GuestNovaShell(
                        language = selectedLanguage,
                        isDarkMode = isDarkMode,
                        gameConfig = publicGameConfig,
                        onSelectLanguage = { lang ->
                            selectedLanguage = lang
                            NovaPreferences.saveLanguage(context, lang)
                        },
                        onToggleDarkMode = {
                            val next = !isDarkMode
                            isDarkMode = next
                            NovaPreferences.saveDarkMode(context, next)
                        },
                        onOpenLogin = { notice, intendedTab ->
                            guestAuthNotice = notice
                            pendingPostLoginTab = intendedTab
                            showGuestAuth = true
                        }
                    )
                }
            } else {
                key(user.uid) {
                    AuthenticatedNovaShell(
                        user = user,
                        language = selectedLanguage,
                        isDarkMode = isDarkMode,
                        onSelectLanguage = { lang ->
                            selectedLanguage = lang
                            NovaPreferences.saveLanguage(context, lang)
                        },
                        onToggleDarkMode = {
                            val next = !isDarkMode
                            isDarkMode = next
                            NovaPreferences.saveDarkMode(context, next)
                        },
                        pendingSignupName = pendingSignupName,
                        pendingPromoCode = pendingPromoCode,
                        onConsumeSignupExtras = {
                            pendingSignupName = null
                            pendingPromoCode = null
                        },
                        initialTab = pendingPostLoginTab ?: NovaTab.ARENA,
                        onConsumeInitialTab = {
                            pendingPostLoginTab = null
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun AuthenticatedNovaShell(
    user: SupabaseAuthUser,
    language: AppLanguage,
    isDarkMode: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    pendingSignupName: String?,
    pendingPromoCode: String?,
    onConsumeSignupExtras: () -> Unit,
    initialTab: NovaTab = NovaTab.ARENA,
    onConsumeInitialTab: () -> Unit = {}
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) {
        runCatching { CredentialManager.create(context) }.getOrNull()
    }
    val strings = remember(language) { stringsFor(language) }
    fun tabLabel(tab: NovaTab): String = when (tab) {
        NovaTab.ARENA -> strings.navArena
        NovaTab.DASHBOARD -> strings.navDashboard
        NovaTab.ALERTS -> strings.notifInboxTitle
        NovaTab.ADMIN -> strings.navAdmin
    }

    val viewModel: NovaKenoViewModel = viewModel(
        key = user.uid,
        factory = viewModelFactory {
            initializer {
                checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val repo = NovaKenoRepository()
                NovaKenoViewModel(
                    repository = repo,
                    currentUserId = user.uid,
                    userEmail = user.email,
                    initialDisplayName = user.displayName.ifBlank { "Nova Player" },
                    avatarUrl = user.photoUrl,
                    pendingSignupName = pendingSignupName,
                    pendingPromoCode = pendingPromoCode,
                    onConsumeSignupExtras = onConsumeSignupExtras
                )
            }
        }
    )

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { _ -> }

    LaunchedEffect(language) {
        viewModel.setLanguage(language)
    }

    LaunchedEffect(user.uid) {
        runCatching { NovaNotificationHelper.ensureChannel(context) }
            .onFailure { Log.e("MainActivity", "ensureChannel failed", it) }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    val profileState by viewModel.userProfileState.collectAsStateWithLifecycle()
    val isAdmin by viewModel.isAdmin.collectAsStateWithLifecycle()
    val isProAdmin by viewModel.isProAdmin.collectAsStateWithLifecycle()
    val isNormalAdmin by viewModel.isNormalAdmin.collectAsStateWithLifecycle()
    val normalAdminBalance by viewModel.normalAdminBalance.collectAsStateWithLifecycle()
    val adminMembersState by viewModel.adminMembersState.collectAsStateWithLifecycle()
    val userBalanceLogs by viewModel.userBalanceLogsState.collectAsStateWithLifecycle()
    val userRedeemedPromos by viewModel.userRedeemedPromosState.collectAsStateWithLifecycle()
    val ticketsState by viewModel.ticketsState.collectAsStateWithLifecycle()
    val roundsState by viewModel.recentRoundsState.collectAsStateWithLifecycle()
    val gameConfig by viewModel.gameConfig.collectAsStateWithLifecycle()
    val arenaState by viewModel.arenaState.collectAsStateWithLifecycle()
    val activeRoundTicketsSorted by viewModel.activeRoundTicketsSorted.collectAsStateWithLifecycle()
    val walletRequestsState by viewModel.walletRequestsState.collectAsStateWithLifecycle()
    val paymentMethods by viewModel.paymentMethodsState.collectAsStateWithLifecycle()
    val adminUsersState by viewModel.adminUsersState.collectAsStateWithLifecycle()
    val adminPromoCodesState by viewModel.adminPromoCodesState.collectAsStateWithLifecycle()
    val adminWalletRequestsState by viewModel.adminWalletRequestsState.collectAsStateWithLifecycle()
    val adminBalanceLogsState by viewModel.adminBalanceLogsState.collectAsStateWithLifecycle()
    val adminNotificationsState by viewModel.adminNotificationsState.collectAsStateWithLifecycle()
    val userNotifications by viewModel.userNotificationsState.collectAsStateWithLifecycle()
    val telegramConfig by viewModel.telegramConfigState.collectAsStateWithLifecycle()
    val userSupportChat by viewModel.userSupportChatState.collectAsStateWithLifecycle()
    val userSupportMessages by viewModel.userSupportMessagesState.collectAsStateWithLifecycle()
    val adminSupportChatsState by viewModel.adminSupportChatsState.collectAsStateWithLifecycle()
    val selectedAdminChatId by viewModel.selectedAdminChatId.collectAsStateWithLifecycle()
    val selectedAdminSupportMessages by viewModel.selectedAdminSupportMessagesState.collectAsStateWithLifecycle()
    val supportError by viewModel.supportErrorState.collectAsStateWithLifecycle()

    var showSupportModal by remember { mutableStateOf(false) }
    var supportClearedAtMs by remember(user.uid) {
        mutableLongStateOf(NovaPreferences.getSupportClearedAtMs(context, user.uid))
    }
    var supportClearedIds by remember(user.uid) {
        mutableStateOf(NovaPreferences.getSupportClearedIds(context, user.uid))
    }
    var supportSessionCleared by remember(user.uid) { mutableStateOf(false) }

    val clearUserSupportSessionLocal: (List<String>) -> Unit = { extraHiddenIds ->
        var maxMs = maxOf(
            supportClearedAtMs,
            userSupportChat?.closedAt?.toDate()?.time ?: 0L
        )
        val mergedIds = supportClearedIds.toMutableSet()
        userSupportMessages.forEach { msg ->
            if (msg.id.isNotBlank()) mergedIds.add(msg.id)
            val ms = msg.createdAt?.toDate()?.time ?: 0L
            if (ms > maxMs) maxMs = ms
        }
        extraHiddenIds.filter { it.isNotBlank() }.forEach { mergedIds.add(it) }
        val trimmedIds = mergedIds.toList().takeLast(150).toSet()
        supportClearedAtMs = maxMs
        supportClearedIds = trimmedIds
        supportSessionCleared = true
        NovaPreferences.setSupportClearedAtMs(context, user.uid, maxMs)
        NovaPreferences.saveSupportClearedIds(context, user.uid, trimmedIds)
    }

    val visibleUserSupportMessages = remember(
        userSupportMessages,
        supportClearedAtMs,
        supportClearedIds,
        supportSessionCleared
    ) {
        if (supportSessionCleared) {
            emptyList()
        } else {
            userSupportMessages.filter { msg ->
                if (msg.id.isNotBlank() && msg.id in supportClearedIds) return@filter false
                val ms = msg.createdAt?.toDate()?.time ?: 0L
                if (supportClearedAtMs > 0L && ms > 0L && ms <= supportClearedAtMs) return@filter false
                true
            }
        }
    }

    val isSupportFreshReset = supportSessionCleared ||
        (userSupportChat?.status == "CLOSED" && visibleUserSupportMessages.isEmpty())

    val pendingAdminWalletCount = remember(adminWalletRequestsState) {
        (adminWalletRequestsState as? com.example.model.UiState.Success)?.data?.count { it.status == "PENDING" } ?: 0
    }
    val unreadAdminSupportCount = remember(adminSupportChatsState) {
        (adminSupportChatsState as? com.example.model.UiState.Success)?.data
            ?.filter { it.status != "CLOSED" && it.mode == "LIVE" }
            ?.sumOf { it.unreadForAdmin.coerceAtLeast(0L) }
            ?.toInt() ?: 0
    }
    val totalAdminBadgeCount = pendingAdminWalletCount + unreadAdminSupportCount
    val userSupportUnreadCount = (userSupportChat?.unreadForUser ?: 0L).coerceAtLeast(0L).toInt()

    var readNotifIds by remember(user.uid) {
        mutableStateOf(NovaPreferences.getReadNotificationIds(context, user.uid))
    }
    var localNotifsReadAtMs by remember(user.uid) {
        mutableLongStateOf(NovaPreferences.getNotifsReadAtMs(context, user.uid))
    }
    val profileNotifsReadAtMs = (profileState as? com.example.model.UiState.Success)?.data?.notifsReadAtMs ?: 0L
    val effectiveNotifsReadAtMs = maxOf(localNotifsReadAtMs, profileNotifsReadAtMs)
    LaunchedEffect(profileNotifsReadAtMs, user.uid) {
        if (profileNotifsReadAtMs > localNotifsReadAtMs) {
            localNotifsReadAtMs = profileNotifsReadAtMs
            NovaPreferences.setNotifsReadAtMs(context, user.uid, profileNotifsReadAtMs)
        }
    }
    val effectiveReadNotifIds = remember(userNotifications, readNotifIds, effectiveNotifsReadAtMs) {
        val merged = readNotifIds.toMutableSet()
        if (effectiveNotifsReadAtMs > 0L) {
            userNotifications.forEach { notif ->
                val ms = notif.createdAt?.toDate()?.time ?: 0L
                if (ms > 0L && ms <= effectiveNotifsReadAtMs && notif.id.isNotBlank()) {
                    merged.add(notif.id)
                }
            }
        }
        merged.toSet()
    }
    var liveBannerNotif by remember(user.uid) { mutableStateOf<AppNotification?>(null) }

    val unreadNotifCount = remember(userNotifications, effectiveReadNotifIds) {
        userNotifications.count { it.id !in effectiveReadNotifIds }
    }

    LaunchedEffect(userNotifications, user.uid, effectiveNotifsReadAtMs) {
        if (userNotifications.isEmpty()) return@LaunchedEffect
        val delivered = NovaPreferences.getDeliveredNotificationIds(context, user.uid)
        val isFirstSeed = delivered.isEmpty()
        val nowSec = System.currentTimeMillis() / 1000L

        userNotifications.forEach { notif ->
            if (notif.id.isBlank() || notif.id in delivered) return@forEach
            NovaPreferences.markNotificationDelivered(context, user.uid, notif.id)
            val createdMs = notif.createdAt?.toDate()?.time ?: 0L
            if (effectiveNotifsReadAtMs > 0L && createdMs > 0L && createdMs <= effectiveNotifsReadAtMs) return@forEach
            if (notif.id in readNotifIds) return@forEach
            val createdSec = notif.createdAt?.seconds ?: nowSec
            val isRecent = (nowSec - createdSec) < 600L
            if (!isFirstSeed || isRecent) {
                val loc = localizeNotification(notif = notif, language = language, strings = strings)
                NovaNotificationHelper.showLocalNotification(
                    context = context,
                    notifId = notif.id,
                    title = loc.title,
                    body = loc.body,
                    category = loc.badgeLabel
                )
                liveBannerNotif = notif
            }
        }
    }

    LaunchedEffect(liveBannerNotif?.id) {
        if (liveBannerNotif != null) {
            delay(5500L)
            liveBannerNotif = null
        }
    }

    var currentTab by remember(user.uid) { mutableStateOf(initialTab) }

    LaunchedEffect(user.uid) {
        currentTab = initialTab
        onConsumeInitialTab()
    }
    LaunchedEffect(isAdmin) {
        if (!isAdmin && currentTab == NovaTab.ADMIN) {
            currentTab = NovaTab.ARENA
        }
    }

    if (currentTab != NovaTab.ARENA) {
        BackHandler { currentTab = NovaTab.ARENA }
    }

    var showSideDrawer by remember { mutableStateOf(false) }
    var showDrawerRulesSheet by remember { mutableStateOf(false) }
    var drawerLegalDoc by remember { mutableStateOf<LegalDocType?>(null) }

    val visibleTabs = remember(isAdmin) {
        if (isAdmin) listOf(NovaTab.ARENA, NovaTab.DASHBOARD, NovaTab.ADMIN)
        else listOf(NovaTab.ARENA, NovaTab.DASHBOARD)
    }

    val shellBgModifier = if (isDarkMode) {
        Modifier.background(
            Brush.verticalGradient(
                colors = listOf(Color(0xFF0E1422), ObsidianBg, Color(0xFF090B10))
            )
        )
    } else {
        Modifier.background(MaterialTheme.colorScheme.background)
    }

    val isBootstrapPro = user.email?.equals("rayanitawfiq@gmail.com", ignoreCase = true) == true && user.isEmailVerified
    val effectiveIsProAdmin = isProAdmin || isBootstrapPro
    val lockFullMaintenance = gameConfig.maintenanceMode && !effectiveIsProAdmin
    val anyMaintenanceOn = gameConfig.maintenanceMode || gameConfig.depositMaintenance || gameConfig.withdrawMaintenance

    val loadedProfile = (profileState as? com.example.model.UiState.Success)?.data
    val needsDobVerification = loadedProfile != null &&
        !isAdmin &&
        loadedProfile.createdByUid.isNullOrBlank() &&
        loadedProfile.dateOfBirth.isNullOrBlank()
    var dobSaving by remember { mutableStateOf(false) }
    var dobError by remember { mutableStateOf<String?>(null) }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .then(shellBgModifier)
    ) {
        if (lockFullMaintenance) {
            com.example.ui.components.FullScreenMaintenanceOverlay(
                language = language,
                customNote = gameConfig.maintenanceNote,
                isSignedInNonAdmin = true,
                onSelectLanguage = onSelectLanguage,
                onProAdminSignInClick = {},
                onSignOutClick = { signOutUser(credentialManager, scope) }
            )
            return@BoxWithConstraints
        }
        if (needsDobVerification) {
            val authCopy = remember(language) { authSuiteCopyFor(language) }
            com.example.ui.components.DobVerificationGateDialog(
                language = language,
                copy = authCopy,
                isDarkMode = isDarkMode,
                isLoading = dobSaving,
                errorMessage = dobError,
                onConfirmDob = { dobIso ->
                    dobSaving = true
                    dobError = null
                    viewModel.saveDateOfBirth(dobIso) { ok, err ->
                        dobSaving = false
                        if (!ok) dobError = err ?: authCopy.errServer
                    }
                },
                onSignOut = { signOutUser(credentialManager, scope) }
            )
        }
        val isWide = maxWidth >= 720.dp
        val navSurface = if (isDarkMode) MidnightSurface else MaterialTheme.colorScheme.surface

        val webBottomNavItems = remember(visibleTabs, currentTab, totalAdminBadgeCount, userSupportUnreadCount, language) {
            visibleTabs.map { tab ->
                val selected = currentTab == tab
                val badgeCount = when (tab) {
                    NovaTab.ADMIN -> totalAdminBadgeCount
                    NovaTab.DASHBOARD -> userSupportUnreadCount
                    else -> 0
                }
                WebNavItemSpec(
                    id = tab.name,
                    label = tabLabel(tab),
                    icon = if (selected) tab.selectedIcon else tab.unselectedIcon,
                    selected = selected,
                    badgeCount = badgeCount,
                    testTag = tab.tag,
                    onClick = { currentTab = tab }
                )
            }
        }

        Column(modifier = Modifier.fillMaxSize()) {
            WebStyleTopBar(
                isDarkMode = isDarkMode,
                language = language,
                unreadNotifCount = unreadNotifCount,
                onBellClick = { currentTab = NovaTab.ALERTS },
                onMenuClick = { showSideDrawer = true }
            )
            if (isWide) {
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                ) {
                    NavigationRail(
                        containerColor = navSurface.copy(alpha = 0.88f),
                        modifier = Modifier.fillMaxHeight()
                    ) {
                        visibleTabs.forEach { tab ->
                            val selected = currentTab == tab
                            val badgeCount = when (tab) {
                                NovaTab.ADMIN -> totalAdminBadgeCount
                                NovaTab.DASHBOARD -> userSupportUnreadCount
                                else -> 0
                            }
                            NavigationRailItem(
                                selected = selected,
                                onClick = { currentTab = tab },
                                icon = {
                                    BadgedBox(
                                        badge = {
                                            if (badgeCount > 0) {
                                                Badge(
                                                    containerColor = AppleCoral,
                                                    contentColor = Color.White
                                                ) {
                                                    Text(
                                                        text = if (badgeCount > 99) "99+" else badgeCount.toString()
                                                    )
                                                }
                                            }
                                        }
                                    ) {
                                        Icon(
                                            imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                            contentDescription = tabLabel(tab)
                                        )
                                    }
                                },
                                label = { Text(tabLabel(tab)) },
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = Color.White,
                                    selectedTextColor = AppleBlue,
                                    indicatorColor = AppleBlue
                                ),
                                modifier = Modifier.testTag(tab.tag)
                            )
                        }
                    }
                    Box(modifier = Modifier.weight(1f)) {
                        TabContent(
                            currentTab = currentTab,
                            isWideLayout = true,
                            language = language,
                            isDarkMode = isDarkMode,
                            onSelectLanguage = onSelectLanguage,
                            onToggleDarkMode = onToggleDarkMode,
                            viewModel = viewModel,
                            profileState = profileState,
                            isAdmin = isAdmin,
                            currentUserUid = user.uid,
                            isProAdmin = isProAdmin,
                            isNormalAdmin = isNormalAdmin,
                            normalAdminBalance = normalAdminBalance,
                            adminMembersState = adminMembersState,
                            userBalanceLogs = userBalanceLogs,
                            userRedeemedPromos = userRedeemedPromos,
                            ticketsState = ticketsState,
                            roundsState = roundsState,
                            walletRequestsState = walletRequestsState,
                            paymentMethods = paymentMethods,
                            gameConfig = gameConfig,
                            arenaState = arenaState,
                            activeRoundTicketsSorted = activeRoundTicketsSorted,
                            adminUsersState = adminUsersState,
                            adminPromoCodesState = adminPromoCodesState,
                            adminWalletRequestsState = adminWalletRequestsState,
                            adminBalanceLogsState = adminBalanceLogsState,
                            adminNotificationsState = adminNotificationsState,
                            adminSupportChatsState = adminSupportChatsState,
                            selectedAdminChatId = selectedAdminChatId,
                            selectedAdminSupportMessages = selectedAdminSupportMessages,
                            userSupportUnreadCount = userSupportUnreadCount,
                            onOpenSupportChat = {
                                if (userSupportChat?.status == "CLOSED") {
                                    clearUserSupportSessionLocal(emptyList())
                                }
                                viewModel.markUserSupportRead()
                                showSupportModal = true
                            },
                            userNotifications = userNotifications,
                            readNotifIds = effectiveReadNotifIds,
                            onMarkNotifRead = { id ->
                                NovaPreferences.markNotificationsRead(context, user.uid, listOf(id))
                                readNotifIds = NovaPreferences.getReadNotificationIds(context, user.uid)
                            },
                            onMarkAllNotifsRead = {
                                val maxMs = maxOf(
                                    System.currentTimeMillis(),
                                    userNotifications.maxOfOrNull { it.createdAt?.toDate()?.time ?: 0L } ?: 0L
                                )
                                NovaPreferences.markNotificationsRead(context, user.uid, userNotifications.map { it.id })
                                NovaPreferences.setNotifsReadAtMs(context, user.uid, maxMs)
                                localNotifsReadAtMs = maxMs
                                readNotifIds = NovaPreferences.getReadNotificationIds(context, user.uid)
                                viewModel.syncNotifsReadAtMs(maxMs)
                            },
                            telegramConfig = telegramConfig,
                            onSignOut = { signOutUser(credentialManager, scope) }
                        )
                    }
                }
            } else {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                ) {
                    TabContent(
                        currentTab = currentTab,
                        isWideLayout = false,
                        language = language,
                        isDarkMode = isDarkMode,
                        onSelectLanguage = onSelectLanguage,
                        onToggleDarkMode = onToggleDarkMode,
                        viewModel = viewModel,
                        profileState = profileState,
                        isAdmin = isAdmin,
                        currentUserUid = user.uid,
                        isProAdmin = isProAdmin,
                        isNormalAdmin = isNormalAdmin,
                        normalAdminBalance = normalAdminBalance,
                        adminMembersState = adminMembersState,
                        userBalanceLogs = userBalanceLogs,
                        userRedeemedPromos = userRedeemedPromos,
                        ticketsState = ticketsState,
                        roundsState = roundsState,
                        walletRequestsState = walletRequestsState,
                        paymentMethods = paymentMethods,
                        gameConfig = gameConfig,
                        arenaState = arenaState,
                        activeRoundTicketsSorted = activeRoundTicketsSorted,
                        adminUsersState = adminUsersState,
                        adminPromoCodesState = adminPromoCodesState,
                        adminWalletRequestsState = adminWalletRequestsState,
                        adminBalanceLogsState = adminBalanceLogsState,
                        adminNotificationsState = adminNotificationsState,
                        adminSupportChatsState = adminSupportChatsState,
                        selectedAdminChatId = selectedAdminChatId,
                        selectedAdminSupportMessages = selectedAdminSupportMessages,
                        userSupportUnreadCount = userSupportUnreadCount,
                        onOpenSupportChat = {
                            if (userSupportChat?.status == "CLOSED") {
                                clearUserSupportSessionLocal(emptyList())
                            }
                            viewModel.markUserSupportRead()
                            showSupportModal = true
                        },
                        userNotifications = userNotifications,
                        readNotifIds = effectiveReadNotifIds,
                        onMarkNotifRead = { id ->
                            NovaPreferences.markNotificationsRead(context, user.uid, listOf(id))
                            readNotifIds = NovaPreferences.getReadNotificationIds(context, user.uid)
                        },
                        onMarkAllNotifsRead = {
                            val maxMs = maxOf(
                                System.currentTimeMillis(),
                                userNotifications.maxOfOrNull { it.createdAt?.toDate()?.time ?: 0L } ?: 0L
                            )
                            NovaPreferences.markNotificationsRead(context, user.uid, userNotifications.map { it.id })
                            NovaPreferences.setNotifsReadAtMs(context, user.uid, maxMs)
                            localNotifsReadAtMs = maxMs
                            readNotifIds = NovaPreferences.getReadNotificationIds(context, user.uid)
                            viewModel.syncNotifsReadAtMs(maxMs)
                        },
                        telegramConfig = telegramConfig,
                        onSignOut = { signOutUser(credentialManager, scope) }
                    )
                    WebStyleFloatingBottomNav(
                        items = webBottomNavItems,
                        isDarkMode = isDarkMode,
                        modifier = Modifier.align(Alignment.BottomCenter)
                    )
                }
            }
        }

        if (effectiveIsProAdmin && anyMaintenanceOn) {
            Box(modifier = Modifier.align(Alignment.TopCenter)) {
                com.example.ui.components.ProAdminMaintenanceBanner(
                    language = language,
                    isFullMaintenance = gameConfig.maintenanceMode,
                    onTurnOffAll = {
                        viewModel.saveMaintenanceMode(
                            maintenanceMode = false,
                            depositMaintenance = false,
                            withdrawMaintenance = false,
                            maintenanceNote = gameConfig.maintenanceNote
                        )
                    }
                )
            }
        }

        AnimatedVisibility(
            visible = liveBannerNotif != null,
            enter = slideInVertically { -it } + fadeIn(),
            exit = slideOutVertically { -it } + fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .windowInsetsPadding(WindowInsets.statusBars)
                .padding(horizontal = 16.dp, vertical = 10.dp)
        ) {
            liveBannerNotif?.let { banner ->
                val locBanner = remember(banner, language) {
                    localizeNotification(notif = banner, language = language, strings = strings)
                }
                val bannerColor = when {
                    banner.walletStatus == "APPROVED" -> AppleEmerald
                    banner.walletStatus == "REJECTED" -> AppleCoral
                    banner.category == "AD" -> AppleGold
                    else -> AppleBlue
                }
                Surface(
                    onClick = {
                        NovaPreferences.markNotificationsRead(context, user.uid, listOf(banner.id))
                        readNotifIds = NovaPreferences.getReadNotificationIds(context, user.uid)
                        liveBannerNotif = null
                        currentTab = NovaTab.ALERTS
                    },
                    shape = RoundedCornerShape(18.dp),
                    color = MidnightSurface.copy(alpha = 0.96f),
                    border = BorderStroke(1.dp, bannerColor.copy(alpha = 0.7f)),
                    shadowElevation = 10.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("live_notif_banner")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Campaign,
                            contentDescription = locBanner.badgeLabel,
                            tint = bannerColor,
                            modifier = Modifier.size(22.dp)
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = locBanner.title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = locBanner.body,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color.White.copy(alpha = 0.82f),
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        IconButton(
                            onClick = { liveBannerNotif = null },
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("live_notif_banner_close")
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = strings.closeBtn,
                                tint = Color.White.copy(alpha = 0.75f)
                            )
                        }
                    }
                }
            }
        }

        WebStyleSideDrawer(
            visible = showSideDrawer,
            isGuest = false,
            isAdmin = isAdmin,
            isDarkMode = isDarkMode,
            language = language,
            userName = loadedProfile?.displayName ?: user.displayName,
            userEmail = user.email.orEmpty(),
            userBalance = loadedProfile?.balance ?: 0L,
            supportUnreadCount = userSupportUnreadCount,
            onDismiss = { showSideDrawer = false },
            onSelectLanguage = onSelectLanguage,
            onToggleDarkMode = onToggleDarkMode,
            onOpenRules = { showDrawerRulesSheet = true },
            onOpenTerms = { drawerLegalDoc = LegalDocType.TERMS },
            onOpenPrivacy = { drawerLegalDoc = LegalDocType.PRIVACY },
            onOpenLogin = {},
            onOpenAdmin = { currentTab = NovaTab.ADMIN },
            onOpenProfile = { currentTab = NovaTab.DASHBOARD },
            onOpenTransactions = { currentTab = NovaTab.DASHBOARD },
            onOpenSupport = {
                if (userSupportChat?.status == "CLOSED") {
                    clearUserSupportSessionLocal(emptyList())
                }
                viewModel.markUserSupportRead()
                showSupportModal = true
            },
            onLogout = { signOutUser(credentialManager, scope) }
        )

        if (showDrawerRulesSheet) {
            RulesAndLimitsBottomSheet(
                language = language,
                gameConfig = gameConfig,
                onDismiss = { showDrawerRulesSheet = false },
                onOpenLegal = { doc ->
                    showDrawerRulesSheet = false
                    drawerLegalDoc = doc
                }
            )
        }

        drawerLegalDoc?.let { doc ->
            LegalDocumentDialog(
                docType = doc,
                language = language,
                gameConfig = gameConfig,
                onDismiss = { drawerLegalDoc = null }
            )
        }

        if (showSupportModal) {
            SupportChatModal(
                language = language,
                chat = userSupportChat,
                messages = visibleUserSupportMessages,
                errorMessage = supportError,
                onDismissError = viewModel::clearSupportError,
                onSendMessage = { text, liveMsg ->
                    supportSessionCleared = false
                    viewModel.sendSupportMessage(text, liveMsg, visibleUserSupportMessages)
                },
                onEndChat = { closedMsg ->
                    val endMsgId = java.util.UUID.randomUUID().toString()
                    clearUserSupportSessionLocal(listOf(endMsgId))
                    viewModel.endUserSupportChat(closedMsg, endMsgId)
                },
                onClose = {
                    showSupportModal = false
                    if (userSupportChat?.status == "CLOSED") {
                        clearUserSupportSessionLocal(emptyList())
                    }
                },
                isFreshReset = isSupportFreshReset
            )
        }
    }
}

@Composable
private fun TabContent(
    currentTab: NovaTab,
    isWideLayout: Boolean,
    language: AppLanguage,
    isDarkMode: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    viewModel: NovaKenoViewModel,
    profileState: com.example.model.UiState<com.example.model.UserProfile?>,
    isAdmin: Boolean,
    currentUserUid: String = "",
    isProAdmin: Boolean = isAdmin,
    isNormalAdmin: Boolean = false,
    normalAdminBalance: Long = 0L,
    adminMembersState: com.example.model.UiState<List<com.example.model.AdminMember>> = com.example.model.UiState.Success(emptyList()),
    userBalanceLogs: List<com.example.model.BalanceLog> = emptyList(),
    userRedeemedPromos: List<com.example.model.RedeemedPromo> = emptyList(),
    ticketsState: com.example.model.UiState<List<com.example.model.KenoTicket>>,
    roundsState: com.example.model.UiState<List<com.example.model.KenoRound>>,
    walletRequestsState: com.example.model.UiState<List<com.example.model.WalletRequest>>,
    paymentMethods: List<com.example.model.PaymentMethod>,
    gameConfig: com.example.model.GameConfig,
    arenaState: com.example.viewmodel.ArenaUiState,
    activeRoundTicketsSorted: List<com.example.model.LiveTicketLuck>,
    adminUsersState: com.example.model.UiState<List<com.example.model.UserProfile>>,
    adminPromoCodesState: com.example.model.UiState<List<com.example.model.PromoCode>>,
    adminWalletRequestsState: com.example.model.UiState<List<com.example.model.WalletRequest>>,
    adminBalanceLogsState: com.example.model.UiState<List<com.example.model.BalanceLog>>,
    adminNotificationsState: com.example.model.UiState<List<AppNotification>>,
    adminSupportChatsState: com.example.model.UiState<List<SupportChat>>,
    selectedAdminChatId: String,
    selectedAdminSupportMessages: List<SupportMessage>,
    userSupportUnreadCount: Int,
    onOpenSupportChat: () -> Unit,
    userNotifications: List<AppNotification>,
    readNotifIds: Set<String>,
    onMarkNotifRead: (String) -> Unit,
    onMarkAllNotifsRead: () -> Unit,
    telegramConfig: com.example.model.TelegramBotConfig,
    onSignOut: () -> Unit
) {
    when (currentTab) {
        NovaTab.ARENA -> KenoArenaScreen(
            isWideLayout = isWideLayout,
            language = language,
            profileState = profileState,
            ticketsState = ticketsState,
            roundsState = roundsState,
            gameConfig = gameConfig,
            arenaState = arenaState,
            activeRoundTicketsSorted = activeRoundTicketsSorted,
            onToggleNumber = viewModel::toggleNumber,
            onToggleRow = viewModel::toggleRowNumbers,
            onRandomCountChange = viewModel::setRandomCount,
            onQuickRandom = viewModel::quickPickRandom,
            onQuickPerimeter = viewModel::quickPickPerimeter,
            onQuickCenter = viewModel::quickPickCenter,
            onClear = viewModel::clearSelection,
            onBetTypeChange = viewModel::setBetType,
            onAdjustStake = viewModel::adjustStake,
            onSetStakeExact = viewModel::updateStagedDraftsStake,
            onToggleOneClick = viewModel::toggleOneClickBet,
            onConfirmSelection = viewModel::confirmSelectionIntoSlip,
            onAddAnotherSet = viewModel::addAnotherRandomSetToSlip,
            onRemoveStagedDraft = viewModel::removeStagedDraft,
            onOpenBetSlip = viewModel::openBetSlip,
            onCloseBetSlip = viewModel::closeBetSlip,
            onPlaceAllBets = viewModel::placeAllStagedBets,
            onRedeemPromo = viewModel::redeemPromo,
            onDismissBanner = viewModel::dismissBanner,
            onCancelTicket = { ticket -> viewModel.cancelPendingTicket(ticket) },
            onAcceptTerms = { viewModel.acceptTermsAndContinue() },
            onDismissTerms = { viewModel.dismissTermsAcceptModal() },
            onRebetLastRound = { drafts -> viewModel.rebetLastRound(drafts) }
        )

        NovaTab.DASHBOARD -> DashboardScreen(
            isWideLayout = isWideLayout,
            language = language,
            isDarkMode = isDarkMode,
            onSelectLanguage = onSelectLanguage,
            onToggleDarkMode = onToggleDarkMode,
            profileState = profileState,
            ticketsState = ticketsState,
            walletRequestsState = walletRequestsState,
            paymentMethods = paymentMethods,
            gameConfig = gameConfig,
            isAdmin = isAdmin,
            isProAdmin = isProAdmin,
            isNormalAdmin = isNormalAdmin,
            balanceLogs = userBalanceLogs,
            redeemedPromos = userRedeemedPromos,
            supportUnreadCount = userSupportUnreadCount,
            onOpenSupportChat = onOpenSupportChat,
            onSubmitDeposit = viewModel::submitDepositRequest,
            onSubmitWithdraw = viewModel::submitWithdrawRequest,
            onRedeemPromo = viewModel::redeemPromo,
            onUpdateDisplayName = viewModel::updateProfileName,
            onSignOut = onSignOut
        )

        NovaTab.ALERTS -> NotificationsInboxScreen(
            language = language,
            notifications = userNotifications,
            readIds = readNotifIds,
            onMarkRead = onMarkNotifRead,
            onMarkAllRead = onMarkAllNotifsRead
        )

        NovaTab.ADMIN -> AdminScreen(
            isAdmin = isAdmin,
            language = language,
            gameConfig = gameConfig,
            telegramConfig = telegramConfig,
            paymentMethods = paymentMethods,
            usersState = adminUsersState,
            promoCodesState = adminPromoCodesState,
            walletRequestsState = adminWalletRequestsState,
            balanceLogsState = adminBalanceLogsState,
            notificationsState = adminNotificationsState,
            supportChatsState = adminSupportChatsState,
            selectedSupportChatId = selectedAdminChatId,
            selectedSupportMessages = selectedAdminSupportMessages,
            currentAdminUid = currentUserUid,
            isProAdmin = isProAdmin,
            isNormalAdmin = isNormalAdmin,
            normalAdminBalance = normalAdminBalance,
            adminMembersState = adminMembersState,
            onAdjustNormalAdminLimit = viewModel::adjustNormalAdminLimit,
            onToggleNormalAdminDisabled = viewModel::toggleNormalAdminDisabled,
            onRemoveNormalAdmin = viewModel::removeNormalAdmin,
            onSelectSupportChat = viewModel::selectAdminSupportChat,
            onSendSupportReply = viewModel::adminReplySupportChat,
            onEndSupportChat = viewModel::adminEndSupportChat,
            onSaveConfig = viewModel::saveAdminConfig,
            onSaveFullConfig = viewModel::saveAdminFullConfig,
            onTriggerLiveDraw = viewModel::triggerInstantAdminDraw,
            onCreatePromo = viewModel::createPromoCode,
            onTogglePromo = viewModel::togglePromoCode,
            onDeletePromo = viewModel::deletePromoCode,
            onResolveWalletRequest = viewModel::resolveWalletRequest,
            onSavePaymentMethod = viewModel::savePaymentMethod,
            onDeletePaymentMethod = viewModel::deletePaymentMethod,
            onAdjustUserBalanceDelta = viewModel::adjustUserBalanceDelta,
            onToggleUserStatus = viewModel::toggleUserSuspension,
            onSaveTelegramConfig = viewModel::saveTelegramConfig,
            onTestTelegramAlert = viewModel::testTelegramAlert,
            onSendNotification = viewModel::sendCustomNotification,
            onDeleteNotification = viewModel::deleteNotification
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GuestNovaShell(
    language: AppLanguage,
    isDarkMode: Boolean,
    gameConfig: GameConfig,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    onOpenLogin: (notice: String?, intendedTab: NovaTab?) -> Unit
) {
    val strings = remember(language) { stringsFor(language) }
    val guestCopy = remember(language) { guestAccessCopyFor(language) }
    val repo = remember { NovaKenoRepository() }
    val scope = rememberCoroutineScope()

    var recentRounds by remember { mutableStateOf<List<KenoRound>>(emptyList()) }
    var fetchedPublicRoundNums by remember { mutableStateOf<Map<Long, List<Int>>>(emptyMap()) }
    var showGuestMenu by remember { mutableStateOf(false) }
    var showRulesSheet by remember { mutableStateOf(false) }
    var activeLegalDoc by remember { mutableStateOf<LegalDocType?>(null) }

    var arenaState by remember {
        mutableStateOf(
            ArenaUiState(
                stake = gameConfig.minStake,
                selectedNumbers = setOf(6, 7, 67, 77)
            )
        )
    }

    // Read-only public rounds subscription (anon-safe columns only)
    LaunchedEffect(repo) {
        repo.observeRecentRounds(publicAnonOnly = true)
            .catch { /* keep last known public rounds */ }
            .collect { rounds ->
                recentRounds = rounds
                val merged = fetchedPublicRoundNums.toMutableMap()
                rounds.forEach { r ->
                    if (r.drawnNumbers.size == 20) {
                        merged[r.roundNumber] = r.drawnNumbers
                    }
                }
                fetchedPublicRoundNums = merged
            }
    }

    // Server-synced live clock loop (read-only; never creates rounds or mutates server state)
    LaunchedEffect(repo, gameConfig.roundDurationSeconds, gameConfig.ballRevealSeconds, gameConfig.autoDrawEnabled, gameConfig.maintenanceMode) {
        runCatching { repo.syncServerClock(false) }
        var ticks = 0
        var inFlightRound: Long? = null
        while (true) {
            if (ticks > 0 && ticks % 300 == 0) {
                scope.launch { runCatching { repo.syncServerClock(false) } }
            }
            ticks++
            val duration = gameConfig.roundDurationSeconds.coerceIn(60, 300)
            val revealMs = gameConfig.ballRevealSeconds.coerceIn(1, 10) * 1000L
            val nowMs = repo.getServerNowMs()
            val cycleMs = duration * 1000L
            val roundNum = (nowMs / cycleMs) + 839850L
            val elapsedMs = nowMs % cycleMs
            val remaining = (duration - (elapsedMs / 1000L).toInt()).coerceAtLeast(1)
            val drawWindowMs = minOf(20L * revealMs, maxOf(20_000L, (duration - 4L) * 1000L))
            val ballIntervalMs = (drawWindowMs / 20L).coerceAtLeast(1000L)
            val justClosedRound = roundNum - 1L
            val autoDrawActive = gameConfig.autoDrawEnabled && !gameConfig.maintenanceMode

            val roundChanged = arenaState.lastObservedRound != null && arenaState.lastObservedRound != roundNum
            val baseState = if (roundChanged) {
                arenaState.copy(
                    selectedNumbers = emptySet(),
                    stake = gameConfig.minStake,
                    lastObservedRound = roundNum
                )
            } else if (arenaState.lastObservedRound == null) {
                arenaState.copy(lastObservedRound = roundNum)
            } else {
                arenaState
            }

            if (autoDrawActive && elapsedMs < drawWindowMs) {
                val nums = fetchedPublicRoundNums[justClosedRound]
                    ?: recentRounds.firstOrNull { it.roundNumber == justClosedRound && it.drawnNumbers.size == 20 }?.drawnNumbers
                if (nums == null && inFlightRound != justClosedRound) {
                    inFlightRound = justClosedRound
                    scope.launch {
                        val pub = runCatching { repo.getPublicRound(justClosedRound) }.getOrNull()
                        if (pub != null && pub.drawnNumbers.size == 20) {
                            fetchedPublicRoundNums = fetchedPublicRoundNums + (justClosedRound to pub.drawnNumbers)
                        }
                        if (inFlightRound == justClosedRound) inFlightRound = null
                    }
                }
                if (nums != null && nums.size == 20) {
                    val rawTarget = ((elapsedMs / ballIntervalMs).toInt() + 1).coerceIn(1, 20)
                    val targetCount = when {
                        baseState.drawingRoundNumber != justClosedRound && elapsedMs < ballIntervalMs * 2.5 -> 1
                        baseState.drawingRoundNumber == justClosedRound && rawTarget > baseState.revealedBalls.size + 1 -> baseState.revealedBalls.size + 1
                        else -> rawTarget
                    }
                    arenaState = baseState.copy(
                        globalRoundNumber = roundNum,
                        secondsRemaining = remaining,
                        isDrawing = true,
                        drawingRoundNumber = justClosedRound,
                        revealedBalls = nums.take(targetCount)
                    )
                } else {
                    arenaState = baseState.copy(
                        globalRoundNumber = roundNum,
                        secondsRemaining = remaining
                    )
                }
            } else {
                arenaState = baseState.copy(
                    globalRoundNumber = roundNum,
                    secondsRemaining = remaining,
                    isDrawing = false,
                    drawingRoundNumber = null,
                    revealedBalls = emptyList()
                )
            }
            delay(1000L)
        }
    }

    val requireBetLogin: () -> Unit = {
        onOpenLogin(guestCopy.loginToPlaceBet, NovaTab.ARENA)
    }

    val shellBgModifier = if (isDarkMode) {
        Modifier.background(
            Brush.verticalGradient(
                colors = listOf(Color(0xFF0E1422), ObsidianBg, Color(0xFF090B10))
            )
        )
    } else {
        Modifier.background(MaterialTheme.colorScheme.background)
    }
    val navSurface = if (isDarkMode) MidnightSurface else MaterialTheme.colorScheme.surface
    val topBarTextColor = if (isDarkMode) Color.White else Color(0xFF0F172A)

    val arenaContent: @Composable (Boolean) -> Unit = { isWideLayout ->
        KenoArenaScreen(
                    isWideLayout = isWideLayout,
                    language = language,
                    profileState = UiState.Success(null),
                    ticketsState = UiState.Success(emptyList()),
                    roundsState = UiState.Success(recentRounds),
                    gameConfig = gameConfig,
                    arenaState = arenaState,
                    activeRoundTicketsSorted = emptyList(),
                    onToggleNumber = { num ->
                        val next = arenaState.selectedNumbers.toMutableSet()
                        if (next.contains(num)) {
                            next.remove(num)
                        } else if (next.size < 10) {
                            next.add(num)
                        }
                        arenaState = arenaState.copy(selectedNumbers = next)
                    },
                    onToggleRow = { rowIndex ->
                        val rowNums = ((rowIndex * 10 + 1)..(rowIndex * 10 + 10)).toList()
                        val allSelected = rowNums.all { it in arenaState.selectedNumbers }
                        val next = arenaState.selectedNumbers.toMutableSet()
                        if (allSelected) {
                            next.removeAll(rowNums.toSet())
                        } else {
                            for (n in rowNums) {
                                if (next.size >= 10) break
                                next.add(n)
                            }
                        }
                        arenaState = arenaState.copy(selectedNumbers = next)
                    },
                    onRandomCountChange = { count ->
                        arenaState = arenaState.copy(randomCount = count.coerceIn(1, 10))
                    },
                    onQuickRandom = {
                        val picked = (1..80).shuffled().take(arenaState.randomCount).toSet()
                        arenaState = arenaState.copy(selectedNumbers = picked)
                    },
                    onQuickPerimeter = {
                        val perimeter = listOf(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 20, 21, 30, 31, 40, 41, 50, 51, 60, 61, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80)
                        arenaState = arenaState.copy(selectedNumbers = perimeter.shuffled().take(arenaState.randomCount).toSet())
                    },
                    onQuickCenter = {
                        val center = listOf(24, 25, 26, 27, 34, 35, 36, 37, 44, 45, 46, 47, 54, 55, 56, 57)
                        arenaState = arenaState.copy(selectedNumbers = center.shuffled().take(arenaState.randomCount).toSet())
                    },
                    onClear = {
                        arenaState = arenaState.copy(selectedNumbers = emptySet())
                    },
                    onBetTypeChange = { type ->
                        val capped = if (type == BetType.SYSTEM) arenaState.selectedNumbers else arenaState.selectedNumbers
                        arenaState = arenaState.copy(betType = type, selectedNumbers = capped)
                    },
                    onAdjustStake = { delta ->
                        val next = (arenaState.stake + delta).coerceIn(gameConfig.minStake, gameConfig.maxStake)
                        arenaState = arenaState.copy(stake = next)
                    },
                    onSetStakeExact = { exact ->
                        val clamped = exact.coerceIn(gameConfig.minStake, gameConfig.maxStake)
                        val updated = arenaState.stagedDrafts.map { it.copy(stake = clamped) }
                        arenaState = arenaState.copy(stake = clamped, stagedDrafts = updated)
                    },
                    onToggleOneClick = { enabled ->
                        arenaState = arenaState.copy(oneClickBet = enabled)
                    },
                    onConfirmSelection = {
                        if (arenaState.selectedNumbers.isNotEmpty()) {
                            if (arenaState.oneClickBet) {
                                requireBetLogin()
                            } else {
                                val picks = arenaState.selectedNumbers.sorted()
                                val maxMult = KenoPayoutEngine.maxMultiplierFor(
                                    picks.size,
                                    arenaState.betType,
                                    gameConfig.happyHourMultiplier,
                                    gameConfig
                                )
                                val draft = StagedTicketDraft(
                                    localId = UUID.randomUUID().toString(),
                                    selectedNumbers = picks,
                                    betType = arenaState.betType,
                                    stake = arenaState.stake.coerceIn(gameConfig.minStake, gameConfig.maxStake),
                                    maxMultiplier = maxMult
                                )
                                arenaState = arenaState.copy(
                                    stagedDrafts = arenaState.stagedDrafts + draft,
                                    selectedNumbers = emptySet(),
                                    isBetSlipOpen = true
                                )
                            }
                        } else if (arenaState.stagedDrafts.isNotEmpty()) {
                            arenaState = arenaState.copy(isBetSlipOpen = true)
                        }
                    },
                    onAddAnotherSet = {
                        val picked = (1..80).shuffled().take(arenaState.randomCount).sorted()
                        val maxMult = KenoPayoutEngine.maxMultiplierFor(
                            picked.size,
                            arenaState.betType,
                            gameConfig.happyHourMultiplier,
                            gameConfig
                        )
                        val draft = StagedTicketDraft(
                            localId = UUID.randomUUID().toString(),
                            selectedNumbers = picked,
                            betType = arenaState.betType,
                            stake = arenaState.stake.coerceIn(gameConfig.minStake, gameConfig.maxStake),
                            maxMultiplier = maxMult
                        )
                        arenaState = arenaState.copy(
                            stagedDrafts = arenaState.stagedDrafts + draft,
                            isBetSlipOpen = true
                        )
                    },
                    onRemoveStagedDraft = { localId ->
                        val next = arenaState.stagedDrafts.filterNot { it.localId == localId }
                        arenaState = arenaState.copy(
                            stagedDrafts = next,
                            isBetSlipOpen = next.isNotEmpty()
                        )
                    },
                    onOpenBetSlip = {
                        arenaState = arenaState.copy(isBetSlipOpen = true)
                    },
                    onCloseBetSlip = {
                        arenaState = arenaState.copy(isBetSlipOpen = false)
                    },
                    onPlaceAllBets = { requireBetLogin() },
                    onRedeemPromo = { _, _ -> onOpenLogin(null, NovaTab.ARENA) },
                    onDismissBanner = { arenaState = arenaState.copy(statusBanner = null) },
                    onCancelTicket = { requireBetLogin() },
                    onAcceptTerms = { requireBetLogin() },
                    onDismissTerms = {},
                    onRebetLastRound = { requireBetLogin() },
                    isGuest = true,
                    onRequireLogin = { msg -> onOpenLogin(msg ?: guestCopy.loginToPlaceBet, NovaTab.ARENA) }
                )
    }

    val guestNavItems = remember(language) {
        listOf(
            WebNavItemSpec(
                id = "arena",
                label = strings.navArena,
                icon = NovaTab.ARENA.selectedIcon,
                selected = true,
                testTag = "nav_tab_arena",
                onClick = {}
            ),
            WebNavItemSpec(
                id = "login",
                label = guestCopy.loginNav,
                icon = Icons.AutoMirrored.Rounded.Login,
                selected = false,
                testTag = "nav_tab_login",
                onClick = { onOpenLogin(null, NovaTab.ARENA) }
            )
        )
    }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .then(shellBgModifier)
    ) {
        val isWide = maxWidth >= 720.dp
        Column(modifier = Modifier.fillMaxSize()) {
            WebStyleTopBar(
                isDarkMode = isDarkMode,
                language = language,
                unreadNotifCount = 0,
                onBellClick = { onOpenLogin(null, NovaTab.ALERTS) },
                onMenuClick = { showGuestMenu = true }
            )
            if (isWide) {
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                ) {
                    NavigationRail(
                        containerColor = navSurface.copy(alpha = 0.88f),
                        modifier = Modifier.fillMaxHeight()
                    ) {
                        NavigationRailItem(
                            selected = true,
                            onClick = {},
                            icon = {
                                Icon(
                                    imageVector = NovaTab.ARENA.selectedIcon,
                                    contentDescription = strings.navArena
                                )
                            },
                            label = { Text(strings.navArena) },
                            colors = NavigationRailItemDefaults.colors(
                                selectedIconColor = Color.White,
                                selectedTextColor = AppleBlue,
                                indicatorColor = AppleBlue
                            ),
                            modifier = Modifier.testTag("nav_tab_arena")
                        )
                        NavigationRailItem(
                            selected = false,
                            onClick = { onOpenLogin(null, NovaTab.ARENA) },
                            icon = {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.Login,
                                    contentDescription = guestCopy.loginNav
                                )
                            },
                            label = { Text(guestCopy.loginNav) },
                            colors = NavigationRailItemDefaults.colors(
                                selectedIconColor = Color.White,
                                selectedTextColor = AppleBlue,
                                indicatorColor = AppleBlue
                            ),
                            modifier = Modifier.testTag("nav_tab_login")
                        )
                    }
                    Box(modifier = Modifier.weight(1f)) {
                        arenaContent(true)
                    }
                }
            } else {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                ) {
                    arenaContent(false)
                    WebStyleFloatingBottomNav(
                        items = guestNavItems,
                        isDarkMode = isDarkMode,
                        modifier = Modifier.align(Alignment.BottomCenter)
                    )
                }
            }
        }

        WebStyleSideDrawer(
            visible = showGuestMenu,
            isGuest = true,
            isAdmin = false,
            isDarkMode = isDarkMode,
            language = language,
            onDismiss = { showGuestMenu = false },
            onSelectLanguage = onSelectLanguage,
            onToggleDarkMode = onToggleDarkMode,
            onOpenRules = { showRulesSheet = true },
            onOpenTerms = { activeLegalDoc = LegalDocType.TERMS },
            onOpenPrivacy = { activeLegalDoc = LegalDocType.PRIVACY },
            onOpenLogin = { onOpenLogin(null, NovaTab.ARENA) }
        )
    }

    if (showRulesSheet) {
        RulesAndLimitsBottomSheet(
            language = language,
            gameConfig = gameConfig,
            onDismiss = { showRulesSheet = false },
            onOpenLegal = { doc ->
                showRulesSheet = false
                activeLegalDoc = doc
            }
        )
    }

    activeLegalDoc?.let { doc ->
        LegalDocumentDialog(
            docType = doc,
            language = language,
            gameConfig = gameConfig,
            onDismiss = { activeLegalDoc = null }
        )
    }
}

@Composable
private fun FirebaseConfigMissingScreen(
    isDarkMode: Boolean,
    onRetry: () -> Unit
) {
    val context = LocalContext.current
    val detailMessage = "Service is temporarily unavailable. Please check your internet connection and tap Retry."
    val bgBrush = if (isDarkMode) {
        Brush.verticalGradient(listOf(Color(0xFF0E1422), ObsidianBg, Color(0xFF090B10)))
    } else {
        Brush.verticalGradient(listOf(Color(0xFFEEF3FF), Color(0xFFF7F1FF)))
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(bgBrush)
            .windowInsetsPadding(WindowInsets.statusBars)
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface.copy(alpha = 0.88f),
            border = BorderStroke(1.dp, AppleGold.copy(alpha = 0.45f)),
            modifier = Modifier
                .fillMaxWidth()
                .testTag("firebase_config_missing_card")
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "NovaKeno",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = detailMessage,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                androidx.compose.material3.Button(
                    onClick = onRetry,
                    shape = RoundedCornerShape(50),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .testTag("firebase_retry_button")
                ) {
                    Text(text = "Retry")
                }
            }
        }
    }
}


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
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Casino
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Casino
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import com.example.auth.authStateFlow
import com.example.auth.signOutUser
import com.example.data.NovaKenoRepository
import com.example.firebase.configureAppCheck
import com.example.localization.AppLanguage
import com.example.localization.NovaPreferences
import com.example.localization.localizeNotification
import com.example.localization.stringsFor
import com.example.model.AppNotification
import com.example.model.SupportChat
import com.example.model.SupportMessage
import com.example.notifications.NovaNotificationHelper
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
import com.example.viewmodel.NovaKenoViewModel
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.flowOf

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
    var retryInitTick by remember { mutableStateOf(0) }
    val auth: FirebaseAuth? = remember(context, retryInitTick) {
        NovaKenoApp.getAuthOrNull(context)
    }
    val authFlow = remember(auth) {
        auth?.authStateFlow() ?: flowOf(null)
    }
    val initialUser = remember(auth) {
        runCatching { auth?.currentUser }.getOrNull()
    }
    val currentUser by authFlow.collectAsStateWithLifecycle(initialValue = initialUser)

    val publicDb = remember(context, retryInitTick) {
        runCatching {
            val dbResId = context.resources.getIdentifier("firestore_database_id", "string", context.packageName)
            val databaseId = if (dbResId != 0) runCatching { context.getString(dbResId) }.getOrNull().orEmpty() else ""
            if (databaseId.isNotBlank()) FirebaseFirestore.getInstance(databaseId)
            else FirebaseFirestore.getInstance()
        }.getOrNull()
    }
    val publicConfigFlow = remember(publicDb) {
        if (publicDb != null) NovaKenoRepository(publicDb).observePublicGameConfig()
        else flowOf(com.example.model.GameConfig())
    }
    val publicGameConfig by publicConfigFlow.collectAsStateWithLifecycle(initialValue = com.example.model.GameConfig())

    var selectedLanguage by remember { mutableStateOf(runCatching { NovaPreferences.loadLanguage(context) }.getOrDefault(AppLanguage.EN)) }
    var isDarkMode by remember { mutableStateOf(runCatching { NovaPreferences.loadDarkMode(context) }.getOrDefault(true)) }
    var pendingSignupName by remember { mutableStateOf<String?>(null) }
    var pendingPromoCode by remember { mutableStateOf<String?>(null) }
    var maintAdminAuthLoading by remember { mutableStateOf(false) }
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
            if (auth == null) {
                FirebaseConfigMissingScreen(
                    isDarkMode = isDarkMode,
                    onRetry = {
                        if (NovaKenoApp.ensureFirebaseInitialized(context)) {
                            configureAppCheck(context, (context as? android.app.Activity)?.intent)
                        }
                        retryInitTick++
                    }
                )
            } else if (user == null) {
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
                } else {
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
                        onAuthSuccess = {}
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
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun AuthenticatedNovaShell(
    user: FirebaseUser,
    language: AppLanguage,
    isDarkMode: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleDarkMode: () -> Unit,
    pendingSignupName: String?,
    pendingPromoCode: String?,
    onConsumeSignupExtras: () -> Unit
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
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val dbResId = app.resources.getIdentifier("firestore_database_id", "string", app.packageName)
                val databaseId = if (dbResId != 0) runCatching { app.getString(dbResId) }.getOrNull().orEmpty() else ""
                val db = runCatching {
                    if (databaseId.isNotBlank()) FirebaseFirestore.getInstance(databaseId)
                    else FirebaseFirestore.getInstance()
                }.getOrElse { err ->
                    Log.e("MainActivity", "Falling back to default Firestore instance", err)
                    FirebaseFirestore.getInstance()
                }
                val repo = NovaKenoRepository(db)
                NovaKenoViewModel(
                    repository = repo,
                    currentUserId = user.uid,
                    userEmail = user.email ?: "",
                    initialDisplayName = user.displayName ?: "Nova Player",
                    avatarUrl = user.photoUrl?.toString(),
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

    var currentTab by remember { mutableStateOf(NovaTab.ARENA) }

    if (currentTab != NovaTab.ARENA) {
        BackHandler { currentTab = NovaTab.ARENA }
    }

    val visibleTabs = remember(isAdmin) {
        if (isAdmin) NovaTab.entries else listOf(NovaTab.ARENA, NovaTab.DASHBOARD, NovaTab.ALERTS)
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
        val isWide = maxWidth >= 720.dp
        val navSurface = if (isDarkMode) MidnightSurface else MaterialTheme.colorScheme.surface

        if (isWide) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .windowInsetsPadding(WindowInsets.statusBars)
            ) {
                NavigationRail(
                    containerColor = navSurface.copy(alpha = 0.88f),
                    modifier = Modifier.fillMaxHeight()
                ) {
                    visibleTabs.forEach { tab ->
                        val selected = currentTab == tab
                        val badgeCount = when (tab) {
                            NovaTab.ADMIN -> totalAdminBadgeCount
                            NovaTab.ALERTS -> unreadNotifCount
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
            Scaffold(
                containerColor = Color.Transparent,
                contentWindowInsets = WindowInsets.statusBars,
                bottomBar = {
                    NavigationBar(
                        containerColor = navSurface.copy(alpha = 0.86f),
                        tonalElevation = 10.dp
                    ) {
                        visibleTabs.forEach { tab ->
                            val selected = currentTab == tab
                            val badgeCount = when (tab) {
                                NovaTab.ADMIN -> totalAdminBadgeCount
                                NovaTab.ALERTS -> unreadNotifCount
                                NovaTab.DASHBOARD -> userSupportUnreadCount
                                else -> 0
                            }
                            NavigationBarItem(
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
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = Color.White,
                                    selectedTextColor = AppleBlue,
                                    indicatorColor = AppleBlue
                                ),
                                modifier = Modifier.testTag(tab.tag)
                            )
                        }
                    }
                }
            ) { innerPadding ->
                Box(modifier = Modifier.padding(innerPadding)) {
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
            onDismissTerms = { viewModel.dismissTermsAcceptModal() }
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

@Composable
private fun FirebaseConfigMissingScreen(
    isDarkMode: Boolean,
    onRetry: () -> Unit
) {
    val context = LocalContext.current
    val missingJson = remember(context) { !NovaKenoApp.hasGoogleServicesResources(context) }
    val detailMessage = if (missingJson) {
        "Firebase configuration (google-services.json) is missing in this APK build. Add google-services.json to app/ and rebuild to enable sign-in and live sync."
    } else {
        NovaKenoApp.getLastInitError()
            ?: "Firebase failed to initialize. Check network/Play Services and tap Retry."
    }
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


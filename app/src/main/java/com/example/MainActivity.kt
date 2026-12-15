package com.example

import android.app.Application
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Casino
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.Casino
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.auth.authStateFlow
import com.example.auth.signOutUser
import com.example.data.NovaKenoRepository
import com.example.ui.screens.AdminScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.KenoArenaScreen
import com.example.ui.theme.AppleBlue
import com.example.ui.theme.MidnightSurface
import com.example.ui.theme.NovaKenoTheme
import com.example.ui.theme.ObsidianBg
import com.example.viewmodel.NovaKenoViewModel
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore

enum class NovaTab(
    val labelRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val tag: String
) {
    ARENA(R.string.nav_arena, Icons.Rounded.Casino, Icons.Outlined.Casino, "nav_tab_arena"),
    DASHBOARD(R.string.nav_dashboard, Icons.Rounded.Dashboard, Icons.Outlined.Dashboard, "nav_tab_dashboard"),
    ADMIN(R.string.nav_admin, Icons.Rounded.AdminPanelSettings, Icons.Outlined.AdminPanelSettings, "nav_tab_admin")
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            NovaKenoTheme {
                AppContent()
            }
        }
    }
}

@Composable
fun AppContent() {
    val auth = Firebase.auth
    val currentUser by auth.authStateFlow().collectAsStateWithLifecycle(initialValue = auth.currentUser)

    var pendingSignupName by remember { mutableStateOf<String?>(null) }
    var pendingPromoCode by remember { mutableStateOf<String?>(null) }

    val user = currentUser
    if (user == null) {
        AuthScreen(
            onPrepareSignupExtras = { name, promo ->
                pendingSignupName = name
                pendingPromoCode = promo
            },
            onAuthSuccess = {}
        )
    } else {
        key(user.uid) {
            AuthenticatedNovaShell(
                user = user,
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

@Composable
private fun AuthenticatedNovaShell(
    user: FirebaseUser,
    pendingSignupName: String?,
    pendingPromoCode: String?,
    onConsumeSignupExtras: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }

    val viewModel: NovaKenoViewModel = viewModel(
        key = user.uid,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val databaseId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(databaseId)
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

    val profileState by viewModel.userProfileState.collectAsStateWithLifecycle()
    val isAdmin by viewModel.isAdmin.collectAsStateWithLifecycle()
    val ticketsState by viewModel.ticketsState.collectAsStateWithLifecycle()
    val roundsState by viewModel.recentRoundsState.collectAsStateWithLifecycle()
    val gameConfig by viewModel.gameConfig.collectAsStateWithLifecycle()
    val arenaState by viewModel.arenaState.collectAsStateWithLifecycle()
    val activeRoundTicketsSorted by viewModel.activeRoundTicketsSorted.collectAsStateWithLifecycle()
    val adminUsersState by viewModel.adminUsersState.collectAsStateWithLifecycle()
    val adminPromoCodesState by viewModel.adminPromoCodesState.collectAsStateWithLifecycle()

    var currentTab by remember { mutableStateOf(NovaTab.ARENA) }

    if (currentTab != NovaTab.ARENA) {
        BackHandler { currentTab = NovaTab.ARENA }
    }

    val visibleTabs = remember(isAdmin) {
        if (isAdmin) NovaTab.entries else listOf(NovaTab.ARENA, NovaTab.DASHBOARD)
    }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFF0A1120), ObsidianBg)
                )
            )
    ) {
        val isWide = maxWidth >= 720.dp

        if (isWide) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .windowInsetsPadding(WindowInsets.statusBars)
            ) {
                NavigationRail(
                    containerColor = MidnightSurface,
                    modifier = Modifier.fillMaxHeight()
                ) {
                    visibleTabs.forEach { tab ->
                        val selected = currentTab == tab
                        NavigationRailItem(
                            selected = selected,
                            onClick = { currentTab = tab },
                            icon = {
                                Icon(
                                    imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                    contentDescription = stringResource(tab.labelRes)
                                )
                            },
                            label = { Text(stringResource(tab.labelRes)) },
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
                        viewModel = viewModel,
                        profileState = profileState,
                        isAdmin = isAdmin,
                        ticketsState = ticketsState,
                        roundsState = roundsState,
                        gameConfig = gameConfig,
                        arenaState = arenaState,
                        activeRoundTicketsSorted = activeRoundTicketsSorted,
                        adminUsersState = adminUsersState,
                        adminPromoCodesState = adminPromoCodesState,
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
                        containerColor = MidnightSurface.copy(alpha = 0.96f),
                        tonalElevation = 8.dp
                    ) {
                        visibleTabs.forEach { tab ->
                            val selected = currentTab == tab
                            NavigationBarItem(
                                selected = selected,
                                onClick = { currentTab = tab },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                        contentDescription = stringResource(tab.labelRes)
                                    )
                                },
                                label = { Text(stringResource(tab.labelRes)) },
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
                        viewModel = viewModel,
                        profileState = profileState,
                        isAdmin = isAdmin,
                        ticketsState = ticketsState,
                        roundsState = roundsState,
                        gameConfig = gameConfig,
                        arenaState = arenaState,
                        activeRoundTicketsSorted = activeRoundTicketsSorted,
                        adminUsersState = adminUsersState,
                        adminPromoCodesState = adminPromoCodesState,
                        onSignOut = { signOutUser(credentialManager, scope) }
                    )
                }
            }
        }
    }
}

@Composable
private fun TabContent(
    currentTab: NovaTab,
    isWideLayout: Boolean,
    viewModel: NovaKenoViewModel,
    profileState: com.example.model.UiState<com.example.model.UserProfile?>,
    isAdmin: Boolean,
    ticketsState: com.example.model.UiState<List<com.example.model.KenoTicket>>,
    roundsState: com.example.model.UiState<List<com.example.model.KenoRound>>,
    gameConfig: com.example.model.GameConfig,
    arenaState: com.example.viewmodel.ArenaUiState,
    activeRoundTicketsSorted: List<com.example.model.LiveTicketLuck>,
    adminUsersState: com.example.model.UiState<List<com.example.model.UserProfile>>,
    adminPromoCodesState: com.example.model.UiState<List<com.example.model.PromoCode>>,
    onSignOut: () -> Unit
) {
    when (currentTab) {
        NovaTab.ARENA -> KenoArenaScreen(
            isWideLayout = isWideLayout,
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
            onTriggerLiveDrawNow = viewModel::triggerLiveDrawNow,
            onRedeemPromo = viewModel::redeemPromo,
            onDismissBanner = viewModel::dismissBanner
        )

        NovaTab.DASHBOARD -> DashboardScreen(
            isWideLayout = isWideLayout,
            profileState = profileState,
            ticketsState = ticketsState,
            isAdmin = isAdmin,
            onRedeemPromo = viewModel::redeemPromo,
            onUpdateDisplayName = viewModel::updateProfileName,
            onSignOut = onSignOut
        )

        NovaTab.ADMIN -> AdminScreen(
            isAdmin = isAdmin,
            gameConfig = gameConfig,
            usersState = adminUsersState,
            promoCodesState = adminPromoCodesState,
            onSaveConfig = viewModel::saveAdminConfig,
            onTriggerLiveDraw = viewModel::triggerInstantAdminDraw,
            onCreatePromo = viewModel::createPromoCode,
            onTogglePromo = viewModel::togglePromoCode,
            onDeletePromo = viewModel::deletePromoCode,
            onGrantCoins = viewModel::grantCoinsToUser,
            onToggleUserStatus = viewModel::toggleUserSuspension
        )
    }
}

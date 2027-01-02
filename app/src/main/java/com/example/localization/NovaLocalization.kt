package com.example.localization

import android.content.Context
import android.os.Build
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.TimeZone
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

enum class AppLanguage(
    val code: String,
    val displayName: String,
    val shortLabel: String,
    val isRtl: Boolean
) {
    EN("en", "English", "EN", false),
    SORANI("ckb", "کوردی (سۆرانی)", "سۆرانی", true),
    BADINI("kmr", "کوردی (بادینی)", "بادینی", true),
    ARABIC("ar", "العربية", "عربي", true);

    companion object {
        fun fromCode(code: String?): AppLanguage =
            entries.firstOrNull { it.code == code } ?: EN

        fun fromCodeOrNull(code: String?): AppLanguage? =
            if (code == null) null else entries.firstOrNull { it.code == code }
    }
}

data class AuthStrings(
    val headline: String,
    val subtitle: String,
    val continueWithGoogle: String,
    val signingIn: String,
    val newHereBonus: String,
    val footerAgePrefix: String,
    val terms: String,
    val privacy: String,
    val darkLabel: String,
    val lightLabel: String,
    val bonusTitle: String,
    val bonusCopy: String,
    val nicknameOptional: String,
    val promoOptional: String,
    val cancel: String,
    val termsTitle: String,
    val privacyTitle: String,
    val termsAgeRule: String,
    val termsPlayRule: String,
    val privacyIdentityRule: String,
    val privacySyncRule: String,
    val allRightsReserved: String,
    val done: String,
    val signInCancelled: String
)

data class DashboardStrings(
    val navArena: String,
    val navDashboard: String,
    val navAdmin: String,
    val dashOverview: String,
    val dashDeposit: String,
    val dashWithdraw: String,
    val dashPrefsTitle: String,
    val dashRedeemPromo: String,
    val dashSignOut: String,
    val dashBalance: String,
    val dashWinRate: String,
    val dashBestMult: String,
    val dashNet: String,
    val dashWalletHistoryTitle: String,
    val dashLedgerTitle: String
)

data class WalletStrings(
    val depositTitle: String,
    val depositCopy: String,
    val depositBalLabel: String,
    val depositAmtLabel: String,
    val depositAcctLabel: String,
    val depositNoteLabel: String,
    val depositSubmitBtn: String,
    val depositHistoryTitle: String,
    val withdrawTitle: String,
    val withdrawCopy: String,
    val withdrawBalLabel: String,
    val withdrawAmtLabel: String,
    val withdrawAcctLabel: String,
    val withdrawNoteLabel: String,
    val withdrawSubmitBtn: String,
    val withdrawHistoryTitle: String,
    val backLabel: String
)

data class ArenaStudioStrings(
    val liveSyncBadge: String,
    val liveNowBadge: String,
    val balanceLabel: String,
    val promoChip: String,
    val zoomCamLabel: String,
    val liveDrawShort: String,
    val placeBetsShort: String,
    val placeYourBets: String,
    val drawingInProgress: String,
    val currentLiveDrawTitle: String,
    val lastGameResultTitle: String,
    val totalLabel: String,
    val lastGameWinningsTitle: String,
    val top3Label: String,
    val noWinsYet: String,
    val myActiveSets: String,
    val autoSortedByLuck: String,
    val showAllSets: String,
    val hideSets: String,
    val winLabel: String,
    val hitsLabel: String
)

data class ArenaControlsStrings(
    val selectNumbersTitle: String,
    val slipLabel: String,
    val betTypeSystem: String,
    val betTypeAllIn: String,
    val betTypeNoneIn: String,
    val quickRandom: String,
    val quickCount: String,
    val numbersUnit: String,
    val quickPerimeter: String,
    val quickCenter: String,
    val clearBtn: String,
    val confirmBtn: String,
    val betBtn: String,
    val tabTable: String,
    val tabOdds: String,
    val tabStats: String,
    val oddsTableTitle: String,
    val ballsCol: String,
    val allDrawnCol: String,
    val noneDrawnCol: String,
    val topHotNumbers: String,
    val statsEmptyHint: String
)

data class ArenaFeedStrings(
    val tabBetHistory: String,
    val tabLastResults: String,
    val tabLastWins: String,
    val noBetsYet: String,
    val anyOfPrefix: String,
    val selectedWord: String,
    val pendingDraw: String,
    val payoutLabel: String,
    val waitingRounds: String,
    val liveWord: String
)

data class BetSlipStrings(
    val betSlipTitle: String,
    val setsWord: String,
    val addSelectionBtn: String,
    val acceptedOnRound: String,
    val maxShort: String,
    val oneClickBet: String,
    val stakeRangeHint: String,
    val totalStakeLabel: String,
    val maxWinLabel: String,
    val placingBet: String,
    val placeBetBtn: String,
    val promoRedeemTitle: String,
    val promoRedeemCopy: String,
    val promoCodeLabel: String,
    val checkingLabel: String,
    val redeemBtn: String,
    val closeBtn: String
)

data class DashboardStatsStrings(
    val proPlayerBadge: String,
    val adminProBadge: String,
    val loadingDashboard: String,
    val filterAll: String,
    val filterWins: String,
    val filterMisses: String,
    val sessionPerformance: String,
    val recentTrajectoryPrefix: String,
    val recentTrajectorySuffix: String,
    val liveSyncLabel: String,
    val profitChartEmpty: String,
    val noTicketsInFilter: String,
    val noWalletHistory: String,
    val noDepositHistory: String,
    val noWithdrawHistory: String,
    val editNameTitle: String,
    val displayNameLabel: String,
    val savingLabel: String,
    val saveLabel: String
)

data class WalletValidationStrings(
    val statusPending: String,
    val statusApproved: String,
    val statusRejected: String,
    val typeDeposit: String,
    val typeWithdraw: String,
    val validationWalletRange: String,
    val validationDepositRange: String,
    val validationWithdrawRange: String,
    val depositChooseMethod: String,
    val withdrawChooseMethod: String,
    val validationWithdrawInsufficient: String,
    val validationWalletAccount: String
)

data class AdminStudioStrings(
    val adminTitle: String,
    val adminSubtitle: String,
    val adminRestrictedTitle: String,
    val adminRestrictedCopy: String,
    val adminTabStudio: String,
    val adminTabPromos: String,
    val adminTabWallet: String,
    val adminTabPlayers: String,
    val triggerLiveDrawBtn: String,
    val roundCycleDuration: String,
    val proBoostMult: String,
    val liveBannerTextLabel: String,
    val autoCountdownLabel: String,
    val maintenanceModeLabel: String,
    val saveLiveSettingsBtn: String,
    val createPromoTitle: String,
    val promoCodeHint: String,
    val iqdRewardLabel: String,
    val maxUsesLabel: String,
    val publishPromoBtn: String,
    val noPromosYet: String,
    val noPlayersYet: String,
    val noWalletQueue: String
)

data class AdminActionsStrings(
    val approveBtn: String,
    val rejectBtn: String,
    val suspendBtn: String,
    val activateBtn: String,
    val usedLabel: String,
    val balShortLabel: String,
    val gamesLabel: String,
    val statusLabel: String,
    val notePrefix: String,
    val activeStatusLabel: String,
    val suspendedStatusLabel: String
)

data class AdminHubStrings(
    val adminTileDeposit: String,
    val adminTileWithdraw: String,
    val adminTilePayments: String,
    val adminTileUsers: String,
    val adminTileBalance: String,
    val adminTileGame: String,
    val adminTilePromos: String,
    val adminTileTelegram: String,
    val adminSubPayments: String,
    val adminSubBalance: String,
    val adminSubGame: String,
    val adminSubPromos: String,
    val adminSubTelegram: String,
    val pendingWord: String,
    val accountsWord: String,
    val noDepositQueue: String,
    val noWithdrawQueue: String
)

data class AdminPaymentsStrings(
    val adminPmTitle: String,
    val adminPmNewBtn: String,
    val adminPmNameLabel: String,
    val adminPmHolderLabel: String,
    val adminPmAccountLabel: String,
    val adminPmNotesLabel: String,
    val adminPmDepToggle: String,
    val adminPmWdToggle: String,
    val adminPmSaveBtn: String,
    val adminPmEmpty: String,
    val adminBalAddBtn: String,
    val adminBalReduceBtn: String,
    val adminBalAmountLabel: String,
    val adminBalNoteLabel: String,
    val adminBalLogsTitle: String,
    val noBalanceLogsYet: String
)

data class AdminTelegramStrings(
    val adminTgTitle: String,
    val adminTgCopy: String,
    val adminTgTokenLabel: String,
    val adminTgChatLabel: String,
    val adminTgEnabledLabel: String,
    val adminTgDepLabel: String,
    val adminTgWdLabel: String,
    val adminTgSaveBtn: String,
    val adminTgTestBtn: String
)

data class NotificationStrings(
    val adminTileNotify: String,
    val adminSubNotify: String,
    val adminTileNotifLogs: String,
    val adminSubNotifLogs: String,
    val adminNotifPageTitle: String,
    val adminNotifPageCopy: String,
    val adminNotifTargetAll: String,
    val adminNotifTargetUser: String,
    val adminNotifSelectUser: String,
    val adminNotifCategoryLabel: String,
    val adminNotifBadgeLabel: String,
    val adminNotifTitleLabel: String,
    val adminNotifBodyLabel: String,
    val adminNotifSendBtn: String,
    val adminNotifLogsEmpty: String,
    val notifInboxTitle: String,
    val notifMarkAllRead: String,
    val notifEmpty: String,
    val notifCatAd: String,
    val notifCatPromo: String,
    val notifCatAnnouncement: String,
    val notifCatAlert: String
)

data class WalletProofStrings(
    val walletUploadScreenshotBtn: String,
    val walletUploadQrBtn: String,
    val walletProofReadyLabel: String,
    val walletRemoveProofBtn: String
)

data class SupportDeskStrings(
    val dashSupportTitle: String,
    val dashSupportSub: String,
    val dashSupportCta: String,
    val adminTileSupportOpen: String,
    val adminTileSupportClosed: String,
    val adminSubSupportOpen: String,
    val adminSubSupportClosed: String,
    val adminSupportTitle: String,
    val supportTabOpen: String,
    val supportTabClosed: String,
    val supportEndChatBtn: String,
    val supportNoOpenChats: String,
    val supportNoClosedChats: String,
    val supportSelectChatHint: String,
    val supportAdminReplyPlaceholder: String
)

data class SupportChatStrings(
    val supportModalTitle: String,
    val supportLiveAgentBtn: String,
    val supportModeAi: String,
    val supportModeLive: String,
    val supportStatusOpen: String,
    val supportStatusClosed: String,
    val supportInputPlaceholder: String,
    val supportSendBtn: String,
    val supportAiTyping: String,
    val supportLiveConnectedMsg: String,
    val supportChatClosedMsg: String,
    val supportUserClosedMsg: String,
    val supportSenderSupport: String,
    val supportSenderAi: String,
    val supportEmptyMessages: String
)

data class ProFeaturesStrings(
    val dashPastSetsTitle: String,
    val dashPastSetsSub: String,
    val dashTransactionsTitle: String,
    val dashTransactionsSub: String,
    val pastSetsFilterPending: String,
    val pastSetsEmpty: String,
    val txFilterAll: String,
    val txFilterDeposit: String,
    val txFilterWithdraw: String,
    val txFilterBonus: String,
    val txFilterAdmin: String,
    val txEmpty: String,
    val normalAdminBadge: String,
    val adminTileNormalAdmins: String,
    val adminSubNormalAdmins: String,
    val normalAdminLimitLabel: String,
    val normalAdminUsersLabel: String,
    val normalAdminLimitHint: String,
    val searchNormalAdminsHint: String,
    val noNormalAdminsYet: String,
    val addLimitBtn: String,
    val reduceLimitBtn: String,
    val setLimitBtn: String,
    val enableBtn: String,
    val disableBtn: String,
    val removeBtn: String
)

/**
 * Localized UI strings grouped into small sub-objects so every constructor stays
 * well under the Android ART/DEX argument-register limit (avoiding VerifyError).
 */
data class NovaStrings(
    val auth: AuthStrings,
    val dashboard: DashboardStrings,
    val wallet: WalletStrings,
    val arenaStudio: ArenaStudioStrings,
    val arenaControls: ArenaControlsStrings,
    val arenaFeed: ArenaFeedStrings,
    val betSlip: BetSlipStrings,
    val dashboardStats: DashboardStatsStrings,
    val walletValidation: WalletValidationStrings,
    val adminStudio: AdminStudioStrings,
    val adminActions: AdminActionsStrings,
    val adminHub: AdminHubStrings,
    val adminPayments: AdminPaymentsStrings,
    val adminTelegram: AdminTelegramStrings,
    val notifications: NotificationStrings,
    val walletProof: WalletProofStrings,
    val supportDesk: SupportDeskStrings,
    val supportChat: SupportChatStrings,
    val proFeatures: ProFeaturesStrings
) {
    val headline: String get() = auth.headline
    val subtitle: String get() = auth.subtitle
    val continueWithGoogle: String get() = auth.continueWithGoogle
    val signingIn: String get() = auth.signingIn
    val newHereBonus: String get() = auth.newHereBonus
    val footerAgePrefix: String get() = auth.footerAgePrefix
    val terms: String get() = auth.terms
    val privacy: String get() = auth.privacy
    val darkLabel: String get() = auth.darkLabel
    val lightLabel: String get() = auth.lightLabel
    val bonusTitle: String get() = auth.bonusTitle
    val bonusCopy: String get() = auth.bonusCopy
    val nicknameOptional: String get() = auth.nicknameOptional
    val promoOptional: String get() = auth.promoOptional
    val cancel: String get() = auth.cancel
    val termsTitle: String get() = auth.termsTitle
    val privacyTitle: String get() = auth.privacyTitle
    val termsAgeRule: String get() = auth.termsAgeRule
    val termsPlayRule: String get() = auth.termsPlayRule
    val privacyIdentityRule: String get() = auth.privacyIdentityRule
    val privacySyncRule: String get() = auth.privacySyncRule
    val allRightsReserved: String get() = auth.allRightsReserved
    val done: String get() = auth.done
    val signInCancelled: String get() = auth.signInCancelled
    val navArena: String get() = dashboard.navArena
    val navDashboard: String get() = dashboard.navDashboard
    val navAdmin: String get() = dashboard.navAdmin
    val dashOverview: String get() = dashboard.dashOverview
    val dashDeposit: String get() = dashboard.dashDeposit
    val dashWithdraw: String get() = dashboard.dashWithdraw
    val dashPrefsTitle: String get() = dashboard.dashPrefsTitle
    val dashRedeemPromo: String get() = dashboard.dashRedeemPromo
    val dashSignOut: String get() = dashboard.dashSignOut
    val dashBalance: String get() = dashboard.dashBalance
    val dashWinRate: String get() = dashboard.dashWinRate
    val dashBestMult: String get() = dashboard.dashBestMult
    val dashNet: String get() = dashboard.dashNet
    val dashWalletHistoryTitle: String get() = dashboard.dashWalletHistoryTitle
    val dashLedgerTitle: String get() = dashboard.dashLedgerTitle
    val depositTitle: String get() = wallet.depositTitle
    val depositCopy: String get() = wallet.depositCopy
    val depositBalLabel: String get() = wallet.depositBalLabel
    val depositAmtLabel: String get() = wallet.depositAmtLabel
    val depositAcctLabel: String get() = wallet.depositAcctLabel
    val depositNoteLabel: String get() = wallet.depositNoteLabel
    val depositSubmitBtn: String get() = wallet.depositSubmitBtn
    val depositHistoryTitle: String get() = wallet.depositHistoryTitle
    val withdrawTitle: String get() = wallet.withdrawTitle
    val withdrawCopy: String get() = wallet.withdrawCopy
    val withdrawBalLabel: String get() = wallet.withdrawBalLabel
    val withdrawAmtLabel: String get() = wallet.withdrawAmtLabel
    val withdrawAcctLabel: String get() = wallet.withdrawAcctLabel
    val withdrawNoteLabel: String get() = wallet.withdrawNoteLabel
    val withdrawSubmitBtn: String get() = wallet.withdrawSubmitBtn
    val withdrawHistoryTitle: String get() = wallet.withdrawHistoryTitle
    val backLabel: String get() = wallet.backLabel
    val liveSyncBadge: String get() = arenaStudio.liveSyncBadge
    val liveNowBadge: String get() = arenaStudio.liveNowBadge
    val balanceLabel: String get() = arenaStudio.balanceLabel
    val promoChip: String get() = arenaStudio.promoChip
    val zoomCamLabel: String get() = arenaStudio.zoomCamLabel
    val liveDrawShort: String get() = arenaStudio.liveDrawShort
    val placeBetsShort: String get() = arenaStudio.placeBetsShort
    val placeYourBets: String get() = arenaStudio.placeYourBets
    val drawingInProgress: String get() = arenaStudio.drawingInProgress
    val currentLiveDrawTitle: String get() = arenaStudio.currentLiveDrawTitle
    val lastGameResultTitle: String get() = arenaStudio.lastGameResultTitle
    val totalLabel: String get() = arenaStudio.totalLabel
    val lastGameWinningsTitle: String get() = arenaStudio.lastGameWinningsTitle
    val top3Label: String get() = arenaStudio.top3Label
    val noWinsYet: String get() = arenaStudio.noWinsYet
    val myActiveSets: String get() = arenaStudio.myActiveSets
    val autoSortedByLuck: String get() = arenaStudio.autoSortedByLuck
    val showAllSets: String get() = arenaStudio.showAllSets
    val hideSets: String get() = arenaStudio.hideSets
    val winLabel: String get() = arenaStudio.winLabel
    val hitsLabel: String get() = arenaStudio.hitsLabel
    val selectNumbersTitle: String get() = arenaControls.selectNumbersTitle
    val slipLabel: String get() = arenaControls.slipLabel
    val betTypeSystem: String get() = arenaControls.betTypeSystem
    val betTypeAllIn: String get() = arenaControls.betTypeAllIn
    val betTypeNoneIn: String get() = arenaControls.betTypeNoneIn
    val quickRandom: String get() = arenaControls.quickRandom
    val quickCount: String get() = arenaControls.quickCount
    val numbersUnit: String get() = arenaControls.numbersUnit
    val quickPerimeter: String get() = arenaControls.quickPerimeter
    val quickCenter: String get() = arenaControls.quickCenter
    val clearBtn: String get() = arenaControls.clearBtn
    val confirmBtn: String get() = arenaControls.confirmBtn
    val betBtn: String get() = arenaControls.betBtn
    val tabTable: String get() = arenaControls.tabTable
    val tabOdds: String get() = arenaControls.tabOdds
    val tabStats: String get() = arenaControls.tabStats
    val oddsTableTitle: String get() = arenaControls.oddsTableTitle
    val ballsCol: String get() = arenaControls.ballsCol
    val allDrawnCol: String get() = arenaControls.allDrawnCol
    val noneDrawnCol: String get() = arenaControls.noneDrawnCol
    val topHotNumbers: String get() = arenaControls.topHotNumbers
    val statsEmptyHint: String get() = arenaControls.statsEmptyHint
    val tabBetHistory: String get() = arenaFeed.tabBetHistory
    val tabLastResults: String get() = arenaFeed.tabLastResults
    val tabLastWins: String get() = arenaFeed.tabLastWins
    val noBetsYet: String get() = arenaFeed.noBetsYet
    val anyOfPrefix: String get() = arenaFeed.anyOfPrefix
    val selectedWord: String get() = arenaFeed.selectedWord
    val pendingDraw: String get() = arenaFeed.pendingDraw
    val payoutLabel: String get() = arenaFeed.payoutLabel
    val waitingRounds: String get() = arenaFeed.waitingRounds
    val liveWord: String get() = arenaFeed.liveWord
    val betSlipTitle: String get() = betSlip.betSlipTitle
    val setsWord: String get() = betSlip.setsWord
    val addSelectionBtn: String get() = betSlip.addSelectionBtn
    val acceptedOnRound: String get() = betSlip.acceptedOnRound
    val maxShort: String get() = betSlip.maxShort
    val oneClickBet: String get() = betSlip.oneClickBet
    val stakeRangeHint: String get() = betSlip.stakeRangeHint
    val totalStakeLabel: String get() = betSlip.totalStakeLabel
    val maxWinLabel: String get() = betSlip.maxWinLabel
    val placingBet: String get() = betSlip.placingBet
    val placeBetBtn: String get() = betSlip.placeBetBtn
    val promoRedeemTitle: String get() = betSlip.promoRedeemTitle
    val promoRedeemCopy: String get() = betSlip.promoRedeemCopy
    val promoCodeLabel: String get() = betSlip.promoCodeLabel
    val checkingLabel: String get() = betSlip.checkingLabel
    val redeemBtn: String get() = betSlip.redeemBtn
    val closeBtn: String get() = betSlip.closeBtn
    val proPlayerBadge: String get() = dashboardStats.proPlayerBadge
    val adminProBadge: String get() = dashboardStats.adminProBadge
    val loadingDashboard: String get() = dashboardStats.loadingDashboard
    val filterAll: String get() = dashboardStats.filterAll
    val filterWins: String get() = dashboardStats.filterWins
    val filterMisses: String get() = dashboardStats.filterMisses
    val sessionPerformance: String get() = dashboardStats.sessionPerformance
    val recentTrajectoryPrefix: String get() = dashboardStats.recentTrajectoryPrefix
    val recentTrajectorySuffix: String get() = dashboardStats.recentTrajectorySuffix
    val liveSyncLabel: String get() = dashboardStats.liveSyncLabel
    val profitChartEmpty: String get() = dashboardStats.profitChartEmpty
    val noTicketsInFilter: String get() = dashboardStats.noTicketsInFilter
    val noWalletHistory: String get() = dashboardStats.noWalletHistory
    val noDepositHistory: String get() = dashboardStats.noDepositHistory
    val noWithdrawHistory: String get() = dashboardStats.noWithdrawHistory
    val editNameTitle: String get() = dashboardStats.editNameTitle
    val displayNameLabel: String get() = dashboardStats.displayNameLabel
    val savingLabel: String get() = dashboardStats.savingLabel
    val saveLabel: String get() = dashboardStats.saveLabel
    val statusPending: String get() = walletValidation.statusPending
    val statusApproved: String get() = walletValidation.statusApproved
    val statusRejected: String get() = walletValidation.statusRejected
    val typeDeposit: String get() = walletValidation.typeDeposit
    val typeWithdraw: String get() = walletValidation.typeWithdraw
    val validationWalletRange: String get() = walletValidation.validationWalletRange
    val validationDepositRange: String get() = walletValidation.validationDepositRange
    val validationWithdrawRange: String get() = walletValidation.validationWithdrawRange
    val depositChooseMethod: String get() = walletValidation.depositChooseMethod
    val withdrawChooseMethod: String get() = walletValidation.withdrawChooseMethod
    val validationWithdrawInsufficient: String get() = walletValidation.validationWithdrawInsufficient
    val validationWalletAccount: String get() = walletValidation.validationWalletAccount
    val adminTitle: String get() = adminStudio.adminTitle
    val adminSubtitle: String get() = adminStudio.adminSubtitle
    val adminRestrictedTitle: String get() = adminStudio.adminRestrictedTitle
    val adminRestrictedCopy: String get() = adminStudio.adminRestrictedCopy
    val adminTabStudio: String get() = adminStudio.adminTabStudio
    val adminTabPromos: String get() = adminStudio.adminTabPromos
    val adminTabWallet: String get() = adminStudio.adminTabWallet
    val adminTabPlayers: String get() = adminStudio.adminTabPlayers
    val triggerLiveDrawBtn: String get() = adminStudio.triggerLiveDrawBtn
    val roundCycleDuration: String get() = adminStudio.roundCycleDuration
    val proBoostMult: String get() = adminStudio.proBoostMult
    val liveBannerTextLabel: String get() = adminStudio.liveBannerTextLabel
    val autoCountdownLabel: String get() = adminStudio.autoCountdownLabel
    val maintenanceModeLabel: String get() = adminStudio.maintenanceModeLabel
    val saveLiveSettingsBtn: String get() = adminStudio.saveLiveSettingsBtn
    val createPromoTitle: String get() = adminStudio.createPromoTitle
    val promoCodeHint: String get() = adminStudio.promoCodeHint
    val iqdRewardLabel: String get() = adminStudio.iqdRewardLabel
    val maxUsesLabel: String get() = adminStudio.maxUsesLabel
    val publishPromoBtn: String get() = adminStudio.publishPromoBtn
    val noPromosYet: String get() = adminStudio.noPromosYet
    val noPlayersYet: String get() = adminStudio.noPlayersYet
    val noWalletQueue: String get() = adminStudio.noWalletQueue
    val approveBtn: String get() = adminActions.approveBtn
    val rejectBtn: String get() = adminActions.rejectBtn
    val suspendBtn: String get() = adminActions.suspendBtn
    val activateBtn: String get() = adminActions.activateBtn
    val usedLabel: String get() = adminActions.usedLabel
    val balShortLabel: String get() = adminActions.balShortLabel
    val gamesLabel: String get() = adminActions.gamesLabel
    val statusLabel: String get() = adminActions.statusLabel
    val notePrefix: String get() = adminActions.notePrefix
    val activeStatusLabel: String get() = adminActions.activeStatusLabel
    val suspendedStatusLabel: String get() = adminActions.suspendedStatusLabel
    val adminTileDeposit: String get() = adminHub.adminTileDeposit
    val adminTileWithdraw: String get() = adminHub.adminTileWithdraw
    val adminTilePayments: String get() = adminHub.adminTilePayments
    val adminTileUsers: String get() = adminHub.adminTileUsers
    val adminTileBalance: String get() = adminHub.adminTileBalance
    val adminTileGame: String get() = adminHub.adminTileGame
    val adminTilePromos: String get() = adminHub.adminTilePromos
    val adminTileTelegram: String get() = adminHub.adminTileTelegram
    val adminSubPayments: String get() = adminHub.adminSubPayments
    val adminSubBalance: String get() = adminHub.adminSubBalance
    val adminSubGame: String get() = adminHub.adminSubGame
    val adminSubPromos: String get() = adminHub.adminSubPromos
    val adminSubTelegram: String get() = adminHub.adminSubTelegram
    val pendingWord: String get() = adminHub.pendingWord
    val accountsWord: String get() = adminHub.accountsWord
    val noDepositQueue: String get() = adminHub.noDepositQueue
    val noWithdrawQueue: String get() = adminHub.noWithdrawQueue
    val adminPmTitle: String get() = adminPayments.adminPmTitle
    val adminPmNewBtn: String get() = adminPayments.adminPmNewBtn
    val adminPmNameLabel: String get() = adminPayments.adminPmNameLabel
    val adminPmHolderLabel: String get() = adminPayments.adminPmHolderLabel
    val adminPmAccountLabel: String get() = adminPayments.adminPmAccountLabel
    val adminPmNotesLabel: String get() = adminPayments.adminPmNotesLabel
    val adminPmDepToggle: String get() = adminPayments.adminPmDepToggle
    val adminPmWdToggle: String get() = adminPayments.adminPmWdToggle
    val adminPmSaveBtn: String get() = adminPayments.adminPmSaveBtn
    val adminPmEmpty: String get() = adminPayments.adminPmEmpty
    val adminBalAddBtn: String get() = adminPayments.adminBalAddBtn
    val adminBalReduceBtn: String get() = adminPayments.adminBalReduceBtn
    val adminBalAmountLabel: String get() = adminPayments.adminBalAmountLabel
    val adminBalNoteLabel: String get() = adminPayments.adminBalNoteLabel
    val adminBalLogsTitle: String get() = adminPayments.adminBalLogsTitle
    val noBalanceLogsYet: String get() = adminPayments.noBalanceLogsYet
    val adminTgTitle: String get() = adminTelegram.adminTgTitle
    val adminTgCopy: String get() = adminTelegram.adminTgCopy
    val adminTgTokenLabel: String get() = adminTelegram.adminTgTokenLabel
    val adminTgChatLabel: String get() = adminTelegram.adminTgChatLabel
    val adminTgEnabledLabel: String get() = adminTelegram.adminTgEnabledLabel
    val adminTgDepLabel: String get() = adminTelegram.adminTgDepLabel
    val adminTgWdLabel: String get() = adminTelegram.adminTgWdLabel
    val adminTgSaveBtn: String get() = adminTelegram.adminTgSaveBtn
    val adminTgTestBtn: String get() = adminTelegram.adminTgTestBtn
    val adminTileNotify: String get() = notifications.adminTileNotify
    val adminSubNotify: String get() = notifications.adminSubNotify
    val adminTileNotifLogs: String get() = notifications.adminTileNotifLogs
    val adminSubNotifLogs: String get() = notifications.adminSubNotifLogs
    val adminNotifPageTitle: String get() = notifications.adminNotifPageTitle
    val adminNotifPageCopy: String get() = notifications.adminNotifPageCopy
    val adminNotifTargetAll: String get() = notifications.adminNotifTargetAll
    val adminNotifTargetUser: String get() = notifications.adminNotifTargetUser
    val adminNotifSelectUser: String get() = notifications.adminNotifSelectUser
    val adminNotifCategoryLabel: String get() = notifications.adminNotifCategoryLabel
    val adminNotifBadgeLabel: String get() = notifications.adminNotifBadgeLabel
    val adminNotifTitleLabel: String get() = notifications.adminNotifTitleLabel
    val adminNotifBodyLabel: String get() = notifications.adminNotifBodyLabel
    val adminNotifSendBtn: String get() = notifications.adminNotifSendBtn
    val adminNotifLogsEmpty: String get() = notifications.adminNotifLogsEmpty
    val notifInboxTitle: String get() = notifications.notifInboxTitle
    val notifMarkAllRead: String get() = notifications.notifMarkAllRead
    val notifEmpty: String get() = notifications.notifEmpty
    val notifCatAd: String get() = notifications.notifCatAd
    val notifCatPromo: String get() = notifications.notifCatPromo
    val notifCatAnnouncement: String get() = notifications.notifCatAnnouncement
    val notifCatAlert: String get() = notifications.notifCatAlert
    val walletUploadScreenshotBtn: String get() = walletProof.walletUploadScreenshotBtn
    val walletUploadQrBtn: String get() = walletProof.walletUploadQrBtn
    val walletProofReadyLabel: String get() = walletProof.walletProofReadyLabel
    val walletRemoveProofBtn: String get() = walletProof.walletRemoveProofBtn
    val dashSupportTitle: String get() = supportDesk.dashSupportTitle
    val dashSupportSub: String get() = supportDesk.dashSupportSub
    val dashSupportCta: String get() = supportDesk.dashSupportCta
    val adminTileSupportOpen: String get() = supportDesk.adminTileSupportOpen
    val adminTileSupportClosed: String get() = supportDesk.adminTileSupportClosed
    val adminSubSupportOpen: String get() = supportDesk.adminSubSupportOpen
    val adminSubSupportClosed: String get() = supportDesk.adminSubSupportClosed
    val adminSupportTitle: String get() = supportDesk.adminSupportTitle
    val supportTabOpen: String get() = supportDesk.supportTabOpen
    val supportTabClosed: String get() = supportDesk.supportTabClosed
    val supportEndChatBtn: String get() = supportDesk.supportEndChatBtn
    val supportNoOpenChats: String get() = supportDesk.supportNoOpenChats
    val supportNoClosedChats: String get() = supportDesk.supportNoClosedChats
    val supportSelectChatHint: String get() = supportDesk.supportSelectChatHint
    val supportAdminReplyPlaceholder: String get() = supportDesk.supportAdminReplyPlaceholder
    val supportModalTitle: String get() = supportChat.supportModalTitle
    val supportLiveAgentBtn: String get() = supportChat.supportLiveAgentBtn
    val supportModeAi: String get() = supportChat.supportModeAi
    val supportModeLive: String get() = supportChat.supportModeLive
    val supportStatusOpen: String get() = supportChat.supportStatusOpen
    val supportStatusClosed: String get() = supportChat.supportStatusClosed
    val supportInputPlaceholder: String get() = supportChat.supportInputPlaceholder
    val supportSendBtn: String get() = supportChat.supportSendBtn
    val supportAiTyping: String get() = supportChat.supportAiTyping
    val supportLiveConnectedMsg: String get() = supportChat.supportLiveConnectedMsg
    val supportChatClosedMsg: String get() = supportChat.supportChatClosedMsg
    val supportUserClosedMsg: String get() = supportChat.supportUserClosedMsg
    val supportSenderSupport: String get() = supportChat.supportSenderSupport
    val supportSenderAi: String get() = supportChat.supportSenderAi
    val supportEmptyMessages: String get() = supportChat.supportEmptyMessages
}

fun stringsFor(language: AppLanguage): NovaStrings = when (language) {
    AppLanguage.EN -> englishStrings()
    AppLanguage.SORANI -> soraniStrings()
    AppLanguage.BADINI -> badiniStrings()
    AppLanguage.ARABIC -> arabicStrings()
}

private fun englishStrings(): NovaStrings = NovaStrings(
    auth = AuthStrings(
        headline = "Live Keno.\nEvery 3 minutes.",
        subtitle = "Pick your numbers and play live IQD draws.",
        continueWithGoogle = "Continue with Google",
        signingIn = "Signing in...",
        newHereBonus = "New here? Create account & apply promo",
        footerAgePrefix = "18+ · Play responsibly · ",
        terms = "Terms",
        privacy = "Privacy",
        darkLabel = "Dark",
        lightLabel = "Light",
        bonusTitle = "Create Account",
        bonusCopy = "New accounts start with 0 IQD. Enter an optional nickname or promo code before continuing.",
        nicknameOptional = "Nickname (Optional)",
        promoOptional = "Promo Code (Optional)",
        cancel = "Cancel",
        termsTitle = "Terms & Conditions",
        privacyTitle = "Privacy Policy",
        termsAgeRule = "18+ Only: NovaKeno is strictly forbidden for anyone under 18 years of age.",
        termsPlayRule = "Real Keno Game: Players place IQD wagers (1,000 to 250,000 IQD) and win IQD payouts in synchronized 3-minute studio rounds. Play responsibly.",
        privacyIdentityRule = "Google Sign-In: NovaKeno authenticates solely via Google Identity and Firebase Authentication without storing passwords.",
        privacySyncRule = "Your profile, IQD balance, and ticket records are encrypted and synced in Cloud Firestore across Android and Web. Users under 18 are prohibited.",
        allRightsReserved = "© 2026 NovaKeno. All Rights Reserved.",
        done = "Done",
        signInCancelled = "Sign-in was cancelled. Select an account to continue."
    ),
    dashboard = DashboardStrings(
        navArena = "Live Keno",
        navDashboard = "Dashboard",
        navAdmin = "Admin Pro",
        dashOverview = "Overview",
        dashDeposit = "Deposit",
        dashWithdraw = "Withdraw",
        dashPrefsTitle = "Language & Theme",
        dashRedeemPromo = "Redeem Promo",
        dashSignOut = "Sign Out",
        dashBalance = "IQD Balance",
        dashWinRate = "Win Rate",
        dashBestMult = "Best Mult",
        dashNet = "Net P/L",
        dashWalletHistoryTitle = "Recent Deposit & Withdraw",
        dashLedgerTitle = "Ticket Ledger"
    ),
    wallet = WalletStrings(
        depositTitle = "Deposit IQD",
        depositCopy = "Select a payment method, enter the IQD amount (5,000 – 5,000,000 IQD), and submit your transfer details.",
        depositBalLabel = "Current Balance",
        depositAmtLabel = "Amount (IQD)",
        depositAcctLabel = "Sender Phone / Wallet Number",
        depositNoteLabel = "Transfer Reference (Optional)",
        depositSubmitBtn = "Submit Deposit Request",
        depositHistoryTitle = "Deposit History",
        withdrawTitle = "Withdraw IQD",
        withdrawCopy = "Request a fast IQD payout to your wallet (min 5,000 IQD). Funds are reserved immediately while pending review.",
        withdrawBalLabel = "Available to Withdraw",
        withdrawAmtLabel = "Withdraw Amount (IQD)",
        withdrawAcctLabel = "Recipient Wallet / Phone Number",
        withdrawNoteLabel = "Note (Optional)",
        withdrawSubmitBtn = "Request Withdrawal",
        withdrawHistoryTitle = "Withdrawal History",
        backLabel = "Back"
    ),
    arenaStudio = ArenaStudioStrings(
        liveSyncBadge = "LIVE 3M SYNC",
        liveNowBadge = "LIVE NOW",
        balanceLabel = "BALANCE:",
        promoChip = "PROMO",
        zoomCamLabel = "ZOOM CAM",
        liveDrawShort = "LIVE DRAW",
        placeBetsShort = "PLACE BETS",
        placeYourBets = "PLACE YOUR BETS",
        drawingInProgress = "DRAWING IN PROGRESS",
        currentLiveDrawTitle = "CURRENT LIVE DRAW",
        lastGameResultTitle = "LAST GAME RESULT",
        totalLabel = "TOTAL",
        lastGameWinningsTitle = "LAST GAME WINNINGS",
        top3Label = "TOP 3",
        noWinsYet = "No wins recorded yet. Place a set to win IQD!",
        myActiveSets = "MY ACTIVE SETS",
        autoSortedByLuck = "AUTO-SORTED BY LUCK",
        showAllSets = "Show All",
        hideSets = "Hide",
        winLabel = "WIN",
        hitsLabel = "Hits"
    ),
    arenaControls = ArenaControlsStrings(
        selectNumbersTitle = "SELECT NUMBERS",
        slipLabel = "SLIP",
        betTypeSystem = "SYSTEM BET",
        betTypeAllIn = "ALL TO BE DRAWN",
        betTypeNoneIn = "ALL NOT TO BE DRAWN",
        quickRandom = "RANDOM",
        quickCount = "COUNT",
        numbersUnit = "Numbers",
        quickPerimeter = "PERIMETER",
        quickCenter = "CENTER",
        clearBtn = "CLEAR",
        confirmBtn = "CONFIRM",
        betBtn = "BET",
        tabTable = "TABLE",
        tabOdds = "ODDS",
        tabStats = "STATS",
        oddsTableTitle = "ODDS TABLE FOR SYSTEM",
        ballsCol = "BALLS",
        allDrawnCol = "ALL DRAWN",
        noneDrawnCol = "NONE DRAWN",
        topHotNumbers = "TOP HOT NUMBERS (LIVE ROUNDS)",
        statsEmptyHint = "Play or wait for 1+ live round to populate frequency stats."
    ),
    arenaFeed = ArenaFeedStrings(
        tabBetHistory = "BET HISTORY",
        tabLastResults = "LAST RESULTS",
        tabLastWins = "LAST WINS",
        noBetsYet = "No bets placed yet. Select numbers and tap CONFIRM (min 1,000 IQD).",
        anyOfPrefix = "ANY OF",
        selectedWord = "SELECTED",
        pendingDraw = "PENDING DRAW",
        payoutLabel = "PAYOUT",
        waitingRounds = "Waiting for completed live rounds.",
        liveWord = "LIVE"
    ),
    betSlip = BetSlipStrings(
        betSlipTitle = "BET SLIP",
        setsWord = "SETS",
        addSelectionBtn = "+ ADD SELECTION (BUY ANOTHER SET)",
        acceptedOnRound = "Accepted on Round",
        maxShort = "Max",
        oneClickBet = "One-click Bet",
        stakeRangeHint = "(Min 1,000 - 250,000 IQD)",
        totalStakeLabel = "Total Stake",
        maxWinLabel = "Max Win",
        placingBet = "PLACING...",
        placeBetBtn = "PLACE A BET",
        promoRedeemTitle = "Redeem Promo Code",
        promoRedeemCopy = "Enter a NovaKeno promo code to claim bonus virtual IQD.",
        promoCodeLabel = "Promo Code",
        checkingLabel = "Checking...",
        redeemBtn = "Redeem",
        closeBtn = "Close"
    ),
    dashboardStats = DashboardStatsStrings(
        proPlayerBadge = "PRO PLAYER",
        adminProBadge = "ADMIN PRO",
        loadingDashboard = "Loading player dashboard…",
        filterAll = "All",
        filterWins = "Wins",
        filterMisses = "Misses",
        sessionPerformance = "Session Performance",
        recentTrajectoryPrefix = "Recent",
        recentTrajectorySuffix = "rounds net trajectory",
        liveSyncLabel = "Live Sync",
        profitChartEmpty = "Play 2+ rounds to unlock live profit curve",
        noTicketsInFilter = "No Keno tickets in this filter yet. Play a round in Live Keno!",
        noWalletHistory = "No deposit or withdrawal requests yet.",
        noDepositHistory = "No deposit requests yet.",
        noWithdrawHistory = "No withdrawal requests yet.",
        editNameTitle = "Edit Player Name",
        displayNameLabel = "Display Name",
        savingLabel = "Saving...",
        saveLabel = "Save"
    ),
    walletValidation = WalletValidationStrings(
        statusPending = "PENDING",
        statusApproved = "APPROVED",
        statusRejected = "REJECTED",
        typeDeposit = "DEPOSIT",
        typeWithdraw = "WITHDRAW",
        validationWalletRange = "Amount must be 5,000 – 5,000,000 IQD.",
        validationDepositRange = "Amount must be 2,000 – 5,000,000 IQD.",
        validationWithdrawRange = "Amount must be 10,000 – 5,000,000 IQD.",
        depositChooseMethod = "Choose Payment Method",
        withdrawChooseMethod = "Choose Payout Method",
        validationWithdrawInsufficient = "Insufficient balance (Available:",
        validationWalletAccount = "Enter a valid phone / wallet number (min 4 characters)."
    ),
    adminStudio = AdminStudioStrings(
        adminTitle = "Admin Pro Command",
        adminSubtitle = "Live Keno Engine • Promo Codes • Player Economy",
        adminRestrictedTitle = "Admin Pro Access Restricted",
        adminRestrictedCopy = "This studio control panel is secured by Firestore zero-trust rules and reserved for verified administrators.",
        adminTabStudio = "Studio",
        adminTabPromos = "Promos",
        adminTabWallet = "Wallet",
        adminTabPlayers = "Players",
        triggerLiveDrawBtn = "Trigger Instant Live Draw (20 Balls)",
        roundCycleDuration = "Round Cycle Duration",
        proBoostMult = "Pro Boost Multiplier",
        liveBannerTextLabel = "Live Studio Banner Text",
        autoCountdownLabel = "Auto Countdown Cycle",
        maintenanceModeLabel = "Maintenance Mode",
        saveLiveSettingsBtn = "Save Live Settings",
        createPromoTitle = "Create Promo Code",
        promoCodeHint = "Code (e.g. NOVAPRO)",
        iqdRewardLabel = "IQD Reward (min 1,000)",
        maxUsesLabel = "Max Uses",
        publishPromoBtn = "Publish Promo Code",
        noPromosYet = "No promo codes created yet. Publish one above (e.g. NOVAPRO).",
        noPlayersYet = "No registered players loaded yet.",
        noWalletQueue = "No deposit or withdrawal requests yet."
    ),
    adminActions = AdminActionsStrings(
        approveBtn = "Approve",
        rejectBtn = "Reject",
        suspendBtn = "Suspend",
        activateBtn = "Activate",
        usedLabel = "Used",
        balShortLabel = "Bal",
        gamesLabel = "Games",
        statusLabel = "Status",
        notePrefix = "Note:",
        activeStatusLabel = "ACTIVE",
        suspendedStatusLabel = "SUSPENDED"
    ),
    adminHub = AdminHubStrings(
        adminTileDeposit = "Deposit",
        adminTileWithdraw = "Withdraw",
        adminTilePayments = "Payment Edit",
        adminTileUsers = "Users",
        adminTileBalance = "Balance",
        adminTileGame = "Game Edit",
        adminTilePromos = "Promo Codes",
        adminTileTelegram = "Telegram Bot",
        adminSubPayments = "Methods & numbers",
        adminSubBalance = "Add / reduce IQD",
        adminSubGame = "Timer, boost & live draw",
        adminSubPromos = "Create & toggle codes",
        adminSubTelegram = "Instant deposit & withdraw alerts",
        pendingWord = "pending",
        accountsWord = "accounts",
        noDepositQueue = "No deposit requests yet.",
        noWithdrawQueue = "No withdrawal requests yet."
    ),
    adminPayments = AdminPaymentsStrings(
        adminPmTitle = "Payment Methods Manager",
        adminPmNewBtn = "New Method",
        adminPmNameLabel = "Method Name (e.g. FIB, ZainCash)",
        adminPmHolderLabel = "Account Holder Name",
        adminPmAccountLabel = "Account / Wallet Number",
        adminPmNotesLabel = "Instructions / Note (Optional)",
        adminPmDepToggle = "Deposit Enabled",
        adminPmWdToggle = "Withdraw Enabled",
        adminPmSaveBtn = "Save Payment Method",
        adminPmEmpty = "No payment methods configured yet.",
        adminBalAddBtn = "+ Add IQD",
        adminBalReduceBtn = "− Reduce IQD",
        adminBalAmountLabel = "Amount (IQD)",
        adminBalNoteLabel = "Reason / Note",
        adminBalLogsTitle = "Recent Balance Adjustments",
        noBalanceLogsYet = "No balance adjustment logs yet."
    ),
    adminTelegram = AdminTelegramStrings(
        adminTgTitle = "Telegram Bot Alerts",
        adminTgCopy = "Every new Deposit or Withdraw request is pushed immediately to your Telegram Bot.",
        adminTgTokenLabel = "Telegram Bot Token",
        adminTgChatLabel = "Admin Chat ID / Channel ID",
        adminTgEnabledLabel = "Enable Instant Telegram Alerts",
        adminTgDepLabel = "Notify on Deposit Requests",
        adminTgWdLabel = "Notify on Withdraw Requests",
        adminTgSaveBtn = "Save Bot Settings",
        adminTgTestBtn = "Send Test Alert"
    ),
    notifications = NotificationStrings(
        adminTileNotify = "Notify / Ad",
        adminSubNotify = "All or custom user",
        adminTileNotifLogs = "Sent Alerts",
        adminSubNotifLogs = "Ads & broadcasts",
        adminNotifPageTitle = "Send Notification / Ad",
        adminNotifPageCopy = "Broadcast an Ad, Promo, or Alert to all users or a specific custom user.",
        adminNotifTargetAll = "All Users",
        adminNotifTargetUser = "Custom User",
        adminNotifSelectUser = "Select Target User",
        adminNotifCategoryLabel = "Type / Category",
        adminNotifBadgeLabel = "Tag / Badge (Optional)",
        adminNotifTitleLabel = "Notification Title",
        adminNotifBodyLabel = "Message / Ad Content",
        adminNotifSendBtn = "Send Notification Now",
        adminNotifLogsEmpty = "No notifications sent yet.",
        notifInboxTitle = "Notifications",
        notifMarkAllRead = "Mark all read",
        notifEmpty = "No notifications yet.",
        notifCatAd = "AD",
        notifCatPromo = "PROMO",
        notifCatAnnouncement = "NEWS",
        notifCatAlert = "ALERT"
    ),
    walletProof = WalletProofStrings(
        walletUploadScreenshotBtn = "+ Upload Screenshot (Optional)",
        walletUploadQrBtn = "+ Upload Screenshot / QR (Optional)",
        walletProofReadyLabel = "Screenshot Ready • Will also send to Telegram",
        walletRemoveProofBtn = "Remove"
    ),
    supportDesk = SupportDeskStrings(
        dashSupportTitle = "Customer Support",
        dashSupportSub = "24/7 Live Admin Support",
        dashSupportCta = "Chat Now",
        adminTileSupportOpen = "Support Live",
        adminTileSupportClosed = "Closed Chats",
        adminSubSupportOpen = "Active threads",
        adminSubSupportClosed = "Archive",
        adminSupportTitle = "Support Desk",
        supportTabOpen = "Open Chats",
        supportTabClosed = "Closed Chats",
        supportEndChatBtn = "End Chat",
        supportNoOpenChats = "No open support conversations.",
        supportNoClosedChats = "No closed support conversations yet.",
        supportSelectChatHint = "Select a user conversation to view messages and reply.",
        supportAdminReplyPlaceholder = "Write reply to player..."
    ),
    supportChat = SupportChatStrings(
        supportModalTitle = "Live Support",
        supportLiveAgentBtn = "Live Support",
        supportModeAi = "LIVE SUPPORT",
        supportModeLive = "LIVE SUPPORT",
        supportStatusOpen = "OPEN",
        supportStatusClosed = "CLOSED",
        supportInputPlaceholder = "Write a message to live admin support...",
        supportSendBtn = "Send",
        supportAiTyping = "",
        supportLiveConnectedMsg = "You are connected with Live Admin Support. Please send your message.",
        supportChatClosedMsg = "This support chat has been ended by support. Send a message anytime to reopen.",
        supportUserClosedMsg = "This support chat has been ended. Send a message anytime to reopen.",
        supportSenderSupport = "Support",
        supportSenderAi = "Support",
        supportEmptyMessages = "Send a message to connect directly with our Live Admin Support team."
    ),
    proFeatures = ProFeaturesStrings(
        dashPastSetsTitle = "View Past Sets",
        dashPastSetsSub = "Past tickets & results",
        dashTransactionsTitle = "Transactions",
        dashTransactionsSub = "Deposits, withdraws, bonuses & adjustments",
        pastSetsFilterPending = "Pending",
        pastSetsEmpty = "No past sets in this filter yet.",
        txFilterAll = "All",
        txFilterDeposit = "Deposits",
        txFilterWithdraw = "Withdraws",
        txFilterBonus = "Bonuses",
        txFilterAdmin = "Admin",
        txEmpty = "No transactions yet.",
        normalAdminBadge = "NORMAL ADMIN",
        adminTileNormalAdmins = "Normal Admins",
        adminSubNormalAdmins = "Limits, search & access",
        normalAdminLimitLabel = "Remaining Credit Limit",
        normalAdminUsersLabel = "My Users",
        normalAdminLimitHint = "Adding money deducts from your limit; deducting refunds it back.",
        searchNormalAdminsHint = "Search normal admins...",
        noNormalAdminsYet = "No normal admins found. Promote or add one from web Admin Pro.",
        addLimitBtn = "+ Add Limit",
        reduceLimitBtn = "− Reduce Limit",
        setLimitBtn = "Set Exact",
        enableBtn = "Enable",
        disableBtn = "Disable",
        removeBtn = "Remove"
    )
)

private fun soraniStrings(): NovaStrings = NovaStrings(
    auth = AuthStrings(
        headline = "کینۆی ڕاستەوخۆ.\nهەر ٣ خولەک جارێک.",
        subtitle = "ژمارەکانت هەڵبژێرە و یاری ڕاکێشانی ڕاستەوخۆی دینار بکە.",
        continueWithGoogle = "بەردەوامبە لەگەڵ گووگڵ",
        signingIn = "چوونەژوورەوە...",
        newHereBonus = "نوێیت؟ هەژمار دروست بکە یان پرۆمۆ کۆد بەکاربهێنە",
        footerAgePrefix = "١٨+ · بەرپرسانە یاری بکە · ",
        terms = "مەرجەکان",
        privacy = "نهێنی",
        darkLabel = "تاریک",
        lightLabel = "ڕووناک",
        bonusTitle = "دروستکردنی هەژمار",
        bonusCopy = "هەژمارە نوێیەکان بە 0 دینار دەستپێدەکەن. دەتوانیت نازناو یان پرۆمۆ کۆد بنووسیت.",
        nicknameOptional = "نازناو (گەر هەبیت)",
        promoOptional = "کۆدی پرۆمۆ (گەر هەبیت)",
        cancel = "پاشگەزبوونەوە",
        termsTitle = "مەرج و ڕێساکان",
        privacyTitle = "سیاسەتی نهێنی",
        termsAgeRule = "تەنها ١٨+: بەکارهێنانی NovaKeno بە تەواوی قەدەغەیە بۆ کەسانی خوار تەمەنی ١٨ ساڵ.",
        termsPlayRule = "یاری ڕاستەقینەی کینۆ: یاریزانان بە دیناری عێراقی (١,٠٠٠ تا ٢٥٠,٠٠٠ دینار) گرەو دەکەن لە گەڕە ٣ خولەکییە هاوکاتەکاندا. بەرپرسانە یاری بکە.",
        privacyIdentityRule = "چوونەژوورەوەی گووگڵ: NovaKeno تەنها لە ڕێگەی ناسنامەی گووگڵ و Firebase Authentication کاردەکات و هیچ وشەی نهێنییەک هەڵناگرێت.",
        privacySyncRule = "پرۆفایل، باڵانسی دینار و تۆماری بلیتەکانت لە Cloud Firestore پارێزراون و لە نێوان ئەندرۆید و وێبدا هاوکات دەکرێن. خوار ١٨ ساڵ قەدەغەیە.",
        allRightsReserved = "© ٢٠٢٦ NovaKeno. هەموو مافەکان پارێزراون.",
        done = "تەواو",
        signInCancelled = "چوونەژوورەوە هەڵوەشایەوە. هەژمارێک هەڵبژێرە بۆ بەردەوامبوون."
    ),
    dashboard = DashboardStrings(
        navArena = "کینۆی ڕاستەوخۆ",
        navDashboard = "داشبۆرد",
        navAdmin = "ئەدمین پرۆ",
        dashOverview = "گشتی",
        dashDeposit = "پارەدانان",
        dashWithdraw = "ڕاکێشان",
        dashPrefsTitle = "زمان و ڕووکار",
        dashRedeemPromo = "کۆدی پرۆمۆ",
        dashSignOut = "چوونەدەرەوە",
        dashBalance = "باڵانسی دینار",
        dashWinRate = "ڕێژەی بردنەوە",
        dashBestMult = "باشترین زێدەبوون",
        dashNet = "قازانج / زیان",
        dashWalletHistoryTitle = "دوایین پارەدانان و ڕاکێشان",
        dashLedgerTitle = "تۆماری بلیتەکان"
    ),
    wallet = WalletStrings(
        depositTitle = "پارەدانان (دینار)",
        depositCopy = "ڕێگای پارەدان هەڵبژێرە، بڕی دینار بنووسە (٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار) و زانیاریەکان بنێرە.",
        depositBalLabel = "باڵانسی ئێستا",
        depositAmtLabel = "بڕ (دینار)",
        depositAcctLabel = "ژمارەی مۆبایل / جزدانەکەت",
        depositNoteLabel = "کۆدی حەواڵە / تێبینی (گەر هەبیت)",
        depositSubmitBtn = "ناردنی داواکاری پارەدانان",
        depositHistoryTitle = "مێژووی پارەدانان",
        withdrawTitle = "ڕاکێشانی پارە (دینار)",
        withdrawCopy = "داوای ڕاکێشانی خێرای دینار بکە بۆ جزدانەکەت (کەمترین ٥,٠٠٠ دینار). بڕەکە تا پەسەندکردن هەڵدەگیرێت.",
        withdrawBalLabel = "بەردەست بۆ ڕاکێشان",
        withdrawAmtLabel = "بڕی ڕاکێشان (دینار)",
        withdrawAcctLabel = "ژمارەی مۆبایل / جزدانی وەرگر",
        withdrawNoteLabel = "تێبینی (گەر هەبیت)",
        withdrawSubmitBtn = "ناردنی داواکاری ڕاکێشان",
        withdrawHistoryTitle = "مێژووی ڕاکێشان",
        backLabel = "گەڕانەوە"
    ),
    arenaStudio = ArenaStudioStrings(
        liveSyncBadge = "لایف ٣ خولەک",
        liveNowBadge = "لایف ئێستا",
        balanceLabel = "باڵانس:",
        promoChip = "پرۆمۆ",
        zoomCamLabel = "زووم کام",
        liveDrawShort = "ڕاکێشانی لایف",
        placeBetsShort = "گرەو بکە",
        placeYourBets = "گرەوەکانت دابنێ",
        drawingInProgress = "ڕاکێشان بەردەوامە",
        currentLiveDrawTitle = "ڕاکێشانی ڕاستەوخۆی ئێستا",
        lastGameResultTitle = "ئەنجامی گەڕی پێشوو",
        totalLabel = "کۆی گشتی",
        lastGameWinningsTitle = "بردنەوەکانی گەڕی پێشوو",
        top3Label = "باشترین ٣",
        noWinsYet = "هێشتا هیچ بردنەوەیەک تۆمار نەکراوە. سێتێک دابنێ بۆ بردنەوەی دینار!",
        myActiveSets = "سێتە چالاکەکانم",
        autoSortedByLuck = "ڕیزکراو بەپێی چانس",
        showAllSets = "پیشاندانی هەمووی",
        hideSets = "شاردنەوە",
        winLabel = "بردنەوە",
        hitsLabel = "لێکچوو"
    ),
    arenaControls = ArenaControlsStrings(
        selectNumbersTitle = "ژمارەکان هەڵبژێرە",
        slipLabel = "بلیت",
        betTypeSystem = "گرەوی سیستەم",
        betTypeAllIn = "هەمووی دەربچێت",
        betTypeNoneIn = "هیچیان دەرنەچێت",
        quickRandom = "هەڕەمەکی",
        quickCount = "ژمارە",
        numbersUnit = "ژمارە",
        quickPerimeter = "چوارچێوە",
        quickCenter = "ناوەڕاست",
        clearBtn = "سڕینەوە",
        confirmBtn = "دڵنیاکردنەوە",
        betBtn = "گرەو",
        tabTable = "خشتە",
        tabOdds = "ئەگەرەکان",
        tabStats = "ئامار",
        oddsTableTitle = "خشتەی زێدەبوونی سیستەم",
        ballsCol = "تۆپەکان",
        allDrawnCol = "هەموو دەردەچن",
        noneDrawnCol = "هیچ دەرناچێت",
        topHotNumbers = "زۆرترین ژمارە گەرمەکان",
        statsEmptyHint = "یاری بکە یان چاوەڕوانی ١+ گەڕ بکە بۆ بینینی ئامار."
    ),
    arenaFeed = ArenaFeedStrings(
        tabBetHistory = "مێژووی گرەو",
        tabLastResults = "دوا ئەنجامەکان",
        tabLastWins = "دوا بردنەوەکان",
        noBetsYet = "هێشتا گرەو نەکراوە. ژمارە هەڵبژێرە و دڵنیاکردنەوە دابگرە (کەمترین ١,٠٠٠ دینار).",
        anyOfPrefix = "هەرکام لە",
        selectedWord = "هەڵبژێردراو",
        pendingDraw = "چاوەڕوانی ڕاکێشان",
        payoutLabel = "قازانج",
        waitingRounds = "چاوەڕوانی تەواوبوونی گەڕە ڕاستەوخۆکان.",
        liveWord = "لایف"
    ),
    betSlip = BetSlipStrings(
        betSlipTitle = "بلیتەکان",
        setsWord = "سێت",
        addSelectionBtn = "+ هەڵبژاردنی تر زیاد بکە (کڕینی سێتی تر)",
        acceptedOnRound = "وەرگیراوە لە گەڕی",
        maxShort = "زۆرترین",
        oneClickBet = "گرەوی یەک کرتە",
        stakeRangeHint = "(١,٠٠٠ – ٢٥٠,٠٠٠ دینار)",
        totalStakeLabel = "کۆی گرەو",
        maxWinLabel = "زۆرترین بردنەوە",
        placingBet = "دەنێردرێت...",
        placeBetBtn = "گرەو بکە",
        promoRedeemTitle = "کۆدی پرۆمۆ بەکاربهێنە",
        promoRedeemCopy = "کۆدی پرۆمۆی NovaKeno بنووسە بۆ وەرگرتنی بۆنەسی دینار.",
        promoCodeLabel = "کۆدی پرۆمۆ",
        checkingLabel = "دەپشکنرێت...",
        redeemBtn = "بەکارهێنان",
        closeBtn = "داخستن"
    ),
    dashboardStats = DashboardStatsStrings(
        proPlayerBadge = "یاریزانی پرۆ",
        adminProBadge = "ئەدمین پرۆ",
        loadingDashboard = "داشبۆرد بار دەکرێت...",
        filterAll = "هەموو",
        filterWins = "بردنەوەکان",
        filterMisses = "نەبردووەکان",
        sessionPerformance = "ئاستی دانیشتن",
        recentTrajectoryPrefix = "دوا",
        recentTrajectorySuffix = "گەڕ ڕێڕەوی قازانج",
        liveSyncLabel = "هاوکاتی لایف",
        profitChartEmpty = "٢+ گەڕ یاری بکە بۆ کردنەوەی هێڵی قازانج",
        noTicketsInFilter = "هیچ بلیتێک لەم بەشەدا نییە. گەڕێک لە کینۆی ڕاستەوخۆ یاری بکە!",
        noWalletHistory = "هێشتا هیچ داواکاری پارەدانان یان ڕاکێشان نییە.",
        noDepositHistory = "هێشتا داواکاری پارەدانان نییە.",
        noWithdrawHistory = "هێشتا داواکاری ڕاکێشان نییە.",
        editNameTitle = "دەستکاریکردنی ناوی یاریزان",
        displayNameLabel = "ناوی پیشاندان",
        savingLabel = "پاشەکەوت دەکرێت...",
        saveLabel = "پاشەکەوت"
    ),
    walletValidation = WalletValidationStrings(
        statusPending = "چاوەڕوان",
        statusApproved = "پەسەندکراو",
        statusRejected = "ڕەتکراوە",
        typeDeposit = "پارەدانان",
        typeWithdraw = "ڕاکێشان",
        validationWalletRange = "بڕ دەبێت لە نێوان ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بێت.",
        validationDepositRange = "بڕ دەبێت لە نێوان ٢,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بێت.",
        validationWithdrawRange = "بڕ دەبێت لە نێوان ١٠,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بێت.",
        depositChooseMethod = "ڕێگای پارەدان هەڵبژێرە",
        withdrawChooseMethod = "ڕێگای وەرگرتن هەڵبژێرە",
        validationWithdrawInsufficient = "باڵانست بەش ناکات (بەردەست:",
        validationWalletAccount = "ژمارەی مۆبایل یان جزدانێکی دروست بنووسە (کەمترین ٤ پیت/ژمارە)."
    ),
    adminStudio = AdminStudioStrings(
        adminTitle = "فەرماندەیی ئەدمین پرۆ",
        adminSubtitle = "بزوێنەری لایف • کۆدی پرۆمۆ • ئابووری یاریزان",
        adminRestrictedTitle = "دەسەڵاتی ئەدمین پرۆ سنووردارە",
        adminRestrictedCopy = "ئەم پەنێڵە بە یاساکانی Firestore پارێزراوە و تەنها بۆ بەڕێوەبەرانی پەسەندکراوە.",
        adminTabStudio = "ستۆدیۆ",
        adminTabPromos = "پرۆمۆ",
        adminTabWallet = "جزدان",
        adminTabPlayers = "یاریزانان",
        triggerLiveDrawBtn = "دەستپێکردنی ڕاکێشانی خێرا (٢٠ تۆپ)",
        roundCycleDuration = "ماوەی گەڕ",
        proBoostMult = "زێدەبوونی پرۆ",
        liveBannerTextLabel = "دەقی پانێڵی لایف ستۆدیۆ",
        autoCountdownLabel = "سووڕی خۆکاری کاتژمێر",
        maintenanceModeLabel = "دۆخی چاککردنەوە",
        saveLiveSettingsBtn = "پاشەکەوتکردنی ڕێکخستنەکان",
        createPromoTitle = "دروستکردنی کۆدی پرۆمۆ",
        promoCodeHint = "کۆد (نموونە NOVAPRO)",
        iqdRewardLabel = "خەڵاتی دینار (کەمترین ١,٠٠٠)",
        maxUsesLabel = "زۆرترین بەکارهێنان",
        publishPromoBtn = "بڵاوکردنەوەی کۆدی پرۆمۆ",
        noPromosYet = "هێشتا هیچ کۆدێکی پرۆمۆ نییە.",
        noPlayersYet = "هێشتا هیچ یاریزانێک تۆمار نەکراوە.",
        noWalletQueue = "هیچ داواکاری پارەدانان یان ڕاکێشان نییە."
    ),
    adminActions = AdminActionsStrings(
        approveBtn = "پەسەندکردن",
        rejectBtn = "ڕەتکردنەوە",
        suspendBtn = "ڕاگرتن",
        activateBtn = "چالاککردن",
        usedLabel = "بەکارهاتووە",
        balShortLabel = "باڵانس",
        gamesLabel = "یاری",
        statusLabel = "بار",
        notePrefix = "تێبینی:",
        activeStatusLabel = "چالاک",
        suspendedStatusLabel = "ڕاگیراو"
    ),
    adminHub = AdminHubStrings(
        adminTileDeposit = "پارەدانان",
        adminTileWithdraw = "ڕاکێشان",
        adminTilePayments = "دەستکاری پەیمێنت",
        adminTileUsers = "بەکارهێنەران",
        adminTileBalance = "باڵانس",
        adminTileGame = "دەستکاری یاری",
        adminTilePromos = "کۆدی پرۆمۆ",
        adminTileTelegram = "بۆتی تێلێگرام",
        adminSubPayments = "ڕێگاکان و ژمارەکان",
        adminSubBalance = "زێدە و کێمکردنی دینار",
        adminSubGame = "کات و زێدەبوون و لایڤ",
        adminSubPromos = "دروستکردن و ڕاگرتن",
        adminSubTelegram = "ئاگادارکردنەوەی خێرای پارەدانان و ڕاکێشان",
        pendingWord = "چاوەڕوان",
        accountsWord = "هەژمار",
        noDepositQueue = "هێشتا هیچ داواکاری پارەدانان نییە.",
        noWithdrawQueue = "هێشتا هیچ داواکاری ڕاکێشان نییە."
    ),
    adminPayments = AdminPaymentsStrings(
        adminPmTitle = "بەڕێوەبردنی ڕێگاکانی پارەدان",
        adminPmNewBtn = "ڕێگای نوێ",
        adminPmNameLabel = "ناوی پەیمێنت (FIB, ZainCash)",
        adminPmHolderLabel = "ناوی خاوەن هەژمار",
        adminPmAccountLabel = "ژمارەی هەژمار / جزدان",
        adminPmNotesLabel = "تێبینی / ڕێنمایی (گەر هەبیت)",
        adminPmDepToggle = "پارەدانان چالاکە",
        adminPmWdToggle = "ڕاکێشان چالاکە",
        adminPmSaveBtn = "پاشەکەوتکردنی پەیمێنت",
        adminPmEmpty = "هێشتا هیچ ڕێگایەکی پارەدان زیاد نەکراوە.",
        adminBalAddBtn = "+ زێدەکردن",
        adminBalReduceBtn = "− کەمکردن",
        adminBalAmountLabel = "بڕ (دینار)",
        adminBalNoteLabel = "هۆکار / تێبینی",
        adminBalLogsTitle = "تۆماری گۆڕانکارییەکانی باڵانس",
        noBalanceLogsYet = "هێشتا هیچ گۆڕانکاری باڵانس تۆمار نەکراوە."
    ),
    adminTelegram = AdminTelegramStrings(
        adminTgTitle = "ئاگادارکردنەوەی بۆتی تێلێگرام",
        adminTgCopy = "هەر کاتێک داواکاری پارەدانان یان ڕاکێشان بێت، راستەوخۆ بۆ بۆتی تێلێگرامت دەنێردرێت.",
        adminTgTokenLabel = "تۆکنی بۆتی تێلێگرام (Bot Token)",
        adminTgChatLabel = "ئایدی چاتی ئەدمین (Chat ID)",
        adminTgEnabledLabel = "چالاککردنی ناردنی تێلێگرام",
        adminTgDepLabel = "ئاگادارکردنەوە لە پارەدانان",
        adminTgWdLabel = "ئاگادارکردنەوە لە ڕاکێشان",
        adminTgSaveBtn = "پاشەکەوتکردنی بۆت",
        adminTgTestBtn = "ناردنی تاقیکردنەوە"
    ),
    notifications = NotificationStrings(
        adminTileNotify = "ئاگاداری / ڕیکلام",
        adminSubNotify = "هەموو یان کەسێک",
        adminTileNotifLogs = "مێژووی نێردراو",
        adminSubNotifLogs = "ڕیکلام و پەیامەکان",
        adminNotifPageTitle = "ناردنی ئاگاداری / ڕیکلام",
        adminNotifPageCopy = "ڕیکلام، پرۆمۆ یان ئاگاداری بنێرە بۆ هەموو یاریزانەکان یان بەکارهێنەرێکی دیاریکراو.",
        adminNotifTargetAll = "هەموو یاریزانەکان",
        adminNotifTargetUser = "بەکارهێنەری دیاریکراو",
        adminNotifSelectUser = "بەکارهێنەر هەڵبژێرە",
        adminNotifCategoryLabel = "جۆر / پۆلێن",
        adminNotifBadgeLabel = "تاگ / نیشانە (گەر هەبیت)",
        adminNotifTitleLabel = "سەردێڕی ئاگاداری",
        adminNotifBodyLabel = "ناوەڕۆکی پەیام / ڕیکلام",
        adminNotifSendBtn = "ناردنی ئاگاداری ئێستا",
        adminNotifLogsEmpty = "هێشتا هیچ ئاگادارکردنەوەیەک نەنێردراوە.",
        notifInboxTitle = "ئاگادارکردنەوەکان",
        notifMarkAllRead = "هەمووی خوێندرایەوە",
        notifEmpty = "هێشتا هیچ ئاگادارکردنەوەیەک نییە.",
        notifCatAd = "ڕیکلام",
        notifCatPromo = "پرۆمۆ",
        notifCatAnnouncement = "ئاگاداری",
        notifCatAlert = "گرنگ"
    ),
    walletProof = WalletProofStrings(
        walletUploadScreenshotBtn = "+ بارکردنی وێنەی پسووڵە (گەر هەبیت)",
        walletUploadQrBtn = "+ بارکردنی وێنە / QR (گەر هەبیت)",
        walletProofReadyLabel = "وێنە ئامادەیە • بۆ تێلێگرامیش دەنێردرێت",
        walletRemoveProofBtn = "لابردن"
    ),
    supportDesk = SupportDeskStrings(
        dashSupportTitle = "پشتگیری بەکارهێنەران",
        dashSupportSub = "پشتگیری ڕاستەوخۆی ئەدمین ٢٤/٧",
        dashSupportCta = "گفتوگۆ بکە",
        adminTileSupportOpen = "پشتگیری ڕاستەوخۆ",
        adminTileSupportClosed = "چاتە داخراوەکان",
        adminSubSupportOpen = "چاتە چالاکەکان",
        adminSubSupportClosed = "ئەرشیف",
        adminSupportTitle = "ناوەندی پشتگیری",
        supportTabOpen = "چاتە کراوەکان",
        supportTabClosed = "چاتە داخراوەکان",
        supportEndChatBtn = "کۆتایی هێنان",
        supportNoOpenChats = "هیچ چاتێکی کراوە نییە.",
        supportNoClosedChats = "هیچ چاتێکی داخراو نییە.",
        supportSelectChatHint = "گفتوگۆی بەکارهێنەرێک هەڵبژێرە بۆ بینین و وەڵامدانەوە.",
        supportAdminReplyPlaceholder = "وەڵام بۆ یاریزان بنووسە..."
    ),
    supportChat = SupportChatStrings(
        supportModalTitle = "پشتگیری ڕاستەوخۆ",
        supportLiveAgentBtn = "پشتگیری ڕاستەوخۆ",
        supportModeAi = "پشتگیری ڕاستەوخۆ",
        supportModeLive = "پشتگیری ڕاستەوخۆ",
        supportStatusOpen = "کراوە",
        supportStatusClosed = "داخراو",
        supportInputPlaceholder = "پەیامێک بۆ ئەدمینی ڕاستەوخۆ بنووسە...",
        supportSendBtn = "ناردن",
        supportAiTyping = "",
        supportLiveConnectedMsg = "پەیوەندیت بە پشتگیری ڕاستەوخۆی ئەدمینەوە هەیە. تکایە پەیامەکەت بنووسە.",
        supportChatClosedMsg = "ئەم چاتە لەلایەن تیمی پشتگیرییەوە داخرا. هەر کاتێک نامە بنێریت دووبارە دەکرێتەوە.",
        supportUserClosedMsg = "ئەم چاتە کۆتایی هات. هەر کاتێک نامە بنێریت دووبارە دەکرێتەوە.",
        supportSenderSupport = "سەپۆرت",
        supportSenderAi = "سەپۆرت",
        supportEmptyMessages = "پەیامێک بنووسە بۆ قسەکردن بە ڕاستەوخۆ لەگەڵ تیمی پشتگیری ئەدمین."
    ),
    proFeatures = ProFeaturesStrings(
        dashPastSetsTitle = "سێتەکانی پێشتر ببینە",
        dashPastSetsSub = "هەموو بلیت و ئەنجامەکانی پێشتر",
        dashTransactionsTitle = "مامەڵەکان",
        dashTransactionsSub = "پارەدانان، ڕاکێشان، بۆنوس و گۆڕانکاری",
        pastSetsFilterPending = "چاوەڕوانکراو",
        pastSetsEmpty = "هیچ سێتێکی پێشتر لەم فلتەرەدا نییە.",
        txFilterAll = "هەموو",
        txFilterDeposit = "پارەدانان",
        txFilterWithdraw = "ڕاکێشان",
        txFilterBonus = "بۆنوس",
        txFilterAdmin = "ئەدمین",
        txEmpty = "هیچ مامەڵەیەک نییە.",
        normalAdminBadge = "ئەدمینی ئاسایی",
        adminTileNormalAdmins = "ئەدمینە ئاساییەکان",
        adminSubNormalAdmins = "سنووری باڵانس و گەڕان",
        normalAdminLimitLabel = "سنووری باڵانسی ماوە",
        normalAdminUsersLabel = "بەکارهێنەرەکانم",
        normalAdminLimitHint = "زیادکردنی باڵانس لە سنوورەکەت کەم دەکات و کەمکردنەوە دەیگەڕێنێتەوە.",
        searchNormalAdminsHint = "گەڕان بۆ ئەدمینی ئاسایی...",
        noNormalAdminsYet = "هیچ ئەدمینێکی ئاسایی نەدۆزرایەوە.",
        addLimitBtn = "+ زیادکردنی سنوور",
        reduceLimitBtn = "− کەمکردنەوەی سنوور",
        setLimitBtn = "دیاریکردنی تەواو",
        enableBtn = "چالاککردن",
        disableBtn = "ڕاگرتن",
        removeBtn = "لابردن"
    )
)

private fun badiniStrings(): NovaStrings = NovaStrings(
    auth = AuthStrings(
        headline = "کێنۆیا لایڤ،\nهەر ٣ خولەکان جارەکێ!",
        subtitle = "ژمارێن خۆ هەلبژێرە و ئەنجامێ یاریێ ب شێوەیێ ڕاستەوخۆ ببینە.",
        continueWithGoogle = "دگەل گۆگڵ بەردەوام بە",
        signingIn = "چوونا ژوور...",
        newHereBonus = "دروستکرنا هەژمارێ",
        footerAgePrefix = "١٨+ · بەرپرسانە یاریێ بکە · ",
        terms = "مەرج",
        privacy = "نهێنی",
        darkLabel = "تاری",
        lightLabel = "ڕوناهی",
        bonusTitle = "دروستکرنا هەژمارێ",
        bonusCopy = "هەژمارێن نوی ب 0 دیناران دەستپێدکەن. دشێی ناسناڤ یان پرۆمۆ کۆد بنڤیسی.",
        nicknameOptional = "نازناڤ (گەر هەبیت)",
        promoOptional = "کۆدێ پرۆمۆ (گەر هەبیت)",
        cancel = "لادان",
        termsTitle = "مەرج و یاسا",
        privacyTitle = "پاراستنا نهێنیان",
        termsAgeRule = "بتنێ ١٨+: بکارئینانا NovaKeno بۆ کەسێن ژ ١٨ سالیێ کێمتر ب تەمامی قەدەغەیە.",
        termsPlayRule = "یاریا کینۆیا دروست: یاریزان ب دینارێ عێراقی (١,٠٠٠ هەتا ٢٥٠,٠٠٠ دینار) یاریێ دکەن د گەڕێن ٣ خولەکی یێن لایڤ دا. بەرپرسانە یاری بکە.",
        privacyIdentityRule = "چوونا ژوور یا گۆگڵ: NovaKeno ب تنێ ب ڕێکا گۆگڵ و Firebase Authentication تە داخل دکەت بێی هەلگرتنا پەیڤا نهێنی.",
        privacySyncRule = "پرۆفایل، پارێ دیناری و تۆمارا سێتێن تە د Cloud Firestore دا ب ئارامی دهێنە پاراستن ل سەر ئەندرۆید و وێبسایتی. ژ ١٨ سالیێ کێمتر قەدەغەیە.",
        allRightsReserved = "© ٢٠٢٦ NovaKeno. هەمی ماف پاراستینە.",
        done = "باشە",
        signInCancelled = "چوونا ژوور هاتە ڕاوەستاندن. هەژمارەکی هەلبژێرە دا بەردەوام بی."
    ),
    dashboard = DashboardStrings(
        navArena = "کینۆیا لایڤ",
        navDashboard = "داشبۆرد",
        navAdmin = "ئەدمین پرۆ",
        dashOverview = "گشتی",
        dashDeposit = "پارەدانان",
        dashWithdraw = "ڕاکێشان",
        dashPrefsTitle = "زمان و ڕووکار",
        dashRedeemPromo = "کۆدێ پرۆمۆ",
        dashSignOut = "دەرکەتن",
        dashBalance = "باڵانسێ دینار",
        dashWinRate = "ڕێژا بردنێ",
        dashBestMult = "باشترین زێدەبوون",
        dashNet = "قازانج / زیان",
        dashWalletHistoryTitle = "دوایین پارەدانان و ڕاکێشان",
        dashLedgerTitle = "تۆمارا سێتێن من"
    ),
    wallet = WalletStrings(
        depositTitle = "پارەدانان (دینار)",
        depositCopy = "ڕێکا پارەدانێ هەلبژێرە، بڕێ دینار بنڤیسە (٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار) و زانیاریان بنێرە.",
        depositBalLabel = "باڵانسێ نوکە",
        depositAmtLabel = "بڕ (دینار)",
        depositAcctLabel = "ژمارا مۆبایل / جزدانێ تە",
        depositNoteLabel = "کۆدێ حەواڵێ (گەر هەبیت)",
        depositSubmitBtn = "ناردنا داخوازا پارەدانانێ",
        depositHistoryTitle = "تۆمارا پارەدانانێ",
        withdrawTitle = "ڕاکێشانا پارەی (دینار)",
        withdrawCopy = "داخوازا ڕاکێشانا بلەز یا دیناری بکە بۆ جزدانێ خو (کێمترین ٥,٠٠٠ دینار).",
        withdrawBalLabel = "بەردەست بۆ ڕاکێشانێ",
        withdrawAmtLabel = "بڕێ ڕاکێشانێ (دینار)",
        withdrawAcctLabel = "ژمارا مۆبایل / جزدانێ وەرگری",
        withdrawNoteLabel = "تێبینی (گەر هەبیت)",
        withdrawSubmitBtn = "ناردنا داخوازا ڕاکێشانێ",
        withdrawHistoryTitle = "تۆمارا ڕاکێشانێ",
        backLabel = "زڤڕین"
    ),
    arenaStudio = ArenaStudioStrings(
        liveSyncBadge = "لایف ٣ خولەک",
        liveNowBadge = "لایف نوکە",
        balanceLabel = "باڵانس:",
        promoChip = "پرۆمۆ",
        zoomCamLabel = "زووم کام",
        liveDrawShort = "ڕاکێشانا لایڤ",
        placeBetsShort = "یاریا خو بکە",
        placeYourBets = "سێتێن خو بدانە",
        drawingInProgress = "ڕاکێشان یا بەردەوامە",
        currentLiveDrawTitle = "ڕاکێشانا لایڤ یا نوکە",
        lastGameResultTitle = "ئەنجامێ گەڕا بوری",
        totalLabel = "کۆم",
        lastGameWinningsTitle = "بردنەوێن گەڕا بوری",
        top3Label = "سێ یێن ئێکێ",
        noWinsYet = "هێشتا چ بردنەوە نینن. سێتەکی بدانە دا دیناری ببی!",
        myActiveSets = "سێتێن من یێن ئەکتیڤ",
        autoSortedByLuck = "ڕێزکری ب شانسی",
        showAllSets = "هەمیان نیشان بدە",
        hideSets = "ڤەشارتن",
        winLabel = "بردن",
        hitsLabel = "لێکچوو"
    ),
    arenaControls = ArenaControlsStrings(
        selectNumbersTitle = "ژماران هەلبژێرە",
        slipLabel = "سڵیپ",
        betTypeSystem = "سیستەم بێت",
        betTypeAllIn = "هەمی دەرکەڤن",
        betTypeNoneIn = "چ ژمارە دەرنەکەڤن",
        quickRandom = "هەڕەمەکی",
        quickCount = "هەژمار",
        numbersUnit = "ژمارە",
        quickPerimeter = "دەوروبەر",
        quickCenter = "ناڤەڕاست",
        clearBtn = "پاقژکرن",
        confirmBtn = "دڵنیاکرن",
        betBtn = "بەت",
        tabTable = "خشتە",
        tabOdds = "قازانج",
        tabStats = "ئامار",
        oddsTableTitle = "خشتا زێدەبوونا سیستەمی",
        ballsCol = "تۆپ",
        allDrawnCol = "هەمی دەرکەڤن",
        noneDrawnCol = "چ دەرنەکەڤن",
        topHotNumbers = "ژمارێن گەرم (گەڕێن لایڤ)",
        statsEmptyHint = "یاریێ بکە یان چاڤەڕێی ١+ گەڕێ بە بۆ بینینا ئاماران."
    ),
    arenaFeed = ArenaFeedStrings(
        tabBetHistory = "تۆمارا سێتان",
        tabLastResults = "ئەنجامێن بوری",
        tabLastWins = "بردنەوێن بوری",
        noBetsYet = "هێشتا چ سێت نەهاتینە دانان. ژماران هەلبژێرە و دڵنیاکرن لێبدە (کێمترین ١,٠٠٠ دینار).",
        anyOfPrefix = "هەر ئێک ژ",
        selectedWord = "هەلبژارتی",
        pendingDraw = "چاڤەڕێی ڕاکێشانێ",
        payoutLabel = "قازانج",
        waitingRounds = "چاڤەڕێی تەمامبوونا گەڕێن لایڤ.",
        liveWord = "لایف"
    ),
    betSlip = BetSlipStrings(
        betSlipTitle = "سڵیپا بەتێ",
        setsWord = "سێت",
        addSelectionBtn = "+ هەلبژارتنەکا دی زێدە بکە (سێتەکا دی بکرە)",
        acceptedOnRound = "هاتە وەرگرتن د گەڕا",
        maxShort = "پترین",
        oneClickBet = "بەتا ب ئێک کلیک",
        stakeRangeHint = "(١,٠٠٠ – ٢٥٠,٠٠٠ دینار)",
        totalStakeLabel = "کۆمێ بەتێ",
        maxWinLabel = "پترین بردنەوە",
        placingBet = "دهێتە ناردن...",
        placeBetBtn = "بەت بدانە",
        promoRedeemTitle = "کۆدێ پرۆمۆ بکاربینە",
        promoRedeemCopy = "کۆدێ پرۆمۆ یێ NovaKeno بنڤیسە دا دیاریا دیناری وەربگری.",
        promoCodeLabel = "کۆدێ پرۆمۆ",
        checkingLabel = "دهێتە پشکنین...",
        redeemBtn = "بکارئینان",
        closeBtn = "گرتن"
    ),
    dashboardStats = DashboardStatsStrings(
        proPlayerBadge = "یاریزانێ پرۆ",
        adminProBadge = "ئەدمین پرۆ",
        loadingDashboard = "داشبۆرد دهێتە بارکرن...",
        filterAll = "هەمی",
        filterWins = "بردنەوە",
        filterMisses = "خوسارەت",
        sessionPerformance = "کارکردنا یاریێ",
        recentTrajectoryPrefix = "دوا",
        recentTrajectorySuffix = "گەڕان رێڕەوێ قازانجی",
        liveSyncLabel = "لایف ساینک",
        profitChartEmpty = "٢+ گەڕان یاری بکە دا گرافێ قازانجی ڤەبیت",
        noTicketsInFilter = "چ سێت د ڤی بەشی دا نینن. گەڕەکێ د کینۆیا لایڤ دا یاری بکە!",
        noWalletHistory = "هێشتا چ داخوازێن پارەدانان یان ڕاکێشانێ نینن.",
        noDepositHistory = "هێشتا چ داخوازێن پارەدانانێ نینن.",
        noWithdrawHistory = "هێشتا چ داخوازێن ڕاکێشانێ نینن.",
        editNameTitle = "گوهرینا ناڤێ یاریزانی",
        displayNameLabel = "ناڤێ دیارکری",
        savingLabel = "دهێتە تۆمارکرن...",
        saveLabel = "تۆمارکرن"
    ),
    walletValidation = WalletValidationStrings(
        statusPending = "چاڤەڕێ",
        statusApproved = "پەسەندکری",
        statusRejected = "ڕەتکری",
        typeDeposit = "پارەدانان",
        typeWithdraw = "ڕاکێشان",
        validationWalletRange = "بڕ پێدڤیە د ناڤبەرا ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.",
        validationDepositRange = "بڕ پێدڤیە د ناڤبەرا ٢,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.",
        validationWithdrawRange = "بڕ پێدڤیە د ناڤبەرا ١٠,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.",
        depositChooseMethod = "ڕێکا پارەدانێ هەلبژێرە",
        withdrawChooseMethod = "ڕێکا وەرگرتنێ هەلبژێرە",
        validationWithdrawInsufficient = "باڵانسێ تە بەس نینە (بەردەست:",
        validationWalletAccount = "ژمارا مۆبایل یان جزدانەکێ دروست بنڤیسە (کێمترین ٤ پیت/ژمارە)."
    ),
    adminStudio = AdminStudioStrings(
        adminTitle = "فەرمانا ئەدمین پرۆ",
        adminSubtitle = "مەکینا لایف • کۆدێن پرۆمۆ • ئابووریا یاریزانان",
        adminRestrictedTitle = "دەستەلاتا ئەدمین پرۆ سنووردارە",
        adminRestrictedCopy = "ئەڤ پەنێڵە ب یاسایێن Firestore یا پاراستی یە و ب تنێ بۆ ئەدمینانە.",
        adminTabStudio = "ستۆدیۆ",
        adminTabPromos = "پرۆمۆ",
        adminTabWallet = "جزدان",
        adminTabPlayers = "یاریزان",
        triggerLiveDrawBtn = "ڕاکێشانا ئێکسەر دەستپێبکە (٢٠ تۆپ)",
        roundCycleDuration = "دەمێ هەر گەڕەکێ",
        proBoostMult = "زێدەبوونا پرۆ",
        liveBannerTextLabel = "نڤێسینا پانێڵێ ستۆدیۆیێ",
        autoCountdownLabel = "دەمژمێرا خۆکار",
        maintenanceModeLabel = "دۆخێ چاککرنێ",
        saveLiveSettingsBtn = "تۆمارکرنا رێکخستنان",
        createPromoTitle = "دروستکرنا کۆدێ پرۆمۆ",
        promoCodeHint = "کۆد (نموونە NOVAPRO)",
        iqdRewardLabel = "خەلاتێ دینار (کێمترین ١,٠٠٠)",
        maxUsesLabel = "زۆرترین بکارئینان",
        publishPromoBtn = "بەلاڤکرنا کۆدێ پرۆمۆ",
        noPromosYet = "هێشتا چ کۆدێن پرۆمۆ نینن.",
        noPlayersYet = "هێشتا چ یاریزان نەهاتینە دیتن.",
        noWalletQueue = "چ داخوازێن پارەدانان یان ڕاکێشانێ نینن."
    ),
    adminActions = AdminActionsStrings(
        approveBtn = "پەسەندکرن",
        rejectBtn = "ڕەتکرن",
        suspendBtn = "راوەستاندن",
        activateBtn = "ئەکتیڤکرن",
        usedLabel = "بکارهاتی",
        balShortLabel = "باڵانس",
        gamesLabel = "یاری",
        statusLabel = "دۆخ",
        notePrefix = "تێبینی:",
        activeStatusLabel = "ئەکتیڤ",
        suspendedStatusLabel = "راوەستاندی"
    ),
    adminHub = AdminHubStrings(
        adminTileDeposit = "پارەدانان",
        adminTileWithdraw = "ڕاکێشان",
        adminTilePayments = "دەستکاریا پەیمێنتان",
        adminTileUsers = "یوسەر",
        adminTileBalance = "بەلانس",
        adminTileGame = "دەستکاریا یاریێ",
        adminTilePromos = "کۆدێن پرۆمۆ",
        adminTileTelegram = "بۆتێ تیلیگرامی",
        adminSubPayments = "ڕێک و ژمارێن حیسابێ",
        adminSubBalance = "زێدە و کێمکرنا پارەی",
        adminSubGame = "دەم و مەلتێپلایەر و لایڤ",
        adminSubPromos = "چێکرن و راوەستاندن",
        adminSubTelegram = "ئاگادارکرنا ئێکسەر یا دیپۆست و وێدراو",
        pendingWord = "ل هیڤیێ",
        accountsWord = "حیساب",
        noDepositQueue = "هێشتا چ داخوازێن پارەدانانێ نینن.",
        noWithdrawQueue = "هێشتا چ داخوازێن ڕاکێشانێ نینن."
    ),
    adminPayments = AdminPaymentsStrings(
        adminPmTitle = "رێڤەبرنا پەیمێنتان",
        adminPmNewBtn = "پەیمێنتێ نوی",
        adminPmNameLabel = "ناڤێ پەیمێنتی (FIB, ZainCash)",
        adminPmHolderLabel = "ناڤێ خودانێ حیسابێ",
        adminPmAccountLabel = "ژمارا حیسابێ / جزدان",
        adminPmNotesLabel = "تێبینی (گەر هەبیت)",
        adminPmDepToggle = "پارەدانان ئەکتیڤە",
        adminPmWdToggle = "ڕاکێشان ئەکتیڤە",
        adminPmSaveBtn = "تۆمارکرنا پەیمێنتی",
        adminPmEmpty = "هێشتا چ پەیمێنت نەهاتینە زێدەکرن.",
        adminBalAddBtn = "+ زێدەکرن",
        adminBalReduceBtn = "− کێمکرن",
        adminBalAmountLabel = "بڕ (دینار)",
        adminBalNoteLabel = "تێبینی / ئەگەر",
        adminBalLogsTitle = "تۆمارا گوهۆڕینێن بەلانسی",
        noBalanceLogsYet = "هێشتا چ گوهۆڕینێن بەلانسی نینن."
    ),
    adminTelegram = AdminTelegramStrings(
        adminTgTitle = "ئاگادارکرنا بۆتێ تیلیگرامی",
        adminTgCopy = "هەر گاڤا داخوازا دیپۆست یان وێدراو هات، راستەوخۆ دێ بو بۆتێ تە ل تیلیگرامی هێت.",
        adminTgTokenLabel = "تۆکنێ بۆتی (Bot Token)",
        adminTgChatLabel = "ئایدیێ چاتی (Chat ID)",
        adminTgEnabledLabel = "ئەکتیڤکرنا تیلیگرامی",
        adminTgDepLabel = "ئاگادارکرنا دیپۆستی",
        adminTgWdLabel = "ئاگادارکرنا وێدراوی",
        adminTgSaveBtn = "تۆمارکرنا بۆتی",
        adminTgTestBtn = "تێستا بۆتی بنێرە"
    ),
    notifications = NotificationStrings(
        adminTileNotify = "نوتیفیکەیشن / ڕیکلام",
        adminSubNotify = "هەمی یان کەسەک",
        adminTileNotifLogs = "نوتیفیکەیشنێن هنارتی",
        adminSubNotifLogs = "ڕیکلام و پەیام",
        adminNotifPageTitle = "هنارتنا نوتیفیکەیشن / ڕیکلام",
        adminNotifPageCopy = "ڕیکلام یان ئاگاداریەکێ بهنێرە بو هەمی یوسەران یان کەسەکێ تایبەت.",
        adminNotifTargetAll = "هەمی یوسەر",
        adminNotifTargetUser = "یوسەرەکێ دیارکری",
        adminNotifSelectUser = "یوسەرەکی هەلبژێرە",
        adminNotifCategoryLabel = "جور / پۆل",
        adminNotifBadgeLabel = "تاگ / نیشان (گەر هەبیت)",
        adminNotifTitleLabel = "سەردێڕێ نوتیفیکەیشنێ",
        adminNotifBodyLabel = "ناڤەڕۆکا پەیامێ / ڕیکلامێ",
        adminNotifSendBtn = "نۆکە بهنێرە",
        adminNotifLogsEmpty = "هێشتا چ نوتیفیکەیشن نەهاتینە هنارتن.",
        notifInboxTitle = "نوتیفیکەیشن",
        notifMarkAllRead = "هەمی خواند",
        notifEmpty = "هێشتا چ نوتیفیکەیشن نینن.",
        notifCatAd = "ڕیکلام",
        notifCatPromo = "پرۆمۆ",
        notifCatAnnouncement = "ئاگەهداری",
        notifCatAlert = "گرنگ"
    ),
    walletProof = WalletProofStrings(
        walletUploadScreenshotBtn = "+ بارکرنا سکرینشۆتێ پسولێ (گەر هەبیت)",
        walletUploadQrBtn = "+ بارکرنا سکرینشۆت / QR (گەر هەبیت)",
        walletProofReadyLabel = "وێنە ئامادەیە • بو تیلیگرامی ژیک دێ چیت",
        walletRemoveProofBtn = "لابرن"
    ),
    supportDesk = SupportDeskStrings(
        dashSupportTitle = "سەپۆرت و پشتەڤانی",
        dashSupportSub = "سەپۆرتا لایڤ یا ئەدمینی ٢٤/٧",
        dashSupportCta = "باخڤە",
        adminTileSupportOpen = "سەپۆرتا لایڤ",
        adminTileSupportClosed = "چاتێن گرتی",
        adminSubSupportOpen = "چاتێن ڤەکری",
        adminSubSupportClosed = "ئەرشیف",
        adminSupportTitle = "مەرکەزا سەپۆرتێ",
        supportTabOpen = "چاتێن ڤەکری",
        supportTabClosed = "چاتێن گرتی",
        supportEndChatBtn = "گرتنا چاتی",
        supportNoOpenChats = "چ چاتێن ڤەکری نینن.",
        supportNoClosedChats = "چ چاتێن گرتی نینن.",
        supportSelectChatHint = "چاتەکی هەلبژێرە دا بەرسڤا یوسەری بدەی.",
        supportAdminReplyPlaceholder = "بەرسڤا یاریزانی بنڤیسە..."
    ),
    supportChat = SupportChatStrings(
        supportModalTitle = "سەپۆرتا لایڤ",
        supportLiveAgentBtn = "سەپۆرتا لایڤ",
        supportModeAi = "سەپۆرتا لایڤ",
        supportModeLive = "سەپۆرتا لایڤ",
        supportStatusOpen = "ڤەکری",
        supportStatusClosed = "گرتی",
        supportInputPlaceholder = "پەیامێ بو ئەدمینێ لایڤ بنڤیسە...",
        supportSendBtn = "هنارتن",
        supportAiTyping = "",
        supportLiveConnectedMsg = "نوکە تو دگەل سەپۆرتا لایڤ یا ئەدمینی گرێدایی. هیڤیدارین پەیاما خو بنڤیسە.",
        supportChatClosedMsg = "ئەڤ چاتە ژ لایێ سەپۆرتێ هاتە گرتن. هەر دەمێ تە پەیام فرێکر دێ دیسان ڤەبیت.",
        supportUserClosedMsg = "ئەڤ چاتە ب دوماهی هات. هەر دەمێ نامەیەکێ بهنێری دێ ڤەبیتەڤە.",
        supportSenderSupport = "سەپۆرت",
        supportSenderAi = "سەپۆرت",
        supportEmptyMessages = "پەیامەکێ بنڤیسە دا راستەوخۆ دگەل ئەدمینێ سەپۆرتا لایڤ باخڤی."
    ),
    proFeatures = ProFeaturesStrings(
        dashPastSetsTitle = "سێتێن بەرێ ببینە",
        dashPastSetsSub = "هەمی بلیت و ئەنجامێن بەرێ",
        dashTransactionsTitle = "مامەلە و هەژمار",
        dashTransactionsSub = "پارەدانان، ڕاکێشان، بۆنوس و گوهۆڕین",
        pastSetsFilterPending = "چاڤەرێ",
        pastSetsEmpty = "چ سێتێن بەرێ د ڤێ فلتەرێ دا نینن.",
        txFilterAll = "هەمی",
        txFilterDeposit = "پارەدانان",
        txFilterWithdraw = "ڕاکێشان",
        txFilterBonus = "بۆنوس",
        txFilterAdmin = "ئەدمین",
        txEmpty = "چ مامەلە نینن.",
        normalAdminBadge = "ئەدمینێ ئاسایی",
        adminTileNormalAdmins = "ئەدمینێن ئاسایی",
        adminSubNormalAdmins = "سنوورێ باڵانسی و گەڕیان",
        normalAdminLimitLabel = "سنوورێ باڵانسێ مای",
        normalAdminUsersLabel = "بکارهێنەرێن من",
        normalAdminLimitHint = "زێدەکرنا باڵانسی ژ سنوورێ تە کێم دکەت و کێمکرن دزڤڕینیتەڤە.",
        searchNormalAdminsHint = "ل ئەدمینێ ئاسایی بگەڕێ...",
        noNormalAdminsYet = "چ ئەدمینێن ئاسایی نەهاتنە دیتن.",
        addLimitBtn = "+ زێدەکرنا سنووری",
        reduceLimitBtn = "− کێمکرنا سنووری",
        setLimitBtn = "دیارکرنا تمام",
        enableBtn = "چالاککرن",
        disableBtn = "راگرتن",
        removeBtn = "لابرن"
    )
)

private fun arabicStrings(): NovaStrings = NovaStrings(
    auth = AuthStrings(
        headline = "كينو مباشر.\nكل ٣ دقائق.",
        subtitle = "اختر أرقامك والعب سحوبات الدينار المباشرة.",
        continueWithGoogle = "المتابعة باستخدام جوجل",
        signingIn = "جاري تسجيل الدخول...",
        newHereBonus = "جديد هنا؟ أنشئ حساباً أو أدخل رمزاً ترويجياً",
        footerAgePrefix = "١٨+ · العب بمسؤولية · ",
        terms = "الشروط",
        privacy = "الخصوصية",
        darkLabel = "داكن",
        lightLabel = "فاتح",
        bonusTitle = "إنشاء حساب",
        bonusCopy = "تبدأ الحسابات الجديدة برصيد 0 دينار. يمكنك إدخال اسم مستعار أو رمز ترويجي اختياري.",
        nicknameOptional = "الاسم المستعار (اختياري)",
        promoOptional = "رمز الترويج (اختياري)",
        cancel = "إلغاء",
        termsTitle = "الشروط والأحكام",
        privacyTitle = "سياسة الخصوصية",
        termsAgeRule = "١٨+ فقط: يُمنع منعاً باتاً استخدام NovaKeno لمن هم دون سن ١٨ عاماً.",
        termsPlayRule = "لعبة كينو حقيقية: يراهن اللاعبون بالدينار العراقي (من ١,٠٠٠ إلى ٢٥٠,٠٠٠ دينار) ويربحون في جولات متزامنة كل ٣ دقائق. العب بمسؤولية.",
        privacyIdentityRule = "تسجيل دخول جوجل: يعتمد NovaKeno على هوية جوجل وFirebase Authentication دون حفظ أي كلمات مرور.",
        privacySyncRule = "تتم مزامنة ملفك ورصيدك بالدينار وتذاكرك بأمان عبر Cloud Firestore على أندرويد والويب. يُحظر الاستخدام لمن هم دون ١٨ عاماً.",
        allRightsReserved = "© ٢٠٢٦ NovaKeno. جميع الحقوق محفوظة.",
        done = "تم",
        signInCancelled = "تم إلغاء تسجيل الدخول. اختر حساباً للمتابعة."
    ),
    dashboard = DashboardStrings(
        navArena = "كينو مباشر",
        navDashboard = "لوحة التحكم",
        navAdmin = "الإدارة",
        dashOverview = "نظرة عامة",
        dashDeposit = "إيداع",
        dashWithdraw = "سحب",
        dashPrefsTitle = "اللغة والمظهر",
        dashRedeemPromo = "تفعيل رمز",
        dashSignOut = "تسجيل الخروج",
        dashBalance = "الرصيد بالدينار",
        dashWinRate = "نسبة الفوز",
        dashBestMult = "أعلى مضاعف",
        dashNet = "صافي الربح/الخسارة",
        dashWalletHistoryTitle = "أحدث عمليات الإيداع والسحب",
        dashLedgerTitle = "سجل التذاكر"
    ),
    wallet = WalletStrings(
        depositTitle = "إيداع دينار عراقي",
        depositCopy = "اختر طريقة الدفع، وأدخل المبلغ بالدينار (٥,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع)، وأرسل تفاصيل التحويل.",
        depositBalLabel = "الرصيد الحالي",
        depositAmtLabel = "المبلغ (د.ع)",
        depositAcctLabel = "رقم الهاتف / المحفظة المرسلة",
        depositNoteLabel = "رقم الحوالة / الملاحظة (اختياري)",
        depositSubmitBtn = "إرسال طلب الإيداع",
        depositHistoryTitle = "سجل الإيداعات",
        withdrawTitle = "سحب دينار عراقي",
        withdrawCopy = "اطلب سحباً سريعاً إلى محفظتك (الحد الأدنى ٥,٠٠٠ د.ع). يتم حجز المبلغ فورياً لحين المراجعة.",
        withdrawBalLabel = "المتاح للسحب",
        withdrawAmtLabel = "مبلغ السحب (د.ع)",
        withdrawAcctLabel = "رقم الهاتف / المحفظة المستلمة",
        withdrawNoteLabel = "ملاحظة (اختياري)",
        withdrawSubmitBtn = "إرسال طلب السحب",
        withdrawHistoryTitle = "سجل السحوبات",
        backLabel = "رجوع"
    ),
    arenaStudio = ArenaStudioStrings(
        liveSyncBadge = "مباشر ٣د",
        liveNowBadge = "مباشر الآن",
        balanceLabel = "الرصيد:",
        promoChip = "برومو",
        zoomCamLabel = "كاميرا الزوم",
        liveDrawShort = "سحب مباشر",
        placeBetsShort = "ضع رهانك",
        placeYourBets = "ضع رهاناتك",
        drawingInProgress = "جاري السحب المباشر",
        currentLiveDrawTitle = "السحب المباشر الحالي",
        lastGameResultTitle = "نتيجة الجولة السابقة",
        totalLabel = "المجموع",
        lastGameWinningsTitle = "أرباح الجولة السابقة",
        top3Label = "أفضل ٣",
        noWinsYet = "لا توجد أرباح مسجلة بعد. راهن بمجموعة لتربح!",
        myActiveSets = "مجموعاتي النشطة",
        autoSortedByLuck = "مرتبة حسب الحظ",
        showAllSets = "عرض الكل",
        hideSets = "إخفاء",
        winLabel = "ربح",
        hitsLabel = "إصابات"
    ),
    arenaControls = ArenaControlsStrings(
        selectNumbersTitle = "اختر الأرقام",
        slipLabel = "القسيمة",
        betTypeSystem = "رهان النظام",
        betTypeAllIn = "سحب الكل",
        betTypeNoneIn = "عدم سحب أي رقم",
        quickRandom = "عشوائي",
        quickCount = "العدد",
        numbersUnit = "أرقام",
        quickPerimeter = "المحيط",
        quickCenter = "الوسط",
        clearBtn = "مسح",
        confirmBtn = "تأكيد",
        betBtn = "رهان",
        tabTable = "الجدول",
        tabOdds = "المضاعفات",
        tabStats = "الإحصائيات",
        oddsTableTitle = "جدول مضاعفات النظام",
        ballsCol = "الكرات",
        allDrawnCol = "تُسحب كلها",
        noneDrawnCol = "لا يُسحب أيها",
        topHotNumbers = "الأرقام الأكثر سخونة (الجولات المباشرة)",
        statsEmptyHint = "العب أو انتظر جولة مباشرة واحدة لعرض الإحصائيات."
    ),
    arenaFeed = ArenaFeedStrings(
        tabBetHistory = "سجل الرهانات",
        tabLastResults = "آخر النتائج",
        tabLastWins = "آخر الأرباح",
        noBetsYet = "لم يتم وضع رهانات بعد. اختر الأرقام واضغط تأكيد (الحد الأدنى ١,٠٠٠ د.ع).",
        anyOfPrefix = "أي من",
        selectedWord = "مختارة",
        pendingDraw = "بانتظار السحب",
        payoutLabel = "العائد",
        waitingRounds = "بانتظار اكتمال الجولات المباشرة.",
        liveWord = "مباشر"
    ),
    betSlip = BetSlipStrings(
        betSlipTitle = "قسيمة الرهان",
        setsWord = "مجموعات",
        addSelectionBtn = "+ إضافة اختيار (شراء مجموعة أخرى)",
        acceptedOnRound = "مقبول في الجولة",
        maxShort = "الأقصى",
        oneClickBet = "رهان بنقرة واحدة",
        stakeRangeHint = "(١,٠٠٠ – ٢٥٠,٠٠٠ د.ع)",
        totalStakeLabel = "إجمالي الرهان",
        maxWinLabel = "أقصى ربح",
        placingBet = "جاري الإرسال...",
        placeBetBtn = "تأكيد الرهان",
        promoRedeemTitle = "تفعيل رمز الترويج",
        promoRedeemCopy = "أدخل رمز NovaKeno الترويجي للحصول على رصيد إضافي.",
        promoCodeLabel = "رمز الترويج",
        checkingLabel = "جاري التحقق...",
        redeemBtn = "تفعيل",
        closeBtn = "إغلاق"
    ),
    dashboardStats = DashboardStatsStrings(
        proPlayerBadge = "لاعب محترف",
        adminProBadge = "إدارة محترفة",
        loadingDashboard = "جاري تحميل لوحة التحكم...",
        filterAll = "الكل",
        filterWins = "الأرباح",
        filterMisses = "الخسائر",
        sessionPerformance = "أداء الجلسة",
        recentTrajectoryPrefix = "آخر",
        recentTrajectorySuffix = "جولات صافي الأرباح",
        liveSyncLabel = "مزامنة مباشرة",
        profitChartEmpty = "العب جولتين أو أكثر لعرض منحنى الأرباح",
        noTicketsInFilter = "لا توجد تذاكر في هذا التصنيف. العب جولة في كينو مباشر!",
        noWalletHistory = "لا توجد طلبات إيداع أو سحب بعد.",
        noDepositHistory = "لا توجد طلبات إيداع بعد.",
        noWithdrawHistory = "لا توجد طلبات سحب بعد.",
        editNameTitle = "تعديل اسم اللاعب",
        displayNameLabel = "الاسم المعروض",
        savingLabel = "جاري الحفظ...",
        saveLabel = "حفظ"
    ),
    walletValidation = WalletValidationStrings(
        statusPending = "قيد الانتظار",
        statusApproved = "مقبول",
        statusRejected = "مرفوض",
        typeDeposit = "إيداع",
        typeWithdraw = "سحب",
        validationWalletRange = "يجب أن يكون المبلغ بين ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.",
        validationDepositRange = "يجب أن يكون المبلغ بين ٢,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.",
        validationWithdrawRange = "يجب أن يكون المبلغ بين ١٠,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.",
        depositChooseMethod = "اختر طريقة الدفع",
        withdrawChooseMethod = "اختر طريقة السحب",
        validationWithdrawInsufficient = "الرصيد غير كافٍ (المتاح:",
        validationWalletAccount = "أدخل رقم هاتف أو محفظة صحيحاً (٤ أحرف على الأقل)."
    ),
    adminStudio = AdminStudioStrings(
        adminTitle = "لوحة تحكم الإدارة",
        adminSubtitle = "محرك كينو المباشر • رموز الترويج • اقتصاد اللاعبين",
        adminRestrictedTitle = "الوصول للإدارة مقيد",
        adminRestrictedCopy = "لوحة التحكم هذه محمية بقواعد Firestore ومخصصة للمشرفين المعتمدين فقط.",
        adminTabStudio = "الاستوديو",
        adminTabPromos = "الترويج",
        adminTabWallet = "المحفظة",
        adminTabPlayers = "اللاعبون",
        triggerLiveDrawBtn = "بدء سحب مباشر فوري (٢٠ كرة)",
        roundCycleDuration = "مدة الجولة",
        proBoostMult = "مضاعف المحترفين",
        liveBannerTextLabel = "نص بانر الاستوديو المباشر",
        autoCountdownLabel = "دورة العد التلقائي",
        maintenanceModeLabel = "وضع الصيانة",
        saveLiveSettingsBtn = "حفظ الإعدادات المباشرة",
        createPromoTitle = "إنشاء رمز ترويجي",
        promoCodeHint = "الرمز (مثال: NOVAPRO)",
        iqdRewardLabel = "المكافأة بالدينار (١,٠٠٠+)",
        maxUsesLabel = "الحد الأقصى للاستخدام",
        publishPromoBtn = "نشر رمز الترويج",
        noPromosYet = "لم يتم إنشاء رموز ترويجية بعد.",
        noPlayersYet = "لا يوجد لاعبون مسجلون حالياً.",
        noWalletQueue = "لا توجد طلبات إيداع أو سحب حالياً."
    ),
    adminActions = AdminActionsStrings(
        approveBtn = "موافقة",
        rejectBtn = "رفض",
        suspendBtn = "تعليق",
        activateBtn = "تفعيل",
        usedLabel = "مستخدم",
        balShortLabel = "الرصيد",
        gamesLabel = "الألعاب",
        statusLabel = "الحالة",
        notePrefix = "ملاحظة:",
        activeStatusLabel = "نشط",
        suspendedStatusLabel = "موقوف"
    ),
    adminHub = AdminHubStrings(
        adminTileDeposit = "الإيداع",
        adminTileWithdraw = "السحب",
        adminTilePayments = "تعديل الدفع",
        adminTileUsers = "المستخدمون",
        adminTileBalance = "الرصيد",
        adminTileGame = "تعديل اللعبة",
        adminTilePromos = "أكواد الترويج",
        adminTileTelegram = "بوت تيليجرام",
        adminSubPayments = "الطرق والأرقام",
        adminSubBalance = "إضافة / خصم الرصيد",
        adminSubGame = "الوقت والمضاعف والسحب",
        adminSubPromos = "إنشاء وإدارة الأكواد",
        adminSubTelegram = "إشعارات الإيداع والسحب الفورية",
        pendingWord = "قيد الانتظار",
        accountsWord = "حسابات",
        noDepositQueue = "لا توجد طلبات إيداع بعد.",
        noWithdrawQueue = "لا توجد طلبات سحب بعد."
    ),
    adminPayments = AdminPaymentsStrings(
        adminPmTitle = "إدارة طرق الدفع",
        adminPmNewBtn = "طريقة جديدة",
        adminPmNameLabel = "اسم الطريقة (FIB, ZainCash)",
        adminPmHolderLabel = "اسم صاحب الحساب",
        adminPmAccountLabel = "رقم الحساب / المحفظة",
        adminPmNotesLabel = "ملاحظات (اختياري)",
        adminPmDepToggle = "الإيداع مفعل",
        adminPmWdToggle = "السحب مفعل",
        adminPmSaveBtn = "حفظ طريقة الدفع",
        adminPmEmpty = "لا توجد طرق دفع مضافة بعد.",
        adminBalAddBtn = "+ إضافة",
        adminBalReduceBtn = "− خصم",
        adminBalAmountLabel = "المبلغ (د.ع)",
        adminBalNoteLabel = "السبب / ملاحظة",
        adminBalLogsTitle = "سجل تعديلات الأرصدة",
        noBalanceLogsYet = "لا توجد تعديلات للأرصدة بعد."
    ),
    adminTelegram = AdminTelegramStrings(
        adminTgTitle = "تنبيهات بوت تيليجرام",
        adminTgCopy = "يتم إرسال أي طلب إيداع أو سحب جديد فوراً إلى بوت تيليجرام الخاص بك.",
        adminTgTokenLabel = "رمز البوت (Bot Token)",
        adminTgChatLabel = "معرف الدردشة (Chat ID)",
        adminTgEnabledLabel = "تفعيل تنبيهات تيليجرام",
        adminTgDepLabel = "التنبيه عند الإيداع",
        adminTgWdLabel = "التنبيه عند السحب",
        adminTgSaveBtn = "حفظ إعدادات البوت",
        adminTgTestBtn = "إرسال رسالة تجريبية"
    ),
    notifications = NotificationStrings(
        adminTileNotify = "إشعار / إعلان",
        adminSubNotify = "للجميع أو لمستخدم",
        adminTileNotifLogs = "سجل الإشعارات",
        adminSubNotifLogs = "الإعلانات المرسلة",
        adminNotifPageTitle = "إرسال إشعار / إعلان",
        adminNotifPageCopy = "أرسل إعلاناً أو عرضاً ترويجياً أو تنبيهاً لجميع المستخدمين أو لمستخدم محدد.",
        adminNotifTargetAll = "جميع المستخدمين",
        adminNotifTargetUser = "مستخدم محدد",
        adminNotifSelectUser = "اختر المستخدم المستهدف",
        adminNotifCategoryLabel = "النوع / الفئة",
        adminNotifBadgeLabel = "شارة مميزة (اختياري)",
        adminNotifTitleLabel = "عنوان الإشعار",
        adminNotifBodyLabel = "نص الرسالة / الإعلان",
        adminNotifSendBtn = "إرسال الإشعار الآن",
        adminNotifLogsEmpty = "لم يتم إرسال أي إشعارات بعد.",
        notifInboxTitle = "الإشعارات",
        notifMarkAllRead = "تحديد الكل كمقروء",
        notifEmpty = "لا توجد إشعارات بعد.",
        notifCatAd = "إعلان",
        notifCatPromo = "عرض",
        notifCatAnnouncement = "إشعار",
        notifCatAlert = "تنبيه"
    ),
    walletProof = WalletProofStrings(
        walletUploadScreenshotBtn = "+ رفع لقطة شاشة التحويل (اختياري)",
        walletUploadQrBtn = "+ رفع صورة / رمز QR (اختياري)",
        walletProofReadyLabel = "الصورة جاهزة • سيتم إرسالها أيضاً إلى تيليجرام",
        walletRemoveProofBtn = "إزالة"
    ),
    supportDesk = SupportDeskStrings(
        dashSupportTitle = "دعم العملاء",
        dashSupportSub = "دعم مباشر مع الإدارة ٢٤/٧",
        dashSupportCta = "تحدث الآن",
        adminTileSupportOpen = "الدعم المباشر",
        adminTileSupportClosed = "محادثات مغلقة",
        adminSubSupportOpen = "المحادثات النشطة",
        adminSubSupportClosed = "الأرشيف",
        adminSupportTitle = "مكتب الدعم",
        supportTabOpen = "المفتوحة",
        supportTabClosed = "المغلقة",
        supportEndChatBtn = "إنهاء المحادثة",
        supportNoOpenChats = "لا توجد محادثات دعم مفتوحة.",
        supportNoClosedChats = "لا توجد محادثات دعم مغلقة بعد.",
        supportSelectChatHint = "اختر محادثة مستخدم لعرض الرسائل والرد عليها.",
        supportAdminReplyPlaceholder = "اكتب رداً للاعب..."
    ),
    supportChat = SupportChatStrings(
        supportModalTitle = "الدعم المباشر",
        supportLiveAgentBtn = "دعم مباشر",
        supportModeAi = "دعم مباشر",
        supportModeLive = "دعم مباشر",
        supportStatusOpen = "مفتوحة",
        supportStatusClosed = "مغلقة",
        supportInputPlaceholder = "اكتب رسالة إلى فريق الدعم المباشر...",
        supportSendBtn = "إرسال",
        supportAiTyping = "",
        supportLiveConnectedMsg = "تم توصيلك الآن بفريق الدعم المباشر. يرجى إرسال رسالتك.",
        supportChatClosedMsg = "تم إنهاء هذه المحادثة من قبل الدعم. أرسل رسالة في أي وقت لإعادة فتحها.",
        supportUserClosedMsg = "تم إنهاء هذه المحادثة. أرسل رسالة في أي وقت لإعادة فتحها.",
        supportSenderSupport = "الدعم",
        supportSenderAi = "الدعم",
        supportEmptyMessages = "أرسل رسالة للتواصل مباشرة مع فريق الدعم المباشر."
    ),
    proFeatures = ProFeaturesStrings(
        dashPastSetsTitle = "عرض الجولات السابقة",
        dashPastSetsSub = "جميع التذاكر والنتائج السابقة",
        dashTransactionsTitle = "المعاملات",
        dashTransactionsSub = "الإيداع والسحب والمكافآت والتعديلات",
        pastSetsFilterPending = "قيد الانتظار",
        pastSetsEmpty = "لا توجد جولات سابقة في هذا الفلتر.",
        txFilterAll = "الكل",
        txFilterDeposit = "الإيداع",
        txFilterWithdraw = "السحب",
        txFilterBonus = "المكافآت",
        txFilterAdmin = "الإدارة",
        txEmpty = "لا توجد معاملات بعد.",
        normalAdminBadge = "أدمن عادي",
        adminTileNormalAdmins = "الأدمن العاديون",
        adminSubNormalAdmins = "الحدود والبحث والصلاحيات",
        normalAdminLimitLabel = "الحد المتبقي للرصيد",
        normalAdminUsersLabel = "مستخدميّ",
        normalAdminLimitHint = "إضافة الرصيد تُخصم من حدّك، والخصم يعيد المبلغ إلى حدّك.",
        searchNormalAdminsHint = "ابحث عن أدمن عادي...",
        noNormalAdminsYet = "لم يتم العثور على أدمن عادي.",
        addLimitBtn = "+ زيادة الحد",
        reduceLimitBtn = "− تقليل الحد",
        setLimitBtn = "تعيين دقيق",
        enableBtn = "تفعيل",
        disableBtn = "تعطيل",
        removeBtn = "إزالة"
    )
)

object NovaPreferences {
    private const val PREFS_NAME = "novakeno_prefs"
    private const val KEY_LANG = "app_language"
    private const val KEY_LANG_MANUAL = "app_language_manual"
    private const val KEY_GEO_LANG = "geo_detected_lang"
    private const val KEY_GEO_TS = "geo_detected_ts"
    private const val KEY_STUDIO_QUALITY = "studio_quality_mode"
    private const val KEY_DARK_MODE = "dark_mode"
    private const val KEY_AUDIO_MUTED = "audio_muted"
    private const val GEO_CACHE_TTL_MS = 24L * 60L * 60L * 1000L

    private val ARAB_COUNTRY_CODES = setOf(
        "AE", "BH", "DJ", "DZ", "EG", "IQ", "JO", "KM", "KW", "LB", "LY",
        "MA", "MR", "OM", "PS", "QA", "SA", "SD", "SO", "SY", "TN", "YE"
    )

    private val ARAB_TIMEZONE_PREFIXES_OR_IDS = setOf(
        "Asia/Baghdad", "Asia/Riyadh", "Asia/Dubai", "Asia/Amman", "Asia/Kuwait",
        "Asia/Qatar", "Asia/Bahrain", "Asia/Muscat", "Asia/Beirut", "Asia/Damascus",
        "Asia/Gaza", "Asia/Hebron", "Asia/Aden", "Africa/Cairo", "Africa/Tripoli",
        "Africa/Tunis", "Africa/Algiers", "Africa/Casablanca", "Africa/Khartoum",
        "Africa/Nouakchott", "Africa/Mogadishu", "Africa/Djibouti", "Indian/Comoro"
    )

    private val BADINI_REGION_HINTS = listOf(
        "duhok", "dohuk", "dahuk", "zakho", "amedi", "amadiyah", "akre", "aqrah",
        "sumel", "semel", "shekhan", "bardarash", "duh", "دهۆک", "دهوك", "زاخۆ", "زاخو"
    )

    private val SORANI_REGION_HINTS = listOf(
        "erbil", "hawler", "arbil", "irbil", "sulaymaniyah", "sulaimaniyah", "sulaimani",
        "slemani", "halabja", "koya", "soran", "ranya", "chamchamal", "kalar", "darbandikhan",
        "raparin", "penjwen", "kirkuk", "kurdistan", "krg", "هەولێر", "اربيل", "أربيل",
        "سلێمانی", "السليمانية", "هەڵەبجە", "کەرکووک", "كركوك", "کوردستان"
    )

    private fun mapLocaleToLanguage(locale: Locale?): AppLanguage? {
        if (locale == null) return null
        val lang = locale.language.lowercase(Locale.ROOT)
        val script = locale.script.lowercase(Locale.ROOT)
        val country = locale.country.uppercase(Locale.ROOT)
        return when {
            lang == "kmr" || lang == "sdh" -> AppLanguage.BADINI
            lang == "ku" && script == "latn" -> AppLanguage.BADINI
            lang == "ckb" || lang == "ku" -> AppLanguage.SORANI
            lang == "ar" -> AppLanguage.ARABIC
            lang == "en" -> AppLanguage.EN
            country in ARAB_COUNTRY_CODES && lang.isBlank() -> AppLanguage.ARABIC
            else -> null
        }
    }

    private fun resolveKurdistanOrArab(
        countryCode: String?,
        region: String?,
        city: String?,
        timezone: String?
    ): AppLanguage? {
        val locText = "${region.orEmpty()} ${city.orEmpty()}".lowercase(Locale.ROOT)
        if (BADINI_REGION_HINTS.any { locText.contains(it) }) return AppLanguage.BADINI
        if (SORANI_REGION_HINTS.any { locText.contains(it) }) return AppLanguage.SORANI
        val cc = countryCode?.uppercase(Locale.ROOT).orEmpty()
        if (cc in ARAB_COUNTRY_CODES) return AppLanguage.ARABIC
        val tz = timezone.orEmpty()
        if (tz in ARAB_TIMEZONE_PREFIXES_OR_IDS) return AppLanguage.ARABIC
        return null
    }

    private fun primaryDeviceLocale(context: Context): Locale {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val list = context.resources.configuration.locales
            if (!list.isEmpty) list[0] else Locale.getDefault()
        } else {
            @Suppress("DEPRECATION")
            context.resources.configuration.locale ?: Locale.getDefault()
        }
    }

    private fun deviceLocalesList(context: Context): List<Locale> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val list = context.resources.configuration.locales
            (0 until list.size()).map { list[it] }
        } else {
            @Suppress("DEPRECATION")
            listOfNotNull(context.resources.configuration.locale ?: Locale.getDefault())
        }
    }

    fun hasManualLanguage(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_LANG_MANUAL, false)
    }

    fun detectDeviceLanguage(context: Context): AppLanguage {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val cachedGeo = AppLanguage.fromCodeOrNull(prefs.getString(KEY_GEO_LANG, null))
        val primary = primaryDeviceLocale(context)
        val primaryMapped = mapLocaleToLanguage(primary)

        // 1. Explicit Kurdish device language always wins.
        if (primaryMapped == AppLanguage.BADINI || primaryMapped == AppLanguage.SORANI) {
            return primaryMapped
        }
        // 2. Cached Kurdistan Geo-IP wins when user hasn't picked manually.
        if (cachedGeo == AppLanguage.BADINI || cachedGeo == AppLanguage.SORANI) {
            return cachedGeo
        }
        // 3. Explicit Arabic or English device language.
        if (primaryMapped == AppLanguage.ARABIC || primaryMapped == AppLanguage.EN) {
            return primaryMapped
        }
        // 4. Secondary device locales.
        deviceLocalesList(context).drop(1).forEach { loc ->
            mapLocaleToLanguage(loc)?.let { return it }
        }
        // 5. Geo-IP Arab country or device country/timezone fallback for unsupported OS languages.
        if (cachedGeo == AppLanguage.ARABIC) return AppLanguage.ARABIC
        resolveKurdistanOrArab(
            countryCode = primary.country,
            region = null,
            city = null,
            timezone = TimeZone.getDefault().id
        )?.let { return it }
        return AppLanguage.EN
    }

    fun loadLanguage(context: Context): AppLanguage {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (prefs.getBoolean(KEY_LANG_MANUAL, false)) {
            return AppLanguage.fromCode(prefs.getString(KEY_LANG, AppLanguage.EN.code))
        }
        return detectDeviceLanguage(context)
    }

    fun saveLanguage(context: Context, language: AppLanguage, isManual: Boolean = true) {
        val editor = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LANG, language.code)
        if (isManual) {
            editor.putBoolean(KEY_LANG_MANUAL, true)
        }
        editor.apply()
    }

    suspend fun detectLanguageFromGeoIfNeeded(context: Context): AppLanguage? {
        if (hasManualLanguage(context)) return null
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val cachedTs = prefs.getLong(KEY_GEO_TS, 0L)
        val cachedGeo = AppLanguage.fromCodeOrNull(prefs.getString(KEY_GEO_LANG, null))
        val now = System.currentTimeMillis()
        val geoResolved = if (cachedGeo != null && now - cachedTs < GEO_CACHE_TTL_MS) {
            cachedGeo
        } else {
            withContext(Dispatchers.IO) {
                runCatching {
                    val conn = (URL("https://get.geojs.io/v1/ip/geo.json").openConnection() as HttpURLConnection).apply {
                        connectTimeout = 3500
                        readTimeout = 3500
                        requestMethod = "GET"
                        setRequestProperty("Accept", "application/json")
                    }
                    try {
                        if (conn.responseCode in 200..299) {
                            val body = conn.inputStream.bufferedReader().use { it.readText() }
                            val json = JSONObject(body)
                            val detected = resolveKurdistanOrArab(
                                countryCode = json.optString("country_code"),
                                region = json.optString("region"),
                                city = json.optString("city"),
                                timezone = json.optString("timezone")
                            ) ?: AppLanguage.EN
                            prefs.edit()
                                .putString(KEY_GEO_LANG, detected.code)
                                .putLong(KEY_GEO_TS, now)
                                .apply()
                            detected
                        } else null
                    } finally {
                        conn.disconnect()
                    }
                }.getOrNull()
            }
        } ?: return null

        if (hasManualLanguage(context)) return null
        val primaryMapped = mapLocaleToLanguage(primaryDeviceLocale(context))
        val shouldApply = when {
            primaryMapped == AppLanguage.BADINI || primaryMapped == AppLanguage.SORANI -> false
            geoResolved == AppLanguage.BADINI || geoResolved == AppLanguage.SORANI -> true
            primaryMapped == null && geoResolved == AppLanguage.ARABIC -> true
            else -> false
        }
        return if (shouldApply) {
            saveLanguage(context, geoResolved, isManual = false)
            geoResolved
        } else null
    }

    fun loadStudioQuality(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_STUDIO_QUALITY, "auto") ?: "auto"
    }

    fun saveStudioQuality(context: Context, mode: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_STUDIO_QUALITY, mode)
            .apply()
    }

    fun loadDarkMode(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_DARK_MODE, true)
    }

    fun saveDarkMode(context: Context, isDark: Boolean) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_DARK_MODE, isDark)
            .apply()
    }

    fun loadMuted(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getBoolean(KEY_AUDIO_MUTED, false)
    }

    fun saveMuted(context: Context, isMuted: Boolean) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_AUDIO_MUTED, isMuted)
            .apply()
    }

    fun getDeliveredNotificationIds(context: Context, uid: String): Set<String> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getStringSet("delivered_notifs_$uid", emptySet()).orEmpty().toSet()
    }

    fun markNotificationDelivered(context: Context, uid: String, notifId: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val cur = prefs.getStringSet("delivered_notifs_$uid", emptySet()).orEmpty().toMutableSet()
        cur.add(notifId)
        val trimmed = if (cur.size > 120) cur.toList().takeLast(120).toSet() else cur
        prefs.edit().putStringSet("delivered_notifs_$uid", trimmed).apply()
    }

    fun getReadNotificationIds(context: Context, uid: String): Set<String> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getStringSet("read_notifs_$uid", emptySet()).orEmpty().toSet()
    }

    fun markNotificationsRead(context: Context, uid: String, notifIds: Collection<String>) {
        if (notifIds.isEmpty()) return
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val cur = prefs.getStringSet("read_notifs_$uid", emptySet()).orEmpty().toMutableSet()
        cur.addAll(notifIds)
        val trimmed = if (cur.size > 300) cur.toList().takeLast(300).toSet() else cur
        prefs.edit().putStringSet("read_notifs_$uid", trimmed).apply()
    }

    fun getNotifsReadAtMs(context: Context, uid: String): Long {
        if (uid.isBlank()) return 0L
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getLong("notifs_read_at_$uid", 0L).coerceAtLeast(0L)
    }

    fun setNotifsReadAtMs(context: Context, uid: String, timestampMs: Long) {
        if (uid.isBlank()) return
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val prev = prefs.getLong("notifs_read_at_$uid", 0L).coerceAtLeast(0L)
        val safeMs = maxOf(prev, timestampMs.coerceAtLeast(0L))
        prefs.edit().putLong("notifs_read_at_$uid", safeMs).apply()
    }

    fun getSupportClearedAtMs(context: Context, uid: String): Long {
        if (uid.isBlank()) return 0L
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getLong("support_cleared_at_$uid", 0L).coerceAtLeast(0L)
    }

    fun setSupportClearedAtMs(context: Context, uid: String, timestampMs: Long) {
        if (uid.isBlank()) return
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val safeMs = timestampMs.coerceAtLeast(0L)
        prefs.edit().putLong("support_cleared_at_$uid", safeMs).apply()
    }

    fun getSupportClearedIds(context: Context, uid: String): Set<String> {
        if (uid.isBlank()) return emptySet()
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getStringSet("support_cleared_ids_$uid", emptySet()).orEmpty().toSet()
    }

    fun saveSupportClearedIds(context: Context, uid: String, ids: Collection<String>) {
        if (uid.isBlank()) return
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val trimmed = ids.filter { it.isNotBlank() }.distinct().takeLast(150).toSet()
        prefs.edit().putStringSet("support_cleared_ids_$uid", trimmed).apply()
    }

    fun getAdminSeenCount(context: Context, uid: String, key: String): Int {
        if (uid.isBlank() || key.isBlank()) return 0
        val prefs = context.getSharedPreferences("novakeno_admin_seen", Context.MODE_PRIVATE)
        return prefs.getInt("seen_${uid}_$key", 0).coerceAtLeast(0)
    }

    fun setAdminSeenCount(context: Context, uid: String, key: String, count: Int) {
        if (uid.isBlank() || key.isBlank()) return
        val prefs = context.getSharedPreferences("novakeno_admin_seen", Context.MODE_PRIVATE)
        prefs.edit().putInt("seen_${uid}_$key", count.coerceAtLeast(0)).apply()
    }
}

data class GuestAccessCopy(
    val loginNav: String,
    val loginSignup: String,
    val rules: String,
    val loginToPlaceBet: String,
    val backToLiveKeno: String,
    val menu: String,
    val appearance: String,
    val profile: String,
    val transactions: String,
    val support: String,
    val logout: String,
    val notifications: String,
    val termsOfUse: String,
    val privacyPolicy: String,
    val lockedForRoundPrefix: String
) {
    fun lockedForRound(roundNumber: Long): String = "$lockedForRoundPrefix KN$roundNumber"
}

fun guestAccessCopyFor(language: AppLanguage): GuestAccessCopy = when (language) {
    AppLanguage.EN -> GuestAccessCopy(
        loginNav = "Login",
        loginSignup = "Login / Sign up",
        rules = "Rules",
        loginToPlaceBet = "Log in to place your bet",
        backToLiveKeno = "Live Keno",
        menu = "Menu",
        appearance = "Appearance",
        profile = "Profile",
        transactions = "Transactions",
        support = "Customer Support",
        logout = "Logout",
        notifications = "Notifications",
        termsOfUse = "Terms of Use",
        privacyPolicy = "Privacy Policy",
        lockedForRoundPrefix = "Locked for Round"
    )
    AppLanguage.SORANI -> GuestAccessCopy(
        loginNav = "چوونەژوورەوە",
        loginSignup = "چوونەژوورەوە / خۆتۆمارکردن",
        rules = "یاساکانی یاری",
        loginToPlaceBet = "بچۆ ژوورەوە بۆ دانانی گرەوەکەت",
        backToLiveKeno = "کینۆی ڕاستەوخۆ",
        menu = "مێنۆ",
        appearance = "ڕووناکی / تاریک",
        profile = "پڕۆفایل",
        transactions = "مامەڵەکان",
        support = "پشتگیری کڕیاران",
        logout = "چوونەدەرەوە",
        notifications = "ئاگادارکردنەوەکان",
        termsOfUse = "مەرجەکانی بەکارهێنان",
        privacyPolicy = "سیاسەتی نهێنی",
        lockedForRoundPrefix = "تۆماردەکرێت بۆ گەڕی"
    )
    AppLanguage.BADINI -> GuestAccessCopy(
        loginNav = "چوونا ژوور",
        loginSignup = "چوونا ژوور / تۆمارکرن",
        rules = "یاسایێن یاریێ",
        loginToPlaceBet = "بچۆ ژوور بۆ دانانا گرەوێ خۆ",
        backToLiveKeno = "کینۆیا لایڤ",
        menu = "مێنیو",
        appearance = "ڕۆناهی / تاری",
        profile = "پڕۆفایل",
        transactions = "مامەلە",
        support = "پشتگیریا کریاران",
        logout = "دەرکەفتن",
        notifications = "ئاگەهداری",
        termsOfUse = "مەرجێن بکارئینانێ",
        privacyPolicy = "سیاسەتا نهێنیێ",
        lockedForRoundPrefix = "تۆماردبیت بۆ گەڕا"
    )
    AppLanguage.ARABIC -> GuestAccessCopy(
        loginNav = "دخول",
        loginSignup = "تسجيل الدخول / إنشاء حساب",
        rules = "القواعد",
        loginToPlaceBet = "سجّل الدخول لوضع رهانك",
        backToLiveKeno = "كينو مباشر",
        menu = "القائمة",
        appearance = "المظهر",
        profile = "الملف الشخصي",
        transactions = "المعاملات",
        support = "دعم العملاء",
        logout = "تسجيل الخروج",
        notifications = "الإشعارات",
        termsOfUse = "شروط الاستخدام",
        privacyPolicy = "سياسة الخصوصية",
        lockedForRoundPrefix = "مثبت للجولة"
    )
}

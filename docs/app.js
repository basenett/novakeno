import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getDoc,
  setDoc,
  updateDoc,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { KenoStudioRenderer } from './keno-studio.js';

// Shared Firebase Project & Named Firestore Database (synced 1:1 with NovaKeno Android!)
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAf9mQBCfIHebfTYDw15zVCxwosoHyy3ck',
  authDomain: 'gen-lang-client-0573799413.firebaseapp.com',
  projectId: 'gen-lang-client-0573799413',
  storageBucket: 'gen-lang-client-0573799413.firebasestorage.app',
  messagingSenderId: '197618615495',
  appId: '1:197618615495:android:d64f3b061560bbb9adeae2'
};
const FIRESTORE_DB_ID = 'ai-studio-android-novakeno-7555865c-4673-42f0-989a-4a9311007d84';
const BOOTSTRAP_ADMIN_EMAIL = 'rayanitawfiq@gmail.com';
const MIN_STAKE_IQD = 1000;
const MAX_STAKE_IQD = 1850000;
const MIN_WALLET_IQD = 5000;
const MAX_WALLET_IQD = 5000000;
const DRAW_BALL_INTERVAL_MS = 2700;

const SYSTEM_ODDS = {
  1: { 1: 3.8 },
  2: { 1: 1, 2: 10 },
  3: { 2: 2, 3: 45 },
  4: { 2: 1, 3: 10, 4: 80 },
  5: { 2: 1, 3: 3, 4: 30, 5: 120 },
  6: { 3: 2, 4: 15, 5: 60, 6: 500 },
  7: { 0: 1, 3: 2, 4: 4, 5: 20, 6: 80, 7: 1000 },
  8: { 0: 1, 4: 5, 5: 15, 6: 50, 7: 200, 8: 2000 },
  9: { 0: 2, 4: 2, 5: 10, 6: 25, 7: 125, 8: 1000, 9: 5000 },
  10: { 0: 2, 5: 5, 6: 30, 7: 100, 8: 300, 9: 2000, 10: 10000 }
};
const ALL_IN_ODDS = { 1: 3.8, 2: 15, 3: 68, 4: 310, 5: 1473, 6: 7365, 7: 38930, 8: 218600, 9: 500000, 10: 1000000 };
const NONE_IN_ODDS = { 1: 1.27, 2: 1.7, 3: 2.28, 4: 3.08, 5: 4.18, 6: 5.7, 7: 7.81, 8: 10, 9: 14, 10: 20 };

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});
const db = getFirestore(app, FIRESTORE_DB_ID);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const roundNumbersCache = new Map(); // roundNumber -> number[20]
const roundFetchInFlight = new Set();
const settledRoundsDone = new Set();

const state = {
  user: null,
  profile: null,
  isAdmin: false,
  tickets: [],
  rounds: [],
  walletRequests: [],
  adminWalletRequests: [],
  adminUsers: [],
  config: {
    roundDurationSeconds: 180,
    happyHourMultiplier: 1.0,
    autoDrawEnabled: true,
    proModeBannerText: 'LIVE 3-MINUTE KENO STUDIO',
    maintenanceMode: false
  },
  globalRoundNumber: 839859,
  drawingRoundNumber: null,
  secondsRemaining: 180,
  selectedNumbers: new Set([6, 7, 67, 77]),
  randomCount: 5,
  betType: 'SYSTEM',
  stake: 1000,
  stagedDrafts: [],
  oneClickBet: false,
  isPlacingBet: false,
  isDrawing: false,
  revealedBalls: [],
  outcomeTab: 'table',
  historyTab: 'bets',
  dashPage: 'overview',
  depositMethod: 'ZainCash',
  withdrawMethod: 'ZainCash',
  showTop3: false,
  zoomCam: false,
  pendingSignupName: null,
  pendingPromoCode: null,
  unsubs: []
};

let studioRenderer = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatIqd(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} IQD`;
}

function drawTwentyInOrder() {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  const out = [];
  for (let i = 0; i < 20; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function maxMultiplierFor(picksCount, betType, boost = 1) {
  let base = 0;
  if (betType === 'SYSTEM') base = Math.max(0, ...Object.values(SYSTEM_ODDS[picksCount] || { 0: 0 }));
  else if (betType === 'ALL_IN') base = ALL_IN_ODDS[picksCount] || 0;
  else base = NONE_IN_ODDS[picksCount] || 0;
  return Math.round(Math.min(1000000, base * boost) * 100) / 100;
}

function calcMultiplier(picksCount, hits, betType, boost = 1, finished = true) {
  let base = 0;
  if (betType === 'SYSTEM') base = (SYSTEM_ODDS[picksCount] && SYSTEM_ODDS[picksCount][hits]) || 0;
  else if (betType === 'ALL_IN') base = hits === picksCount ? (ALL_IN_ODDS[picksCount] || 0) : 0;
  else base = finished && hits === 0 ? (NONE_IN_ODDS[picksCount] || 0) : 0;
  return Math.round(Math.min(1000000, base * boost) * 100) / 100;
}

function setBanner(msg) {
  const el = document.getElementById('arena-status-banner');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

function setSlipError(msg) {
  const el = document.getElementById('slip-error-msg');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

// --- I18N (ENGLISH, KURDISH SORANI, KURDISH BADINI, ARABIC) & DARK/LIGHT THEME ---
const I18N = {
  en: {
    dir: 'ltr',
    shortLabel: 'EN',
    darkLabel: 'Dark',
    lightLabel: 'Light',
    headlineHtml: 'Live Keno.<br />Every 3 minutes.',
    subtitle: 'Pick your numbers and play live IQD draws.',
    continueGoogle: 'Continue with Google',
    newHereBonus: 'New here? Get 25,000 IQD bonus',
    footerPrefix: '18+ · Play responsibly · ',
    terms: 'Terms',
    privacy: 'Privacy',
    bonusTitle: 'Claim 25,000 IQD Bonus',
    bonusCopy: 'New accounts receive 25,000 IQD automatically upon Google Sign-In.',
    nicknamePlaceholder: 'Nickname (Optional)',
    promoPlaceholder: 'Promo Code (Optional)',
    termsTitle: 'Terms & Conditions',
    privacyTitle: 'Privacy Policy',
    termsBodyHtml: `
      <h4>18+ Age Requirement</h4>
      <p>NovaKeno is strictly forbidden for anyone under 18 years of age. Play responsibly.</p>
      <h4>Real Keno Gameplay</h4>
      <p>Place IQD wagers (1,000 to 1,850,000 IQD) and win IQD payouts in synchronized 3-minute studio rounds.</p>
      <p style="color:#8e8e93">© 2026 NovaKeno. All Rights Reserved.</p>
    `,
    privacyBodyHtml: `
      <h4>Google Identity</h4>
      <p>NovaKeno authenticates solely via Google Sign-In and Firebase Authentication without storing passwords.</p>
      <h4>Data Sync &amp; Protection</h4>
      <p>Your profile, IQD balance, and ticket records are encrypted and synced in Cloud Firestore across Android and Web. Users under 18 are prohibited.</p>
      <p style="color:#8e8e93">© 2026 NovaKeno. All Rights Reserved.</p>
    `,
    done: 'Done',
    navArena: 'Live Keno',
    navDashboard: 'Dashboard',
    navAdmin: 'Admin Pro',
    balancePrefix: 'BALANCE:',
    promoChip: 'PROMO',
    liveSyncPill: 'LIVE 3M SYNC',
    liveNowPill: 'LIVE NOW',
    zoomCamBtn: 'ZOOM CAM',
    phasePlaceBets: 'PLACE YOUR BETS',
    phaseDrawing: 'DRAWING IN PROGRESS',
    liveDrawLabel: 'LIVE DRAW',
    lastGameResult: 'LAST GAME RESULT',
    totalLabel: 'TOTAL',
    noWinsYet: 'No wins recorded yet.',
    activeSetsTitle: (count) => `★ MY ACTIVE SETS (${count}) • AUTO-SORTED BY LUCK`,
    winWord: 'WIN',
    hitsWord: 'Hits',
    selectNumbers: 'SELECT NUMBERS',
    slipChip: (n) => `SLIP (${n})`,
    betSystem: 'SYSTEM BET',
    betAllIn: 'ALL TO BE DRAWN',
    betNoneIn: 'ALL NOT TO BE DRAWN',
    quickRandom: 'RANDOM',
    quickCount: 'COUNT',
    quickPerimeter: 'PERIMETER',
    quickCenter: 'CENTER',
    clearBtn: 'CLEAR',
    confirmBtn: (n) => `CONFIRM (${n})`,
    betOneClickBtn: (amt) => `BET (${amt})`,
    tabTable: 'TABLE',
    tabOdds: 'ODDS',
    tabStats: 'STATS',
    ballsWord: 'Balls',
    allLabel: 'ALL',
    noneLabel: 'NONE',
    emptyStats: 'Play or wait for 1+ live round to populate stats.',
    tabBetHistory: 'BET HISTORY',
    tabLastResults: 'LAST RESULTS',
    tabLastWins: 'LAST WINS',
    emptyBets: 'No bets placed yet (min 1,000 IQD).',
    emptyWins: 'No wins yet.',
    statusPending: 'PENDING',
    statusApproved: 'APPROVED',
    statusRejected: 'REJECTED',
    slipTitle: (n) => `BET SLIP (${n} SETS)`,
    addAnotherSet: '+ ADD SELECTION (BUY ANOTHER SET)',
    oneClickBet: 'One-click Bet',
    stakeRangeHint: '(Min 1,000 - 1,850,000 IQD)',
    totalStakeLabel: (amt) => `Total Stake: ${amt}`,
    maxWinLabel: (amt) => `Max Win: ${amt}`,
    placeBetBtn: 'PLACE A BET',
    placingBtn: 'PLACING...',
    acceptedOnRound: (r) => `Accepted on Round KN${r}`,
    maxMultLabel: (m) => `Max x${m}`,
    promoModalTitle: 'Redeem Promo Code',
    promoModalCopy: 'Enter a NovaKeno promo code to claim bonus virtual IQD.',
    closeBtn: 'Close',
    redeemBtn: 'Redeem',
    creditedSuffix: 'credited!',
    redeemFailed: 'Redeem failed',
    dashOverview: 'Overview',
    dashDeposit: 'Deposit',
    dashWithdraw: 'Withdraw',
    dashPrefsTitle: 'Language & Theme',
    dashRedeemPromo: 'Redeem Promo',
    dashSignOut: 'Sign Out',
    roleProPlayer: 'PRO PLAYER',
    roleAdminPro: 'ADMIN PRO',
    dashBalance: 'IQD Balance',
    dashWinRate: 'Win Rate',
    dashBestMult: 'Best Mult',
    dashNet: 'Net P/L',
    dashWalletHistoryTitle: 'Recent Deposit & Withdraw',
    dashLedgerTitle: 'Ticket Ledger',
    emptyWalletReq: 'No deposit or withdraw requests yet.',
    emptyDepositReq: 'No deposit history yet.',
    emptyWithdrawReq: 'No withdrawal history yet.',
    emptyTickets: 'No Keno tickets yet.',
    typeDeposit: 'DEPOSIT',
    typeWithdraw: 'WITHDRAW',
    depositTitle: 'Deposit IQD',
    depositCopy: 'Select a payment method, enter the IQD amount (5,000 – 5,000,000 IQD), and submit your transfer details.',
    depositBalLabel: 'Current Balance',
    depositAmtLabel: 'Amount (IQD)',
    depositAcctLabel: 'Sender Phone / Wallet Number',
    depositNoteLabel: 'Transfer Reference (Optional)',
    depositNotePlaceholder: 'TXN / Receipt ID',
    depositSubmitBtn: 'Submit Deposit Request',
    depositHistoryTitle: 'Deposit History',
    withdrawTitle: 'Withdraw IQD',
    withdrawCopy: 'Request a fast IQD payout to your wallet (min 5,000 IQD). Funds are reserved immediately while pending review.',
    withdrawBalLabel: 'Available to Withdraw',
    withdrawAmtLabel: 'Withdraw Amount (IQD)',
    withdrawAcctLabel: 'Recipient Wallet / Phone Number',
    withdrawNoteLabel: 'Note (Optional)',
    withdrawNotePlaceholder: 'Account holder name',
    withdrawSubmitBtn: 'Request Withdrawal',
    withdrawHistoryTitle: 'Withdrawal History',
    backBtn: '← Back',
    adminHeading: 'Admin Pro Command',
    adminSubheading: 'Live Studio • Promo Codes • Player Economy',
    adminDurLabel: 'Round Cycle Duration (30s - 300s):',
    adminBoostLabel: 'Pro Boost Multiplier',
    adminSaveBtn: 'Save Live Settings',
    adminWalletReqTitle: 'Deposit & Withdraw Requests',
    adminNoWalletReq: 'No deposit or withdraw requests.',
    adminApprove: 'Approve',
    adminReject: 'Reject',
    adminPromoTitle: 'Create IQD Promo Code',
    adminPromoBtn: 'Publish Promo Code',
    adminPlayersTitle: 'Players',
    gamesWord: 'Games',
    grant5kBtn: '+5,000 IQD',
    errMaxNumbers: 'Maximum 10 numbers per set',
    errSelectRange: 'Select 1 to 10 numbers first',
    errSignInFirst: 'Please sign in with Google first.',
    errProfileSyncing: 'Player profile is still syncing. Try again in a moment.',
    errMaintenance: 'Studio is currently in Maintenance Mode.',
    errAddSetFirst: 'Add at least 1 number set before placing a bet.',
    errSetCountRange: 'Each set must contain 1 to 10 numbers.',
    errStakeRange: 'Stake must be between 1,000 and 1,850,000 IQD per set.',
    errInsufficientNeed: (amt) => `Insufficient balance (Need ${amt}).`,
    errBetFailed: 'Bet failed',
    msgSetsLocked: (count, r) => `${count} set(s) locked for Round KN${r}!`,
    msgRoundWon: (r, amt) => `Round KN${r} Won ${amt}!`,
    errDepositRange: 'Deposit amount must be 5,000 – 5,000,000 IQD.',
    errValidSenderAcct: 'Enter a valid sender phone / wallet number (min 4 chars).',
    msgDepositSent: (amt) => `Deposit request (${amt}) submitted! Status: PENDING`,
    errDepositFailed: 'Deposit request failed',
    errWithdrawRange: 'Withdraw amount must be 5,000 – 5,000,000 IQD.',
    errInsufficientAvail: (amt) => `Insufficient balance (Available: ${amt}).`,
    errValidRecipientAcct: 'Enter a valid recipient wallet / phone number.',
    msgWithdrawSent: (amt) => `Withdrawal request (${amt}) sent! Reserved & pending approval.`,
    errWithdrawFailed: 'Withdrawal failed',
    msgWalletResolved: (st) => `Wallet request ${st}`,
    msgAdminSaved: 'Admin Live Settings saved',
    msgPromoPublished: (code, amt) => `Promo ${code} (${amt}) published!`,
    msgGranted5k: 'Granted +5,000 IQD'
  },
  ckb: {
    dir: 'rtl',
    shortLabel: 'سۆرانی',
    darkLabel: 'تاریک',
    lightLabel: 'ڕووناک',
    headlineHtml: 'کینۆی ڕاستەوخۆ.<br />هەر ٣ خولەک جارێک.',
    subtitle: 'ژمارەکانت هەڵبژێرە و یاری ڕاکێشانی ڕاستەوخۆی دینار بکە.',
    continueGoogle: 'بەردەوامبە لەگەڵ گووگڵ',
    newHereBonus: 'نوێیت لێرە؟ بۆنەسی ٢٥,٠٠٠ دینار وەربگرە',
    footerPrefix: '١٨+ · بەرپرسانە یاری بکە · ',
    terms: 'مەرجەکان',
    privacy: 'نهێنی',
    bonusTitle: 'بۆنەسی ٢٥,٠٠٠ دینار وەربگرە',
    bonusCopy: 'هەژمارە نوێیەکان لەگەڵ چوونەژوورەوە بە گووگڵ ڕاستەوخۆ ٢٥,٠٠٠ دینار وەردەگرن.',
    nicknamePlaceholder: 'نازناو (ئارەزوومەندانە)',
    promoPlaceholder: 'کۆدی پرۆمۆ (ئارەزوومەندانە)',
    termsTitle: 'مەرج و ڕێساکان',
    privacyTitle: 'سیاسەتی نهێنی',
    termsBodyHtml: `
      <h4>مەرجی تەمەنی ١٨+</h4>
      <p>بەکارهێنانی NovaKeno بە تەواوی قەدەغەیە بۆ کەسانی خوار تەمەنی ١٨ ساڵ. بەرپرسانە یاری بکە.</p>
      <h4>یاری ڕاستەقینەی کینۆ</h4>
      <p>بە دیناری عێراقی (١,٠٠٠ تا ١,٨٥٠,٠٠٠ دینار) گرەو بکە و لە گەڕە ٣ خولەکییە هاوکاتەکاندا ببەرەوە.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەموو مافەکان پارێزراون.</p>
    `,
    privacyBodyHtml: `
      <h4>ناسنامەی گووگڵ</h4>
      <p>NovaKeno تەنها لە ڕێگەی Google Sign-In و Firebase Authentication کاردەکات و هیچ وشەی نهێنییەک هەڵناگرێت.</p>
      <h4>هاوکاتکردن و پاراستنی زانیاری</h4>
      <p>پرۆفایل، باڵانسی دینار و بلیتەکانت لە Cloud Firestore پارێزراون لە نێوان ئەندرۆید و وێبدا. خوار ١٨ ساڵ قەدەغەیە.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەموو مافەکان پارێزراون.</p>
    `,
    done: 'تەواو',
    navArena: 'کینۆی ڕاستەوخۆ',
    navDashboard: 'داشبۆرد',
    navAdmin: 'ئەدمین پرۆ',
    balancePrefix: 'باڵانس:',
    promoChip: 'پرۆمۆ',
    liveSyncPill: 'هاوکاتی ٣ خولەک',
    liveNowPill: 'ئێستا ڕاستەوخۆ',
    zoomCamBtn: 'کامێرای زووم',
    phasePlaceBets: 'گرەوەکانت بکە',
    phaseDrawing: 'ڕاکێشان بەردەوامە',
    liveDrawLabel: 'ڕاکێشانی ڕاستەوخۆ',
    lastGameResult: 'ئەنجامی گەڕی پێشوو',
    totalLabel: 'کۆی گشتی',
    noWinsYet: 'هێشتا هیچ بردنەوەیەک نییە.',
    activeSetsTitle: (count) => `★ سێتە چالاکەکانم (${count}) • ڕیزبەندی بەخت`,
    winWord: 'بردنەوە',
    hitsWord: 'لێدان',
    selectNumbers: 'ژمارەکان هەڵبژێرە',
    slipChip: (n) => `بلیت (${n})`,
    betSystem: 'گرەوی سیستەم',
    betAllIn: 'هەموویان دەربچن',
    betNoneIn: 'هیچیان دەرنەچن',
    quickRandom: 'هەڕەمەکی',
    quickCount: 'ژمارە',
    quickPerimeter: 'چوارچێوە',
    quickCenter: 'ناوەڕاست',
    clearBtn: 'سڕینەوە',
    confirmBtn: (n) => `دڵنیاکردنەوە (${n})`,
    betOneClickBtn: (amt) => `گرەو (${amt})`,
    tabTable: 'خشتە',
    tabOdds: 'نرخەکان',
    tabStats: 'ئامار',
    ballsWord: 'تۆپ',
    allLabel: 'هەمووی',
    noneLabel: 'هیچی',
    emptyStats: 'گەڕێک یاری بکە یان چاوەڕێ بکە بۆ بینینی ئامارەکان.',
    tabBetHistory: 'مێژووی گرەو',
    tabLastResults: 'دوایین ئەنجامەکان',
    tabLastWins: 'دوایین بردنەوەکان',
    emptyBets: 'هێشتا هیچ گرەوێک نەکراوە (کەمترین ١,٠٠٠ دینار).',
    emptyWins: 'هێشتا هیچ بردنەوەیەک نییە.',
    statusPending: 'چاوەڕوان',
    statusApproved: 'پەسەندکراو',
    statusRejected: 'ڕەتکراوە',
    slipTitle: (n) => `بلیتی گرەو (${n} سێت)`,
    addAnotherSet: '+ سێتێکی تر زیاد بکە',
    oneClickBet: 'گرەوی یەک کلیک',
    stakeRangeHint: '(١,٠٠٠ – ١,٨٥٠,٠٠٠ دینار)',
    totalStakeLabel: (amt) => `کۆی گرەو: ${amt}`,
    maxWinLabel: (amt) => `زۆرترین بردنەوە: ${amt}`,
    placeBetBtn: 'گرەو بکە',
    placingBtn: 'دەنێردرێت...',
    acceptedOnRound: (r) => `پەسەندکراو بۆ گەڕی KN${r}`,
    maxMultLabel: (m) => `زۆرترین x${m}`,
    promoModalTitle: 'کۆدی پرۆمۆ بەکاربهێنە',
    promoModalCopy: 'کۆدی پرۆمۆی NovaKeno بنووسە بۆ وەرگرتنی دیاری دینار.',
    closeBtn: 'داخستن',
    redeemBtn: 'چالاککردن',
    creditedSuffix: 'خرایە سەر باڵانس!',
    redeemFailed: 'چالاککردن سەرکەوتوو نەبوو',
    dashOverview: 'گشتی',
    dashDeposit: 'پارەدانان (Deposit)',
    dashWithdraw: 'ڕاکێشان (Withdraw)',
    dashPrefsTitle: 'زمان و ڕووکار',
    dashRedeemPromo: 'کۆدی پرۆمۆ',
    dashSignOut: 'دەرچوون',
    roleProPlayer: 'یاریزانی پرۆ',
    roleAdminPro: 'ئەدمین پرۆ',
    dashBalance: 'باڵانسی دینار',
    dashWinRate: 'ڕێژەی بردنەوە',
    dashBestMult: 'باشترین لێکدان',
    dashNet: 'قازانج / زیان',
    dashWalletHistoryTitle: 'دوایین پارەدانان و ڕاکێشانەکان',
    dashLedgerTitle: 'تۆماری بلیتەکان',
    emptyWalletReq: 'هێشتا هیچ داواکارییەکی پارەدانان یان ڕاکێشان نییە.',
    emptyDepositReq: 'هێشتا مێژووی پارەدانان نییە.',
    emptyWithdrawReq: 'هێشتا مێژووی ڕاکێشان نییە.',
    emptyTickets: 'هێشتا هیچ بلیتێکی کینۆ نییە.',
    typeDeposit: 'پارەدانان',
    typeWithdraw: 'ڕاکێشان',
    depositTitle: 'پارەدانان (Deposit IQD)',
    depositCopy: 'ڕێگای پارەدان هەڵبژێرە، بڕی دینار بنووسە (٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار) و زانیاری ناردنەکە بنێرە.',
    depositBalLabel: 'باڵانسی ئێستا',
    depositAmtLabel: 'بڕ (دینار)',
    depositAcctLabel: 'ژمارەی مۆبایل / جزدانەکەت',
    depositNoteLabel: 'کۆدی گواستنەوە (ئارەزوومەندانە)',
    depositNotePlaceholder: 'ژمارەی پسوڵە / حەواڵە',
    depositSubmitBtn: 'ناردنی داواکاری پارەدانان',
    depositHistoryTitle: 'مێژووی پارەدانان',
    withdrawTitle: 'ڕاکێشانی پارە (Withdraw IQD)',
    withdrawCopy: 'داوای ڕاکێشانی خێرای دینار بکە بۆ جزدانەکەت (کەمترین ٥,٠٠٠ دینار). بڕەکە تەرخان دەکرێت تا پەسەند دەکرێت.',
    withdrawBalLabel: 'بەردەست بۆ ڕاکێشان',
    withdrawAmtLabel: 'بڕی ڕاکێشان (دینار)',
    withdrawAcctLabel: 'ژمارەی مۆبایل / جزدانی وەرگر',
    withdrawNoteLabel: 'تێبینی (ئارەزوومەندانە)',
    withdrawNotePlaceholder: 'ناوی خاوەن هەژمار',
    withdrawSubmitBtn: 'ناردنی داواکاری ڕاکێشان',
    withdrawHistoryTitle: 'مێژووی ڕاکێشان',
    backBtn: '→ گەڕانەوە',
    adminHeading: 'پانێڵی ئەدمین پرۆ',
    adminSubheading: 'ستۆدیۆی ڕاستەوخۆ • پرۆمۆ کۆد • ئابووری یاری',
    adminDurLabel: 'ماوەی گەڕ (٣٠ – ٣٠٠ چرکە):',
    adminBoostLabel: 'زیادکردنی لێکدان (Boost)',
    adminSaveBtn: 'پاشەکەوتکردنی ڕێکخستنەکان',
    adminWalletReqTitle: 'داواکاری پارەدانان و ڕاکێشان',
    adminNoWalletReq: 'هیچ داواکارییەک نییە.',
    adminApprove: 'پەسەندکردن',
    adminReject: 'ڕەتکردنەوە',
    adminPromoTitle: 'دروستکردنی کۆدی پرۆمۆ',
    adminPromoBtn: 'بڵاوکردنەوەی کۆدی پرۆمۆ',
    adminPlayersTitle: 'یاریزانەکان',
    gamesWord: 'یاری',
    grant5kBtn: '+٥,٠٠٠ دینار',
    errMaxNumbers: 'زۆرترین ١٠ ژمارە بۆ هەر سێتێک',
    errSelectRange: 'سەرەتا ١ تا ١٠ ژمارە هەڵبژێرە',
    errSignInFirst: 'تکایە سەرەتا بە گووگڵ بچۆ ژوورەوە.',
    errProfileSyncing: 'پرۆفایل خەریکە هاوکات دەبێت، کەمێکی تر هەوڵ بدەوە.',
    errMaintenance: 'ستۆدیۆ لە دۆخی چاکسازیدایە.',
    errAddSetFirst: 'لانیکەم ١ سێتی ژمارە زیاد بکە پێش گرەوکردن.',
    errSetCountRange: 'هەر سێتێک دەبێت ١ تا ١٠ ژمارە لەخۆ بگرێت.',
    errStakeRange: 'گرەو دەبێت لە نێوان ١,٠٠٠ تا ١,٨٥٠,٠٠٠ دینار بێت.',
    errInsufficientNeed: (amt) => `باڵانس بەش ناکات (پێویستت بە ${amt} هەیە).`,
    errBetFailed: 'گرەو سەرکەوتوو نەبوو',
    msgSetsLocked: (count, r) => `${count} سێت بۆ گەڕی KN${r} تۆمارکرا!`,
    msgRoundWon: (r, amt) => `لە گەڕی KN${r} بڕی ${amt} ت بردەوە!`,
    errDepositRange: 'بڕی پارەدانان دەبێت ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بێت.',
    errValidSenderAcct: 'ژمارەی مۆبایل یان جزدانی دروست بنووسە (کەمترین ٤ پیت/ژمارە).',
    msgDepositSent: (amt) => `داواکاری پارەدانان (${amt}) نێردرا! دۆخ: چاوەڕوان`,
    errDepositFailed: 'ناردنی داواکاری پارەدانان سەرکەوتوو نەبوو',
    errWithdrawRange: 'بڕی ڕاکێشان دەبێت ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بێت.',
    errInsufficientAvail: (amt) => `باڵانس بەش ناکات (بەردەست: ${amt}).`,
    errValidRecipientAcct: 'ژمارەی جزدانی وەرگر یان مۆبایل بنووسە.',
    msgWithdrawSent: (amt) => `داواکاری ڕاکێشان (${amt}) نێردرا! لە چاوەڕوانی پەسەندکردندایە.`,
    errWithdrawFailed: 'ڕاکێشان سەرکەوتوو نەبوو',
    msgWalletResolved: (st) => `دۆخی داواکاری جزدان: ${st}`,
    msgAdminSaved: 'ڕێکخستنە ڕاستەوخۆکانی ئەدمین پاشەکەوت کران',
    msgPromoPublished: (code, amt) => `کۆدی ${code} (${amt}) بڵاوکرایەوە!`,
    msgGranted5k: '+٥,٠٠٠ دینار بەخشرا'
  },
  kmr: {
    dir: 'rtl',
    shortLabel: 'بادینی',
    darkLabel: 'تاری',
    lightLabel: 'ڕوناهی',
    headlineHtml: 'کینۆیا لایڤ.<br />هەر ٣ خولەکان.',
    subtitle: 'ژمارێن خو هەلبژێرە و یاریا دیناری ب شێوەیێ لایڤ بکە.',
    continueGoogle: 'دگەل گۆگڵ بەردەوام بە',
    newHereBonus: 'تۆ ل ڤێرێ نوی ی؟ دیاریا ٢٥,٠٠٠ دینار وەربگرە',
    footerPrefix: '١٨+ · بەرپرسانە یاری بکە · ',
    terms: 'مەرج',
    privacy: 'نهێنی',
    bonusTitle: 'دیاریا ٢٥,٠٠٠ دینار وەربگرە',
    bonusCopy: 'هەژمارێن نوی دگەل چوونا ژوور ب گۆگڵ ئێکسەر ٢٥,٠٠٠ دیناران وەردگرن.',
    nicknamePlaceholder: 'نازناڤ (ب دڵێ تە)',
    promoPlaceholder: 'کۆدێ پرۆمۆ (ب دڵێ تە)',
    termsTitle: 'مەرج و یاسا',
    privacyTitle: 'پاراستنا نهێنیان',
    termsBodyHtml: `
      <h4>مەرجێ ژییێ ١٨+</h4>
      <p>بکارئینانا NovaKeno بۆ کەسێن ژ ١٨ سالیێ کێمتر ب تەمامی قەدەغەیە. بەرپرسانە یاری بکە.</p>
      <h4>یاریا کینۆیا دروست</h4>
      <p>ب دینارێ عێراقی (١,٠٠٠ هەتا ١,٨٥٠,٠٠٠ دینار) یاریێ بکە د گەڕێن ٣ خولەکی یێن لایڤ دا.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەمی ماف پاراستینە.</p>
    `,
    privacyBodyHtml: `
      <h4>ناسناما گۆگڵ</h4>
      <p>NovaKeno ب تنێ ب ڕێکا Google Sign-In و Firebase Authentication تە داخل دکەت بێی هەلگرتنا پەیڤا نهێنی.</p>
      <h4>پاراستنا زانیاریان</h4>
      <p>پرۆفایل، پارێ دیناری و تۆمارا سێتێن تە د Cloud Firestore دا ل سەر ئەندرۆید و وێبسایتی دهێنە پاراستن. ژ ١٨ سالیێ کێمتر قەدەغەیە.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەمی ماف پاراستینە.</p>
    `,
    done: 'باشە',
    navArena: 'کینۆیا لایڤ',
    navDashboard: 'داشبۆرد',
    navAdmin: 'ئەدمین پرۆ',
    balancePrefix: 'باڵانس:',
    promoChip: 'پرۆمۆ',
    liveSyncPill: 'لایف ٣ خولەک',
    liveNowPill: 'نۆکە لایڤ',
    zoomCamBtn: 'زۆم کام',
    phasePlaceBets: 'گرەوێ خو بکە',
    phaseDrawing: 'کێشان بەردەوامە',
    liveDrawLabel: 'کێشانا لایڤ',
    lastGameResult: 'ئەنجامێ گەڕا بوری',
    totalLabel: 'سەرجەم',
    noWinsYet: 'هێشتا چ بردن نینن.',
    activeSetsTitle: (count) => `★ سێتێن من یێن کارا (${count}) • ڕێزبەندا بەختی`,
    winWord: 'بردن',
    hitsWord: 'لێدان',
    selectNumbers: 'ژماران هەلبژێرە',
    slipChip: (n) => `بلیت (${n})`,
    betSystem: 'گرەوێ سیستەم',
    betAllIn: 'هەمی دەربکەڤن',
    betNoneIn: 'چ ژ وان دەرنەکەڤن',
    quickRandom: 'هەڕەمەکی',
    quickCount: 'ژمارە',
    quickPerimeter: 'چوارچێوە',
    quickCenter: 'ناڤەڕاست',
    clearBtn: 'ژێبرن',
    confirmBtn: (n) => `پشتڕاستکرن (${n})`,
    betOneClickBtn: (amt) => `گرەو (${amt})`,
    tabTable: 'خشتە',
    tabOdds: 'ڕێژە',
    tabStats: 'ئامار',
    ballsWord: 'تۆپ',
    allLabel: 'هەمی',
    noneLabel: 'چنە',
    emptyStats: 'گەڕەکێ یاری بکە یان چاڤەڕێ بە دا ئامار دیار بن.',
    tabBetHistory: 'تۆمارا گرەوان',
    tabLastResults: 'دوماهی ئەنجام',
    tabLastWins: 'دوماهی بردن',
    emptyBets: 'هێشتا چ گرەو نەهاتینە کرن (کێمترین ١,٠٠٠ دینار).',
    emptyWins: 'هێشتا چ بردن نینن.',
    statusPending: 'ل هێڤیێ',
    statusApproved: 'پەسەندکری',
    statusRejected: 'ڕەتکری',
    slipTitle: (n) => `سلیپا گرەوی (${n} سێت)`,
    addAnotherSet: '+ سێتەکێ دی زێدە بکە',
    oneClickBet: 'گرەو ب ئێک کلیک',
    stakeRangeHint: '(١,٠٠٠ – ١,٨٥٠,٠٠٠ دینار)',
    totalStakeLabel: (amt) => `کۆمێ گرەوی: ${amt}`,
    maxWinLabel: (amt) => `زۆرترین بردن: ${amt}`,
    placeBetBtn: 'گرەوی بکە',
    placingBtn: 'دهێتە هنارتن...',
    acceptedOnRound: (r) => `قەبیلکری بۆ گەڕا KN${r}`,
    maxMultLabel: (m) => `زۆرترین x${m}`,
    promoModalTitle: 'کۆدێ پرۆمۆ بکاربینە',
    promoModalCopy: 'کۆدێ پرۆمۆیێ NovaKeno بنڤیسە بۆ وەرگرتنا دیاریا دیناری.',
    closeBtn: 'گرتن',
    redeemBtn: 'چالاککرن',
    creditedSuffix: 'هاتە زێدەکرن!',
    redeemFailed: 'چالاککرن سەرنەکەفت',
    dashOverview: 'گشتی',
    dashDeposit: 'پارەدانان (Deposit)',
    dashWithdraw: 'ڕاکێشان (Withdraw)',
    dashPrefsTitle: 'زمان و شێوە',
    dashRedeemPromo: 'کۆدێ پرۆمۆ',
    dashSignOut: 'دەرکەتن',
    roleProPlayer: 'یاریزانێ پرۆ',
    roleAdminPro: 'ئەدمین پرۆ',
    dashBalance: 'باڵانسێ دینار',
    dashWinRate: 'ڕێژا بردنێ',
    dashBestMult: 'باشترین زێدەبوون',
    dashNet: 'قازانج / زیان',
    dashWalletHistoryTitle: 'دوایین پارەدانان و ڕاکێشان',
    dashLedgerTitle: 'تۆمارا سێتێن من',
    emptyWalletReq: 'هێشتا چ داخوازا پارەدانان یان ڕاکێشانێ نینە.',
    emptyDepositReq: 'هێشتا تۆمارا پارەدانانێ نینە.',
    emptyWithdrawReq: 'هێشتا تۆمارا ڕاکێشانێ نینە.',
    emptyTickets: 'هێشتا چ بلیتێن کینۆ نینن.',
    typeDeposit: 'پارەدانان',
    typeWithdraw: 'ڕاکێشان',
    depositTitle: 'پارەدانان (Deposit IQD)',
    depositCopy: 'ڕێکا پارەدانێ هەلبژێرە، بڕێ دینار بنڤیسە (٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار) و زانیاریان بنێرە.',
    depositBalLabel: 'باڵانسێ نوکە',
    depositAmtLabel: 'بڕ (دینار)',
    depositAcctLabel: 'ژمارا مۆبایل / جزدانێ تە',
    depositNoteLabel: 'کۆدێ حەواڵێ (ب دڵێ تە)',
    depositNotePlaceholder: 'ژمارا پسۆلە / حەواڵێ',
    depositSubmitBtn: 'ناردنا داخوازا پارەدانانێ',
    depositHistoryTitle: 'تۆمارا پارەدانانێ',
    withdrawTitle: 'ڕاکێشانا پارەی (Withdraw IQD)',
    withdrawCopy: 'داخوازا ڕاکێشانا بلەز یا دیناری بکە بۆ جزدانێ خو (کێمترین ٥,٠٠٠ دینار).',
    withdrawBalLabel: 'بەردەست بۆ ڕاکێشانێ',
    withdrawAmtLabel: 'بڕێ ڕاکێشانێ (دینار)',
    withdrawAcctLabel: 'ژمارا مۆبایل / جزدانێ وەرگری',
    withdrawNoteLabel: 'تێبینی (ب دڵێ تە)',
    withdrawNotePlaceholder: 'ناڤێ خودانێ هەژمارێ',
    withdrawSubmitBtn: 'ناردنا داخوازا ڕاکێشانێ',
    withdrawHistoryTitle: 'تۆمارا ڕاکێشانێ',
    backBtn: '→ زڤڕین',
    adminHeading: 'پانێڵا ئەدمین پرۆ',
    adminSubheading: 'ستۆدیۆیا لایڤ • کۆدێن پرۆمۆ • ئابووریا یاریێ',
    adminDurLabel: 'دەمێ گەڕێ (٣٠ – ٣٠٠ چرکە):',
    adminBoostLabel: 'زێدەکرنا قازانجێ (Boost)',
    adminSaveBtn: 'هەلگرتنا ڕێکخستنان',
    adminWalletReqTitle: 'داخوازێن پارەدانان و ڕاکێشانێ',
    adminNoWalletReq: 'چ داخواز نینن.',
    adminApprove: 'پەسەندکرن',
    adminReject: 'ڕەتکرن',
    adminPromoTitle: 'دروستکرنا کۆدێ پرۆمۆ',
    adminPromoBtn: 'بەلاڤکرنا کۆدێ پرۆمۆ',
    adminPlayersTitle: 'یاریزان',
    gamesWord: 'یاری',
    grant5kBtn: '+٥,٠٠٠ دینار',
    errMaxNumbers: 'زۆرترین ١٠ ژمارە بۆ هەر سێتەکێ',
    errSelectRange: 'بەری هینگێ ١ هەتا ١٠ ژماران هەلبژێرە',
    errSignInFirst: 'تکایە بەری هینگێ ب گۆگڵ وەرە ژوور.',
    errProfileSyncing: 'پرۆفایل خەریکە دگونجیت، پاش کێمەکێ دووبارە بکە.',
    errMaintenance: 'ستۆدیۆ نوکە د دۆخێ چاککرنێ دایە.',
    errAddSetFirst: 'بەری گرەوکرنێ ل کێمترین ١ سێت زێدە بکە.',
    errSetCountRange: 'هەر سێتەک دڤێت ١ هەتا ١٠ ژماران تێدا بن.',
    errStakeRange: 'گرەو دڤێت د ناڤبەرا ١,٠٠٠ و ١,٨٥٠,٠٠٠ دیناران دا بیت.',
    errInsufficientNeed: (amt) => `باڵانس بەس نینە (${amt} پێدڤییە).`,
    errBetFailed: 'گرەو سەرنەکەفت',
    msgSetsLocked: (count, r) => `${count} سێت بۆ گەڕا KN${r} هاتنە تۆمارکرن!`,
    msgRoundWon: (r, amt) => `د گەڕا KN${r} دا تە ${amt} بر!`,
    errDepositRange: 'بڕێ پارەدانانێ دڤێت ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.',
    errValidSenderAcct: 'ژمارا مۆبایل یان جزدانێ دروست بنڤیسە (کێمترین ٤ پیت).',
    msgDepositSent: (amt) => `داخوازا پارەدانانێ (${amt}) هاتە هنارتن! ل هێڤیێ یە`,
    errDepositFailed: 'داخوازا پارەدانانێ سەرنەکەفت',
    errWithdrawRange: 'بڕێ ڕاکێشانێ دڤێت ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.',
    errInsufficientAvail: (amt) => `باڵانس بەس نینە (بەردەست: ${amt}).`,
    errValidRecipientAcct: 'ژمارا جزدانێ وەرگری یان مۆبایلێ بنڤیسە.',
    msgWithdrawSent: (amt) => `داخوازا ڕاکێشانێ (${amt}) هاتە هنارتن! ل هێڤییا پەسەندکرنێ یە.`,
    errWithdrawFailed: 'ڕاکێشان سەرنەکەفت',
    msgWalletResolved: (st) => `داخوازا جزدانێ: ${st}`,
    msgAdminSaved: 'ڕێکخستنێن ئەدمین هاتنە هەلگرتن',
    msgPromoPublished: (code, amt) => `پرۆمۆ ${code} (${amt}) هاتە بەلاڤکرن!`,
    msgGranted5k: '+٥,٠٠٠ دینار هاتە دان'
  },
  ar: {
    dir: 'rtl',
    shortLabel: 'عربي',
    darkLabel: 'داكن',
    lightLabel: 'فاتح',
    headlineHtml: 'كينو مباشر.<br />كل ٣ دقائق.',
    subtitle: 'اختر أرقامك والعب سحوبات الدينار المباشرة.',
    continueGoogle: 'المتابعة باستخدام جوجل',
    newHereBonus: 'جديد هنا؟ احصل على مكافأة ٢٥,٠٠٠ دينار',
    footerPrefix: '١٨+ · العب بمسؤولية · ',
    terms: 'الشروط',
    privacy: 'الخصوصية',
    bonusTitle: 'احصل على مكافأة ٢٥,٠٠٠ دينار',
    bonusCopy: 'تحصل الحسابات الجديدة على ٢٥,٠٠٠ دينار تلقائياً عند تسجيل الدخول عبر جوجل.',
    nicknamePlaceholder: 'الاسم المستعار (اختياري)',
    promoPlaceholder: 'رمز الترويج (اختياري)',
    termsTitle: 'الشروط والأحكام',
    privacyTitle: 'سياسة الخصوصية',
    termsBodyHtml: `
      <h4>شرط العمر ١٨+</h4>
      <p>يُمنع منعاً باتاً استخدام NovaKeno لمن هم دون سن ١٨ عاماً. العب بمسؤولية.</p>
      <h4>لعبة كينو حقيقية</h4>
      <p>راهن بالدينار العراقي (من ١,٠٠٠ إلى ١,٨٥٠,٠٠٠ دينار) واربح في جولات متزامنة كل ٣ دقائق.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. جميع الحقوق محفوظة.</p>
    `,
    privacyBodyHtml: `
      <h4>هوية جوجل</h4>
      <p>يعتمد NovaKeno على تسجيل الدخول عبر جوجل وFirebase Authentication دون حفظ أي كلمات مرور.</p>
      <h4>مزامنة وحماية البيانات</h4>
      <p>تتم مزامنة ملفك ورصيدك بالدينار وتذاكرك بأمان عبر Cloud Firestore على أندرويد والويب. يُحظر الاستخدام لمن هم دون ١٨ عاماً.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. جميع الحقوق محفوظة.</p>
    `,
    done: 'تم',
    navArena: 'كينو مباشر',
    navDashboard: 'لوحة التحكم',
    navAdmin: 'الإدارة',
    balancePrefix: 'الرصيد:',
    promoChip: 'برومو',
    liveSyncPill: 'مباشر ٣ دقائق',
    liveNowPill: 'مباشر الآن',
    zoomCamBtn: 'زوم الكاميرا',
    phasePlaceBets: 'ضع رهاناتك',
    phaseDrawing: 'السحب جارٍ الآن',
    liveDrawLabel: 'السحب المباشر',
    lastGameResult: 'نتيجة الجولة السابقة',
    totalLabel: 'المجموع',
    noWinsYet: 'لا توجد أرباح مسجلة بعد.',
    activeSetsTitle: (count) => `★ تذاكري النشطة (${count}) • مرتبة حسب الحظ`,
    winWord: 'ربح',
    hitsWord: 'إصابات',
    selectNumbers: 'اختر الأرقام',
    slipChip: (n) => `القسيمة (${n})`,
    betSystem: 'رهان النظام',
    betAllIn: 'ظهور الكل',
    betNoneIn: 'عدم ظهور الكل',
    quickRandom: 'عشوائي',
    quickCount: 'العدد',
    quickPerimeter: 'المحيط',
    quickCenter: 'الوسط',
    clearBtn: 'مسح',
    confirmBtn: (n) => `تأكيد (${n})`,
    betOneClickBtn: (amt) => `رهان (${amt})`,
    tabTable: 'الجدول',
    tabOdds: 'المضاعفات',
    tabStats: 'الإحصائيات',
    ballsWord: 'كرات',
    allLabel: 'الكل',
    noneLabel: 'لا شيء',
    emptyStats: 'العب أو انتظر جولة مباشرة لعرض الإحصائيات.',
    tabBetHistory: 'سجل الرهانات',
    tabLastResults: 'آخر النتائج',
    tabLastWins: 'آخر الأرباح',
    emptyBets: 'لا توجد رهانات بعد (الحد الأدنى ١,٠٠٠ د.ع).',
    emptyWins: 'لا توجد أرباح بعد.',
    statusPending: 'قيد الانتظار',
    statusApproved: 'مقبول',
    statusRejected: 'مرفوض',
    slipTitle: (n) => `قسيمة الرهان (${n} مجموعات)`,
    addAnotherSet: '+ إضافة اختيار آخر',
    oneClickBet: 'رهان بنقرة واحدة',
    stakeRangeHint: '(١,٠٠٠ – ١,٨٥٠,٠٠٠ د.ع)',
    totalStakeLabel: (amt) => `إجمالي الرهان: ${amt}`,
    maxWinLabel: (amt) => `أقصى ربح: ${amt}`,
    placeBetBtn: 'تأكيد الرهان',
    placingBtn: 'جاري الإرسال...',
    acceptedOnRound: (r) => `مقبولة في الجولة KN${r}`,
    maxMultLabel: (m) => `أقصى x${m}`,
    promoModalTitle: 'استبدال رمز الترويج',
    promoModalCopy: 'أدخل رمز NovaKeno الترويجي للحصول على رصيد إضافي بالدينار.',
    closeBtn: 'إغلاق',
    redeemBtn: 'تفعيل',
    creditedSuffix: 'تمت إضافتها للرصيد!',
    redeemFailed: 'فشل تفعيل الرمز',
    dashOverview: 'نظرة عامة',
    dashDeposit: 'إيداع',
    dashWithdraw: 'سحب',
    dashPrefsTitle: 'اللغة والمظهر',
    dashRedeemPromo: 'تفعيل رمز',
    dashSignOut: 'تسجيل الخروج',
    roleProPlayer: 'لاعب محترف',
    roleAdminPro: 'إدارة برو',
    dashBalance: 'الرصيد بالدينار',
    dashWinRate: 'نسبة الفوز',
    dashBestMult: 'أعلى مضاعف',
    dashNet: 'صافي الربح/الخسارة',
    dashWalletHistoryTitle: 'أحدث عمليات الإيداع والسحب',
    dashLedgerTitle: 'سجل التذاكر',
    emptyWalletReq: 'لا توجد طلبات إيداع أو سحب بعد.',
    emptyDepositReq: 'لا يوجد سجل إيداعات بعد.',
    emptyWithdrawReq: 'لا يوجد سجل سحوبات بعد.',
    emptyTickets: 'لا توجد تذاكر كينو بعد.',
    typeDeposit: 'إيداع',
    typeWithdraw: 'سحب',
    depositTitle: 'إيداع دينار عراقي',
    depositCopy: 'اختر طريقة الدفع، وأدخل المبلغ بالدينار (٥,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع)، وأرسل تفاصيل التحويل.',
    depositBalLabel: 'الرصيد الحالي',
    depositAmtLabel: 'المبلغ (د.ع)',
    depositAcctLabel: 'رقم الهاتف / المحفظة المرسلة',
    depositNoteLabel: 'رقم الحوالة / الملاحظة (اختياري)',
    depositNotePlaceholder: 'رقم الإيصال / الحوالة',
    depositSubmitBtn: 'إرسال طلب الإيداع',
    depositHistoryTitle: 'سجل الإيداعات',
    withdrawTitle: 'سحب دينار عراقي',
    withdrawCopy: 'اطلب سحباً سريعاً إلى محفظتك (الحد الأدنى ٥,٠٠٠ د.ع). يتم حجز المبلغ فورياً لحين المراجعة.',
    withdrawBalLabel: 'المتاح للسحب',
    withdrawAmtLabel: 'مبلغ السحب (د.ع)',
    withdrawAcctLabel: 'رقم الهاتف / المحفظة المستلمة',
    withdrawNoteLabel: 'ملاحظة (اختياري)',
    withdrawNotePlaceholder: 'اسم صاحب الحساب',
    withdrawSubmitBtn: 'إرسال طلب السحب',
    withdrawHistoryTitle: 'سجل السحوبات',
    backBtn: '→ رجوع',
    adminHeading: 'لوحة الإدارة برو',
    adminSubheading: 'الاستوديو المباشر • رموز الترويج • اقتصاد اللاعبين',
    adminDurLabel: 'مدة الجولة (٣٠ – ٣٠٠ ثانية):',
    adminBoostLabel: 'مضاعف التعزيز (Boost)',
    adminSaveBtn: 'حفظ الإعدادات المباشرة',
    adminWalletReqTitle: 'طلبات الإيداع والسحب',
    adminNoWalletReq: 'لا توجد طلبات إيداع أو سحب.',
    adminApprove: 'موافقة',
    adminReject: 'رفض',
    adminPromoTitle: 'إنشاء رمز ترويجي بالدينار',
    adminPromoBtn: 'نشر رمز الترويج',
    adminPlayersTitle: 'اللاعبون',
    gamesWord: 'ألعاب',
    grant5kBtn: '+٥,٠٠٠ د.ع',
    errMaxNumbers: 'الحد الأقصى ١٠ أرقام لكل مجموعة',
    errSelectRange: 'اختر من ١ إلى ١٠ أرقام أولاً',
    errSignInFirst: 'يرجى تسجيل الدخول بحساب جوجل أولاً.',
    errProfileSyncing: 'جاري مزامنة الملف الشخصي، حاول بعد لحظة.',
    errMaintenance: 'الاستوديو في وضع الصيانة حالياً.',
    errAddSetFirst: 'أضف مجموعة أرقام واحدة على الأقل قبل الرهان.',
    errSetCountRange: 'يجب أن تحتوي كل مجموعة على ١ إلى ١٠ أرقام.',
    errStakeRange: 'الرهان يجب أن يكون بين ١,٠٠٠ و ١,٨٥٠,٠٠٠ د.ع.',
    errInsufficientNeed: (amt) => `الرصيد غير كافٍ (المطلوب ${amt}).`,
    errBetFailed: 'فشل إرسال الرهان',
    msgSetsLocked: (count, r) => `تم تثبيت ${count} تذكرة للجولة KN${r}!`,
    msgRoundWon: (r, amt) => `ربحت ${amt} في الجولة KN${r}!`,
    errDepositRange: 'يجب أن يكون مبلغ الإيداع ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.',
    errValidSenderAcct: 'أدخل رقم هاتف أو محفظة صحيحاً (٤ أحرف على الأقل).',
    msgDepositSent: (amt) => `تم إرسال طلب الإيداع (${amt})! الحالة: قيد الانتظار`,
    errDepositFailed: 'فشل إرسال طلب الإيداع',
    errWithdrawRange: 'يجب أن يكون مبلغ السحب ٥,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.',
    errInsufficientAvail: (amt) => `الرصيد غير كافٍ (المتاح: ${amt}).`,
    errValidRecipientAcct: 'أدخل رقم المحفظة أو الهاتف المستلم الصحيح.',
    msgWithdrawSent: (amt) => `تم إرسال طلب السحب (${amt})! قيد المراجعة.`,
    errWithdrawFailed: 'فشل طلب السحب',
    msgWalletResolved: (st) => `تحديث طلب المحفظة: ${st}`,
    msgAdminSaved: 'تم حفظ إعدادات الاستوديو المباشر',
    msgPromoPublished: (code, amt) => `تم نشر الرمز ${code} (${amt})!`,
    msgGranted5k: 'تمت إضافة +٥,٠٠٠ د.ع'
  }
};

let currentLang = (() => {
  try {
    const saved = localStorage.getItem('novakeno_lang');
    return saved && I18N[saved] ? saved : 'en';
  } catch (_) {
    return 'en';
  }
})();

let currentTheme = (() => {
  try {
    const saved = localStorage.getItem('novakeno_theme');
    return saved === 'light' ? 'light' : 'dark';
  } catch (_) {
    return 'dark';
  }
})();

function applyTheme(theme) {
  currentTheme = theme === 'light' ? 'light' : 'dark';
  document.body.classList.toggle('light-mode', currentTheme === 'light');
  try { localStorage.setItem('novakeno_theme', currentTheme); } catch (_) {}

  const t = I18N[currentLang] || I18N.en;
  const iconChar = currentTheme === 'dark' ? '☀' : '☾';
  const targetLabel = currentTheme === 'dark' ? t.lightLabel : t.darkLabel;

  const iconEl = document.getElementById('theme-toggle-icon');
  const labelEl = document.getElementById('theme-toggle-label');
  if (iconEl) iconEl.textContent = iconChar;
  if (labelEl) labelEl.textContent = targetLabel;

  const dIcon = document.getElementById('dash-theme-icon');
  const dLabel = document.getElementById('dash-theme-label');
  if (dIcon) dIcon.textContent = iconChar;
  if (dLabel) dLabel.textContent = targetLabel;
}

function betTypeLabel(type, t) {
  if (type === 'ALL_IN') return t.betAllIn;
  if (type === 'NONE_IN') return t.betNoneIn;
  return t.betSystem;
}

function statusLabel(st, t) {
  const s = (st || 'PENDING').toUpperCase();
  if (s === 'APPROVED') return t.statusApproved;
  if (s === 'REJECTED') return t.statusRejected;
  return t.statusPending;
}

function applyLanguage(lang) {
  currentLang = I18N[lang] ? lang : 'en';
  const t = I18N[currentLang];
  try { localStorage.setItem('novakeno_lang', currentLang); } catch (_) {}

  document.documentElement.dir = t.dir;
  document.documentElement.lang = currentLang;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  const headlineEl = document.getElementById('ios-headline');
  if (headlineEl) headlineEl.innerHTML = t.headlineHtml;
  setText('ios-subtitle', t.subtitle);
  setText('google-btn-text', t.continueGoogle);
  setText('btn-new-here-bonus', t.newHereBonus);
  setText('footer-age-prefix', t.footerPrefix);
  setText('btn-open-terms', t.terms);
  setText('btn-open-privacy', t.privacy);
  setText('lang-short-label', t.shortLabel);
  setText('bonus-modal-title', t.bonusTitle);
  setText('bonus-modal-copy', t.bonusCopy);
  setText('btn-google-signup', t.continueGoogle);
  setText('btn-accept-legal', t.done);

  const nickInput = document.getElementById('signup-nickname');
  if (nickInput) nickInput.placeholder = t.nicknamePlaceholder;
  const promoInput = document.getElementById('signup-promo');
  if (promoInput) promoInput.placeholder = t.promoPlaceholder;

  const navArena = document.querySelector('[data-nav="arena"]');
  const navDash = document.querySelector('[data-nav="dashboard"]');
  const navAdmin = document.getElementById('nav-tab-admin');
  if (navArena) navArena.textContent = t.navArena;
  if (navDash) navDash.textContent = t.navDashboard;
  if (navAdmin) navAdmin.textContent = t.navAdmin;

  // Arena, Studio, Grid & Slip localization
  setText('arena-bal-label', t.balancePrefix);
  setText('btn-open-promo', t.promoChip);
  setText('btn-toggle-zoom', t.zoomCamBtn);
  setText('select-numbers-title', t.selectNumbers);
  setText('opt-bet-system', t.betSystem);
  setText('opt-bet-all', t.betAllIn);
  setText('opt-bet-none', t.betNoneIn);
  setText('lbl-quick-random', t.quickRandom);
  setText('lbl-quick-count', t.quickCount);
  setText('lbl-quick-perimeter', t.quickPerimeter);
  setText('lbl-quick-center', t.quickCenter);
  setText('btn-clear-board', t.clearBtn);
  setText('tab-outcome-table', t.tabTable);
  setText('tab-outcome-odds', t.tabOdds);
  setText('tab-outcome-stats', t.tabStats);
  setText('tab-history-bets', t.tabBetHistory);
  setText('tab-history-results', t.tabLastResults);
  setText('tab-history-wins', t.tabLastWins);
  setText('btn-add-another-set', t.addAnotherSet);
  setText('slip-one-click-label', t.oneClickBet);
  setText('slip-stake-range', t.stakeRangeHint);
  if (!state.isPlacingBet) setText('btn-place-all-bets', t.placeBetBtn);
  setText('promo-modal-title', t.promoModalTitle);
  setText('promo-modal-copy', t.promoModalCopy);
  setText('btn-close-promo', t.closeBtn);
  setText('btn-redeem-promo', t.redeemBtn);

  // Dashboard & Deposit/Withdraw localization
  setText('dash-nav-overview', t.dashOverview);
  setText('dash-nav-deposit', t.dashDeposit);
  setText('dash-nav-withdraw', t.dashWithdraw);
  setText('btn-open-deposit-page', `+ ${t.dashDeposit}`);
  setText('btn-open-withdraw-page', t.dashWithdraw);
  setText('btn-dash-promo', t.dashRedeemPromo);
  setText('btn-sign-out', t.dashSignOut);
  setText('dash-prefs-title', t.dashPrefsTitle);
  setText('dash-lbl-balance', t.dashBalance);
  setText('dash-lbl-winrate', t.dashWinRate);
  setText('dash-lbl-bestmult', t.dashBestMult);
  setText('dash-lbl-net', t.dashNet);
  setText('dash-wallet-history-title', t.dashWalletHistoryTitle);
  setText('dash-ledger-title', t.dashLedgerTitle);

  setText('deposit-page-title', t.depositTitle);
  setText('deposit-page-copy', t.depositCopy);
  setText('deposit-bal-label', t.depositBalLabel);
  setText('deposit-amt-label', t.depositAmtLabel);
  setText('deposit-acct-label', t.depositAcctLabel);
  setText('deposit-note-label', t.depositNoteLabel);
  const depNoteInp = document.getElementById('deposit-note-input');
  if (depNoteInp) depNoteInp.placeholder = t.depositNotePlaceholder;
  setText('btn-submit-deposit', t.depositSubmitBtn);
  setText('deposit-history-title', t.depositHistoryTitle);
  setText('btn-deposit-back', t.backBtn);

  setText('withdraw-page-title', t.withdrawTitle);
  setText('withdraw-page-copy', t.withdrawCopy);
  setText('withdraw-bal-label', t.withdrawBalLabel);
  setText('withdraw-amt-label', t.withdrawAmtLabel);
  setText('withdraw-acct-label', t.withdrawAcctLabel);
  setText('withdraw-note-label', t.withdrawNoteLabel);
  const wdNoteInp = document.getElementById('withdraw-note-input');
  if (wdNoteInp) wdNoteInp.placeholder = t.withdrawNotePlaceholder;
  setText('btn-submit-withdraw', t.withdrawSubmitBtn);
  setText('withdraw-history-title', t.withdrawHistoryTitle);
  setText('btn-withdraw-back', t.backBtn);

  // Admin Pro localization
  setText('admin-heading', t.adminHeading);
  setText('admin-subheading', t.adminSubheading);
  setText('admin-lbl-duration', t.adminDurLabel);
  setText('admin-lbl-boost', t.adminBoostLabel);
  setText('btn-admin-save-config', t.adminSaveBtn);
  setText('admin-wallet-req-title', t.adminWalletReqTitle);
  setText('admin-promo-title', t.adminPromoTitle);
  setText('btn-admin-create-promo', t.adminPromoBtn);
  setText('admin-players-title', t.adminPlayersTitle);

  document.querySelectorAll('.ios-lang-option, .dash-lang-chip').forEach((opt) => {
    opt.classList.toggle('active', opt.dataset.lang === currentLang);
  });

  applyTheme(currentTheme);

  if (state.profile) {
    renderAll();
    renderAdminWalletRequests();
    renderAdminUsers();
  }
}

const langToggleBtn = document.getElementById('btn-lang-toggle');
const langMenu = document.getElementById('lang-menu');
langToggleBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = !langMenu?.classList.contains('hidden');
  langMenu?.classList.toggle('hidden', isOpen);
  langToggleBtn.setAttribute('aria-expanded', String(!isOpen));
});

document.querySelectorAll('.ios-lang-option').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    applyLanguage(btn.dataset.lang);
    langMenu?.classList.add('hidden');
    langToggleBtn?.setAttribute('aria-expanded', 'false');
  });
});

document.querySelectorAll('.dash-lang-chip').forEach((btn) => {
  btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
});

document.addEventListener('click', () => {
  if (langMenu && !langMenu.classList.contains('hidden')) {
    langMenu.classList.add('hidden');
    langToggleBtn?.setAttribute('aria-expanded', 'false');
  }
});

document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});
document.getElementById('btn-dash-theme-toggle')?.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});

applyLanguage(currentLang);

// --- MINIMAL AUTH FLOW & MODALS ---
function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/unauthorized-domain') {
    const host = window.location.hostname || 'your-github-domain';
    return `Domain "${host}" is not yet authorized in Firebase Auth. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  return err?.message || 'Sign-in failed. Please try again.';
}

async function handleGoogleLogin(isSignup = false) {
  const errBox = document.getElementById('auth-error-box');
  if (errBox) errBox.classList.add('hidden');
  if (isSignup) {
    state.pendingSignupName = document.getElementById('signup-nickname')?.value.trim() || null;
    state.pendingPromoCode = document.getElementById('signup-promo')?.value.trim().toUpperCase() || null;
  } else {
    state.pendingSignupName = null;
    state.pendingPromoCode = null;
  }

  try {
    sessionStorage.setItem('novakeno_pending_name', state.pendingSignupName || '');
    sessionStorage.setItem('novakeno_pending_promo', state.pendingPromoCode || '');
  } catch (_) {}

  try {
    await signInWithPopup(auth, googleProvider);
    document.getElementById('bonus-modal')?.classList.add('hidden');
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await signInWithRedirect(auth, googleProvider);
      } catch (redirErr) {
        if (errBox) {
          errBox.textContent = formatAuthError(redirErr);
          errBox.classList.remove('hidden');
        }
      }
    } else if (errBox) {
      errBox.textContent = formatAuthError(err);
      errBox.classList.remove('hidden');
    }
  }
}

document.getElementById('btn-google-signin')?.addEventListener('click', () => handleGoogleLogin(false));
document.getElementById('btn-new-here-bonus')?.addEventListener('click', () => {
  document.getElementById('bonus-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-bonus')?.addEventListener('click', () => {
  document.getElementById('bonus-modal')?.classList.add('hidden');
});
document.getElementById('btn-google-signup')?.addEventListener('click', () => handleGoogleLogin(true));

getRedirectResult(auth)
  .then(() => {
    try {
      const savedName = sessionStorage.getItem('novakeno_pending_name');
      const savedPromo = sessionStorage.getItem('novakeno_pending_promo');
      if (savedName) state.pendingSignupName = savedName;
      if (savedPromo) state.pendingPromoCode = savedPromo;
    } catch (_) {}
  })
  .catch((err) => {
    const errBox = document.getElementById('auth-error-box');
    if (errBox && err) {
      errBox.textContent = formatAuthError(err);
      errBox.classList.remove('hidden');
    }
  });

// --- TERMS & CONDITIONS / PRIVACY POLICY MODAL ---
function openLegalModal(type) {
  const modal = document.getElementById('legal-modal');
  const titleEl = document.getElementById('legal-modal-title');
  const bodyEl = document.getElementById('legal-modal-body');
  if (!modal || !titleEl || !bodyEl) return;

  const t = I18N[currentLang] || I18N.en;
  if (type === 'terms') {
    titleEl.textContent = t.termsTitle;
    bodyEl.innerHTML = t.termsBodyHtml;
  } else {
    titleEl.textContent = t.privacyTitle;
    bodyEl.innerHTML = t.privacyBodyHtml;
  }
  modal.classList.remove('hidden');
}

document.getElementById('btn-open-terms')?.addEventListener('click', () => openLegalModal('terms'));
document.getElementById('btn-open-privacy')?.addEventListener('click', () => openLegalModal('privacy'));
document.getElementById('btn-close-legal')?.addEventListener('click', () => document.getElementById('legal-modal')?.classList.add('hidden'));
document.getElementById('btn-accept-legal')?.addEventListener('click', () => document.getElementById('legal-modal')?.classList.add('hidden'));

onAuthStateChanged(auth, async (user) => {
  state.unsubs.forEach((u) => u());
  state.unsubs = [];
  state.user = user;
  state.profile = null;
  state.isDrawing = false;
  state.drawingRoundNumber = null;
  state.revealedBalls = [];

  const authView = document.getElementById('auth-view');
  const shellView = document.getElementById('shell-view');

  if (!user) {
    authView.classList.remove('hidden');
    shellView.classList.add('hidden');
    return;
  }

  authView.classList.add('hidden');
  shellView.classList.remove('hidden');

  if (!studioRenderer) {
    studioRenderer = new KenoStudioRenderer(document.getElementById('keno-studio-canvas'));
  }

  await ensureUserProfile(user);
  attachListeners(user);
  syncLiveClockTick();
});

async function ensureUserProfile(user) {
  const ref = doc(db, 'users', user.uid);
  const cleanEmail = (user.email || '').trim().slice(0, 120);
  const cleanName = (state.pendingSignupName || user.displayName || 'Nova Player').trim().slice(0, 50) || 'Nova Player';
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        userId: user.uid,
        displayName: cleanName,
        email: cleanEmail,
        role: 'player', // Required by firestore.rules on initial create!
        status: 'active',
        balance: 25000,
        totalWagered: 0,
        totalWon: 0,
        gamesPlayed: 0,
        gamesWon: 0,
        bestMultiplier: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (user.photoURL) payload.avatarUrl = String(user.photoURL).slice(0, 500);
      await setDoc(ref, payload);
      state.profile = { ...payload, balance: 25000 };
    } else {
      state.profile = snap.data();
    }
  } catch (err) {
    setBanner(err?.message || 'Profile sync error');
  }

  const isBootAdmin = cleanEmail.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
  if (isBootAdmin) {
    state.isAdmin = true;
    document.getElementById('nav-tab-admin')?.classList.remove('hidden');
    setDoc(doc(db, 'admins', user.uid), {
      uid: user.uid,
      email: cleanEmail,
      grantedBy: user.uid,
      createdAt: serverTimestamp()
    }).catch(() => {});
  }

  if (state.pendingPromoCode) {
    const code = state.pendingPromoCode;
    state.pendingPromoCode = null;
    try {
      await redeemPromoInternal(user.uid, code);
      setBanner(`Welcome bonus added via ${code}!`);
    } catch (_) {}
  }
}

async function redeemPromoInternal(uid, code) {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 3) throw new Error('Promo code must be 3–24 characters');
  const pRef = doc(db, 'promo_codes', cleanCode);
  const rRef = doc(db, 'users', uid, 'redeemed_promos', cleanCode);
  const uRef = doc(db, 'users', uid);

  return runTransaction(db, async (tx) => {
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists() || !pSnap.data().active) throw new Error('Invalid or inactive promo code');
    const rSnap = await tx.get(rRef);
    if (rSnap.exists()) throw new Error('Already redeemed');
    const pData = pSnap.data();
    if (pData.usedCount >= pData.maxUses) throw new Error('Promo usage limit reached');
    const uSnap = await tx.get(uRef);
    if (!uSnap.exists()) throw new Error('Player profile not loaded');

    tx.set(rRef, { userId: uid, code: cleanCode, rewardCoins: pData.rewardCoins, createdAt: serverTimestamp() });
    tx.update(pRef, { usedCount: pData.usedCount + 1, updatedAt: serverTimestamp() });
    tx.update(uRef, { balance: (uSnap.data().balance || 0) + pData.rewardCoins, updatedAt: serverTimestamp() });
    return pData.rewardCoins;
  });
}

function attachListeners(user) {
  state.unsubs.push(
    onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        state.profile = snap.data();
        const isBoot = (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
        state.isAdmin = state.profile.role === 'admin' || isBoot;
        document.getElementById('nav-tab-admin')?.classList.toggle('hidden', !state.isAdmin);
        renderAll();
      }
    }, (err) => setBanner(err?.message || 'Profile listener error'))
  );

  // Synced 1:1 with firestore.rules -> /users/{userId}/tickets/{ticketId}
  state.unsubs.push(
    onSnapshot(
      query(collection(db, 'users', user.uid, 'tickets'), orderBy('createdAt', 'desc'), limit(60)),
      (snap) => {
        state.tickets = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderAll();
      },
      (err) => setBanner(err?.message || 'Tickets listener error')
    )
  );

  // Player Deposit & Withdraw requests (query matches rule: resource.data.userId == request.auth.uid)
  state.unsubs.push(
    onSnapshot(
      query(collection(db, 'wallet_requests'), where('userId', '==', user.uid), limit(30)),
      (snap) => {
        state.walletRequests = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        renderDashboard();
      },
      () => {}
    )
  );

  state.unsubs.push(
    onSnapshot(
      query(collection(db, 'keno_rounds'), orderBy('roundNumber', 'desc'), limit(20)),
      (snap) => {
        state.rounds = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        state.rounds.forEach((r) => {
          if (Array.isArray(r.drawnNumbers) && r.drawnNumbers.length === 20) {
            roundNumbersCache.set(Number(r.roundNumber), r.drawnNumbers);
          }
        });
        renderAll();
      }
    )
  );

  // Synced 1:1 with firestore.rules -> /game_config/live_settings
  state.unsubs.push(
    onSnapshot(doc(db, 'game_config', 'live_settings'), (snap) => {
      if (snap.exists()) {
        state.config = { ...state.config, ...snap.data() };
        renderAll();
      }
    })
  );

  const isBootAdmin = (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
  if (isBootAdmin) {
    state.unsubs.push(
      onSnapshot(query(collection(db, 'users'), limit(50)), (snap) => {
        state.adminUsers = snap.docs.map((d) => d.data());
        renderAdminUsers();
      })
    );

    state.unsubs.push(
      onSnapshot(query(collection(db, 'wallet_requests'), orderBy('createdAt', 'desc'), limit(40)), (snap) => {
        state.adminWalletRequests = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderAdminWalletRequests();
      })
    );
  }
}

// --- 100% CONTINUOUS EPOCH-SYNCHRONIZED LIVE DRAW ENGINE ---
async function ensureGlobalRoundNumbers(roundNum) {
  const num = Number(roundNum);
  if (roundNumbersCache.has(num)) return roundNumbersCache.get(num);
  if (roundFetchInFlight.has(num) || !state.user) return null;

  roundFetchInFlight.add(num);
  const roundRef = doc(db, 'keno_rounds', `round_${num}`);
  try {
    const existing = await getDoc(roundRef);
    if (existing.exists() && Array.isArray(existing.data()?.drawnNumbers) && existing.data().drawnNumbers.length === 20) {
      const nums = existing.data().drawnNumbers;
      roundNumbersCache.set(num, nums);
      return nums;
    }

    const roundData = await runTransaction(db, async (tx) => {
      const snap = await tx.get(roundRef);
      if (snap.exists() && Array.isArray(snap.data()?.drawnNumbers) && snap.data().drawnNumbers.length === 20) {
        return snap.data();
      }
      const drawn = drawTwentyInOrder();
      const created = {
        roundNumber: num,
        drawnNumbers: drawn,
        status: 'COMPLETED',
        boostMultiplier: Math.max(1.0, Math.min(10.0, Number(state.config.happyHourMultiplier || 1.0))),
        totalPool: 0,
        createdByUid: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      tx.set(roundRef, created);
      return created;
    });
    if (Array.isArray(roundData?.drawnNumbers) && roundData.drawnNumbers.length === 20) {
      roundNumbersCache.set(num, roundData.drawnNumbers);
      return roundData.drawnNumbers;
    }
  } catch (err) {
    // Fallback read if concurrent creation raced
    try {
      const snap = await getDoc(roundRef);
      if (snap.exists() && Array.isArray(snap.data()?.drawnNumbers)) {
        roundNumbersCache.set(num, snap.data().drawnNumbers);
        return snap.data().drawnNumbers;
      }
    } catch (_) {}
  } finally {
    roundFetchInFlight.delete(num);
  }
  return null;
}

async function syncLiveClockTick() {
  if (!state.user) return;
  const dur = Math.max(30, Math.min(300, Number(state.config.roundDurationSeconds || 180)));
  const nowMs = Date.now();
  const cycleMs = dur * 1000;
  const currentRound = Math.floor(nowMs / cycleMs) + 839850;
  const elapsedMs = nowMs % cycleMs;
  const rem = Math.max(1, dur - Math.floor(elapsedMs / 1000));

  state.globalRoundNumber = currentRound;
  state.secondsRemaining = rem;

  const mins = String(Math.floor(rem / 60)).padStart(2, '0');
  const secs = String(rem % 60).padStart(2, '0');
  const cdEl = document.getElementById('countdown-text');
  if (cdEl) cdEl.textContent = `${mins}:${secs}`;

  // Continuous live draw broadcast runs ONLY during [0 .. drawWindowMs) of each cycle for the just-closed round (currentRound - 1)
  const drawWindowMs = Math.min(20 * DRAW_BALL_INTERVAL_MS, Math.max(20000, (dur - 4) * 1000));
  const ballIntervalMs = drawWindowMs / 20;
  const justClosedRound = currentRound - 1;
  const autoDrawActive = state.config.autoDrawEnabled !== false && !state.config.maintenanceMode;

  if (autoDrawActive && elapsedMs < drawWindowMs) {
    const targetBallCount = Math.min(20, Math.floor(elapsedMs / ballIntervalMs) + 1);
    const prevCount = state.revealedBalls.length;
    const prevDrawRound = state.drawingRoundNumber;
    const drawNums = await ensureGlobalRoundNumbers(justClosedRound);

    if (drawNums && drawNums.length === 20) {
      state.isDrawing = true;
      state.drawingRoundNumber = justClosedRound;
      state.revealedBalls = drawNums.slice(0, targetBallCount);
      if (prevDrawRound !== justClosedRound || prevCount !== state.revealedBalls.length) {
        renderStudioAndActiveSets();
        renderKenoGrid();
      }
    }
  } else {
    // Betting phase (PLACE YOUR BETS): S-tube & live draw state clear cleanly so nobody sees an old round as live!
    const wasDrawing = state.isDrawing || state.revealedBalls.length > 0;
    state.isDrawing = false;
    state.drawingRoundNumber = null;
    state.revealedBalls = [];

    if (autoDrawActive && state.rounds[0]?.roundNumber !== justClosedRound && !roundFetchInFlight.has(justClosedRound)) {
      // Silently ensure latest closed round exists for static LAST GAME RESULT card
      ensureGlobalRoundNumbers(justClosedRound);
    }

    if (wasDrawing) {
      renderStudioAndActiveSets();
      renderKenoGrid();
    }
  }

  const pillEl = document.getElementById('studio-round-pill');
  if (pillEl) pillEl.textContent = `KENO KN${state.drawingRoundNumber || currentRound}`;

  // Automatically settle any PENDING tickets for rounds whose live draw window is already completed
  const pendingFinishedRounds = new Set(
    state.tickets
      .filter((t) => {
        if (t.status !== 'PENDING') return false;
        if (t.roundNumber < justClosedRound) return true;
        if (t.roundNumber === justClosedRound && elapsedMs >= drawWindowMs) return true;
        return false;
      })
      .map((t) => Number(t.roundNumber))
  );

  for (const rNum of pendingFinishedRounds) {
    if (settledRoundsDone.has(rNum)) continue;
    const balls = await ensureGlobalRoundNumbers(rNum);
    if (balls && balls.length === 20) {
      settledRoundsDone.add(rNum);
      await settlePendingTickets(rNum, balls, state.config.happyHourMultiplier || 1.0);
    }
  }
}

setInterval(() => {
  syncLiveClockTick();
}, 1000);

async function settlePendingTickets(roundNum, balls, boost) {
  if (!state.user || !state.profile) return;
  const pending = state.tickets.filter((t) => Number(t.roundNumber) === Number(roundNum) && t.status === 'PENDING');
  if (pending.length === 0) return;

  const ballSet = new Set(balls);
  let totalPayout = 0;

  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', state.user.uid);
      const uSnap = await tx.get(userRef);
      if (!uSnap.exists()) return;
      const uData = uSnap.data();
      const curBal = Number(uData.balance || 0);
      let wins = 0;
      let playedCount = 0;
      let bestMult = Number(uData.bestMultiplier || 0);

      for (const t of pending) {
        const tRef = doc(db, 'users', state.user.uid, 'tickets', t.id);
        const tSnap = await tx.get(tRef);
        if (!tSnap.exists() || tSnap.data().status !== 'PENDING') continue;

        const tData = tSnap.data();
        const matched = (tData.selectedNumbers || []).filter((n) => ballSet.has(n));
        const mult = calcMultiplier(tData.selectedNumbers.length, matched.length, tData.betType || 'SYSTEM', boost, true);
        const payout = mult > 0 ? Math.round(Number(tData.stake) * mult) : 0;
        totalPayout += payout;
        playedCount++;
        if (payout > 0) wins++;
        if (mult > bestMult) bestMult = mult;

        tx.update(tRef, {
          drawnNumbers: balls,
          matchedNumbers: matched,
          multiplier: mult,
          payout,
          status: 'SETTLED',
          updatedAt: serverTimestamp()
        });
      }

      if (playedCount > 0) {
        tx.update(userRef, {
          balance: Math.min(1000000000, curBal + totalPayout),
          totalWon: (uData.totalWon || 0) + totalPayout,
          gamesPlayed: (uData.gamesPlayed || 0) + playedCount,
          gamesWon: (uData.gamesWon || 0) + wins,
          bestMultiplier: bestMult,
          updatedAt: serverTimestamp()
        });
      }
    });

    if (totalPayout > 0) {
      const tr = I18N[currentLang] || I18N.en;
      setBanner(tr.msgRoundWon(roundNum, formatIqd(totalPayout)));
    }
  } catch (err) {
    settledRoundsDone.delete(Number(roundNum));
    console.error('Settlement error:', err);
  }
}

// --- MULTI-SET BETTING (100% ALIGNED WITH firestore.rules) ---
async function placeDrafts(drafts) {
  if (state.isPlacingBet) return;
  setSlipError(null);
  const tr = I18N[currentLang] || I18N.en;

  if (!state.user) {
    setSlipError(tr.errSignInFirst);
    return;
  }
  if (!state.profile) {
    await ensureUserProfile(state.user);
  }
  if (!state.profile) {
    setSlipError(tr.errProfileSyncing);
    return;
  }
  if (state.config.maintenanceMode) {
    setSlipError(tr.errMaintenance);
    return;
  }
  if (drafts.length === 0) {
    setSlipError(tr.errAddSetFirst);
    return;
  }

  const sanitizedDrafts = drafts.map((d) => ({
    ...d,
    selectedNumbers: [...new Set(d.selectedNumbers)].filter((n) => n >= 1 && n <= 80).sort((a, b) => a - b),
    stake: Math.round(Number(d.stake || MIN_STAKE_IQD)),
    betType: ['SYSTEM', 'ALL_IN', 'NONE_IN'].includes(d.betType) ? d.betType : 'SYSTEM'
  }));

  for (const d of sanitizedDrafts) {
    if (d.selectedNumbers.length < 1 || d.selectedNumbers.length > 10) {
      setSlipError(tr.errSetCountRange);
      return;
    }
    if (d.stake < MIN_STAKE_IQD || d.stake > MAX_STAKE_IQD) {
      setSlipError(tr.errStakeRange);
      return;
    }
  }

  const totalStake = sanitizedDrafts.reduce((s, d) => s + d.stake, 0);
  if (Number(state.profile.balance || 0) < totalStake) {
    const msg = tr.errInsufficientNeed(formatIqd(totalStake));
    setSlipError(msg);
    setBanner(msg);
    return;
  }

  const betRound = Math.floor(state.globalRoundNumber);
  const btn = document.getElementById('btn-place-all-bets');
  state.isPlacingBet = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = tr.placingBtn;
  }

  try {
    await runTransaction(db, async (tx) => {
      const uRef = doc(db, 'users', state.user.uid);
      const uSnap = await tx.get(uRef);
      if (!uSnap.exists()) throw new Error(tr.errProfileSyncing);
      const uData = uSnap.data();
      if (uData.status !== 'active') throw new Error('Account is currently suspended.');
      const bal = Number(uData.balance || 0);
      if (bal < totalStake) throw new Error(tr.errInsufficientNeed(formatIqd(totalStake)));

      tx.update(uRef, {
        balance: Math.max(0, bal - totalStake),
        totalWagered: Number(uData.totalWagered || 0) + totalStake,
        updatedAt: serverTimestamp()
      });

      const ticketsColl = collection(db, 'users', state.user.uid, 'tickets');
      sanitizedDrafts.forEach((d) => {
        const tRef = doc(ticketsColl);
        tx.set(tRef, {
          userId: state.user.uid,
          roundNumber: betRound,
          selectedNumbers: d.selectedNumbers,
          drawnNumbers: [],
          matchedNumbers: [],
          stake: d.stake,
          multiplier: 0,
          betType: d.betType,
          payout: 0,
          status: 'PENDING',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
    });

    state.stagedDrafts = [];
    document.getElementById('bet-slip-modal')?.classList.add('hidden');
    setSlipError(null);
    setBanner(tr.msgSetsLocked(sanitizedDrafts.length, betRound));
    renderAll();
  } catch (e) {
    const msg = e?.message || tr.errBetFailed;
    setSlipError(msg);
    setBanner(msg);
  } finally {
    state.isPlacingBet = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = (I18N[currentLang] || I18N.en).placeBetBtn;
    }
  }
}

// --- DEPOSIT & WITHDRAW (DASHBOARD WALLET PAGES) ---
async function submitDepositRequest() {
  const tr = I18N[currentLang] || I18N.en;
  const fb = document.getElementById('deposit-feedback');
  const btn = document.getElementById('btn-submit-deposit');
  const amt = Math.round(Number(document.getElementById('deposit-amount-input')?.value || 0));
  const account = (document.getElementById('deposit-account-input')?.value || '').trim().slice(0, 40);
  const note = (document.getElementById('deposit-note-input')?.value || '').trim().slice(0, 120);

  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };

  if (!state.user || !state.profile) {
    showFb(tr.errProfileSyncing, false);
    return;
  }
  if (amt < MIN_WALLET_IQD || amt > MAX_WALLET_IQD) {
    showFb(tr.errDepositRange, false);
    return;
  }
  if (account.length < 4) {
    showFb(tr.errValidSenderAcct, false);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    const reqRef = doc(collection(db, 'wallet_requests'));
    await setDoc(reqRef, {
      userId: state.user.uid,
      userName: (state.profile.displayName || 'Nova Player').slice(0, 60),
      userEmail: (state.profile.email || state.user.email || '').slice(0, 120),
      type: 'DEPOSIT',
      method: state.depositMethod,
      amount: amt,
      accountNumber: account,
      note,
      status: 'PENDING',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    document.getElementById('deposit-account-input').value = '';
    document.getElementById('deposit-note-input').value = '';
    showFb(tr.msgDepositSent(formatIqd(amt)), true);
  } catch (err) {
    showFb(err?.message || tr.errDepositFailed, false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitWithdrawRequest() {
  const tr = I18N[currentLang] || I18N.en;
  const fb = document.getElementById('withdraw-feedback');
  const btn = document.getElementById('btn-submit-withdraw');
  const amt = Math.round(Number(document.getElementById('withdraw-amount-input')?.value || 0));
  const account = (document.getElementById('withdraw-account-input')?.value || '').trim().slice(0, 40);
  const note = (document.getElementById('withdraw-note-input')?.value || '').trim().slice(0, 120);

  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };

  if (!state.user || !state.profile) {
    showFb(tr.errProfileSyncing, false);
    return;
  }
  if (amt < MIN_WALLET_IQD || amt > MAX_WALLET_IQD) {
    showFb(tr.errWithdrawRange, false);
    return;
  }
  if (amt > Number(state.profile.balance || 0)) {
    showFb(tr.errInsufficientAvail(formatIqd(state.profile.balance)), false);
    return;
  }
  if (account.length < 4) {
    showFb(tr.errValidRecipientAcct, false);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    await runTransaction(db, async (tx) => {
      const uRef = doc(db, 'users', state.user.uid);
      const uSnap = await tx.get(uRef);
      if (!uSnap.exists()) throw new Error(tr.errProfileSyncing);
      const curBal = Number(uSnap.data().balance || 0);
      if (curBal < amt) throw new Error(tr.errInsufficientAvail(formatIqd(curBal)));

      tx.update(uRef, {
        balance: curBal - amt,
        updatedAt: serverTimestamp()
      });

      const reqRef = doc(collection(db, 'wallet_requests'));
      tx.set(reqRef, {
        userId: state.user.uid,
        userName: (state.profile.displayName || 'Nova Player').slice(0, 60),
        userEmail: (state.profile.email || state.user.email || '').slice(0, 120),
        type: 'WITHDRAW',
        method: state.withdrawMethod,
        amount: amt,
        accountNumber: account,
        note,
        status: 'PENDING',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });
    document.getElementById('withdraw-account-input').value = '';
    document.getElementById('withdraw-note-input').value = '';
    showFb(tr.msgWithdrawSent(formatIqd(amt)), true);
  } catch (err) {
    showFb(err?.message || tr.errWithdrawFailed, false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function resolveAdminWalletRequest(reqId, nextStatus) {
  const tr = I18N[currentLang] || I18N.en;
  try {
    await runTransaction(db, async (tx) => {
      const rRef = doc(db, 'wallet_requests', reqId);
      const rSnap = await tx.get(rRef);
      if (!rSnap.exists()) throw new Error('Request missing');
      const rData = rSnap.data();
      if (rData.status !== 'PENDING') throw new Error('Request already processed');

      const shouldCreditUser =
        (rData.type === 'DEPOSIT' && nextStatus === 'APPROVED') ||
        (rData.type === 'WITHDRAW' && nextStatus === 'REJECTED');

      if (shouldCreditUser) {
        const uRef = doc(db, 'users', rData.userId);
        const uSnap = await tx.get(uRef);
        if (uSnap.exists()) {
          const curBal = Number(uSnap.data().balance || 0);
          tx.update(uRef, {
            balance: Math.min(1000000000, curBal + Number(rData.amount || 0)),
            updatedAt: serverTimestamp()
          });
        }
      }
      tx.update(rRef, { status: nextStatus, updatedAt: serverTimestamp() });
    });
    setBanner(tr.msgWalletResolved(statusLabel(nextStatus, tr)));
  } catch (err) {
    setBanner(err?.message || 'Failed to resolve request');
  }
}

// --- RENDERERS ---
function renderAll() {
  if (!state.profile) return;
  const balEl = document.getElementById('arena-balance');
  if (balEl) balEl.textContent = formatIqd(state.profile.balance);
  renderStudioAndActiveSets();
  renderKenoGrid();
  renderBetSlipControls();
  renderOutcomeSection();
  renderHistorySection();
  renderDashboard();
}

function renderStudioAndActiveSets() {
  const tr = I18N[currentLang] || I18N.en;
  const phasePill = document.getElementById('studio-phase-pill');
  const titleEl = document.getElementById('result-card-title');
  const totalEl = document.getElementById('result-card-total');
  const ballBox = document.getElementById('twenty-ball-box');
  const liveSyncPill = document.getElementById('live-sync-pill');

  // Strict separation: ONLY show live balls during active live draw; otherwise show static LAST GAME RESULT example!
  const lastCompleted = state.rounds.find((r) => Number(r.roundNumber) < state.globalRoundNumber) || state.rounds[0];
  const displayBalls = state.isDrawing && state.revealedBalls.length > 0
    ? state.revealedBalls
    : (lastCompleted?.drawnNumbers || []);

  if (titleEl) {
    titleEl.textContent = state.isDrawing
      ? `${tr.liveDrawLabel} • KN${state.drawingRoundNumber} (${state.revealedBalls.length}/20)`
      : `${tr.lastGameResult}${lastCompleted ? ` • KN${lastCompleted.roundNumber}` : ''}`;
  }
  if (phasePill) phasePill.textContent = state.isDrawing ? tr.phaseDrawing : tr.phasePlaceBets;
  if (liveSyncPill) liveSyncPill.textContent = state.isDrawing ? tr.liveNowPill : tr.liveSyncPill;
  if (totalEl) totalEl.textContent = `${tr.totalLabel} ${displayBalls.reduce((a, b) => a + b, 0)}`;

  if (studioRenderer) {
    studioRenderer.setState({
      revealedBalls: state.isDrawing ? state.revealedBalls : [],
      isDrawing: state.isDrawing,
      zoomMode: state.zoomCam,
      totalLabel: tr.totalLabel
    });
  }

  if (ballBox) {
    ballBox.innerHTML = '';
    for (let i = 0; i < 20; i++) {
      const b = displayBalls[i];
      const div = document.createElement('div');
      if (b != null) {
        const cIdx = Math.floor(Math.max(0, Math.min(79, b - 1)) / 10);
        div.className = `studio-ball c${cIdx}${state.selectedNumbers.has(b) ? ' hit' : ''}`;
        div.innerHTML = `<span>${b}</span>`;
      } else {
        div.className = 'studio-ball empty';
      }
      ballBox.appendChild(div);
    }
  }

  // Top 3 Wins
  const top3El = document.getElementById('top3-wins-box');
  if (top3El) {
    const topWins = state.tickets.filter((t) => t.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 3);
    top3El.innerHTML = topWins.length
      ? topWins.map((w, i) => `<div class="top3-row"><span class="medal" style="background:${['#ffd60a', '#d1d5db', '#d97736'][i]}">${i + 1}</span><span>${formatIqd(w.payout)}</span></div>`).join('')
      : `<p class="panel-copy">${escapeHtml(tr.noWinsYet)}</p>`;
  }

  // Active sets auto-sorted by luck!
  const targetRound = state.drawingRoundNumber || state.globalRoundNumber;
  const active = state.tickets.filter((t) => Number(t.roundNumber) === Number(targetRound));
  const panel = document.getElementById('active-sets-panel');
  if (!panel) return;
  if (active.length === 0) {
    panel.classList.add('hidden');
    return;
  }
  panel.classList.remove('hidden');
  document.getElementById('active-sets-title').textContent = tr.activeSetsTitle(active.length);

  const drawnSet = new Set(state.revealedBalls);
  const evaluated = active.map((t) => {
    const hits = (t.selectedNumbers || []).filter((n) => drawnSet.has(n));
    const mult = t.status === 'SETTLED' ? t.multiplier : calcMultiplier(t.selectedNumbers.length, hits.length, t.betType, state.config.happyHourMultiplier, state.revealedBalls.length >= 20);
    const pay = t.status === 'SETTLED' ? t.payout : Math.round(t.stake * mult);
    const score = pay * 10 + hits.length * 1000 + (hits.length / Math.max(1, t.selectedNumbers.length)) * 500;
    return { t, hits, mult, pay, score };
  }).sort((a, b) => b.score - a.score);

  document.getElementById('active-sets-list').innerHTML = evaluated.map((e, idx) => `
    <div class="active-set-card ${idx === 0 && (e.hits.length > 0 || e.pay > 0) ? 'top-lucky' : ''}">
      <div class="card-header-row">
        <strong>#${idx + 1} • ${escapeHtml(betTypeLabel(e.t.betType, tr))} (${formatIqd(e.t.stake)})</strong>
        <span class="${e.pay > 0 ? 'emerald-text' : 'gold-label'}">${e.pay > 0 ? `${escapeHtml(tr.winWord)} ${formatIqd(e.pay)}` : `${escapeHtml(tr.hitsWord)}: ${e.hits.length}/${e.t.selectedNumbers.length}`}</span>
      </div>
      <div class="mini-nums-row">
        ${(e.t.selectedNumbers || []).map((n) => `<span class="mini-num ${drawnSet.has(n) ? 'hit' : ''}">${n}</span>`).join('')}
      </div>
    </div>
  `).join('');
}

function renderKenoGrid() {
  const tr = I18N[currentLang] || I18N.en;
  const container = document.getElementById('keno-grid-container');
  if (!container) return;
  container.innerHTML = '';
  const drawnSet = new Set(state.revealedBalls);

  for (let r = 0; r < 8; r++) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'keno-row';
    const colorClass = `r${r}`;

    for (let c = 1; c <= 10; c++) {
      const n = r * 10 + c;
      const isSel = state.selectedNumbers.has(n);
      const isDrawn = drawnSet.has(n);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `keno-cell ${colorClass}${isSel && isDrawn ? ' hit' : isSel ? ' selected' : isDrawn ? ' drawn' : ''}`;
      btn.textContent = String(n);
      btn.addEventListener('click', () => {
        if (state.selectedNumbers.has(n)) state.selectedNumbers.delete(n);
        else if (state.selectedNumbers.size < 10) state.selectedNumbers.add(n);
        else setBanner(tr.errMaxNumbers);
        renderKenoGrid();
        renderBetSlipControls();
      });
      rowDiv.appendChild(btn);
    }

    const rowBtn = document.createElement('button');
    rowBtn.type = 'button';
    rowBtn.className = 'row-circle-btn';
    rowBtn.innerHTML = '<span></span>';
    rowBtn.addEventListener('click', () => {
      const rowNums = Array.from({ length: 10 }, (_, idx) => r * 10 + idx + 1);
      const allIn = rowNums.every((n) => state.selectedNumbers.has(n));
      if (allIn) rowNums.forEach((n) => state.selectedNumbers.delete(n));
      else rowNums.forEach((n) => { if (state.selectedNumbers.size < 10) state.selectedNumbers.add(n); });
      renderKenoGrid();
      renderBetSlipControls();
    });
    rowDiv.appendChild(rowBtn);
    container.appendChild(rowDiv);
  }
}

function renderBetSlipControls() {
  const tr = I18N[currentLang] || I18N.en;
  const confirmBtn = document.getElementById('btn-confirm-set');
  if (confirmBtn) confirmBtn.textContent = state.oneClickBet ? tr.betOneClickBtn(formatIqd(state.stake)) : tr.confirmBtn(state.selectedNumbers.size);

  const slipChip = document.getElementById('btn-open-slip-chip');
  if (slipChip) {
    slipChip.classList.toggle('hidden', state.stagedDrafts.length === 0);
    slipChip.textContent = tr.slipChip(state.stagedDrafts.length);
  }

  document.getElementById('slip-title').textContent = tr.slipTitle(state.stagedDrafts.length);
  document.getElementById('slip-stake-display').textContent = formatIqd(state.stake);
  const total = state.stagedDrafts.reduce((s, d) => s + Number(d.stake || 0), 0);
  const maxWin = state.stagedDrafts.reduce((s, d) => {
    const m = maxMultiplierFor(d.selectedNumbers.length, d.betType, state.config.happyHourMultiplier);
    return s + Math.round(Number(d.stake || 0) * m);
  }, 0);
  document.getElementById('slip-total-stake').textContent = tr.totalStakeLabel(formatIqd(total));
  document.getElementById('slip-max-win').textContent = tr.maxWinLabel(formatIqd(maxWin));

  document.getElementById('staged-drafts-list').innerHTML = state.stagedDrafts.map((d) => `
    <div class="staged-draft">
      <div>
        <div class="gold-label">${escapeHtml(tr.acceptedOnRound(state.globalRoundNumber))}</div>
        <div><strong>${escapeHtml(betTypeLabel(d.betType, tr))}: ${d.selectedNumbers.join(', ')}</strong></div>
        <div class="emerald-small">${formatIqd(d.stake)} • ${escapeHtml(tr.maxMultLabel(d.maxMultiplier))}</div>
      </div>
      <button class="close-btn" type="button" data-remove-draft="${escapeHtml(d.id)}">✕</button>
    </div>
  `).join('');

  document.querySelectorAll('[data-remove-draft]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.stagedDrafts = state.stagedDrafts.filter((d) => d.id !== btn.dataset.removeDraft);
      setSlipError(null);
      if (state.stagedDrafts.length === 0) document.getElementById('bet-slip-modal')?.classList.add('hidden');
      renderBetSlipControls();
    });
  });
}

function renderOutcomeSection() {
  const tr = I18N[currentLang] || I18N.en;
  const el = document.getElementById('outcome-content');
  if (!el) return;
  if (state.outcomeTab === 'table') {
    let html = '<div class="odds-grid-table">';
    html += `<div class="odds-row"><span></span>${Array.from({ length: 10 }, (_, i) => `<span style="text-align:center">${i + 1}</span>`).join('')}</div>`;
    for (let hits = 0; hits <= 10; hits++) {
      html += `<div class="odds-row"><span>${hits}</span>`;
      for (let picks = 1; picks <= 10; picks++) {
        const m = SYSTEM_ODDS[picks]?.[hits];
        const cls = m == null ? '' : hits % 2 === 1 ? 'gold' : 'gray';
        html += `<div class="odds-cell ${cls}">${m ?? ''}</div>`;
      }
      html += '</div>';
    }
    el.innerHTML = html + '</div>';
  } else if (state.outcomeTab === 'odds') {
    el.innerHTML = Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `
      <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #262a34;font-size:12px;">
        <strong>${n} ${escapeHtml(tr.ballsWord)}</strong>
        <span class="gold-label">${escapeHtml(tr.allLabel)}: ${ALL_IN_ODDS[n]}x</span>
        <span class="emerald-text">${escapeHtml(tr.noneLabel)}: ${NONE_IN_ODDS[n]}x</span>
      </div>
    `).join('');
  } else {
    const freq = {};
    state.rounds.forEach((r) => (r.drawnNumbers || []).forEach((n) => { freq[n] = (freq[n] || 0) + 1; }));
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);
    el.innerHTML = top.length
      ? `<div class="mini-nums-row">${top.map(([n, c]) => `<span class="mini-num hit">${n} (${c}x)</span>`).join('')}</div>`
      : `<p class="panel-copy">${escapeHtml(tr.emptyStats)}</p>`;
  }
}

function renderHistorySection() {
  const tr = I18N[currentLang] || I18N.en;
  const el = document.getElementById('history-content');
  if (!el) return;
  if (state.historyTab === 'bets') {
    el.innerHTML = state.tickets.length
      ? state.tickets.slice(0, 10).map((t) => `
        <div class="ledger-card">
          <div class="card-header-row">
            <span>KENO KN${t.roundNumber}</span>
            <strong class="${t.payout > 0 ? 'emerald-text' : ''}">${t.status === 'PENDING' ? escapeHtml(tr.statusPending) : formatIqd(t.payout)}</strong>
          </div>
          <div class="muted-small">${(t.selectedNumbers || []).join(', ')} • ${formatIqd(t.stake)}</div>
        </div>
      `).join('')
      : `<p class="panel-copy">${escapeHtml(tr.emptyBets)}</p>`;
  } else if (state.historyTab === 'results') {
    el.innerHTML = state.rounds.slice(0, 6).map((r) => `
      <div class="ledger-card">
        <div class="card-header-row"><strong>KN${r.roundNumber}</strong><span class="gold-label">${escapeHtml(tr.totalLabel)} ${(r.drawnNumbers || []).reduce((a, b) => a + b, 0)}</span></div>
        <div class="mini-nums-row">${(r.drawnNumbers || []).map((n) => `<span class="mini-num">${n}</span>`).join('')}</div>
      </div>
    `).join('');
  } else {
    const wins = state.tickets.filter((t) => t.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 3);
    el.innerHTML = wins.length
      ? wins.map((w) => `<div class="ledger-card"><strong class="emerald-text">${formatIqd(w.payout)}</strong> • KN${w.roundNumber}</div>`).join('')
      : `<p class="panel-copy">${escapeHtml(tr.emptyWins)}</p>`;
  }
}

function renderWalletReqCard(r) {
  const tr = I18N[currentLang] || I18N.en;
  const st = (r.status || 'PENDING').toLowerCase();
  const sign = r.type === 'DEPOSIT' ? '+' : '−';
  const typeText = r.type === 'DEPOSIT' ? tr.typeDeposit : tr.typeWithdraw;
  return `
    <div class="ledger-card">
      <div class="card-header-row">
        <strong>${escapeHtml(typeText)} • ${escapeHtml(r.method)}</strong>
        <span class="status-pill ${st}">${escapeHtml(statusLabel(r.status, tr))}</span>
      </div>
      <div class="card-header-row" style="margin-top:6px;">
        <span class="muted-small">${escapeHtml(r.accountNumber)} ${r.note ? `• ${escapeHtml(r.note)}` : ''}</span>
        <strong class="mono ${r.type === 'DEPOSIT' ? 'emerald-text' : 'gold-label'}">${sign}${formatIqd(r.amount)}</strong>
      </div>
    </div>
  `;
}

function renderDashboard() {
  if (!state.profile) return;
  const tr = I18N[currentLang] || I18N.en;
  const p = state.profile;
  document.getElementById('dash-name').textContent = p.displayName || 'Nova Player';
  document.getElementById('dash-email').textContent = p.email || '';
  document.getElementById('dash-role-badge').textContent = state.isAdmin ? tr.roleAdminPro : tr.roleProPlayer;
  document.getElementById('dash-balance').textContent = formatIqd(p.balance);
  const depBalEl = document.getElementById('deposit-current-balance');
  if (depBalEl) depBalEl.textContent = formatIqd(p.balance);
  const wdBalEl = document.getElementById('withdraw-current-balance');
  if (wdBalEl) wdBalEl.textContent = formatIqd(p.balance);

  const wr = p.gamesPlayed > 0 ? Math.round((p.gamesWon * 100) / p.gamesPlayed) : 0;
  document.getElementById('dash-winrate').textContent = `${wr}%`;
  document.getElementById('dash-bestmult').textContent = `${p.bestMultiplier || 0}x`;
  const net = (p.totalWon || 0) - (p.totalWagered || 0);
  document.getElementById('dash-net').textContent = net >= 0 ? `+${formatIqd(net)}` : `-${formatIqd(-net)}`;

  const miniWalletEl = document.getElementById('dash-wallet-history-mini');
  if (miniWalletEl) {
    miniWalletEl.innerHTML = state.walletRequests.length
      ? state.walletRequests.slice(0, 5).map(renderWalletReqCard).join('')
      : `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.emptyWalletReq)}</p>`;
  }

  const depListEl = document.getElementById('deposit-history-list');
  if (depListEl) {
    const deps = state.walletRequests.filter((r) => r.type === 'DEPOSIT');
    depListEl.innerHTML = deps.length ? deps.map(renderWalletReqCard).join('') : `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.emptyDepositReq)}</p>`;
  }

  const wdListEl = document.getElementById('withdraw-history-list');
  if (wdListEl) {
    const wds = state.walletRequests.filter((r) => r.type === 'WITHDRAW');
    wdListEl.innerHTML = wds.length ? wds.map(renderWalletReqCard).join('') : `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.emptyWithdrawReq)}</p>`;
  }

  const ledgerEl = document.getElementById('dash-ledger');
  if (ledgerEl) {
    ledgerEl.innerHTML = state.tickets.length
      ? state.tickets.slice(0, 20).map((t) => `
        <div class="ledger-card">
          <div class="card-header-row">
            <strong>KN${t.roundNumber} • ${escapeHtml(betTypeLabel(t.betType, tr))}</strong>
            <span class="${t.payout > 0 ? 'emerald-text' : 'gold-label'}">${t.status === 'PENDING' ? escapeHtml(tr.statusPending) : t.payout > 0 ? `+${formatIqd(t.payout)}` : `-${formatIqd(t.stake)}`}</span>
          </div>
          <div class="muted-small">${(t.selectedNumbers || []).join(', ')} • ${escapeHtml(tr.hitsWord)}: ${(t.matchedNumbers || []).length}/${(t.selectedNumbers || []).length}</div>
        </div>
      `).join('')
      : `<p class="panel-copy">${escapeHtml(tr.emptyTickets)}</p>`;
  }
}

function renderAdminWalletRequests() {
  const tr = I18N[currentLang] || I18N.en;
  const el = document.getElementById('admin-wallet-requests-list');
  if (!el) return;
  if (state.adminWalletRequests.length === 0) {
    el.innerHTML = `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.adminNoWalletReq)}</p>`;
    return;
  }
  el.innerHTML = state.adminWalletRequests.map((r) => {
    const st = (r.status || 'PENDING').toLowerCase();
    const isPending = r.status === 'PENDING';
    const typeText = r.type === 'DEPOSIT' ? tr.typeDeposit : tr.typeWithdraw;
    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <strong>${escapeHtml(typeText)} • ${formatIqd(r.amount)}</strong>
          <span class="status-pill ${st}">${escapeHtml(statusLabel(r.status, tr))}</span>
        </div>
        <div class="muted-small">${escapeHtml(r.userName)} (${escapeHtml(r.userEmail)}) • ${escapeHtml(r.method)}: ${escapeHtml(r.accountNumber)}</div>
        ${isPending ? `
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button class="pill-chip emerald" data-resolve-req="${escapeHtml(r.id)}" data-resolve-status="APPROVED">${escapeHtml(tr.adminApprove)}</button>
            <button class="pill-chip gold" style="border-color:#ff453a;color:#ff453a;" data-resolve-req="${escapeHtml(r.id)}" data-resolve-status="REJECTED">${escapeHtml(tr.adminReject)}</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  el.querySelectorAll('[data-resolve-req]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resolveAdminWalletRequest(btn.dataset.resolveReq, btn.dataset.resolveStatus);
    });
  });
}

function renderAdminUsers() {
  const tr = I18N[currentLang] || I18N.en;
  const listEl = document.getElementById('admin-users-list');
  if (!listEl) return;
  listEl.innerHTML = state.adminUsers.map((u) => `
    <div class="ledger-card">
      <div class="card-header-row">
        <strong>${escapeHtml(u.displayName || 'Player')}</strong>
        <span class="gold-label">${formatIqd(u.balance)}</span>
      </div>
      <div class="muted-small">${escapeHtml(u.email || '')} • ${escapeHtml(tr.gamesWord)}: ${u.gamesPlayed || 0}</div>
      <div style="margin-top:8px;">
        <button class="pill-chip emerald" data-grant-uid="${escapeHtml(u.userId)}" data-grant-bal="${Number(u.balance || 0)}">${escapeHtml(tr.grant5kBtn)}</button>
      </div>
    </div>
  `).join('');
  listEl.querySelectorAll('[data-grant-uid]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.grantUid;
      const bal = Number(btn.dataset.grantBal || 0);
      await updateDoc(doc(db, 'users', uid), { balance: bal + 5000, updatedAt: serverTimestamp() });
      setBanner((I18N[currentLang] || I18N.en).msgGranted5k);
    });
  });
}

function switchDashboardPage(page) {
  state.dashPage = page;
  ['overview', 'deposit', 'withdraw'].forEach((p) => {
    document.getElementById(`dash-page-${p}`)?.classList.toggle('hidden', p !== page);
    document.getElementById(`dash-nav-${p}`)?.classList.toggle('active', p === page);
  });
}

// --- EVENT WIRING ---
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.nav;
    ['arena', 'dashboard', 'admin'].forEach((t) => document.getElementById(`tab-${t}`)?.classList.toggle('hidden', t !== tab));
  });
});

document.querySelectorAll('[data-dash-page]').forEach((btn) => {
  btn.addEventListener('click', () => switchDashboardPage(btn.dataset.dashPage));
});
document.getElementById('btn-open-deposit-page')?.addEventListener('click', () => switchDashboardPage('deposit'));
document.getElementById('btn-open-withdraw-page')?.addEventListener('click', () => switchDashboardPage('withdraw'));

document.querySelectorAll('[data-dep-method]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.depositMethod = btn.dataset.depMethod;
    document.querySelectorAll('[data-dep-method]').forEach((b) => b.classList.toggle('active', b === btn));
  });
});
document.querySelectorAll('[data-wd-method]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.withdrawMethod = btn.dataset.wdMethod;
    document.querySelectorAll('[data-wd-method]').forEach((b) => b.classList.toggle('active', b === btn));
  });
});
document.querySelectorAll('[data-dep-amt]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById('deposit-amount-input');
    if (inp) inp.value = btn.dataset.depAmt;
  });
});
document.querySelectorAll('[data-wd-amt]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById('withdraw-amount-input');
    if (inp) inp.value = btn.dataset.wdAmt;
  });
});
document.getElementById('btn-submit-deposit')?.addEventListener('click', submitDepositRequest);
document.getElementById('btn-submit-withdraw')?.addEventListener('click', submitWithdrawRequest);

document.getElementById('btn-toggle-zoom')?.addEventListener('click', () => {
  state.zoomCam = !state.zoomCam;
  renderStudioAndActiveSets();
});
document.getElementById('dot-balls')?.addEventListener('click', () => {
  state.showTop3 = false;
  document.getElementById('twenty-ball-box')?.classList.remove('hidden');
  document.getElementById('top3-wins-box')?.classList.add('hidden');
});
document.getElementById('dot-top3')?.addEventListener('click', () => {
  state.showTop3 = true;
  document.getElementById('twenty-ball-box')?.classList.add('hidden');
  document.getElementById('top3-wins-box')?.classList.remove('hidden');
});

document.getElementById('bet-type-select')?.addEventListener('change', (e) => { state.betType = e.target.value; });
document.getElementById('random-count-select')?.addEventListener('change', (e) => {
  state.randomCount = Number(e.target.value);
  document.getElementById('badge-random-count').textContent = String(state.randomCount);
});
document.getElementById('btn-quick-random')?.addEventListener('click', () => {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  state.selectedNumbers = new Set();
  for (let i = 0; i < state.randomCount; i++) {
    state.selectedNumbers.add(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-quick-perimeter')?.addEventListener('click', () => {
  const border = Array.from({ length: 80 }, (_, i) => i + 1).filter((n) => {
    const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10;
    return r === 0 || r === 7 || c === 0 || c === 9;
  });
  state.selectedNumbers = new Set(border.sort(() => Math.random() - 0.5).slice(0, state.randomCount));
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-quick-center')?.addEventListener('click', () => {
  const center = Array.from({ length: 80 }, (_, i) => i + 1).filter((n) => {
    const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10;
    return r >= 2 && r <= 5 && c >= 2 && c <= 7;
  });
  state.selectedNumbers = new Set(center.sort(() => Math.random() - 0.5).slice(0, state.randomCount));
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-clear-board')?.addEventListener('click', () => {
  state.selectedNumbers.clear();
  renderKenoGrid();
  renderBetSlipControls();
});

document.getElementById('btn-confirm-set')?.addEventListener('click', () => {
  const tr = I18N[currentLang] || I18N.en;
  if (state.selectedNumbers.size === 0) { setBanner(tr.errSelectRange); return; }
  const picks = Array.from(state.selectedNumbers).sort((a, b) => a - b);
  const draft = {
    id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`),
    selectedNumbers: picks,
    betType: state.betType,
    stake: state.stake,
    maxMultiplier: maxMultiplierFor(picks.length, state.betType, state.config.happyHourMultiplier)
  };
  if (state.oneClickBet) {
    placeDrafts([draft]);
    return;
  }
  state.stagedDrafts.push(draft);
  setSlipError(null);
  document.getElementById('bet-slip-modal')?.classList.remove('hidden');
  renderBetSlipControls();
});

document.getElementById('btn-open-slip-chip')?.addEventListener('click', () => {
  setSlipError(null);
  document.getElementById('bet-slip-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-slip')?.addEventListener('click', () => document.getElementById('bet-slip-modal')?.classList.add('hidden'));
document.getElementById('toggle-one-click')?.addEventListener('change', (e) => { state.oneClickBet = e.target.checked; renderBetSlipControls(); });
document.getElementById('btn-add-another-set')?.addEventListener('click', () => {
  document.getElementById('btn-quick-random')?.click();
  document.getElementById('btn-confirm-set')?.click();
});
document.getElementById('btn-stake-minus')?.addEventListener('click', () => {
  state.stake = Math.max(MIN_STAKE_IQD, state.stake - 1000);
  state.stagedDrafts.forEach((d) => { d.stake = state.stake; });
  renderBetSlipControls();
});
document.getElementById('btn-stake-plus')?.addEventListener('click', () => {
  state.stake = Math.min(MAX_STAKE_IQD, state.stake + 1000);
  state.stagedDrafts.forEach((d) => { d.stake = state.stake; });
  renderBetSlipControls();
});
document.querySelectorAll('[data-add-stake]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.stake = Math.min(MAX_STAKE_IQD, state.stake + Number(btn.dataset.addStake));
    state.stagedDrafts.forEach((d) => { d.stake = state.stake; });
    renderBetSlipControls();
  });
});
document.getElementById('btn-place-all-bets')?.addEventListener('click', () => placeDrafts(state.stagedDrafts));

document.querySelectorAll('[data-outcome]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-outcome]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.outcomeTab = btn.dataset.outcome;
    renderOutcomeSection();
  });
});
document.querySelectorAll('[data-history]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-history]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.historyTab = btn.dataset.history;
    renderHistorySection();
  });
});

document.getElementById('btn-sign-out')?.addEventListener('click', () => signOut(auth));
document.getElementById('btn-open-promo')?.addEventListener('click', () => document.getElementById('promo-modal')?.classList.remove('hidden'));
document.getElementById('btn-dash-promo')?.addEventListener('click', () => document.getElementById('promo-modal')?.classList.remove('hidden'));
document.getElementById('btn-close-promo')?.addEventListener('click', () => document.getElementById('promo-modal')?.classList.add('hidden'));
document.getElementById('btn-redeem-promo')?.addEventListener('click', async () => {
  const tr = I18N[currentLang] || I18N.en;
  const code = document.getElementById('promo-code-input').value.trim().toUpperCase();
  const fb = document.getElementById('promo-feedback');
  fb.classList.remove('hidden');
  try {
    const reward = await redeemPromoInternal(state.user.uid, code);
    fb.textContent = `+${formatIqd(reward)} ${tr.creditedSuffix}`;
    fb.style.color = '#30d158';
  } catch (e) {
    fb.textContent = e.message || tr.redeemFailed;
    fb.style.color = '#ff453a';
  }
});

// Admin save settings & create promo (aligned 1:1 with firestore.rules -> /game_config/live_settings)
const durRange = document.getElementById('admin-duration-range');
durRange?.addEventListener('input', () => { document.getElementById('admin-dur-val').textContent = `${durRange.value}s`; });
document.getElementById('btn-admin-save-config')?.addEventListener('click', async () => {
  const tr = I18N[currentLang] || I18N.en;
  try {
    await setDoc(doc(db, 'game_config', 'live_settings'), {
      roundDurationSeconds: Number(durRange.value),
      happyHourMultiplier: Number(document.getElementById('admin-boost-select').value),
      autoDrawEnabled: true,
      proModeBannerText: state.config.proModeBannerText || 'LIVE 3-MINUTE KENO STUDIO',
      maintenanceMode: false,
      updatedByUid: state.user.uid,
      updatedAt: serverTimestamp()
    }, { merge: true });
    setBanner(tr.msgAdminSaved);
  } catch (err) {
    setBanner(err?.message || 'Failed to save config');
  }
});
document.getElementById('btn-admin-create-promo')?.addEventListener('click', async () => {
  const tr = I18N[currentLang] || I18N.en;
  const code = document.getElementById('admin-promo-code').value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const reward = Math.max(1000, Math.min(5000000, Math.round(Number(document.getElementById('admin-promo-reward').value) || 5000)));
  if (code.length < 3) return;
  try {
    await setDoc(doc(db, 'promo_codes', code), {
      code, rewardCoins: reward, maxUses: 100, usedCount: 0, active: true,
      createdByUid: state.user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    setBanner(tr.msgPromoPublished(code, formatIqd(reward)));
  } catch (err) {
    setBanner(err?.message || 'Failed to publish promo code');
  }
});

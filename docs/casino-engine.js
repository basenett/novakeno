// ============================================================================
// NovaKeno Casino Engine V1
// - DraggonBet-matched Lobby (IMG_0846, IMG_0847 & video 18-07-28)
// - 13 Built-in REAL IQD Server-Authoritative Games (Supabase Postgres RPCs)
// - 3 User-Supplied External Provider Demo Games (honestly labeled DEMO FREE)
// - Admin Pro Hide/Unhide (default HIDDEN), Maintenance Mode, RTP & Analytics
// ============================================================================

import { supabase } from './supabase-data.js?v=27';

export const CASINO_CATALOG = [
  // ---- REAL IQD SLOTS (Nova Originals — Server-Authoritative Postgres RNG) ----
  {
    id: 'valkyries_riches',
    title: "Valkyrie's Riches",
    section: 'casino',
    category: 'slots',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 99,
    addedOrder: 1,
    rtp: '95%',
    theme: { bg1: '#4c1d95', bg2: '#1e1b4b', accent: '#facc15', icon: '⚔️', tag: '5×3 SLOT' },
    symbols: ['🛡️', '🪓', '⚡', '🐺', '👑', '💎']
  },
  {
    id: 'sweet_nova_rush',
    title: 'Sweet Nova Rush',
    section: 'casino',
    category: 'slots',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 98,
    addedOrder: 2,
    rtp: '95%',
    theme: { bg1: '#ec4899', bg2: '#7e22ce', accent: '#fde047', icon: '🍭', tag: 'CANDY SLOT' },
    symbols: ['🍇', '🍉', '🍑', '🍓', '🍬', '🍭']
  },
  {
    id: 'big_bass_nova',
    title: 'Big Bass Nova',
    section: 'casino',
    category: 'slots',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 97,
    addedOrder: 3,
    rtp: '95%',
    theme: { bg1: '#0284c7', bg2: '#0c4a6e', accent: '#4ade80', icon: '🐟', tag: 'FISHING SLOT' },
    symbols: ['⚓', '🪱', '🛟', '🎣', '🐟', '🏆']
  },
  {
    id: 'mr_chili_hot',
    title: 'Mr Chili Hot',
    section: 'casino',
    category: 'slots',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 96,
    addedOrder: 4,
    rtp: '95%',
    theme: { bg1: '#dc2626', bg2: '#7f1d1d', accent: '#fbbf24', icon: '🌶️', tag: 'TURBO SLOT' },
    symbols: ['🍋', '🌮', '🌵', '🔥', '🌶️', '💰']
  },
  {
    id: 'mystery_clue_vault',
    title: 'Mystery Clue Vault',
    section: 'casino',
    category: 'slots',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 92,
    addedOrder: 5,
    rtp: '95%',
    theme: { bg1: '#334155', bg2: '#0f172a', accent: '#f5b800', icon: '🕵️', tag: 'NOIR SLOT' },
    symbols: ['🗝️', '🕯️', '🔍', '💼', '👑', '💎']
  },
  {
    id: 'aztec_golden_wheel',
    title: 'Aztec Golden Wheel',
    section: 'casino',
    category: 'slots',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 95,
    addedOrder: 6,
    rtp: '95%',
    theme: { bg1: '#b45309', bg2: '#451a03', accent: '#fde047', icon: '🎡', tag: 'UP TO 25×' }
  },
  // ---- REAL IQD INSTANT & CRASH ----
  {
    id: 'nova_mines',
    title: 'Nova Mines',
    section: 'casino',
    category: 'instant',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 98,
    addedOrder: 7,
    rtp: '95%',
    theme: { bg1: '#059669', bg2: '#064e3b', accent: '#34d399', icon: '💣', tag: '5×5 GRID' }
  },
  {
    id: 'nova_crash',
    title: 'Nova Crash',
    section: 'casino',
    category: 'crash',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 96,
    addedOrder: 8,
    rtp: '95%',
    theme: { bg1: '#ea580c', bg2: '#431407', accent: '#facc15', icon: '🚀', tag: 'UP TO 100×' }
  },
  {
    id: 'nova_plinko',
    title: 'Nova Plinko',
    section: 'casino',
    category: 'instant',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 93,
    addedOrder: 9,
    rtp: '95%',
    theme: { bg1: '#2563eb', bg2: '#172554', accent: '#60a5fa', icon: '🔮', tag: '16× MAX' }
  },
  {
    id: 'nova_dice',
    title: 'Nova Dice',
    section: 'casino',
    category: 'instant',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 91,
    addedOrder: 10,
    rtp: '95%',
    theme: { bg1: '#0d9488', bg2: '#134e4a', accent: '#5eead4', icon: '🎲', tag: 'SLIDER' }
  },
  // ---- REAL IQD TABLE & LIVE CASINO ----
  {
    id: 'nova_roulette',
    title: 'Nova Roulette',
    section: 'live',
    category: 'table',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 97,
    addedOrder: 11,
    rtp: '97.3%',
    theme: { bg1: '#15803d', bg2: '#052e16', accent: '#f5b800', icon: '🎯', tag: '35× STRAIGHT' }
  },
  {
    id: 'nova_coin_flip',
    title: 'Nova Coin Flip',
    section: 'live',
    category: 'table',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 88,
    addedOrder: 12,
    rtp: '95%',
    theme: { bg1: '#ca8a04', bg2: '#713f12', accent: '#fef08a', icon: '🪙', tag: '50 / 50' }
  },
  {
    id: 'nova_hi_lo',
    title: 'Nova Hi-Lo',
    section: 'live',
    category: 'table',
    provider: 'nova',
    providerLabel: 'Nova Originals',
    mode: 'real',
    popularity: 89,
    addedOrder: 13,
    rtp: '95%',
    theme: { bg1: '#4338ca', bg2: '#1e1b4b', accent: '#a5b4fc', icon: '🃏', tag: 'CARDS' }
  },
  // ---- USER-SUPPLIED EXTERNAL HTML5 DEMO GAMES (CLEARLY LABELED DEMO FREE) ----
  {
    id: 'wm_valkyries_warrior',
    title: 'Valkyries Warrior',
    section: 'casino',
    category: 'slots',
    provider: 'worldmatch',
    providerLabel: 'WorldMatch',
    mode: 'demo',
    url: 'https://staticcasino.worldmatch.eu/resources/HTML5/SlotMachine/ValkyriesWarrior/index.html?usertoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&sessiontoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&licenseeid=225&gameid=1225&configurationid=29205&language=EN&toggle=0',
    popularity: 94,
    addedOrder: 14,
    rtp: 'DEMO',
    theme: { bg1: '#92400e', bg2: '#1f2937', accent: '#fbbf24', icon: '🗡️', tag: 'HTML5 DEMO' }
  },
  {
    id: 'wm_super_clue',
    title: 'Super Clue',
    section: 'casino',
    category: 'slots',
    provider: 'worldmatch',
    providerLabel: 'WorldMatch',
    mode: 'demo',
    url: 'https://staticcasino.worldmatch.eu/resources/HTML5/PlayLabs/SuperClue/index.html?usertoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&sessiontoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&licenseeid=225&gameid=870&configurationid=10491&language=EN&toggle=0',
    popularity: 86,
    addedOrder: 15,
    rtp: 'DEMO',
    theme: { bg1: '#475569', bg2: '#09090b', accent: '#e2e8f0', icon: '🔎', tag: 'HTML5 DEMO' }
  },
  {
    id: 'pp_big_bass_splash',
    title: 'Big Bass Splash',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.guerzztxpl.net/gs2c/html5Game.do?extGame=1&symbol=vs10txbigbass&gname=Big%20Bass%20Splash&jurisdictionID=UK&lobbyUrl=https%3A%2F%2Fwww.netbetvip.com%2F%7Blang%7D%2Fcasino&mgckey=stylename@gr8str_netbetvipcom~SESSION@e67ab481-532a-48d0-a071-c014e7f58d0e',
    popularity: 95,
    addedOrder: 16,
    rtp: 'DEMO',
    theme: { bg1: '#0369a1', bg2: '#164e63', accent: '#facc15', icon: '🐟', tag: 'HTML5 DEMO' }
  }
];

const CASINO_COPY = {
  en: {
    casino: 'Casino',
    liveCasino: 'Live Casino',
    balance: 'Real IQD Balance',
    history: 'History',
    all: 'All',
    slots: 'Slots',
    crash: 'Crash',
    instant: 'Instant',
    table: 'Table',
    orderBy: 'Order by:',
    pop: 'Popularity',
    newest: 'Newest',
    az: 'A-Z',
    providers: 'Providers:',
    allProviders: 'All Game Providers',
    searchPh: 'Search games',
    realBadge: 'REAL IQD',
    demoBadge: 'DEMO',
    maintTitle: 'Casino Maintenance',
    maintDesc: 'Casino games are temporarily paused for updates. Please check back shortly.',
    hiddenBanner: 'ADMIN PREVIEW — Casino is currently HIDDEN from regular players.',
    maintBanner: 'ADMIN PREVIEW — Casino Maintenance Mode is ON.',
    demoNotice: 'Provider Demo Mode — Free-play credits only (real IQD balance is NOT changed).',
    noGames: 'No games match your filter.',
    betLbl: 'Bet (IQD)',
    spinBtn: 'SPIN',
    playBtn: 'PLAY',
    startMines: 'START GAME',
    cashoutBtn: 'CASHOUT',
    lowBal: 'Insufficient balance — please deposit first.',
    winMsg: (m, p) => `🎉 WIN ${m}× — +${p.toLocaleString('en-US')} IQD`,
    lossMsg: 'No win — try again!',
    histTitle: 'Recent Casino Rounds',
    emptyHist: 'No casino rounds played yet.',
    sqlMissing: 'Run SQL migration 20261230000024_casino_full_engine.sql in Supabase first.',
    adminTitle: 'Casino Control & Visibility',
    adminHide: 'Hidden',
    adminShow: 'Visible',
    previewBtn: 'Open / Preview Casino',
    saveBtn: 'Save Casino Settings'
  },
  kmr: {
    casino: 'کاسینو',
    liveCasino: 'لایڤ کاسینو',
    balance: 'باڵانسا ڕاستەقینە (IQD)',
    history: 'مێژوو',
    all: 'هەمی',
    slots: 'سلۆت',
    crash: 'کراش',
    instant: 'خێرا',
    table: 'تەبلە',
    orderBy: 'ڕێزبەندی:',
    pop: 'بەناوبانگ',
    newest: 'نوی',
    az: 'A-Z',
    providers: 'دابینکەر:',
    allProviders: 'هەمی دابینکەر',
    searchPh: 'ل گەل ناڤێ یاریێ بگەڕێ',
    realBadge: 'REAL IQD',
    demoBadge: 'دیمۆ',
    maintTitle: 'کاسینو د چاککرنێ دایە',
    maintDesc: 'یاریێن کاسینو بو دەمەکی هاتینە ڕاگرتن بو نویکرنێ.',
    hiddenBanner: 'پێشبینینا ئەدمین — کاسینو نوکە بو یاریزانان ڤەشارتییە.',
    maintBanner: 'پێشبینینا ئەدمین — دۆخێ چاککرنێ چالاکە.',
    demoNotice: 'دۆخێ دیمۆ یێ دابینکەری — تەنێ کرێدیتێ فەیک یێ بەلاشی (باڵانسا IQD ناگوهڕیت).',
    noGames: 'چ یاری نەهاتنە دیتن.',
    betLbl: 'بەهایێ گرەوێ (IQD)',
    spinBtn: 'سپین',
    playBtn: 'یاری بکە',
    startMines: 'دەستپێبکە',
    cashoutBtn: 'وەرگرتن (CASHOUT)',
    lowBal: 'باڵانسا تە بەس نینە — تکایە سەرەتا پەرە زێدە بکە.',
    winMsg: (m, p) => `🎉 سەرکەوتن ${m}× — +${p.toLocaleString('en-US')} IQD`,
    lossMsg: 'سەرکەوتن نەبوو — جارەکا دی!',
    histTitle: 'دوماهیک یاریێن کاسینو',
    emptyHist: 'هێشتا چ یاری نەهاتینە کرن.',
    sqlMissing: 'تکایە SQL یا 20261230000024_casino_full_engine.sql د Supabase دا برێڤە ببە.',
    adminTitle: 'کۆنترۆڵ و ڤەشارتنا کاسینو',
    adminHide: 'ڤەشارتی',
    adminShow: 'دیارە',
    previewBtn: 'ڤەکرن / پێشبینینا کاسینو',
    saveBtn: 'خەزنکرنا ڕێکخستنان'
  },
  ckb: {
    casino: 'کاسینۆ',
    liveCasino: 'لایڤ کاسینۆ',
    balance: 'باڵانسی ڕاستەقینە (IQD)',
    history: 'مێژوو',
    all: 'هەموو',
    slots: 'سلۆت',
    crash: 'کراش',
    instant: 'خێرا',
    table: 'مێز',
    orderBy: 'ڕیزبەندی:',
    pop: 'بەناوبانگ',
    newest: 'نوێ',
    az: 'A-Z',
    providers: 'دابینکەر:',
    allProviders: 'هەموو دابینکەرەکان',
    searchPh: 'گەڕان بۆ یاری',
    realBadge: 'REAL IQD',
    demoBadge: 'دیمۆ',
    maintTitle: 'کاسینۆ لە چاککردنەوەدایە',
    maintDesc: 'یارییەکانی کاسینۆ بە کاتی ڕاگیراون بۆ نوێکردنەوە.',
    hiddenBanner: 'پێشبینینی ئەدمین — کاسینۆ ئێستا بۆ بەکارهێنەران شاراوەیە.',
    maintBanner: 'پێشبینینی ئەدمین — دۆخی چاککردنەوە چالاکە.',
    demoNotice: 'دۆخی دیمۆی دابینکەر — تەنها کرێدیتی خۆڕایی (باڵانسی IQD ناگۆڕێت).',
    noGames: 'هیچ یارییەک نەدۆزرایەوە.',
    betLbl: 'بڕی گرەو (IQD)',
    spinBtn: 'سپین',
    playBtn: 'یاری بکە',
    startMines: 'دەستپێبکە',
    cashoutBtn: 'کاشئاوت',
    lowBal: 'باڵانست بەش ناکات — تکایە سەرەتا پارە زیاد بکە.',
    winMsg: (m, p) => `🎉 بردنەوە ${m}× — +${p.toLocaleString('en-US')} IQD`,
    lossMsg: 'نەبردتەوە — دووبارە هەوڵبدەرەوە!',
    histTitle: 'دواین یارییەکانی کاسینۆ',
    emptyHist: 'هێشتا هیچ یارییەک نەکراوە.',
    sqlMissing: 'تکایە SQL ی 20261230000024_casino_full_engine.sql لە Supabase جێبەجێ بکە.',
    adminTitle: 'کۆنترۆڵی کاسینۆ',
    adminHide: 'شاراوە',
    adminShow: 'دیار',
    previewBtn: 'کردنەوە / پێشبینینی کاسینۆ',
    saveBtn: 'پاشەکەوتکردن'
  },
  ar: {
    casino: 'كازينو',
    liveCasino: 'كازينو مباشر',
    balance: 'الرصيد الحقيقي (IQD)',
    history: 'السجل',
    all: 'الكل',
    slots: 'سلوتس',
    crash: 'كراش',
    instant: 'سريع',
    table: 'طاولة',
    orderBy: 'الترتيب:',
    pop: 'الأكثر شعبية',
    newest: 'الأحدث',
    az: 'أ-ي',
    providers: 'المزود:',
    allProviders: 'جميع المزودين',
    searchPh: 'ابحث عن لعبة',
    realBadge: 'REAL IQD',
    demoBadge: 'تجريبي',
    maintTitle: 'صيانة الكازينو',
    maintDesc: 'ألعاب الكازينو متوقفة مؤقتاً للصيانة والتحديث.',
    hiddenBanner: 'معاينة الأدمن — الكازينو مخفي حالياً عن المستخدمين.',
    maintBanner: 'معاينة الأدمن — وضع الصيانة مفعّل.',
    demoNotice: 'وضع تجريبي من المزود — رصيد مجاني فقط ولا يؤثر على رصيدك الحقيقي IQD.',
    noGames: 'لا توجد ألعاب مطابقة.',
    betLbl: 'قيمة الرهان (IQD)',
    spinBtn: 'تدوير',
    playBtn: 'العب',
    startMines: 'ابدأ اللعبة',
    cashoutBtn: 'سحب الأرباح',
    lowBal: 'الرصيد غير كافٍ — يرجى الإيداع أولاً.',
    winMsg: (m, p) => `🎉 ربح ${m}× — +${p.toLocaleString('en-US')} IQD`,
    lossMsg: 'حظ أوفر في الجولة القادمة!',
    histTitle: 'آخر جولات الكازينو',
    emptyHist: 'لم تلعب أي جولة بعد.',
    sqlMissing: 'شغّل ملف SQL 20261230000024_casino_full_engine.sql في Supabase أولاً.',
    adminTitle: 'إعدادات الكازينو',
    adminHide: 'مخفي',
    adminShow: 'ظاهر',
    previewBtn: 'فتح / معاينة الكازينو',
    saveBtn: 'حفظ الإعدادات'
  }
};

export const casinoState = {
  settings: {
    visible_to_users: false, // DEFAULT HIDDEN until Pro Admin enables!
    maintenance_mode: false,
    maintenance_note: '',
    min_bet_iqd: 250,
    max_bet_iqd: 250000,
    max_payout_iqd: 10000000,
    target_rtp: 95,
    show_demo_providers: true,
    disabled_games: []
  },
  section: 'casino',
  category: 'all',
  provider: 'all',
  sort: 'pop',
  search: '',
  betAmount: 1000,
  activeGame: null,
  busy: false,
  history: [],
  showHistory: false,
  analytics: null,
  mines: { sessionId: null, count: 3, revealed: [], mines: [], status: 'IDLE', mult: 1.0, nextMult: 1.0, payout: 0 },
  wheelAngle: 0,
  dice: { target: 50, direction: 'OVER', lastRoll: null },
  crash: { target: 2.0, lastPoint: null, cashedOut: false },
  coinPick: 'HEADS',
  hiLo: { baseCard: 7, nextCard: null, pick: 'HIGH' },
  roulPick: 'RED',
  roulLast: null,
  plinkoLastBucket: -1,
  sqlReady: true
};

let _hooks = {
  getLang: () => 'en',
  getBalance: () => 0,
  isProAdmin: () => false,
  onBalanceUpdate: () => {},
  onSettingsChange: () => {},
  onOpenPreview: () => {},
  onOpenAdmin: () => {}
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cCopy = () => CASINO_COPY[_hooks.getLang()] || CASINO_COPY.en;
const makeReqId = (p = 'cas') => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const LS_CASINO_VIS_KEY = 'novakeno_casino_vis_cache_v1';
function readLocalFallback() {
  try {
    const raw = localStorage.getItem(LS_CASINO_VIS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...casinoState.settings, ...parsed };
    }
  } catch (_) {}
  return casinoState.settings;
}
function writeLocalFallback(s) {
  try {
    localStorage.setItem(LS_CASINO_VIS_KEY, JSON.stringify({
      visible_to_users: Boolean(s.visible_to_users),
      maintenance_mode: Boolean(s.maintenance_mode),
      maintenance_note: String(s.maintenance_note || ''),
      show_demo_providers: s.show_demo_providers !== false
    }));
  } catch (_) {}
}

export function initCasinoEngine(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  casinoState.settings = readLocalFallback();
  bindCasinoStaticEvents();
  refreshCasinoSettings().catch(() => {});
  return casinoState.settings;
}

export function isCasinoVisibleToUsers() {
  return Boolean(casinoState.settings?.visible_to_users);
}

export function isCasinoMaintenance() {
  return Boolean(casinoState.settings?.maintenance_mode);
}

export async function refreshCasinoSettings() {
  try {
    const { data, error } = await supabase.rpc('casino_get_settings');
    if (error) {
      casinoState.sqlReady = false;
      return casinoState.settings;
    }
    casinoState.sqlReady = true;
    if (data && typeof data === 'object') {
      casinoState.settings = {
        ...casinoState.settings,
        ...data,
        disabled_games: Array.isArray(data.disabled_games) ? data.disabled_games : []
      };
      writeLocalFallback(casinoState.settings);
      _hooks.onSettingsChange(casinoState.settings);
      renderCasinoAdminCard();
      if (!document.getElementById('tab-casino')?.classList.contains('hidden')) {
        renderCasinoLobby();
      }
    }
  } catch (_) {}
  return casinoState.settings;
}

export async function saveCasinoAdminSettings(patch = {}) {
  if (!_hooks.isProAdmin()) return null;
  const next = { ...casinoState.settings, ...patch };
  casinoState.settings = next;
  writeLocalFallback(next);
  _hooks.onSettingsChange(next);
  renderCasinoAdminCard();
  if (!document.getElementById('tab-casino')?.classList.contains('hidden')) {
    renderCasinoLobby();
  }
  try {
    const { data, error } = await supabase.rpc('casino_admin_update_settings', {
      p_visible_to_users: next.visible_to_users,
      p_maintenance_mode: next.maintenance_mode,
      p_maintenance_note: next.maintenance_note || '',
      p_min_bet_iqd: Number(next.min_bet_iqd || 250),
      p_max_bet_iqd: Number(next.max_bet_iqd || 250000),
      p_max_payout_iqd: Number(next.max_payout_iqd || 10000000),
      p_target_rtp: Number(next.target_rtp || 95),
      p_show_demo_providers: next.show_demo_providers !== false,
      p_disabled_games: Array.isArray(next.disabled_games) ? next.disabled_games : []
    });
    if (error) {
      casinoState.sqlReady = false;
      return { ok: false, error: error.message || cCopy().sqlMissing };
    }
    casinoState.sqlReady = true;
    if (data) {
      casinoState.settings = { ...casinoState.settings, ...data };
      writeLocalFallback(casinoState.settings);
      _hooks.onSettingsChange(casinoState.settings);
    }
    renderCasinoAdminCard();
    return { ok: true, settings: casinoState.settings };
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

export async function refreshCasinoAnalytics() {
  if (!_hooks.isProAdmin()) return null;
  try {
    const { data, error } = await supabase.rpc('casino_admin_get_analytics');
    if (!error && data) {
      casinoState.analytics = data;
      renderCasinoAdminCard();
      return data;
    }
  } catch (_) {}
  return null;
}

export async function fetchCasinoHistory(limit = 25) {
  try {
    const { data, error } = await supabase.rpc('casino_get_history', { p_limit: limit });
    if (!error && Array.isArray(data)) {
      casinoState.history = data;
      return data;
    }
  } catch (_) {}
  return [];
}

function renderGamePosterSvg(game) {
  const { bg1, bg2, accent, icon, tag } = game.theme;
  const gid = `casG_${game.id}`;
  return `<svg viewBox="0 0 200 188" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}" />
        <stop offset="100%" stop-color="${bg2}" />
      </linearGradient>
      <radialGradient id="${gid}_glow" cx="50%" cy="42%" r="46%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.45" />
        <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="200" height="188" fill="url(#${gid})" />
    <circle cx="100" cy="78" r="76" fill="url(#${gid}_glow)" />
    <circle cx="100" cy="78" r="50" fill="rgba(255,255,255,0.08)" stroke="${accent}" stroke-width="2" stroke-opacity="0.45" />
    <text x="100" y="96" text-anchor="middle" font-size="60">${icon}</text>
    <rect x="34" y="138" width="132" height="24" rx="12" fill="rgba(0,0,0,0.48)" stroke="${accent}" stroke-width="1" stroke-opacity="0.55" />
    <text x="100" y="154" text-anchor="middle" fill="${accent}" font-family="system-ui,-apple-system,sans-serif" font-size="11.5" font-weight="900" letter-spacing="0.06em">${esc(tag)}</text>
  </svg>`;
}

export function renderCasinoLobby() {
  const root = document.getElementById('tab-casino');
  if (!root) return;
  const t = cCopy();
  const isPro = _hooks.isProAdmin();
  const cfg = casinoState.settings;
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));

  // Non-admin maintenance screen
  if (cfg.maintenance_mode && !isPro) {
    root.innerHTML = `<div class="cas-shell">
      <div class="cas-maint-box">
        <div class="cas-maint-ico">⚙️</div>
        <h3>${esc(t.maintTitle)}</h3>
        <p>${esc(cfg.maintenance_note || t.maintDesc)}</p>
      </div>
    </div>`;
    return;
  }

  const showDemos = cfg.show_demo_providers !== false;
  let list = CASINO_CATALOG.filter((g) => {
    if (g.mode === 'demo' && !showDemos) return false;
    if (casinoState.section === 'live' && g.section !== 'live') return false;
    if (casinoState.section === 'casino' && g.section === 'live') return false;
    if (casinoState.category !== 'all') {
      if (casinoState.category === 'nova') { if (g.provider !== 'nova') return false; }
      else if (casinoState.category === 'worldmatch') { if (g.provider !== 'worldmatch') return false; }
      else if (casinoState.category === 'pragmatic') { if (g.provider !== 'pragmatic') return false; }
      else if (g.category !== casinoState.category) return false;
    }
    if (casinoState.provider !== 'all' && g.provider !== casinoState.provider) return false;
    if (casinoState.search.trim()) {
      const q = casinoState.search.trim().toLowerCase();
      if (!`${g.title} ${g.providerLabel} ${g.category}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  if (casinoState.sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
  else if (casinoState.sort === 'newest') list.sort((a, b) => b.addedOrder - a.addedOrder);
  else list.sort((a, b) => b.popularity - a.popularity);

  const disabledSet = new Set(Array.isArray(cfg.disabled_games) ? cfg.disabled_games : []);
  const adminBanner = isPro && (!cfg.visible_to_users || cfg.maintenance_mode)
    ? `<div class="cas-admin-banner">
        <span>${esc(cfg.maintenance_mode ? t.maintBanner : t.hiddenBanner)}</span>
        <button type="button" class="cas-sort-btn" id="btn-cas-admin-go-ctrl">Settings</button>
      </div>`
    : '';

  const catTabs = [
    { id: 'all', icon: '💎', label: t.all },
    { id: 'slots', icon: '🎰', label: t.slots },
    { id: 'instant', icon: '⚡', label: t.instant },
    { id: 'crash', icon: '🚀', label: t.crash },
    { id: 'table', icon: '🎯', label: t.table },
    { id: 'nova', icon: '👑', label: 'Nova Originals' },
    ...(showDemos ? [
      { id: 'worldmatch', icon: 'WM', label: 'WorldMatch' },
      { id: 'pragmatic', icon: 'PP', label: 'PragmaticPlay' }
    ] : [])
  ];

  const histSection = casinoState.showHistory ? `
    <div class="cas-ctrl-card">
      <div class="cas-mines-meta">
        <strong>${esc(t.histTitle)}</strong>
        <button type="button" class="cas-sort-btn" id="btn-cas-close-hist">✕</button>
      </div>
      <div class="cas-hist-list">
        ${casinoState.history.length
          ? casinoState.history.map((r) => `<div class="cas-hist-row">
              <div><strong>${esc(r.game_title)}</strong> <small class="mono">(${Number(r.bet_amount).toLocaleString('en-US')} IQD)</small></div>
              <span class="${Number(r.payout) > 0 ? 'cas-hist-win' : 'cas-hist-loss'} mono">${Number(r.payout) > 0 ? `+${Number(r.payout).toLocaleString('en-US')} (${Number(r.multiplier).toFixed(2)}×)` : `-${Number(r.bet_amount).toLocaleString('en-US')}`}</span>
            </div>`).join('')
          : `<div style="color:#9ca3af;font-size:12px;text-align:center;padding:10px;">${esc(t.emptyHist)}</div>`}
      </div>
    </div>` : '';

  root.innerHTML = `<div class="cas-shell">
    ${adminBanner}
    <div class="cas-top-bars">
      <button type="button" class="cas-gold-bar ${casinoState.section === 'casino' ? 'is-active' : 'is-inactive'}" data-cas-sec="casino">${esc(t.casino)}</button>
      <button type="button" class="cas-gold-bar ${casinoState.section === 'live' ? 'is-active' : 'is-inactive'}" data-cas-sec="live">${esc(t.liveCasino)}</button>
    </div>

    <div class="cas-bal-strip">
      <div class="cas-bal-left">
        <span class="cas-bal-lbl">${esc(t.balance)}</span>
        <span class="cas-bal-val mono" id="cas-lobby-bal" dir="ltr">${bal.toLocaleString('en-US')} IQD</span>
      </div>
      <button type="button" class="cas-hist-btn" id="btn-cas-toggle-hist">${esc(t.history)}</button>
    </div>

    ${histSection}

    <div class="cas-cat-strip" role="tablist">
      ${catTabs.map((c) => `<button type="button" class="cas-cat-pill ${casinoState.category === c.id ? 'active' : ''}" data-cas-cat="${c.id}"><span>${esc(c.icon)}</span><span>${esc(c.label)}</span></button>`).join('')}
    </div>

    <div class="cas-filter-row">
      <span class="cas-filter-lbl">${esc(t.orderBy)}</span>
      <div class="cas-sort-pills">
        <button type="button" class="cas-sort-btn ${casinoState.sort === 'pop' ? 'active' : ''}" data-cas-sort="pop">${esc(t.pop)}</button>
        <button type="button" class="cas-sort-btn ${casinoState.sort === 'newest' ? 'active' : ''}" data-cas-sort="newest">${esc(t.newest)}</button>
        <button type="button" class="cas-sort-btn ${casinoState.sort === 'az' ? 'active' : ''}" data-cas-sort="az">${esc(t.az)}</button>
      </div>
    </div>

    <div class="cas-filter-row">
      <span class="cas-filter-lbl">${esc(t.providers)}</span>
      <select class="cas-prov-select" id="cas-prov-select" aria-label="Game Providers">
        <option value="all" ${casinoState.provider === 'all' ? 'selected' : ''}>${esc(t.allProviders)}</option>
        <option value="nova" ${casinoState.provider === 'nova' ? 'selected' : ''}>Nova Originals (Real IQD)</option>
        ${showDemos ? `<option value="worldmatch" ${casinoState.provider === 'worldmatch' ? 'selected' : ''}>WorldMatch (Demo)</option>
        <option value="pragmatic" ${casinoState.provider === 'pragmatic' ? 'selected' : ''}>Pragmatic Play (Demo)</option>` : ''}
      </select>
    </div>

    <div class="cas-search-wrap">
      <svg class="cas-search-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      <input type="search" id="cas-search-input" class="cas-search-input" placeholder="${esc(t.searchPh)}" value="${esc(casinoState.search)}" />
    </div>

    <div class="cas-games-grid">
      ${list.length
        ? list.map((g) => {
            const isDis = disabledSet.has(g.id);
            return `<button type="button" class="cas-game-card ${isDis ? 'is-disabled' : ''}" data-cas-game="${esc(g.id)}" ${isDis && !isPro ? 'disabled' : ''}>
              <div class="cas-game-art">
                ${renderGamePosterSvg(g)}
                <span class="cas-mode-badge ${g.mode === 'real' ? 'is-real' : 'is-demo'}">${esc(g.mode === 'real' ? t.realBadge : t.demoBadge)}</span>
                <span class="cas-rtp-badge mono">${esc(g.rtp)}</span>
              </div>
              <span class="cas-game-title">${esc(g.title)}</span>
            </button>`;
          }).join('')
        : `<div class="cas-maint-box" style="grid-column:1/-1;"><p>${esc(t.noGames)}</p></div>`}
    </div>
  </div>`;

  // Bind lobby events
  root.querySelectorAll('[data-cas-sec]').forEach((b) => b.addEventListener('click', () => {
    casinoState.section = b.dataset.casSec || 'casino';
    casinoState.category = 'all';
    renderCasinoLobby();
  }));
  root.querySelectorAll('[data-cas-cat]').forEach((b) => b.addEventListener('click', () => {
    casinoState.category = b.dataset.casCat || 'all';
    renderCasinoLobby();
  }));
  root.querySelectorAll('[data-cas-sort]').forEach((b) => b.addEventListener('click', () => {
    casinoState.sort = b.dataset.casSort || 'pop';
    renderCasinoLobby();
  }));
  root.querySelector('#cas-prov-select')?.addEventListener('change', (e) => {
    casinoState.provider = e.target.value || 'all';
    renderCasinoLobby();
  });
  root.querySelector('#cas-search-input')?.addEventListener('input', (e) => {
    casinoState.search = e.target.value || '';
    const cursor = e.target.selectionStart || casinoState.search.length;
    renderCasinoLobby();
    const nextInp = document.getElementById('cas-search-input');
    if (nextInp) {
      nextInp.focus();
      try { nextInp.setSelectionRange(cursor, cursor); } catch (_) {}
    }
  });
  root.querySelector('#btn-cas-toggle-hist')?.addEventListener('click', async () => {
    casinoState.showHistory = !casinoState.showHistory;
    if (casinoState.showHistory) await fetchCasinoHistory(25);
    renderCasinoLobby();
  });
  root.querySelector('#btn-cas-close-hist')?.addEventListener('click', () => {
    casinoState.showHistory = false;
    renderCasinoLobby();
  });
  root.querySelector('#btn-cas-admin-go-ctrl')?.addEventListener('click', () => {
    if (typeof _hooks.onOpenAdmin === 'function') _hooks.onOpenAdmin();
  });
  root.querySelectorAll('[data-cas-game]').forEach((b) => b.addEventListener('click', () => {
    const game = CASINO_CATALOG.find((x) => x.id === b.dataset.casGame);
    if (game) openCasinoGame(game);
  }));
}

export function syncCasinoBalanceUi() {
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));
  const fmt = `${bal.toLocaleString('en-US')} IQD`;
  const lobbyEl = document.getElementById('cas-lobby-bal');
  if (lobbyEl) lobbyEl.textContent = fmt;
  const pEl = document.getElementById('cas-player-bal');
  if (pEl) pEl.textContent = fmt;
}

function bindCasinoStaticEvents() {
  document.getElementById('btn-cas-close-player')?.addEventListener('click', closeCasinoGame);
  document.getElementById('btn-cas-fullscreen-player')?.addEventListener('click', () => {
    const modal = document.getElementById('casino-player-modal');
    if (!modal) return;
    if (!document.fullscreenElement) modal.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
}

export function openCasinoGame(game) {
  const modal = document.getElementById('casino-player-modal');
  const titleEl = document.getElementById('cas-player-title');
  const subEl = document.getElementById('cas-player-sub');
  const balEl = document.getElementById('cas-player-bal');
  const bodyEl = document.getElementById('cas-player-body');
  if (!modal || !bodyEl) return;

  casinoState.activeGame = game;
  casinoState.busy = false;
  casinoState.mines = { sessionId: null, count: 3, revealed: [], mines: [], status: 'IDLE', mult: 1.0, nextMult: 1.0, payout: 0 };

  const t = cCopy();
  if (titleEl) titleEl.textContent = game.title;
  if (subEl) {
    subEl.textContent = game.mode === 'real' ? `${game.providerLabel} • REAL IQD` : `${game.providerLabel} • DEMO FREE PLAY`;
    subEl.classList.toggle('is-demo', game.mode !== 'real');
  }
  if (balEl) {
    balEl.classList.toggle('hidden', game.mode !== 'real');
    balEl.textContent = `${Math.max(0, Math.round(Number(_hooks.getBalance() || 0))).toLocaleString('en-US')} IQD`;
  }
  modal.classList.remove('hidden');

  if (game.mode === 'demo') {
    bodyEl.classList.add('is-iframe');
    bodyEl.innerHTML = `<div class="cas-demo-banner">${esc(t.demoNotice)}</div>
      <iframe class="cas-game-iframe" src="${esc(game.url)}" allow="fullscreen; autoplay; encrypted-media" allowfullscreen loading="eager"></iframe>`;
    return;
  }

  bodyEl.classList.remove('is-iframe');
  renderBuiltInGameUi(game, bodyEl);
}

export function closeCasinoGame() {
  const modal = document.getElementById('casino-player-modal');
  const bodyEl = document.getElementById('cas-player-body');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (modal) modal.classList.add('hidden');
  if (bodyEl) bodyEl.innerHTML = '';
  casinoState.activeGame = null;
  casinoState.busy = false;
  renderCasinoLobby();
}

function renderBetControlsHtml(actionLabel, isCashout = false, disableBet = false) {
  const cfg = casinoState.settings;
  const chips = [500, 1000, 2500, 5000, 10000, 25000, 50000];
  const t = cCopy();
  return `<div class="cas-ctrl-card">
    <div class="cas-chips-row">
      ${chips.map((c) => `<button type="button" class="cas-chip-btn ${Number(casinoState.betAmount) === c ? 'active' : ''}" data-cas-chip="${c}" ${disableBet ? 'disabled' : ''}>${c >= 1000 ? `${c / 1000}K` : c}</button>`).join('')}
      <button type="button" class="cas-chip-btn" data-cas-chip="MAX" ${disableBet ? 'disabled' : ''}>MAX</button>
    </div>
    <div class="cas-bet-row">
      <input type="number" id="cas-bet-input" class="cas-bet-input mono" min="${cfg.min_bet_iqd}" max="${cfg.max_bet_iqd}" step="250" value="${casinoState.betAmount}" ${disableBet ? 'disabled' : ''} aria-label="${esc(t.betLbl)}" />
      <span class="mono" style="font-size:12px;font-weight:800;color:#9ca3af;">IQD</span>
    </div>
    <button type="button" id="btn-cas-action" class="cas-play-btn ${isCashout ? 'is-cashout' : ''}" ${casinoState.busy ? 'disabled' : ''}>${esc(actionLabel)}</button>
    <div style="text-align:center;font-size:10.5px;color:#9ca3af;">Min ${Number(cfg.min_bet_iqd).toLocaleString('en-US')} • Max ${Number(cfg.max_bet_iqd).toLocaleString('en-US')} IQD • Server-Verified RNG</div>
  </div>`;
}

function bindSharedBetControls(bodyEl, onAction) {
  const cfg = casinoState.settings;
  bodyEl.querySelectorAll('[data-cas-chip]').forEach((b) => b.addEventListener('click', () => {
    const val = b.dataset.casChip;
    if (val === 'MAX') casinoState.betAmount = Math.max(Number(cfg.min_bet_iqd), Math.min(Number(cfg.max_bet_iqd), Math.floor(Number(_hooks.getBalance() || 0))));
    else casinoState.betAmount = Number(val) || 1000;
    const inp = bodyEl.querySelector('#cas-bet-input');
    if (inp) inp.value = casinoState.betAmount;
    bodyEl.querySelectorAll('[data-cas-chip]').forEach((x) => x.classList.toggle('active', x.dataset.casChip === val));
  }));
  bodyEl.querySelector('#cas-bet-input')?.addEventListener('input', (e) => {
    casinoState.betAmount = Math.max(0, Math.round(Number(e.target.value || 0)));
  });
  bodyEl.querySelector('#btn-cas-action')?.addEventListener('click', onAction);
}

function setResultToast(msg, cls = '') {
  const el = document.getElementById('cas-res-toast');
  if (!el) return;
  el.textContent = msg;
  el.className = `cas-result-toast ${cls}`;
}

async function execServerRound(game, params = {}) {
  const t = cCopy();
  const bet = Math.round(Number(casinoState.betAmount || 0));
  const bal = Number(_hooks.getBalance() || 0);
  if (bet < Number(casinoState.settings.min_bet_iqd)) {
    setResultToast(`Min bet is ${Number(casinoState.settings.min_bet_iqd).toLocaleString('en-US')} IQD`, 'is-loss');
    return null;
  }
  if (bal < bet) {
    setResultToast(t.lowBal, 'is-loss');
    return null;
  }
  casinoState.busy = true;
  const btn = document.getElementById('btn-cas-action');
  if (btn) btn.disabled = true;
  try {
    const { data, error } = await supabase.rpc('casino_play_round', {
      p_game_id: game.id,
      p_bet_amount: bet,
      p_params: params,
      p_request_id: makeReqId(game.id)
    });
    if (error) {
      const msg = String(error.message || '');
      if (msg.includes('INSUFFICIENT_BALANCE')) setResultToast(t.lowBal, 'is-loss');
      else if (msg.includes('CASINO_MAINTENANCE')) setResultToast(t.maintTitle, 'is-loss');
      else if (msg.includes('does not exist')) setResultToast(t.sqlMissing, 'is-loss');
      else setResultToast(msg.slice(0, 90) || 'Error', 'is-loss');
      return null;
    }
    if (data?.balance_after !== undefined && data?.balance_after !== null) {
      _hooks.onBalanceUpdate(Number(data.balance_after));
      syncCasinoBalanceUi();
    }
    return data;
  } catch (e) {
    setResultToast(String(e?.message || e), 'is-loss');
    return null;
  } finally {
    casinoState.busy = false;
    const b2 = document.getElementById('btn-cas-action');
    if (b2) b2.disabled = false;
  }
}

function renderBuiltInGameUi(game, bodyEl) {
  const t = cCopy();
  if (game.symbols) {
    // ---- 5×3 VIDEO SLOTS ----
    const syms = game.symbols;
    const initial = Array.from({ length: 15 }, (_, i) => syms[(i * 3 + 1) % syms.length]);
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • ${esc(t.realBadge)}</div>
      <div class="cas-reels-grid" id="cas-reels-grid">
        ${initial.map((s) => `<div class="cas-reel-cell">${s}</div>`).join('')}
      </div>
    </div>${renderBetControlsHtml(t.spinBtn)}`;
    bindSharedBetControls(bodyEl, async () => {
      const cells = [...bodyEl.querySelectorAll('.cas-reel-cell')];
      cells.forEach((c) => { c.classList.remove('is-win-cell'); c.classList.add('is-spinning'); });
      const res = await execServerRound(game);
      await new Promise((r) => setTimeout(r, 420));
      cells.forEach((c) => c.classList.remove('is-spinning'));
      if (!res) return;
      const grid = res.result?.grid || [];
      grid.forEach((symIdx, idx) => {
        if (cells[idx]) cells[idx].textContent = syms[symIdx % syms.length];
      });
      if (Number(res.payout) > 0) {
        [5, 6, 7, 8, 9].forEach((idx) => cells[idx]?.classList.add('is-win-cell'));
        setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
      } else {
        setResultToast(t.lossMsg, 'is-loss');
      }
    });
    return;
  }

  if (game.id === 'aztec_golden_wheel') {
    const segs = [0, 1.5, 0, 2, 0.5, 0, 5, 0, 1.5, 0, 3, 0.5, 0, 10, 0, 2, 0, 25];
    const cols = ['#1f2937', '#059669', '#1f2937', '#2563eb', '#d97706', '#1f2937', '#7c3aed', '#1f2937', '#059669', '#1f2937', '#0284c7', '#d97706', '#1f2937', '#dc2626', '#1f2937', '#2563eb', '#1f2937', '#f5b800'];
    const slice = 360 / segs.length;
    const svgParts = segs.map((m, i) => {
      const a0 = (i * slice - 90) * Math.PI / 180;
      const a1 = ((i + 1) * slice - 90) * Math.PI / 180;
      const x0 = 100 + 94 * Math.cos(a0), y0 = 100 + 94 * Math.sin(a0);
      const x1 = 100 + 94 * Math.cos(a1), y1 = 100 + 94 * Math.sin(a1);
      const am = ((i + 0.5) * slice - 90) * Math.PI / 180;
      const tx = 100 + 68 * Math.cos(am), ty = 100 + 68 * Math.sin(am);
      return `<path d="M100,100 L${x0.toFixed(1)},${y0.toFixed(1)} A94,94 0 0,1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${cols[i]}" stroke="#f5b800" stroke-width="1"/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${m >= 25 ? '#111' : '#fff'}" font-size="9.5" font-weight="900">${m}x</text>`;
    }).join('');
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • Up to 25×</div>
      <div class="cas-wheel-wrap">
        <div class="cas-wheel-ptr">▼</div>
        <svg viewBox="0 0 200 200" class="cas-wheel-svg" id="cas-wheel-svg" style="transform:rotate(${casinoState.wheelAngle}deg)">${svgParts}<circle cx="100" cy="100" r="14" fill="#f5b800" stroke="#111" stroke-width="2"/></svg>
      </div>
    </div>${renderBetControlsHtml(t.spinBtn)}`;
    bindSharedBetControls(bodyEl, async () => {
      const res = await execServerRound(game);
      if (!res) return;
      const idx = Number(res.result?.segmentIndex || 0);
      const targetDeg = 360 - ((idx + 0.5) * slice);
      casinoState.wheelAngle = (Math.ceil(casinoState.wheelAngle / 360) * 360) + 1440 + targetDeg;
      const wheel = document.getElementById('cas-wheel-svg');
      if (wheel) wheel.style.transform = `rotate(${casinoState.wheelAngle}deg)`;
      setTimeout(() => {
        if (Number(res.payout) > 0) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
        else setResultToast(t.lossMsg, 'is-loss');
      }, 2450);
    });
    return;
  }

  if (game.id === 'nova_mines') {
    const ms = casinoState.mines;
    const isActive = ms.status === 'ACTIVE';
    const actLbl = isActive ? `${t.cashoutBtn} (${ms.mult.toFixed(2)}×)` : t.startMines;
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${isActive ? `Safe! Next: ${ms.nextMult.toFixed(2)}×` : `${esc(game.title)} • Pick Mines`}</div>
      <div class="cas-mines-meta">
        <label>Mines: <select id="cas-mines-cnt" ${isActive ? 'disabled' : ''}>${[1,2,3,5,7,10,15,20].map((n) => `<option value="${n}" ${ms.count === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <span class="mono" style="color:#f5b800;">Mult: ${ms.mult.toFixed(2)}×</span>
      </div>
      <div class="cas-mines-grid">
        ${Array.from({ length: 25 }, (_, i) => {
          const isRev = ms.revealed.includes(i);
          const isBomb = ms.mines.includes(i);
          const cls = isBomb ? 'is-bomb' : (isRev ? 'is-safe' : '');
          const ico = isBomb ? '💣' : (isRev ? '💎' : '');
          return `<button type="button" class="cas-mine-tile ${cls}" data-cas-mtile="${i}" ${(!isActive || isRev) ? 'disabled' : ''}>${ico}</button>`;
        }).join('')}
      </div>
    </div>${renderBetControlsHtml(actLbl, isActive && ms.revealed.length > 0, isActive)}`;
    bodyEl.querySelector('#cas-mines-cnt')?.addEventListener('change', (e) => {
      casinoState.mines.count = Number(e.target.value || 3);
    });
    bodyEl.querySelectorAll('[data-cas-mtile]').forEach((b) => b.addEventListener('click', async () => {
      if (casinoState.mines.status !== 'ACTIVE' || casinoState.busy) return;
      const tile = Number(b.dataset.casMtile);
      casinoState.busy = true;
      try {
        const { data, error } = await supabase.rpc('casino_mines_pick', { p_session_id: casinoState.mines.sessionId, p_tile_index: tile });
        if (error) { setResultToast(String(error.message || error), 'is-loss'); return; }
        casinoState.mines.revealed.push(tile);
        if (data.status === 'BUSTED') {
          casinoState.mines.status = 'BUSTED';
          casinoState.mines.mines = Array.isArray(data.mines) ? data.mines : [tile];
          renderBuiltInGameUi(game, bodyEl);
          setResultToast('💥 BOOM! Bomb hit.', 'is-loss');
        } else if (data.status === 'CASHED_OUT') {
          casinoState.mines.status = 'CASHED_OUT';
          casinoState.mines.mines = Array.isArray(data.mines) ? data.mines : [];
          casinoState.mines.mult = Number(data.multiplier || 1);
          if (data.balance_after !== undefined) { _hooks.onBalanceUpdate(Number(data.balance_after)); syncCasinoBalanceUi(); }
          renderBuiltInGameUi(game, bodyEl);
          setResultToast(t.winMsg(casinoState.mines.mult.toFixed(2), Number(data.payout || 0)), 'is-win');
        } else {
          casinoState.mines.mult = Number(data.multiplier || 1);
          casinoState.mines.nextMult = Number(data.next_multiplier || 1);
          renderBuiltInGameUi(game, bodyEl);
          setResultToast(`💎 Safe! Cashout ${Number(data.potential_payout || 0).toLocaleString('en-US')} IQD`, 'is-win');
        }
      } finally { casinoState.busy = false; }
    }));
    bindSharedBetControls(bodyEl, async () => {
      if (casinoState.mines.status === 'ACTIVE') {
        if (!casinoState.mines.revealed.length) { setResultToast('Pick at least 1 tile first!', 'is-loss'); return; }
        casinoState.busy = true;
        try {
          const { data, error } = await supabase.rpc('casino_mines_cashout', { p_session_id: casinoState.mines.sessionId });
          if (error) { setResultToast(String(error.message || error), 'is-loss'); return; }
          casinoState.mines.status = 'CASHED_OUT';
          casinoState.mines.mines = Array.isArray(data.mines) ? data.mines : [];
          if (data.balance_after !== undefined) { _hooks.onBalanceUpdate(Number(data.balance_after)); syncCasinoBalanceUi(); }
          renderBuiltInGameUi(game, bodyEl);
          setResultToast(t.winMsg(Number(data.multiplier || 1).toFixed(2), Number(data.payout || 0)), 'is-win');
        } finally { casinoState.busy = false; }
        return;
      }
      const bet = Math.round(Number(casinoState.betAmount || 0));
      if (Number(_hooks.getBalance() || 0) < bet) { setResultToast(t.lowBal, 'is-loss'); return; }
      casinoState.busy = true;
      try {
        const { data, error } = await supabase.rpc('casino_mines_start', { p_bet_amount: bet, p_mines_count: casinoState.mines.count, p_request_id: makeReqId('mines') });
        if (error) { setResultToast(String(error.message || '').includes('does not exist') ? t.sqlMissing : String(error.message || error), 'is-loss'); return; }
        casinoState.mines = { sessionId: data.session_id, count: data.mines_count, revealed: [], mines: [], status: 'ACTIVE', mult: 1.0, nextMult: Number(data.next_multiplier || 1.1), payout: 0 };
        if (data.balance_after !== undefined) { _hooks.onBalanceUpdate(Number(data.balance_after)); syncCasinoBalanceUi(); }
        renderBuiltInGameUi(game, bodyEl);
      } finally { casinoState.busy = false; }
    });
    return;
  }

  if (game.id === 'nova_dice') {
    const chance = casinoState.dice.direction === 'OVER' ? (100 - casinoState.dice.target) : casinoState.dice.target;
    const estMult = (Number(casinoState.settings.target_rtp || 95) / Math.max(1, chance)).toFixed(2);
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • ${estMult}× (${chance.toFixed(0)}% chance)</div>
      <div class="cas-dice-readout mono" id="cas-dice-val">${casinoState.dice.lastRoll !== null ? casinoState.dice.lastRoll.toFixed(2) : '50.00'}</div>
      <input type="range" id="cas-dice-slider" class="cas-dice-slider" min="5" max="95" step="1" value="${casinoState.dice.target}" />
      <div class="cas-choice-row">
        <button type="button" class="cas-choice-btn ${casinoState.dice.direction === 'UNDER' ? 'active' : ''}" data-cas-ddir="UNDER">Roll Under ${casinoState.dice.target}</button>
        <button type="button" class="cas-choice-btn ${casinoState.dice.direction === 'OVER' ? 'active' : ''}" data-cas-ddir="OVER">Roll Over ${casinoState.dice.target}</button>
      </div>
    </div>${renderBetControlsHtml(t.playBtn)}`;
    bodyEl.querySelector('#cas-dice-slider')?.addEventListener('input', (e) => {
      casinoState.dice.target = Number(e.target.value || 50);
      renderBuiltInGameUi(game, bodyEl);
    });
    bodyEl.querySelectorAll('[data-cas-ddir]').forEach((b) => b.addEventListener('click', () => {
      casinoState.dice.direction = b.dataset.casDdir || 'OVER';
      renderBuiltInGameUi(game, bodyEl);
    }));
    bindSharedBetControls(bodyEl, async () => {
      const res = await execServerRound(game, { target: casinoState.dice.target, direction: casinoState.dice.direction });
      if (!res) return;
      casinoState.dice.lastRoll = Number(res.result?.roll ?? 0);
      const valEl = document.getElementById('cas-dice-val');
      if (valEl) valEl.textContent = casinoState.dice.lastRoll.toFixed(2);
      if (Number(res.payout) > 0) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
      else setResultToast(`${t.lossMsg} (${casinoState.dice.lastRoll.toFixed(2)})`, 'is-loss');
    });
    return;
  }

  if (game.id === 'nova_plinko') {
    const mults = [16, 9, 2, 1.4, 1.1, 0.5, 0.3, 0.5, 1.1, 1.4, 2, 9, 16];
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • 12 Rows</div>
      <div style="font-size:60px;line-height:1;">🔮</div>
      <div class="cas-plinko-buckets">
        ${mults.map((m, i) => `<div class="cas-plinko-b ${m >= 9 ? 'is-hi' : (m >= 1.4 ? 'is-mid' : '')} ${i === casinoState.plinkoLastBucket ? 'active' : ''}">${m}x</div>`).join('')}
      </div>
    </div>${renderBetControlsHtml('DROP BALL')}`;
    bindSharedBetControls(bodyEl, async () => {
      const res = await execServerRound(game);
      if (!res) return;
      casinoState.plinkoLastBucket = Number(res.result?.bucket ?? -1);
      renderBuiltInGameUi(game, bodyEl);
      if (Number(res.profit) >= 0) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
      else setResultToast(`Landed ${Number(res.multiplier).toFixed(2)}× (${Number(res.payout).toLocaleString('en-US')} IQD)`, 'is-loss');
    });
    return;
  }

  if (game.id === 'nova_crash') {
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • Auto Cashout</div>
      <div class="cas-crash-val mono ${casinoState.crash.lastPoint && !casinoState.crash.cashedOut ? 'is-busted' : ''}" id="cas-crash-val">${casinoState.crash.lastPoint ? `${casinoState.crash.lastPoint.toFixed(2)}×` : '1.00×'}</div>
      <div class="cas-choice-row" style="grid-template-columns:repeat(4,1fr);">
        ${[1.5, 2, 3, 5].map((x) => `<button type="button" class="cas-choice-btn ${casinoState.crash.target === x ? 'active' : ''}" data-cas-ctgt="${x}">${x.toFixed(1)}×</button>`).join('')}
      </div>
    </div>${renderBetControlsHtml(`LAUNCH (Target ${casinoState.crash.target.toFixed(1)}×)`)}`;
    bodyEl.querySelectorAll('[data-cas-ctgt]').forEach((b) => b.addEventListener('click', () => {
      casinoState.crash.target = Number(b.dataset.casCtgt || 2);
      renderBuiltInGameUi(game, bodyEl);
    }));
    bindSharedBetControls(bodyEl, async () => {
      const res = await execServerRound(game, { target: casinoState.crash.target });
      if (!res) return;
      casinoState.crash.lastPoint = Number(res.result?.crashPoint || 1);
      casinoState.crash.cashedOut = Boolean(res.result?.cashedOut);
      renderBuiltInGameUi(game, bodyEl);
      if (casinoState.crash.cashedOut) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
      else setResultToast(`💥 Crashed at ${casinoState.crash.lastPoint.toFixed(2)}×`, 'is-loss');
    });
    return;
  }

  if (game.id === 'nova_coin_flip') {
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • 1.90×</div>
      <div class="cas-coin-disc" id="cas-coin-disc">${casinoState.coinPick}</div>
      <div class="cas-choice-row">
        <button type="button" class="cas-choice-btn ${casinoState.coinPick === 'HEADS' ? 'active' : ''}" data-cas-cpick="HEADS">👑 HEADS</button>
        <button type="button" class="cas-choice-btn ${casinoState.coinPick === 'TAILS' ? 'active' : ''}" data-cas-cpick="TAILS">🦅 TAILS</button>
      </div>
    </div>${renderBetControlsHtml('FLIP COIN')}`;
    bodyEl.querySelectorAll('[data-cas-cpick]').forEach((b) => b.addEventListener('click', () => {
      casinoState.coinPick = b.dataset.casCpick || 'HEADS';
      renderBuiltInGameUi(game, bodyEl);
    }));
    bindSharedBetControls(bodyEl, async () => {
      const disc = document.getElementById('cas-coin-disc');
      disc?.classList.add('is-flipping');
      const res = await execServerRound(game, { pick: casinoState.coinPick });
      await new Promise((r) => setTimeout(r, 450));
      disc?.classList.remove('is-flipping');
      if (!res) return;
      if (disc) disc.textContent = res.result?.outcome || '';
      if (Number(res.payout) > 0) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
      else setResultToast(`${t.lossMsg} (${res.result?.outcome})`, 'is-loss');
    });
    return;
  }

  if (game.id === 'nova_hi_lo') {
    const face = (n) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[n] || String(n));
    bodyEl.innerHTML = `<div class="cas-stage">
      <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • Higher or Lower</div>
      <div style="display:flex;gap:14px;align-items:center;">
        <div class="cas-card-face">${face(casinoState.hiLo.baseCard)}</div>
        <span style="font-size:24px;color:#f5b800;">→</span>
        <div class="cas-card-face is-red">${casinoState.hiLo.nextCard ? face(casinoState.hiLo.nextCard) : '?'}</div>
      </div>
      <div class="cas-choice-row">
        <button type="button" class="cas-choice-btn ${casinoState.hiLo.pick === 'LOW' ? 'active' : ''}" data-cas-hl="LOW">⬇ LOWER</button>
        <button type="button" class="cas-choice-btn ${casinoState.hiLo.pick === 'HIGH' ? 'active' : ''}" data-cas-hl="HIGH">⬆ HIGHER</button>
      </div>
    </div>${renderBetControlsHtml(t.playBtn)}`;
    bodyEl.querySelectorAll('[data-cas-hl]').forEach((b) => b.addEventListener('click', () => {
      casinoState.hiLo.pick = b.dataset.casHl || 'HIGH';
      renderBuiltInGameUi(game, bodyEl);
    }));
    bindSharedBetControls(bodyEl, async () => {
      const res = await execServerRound(game, { pick: casinoState.hiLo.pick, baseCard: casinoState.hiLo.baseCard });
      if (!res) return;
      casinoState.hiLo.nextCard = Number(res.result?.nextCard || 7);
      renderBuiltInGameUi(game, bodyEl);
      if (Number(res.payout) > 0) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
      else setResultToast(t.lossMsg, 'is-loss');
      casinoState.hiLo.baseCard = casinoState.hiLo.nextCard;
    });
    return;
  }

  // ---- EUROPEAN ROULETTE (Live Casino) ----
  const roulOpts = [
    { k: 'RED', lbl: 'RED 2×', cls: 'is-red' },
    { k: 'BLACK', lbl: 'BLACK 2×', cls: 'is-black' },
    { k: 'ZERO', lbl: '0 GREEN 35×', cls: 'is-green' },
    { k: 'EVEN', lbl: 'EVEN 2×', cls: '' },
    { k: 'ODD', lbl: 'ODD 2×', cls: '' },
    { k: 'LOW', lbl: '1-18 2×', cls: '' },
    { k: 'DOZEN_1', lbl: '1st 12 (3×)', cls: '' },
    { k: 'DOZEN_2', lbl: '2nd 12 (3×)', cls: '' },
    { k: 'DOZEN_3', lbl: '3rd 12 (3×)', cls: '' }
  ];
  bodyEl.innerHTML = `<div class="cas-stage">
    <div class="cas-result-toast" id="cas-res-toast">${esc(game.title)} • European Single Zero</div>
    <div class="cas-dice-readout mono">${casinoState.roulLast !== null ? `${casinoState.roulLast.number} (${casinoState.roulLast.color})` : '🎯'}</div>
    <div class="cas-roulette-grid">
      ${roulOpts.map((o) => `<button type="button" class="cas-roul-btn ${o.cls} ${casinoState.roulPick === o.k ? 'active' : ''}" data-cas-roul="${o.k}">${o.lbl}</button>`).join('')}
    </div>
  </div>${renderBetControlsHtml(t.spinBtn)}`;
  bodyEl.querySelectorAll('[data-cas-roul]').forEach((b) => b.addEventListener('click', () => {
    casinoState.roulPick = b.dataset.casRoul || 'RED';
    renderBuiltInGameUi(game, bodyEl);
  }));
  bindSharedBetControls(bodyEl, async () => {
    const res = await execServerRound(game, { betType: casinoState.roulPick });
    if (!res) return;
    casinoState.roulLast = res.result || null;
    renderBuiltInGameUi(game, bodyEl);
    if (Number(res.payout) > 0) setResultToast(t.winMsg(Number(res.multiplier).toFixed(2), Number(res.payout)), 'is-win');
    else setResultToast(`${t.lossMsg} — ${res.result?.number} ${res.result?.color}`, 'is-loss');
  });
}

// ---- ADMIN PRO CASINO CONTROL CARD ----
export function renderCasinoAdminCard() {
  const wrap = document.getElementById('pro-casino-admin-wrap');
  if (!wrap) return;
  if (!_hooks.isProAdmin()) {
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  const cfg = casinoState.settings;
  const t = cCopy();
  const ana = casinoState.analytics;
  wrap.innerHTML = `<div class="cas-admin-card glass-card">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <div>
        <strong style="font-size:15px;">🎰 ${esc(t.adminTitle)}</strong>
        <div style="font-size:11px;color:#9ca3af;">Hidden by default — when Visible, bottom bar becomes Dashboard • Sportsbook • Casino • Live Keno &amp; Admin Pro moves into Menu ☰</div>
      </div>
      <span class="admin-badge-pill ${cfg.visible_to_users ? '' : 'subtle'}">${esc(cfg.visible_to_users ? t.adminShow : t.adminHide)}</span>
    </div>
    ${!casinoState.sqlReady ? `<div class="promo-feedback" style="color:#fbbf24;">⚠ ${esc(t.sqlMissing)}</div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button type="button" id="btn-cas-adm-toggle-vis" class="sb-nav-vis-btn ${cfg.visible_to_users ? '' : 'is-hidden'}">${cfg.visible_to_users ? 'Hide Casino' : 'Show Casino (Visible)'}</button>
      <button type="button" id="btn-cas-adm-toggle-maint" class="sb-nav-vis-btn ${cfg.maintenance_mode ? 'is-hidden' : ''}">${cfg.maintenance_mode ? 'Disable Maintenance' : 'Enable Maintenance'}</button>
      <button type="button" id="btn-cas-adm-preview" class="mini-action-btn gold">${esc(t.previewBtn)}</button>
    </div>
    <div class="cas-admin-grid">
      <div class="cas-admin-stat"><small>Total Wagered</small><strong class="mono">${ana ? Number(ana.total_wagered || 0).toLocaleString('en-US') : '0'} IQD</strong></div>
      <div class="cas-admin-stat"><small>House Profit (GGR)</small><strong class="mono">${ana ? Number(ana.house_profit || 0).toLocaleString('en-US') : '0'} IQD</strong></div>
      <div class="cas-admin-stat"><small>Total Rounds</small><strong class="mono">${ana ? Number(ana.total_rounds || 0) : 0}</strong></div>
      <div class="cas-admin-stat"><small>Unique Players</small><strong class="mono">${ana ? Number(ana.unique_players || 0) : 0}</strong></div>
    </div>
    <div class="cas-admin-grid">
      <label style="font-size:11px;font-weight:700;">Min Bet IQD<input id="cas-adm-min" type="number" class="apple-input mono" value="${cfg.min_bet_iqd}" /></label>
      <label style="font-size:11px;font-weight:700;">Max Bet IQD<input id="cas-adm-max" type="number" class="apple-input mono" value="${cfg.max_bet_iqd}" /></label>
      <label style="font-size:11px;font-weight:700;">Target RTP (%)<input id="cas-adm-rtp" type="number" step="0.5" min="80" max="99" class="apple-input mono" value="${cfg.target_rtp}" /></label>
      <label style="font-size:11px;font-weight:700;display:flex;align-items:center;gap:6px;padding-top:16px;"><input id="cas-adm-demos" type="checkbox" ${cfg.show_demo_providers !== false ? 'checked' : ''} /> Show Demo Games</label>
    </div>
    <button type="button" id="btn-cas-adm-save" class="cas-play-btn" style="min-height:42px;font-size:13.5px;">${esc(t.saveBtn)}</button>
    <div id="cas-adm-fb" style="font-size:11.5px;font-weight:700;color:#4ade80;"></div>
  </div>`;

  wrap.querySelector('#btn-cas-adm-toggle-vis')?.addEventListener('click', async () => {
    const res = await saveCasinoAdminSettings({ visible_to_users: !casinoState.settings.visible_to_users });
    const fb = document.getElementById('cas-adm-fb');
    if (fb) fb.textContent = res?.ok ? (casinoState.settings.visible_to_users ? '✓ Casino is now VISIBLE (Admin Pro moved to Menu ☰)' : '✓ Casino is now HIDDEN') : (res?.error || '');
  });
  wrap.querySelector('#btn-cas-adm-toggle-maint')?.addEventListener('click', async () => {
    const res = await saveCasinoAdminSettings({ maintenance_mode: !casinoState.settings.maintenance_mode });
    const fb = document.getElementById('cas-adm-fb');
    if (fb) fb.textContent = res?.ok ? (casinoState.settings.maintenance_mode ? '✓ Maintenance Mode ON' : '✓ Maintenance Mode OFF') : (res?.error || '');
  });
  wrap.querySelector('#btn-cas-adm-preview')?.addEventListener('click', () => {
    _hooks.onOpenPreview?.();
  });
  wrap.querySelector('#btn-cas-adm-save')?.addEventListener('click', async () => {
    const res = await saveCasinoAdminSettings({
      min_bet_iqd: Number(document.getElementById('cas-adm-min')?.value || 250),
      max_bet_iqd: Number(document.getElementById('cas-adm-max')?.value || 250000),
      target_rtp: Number(document.getElementById('cas-adm-rtp')?.value || 95),
      show_demo_providers: Boolean(document.getElementById('cas-adm-demos')?.checked)
    });
    const fb = document.getElementById('cas-adm-fb');
    if (fb) fb.textContent = res?.ok ? '✓ Saved!' : (res?.error || '');
  });
}

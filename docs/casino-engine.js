// ============================================================================
// NovaKeno Casino Engine V2
// - ZERO custom-built fake/in-house games (removed per user request)
// - 100% Real External Provider HTML5 Games (Pragmatic Play + WorldMatch)
// - In-site URL Hash Routing: #/casino/game/<id> (persists on refresh & back button!)
// - Honest DEMO FREE-PLAY labeling (no fake real-IQD wallet debiting on 3P iframes)
// - Default HIDDEN until Pro Admin enables Visible in Admin Pro
// ============================================================================

import { supabase } from './supabase-data.js?v=27';

// Verified public HTML5 game demo catalog (Pragmatic Play official GS2C + user WorldMatch links)
export const CASINO_CATALOG = [
  // ---- USER-SUPPLIED VERIFIED LINKS ----
  {
    id: 'pp_big_bass_splash',
    title: 'Big Bass Splash',
    section: 'casino',
    category: 'fishing',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.guerzztxpl.net/gs2c/html5Game.do?extGame=1&symbol=vs10txbigbass&gname=Big%20Bass%20Splash&jurisdictionID=UK&lobbyUrl=https%3A%2F%2Fwww.netbetvip.com%2F%7Blang%7D%2Fcasino&mgckey=stylename@gr8str_netbetvipcom~SESSION@e67ab481-532a-48d0-a071-c014e7f58d0e',
    fallbackUrl: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs10txbigbass',
    popularity: 100,
    addedOrder: 1,
    rtp: '96.71%',
    theme: { bg1: '#0369a1', bg2: '#0c4a6e', accent: '#facc15', icon: '🐟', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'wm_valkyries_warrior',
    title: 'Valkyries Warrior',
    section: 'casino',
    category: 'slots',
    provider: 'worldmatch',
    providerLabel: 'WorldMatch',
    mode: 'demo',
    url: 'https://staticcasino.worldmatch.eu/resources/HTML5/SlotMachine/ValkyriesWarrior/index.html?usertoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&sessiontoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&licenseeid=225&gameid=1225&configurationid=29205&language=EN&toggle=0',
    popularity: 95,
    addedOrder: 2,
    rtp: '95.80%',
    theme: { bg1: '#92400e', bg2: '#1f2937', accent: '#fbbf24', icon: '⚔️', tag: 'WORLDMATCH' }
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
    popularity: 88,
    addedOrder: 3,
    rtp: '95.10%',
    theme: { bg1: '#334155', bg2: '#09090b', accent: '#e2e8f0', icon: '🔎', tag: 'WORLDMATCH' }
  },

  // ---- PRAGMATIC PLAY OFFICIAL PUBLIC HTML5 DEMOS (GS2C) ----
  {
    id: 'pp_gates_of_olympus_1000',
    title: 'Gates of Olympus 1000',
    section: 'casino',
    category: 'bonus',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20olympx',
    popularity: 99,
    addedOrder: 4,
    rtp: '96.50%',
    theme: { bg1: '#6d28d9', bg2: '#1e1b4b', accent: '#fde047', icon: '⚡', tag: '1000× MAX' }
  },
  {
    id: 'pp_gates_of_olympus',
    title: 'Gates of Olympus',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20olympgate',
    popularity: 98,
    addedOrder: 5,
    rtp: '96.50%',
    theme: { bg1: '#4f46e5', bg2: '#1e293b', accent: '#facc15', icon: '👑', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sweet_bonanza_1000',
    title: 'Sweet Bonanza 1000',
    section: 'casino',
    category: 'bonus',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20fruitswx',
    popularity: 98,
    addedOrder: 6,
    rtp: '96.53%',
    theme: { bg1: '#db2777', bg2: '#7e22ce', accent: '#fde047', icon: '🍭', tag: '1000× MAX' }
  },
  {
    id: 'pp_sweet_bonanza',
    title: 'Sweet Bonanza',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20fruitsw',
    popularity: 97,
    addedOrder: 7,
    rtp: '96.49%',
    theme: { bg1: '#ec4899', bg2: '#9d174d', accent: '#fef08a', icon: '🍬', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sugar_rush_1000',
    title: 'Sugar Rush 1000',
    section: 'casino',
    category: 'bonus',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20sugarrushx',
    popularity: 97,
    addedOrder: 8,
    rtp: '96.53%',
    theme: { bg1: '#e11d48', bg2: '#881337', accent: '#fde047', icon: '🧁', tag: '1000× MAX' }
  },
  {
    id: 'pp_sugar_rush',
    title: 'Sugar Rush',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20sugarrush',
    popularity: 96,
    addedOrder: 9,
    rtp: '96.50%',
    theme: { bg1: '#f43f5e', bg2: '#831843', accent: '#fef08a', icon: '🍩', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_spaceman',
    title: 'Spaceman',
    section: 'live',
    category: 'crash',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=spaceman',
    popularity: 96,
    addedOrder: 10,
    rtp: '96.50%',
    theme: { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#38bdf8', icon: '🚀', tag: 'CRASH GAME' }
  },
  {
    id: 'pp_starlight_princess_1000',
    title: 'Starlight Princess 1000',
    section: 'casino',
    category: 'bonus',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20starlightx',
    popularity: 95,
    addedOrder: 11,
    rtp: '96.50%',
    theme: { bg1: '#c026d3', bg2: '#3b0764', accent: '#fde047', icon: '🌟', tag: '1000× MAX' }
  },
  {
    id: 'pp_starlight_princess',
    title: 'Starlight Princess',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20starlight',
    popularity: 94,
    addedOrder: 12,
    rtp: '96.50%',
    theme: { bg1: '#a21caf', bg2: '#4a044e', accent: '#f9a8d4', icon: '✨', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_big_bass_bonanza',
    title: 'Big Bass Bonanza',
    section: 'casino',
    category: 'fishing',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs10bbbonanza',
    popularity: 94,
    addedOrder: 13,
    rtp: '96.71%',
    theme: { bg1: '#0284c7', bg2: '#082f49', accent: '#4ade80', icon: '🎣', tag: 'FISHING SLOT' }
  },
  {
    id: 'pp_dog_house_megaways',
    title: 'The Dog House Megaways',
    section: 'casino',
    category: 'megaways',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vswaysdogs',
    popularity: 93,
    addedOrder: 14,
    rtp: '96.55%',
    theme: { bg1: '#b45309', bg2: '#451a03', accent: '#fde047', icon: '🐶', tag: 'MEGAWAYS' }
  },
  {
    id: 'pp_dog_house',
    title: 'The Dog House',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20doghouse',
    popularity: 92,
    addedOrder: 15,
    rtp: '96.51%',
    theme: { bg1: '#d97706', bg2: '#78350f', accent: '#fef08a', icon: '🐾', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_wolf_gold',
    title: 'Wolf Gold',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs25wolfgold',
    popularity: 91,
    addedOrder: 16,
    rtp: '96.01%',
    theme: { bg1: '#7c2d12', bg2: '#1c1917', accent: '#fbbf24', icon: '🐺', tag: 'JACKPOT SLOT' }
  },
  {
    id: 'pp_bonanza_gold',
    title: 'Bonanza Gold',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20bonzgold',
    popularity: 90,
    addedOrder: 17,
    rtp: '96.60%',
    theme: { bg1: '#ca8a04', bg2: '#422006', accent: '#fef08a', icon: '⛏️', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_wild_west_gold',
    title: 'Wild West Gold',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20wildwest',
    popularity: 90,
    addedOrder: 18,
    rtp: '96.51%',
    theme: { bg1: '#9a3412', bg2: '#27272a', accent: '#f59e0b', icon: '🤠', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_hand_of_midas',
    title: 'The Hand of Midas',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20midas',
    popularity: 89,
    addedOrder: 19,
    rtp: '96.54%',
    theme: { bg1: '#0f766e', bg2: '#134e4a', accent: '#facc15', icon: '🏆', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sweet_bonanza_xmas',
    title: 'Sweet Bonanza Xmas',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20sbxmas',
    popularity: 87,
    addedOrder: 20,
    rtp: '96.48%',
    theme: { bg1: '#0284c7', bg2: '#1e3a8a', accent: '#fde047', icon: '🎄', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fruit_party_2',
    title: 'Fruit Party 2',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20fparty2',
    popularity: 86,
    addedOrder: 21,
    rtp: '96.53%',
    theme: { bg1: '#16a34a', bg2: '#14532d', accent: '#fde047', icon: '🍓', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fortune_of_giza',
    title: 'Fortune of Giza',
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs20amuleteg',
    popularity: 85,
    addedOrder: 22,
    rtp: '96.51%',
    theme: { bg1: '#a16207', bg2: '#1c1917', accent: '#facc15', icon: '🏺', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fishin_reels',
    title: "Fishin' Reels",
    section: 'casino',
    category: 'fishing',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs10goldfish',
    popularity: 84,
    addedOrder: 23,
    rtp: '96.50%',
    theme: { bg1: '#0e7490', bg2: '#164e63', accent: '#67e8f9', icon: '🐠', tag: 'FISHING SLOT' }
  },
  {
    id: 'pp_jokers_jewels',
    title: "Joker's Jewels",
    section: 'casino',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    url: 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=vs5joker',
    popularity: 88,
    addedOrder: 24,
    rtp: '96.50%',
    theme: { bg1: '#5b21b6', bg2: '#1e1b4b', accent: '#fb7185', icon: '🃏', tag: 'CLASSIC 5-LINE' }
  }
];

const CASINO_COPY = {
  en: {
    casino: 'Casino',
    liveCasino: 'Crash & Live',
    all: 'All',
    slots: 'Slots',
    bonus: '1000× Series',
    megaways: 'Megaways',
    fishing: 'Fishing',
    crash: 'Crash',
    orderBy: 'Order by:',
    pop: 'Popularity',
    newest: 'Newest',
    az: 'A-Z',
    providers: 'Providers:',
    allProviders: 'All Game Providers',
    searchPh: 'Search games',
    demoBadge: 'PROVIDER DEMO',
    maintTitle: 'Casino Maintenance',
    maintDesc: 'Casino games are temporarily paused for updates. Please check back shortly.',
    hiddenBanner: 'ADMIN PREVIEW — Casino is currently HIDDEN from regular players.',
    maintBanner: 'ADMIN PREVIEW — Casino Maintenance Mode is ON.',
    demoNotice: 'Official Provider Free-Play Demo — runs inside your domain. Real IQD balance is NOT changed without a B2B operator wallet contract.',
    noGames: 'No games match your filter.',
    providerNote: 'Evolution Live Dealer, NetEnt, PG Soft & Hacksaw block unauthenticated iframe embedding (403) and require a licensed B2B aggregator API.',
    openAltLink: 'Try Alt Server',
    adminTitle: 'Casino Control (Admin Pro)',
    adminHide: 'HIDDEN',
    adminShow: 'VISIBLE',
    previewBtn: 'Open / Preview Casino',
    saveBtn: 'Save Settings',
    sqlMissing: 'Run supabase/migrations/20261230000024_casino_full_engine.sql in Supabase SQL Editor first.',
    addCustomTitle: 'Add Custom Provider Game URL'
  },
  kmr: {
    casino: 'کاسینو',
    liveCasino: 'کراش و لایڤ',
    all: 'هەمی',
    slots: 'سلۆت',
    bonus: '1000×',
    megaways: 'مێگاوەیس',
    fishing: 'ماسی',
    crash: 'کراش',
    orderBy: 'ڕێزکرن:',
    pop: 'ناڤدارترین',
    newest: 'نویترین',
    az: 'A-Z',
    providers: 'کۆمپانی:',
    allProviders: 'هەمی کۆمپانی',
    searchPh: 'لێگەڕیانا یاریان',
    demoBadge: 'DEMO',
    maintTitle: 'کاسینو د چاککرنێ دایە',
    maintDesc: 'یاریێن کاسینو ب شێوەکێ کاتی هاتینە ڕاگرتن بۆ نویکرنێ.',
    hiddenBanner: 'پێشبینینا ئەدمین — کاسینو نوکە بو یاریزانان ڤەشارتییە.',
    maintBanner: 'پێشبینینا ئەدمین — دۆخێ چاککرنێ چالاکە.',
    demoNotice: 'لینکێ فەرمی یێ پرۆڤایدەری د ناڤ دۆمەینێ تە دا ڤەدبیت — بتنێ کرێدیتێن دیمۆ نە و بەلانسا IQD ناگوهۆڕێت بێ گرێبەستا B2B.',
    noGames: 'چ یاری نەهاتنە دیتن.',
    providerNote: 'یاریێن Evolution Live و NetEnt و PG Soft و Hacksaw ڕێک نادەن بێ گرێبەستا فەرمی یا B2B و API د ناڤ iframe دا ڤەبن (403).',
    openAltLink: 'سێرڤەرێ دی',
    adminTitle: 'کۆنترۆڵ و ڤەشارتنا کاسینو',
    adminHide: 'ڤەشارتی',
    adminShow: 'دیارە',
    previewBtn: 'ڤەکرن / پێشبینینا کاسینو',
    saveBtn: 'خەزنکرنا ڕێکخستنان',
    sqlMissing: 'تکایە SQL یا 20261230000024_casino_full_engine.sql د Supabase دا برێڤە ببە.',
    addCustomTitle: 'زێدەکرنا لینکێ یاریا نوی'
  },
  ckb: {
    casino: 'کاسینۆ',
    liveCasino: 'کراش و لایڤ',
    all: 'هەموو',
    slots: 'سلۆت',
    bonus: '1000×',
    megaways: 'مێگاوەیس',
    fishing: 'ماسی',
    crash: 'کراش',
    orderBy: 'ڕیزبەندی:',
    pop: 'بەناوبانگ',
    newest: 'نوێ',
    az: 'A-Z',
    providers: 'دابینکەر:',
    allProviders: 'هەموو دابینکەرەکان',
    searchPh: 'گەڕان بۆ یاری',
    demoBadge: 'DEMO',
    maintTitle: 'کاسینۆ لە چاککردنەوەدایە',
    maintDesc: 'یارییەکانی کاسینۆ بە کاتی ڕاگیراون.',
    hiddenBanner: 'پێشبینینی ئەدمین — کاسینۆ ئێستا بۆ بەکارهێنەران شاراوەیە.',
    maintBanner: 'پێشبینینی ئەدمین — دۆخی چاککردنەوە چالاکە.',
    demoNotice: 'لینکی فەرمی دابینکەر لە ناو دۆمەینەکەتدا — تەنها کرێدیتی خۆڕاییە و باڵانسی IQD ناگۆڕێت.',
    noGames: 'هیچ یارییەک نەدۆزرایەوە.',
    providerNote: 'Evolution Live و NetEnt و PG Soft و Hacksaw پێویستیان بە گرێبەستی B2B و API هەیە.',
    openAltLink: 'سێرڤەری تر',
    adminTitle: 'کۆنترۆڵی کاسینۆ',
    adminHide: 'شاراوە',
    adminShow: 'دیار',
    previewBtn: 'کردنەوە / پێشبینینی کاسینۆ',
    saveBtn: 'پاشەکەوتکردن',
    sqlMissing: 'تکایە SQL ی 20261230000024_casino_full_engine.sql لە Supabase جێبەجێ بکە.',
    addCustomTitle: 'زیادکردنی لینکی یاریی نوێ'
  },
  ar: {
    casino: 'كازينو',
    liveCasino: 'كراش ومباشر',
    all: 'الكل',
    slots: 'سلوتس',
    bonus: '1000×',
    megaways: 'ميغاوايز',
    fishing: 'صيد',
    crash: 'كراش',
    orderBy: 'الترتيب:',
    pop: 'الأكثر شعبية',
    newest: 'الأحدث',
    az: 'أ-ي',
    providers: 'المزود:',
    allProviders: 'جميع المزودين',
    searchPh: 'ابحث عن لعبة',
    demoBadge: 'DEMO',
    maintTitle: 'صيانة الكازينو',
    maintDesc: 'ألعاب الكازينو متوقفة مؤقتاً للصيانة والتحديث.',
    hiddenBanner: 'معاينة الأدمن — الكازينو مخفي حالياً عن المستخدمين.',
    maintBanner: 'معاينة الأدمن — وضع الصيانة مفعّل.',
    demoNotice: 'نسخة تجريبية رسمية من المزود داخل موقعك — رصيد مجاني فقط ولا يؤثر على رصيد IQD الحقيقي بدون عقد B2B.',
    noGames: 'لا توجد ألعاب مطابقة.',
    providerNote: 'تمنع Evolution Live و NetEnt و PG Soft و Hacksaw التضمين بدون عقد B2B رسمي (403).',
    openAltLink: 'سيرفر بديل',
    adminTitle: 'إعدادات الكازينو',
    adminHide: 'مخفي',
    adminShow: 'ظاهر',
    previewBtn: 'فتح / معاينة الكازينو',
    saveBtn: 'حفظ الإعدادات',
    sqlMissing: 'شغّل ملف SQL 20261230000024_casino_full_engine.sql في Supabase أولاً.',
    addCustomTitle: 'إضافة رابط لعبة جديد'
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
    target_rtp: 95.0,
    show_demo_providers: true,
    disabled_games: []
  },
  section: 'casino',
  category: 'all',
  provider: 'all',
  sort: 'pop',
  search: '',
  activeGame: null,
  analytics: null,
  customGames: [],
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

const LS_CASINO_VIS_KEY = 'novakeno_casino_vis_cache_v1';
const LS_CUSTOM_GAMES_KEY = 'novakeno_casino_custom_games_v1';

function readLocalFallback() {
  try {
    const raw = localStorage.getItem(LS_CASINO_VIS_KEY);
    if (raw) return { ...casinoState.settings, ...JSON.parse(raw) };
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
function readCustomGames() {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_GAMES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((g) => g && g.id && /^https:\/\//i.test(String(g.url || ''))) : [];
  } catch (_) {
    return [];
  }
}
function saveCustomGames(list) {
  try { localStorage.setItem(LS_CUSTOM_GAMES_KEY, JSON.stringify(list)); } catch (_) {}
}

export function getAllCasinoGames() {
  return [...casinoState.customGames, ...CASINO_CATALOG];
}

export function findCasinoGameById(id) {
  const clean = String(id || '').trim();
  if (!clean) return null;
  return getAllCasinoGames().find((g) => g.id === clean) || null;
}

export function initCasinoEngine(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  casinoState.settings = readLocalFallback();
  casinoState.customGames = readCustomGames();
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
      p_show_demo_providers: true,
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

export async function fetchCasinoHistory() {
  return [];
}

function renderGamePosterSvg(game) {
  const { bg1, bg2, accent, icon, tag } = game.theme || { bg1: '#1e293b', bg2: '#0f172a', accent: '#f5b800', icon: '🎰', tag: 'HTML5 GAME' };
  const gid = `casG_${game.id.replace(/[^a-zA-Z0-9_]/g, '')}`;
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
    <rect x="26" y="138" width="148" height="24" rx="12" fill="rgba(0,0,0,0.5)" stroke="${accent}" stroke-width="1" stroke-opacity="0.55" />
    <text x="100" y="154" text-anchor="middle" fill="${accent}" font-family="system-ui,-apple-system,sans-serif" font-size="10.5" font-weight="900" letter-spacing="0.06em">${esc(tag)}</text>
  </svg>`;
}

export function renderCasinoLobby() {
  const root = document.getElementById('tab-casino');
  if (!root) return;
  const t = cCopy();
  const isPro = _hooks.isProAdmin();
  const cfg = casinoState.settings;
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));

  if (cfg.maintenance_mode && !isPro) {
    root.innerHTML = `<div class="cas-shell">
      <div class="cas-maint-box">
        <div style="font-size:44px;margin-bottom:8px;">🛠️</div>
        <h2>${esc(t.maintTitle)}</h2>
        <p>${esc(cfg.maintenance_note || t.maintDesc)}</p>
      </div>
    </div>`;
    return;
  }

  const allGames = getAllCasinoGames();
  const cats = [
    { id: 'all', icon: '★', label: t.all },
    { id: 'bonus', icon: '⚡', label: t.bonus },
    { id: 'slots', icon: '🎰', label: t.slots },
    { id: 'megaways', icon: '💎', label: t.megaways },
    { id: 'fishing', icon: '🐟', label: t.fishing },
    { id: 'crash', icon: '🚀', label: t.crash }
  ];

  const disabledSet = new Set(Array.isArray(cfg.disabled_games) ? cfg.disabled_games : []);
  const q = casinoState.search.trim().toLowerCase();

  let list = allGames.filter((g) => {
    if (disabledSet.has(g.id)) return false;
    if (casinoState.section === 'live' && g.section !== 'live' && g.category !== 'crash') return false;
    if (casinoState.category !== 'all' && g.category !== casinoState.category) return false;
    if (casinoState.provider !== 'all' && g.provider !== casinoState.provider) return false;
    if (q && !(`${g.title} ${g.providerLabel} ${g.category}`.toLowerCase().includes(q))) return false;
    return true;
  });

  if (casinoState.sort === 'az') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  else if (casinoState.sort === 'new') list = [...list].sort((a, b) => (a.addedOrder || 99) - (b.addedOrder || 99));
  else list = [...list].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

  const providerOptions = [
    { id: 'all', label: t.allProviders },
    { id: 'pragmatic', label: 'Pragmatic Play (22)' },
    { id: 'worldmatch', label: 'WorldMatch (2)' },
    ...(casinoState.customGames.length ? [{ id: 'custom', label: `Custom Links (${casinoState.customGames.length})` }] : [])
  ];

  root.innerHTML = `<div class="cas-shell">
    ${isPro && (!cfg.visible_to_users || cfg.maintenance_mode) ? `
      <div class="cas-admin-banner">
        <span>${esc(cfg.maintenance_mode ? t.maintBanner : t.hiddenBanner)}</span>
        <button type="button" class="cas-sort-btn" id="btn-cas-admin-go-ctrl">Settings</button>
      </div>` : ''}

    <div class="cas-top-bars">
      <button type="button" class="cas-gold-bar ${casinoState.section === 'casino' ? 'is-active' : 'is-inactive'}" data-cas-section="casino">
        <span>🎰</span><span>${esc(t.casino)} (${allGames.length})</span>
      </button>
      <button type="button" class="cas-gold-bar ${casinoState.section === 'live' ? 'is-active' : 'is-inactive'}" data-cas-section="live">
        <span>🚀</span><span>${esc(t.liveCasino)}</span>
      </button>
    </div>

    <div class="cas-wallet-strip">
      <div class="cas-wallet-bal-wrap">
        <span class="cas-wallet-lbl">${esc(t.demoBadge)}</span>
        <strong class="cas-wallet-val mono" id="cas-lobby-bal">${bal.toLocaleString('en-US')} IQD</strong>
      </div>
      <div style="font-size:10.5px;color:#fbbf24;font-weight:800;text-align:end;max-width:190px;line-height:1.25;">
        Free Provider Demos
      </div>
    </div>

    <div class="cas-cat-strip" role="tablist" aria-label="Casino categories">
      ${cats.map((c) => `
        <button type="button" class="cas-cat-tile ${casinoState.category === c.id ? 'active' : ''}" data-cas-cat="${c.id}">
          <span class="cas-cat-icon">${c.icon}</span>
          <span>${esc(c.label)}</span>
        </button>`).join('')}
    </div>

    <div class="cas-order-row">
      <span class="cas-order-lbl">${esc(t.orderBy)}</span>
      <button type="button" class="cas-sort-btn ${casinoState.sort === 'pop' ? 'active' : ''}" data-cas-sort="pop">${esc(t.pop)}</button>
      <button type="button" class="cas-sort-btn ${casinoState.sort === 'new' ? 'active' : ''}" data-cas-sort="new">${esc(t.newest)}</button>
      <button type="button" class="cas-sort-btn ${casinoState.sort === 'az' ? 'active' : ''}" data-cas-sort="az">${esc(t.az)}</button>
    </div>

    <div class="cas-provider-row">
      <span class="cas-order-lbl">${esc(t.providers)}</span>
      <select id="cas-provider-select" class="cas-provider-select" aria-label="Game Provider">
        ${providerOptions.map((p) => `<option value="${esc(p.id)}" ${casinoState.provider === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
      </select>
    </div>

    <div class="cas-search-wrap">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <input id="cas-search-input" class="cas-search-input" type="search" placeholder="${esc(t.searchPh)}" value="${esc(casinoState.search)}" autocomplete="off" />
    </div>

    <div class="cas-demo-banner" style="border-radius:10px;border:1px solid rgba(245,184,0,0.4);padding:8px 10px;font-size:11px;line-height:1.4;">
      ℹ️ ${esc(t.providerNote)}
    </div>

    <div class="cas-game-grid" id="cas-game-grid">
      ${list.length ? list.map((g) => `
        <button type="button" class="cas-game-card" data-cas-game="${esc(g.id)}">
          <div class="cas-game-art">
            ${renderGamePosterSvg(g)}
            <span class="cas-mode-badge is-demo">${esc(t.demoBadge)}</span>
            <span class="cas-rtp-badge">${esc(g.rtp || 'HTML5')}</span>
          </div>
          <div class="cas-game-meta">
            <div class="cas-game-title">${esc(g.title)}</div>
            <div class="cas-game-provider">${esc(g.providerLabel)}</div>
          </div>
        </button>`).join('') : `<div style="grid-column:1/-1;text-align:center;padding:30px;color:#9ca3af;font-weight:700;">${esc(t.noGames)}</div>`}
    </div>
  </div>`;

  root.querySelectorAll('[data-cas-section]').forEach((b) => b.addEventListener('click', () => {
    casinoState.section = b.dataset.casSection;
    casinoState.category = casinoState.section === 'live' ? 'crash' : 'all';
    renderCasinoLobby();
  }));
  root.querySelectorAll('[data-cas-cat]').forEach((b) => b.addEventListener('click', () => {
    casinoState.category = b.dataset.casCat;
    renderCasinoLobby();
  }));
  root.querySelectorAll('[data-cas-sort]').forEach((b) => b.addEventListener('click', () => {
    casinoState.sort = b.dataset.casSort;
    renderCasinoLobby();
  }));
  root.querySelector('#cas-provider-select')?.addEventListener('change', (e) => {
    casinoState.provider = e.target.value || 'all';
    renderCasinoLobby();
  });
  root.querySelector('#cas-search-input')?.addEventListener('input', (e) => {
    casinoState.search = e.target.value || '';
    const pos = e.target.selectionStart || casinoState.search.length;
    renderCasinoLobby();
    const inp = document.getElementById('cas-search-input');
    if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (_) {} }
  });
  root.querySelector('#btn-cas-admin-go-ctrl')?.addEventListener('click', () => {
    if (typeof _hooks.onOpenAdmin === 'function') _hooks.onOpenAdmin();
  });
  root.querySelectorAll('[data-cas-game]').forEach((b) => b.addEventListener('click', () => {
    const game = findCasinoGameById(b.dataset.casGame);
    if (game) openCasinoGame(game);
  }));
}

export function syncCasinoBalanceUi() {
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));
  const fmt = `${bal.toLocaleString('en-US')} IQD`;
  const lobbyEl = document.getElementById('cas-lobby-bal');
  if (lobbyEl) lobbyEl.textContent = fmt;
}

function bindCasinoStaticEvents() {
  document.getElementById('btn-cas-close-player')?.addEventListener('click', () => closeCasinoGame(false));
  document.getElementById('btn-cas-fullscreen-player')?.addEventListener('click', () => {
    const modal = document.getElementById('casino-player-modal');
    if (!modal) return;
    if (!document.fullscreenElement) modal.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  // Handle browser Back button cleanly: stay inside novvabet.com/#/casino!
  window.addEventListener('popstate', () => {
    const hash = String(window.location.hash || '').toLowerCase();
    const m = hash.match(/^#\/casino\/game\/([a-z0-9_-]+)/i);
    if (m && m[1]) {
      const g = findCasinoGameById(decodeURIComponent(m[1]));
      if (g && (!casinoState.activeGame || casinoState.activeGame.id !== g.id)) {
        openCasinoGame(g, { fromHistory: true });
      }
    } else if (casinoState.activeGame) {
      closeCasinoGame(true);
    }
  });
}

function loadGameIframe(bodyEl, game, srcUrl) {
  const t = cCopy();
  const hasAlt = Boolean(game.fallbackUrl && game.fallbackUrl !== srcUrl);
  bodyEl.classList.add('is-iframe');
  bodyEl.innerHTML = `
    <div class="cas-demo-banner" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <span style="flex:1;min-width:180px;">${esc(t.demoNotice)}</span>
      ${hasAlt ? `<button type="button" id="btn-cas-alt-server" class="cas-sort-btn" style="font-size:10.5px;padding:4px 8px;">${esc(t.openAltLink)}</button>` : ''}
    </div>
    <iframe
      id="cas-active-iframe"
      class="cas-game-iframe"
      src="${esc(srcUrl)}"
      title="${esc(game.title)}"
      allow="fullscreen; autoplay; encrypted-media; clipboard-read; clipboard-write"
      referrerpolicy="no-referrer-when-downgrade"
      allowfullscreen
      loading="eager"
    ></iframe>`;
  if (hasAlt) {
    bodyEl.querySelector('#btn-cas-alt-server')?.addEventListener('click', () => {
      loadGameIframe(bodyEl, { ...game, fallbackUrl: srcUrl }, game.fallbackUrl);
    });
  }
}

export function openCasinoGame(game, opts = {}) {
  if (!game || !game.url) return;
  const modal = document.getElementById('casino-player-modal');
  const titleEl = document.getElementById('cas-player-title');
  const subEl = document.getElementById('cas-player-sub');
  const balEl = document.getElementById('cas-player-bal');
  const bodyEl = document.getElementById('cas-player-body');
  if (!modal || !bodyEl) return;

  casinoState.activeGame = game;
  if (titleEl) titleEl.textContent = game.title;
  if (subEl) {
    subEl.textContent = `${game.providerLabel} • DEMO FREE PLAY`;
    subEl.classList.add('is-demo');
  }
  if (balEl) balEl.classList.add('hidden');
  modal.classList.remove('hidden');

  // Keep game open inside user's own domain URL so refresh restores it & Back stays in-site!
  if (!opts.fromHistory && typeof window !== 'undefined' && window.history?.pushState) {
    const nextHash = `#/casino/game/${encodeURIComponent(game.id)}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState({ casinoGameId: game.id }, '', `${window.location.pathname}${window.location.search}${nextHash}`);
      try { sessionStorage.setItem('novakeno_last_route_v1', nextHash); } catch (_) {}
    }
  }

  loadGameIframe(bodyEl, game, game.url);
}

export function closeCasinoGame(fromHistory = false) {
  const modal = document.getElementById('casino-player-modal');
  const bodyEl = document.getElementById('cas-player-body');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (modal) modal.classList.add('hidden');
  if (bodyEl) bodyEl.innerHTML = '';
  casinoState.activeGame = null;
  if (!fromHistory && typeof window !== 'undefined' && window.history?.replaceState) {
    if (String(window.location.hash || '').toLowerCase().startsWith('#/casino/game/')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/casino`);
      try { sessionStorage.setItem('novakeno_last_route_v1', '#/casino'); } catch (_) {}
    }
  }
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
  wrap.innerHTML = `<div class="cas-admin-card glass-card">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
      <div>
        <strong style="font-size:15px;">🎰 ${esc(t.adminTitle)}</strong>
        <div style="font-size:11px;color:#9ca3af;">${CASINO_CATALOG.length + casinoState.customGames.length} real external provider HTML5 demos • Hidden by default until Visible</div>
      </div>
      <span class="admin-badge-pill ${cfg.visible_to_users ? '' : 'subtle'}">${esc(cfg.visible_to_users ? t.adminShow : t.adminHide)}</span>
    </div>
    ${!casinoState.sqlReady ? `<div class="promo-feedback" style="color:#fbbf24;">⚠ ${esc(t.sqlMissing)}</div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button type="button" id="btn-cas-adm-toggle-vis" class="sb-nav-vis-btn ${cfg.visible_to_users ? '' : 'is-hidden'}">${cfg.visible_to_users ? 'Hide Casino' : 'Show Casino (Visible)'}</button>
      <button type="button" id="btn-cas-adm-toggle-maint" class="sb-nav-vis-btn ${cfg.maintenance_mode ? 'is-hidden' : ''}">${cfg.maintenance_mode ? 'Disable Maintenance' : 'Enable Maintenance'}</button>
      <button type="button" id="btn-cas-adm-preview" class="mini-action-btn gold">${esc(t.previewBtn)}</button>
    </div>
    <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:10px;display:flex;flex-direction:column;gap:6px;">
      <strong style="font-size:12.5px;">${esc(t.addCustomTitle)}</strong>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <input id="cas-adm-custom-title" type="text" class="apple-input" placeholder="Game Title (e.g. Aviator Demo)" style="flex:1;min-width:140px;" />
        <input id="cas-adm-custom-url" type="url" class="apple-input mono" placeholder="https://..." style="flex:2;min-width:200px;" />
        <button type="button" id="btn-cas-adm-add-custom" class="mini-action-btn emerald">+ Add</button>
      </div>
    </div>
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
  wrap.querySelector('#btn-cas-adm-add-custom')?.addEventListener('click', () => {
    const title = String(document.getElementById('cas-adm-custom-title')?.value || '').trim();
    const url = String(document.getElementById('cas-adm-custom-url')?.value || '').trim();
    const fb = document.getElementById('cas-adm-fb');
    if (!title || !/^https:\/\//i.test(url)) {
      if (fb) { fb.style.color = '#f87171'; fb.textContent = 'Enter a game title and valid https:// URL.'; }
      return;
    }
    const id = `custom_${Date.now()}`;
    casinoState.customGames = [{
      id,
      title,
      section: 'casino',
      category: 'slots',
      provider: 'custom',
      providerLabel: 'Custom Provider',
      mode: 'demo',
      url,
      popularity: 100,
      addedOrder: 0,
      rtp: 'DEMO',
      theme: { bg1: '#1e3a8a', bg2: '#0f172a', accent: '#facc15', icon: '🎮', tag: 'CUSTOM LINK' }
    }, ...casinoState.customGames];
    saveCustomGames(casinoState.customGames);
    if (fb) { fb.style.color = '#4ade80'; fb.textContent = `✓ Added "${title}"`; }
    renderCasinoAdminCard();
    if (!document.getElementById('tab-casino')?.classList.contains('hidden')) renderCasinoLobby();
  });
}

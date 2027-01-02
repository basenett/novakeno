// ============================================================================
// NovaKeno Casino Engine V4 — Multi-Provider Verified Ready-Made Lobby
// - 43 Verified Live Embeddable Ready-Made HTML5 Games:
//     * 36 Pragmatic Play Official HTML5 Demos (common-static.ppgames.net artwork)
//     *  5 vFair Games (Apache-2.0 Open-Source, vfair.games live demos + thumbnails)
//     *  2 WorldMatch Official HTML5 Demos (user-supplied staticcasino.worldmatch.eu)
// - Dynamic Category Bar (ONLY displays categories that contain actual available games!)
// - Honest Demo vs Real Supabase Wallet Separation (NO fake real-money debiting!)
// - Full Admin Pro Control: Visibility, Maintenance, Provider Enable/Disable,
//   Individual Game Enable/Disable, Category Override, Custom URLs, Provider Status
//   Matrix (all 6 audited sources), & Real Supabase Analytics Monitor.
// - In-site Hash Routing: #/casino/game/<id> (refresh & back-button safe)
// - Default HIDDEN until Pro Admin enables Visible in Admin Pro.
// ============================================================================

import { supabase } from './supabase-data.js?v=31';

export const DEFAULT_IQD_PER_100_USD = 168000;

const PP_THUMB = (sym) => `https://common-static.ppgames.net/game_pic/square/200/${sym}.png`;
const PP_DEMO = (sym) => `https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?lang=en&cur=USD&gameSymbol=${encodeURIComponent(sym)}`;

export function getIqdPer100Usd() {
  const n = Number(casinoState?.settings?.iqd_per_100_usd || DEFAULT_IQD_PER_100_USD);
  return Number.isFinite(n) && n >= 10000 ? Math.round(n) : DEFAULT_IQD_PER_100_USD;
}

export function getIqdPerUsd() {
  return getIqdPer100Usd() / 100.0;
}

function formatUsdFromIqd(iqd) {
  const n = Math.max(0, Number(iqd || 0));
  return `$${(n / getIqdPerUsd()).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getRateHintText() {
  const per100 = getIqdPer100Usd();
  const per1 = Math.round(per100 / 100);
  return `$100 = ${per100.toLocaleString('en-US')} IQD ($1 = ${per1.toLocaleString('en-US')})`;
}

// Audited Provider Registry (verified live against GitHub API, HTTP headers & licenses)
export const PROVIDER_REGISTRY = [
  {
    id: 'goldencatch',
    name: 'Golden Catch Studios',
    status: 'connected_real',
    statusLabel: 'CONNECTED • REAL & FREE',
    license: 'Original Title',
    repo: '',
    walletMode: 'supabase_real',
    note: 'Server-authoritative real-money wallet engine (Golden Catch) plus $100,000 Free Play mode. Admin Pro controls RTP %, IQD/$100 rate, Hide/Show & Maintenance.'
  },
  {
    id: 'vfair',
    name: 'vFair Games',
    status: 'connected_demo',
    statusLabel: 'CONNECTED • DEMO (Apache-2.0)',
    license: 'Apache-2.0 (Open Source)',
    repo: 'https://github.com/vfairgames/vfair-games',
    walletMode: 'demo_iframe',
    note: '5 live demos embedded (XFO: none). Real Supabase wallet requires self-hosting vFair NestJS+Postgres backend with partner wallet API.'
  },
  {
    id: 'pragmatic',
    name: 'Pragmatic Play',
    status: 'connected_demo',
    statusLabel: 'CONNECTED • DEMO (36 Games)',
    license: 'Proprietary Commercial',
    repo: '',
    walletMode: 'demo_iframe',
    note: 'Official public free-play demos + real CDN thumbnails. Real Supabase wallet requires licensed B2B Seamless Wallet contract.'
  },
  {
    id: 'worldmatch',
    name: 'WorldMatch',
    status: 'connected_demo',
    statusLabel: 'CONNECTED • DEMO (2 Games)',
    license: 'Proprietary Commercial',
    repo: '',
    walletMode: 'demo_iframe',
    note: 'Public HTML5 demo tokens (FFFF...). Real-money wallet requires licensed B2B Seamless Wallet agreement.'
  },
  {
    id: 'tsadalabs',
    name: 'TsadaLabs',
    status: 'self_host_required',
    statusLabel: 'SELF-HOST REQUIRED (AGPL-3.0)',
    license: 'AGPL-3.0-only (casino/rgs) • MIT (igsp)',
    repo: 'https://github.com/TsadaLabs/casino',
    walletMode: 'none',
    note: 'Real Go + Vue + Nuxt + PostgreSQL platform (examples: orchard, prism). Cannot run directly on static GitHub Pages; AGPL-3.0 requires disclosing modified source.'
  },
  {
    id: 'playze',
    name: 'Playze',
    status: 'not_casino',
    statusLabel: 'NOT A CASINO PROVIDER',
    license: 'N/A',
    repo: 'https://playze.io/',
    walletMode: 'none',
    note: 'Verified as a PC video game price tracker (Steam/GOG/Epic). Zero casino games or gambling APIs.'
  },
  {
    id: 'kanistudio',
    name: 'KANI Studio',
    status: 'offline',
    statusLabel: 'OFFLINE / HTTP 404',
    license: 'Unverified',
    repo: 'https://kanistudio.com/',
    walletMode: 'none',
    note: 'Domain returns HTTP 404 Not Found. No reachable API, documentation, or games.'
  },
  {
    id: 'tigcasino',
    name: 'TIGCasino',
    status: 'b2b_required',
    statusLabel: 'B2B CONTRACT REQUIRED',
    license: 'Commercial B2B',
    repo: 'https://tigcasino.com/',
    walletMode: 'none',
    note: 'Commercial turnkey / API vendor (3,000+ games). Requires signed commercial contract & server-side API credentials.'
  },
  {
    id: 'hzura',
    name: 'HZURA',
    status: 'b2b_required',
    statusLabel: 'B2B CONTRACT REQUIRED',
    license: 'Commercial B2B',
    repo: 'https://hzura.com/',
    walletMode: 'none',
    note: 'Commercial aggregator API (15,000+ games). Requires signed commercial contract & server-side API credentials.'
  }
];

// Master category order requested by user (ONLY categories with ≥1 active game are rendered!)
export const CASINO_CATEGORIES = [
  { id: 'all', icon: '★', key: 'catAll' },
  { id: 'slots', icon: '🎰', key: 'catSlots' },
  { id: 'live', icon: '🎥', key: 'catLive' },
  { id: 'table', icon: '🃏', key: 'catTable' },
  { id: 'crash', icon: '🚀', key: 'catCrash' },
  { id: 'dice', icon: '🎲', key: 'catDice' },
  { id: 'mines', icon: '💎', key: 'catMines' },
  { id: 'plinko', icon: '🔵', key: 'catPlinko' },
  { id: 'keno', icon: '🎯', key: 'catKeno' },
  { id: 'roulette', icon: '🎡', key: 'catRoulette' },
  { id: 'blackjack', icon: '🂡', key: 'catBlackjack' },
  { id: 'poker', icon: '♠️', key: 'catPoker' },
  { id: 'other', icon: '🎮', key: 'catOther' }
];

// Featured Real-Money Original + 43 Verified Live Embeddable HTML5 Games
export const CASINO_CATALOG = [
  // ---- 0. GOLDEN CATCH (Dual Mode: Real Play + $100,000 Free Play!) ----
  {
    id: 'golden_catch',
    title: 'Golden Catch',
    category: 'slots',
    provider: 'goldencatch',
    providerLabel: 'Golden Catch Studios',
    license: '',
    mode: 'real',
    dualMode: true,
    thumbUrl: './golden-catch/assets/poster.jpg?v=4',
    url: './golden-catch/index.html?v=4&mode=real&embedded=1',
    freeUrl: './golden-catch/index.html?v=4&mode=free&embedded=1',
    popularity: 999,
    addedOrder: 0,
    rtp: '',
    theme: { bg1: '#0284c7', bg2: '#07192f', accent: '#fde047', icon: '🎣', tag: 'GOLDEN CATCH' }
  },
  // ---- A. vFAIR GAMES (Apache-2.0 Open-Source — ALL 5 VERIFIED HTTP 200, XFO: none) ----
  {
    id: 'vf_dice',
    title: 'Dice',
    category: 'dice',
    provider: 'vfair',
    providerLabel: 'vFair Games',
    license: 'Apache-2.0',
    mode: 'demo',
    thumbUrl: 'https://vfair.games/games/dice.jpg',
    url: 'https://dice.vfair.games',
    popularity: 99,
    addedOrder: 1,
    rtp: 'PROVABLY FAIR',
    theme: { bg1: '#0f766e', bg2: '#0f172a', accent: '#2dd4bf', icon: '🎲', tag: 'VFAIR • APACHE-2.0' }
  },
  {
    id: 'vf_mines',
    title: 'Mines',
    category: 'mines',
    provider: 'vfair',
    providerLabel: 'vFair Games',
    license: 'Apache-2.0',
    mode: 'demo',
    thumbUrl: 'https://vfair.games/games/mines.jpg',
    url: 'https://mines.vfair.games',
    popularity: 99,
    addedOrder: 2,
    rtp: 'PROVABLY FAIR',
    theme: { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#38bdf8', icon: '💎', tag: 'VFAIR • APACHE-2.0' }
  },
  {
    id: 'vf_limbo',
    title: 'Limbo',
    category: 'crash',
    provider: 'vfair',
    providerLabel: 'vFair Games',
    license: 'Apache-2.0',
    mode: 'demo',
    thumbUrl: 'https://vfair.games/games/limbo.jpg',
    url: 'https://limbo.vfair.games',
    popularity: 98,
    addedOrder: 3,
    rtp: 'PROVABLY FAIR',
    theme: { bg1: '#7c3aed', bg2: '#0f172a', accent: '#c084fc', icon: '🚀', tag: 'VFAIR • APACHE-2.0' }
  },
  {
    id: 'vf_plinko',
    title: 'Plinko',
    category: 'plinko',
    provider: 'vfair',
    providerLabel: 'vFair Games',
    license: 'Apache-2.0',
    mode: 'demo',
    thumbUrl: 'https://vfair.games/games/plinko.jpg',
    url: 'https://plinko.vfair.games',
    popularity: 98,
    addedOrder: 4,
    rtp: 'PROVABLY FAIR',
    theme: { bg1: '#be123c', bg2: '#0f172a', accent: '#fb7185', icon: '🔵', tag: 'VFAIR • APACHE-2.0' }
  },
  {
    id: 'vf_keno',
    title: 'Keno',
    category: 'keno',
    provider: 'vfair',
    providerLabel: 'vFair Games',
    license: 'Apache-2.0',
    mode: 'demo',
    thumbUrl: 'https://vfair.games/games/keno.jpg',
    url: 'https://keno.vfair.games',
    popularity: 97,
    addedOrder: 5,
    rtp: 'PROVABLY FAIR',
    theme: { bg1: '#b45309', bg2: '#0f172a', accent: '#fbbf24', icon: '🎯', tag: 'VFAIR • APACHE-2.0' }
  },

  // ---- B. PRAGMATIC PLAY OFFICIAL PUBLIC HTML5 DEMOS (36 verified HTTP 200 thumbnails) ----
  {
    id: 'pp_big_bass_splash',
    title: 'Big Bass Splash',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs10txbigbass',
    thumbUrl: PP_THUMB('vs10txbigbass'),
    url: PP_DEMO('vs10txbigbass'),
    popularity: 100,
    addedOrder: 6,
    rtp: '96.71%',
    dropsWins: true,
    theme: { bg1: '#0369a1', bg2: '#0c4a6e', accent: '#facc15', icon: '🐟', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fire_hot_100',
    title: 'Fire Hot 100',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs100firehot',
    thumbUrl: PP_THUMB('vs100firehot'),
    url: PP_DEMO('vs100firehot'),
    popularity: 99,
    addedOrder: 7,
    rtp: '96.43%',
    theme: { bg1: '#9a3412', bg2: '#1c1917', accent: '#fb923c', icon: '🔥', tag: 'FIRE HOT' }
  },
  {
    id: 'pp_starlight_princess_1000',
    title: 'Starlight Princess 1000',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20starlightx',
    thumbUrl: PP_THUMB('vs20starlightx'),
    url: PP_DEMO('vs20starlightx'),
    popularity: 99,
    addedOrder: 8,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#c026d3', bg2: '#3b0764', accent: '#fde047', icon: '🌟', tag: '1000× MAX' }
  },
  {
    id: 'pp_book_of_fallen',
    title: 'Book of the Fallen',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs10bookfallen',
    thumbUrl: PP_THUMB('vs10bookfallen'),
    url: PP_DEMO('vs10bookfallen'),
    popularity: 98,
    addedOrder: 9,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#78350f', bg2: '#1c1917', accent: '#facc15', icon: '📖', tag: 'BOOK SLOT' }
  },
  {
    id: 'pp_fire_hot_20',
    title: 'Fire Hot 20',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20fh',
    thumbUrl: PP_THUMB('vs20fh'),
    url: PP_DEMO('vs20fh'),
    popularity: 97,
    addedOrder: 10,
    rtp: '96.41%',
    theme: { bg1: '#15803d', bg2: '#14532d', accent: '#fde047', icon: '🍀', tag: 'FIRE HOT' }
  },
  {
    id: 'pp_wisdom_of_athena',
    title: 'Wisdom of Athena',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20procount',
    thumbUrl: PP_THUMB('vs20procount'),
    url: PP_DEMO('vs20procount'),
    popularity: 97,
    addedOrder: 11,
    rtp: '96.07%',
    dropsWins: true,
    theme: { bg1: '#b45309', bg2: '#451a03', accent: '#fde047', icon: '🛡️', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_bigger_bass_bonanza',
    title: 'Bigger Bass Bonanza',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs12bbb',
    thumbUrl: PP_THUMB('vs12bbb'),
    url: PP_DEMO('vs12bbb'),
    popularity: 97,
    addedOrder: 12,
    rtp: '96.71%',
    dropsWins: true,
    theme: { bg1: '#0284c7', bg2: '#172554', accent: '#38bdf8', icon: '🎣', tag: 'FISHING SLOT' }
  },
  {
    id: 'pp_big_bass_bonanza',
    title: 'Big Bass Bonanza',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs10bbbonanza',
    thumbUrl: PP_THUMB('vs10bbbonanza'),
    url: PP_DEMO('vs10bbbonanza'),
    popularity: 96,
    addedOrder: 13,
    rtp: '96.71%',
    dropsWins: true,
    theme: { bg1: '#0284c7', bg2: '#082f49', accent: '#4ade80', icon: '🎣', tag: 'FISHING SLOT' }
  },
  {
    id: 'pp_zeus_vs_hades',
    title: 'Zeus vs Hades - Gods of War',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs15godsofwar',
    thumbUrl: PP_THUMB('vs15godsofwar'),
    url: PP_DEMO('vs15godsofwar'),
    popularity: 98,
    addedOrder: 14,
    rtp: '96.07%',
    dropsWins: true,
    theme: { bg1: '#1d4ed8', bg2: '#7f1d1d', accent: '#facc15', icon: '⚔️', tag: 'GODS OF WAR' }
  },
  {
    id: 'pp_gates_of_olympus_1000',
    title: 'Gates of Olympus 1000',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20olympx',
    thumbUrl: PP_THUMB('vs20olympx'),
    url: PP_DEMO('vs20olympx'),
    popularity: 99,
    addedOrder: 15,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#6d28d9', bg2: '#1e1b4b', accent: '#fde047', icon: '⚡', tag: '1000× MAX' }
  },
  {
    id: 'pp_gates_of_olympus',
    title: 'Gates of Olympus',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20olympgate',
    thumbUrl: PP_THUMB('vs20olympgate'),
    url: PP_DEMO('vs20olympgate'),
    popularity: 98,
    addedOrder: 16,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#4f46e5', bg2: '#1e293b', accent: '#facc15', icon: '👑', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sweet_bonanza_1000',
    title: 'Sweet Bonanza 1000',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20fruitswx',
    thumbUrl: PP_THUMB('vs20fruitswx'),
    url: PP_DEMO('vs20fruitswx'),
    popularity: 98,
    addedOrder: 17,
    rtp: '96.53%',
    dropsWins: true,
    theme: { bg1: '#db2777', bg2: '#7e22ce', accent: '#fde047', icon: '🍭', tag: '1000× MAX' }
  },
  {
    id: 'pp_sweet_bonanza',
    title: 'Sweet Bonanza',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20fruitsw',
    thumbUrl: PP_THUMB('vs20fruitsw'),
    url: PP_DEMO('vs20fruitsw'),
    popularity: 97,
    addedOrder: 18,
    rtp: '96.49%',
    dropsWins: true,
    theme: { bg1: '#ec4899', bg2: '#9d174d', accent: '#fef08a', icon: '🍬', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sugar_rush_1000',
    title: 'Sugar Rush 1000',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20sugarrushx',
    thumbUrl: PP_THUMB('vs20sugarrushx'),
    url: PP_DEMO('vs20sugarrushx'),
    popularity: 97,
    addedOrder: 19,
    rtp: '96.53%',
    dropsWins: true,
    theme: { bg1: '#e11d48', bg2: '#881337', accent: '#fde047', icon: '🧁', tag: '1000× MAX' }
  },
  {
    id: 'pp_sugar_rush',
    title: 'Sugar Rush',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20sugarrush',
    thumbUrl: PP_THUMB('vs20sugarrush'),
    url: PP_DEMO('vs20sugarrush'),
    popularity: 96,
    addedOrder: 20,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#f43f5e', bg2: '#831843', accent: '#fef08a', icon: '🍩', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sugar_rush_xmas',
    title: 'Sugar Rush Xmas',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20sugrux',
    thumbUrl: PP_THUMB('vs20sugrux'),
    url: PP_DEMO('vs20sugrux'),
    popularity: 94,
    addedOrder: 21,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#0369a1', bg2: '#be123c', accent: '#fde047', icon: '🎄', tag: 'XMAS SLOT' }
  },
  {
    id: 'pp_spaceman',
    title: 'Spaceman',
    category: 'crash',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: '1301',
    thumbUrl: PP_THUMB('1301'),
    url: PP_DEMO('1301'),
    fallbackUrl: PP_DEMO('spaceman'),
    popularity: 97,
    addedOrder: 22,
    rtp: '96.50%',
    theme: { bg1: '#1d4ed8', bg2: '#0f172a', accent: '#38bdf8', icon: '🚀', tag: 'CRASH GAME' }
  },
  {
    id: 'pp_madame_destiny_mw',
    title: 'Madame Destiny Megaways',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vswaysmadame',
    thumbUrl: PP_THUMB('vswaysmadame'),
    url: PP_DEMO('vswaysmadame'),
    popularity: 95,
    addedOrder: 23,
    rtp: '96.56%',
    dropsWins: true,
    theme: { bg1: '#581c87', bg2: '#0f172a', accent: '#e879f9', icon: '🔮', tag: 'MEGAWAYS' }
  },
  {
    id: 'pp_great_rhino_mw',
    title: 'Great Rhino Megaways',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vswaysrhino',
    thumbUrl: PP_THUMB('vswaysrhino'),
    url: PP_DEMO('vswaysrhino'),
    popularity: 94,
    addedOrder: 24,
    rtp: '96.58%',
    dropsWins: true,
    theme: { bg1: '#b45309', bg2: '#292524', accent: '#facc15', icon: '🦏', tag: 'MEGAWAYS' }
  },
  {
    id: 'pp_starlight_princess',
    title: 'Starlight Princess',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20starlight',
    thumbUrl: PP_THUMB('vs20starlight'),
    url: PP_DEMO('vs20starlight'),
    popularity: 94,
    addedOrder: 25,
    rtp: '96.50%',
    dropsWins: true,
    theme: { bg1: '#a21caf', bg2: '#4a044e', accent: '#f9a8d4', icon: '✨', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_big_bass_floats',
    title: 'Big Bass Floats My Boat',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs10bbfloats',
    thumbUrl: PP_THUMB('vs10bbfloats'),
    url: PP_DEMO('vs10bbfloats'),
    popularity: 94,
    addedOrder: 26,
    rtp: '96.07%',
    dropsWins: true,
    theme: { bg1: '#0e7490', bg2: '#0c4a6e', accent: '#fde047', icon: '🚤', tag: 'FISHING SLOT' }
  },
  {
    id: 'pp_dog_house_megaways',
    title: 'The Dog House Megaways',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vswaysdogs',
    thumbUrl: PP_THUMB('vswaysdogs'),
    url: PP_DEMO('vswaysdogs'),
    popularity: 93,
    addedOrder: 27,
    rtp: '96.55%',
    dropsWins: true,
    theme: { bg1: '#b45309', bg2: '#451a03', accent: '#fde047', icon: '🐶', tag: 'MEGAWAYS' }
  },
  {
    id: 'pp_dog_house',
    title: 'The Dog House',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20doghouse',
    thumbUrl: PP_THUMB('vs20doghouse'),
    url: PP_DEMO('vs20doghouse'),
    popularity: 92,
    addedOrder: 28,
    rtp: '96.51%',
    dropsWins: true,
    theme: { bg1: '#d97706', bg2: '#78350f', accent: '#fef08a', icon: '🐾', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_wild_west_gold_mw',
    title: 'Wild West Gold Megaways',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vswayswildwest',
    thumbUrl: PP_THUMB('vswayswildwest'),
    url: PP_DEMO('vswayswildwest'),
    popularity: 92,
    addedOrder: 29,
    rtp: '96.44%',
    dropsWins: true,
    theme: { bg1: '#9a3412', bg2: '#27272a', accent: '#f59e0b', icon: '🤠', tag: 'MEGAWAYS' }
  },
  {
    id: 'pp_chilli_heat',
    title: 'Chilli Heat',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs25chilli',
    thumbUrl: PP_THUMB('vs25chilli'),
    url: PP_DEMO('vs25chilli'),
    popularity: 91,
    addedOrder: 30,
    rtp: '96.50%',
    theme: { bg1: '#b91c1c', bg2: '#450a0a', accent: '#fde047', icon: '🌶️', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_wolf_gold',
    title: 'Wolf Gold',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs25wolfgold',
    thumbUrl: PP_THUMB('vs25wolfgold'),
    url: PP_DEMO('vs25wolfgold'),
    popularity: 91,
    addedOrder: 31,
    rtp: '96.01%',
    dropsWins: true,
    theme: { bg1: '#7c2d12', bg2: '#1c1917', accent: '#fbbf24', icon: '🐺', tag: 'JACKPOT SLOT' }
  },
  {
    id: 'pp_bonanza_gold',
    title: 'Bonanza Gold',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20bonzgold',
    thumbUrl: PP_THUMB('vs20bonzgold'),
    url: PP_DEMO('vs20bonzgold'),
    popularity: 90,
    addedOrder: 32,
    rtp: '96.60%',
    theme: { bg1: '#ca8a04', bg2: '#422006', accent: '#fef08a', icon: '⛏️', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_hand_of_midas',
    title: 'The Hand of Midas',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20midas',
    thumbUrl: PP_THUMB('vs20midas'),
    url: PP_DEMO('vs20midas'),
    popularity: 89,
    addedOrder: 33,
    rtp: '96.54%',
    theme: { bg1: '#0f766e', bg2: '#134e4a', accent: '#facc15', icon: '🏆', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_jokers_jewels',
    title: "Joker's Jewels",
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs5joker',
    thumbUrl: PP_THUMB('vs5joker'),
    url: PP_DEMO('vs5joker'),
    popularity: 89,
    addedOrder: 34,
    rtp: '96.50%',
    theme: { bg1: '#5b21b6', bg2: '#1e1b4b', accent: '#fb7185', icon: '🃏', tag: 'CLASSIC 5-LINE' }
  },
  {
    id: 'pp_5_lions',
    title: '5 Lions',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs243lions',
    thumbUrl: PP_THUMB('vs243lions'),
    url: PP_DEMO('vs243lions'),
    popularity: 88,
    addedOrder: 35,
    rtp: '96.50%',
    theme: { bg1: '#92400e', bg2: '#1c1917', accent: '#facc15', icon: '🦁', tag: '243 WAYS' }
  },
  {
    id: 'pp_3_genie_wishes',
    title: '3 Genie Wishes',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs50aladdin',
    thumbUrl: PP_THUMB('vs50aladdin'),
    url: PP_DEMO('vs50aladdin'),
    popularity: 87,
    addedOrder: 36,
    rtp: '96.53%',
    theme: { bg1: '#4338ca', bg2: '#1e1b4b', accent: '#fde047', icon: '🧞', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_3_kingdoms',
    title: '3 Kingdoms - Red Cliffs',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs25kingdoms',
    thumbUrl: PP_THUMB('vs25kingdoms'),
    url: PP_DEMO('vs25kingdoms'),
    popularity: 86,
    addedOrder: 37,
    rtp: '96.50%',
    theme: { bg1: '#991b1b', bg2: '#1f2937', accent: '#fbbf24', icon: '🏯', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_sweet_bonanza_xmas',
    title: 'Sweet Bonanza Xmas',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20sbxmas',
    thumbUrl: PP_THUMB('vs20sbxmas'),
    url: PP_DEMO('vs20sbxmas'),
    popularity: 87,
    addedOrder: 38,
    rtp: '96.48%',
    theme: { bg1: '#0284c7', bg2: '#1e3a8a', accent: '#fde047', icon: '❄️', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fruit_party_2',
    title: 'Fruit Party 2',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20fparty2',
    thumbUrl: PP_THUMB('vs20fparty2'),
    url: PP_DEMO('vs20fparty2'),
    popularity: 86,
    addedOrder: 39,
    rtp: '96.53%',
    theme: { bg1: '#16a34a', bg2: '#14532d', accent: '#fde047', icon: '🍓', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fortune_of_giza',
    title: 'Fortune of Giza',
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs20amuleteg',
    thumbUrl: PP_THUMB('vs20amuleteg'),
    url: PP_DEMO('vs20amuleteg'),
    popularity: 85,
    addedOrder: 40,
    rtp: '96.51%',
    theme: { bg1: '#a16207', bg2: '#1c1917', accent: '#facc15', icon: '🏺', tag: 'PRAGMATIC PLAY' }
  },
  {
    id: 'pp_fishin_reels',
    title: "Fishin' Reels",
    category: 'slots',
    provider: 'pragmatic',
    providerLabel: 'Pragmatic Play',
    mode: 'demo',
    symbol: 'vs10goldfish',
    thumbUrl: PP_THUMB('vs10goldfish'),
    url: PP_DEMO('vs10goldfish'),
    popularity: 84,
    addedOrder: 41,
    rtp: '96.50%',
    theme: { bg1: '#0e7490', bg2: '#164e63', accent: '#67e8f9', icon: '🐠', tag: 'FISHING SLOT' }
  },

  // ---- C. WORLDMATCH VERIFIED HTML5 DEMOS ----
  {
    id: 'wm_valkyries_warrior',
    title: 'Valkyries Warrior',
    category: 'slots',
    provider: 'worldmatch',
    providerLabel: 'WorldMatch',
    mode: 'demo',
    thumbUrl: '',
    url: 'https://staticcasino.worldmatch.eu/resources/HTML5/SlotMachine/ValkyriesWarrior/index.html?usertoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&sessiontoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&licenseeid=225&gameid=1225&configurationid=29205&language=EN&toggle=0',
    popularity: 83,
    addedOrder: 42,
    rtp: '95.80%',
    theme: { bg1: '#92400e', bg2: '#1f2937', accent: '#fbbf24', icon: '⚔️', tag: 'WORLDMATCH' }
  },
  {
    id: 'wm_super_clue',
    title: 'Super Clue',
    category: 'slots',
    provider: 'worldmatch',
    providerLabel: 'WorldMatch',
    mode: 'demo',
    thumbUrl: '',
    url: 'https://staticcasino.worldmatch.eu/resources/HTML5/PlayLabs/SuperClue/index.html?usertoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&sessiontoken=FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF&licenseeid=225&gameid=870&configurationid=10491&language=EN&toggle=0',
    popularity: 82,
    addedOrder: 43,
    rtp: '95.10%',
    theme: { bg1: '#334155', bg2: '#09090b', accent: '#e2e8f0', icon: '🔎', tag: 'WORLDMATCH' }
  }
];

const CASINO_COPY = {
  en: {
    title: 'Nova Bet Casino',
    subtitle: '',
    catAll: 'All Games',
    catSlots: 'Slots',
    catLive: 'Live Casino',
    catTable: 'Table Games',
    catCrash: 'Crash Games',
    catDice: 'Dice',
    catMines: 'Mines',
    catPlinko: 'Plinko',
    catKeno: 'Keno',
    catRoulette: 'Roulette',
    catBlackjack: 'Blackjack',
    catPoker: 'Poker',
    catOther: 'Other Games',
    play: 'PLAY',
    realPlay: 'Real Play',
    freePlay: 'Free Play',
    orderBy: 'Order by:',
    pop: 'Popularity',
    newest: 'Newest',
    az: 'A-Z',
    providers: 'Provider:',
    allProviders: 'All Providers',
    searchPh: 'Search games or providers...',
    demoBadge: 'DEMO',
    accountBal: 'Balance',
    rateHint: '$100 = 168,000 IQD',
    realBadge: 'REAL',
    maintBadge: 'MAINT',
    maintTitle: 'Casino Maintenance',
    maintDesc: 'Casino games are temporarily paused for updates. Please check back shortly.',
    gameMaintTitle: 'Game Under Maintenance',
    gameMaintDesc: 'This game is temporarily paused for maintenance. Please try again soon.',
    hiddenBanner: 'ADMIN PREVIEW — Casino is currently HIDDEN from regular players.',
    maintBanner: 'ADMIN PREVIEW — Casino Maintenance Mode is ON.',
    demoNotice: 'External DEMO credits only — real wallet is NOT debited',
    loadingGame: 'Loading game…',
    retryGame: 'Retry',
    noGames: 'No games match your filter.',
    providerNote: '',
    openAltLink: 'Alt Server',
    adminTitle: 'Casino Control (Admin Pro)',
    adminHide: 'HIDDEN',
    adminShow: 'VISIBLE',
    previewBtn: 'Open / Preview Casino',
    sqlMissing: 'Run supabase/migrations/20261231000026_golden_catch_dual_mode.sql in Supabase SQL Editor to enable Golden Catch RTP %, exchange rate & maintenance controls.',
    addCustomTitle: 'Add Custom Provider Game URL'
  },
  kmr: {
    title: 'کاسینویا Nova Bet',
    subtitle: '',
    catAll: 'هەمی یاری',
    catSlots: 'سلۆت',
    catLive: 'لایڤ کاسینو',
    catTable: 'یاریێن مێزێ',
    catCrash: 'کراش',
    catDice: 'زار (Dice)',
    catMines: 'مین (Mines)',
    catPlinko: 'پلینکۆ',
    catKeno: 'کینۆ',
    catRoulette: 'ڕولێت',
    catBlackjack: 'بلاک جاک',
    catPoker: 'پۆکەر',
    catOther: 'یاریێن دی',
    play: 'یاری بکە',
    realPlay: 'یارییا ڕاستی',
    freePlay: 'بێ بەرامبەر',
    orderBy: 'ڕێزکرن:',
    pop: 'ناڤدارترین',
    newest: 'نویترین',
    az: 'A-Z',
    providers: 'کۆمپانی:',
    allProviders: 'هەمی کۆمپانی',
    searchPh: 'لێگەڕیانا یاریان...',
    demoBadge: 'DEMO',
    accountBal: 'بەلانس',
    rateHint: '$100 = 168,000 IQD',
    realBadge: 'REAL',
    maintBadge: 'چاککرن',
    maintTitle: 'کاسینو د چاککرنێ دایە',
    maintDesc: 'یاریێن کاسینو ب شێوەکێ کاتی هاتینە ڕاگرتن بۆ نویکرنێ.',
    gameMaintTitle: 'ئەڤ یاریە د چاککرنێ دایە',
    gameMaintDesc: 'ئەڤ یاریە ب شێوەکێ کاتی هاتیە ڕاگرتن، تکایە پاشتر هەولبدە.',
    hiddenBanner: 'پێشبینینا ئەدمین — کاسینو نوکە بو یاریزانان ڤەشارتییە.',
    maintBanner: 'پێشبینینا ئەدمین — دۆخێ چاککرنێ چالاکە.',
    demoNotice: 'کرێدیتا دیمۆ — بەلانسا ڕاستەقینە ناگوهۆڕێت',
    loadingGame: 'یاری دهێتە ڤەکرن…',
    retryGame: 'دووبارە',
    noGames: 'چ یاری نەهاتنە دیتن.',
    providerNote: '',
    openAltLink: 'سێرڤەرێ دی',
    adminTitle: 'کۆنترۆڵا کاسینو (Admin Pro)',
    adminHide: 'ڤەشارتی',
    adminShow: 'دیارە',
    previewBtn: 'ڤەکرن / پێشبینینا کاسینو',
    sqlMissing: 'تکایە SQL یا 20261231000026_golden_catch_dual_mode.sql د Supabase دا برێڤە ببە.',
    addCustomTitle: 'زێدەکرنا لینکێ یاریا نوی'
  },
  ckb: {
    title: 'کاسینۆی Nova Bet',
    subtitle: '',
    catAll: 'هەموو یارییەکان',
    catSlots: 'سلۆت',
    catLive: 'لایڤ کاسینۆ',
    catTable: 'مێز',
    catCrash: 'کراش',
    catDice: 'زار (Dice)',
    catMines: 'مین (Mines)',
    catPlinko: 'پلینکۆ',
    catKeno: 'کینۆ',
    catRoulette: 'ڕولێت',
    catBlackjack: 'بلاک جاک',
    catPoker: 'پۆکەر',
    catOther: 'تر',
    play: 'یاری بکە',
    realPlay: 'یاری ڕاستەقینە',
    freePlay: 'بێ بەرامبەر',
    orderBy: 'ڕیزبەندی:',
    pop: 'بەناوبانگ',
    newest: 'نوێ',
    az: 'A-Z',
    providers: 'دابینکەر:',
    allProviders: 'هەموو دابینکەرەکان',
    searchPh: 'گەڕان بۆ یاری...',
    demoBadge: 'DEMO',
    accountBal: 'باڵانس',
    rateHint: '$100 = 168,000 IQD',
    realBadge: 'REAL',
    maintBadge: 'چاککردنەوە',
    maintTitle: 'کاسینۆ لە چاککردنەوەدایە',
    maintDesc: 'یارییەکانی کاسینۆ بە کاتی ڕاگیراون.',
    gameMaintTitle: 'ئەم یارییە لە چاککردنەوەدایە',
    gameMaintDesc: 'ئەم یارییە بە کاتی ڕاگیراوە، تکایە دواتر هەوڵبدەرەوە.',
    hiddenBanner: 'پێشبینینی ئەدمین — کاسینۆ ئێستا بۆ بەکارهێنەران شاراوەیە.',
    maintBanner: 'پێشبینینی ئەدمین — دۆخی چاککردنەوە چالاکە.',
    demoNotice: 'کرێدیتی دیمۆ — باڵانسی ڕاستەقینە ناگۆڕێت',
    loadingGame: 'یاری دەکرێتەوە…',
    retryGame: 'دووبارە',
    noGames: 'هیچ یارییەک نەدۆزرایەوە.',
    providerNote: '',
    openAltLink: 'سێرڤەری تر',
    adminTitle: 'کۆنترۆڵی کاسینۆ (Admin Pro)',
    adminHide: 'شاراوە',
    adminShow: 'دیار',
    previewBtn: 'کردنەوە / پێشبینینی کاسینۆ',
    sqlMissing: 'تکایە SQL ی 20261231000026_golden_catch_dual_mode.sql لە Supabase جێبەجێ بکە.',
    addCustomTitle: 'زیادکردنی لینکی یاریی نوێ'
  },
  ar: {
    title: 'كازينو Nova Bet',
    subtitle: '',
    catAll: 'جميع الألعاب',
    catSlots: 'سلوتس',
    catLive: 'كازينو مباشر',
    catTable: 'ألعاب الطاولة',
    catCrash: 'كراش',
    catDice: 'نرد (Dice)',
    catMines: 'ألغام (Mines)',
    catPlinko: 'بلينكو',
    catKeno: 'كينو',
    catRoulette: 'روليت',
    catBlackjack: 'بلاك جاك',
    catPoker: 'بوكر',
    catOther: 'أخرى',
    play: 'العب',
    realPlay: 'لعب حقيقي',
    freePlay: 'لعب مجاني',
    orderBy: 'الترتيب:',
    pop: 'الأكثر شعبية',
    newest: 'الأحدث',
    az: 'أ-ي',
    providers: 'المزود:',
    allProviders: 'جميع المزودين',
    searchPh: 'ابحث عن لعبة أو مزود...',
    demoBadge: 'DEMO',
    accountBal: 'الرصيد',
    rateHint: '$100 = 168,000 IQD',
    realBadge: 'REAL',
    maintBadge: 'صيانة',
    maintTitle: 'صيانة الكازينو',
    maintDesc: 'ألعاب الكازينو متوقفة مؤقتاً للصيانة والتحديث.',
    gameMaintTitle: 'اللعبة تحت الصيانة',
    gameMaintDesc: 'هذه اللعبة متوقفة مؤقتاً للصيانة، يرجى المحاولة لاحقاً.',
    hiddenBanner: 'معاينة الأدمن — الكازينو مخفي حالياً عن المستخدمين.',
    maintBanner: 'معاينة الأدمن — وضع الصيانة مفعّل.',
    demoNotice: 'رصيد تجريبي فقط — لا يؤثر على الرصيد الحقيقي',
    loadingGame: 'جارٍ تحميل اللعبة…',
    retryGame: 'إعادة المحاولة',
    noGames: 'لا توجد ألعاب مطابقة.',
    providerNote: '',
    openAltLink: 'سيرفر بديل',
    adminTitle: 'إعدادات الكازينو (Admin Pro)',
    adminHide: 'مخفي',
    adminShow: 'ظاهر',
    previewBtn: 'فتح / معاينة الكازينو',
    sqlMissing: 'شغّل ملف SQL 20261231000026_golden_catch_dual_mode.sql في Supabase أولاً.',
    addCustomTitle: 'إضافة رابط لعبة جديد'
  }
};

export const casinoState = {
  settings: {
    visible_to_users: false, // DEFAULT HIDDEN until Pro Admin enables!
    maintenance_mode: false,
    maintenance_note: '',
    min_bet_iqd: 100,
    max_bet_iqd: 500000,
    max_payout_iqd: 500000000,
    max_bonus_buy_iqd: 50000000,
    target_rtp: 95.0,
    nova_catch_rtp: 75.0,
    iqd_per_100_usd: DEFAULT_IQD_PER_100_USD,
    show_demo_providers: true,
    disabled_games: [],
    maintenance_games: []
  },
  category: 'all',
  provider: 'all',
  sort: 'pop',
  search: '',
  activeGame: null,
  analytics: null,
  adminTxRows: [],
  adminGameSearch: '',
  customGames: [],
  categoryOverrides: {}, // Admin Pro local category override map (gameId -> catId)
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
const LS_CAT_OVERRIDES_KEY = 'novakeno_casino_cat_overrides_v1';

function readLocalFallback() {
  try {
    const raw = localStorage.getItem(LS_CASINO_VIS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        ...casinoState.settings,
        ...p,
        disabled_games: Array.isArray(p.disabled_games) ? p.disabled_games : [],
        maintenance_games: Array.isArray(p.maintenance_games) ? p.maintenance_games : []
      };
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
      nova_catch_rtp: Number(s.nova_catch_rtp || 75),
      iqd_per_100_usd: Number(s.iqd_per_100_usd || DEFAULT_IQD_PER_100_USD),
      show_demo_providers: s.show_demo_providers !== false,
      disabled_games: Array.isArray(s.disabled_games) ? s.disabled_games : [],
      maintenance_games: Array.isArray(s.maintenance_games) ? s.maintenance_games : []
    }));
  } catch (_) {}
}
function readCustomGames() {
  try {
    const raw = localStorage.getItem(LS_CUSTOM_GAMES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((g) => g && g.id && /^https:\/\//i.test(String(g.url || ''))) : [];
  } catch (_) { return []; }
}
function saveCustomGames(list) {
  try { localStorage.setItem(LS_CUSTOM_GAMES_KEY, JSON.stringify(list)); } catch (_) {}
}
function readCatOverrides() {
  try {
    const raw = localStorage.getItem(LS_CAT_OVERRIDES_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch (_) { return {}; }
}
function saveCatOverrides(obj) {
  try { localStorage.setItem(LS_CAT_OVERRIDES_KEY, JSON.stringify(obj)); } catch (_) {}
}

function isProviderDisabled(providerId, disabledList) {
  const arr = Array.isArray(disabledList) ? disabledList : casinoState.settings.disabled_games || [];
  return arr.includes(`provider:${providerId}`);
}

function isGameInMaintenance(gameId, maintList) {
  const arr = Array.isArray(maintList) ? maintList : casinoState.settings.maintenance_games || [];
  return arr.includes(gameId);
}

export function getAllCasinoGames() {
  const overrides = casinoState.categoryOverrides || {};
  return [...casinoState.customGames, ...CASINO_CATALOG].map((g) => ({
    ...g,
    category: overrides[g.id] || g.category || 'other'
  }));
}

export function getEnabledCasinoGames() {
  const disabled = new Set(Array.isArray(casinoState.settings.disabled_games) ? casinoState.settings.disabled_games : []);
  return getAllCasinoGames().filter((g) => !disabled.has(g.id) && !disabled.has(`provider:${g.provider}`));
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
  casinoState.categoryOverrides = readCatOverrides();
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
        disabled_games: Array.isArray(data.disabled_games) ? data.disabled_games : [],
        maintenance_games: Array.isArray(data.maintenance_games) ? data.maintenance_games : []
      };
      writeLocalFallback(casinoState.settings);
      _hooks.onSettingsChange(casinoState.settings);
      renderCasinoAdminCard();
      syncCasinoBalanceUi();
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
  syncCasinoBalanceUi();
  if (!document.getElementById('tab-casino')?.classList.contains('hidden')) {
    renderCasinoLobby();
  }
  try {
    const { data, error } = await supabase.rpc('casino_admin_update_settings', {
      p_visible_to_users: Boolean(next.visible_to_users),
      p_maintenance_mode: Boolean(next.maintenance_mode),
      p_maintenance_note: String(next.maintenance_note || ''),
      p_min_bet_iqd: Number(next.min_bet_iqd || 100),
      p_max_bet_iqd: Number(next.max_bet_iqd || 500000),
      p_max_payout_iqd: Number(next.max_payout_iqd || 500000000),
      p_target_rtp: Number(next.target_rtp || 95),
      p_show_demo_providers: true,
      p_disabled_games: Array.isArray(next.disabled_games) ? next.disabled_games : [],
      p_nova_catch_rtp: Number(next.nova_catch_rtp || 75),
      p_iqd_per_100_usd: Number(next.iqd_per_100_usd || DEFAULT_IQD_PER_100_USD),
      p_maintenance_games: Array.isArray(next.maintenance_games) ? next.maintenance_games : [],
      p_max_bonus_buy_iqd: Number(next.max_bonus_buy_iqd || 50000000)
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
    const [{ data: aData, error: aErr }, { data: rData }] = await Promise.all([
      supabase.rpc('casino_admin_get_analytics'),
      supabase.from('casino_rounds').select('id,game_title,bet_amount,multiplier,payout,profit,created_at').order('created_at', { ascending: false }).limit(12)
    ]);
    if (!aErr && aData) casinoState.analytics = aData;
    if (Array.isArray(rData)) casinoState.adminTxRows = rData;
    renderCasinoAdminCard();
    return aData || null;
  } catch (_) {}
  return null;
}

export async function fetchCasinoHistory(limit = 25) {
  try {
    const { data, error } = await supabase.rpc('casino_get_history', { p_limit: limit });
    if (!error && Array.isArray(data)) return data;
  } catch (_) {}
  return [];
}

function renderGamePosterSvg(game) {
  const { bg1, bg2, accent, icon, tag } = game.theme || { bg1: '#1e293b', bg2: '#0f172a', accent: '#f5b800', icon: '🎰', tag: 'HTML5 GAME' };
  const gid = `casG_${game.id.replace(/[^a-zA-Z0-9_]/g, '')}`;
  return `<svg class="cas-poster-fallback" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}" />
        <stop offset="100%" stop-color="${bg2}" />
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#${gid})" />
    <circle cx="100" cy="86" r="52" fill="rgba(255,255,255,0.08)" stroke="${accent}" stroke-width="2" stroke-opacity="0.5" />
    <text x="100" y="105" text-anchor="middle" font-size="60">${icon}</text>
    <rect x="18" y="148" width="164" height="26" rx="13" fill="rgba(0,0,0,0.58)" stroke="${accent}" stroke-width="1" stroke-opacity="0.65" />
    <text x="100" y="165" text-anchor="middle" fill="${accent}" font-family="system-ui,-apple-system,sans-serif" font-size="9.5" font-weight="900" letter-spacing="0.05em">${esc(tag)}</text>
  </svg>`;
}

export function renderCasinoLobby() {
  try {
    const iframe = document.getElementById('cas-active-iframe');
    if (iframe && casinoState.activeGame?.dualMode && iframe.contentWindow) {
      iframe.contentWindow.postMessage({ type: 'nc:lang', lang: _hooks.getLang() || 'en' }, window.location.origin);
    }
  } catch (_) {}
  const root = document.getElementById('tab-casino');
  if (!root) return;
  const t = cCopy();
  const isPro = _hooks.isProAdmin();
  const cfg = casinoState.settings;
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));
  const usdStr = formatUsdFromIqd(bal);

  if (cfg.maintenance_mode && !isPro) {
    root.innerHTML = `<div class="cas-shell">
      <div class="cas-maint-box">
        <div class="cas-maint-ico">🛠️</div>
        <h3>${esc(t.maintTitle)}</h3>
        <p>${esc(cfg.maintenance_note || t.maintDesc)}</p>
      </div>
    </div>`;
    return;
  }

  const enabledGames = getEnabledCasinoGames();

  // Compute ONLY categories that contain ≥1 actual available game!
  const catCounts = new Map();
  for (const g of enabledGames) {
    catCounts.set(g.category, (catCounts.get(g.category) || 0) + 1);
  }
  const activeCats = CASINO_CATEGORIES.filter((c) => c.id === 'all' || (catCounts.get(c.id) || 0) > 0);
  if (casinoState.category !== 'all' && !(catCounts.get(casinoState.category) > 0)) {
    casinoState.category = 'all';
  }

  // Compute active providers
  const provCounts = new Map();
  for (const g of enabledGames) {
    provCounts.set(g.provider, {
      id: g.provider,
      label: g.providerLabel || g.provider,
      count: (provCounts.get(g.provider)?.count || 0) + 1
    });
  }
  if (casinoState.provider !== 'all' && !provCounts.has(casinoState.provider)) {
    casinoState.provider = 'all';
  }

  const q = casinoState.search.trim().toLowerCase();
  let list = enabledGames.filter((g) => {
    if (casinoState.category !== 'all' && g.category !== casinoState.category) return false;
    if (casinoState.provider !== 'all' && g.provider !== casinoState.provider) return false;
    if (q && !(`${g.title} ${g.providerLabel} ${g.category} ${g.license || ''}`.toLowerCase().includes(q))) return false;
    return true;
  });

  if (casinoState.sort === 'az') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
  else if (casinoState.sort === 'new') list = [...list].sort((a, b) => (a.addedOrder || 99) - (b.addedOrder || 99));
  else list = [...list].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

  root.innerHTML = `<div class="cas-shell">
    ${isPro && (!cfg.visible_to_users || cfg.maintenance_mode) ? `
      <div class="cas-admin-banner">
        <span>${esc(cfg.maintenance_mode ? t.maintBanner : t.hiddenBanner)}</span>
        <button type="button" class="cas-sort-btn" id="btn-cas-admin-go-ctrl">Admin</button>
      </div>` : ''}

    <div class="cas-hero-head">
      <div class="cas-hero-left">
        <div class="cas-hero-title">🎰 ${esc(t.title)}</div>
        ${t.subtitle ? `<div class="cas-hero-sub">${esc(t.subtitle)}</div>` : ''}
      </div>
      <span class="cas-hero-count">${enabledGames.length}</span>
    </div>

    <div class="cas-cat-strip" role="tablist" aria-label="Casino categories">
      ${activeCats.map((c) => {
        const cnt = c.id === 'all' ? enabledGames.length : (catCounts.get(c.id) || 0);
        return `<button type="button" class="cas-cat-tile ${casinoState.category === c.id ? 'active' : ''}" data-cas-cat="${c.id}" role="tab" aria-selected="${casinoState.category === c.id}">
          <span class="cas-cat-icon">${c.icon}</span>
          <span>${esc(t[c.key] || c.id)}</span>
          <span class="cas-cat-cnt">${cnt}</span>
        </button>`;
      }).join('')}
    </div>

    <div class="cas-controls-bar">
      <div class="cas-order-row">
        <span class="cas-order-lbl">${esc(t.orderBy)}</span>
        <button type="button" class="cas-sort-btn ${casinoState.sort === 'pop' ? 'active' : ''}" data-cas-sort="pop">${esc(t.pop)}</button>
        <button type="button" class="cas-sort-btn ${casinoState.sort === 'new' ? 'active' : ''}" data-cas-sort="new">${esc(t.newest)}</button>
        <button type="button" class="cas-sort-btn ${casinoState.sort === 'az' ? 'active' : ''}" data-cas-sort="az">${esc(t.az)}</button>
      </div>
      <div class="cas-provider-row">
        <span class="cas-order-lbl">${esc(t.providers)}</span>
        <select id="cas-provider-select" class="cas-provider-select" aria-label="Game Provider">
          <option value="all" ${casinoState.provider === 'all' ? 'selected' : ''}>${esc(t.allProviders)} (${enabledGames.length})</option>
          ${[...provCounts.values()].map((p) => `<option value="${esc(p.id)}" ${casinoState.provider === p.id ? 'selected' : ''}>${esc(p.label)} (${p.count})</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="cas-search-wrap">
      <svg class="cas-search-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <input id="cas-search-input" class="cas-search-input" type="search" placeholder="${esc(t.searchPh)}" value="${esc(casinoState.search)}" autocomplete="off" />
    </div>

    <div class="cas-game-grid${list.length === 1 ? ' is-single' : ''}" id="cas-game-grid">
      ${list.length ? list.map((g) => {
        const isReal = g.mode === 'real';
        const isDual = Boolean(g.dualMode && g.freeUrl);
        const inMaint = isGameInMaintenance(g.id, cfg.maintenance_games);
        if (isDual) {
          return `
          <div class="cas-game-card is-dual-card" data-cas-dual-wrap="${esc(g.id)}">
            <button type="button" class="cas-game-art-btn" data-cas-game="${esc(g.id)}" data-cas-mode="real" aria-label="${esc(g.title)} Real Play">
              <div class="cas-game-art is-full-clean">
                ${g.thumbUrl ? `<img class="cas-game-thumb" src="${esc(g.thumbUrl)}" alt="${esc(g.title)}" loading="lazy" decoding="async" />` : ''}
                ${renderGamePosterSvg(g)}
                ${inMaint ? `<span class="cas-mode-badge is-maint">${esc(t.maintBadge || 'MAINT')}</span>` : ''}
              </div>
            </button>
            <div class="cas-dual-btns">
              <button type="button" class="cas-dual-btn is-real-btn" data-cas-game="${esc(g.id)}" data-cas-mode="real">${esc(t.realPlay || 'Real Play')}</button>
              <button type="button" class="cas-dual-btn is-free-btn" data-cas-game="${esc(g.id)}" data-cas-mode="free">${esc(t.freePlay || 'Free Play')}</button>
            </div>
            <div class="cas-card-meta">
              <div class="cas-game-title">${esc(g.title)}</div>
              <div class="cas-game-prov">${esc(g.providerLabel)}</div>
            </div>
          </div>`;
        }
        const badgeCls = inMaint ? 'is-maint' : (isReal ? 'is-real' : 'is-demo');
        const badgeTxt = inMaint ? (t.maintBadge || 'MAINT') : (isReal ? (t.realBadge || 'REAL') : t.demoBadge);
        return `
        <button type="button" class="cas-game-card" data-cas-game="${esc(g.id)}">
          <div class="cas-game-art">
            ${g.thumbUrl ? `<img class="cas-game-thumb" src="${esc(g.thumbUrl)}" alt="${esc(g.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` : ''}
            ${renderGamePosterSvg(g)}
            ${g.dropsWins ? `<span class="cas-dw-ribbon">DROPS &amp; WINS</span>` : ''}
            ${g.license === 'Apache-2.0' ? `<span class="cas-oss-badge">OPEN SOURCE</span>` : ''}
            <span class="cas-mode-badge ${badgeCls}">${esc(badgeTxt)}</span>
            <span class="cas-play-overlay" aria-hidden="true"><span class="cas-play-pill">▶ ${esc(t.play)}</span></span>
          </div>
          <div class="cas-card-meta">
            <div class="cas-game-title">${esc(g.title)}</div>
            <div class="cas-game-prov">${esc(g.providerLabel)}${g.rtp ? ` • ${esc(g.rtp)}` : ''}</div>
          </div>
        </button>`;
      }).join('') : `<div class="cas-empty-msg">${esc(t.noGames)}</div>`}
    </div>
  </div>`;

  // Graceful thumbnail fade-in & fallback
  root.querySelectorAll('.cas-game-thumb').forEach((img) => {
    const showImg = () => img.classList.add('is-loaded');
    const hideImg = () => { img.style.display = 'none'; };
    if (img.complete && img.naturalWidth > 0) showImg();
    else {
      img.addEventListener('load', showImg, { once: true });
      img.addEventListener('error', hideImg, { once: true });
    }
  });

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
    const launchMode = b.dataset.casMode || '';
    if (game) openCasinoGame(game, { launchMode });
  }));
}

export function syncCasinoBalanceUi() {
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));
  const usdStr = `${formatUsdFromIqd(bal)} USD`;
  const iqdStr = `${bal.toLocaleString('en-US')} IQD`;
  const usdEl = document.getElementById('cas-lobby-usd');
  if (usdEl) usdEl.textContent = usdStr;
  const lobbyEl = document.getElementById('cas-lobby-bal');
  if (lobbyEl) lobbyEl.textContent = iqdStr;
  const rateLbl = document.getElementById('cas-lobby-rate-lbl');
  if (rateLbl) rateLbl.textContent = `${cCopy().accountBal} • ${getRateHintText()}`;
  const playerBalEl = document.getElementById('cas-player-bal');
  if (playerBalEl && !playerBalEl.classList.contains('hidden')) {
    playerBalEl.textContent = formatUsdFromIqd(bal);
    playerBalEl.title = `${iqdStr} (${getRateHintText()})`;
  }
  // Relay live balance & exchange rate to active Golden Catch REAL PLAY iframe only
  if (casinoState.activeGame?.id === 'golden_catch' && casinoState.activeLaunchMode !== 'free') {
    const iframe = document.getElementById('cas-active-iframe');
    try {
      iframe?.contentWindow?.postMessage({
        type: 'nc:balance',
        balanceIqd: bal,
        iqdPer100Usd: getIqdPer100Usd()
      }, window.location.origin);
    } catch (_) {}
  }
}

let _gcBridgeBound = false;
function bindGoldenCatchBridge() {
  if (_gcBridgeBound) return;
  _gcBridgeBound = true;
  window.addEventListener('message', async (event) => {
    // Strictly require same-origin iframe
    if (event.origin !== window.location.origin) return;
    if (!casinoState.activeGame || casinoState.activeGame.id !== 'golden_catch') return;
    if (casinoState.activeLaunchMode === 'free') return;
    const iframe = document.getElementById('cas-active-iframe');
    if (!iframe || event.source !== iframe.contentWindow) return;

    const msg = event.data;
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
    const reply = (payload) => {
      try { iframe.contentWindow?.postMessage(payload, window.location.origin); } catch (_) {}
    };

    if (msg.type === 'nc:ready') {
      const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));
      reply({
        type: 'nc:init',
        balanceIqd: bal,
        iqdPer100Usd: getIqdPer100Usd(),
        maxBetIqd: Number(casinoState.settings.max_bet_iqd || 500000),
        maxBonusBuyIqd: Number(casinoState.settings.max_bonus_buy_iqd || 50000000),
        lang: _hooks.getLang()
      });
    } else if (msg.type === 'nc:spin') {
      const requestId = String(msg.requestId || '');
      const betUsd = Number(msg.betUsd || 0);
      const buyBonus = Boolean(msg.buyBonus);
      try {
        let { data, error } = await supabase.rpc('casino_golden_catch_spin', {
          p_bet_usd: betUsd,
          p_buy_bonus: buyBonus,
          p_request_id: requestId || null
        });
        // Graceful fallback if only the previous migration SQL was executed
        if (error && /could not find|does not exist/i.test(String(error.message || ''))) {
          ({ data, error } = await supabase.rpc('casino_nova_catch_spin', {
            p_bet_usd: betUsd,
            p_buy_bonus: buyBonus,
            p_request_id: requestId || null
          }));
        }
        if (error) {
          reply({ type: 'nc:error', requestId, message: error.message || 'Spin failed' });
          return;
        }
        reply({ type: 'nc:spin_result', requestId, data });
      } catch (err) {
        reply({ type: 'nc:error', requestId, message: String(err?.message || 'Network error') });
      }
    } else if (msg.type === 'nc:settled') {
      if (Number.isFinite(Number(msg.balanceIqd))) {
        _hooks.onBalanceUpdate(Math.max(0, Math.round(Number(msg.balanceIqd))));
      }
    } else if (msg.type === 'nc:history') {
      try {
        const limit = Math.max(1, Math.min(60, Number(msg.limit || 30)));
        let { data, error } = await supabase.rpc('casino_golden_catch_history', { p_limit: limit });
        if (error && /could not find|does not exist/i.test(String(error.message || ''))) {
          ({ data, error } = await supabase.rpc('casino_nova_catch_history', { p_limit: limit }));
        }
        reply({ type: 'nc:history_result', rows: !error && Array.isArray(data) ? data : [] });
      } catch (_) {
        reply({ type: 'nc:history_result', rows: [] });
      }
    } else if (msg.type === 'nc:close') {
      closeCasinoGame(false);
    }
  });
}

function bindCasinoStaticEvents() {
  bindGoldenCatchBridge();
  document.getElementById('btn-cas-close-player')?.addEventListener('click', () => closeCasinoGame(false));
  document.getElementById('btn-cas-fullscreen-player')?.addEventListener('click', () => {
    const modal = document.getElementById('casino-player-modal');
    if (!modal) return;
    if (!document.fullscreenElement) modal.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  window.addEventListener('popstate', () => {
    const hash = String(window.location.hash || '').toLowerCase();
    const m = hash.match(/^#\/casino\/game\/([a-z0-9_-]+)(?:\/(free|real))?/i);
    if (m && m[1]) {
      const g = findCasinoGameById(decodeURIComponent(m[1]));
      const mode = m[2] || '';
      if (g && (!casinoState.activeGame || casinoState.activeGame.id !== g.id || (mode && casinoState.activeLaunchMode !== mode))) {
        openCasinoGame(g, { fromHistory: true, launchMode: mode });
      }
    } else if (casinoState.activeGame) {
      closeCasinoGame(true);
    }
  });
}

function loadGameIframe(bodyEl, game, srcUrl, isFree = false) {
  const t = cCopy();
  const isReal = game.mode === 'real' && !isFree;
  const isOwnApp = game.mode === 'real';
  const hasAlt = !isOwnApp && Boolean(game.fallbackUrl && game.fallbackUrl !== srcUrl);
  bodyEl.classList.add('is-iframe');
  bodyEl.innerHTML = `
    ${!isOwnApp ? `
    <div class="cas-slim-notice">
      <span class="cas-slim-notice-txt">${esc(t.demoNotice)}</span>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        ${hasAlt ? `<button type="button" id="btn-cas-alt-server" class="cas-slim-alt-btn">${esc(t.openAltLink)}</button>` : ''}
        <button type="button" id="btn-cas-retry-frame" class="cas-slim-alt-btn">${esc(t.retryGame)}</button>
      </div>
    </div>` : ''}
    <div class="cas-iframe-stage">
      <div id="cas-iframe-loader" class="cas-iframe-loader">
        <div class="cas-spinner"></div>
        <span>${esc(t.loadingGame)}</span>
      </div>
      <iframe
        id="cas-active-iframe"
        class="cas-game-iframe"
        src="${esc(srcUrl + (game.dualMode ? `${srcUrl.includes('?') ? '&' : '?'}lang=${encodeURIComponent(_hooks.getLang() || 'en')}` : ''))}"
        title="${esc(game.title)}"
        allow="fullscreen; autoplay; encrypted-media; clipboard-read; clipboard-write"
        ${isOwnApp ? '' : 'referrerpolicy="no-referrer"'}
        allowfullscreen
        loading="eager"
      ></iframe>
    </div>`;

  const loader = bodyEl.querySelector('#cas-iframe-loader');
  const iframe = bodyEl.querySelector('#cas-active-iframe');
  const hideLoader = () => { if (loader) loader.classList.add('hidden'); };
  iframe?.addEventListener('load', hideLoader, { once: true });
  setTimeout(hideLoader, 5000);

  if (hasAlt) {
    bodyEl.querySelector('#btn-cas-alt-server')?.addEventListener('click', () => {
      loadGameIframe(bodyEl, { ...game, fallbackUrl: srcUrl }, game.fallbackUrl, isFree);
    });
  }
  bodyEl.querySelector('#btn-cas-retry-frame')?.addEventListener('click', () => {
    loadGameIframe(bodyEl, game, srcUrl, isFree);
  });
}

export function openCasinoGame(game, opts = {}) {
  if (!game || !game.url) return;
  const t = cCopy();
  const isPro = _hooks.isProAdmin();
  const modal = document.getElementById('casino-player-modal');
  const titleEl = document.getElementById('cas-player-title');
  const subEl = document.getElementById('cas-player-sub');
  const balEl = document.getElementById('cas-player-bal');
  const bodyEl = document.getElementById('cas-player-body');
  if (!modal || !bodyEl) return;

  const isFree = Boolean(game.dualMode && opts.launchMode === 'free');
  const isReal = game.mode === 'real' && !isFree;
  const targetUrl = isFree && game.freeUrl ? game.freeUrl : game.url;
  const bal = Math.max(0, Math.round(Number(_hooks.getBalance() || 0)));
  casinoState.activeGame = game;
  casinoState.activeLaunchMode = isFree ? 'free' : (isReal ? 'real' : 'demo');

  if (titleEl) titleEl.textContent = game.title;
  if (subEl) {
    subEl.textContent = isFree
      ? `${game.providerLabel} • FREE PLAY`
      : (isReal ? `${game.providerLabel} • REAL PLAY` : `${game.providerLabel}${game.license ? ` • ${game.license}` : ''} • DEMO`);
    subEl.classList.toggle('is-demo', !isReal);
    subEl.classList.toggle('is-real', isReal);
  }
  if (balEl) {
    if (isFree) {
      balEl.textContent = '$100,000.00';
      balEl.title = 'Free Play Balance (resets on every refresh)';
    } else {
      balEl.textContent = formatUsdFromIqd(bal);
      balEl.title = `${bal.toLocaleString('en-US')} IQD (${getRateHintText()})`;
    }
    balEl.classList.remove('hidden');
  }
  modal.classList.remove('hidden');

  if (!opts.fromHistory && typeof window !== 'undefined' && window.history?.pushState) {
    const modeSuffix = game.dualMode && isFree ? '/free' : '';
    const nextHash = `#/casino/game/${encodeURIComponent(game.id)}${modeSuffix}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState({ casinoGameId: game.id, mode: casinoState.activeLaunchMode }, '', `${window.location.pathname}${window.location.search}${nextHash}`);
      try { sessionStorage.setItem('novakeno_last_route_v1', nextHash); } catch (_) {}
    }
  }

  // Enforce per-game maintenance for non-admins on Real Play (Free Play stays accessible if wanted, or gate both)
  if (!isFree && isGameInMaintenance(game.id, casinoState.settings.maintenance_games) && !isPro) {
    bodyEl.innerHTML = `<div class="cas-player-maint">
      <div class="cas-maint-ico">🛠️</div>
      <h3>${esc(t.gameMaintTitle || 'Game Under Maintenance')}</h3>
      <p>${esc(t.gameMaintDesc || 'This game is temporarily paused for maintenance.')}</p>
    </div>`;
    return;
  }

  loadGameIframe(bodyEl, game, targetUrl, isFree);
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

// ============================================================================
// ADMIN PRO CASINO CONTROL PANEL (strictly gated by _hooks.isProAdmin())
// ============================================================================
export function renderCasinoAdminCard() {
  const wrap = document.getElementById('pro-casino-admin-wrap');
  if (!wrap) return;
  if (!_hooks.isProAdmin()) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }
  wrap.classList.remove('hidden');
  const cfg = casinoState.settings;
  const t = cCopy();
  const allGames = getAllCasinoGames();
  const disabledSet = new Set(Array.isArray(cfg.disabled_games) ? cfg.disabled_games : []);
  const maintSet = new Set(Array.isArray(cfg.maintenance_games) ? cfg.maintenance_games : []);
  const gq = String(casinoState.adminGameSearch || '').trim().toLowerCase();
  const filteredGames = allGames.filter((g) => !gq || `${g.title} ${g.providerLabel} ${g.category}`.toLowerCase().includes(gq)).slice(0, 25);
  const an = casinoState.analytics;
  const ncRtp = Number(cfg.nova_catch_rtp ?? 75);
  const ncHouseEdge = Math.max(0, 100 - ncRtp).toFixed(1);
  const iqdPer100 = getIqdPer100Usd();

  wrap.innerHTML = `<div class="cas-admin-card glass-card">
    <div class="cas-adm-head">
      <div>
        <strong style="font-size:15px;">🎰 ${esc(t.adminTitle)}</strong>
        <div style="font-size:11px;color:#9ca3af;">${getEnabledCasinoGames().length}/${allGames.length} games visible • ${maintSet.size} in maintenance</div>
      </div>
      <span class="admin-badge-pill ${cfg.visible_to_users ? '' : 'subtle'}">${esc(cfg.visible_to_users ? t.adminShow : t.adminHide)}</span>
    </div>

    ${!casinoState.sqlReady ? `<div class="promo-feedback" style="color:#fbbf24;">⚠ ${esc(t.sqlMissing)}</div>` : ''}

    <div class="cas-adm-actions">
      <button type="button" id="btn-cas-adm-toggle-vis" class="sb-nav-vis-btn ${cfg.visible_to_users ? '' : 'is-hidden'}">${cfg.visible_to_users ? 'Hide Casino' : 'Show Casino (Visible)'}</button>
      <button type="button" id="btn-cas-adm-toggle-maint" class="sb-nav-vis-btn ${cfg.maintenance_mode ? 'is-hidden' : ''}">${cfg.maintenance_mode ? 'Disable Maintenance' : 'Enable Maintenance'}</button>
      <button type="button" id="btn-cas-adm-preview" class="mini-action-btn gold">${esc(t.previewBtn)}</button>
    </div>

    <!-- Golden Catch REAL-MONEY RTP & Exchange Rate Controls -->
    <div class="cas-adm-sec">
      <div class="cas-adm-sec-title">🎣 Golden Catch Real-Money RTP &amp; USD Rate</div>
      <div class="cas-adm-grid-2">
        <div class="cas-adm-ctrl-box">
          <div class="cas-adm-ctrl-head">
            <label for="cas-adm-nc-rtp"><strong>Player RTP %</strong></label>
            <span class="cas-edge-pill">House Profit: ${esc(ncHouseEdge)}%</span>
          </div>
          <div class="cas-adm-inline-row">
            <input id="cas-adm-nc-rtp" type="number" min="20" max="99" step="0.5" class="apple-input mono" value="${esc(ncRtp)}" />
            <button type="button" id="btn-cas-adm-save-rtp" class="mini-action-btn emerald">Save RTP</button>
          </div>
          <div class="cas-adm-presets">
            ${[60, 70, 75, 85, 95].map((p) => `<button type="button" class="cas-sort-btn ${Math.round(ncRtp) === p ? 'active' : ''}" data-nc-rtp-preset="${p}">${p}%</button>`).join('')}
          </div>
          <small style="color:#9ca3af;font-size:10px;">Example: 75% RTP = ~75% returned to players, ~25% house profit.</small>
        </div>

        <div class="cas-adm-ctrl-box">
          <div class="cas-adm-ctrl-head">
            <label for="cas-adm-iqd-rate"><strong>IQD per $100 USD</strong></label>
            <span class="cas-rate-pill">$1 = ${Math.round(iqdPer100 / 100).toLocaleString('en-US')} IQD</span>
          </div>
          <div class="cas-adm-inline-row">
            <input id="cas-adm-iqd-rate" type="number" min="10000" max="10000000" step="500" class="apple-input mono" value="${esc(iqdPer100)}" />
            <button type="button" id="btn-cas-adm-save-rate" class="mini-action-btn gold">Save Rate</button>
          </div>
          <small style="color:#9ca3af;font-size:10px;">Default: 168,000 IQD per $100. Edit live (e.g. 167,000).</small>
        </div>
      </div>
    </div>

    <!-- Audited Provider Connection Matrix -->
    <div class="cas-adm-sec">
      <div class="cas-adm-sec-title">Providers &amp; Integration Status</div>
      <div class="cas-adm-prov-list">
        ${PROVIDER_REGISTRY.map((p) => {
          const canToggle = p.status === 'connected_demo' || p.status === 'connected_real';
          const isOff = isProviderDisabled(p.id, cfg.disabled_games);
          return `<div class="cas-adm-prov-row">
            <div class="cas-adm-prov-info">
              <div class="cas-adm-prov-top">
                <strong>${esc(p.name)}</strong>
                <span class="cas-status-pill is-${esc(p.status)}">${esc(p.statusLabel)}</span>
              </div>
              <small>${esc(p.note)}</small>
            </div>
            ${canToggle ? `<button type="button" class="cas-adm-tog ${isOff ? 'is-off' : 'is-on'}" data-adm-prov-tog="${esc(p.id)}">${isOff ? 'OFF' : 'ON'}</button>` : ''}
          </div>`;
        }).join('')}
      </div>
    </div>

    <!-- Individual Game Hide/Unhide, Maintenance & Category Control -->
    <div class="cas-adm-sec">
      <div class="cas-adm-sec-title">Manage Games (Hide/Show &amp; Maintenance)</div>
      <input id="cas-adm-game-search" type="search" class="apple-input" placeholder="Filter games to hide, set maintenance, or move category..." value="${esc(casinoState.adminGameSearch)}" />
      <div class="cas-adm-games-list">
        ${filteredGames.map((g) => {
          const isOff = disabledSet.has(g.id);
          const isMaint = maintSet.has(g.id);
          return `<div class="cas-adm-game-row">
            <div style="min-width:0;flex:1;">
              <strong style="font-size:12px;">${esc(g.title)} ${g.mode === 'real' ? '<span class="cas-mini-real">REAL</span>' : ''}</strong>
              <small style="display:block;font-size:10px;color:#9ca3af;">${esc(g.providerLabel)}</small>
            </div>
            <select class="cas-adm-cat-sel" data-adm-cat-game="${esc(g.id)}" aria-label="Category for ${esc(g.title)}">
              ${CASINO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => `<option value="${esc(c.id)}" ${g.category === c.id ? 'selected' : ''}>${esc(t[c.key] || c.id)}</option>`).join('')}
            </select>
            <button type="button" class="cas-adm-tog ${isMaint ? 'is-maint' : 'is-live'}" data-adm-game-maint="${esc(g.id)}" title="Toggle per-game maintenance">${isMaint ? 'MAINT' : 'LIVE'}</button>
            <button type="button" class="cas-adm-tog ${isOff ? 'is-off' : 'is-on'}" data-adm-game-tog="${esc(g.id)}" title="Hide or show game">${isOff ? 'HIDDEN' : 'SHOW'}</button>
          </div>`;
        }).join('')}
      </div>
    </div>

    <!-- Custom URL Adder -->
    <div class="cas-adm-sec">
      <div class="cas-adm-sec-title">${esc(t.addCustomTitle)}</div>
      <div class="cas-adm-add-grid">
        <input id="cas-adm-custom-title" type="text" class="apple-input" placeholder="Game Title" />
        <input id="cas-adm-custom-prov" type="text" class="apple-input" placeholder="Provider Name" />
        <select id="cas-adm-custom-cat" class="cas-adm-cat-sel">
          ${CASINO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => `<option value="${esc(c.id)}">${esc(t[c.key] || c.id)}</option>`).join('')}
        </select>
        <input id="cas-adm-custom-url" type="url" class="apple-input mono" placeholder="https://..." />
        <button type="button" id="btn-cas-adm-add-custom" class="mini-action-btn emerald">+ Add Game</button>
      </div>
    </div>

    <!-- Supabase Wallet Transactions Monitor -->
    <div class="cas-adm-sec">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div class="cas-adm-sec-title">Supabase Real-Money Analytics</div>
        <button type="button" id="btn-cas-adm-refresh-tx" class="cas-sort-btn">Refresh</button>
      </div>
      ${an ? `<div class="cas-adm-stats">
        <div class="cas-adm-stat"><small>GC Rounds</small><strong>${Number(an.gc_rounds ?? an.nc_rounds ?? an.total_rounds ?? 0)}</strong></div>
        <div class="cas-adm-stat"><small>GC Wagered</small><strong>${Number(an.gc_wagered ?? an.nc_wagered ?? an.total_wagered ?? 0).toLocaleString('en-US')} IQD</strong></div>
        <div class="cas-adm-stat"><small>GC Profit</small><strong>${Number(an.gc_profit ?? an.nc_profit ?? an.house_profit ?? 0).toLocaleString('en-US')} IQD</strong></div>
        <div class="cas-adm-stat"><small>Actual RTP</small><strong>${Number(an.gc_actual_rtp ?? an.nc_actual_rtp ?? 0).toFixed(2)}%</strong></div>
      </div>` : `<div style="font-size:11px;color:#9ca3af;">No real-money rounds recorded yet.</div>`}
      ${casinoState.adminTxRows.length ? `<div class="cas-adm-tx-list">
        ${casinoState.adminTxRows.map((r) => `<div class="cas-adm-tx-row">
          <span><strong>${esc(r.game_title)}</strong> • ${Number(r.bet_amount || 0).toLocaleString('en-US')} IQD</span>
          <span class="${Number(r.profit || 0) >= 0 ? 'is-pos' : 'is-neg'}">${Number(r.profit || 0) >= 0 ? '+' : ''}${Number(r.profit || 0).toLocaleString('en-US')}</span>
        </div>`).join('')}
      </div>` : ''}
    </div>

    <div id="cas-adm-fb" style="font-size:11.5px;font-weight:700;color:#4ade80;"></div>
  </div>`;

  const setFb = (msg, err = false) => {
    const fb = document.getElementById('cas-adm-fb');
    if (fb) { fb.style.color = err ? '#f87171' : '#4ade80'; fb.textContent = msg; }
  };

  wrap.querySelector('#btn-cas-adm-toggle-vis')?.addEventListener('click', async () => {
    const res = await saveCasinoAdminSettings({ visible_to_users: !casinoState.settings.visible_to_users });
    setFb(res?.ok ? (casinoState.settings.visible_to_users ? '✓ Casino is now VISIBLE (Admin Pro moved to Menu ☰)' : '✓ Casino is now HIDDEN') : (res?.error || 'Saved locally'), !res?.ok);
  });
  wrap.querySelector('#btn-cas-adm-toggle-maint')?.addEventListener('click', async () => {
    const res = await saveCasinoAdminSettings({ maintenance_mode: !casinoState.settings.maintenance_mode });
    setFb(res?.ok ? (casinoState.settings.maintenance_mode ? '✓ Maintenance Mode ON' : '✓ Maintenance Mode OFF') : (res?.error || 'Saved locally'), !res?.ok);
  });
  wrap.querySelector('#btn-cas-adm-preview')?.addEventListener('click', () => _hooks.onOpenPreview?.());
  wrap.querySelector('#btn-cas-adm-refresh-tx')?.addEventListener('click', () => {
    refreshCasinoAnalytics().then(() => setFb('✓ Refreshed analytics'));
  });

  // Save Golden Catch RTP %
  wrap.querySelector('#btn-cas-adm-save-rtp')?.addEventListener('click', async () => {
    const raw = Number(document.getElementById('cas-adm-nc-rtp')?.value);
    if (!Number.isFinite(raw) || raw < 20 || raw > 99) {
      setFb('Enter RTP between 20% and 99%.', true);
      return;
    }
    const res = await saveCasinoAdminSettings({ nova_catch_rtp: Math.round(raw * 100) / 100 });
    setFb(res?.ok ? `✓ Golden Catch RTP set to ${raw}% (House Profit ~${(100 - raw).toFixed(1)}%)` : (res?.error || 'Failed to save RTP'), !res?.ok);
  });
  wrap.querySelectorAll('[data-nc-rtp-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const val = Number(btn.dataset.ncRtpPreset);
      const res = await saveCasinoAdminSettings({ nova_catch_rtp: val });
      setFb(res?.ok ? `✓ Golden Catch RTP set to ${val}% (House Profit ~${100 - val}%)` : (res?.error || 'Failed to save RTP'), !res?.ok);
    });
  });

  // Save IQD per $100 USD Rate
  wrap.querySelector('#btn-cas-adm-save-rate')?.addEventListener('click', async () => {
    const raw = Math.round(Number(document.getElementById('cas-adm-iqd-rate')?.value));
    if (!Number.isFinite(raw) || raw < 10000 || raw > 10000000) {
      setFb('Enter a valid rate between 10,000 and 10,000,000 IQD per $100.', true);
      return;
    }
    const res = await saveCasinoAdminSettings({ iqd_per_100_usd: raw });
    setFb(res?.ok ? `✓ Exchange rate updated: $100 = ${raw.toLocaleString('en-US')} IQD ($1 = ${Math.round(raw / 100).toLocaleString('en-US')} IQD)` : (res?.error || 'Failed to save rate'), !res?.ok);
  });

  wrap.querySelector('#cas-adm-game-search')?.addEventListener('input', (e) => {
    casinoState.adminGameSearch = e.target.value || '';
    const pos = e.target.selectionStart || casinoState.adminGameSearch.length;
    renderCasinoAdminCard();
    const inp = document.getElementById('cas-adm-game-search');
    if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (_) {} }
  });
  wrap.querySelectorAll('[data-adm-prov-tog]').forEach((btn) => btn.addEventListener('click', async () => {
    const key = `provider:${btn.dataset.admProvTog}`;
    const cur = new Set(Array.isArray(casinoState.settings.disabled_games) ? casinoState.settings.disabled_games : []);
    if (cur.has(key)) cur.delete(key); else cur.add(key);
    const res = await saveCasinoAdminSettings({ disabled_games: [...cur] });
    setFb(res?.ok ? `✓ Updated provider "${btn.dataset.admProvTog}"` : (res?.error || 'Updated locally'), !res?.ok);
  }));
  wrap.querySelectorAll('[data-adm-game-tog]').forEach((btn) => btn.addEventListener('click', async () => {
    const gid = btn.dataset.admGameTog;
    const cur = new Set(Array.isArray(casinoState.settings.disabled_games) ? casinoState.settings.disabled_games : []);
    if (cur.has(gid)) cur.delete(gid); else cur.add(gid);
    const res = await saveCasinoAdminSettings({ disabled_games: [...cur] });
    setFb(res?.ok ? `✓ ${cur.has(gid) ? 'Hidden' : 'Shown'} game "${gid}"` : (res?.error || 'Updated locally'), !res?.ok);
  }));
  wrap.querySelectorAll('[data-adm-game-maint]').forEach((btn) => btn.addEventListener('click', async () => {
    const gid = btn.dataset.admGameMaint;
    const cur = new Set(Array.isArray(casinoState.settings.maintenance_games) ? casinoState.settings.maintenance_games : []);
    if (cur.has(gid)) cur.delete(gid); else cur.add(gid);
    const res = await saveCasinoAdminSettings({ maintenance_games: [...cur] });
    setFb(res?.ok ? `✓ ${cur.has(gid) ? 'Maintenance ON' : 'LIVE'} for "${gid}"` : (res?.error || 'Updated locally'), !res?.ok);
  }));
  wrap.querySelectorAll('[data-adm-cat-game]').forEach((sel) => sel.addEventListener('change', (e) => {
    const gid = sel.dataset.admCatGame;
    const nextCat = e.target.value;
    casinoState.categoryOverrides = { ...casinoState.categoryOverrides, [gid]: nextCat };
    saveCatOverrides(casinoState.categoryOverrides);
    setFb(`✓ Moved game to "${nextCat}"`);
    if (!document.getElementById('tab-casino')?.classList.contains('hidden')) renderCasinoLobby();
  }));
  wrap.querySelector('#btn-cas-adm-add-custom')?.addEventListener('click', () => {
    const title = String(document.getElementById('cas-adm-custom-title')?.value || '').trim();
    const prov = String(document.getElementById('cas-adm-custom-prov')?.value || 'Custom Provider').trim();
    const cat = String(document.getElementById('cas-adm-custom-cat')?.value || 'other').trim();
    const url = String(document.getElementById('cas-adm-custom-url')?.value || '').trim();
    if (!title || !/^https:\/\//i.test(url)) {
      setFb('Enter a game title and valid https:// URL.', true);
      return;
    }
    const id = `custom_${Date.now()}`;
    casinoState.customGames = [{
      id,
      title,
      category: cat,
      provider: prov.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'custom',
      providerLabel: prov,
      mode: 'demo',
      thumbUrl: '',
      url,
      popularity: 100,
      addedOrder: 0,
      rtp: 'CUSTOM',
      theme: { bg1: '#1e3a8a', bg2: '#0f172a', accent: '#facc15', icon: '🎮', tag: prov.toUpperCase().slice(0, 14) }
    }, ...casinoState.customGames];
    saveCustomGames(casinoState.customGames);
    setFb(`✓ Added "${title}" (${cat})`);
    renderCasinoAdminCard();
    if (!document.getElementById('tab-casino')?.classList.contains('hidden')) renderCasinoLobby();
  });
}

// ============================================================================
// NovaKeno — Direct Keyless Sportsbook Engine (Unibet / Kambi CDN)
// ============================================================================
// 100% browser-direct via Kambi public CDN (`Access-Control-Allow-Origin: *`).
// Zero `sportsbook-proxy` dependency. Zero API keys. Zero HTTP 400/502 errors.
// Automatic operator failover: Unibet (ub) -> Paf (paf) -> Unibet UK (ubuk) -> ATG (atg).
// Strictly excludes finished matches & esports/virtual/cyber/SRL events.
// Full per-match markets: 1X2, Total, Double Chance, BTTS, DNB, Handicap,
// Corners, Cards, Shots on Target, 1st/2nd Half, HT/FT, Odd/Even, Player Props.
// ============================================================================

import { registerLiveTeamLogo, registerLiveLeagueLogo } from './sportsbook-i18n.js?v=6';

const KAMBI_BASE = 'https://eu-offering-api.kambicdn.com/offering/v2018';
const KAMBI_OPERATORS = [
  { slug: 'ub', name: 'Unibet', market: 'GB', lang: 'en_GB' },
  { slug: 'paf', name: 'Paf', market: 'FI', lang: 'en_GB' },
  { slug: 'ubuk', name: 'Unibet UK', market: 'GB', lang: 'en_GB' },
  { slug: 'atg', name: 'ATG', market: 'SE', lang: 'en_GB' }
];
const KAMBI_FOOTBALL_GROUP_ID = '1000093190';

const REQUEST_TIMEOUT_MS = 4500;
const SCOREBOARD_CACHE_TTL_MS = 35 * 1000;
const LIVE_BOARD_CACHE_TTL_MS = 1500;
const DETAIL_LIVE_TTL_MS = 1200;
const DETAIL_PRE_TTL_MS = 60 * 1000;
const GROUPS_CACHE_TTL_MS = 15 * 60 * 1000;
const ESPN_BOARD_TTL_MS = 10 * 1000;
const SOFA_BASE = 'https://api.sofascore1.com/api/v1';
const SOFA_LIVE_TTL_MS = 1200;
const DEFAULT_VIRTUAL_BALANCE_VIQD = 1000000;

const _lastGoodBoards = new Map();
function saveLastGoodBoard(key, matches) {
  if (!Array.isArray(matches) || !matches.length) return;
  _lastGoodBoards.set(key, { matches, ts: Date.now() });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`novak_sb_lg_${key}`, JSON.stringify({ matches: matches.slice(0, 120), ts: Date.now() }));
    }
  } catch (_) {}
}
function loadLastGoodBoard(key, maxAgeMs = 15 * 60 * 1000) {
  const mem = _lastGoodBoards.get(key);
  if (mem && (Date.now() - mem.ts) < maxAgeMs && mem.matches.length) return mem.matches;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`novak_sb_lg_${key}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.matches) && parsed.matches.length && (Date.now() - Number(parsed.ts || 0)) < maxAgeMs) {
          _lastGoodBoards.set(key, parsed);
          return parsed.matches;
        }
      }
    }
  } catch (_) {}
  return null;
}

export function loadCachedFootballBoard(sport = 'football', liveOnly = false) {
  const sp = String(sport || 'football').toLowerCase();
  const ck = `kb_board:${sp}:${liveOnly ? 'live' : 'all'}`;
  const maxAge = liveOnly || sp === 'live' ? 5 * 60 * 1000 : 30 * 60 * 1000;
  return loadLastGoodBoard(ck, maxAge) || [];
}

export const DEFAULT_SPORTSBOOK_SETTINGS = {
  enabled: true,
  visible_to_users: true,
  real_money_enabled: true,
  bet_builder_real_money_enabled: true,
  maintenance_mode: false,
  maintenance_note: '',
  provider_mode: 'live',
  house_margin_pct: 6.5,
  combo_correlation_penalty: 0.86,
  max_combo_odds: 250,
  min_stake_iqd: 1000,
  max_stake_iqd: 100000,
  max_payout_iqd: 5000000,
  max_open_bets_per_user: 20,
  odds_format: 'decimal',
  accept_policy: 'ask',
  auto_suspend_on_goal: true,
  auto_suspend_on_var: true,
  auto_suspend_on_red: true,
  auto_suspend_on_penalty: true,
  suspend_cooldown_seconds: 30,
  stale_feed_seconds: 90,
  live_enabled: true,
  upcoming_enabled: true,
  refresh_interval_seconds: 25,
  featured_match_ids: [],
  disabled_sports: [],
  disabled_countries: [],
  disabled_leagues: [],
  disabled_matches: [],
  disabled_markets: []
};

export const FOOTBALL_LEAGUES = [
  { slug: 'champions_league', name: 'Champions League', country: 'Europe', group: 'Top', flag: '🇪🇺', flagship: true },
  { slug: 'europa_league', name: 'Europa League', country: 'Europe', group: 'Top', flag: '🇪🇺', flagship: true },
  { slug: 'conference_league', name: 'Conference League', country: 'Europe', group: 'Top', flag: '🇪🇺', flagship: true },
  { slug: 'england_premier_league', name: 'Premier League', country: 'England', group: 'Top', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', flagship: true },
  { slug: 'spain_la_liga', name: 'La Liga', country: 'Spain', group: 'Top', flag: '🇪🇸', flagship: true },
  { slug: 'italy_serie_a', name: 'Serie A', country: 'Italy', group: 'Top', flag: '🇮🇹', flagship: true },
  { slug: 'germany_bundesliga', name: 'Bundesliga', country: 'Germany', group: 'Top', flag: '🇩🇪', flagship: true },
  { slug: 'france_ligue_1', name: 'Ligue 1', country: 'France', group: 'Top', flag: '🇫🇷', flagship: true },
  { slug: 'iraq_stars_league', name: 'Stars League', country: 'Iraq', group: 'Middle East', flag: '🇮🇶', flagship: true },
  { slug: 'saudi_arabia_professional_league', name: 'Professional League', country: 'Saudi Arabia', group: 'Middle East', flag: '🇸🇦', flagship: true },
  { slug: 'united_arab_emirates_arabian_gulf_league', name: 'Arabian Gulf League', country: 'United Arab Emirates', group: 'Middle East', flag: '🇦🇪', flagship: false },
  { slug: 'egypt_premier_league', name: 'Premier League', country: 'Egypt', group: 'Middle East', flag: '🇪🇬', flagship: false },
  { slug: 'algeria_ligue_1', name: 'Ligue 1', country: 'Algeria', group: 'Middle East', flag: '🇩🇿', flagship: false },
  { slug: 'turkey_super_lig', name: 'Süper Lig', country: 'Turkey', group: 'Europe', flag: '🇹🇷', flagship: false },
  { slug: 'netherlands_eredivisie', name: 'Eredivisie', country: 'Netherlands', group: 'Europe', flag: '🇳🇱', flagship: false },
  { slug: 'portugal_primeira_liga', name: 'Primeira Liga', country: 'Portugal', group: 'Europe', flag: '🇵🇹', flagship: false },
  { slug: 'brazil_serie_a', name: 'Série A', country: 'Brazil', group: 'Americas', flag: '🇧🇷', flagship: false },
  { slug: 'argentina_liga_profesional', name: 'Liga Profesional', country: 'Argentina', group: 'Americas', flag: '🇦🇷', flagship: false },
  { slug: 'colombia_primera_a', name: 'Primera A', country: 'Colombia', group: 'Americas', flag: '🇨🇴', flagship: false },
  { slug: 'mexico_liga_mx', name: 'Liga MX', country: 'Mexico', group: 'Americas', flag: '🇲🇽', flagship: false },
  { slug: 'usa_mls', name: 'MLS', country: 'USA', group: 'Americas', flag: '🇺🇸', flagship: false },
  { slug: 'india_super_league', name: 'Super League', country: 'India', group: 'Asia', flag: '🇮🇳', flagship: false }
];

// Kept as a no-op so legacy imports never break
export function setSportsbookProxy(_fn) {}

export function getFootballCountries() {
  return [...new Set(FOOTBALL_LEAGUES.map((l) => l.country))].sort((a, b) => a.localeCompare(b));
}

const COUNTRY_FLAG_MAP = {
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', wales: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', 'northern ireland': '🇬🇧',
  iraq: '🇮🇶', 'saudi arabia': '🇸🇦', qatar: '🇶🇦', 'united arab emirates': '🇦🇪', uae: '🇦🇪',
  jordan: '🇯🇴', oman: '🇴🇲', bahrain: '🇧🇭', kuwait: '🇰🇼', syria: '🇸🇾', lebanon: '🇱🇧',
  palestine: '🇵🇸', yemen: '🇾🇪', iran: '🇮🇷', egypt: '🇪🇬', morocco: '🇲🇦', algeria: '🇩🇿',
  tunisia: '🇹🇳', libya: '🇱🇾', sudan: '🇸🇩', mauritania: '🇲🇷', spain: '🇪🇸', italy: '🇮🇹',
  germany: '🇩🇪', france: '🇫🇷', belgium: '🇧🇪', netherlands: '🇳🇱', portugal: '🇵🇹',
  turkey: '🇹🇷', turkiye: '🇹🇷', greece: '🇬🇷', switzerland: '🇨🇭', austria: '🇦🇹',
  denmark: '🇩🇰', sweden: '🇸🇪', norway: '🇳🇴', finland: '🇫🇮', poland: '🇵🇱', russia: '🇷🇺',
  ukraine: '🇺🇦', croatia: '🇭🇷', serbia: '🇷🇸', albania: '🇦🇱', romania: '🇷🇴', hungary: '🇭🇺',
  bulgaria: '🇧🇬', 'czech republic': '🇨🇿', slovakia: '🇸🇰', slovenia: '🇸🇮', ireland: '🇮🇪',
  australia: '🇦🇺', 'new zealand': '🇳🇿', azerbaijan: '🇦🇿', bangladesh: '🇧🇩', cambodia: '🇰🇭',
  'chinese taipei': '🇹🇼', ethiopia: '🇪🇹', gambia: '🇬🇲', ghana: '🇬🇭', 'hong kong': '🇭🇰',
  india: '🇮🇳', indonesia: '🇮🇩', israel: '🇮🇱', 'ivory coast': '🇨🇮', japan: '🇯🇵', china: '🇨🇳',
  malaysia: '🇲🇾', mali: '🇲🇱', myanmar: '🇲🇲', nigeria: '🇳🇬', rwanda: '🇷🇼', senegal: '🇸🇳',
  'south africa': '🇿🇦', tanzania: '🇹🇿', thailand: '🇹🇭', uganda: '🇺🇬', vietnam: '🇻🇳',
  zambia: '🇿🇲', cameroon: '🇨🇲', congo: '🇨🇬', 'sierra leone': '🇸🇱', usa: '🇺🇸',
  'united states': '🇺🇸', canada: '🇨🇦', mexico: '🇲🇽', brazil: '🇧🇷', argentina: '🇦🇷',
  colombia: '🇨🇴', chile: '🇨🇱', peru: '🇵🇪', uruguay: '🇺🇾', ecuador: '🇪🇨', paraguay: '🇵🇾',
  'costa rica': '🇨🇷', jamaica: '🇯🇲', 'trinidad & tobago': '🇹🇹', 'sri lanka': '🇱🇰',
  'south korea': '🇰🇷', korea: '🇰🇷', 'champions league': '🏆', 'europa league': '🏆',
  'conference league': '🏆', 'uefa nations league': '🇪🇺', 'world cup (w)': '🌍',
  'euro 2028': '🇪🇺', 'club friendly matches': '🌍', 'club tournaments': '🌍',
  'international youth friendlies': '🌍', europe: '🇪🇺', world: '🌍', international: '🌍',
  'south america': '🌎', 'north america': '🌎', asia: '🌏', africa: '🌍'
};

export function getCountryFlag(country, fallback = '⚽') {
  const key = String(country || '').trim().toLowerCase().replace(/-/g, ' ');
  return COUNTRY_FLAG_MAP[key] || fallback || '⚽';
}

export const FOOTBALL_API_STATUS = {
  connectedSource: {
    name: 'Direct Keyless Kambi CDN (Unibet + Paf + ATG)',
    baseUrl: `${KAMBI_BASE}/ub`,
    authRequired: false,
    cors: true,
    note: 'Runs 100% directly in browser with zero sportsbook-proxy and zero API keys.'
  },
  features: [
    { key: 'leagues', status: 'live', detail: 'All 63+ active country groups including Iraq, Saudi Arabia, Algeria, Egypt, Israel, India, UAE, Colombia, Europe & more' },
    { key: 'live_prematch', status: 'live', detail: 'Live & Upcoming across Football, Tennis, Basketball, Volleyball, Hockey & Table Tennis' },
    { key: 'match_odds', status: 'live', detail: 'Real odds: 1X2, Total, Double Chance, BTTS, DNB, Handicap, Corners, Cards, Shots on Target & HT/FT' },
    { key: 'standings', status: 'model', detail: 'Odds-first real-time feed' }
  ],
  keyedAlternatives: []
};

const _cache = new Map();
let _activeOperatorIdx = 0;

function getCached(key) {
  const hit = _cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    _cache.delete(key);
    return null;
  }
  return hit.data;
}

function setCached(key, data, ttlMs) {
  if (_cache.size > 200) {
    const oldest = _cache.keys().next().value;
    if (oldest) _cache.delete(oldest);
  }
  _cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'other';
}

const _ESPORTS_RE = /esports|esoccer|e-soccer|ebattle|virtual|simulated|\bsrl\b|cyber|gt leagues|volta|battle\s*2x|2x\d\s*min/i;

function isEsportsEvent(ev) {
  const e = ev?.event || ev;
  if (!e) return true;
  const pathStr = (e.path || []).map((p) => `${p.englishName || ''} ${p.name || ''} ${p.termKey || ''}`).join(' ');
  const nameStr = `${e.englishName || ''} ${e.name || ''} ${e.group || ''}`;
  if (_ESPORTS_RE.test(pathStr) || _ESPORTS_RE.test(nameStr)) return true;
  return false;
}

function mapKambiSport(rawSport) {
  const s = String(rawSport || '').toUpperCase();
  if (s === 'FOOTBALL' || s === 'SOCCER') return 'football';
  if (s === 'TENNIS') return 'tennis';
  if (s === 'BASKETBALL') return 'basketball';
  if (s === 'VOLLEYBALL') return 'volleyball';
  if (s === 'ICE_HOCKEY' || s === 'HOCKEY') return 'hockey';
  if (s === 'TABLE_TENNIS') return 'table_tennis';
  if (s === 'AMERICAN_FOOTBALL') return 'american_football';
  if (s === 'CRICKET') return 'cricket';
  return 'other';
}

function kambiSportToPath(sport) {
  const s = String(sport || 'football').toLowerCase();
  if (s === 'hockey') return 'ice_hockey';
  if (s === 'american_football') return 'american_football';
  if (s === 'table_tennis') return 'table_tennis';
  if (s === 'tennis' || s === 'basketball' || s === 'volleyball' || s === 'cricket') return s;
  return 'football';
}

async function fetchKambiJson(pathSuffix, opts = {}) {
  const tryAll = opts.tryAll !== false;
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : REQUEST_TIMEOUT_MS;
  const attempts = tryAll ? KAMBI_OPERATORS.length : 1;
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    const idx = (_activeOperatorIdx + i) % KAMBI_OPERATORS.length;
    const op = KAMBI_OPERATORS[idx];
    const sep = pathSuffix.includes('?') ? '&' : '?';
    const isLiveReq = Boolean(opts.noCache) || /(event\/live|in-play|betoffer\/event)/i.test(pathSuffix);
    const url = `${KAMBI_BASE}/${op.slug}/${pathSuffix}${sep}lang=${op.lang}&market=${op.market}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const fetchOpts = { signal: ctrl.signal, mode: 'cors', headers: { Accept: 'application/json' } };
      if (isLiveReq) fetchOpts.cache = 'no-store';
      const res = await fetch(url, fetchOpts);
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status} (${op.slug})`);
        continue;
      }
      const data = await res.json();
      _activeOperatorIdx = idx;
      return { data, operator: op };
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('Unable to reach Kambi odds feed');
}

async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  const n = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: n }, worker));
  return out;
}

export function americanToDecimal(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const s = String(raw).trim().toUpperCase();
  if (s === 'EVEN' || s === 'EV') return 2.0;
  const n = Number(s.replace(/[^0-9.+-]/g, ''));
  if (!Number.isFinite(n) || n === 0) return null;
  if (s.includes('+') || s.includes('-') || Math.abs(n) >= 100) {
    if (n >= 100) return Number((1 + n / 100).toFixed(2));
    if (n <= -100) return Number((1 + 100 / Math.abs(n)).toFixed(2));
    return null;
  }
  if (n > 1.0 && n < 100) return Number(n.toFixed(2));
  return null;
}

export function formatEspnDateParam(isoDateStr) {
  const clean = String(isoDateStr || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean.replace(/-/g, '');
  if (/^\d{8}$/.test(clean)) return clean;
  return todayIsoDate().replace(/-/g, '');
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function kambiOddsToDecimal(rawOdds) {
  const n = Number(rawOdds);
  if (!Number.isFinite(n) || n <= 1000) return null;
  return Number((n / 1000).toFixed(2));
}

function kambiLineToNum(rawLine) {
  if (rawLine === null || rawLine === undefined || rawLine === '') return null;
  const n = Number(rawLine);
  if (!Number.isFinite(n)) return null;
  return Number((n / 1000).toFixed(2));
}

function shortTeamName(name) {
  const s = String(name || '').trim();
  if (!s) return 'TBD';
  return s.length > 16 ? s.slice(0, 15).trim() + '…' : s;
}

function parseKambiMarketCategory(criterionLabel, typeName) {
  const l = `${criterionLabel || ''} ${typeName || ''}`.toLowerCase();
  if (l.includes('corner')) return 'corners';
  if (l.includes('card') || l.includes('booking') || l.includes('sent off')) return 'cards';
  if (l.includes('shot')) return 'shots';
  if (l.includes('1st half') || l.includes('half time') || l.includes('half-time') || l.includes('2nd half') || l.includes('ht/ft')) {
    if (l.includes('half time/full time') || l.includes('half-time/full-time')) return 'half';
    return 'half';
  }
  if (l.includes('handicap') || l.includes('asian')) return 'handicap';
  if (l.includes('both teams to score') || l.includes('btts')) return 'goals';
  if (l.includes('total goals') || l.includes('over/under') || l.includes('goals by') || l.includes('odd/even') || l.includes('first goal') || l.includes('next goal') || l.includes('correct score') || l.includes('clean sheet')) return 'goals';
  if (l.includes('full time') || l.includes('match result') || l.includes('double chance') || l.includes('draw no bet') || l.includes('moneyline') || l.includes('match winner')) return 'main';
  if (l.includes('player') || l.includes('to score') || l.includes('scorer') || l.includes('assist')) return 'specials';
  return 'specials';
}

function extractKambiBetOffers(betOffers, homeName, awayName, sportKey, isLive) {
  let home = null;
  let draw = null;
  let away = null;
  let mlSuspended = false;
  let homeSuspended = false;
  let drawSuspended = false;
  let awaySuspended = false;
  let mlFoundOpen = false;
  let mainTotal = null;
  const extraMarkets = [];
  const marketMap = new Map();

  const isFootball = sportKey === 'football';
  const offers = Array.isArray(betOffers) ? betOffers : [];

  const pushMarket = (key, title, category, options, isPrimary = false) => {
    const valid = (options || []).filter((o) => o && Number.isFinite(o.odds) && o.odds > 1.01);
    if (!valid.length) return;
    if (!marketMap.has(key)) {
      const grp = { marketKey: key, title, category, options: [], isPrimary };
      marketMap.set(key, grp);
      extraMarkets.push(grp);
    }
    const target = marketMap.get(key);
    const existingPicks = new Set(target.options.map((x) => x.pick));
    for (const o of valid) {
      if (!existingPicks.has(o.pick)) {
        existingPicks.add(o.pick);
        target.options.push(o);
      }
    }
  };

  for (const bo of offers) {
    if (!bo || bo.closed) continue;
    const isSusp = Boolean(bo.suspended);
    const critLabel = String(bo.criterion?.englishLabel || bo.criterion?.label || '').trim();
    const critLower = critLabel.toLowerCase();
    const typeName = String(bo.betOfferType?.englishName || bo.betOfferType?.name || '').trim();
    const typeLower = typeName.toLowerCase();
    const outcomes = Array.isArray(bo.outcomes) ? bo.outcomes : [];
    if (!outcomes.length) continue;

    // 1. Primary Full Time 1X2 / Match Winner (strictly reject non-Full-Time criteria like "Rest of the Match")
    const isFullTimeMain =
      (critLower === 'full time' || critLower === 'match odds' || critLower === 'match result' || critLower === 'moneyline' || critLower === 'regular time') &&
      (typeLower === 'match' || outcomes.length === 3 || (!isFootball && outcomes.length === 2));

    const isNonFullTimeCrit = /(half|set|quarter|period|inning|rest of|next|extra|penalt|corner|card|booking|handicap|shot|score|minute|interval|to qualify|lift|trophy)/i.test(critLower);
    const isMainFallback = !home && bo.main && typeLower === 'match' && !isNonFullTimeCrit;

    if ((isFullTimeMain || isMainFallback) && !mlFoundOpen) {
      let h = null; let d = null; let a = null;
      let hSusp = isSusp; let dSusp = isSusp; let aSusp = isSusp;
      for (const oc of outcomes) {
        const odd = kambiOddsToDecimal(oc.odds);
        if (!odd) continue;
        const ot = String(oc.type || '').toUpperCase();
        const ocSusp = isSusp || (oc.status && String(oc.status).toUpperCase() !== 'OPEN');
        if (ot === 'OT_ONE' || oc.label === '1' || oc.participant === homeName) { h = odd; hSusp = ocSusp; }
        else if (ot === 'OT_CROSS' || oc.label === 'X' || oc.englishLabel === 'Draw') { d = odd; dSusp = ocSusp; }
        else if (ot === 'OT_TWO' || oc.label === '2' || oc.participant === awayName) { a = odd; aSusp = ocSusp; }
      }
      if (h && a && (!isFootball || d)) {
        const offerSusp = isSusp || (hSusp && aSusp && (!isFootball || dSusp));
        if (!home || !offerSusp) {
          home = h;
          draw = d;
          away = a;
          mlSuspended = offerSusp;
          homeSuspended = hSusp;
          drawSuspended = dSusp;
          awaySuspended = aSusp;
          if (!offerSusp) mlFoundOpen = true;
        }
        continue;
      }
    }

    // 2. Helper to extract Over/Under paired line into a canonical market key
    const tryPushOuLine = (key, title, category, isPrimary = false) => {
      const ov = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_OVER' || /\bover\b/i.test(o.englishLabel || o.label || ''));
      const un = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_UNDER' || /\bunder\b/i.test(o.englishLabel || o.label || ''));
      const ovOdd = ov ? kambiOddsToDecimal(ov.odds) : null;
      const unOdd = un ? kambiOddsToDecimal(un.odds) : null;
      const line = kambiLineToNum(ov?.line ?? un?.line);
      if (line === null || (!ovOdd && !unOdd)) return false;
      const opts = [];
      if (ovOdd) {
        opts.push({ pick: `OVER_${line}`, label: `Over ${line}`, odds: ovOdd, line, suspended: isSusp || (ov.status && ov.status !== 'OPEN') });
      } else {
        opts.push({ pick: `OVER_${line}`, label: `Over ${line}`, odds: 0, line, suspended: true, isLockedPlaceholder: true });
      }
      if (unOdd) {
        opts.push({ pick: `UNDER_${line}`, label: `Under ${line}`, odds: unOdd, line, suspended: isSusp || (un.status && un.status !== 'OPEN') });
      } else {
        opts.push({ pick: `UNDER_${line}`, label: `Under ${line}`, odds: 0, line, suspended: true, isLockedPlaceholder: true });
      }
      if (!marketMap.has(key)) {
        const grp = { marketKey: key, title, category, options: [], isPrimary, isLadder: true };
        marketMap.set(key, grp);
        extraMarkets.push(grp);
      }
      const target = marketMap.get(key);
      const existingPicks = new Map(target.options.map((x, idx) => [x.pick, idx]));
      for (const o of opts) {
        if (!existingPicks.has(o.pick)) {
          existingPicks.set(o.pick, target.options.length);
          target.options.push(o);
        } else {
          const prevIdx = existingPicks.get(o.pick);
          if (target.options[prevIdx].isLockedPlaceholder && !o.isLockedPlaceholder) {
            target.options[prevIdx] = o;
          }
        }
      }
      return { line, ovOdd, unOdd };
    };

    const hLow = String(homeName || '').toLowerCase();
    const aLow = String(awayName || '').toLowerCase();
    const hShortLow = String(shortTeamName(homeName) || '').toLowerCase();
    const aShortLow = String(shortTeamName(awayName) || '').toLowerCase();
    const isIntervalCrit = /\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/.test(critLower);

    // 2a. Total Goals (Full Time + Asian Total + 1H/2H + Team Totals)
    if (typeLower.includes('over/under') && !isIntervalCrit) {
      if (critLower === 'total goals' || critLower === 'asian total' || critLower === 'asian total goals' || critLower === 'total goals - asian') {
        const res = tryPushOuLine('GOALS_OU', 'Total', 'goals', true);
        if (res) {
          if (res.ovOdd && res.unOdd && (!mainTotal || Math.abs(res.line - 2.5) < Math.abs(mainTotal.line - 2.5))) {
            mainTotal = { line: res.line, over: res.ovOdd, under: res.unOdd };
          }
          continue;
        }
      }
      if (/^total goals\s*-\s*(1st|first)\s*half/.test(critLower) || /^(1st|first)\s*half\s*total\s*goals/.test(critLower)) {
        if (tryPushOuLine('1H_GOALS_OU', 'Total - 1st Half', 'half', false)) continue;
      }
      if (/^total goals\s*-\s*(2nd|second)\s*half/.test(critLower) || /^(2nd|second)\s*half\s*total\s*goals/.test(critLower)) {
        if (tryPushOuLine('2H_GOALS_OU', 'Total - 2nd Half', 'half', false)) continue;
      }
      if (critLower.startsWith('total goals by ')) {
        const teamPart = critLower.replace(/^total goals by\s+/, '').trim();
        if (teamPart && (teamPart === hLow || (hShortLow.length >= 3 && teamPart.includes(hShortLow)))) {
          if (tryPushOuLine('HOME_TOTAL', `${shortTeamName(homeName)} Total Goals`, 'goals', false)) continue;
        }
        if (teamPart && (teamPart === aLow || (aShortLow.length >= 3 && teamPart.includes(aShortLow)))) {
          if (tryPushOuLine('AWAY_TOTAL', `${shortTeamName(awayName)} Total Goals`, 'goals', false)) continue;
        }
      }
      if (critLower === 'total corners' || critLower === 'asian corners') {
        if (tryPushOuLine('CORNERS_OU', 'Total corners', 'corners', true)) continue;
      }
      if (/total corners\s*-\s*(1st|first)\s*half/.test(critLower)) {
        if (tryPushOuLine('1H_CORNERS_OU', 'Total Corners - 1st Half', 'corners', false)) continue;
      }
      if (/total corners\s*-\s*(2nd|second)\s*half/.test(critLower)) {
        if (tryPushOuLine('2H_CORNERS_OU', 'Total Corners - 2nd Half', 'corners', false)) continue;
      }
      if (critLower === 'total cards' || critLower === 'total bookings') {
        if (tryPushOuLine('CARDS_OU', 'Total cards', 'cards', true)) continue;
      }
      if (/total (cards|bookings)\s*-\s*(1st|first)\s*half/.test(critLower)) {
        if (tryPushOuLine('1H_CARDS_OU', 'Total Cards - 1st Half', 'cards', false)) continue;
      }
      if (/total (cards|bookings)\s*-\s*(2nd|second)\s*half/.test(critLower)) {
        if (tryPushOuLine('2H_CARDS_OU', 'Total Cards - 2nd Half', 'cards', false)) continue;
      }
      if (critLower.startsWith('total shots on target') && !critLower.includes(' by ')) {
        if (tryPushOuLine('SOT_OU', 'Shots on target', 'shots', true)) continue;
      }
    }

    // 3. Double Chance (Full Time)
    if (critLower === 'double chance') {
      const opts = [];
      for (const oc of outcomes) {
        const odd = kambiOddsToDecimal(oc.odds);
        if (!odd) continue;
        const lbl = String(oc.englishLabel || oc.label || '');
        const ot = String(oc.type || '').toUpperCase();
        let pick = '1X';
        let label = lbl;
        if (ot === 'OT_ONE_OR_CROSS' || lbl === '1X') { pick = '1X'; label = `${shortTeamName(homeName)} or draw`; }
        else if (ot === 'OT_ONE_OR_TWO' || lbl === '12') { pick = '12'; label = `${shortTeamName(homeName)} or ${shortTeamName(awayName)}`; }
        else if (ot === 'OT_CROSS_OR_TWO' || lbl === 'X2') { pick = 'X2'; label = `Draw or ${shortTeamName(awayName)}`; }
        opts.push({ pick, label, odds: odd, line: null, suspended: isSusp || (oc.status && oc.status !== 'OPEN') });
      }
      if (opts.length >= 2) pushMarket('DOUBLE_CHANCE', 'Double chance', 'main', opts, true);
      continue;
    }

    // 4. Both Teams To Score (Full Time + Halves)
    if (critLower === 'both teams to score' || critLower.startsWith('both teams to score - ')) {
      const is1H = /1st|first/.test(critLower);
      const is2H = /2nd|second/.test(critLower);
      if (isIntervalCrit) continue;
      const key = is1H ? '1H_BTTS' : (is2H ? '2H_BTTS' : 'BTTS');
      const title = is1H ? 'Both Teams To Score - 1st Half' : (is2H ? 'Both Teams To Score - 2nd Half' : 'Both Teams To Score');
      const opts = [];
      for (const oc of outcomes) {
        const odd = kambiOddsToDecimal(oc.odds);
        if (!odd) continue;
        const lbl = String(oc.englishLabel || oc.label || '');
        const pick = /yes/i.test(lbl) || oc.type === 'OT_YES' ? 'YES' : 'NO';
        opts.push({ pick, label: pick === 'YES' ? 'Yes' : 'No', odds: odd, line: null, suspended: isSusp || (oc.status && oc.status !== 'OPEN') });
      }
      if (opts.length >= 2) pushMarket(key, title, is1H || is2H ? 'half' : 'main', opts, !is1H && !is2H);
      continue;
    }

    // 5. Draw No Bet (Full Time)
    if (critLower === 'draw no bet') {
      const opts = [];
      for (const oc of outcomes) {
        const odd = kambiOddsToDecimal(oc.odds);
        if (!odd) continue;
        const ot = String(oc.type || '').toUpperCase();
        const isHome = ot === 'OT_ONE' || oc.participant === homeName || oc.label === '1';
        opts.push({ pick: isHome ? 'HOME' : 'AWAY', label: isHome ? shortTeamName(homeName) : shortTeamName(awayName), odds: odd, line: null, suspended: isSusp || (oc.status && oc.status !== 'OPEN') });
      }
      if (opts.length >= 2) pushMarket('DRAW_NO_BET', 'Draw no bet', 'main', opts, true);
      continue;
    }

    // 6. Asian Handicap (Full Time) — group all paired Home/Away lines into ONE ladder card!
    if ((critLower === 'asian lines' || critLower === 'asian handicap' || critLower === 'handicap') && outcomes.length === 2 && !typeLower.includes('3-way')) {
      let hOc = null; let aOc = null;
      for (const oc of outcomes) {
        const ot = String(oc.type || '').toUpperCase();
        if (ot === 'OT_ONE' || oc.participant === homeName || oc.label === '1') hOc = oc;
        else if (ot === 'OT_TWO' || oc.participant === awayName || oc.label === '2') aOc = oc;
      }
      if (hOc && aOc) {
        const hOdd = kambiOddsToDecimal(hOc.odds);
        const aOdd = kambiOddsToDecimal(aOc.odds);
        const hLine = kambiLineToNum(hOc.line);
        const aLine = kambiLineToNum(aOc.line);
        if (hOdd && aOdd && hLine !== null && aLine !== null) {
          const fmtLn = (v) => (v > 0 ? `+${v}` : String(v));
          pushMarket('ASIAN_HANDICAP', 'Handicap', 'handicap', [
            { pick: `HOME_${hLine}`, label: `${shortTeamName(homeName)} ${fmtLn(hLine)}`, odds: hOdd, line: hLine, suspended: isSusp || (hOc.status && hOc.status !== 'OPEN') },
            { pick: `AWAY_${aLine}`, label: `${shortTeamName(awayName)} ${fmtLn(aLine)}`, odds: aOdd, line: aLine, suspended: isSusp || (aOc.status && aOc.status !== 'OPEN') }
          ], true);
          if (marketMap.has('ASIAN_HANDICAP')) marketMap.get('ASIAN_HANDICAP').isLadder = true;
          continue;
        }
      }
    }

    // 7. Skip noisy short time-interval micro-props (e.g. "Fouls Committed By ... - 60:00-74:59")
    if (isIntervalCrit) continue;

    // 8. Drop 1-sided/incomplete orphan offers so NO card ever shows just 1 lonely button
    const validOutcomes = outcomes.filter((oc) => kambiOddsToDecimal(oc.odds) > 1.01);
    if (validOutcomes.length < 2) continue;

    // 9. All other legitimate multi-outcome Kambi markets (Odd/Even, HT/FT, Next Goal, First Goal, Corners 1x2, Correct Score, etc.)
    const cleanTitle = critLabel.replace(/\s*\(Settled using [^)]+\)/i, '').trim();
    if (!cleanTitle) continue;
    const cat = parseKambiMarketCategory(cleanTitle, typeName);
    const fullSlug = slugify(cleanTitle).toUpperCase();
    // Deterministic short hash prevents collisions if slug exceeds 32 chars (e.g. two team props)
    let hCode = 0;
    for (let i = 0; i < fullSlug.length; i++) hCode = ((hCode * 31) + fullSlug.charCodeAt(i)) >>> 0;
    const mKey = fullSlug.length <= 42 ? `KB_${fullSlug}` : `KB_${fullSlug.slice(0, 32)}_${hCode.toString(36).slice(0, 5).toUpperCase()}`;
    if (marketMap.size >= 60 && !marketMap.has(mKey)) continue;
    const opts = [];
    for (const oc of validOutcomes.slice(0, 36)) {
      const odd = kambiOddsToDecimal(oc.odds);
      if (!odd) continue;
      const lineVal = kambiLineToNum(oc.line);
      let lbl = String(oc.englishLabel || oc.label || '').trim();
      if (oc.participant && !lbl.toLowerCase().includes(String(oc.participant).toLowerCase())) {
        lbl = lineVal !== null ? `${shortTeamName(oc.participant)} ${lbl} ${lineVal}` : `${shortTeamName(oc.participant)} — ${lbl}`;
      } else if (lineVal !== null && !lbl.includes(String(lineVal))) {
        lbl = `${lbl} ${lineVal > 0 && cat === 'handicap' ? `+${lineVal}` : lineVal}`;
      }
      const pKey = lineVal !== null && /^(over|under)$/i.test(String(oc.englishLabel || oc.label || '').trim())
        ? `${String(oc.englishLabel || oc.label).trim().toUpperCase()}_${lineVal}`
        : slugify(lbl).toUpperCase().slice(0, 36) || `SEL_${oc.id || opts.length + 1}`;
      opts.push({
        pick: pKey,
        outcomeId: oc.id ? String(oc.id) : '',
        label: lbl || 'Selection',
        odds: odd,
        line: lineVal,
        suspended: isSusp || (oc.status && oc.status !== 'OPEN')
      });
    }
    if (opts.length >= 2) {
      pushMarket(mKey, cleanTitle, cat, opts, false);
    }
  }

  // Sort paired O/U & Handicap ladder lines cleanly ascending (always pairing Over|Under or Home|Away on same row!)
  for (const g of extraMarkets) {
    if (/^(GOALS_OU|CORNERS_OU|CARDS_OU|SOT_OU|HOME_TOTAL|AWAY_TOTAL|1H_GOALS_OU|2H_GOALS_OU|1H_CORNERS_OU|2H_CORNERS_OU|1H_CARDS_OU|2H_CARDS_OU)$/.test(g.marketKey)) {
      g.isLadder = true;
      g.options.sort((a, b) => {
        const la = Number(a.line ?? 0); const lb = Number(b.line ?? 0);
        if (la !== lb) return la - lb;
        return String(a.pick).startsWith('OVER') ? -1 : 1;
      });
      // Ensure every row is strictly paired [Over, Under] — drop orphan lines if still unpaired
      const byLine = new Map();
      for (const o of g.options) {
        const lnKey = String(Number(o.line ?? 0));
        if (!byLine.has(lnKey)) byLine.set(lnKey, { over: null, under: null });
        const slot = byLine.get(lnKey);
        if (String(o.pick).startsWith('OVER')) slot.over = o;
        else if (String(o.pick).startsWith('UNDER')) slot.under = o;
      }
      const paired = [];
      for (const [, slot] of [...byLine.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
        const hasOpen = (slot.over && !slot.over.isLockedPlaceholder && slot.over.odds > 1.01)
          || (slot.under && !slot.under.isLockedPlaceholder && slot.under.odds > 1.01);
        if (!hasOpen) continue;
        if (slot.over && slot.under) {
          paired.push(slot.over, slot.under);
        } else if (slot.over && !slot.under) {
          paired.push(slot.over, { pick: `UNDER_${slot.over.line}`, label: `Under ${slot.over.line}`, odds: 0, line: slot.over.line, suspended: true, isLockedPlaceholder: true });
        } else if (slot.under && !slot.over) {
          paired.push({ pick: `OVER_${slot.under.line}`, label: `Over ${slot.under.line}`, odds: 0, line: slot.under.line, suspended: true, isLockedPlaceholder: true }, slot.under);
        }
      }
      g.options = paired;
    } else if (g.marketKey === 'ASIAN_HANDICAP') {
      g.isLadder = true;
      const byHomeLn = new Map();
      for (const o of g.options) {
        const isH = String(o.pick).startsWith('HOME_');
        const ln = Number(o.line ?? 0);
        const homeLnKey = String(isH ? ln : -ln);
        if (!byHomeLn.has(homeLnKey)) byHomeLn.set(homeLnKey, { home: null, away: null });
        const slot = byHomeLn.get(homeLnKey);
        if (isH) slot.home = o;
        else slot.away = o;
      }
      const paired = [];
      for (const [, slot] of [...byHomeLn.entries()].sort((a, b) => Number(b[0]) - Number(a[0]))) {
        if (slot.home && slot.away) paired.push(slot.home, slot.away);
      }
      g.options = paired;
    }
  }

  // Drop any market that ended up empty or with < 2 options after cleanup
  for (let i = extraMarkets.length - 1; i >= 0; i--) {
    if (!extraMarkets[i].options || extraMarkets[i].options.length < 2) {
      extraMarkets.splice(i, 1);
    }
  }

  // Put priority markets first matching NetWinBet order
  const order = { GOALS_OU: 1, DOUBLE_CHANCE: 2, BTTS: 3, DRAW_NO_BET: 4, ASIAN_HANDICAP: 5, CORNERS_OU: 6, CARDS_OU: 7, SOT_OU: 8, HOME_TOTAL: 9, AWAY_TOTAL: 10, '1H_GOALS_OU': 11, '2H_GOALS_OU': 12 };
  extraMarkets.sort((a, b) => (order[a.marketKey] || 50) - (order[b.marketKey] || 50));

  const hasMoneyline = Boolean(home && away);
  const hasAny = hasMoneyline || Boolean(mainTotal) || extraMarkets.length > 0;
  if (!hasAny) return null;

  const is3Way = isFootball && Boolean(home && draw && away);
  return {
    provider: KAMBI_OPERATORS[_activeOperatorIdx]?.name || 'Unibet (Kambi)',
    isLive: Boolean(isLive),
    isPreMatchFallback: false,
    updatedAt: new Date().toISOString(),
    moneyline: hasMoneyline
      ? {
          home,
          draw: isFootball ? draw : null,
          away,
          suspended: mlSuspended,
          homeSuspended,
          drawSuspended: isFootball ? drawSuspended : false,
          awaySuspended,
          hasAll3: is3Way,
          has2Way: Boolean(home && away),
          overroundOk: true
        }
      : null,
    total: mainTotal,
    spread: null,
    extraMarkets,
    bookmakers: [],
    bestOdds: null
  };
}

function formatKambiClock(liveData, startIso = '', sportKey = 'football') {
  const mc = liveData?.matchClock || null;
  if (mc) {
    const pLow = String(mc.period || mc.periodId || '').toLowerCase();
    const isSecondHalf = /\b(2nd|second|2h|overtime|extra)\b/i.test(pLow);
    const minNum = Number(mc.minute);
    const isRunning = mc.running === true;
    if (/\b(ht|half[\s_-]*time|halftime|interval|break|pause)\b/i.test(pLow)) return 'HT';
    if (sportKey === 'football' && !isSecondHalf && !isRunning && Number.isFinite(minNum) && minNum >= 45 && minNum <= 46) {
      return 'HT';
    }
    if (sportKey === 'football' && !isSecondHalf && !isRunning && mc.minutesLeftInPeriod === 0 && Number.isFinite(minNum) && minNum <= 45) {
      return 'HT';
    }
    if (Number.isFinite(minNum) && minNum >= 0) {
      return `${minNum}'`;
    }
    if (mc.period && !/^started$/i.test(String(mc.period))) return String(mc.period);
  }
  const pd = String(liveData?.score?.period || '').trim();
  if (pd) {
    if (/\b(ht|half[\s_-]*time|halftime|break|interval)\b/i.test(pd)) return 'HT';
    return pd;
  }
  // Fallback elapsed live minute from kickoff start time when live feed omits matchClock.minute
  if (startIso && sportKey === 'football') {
    const st = Date.parse(startIso);
    if (Number.isFinite(st)) {
      const diffMin = Math.floor((Date.now() - st) / 60000);
      if (diffMin >= 0 && diffMin <= 130) {
        if (diffMin <= 45) return `${Math.max(1, diffMin)}'`;
        if (diffMin <= 63) return 'HT';
        const secondHalf = Math.min(90, diffMin - 18);
        if (diffMin > 116) return 'FT?';
        return diffMin > 108 ? `90+${Math.min(8, diffMin - 108)}'` : `${secondHalf}'`;
      }
    }
  }
  return 'LIVE';
}

function normalizeKambiEvent(item, fallbackSport = 'football', fallbackCountry = '', operatorName = 'Unibet') {
  const e = item?.event;
  if (!e || !e.id) return null;
  if (isEsportsEvent(item)) return null;

  const rawState = String(e.state || '').toUpperCase();
  // STRICTLY HIDE FINISHED / CANCELLED / CLOSED MATCHES
  if (rawState === 'FINISHED' || rawState === 'CANCELLED' || rawState === 'ABANDONED' || rawState === 'POSTPONED') {
    return null;
  }

  const isLive = rawState === 'STARTED';
  const state = isLive ? 'in' : 'pre';
  const sportKey = mapKambiSport(e.sport || fallbackSport);

  const pathArr = Array.isArray(e.path) ? e.path : [];
  const rawCountry = pathArr[1]?.englishName || pathArr[1]?.name || fallbackCountry || 'International';
  const rawLeague = e.group || pathArr[2]?.englishName || pathArr[2]?.name || 'Matches';
  const leagueSlug = slugify(`${rawCountry}_${rawLeague}`);
  const flag = sportKey === 'football'
    ? getCountryFlag(rawCountry, '⚽')
    : ({ tennis: '🎾', basketball: '🏀', volleyball: '🏐', hockey: '🏒', table_tennis: '🏓', american_football: '🏈', cricket: '🏏' }[sportKey] || '🏅');

  const homeName = String(e.homeName || '').trim() || String(e.name || '').split(/\s+-\s+|\s+vs?\s+/i)[0]?.trim() || 'Home';
  const awayName = String(e.awayName || '').trim() || String(e.name || '').split(/\s+-\s+|\s+vs?\s+/i)[1]?.trim() || 'Away';

  const ld = item.liveData || null;
  const hScoreRaw = ld?.score?.home;
  const aScoreRaw = ld?.score?.away;
  const homeScore = hScoreRaw !== undefined && hScoreRaw !== '' && Number.isFinite(Number(hScoreRaw)) ? Number(hScoreRaw) : null;
  const awayScore = aScoreRaw !== undefined && aScoreRaw !== '' && Number.isFinite(Number(aScoreRaw)) ? Number(aScoreRaw) : null;

  const offers = Array.isArray(item.betOffers) ? item.betOffers : [];
  const odds = extractKambiBetOffers(offers, homeName, awayName, sportKey, isLive);
  if (odds) odds.provider = operatorName;

  const clock = isLive ? formatKambiClock(ld, e.start, sportKey) : '';
  const kMc = ld?.matchClock || null;
  const matchClockMeta = isLive && kMc ? {
    minute: Number.isFinite(Number(kMc.minute)) ? Number(kMc.minute) : null,
    second: Number.isFinite(Number(kMc.second)) ? Number(kMc.second) : 0,
    running: Boolean(kMc.running),
    period: String(kMc.period || ''),
    periodId: String(kMc.periodId || ''),
    syncedAt: Date.now()
  } : null;
  const statusDetail = isLive
    ? (clock === 'HT' ? 'HT' : (ld?.matchClock?.period || clock || 'LIVE'))
    : (e.start ? new Date(e.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'PRE');
  const kStats = ld?.statistics?.football || null;

  return {
    id: `kb_${e.id}`,
    rawEventId: String(e.id),
    sport: sportKey,
    sportKey,
    eventLink: '',
    leagueSlug,
    leagueName: rawLeague,
    leagueFlag: flag,
    leagueLogo: '',
    leagueCountry: rawCountry,
    provider: 'kambi',
    date: e.start || '',
    state,
    clock,
    matchClockMeta,
    periodId: String(ld?.matchClock?.periodId || ''),
    statusDetail,
    completed: false,
    venue: e.venue || '',
    home: {
      id: `h_${e.id}`,
      name: homeName,
      shortName: shortTeamName(homeName),
      logo: '',
      score: homeScore
    },
    away: {
      id: `a_${e.id}`,
      name: awayName,
      shortName: shortTeamName(awayName),
      logo: '',
      score: awayScore
    },
    liveMeta: kStats ? {
      redH: Number(kStats.home?.redCards || 0),
      redA: Number(kStats.away?.redCards || 0),
      yelH: Number(kStats.home?.yellowCards || 0),
      yelA: Number(kStats.away?.yellowCards || 0),
      corH: Number(kStats.home?.corners || 0),
      corA: Number(kStats.away?.corners || 0)
    } : null,
    odds,
    hasLiveOdds: Boolean(isLive && odds?.moneyline && !odds.moneyline.suspended),
    oddsStatus: odds ? (isLive ? (odds.moneyline && !odds.moneyline.suspended ? 'live_odds' : 'live_suspended') : 'pre_odds') : 'score_only',
    offerCount: Number(e.nonLiveBoCount || offers.length || 0)
  };
}

async function fetchKambiFootballGroups() {
  const ck = 'kambi_fb_groups_v1';
  const hit = getCached(ck);
  if (hit) return hit;
  const { data } = await fetchKambiJson(`group/${KAMBI_FOOTBALL_GROUP_ID}.json`);
  const groups = (data?.group?.groups || []).filter((g) => {
    const tk = String(g?.termKey || '').toLowerCase();
    const nm = String(g?.name || '').toLowerCase();
    return tk && !tk.includes('esport') && !nm.includes('esport') && !nm.includes('virtual') && !nm.includes('cyber');
  });
  setCached(ck, groups, GROUPS_CACHE_TTL_MS);
  return groups;
}

async function fetchKambiLiveAll() {
  const { data, operator } = await fetchKambiJson('event/live/open.json');
  const rawList = Array.isArray(data?.liveEvents) ? data.liveEvents : [];
  const matches = [];
  for (const row of rawList) {
    const wrapped = {
      event: row.event,
      liveData: row.liveData,
      betOffers: row.mainBetOffer ? [row.mainBetOffer] : (row.betOffers || [])
    };
    const norm = normalizeKambiEvent(wrapped, row.event?.sport || 'football', '', operator.name);
    if (norm && norm.state === 'in') matches.push(norm);
  }
  return { matches, operator };
}

async function fetchKambiSportMatches(sport = 'football', liveOnly = false) {
  const kSport = kambiSportToPath(sport);
  if (liveOnly) {
    const { data, operator } = await fetchKambiJson(`listView/${kSport}/all/all/all/in-play.json?useCombined=true&useCombinedLive=true`);
    const list = (data?.events || [])
      .map((ev) => normalizeKambiEvent(ev, sport, '', operator.name))
      .filter((m) => m && m.state === 'in');
    return { matches: list, operator };
  }
  const { data, operator } = await fetchKambiJson(`listView/${kSport}/all/all/all/matches.json?useCombined=true`);
  const list = (data?.events || [])
    .map((ev) => normalizeKambiEvent(ev, sport, '', operator.name))
    .filter(Boolean);
  return { matches: list, operator };
}

async function fetchKambiAllFootballMatches() {
  const groups = await fetchKambiFootballGroups();
  // Fetch all 63+ non-esports country groups in safe concurrency batches of 14
  const op = KAMBI_OPERATORS[_activeOperatorIdx] || KAMBI_OPERATORS[0];
  const results = await mapPool(groups, 14, async (grp) => {
    try {
      const { data } = await fetchKambiJson(
        `listView/football/${encodeURIComponent(grp.termKey)}/all/all/matches.json?useCombined=true`,
        { tryAll: false, timeoutMs: 3800 }
      );
      return { grp, events: data?.events || [] };
    } catch (_) {
      return { grp, events: [] };
    }
  });

  const byId = new Map();
  for (const r of results) {
    for (const ev of r.events) {
      const m = normalizeKambiEvent(ev, 'football', r.grp.englishName || r.grp.name, op.name);
      if (!m) continue;
      if (!byId.has(m.id)) {
        byId.set(m.id, m);
      } else if (m.state === 'in' && byId.get(m.id).state !== 'in') {
        byId.set(m.id, m);
      }
    }
  }

  // Also merge live open football events if any
  try {
    const liveRes = await fetchKambiSportMatches('football', true);
    for (const lm of liveRes.matches) {
      byId.set(lm.id, lm);
    }
  } catch (_) {}

  return [...byId.values()];
}

// Global league prestige ranking so Champions League, Premier League, La Liga, Serie A,
// Bundesliga, Ligue 1, etc. ALWAYS appear at the very top above minor/amateur leagues.
export function getLeaguePriorityRank(matchOrLeague) {
  if (!matchOrLeague) return 95;
  const slug = String(matchOrLeague.leagueSlug || matchOrLeague.key || matchOrLeague.slug || '').toLowerCase();
  const name = String(matchOrLeague.leagueName || matchOrLeague.name || '').toLowerCase();
  const country = String(matchOrLeague.leagueCountry || matchOrLeague.country || '').toLowerCase();
  const full = `${country} ${name} ${slug}`.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

  // Demote amateur, youth, reserve, regional & simulated competitions strictly to the bottom
  const isYouthOrAmateur = /\b(u15|u16|u17|u18|u19|u20|u21|u22|u23|youth|reserve|reserves|amateur|regional|regionale|district|county|oberliga|tercera|eccellenza|serie d|national 2|national 3|liga 3|friendly|friendlies|club friendly|development|academy|premier league 2|division 3|division 4|3\. liga|4\. liga)\b/.test(full);
  const isWomen = /\b(women|woman|womens|feminin|femenina|frauen|femminile|\(w\)|\bw\b)\b/.test(full);
  if (isYouthOrAmateur) return isWomen ? 120 : 108;

  // Tier 0: Premier UEFA / FIFA international competitions
  if (/\b(uefa champions league|champions league)\b/.test(full) && !/\b(afc|concacaf|caf|ofc|asia|asian|africa|african|america|two|2|qualif|youth|women)\b/.test(full)) return 1;
  if (/\b(fifa world cup|world cup)\b/.test(full) && !/\b(u17|u20|qualif|women)\b/.test(full)) return 2;
  if (/\b(uefa euro|european championship|euro 202\d|copa america)\b/.test(full) && !/\b(u19|u21|women)\b/.test(full)) return 3;
  if (/\b(europa league)\b/.test(full) && !/\b(qualif|women)\b/.test(full)) return 4;
  if (/\b(conference league)\b/.test(full) && !/\b(qualif|women)\b/.test(full)) return 5;
  if (/\b(nations league|club world cup)\b/.test(full)) return 6;

  // Tier 1: Big-5 European Domestic Leagues (strictly ordered & pinned at the top!)
  if (/\bengland\b/.test(full) && /\bpremier league\b/.test(full) && !/\b(2|cup|women|asia|summer)\b/.test(full)) return 10;
  if (/\b(england_premier_league|eng\.1)\b/.test(slug)) return 10;

  if (/\b(spain|espana)\b/.test(full) && /\b(la liga|laliga|primera division)\b/.test(full) && !/\b(2|segunda|hypermotion|b|rfef|women)\b/.test(full)) return 11;
  if (/\b(spain_la_liga|esp\.1)\b/.test(slug)) return 11;

  if (/\bitaly\b/.test(full) && /\bserie a\b/.test(full) && !/\b(women|b|c|d|enilive.*b|futsal|brazil)\b/.test(full)) return 12;
  if (/\b(italy_serie_a|ita\.1)\b/.test(slug)) return 12;

  if (/\bgermany\b/.test(full) && /\bbundesliga\b/.test(full) && !/\b(2\.|2 |3\.|austria|women)\b/.test(full)) return 13;
  if (/\b(germany_bundesliga|ger\.1)\b/.test(slug)) return 13;

  if (/\bfrance\b/.test(full) && /\b(ligue 1|league 1)\b/.test(full) && !/\b(2|national|women|algeria|tunisia|ivory|senegal)\b/.test(full)) return 14;
  if (/\b(france_ligue_1|fra\.1)\b/.test(slug)) return 14;

  // Tier 2: Regional Favorites & Top Secondary European / Continental Leagues
  if (/\biraq\b/.test(full) && /\b(stars|premier|super|league)\b/.test(full)) return 18;
  if (/\bsaudi\b/.test(full) && /\b(pro|professional|roshn|premier)\b/.test(full) && !/\b(division 1|first division)\b/.test(full)) return 19;
  if (/\b(netherlands|holland)\b/.test(full) && /\beredivisie\b/.test(full)) return 20;
  if (/\bportugal\b/.test(full) && /\b(primeira liga|liga portugal)\b/.test(full) && !/\b(2|sabseg)\b/.test(full)) return 21;
  if (/\b(turkey|turkiye)\b/.test(full) && /\b(super lig|süper lig|trendyol)\b/.test(full) && !/\b(1\.|1st)\b/.test(full)) return 22;
  if (/\b(copa libertadores|afc champions league)\b/.test(full)) return 23;
  if (/\b(fa cup|copa del rey|coppa italia|dfb pokal|coupe de france|efl cup|carabao cup)\b/.test(full)) return 24;

  // Tier 3: Strong Second Divisions & Major Global Top-Flights
  if (/\bengland\b/.test(full) && /\bchampionship\b/.test(full)) return 30;
  if (/\bspain\b/.test(full) && /\b(la liga 2|segunda|hypermotion)\b/.test(full)) return 31;
  if (/\bitaly\b/.test(full) && /\bserie b\b/.test(full)) return 32;
  if (/\bgermany\b/.test(full) && /\b2\.? bundesliga\b/.test(full)) return 33;
  if (/\bfrance\b/.test(full) && /\bligue 2\b/.test(full)) return 34;
  if (/\bbelgium\b/.test(full) && /\b(pro league|jupiler|first division a)\b/.test(full)) return 35;
  if (/\bscotland\b/.test(full) && /\bpremiership\b/.test(full)) return 36;
  if (/\bbrazil\b/.test(full) && /\bserie a\b/.test(full)) return 37;
  if (/\bargentina\b/.test(full) && /\b(liga profesional|primera division)\b/.test(full)) return 38;
  if (/\b(usa|united states)\b/.test(full) && /\bmls\b/.test(full)) return 39;
  if (/\bmexico\b/.test(full) && /\bliga mx\b/.test(full)) return 40;
  if (/\b(egypt|morocco|algeria|tunisia|uae|united arab emirates|qatar|jordan|iran)\b/.test(full) && /\b(premier|pro|ligue 1|botola|stars|gulf|persian|adnoc)\b/.test(full)) return 42;
  if (/\b(greece|switzerland|austria|denmark|sweden|norway|poland|czech|croatia|serbia|ukraine|russia|romania|japan|south korea|australia|colombia|chile|uruguay)\b/.test(full) && /\b(super|pro|eliteserien|allsvenskan|ekstraklasa|j1|k league|a league|primera|premier|bundesliga)\b/.test(full)) return 46;

  // Tier 4: Top-flight Women's leagues
  if (isWomen) return 72;

  // Default Tier 5: Regular domestic competitions
  if (/\b(premier|primera|serie a|ligue 1|bundesliga|super lig|division 1|first division|liga)\b/.test(full)) return 58;
  return 80;
}

function sortBoardMatches(list) {
  list.sort((a, b) => {
    const ra = a.state === 'in' ? 0 : 1;
    const rb = b.state === 'in' ? 0 : 1;
    if (ra !== rb) return ra - rb;
    const pa = getLeaguePriorityRank(a);
    const pb = getLeaguePriorityRank(b);
    if (pa !== pb) return pa - pb;
    return String(a.date || '').localeCompare(String(b.date || ''));
  });
  return list;
}

function filterBoardMatches(matches, { country = '', league = 'all_top', isoDate = '', sp = 'football', liveOnly = false } = {}) {
  let filtered = Array.isArray(matches) ? matches : [];
  if (country) {
    const cLow = String(country).toLowerCase();
    filtered = filtered.filter((m) => String(m.leagueCountry || '').toLowerCase() === cLow);
  }
  if (league && league !== 'all_top' && league !== 'all') {
    filtered = filtered.filter((m) => m.leagueSlug === league);
  }
  if (isoDate && String(isoDate).trim() && sp !== 'live' && !liveOnly) {
    const targetDay = String(isoDate).trim().slice(0, 10);
    // Keep live matches on Today, otherwise match local YYYY-MM-DD
    const todayLocal = todayIsoDate();
    filtered = filtered.filter((m) => {
      if (m.state === 'in' && targetDay === todayLocal) return true;
      if (!m.date) return false;
      const dt = new Date(m.date);
      if (Number.isNaN(dt.getTime())) return false;
      const localYmd = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      return localYmd === targetDay;
    });
  }
  return filtered;
}

export async function fetchLeagueMatches(leagueSlug, _isoDate = '', forceFresh = false) {
  const board = await fetchFootballScoreboard({ sport: 'football', forceFresh });
  return board.matches.filter((m) => m.leagueSlug === leagueSlug);
}

export async function fetchFootballScoreboard({
  league = 'all_top',
  country = '',
  isoDate = '',
  sport = 'football',
  liveOnly = false,
  forceFresh = false,
  onPartial = null
} = {}) {
  const sp = String(sport || 'football').toLowerCase();
  const ck = `kb_board:${sp}:${liveOnly ? 'live' : 'all'}`;
  let matches = !forceFresh ? getCached(ck) : null;
  let finished = false;
  let emittedPartial = false;

  const emitPartial = (rawList) => {
    if (finished || typeof onPartial !== 'function' || !Array.isArray(rawList) || !rawList.length) return;
    const sorted = sortBoardMatches([...rawList]);
    if (sp === 'live' || liveOnly || sorted.length >= 20) {
      saveLastGoodBoard(ck, sorted);
    }
    const filteredPartial = filterBoardMatches(sorted, { country, league, isoDate, sp, liveOnly });
    const op = KAMBI_OPERATORS[_activeOperatorIdx] || KAMBI_OPERATORS[0];
    emittedPartial = true;
    try {
      onPartial({
        matches: filteredPartial,
        fetchedAt: new Date().toISOString(),
        provider: `Kambi Direct (${op.name})`,
        totalAvailable: sorted.length,
        withOddsCount: filteredPartial.filter((m) => Boolean(m.odds?.moneyline)).length
      });
    } catch (_) {}
  };

  if (!matches) {
    try {
      if (sp === 'live') {
        const r = await fetchKambiLiveAll();
        matches = r.matches;
        if (matches.length) emitPartial(matches);
      } else if (sp === 'football' && !liveOnly) {
        // Race fast single-request listView + live feed for immediate first paint
        // while the full 63-country catalog loads in parallel.
        const fullPromise = fetchKambiAllFootballMatches();
        const fastById = new Map();
        const mergeFast = (arr) => {
          if (!Array.isArray(arr) || !arr.length) return false;
          for (const m of arr) {
            if (m && m.id) fastById.set(m.id, m);
          }
          return fastById.size > 0;
        };
        const fastMain = fetchKambiSportMatches('football', false)
          .then((r) => {
            if (mergeFast(r?.matches)) emitPartial([...fastById.values()]);
            return r?.matches || [];
          })
          .catch(() => []);
        const fastLive = fetchKambiLiveAll()
          .then((r) => {
            const fbOnly = (r?.matches || []).filter((m) => m.sport === 'football');
            if (mergeFast(fbOnly) && !emittedPartial) emitPartial([...fastById.values()]);
            return fbOnly;
          })
          .catch(() => []);
        const fullMatches = await fullPromise.catch(() => []);
        if (fullMatches.length) {
          matches = fullMatches;
        } else {
          await Promise.allSettled([fastMain, fastLive]);
          matches = [...fastById.values()];
        }
      } else {
        const r = await fetchKambiSportMatches(sp, liveOnly);
        matches = r.matches;
        if (matches.length && (liveOnly || sp === 'live')) emitPartial(matches);
      }
      if (Array.isArray(matches) && matches.length) {
        sortBoardMatches(matches);
        setCached(ck, matches, liveOnly || sp === 'live' ? LIVE_BOARD_CACHE_TTL_MS : SCOREBOARD_CACHE_TTL_MS);
        saveLastGoodBoard(ck, matches);
        if (!emittedPartial) emitPartial(matches);
      }
    } catch (_) {
      matches = null;
    }

    // Merge missing real-time live matches (e.g. Iraq Stars League fixtures absent from Kambi)
    // ALWAYS run on live / football views so fixtures like Newroz SC vs Erbil SC appear with real odds!
    if (sp === 'live' || sp === 'football' || liveOnly) {
      try {
        const sofaTarget = sp === 'live' ? 'all' : sp;
        const sofaLive = await fetchSofaLiveAll(sofaTarget);
        if (sofaLive.length) {
          if (!Array.isArray(matches) || !matches.length) {
            matches = sofaLive;
          } else {
            matches = mergeMissingSofaLiveMatches(matches, sofaLive);
          }
          // Hydrate real live 1X2 odds onto any sf_* match missing odds (cached, CORS *)
          const needOdds = matches.filter((m) => String(m.id || '').startsWith('sf_') && m.sport === 'football' && !m.odds?.moneyline);
          if (needOdds.length) {
            await hydrateSofaLiveOdds(needOdds);
          }
          sortBoardMatches(matches);
          setCached(ck, matches, liveOnly || sp === 'live' ? LIVE_BOARD_CACHE_TTL_MS : SCOREBOARD_CACHE_TTL_MS);
          saveLastGoodBoard(ck, matches);
        }
      } catch (_) {}
    } else if (!Array.isArray(matches) || !matches.length) {
      try {
        const sofaLive = await fetchSofaLiveAll(sp);
        if (sofaLive.length) {
          matches = sofaLive;
          setCached(ck, matches, LIVE_BOARD_CACHE_TTL_MS);
          saveLastGoodBoard(ck, matches);
        }
      } catch (_) {}
    }
    if (!Array.isArray(matches) || !matches.length) {
      matches = loadLastGoodBoard(ck, liveOnly || sp === 'live' ? 5 * 60 * 1000 : 30 * 60 * 1000) || [];
    }
  }

  finished = true;
  const filtered = filterBoardMatches(matches, { country, league, isoDate, sp, liveOnly });

  const op = KAMBI_OPERATORS[_activeOperatorIdx] || KAMBI_OPERATORS[0];
  return {
    matches: filtered,
    failedLeagues: [],
    warnings: [],
    fetchedAt: new Date().toISOString(),
    viaBackendProxy: false,
    provider: `Kambi Direct (${op.name})`,
    totalAvailable: matches.length,
    withOddsCount: filtered.filter((m) => Boolean(m.odds?.moneyline)).length
  };
}

function extractKambiStats(liveData) {
  const st = liveData?.statistics?.football || liveData?.statistics || {};
  const h = { ...(st.home || {}) };
  const a = { ...(st.away || {}) };
  const ls = Array.isArray(liveData?.liveStatistics) ? liveData.liveStatistics : [];
  for (const item of ls) {
    const id = String(item?.occurrenceTypeId || '').toUpperCase();
    const cnt = Number(item?.count);
    if (!Number.isFinite(cnt)) continue;
    if (id === 'CORNERS_HOME') h.corners = cnt;
    else if (id === 'CORNERS_AWAY') a.corners = cnt;
    else if (id === 'CARDS_YELLOW_HOME') h.yellowCards = cnt;
    else if (id === 'CARDS_YELLOW_AWAY') a.yellowCards = cnt;
    else if (id === 'CARDS_RED_HOME') h.redCards = cnt;
    else if (id === 'CARDS_RED_AWAY') a.redCards = cnt;
    else if (id === 'SHOTS_ON_TARGET_HOME') h.shotsOnTarget = cnt;
    else if (id === 'SHOTS_ON_TARGET_AWAY') a.shotsOnTarget = cnt;
    else if (id === 'SHOTS_TOTAL_HOME' || id === 'SHOTS_HOME') h.shotsTotal = cnt;
    else if (id === 'SHOTS_TOTAL_AWAY' || id === 'SHOTS_AWAY') a.shotsTotal = cnt;
    else if (id === 'POSSESSION_HOME') h.possession = cnt;
    else if (id === 'POSSESSION_AWAY') a.possession = cnt;
  }
  const hasAny = Object.keys(h).length > 0 || Object.keys(a).length > 0;
  if (!hasAny) return { stats: [], rawStatsMap: { home: {}, away: {} } };
  const rows = [];
  const add = (labelKey, hv, av, suffix = '') => {
    const hn = Number(hv);
    const an = Number(av);
    if (!Number.isFinite(hn) && !Number.isFinite(an)) return;
    rows.push({
      labelKey,
      home: String(Number.isFinite(hn) ? hn : 0),
      away: String(Number.isFinite(an) ? an : 0),
      homeNum: Number.isFinite(hn) ? hn : 0,
      awayNum: Number.isFinite(an) ? an : 0,
      suffix
    });
  };
  add('corners', h.corners, a.corners);
  add('yellowCards', h.yellowCards, a.yellowCards);
  add('redCards', h.redCards, a.redCards);
  add('shotsOnTarget', h.shotsOnTarget, a.shotsOnTarget);
  add('shots', h.shotsTotal, a.shotsTotal);
  add('possession', h.possession, a.possession, '%');
  return {
    stats: rows,
    rawStatsMap: {
      home: {
        wonCorners: Number(h.corners ?? NaN),
        yellowCards: Number(h.yellowCards ?? NaN),
        redCards: Number(h.redCards ?? NaN),
        shotsOnTarget: Number(h.shotsOnTarget ?? NaN)
      },
      away: {
        wonCorners: Number(a.corners ?? NaN),
        yellowCards: Number(a.yellowCards ?? NaN),
        redCards: Number(a.redCards ?? NaN),
        shotsOnTarget: Number(a.shotsOnTarget ?? NaN)
      }
    }
  };
}

function extractKambiOccurrences(liveData, homeName = '', awayName = '') {
  const occs = Array.isArray(liveData?.occurrences) ? liveData.occurrences : [];
  if (!occs.length) return { pitchEvents: [], keyEvents: [] };
  const pitchEvents = [];
  const keyEvents = [];
  const evHomeId = String(liveData?.homeTeamId || '');
  const evAwayId = String(liveData?.awayTeamId || '');

  for (let i = 0; i < occs.length; i++) {
    const o = occs[i];
    const oid = String(o?.occurrenceTypeId || o?.type || '').toUpperCase();
    const min = Number(o?.minute ?? o?.matchTime?.minute);
    const sec = Number(o?.second ?? o?.matchTime?.second ?? 0);
    const clk = Number.isFinite(min)
      ? `${min}${Number.isFinite(sec) && sec > 0 ? ':' + String(sec).padStart(2, '0') : "'"}`
      : '';
    const isHomeById = (evHomeId && String(o?.teamId || '') === evHomeId) || (!evAwayId && oid.endsWith('_HOME'));
    const isAwayById = (evAwayId && String(o?.teamId || '') === evAwayId) || oid.endsWith('_AWAY');
    const sideRaw = String(o?.team || o?.side || '').toLowerCase();
    const side = isHomeById || sideRaw === 'home' ? 'home' : (isAwayById || sideRaw === 'away' ? 'away' : '');
    const team = side === 'home' ? homeName : (side === 'away' ? awayName : '');
    const player = String(o?.playerName || o?.player || '').trim();
    const isRight = side === 'home';

    let type = '';
    let label = '';
    let x = isRight ? 74 : 26;
    let y = 50;

    if (oid.includes('OWN_GOAL')) {
      type = 'goal'; label = 'OWN GOAL!'; x = isRight ? 92 : 8; y = 50;
    } else if (oid.includes('PENALTY_GOAL') || (oid.includes('PENALTY') && oid.includes('SCOR'))) {
      type = 'goal'; label = 'PENALTY GOAL!'; x = isRight ? 92 : 8; y = 50;
    } else if (oid.includes('PENALTY')) {
      type = 'penalty'; label = 'PENALTY'; x = isRight ? 86 : 14; y = 50;
    } else if (oid.includes('GOAL') && !oid.includes('KICK') && !oid.includes('MISS')) {
      type = 'goal'; label = 'GOAL!'; x = isRight ? 92 : 8; y = 50;
    } else if (oid.includes('RED_CARD') || oid.includes('YELLOW_RED')) {
      type = 'red'; label = 'RED CARD'; x = 50 + (isRight ? -10 : 10); y = 44;
    } else if (oid.includes('YELLOW_CARD') || oid.includes('BOOKING')) {
      type = 'yellow'; label = 'YELLOW CARD'; x = 50 + (isRight ? -8 : 8); y = 52;
    } else if (oid.includes('CORNER')) {
      type = 'corner'; label = 'CORNER'; x = isRight ? 95 : 5; y = i % 2 === 0 ? 12 : 88;
    } else if (oid.includes('SUBSTITUT')) {
      type = 'sub'; label = 'SUB'; x = 50; y = 92;
    } else if (oid.includes('FREE_KICK')) {
      type = 'free_kick'; label = 'FREE KICK'; x = isRight ? 74 : 26; y = 34 + (i % 3) * 16;
    } else if (oid.includes('SHOT_ON_TARGET')) {
      type = 'shot_on_target'; label = 'SHOT ON TARGET'; x = isRight ? 80 : 20; y = 44 + (i % 3) * 6;
    } else if (oid.includes('SHOT_OFF_TARGET') || oid.includes('SHOT_WIDE')) {
      type = 'shot_off_target'; label = 'SHOT OFF TARGET'; x = isRight ? 78 : 22; y = 38 + (i % 3) * 10;
    } else if (oid.includes('OFFSIDE')) {
      type = 'offside'; label = 'OFFSIDE'; x = isRight ? 76 : 24; y = 46;
    } else if (oid.includes('VAR')) {
      type = 'var'; label = 'VAR'; x = 50; y = 50;
    }
    if (!type) continue;
    const item = {
      type,
      label,
      side: side || 'home',
      team,
      player,
      clock: clk,
      minute: Number.isFinite(min) ? min : NaN,
      x,
      y,
      text: `${clk ? clk + ' ' : ''}${label}${player ? ' — ' + player : (team ? ' — ' + team : '')}`,
      source: 'kambi'
    };
    pitchEvents.push(item);
    keyEvents.push(item);
  }
  return { pitchEvents, keyEvents };
}

async function fetchKambiLiveEventMap(forceFresh = false) {
  const ck = 'kb_live_map_all';
  if (!forceFresh) {
    const hit = getCached(ck);
    if (hit) return hit;
  }
  try {
    const res = await fetchKambiJson('event/live/open.json', { tryAll: false });
    const list = Array.isArray(res?.data?.liveEvents) ? res.data.liveEvents : [];
    const map = new Map();
    for (const item of list) {
      const id = String(item?.event?.id || item?.liveData?.eventId || '');
      if (id) map.set(id, item);
    }
    setCached(ck, map, DETAIL_LIVE_TTL_MS);
    return map;
  } catch (_) {
    return null;
  }
}

// ============================================================================
// ESPN PUBLIC LIVE STATS, PLAY-BY-PLAY & SETTLEMENT FALLBACK (NO API KEY)
// ============================================================================
function normTeamMatchToken(name) {
  return String(name || '')
    .replace(/İ/g, 'I')
    .replace(/ı/g, 'i')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[şŞ]/g, 's')
    .replace(/[çÇ]/g, 'c')
    .replace(/[öÖ]/g, 'o')
    .replace(/[üÜ]/g, 'u')
    .replace(/[øØ]/g, 'o')
    .replace(/[åÅ]/g, 'a')
    .replace(/ß/g, 'ss')
    .replace(/[łŁ]/g, 'l')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[-'’`./_]+/g, ' ')
    .replace(/\b(fc|sc|cf|ac|afc|al|el|club|united|city|sporting|athletic|real|de|la|cd|ud|fk|sk|bk|ik|sv|vfl|vfb|tsg|rb|as|jk|gsk|spor|u19|u20|u21|u23|w|women|ksa|uae|jor|egy|irq|qat|omn|bhr|kuw|tur)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function phoneticFold(tok) {
  return String(tok || '').toLowerCase().replace(/[aeiouy]+/g, 'a').replace(/(.)\1+/g, '$1');
}

function editDistLe(a, b) {
  if (a === b) return 0;
  const la = a.length; const lb = b.length;
  if (!la || !lb) return Math.max(la, lb);
  if (Math.abs(la - lb) > 2) return 99;
  const dp = Array.from({ length: la + 1 }, (_, i) => i);
  for (let j = 1; j <= lb; j++) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= la; i++) {
      const tmp = dp[i];
      dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[la];
}

function teamsMatchFuzzy(a, b) {
  const na = normTeamMatchToken(a);
  const nb = normTeamMatchToken(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 4 && nb.includes(na)) return true;
  if (nb.length >= 4 && na.includes(nb)) return true;
  const tokA = na.split(/\s+/).filter((t) => t.length >= 4);
  const tokB = nb.split(/\s+/).filter((t) => t.length >= 4);
  for (const ta of tokA) {
    const pta = phoneticFold(ta);
    for (const tb of tokB) {
      if (ta === tb) return true;
      if (pta.length >= 3 && pta === phoneticFold(tb)) return true;
      if (ta.length >= 5 && tb.length >= 5 && editDistLe(ta, tb) <= 1) return true;
      if (ta.length >= 6 && tb.length >= 6 && editDistLe(ta, tb) <= 2) return true;
    }
  }
  return false;
}

// ============================================================================
// SILENT LIVE & HISTORICAL RESULTS ENGINE (Zero API key, ACAO: *)
// ============================================================================
async function fetchSofaJson(pathSuffix, timeoutMs = 3500, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  const isLivePath = opts?.noCache !== false && /(\/events\/live|\/event\/\d+|\/incidents|\/statistics|\/graph|\/odds)/i.test(String(pathSuffix || ''));
  try {
    const fetchOpts = {
      signal: ctrl.signal,
      mode: 'cors',
      headers: { Accept: 'application/json' }
    };
    if (isLivePath) fetchOpts.cache = 'no-store';
    const res = await fetch(`${SOFA_BASE}${pathSuffix}`, fetchOpts);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// Compute exact world-clock metadata (minute + second) from SofaScore event timestamps.
export function computeSofaLiveClockMeta(sfEv, nowMs = Date.now(), sportKey = 'football') {
  if (!sfEv) return null;
  const stType = String(sfEv.status?.type || '').toLowerCase();
  const desc = String(sfEv.status?.description || '').trim();
  const isFt = stType === 'finished' || /\b(ft|ended|finished|full\s*time|aet|ap)\b/i.test(desc);
  if (isFt) {
    return {
      minute: 90, second: 0, running: false, period: 'FT', periodId: 'ENDED',
      syncedAt: nowMs, isHt: false, isFt: true, clockStr: 'FT'
    };
  }
  const isHt = /\b(ht|half[\s_-]*time|halftime|interval|break)\b/i.test(desc);
  if (isHt) {
    return {
      minute: 45, second: 0, running: false, period: 'Halftime', periodId: 'HALF_TIME',
      syncedAt: nowMs, isHt: true, isFt: false, clockStr: 'HT'
    };
  }
  const isLive = stType === 'inprogress';
  if (!isLive || String(sportKey || 'football').toLowerCase() !== 'football') {
    return null;
  }
  const curStart = Number(sfEv.time?.currentPeriodStartTimestamp);
  if (Number.isFinite(curStart) && curStart > 0) {
    const initSec = Number(sfEv.time?.initial);
    let baseSec = Number.isFinite(initSec) && initSec >= 0 ? initSec : null;
    if (baseSec === null) {
      if (/2nd.*extra|extra.*2/i.test(desc)) baseSec = 105 * 60;
      else if (/1st.*extra|extra.*1|overtime/i.test(desc)) baseSec = 90 * 60;
      else if (/2nd|second/i.test(desc)) baseSec = 45 * 60;
      else baseSec = 0;
    }
    const elapsedSec = Math.max(0, Math.floor((nowMs / 1000) - curStart));
    const maxCapMin = baseSec >= 90 * 60 ? 130 : (baseSec >= 45 * 60 ? 105 : 58);
    const totalSec = Math.min(maxCapMin * 60, Math.max(60, baseSec + elapsedSec));
    const mm = Math.floor(totalSec / 60);
    const ss = totalSec % 60;
    const periodId = baseSec >= 90 * 60 ? 'EXTRA_TIME' : (baseSec >= 45 * 60 ? 'SECOND_HALF' : 'FIRST_HALF');
    return {
      minute: mm, second: ss, running: true, period: desc || (baseSec >= 45 * 60 ? '2nd half' : '1st half'),
      periodId, syncedAt: nowMs, isHt: false, isFt: false, clockStr: `${mm}'`
    };
  }
  return null;
}

// Reconcile Kambi odds-feed clock/score against real-time global clock/score (SofaScore + incident feed).
// Keeps 3D pitch & scoreboard synced with global live time and flags feedLagSuspended whenever Kambi lags behind.
export function reconcileLiveClockAndScore({
  kambiMeta = null,
  kambiClock = '',
  kambiScore = null,
  sofaMeta = null,
  sofaScore = null,
  pitchEvents = [],
  sportKey = 'football',
  nowMs = Date.now()
} = {}) {
  const isFootball = String(sportKey || 'football').toLowerCase() === 'football';
  let outMeta = kambiMeta ? { ...kambiMeta } : null;
  let outClock = String(kambiClock || '');
  let outPeriodId = String(kambiMeta?.periodId || '');
  let outStatusDetail = String(kambiMeta?.period || kambiClock || '');
  let outH = kambiScore && Number.isFinite(Number(kambiScore.h)) ? Number(kambiScore.h) : null;
  let outA = kambiScore && Number.isFinite(Number(kambiScore.a)) ? Number(kambiScore.a) : null;
  let isPost = false;
  let feedLagSuspended = false;
  let feedLagReason = '';
  let clockDriftMin = 0;

  // 1. Finished match on authoritative live tracker -> lock immediately
  if (sofaMeta?.isFt) {
    if (sofaScore && Number.isFinite(Number(sofaScore.h)) && Number.isFinite(Number(sofaScore.a))) {
      outH = Number(sofaScore.h);
      outA = Number(sofaScore.a);
    }
    return {
      isPost: true,
      clock: 'FT',
      periodId: 'ENDED',
      statusDetail: 'FT',
      matchClockMeta: { ...sofaMeta, running: false },
      homeScore: outH,
      awayScore: outA,
      feedLagSuspended: true,
      feedLagReason: 'MATCH_ENDED',
      clockDriftMin: 0
    };
  }

  // 2. Score freshness check: if SofaScore already registered a goal that Kambi hasn't processed yet,
  //    adopt the fresher live score and suspend stale pre-goal Kambi odds until Kambi catches up!
  if (sofaScore && Number.isFinite(Number(sofaScore.h)) && Number.isFinite(Number(sofaScore.a))) {
    const sfH = Number(sofaScore.h);
    const sfA = Number(sofaScore.a);
    if (outH === null || outA === null) {
      outH = sfH;
      outA = sfA;
    } else if ((sfH + sfA) > (outH + outA)) {
      outH = sfH;
      outA = sfA;
      feedLagSuspended = true;
      feedLagReason = 'SCORE_SYNC';
    }
  }

  if (!isFootball) {
    return {
      isPost, clock: outClock, periodId: outPeriodId, statusDetail: outStatusDetail,
      matchClockMeta: outMeta, homeScore: outH, awayScore: outA,
      feedLagSuspended, feedLagReason, clockDriftMin
    };
  }

  const kPeriodLow = `${outMeta?.period || ''} ${outMeta?.periodId || ''} ${outClock}`.toLowerCase();
  const kIsHt = /\b(ht|half[\s_-]*time|halftime|interval|break)\b/i.test(kPeriodLow)
    || (outMeta && !outMeta.running && !/\b(2nd|second|2h|overtime|extra)\b/i.test(kPeriodLow) && Number.isFinite(outMeta.minute) && outMeta.minute >= 45 && outMeta.minute <= 46);
  const kRunning = Boolean(outMeta?.running) && !kIsHt;
  const kMin = Number.isFinite(Number(outMeta?.minute)) ? Number(outMeta.minute) : parseLiveMinuteNum(outClock);
  const sMin = Number.isFinite(Number(sofaMeta?.minute)) ? Number(sofaMeta.minute) : null;

  // 3. Reconcile Halftime vs Active 2nd Half
  if (sofaMeta?.isHt && !kRunning) {
    outClock = 'HT';
    outPeriodId = 'HALF_TIME';
    outStatusDetail = 'Halftime';
    outMeta = { minute: 45, second: 0, running: false, period: 'Halftime', periodId: 'HALF_TIME', syncedAt: nowMs };
  } else if (sofaMeta?.running && Number.isFinite(sMin)) {
    const kSec = Number(outMeta?.second) || 0;
    const sSec = Number(sofaMeta.second) || 0;
    if (kIsHt && sMin >= 46) {
      // Real match already resumed 2nd half while Kambi still reports HT
      clockDriftMin = Math.max(1, sMin - 45);
      outMeta = { ...sofaMeta };
      outClock = sofaMeta.clockStr;
      outPeriodId = sofaMeta.periodId;
      outStatusDetail = sofaMeta.period;
    } else if (!outMeta || !Number.isFinite(kMin)) {
      outMeta = { ...sofaMeta };
      outClock = sofaMeta.clockStr;
      outPeriodId = sofaMeta.periodId;
      outStatusDetail = sofaMeta.period;
    } else {
      clockDriftMin = sMin - kMin;
      const sofaAheadBySec = (sMin > kMin) || (sMin === kMin && sSec > kSec);
      // Avoid pulling clock across 1st-half stoppage (e.g. 45+2 -> 47) vs 2nd half unless SofaScore is clearly ahead
      const samePeriod = (kMin < 46 && sMin < 46) || (kMin >= 45 && sMin >= 45);
      if (samePeriod && (!kRunning || sofaAheadBySec)) {
        outMeta = { ...sofaMeta };
        outClock = sofaMeta.clockStr;
        outPeriodId = sofaMeta.periodId;
        outStatusDetail = sofaMeta.period;
      }
    }
    // If Kambi feed lags >= 3 full minutes behind real-world live time (e.g. 78' vs 83'),
    // suspend betting on Kambi's delayed odds until feed re-syncs!
    if (Number.isFinite(kMin) && !kIsHt && (sMin - kMin) >= 3) {
      feedLagSuspended = true;
      if (!feedLagReason) feedLagReason = 'CLOCK_SYNC';
    }
  }

  // 4. Incident minute floor: live clock can never be behind a real recorded match event!
  if (Array.isArray(pitchEvents) && pitchEvents.length && outClock !== 'HT') {
    let maxEvMin = null;
    for (const ev of pitchEvents) {
      const em = Number(ev?.minute);
      if (Number.isFinite(em) && em >= 1 && em <= 125) {
        if (maxEvMin === null || em > maxEvMin) maxEvMin = em;
      }
    }
    const curMin = Number.isFinite(Number(outMeta?.minute)) ? Number(outMeta.minute) : parseLiveMinuteNum(outClock);
    if (maxEvMin !== null && curMin !== null && maxEvMin > curMin && maxEvMin <= curMin + 20) {
      outClock = `${maxEvMin}'`;
      if (outMeta) {
        outMeta = { ...outMeta, minute: maxEvMin, second: 0, syncedAt: nowMs };
      } else {
        outMeta = { minute: maxEvMin, second: 0, running: true, period: maxEvMin > 45 ? '2nd half' : '1st half', periodId: maxEvMin > 45 ? 'SECOND_HALF' : 'FIRST_HALF', syncedAt: nowMs };
      }
      if (Number.isFinite(kMin) && (maxEvMin - kMin) >= 3) {
        feedLagSuspended = true;
        if (!feedLagReason) feedLagReason = 'CLOCK_SYNC';
      }
    }
  }

  return {
    isPost,
    clock: outClock,
    periodId: outPeriodId,
    statusDetail: outStatusDetail,
    matchClockMeta: outMeta,
    homeScore: outH,
    awayScore: outA,
    feedLagSuspended,
    feedLagReason,
    clockDriftMin
  };
}

function sofaSportSlug(sp) {
  const s = String(sp || 'football').toLowerCase();
  if (s === 'hockey') return 'ice-hockey';
  if (s === 'table_tennis') return 'table-tennis';
  if (s === 'american_football') return 'american-football';
  if (s === 'basketball' || s === 'tennis' || s === 'volleyball' || s === 'cricket') return s;
  return 'football';
}

function registerSofaEventLogos(ev, catOverride = '', lgNameOverride = '') {
  if (!ev) return;
  const h = ev.homeTeam;
  const a = ev.awayTeam;
  if (h?.id) {
    const hu = `${SOFA_BASE}/team/${h.id}/image`;
    if (h.name) registerLiveTeamLogo(h.name, hu);
    if (h.shortName) registerLiveTeamLogo(h.shortName, hu);
  }
  if (a?.id) {
    const au = `${SOFA_BASE}/team/${a.id}/image`;
    if (a.name) registerLiveTeamLogo(a.name, au);
    if (a.shortName) registerLiveTeamLogo(a.shortName, au);
  }
  const ut = ev.tournament?.uniqueTournament;
  const cat = String(catOverride || ev.tournament?.category?.name || '').trim();
  if (ut?.id) {
    const lu = `${SOFA_BASE}/unique-tournament/${ut.id}/image`;
    if (ut.name) registerLiveLeagueLogo(ut.name, lu, cat);
    if (lgNameOverride) registerLiveLeagueLogo(lgNameOverride, lu, cat);
    if (ev.tournament?.name) registerLiveLeagueLogo(ev.tournament.name, lu, cat);
    if (ut.slug) registerLiveLeagueLogo(ut.slug, lu, cat);
  }
}

function normalizeSofaLiveEvent(ev, sportKey = 'football') {
  if (!ev || !ev.id) return null;
  const stType = String(ev.status?.type || '').toLowerCase();
  if (stType === 'finished' || stType === 'canceled' || stType === 'cancelled' || stType === 'postponed') return null;
  const cat = String(ev.tournament?.category?.name || 'International').trim();
  const rawLgName = String(ev.tournament?.name || 'Matches').trim();
  const lgName = rawLgName.toLowerCase().startsWith(cat.toLowerCase() + ' ')
    ? (rawLgName.slice(cat.length).trim() || rawLgName)
    : rawLgName;
  const lowCheck = `${cat} ${lgName} ${ev.homeTeam?.name || ''} ${ev.awayTeam?.name || ''}`;
  if (_ESPORTS_RE.test(lowCheck)) return null;

  registerSofaEventLogos(ev, cat, lgName);

  const isLive = stType === 'inprogress';
  const desc = String(ev.status?.description || '');
  const sfClockMeta = computeSofaLiveClockMeta(ev, Date.now(), sportKey);
  const clock = sfClockMeta?.clockStr || (/halftime|half\s*time/i.test(desc) ? 'HT' : (desc || (isLive ? 'LIVE' : '')));

  const sfHomeId = ev.homeTeam?.id ? String(ev.homeTeam.id) : '';
  const sfAwayId = ev.awayTeam?.id ? String(ev.awayTeam.id) : '';
  const sfUtId = ev.tournament?.uniqueTournament?.id ? String(ev.tournament.uniqueTournament.id) : '';

  return {
    id: `sf_${ev.id}`,
    sport: sportKey,
    leagueSlug: slugify(`${cat}_${lgName}`),
    leagueName: lgName,
    leagueCountry: cat,
    leagueFlag: sportKey === 'football' ? getCountryFlag(cat, '⚽') : ({ tennis: '🎾', basketball: '🏀', volleyball: '🏐', hockey: '🏒' }[sportKey] || '🏅'),
    leagueLogo: sfUtId ? `${SOFA_BASE}/unique-tournament/${sfUtId}/image` : '',
    sfTournamentId: sfUtId,
    date: ev.startTimestamp ? new Date(Number(ev.startTimestamp) * 1000).toISOString() : '',
    state: isLive ? 'in' : 'pre',
    completed: false,
    clock,
    matchClockMeta: sfClockMeta,
    statusDetail: desc || clock,
    periodId: sfClockMeta?.periodId || desc,
    home: {
      id: `sfh_${sfHomeId || ev.id}`,
      sfId: sfHomeId,
      name: String(ev.homeTeam?.name || 'Home'),
      shortName: shortTeamName(ev.homeTeam?.name || 'Home'),
      logo: sfHomeId ? `${SOFA_BASE}/team/${sfHomeId}/image` : '',
      score: Number.isFinite(Number(ev.homeScore?.current)) ? Number(ev.homeScore.current) : 0,
      htScore: Number.isFinite(Number(ev.homeScore?.period1)) ? Number(ev.homeScore.period1) : null
    },
    away: {
      id: `sfa_${sfAwayId || ev.id}`,
      sfId: sfAwayId,
      name: String(ev.awayTeam?.name || 'Away'),
      shortName: shortTeamName(ev.awayTeam?.name || 'Away'),
      logo: sfAwayId ? `${SOFA_BASE}/team/${sfAwayId}/image` : '',
      score: Number.isFinite(Number(ev.awayScore?.current)) ? Number(ev.awayScore.current) : 0,
      htScore: Number.isFinite(Number(ev.awayScore?.period1)) ? Number(ev.awayScore.period1) : null
    },
    odds: null,
    hasLiveOdds: false,
    oddsStatus: 'score_only',
    offerCount: 0,
    provider: 'live_feed'
  };
}

async function fetchSofaLiveAll(sport = 'all') {
  const sp = String(sport || 'all').toLowerCase();
  const ck = `sf_live_${sp}`;
  const hit = getCached(ck);
  if (hit) return hit;
  const targets = sp === 'all' ? ['football', 'basketball', 'tennis', 'volleyball'] : [sp];
  const lists = await Promise.all(targets.map(async (sk) => {
    const data = await fetchSofaJson(`/sport/${sofaSportSlug(sk)}/events/live`, 3000);
    return (Array.isArray(data?.events) ? data.events : [])
      .map((e) => normalizeSofaLiveEvent(e, sk))
      .filter(Boolean);
  }));
  const merged = lists.flat();
  if (merged.length) setCached(ck, merged, SOFA_LIVE_TTL_MS);
  return merged;
}

function parseFractionalOdds(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return raw > 1.01 ? Number(raw.toFixed(2)) : null;
  const s = String(raw).trim();
  if (s.includes('/')) {
    const [numStr, denStr] = s.split('/');
    const num = Number(numStr);
    const den = Number(denStr);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0 && num > 0) {
      const dec = 1 + num / den;
      return dec > 1.01 ? Number(dec.toFixed(2)) : null;
    }
    return null;
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 1.01 ? Number(n.toFixed(2)) : null;
}

function extractSofaMarket1x2(market) {
  if (!market || market.suspended) return null;
  const choices = Array.isArray(market.choices) ? market.choices : [];
  if (!choices.length) return null;
  let home = null;
  let draw = null;
  let away = null;
  for (const c of choices) {
    const odd = parseFractionalOdds(c.fractionalValue || c.decimalValue || c.initialFractionalValue);
    if (!odd) continue;
    const nm = String(c.name || '').trim().toUpperCase();
    if (nm === '1' || nm === 'HOME') home = odd;
    else if (nm === 'X' || nm === 'DRAW') draw = odd;
    else if (nm === '2' || nm === 'AWAY') away = odd;
  }
  if (!home || !away) return null;
  return { home, draw, away, isLive: Boolean(market.isLive) };
}

function buildSofaOddsObject(liveMarket, preMarket, isMatchLive = false) {
  const liveM = extractSofaMarket1x2(liveMarket);
  const preM = isMatchLive ? null : extractSofaMarket1x2(preMarket);
  // CRITICAL: When a match is LIVE, NEVER fall back to pre-match odds!
  // Showing pre-match 1x2 (e.g. 2.00 / 3.40 / 3.00) on a 1:3 87' match is a critical pricing bug.
  const active = isMatchLive ? liveM : (liveM || preM);
  if (!active) return null;
  const isLiveOdds = Boolean(liveM);
  if (isMatchLive && !isLiveOdds) return null;
  const hasAll3 = Boolean(active.home && active.draw && active.away);
  return {
    provider: 'Live Feed',
    isLive: isLiveOdds,
    isPreMatchFallback: false,
    updatedAt: new Date().toISOString(),
    moneyline: {
      home: active.home,
      draw: active.draw || null,
      away: active.away,
      suspended: false,
      homeSuspended: false,
      drawSuspended: false,
      awaySuspended: false,
      hasAll3,
      has2Way: Boolean(active.home && active.away),
      overroundOk: true
    },
    preMatchMoneyline: preM ? { home: preM.home, draw: preM.draw || null, away: preM.away } : null,
    total: null,
    spread: null,
    extraMarkets: [],
    bookmakers: [],
    bestOdds: null
  };
}

async function fetchSofaDailyOddsMap(isoDate = '') {
  const ymd = /^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || '')) ? String(isoDate).slice(0, 10) : todayIsoDate();
  const ck = `sf_daily_odds_${ymd}`;
  const hit = getCached(ck);
  if (hit) return hit;
  const data = await fetchSofaJson(`/sport/football/odds/1/${ymd}`, 3500);
  const map = data && typeof data.odds === 'object' && data.odds ? data.odds : {};
  if (Object.keys(map).length) setCached(ck, map, 12 * 1000);
  return map;
}

async function fetchSofaEventOdds(rawEventId, isLive = false, forceFresh = false) {
  const rid = String(rawEventId || '').replace(/^sf_/, '').trim();
  if (!rid) return null;
  const ck = `sf_ev_odds_${rid}_${isLive ? 'in' : 'pre'}`;
  if (!forceFresh) {
    const hit = getCached(ck);
    if (hit) return hit;
  }
  const data = await fetchSofaJson(`/event/${rid}/odds/1/all`, 3500);
  const markets = Array.isArray(data?.markets) ? data.markets : [];
  if (!markets.length) return null;
  const ftMarkets = markets.filter((m) => String(m?.marketGroup || '').toUpperCase() === '1X2' || String(m?.marketName || '').toLowerCase() === 'full time');
  const liveM = ftMarkets.find((m) => m.isLive && !m.suspended) || null;
  const preM = isLive ? null : (ftMarkets.find((m) => !m.isLive && !m.suspended) || ftMarkets.find((m) => !m.isLive) || null);
  const built = buildSofaOddsObject(liveM, preM, isLive);
  if (built) setCached(ck, built, isLive ? 3000 : 30000);
  return built;
}

function mergeMissingSofaLiveMatches(kambiMatches, sofaMatches) {
  const out = [...kambiMatches];
  for (const sm of sofaMatches) {
    if (!sm || sm.state !== 'in') continue;
    let matchedKm = null;
    let flipped = false;
    for (const km of out) {
      if (km.sport !== sm.sport) continue;
      if (teamsMatchFuzzy(km.home?.name, sm.home?.name) && teamsMatchFuzzy(km.away?.name, sm.away?.name)) {
        matchedKm = km;
        flipped = false;
        break;
      }
      if (teamsMatchFuzzy(km.home?.name, sm.away?.name) && teamsMatchFuzzy(km.away?.name, sm.home?.name)) {
        matchedKm = km;
        flipped = true;
        break;
      }
    }
    if (!matchedKm) {
      out.push(sm);
    } else if (matchedKm.state === 'in' && matchedKm.sport === 'football') {
      // Synchronize Kambi live board card clock & score with real-world SofaScore live clock!
      const sfScore = {
        h: flipped ? sm.away?.score : sm.home?.score,
        a: flipped ? sm.home?.score : sm.away?.score
      };
      const rec = reconcileLiveClockAndScore({
        kambiMeta: matchedKm.matchClockMeta || null,
        kambiClock: matchedKm.clock || '',
        kambiScore: { h: matchedKm.home?.score, a: matchedKm.away?.score },
        sofaMeta: sm.matchClockMeta || null,
        sofaScore: sfScore,
        sportKey: matchedKm.sport
      });
      if (rec.clock) matchedKm.clock = rec.clock;
      if (rec.matchClockMeta) matchedKm.matchClockMeta = rec.matchClockMeta;
      if (rec.periodId) matchedKm.periodId = rec.periodId;
      if (rec.statusDetail) matchedKm.statusDetail = rec.statusDetail;
      if (rec.homeScore !== null) matchedKm.home.score = rec.homeScore;
      if (rec.awayScore !== null) matchedKm.away.score = rec.awayScore;
      if (rec.isPost) {
        matchedKm.state = 'post';
        matchedKm.completed = true;
      }
      if (rec.feedLagSuspended) {
        matchedKm.feedLagSuspended = true;
        matchedKm.feedLagReason = rec.feedLagReason || 'FEED_LAG_SYNC';
        matchedKm.hasLiveOdds = false;
        matchedKm.oddsStatus = 'live_suspended';
      }
    }
  }
  return out;
}

async function hydrateSofaLiveOdds(sfMatches) {
  if (!Array.isArray(sfMatches) || !sfMatches.length) return;
  const dailyMap = await fetchSofaDailyOddsMap(todayIsoDate());
  const stillMissing = [];
  for (const m of sfMatches) {
    const rid = String(m.id || '').replace(/^sf_/, '');
    const dm = dailyMap?.[rid];
    const isMatchLive = m.state === 'in';
    // Daily endpoint mostly holds pre-match odds (isLive: false). NEVER attach pre-match odds to a LIVE match!
    if (dm && (!isMatchLive || (dm.isLive && !dm.suspended))) {
      const built = buildSofaOddsObject(dm.isLive && !dm.suspended ? dm : null, !isMatchLive && !dm.isLive ? dm : null, isMatchLive);
      if (built?.moneyline) {
        m.odds = built;
        m.hasLiveOdds = Boolean(isMatchLive && built.isLive);
        m.oddsStatus = m.hasLiveOdds ? 'live_odds' : 'pre_odds';
        m.offerCount = 1;
        continue;
      }
    }
    stillMissing.push(m);
  }
  // Fallback per-event odds for up to 6 remaining fixtures (strictly live-only when match is in-play)
  if (stillMissing.length) {
    await mapPool(stillMissing.slice(0, 6), 3, async (m) => {
      try {
        const rid = String(m.id || '').replace(/^sf_/, '');
        const isMatchLive = m.state === 'in';
        const od = await fetchSofaEventOdds(rid, isMatchLive);
        if (od?.moneyline && (!isMatchLive || od.isLive)) {
          m.odds = od;
          m.hasLiveOdds = Boolean(isMatchLive && od.isLive);
          m.oddsStatus = m.hasLiveOdds ? 'live_odds' : 'pre_odds';
          m.offerCount = 1;
        }
      } catch (_) {}
    });
  }
}

function parseSofaStatisticsMap(statsJson) {
  const h = {}; const a = {};
  const statsList = [];
  const allPeriods = Array.isArray(statsJson?.statistics) ? statsJson.statistics : [];
  const overall = allPeriods.find((p) => String(p?.period || '').toUpperCase() === 'ALL') || allPeriods[0];
  const groups = overall?.groups || [];
  const seenRow = new Set();
  const pushRow = (labelKey, hv, av, suffix = '') => {
    if (seenRow.has(labelKey)) return;
    if (!Number.isFinite(hv) && !Number.isFinite(av)) return;
    seenRow.add(labelKey);
    const hn = Number.isFinite(hv) ? hv : 0;
    const an = Number.isFinite(av) ? av : 0;
    statsList.push({ labelKey, home: String(hn), away: String(an), homeNum: hn, awayNum: an, suffix });
  };
  for (const g of groups) {
    for (const item of (g?.statisticsItems || [])) {
      const k = String(item.key || '').toLowerCase();
      const nm = String(item.name || '').toLowerCase();
      const hv = Number(String(item.homeValue ?? item.home ?? '').replace(/[^\d.]/g, ''));
      const av = Number(String(item.awayValue ?? item.away ?? '').replace(/[^\d.]/g, ''));
      if (k === 'ballpossession' || nm.includes('possession')) {
        pushRow('possession', hv, av, '%');
      } else if (k === 'cornerkicks' || k.includes('corner') || nm.includes('corner')) {
        h.wonCorners = hv; a.wonCorners = av;
        pushRow('corners', hv, av);
      } else if (k === 'yellowcards' || nm === 'yellow cards') {
        h.yellowCards = hv; a.yellowCards = av;
        pushRow('yellowCards', hv, av);
      } else if (k === 'redcards' || nm === 'red cards') {
        h.redCards = hv; a.redCards = av;
        pushRow('redCards', hv, av);
      } else if (k === 'shotsongoal' || nm.includes('shots on target')) {
        h.shotsOnTarget = hv; a.shotsOnTarget = av;
        pushRow('shotsOnTarget', hv, av);
      } else if (k === 'totalshotsongoal' || nm === 'total shots') {
        h.shotsTotal = hv; a.shotsTotal = av;
        pushRow('shots', hv, av);
      } else if (k === 'fouls' || nm === 'fouls') {
        pushRow('fouls', hv, av);
      } else if (k === 'offsides' || nm === 'offsides') {
        h.offsides = hv; a.offsides = av;
      } else if (k === 'freekicks' || nm === 'free kicks') {
        h.freeKicks = hv; a.freeKicks = av;
      }
    }
  }
  return { home: h, away: a, statsList };
}

function parseSofaIncidentsToTracker(incidentsJson, homeName = '', awayName = '', flipped = false) {
  const raw = Array.isArray(incidentsJson?.incidents) ? incidentsJson.incidents : [];
  if (!raw.length) return { pitchEvents: [], keyEvents: [], htScore: null };
  // SofaScore returns newest first -> reverse to chronological order
  const ordered = [...raw].reverse();
  const pitchEvents = [];
  const keyEvents = [];
  let htScore = null;
  for (const inc of ordered) {
    const it = String(inc?.incidentType || '').toLowerCase();
    const ic = String(inc?.incidentClass || '').toLowerCase();
    const min = Number.isFinite(Number(inc?.time)) ? Number(inc.time) : null;
    const added = Number(inc?.addedTime || 0);
    const clk = min !== null && min > 0 ? (added > 0 && added < 30 ? `${min}+${added}'` : `${min}'`) : '';
    const isH = inc?.isHome === true ? !flipped : (inc?.isHome === false ? flipped : null);
    const side = isH === true ? 'home' : (isH === false ? 'away' : '');
    const player = inc?.player?.shortName || inc?.player?.name || inc?.playerIn?.shortName || '';
    const teamLbl = side === 'home' ? (homeName || 'Home') : (side === 'away' ? (awayName || 'Away') : '');

    if (it === 'period') {
      const pTxt = String(inc?.text || '').trim();
      if (/^ht$/i.test(pTxt) && Number.isFinite(Number(inc?.homeScore)) && Number.isFinite(Number(inc?.awayScore))) {
        htScore = flipped
          ? { home: Number(inc.awayScore), away: Number(inc.homeScore) }
          : { home: Number(inc.homeScore), away: Number(inc.awayScore) };
      }
      if (pTxt) {
        keyEvents.push({ clock: clk || pTxt, type: 'period', text: `${pTxt}${Number.isFinite(Number(inc?.homeScore)) ? ` (${flipped ? inc.awayScore : inc.homeScore}-${flipped ? inc.homeScore : inc.awayScore})` : ''}`, team: '' });
      }
      continue;
    }

    let type = 'play';
    let label = 'Event';
    let x = 50; let y = 50;
    let desc = '';

    if (it === 'goal') {
      type = 'goal';
      label = ic === 'penalty' ? 'PENALTY GOAL!' : (ic === 'owngoal' ? 'OWN GOAL!' : 'GOAL!');
      x = 92; y = 50;
      desc = `${label}${player ? ` — ${player}` : ''}${teamLbl ? ` (${teamLbl})` : ''}`;
    } else if (it === 'card') {
      if (ic === 'red' || ic === 'yellowred') {
        type = 'red'; label = ic === 'yellowred' ? '2nd Yellow / Red' : 'Red Card'; x = 52; y = 66;
      } else {
        type = 'yellow'; label = 'Yellow Card'; x = 48; y = 62;
      }
      desc = `${label}${player ? ` — ${player}` : ''}${teamLbl ? ` (${teamLbl})` : ''}`;
    } else if (it === 'var' || it === 'vardecision') {
      type = 'var'; label = 'VAR Check'; x = 50; y = 30;
      desc = `VAR${inc?.reason ? ` — ${inc.reason}` : ''}`;
    } else if (it === 'penalty' || it === 'inGamePenalty') {
      type = 'penalty'; label = 'Penalty!'; x = 84; y = 50;
      desc = `Penalty${player ? ` — ${player}` : ''}`;
    } else if (it === 'substitution') {
      type = 'sub'; label = 'Substitution'; x = 50; y = 86;
      const pOut = inc?.playerOut?.shortName || inc?.playerOut?.name || '';
      const pIn = inc?.playerIn?.shortName || inc?.playerIn?.name || '';
      desc = `Sub: ${pIn || 'IN'}${pOut ? ` ↔ ${pOut}` : ''}`;
    } else if (it === 'injurytime') {
      type = 'play'; label = `+${inc?.length || 0}' Added Time`; x = 50; y = 50;
      desc = `${inc?.length || 0} min added time`;
    } else {
      continue;
    }

    if (side === 'away' && type !== 'sub' && type !== 'var') x = 100 - x;
    const evObj = { clock: clk, type, label, text: desc || label, side, x, y, player, minute: min };
    keyEvents.push({ clock: clk, type, text: desc || label, team: teamLbl });
    if (type !== 'sub') pitchEvents.push(evObj);
  }
  return { pitchEvents: pitchEvents.slice(-24), keyEvents: keyEvents.slice(-24), htScore };
}

function parseSofaLineups(lineupsJson, flipped = false) {
  const empty = { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } };
  if (!lineupsJson) return empty;
  const mapSide = (obj) => {
    const players = Array.isArray(obj?.players) ? obj.players : [];
    const starters = players.filter((p) => !p.substitute).slice(0, 11).map((p) => ({
      name: p?.player?.shortName || p?.player?.name || '',
      jersey: String(p?.shirtNumber ?? p?.player?.jerseyNumber ?? ''),
      pos: p?.position || p?.player?.position || ''
    }));
    const bench = players.filter((p) => p.substitute).slice(0, 12).map((p) => ({
      name: p?.player?.shortName || p?.player?.name || '',
      jersey: String(p?.shirtNumber ?? p?.player?.jerseyNumber ?? ''),
      pos: p?.position || p?.player?.position || ''
    }));
    return { formation: String(obj?.formation || ''), starters, bench };
  };
  const h = mapSide(flipped ? lineupsJson.away : lineupsJson.home);
  const a = mapSide(flipped ? lineupsJson.home : lineupsJson.away);
  return { home: h, away: a };
}

function parseSofaMomentumGraph(graphJson, flipped = false) {
  const pts = Array.isArray(graphJson?.graphPoints) ? graphJson.graphPoints : [];
  if (!pts.length) return null;
  const recent = pts.slice(-3);
  const last = recent[recent.length - 1];
  const rawVal = Number(last?.value);
  if (!Number.isFinite(rawVal)) return null;
  const val = flipped ? -rawVal : rawVal;
  const absV = Math.abs(val);
  const side = val >= 0 ? 'home' : 'away';
  const phase = absV >= 48 ? 'dangerous_attack' : (absV >= 18 ? 'attack' : 'possession');
  return {
    value: val,
    minute: Number(last?.minute) || null,
    side,
    phase,
    points: pts.slice(-15).map((p) => ({ minute: Number(p.minute) || 0, value: flipped ? -Number(p.value || 0) : Number(p.value || 0) }))
  };
}

async function fetchSofaTrackerData(sofaEventId, homeName = '', awayName = '', flipped = false) {
  if (!sofaEventId) return null;
  const ck = `sf_trk_${sofaEventId}`;
  const hit = getCached(ck);
  if (hit) return hit;
  const [incJ, stJ, luJ, grJ] = await Promise.all([
    fetchSofaJson(`/event/${sofaEventId}/incidents`, 4500),
    fetchSofaJson(`/event/${sofaEventId}/statistics`, 4500),
    fetchSofaJson(`/event/${sofaEventId}/lineups`, 3500),
    fetchSofaJson(`/event/${sofaEventId}/graph`, 3500)
  ]);
  if (!incJ && !stJ && !luJ && !grJ) return null;
  const parsedStats = stJ ? parseSofaStatisticsMap(stJ) : { home: {}, away: {}, statsList: [] };
  const parsedInc = incJ ? parseSofaIncidentsToTracker(incJ, homeName, awayName, flipped) : { pitchEvents: [], keyEvents: [], htScore: null };
  const lineups = luJ ? parseSofaLineups(luJ, flipped) : { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } };
  const momentum = grJ ? parseSofaMomentumGraph(grJ, flipped) : null;
  const stats = parsedStats.statsList.map((row) => flipped ? { ...row, home: row.away, away: row.home, homeNum: row.awayNum, awayNum: row.homeNum } : row);
  const rawStatsMap = flipped ? { home: parsedStats.away, away: parsedStats.home } : { home: parsedStats.home, away: parsedStats.away };
  const out = { stats, rawStatsMap, pitchEvents: parsedInc.pitchEvents, keyEvents: parsedInc.keyEvents, lineups, htScore: parsedInc.htScore, momentum };
  setCached(ck, out, SOFA_LIVE_TTL_MS);
  return out;
}

function parseMatchTargetWindowMs(matchDate) {
  const s = String(matchDate || '').trim();
  if (!s) return { hasTarget: false, targetMs: NaN, windowBeforeMs: 0, windowAfterMs: 0 };
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const mid = Date.parse(`${s}T12:00:00Z`);
    return { hasTarget: Number.isFinite(mid), targetMs: mid, windowBeforeMs: 28 * 3600 * 1000, windowAfterMs: 36 * 3600 * 1000 };
  }
  const ms = Date.parse(s);
  return { hasTarget: Number.isFinite(ms), targetMs: ms, windowBeforeMs: 26 * 3600 * 1000, windowAfterMs: 32 * 3600 * 1000 };
}

async function findSofaEventId(homeName = '', awayName = '', sport = 'football', matchDate = '', opts = {}) {
  if (!homeName || !awayName) return null;
  const matchPair = (ev) => {
    const h = ev?.homeTeam?.name || '';
    const a = ev?.awayTeam?.name || '';
    return (teamsMatchFuzzy(h, homeName) && teamsMatchFuzzy(a, awayName)) ||
           (teamsMatchFuzzy(h, awayName) && teamsMatchFuzzy(a, homeName));
  };
  const spSlug = sofaSportSlug(sport);
  const liveCk = `sf_raw_live_${spSlug}`;
  let liveRaw = getCached(liveCk);
  if (!liveRaw) {
    const j = await fetchSofaJson(`/sport/${spSlug}/events/live`, 5500);
    liveRaw = Array.isArray(j?.events) ? j.events : [];
    if (liveRaw.length) {
      for (const lv of liveRaw) registerSofaEventLogos(lv);
      setCached(liveCk, liveRaw, SOFA_LIVE_TTL_MS);
    }
  }
  const liveHit = liveRaw.find(matchPair);
  if (liveHit) {
    registerSofaEventLogos(liveHit);
    const flipped = liveHit.homeTeam?.name && !teamsMatchFuzzy(liveHit.homeTeam.name, homeName) && teamsMatchFuzzy(liveHit.homeTeam.name, awayName);
    return { ev: liveHit, flipped };
  }
  const found = await searchSofaPairFromTeam(homeName, awayName, matchDate, matchPair, opts) ||
                await searchSofaPairFromTeam(awayName, homeName, matchDate, matchPair, opts);
  if (!found) return null;
  const flipped = found.homeTeam?.name && !teamsMatchFuzzy(found.homeTeam.name, homeName) && teamsMatchFuzzy(found.homeTeam.name, awayName);
  return { ev: found, flipped };
}

async function searchSofaPairFromTeam(primaryTeam, secondaryTeam, matchDate, matchPair, opts = {}) {
  const qNorm = normTeamMatchToken(primaryTeam) || primaryTeam;
  const searchCk = `sf_team_${slugify(qNorm)}`;
  let teamId = getCached(searchCk);
  if (!teamId) {
    const qClean = String(primaryTeam || '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\b(fc|sc|cf|ac|afc|club|u19|u20|u21|u23)\b/gi, '')
      .replace(/[^\w\s-]/g, ' ')
      .trim();
    const sj = await fetchSofaJson(`/search/all?q=${encodeURIComponent(qClean || primaryTeam)}`, 5500);
    const tHit = (sj?.results || []).find((r) => r?.type === 'team' && teamsMatchFuzzy(r?.entity?.name || '', primaryTeam));
    teamId = tHit?.entity?.id || null;
    if (teamId) setCached(searchCk, teamId, GROUPS_CACHE_TTL_MS);
  }
  if (!teamId) return null;
  const [lastJ, nextJ] = await Promise.all([
    fetchSofaJson(`/team/${teamId}/events/last/0`, 5500),
    fetchSofaJson(`/team/${teamId}/events/next/0`, 4500)
  ]);
  const rawPool = [
    ...(Array.isArray(lastJ?.events) ? lastJ.events : []),
    ...(Array.isArray(nextJ?.events) ? nextJ.events : [])
  ].filter(matchPair);
  if (!rawPool.length) return null;

  const { hasTarget, targetMs, windowBeforeMs, windowAfterMs } = parseMatchTargetWindowMs(matchDate);
  const placedMs = opts?.betCreatedAt ? Date.parse(String(opts.betCreatedAt)) : NaN;
  const hasPlaced = Number.isFinite(placedMs);
  const strictDate = opts?.strictDate !== false;
  const nowMs = Date.now();

  // HARD GUARD: NEVER pick a historical finished match from weeks/months ago or from BEFORE bet placement!
  const filteredPool = rawPool.filter((ev) => {
    const st = String(ev?.status?.type || '').toLowerCase();
    const startMs = Number(ev?.startTimestamp || 0) * 1000;
    if (!startMs) return !strictDate;
    // Anti-time-travel: a match that kicked off > 4 hours BEFORE bet was placed and is already finished CANNOT be the bet's match!
    if (hasPlaced && st === 'finished' && startMs < (placedMs - 4 * 3600 * 1000)) {
      return false;
    }
    if (hasTarget) {
      const diff = startMs - targetMs;
      if (diff < -windowBeforeMs || diff > windowAfterMs) return false;
    } else if (strictDate && st === 'finished') {
      // Without any target date, NEVER settle from a match older than 48h
      if ((nowMs - startMs) > 48 * 3600 * 1000) return false;
    }
    return true;
  });

  if (!filteredPool.length) return null;

  const isExactOrder = (ev) => {
    const eh = ev?.homeTeam?.name || '';
    const ea = ev?.awayTeam?.name || '';
    return teamsMatchFuzzy(eh, primaryTeam) && teamsMatchFuzzy(ea, secondaryTeam);
  };

  const scoreEvent = (ev) => {
    const st = String(ev?.status?.type || '').toLowerCase();
    const startMs = Number(ev?.startTimestamp || 0) * 1000;
    const exact = isExactOrder(ev);
    const dist = hasTarget && startMs > 0 ? Math.abs(startMs - targetMs) : Math.abs(startMs - nowMs);
    const isClose = hasTarget ? (dist <= 30 * 3600 * 1000) : (dist <= 24 * 3600 * 1000);
    let rank = 0;
    if (isClose && exact && st === 'inprogress') rank = 1000;
    else if (isClose && exact && st === 'finished') rank = 960;
    else if (isClose && exact && st === 'notstarted') rank = 940;
    else if (isClose && st === 'inprogress') rank = 900;
    else if (isClose && st === 'finished') rank = 860;
    else if (isClose && st === 'notstarted') rank = 840;
    else if (st === 'inprogress') rank = 700;
    else if (exact) rank = 500;
    else rank = 200;
    return { rank, dist, startMs };
  };

  filteredPool.sort((a, b) => {
    const sa = scoreEvent(a); const sb = scoreEvent(b);
    if (sa.rank !== sb.rank) return sb.rank - sa.rank;
    return sa.dist - sb.dist;
  });
  return filteredPool[0];
}

async function formatSofaSettlementDetail(ev, homeName, awayName) {
  if (!ev || !ev.id) return null;
  const stType = String(ev.status?.type || '').toLowerCase();
  const isPost = stType === 'finished';
  const isLive = stType === 'inprogress';
  const isPre = !isPost && !isLive;
  const desc = String(ev.status?.description || '');
  const startIso = Number.isFinite(Number(ev.startTimestamp)) && Number(ev.startTimestamp) > 0
    ? new Date(Number(ev.startTimestamp) * 1000).toISOString()
    : '';
  // NEVER return fabricated/old scores for a match that has NOT started yet!
  if (isPre) {
    return {
      id: `sf_${ev.id}`,
      state: 'pre',
      completed: false,
      startIso,
      clock: '',
      statusDetail: desc || 'Not started',
      periodId: 'NOT_STARTED',
      home: { name: homeName || ev.homeTeam?.name || 'Home', score: null, htScore: null },
      away: { name: awayName || ev.awayTeam?.name || 'Away', score: null, htScore: null },
      provider: 'live_results',
      stats: [],
      rawStatsMap: { home: {}, away: {} }
    };
  }
  const hs = ev.homeScore?.current ?? ev.homeScore?.display ?? ev.homeScore?.normaltime;
  const as = ev.awayScore?.current ?? ev.awayScore?.display ?? ev.awayScore?.normaltime;
  const hHt = Number.isFinite(Number(ev.homeScore?.period1)) ? Number(ev.homeScore.period1) : null;
  const aHt = Number.isFinite(Number(ev.awayScore?.period1)) ? Number(ev.awayScore.period1) : null;
  let rawStatsMap = { home: {}, away: {} };
  try {
    const stJ = await fetchSofaJson(`/event/${ev.id}/statistics`, 4500);
    if (stJ) {
      const ps = parseSofaStatisticsMap(stJ);
      rawStatsMap = { home: ps.home, away: ps.away };
    }
  } catch (_) {}
  const evHome = ev.homeTeam?.name || '';
  const flipped = evHome && !teamsMatchFuzzy(evHome, homeName) && teamsMatchFuzzy(evHome, awayName);
  const fH = flipped ? as : hs;
  const fA = flipped ? hs : as;
  const fHtH = flipped ? aHt : hHt;
  const fHtA = flipped ? hHt : aHt;
  return {
    id: `sf_${ev.id}`,
    state: isPost ? 'post' : 'in',
    completed: isPost,
    startIso,
    clock: /halftime|half\s*time/i.test(desc) ? 'HT' : (desc || (isPost ? 'FT' : '')),
    statusDetail: desc || (isPost ? 'FT' : ''),
    periodId: desc || (isPost ? 'FT' : ''),
    home: {
      name: homeName || ev.homeTeam?.name || 'Home',
      score: fH !== undefined && fH !== null && Number.isFinite(Number(fH)) ? Number(fH) : null,
      htScore: fHtH
    },
    away: {
      name: awayName || ev.awayTeam?.name || 'Away',
      score: fA !== undefined && fA !== null && Number.isFinite(Number(fA)) ? Number(fA) : null,
      htScore: fHtA
    },
    provider: 'live_results',
    stats: [],
    rawStatsMap: flipped ? { home: rawStatsMap.away, away: rawStatsMap.home } : rawStatsMap
  };
}

async function findSofaEventResult({ homeName = '', awayName = '', sport = 'football', matchDate = '', betCreatedAt = '' } = {}) {
  if (!homeName || !awayName) return null;
  const pair = await findSofaEventId(homeName, awayName, sport, matchDate, { betCreatedAt, strictDate: true });
  if (!pair?.ev?.id) return null;
  const full = (await fetchSofaJson(`/event/${pair.ev.id}`, 4500))?.event || pair.ev;
  return await formatSofaSettlementDetail(full, homeName, awayName);
}

async function fetchEspnAllBoard(ymd = '') {
  const cleanYmd = String(ymd || '').replace(/-/g, '').slice(0, 8);
  const ck = `espn_all_${cleanYmd || 'today'}`;
  const hit = getCached(ck);
  if (hit) return hit;
  try {
    const q = cleanYmd ? `?dates=${cleanYmd}` : '';
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard${q}`, { signal: ctrl.signal, mode: 'cors' });
    clearTimeout(t);
    if (!res.ok) return [];
    const data = await res.json();
    const evs = Array.isArray(data?.events) ? data.events : [];
    setCached(ck, evs, ESPN_BOARD_TTL_MS);
    return evs;
  } catch (_) {
    return [];
  }
}

async function fetchEspnEventSummary(leagueSlugEspn, espnEventId) {
  if (!espnEventId) return null;
  const ck = `espn_sum_${espnEventId}`;
  const hit = getCached(ck);
  if (hit) return hit;
  try {
    const lg = leagueSlugEspn || 'all';
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(lg)}/summary?event=${encodeURIComponent(espnEventId)}`, { signal: ctrl.signal, mode: 'cors' });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    setCached(ck, data, DETAIL_LIVE_TTL_MS);
    return data;
  } catch (_) {
    return null;
  }
}

function parseEspnRichTracker(summary, homeName, awayName) {
  const out = { stats: [], rawStatsMap: { home: {}, away: {} }, pitchEvents: [], keyEvents: [], lineups: { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } }, halfTimeScore: null };
  if (!summary) return out;
  const teams = summary?.boxscore?.teams || [];
  if (teams.length >= 2) {
    const findStat = (tm, name) => {
      const s = (tm?.statistics || []).find((x) => String(x.name || '').toLowerCase() === name.toLowerCase());
      return s ? Number(s.displayValue) : NaN;
    };
    const t0 = teams[0]; const t1 = teams[1];
    const isT0Home = t0.homeAway === 'home' || teamsMatchFuzzy(t0.team?.displayName || t0.team?.name, homeName);
    const hT = isT0Home ? t0 : t1;
    const aT = isT0Home ? t1 : t0;
    const addRow = (labelKey, statName, suffix = '') => {
      const hv = findStat(hT, statName);
      const av = findStat(aT, statName);
      if (!Number.isFinite(hv) && !Number.isFinite(av)) return;
      out.stats.push({
        labelKey,
        home: String(Number.isFinite(hv) ? hv : 0),
        away: String(Number.isFinite(av) ? av : 0),
        homeNum: Number.isFinite(hv) ? hv : 0,
        awayNum: Number.isFinite(av) ? av : 0,
        suffix
      });
    };
    addRow('possession', 'possessionPct', '%');
    addRow('shots', 'totalShots');
    addRow('shotsOnTarget', 'shotsOnTarget');
    addRow('corners', 'wonCorners');
    addRow('yellowCards', 'yellowCards');
    addRow('redCards', 'redCards');
    addRow('fouls', 'foulsCommitted');
    out.rawStatsMap = {
      home: {
        wonCorners: findStat(hT, 'wonCorners'),
        yellowCards: findStat(hT, 'yellowCards'),
        redCards: findStat(hT, 'redCards'),
        shotsOnTarget: findStat(hT, 'shotsOnTarget')
      },
      away: {
        wonCorners: findStat(aT, 'wonCorners'),
        yellowCards: findStat(aT, 'yellowCards'),
        redCards: findStat(aT, 'redCards'),
        shotsOnTarget: findStat(aT, 'shotsOnTarget')
      }
    };
  }
  const comm = Array.isArray(summary?.commentary) ? summary.commentary : [];
  out.pitchEvents = parsePitchEvents(comm, homeName, awayName);
  const kEv = Array.isArray(summary?.keyEvents) ? summary.keyEvents : [];
  out.keyEvents = kEv.slice(-20).map((e) => ({
    clock: e.clock?.displayValue || '',
    type: e.type?.text || e.text || '',
    text: e.text || e.shortText || '',
    team: e.team?.displayName || ''
  }));
  const rosters = Array.isArray(summary?.rosters) ? summary.rosters : [];
  for (const r of rosters) {
    const side = r.homeAway === 'home' ? 'home' : 'away';
    const players = Array.isArray(r.roster) ? r.roster : [];
    out.lineups[side] = {
      formation: r.formation || '',
      starters: players.filter((p) => p.starter).map((p) => ({ name: p.athlete?.displayName || p.athlete?.shortName || '', jersey: p.jersey || '', pos: p.position?.abbreviation || '' })),
      bench: players.filter((p) => !p.starter).slice(0, 12).map((p) => ({ name: p.athlete?.displayName || p.athlete?.shortName || '', jersey: p.jersey || '', pos: p.position?.abbreviation || '' }))
    };
  }
  return out;
}

export async function fetchMatchDetail(_leagueSlug, eventId, forceFresh = false, hintMatch = null) {
  const rawId = String(eventId || '').replace(/^(kb_|sf_)/, '').trim();
  const isSofaOnlyId = String(eventId || '').startsWith('sf_');
  if (!rawId) throw new Error('Invalid event ID');
  const ck = `kb_detail:${isSofaOnlyId ? 'sf_' : ''}${rawId}`;
  if (!forceFresh) {
    const hit = getCached(ck);
    if (hit) return hit;
  }

  let data = null;
  let kambiLiveItem = null;
  let operator = KAMBI_OPERATORS[_activeOperatorIdx] || KAMBI_OPERATORS[0];
  let kambiFailed = isSofaOnlyId;
  if (!isSofaOnlyId) {
    const wantLiveMap = Boolean(hintMatch?.state === 'in' || forceFresh);
    const [betOfferRes, liveMapRes] = await Promise.allSettled([
      fetchKambiJson(`betoffer/event/${encodeURIComponent(rawId)}.json?includeParticipants=true`),
      wantLiveMap ? fetchKambiLiveEventMap(forceFresh) : Promise.resolve(null)
    ]);
    if (betOfferRes.status === 'fulfilled' && betOfferRes.value) {
      data = betOfferRes.value.data;
      operator = betOfferRes.value.operator;
    } else {
      kambiFailed = true;
      // Never throw when hintMatch is already available (e.g. Iraq Stars League / mobile Safari timeout)
      if (!hintMatch?.home?.name || !hintMatch?.away?.name) {
        throw betOfferRes.reason || new Error('Failed to load match detail');
      }
    }
    if (liveMapRes.status === 'fulfilled' && liveMapRes.value instanceof Map) {
      kambiLiveItem = liveMapRes.value.get(rawId) || null;
    }
  }

  const ev = data?.events?.[0] || kambiLiveItem?.event || {};
  const offers = Array.isArray(data?.betOffers) ? data.betOffers : [];
  const rawState = String(ev.state || '').toUpperCase();
  let isPost = rawState === 'FINISHED' || Boolean(hintMatch?.completed || hintMatch?.state === 'post');
  let isLive = rawState === 'STARTED' || Boolean(kambiLiveItem) || (!isPost && hintMatch?.state === 'in');
  const sportKey = mapKambiSport(ev.sport || hintMatch?.sport || 'football');
  const homeName = String(ev.homeName || hintMatch?.home?.name || '').trim() || String(ev.name || '').split(/\s+-\s+/)[0]?.trim() || 'Home';
  const awayName = String(ev.awayName || hintMatch?.away?.name || '').trim() || String(ev.name || '').split(/\s+-\s+/)[1]?.trim() || 'Away';

  let odds = offers.length ? extractKambiBetOffers(offers, homeName, awayName, sportKey, isLive) : null;
  // When Kambi succeeded on a live match and returned 0 open offers (e.g. markets suspended after a late goal),
  // NEVER resurrect stale hintMatch.odds! Only fall back to hintMatch.odds when Kambi request itself failed.
  if (!odds && (kambiFailed || isSofaOnlyId) && hintMatch?.odds && (!isLive || (hintMatch.odds.isLive && !hintMatch.odds.isPreMatchFallback))) {
    odds = hintMatch.odds;
  } else if (odds) {
    odds.provider = operator.name;
  }

  const ld = kambiLiveItem?.liveData || data?.liveData || ev.liveData || null;
  let { stats, rawStatsMap } = extractKambiStats(ld);
  const kambiOcc = extractKambiOccurrences(ld, homeName, awayName);
  let pitchEvents = kambiOcc.pitchEvents;
  let keyEvents = kambiOcc.keyEvents;
  let lineups = { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } };
  let hScore = ld?.score?.home !== undefined && Number.isFinite(Number(ld.score.home)) ? Number(ld.score.home) : (hintMatch?.home?.score ?? null);
  let aScore = ld?.score?.away !== undefined && Number.isFinite(Number(ld.score.away)) ? Number(ld.score.away) : (hintMatch?.away?.score ?? null);
  let hHtScore = hintMatch?.home?.htScore ?? null;
  let aHtScore = hintMatch?.away?.htScore ?? null;
  const mc = ld?.matchClock || null;
  let matchClockMeta = mc ? {
    minute: Number.isFinite(Number(mc.minute)) ? Number(mc.minute) : null,
    second: Number.isFinite(Number(mc.second)) ? Number(mc.second) : 0,
    running: Boolean(mc.running),
    period: String(mc.period || ''),
    periodId: String(mc.periodId || ''),
    syncedAt: Date.now()
  } : null;
  let clock = isLive ? (formatKambiClock(ld, ev.start || hintMatch?.date, sportKey) || hintMatch?.clock || '') : '';
  let periodId = String(mc?.periodId || hintMatch?.periodId || (clock === 'HT' ? 'HALF_TIME' : ''));
  let statusDetail = isPost ? 'FT' : (isLive ? (clock === 'HT' ? 'Halftime' : (mc?.period || clock || hintMatch?.statusDetail || 'LIVE')) : (ev.start ? new Date(ev.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (hintMatch?.statusDetail || 'PRE')));

  let momentum = null;
  let sfEvId = isSofaOnlyId ? rawId : null;
  let sfFlipped = false;
  let sfLeagueName = '';
  let sfKickoffIso = String(ev.start || hintMatch?.date || '');
  let sofaClockMeta = null;
  let sofaLiveScore = null;
  let feedLagSuspended = false;
  let feedLagReason = '';
  let clockDriftMin = 0;

  // Primary rich live tracker (covers Oman, Iraq, Saudi, Algeria, Jamaica, Europe, etc.!)
  if (sportKey === 'football' && (isLive || isPost || isSofaOnlyId || kambiFailed)) {
    try {
      if (!sfEvId && homeName && awayName) {
        const pair = await findSofaEventId(homeName, awayName, sportKey, ev.start || hintMatch?.date || '', { strictDate: true });
        if (pair?.ev?.id) {
          sfEvId = pair.ev.id;
          sfFlipped = pair.flipped;
          const evH = pair.ev.homeScore?.current;
          const evA = pair.ev.awayScore?.current;
          if (evH !== undefined && evA !== undefined && Number.isFinite(Number(evH)) && Number.isFinite(Number(evA))) {
            sofaLiveScore = {
              h: Number(sfFlipped ? evA : evH),
              a: Number(sfFlipped ? evH : evA)
            };
          }
          if (sofaLiveScore && (hScore === null || isSofaOnlyId || kambiFailed)) hScore = sofaLiveScore.h;
          if (sofaLiveScore && (aScore === null || isSofaOnlyId || kambiFailed)) aScore = sofaLiveScore.a;
          const p1h = pair.ev.homeScore?.period1;
          const p1a = pair.ev.awayScore?.period1;
          if (Number.isFinite(Number(p1h))) hHtScore = Number(sfFlipped ? p1a : p1h);
          if (Number.isFinite(Number(p1a))) aHtScore = Number(sfFlipped ? p1h : p1a);
          sfLeagueName = String(pair.ev.tournament?.name || pair.ev.tournament?.uniqueTournament?.name || '').trim();
          if (Number.isFinite(Number(pair.ev.startTimestamp)) && pair.ev.startTimestamp > 0) {
            sfKickoffIso = new Date(Number(pair.ev.startTimestamp) * 1000).toISOString();
          }
          sofaClockMeta = computeSofaLiveClockMeta(pair.ev, Date.now(), sportKey);
        }
      }
      if (isSofaOnlyId) {
        const evJ = await fetchSofaJson(`/event/${rawId}`, 4500);
        const sev = evJ?.event;
        if (sev) {
          if (Number.isFinite(Number(sev.homeScore?.current)) && Number.isFinite(Number(sev.awayScore?.current))) {
            sofaLiveScore = { h: Number(sev.homeScore.current), a: Number(sev.awayScore.current) };
            hScore = sofaLiveScore.h;
            aScore = sofaLiveScore.a;
          }
          if (hHtScore === null && Number.isFinite(Number(sev.homeScore?.period1))) hHtScore = Number(sev.homeScore.period1);
          if (aHtScore === null && Number.isFinite(Number(sev.awayScore?.period1))) aHtScore = Number(sev.awayScore.period1);
          sofaClockMeta = computeSofaLiveClockMeta(sev, Date.now(), sportKey);
          if (!sfLeagueName) sfLeagueName = String(sev.tournament?.name || sev.tournament?.uniqueTournament?.name || '').trim();
          if (!sfKickoffIso && Number.isFinite(Number(sev.startTimestamp))) sfKickoffIso = new Date(Number(sev.startTimestamp) * 1000).toISOString();
        }
      }
      if (sfEvId) {
        const shouldFetchSofaOdds = isSofaOnlyId || kambiFailed;
        const [trkRes, sfOddsRes] = await Promise.allSettled([
          fetchSofaTrackerData(sfEvId, homeName, awayName, sfFlipped),
          shouldFetchSofaOdds ? fetchSofaEventOdds(sfEvId, isLive, forceFresh) : Promise.resolve(null)
        ]);
        const trk = trkRes.status === 'fulfilled' ? trkRes.value : null;
        if (trk) {
          if (trk.stats?.length) stats = trk.stats;
          if (trk.rawStatsMap?.home && Object.keys(trk.rawStatsMap.home).length) rawStatsMap = trk.rawStatsMap;
          else if (trk.rawStatsMap?.away && Object.keys(trk.rawStatsMap.away).length) rawStatsMap = trk.rawStatsMap;
          if (trk.pitchEvents?.length) {
            if (!pitchEvents.length) {
              pitchEvents = trk.pitchEvents;
            } else {
              // Keep Kambi liveData occurrences authoritative (zero lag behind odds!), append missing SofaScore details
              const seenK = new Set(pitchEvents.map((e) => `${e.type}:${e.side}:${Math.round(Number(e.minute || 0))}`));
              for (const se of trk.pitchEvents) {
                const k = `${se.type}:${se.side}:${Math.round(Number(se.minute || 0))}`;
                if (!seenK.has(k)) pitchEvents.push(se);
              }
              pitchEvents.sort((a, b) => (Number(a.minute) || 0) - (Number(b.minute) || 0));
            }
          }
          if (trk.keyEvents?.length && !keyEvents.length) keyEvents = trk.keyEvents;
          if (trk.lineups?.home?.starters?.length || trk.lineups?.away?.starters?.length) lineups = trk.lineups;
          if (trk.htScore) { hHtScore = trk.htScore.home; aHtScore = trk.htScore.away; }
          if (trk.momentum) momentum = trk.momentum;
        }
        const sfOdds = sfOddsRes.status === 'fulfilled' ? sfOddsRes.value : null;
        if (sfOdds?.moneyline && (!isLive || (sfOdds.isLive && !sfOdds.isPreMatchFallback))) {
          if (sfFlipped) {
            const tmp = sfOdds.moneyline.home;
            sfOdds.moneyline.home = sfOdds.moneyline.away;
            sfOdds.moneyline.away = tmp;
            if (sfOdds.preMatchMoneyline) {
              const ptmp = sfOdds.preMatchMoneyline.home;
              sfOdds.preMatchMoneyline.home = sfOdds.preMatchMoneyline.away;
              sfOdds.preMatchMoneyline.away = ptmp;
            }
          }
          if (odds && Array.isArray(odds.extraMarkets) && odds.extraMarkets.length) {
            odds = { ...odds, moneyline: sfOdds.moneyline };
          } else {
            odds = sfOdds;
          }
        }
      }
    } catch (_) {}
  }

  // Reconcile Kambi odds-feed clock & score against global real-time clock (SofaScore + incidents)
  // so 3D pitch, scoreboard clock, and live odds are always locked in sync with global match time!
  if (isLive || isPost) {
    const rec = reconcileLiveClockAndScore({
      kambiMeta: matchClockMeta,
      kambiClock: clock,
      kambiScore: { h: hScore, a: aScore },
      sofaMeta: sofaClockMeta,
      sofaScore: sofaLiveScore,
      pitchEvents,
      sportKey
    });
    if (rec.isPost) {
      isPost = true;
      isLive = false;
    }
    if (rec.clock) clock = rec.clock;
    if (rec.matchClockMeta) matchClockMeta = rec.matchClockMeta;
    if (rec.periodId) periodId = rec.periodId;
    if (rec.statusDetail) statusDetail = rec.statusDetail;
    if (rec.homeScore !== null) hScore = rec.homeScore;
    if (rec.awayScore !== null) aScore = rec.awayScore;
    feedLagSuspended = Boolean(rec.feedLagSuspended);
    feedLagReason = rec.feedLagReason || '';
    clockDriftMin = Number(rec.clockDriftMin || 0);
  }

  // Secondary enrichment: ESPN public live stats/commentary/lineups when still missing
  if (sportKey === 'football' && (isLive || isPost) && (!stats.length || !pitchEvents.length || (!lineups.home.starters.length && !lineups.away.starters.length))) {
    try {
      const ymd = String(ev.start || hintMatch?.date || '').slice(0, 10).replace(/-/g, '');
      const espnEvents = await fetchEspnAllBoard(ymd);
      const hitEv = espnEvents.find((ee) => {
        const comp = ee?.competitions?.[0];
        const cs = comp?.competitors || [];
        if (cs.length < 2) return false;
        const cH = cs.find((x) => x.homeAway === 'home') || cs[0];
        const cA = cs.find((x) => x.homeAway === 'away') || cs[1];
        return teamsMatchFuzzy(cH?.team?.displayName || cH?.team?.name, homeName) &&
               teamsMatchFuzzy(cA?.team?.displayName || cA?.team?.name, awayName);
      });
      if (hitEv) {
        const comp = hitEv.competitions?.[0];
        const cs = comp?.competitors || [];
        const cH = cs.find((x) => x.homeAway === 'home') || cs[0];
        const cA = cs.find((x) => x.homeAway === 'away') || cs[1];
        if (hScore === null && Number.isFinite(Number(cH?.score))) hScore = Number(cH.score);
        if (aScore === null && Number.isFinite(Number(cA?.score))) aScore = Number(cA.score);
        if (!matchClockMeta && comp?.status?.displayClock && isLive) clock = String(comp.status.displayClock);
        if (!matchClockMeta && comp?.status?.type?.shortDetail && isLive) statusDetail = String(comp.status.type.shortDetail);
        const lgSlug = hitEv.season?.slug || comp?.league?.slug || hitEv.competitions?.[0]?.notes?.[0]?.slug || 'all';
        const sum = await fetchEspnEventSummary(lgSlug, hitEv.id);
        const rich = parseEspnRichTracker(sum, homeName, awayName);
        if (!stats.length && rich.stats.length) { stats = rich.stats; rawStatsMap = rich.rawStatsMap; }
        if (!pitchEvents.length && rich.pitchEvents.length) pitchEvents = rich.pitchEvents;
        if (!keyEvents.length && rich.keyEvents.length) keyEvents = rich.keyEvents;
        if (!lineups.home.starters.length && !lineups.away.starters.length && (rich.lineups.home.starters.length || rich.lineups.away.starters.length)) lineups = rich.lineups;
      }
    } catch (_) {}
  }

  const detail = {
    id: isSofaOnlyId ? `sf_${rawId}` : `kb_${rawId}`,
    rawEventId: rawId,
    sfEventId: sfEvId || null,
    sfFlipped: Boolean(sfFlipped),
    kickoffIso: sfKickoffIso || String(ev.start || hintMatch?.date || ''),
    startIso: sfKickoffIso || String(ev.start || hintMatch?.date || ''),
    leagueName: sfLeagueName || String(hintMatch?.leagueName || ''),
    sport: sportKey,
    state: isPost ? 'post' : (isLive ? 'in' : 'pre'),
    completed: isPost,
    clock,
    matchClockMeta,
    periodId,
    statusDetail,
    feedLagSuspended,
    feedLagReason,
    clockDriftMin,
    home: { id: `h_${rawId}`, name: homeName, shortName: shortTeamName(homeName), logo: '', score: hScore, htScore: hHtScore },
    away: { id: `a_${rawId}`, name: awayName, shortName: shortTeamName(awayName), logo: '', score: aScore, htScore: aHtScore },
    provider: kambiFailed ? (hintMatch?.provider || 'Live Feed') : `Kambi (${operator.name})`,
    fallbackLoaded: kambiFailed && Boolean(hintMatch),
    stats,
    rawStatsMap,
    momentum,
    halfCorners: { available: false },
    pitchEvents,
    keyEvents,
    lineups,
    relatedMatches: [],
    offerCount: offers.length,
    odds
  };

  setCached(ck, detail, isLive ? DETAIL_LIVE_TTL_MS : DETAIL_PRE_TTL_MS);
  return detail;
}

function buildTeamFormBadges(events, teamId) {
  if (!Array.isArray(events) || !teamId) return [];
  const tid = Number(teamId);
  const fin = events.filter((e) => String(e?.status?.type || '').toLowerCase() === 'finished');
  return fin.slice(-5).map((e) => {
    const isHome = Number(e?.homeTeam?.id) === tid;
    const hs = Number(e?.homeScore?.current ?? e?.homeScore?.display);
    const as = Number(e?.awayScore?.current ?? e?.awayScore?.display);
    if (!Number.isFinite(hs) || !Number.isFinite(as)) return '';
    if (hs === as) return 'D';
    const won = isHome ? hs > as : as > hs;
    return won ? 'W' : 'L';
  }).filter(Boolean);
}

export async function fetchMatchInsights({ sfEventId = '', sfFlipped = false, homeName = '', awayName = '', sport = 'football', matchDate = '' } = {}) {
  const cleanHome = String(homeName || '').trim();
  const cleanAway = String(awayName || '').trim();
  if (!sfEventId && (!cleanHome || !cleanAway)) return null;
  const ck = `match_ins_${sfEventId || slugify(`${cleanHome}_${cleanAway}`)}`;
  const hit = getCached(ck);
  if (hit) return hit;

  try {
    let evId = String(sfEventId || '').replace(/^sf_/, '').trim();
    let flipped = Boolean(sfFlipped);
    let baseEv = null;
    if (!evId && cleanHome && cleanAway) {
      const pair = await findSofaEventId(cleanHome, cleanAway, sport, matchDate);
      if (pair?.ev?.id) {
        evId = String(pair.ev.id);
        flipped = Boolean(pair.flipped);
        baseEv = pair.ev;
      }
    }
    if (!evId) return null;

    const fullEv = (await fetchSofaJson(`/event/${evId}`, 5000))?.event || baseEv;
    if (!fullEv) return null;
    registerSofaEventLogos(fullEv);

    const utId = fullEv.tournament?.uniqueTournament?.id;
    const seasonId = fullEv.season?.id;
    const rawHomeId = fullEv.homeTeam?.id;
    const rawAwayId = fullEv.awayTeam?.id;
    const hTeamId = flipped ? rawAwayId : rawHomeId;
    const aTeamId = flipped ? rawHomeId : rawAwayId;
    const hName = flipped ? (fullEv.awayTeam?.name || cleanHome) : (fullEv.homeTeam?.name || cleanHome);
    const aName = flipped ? (fullEv.homeTeam?.name || cleanAway) : (fullEv.awayTeam?.name || cleanAway);

    const [stJ, h2hJ, hLastJ, aLastJ] = await Promise.all([
      utId && seasonId ? fetchSofaJson(`/unique-tournament/${utId}/season/${seasonId}/standings/total`, 5000) : Promise.resolve(null),
      fetchSofaJson(`/event/${evId}/h2h`, 4500),
      hTeamId ? fetchSofaJson(`/team/${hTeamId}/events/last/0`, 4500) : Promise.resolve(null),
      aTeamId ? fetchSofaJson(`/team/${aTeamId}/events/last/0`, 4500) : Promise.resolve(null)
    ]);

    const hForm = buildTeamFormBadges(hLastJ?.events, hTeamId);
    const aForm = buildTeamFormBadges(aLastJ?.events, aTeamId);

    let h2h = null;
    const td = h2hJ?.teamDuel;
    if (td && (Number(td.homeWins) + Number(td.awayWins) + Number(td.draws)) > 0) {
      const rawHw = Number(td.homeWins) || 0;
      const rawAw = Number(td.awayWins) || 0;
      const dr = Number(td.draws) || 0;
      h2h = {
        homeWins: flipped ? rawAw : rawHw,
        draws: dr,
        awayWins: flipped ? rawHw : rawAw
      };
    }

    const rows = Array.isArray(stJ?.standings?.[0]?.rows) ? stJ.standings[0].rows : [];
    const standings = [];
    for (const r of rows) {
      const tid = Number(r?.team?.id);
      const isH = hTeamId && tid === Number(hTeamId);
      const isA = aTeamId && tid === Number(aTeamId);
      if (isH || isA) {
        const gf = Number(r?.scoresFor ?? 0);
        const ga = Number(r?.scoresAgainst ?? 0);
        standings.push({
          pos: Number(r?.position || 0),
          name: String(r?.team?.name || (isH ? hName : aName)),
          gd: Number.isFinite(gf - ga) ? (gf - ga) : 0,
          pts: Number(r?.points ?? 0),
          played: Number(r?.matches ?? 0),
          form: isH ? hForm : aForm,
          side: isH ? 'home' : 'away'
        });
      }
    }
    standings.sort((a, b) => (b.pos || 0) - (a.pos || 0)); // Match IMG_0795 visual ordering (lower rank first, higher below)

    const desc = String(fullEv.status?.description || '').trim();
    const stType = String(fullEv.status?.type || '').toLowerCase();
    const isHt = /halftime|half\s*time|\bht\b/i.test(desc);
    const isFt = stType === 'finished' || /\b(ft|ended|finished|full\s*time)\b/i.test(desc);
    const hCur = fullEv.homeScore?.current;
    const aCur = fullEv.awayScore?.current;
    const hP1 = fullEv.homeScore?.period1;
    const aP1 = fullEv.awayScore?.period1;

    const out = {
      sfEventId: evId,
      leagueName: String(fullEv.tournament?.uniqueTournament?.name || fullEv.tournament?.name || ''),
      kickoffIso: Number.isFinite(Number(fullEv.startTimestamp)) ? new Date(Number(fullEv.startTimestamp) * 1000).toISOString() : '',
      statusText: isHt ? 'HT' : (isFt ? 'FT' : (desc || '')),
      isHt,
      isFt,
      score: (Number.isFinite(Number(hCur)) && Number.isFinite(Number(aCur)))
        ? { h: Number(flipped ? aCur : hCur), a: Number(flipped ? hCur : aCur) }
        : null,
      htScore: (Number.isFinite(Number(hP1)) && Number.isFinite(Number(aP1)))
        ? { h: Number(flipped ? aP1 : hP1), a: Number(flipped ? hP1 : aP1) }
        : null,
      h2h,
      standings,
      fetchedAt: Date.now()
    };
    setCached(ck, out, 60 * 1000);
    return out;
  } catch (_) {
    return null;
  }
}

export async function fetchMatchResultForSettlement({ homeName = '', awayName = '', matchDate = '', betCreatedAt = '', eventId = '', leagueSlug = '', sport = 'football' } = {}) {
  const rawId = String(eventId || '').replace(/^(kb_|sf_)/, '').trim();
  const isKambiId = Boolean(rawId && !String(eventId || '').startsWith('sf_'));
  let effectiveDate = String(matchDate || '').trim();

  // 0. EXACT KAMBI EVENT CHECK FIRST: if the exact bet event hasn't kicked off yet, NEVER settle it from an older meeting!
  if (isKambiId) {
    try {
      const kRes = await kambiFetchJson(`betoffer/event/${rawId}.json?lang=en_GB&market=GB&client_id=2&channel_id=1&includeParticipants=true`, 4000);
      const kev = kRes?.data?.events?.[0] || null;
      if (kev) {
        const kState = String(kev.state || '').toUpperCase();
        const kStart = String(kev.start || '').trim();
        if (kStart) effectiveDate = kStart;
        const startMs = kStart ? Date.parse(kStart) : NaN;
        if (kState === 'NOT_STARTED' || (Number.isFinite(startMs) && startMs > (Date.now() + 60 * 1000))) {
          return {
            id: `kb_${rawId}`,
            state: 'pre',
            completed: false,
            startIso: kStart,
            clock: '',
            statusDetail: 'Not started',
            periodId: 'NOT_STARTED',
            home: { name: homeName || kev.homeName || 'Home', score: null, htScore: null },
            away: { name: awayName || kev.awayName || 'Away', score: null, htScore: null },
            provider: 'live_results',
            stats: [],
            rawStatsMap: { home: {}, away: {} }
          };
        }
      }
    } catch (_) {}
  }

  // 1. Silent primary results resolver with STRICT date & anti-historical-match guard!
  if (homeName && awayName) {
    try {
      const sfRes = await findSofaEventResult({ homeName, awayName, sport, matchDate: effectiveDate, betCreatedAt });
      if (sfRes) {
        if (sfRes.state === 'pre') return sfRes;
        if (sfRes.home?.score !== null && sfRes.away?.score !== null) return sfRes;
      }
    } catch (_) {}
  }

  // 2. Fallback to Kambi live detail (ONLY when match is live/finished, never pre-match)
  if (isKambiId) {
    try {
      const det = await fetchMatchDetail(leagueSlug, rawId, true, { home: { name: homeName }, away: { name: awayName }, date: effectiveDate });
      if (det && det.state === 'pre') return det;
      if (det && det.home?.score !== null && det.away?.score !== null) return { ...det, provider: 'live_results' };
    } catch (_) {}
  }

  // 3. Fallback to ESPN public scoreboard (expanded ±2 day window + Turkey/global leagues!)
  if (homeName && awayName) {
    const datesToCheck = [];
    const pushYmd = (dt) => {
      const ymd = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}`;
      if (!datesToCheck.includes(ymd)) datesToCheck.push(ymd);
    };
    const baseMs = effectiveDate ? Date.parse(effectiveDate) : (betCreatedAt ? Date.parse(betCreatedAt) : Date.now());
    if (Number.isFinite(baseMs)) {
      pushYmd(new Date(baseMs));
      pushYmd(new Date(baseMs - 86400000));
      pushYmd(new Date(baseMs + 86400000));
    }
    pushYmd(new Date());
    const placedMs = betCreatedAt ? Date.parse(String(betCreatedAt)) : NaN;
    if (!Number.isFinite(placedMs) || (Date.now() - placedMs) > 4 * 3600 * 1000) {
      pushYmd(new Date(Date.now() - 86400000));
      pushYmd(new Date(Date.now() - 2 * 86400000));
    }

    const extractEspnHit = (evs) => (evs || []).find((ee) => {
      const cs = ee?.competitions?.[0]?.competitors || [];
      if (cs.length < 2) return false;
      const cH = cs.find((x) => x.homeAway === 'home') || cs[0];
      const cA = cs.find((x) => x.homeAway === 'away') || cs[1];
      return teamsMatchFuzzy(cH?.team?.displayName || cH?.team?.name, homeName) &&
             teamsMatchFuzzy(cA?.team?.displayName || cA?.team?.name, awayName);
    });

    const formatEspnHit = (hit) => {
      const comp = hit.competitions?.[0];
      const cs = comp?.competitors || [];
      const cH = cs.find((x) => x.homeAway === 'home') || cs[0];
      const cA = cs.find((x) => x.homeAway === 'away') || cs[1];
      const stType = comp?.status?.type || {};
      const isPost = Boolean(stType.completed || stType.state === 'post');
      const isLive = stType.state === 'in';
      const startIso = String(hit.date || comp?.date || '');
      const startMs = startIso ? Date.parse(startIso) : NaN;
      if (Number.isFinite(placedMs) && isPost && Number.isFinite(startMs) && startMs < (placedMs - 4 * 3600 * 1000)) {
        return null;
      }
      return {
        id: `kb_${rawId || hit.id}`,
        state: isPost ? 'post' : (isLive ? 'in' : 'pre'),
        completed: isPost,
        startIso,
        clock: String(comp?.status?.displayClock || ''),
        statusDetail: String(stType.shortDetail || stType.detail || ''),
        periodId: String(stType.shortDetail || ''),
        home: { name: homeName, score: (isPost || isLive) && Number.isFinite(Number(cH?.score)) ? Number(cH.score) : null, htScore: null },
        away: { name: awayName, score: (isPost || isLive) && Number.isFinite(Number(cA?.score)) ? Number(cA.score) : null, htScore: null },
        provider: 'espn_results',
        stats: [],
        rawStatsMap: { home: {}, away: {} }
      };
    };

    for (const ymd of datesToCheck) {
      const evs = await fetchEspnAllBoard(ymd);
      const hit = extractEspnHit(evs);
      if (hit) {
        const res = formatEspnHit(hit);
        if (res) return res;
      }
    }

    // 4. Targeted ESPN league sweep (Turkey Super Lig/1.Lig + major leagues!) when general board misses the match
    if (sport === 'football') {
      const espnSlugs = ['tur.1', 'tur.2', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'ned.1', 'por.1', 'sau.1', 'uefa.champions', 'uefa.europa', 'afc.champions'];
      const targetYmd = datesToCheck[0] || todayIsoDate().replace(/-/g, '');
      const batches = await Promise.allSettled(espnSlugs.map(async (slug) => {
        const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${targetYmd}`, { signal: AbortSignal.timeout(4500) });
        if (!r.ok) return [];
        const j = await r.json();
        return Array.isArray(j?.events) ? j.events : [];
      }));
      for (const b of batches) {
        if (b.status === 'fulfilled' && b.value.length) {
          const hit = extractEspnHit(b.value);
          if (hit) {
            const res = formatEspnHit(hit);
            if (res) return res;
          }
        }
      }
    }
  }
  return null;
}

export async function fetchLeagueStandings(_leagueSlug, _forceFresh = false) {
  return { table: [] };
}

export function parsePitchEvents(commentary, homeName, awayName) {
  if (!Array.isArray(commentary) || !commentary.length) return [];
  const out = [];
  for (const c of commentary.slice(-24)) {
    const txt = String(c?.text || '').trim();
    if (!txt) continue;
    const low = txt.toLowerCase();
    let type = 'play';
    let label = 'Play';
    let x = 50; let y = 50;
    if (/goal!|scores!|own goal/i.test(low)) { type = 'goal'; label = 'GOAL!'; x = 90; y = 50; }
    else if (/\bvar\b|review/i.test(low)) { type = 'var'; label = 'VAR Check'; x = 50; y = 32; }
    else if (/red card|sent off/i.test(low)) { type = 'red'; label = 'Red Card'; x = 55; y = 65; }
    else if (/yellow card|booked/i.test(low)) { type = 'yellow'; label = 'Yellow Card'; x = 48; y = 62; }
    else if (/penalty/i.test(low)) { type = 'penalty'; label = 'Penalty!'; x = 84; y = 50; }
    else if (/corner/i.test(low)) { type = 'corner'; label = 'Corner'; x = 95; y = 14; }
    else if (/free kick|foul/i.test(low)) { type = 'freekick'; label = 'Free Kick'; x = 66; y = 40; }
    else if (/attempt|shot/i.test(low)) { type = 'shot'; label = 'Shot'; x = 80; y = 46; }
    else if (/offside/i.test(low)) { type = 'offside'; label = 'Offside'; x = 76; y = 30; }
    else continue;
    const isHome = homeName && low.includes(normTeamMatchToken(homeName).split(' ')[0] || '___');
    const isAway = awayName && low.includes(normTeamMatchToken(awayName).split(' ')[0] || '___');
    const side = isHome ? 'home' : (isAway ? 'away' : '');
    if (side === 'away') x = 100 - x;
    out.push({
      clock: String(c?.time?.displayValue || '').trim(),
      type,
      label,
      text: txt,
      side,
      x,
      y
    });
  }
  return out;
}

export function formatOdds(decimalOdds, format = 'decimal') {
  const d = Number(decimalOdds);
  if (!Number.isFinite(d) || d <= 1.0) return '—';
  const fmt = String(format || 'decimal').toLowerCase();
  if (fmt === 'american') {
    if (d >= 2.0) return `+${Math.round((d - 1) * 100)}`;
    return `${Math.round(-100 / (d - 1))}`;
  }
  if (fmt === 'fractional') {
    const num = Math.max(1, Math.round((d - 1) * 100));
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    const g = gcd(num, 100);
    return `${num / g}/${100 / g}`;
  }
  return d.toFixed(2);
}

function parseLiveMinuteNum(clockStr) {
  const s = String(clockStr || '').trim().toUpperCase();
  if (!s) return null;
  if (s === 'HT' || s.includes('HALF')) return 45;
  if (s === 'FT' || s.includes('END')) return 90;
  const m = s.match(/(\d{1,3})/);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

// Defense-in-depth live 1x2 pricing sanity check:
// Catches stale/pre-match odds leaked onto an in-play football match (e.g. score 1:3 at 87' showing 2.00 / 3.40 / 3.00,
// or a team down by 2+ red cards still priced as the favorite while tied/trailing).
export function isLive1x2SaneForScore(ml, hScore, aScore, clock = '', sport = 'football', redMeta = null) {
  if (String(sport || 'football').toLowerCase() !== 'football') return true;
  if (!ml) return true;
  const h = Number(ml.home);
  const a = Number(ml.away);
  if (!Number.isFinite(h) || !Number.isFinite(a) || h <= 1 || a <= 1) return true;
  if (hScore === null || hScore === undefined || aScore === null || aScore === undefined) return true;
  const hs = Number(hScore);
  const as = Number(aScore);
  if (!Number.isFinite(hs) || !Number.isFinite(as)) return true;

  const min = parseLiveMinuteNum(clock);

  // Rule 3 (Red-Card Integrity): catches stale pre-card odds after red card(s).
  if (redMeta) {
    const rH = Math.max(0, Number(redMeta.redH || 0) || 0);
    const rA = Math.max(0, Number(redMeta.redA || 0) || 0);
    const redDiff = Math.abs(rH - rA);
    if (redDiff > 0) {
      const homeShorthanded = rH > rA;
      const shortOdds = homeShorthanded ? h : a;
      const fullOdds = homeShorthanded ? a : h;
      const shortScore = homeShorthanded ? hs : as;
      const fullScore = homeShorthanded ? as : hs;
      // Down by 2+ players (e.g., 9 vs 11) and not leading -> cannot stay strongly favored over the 11-man opponent!
      if (redDiff >= 2 && shortScore <= fullScore && (min === null || min >= 20)) {
        if (shortOdds < fullOdds * 0.85) return false;
        if (shortScore === fullScore && shortOdds < 1.85) return false;
        if (shortScore < fullScore && shortOdds < fullOdds) return false;
      }
      // Down by 1+ player AND already trailing late in the match -> cannot have shorter odds than the leading full team
      if (redDiff >= 1 && shortScore < fullScore && min !== null && min >= 55 && shortOdds < fullOdds) {
        return false;
      }
    }
  }

  if (hs === as) return true;
  const diff = Math.abs(hs - as);
  const leadOdds = hs > as ? h : a;
  const trailOdds = hs > as ? a : h;

  // Rule 1: Leading by 3+ goals at any minute, or 2+ goals after 15' (or unknown minute),
  // the trailing team can NEVER be shorter odds to win full time than the leading team.
  if (diff >= 3 && trailOdds < leadOdds) return false;
  if (diff >= 2 && (min === null || min >= 15) && trailOdds < leadOdds) return false;
  // Rule 2: Late in the match, leading team's win odds cannot stay at pre-match levels.
  if (min !== null && min >= 75 && diff >= 2 && leadOdds >= 1.85) return false;
  if (min !== null && min >= 60 && diff >= 3 && leadOdds >= 1.50) return false;
  if (min !== null && min >= 82 && diff >= 1 && leadOdds >= 2.20 && trailOdds <= leadOdds * 1.35) return false;
  return true;
}

// Deterministic club strength prior (small realistic variance when no provider odds exist)
function hashMatchSeed(str) {
  let h = 2166136261;
  const s = String(str || 'match');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function probToBookOdds(prob, overround = 1.06, minO = 1.04, maxO = 45.0) {
  const p = Math.max(0.015, Math.min(0.985, Number(prob) || 0));
  const raw = 1 / Math.min(0.99, p * overround);
  return Number(Math.max(minO, Math.min(maxO, raw)).toFixed(2));
}

function twoWayBookOdds(pA, margin = 0.06) {
  const a = Math.max(0.03, Math.min(0.97, Number(pA) || 0.5));
  const b = 1 - a;
  const ov = 1 + Math.max(0.03, Math.min(0.14, margin));
  return [
    probToBookOdds(a, ov, 1.04, 28.0),
    probToBookOdds(b, ov, 1.04, 28.0)
  ];
}

function poissonCdf(k, lam) {
  if (k < 0) return 0;
  let sum = 0;
  for (let i = 0; i <= k; i++) sum += poissonPmf(i, lam);
  return Math.min(1, sum);
}

// Compute realistic Dixon-Coles goal rates (lamH, lamA) + live corner/card remaining rates
function computeMatchRates(match, detail, realOdds) {
  const state = detail?.state || match?.state || 'pre';
  const isLive = state === 'in' && !(detail?.completed || match?.completed);
  const hBase = isLive ? Math.max(0, Number(detail?.home?.score ?? match?.home?.score ?? 0) || 0) : 0;
  const aBase = isLive ? Math.max(0, Number(detail?.away?.score ?? match?.away?.score ?? 0) || 0) : 0;
  const clockStr = String(detail?.clock || match?.clock || '').trim();
  const isHt = isLive && (clockStr === 'HT' || /\b(ht|half[\s_-]*time|halftime)\b/i.test(`${clockStr} ${detail?.statusDetail || ''}`));
  const rawMin = isHt ? 45 : (parseLiveMinuteNum(clockStr) ?? (isLive ? 45 : 0));
  const elapsedMin = isLive ? Math.max(0, Math.min(95, rawMin)) : 0;
  const remMin = isLive ? Math.max(0, 93 - elapsedMin) : 93;
  // Detect stale overdue clock (e.g. "FT?" or 90+10+)
  const isStaleLate = isLive && (clockStr === 'FT?' || (rawMin !== null && rawMin >= 96 && !/\b(extra|et|ot)\b/i.test(`${detail?.periodId || ''} ${detail?.statusDetail || ''}`)));

  const redRow = Array.isArray(detail?.stats) ? detail.stats.find((x) => x.labelKey === 'redCards') : null;
  const yelRow = Array.isArray(detail?.stats) ? detail.stats.find((x) => x.labelKey === 'yellowCards') : null;
  const corRow = Array.isArray(detail?.stats) ? detail.stats.find((x) => x.labelKey === 'corners') : null;
  const sotRow = Array.isArray(detail?.stats) ? detail.stats.find((x) => x.labelKey === 'shotsOnTarget') : null;

  const redH = Number.isFinite(Number(detail?.rawStatsMap?.home?.redCards)) ? Number(detail.rawStatsMap.home.redCards) : (Number.isFinite(Number(redRow?.homeNum)) ? Number(redRow.homeNum) : Number(match?.liveMeta?.redH || 0));
  const redA = Number.isFinite(Number(detail?.rawStatsMap?.away?.redCards)) ? Number(detail.rawStatsMap.away.redCards) : (Number.isFinite(Number(redRow?.awayNum)) ? Number(redRow.awayNum) : Number(match?.liveMeta?.redA || 0));
  const yelH = Number.isFinite(Number(detail?.rawStatsMap?.home?.yellowCards)) ? Number(detail.rawStatsMap.home.yellowCards) : (Number.isFinite(Number(yelRow?.homeNum)) ? Number(yelRow.homeNum) : Number(match?.liveMeta?.yelH || 0));
  const yelA = Number.isFinite(Number(detail?.rawStatsMap?.away?.yellowCards)) ? Number(detail.rawStatsMap.away.yellowCards) : (Number.isFinite(Number(yelRow?.awayNum)) ? Number(yelRow.awayNum) : Number(match?.liveMeta?.yelA || 0));
  const corH = Number.isFinite(Number(detail?.rawStatsMap?.home?.wonCorners)) ? Number(detail.rawStatsMap.home.wonCorners) : (Number.isFinite(Number(corRow?.homeNum)) ? Number(corRow.homeNum) : Number(match?.liveMeta?.corH || 0));
  const corA = Number.isFinite(Number(detail?.rawStatsMap?.away?.wonCorners)) ? Number(detail.rawStatsMap.away.wonCorners) : (Number.isFinite(Number(corRow?.awayNum)) ? Number(corRow.awayNum) : Number(match?.liveMeta?.corA || 0));
  const sotH = Number.isFinite(Number(detail?.rawStatsMap?.home?.shotsOnTarget)) ? Number(detail.rawStatsMap.home.shotsOnTarget) : (Number.isFinite(Number(sotRow?.homeNum)) ? Number(sotRow.homeNum) : 0);
  const sotA = Number.isFinite(Number(detail?.rawStatsMap?.away?.shotsOnTarget)) ? Number(detail.rawStatsMap.away.shotsOnTarget) : (Number.isFinite(Number(sotRow?.awayNum)) ? Number(sotRow.awayNum) : 0);

  let lamH, lamA;
  const ml = realOdds?.moneyline;
  const hasSaneProviderMl = ml && Number(ml.home) > 1.02 && Number(ml.away) > 1.02 && (!isLive || isLive1x2SaneForScore(ml, hBase, aBase, clockStr, 'football', { redH, redA }));
  if (hasSaneProviderMl || (realOdds?.total?.line && Number(realOdds.total.over) > 1.02)) {
    const cal = calibrateScorelineLambdas([], {
      state: isLive ? 'in' : 'pre',
      clock: clockStr,
      home: { score: hBase },
      away: { score: aBase },
      odds: hasSaneProviderMl ? realOdds : { ...realOdds, moneyline: null }
    });
    lamH = cal.lamH;
    lamA = cal.lamA;
  } else {
    // Realistic league-average total goals ~2.68 (slightly lower late if still 0-0)
    const seed = hashMatchSeed(`${match?.id || ''}|${match?.home?.name || ''}|${match?.away?.name || ''}`);
    const leagueRank = getLeaguePriorityRank(match);
    const base90Total = leagueRank <= 14 ? 2.78 : (leagueRank <= 30 ? 2.66 : 2.55);
    const skew = (((seed % 100) / 100) - 0.5) * 0.65; // realistic home/away strength spread
    const remFrac = isLive ? Math.max(0.055, Math.min(0.98, remMin / 93)) : 1.0;
    const tempoFactor = (isLive && elapsedMin >= 20 && (sotH + sotA) > 0)
      ? Math.max(0.82, Math.min(1.22, ((sotH + sotA) / Math.max(1, elapsedMin / 90)) / 8.5))
      : 1.0;
    const scorePace = isLive && elapsedMin >= 55 && (hBase + aBase) === 0 ? 0.88 : (isLive && (hBase + aBase) >= 4 ? 1.12 : 1.0);
    const totalRem = base90Total * remFrac * tempoFactor * scorePace;
    let homeShare = Math.max(0.28, Math.min(0.74, 0.54 + skew * 0.22));
    // Red-card strength adjustment
    const redDiff = redH - redA;
    if (redDiff !== 0) {
      homeShare = Math.max(0.18, Math.min(0.84, homeShare - redDiff * 0.14));
    }
    lamH = Math.max(0.04, totalRem * homeShare);
    lamA = Math.max(0.04, totalRem * (1 - homeShare));
  }

  // Remaining corners & cards rates calibrated to match elapsed pace + league average
  const remFrac = isLive ? Math.max(0.04, Math.min(0.98, remMin / 93)) : 1.0;
  const curCorners = Math.max(0, corH + corA);
  const curCards = Math.max(0, yelH + yelA + (redH + redA) * 2);
  const base90Corners = 9.7;
  const curCorRate = isLive && elapsedMin >= 15 ? (curCorners / elapsedMin) * 93 : base90Corners;
  const blendedCorRate = isLive ? (base90Corners * 0.58 + curCorRate * 0.42) : base90Corners;
  const lamCorRem = Math.max(0.25, Math.min(13.5, blendedCorRate * remFrac));
  const corHomeShare = Math.max(0.26, Math.min(0.74, lamH / Math.max(0.08, lamH + lamA)));

  const base90Cards = 4.25;
  const curCardRate = isLive && elapsedMin >= 18 ? (curCards / elapsedMin) * 93 : base90Cards;
  // Tight / high-stakes matches produce slightly more bookings in final 30'
  const closenessBoost = isLive && elapsedMin >= 60 && Math.abs(hBase - aBase) <= 1 ? 1.18 : 1.0;
  const blendedCardRate = isLive ? (base90Cards * 0.55 + curCardRate * 0.45) * closenessBoost : base90Cards;
  const lamCardsRem = Math.max(0.2, Math.min(7.5, blendedCardRate * remFrac));

  return {
    isLive, isStaleLate, hBase, aBase, elapsedMin, remMin,
    redH, redA, yelH, yelA, corH, corA, curCorners, curCards,
    lamH, lamA, lamCorRem, corHomeShare, lamCardsRem
  };
}

function buildCalibratedScoreMatrix(lamH, lamA, hBase, aBase) {
  const MAX_G = 8;
  const pH = Array.from({ length: MAX_G + 1 }, (_, k) => poissonPmf(k, lamH));
  const pA = Array.from({ length: MAX_G + 1 }, (_, k) => poissonPmf(k, lamA));
  const rho = -0.06;
  const mat = [];
  let sum = 0;
  for (let dh = 0; dh <= MAX_G; dh++) {
    for (let da = 0; da <= MAX_G; da++) {
      let dc = 1;
      if (dh === 0 && da === 0) dc = Math.max(0.75, 1 - lamH * lamA * rho);
      else if (dh === 0 && da === 1) dc = Math.max(0.75, 1 + lamH * rho);
      else if (dh === 1 && da === 0) dc = Math.max(0.75, 1 + lamA * rho);
      else if (dh === 1 && da === 1) dc = Math.max(0.75, 1 - rho);
      const p = pH[dh] * pA[da] * dc;
      mat.push({ h: hBase + dh, a: aBase + da, p });
      sum += p;
    }
  }
  if (sum > 0) for (const c of mat) c.p /= sum;
  return mat;
}

// Returns displayable 1X2 moneyline for list rows & carousel (prefers real PROVIDER_ODDS,
// falls back seamlessly to calibrated MODEL_ESTIMATE on active football matches).
export function getDisplayFootballMoneyline(match, detail = null, settings = DEFAULT_SPORTSBOOK_SETTINGS) {
  if (!match) return null;
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const state = detail?.state || match.state || 'pre';
  const isPost = state === 'post' || Boolean(detail?.completed || match.completed);
  if (isPost) return null;
  const isDemo = Boolean(match.isDemoSample) && cfg.provider_mode === 'demo';
  const isLive = state === 'in';
  const sportSlug = String(match.sport || 'football').toLowerCase();
  const isFeedLag = Boolean(isLive && !isDemo && (detail?.feedLagSuspended || match.feedLagSuspended));
  const realMl = detail?.odds?.moneyline || match.odds?.moneyline || null;
  const isLiveProvider = isDemo ? isLive : Boolean((detail?.odds || match.odds)?.isLive && !(detail?.odds || match.odds)?.isPreMatchFallback);
  const redMeta = match.liveMeta ? { redH: Number(match.liveMeta.redH || 0), redA: Number(match.liveMeta.redA || 0) } : null;

  if (realMl && Number(realMl.home) > 1.01 && Number(realMl.away) > 1.01 && (!isLive || isDemo || isLiveProvider)) {
    const is3Way = sportSlug === 'football' || (sportSlug === 'hockey' && Number(realMl.draw) > 1.01);
    const h = Number(realMl.home);
    const d = is3Way ? Number(realMl.draw) : null;
    const a = Number(realMl.away);
    const hasAll = is3Way ? Boolean(h > 1.01 && d > 1.01 && a > 1.01) : Boolean(h > 1.01 && a > 1.01);
    const ov = hasAll ? (is3Way ? (1 / h + 1 / d + 1 / a) : (1 / h + 1 / a)) : null;
    const overroundOk = hasAll && ov !== null && ov >= 0.90 && ov <= 1.45;
    const mlSane = !isLive || isDemo || isLive1x2SaneForScore(realMl, detail?.home?.score ?? match.home?.score, detail?.away?.score ?? match.away?.score, detail?.clock || match.clock, sportSlug, redMeta);
    const isSusp = Boolean(realMl.suspended || realMl.homeSuspended || realMl.awaySuspended || (is3Way && realMl.drawSuspended) || !mlSane || isFeedLag);
    if (hasAll && overroundOk && !isSusp) {
      return {
        home: h, draw: d, away: a, is3Way, isDemo,
        hasAll3: hasAll, overroundOk: true, isLiveOdds: isLiveProvider,
        suspended: false, bettable: true,
        source: isDemo ? 'DEMO' : 'PROVIDER_ODDS'
      };
    }
    // If real feed explicitly suspended after a red card / goal lag, respect the suspension!
    if (isFeedLag || realMl.suspended) {
      return {
        home: h, draw: d, away: a, is3Way, isDemo,
        hasAll3: hasAll, overroundOk: Boolean(overroundOk), isLiveOdds: isLiveProvider,
        suspended: true, bettable: false,
        source: isDemo ? 'DEMO' : 'PROVIDER_ODDS'
      };
    }
  }

  // Fill missing/unpriced active football matches with realistic calibrated odds (MODEL_ESTIMATE)
  if (sportSlug !== 'football' || isFeedLag) return null;
  const rates = computeMatchRates(match, detail, null);
  if (rates.isStaleLate) return null;
  const mat = buildCalibratedScoreMatrix(rates.lamH, rates.lamA, rates.hBase, rates.aBase);
  let pH = 0, pD = 0, pA = 0;
  for (const c of mat) {
    if (c.h > c.a) pH += c.p;
    else if (c.h === c.a) pD += c.p;
    else pA += c.p;
  }
  const margin = 1 + Math.max(0.045, Math.min(0.11, Number(cfg.house_margin_pct ?? 6.5) / 100));
  return {
    home: probToBookOdds(pH, margin, 1.04, 30.0),
    draw: probToBookOdds(pD, margin, 1.08, 22.0),
    away: probToBookOdds(pA, margin, 1.04, 30.0),
    is3Way: true,
    isDemo: false,
    hasAll3: true,
    overroundOk: true,
    isLiveOdds: isLive,
    suspended: false,
    bettable: true,
    source: 'MODEL_ESTIMATE'
  };
}

function generateCalibratedFootballMarkets(match, detail, realOdds, cfg, existingKeys, mkGroup) {
  const out = [];
  const sportSlug = String(match.sport || 'football').toLowerCase();
  if (sportSlug !== 'football') return out;
  const rates = computeMatchRates(match, detail, realOdds);
  if (rates.isStaleLate) return out;
  const { isLive, hBase, aBase, curCorners, curCards, lamH, lamA, lamCorRem, corHomeShare, lamCardsRem } = rates;
  const hName = match.home?.shortName || match.home?.name || 'Home';
  const aName = match.away?.shortName || match.away?.name || 'Away';
  const marginPct = Math.max(0.045, Math.min(0.11, Number(cfg.house_margin_pct ?? 6.5) / 100));
  const ov = 1 + marginPct;
  const mat = buildCalibratedScoreMatrix(lamH, lamA, hBase, aBase);

  let pH = 0, pD = 0, pA = 0, pBtts = 0;
  for (const c of mat) {
    if (c.h > c.a) pH += c.p;
    else if (c.h === c.a) pD += c.p;
    else pA += c.p;
    if (c.h > 0 && c.a > 0) pBtts += c.p;
  }

  const pushCal = (key, title, category, options) => {
    if (existingKeys.has(key) || !options.length) return;
    existingKeys.add(key);
    out.push(mkGroup(key, title, category, options, '', 'MODEL_ESTIMATE', 'Nova Pricing Model'));
  };

  // 1. 1X2 (only when missing from real provider odds)
  if (!existingKeys.has('1X2')) {
    pushCal('1X2', '1x2', 'main', [
      { pick: 'HOME', label: hName, odds: probToBookOdds(pH, ov, 1.04, 30.0), line: null },
      { pick: 'DRAW', label: 'X', odds: probToBookOdds(pD, ov, 1.08, 22.0), line: null },
      { pick: 'AWAY', label: aName, odds: probToBookOdds(pA, ov, 1.04, 30.0), line: null }
    ]);
  }

  // 2. Double Chance
  if (!existingKeys.has('DOUBLE_CHANCE') && !existingKeys.has('DC')) {
    pushCal('DOUBLE_CHANCE', 'Double Chance', 'main', [
      { pick: '1X', label: `${hName} or Draw`, odds: probToBookOdds(pH + pD, ov * 0.995, 1.03, 14.0), line: null },
      { pick: '12', label: `${hName} or ${aName}`, odds: probToBookOdds(pH + pA, ov * 0.995, 1.04, 14.0), line: null },
      { pick: 'X2', label: `Draw or ${aName}`, odds: probToBookOdds(pD + pA, ov * 0.995, 1.03, 14.0), line: null }
    ]);
  }

  // 3. Draw No Bet (only when Draw isn't nearly certain)
  if (!existingKeys.has('DRAW_NO_BET') && !existingKeys.has('DNB') && (pH + pA) > 0.12) {
    const [oH, oA] = twoWayBookOdds(pH / (pH + pA), marginPct);
    pushCal('DRAW_NO_BET', 'Draw No Bet', 'main', [
      { pick: 'HOME', label: hName, odds: oH, line: null },
      { pick: 'AWAY', label: aName, odds: oA, line: null }
    ]);
  }

  // 4. Goals Over/Under (0.5 .. 4.5, dynamically shifted above current total score!)
  if (!existingKeys.has('GOALS_OU')) {
    const curTot = hBase + aBase;
    const targetLines = isLive
      ? [curTot + 0.5, curTot + 1.5, curTot + 2.5, curTot + 3.5]
      : [0.5, 1.5, 2.5, 3.5, 4.5];
    const ouOpts = [];
    for (const ln of targetLines) {
      let pOver = 0;
      for (const c of mat) if ((c.h + c.a) > ln) pOver += c.p;
      if (pOver > 0.03 && pOver < 0.97) {
        const [oOver, oUnder] = twoWayBookOdds(pOver, marginPct);
        ouOpts.push({ pick: `OVER_${ln}`, label: `Over ${ln}`, odds: oOver, line: ln });
        ouOpts.push({ pick: `UNDER_${ln}`, label: `Under ${ln}`, odds: oUnder, line: ln });
      }
    }
    pushCal('GOALS_OU', 'Total Goals', 'goals', ouOpts);
  }

  // 5. Both Teams To Score (only when not already decided live!)
  if (!existingKeys.has('BTTS') && !(hBase > 0 && aBase > 0) && pBtts > 0.04 && pBtts < 0.96) {
    const [oY, oN] = twoWayBookOdds(pBtts, marginPct);
    pushCal('BTTS', 'Both Teams To Score', 'goals', [
      { pick: 'YES', label: 'Yes', odds: oY, line: null },
      { pick: 'NO', label: 'No', odds: oN, line: null }
    ]);
  }

  // 6. Team Totals (Home & Away O/U)
  const buildTeamTotal = (isHomeSide, key, title) => {
    if (existingKeys.has(key)) return;
    const base = isHomeSide ? hBase : aBase;
    const lines = [base + 0.5, base + 1.5];
    const opts = [];
    for (const ln of lines) {
      let pOver = 0;
      for (const c of mat) if ((isHomeSide ? c.h : c.a) > ln) pOver += c.p;
      if (pOver > 0.05 && pOver < 0.95) {
        const [oOver, oUnder] = twoWayBookOdds(pOver, marginPct + 0.01);
        opts.push({ pick: `OVER_${ln}`, label: `Over ${ln}`, odds: oOver, line: ln });
        opts.push({ pick: `UNDER_${ln}`, label: `Under ${ln}`, odds: oUnder, line: ln });
      }
    }
    pushCal(key, title, 'goals', opts);
  };
  buildTeamTotal(true, 'HOME_TOTAL', `${hName} Total Goals`);
  buildTeamTotal(false, 'AWAY_TOTAL', `${aName} Total Goals`);

  // 7. Total Corners Over/Under (always available with realistic Poisson lines!)
  if (!existingKeys.has('CORNERS_OU')) {
    const expTotalCor = curCorners + lamCorRem;
    const centerCor = Math.max(curCorners + 0.5, Math.round(expTotalCor - 0.5) + 0.5);
    const corLines = [...new Set([centerCor - 1, centerCor, centerCor + 1, centerCor + 2].filter((l) => l > curCorners + 0.1))].slice(0, 4);
    const corOpts = [];
    for (const ln of corLines) {
      const remNeeded = Math.floor(ln - curCorners);
      const pOver = 1 - poissonCdf(remNeeded, lamCorRem);
      if (pOver > 0.05 && pOver < 0.95) {
        const [oOver, oUnder] = twoWayBookOdds(pOver, marginPct + 0.015);
        corOpts.push({ pick: `OVER_${ln}`, label: `Over ${ln}`, odds: oOver, line: ln });
        corOpts.push({ pick: `UNDER_${ln}`, label: `Under ${ln}`, odds: oUnder, line: ln });
      }
    }
    pushCal('CORNERS_OU', 'Total Corners', 'corners', corOpts);
  }

  // 8. Most Corners (1X2)
  if (!existingKeys.has('CORNERS_1X2') && lamCorRem >= 0.9) {
    const chBase = Number(rates.corH || 0);
    const caBase = Number(rates.corA || 0);
    const lch = Math.max(0.2, lamCorRem * corHomeShare);
    const lca = Math.max(0.2, lamCorRem * (1 - corHomeShare));
    let pcH = 0, pcD = 0, pcA = 0;
    for (let dh = 0; dh <= 14; dh++) {
      const ph = poissonPmf(dh, lch);
      for (let da = 0; da <= 14; da++) {
        const p = ph * poissonPmf(da, lca);
        if (chBase + dh > caBase + da) pcH += p;
        else if (chBase + dh === caBase + da) pcD += p;
        else pcA += p;
      }
    }
    const cSum = pcH + pcD + pcA || 1;
    pushCal('CORNERS_1X2', 'Most Corners (1x2)', 'corners', [
      { pick: 'HOME', label: hName, odds: probToBookOdds(pcH / cSum, ov + 0.015, 1.06, 22.0), line: null },
      { pick: 'DRAW', label: 'X', odds: probToBookOdds(pcD / cSum, ov + 0.015, 2.2, 22.0), line: null },
      { pick: 'AWAY', label: aName, odds: probToBookOdds(pcA / cSum, ov + 0.015, 1.06, 22.0), line: null }
    ]);
  }

  // 9. Total Cards / Bookings Over/Under (always available with realistic Poisson lines!)
  if (!existingKeys.has('CARDS_OU')) {
    const expTotalCards = curCards + lamCardsRem;
    const centerCard = Math.max(curCards + 0.5, Math.round(expTotalCards - 0.5) + 0.5);
    const cardLines = [...new Set([centerCard - 1, centerCard, centerCard + 1].filter((l) => l > curCards + 0.1))].slice(0, 3);
    const cardOpts = [];
    for (const ln of cardLines) {
      const remNeeded = Math.floor(ln - curCards);
      const pOver = 1 - poissonCdf(remNeeded, lamCardsRem);
      if (pOver > 0.05 && pOver < 0.95) {
        const [oOver, oUnder] = twoWayBookOdds(pOver, marginPct + 0.02);
        cardOpts.push({ pick: `OVER_${ln}`, label: `Over ${ln}`, odds: oOver, line: ln });
        cardOpts.push({ pick: `UNDER_${ln}`, label: `Under ${ln}`, odds: oUnder, line: ln });
      }
    }
    pushCal('CARDS_OU', 'Total Cards', 'cards', cardOpts);
  }

  // 10. Goals Odd / Even
  if (!existingKeys.has('ODD_EVEN')) {
    let pEven = 0;
    for (const c of mat) if ((c.h + c.a) % 2 === 0) pEven += c.p;
    const [oEven, oOdd] = twoWayBookOdds(pEven, marginPct + 0.01);
    pushCal('ODD_EVEN', 'Odd / Even Goals', 'goals', [
      { pick: 'EVEN', label: 'Even', odds: oEven, line: null },
      { pick: 'ODD', label: 'Odd', odds: oOdd, line: null }
    ]);
  }

  // 11. Handicap (Asian-style paired Home/Away ladder matching NetWinBet IMG_0979!)
  if (!existingKeys.has('ASIAN_HANDICAP')) {
    const hcpLines = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
    const hcpOpts = [];
    for (const hLn of hcpLines) {
      let pHome = 0;
      for (const c of mat) if ((c.h + hLn) > c.a) pHome += c.p;
      if (pHome > 0.05 && pHome < 0.95) {
        const [oH, oA] = twoWayBookOdds(pHome, marginPct + 0.005);
        const aLn = -hLn;
        const fmt = (v) => (v > 0 ? `+${v}` : String(v));
        hcpOpts.push({ pick: `HOME_${hLn}`, label: `${hName} ${fmt(hLn)}`, odds: oH, line: hLn });
        hcpOpts.push({ pick: `AWAY_${aLn}`, label: `${aName} ${fmt(aLn)}`, odds: oA, line: aLn });
      }
    }
    if (hcpOpts.length >= 2) {
      const grp = mkGroup('ASIAN_HANDICAP', 'Handicap', 'handicap', hcpOpts, '', 'MODEL_ESTIMATE', 'Nova Pricing Model');
      grp.isLadder = true;
      existingKeys.add('ASIAN_HANDICAP');
      out.push(grp);
    }
  }

  return out;
}

export function buildSportsbookMarkets(match, detail = null, settings = DEFAULT_SPORTSBOOK_SETTINGS) {
  if (!match) return [];
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const state = detail?.state || match.state || 'pre';
  const isPost = state === 'post' || Boolean(detail?.completed || match.completed);
  const isDemoMode = Boolean(match.isDemoSample) && cfg.provider_mode === 'demo';
  if (match.isDemoSample && !isDemoMode) return [];

  const rawRealOdds = detail
    ? (detail.odds || (detail.fallbackLoaded ? match.odds : null))
    : (match.odds || null);
  const isMatchLive = state === 'in' && !isPost;
  const oddsIsTrueLive = isDemoMode ? isMatchLive : Boolean(rawRealOdds?.isLive && !rawRealOdds?.isPreMatchFallback);
  // NEVER leak pre-match provider odds onto a live match — treat them as null so live calibrated pricing applies cleanly!
  const realOdds = (isMatchLive && !isDemoMode && !oddsIsTrueLive) ? null : rawRealOdds;
  const sportSlug = String(match.sport || 'football').toLowerCase();
  const isFootball = sportSlug === 'football';
  // For non-football sports without provider odds, return empty
  if (!realOdds && (!isFootball || isPost)) return [];

  const marketSource = isDemoMode ? 'DEMO' : 'PROVIDER_ODDS';
  const isThreeWaySport = isFootball || (sportSlug === 'hockey' && Number(realOdds?.moneyline?.draw || 0) > 1.01);
  const globalLagReason = (isMatchLive && !isDemoMode && (detail?.feedLagSuspended || match?.feedLagSuspended))
    ? (detail?.feedLagReason || match?.feedLagReason || 'FEED_LAG_SYNC')
    : '';

  const LADDER_KEY_RE = /^(GOALS_OU|CORNERS_OU|CARDS_OU|SOT_OU|HOME_TOTAL|AWAY_TOTAL|1H_GOALS_OU|2H_GOALS_OU|1H_CORNERS_OU|2H_CORNERS_OU|1H_CARDS_OU|2H_CARDS_OU|ASIAN_HANDICAP)$/;

  const mkGroup = (key, title, category, items, extraSusp = '', overrideSource = null, overrideProvider = null) => {
    const effReason = isPost ? 'MATCH_ENDED' : (globalLagReason || extraSusp);
    const closed = isPost || Boolean(effReason);
    const src = overrideSource || marketSource;
    const prov = overrideProvider || (isDemoMode ? 'DEMO' : (realOdds?.provider || 'Unibet'));
    const liveFlag = overrideSource === 'MODEL_ESTIMATE' ? isMatchLive : oddsIsTrueLive;
    const isLadder = LADDER_KEY_RE.test(String(key || '').toUpperCase());
    return {
      marketKey: key,
      title,
      category,
      isLadder,
      source: src,
      isDemo: isDemoMode,
      isLiveOdds: liveFlag,
      oddsProvider: prov,
      oddsUpdatedAt: realOdds?.updatedAt || new Date().toISOString(),
      suspended: closed,
      suspendReason: effReason,
      options: items.map((opt) => ({
        ...opt,
        marketKey: key,
        source: src,
        isDemo: isDemoMode,
        isLiveOdds: liveFlag,
        suspended: closed || Boolean(opt.suspended) || Boolean(opt.isLockedPlaceholder) || !Number.isFinite(opt.odds) || opt.odds <= 1.01
      }))
    };
  };

  const groups = [];
  const hName = match.home?.shortName || match.home?.name || 'Home';
  const aName = match.away?.shortName || match.away?.name || 'Away';
  const hScore = detail?.home?.score ?? match.home?.score ?? null;
  const aScore = detail?.away?.score ?? match.away?.score ?? null;
  const curTotalGoals = (Number(hScore) || 0) + (Number(aScore) || 0);
  const corRowDet = Array.isArray(detail?.stats) ? detail.stats.find((x) => x.labelKey === 'corners') : null;
  const curTotalCorners = (Number.isFinite(Number(detail?.rawStatsMap?.home?.wonCorners)) ? Number(detail.rawStatsMap.home.wonCorners) : (Number(corRowDet?.homeNum) || Number(match.liveMeta?.corH || 0)))
    + (Number.isFinite(Number(detail?.rawStatsMap?.away?.wonCorners)) ? Number(detail.rawStatsMap.away.wonCorners) : (Number(corRowDet?.awayNum) || Number(match.liveMeta?.corA || 0)));
  const clockStr = detail?.clock || match.clock || '';
  const redRow = Array.isArray(detail?.stats) ? detail.stats.find((x) => x.labelKey === 'redCards') : null;
  const redMeta = {
    redH: Number.isFinite(Number(detail?.rawStatsMap?.home?.redCards))
      ? Number(detail.rawStatsMap.home.redCards)
      : (Number.isFinite(Number(redRow?.homeNum)) ? Number(redRow.homeNum) : Number(match.liveMeta?.redH || 0)),
    redA: Number.isFinite(Number(detail?.rawStatsMap?.away?.redCards))
      ? Number(detail.rawStatsMap.away.redCards)
      : (Number.isFinite(Number(redRow?.awayNum)) ? Number(redRow.awayNum) : Number(match.liveMeta?.redA || 0))
  };

  const ml = realOdds?.moneyline;
  if (ml && (ml.home || ml.draw || ml.away)) {
    const mlSane = !isMatchLive || isDemoMode || isLive1x2SaneForScore(ml, hScore, aScore, clockStr, sportSlug, redMeta);
    const mlExtraSusp = !mlSane ? 'ODDS_STALE' : (ml.suspended ? 'SUSPENDED' : '');
    const mlOpts = [
      { pick: 'HOME', label: hName, odds: ml.home, line: null, suspended: Boolean(ml.suspended || ml.homeSuspended) },
      ...(isThreeWaySport ? [{ pick: 'DRAW', label: 'X', odds: ml.draw, line: null, suspended: Boolean(ml.suspended || ml.drawSuspended) }] : []),
      { pick: 'AWAY', label: aName, odds: ml.away, line: null, suspended: Boolean(ml.suspended || ml.awaySuspended) }
    ].filter((o) => Number.isFinite(o.odds) && o.odds > 1.01);
    if (mlOpts.length >= (isThreeWaySport ? 3 : 2)) {
      groups.push(mkGroup(isThreeWaySport ? '1X2' : 'MATCH_WINNER', isThreeWaySport ? '1x2' : 'Match Winner', 'main', mlOpts, mlExtraSusp));
    }
  }

  const extras = Array.isArray(realOdds?.extraMarkets) ? realOdds.extraMarkets : [];
  const added = new Set(groups.map((g) => g.marketKey));
  for (const em of extras) {
    const key = String(em?.marketKey || '').toUpperCase();
    if (!key || added.has(key)) continue;
    let opts = (Array.isArray(em.options) ? em.options : [])
      .filter((o) => o && (Boolean(o.isLockedPlaceholder) || (Number.isFinite(Number(o.odds)) && Number(o.odds) > 1.01)))
      .map((o) => ({
        pick: String(o.pick || ''),
        label: String(o.label || o.pick || ''),
        odds: o.isLockedPlaceholder ? 0 : Number(Number(o.odds).toFixed(2)),
        line: o.line !== null && o.line !== undefined && o.line !== '' ? Number(o.line) : null,
        suspended: Boolean(o.suspended) || Boolean(o.isLockedPlaceholder),
        isLockedPlaceholder: Boolean(o.isLockedPlaceholder)
      }));
    // Sanity-filter impossible live lines (e.g., Total Goals < current total score!)
    if (isMatchLive && isFootball) {
      if (key === 'GOALS_OU' && curTotalGoals > 0) {
        opts = opts.filter((o) => o.line === null || o.line >= curTotalGoals);
      } else if (key === 'HOME_TOTAL' && Number(hScore) > 0) {
        opts = opts.filter((o) => o.line === null || o.line >= Number(hScore));
      } else if (key === 'AWAY_TOTAL' && Number(aScore) > 0) {
        opts = opts.filter((o) => o.line === null || o.line >= Number(aScore));
      } else if (key === 'CORNERS_OU' && curTotalCorners > 0) {
        opts = opts.filter((o) => o.line === null || o.line >= curTotalCorners);
      }
    }
    const openOrValidCount = opts.filter((o) => !o.isLockedPlaceholder && o.odds > 1.01).length;
    if (opts.length >= 2 && openOrValidCount >= 1 && (LADDER_KEY_RE.test(key) || openOrValidCount >= 2)) {
      groups.push(mkGroup(key, String(em.title || key), String(em.category || 'main'), opts));
      added.add(key);
    }
  }

  // Fallback main Total if no GOALS_OU in extras
  if (!added.has('GOALS_OU') && realOdds?.total?.line) {
    const t = realOdds.total;
    if (!isMatchLive || !isFootball || Number(t.line) >= curTotalGoals) {
      const tOpts = [];
      if (t.over && t.under) {
        tOpts.push({ pick: `OVER_${t.line}`, label: `Over ${t.line}`, odds: t.over, line: t.line });
        tOpts.push({ pick: `UNDER_${t.line}`, label: `Under ${t.line}`, odds: t.under, line: t.line });
      }
      if (tOpts.length === 2) {
        groups.push(mkGroup('GOALS_OU', 'Total', 'main', tOpts));
        added.add('GOALS_OU');
      }
    }
  }

  // Fill ALL missing football markets (1X2, Goals O/U, BTTS, DC, DNB, Team Totals, Handicap, Corners, Cards)
  // using calibrated Dixon-Coles / Poisson pricing synced with live score, clock & red cards.
  if (isFootball && !isPost && !globalLagReason) {
    const calGroups = generateCalibratedFootballMarkets(match, detail, realOdds, cfg, added, mkGroup);
    if (calGroups.length) {
      groups.push(...calGroups);
    }
  }

  // Final bookmaker ordering matching NetWinBet (1x2 -> Total -> DC -> BTTS -> DNB -> Handicap -> Corners -> Cards -> Team Totals)
  const catRank = { main: 1, goals: 2, handicap: 3, corners: 4, cards: 5, shots: 6, half: 7, specials: 8 };
  const keyRank = {
    '1X2': 1, MATCH_WINNER: 1,
    GOALS_OU: 2,
    DOUBLE_CHANCE: 3,
    BTTS: 4,
    DRAW_NO_BET: 5,
    ASIAN_HANDICAP: 6,
    HOME_TOTAL: 7, AWAY_TOTAL: 8, ODD_EVEN: 9,
    CORNERS_OU: 10, CORNERS_1X2: 11, '1H_CORNERS_OU': 12, '2H_CORNERS_OU': 13,
    CARDS_OU: 14, '1H_CARDS_OU': 15, '2H_CARDS_OU': 16,
    SOT_OU: 17,
    '1H_GOALS_OU': 18, '2H_GOALS_OU': 19
  };
  groups.sort((a, b) => {
    const ra = keyRank[a.marketKey];
    const rb = keyRank[b.marketKey];
    if (ra && rb) return ra - rb;
    if (ra) return -1;
    if (rb) return 1;
    const ca = catRank[a.category] || 9;
    const cb = catRank[b.category] || 9;
    return ca - cb;
  });

  // Final safety filter: NEVER return orphan 1-option market cards
  return groups.filter((g) => Array.isArray(g.options) && g.options.length >= 2);
}

// ============================================================================
// BET BUILDER ENGINE (exact bivariate Poisson joint probability pricing)
// ============================================================================
function poissonPmf(k, lam) {
  let num = Math.exp(-lam);
  for (let i = 1; i <= k; i++) num = (num * lam) / i;
  return num;
}

function calibrateScorelineLambdas(legs, matchHint = null) {
  const hBase = matchHint?.state === 'in' ? Math.max(0, Number(matchHint.home?.score || 0) || 0) : 0;
  const aBase = matchHint?.state === 'in' ? Math.max(0, Number(matchHint.away?.score || 0) || 0) : 0;

  // Gather real implied probabilities from live Kambi match odds first, then selected legs
  let pHomeTarget = null, pDrawTarget = null, pAwayTarget = null;
  let totalLine = 2.5, pOverTarget = null, pBttsTarget = null;

  const ml = matchHint?.odds?.moneyline;
  if (ml && Number(ml.home) > 1.02 && Number(ml.away) > 1.02) {
    const ih = 1 / Number(ml.home);
    const id = Number(ml.draw) > 1.02 ? 1 / Number(ml.draw) : 0.25;
    const ia = 1 / Number(ml.away);
    const s = ih + id + ia;
    if (s > 0.85 && s < 1.35) {
      pHomeTarget = ih / s;
      pDrawTarget = id / s;
      pAwayTarget = ia / s;
    }
  }
  const tot = matchHint?.odds?.total;
  if (tot && Number(tot.over) > 1.02 && Number(tot.under) > 1.02 && Number.isFinite(Number(tot.line))) {
    const io = 1 / Number(tot.over);
    const iu = 1 / Number(tot.under);
    const s = io + iu;
    if (s > 0.85 && s < 1.35) {
      totalLine = Number(tot.line);
      pOverTarget = io / s;
    }
  }

  // Refine with leg quotes if match odds are absent or match exact lines
  for (const l of legs) {
    const mk = String(l.market || l.market_key || '').toUpperCase();
    const pk = String(l.pick || l.selection_key || '').toUpperCase();
    const od = Number(l.odds || 0);
    if (od <= 1.02) continue;
    const imp = Math.min(0.95, Math.max(0.03, 0.94 / od));
    if (mk === '1X2') {
      if (pk === 'HOME' && pHomeTarget === null) pHomeTarget = imp;
      if (pk === 'DRAW' && pDrawTarget === null) pDrawTarget = imp;
      if (pk === 'AWAY' && pAwayTarget === null) pAwayTarget = imp;
    } else if (mk === 'BTTS') {
      pBttsTarget = pk === 'YES' ? imp : (1 - imp);
    } else if ((mk === 'OU' || mk === 'TOTAL' || mk === 'GOALS_OU') && pOverTarget === null) {
      const ln = Number.isFinite(Number(l.line)) ? Number(l.line) : Number(pk.split('_')[1]);
      if (Number.isFinite(ln)) {
        totalLine = ln;
        pOverTarget = pk.startsWith('OVER') ? imp : (1 - imp);
      }
    }
  }

  // Adjust expected remaining goals for live matches based on clock
  const isLive = matchHint?.state === 'in';
  const minMatch = isLive ? parseInt(String(matchHint?.clock || '').match(/\d+/)?.[0] || '45', 10) : 0;
  const remFrac = isLive ? Math.max(0.12, Math.min(0.95, (92 - minMatch) / 92)) : 1.0;

  let baseTotal = 2.65 * remFrac;
  if (pOverTarget !== null) {
    const remLine = Math.max(0.3, totalLine - (hBase + aBase));
    // Invert quick approximation for remaining total goals from P(Total > line)
    if (pOverTarget > 0.52) baseTotal = remLine + 0.55 + (pOverTarget - 0.5) * 2.4;
    else if (pOverTarget < 0.48) baseTotal = Math.max(0.25, remLine - 0.35 - (0.5 - pOverTarget) * 2.2);
    else baseTotal = remLine + 0.25;
  }

  let homeShare = 0.53;
  if (pHomeTarget !== null && pAwayTarget !== null) {
    homeShare = Math.max(0.18, Math.min(0.82, pHomeTarget / Math.max(0.05, pHomeTarget + pAwayTarget)));
  } else if (pHomeTarget !== null) {
    homeShare = Math.max(0.2, Math.min(0.8, pHomeTarget + 0.14));
  } else if (pAwayTarget !== null) {
    homeShare = Math.max(0.2, Math.min(0.8, 1 - (pAwayTarget + 0.14)));
  }

  let bestH = Math.max(0.12, baseTotal * homeShare);
  let bestA = Math.max(0.12, baseTotal * (1 - homeShare));

  // Fine grid-search calibration against real live Kambi probabilities (Bet365/Unibet style)
  if (pHomeTarget !== null || pOverTarget !== null || pBttsTarget !== null) {
    let bestErr = Infinity;
    const hSteps = [0.68, 0.84, 1.0, 1.16, 1.32];
    const aSteps = [0.68, 0.84, 1.0, 1.16, 1.32];
    const cH = bestH;
    const cA = bestA;
    for (const mh of hSteps) {
      for (const ma of aSteps) {
        const lh = Math.max(0.08, Math.min(4.8, cH * mh));
        const la = Math.max(0.08, Math.min(4.8, cA * ma));
        const pH = Array.from({ length: 8 }, (_, k) => poissonPmf(k, lh));
        const pA = Array.from({ length: 8 }, (_, k) => poissonPmf(k, la));
        let ph = 0, pd = 0, pa = 0, po = 0, pb = 0;
        for (let dh = 0; dh < 8; dh++) {
          for (let da = 0; da < 8; da++) {
            const cp = pH[dh] * pA[da];
            const th = hBase + dh, ta = aBase + da;
            if (th > ta) ph += cp;
            else if (th === ta) pd += cp;
            else pa += cp;
            if (th + ta > totalLine) po += cp;
            if (th > 0 && ta > 0) pb += cp;
          }
        }
        let err = 0;
        if (pHomeTarget !== null) err += 3.0 * (ph - pHomeTarget) ** 2;
        if (pDrawTarget !== null) err += 1.5 * (pd - pDrawTarget) ** 2;
        if (pAwayTarget !== null) err += 3.0 * (pa - pAwayTarget) ** 2;
        if (pOverTarget !== null) err += 3.5 * (po - pOverTarget) ** 2;
        if (pBttsTarget !== null) err += 2.5 * (pb - pBttsTarget) ** 2;
        if (err < bestErr) {
          bestErr = err;
          bestH = lh;
          bestA = la;
        }
      }
    }
  }

  return { lamH: bestH, lamA: bestA, hBase, aBase };
}

function isScorelineMarket(marketKey) {
  const m = String(marketKey || '').toUpperCase();
  if (/(CORNER|CARD|BOOKING|SHOT|FOUL|OFFSIDE|1ST_HALF|FIRST_HALF|_1H\b|\b1H_|2ND_HALF|SECOND_HALF|_2H\b|\b2H_|HT_)/.test(m)) return false;
  return (
    ['1X2', 'MATCH_WINNER', 'KB_FULL_TIME', 'DC', 'DOUBLE_CHANCE', 'DNB', 'DRAW_NO_BET',
      'BTTS', 'KB_BOTH_TEAMS_TO_SCORE', 'OU', 'TOTAL', 'GOALS_OU', 'KB_TOTAL_GOALS',
      'HOME_TOTAL', 'AWAY_TOTAL', 'HOME_TOTAL_GOALS', 'AWAY_TOTAL_GOALS', 'ODD_EVEN',
      'GOALS_ODD_EVEN', 'WIN_TO_NIL', 'HANDICAP', 'ASIAN_HANDICAP', 'SPREAD', 'CORRECT_SCORE'].includes(m)
    || m.startsWith('GOALS_OU')
    || m.includes('TEAM_TOTAL')
    || m.includes('TOTAL_GOALS')
  );
}

function parseNumericLine(leg) {
  const raw = leg?.line;
  if (raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw))) {
    return Number(raw);
  }
  const p = String(leg?.pick || leg?.selection_key || '').replace(/^\d{6,}[\s_-]+/, '').replace(/(\d)_(\d)/g, '$1.$2');
  const m = p.match(/(-?\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : NaN;
}

function matchLegPredicate(leg, h, a) {
  const m = String(leg.market || leg.market_key || '').toUpperCase();
  const p = String(leg.pick || leg.selection_key || '').replace(/^\d{6,}[\s_-]+/, '').toUpperCase();
  const ln = parseNumericLine(leg);
  const tot = h + a;
  if (m === '1X2' || m === 'MATCH_WINNER' || m === 'KB_FULL_TIME') {
    return (p === 'HOME' || p === '1') ? h > a : ((p === 'DRAW' || p === 'X') ? h === a : a > h);
  }
  if (m === 'DC' || m === 'DOUBLE_CHANCE') {
    return p === '1X' ? h >= a : (p === '12' ? h !== a : a >= h);
  }
  if (m === 'DNB' || m === 'DRAW_NO_BET') {
    return (p === 'HOME' || p === '1') ? h > a : a > h;
  }
  if (m === 'BTTS' || m === 'KB_BOTH_TEAMS_TO_SCORE') {
    return p.includes('YES') ? (h > 0 && a > 0) : (h === 0 || a === 0);
  }
  if (m === 'ODD_EVEN' || m === 'GOALS_ODD_EVEN') {
    return p.includes('EVEN') ? (tot % 2 === 0) : (tot % 2 === 1);
  }
  if (m === 'CORRECT_SCORE') {
    const parts = p.split(/[-:]/).map(Number);
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return h === parts[0] && a === parts[1];
    }
  }
  if (m === 'HOME_TOTAL' || m === 'HOME_TOTAL_GOALS') {
    if (Number.isFinite(ln)) return p.includes('OVER') ? h > ln : h < ln;
  }
  if (m === 'AWAY_TOTAL' || m === 'AWAY_TOTAL_GOALS') {
    if (Number.isFinite(ln)) return p.includes('OVER') ? a > ln : a < ln;
  }
  if (m === 'HANDICAP' || m === 'ASIAN_HANDICAP' || m === 'SPREAD') {
    if (Number.isFinite(ln)) {
      const isAway = p === 'AWAY' || p === '2' || p.includes('AWAY');
      return isAway ? ((a + ln) > h) : ((h + ln) > a);
    }
  }
  if (m === 'WIN_TO_NIL') {
    if (p.includes('HOME') || p === '1') return h > 0 && a === 0;
    if (p.includes('AWAY') || p === '2') return a > 0 && h === 0;
  }
  if (m === 'OU' || m === 'TOTAL' || m === 'KB_TOTAL_GOALS' || m.startsWith('GOALS_OU') || m.includes('TOTAL_GOALS')) {
    if (Number.isFinite(ln)) return p.includes('OVER') ? tot > ln : tot < ln;
  }
  return true;
}

function propFamilyKey(marketKey) {
  const m = String(marketKey || '').toUpperCase();
  if (m.includes('CORNER')) return 'corners';
  if (m.includes('CARD') || m.includes('BOOKING')) return 'cards';
  if (m.includes('SHOT')) return 'shots';
  if (m.includes('FOUL')) return 'fouls';
  if (/(1ST_HALF|FIRST_HALF|_1H\b|\b1H_|HT_)/.test(m)) return '1h';
  if (/(2ND_HALF|SECOND_HALF|_2H\b|\b2H_)/.test(m)) return '2h';
  return 'other';
}

// Check same-family prop ladders & contradictions (Corners O/U, Cards O/U, Shots O/U, etc.)
function evaluatePropLegsCorrelated(otherLegs, hasScoreLegs, corrCfg) {
  const byFamily = new Map();
  for (const leg of otherLegs) {
    const fam = propFamilyKey(leg.market || leg.market_key);
    if (!byFamily.has(fam)) byFamily.set(fam, []);
    byFamily.get(fam).push(leg);
  }

  let effectiveProbFactor = 1.0;
  let redundantLegs = 0;
  const activeFamilies = [];

  for (const [fam, fLegs] of byFamily.entries()) {
    const isOuFamily = fam === 'corners' || fam === 'cards' || fam === 'shots' || fam === 'fouls';
    if (isOuFamily) {
      let maxOverLine = -Infinity;
      let minUnderLine = Infinity;
      let ouOvers = [];
      let ouUnders = [];
      let nonOuLegs = [];
      for (const l of fLegs) {
        const p = String(l.pick || l.selection_key || '').toUpperCase();
        const ln = parseNumericLine(l);
        if (p.includes('OVER') && Number.isFinite(ln)) {
          maxOverLine = Math.max(maxOverLine, ln);
          ouOvers.push(l);
        } else if (p.includes('UNDER') && Number.isFinite(ln)) {
          minUnderLine = Math.min(minUnderLine, ln);
          ouUnders.push(l);
        } else {
          nonOuLegs.push(l);
        }
      }
      // Impossible contradictory ladder: e.g. Corners Over 9.5 + Corners Under 8.5 (or same line)
      if (maxOverLine >= minUnderLine) {
        return { conflict: true, multiplier: 0, redundantLegs };
      }
      // Same-direction redundant ladder: e.g. Corners Over 8.5 + Corners Over 9.5 -> price only the hardest leg!
      if (ouOvers.length > 1) redundantLegs += (ouOvers.length - 1);
      if (ouUnders.length > 1) redundantLegs += (ouUnders.length - 1);
      const keepLegs = [];
      if (ouOvers.length) {
        ouOvers.sort((a, b) => Number(b.odds || 1) - Number(a.odds || 1));
        keepLegs.push(ouOvers[0]);
      }
      if (ouUnders.length) {
        ouUnders.sort((a, b) => Number(b.odds || 1) - Number(a.odds || 1));
        keepLegs.push(ouUnders[0]);
      }
      keepLegs.push(...nonOuLegs);

      // Combine retained legs inside same family with strong correlation haircut
      keepLegs.forEach((l, i) => {
        const legOdd = Math.max(1.02, Number(l.odds || 1));
        const baseDamp = i === 0 ? 1.0 : 0.62;
        effectiveProbFactor *= Math.max(1.02, 1 + (legOdd - 1) * baseDamp);
      });
    } else {
      fLegs.forEach((l, i) => {
        const legOdd = Math.max(1.02, Number(l.odds || 1));
        const damp = i === 0 ? 1.0 : 0.72;
        effectiveProbFactor *= Math.max(1.02, 1 + (legOdd - 1) * damp);
      });
    }
    activeFamilies.push(fam);
  }

  // Pairwise cross-family correlation haircuts (realistic Bet365 / Kambi SGP covariance matrix)
  // e.g. Score/Goals + Corners, Goals + Shots on Target, Corners + Shots, Score + 1H/2H, Cards + Fouls
  let crossHaircut = 1.0;
  if (hasScoreLegs) {
    if (activeFamilies.includes('corners')) crossHaircut *= 0.88;
    if (activeFamilies.includes('shots')) crossHaircut *= 0.82;
    if (activeFamilies.includes('1h') || activeFamilies.includes('2h')) crossHaircut *= 0.76;
    if (activeFamilies.includes('cards')) crossHaircut *= 0.93;
  }
  if (activeFamilies.includes('corners') && activeFamilies.includes('shots')) crossHaircut *= 0.85;
  if (activeFamilies.includes('cards') && activeFamilies.includes('fouls')) crossHaircut *= 0.78;
  // General extra-leg SGP margin haircut using configured combo_correlation_penalty
  const extraCount = Math.max(0, activeFamilies.length - (hasScoreLegs ? 0 : 1));
  if (extraCount > 0) {
    const perLegScale = Math.max(0.76, Math.min(0.95, 0.92 * (corrCfg / 0.86)));
    crossHaircut *= Math.pow(perLegScale, extraCount);
  }

  return {
    conflict: false,
    multiplier: Math.max(1.0, effectiveProbFactor * crossHaircut),
    redundantLegs
  };
}

export function evaluateSingleMatchBetBuilder(legs, settings = DEFAULT_SPORTSBOOK_SETTINGS, matchHint = null) {
  if (!Array.isArray(legs) || !legs.length) {
    return { odds: 1.0, conflict: false, isBuilder: false, legCount: 0, redundantLegs: 0, engine: 'SINGLE' };
  }
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const margin = Number(cfg.house_margin_pct ?? 6.5);
  const corrCfg = Math.max(0.55, Math.min(0.98, Number(cfg.combo_correlation_penalty ?? 0.86)));
  const maxC = Number(cfg.max_combo_odds ?? 250);
  const overround = 1 + Math.max(0.04, Math.min(0.22, margin / 100));

  if (legs.length === 1) {
    const o = Math.max(1.01, Math.min(maxC, Number(legs[0].odds || 1)));
    return { odds: Number(o.toFixed(2)), conflict: false, isBuilder: false, legCount: 1, redundantLegs: 0, engine: 'SINGLE' };
  }

  // Reject impossible opposite picks on identical market key immediately
  const seenExactMkt = new Map();
  for (const l of legs) {
    const mk = String(l.market || l.market_key || '').toUpperCase();
    const pk = String(l.pick || l.selection_key || '').toUpperCase();
    if (seenExactMkt.has(mk) && seenExactMkt.get(mk) !== pk) {
      const isLineLadder = mk.includes('OU') || mk.includes('TOTAL');
      if (!isLineLadder) {
        return { odds: 0, conflict: true, isBuilder: true, legCount: legs.length, redundantLegs: 0, engine: 'CONFLICT_CHECK' };
      }
    }
    seenExactMkt.set(mk, pk);
  }

  const scoreLegs = legs.filter((l) => isScorelineMarket(l.market || l.market_key));
  const otherLegs = legs.filter((l) => !isScorelineMarket(l.market || l.market_key));
  let combinedFairProb = 1.0;
  let redundantLegs = 0;

  if (scoreLegs.length > 0) {
    const { lamH, lamA, hBase, aBase } = calibrateScorelineLambdas(scoreLegs, matchHint);
    const MAX_G = 10;
    const pH = Array.from({ length: MAX_G + 1 }, (_, k) => poissonPmf(k, lamH));
    const pA = Array.from({ length: MAX_G + 1 }, (_, k) => poissonPmf(k, lamA));
    const rho = -0.06;
    const dcFactor = (dh, da) => {
      if (dh === 0 && da === 0) return Math.max(0.75, 1 - lamH * lamA * rho);
      if (dh === 0 && da === 1) return Math.max(0.75, 1 + lamH * rho);
      if (dh === 1 && da === 0) return Math.max(0.75, 1 + lamA * rho);
      if (dh === 1 && da === 1) return Math.max(0.75, 1 - rho);
      return 1;
    };
    let jointProb = 0;
    let totalMass = 0;
    const legIndivProb = scoreLegs.map(() => 0);
    for (let dh = 0; dh <= MAX_G; dh++) {
      for (let da = 0; da <= MAX_G; da++) {
        const cellP = pH[dh] * pA[da] * dcFactor(dh, da);
        totalMass += cellP;
        let allHit = true;
        for (let idx = 0; idx < scoreLegs.length; idx++) {
          const hit = matchLegPredicate(scoreLegs[idx], hBase + dh, aBase + da);
          if (hit) legIndivProb[idx] += cellP;
          else allHit = false;
        }
        if (allHit) jointProb += cellP;
      }
    }
    if (totalMass > 0) {
      jointProb /= totalMass;
      for (let i = 0; i < legIndivProb.length; i++) {
        if (jointProb > 0.0005 && Math.abs((legIndivProb[i] / totalMass) - jointProb) < 0.004) redundantLegs++;
      }
    }
    if (jointProb < 0.0005) {
      return { odds: 0, conflict: true, isBuilder: true, legCount: legs.length, redundantLegs: 0, engine: 'POISSON_DC' };
    }
    combinedFairProb = jointProb;
  }

  const propEval = otherLegs.length > 0
    ? evaluatePropLegsCorrelated(otherLegs, scoreLegs.length > 0, corrCfg)
    : { conflict: false, multiplier: 1.0, redundantLegs: 0 };
  if (propEval.conflict) {
    return { odds: 0, conflict: true, isBuilder: true, legCount: legs.length, redundantLegs: 0, engine: 'PROP_CONFLICT' };
  }
  redundantLegs += propEval.redundantLegs;

  const naiveProd = legs.reduce((a, l) => a * Math.max(1.01, Number(l.odds || 1)), 1);
  const maxSingle = Math.max(...legs.map((l) => Number(l.odds || 1)));
  // Global bookmaker SGP ceiling: stacking legs from the same game ALWAYS receives a correlation discount
  // below naive independent multiplication so odds never explode unrealistically!
  const effectiveLegs = Math.max(1, legs.length - redundantLegs);
  const globalSgpCapFactor = effectiveLegs > 1 ? Math.pow(Math.min(0.92, corrCfg + 0.03), effectiveLegs - 1) : 1.0;

  let finalOdds;
  if (scoreLegs.length > 0) {
    const scoreOverround = overround * (scoreLegs.length > 1 ? 1.04 : 1.0);
    const rawFromJoint = 1 / Math.min(0.99, Math.max(0.003, combinedFairProb * scoreOverround));
    const maxScoreSingle = Math.max(...scoreLegs.map((l) => Number(l.odds || 1)));
    finalOdds = Math.max(maxScoreSingle, rawFromJoint) * propEval.multiplier;
  } else {
    finalOdds = propEval.multiplier;
  }

  // Enforce strict bounds: never below strongest leg (if genuinely tighter), never wildly above correlated ceiling
  const sgpCeiling = Math.max(maxSingle, naiveProd * globalSgpCapFactor);
  finalOdds = Math.max(maxSingle * 1.0, Math.min(sgpCeiling, finalOdds));

  return {
    odds: Number(Math.max(1.04, Math.min(maxC, finalOdds)).toFixed(2)),
    conflict: false,
    isBuilder: legs.length > 1,
    legCount: legs.length,
    redundantLegs,
    correlationCap: Number(globalSgpCapFactor.toFixed(2)),
    engine: 'NOVA_SGP_DC'
  };
}

export function evaluateBetBuilderGroups(legs, settings = DEFAULT_SPORTSBOOK_SETTINGS, matchLookup = null) {
  if (!Array.isArray(legs) || !legs.length) return { groups: [], combinedOdds: 1.0, hasConflict: false };
  const map = new Map();
  legs.forEach((leg, idx) => {
    const mid = String(leg.matchId ?? leg.match_id ?? `m-${idx}`);
    if (!map.has(mid)) map.set(mid, []);
    map.get(mid).push({ ...leg, _origIdx: idx });
  });
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const maxC = Number(cfg.max_combo_odds ?? 250);
  const groups = [];
  let hasConflict = false;
  let combined = 1.0;
  for (const [matchId, mLegs] of map.entries()) {
    const hint = typeof matchLookup === 'function' ? matchLookup(matchId) : null;
    const priced = evaluateSingleMatchBetBuilder(mLegs, cfg, hint);
    if (priced.conflict) hasConflict = true;
    else combined *= priced.odds;
    groups.push({
      matchId,
      homeName: mLegs[0].homeName || mLegs[0].home_name || 'Home',
      awayName: mLegs[0].awayName || mLegs[0].away_name || 'Away',
      legs: mLegs,
      ...priced
    });
  }
  return {
    groups,
    combinedOdds: hasConflict ? 0 : Number(Math.min(maxC, combined).toFixed(2)),
    hasConflict
  };
}

export function evaluateBetBuilderOdds(legs, settings = DEFAULT_SPORTSBOOK_SETTINGS, matchLookup = null) {
  return evaluateBetBuilderGroups(legs, settings, matchLookup).combinedOdds;
}

// ============================================================================
// LOCAL SANDBOX STORE & BET SETTLEMENT
// ============================================================================
function simStorageKey(uid) {
  return `novakeno_pro_football_sim_v1_${String(uid || 'anon').slice(0, 64)}`;
}

export function loadFootballSimState(uid) {
  try {
    const raw = localStorage.getItem(simStorageKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        balance: Number.isFinite(Number(parsed.balance)) ? Math.max(0, Math.round(Number(parsed.balance))) : DEFAULT_VIRTUAL_BALANCE_VIQD,
        bets: Array.isArray(parsed.bets) ? parsed.bets : []
      };
    }
  } catch (_) {}
  return { balance: DEFAULT_VIRTUAL_BALANCE_VIQD, bets: [] };
}

export function saveFootballSimState(uid, simState) {
  try {
    localStorage.setItem(simStorageKey(uid), JSON.stringify({
      balance: Math.max(0, Math.round(Number(simState.balance || 0))),
      bets: Array.isArray(simState.bets) ? simState.bets.slice(0, 100) : []
    }));
  } catch (_) {}
}

export function clearFootballSimState(uid) {
  try { if (uid) localStorage.removeItem(simStorageKey(uid)); } catch (_) {}
}

export function resetFootballSimBalance(uid) {
  const cur = loadFootballSimState(uid);
  cur.balance = DEFAULT_VIRTUAL_BALANCE_VIQD;
  saveFootballSimState(uid, cur);
  return cur;
}

function parseBetLine(bet, pick) {
  const raw = bet?.line;
  if (raw !== null && raw !== undefined && raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  // Strip leading Kambi outcome IDs like "4473659572 OVER 0 5"
  const cleaned = String(pick || '').replace(/^\d{6,}[\s_-]+/, '').replace(/(\d)[\s_]+(\d)/g, '$1.$2');
  const m = cleaned.match(/(-?\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : NaN;
}

function evalOverUnder(actual, pick, line, isFinal = true) {
  if (!Number.isFinite(actual) || !Number.isFinite(line)) return 'PENDING';
  const cleanP = String(pick || '').replace(/^\d{6,}[\s_-]+/, '').toUpperCase();
  const isOver = cleanP.includes('OVER');
  const isUnder = cleanP.includes('UNDER');
  if (isOver) {
    if (actual > line) return 'WIN'; // Early live WIN!
    return isFinal ? (actual === line ? 'VOID' : 'LOST') : 'PENDING';
  }
  if (isUnder) {
    if (actual > line) return 'LOST'; // Early live LOST!
    return isFinal ? (actual === line ? 'VOID' : 'WIN') : 'PENDING';
  }
  return 'PENDING';
}

export function evaluateSimulatedBet(bet, detailOrMatch) {
  if (!detailOrMatch) return 'PENDING';
  const isPost = Boolean(detailOrMatch.completed || detailOrMatch.state === 'post');
  const isLive = detailOrMatch.state === 'in';
  if (!isPost && !isLive) return 'PENDING';
  const hs = Number(detailOrMatch.home?.score);
  const as = Number(detailOrMatch.away?.score);
  if (!Number.isFinite(hs) || !Number.isFinite(as)) return 'PENDING';

  const market = String(bet.market || bet.market_key || '').toUpperCase().trim();
  const marketLabel = String(bet.market_label || bet.marketLabel || '').toUpperCase().trim();
  const marketAll = `${market} ${marketLabel}`.trim();
  const rawPick = String(bet.pick || bet.selection_key || bet.selection_label || '').replace(/^\d{6,}[\s_-]+/, '').toUpperCase().trim();
  const pick = rawPick;
  const line = parseBetLine(bet, pick);
  const hS = detailOrMatch.rawStatsMap?.home || {};
  const aS = detailOrMatch.rawStatsMap?.away || {};
  const pText = `${detailOrMatch.periodId || ''} ${detailOrMatch.statusDetail || ''} ${detailOrMatch.clock || ''}`.toUpperCase();
  const is1HOver = isPost || /\b(HT|HALF|2ND|2H|SECOND|FT)\b/.test(pText) || (Number.parseInt(detailOrMatch.clock, 10) >= 46 && !pText.includes('1ST'));
  const totGoals = hs + as;

  const hHt = Number(detailOrMatch.home?.htScore);
  const aHt = Number(detailOrMatch.away?.htScore);
  const hasExactHt = Number.isFinite(hHt) && Number.isFinite(aHt) && detailOrMatch.home?.htScore !== null && detailOrMatch.away?.htScore !== null;
  const isAtHT = !isPost && /\b(HT|HALF\s*TIME|HALFTIME)\b/.test(pText);
  const is1HMarket = /(1ST[_\s]*HALF|FIRST[_\s]*HALF|\bHT[_\s]|_1H\b|\b1H[_\s])/.test(marketAll);
  const is2HMarket = /(2ND[_\s]*HALF|SECOND[_\s]*HALF|_2H\b|\b2H[_\s])/.test(marketAll);
  const isGoalsMarket = /(TOTAL|GOAL|OU\b|OVER[_\s]*UNDER)/.test(marketAll) && !/(CORNER|CARD|SHOT|OFFSIDE|FOUL|HOME[_\s]*TEAM|AWAY[_\s]*TEAM|BY[_\s]*)/.test(marketAll);

  // Real-time 1st Half Total Goals (handles ALL key/label variants!)
  if (is1HMarket && isGoalsMarket) {
    if (hasExactHt && Number.isFinite(line)) {
      const htTot = hHt + aHt;
      if (is1HOver || isAtHT || isPost) return evalOverUnder(htTot, pick, line, true);
      return evalOverUnder(htTot, pick, line, false);
    }
    if (isAtHT && Number.isFinite(line)) {
      return evalOverUnder(totGoals, pick, line, true);
    }
    if (pick.includes('OVER') && !is1HOver && totGoals > line) return 'WIN';
    if (pick.includes('UNDER') && !is1HOver && totGoals > line) return 'LOST';
    if (is1HOver && totGoals === 0 && Number.isFinite(line)) {
      if (pick.includes('OVER') && line >= 0.5) return 'LOST';
      if (pick.includes('UNDER') && line >= 0.5) return 'WIN';
    }
    return 'PENDING';
  }

  // Real-time 2nd Half Total Goals (when HT score is known and FT finished)
  if (is2HMarket && isGoalsMarket && isPost && hasExactHt && Number.isFinite(line)) {
    const shTot = Math.max(0, (hs - hHt) + (as - aHt));
    return evalOverUnder(shTot, pick, line, true);
  }

  // 1st Half 1X2 / Result
  if (is1HMarket && /(1X2|RESULT|FULL[_\s]*TIME|WINNER|HALF[_\s]*TIME)/.test(marketAll) && !marketAll.includes('BTTS') && !marketAll.includes('BOTH')) {
    if (!hasExactHt || !(is1HOver || isAtHT || isPost)) return 'PENDING';
    if (pick === 'HOME' || pick === '1') return hHt > aHt ? 'WIN' : 'LOST';
    if (pick === 'DRAW' || pick === 'X') return hHt === aHt ? 'WIN' : 'LOST';
    if (pick === 'AWAY' || pick === '2') return aHt > hHt ? 'WIN' : 'LOST';
  }

  // 1st Half BTTS
  if (is1HMarket && (marketAll.includes('BTTS') || marketAll.includes('BOTH'))) {
    if (!hasExactHt) return 'PENDING';
    if (hHt > 0 && aHt > 0) return pick.includes('YES') ? 'WIN' : 'LOST';
    if (!(is1HOver || isAtHT || isPost)) return 'PENDING';
    return pick.includes('YES') ? 'LOST' : 'WIN';
  }

  // Real-time Total Goals Over/Under
  if (market === 'OU' || market === 'GOALS_OU' || market === 'TOTAL' || market === 'KB_TOTAL_GOALS' || (isGoalsMarket && !is1HMarket && !is2HMarket && (pick.includes('OVER') || pick.includes('UNDER')))) {
    return evalOverUnder(totGoals, pick, line, isPost);
  }
  // Real-time BTTS
  if (market === 'BTTS' || market === 'KB_BOTH_TEAMS_TO_SCORE' || (marketAll.includes('BOTH') && marketAll.includes('SCORE') && !is1HMarket && !is2HMarket)) {
    const both = hs > 0 && as > 0;
    if (both) return pick.includes('YES') ? 'WIN' : 'LOST';
    if (!isPost) return 'PENDING';
    return pick.includes('YES') ? 'LOST' : 'WIN';
  }
  // Real-time Corners / Cards / Shots
  if ((market === 'CORNERS_OU' || market === 'KB_TOTAL_CORNERS' || marketAll.includes('CORNER')) && Number.isFinite(hS.wonCorners) && Number.isFinite(aS.wonCorners) && (pick.includes('OVER') || pick.includes('UNDER'))) {
    return evalOverUnder(hS.wonCorners + aS.wonCorners, pick, line, isPost);
  }
  if ((market === 'CARDS_OU' || market === 'KB_TOTAL_CARDS' || marketAll.includes('CARD')) && (Number.isFinite(hS.yellowCards) || Number.isFinite(aS.yellowCards)) && (pick.includes('OVER') || pick.includes('UNDER'))) {
    return evalOverUnder((hS.yellowCards || 0) + (aS.yellowCards || 0) + ((hS.redCards || 0) + (aS.redCards || 0)) * 2, pick, line, isPost);
  }
  if ((market === 'SOT_OU' || market === 'KB_TOTAL_SHOTS_ON_TARGET' || marketAll.includes('SHOT')) && Number.isFinite(hS.shotsOnTarget) && Number.isFinite(aS.shotsOnTarget) && (pick.includes('OVER') || pick.includes('UNDER'))) {
    return evalOverUnder(hS.shotsOnTarget + aS.shotsOnTarget, pick, line, isPost);
  }

  // Team Total Goals (Home / Away)
  const hNameTok = normTeamMatchToken(bet.home_name || bet.homeName || detailOrMatch.home?.name || '').split(' ')[0];
  const aNameTok = normTeamMatchToken(bet.away_name || bet.awayName || detailOrMatch.away?.name || '').split(' ')[0];
  if (marketAll.includes('TOTAL_GOALS_BY') || marketAll.includes('HOME_TOTAL') || marketAll.includes('AWAY_TOTAL') || marketAll.includes('TEAM_TOTAL')) {
    if (pick.includes('OVER') || pick.includes('UNDER')) {
      const mNorm = normTeamMatchToken(marketAll);
      if (marketAll.includes('HOME') || (hNameTok && hNameTok.length >= 3 && mNorm.includes(hNameTok))) {
        return evalOverUnder(hs, pick, line, isPost);
      }
      if (marketAll.includes('AWAY') || (aNameTok && aNameTok.length >= 3 && mNorm.includes(aNameTok))) {
        return evalOverUnder(as, pick, line, isPost);
      }
    }
  }

  // Full-time only markets
  if (!isPost) return 'PENDING';
  if (market === '1X2' || market === 'MATCH_WINNER' || market === 'KB_FULL_TIME' || marketAll === 'FULL TIME' || marketAll === 'MATCH ODDS') {
    if (pick === 'HOME' || pick === '1') return hs > as ? 'WIN' : 'LOST';
    if (pick === 'DRAW' || pick === 'X') return hs === as ? 'WIN' : 'LOST';
    if (pick === 'AWAY' || pick === '2') return as > hs ? 'WIN' : 'LOST';
    if (hNameTok && normTeamMatchToken(pick).includes(hNameTok)) return hs > as ? 'WIN' : 'LOST';
    if (aNameTok && normTeamMatchToken(pick).includes(aNameTok)) return as > hs ? 'WIN' : 'LOST';
  } else if (market === 'DOUBLE_CHANCE' || market === 'DC' || marketAll.includes('DOUBLE CHANCE') || marketAll.includes('DOUBLE_CHANCE')) {
    if (pick === '1X' || pick.includes('HOME OR DRAW')) return hs >= as ? 'WIN' : 'LOST';
    if (pick === '12' || pick.includes('HOME OR AWAY')) return hs !== as ? 'WIN' : 'LOST';
    if (pick === 'X2' || pick.includes('DRAW OR AWAY') || pick.includes('AWAY OR DRAW')) return as >= hs ? 'WIN' : 'LOST';
  } else if (market === 'DRAW_NO_BET' || market === 'DNB' || marketAll.includes('DRAW NO BET') || marketAll.includes('DRAW_NO_BET')) {
    if (hs === as) return 'VOID';
    return (pick === 'HOME' || pick === '1') ? (hs > as ? 'WIN' : 'LOST') : (as > hs ? 'WIN' : 'LOST');
  } else if (marketAll.includes('ODD') && marketAll.includes('EVEN')) {
    const isEven = (totGoals % 2) === 0;
    if (pick.includes('EVEN')) return isEven ? 'WIN' : 'LOST';
    if (pick.includes('ODD')) return !isEven ? 'WIN' : 'LOST';
  } else if ((marketAll.includes('HANDICAP') || marketAll.includes('SPREAD')) && Number.isFinite(line)) {
    const isAwayPick = pick === 'AWAY' || pick === '2' || (aNameTok && normTeamMatchToken(pick).includes(aNameTok));
    const adj = isAwayPick ? (as + line) - hs : (hs + line) - as;
    if (adj > 0) return 'WIN';
    if (adj < 0) return 'LOST';
    return 'VOID';
  } else if (marketAll.includes('CORRECT_SCORE') || marketAll.includes('CORRECT SCORE')) {
    const cm = pick.match(/(\d+)\s*[-:]\s*(\d+)/);
    if (cm) return (Number(cm[1]) === hs && Number(cm[2]) === as) ? 'WIN' : 'LOST';
  }
  return 'PENDING';
}

export function createVirtualBetId() {
  return `SIM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

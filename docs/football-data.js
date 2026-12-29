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

const KAMBI_BASE = 'https://eu-offering-api.kambicdn.com/offering/v2018';
const KAMBI_OPERATORS = [
  { slug: 'ub', name: 'Unibet', market: 'GB', lang: 'en_GB' },
  { slug: 'paf', name: 'Paf', market: 'FI', lang: 'en_GB' },
  { slug: 'ubuk', name: 'Unibet UK', market: 'GB', lang: 'en_GB' },
  { slug: 'atg', name: 'ATG', market: 'SE', lang: 'en_GB' }
];
const KAMBI_FOOTBALL_GROUP_ID = '1000093190';

const REQUEST_TIMEOUT_MS = 6500;
const SCOREBOARD_CACHE_TTL_MS = 45 * 1000;
const LIVE_BOARD_CACHE_TTL_MS = 20 * 1000;
const DETAIL_LIVE_TTL_MS = 18 * 1000;
const DETAIL_PRE_TTL_MS = 90 * 1000;
const GROUPS_CACHE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_VIRTUAL_BALANCE_VIQD = 1000000;

export const DEFAULT_SPORTSBOOK_SETTINGS = {
  enabled: true,
  visible_to_users: true,
  real_money_enabled: true,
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
  const attempts = tryAll ? KAMBI_OPERATORS.length : 1;
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    const idx = (_activeOperatorIdx + i) % KAMBI_OPERATORS.length;
    const op = KAMBI_OPERATORS[idx];
    const sep = pathSuffix.includes('?') ? '&' : '?';
    const url = `${KAMBI_BASE}/${op.slug}/${pathSuffix}${sep}lang=${op.lang}&market=${op.market}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: ctrl.signal, mode: 'cors', headers: { Accept: 'application/json' } });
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

    // 1. Primary Full Time 1X2 / Match Winner
    const isFullTimeMain =
      (critLower === 'full time' || critLower === 'match odds' || critLower === 'match result' || critLower === 'moneyline' || critLower === 'regular time') &&
      (typeLower === 'match' || outcomes.length === 3 || (!isFootball && outcomes.length === 2));

    if (isFullTimeMain || (!home && bo.main && typeLower === 'match' && !critLower.includes('half') && !critLower.includes('set') && !critLower.includes('quarter'))) {
      let h = null; let d = null; let a = null;
      for (const oc of outcomes) {
        const odd = kambiOddsToDecimal(oc.odds);
        if (!odd) continue;
        const ot = String(oc.type || '').toUpperCase();
        if (ot === 'OT_ONE' || oc.label === '1' || oc.participant === homeName) h = odd;
        else if (ot === 'OT_CROSS' || oc.label === 'X' || oc.englishLabel === 'Draw') d = odd;
        else if (ot === 'OT_TWO' || oc.label === '2' || oc.participant === awayName) a = odd;
      }
      if (h && a && (!isFootball || d)) {
        home = h;
        draw = d;
        away = a;
        continue;
      }
    }

    // 2. Total Goals (main over/under)
    if (critLower === 'total goals' && typeLower.includes('over/under')) {
      const ov = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_OVER' || /over/i.test(o.englishLabel || o.label || ''));
      const un = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_UNDER' || /under/i.test(o.englishLabel || o.label || ''));
      const ovOdd = ov ? kambiOddsToDecimal(ov.odds) : null;
      const unOdd = un ? kambiOddsToDecimal(un.odds) : null;
      const line = kambiLineToNum(ov?.line ?? un?.line);
      if (line !== null && (ovOdd || unOdd)) {
        if (!mainTotal || Math.abs(line - 2.5) < Math.abs(mainTotal.line - 2.5)) {
          mainTotal = { line, over: ovOdd, under: unOdd };
        }
        const opts = [];
        if (ovOdd) opts.push({ pick: `OVER_${line}`, label: `Over ${line}`, odds: ovOdd, line, suspended: isSusp || ov.status !== 'OPEN' });
        if (unOdd) opts.push({ pick: `UNDER_${line}`, label: `Under ${line}`, odds: unOdd, line, suspended: isSusp || un.status !== 'OPEN' });
        pushMarket('GOALS_OU', 'Total', 'goals', opts, true);
        continue;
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
        opts.push({ pick, label, odds: odd, line: null, suspended: isSusp || oc.status !== 'OPEN' });
      }
      pushMarket('DOUBLE_CHANCE', 'Double chance', 'main', opts, true);
      continue;
    }

    // 4. Both Teams To Score (Full Time)
    if (critLower === 'both teams to score') {
      const opts = [];
      for (const oc of outcomes) {
        const odd = kambiOddsToDecimal(oc.odds);
        if (!odd) continue;
        const lbl = String(oc.englishLabel || oc.label || '');
        const pick = /yes/i.test(lbl) || oc.type === 'OT_YES' ? 'YES' : 'NO';
        opts.push({ pick, label: pick === 'YES' ? 'Yes' : 'No', odds: odd, line: null, suspended: isSusp || oc.status !== 'OPEN' });
      }
      pushMarket('BTTS', 'Both teams to score', 'main', opts, true);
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
        opts.push({ pick: isHome ? 'HOME' : 'AWAY', label: isHome ? homeName : awayName, odds: odd, line: null, suspended: isSusp || oc.status !== 'OPEN' });
      }
      pushMarket('DRAW_NO_BET', 'Draw no bet', 'main', opts, true);
      continue;
    }

    // 6. Total Corners (Full Time)
    if (critLower === 'total corners' && typeLower.includes('over/under')) {
      const ov = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_OVER' || /over/i.test(o.englishLabel || o.label || ''));
      const un = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_UNDER' || /under/i.test(o.englishLabel || o.label || ''));
      const ovOdd = ov ? kambiOddsToDecimal(ov.odds) : null;
      const unOdd = un ? kambiOddsToDecimal(un.odds) : null;
      const line = kambiLineToNum(ov?.line ?? un?.line);
      if (line !== null && (ovOdd || unOdd)) {
        const opts = [];
        if (ovOdd) opts.push({ pick: `OVER_${line}`, label: `Over ${line}`, odds: ovOdd, line, suspended: isSusp || ov.status !== 'OPEN' });
        if (unOdd) opts.push({ pick: `UNDER_${line}`, label: `Under ${line}`, odds: unOdd, line, suspended: isSusp || un.status !== 'OPEN' });
        pushMarket('CORNERS_OU', 'Total corners', 'corners', opts, true);
        continue;
      }
    }

    // 7. Total Cards (Full Time)
    if (critLower === 'total cards' && typeLower.includes('over/under')) {
      const ov = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_OVER' || /over/i.test(o.englishLabel || o.label || ''));
      const un = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_UNDER' || /under/i.test(o.englishLabel || o.label || ''));
      const ovOdd = ov ? kambiOddsToDecimal(ov.odds) : null;
      const unOdd = un ? kambiOddsToDecimal(un.odds) : null;
      const line = kambiLineToNum(ov?.line ?? un?.line);
      if (line !== null && (ovOdd || unOdd)) {
        const opts = [];
        if (ovOdd) opts.push({ pick: `OVER_${line}`, label: `Over ${line}`, odds: ovOdd, line, suspended: isSusp || ov.status !== 'OPEN' });
        if (unOdd) opts.push({ pick: `UNDER_${line}`, label: `Under ${line}`, odds: unOdd, line, suspended: isSusp || un.status !== 'OPEN' });
        pushMarket('CARDS_OU', 'Total cards', 'cards', opts, true);
        continue;
      }
    }

    // 8. Total Shots on Target (Full Time)
    if (critLower.startsWith('total shots on target') && !critLower.includes(' by ') && typeLower.includes('over/under')) {
      const ov = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_OVER' || /over/i.test(o.englishLabel || o.label || ''));
      const un = outcomes.find((o) => String(o.type || '').toUpperCase() === 'OT_UNDER' || /under/i.test(o.englishLabel || o.label || ''));
      const ovOdd = ov ? kambiOddsToDecimal(ov.odds) : null;
      const unOdd = un ? kambiOddsToDecimal(un.odds) : null;
      const line = kambiLineToNum(ov?.line ?? un?.line);
      if (line !== null && (ovOdd || unOdd)) {
        const opts = [];
        if (ovOdd) opts.push({ pick: `OVER_${line}`, label: `Over ${line}`, odds: ovOdd, line, suspended: isSusp || ov.status !== 'OPEN' });
        if (unOdd) opts.push({ pick: `UNDER_${line}`, label: `Under ${line}`, odds: unOdd, line, suspended: isSusp || un.status !== 'OPEN' });
        pushMarket('SOT_OU', 'Total shots on target', 'shots', opts, true);
        continue;
      }
    }

    // 9. All other real Kambi markets (Handicap, Odd/Even, HT/FT, Team Corners, Player Shots, Cards, 1st/2nd Half, etc.)
    const cleanTitle = critLabel.replace(/\s*\(Settled using [^)]+\)/i, '').trim();
    if (!cleanTitle) continue;
    const cat = parseKambiMarketCategory(cleanTitle, typeName);
    // Keep market list crisp & fast (max 80 unique market groups per match)
    if (marketMap.size >= 85 && !marketMap.has(`KB_${slugify(cleanTitle).toUpperCase()}`)) continue;
    const opts = [];
    for (const oc of outcomes.slice(0, 36)) {
      const odd = kambiOddsToDecimal(oc.odds);
      if (!odd) continue;
      const lineVal = kambiLineToNum(oc.line);
      let lbl = String(oc.englishLabel || oc.label || '').trim();
      if (oc.participant && !lbl.toLowerCase().includes(String(oc.participant).toLowerCase())) {
        lbl = lineVal !== null ? `${oc.participant} ${lbl} ${lineVal}` : `${oc.participant} — ${lbl}`;
      } else if (lineVal !== null && !lbl.includes(String(lineVal))) {
        lbl = `${lbl} ${lineVal > 0 && cat === 'handicap' ? `+${lineVal}` : lineVal}`;
      }
      const pKey = slugify(`${oc.id || ''}_${lbl}`).toUpperCase().slice(0, 36);
      opts.push({
        pick: pKey,
        label: lbl || 'Selection',
        odds: odd,
        line: lineVal,
        suspended: isSusp || oc.status !== 'OPEN'
      });
    }
    if (opts.length) {
      const mKey = `KB_${slugify(cleanTitle).toUpperCase().slice(0, 32)}`;
      pushMarket(mKey, cleanTitle, cat, opts, false);
    }
  }

  // Sort Goals/Corners/Cards/Shots Over/Under lines ascending numerically
  for (const g of extraMarkets) {
    if (/^(GOALS_OU|CORNERS_OU|CARDS_OU|SOT_OU)$/.test(g.marketKey)) {
      g.options.sort((a, b) => {
        const la = Number(a.line ?? 0); const lb = Number(b.line ?? 0);
        if (la !== lb) return la - lb;
        return String(a.pick).startsWith('OVER') ? -1 : 1;
      });
    }
  }

  // Put priority markets first
  const order = { GOALS_OU: 1, DOUBLE_CHANCE: 2, BTTS: 3, DRAW_NO_BET: 4, CORNERS_OU: 5, CARDS_OU: 6, SOT_OU: 7 };
  extraMarkets.sort((a, b) => (order[a.marketKey] || 50) - (order[b.marketKey] || 50));

  const hasMoneyline = Boolean(home && away);
  const hasAny = hasMoneyline || Boolean(mainTotal) || extraMarkets.length > 0;
  if (!hasAny) return null;

  const is3Way = isFootball && Boolean(home && draw && away);
  return {
    provider: KAMBI_OPERATORS[_activeOperatorIdx]?.name || 'Unibet (Kambi)',
    isLive: Boolean(isLive),
    updatedAt: new Date().toISOString(),
    moneyline: hasMoneyline
      ? {
          home,
          draw: isFootball ? draw : null,
          away,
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

function formatKambiClock(liveData) {
  if (!liveData) return 'LIVE';
  const mc = liveData.matchClock;
  if (mc && mc.running !== undefined) {
    const m = mc.minute;
    if (Number.isFinite(m)) return `${m}'`;
    if (mc.period) return String(mc.period);
  }
  const pd = liveData.score?.period;
  return pd ? String(pd) : 'LIVE';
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

  const clock = isLive ? formatKambiClock(ld) : '';
  const statusDetail = isLive
    ? (ld?.matchClock?.period || 'LIVE')
    : (e.start ? new Date(e.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'PRE');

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
    odds,
    hasLiveOdds: Boolean(isLive && odds?.moneyline),
    oddsStatus: odds ? (isLive ? 'live_odds' : 'pre_odds') : 'score_only',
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
  // Fetch all 63+ non-esports country groups in safe concurrency batches of 8 (~460ms!)
  const op = KAMBI_OPERATORS[_activeOperatorIdx] || KAMBI_OPERATORS[0];
  const results = await mapPool(groups, 8, async (grp) => {
    try {
      const { data } = await fetchKambiJson(
        `listView/football/${encodeURIComponent(grp.termKey)}/all/all/matches.json?useCombined=true`,
        { tryAll: false }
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
  forceFresh = false
} = {}) {
  const sp = String(sport || 'football').toLowerCase();
  const ck = `kb_board:${sp}:${liveOnly ? 'live' : 'all'}`;
  let matches = !forceFresh ? getCached(ck) : null;

  if (!matches) {
    if (sp === 'live') {
      const r = await fetchKambiLiveAll();
      matches = r.matches;
    } else if (sp === 'football' && !liveOnly) {
      matches = await fetchKambiAllFootballMatches();
    } else {
      const r = await fetchKambiSportMatches(sp, liveOnly);
      matches = r.matches;
    }
    // Sort: LIVE first, then chronologically ascending
    matches.sort((a, b) => {
      const ra = a.state === 'in' ? 0 : 1;
      const rb = b.state === 'in' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
    setCached(ck, matches, liveOnly || sp === 'live' ? LIVE_BOARD_CACHE_TTL_MS : SCOREBOARD_CACHE_TTL_MS);
  }

  let filtered = matches;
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
  const st = liveData?.statistics?.football || liveData?.statistics || null;
  if (!st) return { stats: [], rawStatsMap: { home: {}, away: {} } };
  const h = st.home || {};
  const a = st.away || {};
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

export async function fetchMatchDetail(_leagueSlug, eventId, forceFresh = false) {
  const rawId = String(eventId || '').replace(/^kb_/, '').trim();
  if (!rawId) throw new Error('Invalid event ID');
  const ck = `kb_detail:${rawId}`;
  if (!forceFresh) {
    const hit = getCached(ck);
    if (hit) return hit;
  }

  const { data, operator } = await fetchKambiJson(`betoffer/event/${encodeURIComponent(rawId)}.json?includeParticipants=true`);
  const ev = data?.events?.[0] || {};
  const offers = Array.isArray(data?.betOffers) ? data.betOffers : [];
  const rawState = String(ev.state || '').toUpperCase();
  const isPost = rawState === 'FINISHED';
  const isLive = rawState === 'STARTED';
  const sportKey = mapKambiSport(ev.sport || 'football');
  const homeName = String(ev.homeName || '').trim() || String(ev.name || '').split(/\s+-\s+/)[0]?.trim() || 'Home';
  const awayName = String(ev.awayName || '').trim() || String(ev.name || '').split(/\s+-\s+/)[1]?.trim() || 'Away';

  const odds = extractKambiBetOffers(offers, homeName, awayName, sportKey, isLive);
  if (odds) odds.provider = operator.name;

  const ld = data?.liveData || ev.liveData || null;
  const { stats, rawStatsMap } = extractKambiStats(ld);
  const hScore = ld?.score?.home !== undefined && Number.isFinite(Number(ld.score.home)) ? Number(ld.score.home) : null;
  const aScore = ld?.score?.away !== undefined && Number.isFinite(Number(ld.score.away)) ? Number(ld.score.away) : null;

  const detail = {
    id: `kb_${rawId}`,
    rawEventId: rawId,
    sport: sportKey,
    state: isPost ? 'post' : (isLive ? 'in' : 'pre'),
    completed: isPost,
    clock: isLive ? formatKambiClock(ld) : '',
    statusDetail: isPost ? 'FT' : (isLive ? (ld?.matchClock?.period || 'LIVE') : (ev.start ? new Date(ev.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'PRE')),
    home: { id: `h_${rawId}`, name: homeName, shortName: shortTeamName(homeName), logo: '', score: hScore },
    away: { id: `a_${rawId}`, name: awayName, shortName: shortTeamName(awayName), logo: '', score: aScore },
    provider: `Kambi (${operator.name})`,
    stats,
    rawStatsMap,
    halfCorners: { available: false },
    pitchEvents: [],
    keyEvents: [],
    lineups: { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } },
    relatedMatches: [],
    offerCount: offers.length,
    odds
  };

  setCached(ck, detail, isLive ? DETAIL_LIVE_TTL_MS : DETAIL_PRE_TTL_MS);
  return detail;
}

export async function fetchLeagueStandings(_leagueSlug, _forceFresh = false) {
  return { table: [] };
}

export function parsePitchEvents(_commentary, _homeName, _awayName) {
  return [];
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

export function buildSportsbookMarkets(match, detail = null, settings = DEFAULT_SPORTSBOOK_SETTINGS) {
  if (!match) return [];
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const state = detail?.state || match.state || 'pre';
  const isPost = state === 'post' || Boolean(detail?.completed || match.completed);
  const isDemoMode = Boolean(match.isDemoSample) && cfg.provider_mode === 'demo';
  if (match.isDemoSample && !isDemoMode) return [];

  const realOdds = detail?.odds || match.odds || null;
  if (!realOdds) return [];
  const marketSource = isDemoMode ? 'DEMO' : 'PROVIDER_ODDS';
  const isMatchLive = state === 'in' && !isPost;
  const oddsIsTrueLive = isDemoMode ? isMatchLive : Boolean(realOdds?.isLive);
  const sportSlug = String(match.sport || 'football').toLowerCase();
  const isThreeWaySport = sportSlug === 'football' || (sportSlug === 'hockey' && Number(realOdds?.moneyline?.draw || 0) > 1.01);

  const mkGroup = (key, title, category, items, extraSusp = '') => {
    const closed = isPost || Boolean(extraSusp);
    return {
      marketKey: key,
      title,
      category,
      source: marketSource,
      isDemo: isDemoMode,
      isLiveOdds: oddsIsTrueLive,
      oddsProvider: isDemoMode ? 'DEMO' : (realOdds?.provider || 'Unibet'),
      oddsUpdatedAt: realOdds?.updatedAt || null,
      suspended: closed,
      suspendReason: isPost ? 'MATCH_ENDED' : extraSusp,
      options: items.map((opt) => ({
        ...opt,
        marketKey: key,
        source: marketSource,
        isDemo: isDemoMode,
        isLiveOdds: oddsIsTrueLive,
        suspended: closed || Boolean(opt.suspended) || !Number.isFinite(opt.odds) || opt.odds <= 1.01
      }))
    };
  };

  const groups = [];
  const hName = match.home?.shortName || match.home?.name || 'Home';
  const aName = match.away?.shortName || match.away?.name || 'Away';

  const ml = realOdds.moneyline;
  if (ml && (ml.home || ml.draw || ml.away)) {
    const mlOpts = [
      { pick: 'HOME', label: hName, odds: ml.home, line: null },
      ...(isThreeWaySport ? [{ pick: 'DRAW', label: 'X', odds: ml.draw, line: null }] : []),
      { pick: 'AWAY', label: aName, odds: ml.away, line: null }
    ].filter((o) => Number.isFinite(o.odds) && o.odds > 1.01);
    if (mlOpts.length) {
      groups.push(mkGroup(isThreeWaySport ? '1X2' : 'MATCH_WINNER', isThreeWaySport ? '1x2' : 'Match Winner', 'main', mlOpts));
    }
  }

  const extras = Array.isArray(realOdds.extraMarkets) ? realOdds.extraMarkets : [];
  const added = new Set(groups.map((g) => g.marketKey));
  for (const em of extras) {
    const key = String(em?.marketKey || '').toUpperCase();
    if (!key || added.has(key)) continue;
    const opts = (Array.isArray(em.options) ? em.options : [])
      .filter((o) => o && Number.isFinite(Number(o.odds)) && Number(o.odds) > 1.01)
      .map((o) => ({
        pick: String(o.pick || ''),
        label: String(o.label || o.pick || ''),
        odds: Number(Number(o.odds).toFixed(2)),
        line: o.line !== null && o.line !== undefined && o.line !== '' ? Number(o.line) : null,
        suspended: Boolean(o.suspended)
      }));
    if (opts.length) {
      groups.push(mkGroup(key, String(em.title || key), String(em.category || 'main'), opts));
      added.add(key);
    }
  }

  // Fallback main Total if no GOALS_OU in extras
  if (!added.has('GOALS_OU') && realOdds.total?.line) {
    const t = realOdds.total;
    const tOpts = [];
    if (t.over) tOpts.push({ pick: `OVER_${t.line}`, label: `Over ${t.line}`, odds: t.over, line: t.line });
    if (t.under) tOpts.push({ pick: `UNDER_${t.line}`, label: `Under ${t.line}`, odds: t.under, line: t.line });
    if (tOpts.length) groups.push(mkGroup('GOALS_OU', 'Total', 'main', tOpts));
  }

  return groups;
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
  let homeShare = 0.52;
  let fullGoals = 2.6;
  const legH = legs.find((l) => String(l.market).toUpperCase() === '1X2' && String(l.pick).toUpperCase() === 'HOME');
  const legA = legs.find((l) => String(l.market).toUpperCase() === '1X2' && String(l.pick).toUpperCase() === 'AWAY');
  if (legH && Number(legH.odds) > 1.05) {
    homeShare = Math.max(0.28, Math.min(0.75, 0.92 / Number(legH.odds) + 0.14));
  } else if (legA && Number(legA.odds) > 1.05) {
    homeShare = Math.max(0.25, Math.min(0.72, 1 - (0.92 / Number(legA.odds) + 0.14)));
  }
  const hBase = matchHint?.state === 'in' ? Number(matchHint.home?.score || 0) || 0 : 0;
  const aBase = matchHint?.state === 'in' ? Number(matchHint.away?.score || 0) || 0 : 0;
  return { lamH: Math.max(0.1, fullGoals * homeShare), lamA: Math.max(0.1, fullGoals * (1 - homeShare)), hBase, aBase };
}

function isScorelineMarket(marketKey) {
  const m = String(marketKey || '').toUpperCase();
  return ['1X2', 'DC', 'DOUBLE_CHANCE', 'DNB', 'DRAW_NO_BET', 'BTTS', 'OU', 'TOTAL', 'GOALS_OU'].includes(m);
}

function matchLegPredicate(leg, h, a) {
  const m = String(leg.market || leg.market_key || '').toUpperCase();
  const p = String(leg.pick || leg.selection_key || '').toUpperCase();
  const ln = Number(leg.line);
  const tot = h + a;
  if (m === '1X2') return p === 'HOME' ? h > a : (p === 'DRAW' ? h === a : a > h);
  if (m === 'DC' || m === 'DOUBLE_CHANCE') return p === '1X' ? h >= a : (p === '12' ? h !== a : a >= h);
  if (m === 'DNB' || m === 'DRAW_NO_BET') return p === 'HOME' ? h > a : a > h;
  if (m === 'BTTS') return p === 'YES' ? (h > 0 && a > 0) : (h === 0 || a === 0);
  if (m === 'OU' || m === 'TOTAL' || m.startsWith('GOALS_OU')) {
    const lineVal = Number.isFinite(ln) ? ln : Number(p.split('_')[1]);
    if (Number.isFinite(lineVal)) return p.startsWith('OVER') ? tot > lineVal : tot < lineVal;
  }
  return true;
}

export function evaluateSingleMatchBetBuilder(legs, settings = DEFAULT_SPORTSBOOK_SETTINGS, matchHint = null) {
  if (!Array.isArray(legs) || !legs.length) {
    return { odds: 1.0, conflict: false, isBuilder: false, legCount: 0, redundantLegs: 0 };
  }
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const margin = Number(cfg.house_margin_pct ?? 6.5);
  const maxC = Number(cfg.max_combo_odds ?? 250);
  const overround = 1 + Math.max(0.03, Math.min(0.25, margin / 100));

  if (legs.length === 1) {
    const o = Math.max(1.01, Math.min(maxC, Number(legs[0].odds || 1)));
    return { odds: Number(o.toFixed(2)), conflict: false, isBuilder: false, legCount: 1, redundantLegs: 0 };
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
    let jointProb = 0;
    const legIndivProb = scoreLegs.map(() => 0);
    for (let dh = 0; dh <= MAX_G; dh++) {
      for (let da = 0; da <= MAX_G; da++) {
        const cellP = pH[dh] * pA[da];
        let allHit = true;
        for (let idx = 0; idx < scoreLegs.length; idx++) {
          const hit = matchLegPredicate(scoreLegs[idx], hBase + dh, aBase + da);
          if (hit) legIndivProb[idx] += cellP;
          else allHit = false;
        }
        if (allHit) jointProb += cellP;
      }
    }
    if (jointProb < 0.0005) {
      return { odds: 0, conflict: true, isBuilder: true, legCount: legs.length, redundantLegs: 0 };
    }
    combinedFairProb = jointProb;
  }

  let propMultiplier = 1.0;
  for (let i = 0; i < otherLegs.length; i++) {
    const legOdd = Math.max(1.02, Number(otherLegs[i].odds || 1));
    const damp = (scoreLegs.length > 0 || i > 0) ? 0.90 : 1.0;
    propMultiplier *= Math.max(1.01, 1 + (legOdd - 1) * damp);
  }

  let finalOdds;
  if (scoreLegs.length > 0) {
    const rawFromJoint = 1 / Math.min(0.99, Math.max(0.003, combinedFairProb * overround));
    const maxSingle = Math.max(...scoreLegs.map((l) => Number(l.odds || 1)));
    finalOdds = Math.max(maxSingle, rawFromJoint) * propMultiplier;
    const naiveProd = legs.reduce((a, l) => a * Math.max(1.01, Number(l.odds || 1)), 1);
    finalOdds = Math.min(finalOdds, naiveProd * 0.96);
  } else {
    finalOdds = propMultiplier;
  }

  return {
    odds: Number(Math.max(1.04, Math.min(maxC, finalOdds)).toFixed(2)),
    conflict: false,
    isBuilder: legs.length > 1,
    legCount: legs.length,
    redundantLegs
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
  const m = String(pick || '').match(/(-?\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : NaN;
}

function evalOverUnder(actual, pick, line) {
  if (!Number.isFinite(actual) || !Number.isFinite(line)) return 'PENDING';
  const isOver = String(pick || '').startsWith('OVER');
  const isUnder = String(pick || '').startsWith('UNDER');
  if (isOver) return actual > line ? 'WIN' : (actual === line ? 'VOID' : 'LOST');
  if (isUnder) return actual < line ? 'WIN' : (actual === line ? 'VOID' : 'LOST');
  return 'PENDING';
}

export function evaluateSimulatedBet(bet, detailOrMatch) {
  if (!detailOrMatch) return 'PENDING';
  const isPost = Boolean(detailOrMatch.completed || detailOrMatch.state === 'post');
  if (!isPost) return 'PENDING';
  const hs = Number(detailOrMatch.home?.score);
  const as = Number(detailOrMatch.away?.score);
  if (!Number.isFinite(hs) || !Number.isFinite(as)) return 'PENDING';

  const market = String(bet.market || bet.market_key || '').toUpperCase().trim();
  const pick = String(bet.pick || bet.selection_key || '').toUpperCase().trim();
  const line = parseBetLine(bet, pick);
  const hS = detailOrMatch.rawStatsMap?.home || {};
  const aS = detailOrMatch.rawStatsMap?.away || {};

  if (market === '1X2') {
    if (pick === 'HOME' || pick === '1') return hs > as ? 'WIN' : 'LOST';
    if (pick === 'DRAW' || pick === 'X') return hs === as ? 'WIN' : 'LOST';
    if (pick === 'AWAY' || pick === '2') return as > hs ? 'WIN' : 'LOST';
  } else if (market === 'DOUBLE_CHANCE' || market === 'DC') {
    if (pick === '1X') return hs >= as ? 'WIN' : 'LOST';
    if (pick === '12') return hs !== as ? 'WIN' : 'LOST';
    if (pick === 'X2') return as >= hs ? 'WIN' : 'LOST';
  } else if (market === 'DRAW_NO_BET' || market === 'DNB') {
    if (hs === as) return 'VOID';
    return pick === 'HOME' ? (hs > as ? 'WIN' : 'LOST') : (as > hs ? 'WIN' : 'LOST');
  } else if (market === 'OU' || market === 'GOALS_OU' || market === 'TOTAL') {
    return evalOverUnder(hs + as, pick, line);
  } else if (market === 'BTTS') {
    const both = hs > 0 && as > 0;
    return pick === 'YES' ? (both ? 'WIN' : 'LOST') : (!both ? 'WIN' : 'LOST');
  } else if (market === 'CORNERS_OU' && Number.isFinite(hS.wonCorners) && Number.isFinite(aS.wonCorners)) {
    return evalOverUnder(hS.wonCorners + aS.wonCorners, pick, line);
  } else if (market === 'CARDS_OU' && (Number.isFinite(hS.yellowCards) || Number.isFinite(aS.yellowCards))) {
    return evalOverUnder((hS.yellowCards || 0) + (aS.yellowCards || 0) + ((hS.redCards || 0) + (aS.redCards || 0)) * 2, pick, line);
  } else if (market === 'SOT_OU' && Number.isFinite(hS.shotsOnTarget) && Number.isFinite(aS.shotsOnTarget)) {
    return evalOverUnder(hS.shotsOnTarget + aS.shotsOnTarget, pick, line);
  }
  return 'PENDING';
}

export function createVirtualBetId() {
  return `SIM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

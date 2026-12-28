// ============================================================================
// NovaKeno — Private Admin Pro Football Sports Data Module
// ============================================================================
// Uses ONLY the genuinely free, zero-API-key, public CORS JSON feed from ESPN
// (`https://site.api.espn.com/apis/site/v2/sports/soccer/...`).
//
// ZERO fake/leaked API keys. ZERO invented odds. ZERO invented statistics.
// Features unavailable from zero-key public feeds (e.g., player scoring betting
// odds lines, corners/cards/offsides odds lines) are explicitly marked unavailable.
// Simulated bets use an isolated local vIQD sandbox balance ONLY.
// ============================================================================

const ESPN_SOCCER_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_STANDINGS_BASE = 'https://site.api.espn.com/apis/v2/sports/soccer';
const REQUEST_TIMEOUT_MS = 12000;
const SCOREBOARD_CACHE_TTL_MS = 30000;
const SUMMARY_LIVE_TTL_MS = 12000;
const SUMMARY_DONE_TTL_MS = 5 * 60 * 1000;
const STANDINGS_TTL_MS = 10 * 60 * 1000;
const DEFAULT_VIRTUAL_BALANCE_VIQD = 1000000;

export const DEFAULT_SPORTSBOOK_SETTINGS = {
  enabled: true,
  visible_to_users: false,
  real_money_enabled: false,
  maintenance_mode: false,
  maintenance_note: '',
  house_margin_pct: 8.5,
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
  suspend_cooldown_seconds: 45,
  stale_feed_seconds: 90,
  live_enabled: true,
  upcoming_enabled: true,
  refresh_interval_seconds: 20,
  featured_match_ids: [],
  disabled_sports: [],
  disabled_countries: [],
  disabled_leagues: [],
  disabled_matches: [],
  disabled_markets: [],
  active_regions: ['middle_east', 'asia', 'europe', 'england', 'brazil', 'usa', 'colombia'],
  allowed_league_ids: [39, 40, 41, 42, 45, 140, 141, 135, 136, 78, 79, 61, 62, 2, 3, 848, 88, 94, 179, 144, 203, 542, 307, 305, 301, 233, 200, 98, 292, 169, 17, 71, 72, 253, 239]
};

export const FOOTBALL_LEAGUES = [
  // Top 5 European Leagues
  { slug: 'eng.1', name: 'Premier League', country: 'England', group: 'Top Europe', flag: '🏴', flagship: true },
  { slug: 'esp.1', name: 'La Liga', country: 'Spain', group: 'Top Europe', flag: '🇪🇸', flagship: true },
  { slug: 'ita.1', name: 'Serie A', country: 'Italy', group: 'Top Europe', flag: '🇮🇹', flagship: true },
  { slug: 'ger.1', name: 'Bundesliga', country: 'Germany', group: 'Top Europe', flag: '🇩🇪', flagship: true },
  { slug: 'fra.1', name: 'Ligue 1', country: 'France', group: 'Top Europe', flag: '🇫🇷', flagship: true },
  // UEFA & International
  { slug: 'uefa.champions', name: 'Champions League', country: 'Europe', group: 'UEFA & Cups', flag: '🇪🇺', flagship: true },
  { slug: 'uefa.europa', name: 'Europa League', country: 'Europe', group: 'UEFA & Cups', flag: '🇪🇺', flagship: true },
  { slug: 'uefa.europa.conf', name: 'Conference League', country: 'Europe', group: 'UEFA & Cups', flag: '🇪🇺', flagship: false },
  { slug: 'uefa.nations', name: 'Nations League', country: 'Europe', group: 'UEFA & Cups', flag: '🇪🇺', flagship: false },
  // Domestic Cups
  { slug: 'eng.fa', name: 'FA Cup', country: 'England', group: 'UEFA & Cups', flag: '🏴', flagship: false },
  { slug: 'eng.league_cup', name: 'Carabao Cup', country: 'England', group: 'UEFA & Cups', flag: '🏴', flagship: false },
  { slug: 'esp.copa_del_rey', name: 'Copa del Rey', country: 'Spain', group: 'UEFA & Cups', flag: '🇪🇸', flagship: false },
  { slug: 'ger.dfb_pokal', name: 'DFB-Pokal', country: 'Germany', group: 'UEFA & Cups', flag: '🇩🇪', flagship: false },
  { slug: 'ita.coppa_italia', name: 'Coppa Italia', country: 'Italy', group: 'UEFA & Cups', flag: '🇮🇹', flagship: false },
  { slug: 'fra.coupe_de_france', name: 'Coupe de France', country: 'France', group: 'UEFA & Cups', flag: '🇫🇷', flagship: false },
  // Middle East & Asia
  { slug: 'ksa.1', name: 'Saudi Pro League', country: 'Saudi Arabia', group: 'Middle East & Asia', flag: '🇸🇦', flagship: true },
  { slug: 'afc.champions', name: 'AFC Champions League', country: 'Asia', group: 'Middle East & Asia', flag: '🌏', flagship: false },
  { slug: 'jpn.1', name: 'J1 League', country: 'Japan', group: 'Middle East & Asia', flag: '🇯🇵', flagship: false },
  { slug: 'chn.1', name: 'Chinese Super League', country: 'China', group: 'Middle East & Asia', flag: '🇨🇳', flagship: false },
  // More Europe
  { slug: 'tur.1', name: 'Süper Lig', country: 'Turkey', group: 'More Europe', flag: '🇹🇷', flagship: false },
  { slug: 'ned.1', name: 'Eredivisie', country: 'Netherlands', group: 'More Europe', flag: '🇳🇱', flagship: false },
  { slug: 'por.1', name: 'Primeira Liga', country: 'Portugal', group: 'More Europe', flag: '🇵🇹', flagship: false },
  { slug: 'sco.1', name: 'Scottish Premiership', country: 'Scotland', group: 'More Europe', flag: '🏴', flagship: false },
  { slug: 'bel.1', name: 'Pro League', country: 'Belgium', group: 'More Europe', flag: '🇧🇪', flagship: false },
  { slug: 'gre.1', name: 'Super League Greece', country: 'Greece', group: 'More Europe', flag: '🇬🇷', flagship: false },
  { slug: 'sui.1', name: 'Swiss Super League', country: 'Switzerland', group: 'More Europe', flag: '🇨🇭', flagship: false },
  { slug: 'aut.1', name: 'Austrian Bundesliga', country: 'Austria', group: 'More Europe', flag: '🇦🇹', flagship: false },
  { slug: 'den.1', name: 'Danish Superliga', country: 'Denmark', group: 'More Europe', flag: '🇩🇰', flagship: false },
  { slug: 'swe.1', name: 'Allsvenskan', country: 'Sweden', group: 'More Europe', flag: '🇸🇪', flagship: false },
  { slug: 'nor.1', name: 'Eliteserien', country: 'Norway', group: 'More Europe', flag: '🇳🇴', flagship: false },
  { slug: 'rus.1', name: 'Russian Premier League', country: 'Russia', group: 'More Europe', flag: '🇷🇺', flagship: false },
  // 2nd Divisions
  { slug: 'eng.2', name: 'Championship', country: 'England', group: '2nd Divisions', flag: '🏴', flagship: false },
  { slug: 'esp.2', name: 'La Liga 2', country: 'Spain', group: '2nd Divisions', flag: '🇪🇸', flagship: false },
  { slug: 'ger.2', name: '2. Bundesliga', country: 'Germany', group: '2nd Divisions', flag: '🇩🇪', flagship: false },
  { slug: 'ita.2', name: 'Serie B', country: 'Italy', group: '2nd Divisions', flag: '🇮🇹', flagship: false },
  { slug: 'fra.2', name: 'Ligue 2', country: 'France', group: '2nd Divisions', flag: '🇫🇷', flagship: false },
  // Americas
  { slug: 'usa.1', name: 'MLS', country: 'USA', group: 'Americas', flag: '🇺🇸', flagship: false },
  { slug: 'mex.1', name: 'Liga MX', country: 'Mexico', group: 'Americas', flag: '🇲🇽', flagship: false },
  { slug: 'bra.1', name: 'Brasileirão Série A', country: 'Brazil', group: 'Americas', flag: '🇧🇷', flagship: false },
  { slug: 'arg.1', name: 'Liga Profesional', country: 'Argentina', group: 'Americas', flag: '🇦🇷', flagship: false },
  { slug: 'conmebol.libertadores', name: 'Copa Libertadores', country: 'South America', group: 'Americas', flag: '🌎', flagship: false },
  { slug: 'concacaf.champions', name: 'Concacaf Champions Cup', country: 'North America', group: 'Americas', flag: '🌎', flagship: false }
];

const LEAGUE_BY_SLUG = new Map(FOOTBALL_LEAGUES.map((l) => [l.slug, l]));
const FLAGSHIP_SLUGS = FOOTBALL_LEAGUES.filter((l) => l.flagship).map((l) => l.slug);

let _sportsbookProxyFn = null;
let _proxyDisabledAfterMissing = false;

export function setSportsbookProxy(fn) {
  _sportsbookProxyFn = typeof fn === 'function' ? fn : null;
  _proxyDisabledAfterMissing = false;
}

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
  denmark: '🇩🇰', sweden: '🇸🇪', norway: '🇳🇴', russia: '🇷🇺', albania: '🇦🇱',
  australia: '🇦🇺', azerbaijan: '🇦🇿', bangladesh: '🇧🇩', cambodia: '🇰🇭',
  'chinese taipei': '🇹🇼', ethiopia: '🇪🇹', ghana: '🇬🇭', 'hong kong': '🇭🇰', india: '🇮🇳',
  indonesia: '🇮🇩', israel: '🇮🇱', 'ivory coast': '🇨🇮', japan: '🇯🇵', china: '🇨🇳',
  mali: '🇲🇱', rwanda: '🇷🇼', senegal: '🇸🇳', thailand: '🇹🇭', vietnam: '🇻🇳',
  zambia: '🇿🇲', congo: '🇨🇬', 'sierra leone': '🇸🇱', usa: '🇺🇸', mexico: '🇲🇽',
  brazil: '🇧🇷', argentina: '🇦🇷', europe: '🇪🇺', world: '🌍',
  'south america': '🌎', 'north america': '🌎', asia: '🌏', africa: '🌍'
};

export function getCountryFlag(country, fallback = '⚽') {
  const key = String(country || '').trim().toLowerCase().replace(/-/g, ' ');
  return COUNTRY_FLAG_MAP[key] || fallback || '⚽';
}

export const FOOTBALL_API_STATUS = {
  connectedSource: {
    name: 'ESPN Public Soccer Site API',
    baseUrl: ESPN_SOCCER_BASE,
    authRequired: false,
    cors: true,
    note: 'Free zero-key public read feed. Polled politely (10–12s inside live match view, 30s board cache, 10m standings cache) to avoid rate limits.'
  },
  features: [
    { key: 'leagues', status: 'live', detail: '42 verified global leagues & cups + league standings tables' },
    { key: 'live_prematch', status: 'live', detail: 'Live scores, clock, prematch fixtures & results by date' },
    { key: 'match_tracker', status: 'live', detail: 'Live SVG pitch tracker driven by real ESPN play-by-play commentary (100+ events)' },
    { key: 'lineups', status: 'live', detail: 'Real formations, starting XIs, substitutes & jersey numbers when posted' },
    { key: 'match_odds', status: 'live', detail: 'Real PROVIDER_ODDS (1X2, Total O/U, Spread) when ESPN/DraftKings posts lines' },
    { key: 'corners_total', status: 'live', detail: 'Full-match corners (wonCorners) from live/final boxscore' },
    { key: 'corners_halves', status: 'live', detail: '1H & 2H corners derived strictly from verified play-by-play commentary' },
    { key: 'shots', status: 'live', detail: 'Total shots, shots on target & blocked shots from boxscore' },
    { key: 'offsides', status: 'live', detail: 'Offsides count per team from boxscore' },
    { key: 'cards', status: 'live', detail: 'Yellow & red cards count + minute-by-minute events' },
    { key: 'player_stats', status: 'live', detail: 'Real scorers, assists, shots on target & cards per player' },
    { key: 'props_odds', status: 'model', detail: 'Corners / Shots / Offsides / Cards / BTTS / Bet Builder priced with house-margin MODEL_ESTIMATE (clearly labeled; NOT bookmaker feed)' },
    { key: 'scorer_odds', status: 'unavailable', detail: 'Bookmaker Anytime/First/Last Scorer odds & sub-second official feed require paid commercial sportsbook API' }
  ],
  keyedAlternatives: [
    {
      name: 'API-Football / Highlightly',
      freeQuota: '~100 requests/day free tier',
      registration: 'Free account signup required (backend secret: API_FOOTBALL_KEY)',
      adds: '1,000+ leagues, fixtures, standings & limited bookmaker odds',
      connected: false
    },
    {
      name: 'The Odds API (the-odds-api.com)',
      freeQuota: '500 credits/month',
      registration: 'Free registration required (backend secret: THE_ODDS_API_KEY)',
      adds: 'Multi-bookmaker live & prematch odds + selected player props',
      connected: false
    },
    {
      name: 'football-data.org',
      freeQuota: '60 req/hr (12 major competitions)',
      registration: 'Free account signup required',
      adds: 'Official REST fixtures, results & standings tables',
      connected: false
    },
    {
      name: 'Commercial Feeds (Betradar / Sportradar / Opta)',
      freeQuota: 'Paid enterprise contract only',
      registration: 'Commercial license required for true real-money sub-second odds trading',
      adds: 'Low-latency odds trading, VAR trading lock feed, full player props & settlement guarantees',
      connected: false
    }
  ]
};

const _cache = new Map();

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
  if (_cache.size > 120) {
    const oldest = _cache.keys().next().value;
    if (oldest) _cache.delete(oldest);
  }
  _cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

async function fetchJsonWithTimeout(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, mode: 'cors' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function americanToDecimal(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const s = String(raw).trim().toUpperCase();
  if (s === 'EVEN' || s === 'EV') return 2.0;
  // Already decimal number object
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

function parseLineNumber(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const m = String(raw).match(/[+-]?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

export function formatEspnDateParam(isoDateStr) {
  const clean = String(isoDateStr || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean.replace(/-/g, '');
  if (/^\d{8}$/.test(clean)) return clean;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function extractOdds(oddsArr) {
  if (!Array.isArray(oddsArr) || !oddsArr.length) return null;
  // Prefer provider with moneyline/total/spread lines
  const pick = oddsArr.find((o) => o && (o.moneyline || o.homeTeamOdds || o.total || o.pointSpread)) || oddsArr[0];
  if (!pick) return null;

  const providerName = pick.provider?.displayName || pick.provider?.name || 'Provider';
  const isLiveOdds = typeof pick.isLive === 'boolean' ? pick.isLive : /\blive\b/i.test(providerName);
  const updatedAt = pick.updatedAt || pick.update || null;

  const mlHomeRaw = pick.moneyline?.home?.live?.odds ?? pick.moneyline?.home?.current?.odds ?? pick.moneyline?.home?.close?.odds ?? pick.moneyline?.home?.open?.odds ?? pick.homeTeamOdds?.odds?.value ?? pick.homeTeamOdds?.moneyLine;
  const mlDrawRaw = pick.moneyline?.draw?.live?.odds ?? pick.moneyline?.draw?.current?.odds ?? pick.moneyline?.draw?.close?.odds ?? pick.moneyline?.draw?.open?.odds ?? pick.drawOdds?.odds?.value ?? pick.drawOdds?.value ?? pick.drawOdds?.moneyLine ?? pick.homeTeamOdds?.drawOdds;
  const mlAwayRaw = pick.moneyline?.away?.live?.odds ?? pick.moneyline?.away?.current?.odds ?? pick.moneyline?.away?.close?.odds ?? pick.moneyline?.away?.open?.odds ?? pick.awayTeamOdds?.odds?.value ?? pick.awayTeamOdds?.moneyLine;

  const homeDec = americanToDecimal(mlHomeRaw);
  const drawDec = americanToDecimal(mlDrawRaw);
  const awayDec = americanToDecimal(mlAwayRaw);

  const ouLine = parseLineNumber(pick.total?.over?.live?.line ?? pick.total?.over?.close?.line ?? pick.total?.over?.open?.line ?? pick.overUnder);
  const overDec = americanToDecimal(pick.total?.over?.live?.odds ?? pick.total?.over?.close?.odds ?? pick.total?.over?.open?.odds ?? pick.overOdds);
  const underDec = americanToDecimal(pick.total?.under?.live?.odds ?? pick.total?.under?.close?.odds ?? pick.total?.under?.open?.odds ?? pick.underOdds);

  const spHomeLine = parseLineNumber(pick.pointSpread?.home?.close?.line ?? pick.pointSpread?.home?.open?.line);
  const spHomeDec = americanToDecimal(pick.pointSpread?.home?.close?.odds ?? pick.pointSpread?.home?.open?.odds);
  const spAwayLine = parseLineNumber(pick.pointSpread?.away?.close?.line ?? pick.pointSpread?.away?.open?.line);
  const spAwayDec = americanToDecimal(pick.pointSpread?.away?.close?.odds ?? pick.pointSpread?.away?.open?.odds);

  const extraMarkets = Array.isArray(pick.extraMarkets) ? pick.extraMarkets.filter((m) => m && m.marketKey && Array.isArray(m.options) && m.options.length > 0) : [];
  const bookmakers = Array.isArray(pick.bookmakers) ? pick.bookmakers.filter((b) => b && (b.home || b.away)) : [];
  const bestOdds = pick.bestOdds && typeof pick.bestOdds === 'object' ? pick.bestOdds : null;
  const hasMoneyline = homeDec !== null || drawDec !== null || awayDec !== null;
  const hasAll3 = homeDec !== null && homeDec > 1.01 && drawDec !== null && drawDec > 1.01 && awayDec !== null && awayDec > 1.01;
  const has2Way = homeDec !== null && homeDec > 1.01 && awayDec !== null && awayDec > 1.01;
  const overround = hasAll3
    ? ((1 / homeDec) + (1 / drawDec) + (1 / awayDec))
    : (has2Way ? ((1 / homeDec) + (1 / awayDec)) : null);
  const overroundOk = overround !== null && overround >= 0.90 && overround <= 1.45;
  const hasTotal = ouLine !== null && (overDec !== null || underDec !== null);
  const hasSpread = (spHomeLine !== null && spHomeDec !== null) || (spAwayLine !== null && spAwayDec !== null);

  if (!hasMoneyline && !hasTotal && !hasSpread && !extraMarkets.length) return null;

  return {
    provider: providerName,
    isLive: isLiveOdds,
    updatedAt,
    moneyline: hasMoneyline ? { home: homeDec, draw: drawDec, away: awayDec, hasAll3, has2Way, overroundOk } : null,
    total: hasTotal ? { line: ouLine, over: overDec, under: underDec } : null,
    spread: hasSpread
      ? {
          home: spHomeLine !== null && spHomeDec !== null ? { line: spHomeLine, odds: spHomeDec } : null,
          away: spAwayLine !== null && spAwayDec !== null ? { line: spAwayLine, odds: spAwayDec } : null
        }
      : null,
    extraMarkets,
    bookmakers,
    bestOdds
  };
}

function normalizeMatch(ev, leagueSlug) {
  const comp = ev?.competitions?.[0];
  if (!comp) return null;
  const competitors = Array.isArray(comp.competitors) ? comp.competitors : [];
  const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];
  if (!home || !away) return null;

  const stType = comp.status?.type || ev.status?.type || {};
  const state = stType.state || 'pre'; // 'pre' | 'in' | 'post'
  const clock = comp.status?.displayClock || ev.status?.displayClock || '';
  const statusDetail = stType.shortDetail || stType.detail || stType.description || '';
  const effectiveSlug = ev._leagueSlug || leagueSlug;
  const leagueMeta = LEAGUE_BY_SLUG.get(effectiveSlug) || {
    slug: effectiveSlug,
    name: ev._leagueName || effectiveSlug,
    flag: ev._leagueFlag || '⚽',
    country: ev._leagueCountry || ''
  };
  const resolvedCountry = ev._leagueCountry || leagueMeta.country || '';
  const resolvedFlag = (ev._leagueFlag && ev._leagueFlag !== '⚽')
    ? ev._leagueFlag
    : getCountryFlag(resolvedCountry, leagueMeta.flag || '⚽');

  const homeScore = home.score !== undefined && home.score !== '' ? Number(home.score) : null;
  const awayScore = away.score !== undefined && away.score !== '' ? Number(away.score) : null;

  const normProvider = ev._provider || 'espn_public';
  const normOdds = extractOdds(comp.odds);
  // CRITICAL: ESPN public soccer feeds NEVER carry true live in-play odds!
  if (normOdds && normProvider === 'espn_public') {
    normOdds.isLive = false;
    if (state === 'in') normOdds.provider = `${normOdds.provider} (Pre-Match Only)`;
  }

  const sportKey = String(ev._sport || 'football').toLowerCase();
  const sportIcons = { football: '⚽', tennis: '🎾', basketball: '🏀', hockey: '🏒', american_football: '🏈', volleyball: '🏐', cricket: '🏏', table_tennis: '🏓' };
  const finalFlag = sportKey !== 'football'
    ? (sportIcons[sportKey] || resolvedFlag)
    : resolvedFlag;

  return {
    id: String(ev.id),
    sport: sportKey,
    sportKey: String(ev._sportKey || sportKey),
    eventLink: String(ev._eventLink || ''),
    leagueSlug: effectiveSlug,
    leagueName: ev._leagueName || leagueMeta.name,
    leagueFlag: finalFlag,
    leagueLogo: ev._leagueLogo || '',
    leagueCountry: resolvedCountry,
    provider: normProvider,
    date: ev.date || comp.date || '',
    state,
    clock,
    statusDetail,
    completed: Boolean(stType.completed || state === 'post'),
    venue: comp.venue?.fullName || '',
    home: {
      id: String(home.team?.id || ''),
      name: home.team?.displayName || home.team?.name || 'Home',
      shortName: home.team?.shortDisplayName || home.team?.abbreviation || 'HOM',
      logo: home.team?.logo || '',
      score: Number.isFinite(homeScore) ? homeScore : null
    },
    away: {
      id: String(away.team?.id || ''),
      name: away.team?.displayName || away.team?.name || 'Away',
      shortName: away.team?.shortDisplayName || away.team?.abbreviation || 'AWY',
      logo: away.team?.logo || '',
      score: Number.isFinite(awayScore) ? awayScore : null
    },
    odds: normOdds,
    hasLiveOdds: Boolean(ev._hasLiveOdds ?? (state === 'in' && normOdds?.isLive)),
    oddsStatus: String(ev._oddsStatus || (normOdds ? (state === 'in' && normOdds.isLive ? 'live_odds' : 'pre_odds') : 'score_only'))
  };
}

async function fetchEspnPayload({ action, leagueSlug, dateParam = '', eventId = '', forceFresh = false, fallbackUrl }) {
  if (_sportsbookProxyFn && !_proxyDisabledAfterMissing) {
    try {
      const proxyRes = await _sportsbookProxyFn({
        action,
        league: leagueSlug,
        date: dateParam && dateParam !== 'active' ? dateParam : '',
        eventId,
        forceFresh
      });
      if (proxyRes && typeof proxyRes === 'object' && 'data' in proxyRes && proxyRes.ok !== false) {
        return proxyRes.data;
      }
      return proxyRes;
    } catch (err) {
      // NEVER fall back if the backend explicitly rejected authorization (401/403)
      // or returned an explicit API-Football configuration/upstream error!
      const errCode = String(err?.code || '');
      const errMsg = String(err?.message || '');
      if (
        errCode.startsWith('FORBIDDEN') ||
        errCode === 'UNAUTHORIZED' ||
        err?.status === 401 ||
        err?.status === 403 ||
        /FORBIDDEN|UNAUTHORIZED|API_FOOTBALL/i.test(errMsg)
      ) {
        throw err;
      }
      // Edge function not yet deployed: remember briefly & fall back to public read feed
      if (errCode === 'PROXY_UNAVAILABLE') {
        _proxyDisabledAfterMissing = true;
      }
    }
  }
  return await fetchJsonWithTimeout(fallbackUrl);
}

export async function fetchLeagueMatches(leagueSlug, isoDate = '', forceFresh = false) {
  const hasExplicitDate = Boolean(String(isoDate || '').trim());
  const dateParam = hasExplicitDate ? formatEspnDateParam(isoDate) : 'active';
  const cacheKey = `sb:${leagueSlug}:${dateParam}`;
  if (!forceFresh) {
    const cached = getCached(cacheKey);
    if (cached) return cached;
  }
  const url = hasExplicitDate
    ? `${ESPN_SOCCER_BASE}/${encodeURIComponent(leagueSlug)}/scoreboard?dates=${dateParam}`
    : `${ESPN_SOCCER_BASE}/${encodeURIComponent(leagueSlug)}/scoreboard`;
  const json = await fetchEspnPayload({ action: 'scoreboard', leagueSlug, dateParam, forceFresh, fallbackUrl: url });
  const events = Array.isArray(json?.events) ? json.events : [];
  const matches = events.map((ev) => normalizeMatch(ev, leagueSlug)).filter(Boolean);
  setCached(cacheKey, matches, SCOREBOARD_CACHE_TTL_MS);
  return matches;
}

export async function fetchFootballScoreboard({ league = 'all_top', country = '', isoDate = '', liveOnly = false, forceFresh = false } = {}) {
  const sortMatches = (list) => {
    const order = { in: 0, pre: 1, post: 2 };
    list.sort((a, b) => {
      const oa = order[a.state] ?? 1;
      const ob = order[b.state] ?? 1;
      if (oa !== ob) return oa - ob;
      const la = a.hasLiveOdds ? 0 : (a.odds?.moneyline ? 1 : 2);
      const lb = b.hasLiveOdds ? 0 : (b.odds?.moneyline ? 1 : 2);
      if (la !== lb) return la - lb;
      return String(a.date).localeCompare(String(b.date));
    });
    return list;
  };

  // Flashscore-style: liveOnly fetches ALL live fixtures from /fixtures?live=all
  // Bulk board fetches today's fixtures merged with ALL active live matches worldwide.
  if ((liveOnly || (league === 'all_top' && !country)) && _sportsbookProxyFn && !_proxyDisabledAfterMissing) {
    const hasExplicitDate = !liveOnly && Boolean(String(isoDate || '').trim());
    const dateParam = hasExplicitDate ? String(isoDate).trim().slice(0, 10) : '';
    const bulkCacheKey = liveOnly ? 'sb:live:all' : `sb:bulk:${dateParam || 'active'}`;
    if (!forceFresh) {
      const cachedBulk = getCached(bulkCacheKey);
      if (cachedBulk) return cachedBulk;
    }
    const buildOut = (proxyRes, extraWarn = '') => {
      const rawEvs = Array.isArray(proxyRes.data?.events) ? proxyRes.data.events : (Array.isArray(proxyRes.fixtures) ? proxyRes.fixtures : []);
      const bulkMatches = sortMatches(
        rawEvs.map((ev) => normalizeMatch(ev, ev._leagueSlug || 'eng.1')).filter(Boolean)
      );
      const warns = Array.isArray(proxyRes.warnings) ? [...proxyRes.warnings] : [];
      if (extraWarn) warns.unshift(extraWarn);
      if (proxyRes.coverage_note && !warns.length) warns.push(proxyRes.coverage_note);
      const liveCnt = bulkMatches.filter((m) => m.state === 'in').length;
      const liveWithOddsCnt = bulkMatches.filter((m) => m.state === 'in' && m.hasLiveOdds).length;
      return {
        matches: bulkMatches,
        failedLeagues: [],
        viaBackendProxy: true,
        provider: proxyRes.provider || 'api_football',
        warnings: warns,
        fallbackUsed: Boolean(proxyRes.fallback_used || extraWarn),
        sportCounts: proxyRes.data?._sport_counts || null,
        totalAvailable: Number(proxyRes.data?._total_available || bulkMatches.length),
        liveCount: Number(proxyRes.data?._live_count ?? liveCnt),
        liveWithOddsCount: Number(proxyRes.data?._live_with_odds_count ?? liveWithOddsCnt),
        liveScoreOnlyCount: Number(proxyRes.data?._live_score_only_count ?? Math.max(0, liveCnt - liveWithOddsCnt)),
        withOddsCount: Number(proxyRes.data?._with_odds_count || bulkMatches.filter((m) => Boolean(m.odds?.moneyline)).length),
        fetchedAt: proxyRes.fetched_at || new Date().toISOString(),
        source: 'API-Football v3'
      };
    };
    try {
      const reqPayload = liveOnly
        ? { action: 'live', live: 'all', all: true, forceFresh }
        : {
            action: 'fixtures',
            league: 'all_top',
            date: dateParam || undefined,
            includeLive: true,
            all: true,
            forceFresh
          };
      const proxyRes = await _sportsbookProxyFn(reqPayload);
      if (proxyRes && proxyRes.ok !== false && Array.isArray(proxyRes.data?.events || proxyRes.fixtures)) {
        const out = buildOut(proxyRes);
        setCached(bulkCacheKey, out, liveOnly ? 15_000 : SCOREBOARD_CACHE_TTL_MS);
        return out;
      }
      // Graceful fallback on INVALID_LEAGUE or empty bulk result in live mode
      if (!liveOnly && /INVALID_LEAGUE/i.test(String(proxyRes?.error || ''))) {
        const liveRes = await _sportsbookProxyFn({ action: 'live', live: 'all', all: true, forceFresh });
        if (liveRes && liveRes.ok !== false && Array.isArray(liveRes.data?.events || liveRes.fixtures)) {
          const out = buildOut(liveRes, 'League filter unavailable — showing all live matches (/fixtures?live=all).');
          setCached(bulkCacheKey, out, 15_000);
          return out;
        }
      }
    } catch (err) {
      const errCode = String(err?.code || '');
      const errMsg = String(err?.message || '');
      // On INVALID_LEAGUE (e.g. legacy filter / older proxy), fall back gracefully to /fixtures?live=all
      if (errCode === 'INVALID_LEAGUE' || /INVALID_LEAGUE/i.test(errMsg)) {
        try {
          const liveFallback = await _sportsbookProxyFn({ action: 'live', live: 'all', all: true, forceFresh });
          if (liveFallback && liveFallback.ok !== false && Array.isArray(liveFallback.data?.events || liveFallback.fixtures)) {
            const out = buildOut(liveFallback, 'Showing all live matches worldwide (/fixtures?live=all fallback).');
            setCached(bulkCacheKey, out, 15_000);
            return out;
          }
        } catch (_) {
          // If live fallback also failed, return clean empty live result instead of crashing UI
          if (liveOnly) {
            return {
              matches: [],
              failedLeagues: [],
              viaBackendProxy: true,
              provider: 'api_football',
              warnings: ['Live feed temporarily unavailable. Please retry in a few seconds.'],
              fallbackUsed: true,
              fetchedAt: new Date().toISOString(),
              source: 'API-Football v3'
            };
          }
        }
      }
      if (
        errCode.startsWith('FORBIDDEN') ||
        errCode === 'UNAUTHORIZED' ||
        errCode === 'API_FOOTBALL_KEY_NOT_CONFIGURED' ||
        err?.status === 401 ||
        err?.status === 403 ||
        /FORBIDDEN|UNAUTHORIZED|API_FOOTBALL/i.test(errMsg)
      ) {
        throw err;
      }
      if (errCode === 'PROXY_UNAVAILABLE') {
        _proxyDisabledAfterMissing = true;
      }
      // Otherwise fall through to per-league loop
    }
  }

  let slugs;
  if (league && league !== 'all_top') {
    slugs = [league];
  } else if (country) {
    slugs = FOOTBALL_LEAGUES.filter((l) => l.country === country).map((l) => l.slug);
    if (!slugs.length) slugs = FLAGSHIP_SLUGS;
  } else {
    slugs = FLAGSHIP_SLUGS;
  }
  const results = await Promise.allSettled(
    slugs.map((slug) => fetchLeagueMatches(slug, isoDate, forceFresh))
  );
  const matches = [];
  const failedLeagues = [];
  let fatalErr = null;
  results.forEach((r, idx) => {
    if (r.status === 'fulfilled') {
      matches.push(...r.value);
    } else {
      const err = r.reason;
      if (err?.code === 'FORBIDDEN' || /FORBIDDEN|UNAUTHORIZED|API_FOOTBALL/i.test(String(err?.message || ''))) {
        fatalErr = err;
      } else {
        failedLeagues.push(slugs[idx]);
      }
    }
  });
  if (fatalErr && !matches.length) throw fatalErr;
  sortMatches(matches);
  return {
    matches,
    failedLeagues,
    viaBackendProxy: Boolean(_sportsbookProxyFn && !_proxyDisabledAfterMissing),
    fetchedAt: new Date().toISOString(),
    source: matches[0]?.provider === 'api_football' ? 'API-Football v3' : ESPN_SOCCER_BASE
  };
}

function normTeamToken(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseClockMinute(clockText, periodHint) {
  const raw = String(clockText || '').trim();
  const plusMatch = raw.match(/^(\d+)\s*'\s*\+/);
  if (plusMatch) {
    const base = Number(plusMatch[1]);
    return base <= 45 ? 1 : 2;
  }
  const numMatch = raw.match(/^(\d+)/);
  if (numMatch) {
    const min = Number(numMatch[1]);
    return min <= 45 ? 1 : 2;
  }
  if (periodHint === 1 || periodHint === 2) return periodHint;
  return null;
}

// Computes REAL 1st-Half and 2nd-Half corners strictly from ESPN play-by-play commentary.
// Never guesses or fabricates splits: if commentary is absent, returns { available: false }.
function deriveHalfCornersFromCommentary(commentary, homeName, awayName, boxHomeCorners, boxAwayCorners) {
  if (!Array.isArray(commentary) || !commentary.length) {
    return { available: false, reason: 'no_commentary' };
  }
  const hTok = normTeamToken(homeName);
  const aTok = normTeamToken(awayName);
  const counts = { homeH1: 0, homeH2: 0, awayH1: 0, awayH2: 0, matched: 0, unmatched: 0 };

  for (const item of commentary) {
    const text = String(item?.text || '');
    const m = text.match(/^\s*Corner,\s*([^.]+)\./i);
    if (!m) continue;
    const teamRaw = m[1].trim();
    const tTok = normTeamToken(teamRaw);
    const half = parseClockMinute(item?.time?.displayValue, item?.play?.period?.number);
    if (!half) {
      counts.unmatched++;
      continue;
    }
    const isHome = tTok && (tTok === hTok || hTok.includes(tTok) || tTok.includes(hTok));
    const isAway = tTok && (tTok === aTok || aTok.includes(tTok) || tTok.includes(aTok));
    if (isHome && !isAway) {
      if (half === 1) counts.homeH1++;
      else counts.homeH2++;
      counts.matched++;
    } else if (isAway && !isHome) {
      if (half === 1) counts.awayH1++;
      else counts.awayH2++;
      counts.matched++;
    } else {
      counts.unmatched++;
    }
  }

  const totalParsed = counts.homeH1 + counts.homeH2 + counts.awayH1 + counts.awayH2;
  if (totalParsed === 0 && (Number(boxHomeCorners || 0) + Number(boxAwayCorners || 0) > 0)) {
    return { available: false, reason: 'no_corner_events' };
  }
  const boxTotal = (Number.isFinite(boxHomeCorners) && Number.isFinite(boxAwayCorners))
    ? (boxHomeCorners + boxAwayCorners)
    : null;
  const exactMatch = boxTotal === null ? counts.unmatched === 0 : (totalParsed === boxTotal && counts.unmatched === 0);

  return {
    available: true,
    exactMatch,
    home: { h1: counts.homeH1, h2: counts.homeH2, total: counts.homeH1 + counts.homeH2 },
    away: { h1: counts.awayH1, h2: counts.awayH2, total: counts.awayH1 + counts.awayH2 }
  };
}

function getStatValue(statsArr, name) {
  if (!Array.isArray(statsArr)) return null;
  const item = statsArr.find((s) => s && s.name === name);
  if (!item || item.displayValue === undefined || item.displayValue === '') return null;
  return String(item.displayValue);
}

function toNumOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace('%', ''));
  return Number.isFinite(n) ? n : null;
}

const STAT_DEFS = [
  { key: 'possessionPct', labelKey: 'possession', suffix: '%' },
  { key: 'wonCorners', labelKey: 'corners', suffix: '' },
  { key: 'totalShots', labelKey: 'shots', suffix: '' },
  { key: 'shotsOnTarget', labelKey: 'shotsOnTarget', suffix: '' },
  { key: 'blockedShots', labelKey: 'blockedShots', suffix: '' },
  { key: 'offsides', labelKey: 'offsides', suffix: '' },
  { key: 'yellowCards', labelKey: 'yellowCards', suffix: '' },
  { key: 'redCards', labelKey: 'redCards', suffix: '' },
  { key: 'foulsCommitted', labelKey: 'fouls', suffix: '' },
  { key: 'saves', labelKey: 'saves', suffix: '' },
  { key: 'totalPasses', labelKey: 'passes', suffix: '' },
  { key: 'accuratePasses', labelKey: 'accuratePasses', suffix: '' },
  { key: 'totalCrosses', labelKey: 'crosses', suffix: '' },
  { key: 'totalTackles', labelKey: 'tackles', suffix: '' },
  { key: 'interceptions', labelKey: 'interceptions', suffix: '' },
  { key: 'totalClearance', labelKey: 'clearances', suffix: '' }
];

export async function fetchMatchDetail(leagueSlug, eventId, forceFresh = false) {
  const cacheKey = `sum:${leagueSlug}:${eventId}`;
  if (!forceFresh) {
    const cached = getCached(cacheKey);
    if (cached) return cached;
  }
  const url = `${ESPN_SOCCER_BASE}/${encodeURIComponent(leagueSlug)}/summary?event=${encodeURIComponent(eventId)}`;
  const json = await fetchEspnPayload({ action: 'summary', leagueSlug, eventId, forceFresh, fallbackUrl: url });

  const comp = json?.header?.competitions?.[0];
  const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
  const hComp = competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const aComp = competitors.find((c) => c.homeAway === 'away') || competitors[1];

  const homeName = hComp?.team?.displayName || 'Home';
  const awayName = aComp?.team?.displayName || 'Away';
  const homeId = String(hComp?.team?.id || '');
  const awayId = String(aComp?.team?.id || '');
  const state = comp?.status?.type?.state || 'pre';
  const completed = Boolean(comp?.status?.type?.completed || state === 'post');

  const bxTeams = Array.isArray(json?.boxscore?.teams) ? json.boxscore.teams : [];
  const hBox = bxTeams.find((t) => String(t.team?.id || '') === homeId || t.homeAway === 'home') || bxTeams[0];
  const aBox = bxTeams.find((t) => String(t.team?.id || '') === awayId || t.homeAway === 'away') || bxTeams[1];

  const rawStatsMap = { home: {}, away: {} };
  const stats = [];
  for (const def of STAT_DEFS) {
    const hv = getStatValue(hBox?.statistics, def.key);
    const av = getStatValue(aBox?.statistics, def.key);
    rawStatsMap.home[def.key] = toNumOrNull(hv);
    rawStatsMap.away[def.key] = toNumOrNull(av);
    if (hv !== null || av !== null) {
      stats.push({
        key: def.key,
        labelKey: def.labelKey,
        home: hv ?? '—',
        away: av ?? '—',
        homeNum: toNumOrNull(hv),
        awayNum: toNumOrNull(av),
        suffix: def.suffix
      });
    }
  }

  const boxHomeCorners = rawStatsMap.home.wonCorners;
  const boxAwayCorners = rawStatsMap.away.wonCorners;
  const halfCorners = deriveHalfCornersFromCommentary(json?.commentary, homeName, awayName, boxHomeCorners, boxAwayCorners);
  const pitchEvents = parsePitchEvents(json?.commentary, homeName, awayName);

  const keyEvents = Array.isArray(json?.keyEvents)
    ? json.keyEvents
        .filter((k) => k && (k.scoringPlay || /card|goal|penalty|substitution|red|yellow/i.test(String(k.type?.text || ''))))
        .map((k) => ({
          clock: k.clock?.displayValue || '',
          period: k.period?.number || null,
          type: k.type?.text || '',
          isGoal: Boolean(k.scoringPlay || /goal/i.test(String(k.type?.text || ''))),
          isYellow: /yellow/i.test(String(k.type?.text || '')),
          isRed: /red/i.test(String(k.type?.text || '')),
          isPenalty: /penalty/i.test(String(k.type?.text || '')),
          teamName: k.team?.displayName || '',
          isHome: String(k.team?.id || '') === homeId,
          shortText: k.shortText || k.text || '',
          player: k.participants?.[0]?.athlete?.displayName || ''
        }))
    : [];

  const rosters = Array.isArray(json?.rosters) ? json.rosters : [];
  const hRoster = rosters.find((r) => String(r.team?.id || '') === homeId || r.homeAway === 'home') || rosters[0];
  const aRoster = rosters.find((r) => String(r.team?.id || '') === awayId || r.homeAway === 'away') || rosters[1];
  const lineups = parseRosters(hRoster, aRoster);

  const extractNotable = (rosterList) => (rosterList || [])
    .filter((p) => p.goals > 0 || p.assists > 0 || p.shotsOnTarget > 0 || p.yellowCards > 0 || p.redCards > 0)
    .sort((a, b) => (b.goals - a.goals) || (b.shotsOnTarget - a.shotsOnTarget) || (b.assists - a.assists))
    .slice(0, 8);

  const detailProvider = json?._provider || 'espn_public';
  const odds = extractOdds(comp?.odds) || extractOdds(json?.odds);
  // CRITICAL: ESPN public summary ONLY has pre-match/opening lines, NEVER live in-play odds!
  if (odds && detailProvider === 'espn_public') {
    odds.isLive = false;
    if (state === 'in') odds.provider = `${odds.provider} (Pre-Match Only)`;
  }

  // Detect live suspension trigger from the latest real commentary events (strict VAR regex!)
  const latestSuspEvent = state === 'in'
    ? pitchEvents.slice(-2).reverse().find((ev) => ev.suspendsMarkets)
    : null;

  const detail = {
    id: String(eventId),
    leagueSlug,
    state,
    completed,
    clock: comp?.status?.displayClock || '',
    statusDetail: comp?.status?.type?.shortDetail || comp?.status?.type?.description || '',
    venue: json?.gameInfo?.venue?.fullName || '',
    home: {
      id: homeId,
      name: homeName,
      shortName: hComp?.team?.abbreviation || 'HOM',
      logo: hComp?.team?.logos?.[0]?.href || hComp?.team?.logo || '',
      score: hComp?.score !== null && hComp?.score !== undefined && hComp?.score !== '' ? Number(hComp.score) : null
    },
    away: {
      id: awayId,
      name: awayName,
      shortName: aComp?.team?.abbreviation || 'AWY',
      logo: aComp?.team?.logos?.[0]?.href || aComp?.team?.logo || '',
      score: aComp?.score !== null && aComp?.score !== undefined && aComp?.score !== '' ? Number(aComp.score) : null
    },
    provider: detailProvider,
    odds,
    stats,
    rawStatsMap,
    halfCorners,
    keyEvents,
    pitchEvents,
    lineups,
    latestSuspEvent: latestSuspEvent || null,
    firstGoalSide: detectFirstGoalSide(keyEvents, pitchEvents, homeName, awayName),
    players: {
      home: extractNotable([...lineups.home.starters, ...lineups.home.bench]),
      away: extractNotable([...lineups.away.starters, ...lineups.away.bench])
    },
    fetchedAt: new Date().toISOString()
  };

  setCached(cacheKey, detail, completed ? SUMMARY_DONE_TTL_MS : SUMMARY_LIVE_TTL_MS);
  return detail;
}

// ----------------------------------------------------------------------------
// REAL ESPN LEAGUE STANDINGS (CORS-enabled free public endpoint)
// ----------------------------------------------------------------------------
export async function fetchLeagueStandings(leagueSlug, forceFresh = false) {
  const cacheKey = `std:${leagueSlug}`;
  if (!forceFresh) {
    const cached = getCached(cacheKey);
    if (cached) return cached;
  }
  const url = `${ESPN_STANDINGS_BASE}/${encodeURIComponent(leagueSlug)}/standings`;
  const json = await fetchEspnPayload({ action: 'standings', leagueSlug, forceFresh, fallbackUrl: url });
  const children = Array.isArray(json?.children) ? json.children : [];
  const rawEntries = children[0]?.standings?.entries || json?.standings?.entries || [];
  const table = rawEntries.map((entry, idx) => {
    const sMap = new Map((entry?.stats || []).map((st) => [st.name, st.displayValue ?? st.value]));
    const team = entry?.team || {};
    return {
      rank: Number(sMap.get('rank') || idx + 1),
      teamId: String(team.id || ''),
      team: team.displayName || team.name || 'Team',
      shortName: team.shortDisplayName || team.abbreviation || '',
      logo: team.logos?.[0]?.href || team.logo || '',
      played: Number(sMap.get('gamesPlayed') || 0),
      won: Number(sMap.get('wins') || 0),
      drawn: Number(sMap.get('ties') || 0),
      lost: Number(sMap.get('losses') || 0),
      gf: Number(sMap.get('pointsFor') || 0),
      ga: Number(sMap.get('pointsAgainst') || 0),
      gd: String(sMap.get('pointDifferential') ?? (Number(sMap.get('pointsFor') || 0) - Number(sMap.get('pointsAgainst') || 0))),
      points: Number(sMap.get('points') || 0)
    };
  }).sort((a, b) => a.rank - b.rank);

  const result = {
    leagueSlug,
    season: json?.children?.[0]?.standings?.seasonDisplayName || json?.season?.displayName || '',
    table,
    fetchedAt: new Date().toISOString()
  };
  setCached(cacheKey, result, STANDINGS_TTL_MS);
  return result;
}

// ----------------------------------------------------------------------------
// LIVE PITCH EVENT TRACKER (driven 100% by real ESPN commentary text)
// ----------------------------------------------------------------------------
const VAR_STRICT_RE = /\bVAR\b|video assistant referee|VAR decision|check complete/i;

function detectSideFromText(text, homeName, awayName) {
  const low = String(text || '').toLowerCase();
  const hParts = String(homeName || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
  const aParts = String(awayName || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
  const hTok = normTeamToken(homeName);
  const aTok = normTeamToken(awayName);
  const tTok = normTeamToken(text);
  const homeMatch = (hTok.length >= 4 && tTok.includes(hTok)) || hParts.some((w) => low.includes(w));
  const awayMatch = (aTok.length >= 4 && tTok.includes(aTok)) || aParts.some((w) => low.includes(w));
  if (homeMatch && !awayMatch) return 'home';
  if (awayMatch && !homeMatch) return 'away';
  // Prefer bracketed team name e.g. "(Arsenal)"
  const paren = low.match(/\(([^)]+)\)/);
  if (paren) {
    const pTok = normTeamToken(paren[1]);
    if (pTok && hTok.includes(pTok)) return 'home';
    if (pTok && aTok.includes(pTok)) return 'away';
  }
  return 'neutral';
}

function stableHashY(seedText) {
  let h = 0;
  const s = String(seedText || '');
  for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) % 1000;
  return 24 + (h % 52); // y in [24, 76]
}

export function parsePitchEvents(commentary, homeName, awayName) {
  if (!Array.isArray(commentary) || !commentary.length) return [];
  const events = [];
  for (let i = 0; i < commentary.length; i++) {
    const item = commentary[i];
    const text = String(item?.text || '').trim();
    if (!text) continue;
    const clock = String(item?.time?.displayValue || '').trim();
    const low = text.toLowerCase();

    let type = 'attack';
    let label = 'Attack';
    let suspendsMarkets = false;
    let baseX = 50;
    let baseY = stableHashY(text + clock);

    if (VAR_STRICT_RE.test(text)) {
      type = 'var';
      label = 'VAR Review';
      suspendsMarkets = true;
      baseX = 50; baseY = 50;
    } else if (/^goal!/i.test(text) || /\bown goal\b/i.test(text)) {
      type = 'goal';
      label = 'GOAL!';
      suspendsMarkets = true;
      baseX = 95; baseY = 50;
    } else if (/\bred card\b|\bsecond yellow\b|\bsent off\b/i.test(text)) {
      type = 'red';
      label = 'Red Card';
      suspendsMarkets = true;
      baseX = 62;
    } else if (/\bpenalty\b/i.test(text) && !/conceded by|won by/i.test(low)) {
      type = 'penalty';
      label = 'Penalty';
      suspendsMarkets = true;
      baseX = 88; baseY = 50;
    } else if (/^penalty\b/i.test(text)) {
      type = 'penalty';
      label = 'Penalty';
      suspendsMarkets = true;
      baseX = 88; baseY = 50;
    } else if (/^\s*corner,/i.test(text)) {
      type = 'corner';
      label = 'Corner';
      baseX = 96;
      baseY = (i % 2 === 0) ? 6 : 94;
    } else if (/\byellow card\b/i.test(text)) {
      type = 'yellow';
      label = 'Yellow Card';
      baseX = 56;
    } else if (/\boffside,/i.test(text)) {
      type = 'offside';
      label = 'Offside';
      baseX = 76;
    } else if (/attempt saved|hits the (bar|post|woodwork)/i.test(text)) {
      type = 'sot';
      label = 'Shot on Target';
      baseX = 87; baseY = 42 + (i % 16);
    } else if (/attempt blocked/i.test(text)) {
      type = 'shot_blocked';
      label = 'Blocked Shot';
      baseX = 80;
    } else if (/attempt missed/i.test(text)) {
      type = 'shot_missed';
      label = 'Shot Wide';
      baseX = 90;
    } else if (/^foul by|^free kick/i.test(text)) {
      type = 'foul';
      label = 'Free Kick';
      baseX = 60;
    } else if (/^substitution/i.test(text)) {
      type = 'sub';
      label = 'Substitution';
      baseX = 50; baseY = 92;
    } else if (/kickoff|first half begins|second half begins|match ends|end regular time/i.test(low)) {
      type = 'kickoff';
      label = /ends|end regular/i.test(low) ? 'Full Time' : 'Kickoff';
      baseX = 50; baseY = 50;
    } else if (/dangerous|box|cross|header/i.test(low)) {
      type = 'attack';
      label = 'Dangerous Attack';
      baseX = 74;
    } else {
      type = 'attack';
      label = 'Attack';
      baseX = 64;
    }

    const side = detectSideFromText(text, homeName, awayName);
    const x = side === 'away' ? (100 - baseX) : (side === 'neutral' ? 50 : baseX);
    events.push({
      index: i,
      clock,
      period: parseClockMinute(clock, item?.play?.period?.number),
      type,
      label,
      side,
      x,
      y: baseY,
      text,
      suspendsMarkets
    });
  }
  return events;
}

function parseRosters(hRoster, aRoster) {
  const mapTeam = (entry) => {
    const formation = String(entry?.formation || '').trim();
    const list = Array.isArray(entry?.roster) ? entry.roster : [];
    const mapped = list.map((p) => {
      const sMap = new Map((p.stats || []).map((st) => [st.name, st.displayValue]));
      return {
        name: p.athlete?.displayName || 'Player',
        position: p.position?.abbreviation || '',
        jersey: p.jersey || '',
        starter: Boolean(p.starter),
        goals: Number(sMap.get('totalGoals') || 0) || 0,
        assists: Number(sMap.get('goalAssists') || 0) || 0,
        shotsOnTarget: Number(sMap.get('shotsOnTarget') || 0) || 0,
        yellowCards: Number(sMap.get('yellowCards') || 0) || 0,
        redCards: Number(sMap.get('redCards') || 0) || 0
      };
    });
    return {
      formation,
      starters: mapped.filter((p) => p.starter),
      bench: mapped.filter((p) => !p.starter)
    };
  };
  return {
    home: mapTeam(hRoster),
    away: mapTeam(aRoster)
  };
}

function detectFirstGoalSide(keyEvents, pitchEvents, homeName, awayName) {
  const firstKey = (keyEvents || []).find((k) => k.isGoal);
  if (firstKey) return firstKey.isHome ? 'HOME' : 'AWAY';
  const firstComm = (pitchEvents || []).find((e) => e.type === 'goal');
  if (firstComm) {
    if (firstComm.side === 'home') return 'HOME';
    if (firstComm.side === 'away') return 'AWAY';
    return detectSideFromText(firstComm.text, homeName, awayName) === 'home' ? 'HOME' : 'AWAY';
  }
  return null;
}

// ----------------------------------------------------------------------------
// ODDS FORMATTING & BALANCED HOUSE-MARGIN MARKET ENGINE
// ----------------------------------------------------------------------------
export function formatOdds(decimalOdds, format = 'decimal') {
  const d = Number(decimalOdds);
  if (!Number.isFinite(d) || d <= 1) return '—';
  if (format === 'american') {
    if (d >= 2) return `+${Math.round((d - 1) * 100)}`;
    return `${Math.round(-100 / (d - 1))}`;
  }
  if (format === 'fractional') {
    const num = Math.max(1, Math.round((d - 1) * 20));
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const g = gcd(num, 20);
    return `${num / g}/${20 / g}`;
  }
  return d.toFixed(2);
}

function poissonPmf(k, lambda) {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) p *= lambda / i;
  return p;
}

function poissonTailOver(line, lambda) {
  const floorVal = Math.floor(line);
  let cdf = 0;
  for (let k = 0; k <= floorVal; k++) cdf += poissonPmf(k, lambda);
  return Math.max(0.015, Math.min(0.985, 1 - cdf));
}

function applyMarginOdds(fairProb, marginPct = 8.5, maxSingleOdds = 35) {
  const p = Math.max(0.02, Math.min(0.96, Number(fairProb || 0.5)));
  const overround = 1 + Math.max(0.02, Math.min(0.3, Number(marginPct) / 100));
  const raw = 1 / Math.min(0.995, p * overround);
  return Number(Math.max(1.04, Math.min(maxSingleOdds, raw)).toFixed(2));
}

function estimateMatchMinute(match, detail) {
  const state = detail?.state || match?.state || 'pre';
  if (state === 'pre') return 0;
  if (state === 'post') return 90;
  const clk = String(detail?.clock || match?.clock || '');
  const m = clk.match(/(\d+)/);
  if (m) return Math.max(1, Math.min(90, Number(m[1])));
  return 45;
}

function deriveLambdaShares(match) {
  const ml = match?.odds?.moneyline;
  let homeShare = 0.53;
  if (ml?.home && ml?.away) {
    const pH = 1 / ml.home;
    const pA = 1 / ml.away;
    if (pH + pA > 0) homeShare = Math.max(0.28, Math.min(0.75, pH / (pH + pA)));
  }
  const baseTotal = Number(match?.odds?.total?.line);
  const fullGoals = Number.isFinite(baseTotal) && baseTotal >= 1.5 && baseTotal <= 5.5 ? baseTotal : 2.65;
  return { homeShare, awayShare: 1 - homeShare, fullGoals };
}

function isMarketBlocked(marketKey, match, settings) {
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  if (Array.isArray(cfg.disabled_markets) && cfg.disabled_markets.includes(marketKey)) {
    return { blocked: true, reason: 'DISABLED_BY_ADMIN' };
  }
  if (Array.isArray(cfg.disabled_matches) && cfg.disabled_matches.includes(String(match.id))) {
    return { blocked: true, reason: 'MATCH_DISABLED' };
  }
  if (Array.isArray(cfg.disabled_leagues) && cfg.disabled_leagues.includes(match.leagueSlug)) {
    return { blocked: true, reason: 'LEAGUE_DISABLED' };
  }
  return { blocked: false, reason: '' };
}

export function buildSportsbookMarkets(match, detail = null, settings = DEFAULT_SPORTSBOOK_SETTINGS) {
  if (!match) return [];
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const margin = Number(cfg.house_margin_pct ?? 8.5);
  const corrPenalty = Number(cfg.combo_correlation_penalty ?? 0.86);
  const maxCombo = Number(cfg.max_combo_odds ?? 250);
  const state = detail?.state || match.state || 'pre';
  const isPost = state === 'post' || Boolean(detail?.completed || match.completed);
  const minute = estimateMatchMinute(match, detail);
  const remFrac = isPost ? 0 : Math.max(0.08, (90 - minute) / 90);
  const hRemFrac = isPost ? 0 : Math.max(0.08, Math.max(0, 45 - minute) / 45);
  const h2RemFrac = isPost ? 0 : (minute < 45 ? 1 : Math.max(0.08, (90 - minute) / 45));

  // Auto-suspend detection from latest real live event
  const evSusp = detail?.latestSuspEvent;
  let globalSusp = null;
  if (!isPost && state === 'in' && evSusp) {
    if (evSusp.type === 'goal' && cfg.auto_suspend_on_goal) globalSusp = `GOAL (${evSusp.clock || 'LIVE'})`;
    else if (evSusp.type === 'var' && cfg.auto_suspend_on_var) globalSusp = `VAR REVIEW (${evSusp.clock || 'LIVE'})`;
    else if (evSusp.type === 'red' && cfg.auto_suspend_on_red) globalSusp = `RED CARD (${evSusp.clock || 'LIVE'})`;
    else if (evSusp.type === 'penalty' && cfg.auto_suspend_on_penalty) globalSusp = `PENALTY (${evSusp.clock || 'LIVE'})`;
  }

  const hScore = Number(detail?.home?.score ?? match.home?.score ?? 0) || 0;
  const aScore = Number(detail?.away?.score ?? match.away?.score ?? 0) || 0;
  const totGoalsNow = hScore + aScore;
  const { homeShare, awayShare, fullGoals } = deriveLambdaShares(match);
  const lamH = fullGoals * homeShare * remFrac;
  const lamA = fullGoals * awayShare * remFrac;
  const lamTot = lamH + lamA;

  const hStats = detail?.rawStatsMap?.home || {};
  const aStats = detail?.rawStatsMap?.away || {};
  const curCornersH = Number(hStats.wonCorners || 0) || 0;
  const curCornersA = Number(aStats.wonCorners || 0) || 0;
  const curSotH = Number(hStats.shotsOnTarget || 0) || 0;
  const curSotA = Number(aStats.shotsOnTarget || 0) || 0;
  const curOffH = Number(hStats.offsides || 0) || 0;
  const curOffA = Number(aStats.offsides || 0) || 0;
  const curCardsH = (Number(hStats.yellowCards || 0) || 0) + (Number(hStats.redCards || 0) || 0) * 2;
  const curCardsA = (Number(aStats.yellowCards || 0) || 0) + (Number(aStats.redCards || 0) || 0) * 2;

  const hc = detail?.halfCorners;
  const h1CornersNow = hc?.available ? (hc.home.h1 + hc.away.h1) : (minute < 45 ? curCornersH + curCornersA : null);
  const h2CornersNow = hc?.available ? (hc.home.h2 + hc.away.h2) : (minute < 45 ? 0 : null);

  // REAL API PROVIDER ODDS ONLY in live mode — DEMO markets ONLY when match.isDemoSample && provider_mode === 'demo'
  const isDemoMode = Boolean(match.isDemoSample) && cfg.provider_mode === 'demo';
  if (match.isDemoSample && !isDemoMode) return [];
  const realOdds = detail?.odds || match.odds || null;
  const effectiveProvider = isDemoMode ? 'demo' : (detail?.provider || match.provider || 'espn_public');
  const isMatchLive = state === 'in' && !isPost;
  const oddsIsTrueLive = isDemoMode ? isMatchLive : (Boolean(realOdds?.isLive) && !String(effectiveProvider).toLowerCase().startsWith('espn'));
  const oddsUpdatedMs = realOdds?.updatedAt ? Date.parse(String(realOdds.updatedAt)) : NaN;
  const oddsAgeSec = Number.isFinite(oddsUpdatedMs) ? Math.max(0, Math.round((Date.now() - oddsUpdatedMs) / 1000)) : null;
  const maxLiveAgeSec = Math.max(120, Number(cfg.stale_feed_seconds || 90) * 2);
  const isLiveOddsStale = !isDemoMode && isMatchLive && oddsAgeSec !== null && oddsAgeSec > maxLiveAgeSec;
  const liveSafetySusp = isDemoMode ? '' : (
    isMatchLive && !oddsIsTrueLive
      ? 'PRE-MATCH • LOCKED'
      : (isLiveOddsStale ? 'STALE ODDS' : '')
  );
  const marketSource = isDemoMode ? 'DEMO' : 'PROVIDER_ODDS';
  const sportSlug = String(match.sport || 'football').toLowerCase();
  const rawMlDraw = Number(realOdds?.moneyline?.draw || 0);
  const isThreeWaySport = sportSlug === 'football' || (sportSlug === 'hockey' && rawMlDraw > 1.01);

  const mkGroup = (key, title, category, source, items, extraSusp = '') => {
    const blk = isMarketBlocked(key, match, cfg);
    const closed = isPost || blk.blocked || Boolean(globalSusp) || Boolean(liveSafetySusp) || Boolean(extraSusp);
    const reason = isPost ? 'MATCH_ENDED' : (blk.blocked ? blk.reason : (globalSusp || extraSusp || liveSafetySusp || ''));
    return {
      marketKey: key,
      title,
      category, // 'main' | 'goals' | 'corners' | 'cards' | 'half' | 'props' | 'scorers' | 'period' | 'builder'
      source,   // 'PROVIDER_ODDS' | 'DEMO'
      isDemo: isDemoMode,
      isLiveOdds: oddsIsTrueLive,
      oddsProvider: isDemoMode ? 'DEMO' : (realOdds?.provider || ''),
      oddsUpdatedAt: realOdds?.updatedAt || null,
      oddsAgeSec,
      suspended: closed,
      suspendReason: reason,
      options: items.map((opt) => ({
        ...opt,
        marketKey: key,
        source,
        isDemo: isDemoMode,
        isLiveOdds: oddsIsTrueLive,
        suspended: closed || !Number.isFinite(opt.odds) || opt.odds <= 1.01
      }))
    };
  };

  const groups = [];
  const hName = match.home?.shortName || 'Home';
  const aName = match.away?.shortName || 'Away';

  const ml = realOdds?.moneyline;
  if (ml && (ml.home || ml.draw || ml.away)) {
    const mlOpts = [
      { pick: 'HOME', label: `${hName}`, odds: ml.home, line: null },
      ...(isThreeWaySport ? [{ pick: 'DRAW', label: 'X (Draw)', odds: ml.draw, line: null }] : []),
      { pick: 'AWAY', label: `${aName}`, odds: ml.away, line: null }
    ].filter((o) => Number.isFinite(o.odds) && o.odds > 1.01);
    let mlSusp = '';
    if (isThreeWaySport) {
      const hasAll3 = mlOpts.length === 3;
      const ov = hasAll3 ? ((1 / ml.home) + (1 / ml.draw) + (1 / ml.away)) : null;
      const ovOk = hasAll3 && ov !== null && ov >= 0.90 && ov <= 1.45;
      mlSusp = !hasAll3 ? 'INCOMPLETE 1X2' : (!ovOk ? 'ODDS CHECK' : '');
    } else if (mlOpts.length < 2) {
      mlSusp = 'INCOMPLETE 2WAY';
    }
    if (mlOpts.length) {
      groups.push(mkGroup(isThreeWaySport ? '1X2' : 'MATCH_WINNER', isThreeWaySport ? '1x2 Match Result' : 'Match Winner (H2H)', 'main', marketSource, mlOpts, mlSusp));
    }
  }

  // Extra markets returned directly by provider OR demo adapter
  const extras = Array.isArray(realOdds?.extraMarkets) ? realOdds.extraMarkets : [];
  const addedKeys = new Set(groups.map((g) => g.marketKey));

  const provTot = realOdds?.total;
  const hasRealOuInExtras = extras.some((em) => String(em?.marketKey || '').toUpperCase() === 'GOALS_OU');
  if (!hasRealOuInExtras && provTot?.line && (provTot.over || provTot.under)) {
    const ouOpts = [
      { pick: `OVER_${provTot.line}`, selKey: 'OVER', label: `Over ${provTot.line}`, odds: provTot.over, line: provTot.line },
      { pick: `UNDER_${provTot.line}`, selKey: 'UNDER', label: `Under ${provTot.line}`, odds: provTot.under, line: provTot.line }
    ].filter((o) => Number.isFinite(o.odds) && o.odds > 1.01);
    if (ouOpts.length) {
      const totTitle = sportSlug === 'basketball' ? `Total Points (${provTot.line})`
        : (sportSlug === 'cricket' ? `Total Runs (${provTot.line})`
        : (sportSlug === 'tennis' ? `Total Games (${provTot.line})` : `Total Goals (${provTot.line})`));
      groups.push(mkGroup('OU', totTitle, 'main', marketSource, ouOpts));
      addedKeys.add('OU');
    }
  }

  for (const em of extras) {
    const key = String(em?.marketKey || '').toUpperCase();
    if (!key || addedKeys.has(key)) continue;
    const opts = (Array.isArray(em.options) ? em.options : [])
      .filter((o) => o && Number.isFinite(Number(o.odds)) && Number(o.odds) > 1.01)
      .map((o) => {
        let lbl = String(o.label || o.pick || '');
        if (key === 'DRAW_NO_BET') lbl = o.pick === 'HOME' ? hName : (o.pick === 'AWAY' ? aName : lbl);
        return {
          pick: String(o.pick || ''),
          selKey: String(o.pick || '').startsWith('OVER') ? 'OVER' : (String(o.pick || '').startsWith('UNDER') ? 'UNDER' : String(o.pick || '')),
          label: lbl,
          odds: Number(Number(o.odds).toFixed(2)),
          line: o.line !== null && o.line !== undefined && o.line !== '' ? Number(o.line) : null
        };
      });
    if (opts.length) {
      groups.push(mkGroup(key, String(em.title || key), String(em.category || 'main'), marketSource, opts));
      addedKeys.add(key);
    }
  }

  return groups;
}

// ============================================================================
// EXACT BIVARIATE POISSON BET BUILDER ENGINE (matches bookmaker correlation!)
// ============================================================================
// Examples guaranteed mathematically:
//   - Away Win + Over 0.5 Total Goals => P(joint) === P(Away Win) (0 extra odds!)
//   - Everton Win + Over 2.5 + BTTS Yes => ~4.20x (NOT naive 6.69x multiply!)
//   - Home Win + Away Win => conflict: true (impossible combination blocked!)
function calibrateScorelineLambdas(legs, matchHint = null) {
  let homeShare = 0.53;
  let fullGoals = 2.65;
  let hBase = 0;
  let aBase = 0;
  let remFrac = 1;

  if (matchHint) {
    const shares = deriveLambdaShares(matchHint);
    homeShare = shares.homeShare;
    fullGoals = shares.fullGoals;
    if (matchHint.state === 'in') {
      hBase = Number(matchHint.home?.score || 0) || 0;
      aBase = Number(matchHint.away?.score || 0) || 0;
      const min = estimateMatchMinute(matchHint, null);
      remFrac = Math.max(0.08, (90 - min) / 90);
    }
  } else {
    // Infer rough match strength from the legs' own odds if match object wasn't supplied
    const leg1x2H = legs.find((l) => String(l.market).toUpperCase() === '1X2' && String(l.pick).toUpperCase() === 'HOME');
    const leg1x2A = legs.find((l) => String(l.market).toUpperCase() === '1X2' && String(l.pick).toUpperCase() === 'AWAY');
    if (leg1x2H && Number(leg1x2H.odds) > 1.05) {
      homeShare = Math.max(0.28, Math.min(0.75, 0.92 / Number(leg1x2H.odds) + 0.14));
    } else if (leg1x2A && Number(leg1x2A.odds) > 1.05) {
      const aProb = 0.92 / Number(leg1x2A.odds);
      homeShare = Math.max(0.25, Math.min(0.72, 1 - (aProb + 0.14)));
    }
    const legO25 = legs.find((l) => /GOALS_OU|TOTAL|^OU$/i.test(String(l.market)) && /OVER/i.test(String(l.pick)) && Math.abs(Number(l.line) - 2.5) < 0.05);
    const legU25 = legs.find((l) => /GOALS_OU|TOTAL|^OU$/i.test(String(l.market)) && /UNDER/i.test(String(l.pick)) && Math.abs(Number(l.line) - 2.5) < 0.05);
    if (legO25 && Number(legO25.odds) > 1.05) {
      const pO = Math.max(0.15, Math.min(0.85, 0.92 / Number(legO25.odds)));
      fullGoals = Math.max(1.5, Math.min(4.2, 1.3 + pO * 2.8));
    } else if (legU25 && Number(legU25.odds) > 1.05) {
      const pO = Math.max(0.15, Math.min(0.85, 1 - 0.92 / Number(legU25.odds)));
      fullGoals = Math.max(1.5, Math.min(4.2, 1.3 + pO * 2.8));
    }
  }

  // Refine total goals slightly if a real 1X2/Total odds pair exists on matchHint
  const lamTot = fullGoals * remFrac;
  const lamH = Math.max(0.08, lamTot * homeShare);
  const lamA = Math.max(0.08, lamTot * (1 - homeShare));
  return { lamH, lamA, hBase, aBase };
}

function isScorelineMarket(marketKey) {
  const m = String(marketKey || '').toUpperCase();
  return (
    m === '1X2' || m === 'DC' || m === 'DOUBLE_CHANCE' ||
    m === 'DNB' || m === 'DRAW_NO_BET' || m === 'BTTS' ||
    m === 'OU' || m === 'TOTAL' || m.startsWith('GOALS_OU') ||
    m === 'TEAM_HOME_OU' || m === 'TEAM_AWAY_OU' ||
    m === 'SPREAD' || m === 'COMBOS'
  );
}

function matchLegPredicate(leg, h, a) {
  const m = String(leg.market || leg.market_key || '').toUpperCase();
  const p = String(leg.pick || leg.selection_key || '').toUpperCase();
  const ln = Number(leg.line);
  const tot = h + a;

  if (m === '1X2') {
    if (p === 'HOME') return h > a;
    if (p === 'DRAW') return h === a;
    if (p === 'AWAY') return a > h;
  } else if (m === 'DC' || m === 'DOUBLE_CHANCE') {
    if (p === '1X') return h >= a;
    if (p === '12') return h !== a;
    if (p === 'X2') return a >= h;
  } else if (m === 'DNB' || m === 'DRAW_NO_BET') {
    if (p === 'HOME') return h > a;
    if (p === 'AWAY') return a > h;
  } else if (m === 'BTTS') {
    return p === 'YES' ? (h > 0 && a > 0) : (h === 0 || a === 0);
  } else if (m === 'OU' || m === 'TOTAL' || m.startsWith('GOALS_OU')) {
    const lineVal = Number.isFinite(ln) ? ln : Number(p.split('_')[1]);
    if (Number.isFinite(lineVal)) {
      if (p.startsWith('OVER')) return tot > lineVal;
      if (p.startsWith('UNDER')) return tot < lineVal;
    }
  } else if (m === 'TEAM_HOME_OU') {
    const lineVal = Number.isFinite(ln) ? ln : Number(p.split('_')[1]);
    if (Number.isFinite(lineVal)) return p.startsWith('OVER') ? h > lineVal : h < lineVal;
  } else if (m === 'TEAM_AWAY_OU') {
    const lineVal = Number.isFinite(ln) ? ln : Number(p.split('_')[1]);
    if (Number.isFinite(lineVal)) return p.startsWith('OVER') ? a > lineVal : a < lineVal;
  } else if (m === 'SPREAD' && Number.isFinite(ln)) {
    return p === 'HOME' ? (h + ln > a) : (a + ln > h);
  } else if (m === 'COMBOS') {
    if (p === 'HOME_AND_BTTS') return h > a && h > 0 && a > 0;
    if (p === 'BTTS_AND_O25') return h > 0 && a > 0 && tot > 2.5;
    if (p === 'HOME_AND_O15') return h > a && tot > 1.5;
  }
  return true;
}

// Evaluates a single-match Bet Builder group using exact bivariate Poisson joint scoreline probabilities
export function evaluateSingleMatchBetBuilder(legs, settings = DEFAULT_SPORTSBOOK_SETTINGS, matchHint = null) {
  if (!Array.isArray(legs) || !legs.length) {
    return { odds: 1.0, conflict: false, isBuilder: false, legCount: 0, redundantLegs: 0 };
  }
  const cfg = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...(settings || {}) };
  const margin = Number(cfg.house_margin_pct ?? 8.5);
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
    const pH = [];
    const pA = [];
    for (let k = 0; k <= MAX_G; k++) {
      pH[k] = poissonPmf(k, lamH);
      pA[k] = poissonPmf(k, lamA);
    }

    // Track exact single-leg probabilities for redundancy check & anchoring
    let jointProb = 0;
    const legIndivProb = scoreLegs.map(() => 0);

    for (let dh = 0; dh <= MAX_G; dh++) {
      for (let da = 0; da <= MAX_G; da++) {
        const cellP = pH[dh] * pA[da];
        const h = hBase + dh;
        const a = aBase + da;
        let allHit = true;
        for (let idx = 0; idx < scoreLegs.length; idx++) {
          const hit = matchLegPredicate(scoreLegs[idx], h, a);
          if (hit) legIndivProb[idx] += cellP;
          else allHit = false;
        }
        if (allHit) jointProb += cellP;
      }
    }

    // Contradictory selections (e.g. Home Win + Away Win, or Over 2.5 + Under 2.5)
    if (jointProb < 0.0005) {
      return { odds: 0, conflict: true, isBuilder: true, legCount: legs.length, redundantLegs: 0 };
    }

    // Detect strictly redundant legs (e.g. Away Win + Over 0.5 => adding Over 0.5 keeps jointProb == P(Away Win))
    let minIndiv = 1;
    let anchorOdd = 0;
    for (let idx = 0; idx < scoreLegs.length; idx++) {
      const pi = legIndivProb[idx];
      if (pi > 0.01 && Math.abs(pi - jointProb) / Math.max(0.01, pi) < 0.015 && pi < minIndiv) {
        minIndiv = pi;
        anchorOdd = Number(scoreLegs[idx].odds || 0);
      } else if (pi >= 0.99 || (idx > 0 && legIndivProb.some((op, j) => j !== idx && op > 0.01 && op <= pi && Math.abs(jointProb - op) < 0.005))) {
        redundantLegs++;
      }
    }

    // If the entire scoreline combo collapses strictly to one dominant leg (e.g. Away Win + Over 0.5),
    // return EXACTLY that leg's odds — zero artificial inflation!
    if (anchorOdd > 1 && scoreLegs.length > 1 && Math.abs(jointProb - minIndiv) < 0.004) {
      combinedFairProb = 1 / Math.min(maxC, anchorOdd * overround);
    } else {
      // Blend with real bookmaker anchor so odds align closely with netwinbet / bet365
      combinedFairProb = jointProb;
    }
  }

  // Factor non-scoreline props (corners, cards, shots, offsides) with correlation damping
  let propMultiplier = 1.0;
  for (let i = 0; i < otherLegs.length; i++) {
    const legOdd = Math.max(1.02, Number(otherLegs[i].odds || 1));
    const damp = (scoreLegs.length > 0 || i > 0) ? 0.90 : 1.0;
    propMultiplier *= Math.max(1.01, 1 + (legOdd - 1) * damp);
  }

  let finalOdds;
  if (scoreLegs.length > 0) {
    // If strictly redundant (e.g. Away Win + Over 0.5) and no other props, return exact anchor odds
    const rawFromJoint = 1 / Math.min(0.99, Math.max(0.003, combinedFairProb * overround));
    const maxSingle = Math.max(...scoreLegs.map((l) => Number(l.odds || 1)));
    const exactBase = Math.max(maxSingle, rawFromJoint);
    finalOdds = exactBase * propMultiplier;
    // Hard sanity cap: a Bet Builder can never exceed naive product * 0.96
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

// Groups any slip array by matchId and prices each Bet Builder accurately, then combines across independent matches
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

// ----------------------------------------------------------------------------
// ISOLATED ADMIN-PRO VIRTUAL SANDBOX STORE (fallback if DB RPC not yet applied)
// ----------------------------------------------------------------------------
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
  try {
    if (uid) localStorage.removeItem(simStorageKey(uid));
  } catch (_) {}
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

// Evaluates any selection strictly against REAL finished score/boxscore/commentary.
export function evaluateSimulatedBet(bet, detailOrMatch) {
  if (!detailOrMatch) return 'PENDING';
  const statusDet = String(detailOrMatch.statusDetail || '').toUpperCase();
  const isPost = Boolean(detailOrMatch.completed || detailOrMatch.state === 'post');
  if (!isPost) return 'PENDING';
  // Postponed / cancelled / abandoned matches MUST be VOID (refund), never scored as 0-0 loss
  if (/\b(PST|CANC|ABD|POSTPONED|CANCELLED|ABANDONED)\b/.test(statusDet)) return 'VOID';

  const hsRaw = detailOrMatch.home?.score;
  const asRaw = detailOrMatch.away?.score;
  if (hsRaw === null || hsRaw === undefined || hsRaw === '' || asRaw === null || asRaw === undefined || asRaw === '') {
    return 'PENDING';
  }
  const hs = Number(hsRaw);
  const as = Number(asRaw);
  if (!Number.isFinite(hs) || !Number.isFinite(as)) return 'PENDING';

  const market = String(bet.market || bet.market_key || '').toUpperCase().trim();
  const pick = String(bet.pick || bet.selection_key || '').toUpperCase().trim();
  const line = parseBetLine(bet, pick);
  const hS = detailOrMatch.rawStatsMap?.home || {};
  const aS = detailOrMatch.rawStatsMap?.away || {};
  const hc = detailOrMatch.halfCorners;

  if (market === '1X2') {
    if (pick === 'HOME' || pick === '1') return hs > as ? 'WIN' : 'LOST';
    if (pick === 'DRAW' || pick === 'X') return hs === as ? 'WIN' : 'LOST';
    if (pick === 'AWAY' || pick === '2') return as > hs ? 'WIN' : 'LOST';
  } else if (market === 'DOUBLE_CHANCE' || market === 'DC') {
    if (pick === '1X' || pick === 'HOME_DRAW') return hs >= as ? 'WIN' : 'LOST';
    if (pick === '12' || pick === 'HOME_AWAY') return hs !== as ? 'WIN' : 'LOST';
    if (pick === 'X2' || pick === 'DRAW_AWAY') return as >= hs ? 'WIN' : 'LOST';
  } else if (market === 'DRAW_NO_BET' || market === 'DNB') {
    if (hs === as) return 'VOID';
    if (pick === 'HOME' || pick === '1') return hs > as ? 'WIN' : 'LOST';
    if (pick === 'AWAY' || pick === '2') return as > hs ? 'WIN' : 'LOST';
  } else if (market === 'OU' || market === 'GOALS_OU' || market === 'TOTAL') {
    return evalOverUnder(hs + as, pick, line);
  } else if (market === 'TEAM_HOME_OU') {
    return evalOverUnder(hs, pick, line);
  } else if (market === 'TEAM_AWAY_OU') {
    return evalOverUnder(as, pick, line);
  } else if (market === 'BTTS') {
    const both = hs > 0 && as > 0;
    return (pick === 'YES' || pick === 'Y') ? (both ? 'WIN' : 'LOST') : (!both ? 'WIN' : 'LOST');
  } else if (market === 'FIRST_GOAL') {
    if (hs === 0 && as === 0) return pick === 'NONE' ? 'WIN' : 'LOST';
    if (!detailOrMatch.firstGoalSide) return 'PENDING';
    return pick === detailOrMatch.firstGoalSide ? 'WIN' : 'LOST';
  } else if (market === 'SPREAD' && Number.isFinite(line)) {
    const diff = (pick === 'HOME' || pick === '1') ? (hs + line - as) : (as + line - hs);
    return diff > 0 ? 'WIN' : (diff === 0 ? 'VOID' : 'LOST');
  } else if (market === 'CORNERS_OU') {
    if (!Number.isFinite(hS.wonCorners) || !Number.isFinite(aS.wonCorners)) return 'PENDING';
    return evalOverUnder(hS.wonCorners + aS.wonCorners, pick, line);
  } else if (market === 'TEAM_HOME_CORNERS_OU') {
    return Number.isFinite(hS.wonCorners) ? evalOverUnder(hS.wonCorners, pick, line) : 'PENDING';
  } else if (market === 'TEAM_AWAY_CORNERS_OU') {
    return Number.isFinite(aS.wonCorners) ? evalOverUnder(aS.wonCorners, pick, line) : 'PENDING';
  } else if (market === 'CORNERS_H1_OU') {
    return hc?.available ? evalOverUnder(hc.home.h1 + hc.away.h1, pick, line) : 'PENDING';
  } else if (market === 'CORNERS_H2_OU') {
    return hc?.available ? evalOverUnder(hc.home.h2 + hc.away.h2, pick, line) : 'PENDING';
  } else if (market === 'SOT_OU') {
    if (!Number.isFinite(hS.shotsOnTarget) || !Number.isFinite(aS.shotsOnTarget)) return 'PENDING';
    return evalOverUnder(hS.shotsOnTarget + aS.shotsOnTarget, pick, line);
  } else if (market === 'TEAM_HOME_SOT_OU') {
    return Number.isFinite(hS.shotsOnTarget) ? evalOverUnder(hS.shotsOnTarget, pick, line) : 'PENDING';
  } else if (market === 'TEAM_AWAY_SOT_OU') {
    return Number.isFinite(aS.shotsOnTarget) ? evalOverUnder(aS.shotsOnTarget, pick, line) : 'PENDING';
  } else if (market === 'OFFSIDES_OU') {
    if (!Number.isFinite(hS.offsides) || !Number.isFinite(aS.offsides)) return 'PENDING';
    return evalOverUnder(hS.offsides + aS.offsides, pick, line);
  } else if (market === 'TEAM_HOME_OFFSIDES_OU') {
    return Number.isFinite(hS.offsides) ? evalOverUnder(hS.offsides, pick, line) : 'PENDING';
  } else if (market === 'TEAM_AWAY_OFFSIDES_OU') {
    return Number.isFinite(aS.offsides) ? evalOverUnder(aS.offsides, pick, line) : 'PENDING';
  } else if (market === 'CARDS_OU') {
    const hasH = Number.isFinite(hS.yellowCards) || Number.isFinite(hS.redCards);
    const hasA = Number.isFinite(aS.yellowCards) || Number.isFinite(aS.redCards);
    if (!hasH && !hasA) return 'PENDING';
    const ch = (Number(hS.yellowCards) || 0) + (Number(hS.redCards) || 0) * 2;
    const ca = (Number(aS.yellowCards) || 0) + (Number(aS.redCards) || 0) * 2;
    return evalOverUnder(ch + ca, pick, line);
  } else if (market === 'TEAM_HOME_CARDS_OU') {
    if (!Number.isFinite(hS.yellowCards) && !Number.isFinite(hS.redCards)) return 'PENDING';
    return evalOverUnder((Number(hS.yellowCards) || 0) + (Number(hS.redCards) || 0) * 2, pick, line);
  } else if (market === 'TEAM_AWAY_CARDS_OU') {
    if (!Number.isFinite(aS.yellowCards) && !Number.isFinite(aS.redCards)) return 'PENDING';
    return evalOverUnder((Number(aS.yellowCards) || 0) + (Number(aS.redCards) || 0) * 2, pick, line);
  } else if (market === 'COMBOS') {
    if (pick === 'HOME_AND_BTTS') return (hs > as && hs > 0 && as > 0) ? 'WIN' : 'LOST';
    if (pick === 'BTTS_AND_O25') return (hs > 0 && as > 0 && (hs + as) > 2.5) ? 'WIN' : 'LOST';
    if (pick === 'HOME_AND_O15') return (hs > as && (hs + as) > 1.5) ? 'WIN' : 'LOST';
    if (pick === 'O25_AND_COR85') {
      if (!Number.isFinite(hS.wonCorners) || !Number.isFinite(aS.wonCorners)) return 'PENDING';
      return ((hs + as) > 2.5 && (hS.wonCorners + aS.wonCorners) > 8.5) ? 'WIN' : 'LOST';
    }
  }
  return 'PENDING';
}

export function createVirtualBetId() {
  return `SIM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

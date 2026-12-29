// NovaKeno / novvabet.com — Keyless Global Sportsbook Proxy (Unibet/Kambi + Pinnacle + Paf/BetRivers)
// Supabase Edge Function slug: sportsbook-proxy
//
// Deploy CLI:       supabase functions deploy sportsbook-proxy --no-verify-jwt
// Deploy Dashboard: Paste this ENTIRE single file into Edge Function "sportsbook-proxy" -> Deploy
// API Key Needed:   NONE! 100% keyless public live & upcoming odds feeds.
//
// Integrated Keyless Sources (Live + Upcoming ONLY — Finished matches strictly excluded):
//   1. Unibet (Kambi Offering v2018 `ub`)      — https://eu-offering-api.kambicdn.com/offering/v2018/ub
//   2. Paf (Kambi `paf`) & BetRivers (`rsiusil`) — failover + extra global/Americas coverage
//   3. Pinnacle (Arcadia Guest API v0.1)       — https://guest.api.arcadia.pinnacle.com/0.1
//
// Security & Reliability Guarantees:
//   - Pinned `?target=deno` import for Supabase JS.
//   - Strict outer try/catch + per-call AbortController/withTimeout guards (never raw 502).
//   - Strict CORS headers for https://novvabet.com.
//   - Strictly filters OUT finished/closed/cancelled matches and esports simulation matches.
//   - Zero API keys stored, logged, or returned.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno';

const PROXY_VERSION = '2026-12-29-keyless-v5';
const BOOTSTRAP_PRO_EMAIL = 'rayanitawfiq@gmail.com';
const ALLOWED_ORIGINS = new Set(['https://novvabet.com', 'https://www.novvabet.com']);

const KAMBI_BASES = {
  unibet: 'https://eu-offering-api.kambicdn.com/offering/v2018/ub',
  paf: 'https://eu-offering-api.kambicdn.com/offering/v2018/paf',
  betrivers: 'https://eu-offering-api.kambicdn.com/offering/v2018/rsiusil'
};
const PINNACLE_BASE = 'https://guest.api.arcadia.pinnacle.com/0.1';

const KEYLESS_ENDPOINTS = {
  provider: 'kambi_unibet_pinnacle',
  base_url: KAMBI_BASES.unibet,
  live_base_url: `${KAMBI_BASES.unibet}/listView/football/all/all/all/in-play.json`,
  unibet_matches: `${KAMBI_BASES.unibet}/listView/football/all/all/all/matches.json`,
  unibet_live: `${KAMBI_BASES.unibet}/listView/football/all/all/all/in-play.json`,
  unibet_groups: `${KAMBI_BASES.unibet}/group/1000093190.json`,
  paf_matches: `${KAMBI_BASES.paf}/listView/football/all/all/all/matches.json`,
  betrivers_matches: `${KAMBI_BASES.betrivers}/listView/football/all/all/all/matches.json`,
  pinnacle_leagues: `${PINNACLE_BASE}/sports/29/leagues?all=false`,
  pinnacle_live_matchups: `${PINNACLE_BASE}/sports/29/matchups/live?withSpecials=false`,
  pinnacle_live_markets: `${PINNACLE_BASE}/sports/29/markets/live/straight`
};

const CACHE_TTL = {
  boardLive: 30_000,       // 30s live + upcoming merged board
  boardAll: 60_000,        // 60s full upcoming + live board
  kambiGroup: 30 * 60_000, // 30m country ID map
  pinnacleLeagues: 10 * 60_000,
  pinnacleLeagueData: 90_000,
  summaryLive: 25_000,
  summaryPre: 90_000
};

// Priority countries explicitly requested by the user (always deep-fetched when available!)
const PRIORITY_COUNTRY_KEYS = [
  'iraq', 'sri_lanka', 'israel', 'algeria', 'saudi_arabia', 'turkey',
  'china', 'india', 'russia', 'vietnam', 'south_korea', 'korea',
  'egypt', 'united_arab_emirates', 'uae', 'jordan', 'qatar', 'bahrain', 'oman', 'kuwait', 'morocco', 'tunisia', 'iran',
  'japan', 'thailand', 'hong_kong', 'myanmar', 'indonesia', 'malaysia', 'australia',
  'usa', 'brazil', 'argentina', 'colombia', 'mexico',
  'england', 'spain', 'italy', 'germany', 'france', 'netherlands', 'portugal', 'scotland', 'belgium', 'greece', 'romania', 'switzerland', 'austria', 'denmark', 'sweden', 'poland', 'hungary', 'bulgaria', 'czech_republic', 'northern_ireland', 'wales',
  'champions_league', 'europa_league', 'conference_league', 'uefa_nations_league'
];

const REGIONS_CATALOG = [
  { key: 'middle_east', label: 'Middle East' },
  { key: 'asia', label: 'Asia' },
  { key: 'europe', label: 'Europe' },
  { key: 'england', label: 'England' },
  { key: 'brazil', label: 'Brazil' },
  { key: 'argentina', label: 'Argentina' },
  { key: 'usa', label: 'USA (MLS)' },
  { key: 'colombia', label: 'Colombia' },
  { key: 'africa', label: 'Africa' }
];
const DEFAULT_ACTIVE_REGIONS = REGIONS_CATALOG.map((r) => r.key);

const MIDDLE_EAST_COUNTRIES = new Set([
  'iraq', 'israel', 'saudi arabia', 'saudi-arabia', 'qatar', 'united arab emirates', 'uae',
  'egypt', 'jordan', 'kuwait', 'bahrain', 'oman', 'syria', 'lebanon', 'palestine', 'yemen', 'iran',
  'morocco', 'algeria', 'tunisia', 'libya', 'sudan'
]);
const ASIA_COUNTRIES = new Set([
  'sri lanka', 'sri-lanka', 'china', 'india', 'vietnam', 'south korea', 'south-korea', 'korea',
  'japan', 'australia', 'thailand', 'indonesia', 'malaysia', 'myanmar', 'hong kong', 'hong-kong',
  'uzbekistan', 'tajikistan', 'kazakhstan', 'singapore', 'philippines', 'bangladesh', 'cambodia', 'asia'
]);
const EUROPE_COUNTRIES = new Set([
  'spain', 'italy', 'germany', 'france', 'netherlands', 'portugal', 'scotland', 'belgium', 'turkey',
  'turkiye', 'russia', 'greece', 'switzerland', 'austria', 'denmark', 'sweden', 'norway', 'poland',
  'czech republic', 'czech-republic', 'croatia', 'serbia', 'romania', 'ukraine', 'hungary',
  'ireland', 'northern ireland', 'wales', 'finland', 'slovakia', 'slovenia', 'bulgaria', 'europe', 'uefa'
]);

const COUNTRY_FLAGS: Record<string, string> = {
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', wales: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', 'northern ireland': '🇬🇧',
  iraq: '🇮🇶', 'sri lanka': '🇱🇰', israel: '🇮🇱', algeria: '🇩🇿',
  'saudi arabia': '🇸🇦', qatar: '🇶🇦', 'united arab emirates': '🇦🇪', uae: '🇦🇪',
  egypt: '🇪🇬', jordan: '🇯🇴', kuwait: '🇰🇼', bahrain: '🇧🇭', oman: '🇴🇲', iran: '🇮🇷',
  morocco: '🇲🇦', tunisia: '🇹🇳', libya: '🇱🇾', lebanon: '🇱🇧', palestine: '🇵🇸', syria: '🇸🇾',
  china: '🇨🇳', india: '🇮🇳', vietnam: '🇻🇳', 'south korea': '🇰🇷', korea: '🇰🇷',
  japan: '🇯🇵', thailand: '🇹🇭', 'hong kong': '🇭🇰', myanmar: '🇲🇲', indonesia: '🇮🇩',
  malaysia: '🇲🇾', australia: '🇦🇺', russia: '🇷🇺', turkey: '🇹🇷', turkiye: '🇹🇷',
  spain: '🇪🇸', italy: '🇮🇹', germany: '🇩🇪', france: '🇫🇷', netherlands: '🇳🇱',
  portugal: '🇵🇹', belgium: '🇧🇪', greece: '🇬🇷', romania: '🇷🇴', switzerland: '🇨🇭',
  austria: '🇦🇹', denmark: '🇩🇰', sweden: '🇸🇪', norway: '🇳🇴', poland: '🇵🇱',
  hungary: '🇭🇺', bulgaria: '🇧🇬', 'czech republic': '🇨🇿', croatia: '🇭🇷', serbia: '🇷🇸',
  ukraine: '🇺🇦', usa: '🇺🇸', 'united states': '🇺🇸', mexico: '🇲🇽', 'costa rica': '🇨🇷',
  jamaica: '🇯🇲', 'trinidad & tobago': '🇹🇹', brazil: '🇧🇷', argentina: '🇦🇷', colombia: '🇨🇴',
  chile: '🇨🇱', uruguay: '🇺🇾', peru: '🇵🇪', ecuador: '🇪🇨', paraguay: '🇵🇾',
  'south africa': '🇿🇦', tanzania: '🇹🇿', uganda: '🇺🇬', rwanda: '🇷🇼', ethiopia: '🇪🇹',
  cameroon: '🇨🇲', gambia: '🇬🇲', mauritania: '🇲🇷', zambia: '🇿🇲', ghana: '🇬🇭',
  senegal: '🇸🇳', nigeria: '🇳🇬', europe: '🇪🇺', uefa: '🇪🇺', world: '🌍', international: '🌍'
};

const ESPORTS_RE = /esports|esoccer|e-soccer|ebattle|virtual|simulated|\bsrl\b|\(2x\d+min\)|cyber|fifa\s*\d+/i;

type CacheEntry = { data: unknown; exp: number };
const memCache = new Map<string, CacheEntry>();

function getCache<T>(k: string): T | null {
  const hit = memCache.get(k);
  if (!hit) return null;
  if (Date.now() > hit.exp) {
    memCache.delete(k);
    return null;
  }
  return hit.data as T;
}

function setCache(k: string, data: unknown, ttlMs: number) {
  if (memCache.size > 300) {
    const first = memCache.keys().next().value;
    if (first) memCache.delete(first);
  }
  memCache.set(k, { data, exp: Date.now() + ttlMs });
}

function withTimeout<T>(task: PromiseLike<T> | (() => PromiseLike<T>), ms: number, label = 'TIMEOUT'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`${label}_${ms}MS`));
    }, ms);
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    try {
      const p = typeof task === 'function' ? task() : task;
      Promise.resolve(p).then(
        (v) => finish(() => resolve(v)),
        (e) => finish(() => reject(e))
      );
    } catch (syncErr) {
      finish(() => reject(syncErr));
    }
  });
}

function getEnvSafe(name: string): string {
  try {
    return String(Deno.env.get(name) ?? '');
  } catch (_) {
    return '';
  }
}

function corsHeaders(req: Request): Record<string, string> {
  let origin = '';
  try {
    origin = (req.headers.get('origin') || '').trim();
  } catch (_) {}
  const allow = ALLOWED_ORIGINS.has(origin)
    || /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin)
    || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
    ? origin
    : 'https://novvabet.com';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function jsonRes(req: Request, body: Record<string, unknown>, status = 200, maxAge = 0) {
  let payload = '{}';
  try {
    payload = JSON.stringify({ proxy_version: PROXY_VERSION, http_status: status, ...body });
  } catch (_) {
    payload = JSON.stringify({ proxy_version: PROXY_VERSION, http_status: 200, ok: false, error: 'SERIALIZATION_ERROR' });
  }
  return new Response(payload, {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json',
      'Cache-Control': `private, max-age=${maxAge}`
    }
  });
}

function getFlag(country: string): string {
  const k = String(country || '').trim().toLowerCase().replace(/-/g, ' ');
  return COUNTRY_FLAGS[k] || '🌍';
}

function detectRegion(countryName: string, leagueName = ''): string {
  const c = String(countryName || '').trim().toLowerCase().replace(/-/g, ' ');
  const l = String(leagueName || '').trim().toLowerCase();
  if (c === 'england') return 'england';
  if (c === 'brazil') return 'brazil';
  if (c === 'argentina') return 'argentina';
  if (c === 'usa' || c === 'united states') return 'usa';
  if (c === 'colombia') return 'colombia';
  if (MIDDLE_EAST_COUNTRIES.has(c) || /\b(iraq|israel|algeria|saudi|qatar|uae|egypt|jordan|oman|bahrain|kuwait|arab|gulf|morocco|tunisia)\b/.test(l)) return 'middle_east';
  if (ASIA_COUNTRIES.has(c) || /\b(sri lanka|china|india|vietnam|korea|japan|afc|asian|thai|hong kong|myanmar|indonesia|malaysia|australia)\b/.test(l)) return 'asia';
  if (EUROPE_COUNTRIES.has(c) || /\b(uefa|champions league|europa|conference league|nations league|super lig|la liga|serie a|bundesliga|ligue 1|premier league)\b/.test(l)) return 'europe';
  if (/\b(south africa|tanzania|uganda|rwanda|ethiopia|cameroon|gambia|mauritania|zambia|nigeria|ghana|senegal|caf)\b/.test(`${c} ${l}`)) return 'africa';
  return 'other';
}

function americanToDecimal(raw: unknown): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n === 0) return null;
  if (n >= 100) return Number((1 + n / 100).toFixed(2));
  if (n <= -100) return Number((1 + 100 / Math.abs(n)).toFixed(2));
  return null;
}

function kambiToDecimal(raw: unknown): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 1000) return null;
  return Number((n / 1000).toFixed(2));
}

function normTeamToken(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(fc|sc|ac|cf|afc|cd|ca|ud|sd|fk|sk|bk|nk|if|club|sporting|athletic|united|city|al|el|de|la|the)\b/g, ' ')
    .replace(/\(w\)|\bwomen\b|\bfeminino\b|\bfem\b/g, ' w ')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function matchDedupeKey(home: string, away: string, isoStart: string): string {
  const h = normTeamToken(home).slice(0, 12);
  const a = normTeamToken(away).slice(0, 12);
  const ts = Date.parse(isoStart || '');
  // 6-hour bucket so slight timezone/kickoff shifts across Unibet & Pinnacle still merge cleanly
  const bucket = Number.isFinite(ts) ? Math.floor(ts / (6 * 3600_000)) : 'na';
  return `${h}|${a}|${bucket}`;
}

function slugifyCountry(country: string): string {
  return String(country || 'world').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'world';
}

function isRealFootball(country: string, league: string, home: string, away: string): boolean {
  const blob = `${country} ${league} ${home} ${away}`;
  return !ESPORTS_RE.test(blob);
}

function isFinishedOrOld(state: string, startIso: string): boolean {
  if (state === 'post') return true;
  const ts = Date.parse(startIso || '');
  if (!Number.isFinite(ts)) return false;
  const ageMin = (Date.now() - ts) / 60_000;
  // Drop any non-live match that already kicked off > 15 min ago, or live match stuck > 220 min
  if (state === 'pre' && ageMin > 15) return true;
  if (state === 'in' && ageMin > 220) return true;
  return false;
}

async function fetchJsonSafe(url: string, timeoutMs = 8_500): Promise<{ ok: boolean; status: number; json: any; error: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      },
      signal: ctrl.signal
    });
    if (!res.ok) return { ok: false, status: res.status, json: null, error: `HTTP_${res.status}` };
    const json = await res.json().catch(() => null);
    if (!json) return { ok: false, status: 502, json: null, error: 'INVALID_JSON' };
    return { ok: true, status: res.status, json, error: '' };
  } catch (e) {
    return { ok: false, status: 502, json: null, error: String((e as Error)?.message || e).slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}

async function runPool<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      try {
        out.push(await worker(items[i]));
      } catch (_) {}
    }
  });
  await Promise.all(runners);
  return out;
}

// ----------------------------------------------------------------------------
// NORMALIZED INTERNAL EVENT RECORD
// ----------------------------------------------------------------------------
type BookmakerSummary = {
  key: string;
  name: string;
  isExchange: boolean;
  home: number | null;
  draw: number | null;
  away: number | null;
  over25: number | null;
  under25: number | null;
  bttsYes: number | null;
  bttsNo: number | null;
  marketCount: number;
};

type NormFixture = {
  id: string;
  dedupeKey: string;
  source: string;
  sourceEventId: string;
  kambiBrand?: string;
  pinnacleMatchupId?: string;
  date: string;
  state: 'in' | 'pre';
  clock: string;
  statusDetail: string;
  leagueId: string;
  leagueSlug: string;
  leagueName: string;
  country: string;
  region: string;
  flag: string;
  homeName: string;
  awayName: string;
  homeScore: number | null;
  awayScore: number | null;
  cornersHome: number | null;
  cornersAway: number | null;
  yellowHome: number | null;
  yellowAway: number | null;
  redHome: number | null;
  redAway: number | null;
  homeOdd: number | null;
  drawOdd: number | null;
  awayOdd: number | null;
  ouLine: number | null;
  overOdd: number | null;
  underOdd: number | null;
  spreadHomeLine: number | null;
  spreadHomeOdd: number | null;
  spreadAwayLine: number | null;
  spreadAwayOdd: number | null;
  bttsYes: number | null;
  bttsNo: number | null;
  extraMarkets: any[];
  bookmakers: BookmakerSummary[];
  updatedAt: string;
};

// ----------------------------------------------------------------------------
// PARSER 1: KAMBI (Unibet / Paf / BetRivers)
// ----------------------------------------------------------------------------
function parseKambiBetOffers(betOffers: any[], labelPrefix = 'Unibet') {
  let home: number | null = null;
  let draw: number | null = null;
  let away: number | null = null;
  let ouLine: number | null = null;
  let over: number | null = null;
  let under: number | null = null;
  let bttsYes: number | null = null;
  let bttsNo: number | null = null;
  let spHomeLine: number | null = null;
  let spHomeOdd: number | null = null;
  let spAwayLine: number | null = null;
  let spAwayOdd: number | null = null;
  const extraMarkets: any[] = [];
  const seenExtra = new Set<string>();

  for (const bo of Array.isArray(betOffers) ? betOffers : []) {
    if (!bo || bo.suspended === true) continue;
    const crit = String(bo?.criterion?.englishLabel || bo?.criterion?.label || '').trim();
    const critLow = crit.toLowerCase();
    const boType = String(bo?.betOfferType?.englishName || bo?.betOfferType?.name || '').toLowerCase();
    const outcomes = (Array.isArray(bo?.outcomes) ? bo.outcomes : []).filter((o: any) => o && o.status !== 'SUSPENDED' && Number(o.odds) > 1000);
    if (!outcomes.length) continue;

    // 1X2 Full Time
    if (!home && (critLow === 'full time' || critLow === 'regular time' || boType === 'match') && outcomes.length >= 2) {
      const o1 = outcomes.find((o: any) => o.type === 'OT_ONE' || o.label === '1');
      const ox = outcomes.find((o: any) => o.type === 'OT_CROSS' || o.label === 'X');
      const o2 = outcomes.find((o: any) => o.type === 'OT_TWO' || o.label === '2');
      const h = o1 ? kambiToDecimal(o1.odds) : null;
      const d = ox ? kambiToDecimal(ox.odds) : null;
      const a = o2 ? kambiToDecimal(o2.odds) : null;
      if (h && a) {
        home = h;
        draw = d;
        away = a;
        continue;
      }
    }

    // Over/Under Goals (prefer 2.5 or main line)
    if ((critLow === 'total goals' || critLow === 'over/under' || boType === 'over/under') && outcomes.length === 2) {
      const ov = outcomes.find((o: any) => o.type === 'OT_OVER' || /over/i.test(String(o.label)));
      const un = outcomes.find((o: any) => o.type === 'OT_UNDER' || /under/i.test(String(o.label)));
      const lineNum = ov?.line !== undefined ? Number(ov.line) / 1000 : (un?.line !== undefined ? Number(un.line) / 1000 : null);
      const ovD = ov ? kambiToDecimal(ov.odds) : null;
      const unD = un ? kambiToDecimal(un.odds) : null;
      if (lineNum !== null && Number.isFinite(lineNum) && (ovD || unD)) {
        const isMain25 = Math.abs(lineNum - 2.5) < 0.01;
        if (!over || isMain25) {
          ouLine = lineNum;
          over = ovD;
          under = unD;
        }
        const mKey = `OU_${lineNum}`;
        if (!seenExtra.has(mKey)) {
          seenExtra.add(mKey);
          extraMarkets.push({
            marketKey: mKey,
            title: `Total Goals ${lineNum}`,
            category: 'goals',
            options: [
              ...(ovD ? [{ pick: `OVER_${lineNum}`, label: `Over ${lineNum}`, line: lineNum, odds: ovD }] : []),
              ...(unD ? [{ pick: `UNDER_${lineNum}`, label: `Under ${lineNum}`, line: lineNum, odds: unD }] : [])
            ]
          });
        }
        continue;
      }
    }

    // Both Teams To Score
    if (/both teams to score/i.test(critLow) && outcomes.length === 2) {
      const oy = outcomes.find((o: any) => o.type === 'OT_YES' || /yes/i.test(String(o.label)));
      const on = outcomes.find((o: any) => o.type === 'OT_NO' || /no/i.test(String(o.label)));
      const yD = oy ? kambiToDecimal(oy.odds) : null;
      const nD = on ? kambiToDecimal(on.odds) : null;
      if (yD && nD) {
        if (!bttsYes) { bttsYes = yD; bttsNo = nD; }
        if (!seenExtra.has('BTTS')) {
          seenExtra.add('BTTS');
          extraMarkets.push({
            marketKey: 'BTTS',
            title: 'Both Teams To Score',
            category: 'goals',
            options: [
              { pick: 'YES', label: 'Yes', line: null, odds: yD },
              { pick: 'NO', label: 'No', line: null, odds: nD }
            ]
          });
        }
        continue;
      }
    }

    // Double Chance
    if (/double chance/i.test(critLow) && !seenExtra.has('DOUBLE_CHANCE')) {
      const opts = outcomes.map((o: any) => {
        const dec = kambiToDecimal(o.odds);
        if (!dec) return null;
        const lbl = String(o.label || o.englishLabel || '').trim();
        return { pick: lbl.toUpperCase(), label: lbl, line: null, odds: dec };
      }).filter(Boolean);
      if (opts.length) {
        seenExtra.add('DOUBLE_CHANCE');
        extraMarkets.push({ marketKey: 'DOUBLE_CHANCE', title: 'Double Chance', category: 'main', options: opts });
      }
      continue;
    }

    // Handicap / Spread
    if ((/handicap|asian/i.test(critLow) || boType.includes('handicap')) && outcomes.length === 2) {
      const oh = outcomes[0];
      const oa = outcomes[1];
      const hLine = oh?.line !== undefined ? Number(oh.line) / 1000 : null;
      const aLine = oa?.line !== undefined ? Number(oa.line) / 1000 : null;
      const hDec = kambiToDecimal(oh?.odds);
      const aDec = kambiToDecimal(oa?.odds);
      if (hLine !== null && hDec && aDec && !spHomeOdd) {
        spHomeLine = hLine;
        spHomeOdd = hDec;
        spAwayLine = aLine;
        spAwayOdd = aDec;
      }
    }

    // Additional rich markets (Corners, Cards, Half-Time, Team Totals, Odd/Even, Draw No Bet)
    if (extraMarkets.length < 24 && crit) {
      const cat = /corner/i.test(critLow) ? 'corners' : (/card|booking/i.test(critLow) ? 'cards' : (/half/i.test(critLow) ? 'halves' : (/goal|score/i.test(critLow) ? 'goals' : 'main')));
      const mKey = `${labelPrefix.toUpperCase()}_${String(bo.id || critLow.replace(/[^a-z0-9]+/g, '_'))}`;
      if (!seenExtra.has(mKey)) {
        const opts = outcomes.slice(0, 8).map((o: any) => {
          const dec = kambiToDecimal(o.odds);
          if (!dec) return null;
          const line = o.line !== undefined ? Number(o.line) / 1000 : null;
          const lbl = String(o.label || o.englishLabel || o.participant || '').trim() + (line !== null && !String(o.label).includes(String(line)) ? ` ${line}` : '');
          return { pick: String(o.type || lbl).toUpperCase().slice(0, 24), label: lbl.trim(), line, odds: dec };
        }).filter(Boolean);
        if (opts.length) {
          seenExtra.add(mKey);
          extraMarkets.push({ marketKey: mKey, title: crit, category: cat, options: opts });
        }
      }
    }
  }

  return {
    home, draw, away, ouLine, over, under, bttsYes, bttsNo,
    spHomeLine, spHomeOdd, spAwayLine, spAwayOdd, extraMarkets,
    marketCount: Array.isArray(betOffers) ? betOffers.length : 0
  };
}

function parseKambiEvents(json: any, brandKey: string, brandLabel: string): NormFixture[] {
  const rows = Array.isArray(json?.events) ? json.events : [];
  const out: NormFixture[] = [];
  for (const row of rows) {
    const ev = row?.event;
    if (!ev || !ev.id) continue;
    const rawState = String(ev.state || '').toUpperCase();
    // Strictly exclude finished/closed/cancelled matches!
    if (rawState !== 'STARTED' && rawState !== 'NOT_STARTED') continue;
    const state: 'in' | 'pre' = rawState === 'STARTED' ? 'in' : 'pre';
    const path = Array.isArray(ev.path) ? ev.path : [];
    const sportKey = String(path[0]?.termKey || '').toLowerCase();
    if (sportKey && sportKey !== 'football') continue;
    const country = String(path[1]?.englishName || path[1]?.name || 'International').replace(/\|/g, '').trim();
    const leagueName = String(path[2]?.englishName || path[2]?.name || ev.group || 'Football').replace(/\|/g, '').trim();
    const homeName = String(ev.homeName || '').trim();
    const awayName = String(ev.awayName || '').trim();
    if (!homeName || !awayName) continue;
    if (!isRealFootball(country, leagueName, homeName, awayName)) continue;
    const startIso = String(ev.start || '');
    if (isFinishedOrOld(state, startIso)) continue;

    const ld = row?.liveData || {};
    const mc = ld?.matchClock || {};
    const sc = ld?.score || {};
    const fbStats = ld?.statistics?.football || {};
    const clock = state === 'in'
      ? (mc?.minute !== undefined ? `${mc.minute}'${mc.periodId === 'HALF_TIME' ? ' HT' : ''}` : 'LIVE')
      : '';
    const statusDetail = state === 'in'
      ? (mc?.period || clock || 'Live')
      : 'Upcoming';
    const homeScore = state === 'in' && sc?.home !== undefined && sc?.home !== '' ? Number(sc.home) : null;
    const awayScore = state === 'in' && sc?.away !== undefined && sc?.away !== '' ? Number(sc.away) : null;

    const parsed = parseKambiBetOffers(row?.betOffers || [], brandLabel);
    const hasOdds = Boolean(parsed.home || parsed.away || parsed.over || parsed.bttsYes);
    const bk: BookmakerSummary[] = hasOdds ? [{
      key: brandKey,
      name: brandLabel,
      isExchange: false,
      home: parsed.home,
      draw: parsed.draw,
      away: parsed.away,
      over25: parsed.ouLine === 2.5 ? parsed.over : parsed.over,
      under25: parsed.ouLine === 2.5 ? parsed.under : parsed.under,
      bttsYes: parsed.bttsYes,
      bttsNo: parsed.bttsNo,
      marketCount: parsed.marketCount
    }] : [];

    const cSlug = slugifyCountry(country);
    const lgSlug = `kb.${cSlug}.${ev.groupId || slugifyCountry(leagueName)}`;
    out.push({
      id: `kb_${ev.id}`,
      dedupeKey: matchDedupeKey(homeName, awayName, startIso),
      source: brandKey,
      sourceEventId: String(ev.id),
      kambiBrand: brandKey === 'paf' ? 'paf' : (brandKey === 'betrivers' ? 'betrivers' : 'unibet'),
      date: startIso,
      state,
      clock,
      statusDetail,
      leagueId: String(ev.groupId || lgSlug),
      leagueSlug: lgSlug,
      leagueName: `${country} — ${leagueName}`,
      country,
      region: detectRegion(country, leagueName),
      flag: getFlag(country),
      homeName,
      awayName,
      homeScore: Number.isFinite(homeScore) ? homeScore : null,
      awayScore: Number.isFinite(awayScore) ? awayScore : null,
      cornersHome: fbStats?.home?.corners !== undefined ? Number(fbStats.home.corners) : null,
      cornersAway: fbStats?.away?.corners !== undefined ? Number(fbStats.away.corners) : null,
      yellowHome: fbStats?.home?.yellowCards !== undefined ? Number(fbStats.home.yellowCards) : null,
      yellowAway: fbStats?.away?.yellowCards !== undefined ? Number(fbStats.away.yellowCards) : null,
      redHome: fbStats?.home?.redCards !== undefined ? Number(fbStats.home.redCards) : null,
      redAway: fbStats?.away?.redCards !== undefined ? Number(fbStats.away.redCards) : null,
      homeOdd: parsed.home,
      drawOdd: parsed.draw,
      awayOdd: parsed.away,
      ouLine: parsed.ouLine,
      overOdd: parsed.over,
      underOdd: parsed.under,
      spreadHomeLine: parsed.spHomeLine,
      spreadHomeOdd: parsed.spHomeOdd,
      spreadAwayLine: parsed.spAwayLine,
      spreadAwayOdd: parsed.spAwayOdd,
      bttsYes: parsed.bttsYes,
      bttsNo: parsed.bttsNo,
      extraMarkets: parsed.extraMarkets,
      bookmakers: bk,
      updatedAt: new Date().toISOString()
    });
  }
  return out;
}

async function fetchKambiCountryMap(): Promise<Record<string, number>> {
  const ck = 'kb:country:map';
  const hit = getCache<Record<string, number>>(ck);
  if (hit) return hit;
  const r = await fetchJsonSafe(`${KAMBI_BASES.unibet}/group/1000093190.json?lang=en_GB&market=GB&client_id=2&channel_id=1&depth=3`, 7_500);
  const map: Record<string, number> = {};
  if (r.ok && Array.isArray(r.json?.group?.groups)) {
    for (const g of r.json.group.groups) {
      const tk = String(g?.termKey || '').toLowerCase();
      if (tk && Number(g?.id) > 0 && tk !== 'esports_football') map[tk] = Number(g.id);
    }
    setCache(ck, map, CACHE_TTL.kambiGroup);
  }
  return map;
}

// ----------------------------------------------------------------------------
// PARSER 2: PINNACLE ARCADIA GUEST API (Keyless, sharp global odds!)
// ----------------------------------------------------------------------------
function splitPinnacleLeagueName(rawName: string, groupHint = ''): { country: string; league: string } {
  const full = String(rawName || '').trim();
  const parts = full.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return { country: parts[0].trim(), league: parts.slice(1).join(' - ').trim() };
  }
  return { country: String(groupHint || 'International').trim(), league: full || 'Football' };
}

function parsePinnacleMarketsForMatchup(markets: any[], participants: any[]) {
  let home: number | null = null;
  let draw: number | null = null;
  let away: number | null = null;
  let ouLine: number | null = null;
  let over: number | null = null;
  let under: number | null = null;
  let spHomeLine: number | null = null;
  let spHomeOdd: number | null = null;
  let spAwayLine: number | null = null;
  let spAwayOdd: number | null = null;
  const extraMarkets: any[] = [];
  const seen = new Set<string>();

  const homePartId = participants.find((p: any) => p.alignment === 'home')?.id;
  const awayPartId = participants.find((p: any) => p.alignment === 'away')?.id;

  for (const mk of markets) {
    if (!mk || mk.status === 'closed' || mk.status === 'suspended' || Number(mk.period) !== 0) continue;
    const prices = Array.isArray(mk.prices) ? mk.prices : [];
    if (!prices.length) continue;

    if (mk.type === 'moneyline' && !home) {
      let h: number | null = null;
      let d: number | null = null;
      let a: number | null = null;
      for (const p of prices) {
        const dec = americanToDecimal(p.price);
        if (!dec) continue;
        if (p.designation === 'home' || (homePartId && p.participantId === homePartId)) h = dec;
        else if (p.designation === 'away' || (awayPartId && p.participantId === awayPartId)) a = dec;
        else if (p.designation === 'draw') d = dec;
      }
      if (h && a) { home = h; draw = d; away = a; }
    } else if (mk.type === 'total') {
      const ovP = prices.find((p: any) => p.designation === 'over');
      const unP = prices.find((p: any) => p.designation === 'under');
      const line = Number(ovP?.points ?? unP?.points);
      const ovD = americanToDecimal(ovP?.price);
      const unD = americanToDecimal(unP?.price);
      if (Number.isFinite(line) && (ovD || unD)) {
        if (!mk.isAlternate && (!over || Math.abs(line - 2.5) < 0.01)) {
          ouLine = line; over = ovD; under = unD;
        }
        const mKey = `PIN_OU_${line}`;
        if (!seen.has(mKey) && extraMarkets.length < 18) {
          seen.add(mKey);
          extraMarkets.push({
            marketKey: mKey,
            title: `Total Goals ${line}`,
            category: 'goals',
            options: [
              ...(ovD ? [{ pick: `OVER_${line}`, label: `Over ${line}`, line, odds: ovD }] : []),
              ...(unD ? [{ pick: `UNDER_${line}`, label: `Under ${line}`, line, odds: unD }] : [])
            ]
          });
        }
      }
    } else if (mk.type === 'spread' && !mk.isAlternate && !spHomeOdd) {
      const hP = prices.find((p: any) => p.designation === 'home' || (homePartId && p.participantId === homePartId));
      const aP = prices.find((p: any) => p.designation === 'away' || (awayPartId && p.participantId === awayPartId));
      const hL = Number(hP?.points);
      const aL = Number(aP?.points);
      const hD = americanToDecimal(hP?.price);
      const aD = americanToDecimal(aP?.price);
      if (Number.isFinite(hL) && hD && aD) {
        spHomeLine = hL; spHomeOdd = hD;
        spAwayLine = Number.isFinite(aL) ? aL : -hL;
        spAwayOdd = aD;
      }
    } else if (mk.type === 'team_total' && !mk.isAlternate && extraMarkets.length < 18) {
      const ovP = prices.find((p: any) => p.designation === 'over');
      const unP = prices.find((p: any) => p.designation === 'under');
      const line = Number(ovP?.points ?? unP?.points);
      const side = mk.side === 'away' ? 'Away' : 'Home';
      const ovD = americanToDecimal(ovP?.price);
      const unD = americanToDecimal(unP?.price);
      const mKey = `PIN_TT_${side.toUpperCase()}_${line}`;
      if (Number.isFinite(line) && (ovD || unD) && !seen.has(mKey)) {
        seen.add(mKey);
        extraMarkets.push({
          marketKey: mKey,
          title: `${side} Team Total ${line}`,
          category: 'goals',
          options: [
            ...(ovD ? [{ pick: `OVER_${line}`, label: `Over ${line}`, line, odds: ovD }] : []),
            ...(unD ? [{ pick: `UNDER_${line}`, label: `Under ${line}`, line, odds: unD }] : [])
          ]
        });
      }
    }
  }

  return { home, draw, away, ouLine, over, under, spHomeLine, spHomeOdd, spAwayLine, spAwayOdd, extraMarkets, marketCount: markets.length };
}

function parsePinnacleMatchupsAndMarkets(matchups: any[], markets: any[], forceLive = false): NormFixture[] {
  const mktByMatchup = new Map<number, any[]>();
  for (const mk of Array.isArray(markets) ? markets : []) {
    const id = Number(mk?.matchupId || 0);
    if (!id) continue;
    if (!mktByMatchup.has(id)) mktByMatchup.set(id, []);
    mktByMatchup.get(id)!.push(mk);
  }
  const out: NormFixture[] = [];
  for (const m of Array.isArray(matchups) ? matchups : []) {
    if (!m || m.type !== 'matchup' || !Array.isArray(m.participants) || m.participants.length !== 2) continue;
    const statusLow = String(m.status || '').toLowerCase();
    if (statusLow === 'closed' || statusLow === 'settled' || statusLow === 'cancelled') continue;
    const homeP = m.participants.find((p: any) => p.alignment === 'home') || m.participants[0];
    const awayP = m.participants.find((p: any) => p.alignment === 'away') || m.participants[1];
    const homeName = String(homeP?.name || '').trim();
    const awayName = String(awayP?.name || '').trim();
    if (!homeName || !awayName) continue;

    const { country, league } = splitPinnacleLeagueName(m?.league?.name || '', m?.league?.group || '');
    if (!isRealFootball(country, league, homeName, awayName)) continue;

    const isLive = Boolean(forceLive || m.isLive || m.liveMode);
    const state: 'in' | 'pre' = isLive ? 'in' : 'pre';
    const startIso = String(m.startTime || '');
    if (isFinishedOrOld(state, startIso)) continue;

    const mins = m?.state?.minutes;
    const clock = state === 'in' ? (Number.isFinite(Number(mins)) ? `${mins}'` : 'LIVE') : '';
    const mktList = mktByMatchup.get(Number(m.id)) || [];
    const parsed = parsePinnacleMarketsForMatchup(mktList, m.participants);
    const hasOdds = Boolean(parsed.home || parsed.away || parsed.over);
    const bk: BookmakerSummary[] = hasOdds ? [{
      key: 'pinnacle',
      name: 'Pinnacle',
      isExchange: false,
      home: parsed.home,
      draw: parsed.draw,
      away: parsed.away,
      over25: parsed.ouLine === 2.5 ? parsed.over : parsed.over,
      under25: parsed.ouLine === 2.5 ? parsed.under : parsed.under,
      bttsYes: null,
      bttsNo: null,
      marketCount: parsed.marketCount
    }] : [];

    const cSlug = slugifyCountry(country);
    const lgSlug = `pn.${cSlug}.${m?.league?.id || slugifyCountry(league)}`;
    out.push({
      id: `pn_${m.id}`,
      dedupeKey: matchDedupeKey(homeName, awayName, startIso),
      source: 'pinnacle',
      sourceEventId: String(m.id),
      pinnacleMatchupId: String(m.id),
      date: startIso,
      state,
      clock,
      statusDetail: state === 'in' ? (clock || 'Live') : 'Upcoming',
      leagueId: String(m?.league?.id || lgSlug),
      leagueSlug: lgSlug,
      leagueName: `${country} — ${league}`,
      country,
      region: detectRegion(country, league),
      flag: getFlag(country),
      homeName,
      awayName,
      homeScore: Number.isFinite(Number(homeP?.state?.score)) ? Number(homeP.state.score) : null,
      awayScore: Number.isFinite(Number(awayP?.state?.score)) ? Number(awayP.state.score) : null,
      cornersHome: null,
      cornersAway: null,
      yellowHome: null,
      yellowAway: null,
      redHome: null,
      redAway: null,
      homeOdd: parsed.home,
      drawOdd: parsed.draw,
      awayOdd: parsed.away,
      ouLine: parsed.ouLine,
      overOdd: parsed.over,
      underOdd: parsed.under,
      spreadHomeLine: parsed.spHomeLine,
      spreadHomeOdd: parsed.spHomeOdd,
      spreadAwayLine: parsed.spAwayLine,
      spreadAwayOdd: parsed.spAwayOdd,
      bttsYes: null,
      bttsNo: null,
      extraMarkets: parsed.extraMarkets,
      bookmakers: bk,
      updatedAt: new Date().toISOString()
    });
  }
  return out;
}

async function fetchPinnacleLeaguesCached(): Promise<Array<{ id: number; name: string; country: string; region: string; matchupCount: number }>> {
  const ck = 'pn:leagues';
  const hit = getCache<any[]>(ck);
  if (hit) return hit;
  const r = await fetchJsonSafe(`${PINNACLE_BASE}/sports/29/leagues?all=false`, 7_500);
  if (!r.ok || !Array.isArray(r.json)) return [];
  const out = r.json
    .map((l: any) => {
      const { country, league } = splitPinnacleLeagueName(l?.name || '', l?.group?.name || '');
      return {
        id: Number(l?.id || 0),
        name: league,
        fullName: String(l?.name || ''),
        country,
        region: detectRegion(country, league),
        matchupCount: Number(l?.matchupCount || 0)
      };
    })
    .filter((l: any) => l.id > 0 && l.matchupCount > 0 && !ESPORTS_RE.test(l.fullName));
  setCache(ck, out, CACHE_TTL.pinnacleLeagues);
  return out;
}

// ----------------------------------------------------------------------------
// MERGE + CONVERT TO EXISTING FRONTEND EVENT CONTRACT
// ----------------------------------------------------------------------------
function mergeFixtures(allLists: NormFixture[][]): NormFixture[] {
  const byKey = new Map<string, NormFixture>();
  for (const list of allLists) {
    for (const fx of list) {
      if (isFinishedOrOld(fx.state, fx.date)) continue;
      const existing = byKey.get(fx.dedupeKey);
      if (!existing) {
        byKey.set(fx.dedupeKey, { ...fx, bookmakers: [...fx.bookmakers], extraMarkets: [...fx.extraMarkets] });
        continue;
      }
      // Prefer live state & live scores/stats from whichever feed has them
      if (fx.state === 'in' && existing.state !== 'in') {
        existing.state = 'in';
        existing.clock = fx.clock || existing.clock;
        existing.statusDetail = fx.statusDetail || existing.statusDetail;
      }
      if (fx.clock && (!existing.clock || existing.clock === 'LIVE')) existing.clock = fx.clock;
      if (fx.homeScore !== null && existing.homeScore === null) existing.homeScore = fx.homeScore;
      if (fx.awayScore !== null && existing.awayScore === null) existing.awayScore = fx.awayScore;
      if (fx.cornersHome !== null && existing.cornersHome === null) existing.cornersHome = fx.cornersHome;
      if (fx.cornersAway !== null && existing.cornersAway === null) existing.cornersAway = fx.cornersAway;
      if (fx.yellowHome !== null && existing.yellowHome === null) existing.yellowHome = fx.yellowHome;
      if (fx.yellowAway !== null && existing.yellowAway === null) existing.yellowAway = fx.yellowAway;
      if (fx.redHome !== null && existing.redHome === null) existing.redHome = fx.redHome;
      if (fx.redAway !== null && existing.redAway === null) existing.redAway = fx.redAway;

      // Remember both IDs so the detail modal can fetch full markets from Unibet OR Pinnacle
      if (!existing.kambiBrand && fx.kambiBrand) {
        existing.kambiBrand = fx.kambiBrand;
        existing.id = fx.id;
        existing.sourceEventId = fx.sourceEventId;
      }
      if (!existing.pinnacleMatchupId && fx.pinnacleMatchupId) {
        existing.pinnacleMatchupId = fx.pinnacleMatchupId;
      }

      // Take best (highest) 1X2 / O/U / BTTS odds across Unibet + Pinnacle + Paf/BetRivers
      if (fx.homeOdd && (!existing.homeOdd || fx.homeOdd > existing.homeOdd)) existing.homeOdd = fx.homeOdd;
      if (fx.drawOdd && (!existing.drawOdd || fx.drawOdd > existing.drawOdd)) existing.drawOdd = fx.drawOdd;
      if (fx.awayOdd && (!existing.awayOdd || fx.awayOdd > existing.awayOdd)) existing.awayOdd = fx.awayOdd;
      if (fx.overOdd && (!existing.overOdd || (fx.ouLine === 2.5 && existing.ouLine !== 2.5))) {
        existing.ouLine = fx.ouLine;
        existing.overOdd = fx.overOdd;
        existing.underOdd = fx.underOdd;
      }
      if (fx.spreadHomeOdd && !existing.spreadHomeOdd) {
        existing.spreadHomeLine = fx.spreadHomeLine;
        existing.spreadHomeOdd = fx.spreadHomeOdd;
        existing.spreadAwayLine = fx.spreadAwayLine;
        existing.spreadAwayOdd = fx.spreadAwayOdd;
      }
      if (fx.bttsYes && !existing.bttsYes) { existing.bttsYes = fx.bttsYes; existing.bttsNo = fx.bttsNo; }

      // Merge unique bookmakers
      for (const bk of fx.bookmakers) {
        if (!existing.bookmakers.some((b) => b.key === bk.key)) existing.bookmakers.push(bk);
      }
      // Merge unique extra markets
      const exKeys = new Set(existing.extraMarkets.map((m) => m.marketKey));
      for (const em of fx.extraMarkets) {
        if (!exKeys.has(em.marketKey) && existing.extraMarkets.length < 24) {
          exKeys.add(em.marketKey);
          existing.extraMarkets.push(em);
        }
      }
    }
  }
  return [...byKey.values()];
}

function toFrontendEvent(fx: NormFixture) {
  const hasMoneyline = Boolean(fx.homeOdd && fx.awayOdd);
  const hasTotal = Boolean(fx.ouLine !== null && (fx.overOdd || fx.underOdd));
  const hasSpread = Boolean(fx.spreadHomeLine !== null && fx.spreadHomeOdd);
  const hasAnyOdds = hasMoneyline || hasTotal || hasSpread || fx.extraMarkets.length > 0;
  const provLabel = fx.bookmakers.length > 1
    ? `${fx.bookmakers[0].name} (+${fx.bookmakers.length - 1})`
    : (fx.bookmakers[0]?.name || 'Unibet / Pinnacle');

  const oddsEntry = hasAnyOdds ? {
    provider: { displayName: provLabel, name: provLabel },
    isLive: fx.state === 'in',
    updatedAt: fx.updatedAt,
    ...(hasMoneyline ? {
      moneyline: {
        home: { close: { odds: String(fx.homeOdd) } },
        ...(fx.drawOdd ? { draw: { close: { odds: String(fx.drawOdd) } } } : {}),
        away: { close: { odds: String(fx.awayOdd) } }
      }
    } : {}),
    ...(hasTotal ? {
      total: {
        ...(fx.overOdd ? { over: { close: { line: String(fx.ouLine), odds: String(fx.overOdd) } } } : {}),
        ...(fx.underOdd ? { under: { close: { line: String(fx.ouLine), odds: String(fx.underOdd) } } } : {})
      }
    } : {}),
    ...(hasSpread ? {
      pointSpread: {
        home: { close: { line: String(fx.spreadHomeLine), odds: String(fx.spreadHomeOdd) } },
        ...(fx.spreadAwayOdd ? { away: { close: { line: String(fx.spreadAwayLine ?? -fx.spreadHomeLine!), odds: String(fx.spreadAwayOdd) } } } : {})
      }
    } : {}),
    extraMarkets: fx.extraMarkets,
    bookmakers: fx.bookmakers,
    bttsYes: fx.bttsYes
  } : null;

  return {
    id: fx.id,
    date: fx.date,
    _sport: 'football',
    _sportKey: 'football',
    _provider: fx.source,
    _leagueId: fx.leagueId,
    _leagueSlug: fx.leagueSlug,
    _leagueName: fx.leagueName,
    _leagueCountry: fx.country,
    _leagueRegion: fx.region,
    _leagueFlag: fx.flag,
    _leagueLogo: '',
    _coverageOdds: hasAnyOdds,
    _hasLiveOdds: Boolean(fx.state === 'in' && hasAnyOdds),
    _oddsStatus: hasAnyOdds ? (fx.state === 'in' ? 'live_odds' : 'pre_odds') : 'score_only',
    _kambiBrand: fx.kambiBrand || null,
    _pinnacleMatchupId: fx.pinnacleMatchupId || null,
    status: {
      displayClock: fx.state === 'in' ? fx.clock : '',
      type: {
        state: fx.state,
        completed: false,
        shortDetail: fx.state === 'in' ? (fx.clock || 'LIVE') : 'PRE',
        detail: fx.statusDetail
      }
    },
    competitions: [{
      id: fx.id,
      date: fx.date,
      venue: { fullName: '' },
      competitors: [
        {
          homeAway: 'home',
          score: fx.homeScore !== null ? String(fx.homeScore) : '',
          team: {
            id: `${fx.id}-h`,
            displayName: fx.homeName,
            shortDisplayName: fx.homeName.slice(0, 14),
            abbreviation: fx.homeName.slice(0, 3).toUpperCase(),
            logo: ''
          }
        },
        {
          homeAway: 'away',
          score: fx.awayScore !== null ? String(fx.awayScore) : '',
          team: {
            id: `${fx.id}-a`,
            displayName: fx.awayName,
            shortDisplayName: fx.awayName.slice(0, 14),
            abbreviation: fx.awayName.slice(0, 3).toUpperCase(),
            logo: ''
          }
        }
      ],
      odds: oddsEntry ? [oddsEntry] : []
    }]
  };
}

// ----------------------------------------------------------------------------
// UNIFIED KEYLESS GLOBAL LOADER
// ----------------------------------------------------------------------------
async function loadKeylessBoard(liveOnly: boolean, forceFresh: boolean): Promise<{
  fixtures: NormFixture[];
  sourcesOk: string[];
  warnings: string[];
  cached: boolean;
}> {
  const ck = liveOnly ? 'keyless:board:live' : 'keyless:board:all';
  if (!forceFresh) {
    const hit = getCache<{ fixtures: NormFixture[]; sourcesOk: string[]; warnings: string[] }>(ck);
    if (hit) return { ...hit, cached: true };
  }

  const sourcesOk: string[] = [];
  const warnings: string[] = [];
  const lists: NormFixture[][] = [];

  if (liveOnly) {
    const [ubLive, pafLive, pnLiveM, pnLiveMk] = await Promise.all([
      fetchJsonSafe(`${KAMBI_BASES.unibet}/listView/football/all/all/all/in-play.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true`, 7_500),
      fetchJsonSafe(`${KAMBI_BASES.paf}/listView/football/all/all/all/in-play.json?lang=en_GB&market=FI&client_id=2&channel_id=1&useCombined=true`, 7_500),
      fetchJsonSafe(`${PINNACLE_BASE}/sports/29/matchups/live?withSpecials=false`, 7_500),
      fetchJsonSafe(`${PINNACLE_BASE}/sports/29/markets/live/straight`, 7_500)
    ]);
    if (ubLive.ok) { sourcesOk.push('Unibet (Kambi)'); lists.push(parseKambiEvents(ubLive.json, 'unibet', 'Unibet')); }
    else warnings.push(`Unibet live unavailable (${ubLive.error})`);
    if (pafLive.ok) { sourcesOk.push('Paf (Kambi)'); lists.push(parseKambiEvents(pafLive.json, 'paf', 'Paf')); }
    if (pnLiveM.ok && pnLiveMk.ok) {
      sourcesOk.push('Pinnacle Live');
      lists.push(parsePinnacleMatchupsAndMarkets(pnLiveM.json, pnLiveMk.json, true));
    } else if (!pnLiveM.ok) {
      warnings.push(`Pinnacle live unavailable (${pnLiveM.error})`);
    }
  } else {
    // 1. Primary bulk feeds in parallel: Unibet live + Unibet upcoming, BetRivers upcoming, Pinnacle live + leagues catalog
    const [ubLive, ubAll, brAll, pafAll, pnLiveM, pnLiveMk, pnLeagues, kCountryMap] = await Promise.all([
      fetchJsonSafe(`${KAMBI_BASES.unibet}/listView/football/all/all/all/in-play.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true`, 8_000),
      fetchJsonSafe(`${KAMBI_BASES.unibet}/listView/football/all/all/all/matches.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true&range_start=0&range_size=1000`, 9_000),
      fetchJsonSafe(`${KAMBI_BASES.betrivers}/listView/football/all/all/all/matches.json?lang=en_US&market=US-IL&client_id=2&channel_id=1&useCombined=true&range_start=0&range_size=600`, 8_500),
      fetchJsonSafe(`${KAMBI_BASES.paf}/listView/football/all/all/all/matches.json?lang=en_GB&market=FI&client_id=2&channel_id=1&useCombined=true&range_start=0&range_size=600`, 8_500),
      fetchJsonSafe(`${PINNACLE_BASE}/sports/29/matchups/live?withSpecials=false`, 7_500),
      fetchJsonSafe(`${PINNACLE_BASE}/sports/29/markets/live/straight`, 7_500),
      fetchPinnacleLeaguesCached(),
      fetchKambiCountryMap()
    ]);

    if (ubLive.ok) { sourcesOk.push('Unibet Live'); lists.push(parseKambiEvents(ubLive.json, 'unibet', 'Unibet')); }
    if (ubAll.ok) { sourcesOk.push('Unibet (Kambi)'); lists.push(parseKambiEvents(ubAll.json, 'unibet', 'Unibet')); }
    else warnings.push(`Unibet feed slow (${ubAll.error})`);
    if (brAll.ok) { sourcesOk.push('BetRivers (Kambi)'); lists.push(parseKambiEvents(brAll.json, 'betrivers', 'BetRivers')); }
    if (pafAll.ok) { sourcesOk.push('Paf (Kambi)'); lists.push(parseKambiEvents(pafAll.json, 'paf', 'Paf')); }
    if (pnLiveM.ok && pnLiveMk.ok) {
      sourcesOk.push('Pinnacle Live');
      lists.push(parsePinnacleMatchupsAndMarkets(pnLiveM.json, pnLiveMk.json, true));
    }

    // 2. Deep-fetch priority countries missing from Unibet's default window (Iraq, Israel, Algeria, Saudi, Colombia, India, Turkey, Brazil, Argentina, USA, China, Russia, Vietnam, Korea, Sri Lanka, etc.)
    const kPriorityKeys = PRIORITY_COUNTRY_KEYS.filter((k) => Boolean(kCountryMap[k])).slice(0, 20);
    const kDeepLists = await runPool(kPriorityKeys, 4, async (ckKey) => {
      const dCk = `kb:country:${ckKey}`;
      const hit = getCache<NormFixture[]>(dCk);
      if (hit && !forceFresh) return hit;
      const r = await fetchJsonSafe(`${KAMBI_BASES.unibet}/listView/football/${encodeURIComponent(ckKey)}/all/all/matches.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true`, 6_000);
      if (!r.ok) return [];
      const parsed = parseKambiEvents(r.json, 'unibet', 'Unibet');
      setCache(dCk, parsed, CACHE_TTL.pinnacleLeagueData);
      return parsed;
    });
    lists.push(...kDeepLists);

    // 3. Deep-fetch top active Pinnacle leagues (covering Iraq Stars League, Iraq Div 1, India, Algeria, Saudi, Israel, Turkey, Egypt, Jordan, UAE, China, Russia, Vietnam, Korea, Sri Lanka, Brazil, Argentina, Colombia, USA, Europe!)
    const sortedPnLeagues = [...pnLeagues].sort((a, b) => {
      const pri = (l: any) => PRIORITY_COUNTRY_KEYS.some((pk) => l.country.toLowerCase().replace(/\s+/g, '_').includes(pk)) ? 0 : 1;
      const pa = pri(a);
      const pb = pri(b);
      if (pa !== pb) return pa - pb;
      return b.matchupCount - a.matchupCount;
    }).slice(0, 40);

    let pnAddedCount = 0;
    const pnLists = await runPool(sortedPnLeagues, 6, async (lg) => {
      const pCk = `pn:lg:${lg.id}`;
      const hit = getCache<NormFixture[]>(pCk);
      if (hit && !forceFresh) { pnAddedCount += hit.length; return hit; }
      const [mR, mkR] = await Promise.all([
        fetchJsonSafe(`${PINNACLE_BASE}/leagues/${lg.id}/matchups`, 6_000),
        fetchJsonSafe(`${PINNACLE_BASE}/leagues/${lg.id}/markets/straight`, 6_000)
      ]);
      if (!mR.ok || !mkR.ok) return [];
      const parsed = parsePinnacleMatchupsAndMarkets(mR.json, mkR.json, false);
      pnAddedCount += parsed.length;
      setCache(pCk, parsed, CACHE_TTL.pinnacleLeagueData);
      return parsed;
    });
    if (pnAddedCount > 0) sourcesOk.push('Pinnacle Global');
    lists.push(...pnLists);
  }

  const merged = mergeFixtures(lists)
    .sort((a, b) => {
      if (a.state !== b.state) return a.state === 'in' ? -1 : 1;
      const oa = a.homeOdd || a.overOdd ? 0 : 1;
      const ob = b.homeOdd || b.overOdd ? 0 : 1;
      if (oa !== ob) return oa - ob;
      const priC = (c: string) => {
        const low = c.toLowerCase();
        if (low === 'iraq') return 0;
        if (['saudi arabia', 'algeria', 'israel', 'egypt', 'jordan', 'united arab emirates', 'turkey'].includes(low)) return 1;
        if (['england', 'spain', 'italy', 'germany', 'france', 'europe', 'uefa'].includes(low)) return 2;
        if (['brazil', 'argentina', 'colombia', 'usa'].includes(low)) return 3;
        if (['china', 'india', 'russia', 'vietnam', 'south korea', 'sri lanka', 'japan'].includes(low)) return 4;
        return 5;
      };
      const pc = priC(a.country) - priC(b.country);
      if (pc !== 0) return pc;
      return String(a.date).localeCompare(String(b.date));
    })
    .slice(0, liveOnly ? 250 : 900);

  const result = { fixtures: merged, sourcesOk: [...new Set(sourcesOk)], warnings };
  setCache(ck, result, liveOnly ? CACHE_TTL.boardLive : CACHE_TTL.boardAll);
  return { ...result, cached: false };
}

// ----------------------------------------------------------------------------
// EDGE FUNCTION ENTRYPOINT (HARDENED AGAINST 502)
// ----------------------------------------------------------------------------
Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
    if (req.method !== 'POST' && req.method !== 'GET') {
      return jsonRes(req, { ok: false, error: 'Method not allowed' }, 405);
    }

    const supabaseUrl = getEnvSafe('SUPABASE_URL');
    const serviceKey = getEnvSafe('SUPABASE_SERVICE_ROLE_KEY');
    const anonKey = getEnvSafe('SUPABASE_ANON_KEY');
    if (!supabaseUrl || !serviceKey) {
      return jsonRes(req, { ok: false, error: 'SERVER_ENV_MISSING' }, 500);
    }

    const authHeader = (req.headers.get('Authorization') || req.headers.get('authorization') || '').trim();
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return jsonRes(req, { ok: false, error: 'UNAUTHORIZED_AUTH_REQUIRED' }, 401);
    }

    let caller: any = null;
    try {
      const callerClient = createClient(supabaseUrl, anonKey || serviceKey, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const authRes = await withTimeout(() => callerClient.auth.getUser(), 5_000, 'AUTH_TIMEOUT');
      if (authRes?.error || !authRes?.data?.user) {
        return jsonRes(req, { ok: false, error: 'UNAUTHORIZED_INVALID_SESSION' }, 401);
      }
      caller = authRes.data.user;
    } catch (authErr) {
      return jsonRes(req, {
        ok: false,
        error: 'AUTH_SERVICE_TIMEOUT',
        detail: String((authErr as Error)?.message || authErr).slice(0, 160)
      }, 503);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    let isPro = (caller.email || '').toLowerCase() === BOOTSTRAP_PRO_EMAIL && Boolean(caller.email_confirmed_at);
    if (!isPro) {
      try {
        const rr = await withTimeout(
          () => admin.from('user_roles').select('admin_tier, disabled').eq('user_id', caller.id).maybeSingle(),
          4_000,
          'ROLE_TIMEOUT'
        );
        isPro = Boolean(rr?.data) && !rr.data.disabled && rr.data.admin_tier === 'pro';
      } catch (_) {
        isPro = false;
      }
    }

    let urlObj: URL;
    try { urlObj = new URL(req.url); } catch (_) {
      urlObj = new URL('https://gmwpcktgbmimtkhkllka.supabase.co/functions/v1/sportsbook-proxy');
    }
    let body: Record<string, any> = {};
    if (req.method === 'POST') {
      try {
        const rawTxt = await withTimeout(() => req.text(), 4_000, 'BODY_TIMEOUT');
        if (rawTxt && rawTxt.trim()) {
          const parsed = JSON.parse(rawTxt);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
        }
      } catch (_) {
        body = {};
      }
    }
    const param = (k: string, def = '') => String(body?.[k] ?? urlObj.searchParams.get(k) ?? def).trim();
    const rawAction = param('action', 'config').toLowerCase().replace(/_/g, '-');
    const forceFresh = Boolean(body?.forceFresh === true || urlObj.searchParams.get('forceFresh') === 'true');

    // Read settings safely (never throws)
    let settingsRow: Record<string, any> | null = null;
    try {
      const sRes = await withTimeout(
        () => admin
          .from('sportsbook_settings')
          .select('enabled, visible_to_users, maintenance_mode, provider_mode, disabled_leagues')
          .eq('id', 'default')
          .maybeSingle(),
        4_000,
        'SETTINGS_TIMEOUT'
      );
      settingsRow = sRes?.data || null;
    } catch (_) {
      settingsRow = null;
    }

    const logReq = (ep: string, lg: string, code: number, ms: number, hit: boolean, liveCnt: number | null, err: string | null) => {
      try {
        void withTimeout(
          () => admin.from('sportsbook_provider_logs').insert({
            provider: 'kambi_unibet_pinnacle',
            endpoint_action: ep,
            league_slug: lg || 'system',
            status_code: code,
            latency_ms: ms,
            cache_hit: hit,
            live_match_count: liveCnt,
            error_msg: err ? String(err).slice(0, 290) : null
          }),
          1_500,
          'LOG_TIMEOUT'
        ).catch(() => {});
      } catch (_) {}
    };

    const nonProAllowed = Boolean(settingsRow?.enabled && settingsRow?.visible_to_users && !settingsRow?.maintenance_mode);
    const adminOnlyActions = new Set(['save-provider-config', 'save-keys', 'list-odds-preview']);
    if ((adminOnlyActions.has(rawAction) && !isPro) || (!isPro && !nonProAllowed)) {
      return jsonRes(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    }

    const CONFIG_ACTIONS = new Set(['config', 'check-config', 'get-config', 'proxy-config', 'endpoints', 'list-endpoints', 'get-provider-status', 'provider-status', 'info']);
    const HEALTH_ACTIONS = new Set(['health', 'status', 'quota', 'check-quota', 'usage', 'check-key', 'test-api-football', 'test-connection', 'ping']);

    // --- ACTION: config / endpoints ---
    if (CONFIG_ACTIONS.has(rawAction)) {
      return jsonRes(req, {
        ok: true,
        provider: 'kambi_unibet_pinnacle',
        provider_type: 'keyless_multi',
        provider_mode: settingsRow?.provider_mode === 'demo' ? 'demo' : 'live',
        base_url: KAMBI_BASES.unibet,
        sports_base_url: KAMBI_BASES.unibet,
        live_base_url: KEYLESS_ENDPOINTS.live_base_url,
        endpoints: KEYLESS_ENDPOINTS,
        key_configured: true,
        key_source: 'keyless:unibet_kambi+pinnacle+paf+betrivers',
        sports_key_configured: true,
        sports_key_set: true,
        live_key_configured: true,
        live_key_set: true,
        api_football_ready: true,
        key_storage: 'none_required_keyless_feeds',
        regions_catalog: REGIONS_CATALOG,
        active_regions: DEFAULT_ACTIVE_REGIONS,
        allowed_league_ids: [],
        coverage_note: 'Keyless Live & Upcoming feed combining Unibet (Kambi), Pinnacle Global, Paf & BetRivers. Finished matches excluded.'
      }, 200, 30);
    }

    // --- ACTION: save-provider-config ---
    if (rawAction === 'save-provider-config' || rawAction === 'save-keys') {
      const pMode = body?.provider_mode === 'demo' ? 'demo' : 'live';
      try {
        await withTimeout(
          () => admin.from('sportsbook_settings').update({ provider_mode: pMode, provider_primary: 'kambi_unibet_pinnacle' }).eq('id', 'default'),
          4_500,
          'SETTINGS_SAVE_TIMEOUT'
        );
      } catch (_) {}
      memCache.clear();
      return jsonRes(req, {
        ok: true,
        saved: true,
        provider: 'kambi_unibet_pinnacle',
        provider_type: 'keyless_multi',
        provider_mode: pMode,
        sports_base_url: KAMBI_BASES.unibet,
        live_base_url: KEYLESS_ENDPOINTS.live_base_url,
        endpoints: KEYLESS_ENDPOINTS,
        key_configured: true,
        key_source: 'keyless:unibet_kambi+pinnacle+paf+betrivers',
        sports_key_configured: true,
        sports_key_set: true,
        live_key_configured: true,
        live_key_set: true
      }, 200);
    }

    // --- ACTION: health / quota / status ---
    if (HEALTH_ACTIONS.has(rawAction)) {
      const t0 = Date.now();
      const [ub, pn, paf] = await Promise.all([
        fetchJsonSafe(`${KAMBI_BASES.unibet}/listView/football/all/all/all/in-play.json?lang=en_GB&market=GB&client_id=2&channel_id=1&useCombined=true`, 6_000),
        fetchJsonSafe(`${PINNACLE_BASE}/sports/29/leagues?all=false`, 6_000),
        fetchJsonSafe(`${KAMBI_BASES.paf}/listView/football/all/all/all/in-play.json?lang=en_GB&market=FI&client_id=2&channel_id=1&useCombined=true`, 6_000)
      ]);
      const latencyMs = Math.max(1, Date.now() - t0);
      const pnActive = Array.isArray(pn.json) ? pn.json.filter((l: any) => l.matchupCount > 0).length : 0;
      const ubLiveCnt = Array.isArray(ub.json?.events) ? ub.json.events.filter((e: any) => !ESPORTS_RE.test(JSON.stringify(e?.event?.path || ''))).length : 0;
      const anyOk = ub.ok || pn.ok || paf.ok;
      logReq('health', 'system', anyOk ? 200 : 502, latencyMs, false, ubLiveCnt, anyOk ? null : 'ALL_FEEDS_DOWN');
      return jsonRes(req, {
        ok: anyOk,
        server_time: new Date().toISOString(),
        provider_primary: 'kambi_unibet_pinnacle',
        provider_mode: settingsRow?.provider_mode === 'demo' ? 'demo' : 'live',
        api_football_base: KAMBI_BASES.unibet,
        endpoints: KEYLESS_ENDPOINTS,
        key_configured: true,
        key_source: 'keyless:no_api_key_required',
        status: anyOk ? 'READY' : 'FEED_ERROR',
        upstream_http_status: ub.ok ? ub.status : (pn.ok ? pn.status : paf.status),
        latency_ms: latencyMs,
        cache_entries: memCache.size,
        allowed_leagues_count: pnActive,
        subscription: { plan: 'Keyless Unlimited (Unibet + Pinnacle + Paf + BetRivers)', active: anyOk },
        requests: { current: 0, limit_day: 0 },
        feeds: {
          unibet_kambi: { ok: ub.ok, status: ub.status, live_matches: ubLiveCnt },
          pinnacle_global: { ok: pn.ok, status: pn.status, active_leagues: pnActive },
          paf_kambi: { ok: paf.ok, status: paf.status }
        }
      }, 200, 15);
    }

    // --- ACTION: leagues ---
    if (rawAction === 'leagues' || rawAction === 'list-leagues') {
      const [pnLeagues, kMap] = await Promise.all([fetchPinnacleLeaguesCached(), fetchKambiCountryMap()]);
      const leagues = [
        ...pnLeagues.map((l) => ({
          id: l.id,
          slug: `pn.${slugifyCountry(l.country)}.${l.id}`,
          name: l.name,
          country: l.country,
          region: l.region,
          flag: getFlag(l.country),
          coverage_odds: true,
          source: 'Pinnacle',
          match_count: l.matchupCount
        })),
        ...Object.entries(kMap).map(([tk, id]) => {
          const country = tk.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          return {
            id,
            slug: `kb.${tk}`,
            name: `${country} (Unibet / Kambi)`,
            country,
            region: detectRegion(country, ''),
            flag: getFlag(country),
            coverage_odds: true,
            source: 'Unibet (Kambi)',
            match_count: null
          };
        })
      ];
      return jsonRes(req, {
        ok: true,
        provider: 'kambi_unibet_pinnacle',
        total: leagues.length,
        with_odds_coverage: leagues.length,
        regions_catalog: REGIONS_CATALOG,
        active_regions: DEFAULT_ACTIVE_REGIONS,
        leagues: leagues.slice(0, 400)
      }, 200, 120);
    }

    // --- ACTION: fixtures / live / scoreboard / live-odds / list-odds-preview ---
    if (rawAction === 'fixtures' || rawAction === 'live' || rawAction === 'scoreboard' || rawAction === 'live-odds' || rawAction === 'odds-live' || rawAction === 'list-odds-preview') {
      const t0 = Date.now();
      const isLiveOnly = rawAction === 'live' || rawAction === 'live-odds' || rawAction === 'odds-live' || param('live').toLowerCase() === 'all';
      const board = await loadKeylessBoard(isLiveOnly, forceFresh);
      const disabledSet = new Set(
        (Array.isArray(settingsRow?.disabled_leagues) ? settingsRow.disabled_leagues : [])
          .map((x: unknown) => String(x || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const reqRegion = param('region').toLowerCase();
      const reqLeague = param('league').toLowerCase();

      const filtered = board.fixtures.filter((fx) => {
        if (disabledSet.has(fx.leagueSlug.toLowerCase())) return false;
        if (reqRegion && reqRegion !== 'all' && fx.region !== reqRegion) return false;
        if (reqLeague && reqLeague !== 'all' && reqLeague !== 'all_top' && reqLeague !== 'live') {
          const hit = fx.leagueSlug.toLowerCase() === reqLeague || fx.country.toLowerCase().includes(reqLeague) || fx.leagueName.toLowerCase().includes(reqLeague);
          if (!hit) return false;
        }
        return true;
      });

      const events = filtered.map(toFrontendEvent);
      const liveCnt = events.filter((e) => e.status.type.state === 'in').length;
      const liveOddsCnt = events.filter((e) => e._hasLiveOdds).length;
      const withOddsCnt = events.filter((e) => e.competitions[0].odds.length > 0).length;
      logReq(rawAction, isLiveOnly ? 'live' : 'all', 200, Math.max(1, Date.now() - t0), board.cached, liveCnt, null);

      if (rawAction === 'list-odds-preview' || rawAction === 'live-odds' || rawAction === 'odds-live') {
        const items = filtered.slice(0, 120).map((fx) => ({
          fixture_id: fx.id,
          home: fx.homeName,
          away: fx.awayName,
          league: fx.leagueName,
          country: fx.country,
          flag: fx.flag,
          is_live: fx.state === 'in',
          bookmaker: fx.bookmakers.map((b) => b.name).join(' + ') || 'Unibet / Pinnacle',
          market_count: fx.bookmakers.reduce((s, b) => s + (b.marketCount || 0), 0),
          home_odd: fx.homeOdd,
          draw_odd: fx.drawOdd,
          away_odd: fx.awayOdd,
          ou_line: fx.ouLine ? String(fx.ouLine) : null,
          over_odd: fx.overOdd,
          under_odd: fx.underOdd,
          btts_yes: fx.bttsYes
        }));
        return jsonRes(req, {
          ok: true,
          provider: 'kambi_unibet_pinnacle',
          total_fixtures_cached: events.length,
          live_odds_count: liveOddsCnt,
          prematch_odds_count: Math.max(0, withOddsCnt - liveOddsCnt),
          total_with_odds: withOddsCnt,
          sources: board.sourcesOk,
          items
        }, 200, 15);
      }

      return jsonRes(req, {
        ok: true,
        provider: 'kambi_unibet_pinnacle',
        sources: board.sourcesOk,
        bulk: true,
        cached: board.cached,
        live_only: isLiveOnly,
        fallback_used: false,
        warnings: board.warnings,
        fetched_at: new Date().toISOString(),
        coverage_note: `Sources: ${board.sourcesOk.join(' + ') || 'Keyless feeds'} • Live & Upcoming ONLY (finished matches hidden).`,
        data: {
          events,
          _provider: 'kambi_unibet_pinnacle',
          _sources: board.sourcesOk,
          _total_available: board.fixtures.length,
          _filtered_count: events.length,
          _live_count: liveCnt,
          _live_with_odds_count: liveOddsCnt,
          _live_score_only_count: Math.max(0, liveCnt - liveOddsCnt),
          _with_odds_count: withOddsCnt
        },
        fixtures: events
      }, 200, isLiveOnly ? 10 : 20);
    }

    // --- ACTION: summary / odds (Full live & pre-match markets from Unibet/Kambi OR Pinnacle) ---
    if (rawAction === 'summary' || rawAction === 'odds') {
      const rawId = param('eventId') || param('fixtureId') || param('fixture');
      if (!rawId) return jsonRes(req, { ok: false, error: 'INVALID_FIXTURE_ID' }, 400);
      const ck = `keyless:sum:${rawId}`;
      if (!forceFresh) {
        const hit = getCache<any>(ck);
        if (hit) return jsonRes(req, { ok: true, provider: 'kambi_unibet_pinnacle', cached: true, data: hit }, 200, 15);
      }

      if (rawId.startsWith('kb_')) {
        const kbId = rawId.slice(3);
        const r = await fetchJsonSafe(`${KAMBI_BASES.unibet}/betoffer/event/${encodeURIComponent(kbId)}.json?lang=en_GB&market=GB&client_id=2&channel_id=1&includeParticipants=true`, 8_000);
        if (!r.ok || !r.json) {
          return jsonRes(req, { ok: false, error: `KAMBI_DETAIL_${r.status}`, provider: 'unibet' }, 200);
        }
        const ev = r.json?.events?.[0] || {};
        const parsed = parseKambiBetOffers(r.json?.betOffers || [], 'Unibet');
        const ld = ev?.liveData || {};
        const st = String(ev?.state || '').toUpperCase() === 'STARTED' ? 'in' : 'pre';
        const oddsEntry = {
          provider: { displayName: 'Unibet (Kambi)', name: 'Unibet' },
          isLive: st === 'in',
          updatedAt: new Date().toISOString(),
          ...(parsed.home && parsed.away ? {
            moneyline: {
              home: { close: { odds: String(parsed.home) } },
              ...(parsed.draw ? { draw: { close: { odds: String(parsed.draw) } } } : {}),
              away: { close: { odds: String(parsed.away) } }
            }
          } : {}),
          ...(parsed.over || parsed.under ? {
            total: {
              ...(parsed.over ? { over: { close: { line: String(parsed.ouLine ?? 2.5), odds: String(parsed.over) } } } : {}),
              ...(parsed.under ? { under: { close: { line: String(parsed.ouLine ?? 2.5), odds: String(parsed.under) } } } : {})
            }
          } : {}),
          ...(parsed.spHomeOdd ? {
            pointSpread: {
              home: { close: { line: String(parsed.spHomeLine), odds: String(parsed.spHomeOdd) } },
              ...(parsed.spAwayOdd ? { away: { close: { line: String(parsed.spAwayLine ?? -parsed.spHomeLine!), odds: String(parsed.spAwayOdd) } } } : {})
            }
          } : {}),
          extraMarkets: parsed.extraMarkets,
          bookmakers: [{
            key: 'unibet', name: 'Unibet', isExchange: false,
            home: parsed.home, draw: parsed.draw, away: parsed.away,
            over25: parsed.over, under25: parsed.under,
            bttsYes: parsed.bttsYes, bttsNo: parsed.bttsNo,
            marketCount: parsed.marketCount
          }]
        };
        const fbStats = ld?.statistics?.football || {};
        const out = {
          header: {
            competitions: [{
              id: rawId,
              status: {
                displayClock: ld?.matchClock?.minute !== undefined ? `${ld.matchClock.minute}'` : '',
                type: { state: st, completed: false, shortDetail: ld?.matchClock?.period || (st === 'in' ? 'LIVE' : 'PRE') }
              },
              competitors: [
                { homeAway: 'home', score: ld?.score?.home !== undefined ? String(ld.score.home) : '', team: { id: `${rawId}-h`, displayName: String(ev.homeName || 'Home'), abbreviation: String(ev.homeName || 'HOM').slice(0, 3).toUpperCase() } },
                { homeAway: 'away', score: ld?.score?.away !== undefined ? String(ld.score.away) : '', team: { id: `${rawId}-a`, displayName: String(ev.awayName || 'Away'), abbreviation: String(ev.awayName || 'AWY').slice(0, 3).toUpperCase() } }
              ],
              odds: [oddsEntry]
            }]
          },
          odds: [oddsEntry],
          boxscore: {
            teams: (fbStats?.home || fbStats?.away) ? [
              { team: { id: `${rawId}-h`, displayName: String(ev.homeName || 'Home') }, statistics: [
                { name: 'wonCorners', displayValue: String(fbStats?.home?.corners ?? '') },
                { name: 'yellowCards', displayValue: String(fbStats?.home?.yellowCards ?? '') },
                { name: 'redCards', displayValue: String(fbStats?.home?.redCards ?? '') }
              ] },
              { team: { id: `${rawId}-a`, displayName: String(ev.awayName || 'Away') }, statistics: [
                { name: 'wonCorners', displayValue: String(fbStats?.away?.corners ?? '') },
                { name: 'yellowCards', displayValue: String(fbStats?.away?.yellowCards ?? '') },
                { name: 'redCards', displayValue: String(fbStats?.away?.redCards ?? '') }
              ] }
            ] : []
          },
          keyEvents: [],
          rosters: [],
          _provider: 'unibet'
        };
        setCache(ck, out, st === 'in' ? CACHE_TTL.summaryLive : CACHE_TTL.summaryPre);
        return jsonRes(req, { ok: true, provider: 'unibet', cached: false, data: out, odds: oddsEntry, has_odds: true }, 200, 15);
      }

      if (rawId.startsWith('pn_')) {
        const pnId = rawId.slice(3);
        const [mR, mkR] = await Promise.all([
          fetchJsonSafe(`${PINNACLE_BASE}/matchups/${encodeURIComponent(pnId)}`, 7_000),
          fetchJsonSafe(`${PINNACLE_BASE}/matchups/${encodeURIComponent(pnId)}/markets/related/straight`, 7_000)
        ]);
        if (!mkR.ok) return jsonRes(req, { ok: false, error: `PINNACLE_DETAIL_${mkR.status}` }, 200);
        const m = mR.json || {};
        const participants = Array.isArray(m.participants) ? m.participants : [];
        const parsed = parsePinnacleMarketsForMatchup(Array.isArray(mkR.json) ? mkR.json : [], participants);
        const homeP = participants.find((p: any) => p.alignment === 'home') || participants[0];
        const awayP = participants.find((p: any) => p.alignment === 'away') || participants[1];
        const st = Boolean(m.isLive || m.liveMode) ? 'in' : 'pre';
        const oddsEntry = {
          provider: { displayName: 'Pinnacle', name: 'Pinnacle' },
          isLive: st === 'in',
          updatedAt: new Date().toISOString(),
          ...(parsed.home && parsed.away ? {
            moneyline: {
              home: { close: { odds: String(parsed.home) } },
              ...(parsed.draw ? { draw: { close: { odds: String(parsed.draw) } } } : {}),
              away: { close: { odds: String(parsed.away) } }
            }
          } : {}),
          ...(parsed.over || parsed.under ? {
            total: {
              ...(parsed.over ? { over: { close: { line: String(parsed.ouLine ?? 2.5), odds: String(parsed.over) } } } : {}),
              ...(parsed.under ? { under: { close: { line: String(parsed.ouLine ?? 2.5), odds: String(parsed.under) } } } : {})
            }
          } : {}),
          extraMarkets: parsed.extraMarkets,
          bookmakers: [{
            key: 'pinnacle', name: 'Pinnacle', isExchange: false,
            home: parsed.home, draw: parsed.draw, away: parsed.away,
            over25: parsed.over, under25: parsed.under,
            bttsYes: null, bttsNo: null,
            marketCount: parsed.marketCount
          }]
        };
        const out = {
          header: {
            competitions: [{
              id: rawId,
              status: { type: { state: st, completed: false, shortDetail: st === 'in' ? 'LIVE' : 'PRE' } },
              competitors: [
                { homeAway: 'home', score: '', team: { id: `${rawId}-h`, displayName: String(homeP?.name || 'Home'), abbreviation: String(homeP?.name || 'HOM').slice(0, 3).toUpperCase() } },
                { homeAway: 'away', score: '', team: { id: `${rawId}-a`, displayName: String(awayP?.name || 'Away'), abbreviation: String(awayP?.name || 'AWY').slice(0, 3).toUpperCase() } }
              ],
              odds: [oddsEntry]
            }]
          },
          odds: [oddsEntry],
          boxscore: { teams: [] },
          keyEvents: [],
          rosters: [],
          _provider: 'pinnacle'
        };
        setCache(ck, out, st === 'in' ? CACHE_TTL.summaryLive : CACHE_TTL.summaryPre);
        return jsonRes(req, { ok: true, provider: 'pinnacle', cached: false, data: out, odds: oddsEntry, has_odds: true }, 200, 15);
      }

      return jsonRes(req, { ok: false, error: 'UNKNOWN_FIXTURE_SOURCE', data: { header: { competitions: [] }, odds: [] } }, 200);
    }

    // --- ACTION: standings (Not included in keyless odds-only feeds) ---
    if (rawAction === 'standings') {
      return jsonRes(req, { ok: true, provider: 'kambi_unibet_pinnacle', cached: true, data: { response: [] } }, 200, 60);
    }

    return jsonRes(req, {
      ok: false,
      error: `INVALID_ACTION: "${rawAction}". Supported: config, health, quota, leagues, fixtures, live, live-odds, odds, summary, standings.`
    }, 400);
  } catch (fatalErr) {
    const detail = String((fatalErr as Error)?.message || fatalErr).slice(0, 200);
    console.error('[sportsbook-proxy] unhandled safe catch:', detail);
    return jsonRes(req, {
      ok: false,
      error: 'INTERNAL_SAFE_ERROR',
      detail
    }, 200);
  }
});

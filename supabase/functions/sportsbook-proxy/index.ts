// NovaKeno / novvabet.com — Secure API-Football (API-SPORTS v3) Proxy
// Supabase Edge Function slug: sportsbook-proxy
//
// Deploy CLI:       supabase functions deploy sportsbook-proxy --no-verify-jwt
// Deploy Dashboard: Paste this ENTIRE single file into Edge Function "sportsbook-proxy" -> Deploy
// Required Secret:  APIFOOTBALL_KEY (also accepts API_FOOTBALL_KEY or APISPORTS_KEY)
//
// Security Guarantees:
// - API key is read strictly on the server from Supabase Secrets (APIFOOTBALL_KEY / API_FOOTBALL_KEY / APISPORTS_KEY).
// - Key is sent ONLY in the `x-apisports-key` request header to https://v3.football.api-sports.io.
// - Key is NEVER read from browser input, NEVER saved in database tables, NEVER returned or logged.
//
// Supported actions (JSON POST body OR GET query param `?action=...`):
//   config     -> Non-secret base URLs, endpoint map, regions, league IDs & key_configured boolean
//   health     -> API-Football /status quota check (cached 60s) + proxy cache stats
//   leagues    -> Validated /leagues catalog with coverage flags & region mapping (cached 6h)
//   fixtures   -> /fixtures?date=YYYY-MM-DD merged with all live fixtures (cached 60s)
//   live       -> /fixtures?live=all merged with cached /odds/live — ALL live matches worldwide (cached 20s)
//   odds       -> /odds?fixture={fixtureId} pre-match odds (cached 90s)
//   live-odds  -> /odds/live or /odds/live?fixture={fixtureId} (cached 15s)
//   summary    -> Fixture detail + stats/events/lineups + pre-match/live odds (cached 20s/5m)
//   standings  -> /standings?league={id}&season={year} (cached 10m)
//   (Aliases: check_config, get_config, proxy_config, endpoints, list_endpoints, get_provider_status,
//    provider_status, info, quota, check_quota, usage, check_key, status, test_api_football,
//    test_connection, ping, scoreboard, list_leagues, list_odds_preview, live_odds, odds_live,
//    save_provider_config, save_keys)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno';

const PROXY_VERSION = '2026-12-28-af-only-v4.1';
const API_FOOTBALL_BASE = 'https://v3.football.api-sports.io';
const BOOTSTRAP_PRO_EMAIL = 'rayanitawfiq@gmail.com';
const ALLOWED_ORIGINS = new Set(['https://novvabet.com', 'https://www.novvabet.com']);

const API_FOOTBALL_ENDPOINTS = {
  base_url: API_FOOTBALL_BASE,
  live_base_url: API_FOOTBALL_BASE,
  status: `${API_FOOTBALL_BASE}/status`,
  leagues: `${API_FOOTBALL_BASE}/leagues`,
  fixtures_by_date: `${API_FOOTBALL_BASE}/fixtures?date=YYYY-MM-DD`,
  live_fixtures: `${API_FOOTBALL_BASE}/fixtures?live=all`,
  prematch_odds: `${API_FOOTBALL_BASE}/odds?fixture={fixtureId}`,
  live_odds: `${API_FOOTBALL_BASE}/odds/live`,
  live_odds_by_fixture: `${API_FOOTBALL_BASE}/odds/live?fixture={fixtureId}`
};

// Server-side cache TTLs (ms) tuned to protect API-Football Free plan (100 req/day)
const CACHE_TTL = {
  config: 60_000,                // 1 minute
  health: 5 * 60_000,            // 5 minutes
  leagues: 24 * 60 * 60_000,     // 24 hours
  fixtures: 5 * 60_000,          // 5 minutes
  live: 60_000,                  // 60 seconds
  odds: 5 * 60_000,              // 5 minutes
  liveOdds: 60_000,              // 60 seconds
  summaryLive: 60_000,           // 60 seconds
  summaryDone: 30 * 60_000,      // 30 minutes
  standings: 6 * 60 * 60_000     // 6 hours
};

const DEFAULT_ACTIVE_REGIONS = ['middle_east', 'asia', 'europe', 'england', 'brazil', 'usa', 'colombia'];
const REGIONS_CATALOG = [
  { key: 'middle_east', label: 'Middle East' },
  { key: 'asia', label: 'Asia' },
  { key: 'europe', label: 'Europe' },
  { key: 'england', label: 'England' },
  { key: 'brazil', label: 'Brazil' },
  { key: 'usa', label: 'USA (MLS)' },
  { key: 'colombia', label: 'Colombia' }
];

// Optional slug -> common API-Football ID hint (ALWAYS validated against live /leagues before use!)
const SLUG_ID_HINTS: Record<string, number> = {
  'eng.1': 39, 'eng.2': 40, 'eng.3': 41, 'eng.4': 42, 'eng.fa': 45,
  'esp.1': 140, 'esp.2': 141, 'ita.1': 135, 'ita.2': 136,
  'ger.1': 78, 'ger.2': 79, 'fra.1': 61, 'fra.2': 62,
  'uefa.champions': 2, 'uefa.europa': 3, 'uefa.europa.conf': 848,
  'ned.1': 88, 'por.1': 94, 'sco.1': 179, 'bel.1': 144, 'tur.1': 203,
  'irq.1': 542, 'ksa.1': 307, 'qat.1': 305, 'uae.1': 301, 'egy.1': 233, 'mar.1': 200,
  'jpn.1': 98, 'kor.1': 292, 'chn.1': 169, 'afc.champions': 17,
  'bra.1': 71, 'bra.2': 72, 'usa.1': 253, 'col.1': 239, 'arg.1': 128, 'mex.1': 262
};
const ID_TO_SLUG = new Map<number, string>(Object.entries(SLUG_ID_HINTS).map(([s, id]) => [id, s]));

const DEFAULT_ALLOWED_LEAGUE_IDS = [
  39, 40, 41, 42, 45,
  140, 141, 135, 136, 78, 79, 61, 62, 2, 3, 848, 88, 94, 179, 144, 203,
  542, 307, 305, 301, 233, 200,
  98, 292, 169, 17,
  71, 72, 253, 239
];

const MIDDLE_EAST_COUNTRIES = new Set([
  'iraq', 'saudi-arabia', 'saudi arabia', 'qatar', 'united-arab-emirates', 'united arab emirates', 'uae',
  'egypt', 'jordan', 'kuwait', 'bahrain', 'oman', 'syria', 'lebanon', 'palestine', 'yemen', 'iran',
  'morocco', 'algeria', 'tunisia', 'libya', 'sudan'
]);
const ASIA_COUNTRIES = new Set([
  'japan', 'south-korea', 'south korea', 'china', 'australia', 'thailand', 'vietnam', 'indonesia',
  'malaysia', 'india', 'uzbekistan', 'tajikistan', 'kazakhstan', 'singapore', 'philippines', 'hong-kong',
  'hong kong', 'asia'
]);
const EUROPE_COUNTRIES = new Set([
  'spain', 'italy', 'germany', 'france', 'netherlands', 'portugal', 'scotland', 'belgium', 'turkey',
  'turkiye', 'greece', 'switzerland', 'austria', 'denmark', 'sweden', 'norway', 'poland', 'czech-republic',
  'czech republic', 'croatia', 'serbia', 'romania', 'ukraine', 'hungary', 'ireland', 'wales',
  'northern-ireland', 'northern ireland', 'finland', 'slovakia', 'slovenia', 'bulgaria', 'europe'
]);

const COUNTRY_FLAGS: Record<string, string> = {
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', wales: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', spain: '🇪🇸', italy: '🇮🇹', germany: '🇩🇪',
  france: '🇫🇷', netherlands: '🇳🇱', portugal: '🇵🇹', belgium: '🇧🇪', turkey: '🇹🇷', turkiye: '🇹🇷',
  greece: '🇬🇷', switzerland: '🇨🇭', austria: '🇦🇹', denmark: '🇩🇰', sweden: '🇸🇪', norway: '🇳🇴',
  iraq: '🇮🇶', 'saudi arabia': '🇸🇦', 'saudi-arabia': '🇸🇦', qatar: '🇶🇦', uae: '🇦🇪',
  'united arab emirates': '🇦🇪', 'united-arab-emirates': '🇦🇪', egypt: '🇪🇬', morocco: '🇲🇦',
  jordan: '🇯🇴', kuwait: '🇰🇼', bahrain: '🇧🇭', oman: '🇴🇲', iran: '🇮🇷',
  japan: '🇯🇵', 'south korea': '🇰🇷', 'south-korea': '🇰🇷', china: '🇨🇳', australia: '🇦🇺',
  usa: '🇺🇸', brazil: '🇧🇷', colombia: '🇨🇴', argentina: '🇦🇷', mexico: '🇲🇽', world: '🌍', europe: '🇪🇺'
};

type ValidatedLeague = {
  id: number;
  slug: string;
  name: string;
  country: string;
  region: string;
  flag: string;
  logo: string;
  type: string;
  season: number | null;
  coverage_odds: boolean;
  coverage_fixtures: boolean;
  coverage_standings: boolean;
  coverage_statistics: boolean;
  coverage_lineups: boolean;
  coverage_events: boolean;
  today_fixtures?: number;
};

type CacheEntry = { data: unknown; exp: number; ts: number };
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
  if (memCache.size > 400) {
    const first = memCache.keys().next().value;
    if (first) memCache.delete(first);
  }
  memCache.set(k, { data, exp: Date.now() + ttlMs, ts: Date.now() });
}

function cleanSecret(raw: unknown): string {
  let s = String(raw ?? '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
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

function getApiFootballKey(): { key: string; source: string } {
  const k1 = cleanSecret(getEnvSafe('API_FOOTBALL_KEY'));
  if (k1.length >= 8) return { key: k1, source: 'env:API_FOOTBALL_KEY' };
  const k2 = cleanSecret(getEnvSafe('APIFOOTBALL_KEY'));
  if (k2.length >= 8) return { key: k2, source: 'env:APIFOOTBALL_KEY' };
  const k3 = cleanSecret(getEnvSafe('APISPORTS_KEY'));
  if (k3.length >= 8) return { key: k3, source: 'env:APISPORTS_KEY' };
  return { key: '', source: 'none' };
}

function redactSecret(msg: string, secret: string): string {
  let out = String(msg || '');
  if (secret && secret.length >= 6) {
    out = out.split(secret).join('[REDACTED]');
  }
  return out.slice(0, 320);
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
    payload = JSON.stringify({
      proxy_version: PROXY_VERSION,
      http_status: status,
      ...body
    });
  } catch (_) {
    payload = JSON.stringify({
      proxy_version: PROXY_VERSION,
      http_status: 200,
      ok: false,
      error: 'SERIALIZATION_ERROR'
    });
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

function toIsoDate(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  return new Date().toISOString().slice(0, 10);
}

function parseLeagueIdList(raw: unknown): number[] {
  const arr = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
  const out = new Set<number>();
  for (const x of arr) {
    const n = Number(String(x ?? '').trim());
    if (Number.isInteger(n) && n > 0 && n < 100_000) out.add(n);
  }
  return [...out];
}

function parseRegionList(raw: unknown): string[] {
  const allowed = new Set(REGIONS_CATALOG.map((r) => r.key));
  const arr = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
  const out = new Set<string>();
  for (const x of arr) {
    const k = String(x ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (allowed.has(k)) out.add(k);
  }
  return [...out];
}

function detectRegion(countryName: string, leagueName = ''): string {
  const c = String(countryName || '').trim().toLowerCase();
  const l = String(leagueName || '').trim().toLowerCase();
  if (c === 'england') return 'england';
  if (c === 'brazil') return 'brazil';
  if (c === 'usa' || c === 'united states') return 'usa';
  if (c === 'colombia') return 'colombia';
  if (MIDDLE_EAST_COUNTRIES.has(c) || /\b(arab|gulf|iraq|saudi|qatar|uae|egypt|morocco)\b/.test(l)) return 'middle_east';
  if (ASIA_COUNTRIES.has(c) || /\b(afc|asian|j1|k league|chinese super)\b/.test(l)) return 'asia';
  if (EUROPE_COUNTRIES.has(c) || /\b(uefa|champions league|europa|conference league|nations league|euro)\b/.test(l)) return 'europe';
  return 'other';
}

function getFlag(country: string): string {
  return COUNTRY_FLAGS[String(country || '').trim().toLowerCase()] || '🌍';
}

function extractAfErrors(payload: any): string {
  const errs = payload?.errors;
  if (!errs) return '';
  if (Array.isArray(errs)) return errs.map((x) => String(x)).filter(Boolean).join(' | ');
  if (typeof errs === 'object') {
    return Object.entries(errs).map(([k, v]) => `${k}: ${String(v)}`).filter(Boolean).join(' | ');
  }
  return String(errs);
}

async function fetchApiFootball(path: string, apiKey: string, timeoutMs = 12_000) {
  if (!apiKey) {
    return { ok: false, status: 401, latencyMs: 0, json: {} as any, error: 'API_FOOTBALL_KEY_NOT_CONFIGURED' };
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const res = await fetch(`${API_FOOTBALL_BASE}${cleanPath}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-apisports-key': apiKey
      },
      signal: ctrl.signal
    });
    const latencyMs = Math.max(1, Date.now() - t0);
    const data = await res.json().catch(() => ({} as any));
    const apiErr = extractAfErrors(data);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        latencyMs,
        json: data,
        error: redactSecret(apiErr || `API_FOOTBALL_HTTP_${res.status}`, apiKey)
      };
    }
    if (apiErr) {
      return {
        ok: false,
        status: res.status === 200 ? 400 : res.status,
        latencyMs,
        json: data,
        error: redactSecret(apiErr, apiKey)
      };
    }
    return { ok: true, status: res.status, latencyMs, json: data, error: '' };
  } catch (e) {
    return {
      ok: false,
      status: 502,
      latencyMs: Math.max(1, Date.now() - t0),
      json: {} as any,
      error: redactSecret(String((e as Error)?.message || e), apiKey)
    };
  } finally {
    clearTimeout(timer);
  }
}

async function loadValidatedLeaguesCatalog(apiKey: string, forceFresh = false): Promise<{
  ok: boolean;
  leagues: ValidatedLeague[];
  byId: Map<number, ValidatedLeague>;
  cached: boolean;
  status: number;
  latencyMs: number;
  error: string;
}> {
  const ck = 'af:leagues:catalog';
  if (!forceFresh) {
    const hit = getCache<{ leagues: ValidatedLeague[] }>(ck);
    if (hit && Array.isArray(hit.leagues) && hit.leagues.length) {
      const byId = new Map<number, ValidatedLeague>(hit.leagues.map((l) => [l.id, l]));
      return { ok: true, leagues: hit.leagues, byId, cached: true, status: 200, latencyMs: 1, error: '' };
    }
  }
  const res = await fetchApiFootball('/leagues', apiKey, 15_000);
  if (!res.ok) {
    return { ok: false, leagues: [], byId: new Map(), cached: false, status: res.status, latencyMs: res.latencyMs, error: res.error };
  }
  const raw = Array.isArray(res.json?.response) ? res.json.response : [];
  const leagues: ValidatedLeague[] = raw.map((row: any) => {
    const lg = row?.league || {};
    const ct = row?.country || {};
    const seasons = Array.isArray(row?.seasons) ? row.seasons : [];
    const curSeason = seasons.find((s: any) => s?.current) || seasons[seasons.length - 1] || null;
    const cov = curSeason?.coverage || {};
    const fxCov = cov?.fixtures || {};
    const id = Number(lg.id || 0);
    const countryName = String(ct.name || 'World').trim();
    const leagueName = String(lg.name || `League ${id}`).trim();
    return {
      id,
      slug: ID_TO_SLUG.get(id) || `af.${id}`,
      name: leagueName,
      country: countryName,
      region: detectRegion(countryName, leagueName),
      flag: getFlag(countryName),
      logo: String(lg.logo || ''),
      type: String(lg.type || 'League'),
      season: curSeason?.year ? Number(curSeason.year) : null,
      coverage_odds: Boolean(cov?.odds),
      coverage_fixtures: Boolean(fxCov?.events || fxCov?.statistics_fixtures || curSeason),
      coverage_standings: Boolean(cov?.standings),
      coverage_statistics: Boolean(fxCov?.statistics_fixtures),
      coverage_lineups: Boolean(fxCov?.lineups),
      coverage_events: Boolean(fxCov?.events)
    };
  }).filter((l: ValidatedLeague) => l.id > 0);

  setCache(ck, { leagues }, CACHE_TTL.leagues);
  const byId = new Map<number, ValidatedLeague>(leagues.map((l) => [l.id, l]));
  return { ok: true, leagues, byId, cached: false, status: res.status, latencyMs: res.latencyMs, error: '' };
}

function mapFixtureStatus(shortCode: string): { state: 'pre' | 'in' | 'post'; completed: boolean } {
  const s = String(shortCode || '').toUpperCase();
  if (['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT'].includes(s)) return { state: 'in', completed: false };
  if (['FT', 'AET', 'PEN', 'AWD', 'WO', 'ABD', 'CANC', 'PST', 'SUSP'].includes(s)) return { state: 'post', completed: ['FT', 'AET', 'PEN', 'AWD', 'WO'].includes(s) };
  return { state: 'pre', completed: false };
}

function parsePreMatchOddsPayload(responseArr: any[]) {
  const entry = Array.isArray(responseArr) ? responseArr[0] : null;
  if (!entry) return null;
  const books = Array.isArray(entry.bookmakers) ? entry.bookmakers : [];
  if (!books.length) return null;

  const bookmakerSummaries: any[] = [];
  let primary: any = null;

  for (const bk of books.slice(0, 10)) {
    const bkName = String(bk?.name || 'Bookmaker');
    const bets = Array.isArray(bk?.bets) ? bk.bets : [];
    const findBet = (re: RegExp, idMatch?: number) => bets.find((b: any) => (idMatch && Number(b?.id) === idMatch) || re.test(String(b?.name || '')));
    const h2h = findBet(/match winner|1x2/i, 1);
    const ou = findBet(/goals over\/under/i, 5);
    const btts = findBet(/both teams score/i, 8);
    const dc = findBet(/double chance/i, 12);

    const pickVal = (bet: any, re: RegExp) => {
      const vals = Array.isArray(bet?.values) ? bet.values : [];
      const hit = vals.find((v: any) => re.test(String(v?.value ?? '')));
      const n = Number(hit?.odd);
      return Number.isFinite(n) && n > 1.01 ? Number(n.toFixed(2)) : null;
    };

    const home = pickVal(h2h, /^home$/i);
    const draw = pickVal(h2h, /^draw$/i);
    const away = pickVal(h2h, /^away$/i);
    const over25 = pickVal(ou, /^over 2\.5$/i);
    const under25 = pickVal(ou, /^under 2\.5$/i);
    const bttsYes = pickVal(btts, /^yes$/i);
    const bttsNo = pickVal(btts, /^no$/i);

    const extraMarkets: any[] = [];
    if (bttsYes && bttsNo) {
      extraMarkets.push({
        marketKey: 'BTTS',
        title: 'Both Teams To Score',
        category: 'goals',
        options: [
          { pick: 'YES', label: 'Yes', line: null, odds: bttsYes },
          { pick: 'NO', label: 'No', line: null, odds: bttsNo }
        ]
      });
    }
    if (dc && Array.isArray(dc.values) && dc.values.length) {
      const dcOpts = dc.values.slice(0, 3).map((v: any) => {
        const lbl = String(v?.value || '').trim();
        const o = Number(v?.odd);
        if (!Number.isFinite(o) || o <= 1.01) return null;
        const pk = /home\/draw/i.test(lbl) ? '1X' : (/home\/away/i.test(lbl) ? '12' : (/draw\/away/i.test(lbl) ? 'X2' : lbl.toUpperCase()));
        return { pick: pk, label: lbl, line: null, odds: Number(o.toFixed(2)) };
      }).filter(Boolean);
      if (dcOpts.length) extraMarkets.push({ marketKey: 'DOUBLE_CHANCE', title: 'Double Chance', category: 'main', options: dcOpts });
    }

    const summary = {
      key: String(bk?.id || bkName).toLowerCase(),
      name: bkName,
      isExchange: false,
      home,
      draw,
      away,
      over25,
      under25,
      bttsYes,
      bttsNo,
      marketCount: bets.length,
      extraMarkets
    };
    bookmakerSummaries.push(summary);
    if (!primary && home && draw && away) primary = summary;
  }
  if (!primary) primary = bookmakerSummaries[0] || null;
  if (!primary) return null;

  return {
    provider: { displayName: `${primary.name}${bookmakerSummaries.length > 1 ? ` (+${bookmakerSummaries.length - 1})` : ''}`, name: primary.name },
    isLive: false,
    updatedAt: String(entry?.update || new Date().toISOString()),
    ...(primary.home && primary.away ? {
      moneyline: {
        home: { close: { odds: String(primary.home) } },
        ...(primary.draw ? { draw: { close: { odds: String(primary.draw) } } } : {}),
        away: { close: { odds: String(primary.away) } }
      }
    } : {}),
    ...(primary.over25 || primary.under25 ? {
      total: {
        ...(primary.over25 ? { over: { close: { line: '2.5', odds: String(primary.over25) } } } : {}),
        ...(primary.under25 ? { under: { close: { line: '2.5', odds: String(primary.under25) } } } : {})
      }
    } : {}),
    extraMarkets: primary.extraMarkets || [],
    bookmakers: bookmakerSummaries.slice(0, 8),
    bttsYes: primary.bttsYes || null
  };
}

function parseLiveOddsItems(responseArr: any[]) {
  const list = Array.isArray(responseArr) ? responseArr : [];
  const items: any[] = [];
  const byFixtureId = new Map<string, any>();

  for (const row of list) {
    const fxId = String(row?.fixture?.id || '').trim();
    if (!fxId) continue;
    const status = row?.fixture?.status || {};
    const oddsArr = Array.isArray(row?.odds) ? row.odds : [];
    const findMkt = (re: RegExp, idMatch?: number) => oddsArr.find((m: any) => (idMatch && Number(m?.id) === idMatch) || re.test(String(m?.name || '')));
    const h2h = findMkt(/fulltime result|match winner|1x2/i, 59);
    const ou = findMkt(/match goals|over\/under/i, 36);
    const btts = findMkt(/both teams to score/i, 69);

    const pickVal = (mkt: any, re: RegExp, handicapMatch?: string) => {
      const vals = Array.isArray(mkt?.values) ? mkt.values : [];
      const hit = vals.find((v: any) => {
        if (v?.suspended === true) return false;
        const okName = re.test(String(v?.value ?? ''));
        if (!okName) return false;
        if (handicapMatch !== undefined) return String(v?.handicap ?? '') === handicapMatch;
        return true;
      });
      const n = Number(hit?.odd);
      return Number.isFinite(n) && n > 1.01 ? Number(n.toFixed(2)) : null;
    };

    const home = pickVal(h2h, /^home$/i);
    const draw = pickVal(h2h, /^draw$/i);
    const away = pickVal(h2h, /^away$/i);
    const over25 = pickVal(ou, /^over$/i, '2.5');
    const under25 = pickVal(ou, /^under$/i, '2.5');
    const bttsYes = pickVal(btts, /^yes$/i);
    const bttsNo = pickVal(btts, /^no$/i);

    const normalized = {
      fixture_id: fxId,
      stopped: Boolean(status?.stopped),
      blocked: Boolean(status?.blocked),
      finished: Boolean(status?.finished),
      elapsed: status?.elapsed ?? null,
      seconds: status?.seconds ?? null,
      updated_at: String(row?.update || new Date().toISOString()),
      market_count: oddsArr.length,
      home_odd: home,
      draw_odd: draw,
      away_odd: away,
      ou_line: '2.5',
      over_odd: over25,
      under_odd: under25,
      btts_yes: bttsYes,
      btts_no: bttsNo,
      provider_entry: (home || draw || away || over25 || under25 || bttsYes) ? {
        provider: { displayName: 'API-Football Live', name: 'API-Football Live' },
        isLive: !Boolean(status?.stopped || status?.blocked || status?.finished),
        updatedAt: String(row?.update || new Date().toISOString()),
        ...(home && away ? {
          moneyline: {
            home: { close: { odds: String(home) } },
            ...(draw ? { draw: { close: { odds: String(draw) } } } : {}),
            away: { close: { odds: String(away) } }
          }
        } : {}),
        ...(over25 || under25 ? {
          total: {
            ...(over25 ? { over: { close: { line: '2.5', odds: String(over25) } } } : {}),
            ...(under25 ? { under: { close: { line: '2.5', odds: String(under25) } } } : {})
          }
        } : {}),
        extraMarkets: (bttsYes && bttsNo) ? [{
          marketKey: 'BTTS',
          title: 'Both Teams To Score',
          category: 'goals',
          options: [
            { pick: 'YES', label: 'Yes', line: null, odds: bttsYes },
            { pick: 'NO', label: 'No', line: null, odds: bttsNo }
          ]
        }] : []
      } : null
    };
    items.push(normalized);
    byFixtureId.set(fxId, normalized);
  }
  return { items, byFixtureId };
}

function mapFixtureToEvent(fx: any, validatedById: Map<number, ValidatedLeague>, liveOddsById?: Map<string, any>) {
  const f = fx?.fixture || {};
  const lg = fx?.league || {};
  const tm = fx?.teams || {};
  const gl = fx?.goals || {};
  const st = f?.status || {};
  const id = String(f.id || '');
  const leagueId = Number(lg.id || 0);
  const vMeta = validatedById.get(leagueId);
  const country = String(lg.country || vMeta?.country || 'World').trim();
  const leagueName = String(lg.name || vMeta?.name || `League ${leagueId}`).trim();
  const region = vMeta?.region || detectRegion(country, leagueName);
  const slug = vMeta?.slug || ID_TO_SLUG.get(leagueId) || `af.${leagueId}`;
  const { state, completed } = mapFixtureStatus(st.short || '');
  const clock = st.elapsed ? `${st.elapsed}'` : String(st.short || '');
  const liveOdds = liveOddsById?.get(id);
  const oddsEntry = liveOdds?.provider_entry || null;

  return {
    id,
    date: String(f.date || ''),
    _sport: 'football',
    _sportKey: 'football',
    _provider: 'api_football',
    _leagueId: leagueId,
    _leagueSlug: slug,
    _leagueName: leagueName,
    _leagueCountry: country,
    _leagueRegion: region,
    _leagueFlag: getFlag(country),
    _leagueLogo: String(lg.logo || vMeta?.logo || ''),
    _coverageOdds: Boolean(vMeta?.coverage_odds || oddsEntry),
    _hasLiveOdds: Boolean(state === 'in' && oddsEntry),
    _oddsStatus: oddsEntry ? (state === 'in' ? 'live_odds' : 'pre_odds') : 'score_only',
    status: {
      displayClock: state === 'in' ? clock : '',
      type: {
        state,
        completed,
        shortDetail: state === 'in' ? (clock || 'LIVE') : (completed ? 'FT' : String(st.short || 'NS')),
        detail: String(st.long || st.short || '')
      }
    },
    competitions: [{
      id,
      date: String(f.date || ''),
      venue: { fullName: String(f?.venue?.name || '') },
      competitors: [
        {
          homeAway: 'home',
          score: gl.home !== null && gl.home !== undefined ? String(gl.home) : '',
          team: {
            id: String(tm.home?.id || `${id}-h`),
            displayName: String(tm.home?.name || 'Home'),
            shortDisplayName: String(tm.home?.name || 'Home').slice(0, 14),
            abbreviation: String(tm.home?.name || 'HOM').slice(0, 3).toUpperCase(),
            logo: String(tm.home?.logo || '')
          }
        },
        {
          homeAway: 'away',
          score: gl.away !== null && gl.away !== undefined ? String(gl.away) : '',
          team: {
            id: String(tm.away?.id || `${id}-a`),
            displayName: String(tm.away?.name || 'Away'),
            shortDisplayName: String(tm.away?.name || 'Away').slice(0, 14),
            abbreviation: String(tm.away?.name || 'AWY').slice(0, 3).toUpperCase(),
            logo: String(tm.away?.logo || '')
          }
        }
      ],
      odds: oddsEntry ? [oddsEntry] : []
    }]
  };
}

function getEffectiveFilterConfig(settingsRow: any) {
  const dbAllowed = parseLeagueIdList(settingsRow?.allowed_league_ids);
  const dbRegions = parseRegionList(settingsRow?.active_regions);
  return {
    allowedLeagueIds: dbAllowed.length ? dbAllowed : DEFAULT_ALLOWED_LEAGUE_IDS,
    activeRegions: dbRegions.length ? dbRegions : DEFAULT_ACTIVE_REGIONS,
    disabledLeagues: new Set(
      (Array.isArray(settingsRow?.disabled_leagues) ? settingsRow.disabled_leagues : [])
        .map((x: unknown) => String(x || '').trim().toLowerCase())
        .filter(Boolean)
    ),
    providerMode: settingsRow?.provider_mode === 'demo' ? 'demo' : 'live'
  };
}

async function fetchLiveOddsCached(apiKey: string, fixtureId = '', forceFresh = false) {
  const ck = fixtureId ? `af:live_odds:${fixtureId}` : 'af:live_odds:all';
  if (!forceFresh) {
    const hit = getCache<{ items: any[]; byFixtureId: Map<string, any> }>(ck);
    if (hit) return { ok: true, cached: true, status: 200, latencyMs: 1, error: '', ...hit };
  }
  const path = fixtureId ? `/odds/live?fixture=${encodeURIComponent(fixtureId)}` : '/odds/live';
  const res = await fetchApiFootball(path, apiKey, 12_000);
  if (!res.ok) {
    return { ok: false, cached: false, status: res.status, latencyMs: res.latencyMs, error: res.error, items: [], byFixtureId: new Map<string, any>() };
  }
  const parsed = parseLiveOddsItems(Array.isArray(res.json?.response) ? res.json.response : []);
  setCache(ck, parsed, CACHE_TTL.liveOdds);
  return { ok: true, cached: false, status: res.status, latencyMs: res.latencyMs, error: '', ...parsed };
}

async function fetchPreMatchOddsCached(apiKey: string, fixtureId: string, forceFresh = false) {
  const ck = `af:odds:${fixtureId}`;
  if (!forceFresh) {
    const hit = getCache<{ odds: any; raw_count: number }>(ck);
    if (hit) return { ok: true, cached: true, status: 200, latencyMs: 1, error: '', ...hit };
  }
  const res = await fetchApiFootball(`/odds?fixture=${encodeURIComponent(fixtureId)}`, apiKey, 12_000);
  if (!res.ok) {
    return { ok: false, cached: false, status: res.status, latencyMs: res.latencyMs, error: res.error, odds: null, raw_count: 0 };
  }
  const respArr = Array.isArray(res.json?.response) ? res.json.response : [];
  const odds = parsePreMatchOddsPayload(respArr);
  const out = { odds, raw_count: respArr.length };
  setCache(ck, out, CACHE_TTL.odds);
  return { ok: true, cached: false, status: res.status, latencyMs: res.latencyMs, error: '', ...out };
}

function validateLeagueSelection(
  rawLeague: string,
  rawLeagueIds: number[],
  byId: Map<number, ValidatedLeague>
): { ok: boolean; filterIds: Set<number>; ignoredIds: number[]; warning: string } {
  const reqIds = new Set<number>(rawLeagueIds);
  const ignoredTokens: string[] = [];
  const lg = String(rawLeague || '').trim().toLowerCase();
  if (lg && lg !== 'all' && lg !== 'all_top' && lg !== 'live') {
    if (/^\d+$/.test(lg)) {
      reqIds.add(Number(lg));
    } else if (lg.startsWith('af.') && /^\d+$/.test(lg.slice(3))) {
      reqIds.add(Number(lg.slice(3)));
    } else if (SLUG_ID_HINTS[lg]) {
      reqIds.add(SLUG_ID_HINTS[lg]);
    } else {
      ignoredTokens.push(lg);
    }
  }
  const validIds = new Set<number>();
  const ignoredIds: number[] = [];
  for (const id of reqIds) {
    if (!Number.isFinite(id) || id <= 0) continue;
    if (byId.size > 0 && !byId.has(id)) {
      ignoredIds.push(id);
    } else {
      validIds.add(id);
    }
  }
  const parts: string[] = [];
  if (ignoredIds.length) parts.push(`ignored invalid league ID(s): ${ignoredIds.join(', ')}`);
  if (ignoredTokens.length) parts.push(`ignored unknown league filter: ${ignoredTokens.join(', ')}`);
  return {
    ok: true,
    filterIds: validIds,
    ignoredIds,
    warning: parts.length ? `Sanitized league filter (${parts.join('; ')}) — showing unfiltered API-Football fixtures.` : ''
  };
}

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
      return jsonRes(req, {
        ok: false,
        error: 'SERVER_ENV_MISSING',
        hint: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in Edge Function runtime.'
      }, 500);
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
      const authRes = await withTimeout(
        () => callerClient.auth.getUser(),
        5_000,
        'AUTH_GET_USER_TIMEOUT'
      );
      if (authRes?.error || !authRes?.data?.user) {
        return jsonRes(req, { ok: false, error: 'UNAUTHORIZED_INVALID_SESSION' }, 401);
      }
      caller = authRes.data.user;
    } catch (authErr) {
      const authMsg = redactSecret(String((authErr as Error)?.message || authErr), '');
      return jsonRes(req, {
        ok: false,
        error: 'AUTH_SERVICE_TIMEOUT',
        detail: authMsg,
        hint: 'Temporary auth lookup timeout. Retry shortly.'
      }, 503);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    let isPro = (caller.email || '').toLowerCase() === BOOTSTRAP_PRO_EMAIL && Boolean(caller.email_confirmed_at);
    if (!isPro) {
      try {
        const roleRes = await withTimeout(
          () => admin.from('user_roles').select('admin_tier, disabled').eq('user_id', caller.id).maybeSingle(),
          4_000,
          'ROLE_LOOKUP_TIMEOUT'
        );
        const rr = roleRes?.data;
        isPro = Boolean(rr) && !rr.disabled && rr.admin_tier === 'pro';
      } catch (roleErr) {
        console.warn('[sportsbook-proxy] role lookup failed:', redactSecret(String((roleErr as Error)?.message || roleErr), ''));
        isPro = false;
      }
    }

    // Merge GET query params & POST JSON body cleanly (never crash on invalid URL/JSON)
    let urlObj: URL;
    try {
      urlObj = new URL(req.url);
    } catch (_) {
      urlObj = new URL('https://gmwpcktgbmimtkhkllka.supabase.co/functions/v1/sportsbook-proxy');
    }
    let body: Record<string, any> = {};
    if (req.method === 'POST') {
      try {
        const rawTxt = await withTimeout(() => req.text(), 4_000, 'BODY_READ_TIMEOUT');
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

    // Strictly read API-Football secret from Supabase Secrets ONLY (never DB, never body)
    const { key: afKey, source: afKeySource } = getApiFootballKey();
    const keyConfigured = Boolean(afKey);

    // Read non-secret settings row cleanly with timeout + safe fallback (never crashes into 502)
    let settingsRow: Record<string, any> | null = null;
    try {
      const sAttempt = await withTimeout(
        () => admin
          .from('sportsbook_settings')
          .select('enabled, visible_to_users, maintenance_mode, provider_mode, provider_primary, disabled_leagues, allowed_league_ids, active_regions')
          .eq('id', 'default')
          .maybeSingle(),
        4_000,
        'SETTINGS_READ_TIMEOUT'
      );
      if (!sAttempt?.error && sAttempt?.data) {
        settingsRow = sAttempt.data;
      } else {
        const fb = await withTimeout(
          () => admin
            .from('sportsbook_settings')
            .select('enabled, visible_to_users, maintenance_mode, provider_mode, provider_primary, disabled_leagues')
            .eq('id', 'default')
            .maybeSingle(),
          3_000,
          'SETTINGS_FB_TIMEOUT'
        );
        settingsRow = fb?.data || null;
      }
    } catch (cfgDbErr) {
      console.warn('[sportsbook-proxy] settings lookup skipped:', redactSecret(String((cfgDbErr as Error)?.message || cfgDbErr), afKey));
      settingsRow = null;
    }
    const effCfg = getEffectiveFilterConfig(settingsRow);

    const logReq = (ep: string, lg: string, code: number, ms: number, hit: boolean, liveCnt: number | null, err: string | null) => {
      try {
        void withTimeout(
          () => admin.from('sportsbook_provider_logs').insert({
            provider: 'api_football',
            endpoint_action: ep,
            league_slug: lg || 'system',
            status_code: code,
            latency_ms: ms,
            cache_hit: hit,
            live_match_count: liveCnt,
            error_msg: err ? redactSecret(err, afKey).slice(0, 290) : null
          }),
          1_500,
          'LOG_INSERT_TIMEOUT'
        ).catch(() => {});
      } catch (_) {}
    };

  // Non-Pro users are only allowed when Sportsbook is explicitly enabled & visible to users
  const adminOnlyActions = new Set([
    'save-provider-config', 'save-keys', 'check-key', 'status', 'test-api-football',
    'list-odds-preview', 'quota', 'check-quota', 'usage', 'test-connection', 'ping'
  ]);
  if (adminOnlyActions.has(rawAction) && !isPro) {
    return jsonRes(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
  }
  const nonProAllowed = Boolean(settingsRow?.enabled && settingsRow?.visible_to_users && !settingsRow?.maintenance_mode);
  if (!isPro && !nonProAllowed) {
    return jsonRes(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
  }

  const CONFIG_ACTIONS = new Set([
    'config', 'check-config', 'get-config', 'proxy-config', 'endpoints',
    'list-endpoints', 'get-provider-status', 'provider-status', 'info'
  ]);
  const HEALTH_ACTIONS = new Set([
    'health', 'status', 'quota', 'check-quota', 'usage', 'check-key',
    'test-api-football', 'test-connection', 'ping'
  ]);

  // --- ACTION: config / check_config / endpoints / get-provider-status (Non-secret metadata & endpoint URLs) ---
  if (CONFIG_ACTIONS.has(rawAction)) {
    return jsonRes(req, {
      ok: true,
      proxy_version: PROXY_VERSION,
      provider: 'api_football',
      provider_type: 'api_football',
      provider_mode: effCfg.providerMode,
      base_url: API_FOOTBALL_BASE,
      sports_base_url: API_FOOTBALL_BASE,
      live_base_url: API_FOOTBALL_BASE,
      endpoints: API_FOOTBALL_ENDPOINTS,
      key_configured: keyConfigured,
      key_source: afKeySource,
      sports_key_configured: keyConfigured,
      sports_key_set: keyConfigured,
      live_key_configured: keyConfigured,
      live_key_set: keyConfigured,
      api_football_ready: keyConfigured,
      key_storage: 'supabase_edge_secrets_only',
      regions_catalog: REGIONS_CATALOG,
      active_regions: effCfg.activeRegions,
      allowed_league_ids: effCfg.allowedLeagueIds,
      coverage_note: 'Smaller leagues may return fixtures/scores without live odds depending on API-Football coverage.',
      cache_ttl_seconds: {
        health: Math.round(CACHE_TTL.health / 1000),
        leagues: Math.round(CACHE_TTL.leagues / 1000),
        fixtures: Math.round(CACHE_TTL.fixtures / 1000),
        live: Math.round(CACHE_TTL.live / 1000),
        odds: Math.round(CACHE_TTL.odds / 1000),
        live_odds: Math.round(CACHE_TTL.liveOdds / 1000)
      }
    }, 200, 15);
  }

  // --- ACTION: save-provider-config / save-keys (metadata only — NEVER stores API keys in DB) ---
  if (rawAction === 'save-provider-config' || rawAction === 'save-keys') {
    const pMode = body?.provider_mode === 'demo' ? 'demo' : 'live';
    const nextRegions = body?.active_regions !== undefined ? parseRegionList(body.active_regions) : null;
    const nextLeagueIds = body?.allowed_league_ids !== undefined ? parseLeagueIdList(body.allowed_league_ids) : null;

    const patch: Record<string, unknown> = {
      provider_mode: pMode,
      provider_primary: 'api_football'
    };
    if (nextRegions && nextRegions.length) patch.active_regions = nextRegions;
    if (nextLeagueIds) patch.allowed_league_ids = nextLeagueIds;

    let upErr: any = null;
    try {
      const upRes = await withTimeout(
        () => admin.from('sportsbook_settings').update(patch).eq('id', 'default'),
        5_000,
        'SETTINGS_UPDATE_TIMEOUT'
      );
      upErr = upRes?.error || null;
      if (upErr && /allowed_league_ids|active_regions/i.test(upErr.message || '')) {
        const retry = await withTimeout(
          () => admin.from('sportsbook_settings').update({ provider_mode: pMode, provider_primary: 'api_football' }).eq('id', 'default'),
          4_000,
          'SETTINGS_UPDATE_FB_TIMEOUT'
        );
        upErr = retry?.error || null;
      }
    } catch (saveErr) {
      return jsonRes(req, {
        ok: false,
        error: redactSecret(String((saveErr as Error)?.message || saveErr), afKey)
      }, 200);
    }
    if (upErr) return jsonRes(req, { ok: false, error: redactSecret(upErr.message || 'UPDATE_FAILED', afKey) }, 400);
    memCache.clear();
    return jsonRes(req, {
      ok: true,
      saved: true,
      provider_type: 'api_football',
      provider_mode: pMode,
      sports_base_url: API_FOOTBALL_BASE,
      live_base_url: API_FOOTBALL_BASE,
      endpoints: API_FOOTBALL_ENDPOINTS,
      key_configured: keyConfigured,
      key_source: afKeySource,
      sports_key_configured: keyConfigured,
      sports_key_set: keyConfigured,
      live_key_configured: keyConfigured,
      live_key_set: keyConfigured,
      api_football_ready: keyConfigured,
      warnings: Object.keys(body || {}).some((k) => /key|token|secret/i.test(k))
        ? ['Browser-submitted keys are ignored by policy. Manage API_FOOTBALL_KEY (or APIFOOTBALL_KEY / APISPORTS_KEY) strictly in Supabase Edge Function Secrets.']
        : []
    }, 200);
  }

  // --- ACTION: health / quota / check_quota / usage / status / check-key / test-api-football ---
  if (HEALTH_ACTIONS.has(rawAction)) {
    const ck = 'af:health:status';
    let afStatus: any = !forceFresh ? getCache(ck) : null;
    let cached = Boolean(afStatus);
    let latencyMs = 0;

    if (!afStatus && keyConfigured) {
      const r = await fetchApiFootball('/status', afKey, 9_000);
      latencyMs = r.latencyMs;
      const resp = r.json?.response || {};
      afStatus = {
        ok: r.ok,
        http_status: r.status,
        latency_ms: r.latencyMs,
        account: resp?.account ? { firstname: resp.account.firstname, email: resp.account.email ? 'configured' : null } : null,
        subscription: resp?.subscription || null,
        requests: resp?.requests || null,
        error: r.error || null
      };
      if (r.ok) setCache(ck, afStatus, CACHE_TTL.health);
      logReq('health', 'system', r.status, r.latencyMs, false, null, r.error || null);
    }

    return jsonRes(req, {
      ok: keyConfigured ? Boolean(afStatus?.ok) : true,
      proxy_version: PROXY_VERSION,
      server_time: new Date().toISOString(),
      provider_primary: 'api_football',
      provider_mode: effCfg.providerMode,
      api_football_base: API_FOOTBALL_BASE,
      endpoints: API_FOOTBALL_ENDPOINTS,
      key_configured: keyConfigured,
      key_source: afKeySource,
      optional_keys_configured: { api_football: keyConfigured },
      allowed_leagues_count: effCfg.allowedLeagueIds.length,
      active_regions: effCfg.activeRegions,
      cache_entries: memCache.size,
      cached,
      status: keyConfigured ? (afStatus?.ok ? 'READY' : 'KEY_ERROR') : 'KEY_NOT_CONFIGURED',
      http_status: 200,
      upstream_http_status: afStatus?.http_status ?? null,
      latency_ms: afStatus?.latency_ms ?? latencyMs,
      subscription: afStatus?.subscription ?? null,
      requests: afStatus?.requests ?? null,
      error: keyConfigured ? (afStatus?.error || null) : 'API_FOOTBALL_KEY_NOT_CONFIGURED',
      hint: keyConfigured ? null : 'Set APIFOOTBALL_KEY (or API_FOOTBALL_KEY / APISPORTS_KEY) in Supabase Edge Function Secrets.'
    }, 200, 15);
  }

  // All data endpoints require APIFOOTBALL_KEY / API_FOOTBALL_KEY / APISPORTS_KEY in Supabase Secrets
  if (!keyConfigured) {
    return jsonRes(req, {
      ok: false,
      provider: 'api_football',
      error: 'API_FOOTBALL_KEY_NOT_CONFIGURED',
      hint: 'Set APIFOOTBALL_KEY (or API_FOOTBALL_KEY / APISPORTS_KEY) in Supabase Edge Function Secrets. Never enter keys in browser code.'
    }, 200);
  }

  // --- ACTION: leagues / list-leagues (Validated catalog from /leagues) ---
  if (rawAction === 'leagues' || rawAction === 'list-leagues') {
    const cat = await loadValidatedLeaguesCatalog(afKey, forceFresh);
    logReq('leagues', 'all', cat.status, cat.latencyMs, cat.cached, null, cat.error || null);
    if (!cat.ok) {
      return jsonRes(req, { ok: false, provider: 'api_football', error: cat.error, status: cat.status }, 200);
    }

    const filterRegion = param('region').toLowerCase();
    const filterIds = parseLeagueIdList(body?.leagueIds ?? body?.league_ids ?? urlObj.searchParams.get('leagueIds') ?? urlObj.searchParams.get('league_ids'));
    const filterSearch = param('search').toLowerCase();
    const currentOnly = param('current') === 'true';

    let list = cat.leagues;
    if (filterRegion && filterRegion !== 'all') {
      const rSet = new Set(parseRegionList(filterRegion));
      list = list.filter((l) => rSet.has(l.region));
    }
    if (filterIds.length) {
      const idSet = new Set(filterIds);
      list = list.filter((l) => idSet.has(l.id));
    }
    if (filterSearch) {
      list = list.filter((l) => `${l.name} ${l.country} ${l.id} ${l.slug} ${l.region}`.toLowerCase().includes(filterSearch));
    }
    if (currentOnly) {
      list = list.filter((l) => l.season !== null);
    }

    // Prioritize configured allowed_league_ids & odds-covered leagues
    const allowedSet = new Set(effCfg.allowedLeagueIds);
    list = [...list].sort((a, b) => {
      const pa = allowedSet.has(a.id) ? 0 : 1;
      const pb = allowedSet.has(b.id) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (a.coverage_odds !== b.coverage_odds) return a.coverage_odds ? -1 : 1;
      return a.country.localeCompare(b.country) || a.name.localeCompare(b.name);
    });

    const capped = list.slice(0, 600);
    return jsonRes(req, {
      ok: true,
      provider: 'api_football',
      cached: cat.cached,
      total: list.length,
      returned: capped.length,
      with_odds_coverage: list.filter((l) => l.coverage_odds).length,
      regions_catalog: REGIONS_CATALOG,
      active_regions: effCfg.activeRegions,
      allowed_league_ids: effCfg.allowedLeagueIds,
      coverage_note: 'Smaller leagues may have fixtures/scores without live odds depending on API-Football coverage.',
      leagues: capped
    }, 200, 120);
  }

  // --- ACTION: odds (Pre-match /odds?fixture={fixtureId}) ---
  if (rawAction === 'odds') {
    const fixtureId = param('fixtureId') || param('fixture') || param('eventId');
    if (!/^\d+$/.test(fixtureId)) {
      return jsonRes(req, { ok: false, error: 'INVALID_FIXTURE_ID', hint: 'Pass a numeric API-Football fixture ID.' }, 400);
    }
    const r = await fetchPreMatchOddsCached(afKey, fixtureId, forceFresh);
    logReq('odds', fixtureId, r.status, r.latencyMs, r.cached, null, r.error || null);
    if (!r.ok) return jsonRes(req, { ok: false, provider: 'api_football', fixture_id: fixtureId, error: r.error, status: r.status }, 200);
    return jsonRes(req, {
      ok: true,
      provider: 'api_football',
      fixture_id: fixtureId,
      cached: r.cached,
      has_odds: Boolean(r.odds),
      odds: r.odds,
      coverage_note: r.odds ? null : 'No pre-match odds available from API-Football for this fixture (coverage varies for smaller leagues).'
    }, 200, 30);
  }

  // --- ACTION: live-odds (/odds/live or /odds/live?fixture={fixtureId}) ---
  if (rawAction === 'live-odds' || rawAction === 'odds-live') {
    const fixtureId = param('fixtureId') || param('fixture') || param('eventId');
    if (fixtureId && !/^\d+$/.test(fixtureId)) {
      return jsonRes(req, { ok: false, error: 'INVALID_FIXTURE_ID' }, 400);
    }
    const r = await fetchLiveOddsCached(afKey, fixtureId, forceFresh);
    logReq('live-odds', fixtureId || 'all', r.status, r.latencyMs, r.cached, r.items.length, r.error || null);
    if (!r.ok) return jsonRes(req, { ok: false, provider: 'api_football', error: r.error, status: r.status }, 200);
    return jsonRes(req, {
      ok: true,
      provider: 'api_football',
      cached: r.cached,
      fixture_id: fixtureId || null,
      total: r.items.length,
      items: r.items.slice(0, 150),
      coverage_note: r.items.length
        ? 'Smaller leagues may have fixtures/scores without live odds depending on API-Football coverage.'
        : 'No active live odds returned by API-Football right now.'
    }, 200, 10);
  }

  // --- ACTION: fixtures / live / scoreboard / list-odds-preview ---
  if (rawAction === 'fixtures' || rawAction === 'live' || rawAction === 'scoreboard' || rawAction === 'list-odds-preview') {
    const isLiveOnly = rawAction === 'live' || param('live').toLowerCase() === 'all';
    const includeAll = isLiveOnly || param('all').toLowerCase() === 'true' || param('includeAll').toLowerCase() === 'true';
    const includeLive = isLiveOnly || includeAll || param('includeLive').toLowerCase() === 'true';

    // Load validated leagues catalog (non-fatal fallback in live mode so live scores always work)
    const cat = await loadValidatedLeaguesCatalog(afKey, false);
    if (!cat.ok && !isLiveOnly) {
      logReq(rawAction, 'leagues-validate', cat.status, cat.latencyMs, false, null, cat.error);
      return jsonRes(req, { ok: false, provider: 'api_football', error: cat.error, status: cat.status }, 200);
    }

    const reqLeague = param('league');
    const reqLeagueIds = parseLeagueIdList(body?.leagueIds ?? body?.league_ids ?? urlObj.searchParams.get('leagueIds') ?? urlObj.searchParams.get('league_ids'));
    const reqRegion = param('region').toLowerCase();
    const warnings: string[] = [];
    let fallbackUsed = false;

    const validation = validateLeagueSelection(reqLeague, reqLeagueIds, cat.byId);
    if (validation.warning) {
      fallbackUsed = true;
      warnings.push(validation.warning);
    }

    const dateIso = toIsoDate(param('date'));
    const fxPath = isLiveOnly ? '/fixtures?live=all' : `/fixtures?date=${encodeURIComponent(dateIso)}`;
    const fxCk = isLiveOnly ? 'af:fixtures:live' : `af:fixtures:date:${dateIso}`;
    const fxTtl = isLiveOnly ? CACHE_TTL.live : CACHE_TTL.fixtures;

    let rawFixtures: any[] = !forceFresh ? (getCache<any[]>(fxCk) || []) : [];
    let fxCached = rawFixtures.length > 0;
    let fxLatency = 1;
    let fxStatus = 200;

    if (!fxCached) {
      const fxRes = await fetchApiFootball(fxPath, afKey, 14_000);
      fxLatency = fxRes.latencyMs;
      fxStatus = fxRes.status;
      if (!fxRes.ok) {
        logReq(rawAction, isLiveOnly ? 'live' : dateIso, fxRes.status, fxRes.latencyMs, false, null, fxRes.error);
        return jsonRes(req, { ok: false, provider: 'api_football', error: fxRes.error, status: fxRes.status }, 200);
      }
      rawFixtures = Array.isArray(fxRes.json?.response) ? fxRes.json.response : [];
      setCache(fxCk, rawFixtures, fxTtl);
    }

    // Flashscore-style: merge ALL active live matches from /fixtures?live=all into the board
    if (!isLiveOnly && includeLive) {
      const liveCk = 'af:fixtures:live';
      let liveRaw: any[] = !forceFresh ? (getCache<any[]>(liveCk) || []) : [];
      if (!liveRaw.length) {
        const lr = await fetchApiFootball('/fixtures?live=all', afKey, 12_000);
        if (lr.ok && Array.isArray(lr.json?.response)) {
          liveRaw = lr.json.response;
          setCache(liveCk, liveRaw, CACHE_TTL.live);
        }
      }
      if (liveRaw.length) {
        const byId = new Map<number, any>();
        for (const fx of rawFixtures) byId.set(Number(fx?.fixture?.id || 0), fx);
        for (const lfx of liveRaw) byId.set(Number(lfx?.fixture?.id || 0), lfx);
        rawFixtures = [...byId.values()];
      }
    }

    // Best-effort merge of live odds (never fails fixtures/scores response if live odds unavailable)
    const liveOddsRes = await fetchLiveOddsCached(afKey, '', false);
    const liveOddsById = liveOddsRes.ok ? liveOddsRes.byFixtureId : new Map<string, any>();
    if (!liveOddsRes.ok) {
      warnings.push('Live scores loaded; live odds feed temporarily unavailable.');
    }

    // Determine region & league filters
    const activeRegionSet = reqRegion && reqRegion !== 'all'
      ? new Set(parseRegionList(reqRegion))
      : new Set(effCfg.activeRegions);
    const allowedSet = new Set(effCfg.allowedLeagueIds);
    const hasExplicitLeagueFilter = validation.filterIds.size > 0;

    const filtered = rawFixtures.filter((fx: any) => {
      const lgId = Number(fx?.league?.id || 0);
      const slug = (cat.byId.get(lgId)?.slug || ID_TO_SLUG.get(lgId) || `af.${lgId}`).toLowerCase();
      if (effCfg.disabledLeagues.has(slug) || effCfg.disabledLeagues.has(String(lgId))) return false;
      if (hasExplicitLeagueFilter) return validation.filterIds.has(lgId);
      // In Flashscore-style live/all mode, show ALL fixtures available in the API key
      // (unless caller explicitly narrowed by a specific region).
      if (reqRegion && reqRegion !== 'all') {
        const country = String(fx?.league?.country || cat.byId.get(lgId)?.country || 'World');
        const name = String(fx?.league?.name || cat.byId.get(lgId)?.name || '');
        const region = cat.byId.get(lgId)?.region || detectRegion(country, name);
        return activeRegionSet.has(region);
      }
      if (includeAll || isLiveOnly) return true;
      const country = String(fx?.league?.country || cat.byId.get(lgId)?.country || 'World');
      const name = String(fx?.league?.name || cat.byId.get(lgId)?.name || '');
      const region = cat.byId.get(lgId)?.region || detectRegion(country, name);
      return allowedSet.has(lgId) || activeRegionSet.has(region);
    });

    // Prioritize live matches -> live odds available -> configured allowed leagues -> kickoff time
    const events = filtered
      .map((fx: any) => mapFixtureToEvent(fx, cat.byId, liveOddsById))
      .sort((a: any, b: any) => {
        const la = a.status.type.state === 'in' ? 0 : (a.status.type.state === 'pre' ? 1 : 2);
        const lb = b.status.type.state === 'in' ? 0 : (b.status.type.state === 'pre' ? 1 : 2);
        if (la !== lb) return la - lb;
        const oa = a._hasLiveOdds ? 0 : (a.competitions[0]?.odds?.length ? 1 : 2);
        const ob = b._hasLiveOdds ? 0 : (b.competitions[0]?.odds?.length ? 1 : 2);
        if (oa !== ob) return oa - ob;
        const pa = allowedSet.has(a._leagueId) ? 0 : 1;
        const pb = allowedSet.has(b._leagueId) ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return String(a._leagueCountry).localeCompare(String(b._leagueCountry))
          || String(a._leagueName).localeCompare(String(b._leagueName))
          || String(a.date).localeCompare(String(b.date));
      });

    const cappedEvents = events.slice(0, isLiveOnly || includeAll ? 400 : 250);
    const liveCount = cappedEvents.filter((e: any) => e.status.type.state === 'in').length;
    const withOddsCount = cappedEvents.filter((e: any) => e.competitions[0]?.odds?.length).length;
    const liveWithOddsCount = cappedEvents.filter((e: any) => e._hasLiveOdds).length;
    const scoreOnlyLiveCount = Math.max(0, liveCount - liveWithOddsCount);
    logReq(rawAction, isLiveOnly ? 'live' : dateIso, fxStatus, fxLatency, fxCached, liveCount, null);

    if (rawAction === 'list-odds-preview') {
      const items = liveOddsRes.items.slice(0, 120).map((lo: any) => {
        const matchEv = cappedEvents.find((e: any) => e.id === lo.fixture_id);
        const comp = matchEv?.competitions?.[0];
        return {
          fixture_id: lo.fixture_id,
          home: comp?.competitors?.[0]?.team?.displayName || `Fixture #${lo.fixture_id}`,
          away: comp?.competitors?.[1]?.team?.displayName || '',
          league: matchEv?._leagueName || 'Live Match',
          country: matchEv?._leagueCountry || '',
          flag: matchEv?._leagueFlag || '🌍',
          is_live: !lo.finished,
          bookmaker: 'API-Football Live',
          market_count: lo.market_count,
          home_odd: lo.home_odd,
          draw_odd: lo.draw_odd,
          away_odd: lo.away_odd,
          ou_line: lo.ou_line,
          over_odd: lo.over_odd,
          under_odd: lo.under_odd,
          btts_yes: lo.btts_yes
        };
      });
      return jsonRes(req, {
        ok: true,
        provider: 'api_football',
        total_fixtures_cached: rawFixtures.length,
        live_odds_count: items.length,
        prematch_odds_count: 0,
        total_with_odds: items.length,
        coverage_note: 'Smaller leagues show live scores even when live odds are unavailable from API-Football.',
        items
      }, 200, 10);
    }

    return jsonRes(req, {
      ok: true,
      proxy_version: PROXY_VERSION,
      provider: 'api_football',
      bulk: true,
      cached: fxCached,
      live_only: isLiveOnly,
      fallback_used: fallbackUsed,
      warnings,
      date: isLiveOnly ? null : dateIso,
      fetched_at: new Date().toISOString(),
      coverage_note: 'All active fixtures shown (Flashscore-style). Smaller leagues may show live scores without live odds depending on API-Football coverage.',
      data: {
        events: cappedEvents,
        _provider: 'api_football',
        _total_available: rawFixtures.length,
        _filtered_count: events.length,
        _live_count: liveCount,
        _live_with_odds_count: liveWithOddsCount,
        _live_score_only_count: scoreOnlyLiveCount,
        _with_odds_count: withOddsCount
      },
      fixtures: cappedEvents
    }, 200, isLiveOnly ? 10 : 25);
  }

  // --- ACTION: summary (Fixture detail + stats + events + lineups + odds) ---
  if (rawAction === 'summary') {
    const fixtureId = param('eventId') || param('fixtureId') || param('fixture');
    if (!/^\d+$/.test(fixtureId)) {
      return jsonRes(req, { ok: false, error: 'INVALID_FIXTURE_ID' }, 400);
    }
    const ck = `af:summary:${fixtureId}`;
    if (!forceFresh) {
      const hit = getCache<any>(ck);
      if (hit) return jsonRes(req, { ok: true, provider: 'api_football', cached: true, data: hit }, 200, 10);
    }
    const [fxRes, liveOddsRes, preOddsRes, cat] = await Promise.all([
      fetchApiFootball(`/fixtures?id=${encodeURIComponent(fixtureId)}`, afKey, 12_000),
      fetchLiveOddsCached(afKey, fixtureId, false),
      fetchPreMatchOddsCached(afKey, fixtureId, false),
      loadValidatedLeaguesCatalog(afKey, false)
    ]);
    if (!fxRes.ok) return jsonRes(req, { ok: false, provider: 'api_football', error: fxRes.error, status: fxRes.status }, 200);
    const fx = Array.isArray(fxRes.json?.response) ? fxRes.json.response[0] : null;
    if (!fx) return jsonRes(req, { ok: false, provider: 'api_football', error: 'FIXTURE_NOT_FOUND' }, 200);

    const mapped = mapFixtureToEvent(fx, cat.byId, liveOddsRes.byFixtureId);
    const oddsList: any[] = [];
    if (liveOddsRes.byFixtureId.get(fixtureId)?.provider_entry) oddsList.push(liveOddsRes.byFixtureId.get(fixtureId).provider_entry);
    if (preOddsRes.odds) oddsList.push(preOddsRes.odds);
    if (oddsList.length) mapped.competitions[0].odds = [oddsList[0]];

    const rawStats = Array.isArray(fx.statistics) ? fx.statistics : [];
    const teamsBox = rawStats.map((ts: any) => ({
      team: { id: String(ts?.team?.id || ''), displayName: String(ts?.team?.name || '') },
      statistics: (Array.isArray(ts?.statistics) ? ts.statistics : []).map((st: any) => ({
        name: String(st?.type || ''),
        displayValue: st?.value === null || st?.value === undefined ? '' : String(st.value)
      }))
    }));
    const keyEvents = (Array.isArray(fx.events) ? fx.events : []).map((ev: any) => ({
      clock: { displayValue: `${ev?.time?.elapsed ?? ''}${ev?.time?.extra ? `+${ev.time.extra}` : ''}'` },
      type: { text: String(ev?.detail || ev?.type || '') },
      team: { id: String(ev?.team?.id || ''), displayName: String(ev?.team?.name || '') },
      text: `${ev?.player?.name || ''} ${ev?.detail || ev?.type || ''}`.trim()
    }));
    const rosters = (Array.isArray(fx.lineups) ? fx.lineups : []).map((lu: any) => ({
      team: { id: String(lu?.team?.id || ''), displayName: String(lu?.team?.name || '') },
      formation: String(lu?.formation || ''),
      roster: (Array.isArray(lu?.startXI) ? lu.startXI : []).map((p: any) => ({
        starter: true,
        jersey: String(p?.player?.number ?? ''),
        athlete: { displayName: String(p?.player?.name || '') },
        position: { abbreviation: String(p?.player?.pos || '') }
      }))
    }));

    const out = {
      header: { competitions: mapped.competitions },
      odds: oddsList,
      boxscore: { teams: teamsBox },
      keyEvents,
      rosters,
      _provider: 'api_football',
      _coverage_note: oddsList.length ? null : 'No live or pre-match odds available for this fixture.'
    };
    const ttl = mapped.status.type.state === 'post' ? CACHE_TTL.summaryDone : CACHE_TTL.summaryLive;
    setCache(ck, out, ttl);
    return jsonRes(req, { ok: true, provider: 'api_football', cached: false, data: out }, 200, 10);
  }

  // --- ACTION: standings ---
  if (rawAction === 'standings') {
    const cat = await loadValidatedLeaguesCatalog(afKey, false);
    const val = validateLeagueSelection(param('league'), parseLeagueIdList(param('leagueId')), cat.byId);
    if (!val.filterIds.size) {
      return jsonRes(req, {
        ok: true,
        provider: 'api_football',
        cached: false,
        warnings: val.warning ? [val.warning] : ['No valid league ID provided for standings.'],
        data: { response: [] }
      }, 200, 60);
    }
    const leagueId = [...val.filterIds][0];
    const season = Number(param('season')) || cat.byId.get(leagueId)?.season || new Date().getUTCFullYear();
    const ck = `af:standings:${leagueId}:${season}`;
    if (!forceFresh) {
      const hit = getCache<any>(ck);
      if (hit) return jsonRes(req, { ok: true, provider: 'api_football', cached: true, data: hit }, 200, 120);
    }
    const res = await fetchApiFootball(`/standings?league=${leagueId}&season=${season}`, afKey, 12_000);
    if (!res.ok) return jsonRes(req, { ok: false, provider: 'api_football', error: res.error, status: res.status }, 200);
    setCache(ck, res.json, CACHE_TTL.standings);
    return jsonRes(req, { ok: true, provider: 'api_football', cached: false, data: res.json }, 200, 120);
  }

    return jsonRes(req, {
      ok: false,
      proxy_version: PROXY_VERSION,
      error: `INVALID_ACTION: "${rawAction}". Supported actions: config, check_config, endpoints, health, quota, check_quota, usage, leagues, fixtures, live, odds, live-odds, summary, standings.`
    }, 400);
  } catch (fatalErr) {
    const { key: afKeySafe } = getApiFootballKey();
    const detail = redactSecret(String((fatalErr as Error)?.message || fatalErr), afKeySafe);
    console.error('[sportsbook-proxy] unhandled safe catch:', detail);
    return jsonRes(req, {
      ok: false,
      proxy_version: PROXY_VERSION,
      error: 'INTERNAL_SAFE_ERROR',
      detail,
      hint: 'Check Supabase Edge Functions -> sportsbook-proxy -> Logs for details.'
    }, 200);
  }
});

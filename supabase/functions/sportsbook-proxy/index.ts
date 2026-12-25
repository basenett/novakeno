// NovaKeno Provider-Agnostic Sportsbook Backend Proxy (Supabase Edge Function)
// Supports:
//   - API-Football v3 (https://v3.football.api-sports.io) — bulk-cached for quota safety!
//   - Zero-key free ESPN public soccer feed (football fallback when provider_type = espn_public)
//   - The Odds API (https://api.the-odds-api.com) — server-side odds when configured
//   - football-data.org / Custom HTTPS endpoint adapter
//   - Stores API keys in `public.sportsbook_provider_secrets` (service_role ONLY)
//     and also respects Supabase Edge Function Secrets (API_FOOTBALL_KEY, THE_ODDS_API_KEY, FOOTBALL_DATA_KEY)
//   - NEVER returns raw API keys to the client.
//   - Strict Origin CORS allow-list, auth verification, Pro Admin role check, and in-memory caching.
//
// Deploy: supabase functions deploy sportsbook-proxy --no-verify-jwt

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_EXACT_ORIGINS = new Set([
  'https://novvabet.com',
  'https://www.novvabet.com'
]);

const BOOTSTRAP_ADMIN_EMAIL = 'rayanitawfiq@gmail.com';
const ESPN_SITE_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_STANDINGS_BASE = 'https://site.api.espn.com/apis/v2/sports/soccer';
const DEFAULT_API_FOOTBALL_BASE = 'https://v3.football.api-sports.io';

// NovaKeno league slug -> API-Football v3 league ID
const AF_LEAGUE_IDS: Record<string, number> = {
  'eng.1': 39,
  'esp.1': 140,
  'ita.1': 135,
  'ger.1': 78,
  'fra.1': 61,
  'eng.2': 40,
  'esp.2': 141,
  'ger.2': 79,
  'ita.2': 136,
  'fra.2': 62,
  'uefa.champions': 2,
  'uefa.europa': 3,
  'uefa.europa.conf': 848,
  'uefa.nations': 5,
  'eng.fa': 45,
  'eng.league_cup': 48,
  'esp.copa_del_rey': 143,
  'ger.dfb_pokal': 81,
  'ita.coppa_italia': 137,
  'fra.coupe_de_france': 66,
  'ksa.1': 307,
  'afc.champions': 17,
  'jpn.1': 98,
  'chn.1': 169,
  'tur.1': 203,
  'ned.1': 88,
  'por.1': 94,
  'sco.1': 179,
  'bel.1': 144,
  'gre.1': 197,
  'sui.1': 207,
  'aut.1': 218,
  'den.1': 119,
  'swe.1': 113,
  'nor.1': 103,
  'rus.1': 235,
  'usa.1': 253,
  'mex.1': 262,
  'bra.1': 71,
  'arg.1': 128,
  'conmebol.libertadores': 13,
  'concacaf.champions': 16
};

const AF_ID_TO_SLUG = new Map<number, string>(
  Object.entries(AF_LEAGUE_IDS).map(([slug, id]) => [id, slug])
);

const FLAGSHIP_SLUGS = new Set([
  'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1',
  'uefa.champions', 'uefa.europa', 'ksa.1'
]);

// Leagues whose season uses the single calendar year (e.g. 2025 instead of 2025/2026)
const CALENDAR_YEAR_LEAGUES = new Set([
  'usa.1', 'bra.1', 'arg.1', 'jpn.1', 'chn.1', 'swe.1', 'nor.1', 'conmebol.libertadores'
]);

const ALLOWED_LEAGUES = new Set(Object.keys(AF_LEAGUE_IDS));

const memCache = new Map<string, { data: unknown; expiresAt: number; createdAt: number }>();

function resolveCorsOrigin(req: Request): string {
  const origin = (req.headers.get('origin') || '').trim();
  if (!origin) return 'https://novvabet.com';
  if (ALLOWED_EXACT_ORIGINS.has(origin)) return origin;
  if (/^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  return 'https://novvabet.com';
}

function buildCorsHeaders(req: Request) {
  return {
    'Access-Control-Allow-Origin': resolveCorsOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function jsonResponse(req: Request, body: Record<string, unknown>, status = 200, cacheMaxAge = 5) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json',
      'Cache-Control': `private, max-age=${cacheMaxAge}`
    }
  });
}

function getCache(key: string, minAgeMs = 0) {
  const hit = memCache.get(key);
  if (!hit) return null;
  const now = Date.now();
  if (minAgeMs > 0 && now - hit.createdAt < minAgeMs) return hit.data;
  if (now > hit.expiresAt) {
    memCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCache(key: string, data: unknown, ttlMs: number) {
  if (memCache.size > 320) {
    const oldest = memCache.keys().next().value;
    if (oldest) memCache.delete(oldest);
  }
  const now = Date.now();
  memCache.set(key, { data, expiresAt: now + ttlMs, createdAt: now });
}

// Auto-prepends https:// for bare domains like "v3.football.api-sports.io" and blocks local/private hosts.
function safeHttpsUrl(raw: unknown): string {
  let trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(trimmed)) {
      trimmed = `https://${trimmed}`;
    } else {
      return '';
    }
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return '';
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return '';
    }
    return u.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function maskPresent(val: string | undefined | null): boolean {
  return Boolean(String(val || '').trim().length >= 8);
}

function last4(val: string | undefined | null): string {
  const s = String(val || '').trim();
  return s.length >= 8 ? `••••${s.slice(-4)}` : '';
}

function countLiveEvents(action: string, payload: unknown): number | null {
  if (action !== 'scoreboard' || !payload || typeof payload !== 'object') return null;
  const events = (payload as { events?: Array<{ status?: { type?: { state?: string } } }> }).events;
  if (!Array.isArray(events)) return null;
  let live = 0;
  for (const ev of events) {
    if (ev?.status?.type?.state === 'in') live++;
  }
  return live;
}

function toIsoDate(raw: unknown): string {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  return new Date().toISOString().slice(0, 10);
}

function currentSeasonForLeague(leagueSlug: string): number {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  if (CALENDAR_YEAR_LEAGUES.has(leagueSlug)) return y;
  return m >= 7 ? y : y - 1;
}

function extractAfErrors(json: Record<string, unknown> | null | undefined): string {
  const errs = json?.errors;
  if (!errs) return '';
  if (Array.isArray(errs)) return errs.filter(Boolean).map(String).join('; ');
  if (typeof errs === 'object') {
    return Object.entries(errs as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .filter((s) => !s.endsWith(': '))
      .join('; ');
  }
  return String(errs);
}

function buildAfHeaders(apiKey: string, baseUrl: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let host = 'v3.football.api-sports.io';
  try {
    host = new URL(baseUrl).hostname.toLowerCase();
  } catch (_) {}
  if (host.includes('rapidapi.com')) {
    headers['x-rapidapi-key'] = apiKey;
    headers['x-rapidapi-host'] = host;
  } else {
    headers['x-apisports-key'] = apiKey;
  }
  return headers;
}

async function fetchAfJson(
  baseUrl: string,
  pathWithQuery: string,
  apiKey: string,
  timeoutMs = 11000
): Promise<{ status: number; latencyMs: number; json: Record<string, unknown>; errorMsg: string }> {
  const url = `${baseUrl}${pathWithQuery}`;
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: buildAfHeaders(apiKey, baseUrl)
    });
    const latencyMs = Math.max(1, Date.now() - t0);
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const apiErr = extractAfErrors(json);
    if (!res.ok) {
      return {
        status: res.status,
        latencyMs,
        json,
        errorMsg: apiErr || `API_FOOTBALL_HTTP_${res.status}`
      };
    }
    return {
      status: res.status,
      latencyMs,
      json,
      errorMsg: apiErr
    };
  } catch (err) {
    return {
      status: 502,
      latencyMs: Math.max(1, Date.now() - t0),
      json: {},
      errorMsg: `API_FOOTBALL_FETCH_ERROR: ${String((err as Error)?.message || err)}`
    };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- API-Football v3 -> ESPN-compatible canonical shape ----------

interface AfOddsEntry {
  provider: { displayName: string; name: string };
  moneyline?: {
    home?: { close: { odds: string } };
    draw?: { close: { odds: string } };
    away?: { close: { odds: string } };
  };
  total?: {
    over?: { close: { line: string; odds: string } };
    under?: { close: { line: string; odds: string } };
  };
  pointSpread?: {
    home?: { close: { line: string; odds: string } };
    away?: { close: { line: string; odds: string } };
  };
}

function parseOddNum(raw: unknown): number | null {
  const n = Number(String(raw ?? '').trim());
  return Number.isFinite(n) && n > 1.0 && n < 200 ? Number(n.toFixed(2)) : null;
}

// Parse prematch /odds response items into Map<fixtureId, AfOddsEntry>
function buildPrematchOddsMap(responseArr: unknown): Map<string, AfOddsEntry> {
  const map = new Map<string, AfOddsEntry>();
  if (!Array.isArray(responseArr)) return map;
  const preferredBookIds = [8, 11, 4, 1, 6, 3, 2]; // Bet365, 1xBet, Pinnacle, 10Bet, Bwin, Betfair, Marathonbet
  for (const item of responseArr) {
    const fId = String((item as { fixture?: { id?: number } })?.fixture?.id || '');
    if (!fId) continue;
    const bookmakers = Array.isArray((item as { bookmakers?: unknown[] })?.bookmakers)
      ? (item as { bookmakers: Array<{ id?: number; name?: string; bets?: Array<{ id?: number; name?: string; values?: Array<{ value?: string; odd?: string }> }> }> }).bookmakers
      : [];
    if (!bookmakers.length) continue;

    let chosen = bookmakers[0];
    for (const pid of preferredBookIds) {
      const found = bookmakers.find((b) => Number(b.id) === pid);
      if (found) {
        chosen = found;
        break;
      }
    }
    const bets = Array.isArray(chosen?.bets) ? chosen.bets : [];
    const entry: AfOddsEntry = {
      provider: {
        displayName: `${chosen?.name || 'API-Football'}`,
        name: `${chosen?.name || 'API-Football'}`
      }
    };

    // Match Winner (1X2) — bet id 1
    const mw = bets.find((b) => Number(b.id) === 1 || /^match winner$/i.test(String(b.name || '')));
    if (mw?.values?.length) {
      const h = parseOddNum(mw.values.find((v) => /^home$/i.test(String(v.value || '')))?.odd);
      const d = parseOddNum(mw.values.find((v) => /^draw$/i.test(String(v.value || '')))?.odd);
      const a = parseOddNum(mw.values.find((v) => /^away$/i.test(String(v.value || '')))?.odd);
      if (h || d || a) {
        entry.moneyline = {
          ...(h ? { home: { close: { odds: String(h) } } } : {}),
          ...(d ? { draw: { close: { odds: String(d) } } } : {}),
          ...(a ? { away: { close: { odds: String(a) } } } : {})
        };
      }
    }

    // Goals Over/Under — bet id 5
    const ou = bets.find((b) => Number(b.id) === 5 || /^goals over\/under$/i.test(String(b.name || '')));
    if (ou?.values?.length) {
      const prefLines = ['2.5', '3.5', '1.5', '4.5'];
      let pickedLine = '';
      let overOdd: number | null = null;
      let underOdd: number | null = null;
      for (const ln of prefLines) {
        const oV = ou.values.find((v) => String(v.value || '').trim() === `Over ${ln}`);
        const uV = ou.values.find((v) => String(v.value || '').trim() === `Under ${ln}`);
        if (oV || uV) {
          pickedLine = ln;
          overOdd = parseOddNum(oV?.odd);
          underOdd = parseOddNum(uV?.odd);
          break;
        }
      }
      if (!pickedLine) {
        const firstOver = ou.values.find((v) => /^Over\s+\d+(?:\.\d+)?$/i.test(String(v.value || '')));
        if (firstOver) {
          const ln = String(firstOver.value).replace(/^Over\s+/i, '').trim();
          const uV = ou.values.find((v) => String(v.value || '').trim() === `Under ${ln}`);
          pickedLine = ln;
          overOdd = parseOddNum(firstOver.odd);
          underOdd = parseOddNum(uV?.odd);
        }
      }
      if (pickedLine && (overOdd || underOdd)) {
        entry.total = {
          ...(overOdd ? { over: { close: { line: pickedLine, odds: String(overOdd) } } } : {}),
          ...(underOdd ? { under: { close: { line: pickedLine, odds: String(underOdd) } } } : {})
        };
      }
    }

    if (entry.moneyline || entry.total) {
      map.set(fId, entry);
    }
  }
  return map;
}

// Parse /odds/live response items into Map<fixtureId, AfOddsEntry>
function buildLiveOddsMap(responseArr: unknown): Map<string, AfOddsEntry> {
  const map = new Map<string, AfOddsEntry>();
  if (!Array.isArray(responseArr)) return map;
  for (const item of responseArr) {
    const fId = String((item as { fixture?: { id?: number } })?.fixture?.id || '');
    if (!fId) continue;
    const status = (item as { status?: { blocked?: boolean; stopped?: boolean; finished?: boolean } })?.status;
    if (status?.blocked || status?.stopped || status?.finished) continue;
    const oddsArr = Array.isArray((item as { odds?: unknown[] })?.odds)
      ? (item as { odds: Array<{ id?: number; name?: string; values?: Array<{ value?: string; odd?: string; handicap?: string; suspended?: boolean; main?: boolean }> }> }).odds
      : [];
    if (!oddsArr.length) continue;

    const entry: AfOddsEntry = {
      provider: { displayName: 'API-Football Live', name: 'API-Football Live' }
    };

    // Fulltime Result / 1X2 (live id 59)
    const mw = oddsArr.find((o) => Number(o.id) === 59 || /fulltime result|match winner|1x2/i.test(String(o.name || '')));
    if (mw?.values?.length) {
      const activeVals = mw.values.filter((v) => !v.suspended);
      const h = parseOddNum(activeVals.find((v) => /^home$/i.test(String(v.value || '')))?.odd);
      const d = parseOddNum(activeVals.find((v) => /^draw$/i.test(String(v.value || '')))?.odd);
      const a = parseOddNum(activeVals.find((v) => /^away$/i.test(String(v.value || '')))?.odd);
      if (h || d || a) {
        entry.moneyline = {
          ...(h ? { home: { close: { odds: String(h) } } } : {}),
          ...(d ? { draw: { close: { odds: String(d) } } } : {}),
          ...(a ? { away: { close: { odds: String(a) } } } : {})
        };
      }
    }

    // Over/Under Line (live id 36 or 25)
    const ou = oddsArr.find((o) => Number(o.id) === 36 || Number(o.id) === 25 || /^over\/under line$|^match goals$/i.test(String(o.name || '')));
    if (ou?.values?.length) {
      const activeVals = ou.values.filter((v) => !v.suspended && v.handicap !== undefined && v.handicap !== null && String(v.handicap).trim() !== '');
      const mainOver = activeVals.find((v) => /^over$/i.test(String(v.value || '')) && v.main) || activeVals.find((v) => /^over$/i.test(String(v.value || '')));
      if (mainOver) {
        const ln = String(mainOver.handicap).trim();
        const mainUnder = activeVals.find((v) => /^under$/i.test(String(v.value || '')) && String(v.handicap).trim() === ln);
        const oOdd = parseOddNum(mainOver.odd);
        const uOdd = parseOddNum(mainUnder?.odd);
        if (oOdd || uOdd) {
          entry.total = {
            ...(oOdd ? { over: { close: { line: ln, odds: String(oOdd) } } } : {}),
            ...(uOdd ? { under: { close: { line: ln, odds: String(uOdd) } } } : {})
          };
        }
      }
    }

    if (entry.moneyline || entry.total) {
      map.set(fId, entry);
    }
  }
  return map;
}

function mapAfStatus(statusObj: { short?: string; long?: string; elapsed?: number | null; extra?: number | null } | undefined, fixtureDate: string) {
  const short = String(statusObj?.short || 'NS').toUpperCase();
  const elapsed = statusObj?.elapsed;
  const extra = statusObj?.extra;
  const isLive = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'SUSP', 'INT', 'LIVE'].includes(short);
  const isPost = ['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO'].includes(short);
  const state = isLive ? 'in' : (isPost ? 'post' : 'pre');
  let displayClock = '';
  let shortDetail = short;
  if (short === 'HT') {
    displayClock = 'HT';
    shortDetail = 'HT';
  } else if (isLive && Number.isFinite(Number(elapsed))) {
    displayClock = `${elapsed}${extra ? `+${extra}` : ''}'`;
    shortDetail = displayClock;
  } else if (isPost) {
    displayClock = '';
    shortDetail = short;
  } else if (fixtureDate) {
    const dt = new Date(fixtureDate);
    if (!Number.isNaN(dt.getTime())) {
      shortDetail = `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')} UTC`;
    }
  }
  return {
    displayClock,
    type: {
      state,
      completed: isPost,
      shortDetail,
      detail: statusObj?.long || shortDetail,
      description: statusObj?.long || shortDetail
    }
  };
}

function shortTeamLabel(name: string): string {
  const clean = String(name || '').trim();
  if (!clean) return 'T';
  if (clean.length <= 12) return clean;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const joined = `${words[0]} ${words[1]}`;
    return joined.length <= 14 ? joined : words[0].slice(0, 12);
  }
  return clean.slice(0, 12);
}

// deno-lint-ignore no-explicit-any
function mapAfFixtureToEspnEvent(fx: any, oddsEntry?: AfOddsEntry | null) {
  const fId = String(fx?.fixture?.id || '');
  const fDate = String(fx?.fixture?.date || '');
  const afLeagueId = Number(fx?.league?.id || 0);
  const mappedSlug = AF_ID_TO_SLUG.get(afLeagueId) || `af.${afLeagueId || 'other'}`;
  const status = mapAfStatus(fx?.fixture?.status, fDate);
  const hScore = fx?.goals?.home;
  const aScore = fx?.goals?.away;
  const homeTeam = fx?.teams?.home || {};
  const awayTeam = fx?.teams?.away || {};

  return {
    id: fId,
    date: fDate,
    _leagueSlug: mappedSlug,
    _leagueName: String(fx?.league?.name || mappedSlug),
    _leagueCountry: String(fx?.league?.country || ''),
    _leagueLogo: String(fx?.league?.logo || ''),
    _leagueFlag: '',
    _provider: 'api_football',
    status,
    competitions: [
      {
        id: fId,
        date: fDate,
        status,
        venue: { fullName: String(fx?.fixture?.venue?.name || '') },
        competitors: [
          {
            homeAway: 'home',
            score: hScore === null || hScore === undefined ? '' : String(hScore),
            team: {
              id: String(homeTeam.id || ''),
              displayName: String(homeTeam.name || 'Home'),
              name: String(homeTeam.name || 'Home'),
              shortDisplayName: shortTeamLabel(String(homeTeam.name || 'Home')),
              abbreviation: String(homeTeam.name || 'HOM').slice(0, 3).toUpperCase(),
              logo: String(homeTeam.logo || '')
            }
          },
          {
            homeAway: 'away',
            score: aScore === null || aScore === undefined ? '' : String(aScore),
            team: {
              id: String(awayTeam.id || ''),
              displayName: String(awayTeam.name || 'Away'),
              name: String(awayTeam.name || 'Away'),
              shortDisplayName: shortTeamLabel(String(awayTeam.name || 'Away')),
              abbreviation: String(awayTeam.name || 'AWY').slice(0, 3).toUpperCase(),
              logo: String(awayTeam.logo || '')
            }
          }
        ],
        odds: oddsEntry ? [oddsEntry] : []
      }
    ]
  };
}

const AF_STAT_KEY_MAP: Record<string, string> = {
  'Ball Possession': 'possessionPct',
  'Corner Kicks': 'wonCorners',
  'Total Shots': 'totalShots',
  'Shots on Goal': 'shotsOnTarget',
  'Blocked Shots': 'blockedShots',
  'Offsides': 'offsides',
  'Yellow Cards': 'yellowCards',
  'Red Cards': 'redCards',
  'Fouls': 'foulsCommitted',
  'Goalkeeper Saves': 'saves',
  'Total passes': 'totalPasses',
  'Passes accurate': 'accuratePasses'
};

// deno-lint-ignore no-explicit-any
function mapAfFixtureDetailToEspnSummary(fx: any, oddsEntry?: AfOddsEntry | null) {
  const fId = String(fx?.fixture?.id || '');
  const fDate = String(fx?.fixture?.date || '');
  const status = mapAfStatus(fx?.fixture?.status, fDate);
  const homeTeam = fx?.teams?.home || {};
  const awayTeam = fx?.teams?.away || {};
  const homeId = String(homeTeam.id || '');
  const awayId = String(awayTeam.id || '');
  const hScore = fx?.goals?.home;
  const aScore = fx?.goals?.away;

  // Boxscore statistics
  const statsArr = Array.isArray(fx?.statistics) ? fx.statistics : [];
  const boxscoreTeams = statsArr.map((entry: { team?: { id?: number; name?: string }; statistics?: Array<{ type?: string; value?: unknown }> }) => {
    const tId = String(entry?.team?.id || '');
    const mappedStats: Array<{ name: string; displayValue: string }> = [];
    for (const s of entry?.statistics || []) {
      const espnKey = AF_STAT_KEY_MAP[String(s?.type || '')];
      if (!espnKey || s?.value === null || s?.value === undefined) continue;
      mappedStats.push({
        name: espnKey,
        displayValue: String(s.value).replace('%', '').trim()
      });
    }
    return {
      team: { id: tId, displayName: String(entry?.team?.name || '') },
      homeAway: tId === homeId ? 'home' : 'away',
      statistics: mappedStats
    };
  });

  // Real events -> keyEvents & pitch-friendly commentary (NO invented corner events!)
  const rawEvents = Array.isArray(fx?.events) ? fx.events : [];
  const keyEvents = rawEvents.map((ev: {
    time?: { elapsed?: number; extra?: number | null };
    team?: { id?: number; name?: string };
    player?: { name?: string };
    assist?: { name?: string };
    type?: string;
    detail?: string;
  }) => {
    const el = ev?.time?.elapsed ?? 0;
    const ex = ev?.time?.extra;
    const clk = `${el}${ex ? `+${ex}` : ''}'`;
    const typeRaw = String(ev?.type || '');
    const detailRaw = String(ev?.detail || typeRaw);
    const isGoal = /^goal$/i.test(typeRaw);
    const isYellow = /yellow/i.test(detailRaw);
    const isRed = /red/i.test(detailRaw);
    const isPenalty = /penalty/i.test(detailRaw);
    const player = String(ev?.player?.name || '');
    const assist = String(ev?.assist?.name || '');
    const teamName = String(ev?.team?.name || '');
    const shortText = [detailRaw, player, assist ? `(ast: ${assist})` : ''].filter(Boolean).join(' • ');
    return {
      clock: { displayValue: clk },
      period: { number: el <= 45 ? 1 : 2 },
      type: { text: isGoal ? 'Goal' : detailRaw },
      scoringPlay: isGoal,
      team: { id: String(ev?.team?.id || ''), displayName: teamName },
      shortText,
      text: shortText,
      participants: player ? [{ athlete: { displayName: player } }] : []
    };
  });

  const commentary = rawEvents.map((ev: {
    time?: { elapsed?: number; extra?: number | null };
    team?: { name?: string };
    player?: { name?: string };
    assist?: { name?: string };
    type?: string;
    detail?: string;
  }) => {
    const el = ev?.time?.elapsed ?? 0;
    const ex = ev?.time?.extra;
    const clk = `${el}${ex ? `+${ex}` : ''}'`;
    const typeRaw = String(ev?.type || '');
    const detailRaw = String(ev?.detail || typeRaw);
    const tName = String(ev?.team?.name || '');
    const pName = String(ev?.player?.name || '');
    const aName = String(ev?.assist?.name || '');
    let text = `${detailRaw} (${tName})`;
    if (/^goal$/i.test(typeRaw)) text = `Goal! ${pName || tName} (${tName}) — ${detailRaw}${aName ? `, assist by ${aName}` : ''}.`;
    else if (/yellow card/i.test(detailRaw)) text = `Yellow card for ${pName || tName} (${tName}).`;
    else if (/red card/i.test(detailRaw)) text = `Red card for ${pName || tName} (${tName}).`;
    else if (/var/i.test(typeRaw) || /\bvar\b/i.test(detailRaw)) text = `VAR Review: ${detailRaw} (${tName}).`;
    else if (/subst/i.test(typeRaw)) text = `Substitution, ${tName}. ${pName}${aName ? ` replaces ${aName}` : ''}.`;
    return {
      time: { displayValue: clk },
      play: { period: { number: el <= 45 ? 1 : 2 } },
      text
    };
  });

  // Player stats lookup from `fx.players` (when returned by /fixtures?id=X)
  const playerStatMap = new Map<string, { goals: number; assists: number; shotsOnTarget: number; yellowCards: number; redCards: number }>();
  for (const tp of Array.isArray(fx?.players) ? fx.players : []) {
    for (const pl of Array.isArray(tp?.players) ? tp.players : []) {
      const pid = String(pl?.player?.id || '');
      const st = Array.isArray(pl?.statistics) ? pl.statistics[0] : null;
      if (!pid || !st) continue;
      playerStatMap.set(pid, {
        goals: Number(st?.goals?.total || 0) || 0,
        assists: Number(st?.goals?.assists || 0) || 0,
        shotsOnTarget: Number(st?.shots?.on || 0) || 0,
        yellowCards: Number(st?.cards?.yellow || 0) || 0,
        redCards: Number(st?.cards?.red || 0) || 0
      });
    }
  }

  // Lineups -> rosters
  const rawLineups = Array.isArray(fx?.lineups) ? fx.lineups : [];
  const rosters = rawLineups.map((lu: {
    team?: { id?: number; name?: string };
    formation?: string;
    startXI?: Array<{ player?: { id?: number; name?: string; number?: number; pos?: string } }>;
    substitutes?: Array<{ player?: { id?: number; name?: string; number?: number; pos?: string } }>;
  }) => {
    const tId = String(lu?.team?.id || '');
    const mapPlayer = (item: { player?: { id?: number; name?: string; number?: number; pos?: string } }, starter: boolean) => {
      const p = item?.player || {};
      const ps = playerStatMap.get(String(p.id || '')) || { goals: 0, assists: 0, shotsOnTarget: 0, yellowCards: 0, redCards: 0 };
      return {
        athlete: { displayName: String(p.name || 'Player') },
        position: { abbreviation: String(p.pos || '') },
        jersey: p.number !== undefined && p.number !== null ? String(p.number) : '',
        starter,
        stats: [
          { name: 'totalGoals', displayValue: String(ps.goals) },
          { name: 'goalAssists', displayValue: String(ps.assists) },
          { name: 'shotsOnTarget', displayValue: String(ps.shotsOnTarget) },
          { name: 'yellowCards', displayValue: String(ps.yellowCards) },
          { name: 'redCards', displayValue: String(ps.redCards) }
        ]
      };
    };
    return {
      team: { id: tId, displayName: String(lu?.team?.name || '') },
      homeAway: tId === homeId ? 'home' : 'away',
      formation: String(lu?.formation || ''),
      roster: [
        ...(Array.isArray(lu?.startXI) ? lu.startXI.map((x) => mapPlayer(x, true)) : []),
        ...(Array.isArray(lu?.substitutes) ? lu.substitutes.map((x) => mapPlayer(x, false)) : [])
      ]
    };
  });

  return {
    header: {
      competitions: [
        {
          id: fId,
          status,
          competitors: [
            {
              homeAway: 'home',
              score: hScore === null || hScore === undefined ? '' : String(hScore),
              team: {
                id: homeId,
                displayName: String(homeTeam.name || 'Home'),
                abbreviation: String(homeTeam.name || 'HOM').slice(0, 3).toUpperCase(),
                logo: String(homeTeam.logo || ''),
                logos: homeTeam.logo ? [{ href: String(homeTeam.logo) }] : []
              }
            },
            {
              homeAway: 'away',
              score: aScore === null || aScore === undefined ? '' : String(aScore),
              team: {
                id: awayId,
                displayName: String(awayTeam.name || 'Away'),
                abbreviation: String(awayTeam.name || 'AWY').slice(0, 3).toUpperCase(),
                logo: String(awayTeam.logo || ''),
                logos: awayTeam.logo ? [{ href: String(awayTeam.logo) }] : []
              }
            }
          ],
          odds: oddsEntry ? [oddsEntry] : []
        }
      ]
    },
    gameInfo: {
      venue: { fullName: String(fx?.fixture?.venue?.name || '') }
    },
    boxscore: { teams: boxscoreTeams },
    keyEvents,
    commentary,
    rosters,
    odds: oddsEntry ? [oddsEntry] : [],
    _provider: 'api_football'
  };
}

// deno-lint-ignore no-explicit-any
function mapAfStandingsToEspn(respObj: any) {
  const leagueNode = respObj?.league;
  const rows = Array.isArray(leagueNode?.standings?.[0]) ? leagueNode.standings[0] : [];
  const entries = rows.map((row: {
    rank?: number;
    points?: number;
    goalsDiff?: number;
    team?: { id?: number; name?: string; logo?: string };
    all?: { played?: number; win?: number; draw?: number; lose?: number; goals?: { for?: number; against?: number } };
  }) => ({
    team: {
      id: String(row?.team?.id || ''),
      displayName: String(row?.team?.name || 'Team'),
      shortDisplayName: shortTeamLabel(String(row?.team?.name || 'Team')),
      abbreviation: String(row?.team?.name || 'T').slice(0, 3).toUpperCase(),
      logo: String(row?.team?.logo || ''),
      logos: row?.team?.logo ? [{ href: String(row.team.logo) }] : []
    },
    stats: [
      { name: 'rank', displayValue: String(row?.rank || 0), value: row?.rank || 0 },
      { name: 'gamesPlayed', displayValue: String(row?.all?.played || 0), value: row?.all?.played || 0 },
      { name: 'wins', displayValue: String(row?.all?.win || 0), value: row?.all?.win || 0 },
      { name: 'ties', displayValue: String(row?.all?.draw || 0), value: row?.all?.draw || 0 },
      { name: 'losses', displayValue: String(row?.all?.lose || 0), value: row?.all?.lose || 0 },
      { name: 'pointsFor', displayValue: String(row?.all?.goals?.for || 0), value: row?.all?.goals?.for || 0 },
      { name: 'pointsAgainst', displayValue: String(row?.all?.goals?.against || 0), value: row?.all?.goals?.against || 0 },
      { name: 'pointDifferential', displayValue: String(row?.goalsDiff || 0), value: row?.goalsDiff || 0 },
      { name: 'points', displayValue: String(row?.points || 0), value: row?.points || 0 }
    ]
  }));
  const seasonVal = leagueNode?.season ? String(leagueNode.season) : '';
  return {
    children: [
      {
        standings: {
          seasonDisplayName: seasonVal,
          entries
        }
      }
    ],
    _provider: 'api_football'
  };
}

// ---------- Edge Function Handler ----------

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { ok: false, error: 'Method not allowed' }, 405, 0);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse(req, { ok: false, error: 'Server not configured' }, 500, 0);
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, { ok: false, error: 'UNAUTHORIZED_AUTH_REQUIRED' }, 401, 0);
  }

  const callerClient = createClient(supabaseUrl, anonKey || serviceKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: callerData, error: callerErr } = await callerClient.auth.getUser();
  const caller = callerData?.user;
  if (callerErr || !caller) {
    return jsonResponse(req, { ok: false, error: 'UNAUTHORIZED_INVALID_SESSION' }, 401, 0);
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // Determine Pro Admin role strictly on the server
  const callerEmail = (caller.email || '').toLowerCase();
  const isBootstrapPro = callerEmail === BOOTSTRAP_ADMIN_EMAIL && Boolean(caller.email_confirmed_at);
  let isPro = isBootstrapPro;
  if (!isPro) {
    const { data: roleRow } = await adminClient
      .from('user_roles')
      .select('admin_tier, disabled')
      .eq('user_id', caller.id)
      .maybeSingle();
    isPro = Boolean(roleRow) && !roleRow.disabled && roleRow.admin_tier === 'pro';
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '').trim();
  const league = String(body?.league || '').trim();
  const forceFresh = Boolean(body?.forceFresh);

  // Read sportsbook_settings gate
  let settingsRow: { enabled?: boolean; visible_to_users?: boolean; maintenance_mode?: boolean; provider_mode?: string } | null = null;
  try {
    const { data } = await adminClient
      .from('sportsbook_settings')
      .select('enabled, visible_to_users, maintenance_mode, provider_mode')
      .eq('id', 'default')
      .maybeSingle();
    if (data) settingsRow = data;
  } catch (_) {}

  // Load server-only stored provider secrets (NEVER leaked back to client!)
  let storedSecrets: {
    provider_type?: string;
    sports_api_key?: string;
    live_api_key?: string;
    sports_base_url?: string;
    live_base_url?: string;
  } | null = null;
  try {
    const { data } = await adminClient
      .from('sportsbook_provider_secrets')
      .select('provider_type, sports_api_key, live_api_key, sports_base_url, live_base_url')
      .eq('id', 'default')
      .maybeSingle();
    if (data) storedSecrets = data;
  } catch (_) {}

  const envApiFootball = (Deno.env.get('API_FOOTBALL_KEY') || '').trim();
  const envOddsApi = (Deno.env.get('THE_ODDS_API_KEY') || '').trim();
  const envFootballData = (Deno.env.get('FOOTBALL_DATA_KEY') || '').trim();
  const rawSportsKey = (storedSecrets?.sports_api_key || '').trim();
  const rawLiveKey = (storedSecrets?.live_api_key || '').trim();
  const activeProviderType = String(storedSecrets?.provider_type || (envApiFootball ? 'api_football' : 'espn_public'));

  // API-Football only needs ONE key — accept it from either Sports box, Live box, or Edge Secret!
  const apiFootballKey =
    (activeProviderType === 'api_football' ? (rawLiveKey || rawSportsKey) : '') || envApiFootball;
  const apiFootballBase =
    safeHttpsUrl(storedSecrets?.live_base_url) ||
    safeHttpsUrl(storedSecrets?.sports_base_url) ||
    DEFAULT_API_FOOTBALL_BASE;

  const activeSportsKey = rawSportsKey || envOddsApi || envApiFootball;
  const activeLiveKey = rawLiveKey || (activeProviderType === 'api_football' ? rawSportsKey : '') || envApiFootball || envFootballData;

  const logProvider = (providerName: string, endpointAction: string, leagueSlug: string, statusCode: number, latencyMs: number, cacheHit: boolean, liveCount: number | null, errorMsg: string | null) => {
    adminClient.from('sportsbook_provider_logs').insert({
      provider: providerName || activeProviderType || 'espn_public',
      endpoint_action: endpointAction,
      league_slug: leagueSlug,
      status_code: statusCode,
      latency_ms: latencyMs,
      cache_hit: cacheHit,
      live_match_count: liveCount,
      error_msg: errorMsg ? errorMsg.slice(0, 290) : null
    }).then(() => {}).catch(() => {});
  };

  // PRO-ONLY: save server-side provider API keys & base URLs (never returned in plaintext)
  if (action === 'save_provider_config') {
    if (!isPro) {
      return jsonResponse(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403, 0);
    }
    const allowedTypes = new Set(['auto', 'espn_public', 'api_football', 'the_odds_api', 'football_data_org', 'custom']);
    const pType = allowedTypes.has(String(body?.provider_type || '')) ? String(body.provider_type) : 'espn_public';
    const nextSportsUrl = safeHttpsUrl(body?.sports_base_url) || (pType === 'api_football' ? DEFAULT_API_FOOTBALL_BASE : '');
    const nextLiveUrl = safeHttpsUrl(body?.live_base_url) || (pType === 'api_football' ? DEFAULT_API_FOOTBALL_BASE : '');
    const patch: Record<string, unknown> = {
      id: 'default',
      provider_type: pType,
      sports_base_url: nextSportsUrl,
      live_base_url: nextLiveUrl,
      updated_by: caller.id
    };
    if (typeof body?.sports_api_key === 'string' && body.sports_api_key.trim().length > 0) {
      patch.sports_api_key = body.sports_api_key.trim().slice(0, 256);
    } else if (body?.clear_sports_key === true) {
      patch.sports_api_key = '';
    }
    if (typeof body?.live_api_key === 'string' && body.live_api_key.trim().length > 0) {
      patch.live_api_key = body.live_api_key.trim().slice(0, 256);
    } else if (body?.clear_live_key === true) {
      patch.live_api_key = '';
    }
    const { error: upErr } = await adminClient
      .from('sportsbook_provider_secrets')
      .upsert(patch, { onConflict: 'id' });
    if (upErr) {
      return jsonResponse(req, { ok: false, error: upErr.message }, 400, 0);
    }
    // Clear stale in-memory cache after provider changes
    memCache.clear();
    const finalMode = body?.provider_mode === 'demo' ? 'demo' : (body?.provider_mode === 'live' ? 'live' : null);
    if (finalMode) {
      await adminClient.from('sportsbook_settings').update({
        provider_mode: finalMode,
        provider_primary: pType
      }).eq('id', 'default');
    } else {
      await adminClient.from('sportsbook_settings').update({
        provider_primary: pType
      }).eq('id', 'default');
    }
    const sVal = (patch.sports_api_key as string | undefined) ?? rawSportsKey ?? '';
    const lVal = (patch.live_api_key as string | undefined) ?? rawLiveKey ?? '';
    const sSet = maskPresent(sVal || envOddsApi || (pType === 'api_football' ? envApiFootball : ''));
    const lSet = maskPresent(lVal || (pType === 'api_football' ? sVal : '') || envApiFootball || envFootballData);
    return jsonResponse(req, {
      ok: true,
      provider_type: pType,
      sports_key_set: sSet,
      sports_key_configured: sSet,
      live_key_set: lSet,
      live_key_configured: lSet,
      sports_base_url: nextSportsUrl,
      live_base_url: nextLiveUrl
    }, 200, 0);
  }

  // PRO-ONLY: get masked provider config status (strictly booleans + last4, NEVER full keys)
  if (action === 'get_provider_status') {
    if (!isPro) {
      return jsonResponse(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403, 0);
    }
    const sSet = maskPresent(activeSportsKey);
    const lSet = maskPresent(activeLiveKey);
    return jsonResponse(req, {
      ok: true,
      provider_type: activeProviderType,
      provider_mode: settingsRow?.provider_mode || 'live',
      sports_base_url: storedSecrets?.sports_base_url || (activeProviderType === 'api_football' ? DEFAULT_API_FOOTBALL_BASE : ''),
      live_base_url: storedSecrets?.live_base_url || (activeProviderType === 'api_football' ? DEFAULT_API_FOOTBALL_BASE : ''),
      sports_key_configured: sSet,
      sports_key_set: sSet,
      sports_key_hint: last4(rawSportsKey || activeSportsKey),
      live_key_configured: lSet,
      live_key_set: lSet,
      live_key_hint: last4(rawLiveKey || (activeProviderType === 'api_football' ? rawSportsKey : '') || activeLiveKey),
      api_football_ready: maskPresent(apiFootballKey),
      env_keys: {
        api_football: maskPresent(envApiFootball),
        the_odds_api: maskPresent(envOddsApi),
        football_data_org: maskPresent(envFootballData)
      }
    }, 200, 0);
  }

  // PRO-ONLY: Test API-Football key using the FREE /status endpoint (0 daily quota used!)
  if (action === 'test_api_football') {
    if (!isPro) {
      return jsonResponse(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403, 0);
    }
    if (!maskPresent(apiFootballKey)) {
      return jsonResponse(req, { ok: false, error: 'API_FOOTBALL_KEY_NOT_CONFIGURED' }, 200, 0);
    }
    const r = await fetchAfJson(apiFootballBase, '/status', apiFootballKey, 9000);
    // deno-lint-ignore no-explicit-any
    const resp = (r.json?.response || {}) as any;
    logProvider('api_football', 'status', 'system', r.status, r.latencyMs, false, null, r.errorMsg || null);
    if (r.status >= 400 || r.errorMsg) {
      return jsonResponse(req, {
        ok: false,
        http_status: r.status,
        latency_ms: r.latencyMs,
        base_url: apiFootballBase,
        error: r.errorMsg || `HTTP_${r.status}`
      }, 200, 0);
    }
    return jsonResponse(req, {
      ok: true,
      http_status: r.status,
      latency_ms: r.latencyMs,
      base_url: apiFootballBase,
      subscription: {
        plan: resp?.subscription?.plan || 'Unknown',
        active: Boolean(resp?.subscription?.active),
        end: resp?.subscription?.end || ''
      },
      requests: {
        current: Number(resp?.requests?.current || 0),
        limit_day: Number(resp?.requests?.limit_day || 0)
      }
    }, 200, 0);
  }

  const nonProAllowed = Boolean(
    settingsRow &&
    settingsRow.enabled === true &&
    settingsRow.visible_to_users === true &&
    settingsRow.maintenance_mode !== true
  );

  if (!isPro && !nonProAllowed) {
    try {
      await adminClient.from('sportsbook_security_logs').insert({
        event_type: 'PROXY_ACCESS_DENIED',
        severity: 'WARN',
        user_id: caller.id,
        path_or_action: action || 'unknown',
        detail: { league: league || null, reason: settingsRow ? 'settings_gate_closed' : 'pro_only_default' }
      });
    } catch (_) {}
    return jsonResponse(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403, 0);
  }

  // Health check (strictly non-sensitive booleans)
  if (action === 'health') {
    const afConfigured = maskPresent(apiFootballKey);
    return jsonResponse(req, {
      ok: true,
      server_time: new Date().toISOString(),
      provider_primary: activeProviderType,
      provider_mode: settingsRow?.provider_mode || 'live',
      api_football_base: activeProviderType === 'api_football' ? apiFootballBase : '',
      cache_entries: memCache.size,
      allowed_leagues_count: ALLOWED_LEAGUES.size,
      optional_keys_configured: {
        api_football: afConfigured,
        the_odds_api: maskPresent(envOddsApi) || (activeProviderType === 'the_odds_api' && maskPresent(activeSportsKey)),
        football_data_org: maskPresent(envFootballData) || (activeProviderType === 'football_data_org' && maskPresent(activeLiveKey))
      },
      settings_gate: {
        enabled: settingsRow ? Boolean(settingsRow.enabled) : true,
        visible_to_users: settingsRow ? Boolean(settingsRow.visible_to_users) : false,
        maintenance_mode: settingsRow ? Boolean(settingsRow.maintenance_mode) : false
      }
    }, 200, 0);
  }

  // Optional: server-side odds fetch from The Odds API when configured
  if (action === 'external_odds') {
    const oddsKey = rawSportsKey || envOddsApi;
    if (!oddsKey) {
      return jsonResponse(req, { ok: false, error: 'NO_ODDS_API_KEY_CONFIGURED' }, 200, 0);
    }
    const sportKey = String(body?.sportKey || 'soccer_epl').replace(/[^a-z0-9_]/gi, '').slice(0, 64);
    const cacheKey = `odds:${sportKey}`;
    if (!forceFresh) {
      const hit = getCache(cacheKey);
      if (hit) return jsonResponse(req, { ok: true, cached: true, data: hit }, 200, 15);
    }
    const base = safeHttpsUrl(storedSecrets?.sports_base_url) || 'https://api.the-odds-api.com';
    const url = `${base}/v4/sports/${sportKey}/odds/?apiKey=${encodeURIComponent(oddsKey)}&regions=eu&markets=h2h,totals&oddsFormat=decimal`;
    const up = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!up.ok) return jsonResponse(req, { ok: false, error: `ODDS_UPSTREAM_${up.status}` }, 502, 0);
    const data = await up.json();
    setCache(cacheKey, data, 60000);
    return jsonResponse(req, { ok: true, cached: false, data }, 200, 15);
  }

  // =========================================================================
  // PRIMARY REAL PROVIDER: API-Football v3 (bulk-cached to protect free quota!)
  // =========================================================================
  const useApiFootball = activeProviderType === 'api_football' && maskPresent(apiFootballKey);
  if (useApiFootball) {
    // Helper: fetch and cache bulk API-Football data with quota-safe minimum age
    const loadAfCached = async (
      cacheKey: string,
      path: string,
      ttlMs: number,
      minAgeMs: number,
      endpointAction: string,
      leagueTag: string
    ) => {
      const hit = getCache(cacheKey, forceFresh ? minAgeMs : 0);
      if (hit !== null) {
        return { ok: true, cached: true, latencyMs: 1, json: hit as Record<string, unknown>, errorMsg: '' };
      }
      const res = await fetchAfJson(apiFootballBase, path, apiFootballKey);
      if (res.status < 400 && !res.errorMsg && Array.isArray(res.json?.response)) {
        setCache(cacheKey, res.json, ttlMs);
        logProvider('api_football', endpointAction, leagueTag, res.status, res.latencyMs, false, null, null);
        return { ok: true, cached: false, latencyMs: res.latencyMs, json: res.json, errorMsg: '' };
      }
      logProvider('api_football', endpointAction, leagueTag, res.status, res.latencyMs, false, null, res.errorMsg || `HTTP_${res.status}`);
      return { ok: false, cached: false, latencyMs: res.latencyMs, json: res.json, errorMsg: res.errorMsg || `HTTP_${res.status}` };
    };

    if (action === 'scoreboard') {
      const isBulk = !league || league === 'all_top' || league === 'all';
      if (!isBulk && !ALLOWED_LEAGUES.has(league)) {
        return jsonResponse(req, { ok: false, error: 'INVALID_LEAGUE' }, 400, 0);
      }

      const isoDate = toIsoDate(body?.date);
      const todayIso = new Date().toISOString().slice(0, 10);
      const isToday = !body?.date || isoDate === todayIso;
      const warnings: string[] = [];

      // 1) Fetch day fixtures (1 request for ALL leagues worldwide!)
      const dayTtl = isToday ? 5 * 60 * 1000 : 30 * 60 * 1000;
      const dayRes = await loadAfCached(
        `af:day:${isoDate}`,
        `/fixtures?date=${isoDate}`,
        dayTtl,
        60 * 1000,
        'scoreboard_day',
        isBulk ? 'all_top' : league
      );

      // 2) If viewing today, also merge /fixtures?live=all (1 request for ALL live games worldwide!)
      let liveFixtures: unknown[] = [];
      if (isToday) {
        const liveRes = await loadAfCached(
          'af:live',
          '/fixtures?live=all',
          45 * 1000,
          20 * 1000,
          'scoreboard_live',
          isBulk ? 'all_top' : league
        );
        if (liveRes.ok && Array.isArray(liveRes.json?.response)) {
          liveFixtures = liveRes.json.response;
        } else if (liveRes.errorMsg) {
          warnings.push(`live: ${liveRes.errorMsg}`);
        }
      }

      const dayFixtures = dayRes.ok && Array.isArray(dayRes.json?.response) ? dayRes.json.response : [];
      if (!dayRes.ok && dayRes.errorMsg) warnings.push(`fixtures: ${dayRes.errorMsg}`);

      if (!dayFixtures.length && !liveFixtures.length && warnings.length) {
        return jsonResponse(req, {
          ok: false,
          provider: 'api_football',
          error: `API_FOOTBALL: ${warnings.join(' | ')}`
        }, 502, 0);
      }

      // Deduplicate by fixture.id (live data overrides day snapshot for fresher clock/score)
      // deno-lint-ignore no-explicit-any
      const byId = new Map<string, any>();
      for (const fx of dayFixtures) {
        const id = String((fx as { fixture?: { id?: number } })?.fixture?.id || '');
        if (id) byId.set(id, fx);
      }
      for (const fx of liveFixtures) {
        const id = String((fx as { fixture?: { id?: number } })?.fixture?.id || '');
        if (id) byId.set(id, fx);
      }

      // 3) Best-effort REAL odds merge (cached aggressively; never fails board if plan limits odds!)
      let liveOddsMap = new Map<string, AfOddsEntry>();
      let prematchOddsMap = new Map<string, AfOddsEntry>();

      if (liveFixtures.length > 0) {
        const loHit = getCache('af:odds_live', forceFresh ? 25 * 1000 : 0);
        if (loHit !== null) {
          liveOddsMap = buildLiveOddsMap((loHit as Record<string, unknown>)?.response);
        } else {
          const loRes = await fetchAfJson(apiFootballBase, '/odds/live', apiFootballKey, 8000);
          if (loRes.status < 400 && !loRes.errorMsg && Array.isArray(loRes.json?.response)) {
            setCache('af:odds_live', loRes.json, 45 * 1000);
            liveOddsMap = buildLiveOddsMap(loRes.json.response);
            logProvider('api_football', 'odds_live', 'all_top', loRes.status, loRes.latencyMs, false, liveOddsMap.size, null);
          } else {
            // Back off 3 min on restricted/erroring live odds endpoint
            setCache('af:odds_live', { response: [] }, 3 * 60 * 1000);
            warnings.push(`live_odds: ${loRes.errorMsg || `HTTP_${loRes.status}`}`);
            logProvider('api_football', 'odds_live', 'all_top', loRes.status, loRes.latencyMs, false, 0, loRes.errorMsg || `HTTP_${loRes.status}`);
          }
        }
      }

      const poKey = `af:odds_day:${isoDate}`;
      const poHit = getCache(poKey);
      if (poHit !== null) {
        prematchOddsMap = buildPrematchOddsMap((poHit as Record<string, unknown>)?.response);
      } else if (dayFixtures.length > 0) {
        const poRes = await fetchAfJson(apiFootballBase, `/odds?date=${isoDate}&page=1`, apiFootballKey, 9000);
        if (poRes.status < 400 && !poRes.errorMsg && Array.isArray(poRes.json?.response)) {
          setCache(poKey, poRes.json, 15 * 60 * 1000);
          prematchOddsMap = buildPrematchOddsMap(poRes.json.response);
          logProvider('api_football', 'odds_day', 'all_top', poRes.status, poRes.latencyMs, false, prematchOddsMap.size, null);
        } else {
          setCache(poKey, { response: [] }, 5 * 60 * 1000);
          warnings.push(`odds: ${poRes.errorMsg || `HTTP_${poRes.status}`}`);
          logProvider('api_football', 'odds_day', 'all_top', poRes.status, poRes.latencyMs, false, 0, poRes.errorMsg || `HTTP_${poRes.status}`);
        }
      }

      // Filter by requested league (for bulk all_top: prefer Allowed/Flagship leagues first, then top live matches)
      const targetAfId = !isBulk ? AF_LEAGUE_IDS[league] : null;
      const allItems = [...byId.values()];
      let filtered = targetAfId
        ? allItems.filter((fx) => Number(fx?.league?.id || 0) === targetAfId)
        : allItems.filter((fx) => AF_ID_TO_SLUG.has(Number(fx?.league?.id || 0)));

      // If user's free plan date returns fewer allowed-league matches, include real live/major matches so board isn't empty
      if (isBulk && filtered.length < 6) {
        const extra = allItems.filter((fx) => !AF_ID_TO_SLUG.has(Number(fx?.league?.id || 0)));
        const liveExtra = extra.filter((fx) => ['1H', 'HT', '2H', 'ET', 'P', 'LIVE'].includes(String(fx?.fixture?.status?.short || '').toUpperCase()));
        const preExtra = extra.filter((fx) => !liveExtra.includes(fx));
        filtered = [...filtered, ...liveExtra.slice(0, 30), ...preExtra.slice(0, Math.max(0, 40 - filtered.length))];
      }

      const events = filtered.slice(0, 120).map((fx) => {
        const id = String(fx?.fixture?.id || '');
        const odd = liveOddsMap.get(id) || prematchOddsMap.get(id) || null;
        return mapAfFixtureToEspnEvent(fx, odd);
      });

      const payload = { events, _provider: 'api_football', _warnings: warnings };
      const liveCnt = countLiveEvents('scoreboard', payload);
      logProvider('api_football', 'scoreboard', isBulk ? 'all_top' : league, 200, Math.max(dayRes.latencyMs, 1), dayRes.cached, liveCnt, warnings.length ? warnings.join('; ') : null);
      return jsonResponse(req, {
        ok: true,
        provider: 'api_football',
        bulk: isBulk,
        cached: dayRes.cached,
        warnings,
        fetched_at: new Date().toISOString(),
        data: payload
      }, 200, 10);
    }

    if (action === 'summary') {
      const eventId = String(body?.eventId || '').trim();
      if (!/^\d{1,16}$/.test(eventId)) {
        return jsonResponse(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400, 0);
      }
      const cacheKey = `af:sum:${eventId}`;
      const hit = getCache(cacheKey, forceFresh ? 15 * 1000 : 0);
      if (hit !== null) {
        logProvider('api_football', 'summary', league || 'all_top', 200, 1, true, null, null);
        return jsonResponse(req, { ok: true, provider: 'api_football', cached: true, fetched_at: new Date().toISOString(), data: hit }, 200, 8);
      }
      // Single /fixtures?id=X call returns fixture + score + events + lineups + statistics + players!
      const res = await fetchAfJson(apiFootballBase, `/fixtures?id=${eventId}`, apiFootballKey);
      if (res.status >= 400 || res.errorMsg) {
        logProvider('api_football', 'summary', league || 'all_top', res.status, res.latencyMs, false, null, res.errorMsg);
        return jsonResponse(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${res.errorMsg}` }, 502, 0);
      }
      const fx = Array.isArray(res.json?.response) ? res.json.response[0] : null;
      if (!fx) {
        return jsonResponse(req, { ok: false, provider: 'api_football', error: 'FIXTURE_NOT_FOUND' }, 404, 0);
      }

      // Attach odds from cached bulk odds maps (0 extra API requests!)
      const loHit = getCache('af:odds_live') as Record<string, unknown> | null;
      const loEntry = loHit ? buildLiveOddsMap(loHit.response).get(eventId) : undefined;
      const isoFromFx = String(fx?.fixture?.date || '').slice(0, 10);
      const poHit = isoFromFx ? (getCache(`af:odds_day:${isoFromFx}`) as Record<string, unknown> | null) : null;
      const poEntry = poHit ? buildPrematchOddsMap(poHit.response).get(eventId) : undefined;

      const summary = mapAfFixtureDetailToEspnSummary(fx, loEntry || poEntry || null);
      const stState = summary.header.competitions[0]?.status?.type?.state;
      const ttl = stState === 'post' ? 5 * 60 * 1000 : (stState === 'in' ? 25 * 1000 : 2 * 60 * 1000);
      setCache(cacheKey, summary, ttl);
      logProvider('api_football', 'summary', league || 'all_top', res.status, res.latencyMs, false, stState === 'in' ? 1 : 0, null);
      return jsonResponse(req, {
        ok: true,
        provider: 'api_football',
        cached: false,
        latency_ms: res.latencyMs,
        fetched_at: new Date().toISOString(),
        data: summary
      }, 200, 8);
    }

    if (action === 'standings') {
      if (!ALLOWED_LEAGUES.has(league)) {
        return jsonResponse(req, { ok: false, error: 'INVALID_LEAGUE' }, 400, 0);
      }
      const afId = AF_LEAGUE_IDS[league];
      const cacheKey = `af:std:${league}`;
      const hit = getCache(cacheKey, forceFresh ? 60 * 1000 : 0);
      if (hit !== null) {
        logProvider('api_football', 'standings', league, 200, 1, true, null, null);
        return jsonResponse(req, { ok: true, provider: 'api_football', cached: true, fetched_at: new Date().toISOString(), data: hit }, 200, 60);
      }
      let season = currentSeasonForLeague(league);
      let res = await fetchAfJson(apiFootballBase, `/standings?league=${afId}&season=${season}`, apiFootballKey);
      let respArr = Array.isArray(res.json?.response) ? res.json.response : [];
      // Fallback once to previous season if current season isn't populated on free tier
      if (res.status < 400 && !res.errorMsg && respArr.length === 0) {
        season = season - 1;
        res = await fetchAfJson(apiFootballBase, `/standings?league=${afId}&season=${season}`, apiFootballKey);
        respArr = Array.isArray(res.json?.response) ? res.json.response : [];
      }
      if (res.status >= 400 || res.errorMsg) {
        logProvider('api_football', 'standings', league, res.status, res.latencyMs, false, null, res.errorMsg);
        return jsonResponse(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${res.errorMsg}` }, 502, 0);
      }
      const mapped = mapAfStandingsToEspn(respArr[0] || {});
      setCache(cacheKey, mapped, 60 * 60 * 1000);
      logProvider('api_football', 'standings', league, res.status, res.latencyMs, false, null, null);
      return jsonResponse(req, {
        ok: true,
        provider: 'api_football',
        cached: false,
        latency_ms: res.latencyMs,
        fetched_at: new Date().toISOString(),
        data: mapped
      }, 200, 60);
    }

    return jsonResponse(req, { ok: false, error: 'INVALID_ACTION' }, 400, 0);
  }

  // If user selected API-Football but has NOT configured a key yet, return explicit message
  if (activeProviderType === 'api_football' && !maskPresent(apiFootballKey)) {
    return jsonResponse(req, { ok: false, provider: 'api_football', error: 'API_FOOTBALL_KEY_NOT_CONFIGURED' }, 502, 0);
  }

  // Default zero-key ESPN public soccer adapter (scoreboard, summary, standings)
  if (!ALLOWED_LEAGUES.has(league)) {
    return jsonResponse(req, { ok: false, error: 'INVALID_LEAGUE' }, 400, 0);
  }

  let upstreamUrl = '';
  let cacheKey = '';
  let ttlMs = 15000;

  if (action === 'scoreboard') {
    const rawDate = String(body?.date || '').trim();
    const hasDate = /^\d{8}$/.test(rawDate);
    cacheKey = `sb:${league}:${hasDate ? rawDate : 'active'}`;
    upstreamUrl = hasDate
      ? `${ESPN_SITE_BASE}/${encodeURIComponent(league)}/scoreboard?dates=${rawDate}`
      : `${ESPN_SITE_BASE}/${encodeURIComponent(league)}/scoreboard`;
    ttlMs = 10000;
  } else if (action === 'summary') {
    const eventId = String(body?.eventId || '').trim();
    if (!/^\d{1,16}$/.test(eventId)) {
      return jsonResponse(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400, 0);
    }
    cacheKey = `sum:${league}:${eventId}`;
    upstreamUrl = `${ESPN_SITE_BASE}/${encodeURIComponent(league)}/summary?event=${eventId}`;
    ttlMs = 8000;
  } else if (action === 'standings') {
    cacheKey = `std:${league}`;
    upstreamUrl = `${ESPN_STANDINGS_BASE}/${encodeURIComponent(league)}/standings`;
    ttlMs = 10 * 60 * 1000;
  } else {
    return jsonResponse(req, { ok: false, error: 'INVALID_ACTION' }, 400, 0);
  }

  if (!forceFresh) {
    const cached = getCache(cacheKey);
    if (cached) {
      logProvider('espn_public', action, league, 200, 1, true, countLiveEvents(action, cached), null);
      return jsonResponse(req, { ok: true, provider: 'espn_public', cached: true, fetched_at: new Date().toISOString(), data: cached }, 200, 8);
    }
  }

  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 11000);
  try {
    const upRes = await fetch(upstreamUrl, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' }
    });
    const latencyMs = Math.max(1, Date.now() - t0);
    if (!upRes.ok) {
      logProvider('espn_public', action, league, upRes.status, latencyMs, false, null, `UPSTREAM_HTTP_${upRes.status}`);
      return jsonResponse(req, { ok: false, provider: 'espn_public', error: `UPSTREAM_HTTP_${upRes.status}` }, 502, 0);
    }
    const data = await upRes.json();
    setCache(cacheKey, data, ttlMs);
    logProvider('espn_public', action, league, upRes.status, latencyMs, false, countLiveEvents(action, data), null);
    return jsonResponse(req, { ok: true, provider: 'espn_public', cached: false, latency_ms: latencyMs, fetched_at: new Date().toISOString(), data }, 200, 8);
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - t0);
    const msg = `UPSTREAM_FETCH_ERROR: ${String((err as Error)?.message || err)}`;
    logProvider('espn_public', action, league, 502, latencyMs, false, null, msg);
    return jsonResponse(req, { ok: false, provider: 'espn_public', error: msg }, 502, 0);
  } finally {
    clearTimeout(timer);
  }
});

// NovaKeno / NovaBet Sportsbook Backend Proxy (Supabase Edge Function — Deno/TS)
// Deploy: supabase functions deploy sportsbook-proxy --no-verify-jwt
// Secret (optional, recommended): supabase secrets set APIFOOTBALL_KEY=YOUR_KEY
//
// Supported actions:
//   health | get_provider_status | save_keys (save_provider_config)
//   check_key (status / test_api_football) | list_leagues | list_odds_preview
//   fixtures (scoreboard) | live | odds (external_odds) | summary | standings
//
// Security:
//   - Raw API keys are NEVER returned to clients or stored in public tables.
//   - Reads Deno.env APIFOOTBALL_KEY (or API_FOOTBALL_KEY), THE_ODDS_API_KEY, FOOTBALL_DATA_KEY,
//     plus service_role-only public.sportsbook_provider_secrets.
//   - Validates API-Football against /status (0 quota) first; league probes are non-blocking warnings.
//   - save_keys NEVER fails because of an upstream league/plan warning.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  DEFAULT_ODDSRELAY_BASE,
  fetchOddsRelay,
  fetchOddsRelayPaged,
  combineTokenUsage,
  extractArray,
  extractNextCursor,
  isFootballSport,
  inferCountryFromSport,
  classifyFootballMarket,
  buildPriorityCoverageReport,
  summarizeMarketAvailability,
  mapOddsRelayEventToNovaBet
} from './oddsrelay.ts';

const ALLOWED_ORIGINS = new Set(['https://novvabet.com', 'https://www.novvabet.com']);
const BOOTSTRAP_PRO_EMAIL = 'rayanitawfiq@gmail.com';
const ESPN_SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const ESPN_STD = 'https://site.api.espn.com/apis/v2/sports/soccer';
const DEFAULT_AF_BASE = 'https://v3.football.api-sports.io';

const AF_LEAGUE_IDS: Record<string, number> = {
  'eng.1': 39, 'esp.1': 140, 'ita.1': 135, 'ger.1': 78, 'fra.1': 61,
  'eng.2': 40, 'eng.3': 41, 'eng.4': 42, 'esp.2': 141, 'ger.2': 79, 'ita.2': 136, 'fra.2': 62,
  'uefa.champions': 2, 'uefa.europa': 3, 'uefa.europa.conf': 848, 'uefa.nations': 5,
  'eng.fa': 45, 'eng.league_cup': 48, 'esp.copa_del_rey': 143, 'ger.dfb_pokal': 81,
  'ita.coppa_italia': 137, 'fra.coupe_de_france': 66,
  'irq.1': 542, 'ksa.1': 307, 'ksa.2': 308, 'qat.1': 305, 'uae.1': 301,
  'jor.1': 387, 'omn.1': 406, 'bhr.1': 417, 'egy.1': 233, 'mar.1': 200,
  'alg.1': 186, 'tun.1': 202, 'afc.champions': 17, 'jpn.1': 98, 'chn.1': 169,
  'aus.1': 188, 'ind.1': 323, 'idn.1': 274, 'tha.1': 296, 'vie.1': 340,
  'tur.1': 203, 'ned.1': 88, 'por.1': 94, 'sco.1': 179, 'sco.2': 180, 'sco.3': 183, 'sco.4': 184,
  'wal.1': 110, 'nir.1': 408, 'bel.1': 144, 'gre.1': 197,
  'sui.1': 207, 'aut.1': 218, 'den.1': 119, 'swe.1': 113, 'nor.1': 103, 'rus.1': 235,
  'usa.1': 253, 'mex.1': 262, 'bra.1': 71, 'arg.1': 128,
  'conmebol.libertadores': 13, 'concacaf.champions': 16
};
const AF_ID_TO_SLUG = new Map<number, string>(Object.entries(AF_LEAGUE_IDS).map(([s, id]) => [id, s]));
const TOP_PRIORITY_SLUGS = new Set([
  'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'uefa.champions', 'uefa.europa', 'uefa.europa.conf',
  'irq.1', 'ksa.1', 'eng.2', 'bel.1', 'sco.1', 'tur.1', 'ned.1', 'por.1', 'ita.2'
]);
const COUNTRY_FLAGS: Record<string, string> = {
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', wales: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', 'northern-ireland': '🇬🇧', 'northern ireland': '🇬🇧',
  iraq: '🇮🇶', 'saudi-arabia': '🇸🇦', 'saudi arabia': '🇸🇦', qatar: '🇶🇦', 'united-arab-emirates': '🇦🇪', 'united arab emirates': '🇦🇪', uae: '🇦🇪',
  jordan: '🇯🇴', oman: '🇴🇲', bahrain: '🇧🇭', kuwait: '🇰🇼', syria: '🇸🇾', lebanon: '🇱🇧', palestine: '🇵🇸', yemen: '🇾🇪', iran: '🇮🇷',
  egypt: '🇪🇬', morocco: '🇲🇦', algeria: '🇩🇿', tunisia: '🇹🇳', libya: '🇱🇾', sudan: '🇸🇩', mauritania: '🇲🇷',
  spain: '🇪🇸', italy: '🇮🇹', germany: '🇩🇪', france: '🇫🇷', belgium: '🇧🇪', netherlands: '🇳🇱', portugal: '🇵🇹', turkey: '🇹🇷', turkiye: '🇹🇷',
  greece: '🇬🇷', switzerland: '🇨🇭', austria: '🇦🇹', denmark: '🇩🇰', sweden: '🇸🇪', norway: '🇳🇴', russia: '🇷🇺', albania: '🇦🇱',
  australia: '🇦🇺', azerbaijan: '🇦🇿', bangladesh: '🇧🇩', cambodia: '🇰🇭', 'chinese-taipei': '🇹🇼', 'chinese taipei': '🇹🇼',
  ethiopia: '🇪🇹', ghana: '🇬🇭', 'hong-kong': '🇭🇰', 'hong kong': '🇭🇰', india: '🇮🇳', indonesia: '🇮🇩', israel: '🇮🇱',
  'ivory-coast': '🇨🇮', 'ivory coast': '🇨🇮', japan: '🇯🇵', china: '🇨🇳', mali: '🇲🇱', rwanda: '🇷🇼', senegal: '🇸🇳',
  thailand: '🇹🇭', vietnam: '🇻🇳', zambia: '🇿🇲', congo: '🇨🇬', 'sierra-leone': '🇸🇱', 'sierra leone': '🇸🇱',
  usa: '🇺🇸', mexico: '🇲🇽', brazil: '🇧🇷', argentina: '🇦🇷', europe: '🇪🇺', world: '🌍', 'south-america': '🌎', 'north-america': '🌎'
};
const flagForCountry = (c: unknown): string => COUNTRY_FLAGS[String(c || '').trim().toLowerCase()] || '⚽';
const CALENDAR_LEAGUES = new Set(['usa.1', 'bra.1', 'arg.1', 'jpn.1', 'chn.1', 'swe.1', 'nor.1', 'conmebol.libertadores']);
const ALLOWED_LEAGUES = new Set(Object.keys(AF_LEAGUE_IDS));
const memCache = new Map<string, { data: unknown; exp: number; ts: number }>();

function corsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') || '').trim();
  const allow = ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
    ? origin
    : 'https://novvabet.com';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin'
  };
}

function json(req: Request, body: Record<string, unknown>, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': `private, max-age=${maxAge}` }
  });
}

function getCache(k: string, minAgeMs = 0) {
  const h = memCache.get(k);
  if (!h) return null;
  const now = Date.now();
  if (minAgeMs > 0 && now - h.ts < minAgeMs) return h.data;
  if (now > h.exp) { memCache.delete(k); return null; }
  return h.data;
}

function setCache(k: string, data: unknown, ttlMs: number) {
  if (memCache.size > 300) {
    const first = memCache.keys().next().value;
    if (first) memCache.delete(first);
  }
  const now = Date.now();
  memCache.set(k, { data, exp: now + ttlMs, ts: now });
}

function normalizeHttpsBaseUrl(raw: unknown): string {
  let s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7);
  else if (!/^https:\/\//i.test(s)) {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(s)) return '';
    s = 'https://' + s;
  }
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h.endsWith('.local') ||
      /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return '';
    return u.toString().replace(/\/+$/, '');
  } catch { return ''; }
}

const isSet = (v: unknown) => String(v ?? '').trim().length >= 8;
const hint4 = (v: unknown) => {
  const s = String(v ?? '').trim();
  return s.length >= 8 ? `••••${s.slice(-4)}` : '';
};

function toIsoDate(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  return new Date().toISOString().slice(0, 10);
}

function leagueSeason(slug: string): number {
  const d = new Date();
  const y = d.getUTCFullYear();
  return CALENDAR_LEAGUES.has(slug) ? y : (d.getUTCMonth() + 1 >= 7 ? y : y - 1);
}

function countLive(payload: unknown): number | null {
  const events = (payload as { events?: Array<{ status?: { type?: { state?: string } } }> })?.events;
  if (!Array.isArray(events)) return null;
  return events.filter((e) => e?.status?.type?.state === 'in').length;
}

function afErrors(j: Record<string, unknown>): string {
  const e = j?.errors;
  if (!e) return '';
  if (Array.isArray(e)) return e.filter(Boolean).map(String).join('; ');
  if (typeof e === 'object') {
    return Object.entries(e as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).filter((x) => !x.endsWith(': ')).join('; ');
  }
  return String(e);
}

async function fetchAf(base: string, path: string, key: string, timeoutMs = 10000) {
  const host = (() => { try { return new URL(base).hostname.toLowerCase(); } catch { return ''; } })();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (host.includes('rapidapi.com')) { headers['x-rapidapi-key'] = key; headers['x-rapidapi-host'] = host; }
  else { headers['x-apisports-key'] = key; }
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}${path}`, { signal: ctrl.signal, headers });
    const latencyMs = Math.max(1, Date.now() - t0);
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const err = afErrors(data) || (!res.ok ? `API_FOOTBALL_HTTP_${res.status}` : '');
    return { ok: res.ok && !err, status: res.status, latencyMs, json: data, error: err };
  } catch (e) {
    return { ok: false, status: 502, latencyMs: Math.max(1, Date.now() - t0), json: {}, error: String((e as Error)?.message || e) };
  } finally { clearTimeout(timer); }
}

const parseOdd = (v: unknown) => {
  const n = Number(String(v ?? '').trim());
  return Number.isFinite(n) && n > 1 && n < 200 ? Number(n.toFixed(2)) : null;
};

type ExtraMarketOption = {
  pick: string;
  label: string;
  line: number | null;
  odds: number;
};
type ExtraMarket = {
  marketKey: string;
  title: string;
  category: string;
  options: ExtraMarketOption[];
};
type OddsEntry = {
  provider: { displayName: string; name: string };
  isLive?: boolean;
  updatedAt?: string;
  moneyline?: { home?: { close: { odds: string } }; draw?: { close: { odds: string } }; away?: { close: { odds: string } } };
  total?: { over?: { close: { line: string; odds: string } }; under?: { close: { line: string; odds: string } } };
  extraMarkets?: ExtraMarket[];
};

// deno-lint-ignore no-explicit-any
function matchMwPick(rawVal: unknown): 'HOME' | 'DRAW' | 'AWAY' | null {
  const s = String(rawVal ?? '').trim().toLowerCase();
  if (s === 'home' || s === '1') return 'HOME';
  if (s === 'draw' || s === 'x' || s === 'tie') return 'DRAW';
  if (s === 'away' || s === '2') return 'AWAY';
  return null;
}

// deno-lint-ignore no-explicit-any
function mapPrematchOdds(arr: any): Map<string, OddsEntry> {
  const map = new Map<string, OddsEntry>();
  if (!Array.isArray(arr)) return map;
  const pref = [8, 11, 4, 1, 6, 3, 2, 16, 15];
  for (const item of arr) {
    const id = String(item?.fixture?.id || '');
    const books = Array.isArray(item?.bookmakers) ? item.bookmakers : [];
    if (!id || !books.length) continue;
    const bk = pref.map((p) => books.find((b: { id?: number }) => Number(b.id) === p)).find(Boolean) || books[0];
    const bets = Array.isArray(bk?.bets) ? bk.bets : [];
    const bkName = String(bk?.name || 'API-Football').replace(/\blive\b/gi, '').trim() || 'API-Football';
    const entry: OddsEntry = { provider: { displayName: bkName, name: bkName }, isLive: false, updatedAt: String(item?.update || ''), extraMarkets: [] };

    // 1. Match Winner (1X2) — require ALL 3 outcomes & valid bookmaker overround
    const mw = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 1 || /^(match winner|fulltime result|1x2)$/i.test(String(b.name || '').trim()));
    if (mw?.values?.length) {
      let h: number | null = null, d: number | null = null, a: number | null = null;
      for (const v of mw.values) {
        const k = matchMwPick(v?.value);
        const odd = parseOdd(v?.odd);
        if (!k || !odd) continue;
        if (k === 'HOME' && h === null) h = odd;
        if (k === 'DRAW' && d === null) d = odd;
        if (k === 'AWAY' && a === null) a = odd;
      }
      if (h && d && a) {
        const ov = (1 / h) + (1 / d) + (1 / a);
        if (ov >= 0.95 && ov <= 1.40) {
          entry.moneyline = {
            home: { close: { odds: String(h) } },
            draw: { close: { odds: String(d) } },
            away: { close: { odds: String(a) } }
          };
        }
      }
    }

    // 2. Goals Over/Under (all real lines)
    const ou = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 5 || /^goals over\/under$/i.test(String(b.name || '').trim()));
    if (ou?.values?.length) {
      const ouOpts: ExtraMarketOption[] = [];
      for (const ln of ['0.5', '1.5', '2.5', '3.5', '4.5', '5.5']) {
        const o = parseOdd(ou.values.find((v: { value?: string }) => String(v.value || '').trim().toLowerCase() === `over ${ln}`)?.odd);
        const u = parseOdd(ou.values.find((v: { value?: string }) => String(v.value || '').trim().toLowerCase() === `under ${ln}`)?.odd);
        if (o) ouOpts.push({ pick: `OVER_${ln}`, label: `Over ${ln}`, line: Number(ln), odds: o });
        if (u) ouOpts.push({ pick: `UNDER_${ln}`, label: `Under ${ln}`, line: Number(ln), odds: u });
        if (!entry.total && (ln === '2.5' || ln === '3.5' || ln === '1.5') && (o || u)) {
          entry.total = {
            ...(o ? { over: { close: { line: ln, odds: String(o) } } } : {}),
            ...(u ? { under: { close: { line: ln, odds: String(u) } } } : {})
          };
        }
      }
      if (!entry.total && ouOpts.length) {
        const firstO = ouOpts.find((x) => x.pick.startsWith('OVER_'));
        const firstU = ouOpts.find((x) => x.pick.startsWith('UNDER_'));
        if (firstO || firstU) {
          const ln = String((firstO || firstU)!.line);
          entry.total = {
            ...(firstO ? { over: { close: { line: ln, odds: String(firstO.odds) } } } : {}),
            ...(firstU ? { under: { close: { line: ln, odds: String(firstU.odds) } } } : {})
          };
        }
      }
      if (ouOpts.length) entry.extraMarkets!.push({ marketKey: 'GOALS_OU', title: 'Total Goals Over / Under', category: 'main', options: ouOpts });
    }

    // 3. Double Chance
    const dc = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 12 || /^double chance$/i.test(String(b.name || '').trim()));
    if (dc?.values?.length) {
      const opts: ExtraMarketOption[] = [];
      for (const v of dc.values) {
        const raw = String(v?.value || '').trim().toLowerCase();
        const odd = parseOdd(v?.odd);
        if (!odd) continue;
        if (raw.includes('home/draw') || raw === '1x') opts.push({ pick: '1X', label: '1X', line: null, odds: odd });
        else if (raw.includes('home/away') || raw === '12') opts.push({ pick: '12', label: '12', line: null, odds: odd });
        else if (raw.includes('draw/away') || raw === 'x2') opts.push({ pick: 'X2', label: 'X2', line: null, odds: odd });
      }
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'DOUBLE_CHANCE', title: 'Double Chance', category: 'main', options: opts });
    }

    // 4. Both Teams To Score (BTTS)
    const btts = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 8 || /^both teams score$/i.test(String(b.name || '').trim()));
    if (btts?.values?.length) {
      const opts: ExtraMarketOption[] = [];
      const y = parseOdd(btts.values.find((v: { value?: string }) => /^yes$/i.test(String(v.value || '').trim()))?.odd);
      const n = parseOdd(btts.values.find((v: { value?: string }) => /^no$/i.test(String(v.value || '').trim()))?.odd);
      if (y) opts.push({ pick: 'YES', label: 'Yes', line: null, odds: y });
      if (n) opts.push({ pick: 'NO', label: 'No', line: null, odds: n });
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'BTTS', title: 'Both Teams To Score', category: 'main', options: opts });
    }

    // 5. Draw No Bet
    const dnb = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 13 || /^draw no bet$/i.test(String(b.name || '').trim()));
    if (dnb?.values?.length) {
      const opts: ExtraMarketOption[] = [];
      const h = parseOdd(dnb.values.find((v: { value?: string }) => /^home|1$/i.test(String(v.value || '').trim()))?.odd);
      const a = parseOdd(dnb.values.find((v: { value?: string }) => /^away|2$/i.test(String(v.value || '').trim()))?.odd);
      if (h) opts.push({ pick: 'HOME', label: 'Home', line: null, odds: h });
      if (a) opts.push({ pick: 'AWAY', label: 'Away', line: null, odds: a });
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'DRAW_NO_BET', title: 'Draw No Bet', category: 'main', options: opts });
    }

    // 6. Corners Over/Under (real only)
    const cor = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 45 || /^corners over under$/i.test(String(b.name || '').trim()));
    if (cor?.values?.length) {
      const opts: ExtraMarketOption[] = [];
      for (const v of cor.values) {
        const raw = String(v?.value || '').trim();
        const m = raw.match(/^(over|under)\s+(\d+(?:\.\d+)?)$/i);
        const odd = parseOdd(v?.odd);
        if (m && odd) opts.push({ pick: `${m[1].toUpperCase()}_${m[2]}`, label: `${m[1]} ${m[2]}`, line: Number(m[2]), odds: odd });
      }
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'CORNERS_OU', title: 'Corners Over / Under', category: 'corners', options: opts.slice(0, 12) });
    }

    // 7. Cards Over/Under (real only)
    const crd = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 80 || /^cards over\/under$/i.test(String(b.name || '').trim()));
    if (crd?.values?.length) {
      const opts: ExtraMarketOption[] = [];
      for (const v of crd.values) {
        const raw = String(v?.value || '').trim();
        const m = raw.match(/^(over|under)\s+(\d+(?:\.\d+)?)$/i);
        const odd = parseOdd(v?.odd);
        if (m && odd) opts.push({ pick: `${m[1].toUpperCase()}_${m[2]}`, label: `${m[1]} ${m[2]}`, line: Number(m[2]), odds: odd });
      }
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'CARDS_OU', title: 'Cards Over / Under', category: 'props', options: opts.slice(0, 8) });
    }

    if (!entry.extraMarkets?.length) delete entry.extraMarkets;
    if (entry.moneyline || entry.total || entry.extraMarkets?.length) map.set(id, entry);
  }
  return map;
}

// deno-lint-ignore no-explicit-any
function mapLiveOdds(arr: any): Map<string, OddsEntry> {
  const map = new Map<string, OddsEntry>();
  if (!Array.isArray(arr)) return map;
  for (const item of arr) {
    const id = String(item?.fixture?.id || '');
    if (!id || item?.status?.blocked || item?.status?.stopped || item?.status?.finished) continue;
    // Support both official /odds/live (`item.odds[]`) and bookmaker-wrapped (`item.bookmakers[].bets[]`) shapes
    const rawBooks = Array.isArray(item?.bookmakers) ? item.bookmakers : [];
    const pref = [8, 11, 4, 1, 6, 3, 2, 16, 15];
    const pickedBk = rawBooks.length
      ? (pref.map((p) => rawBooks.find((b: { id?: number }) => Number(b.id) === p)).find(Boolean) || rawBooks[0])
      : null;
    const odds = Array.isArray(item?.odds) ? item.odds : (Array.isArray(pickedBk?.bets) ? pickedBk.bets : []);
    if (!odds.length) continue;
    const updatedAt = String(item?.update || '');
    const dispName = pickedBk?.name ? `${String(pickedBk.name)} Live` : 'API-Football Live';
    const entry: OddsEntry = { provider: { displayName: dispName, name: dispName }, isLive: true, updatedAt, extraMarkets: [] };

    const mw = odds.find((o: { id?: number; name?: string; suspended?: boolean }) => !o.suspended && (Number(o.id) === 59 || Number(o.id) === 1 || /fulltime result|match winner|1x2/i.test(String(o.name || ''))));
    if (mw?.values?.length) {
      const av = mw.values.filter((v: { suspended?: boolean }) => !v.suspended);
      let h: number | null = null, d: number | null = null, a: number | null = null;
      for (const v of av) {
        const k = matchMwPick(v?.value);
        const odd = parseOdd(v?.odd);
        if (!k || !odd) continue;
        if (k === 'HOME' && h === null) h = odd;
        if (k === 'DRAW' && d === null) d = odd;
        if (k === 'AWAY' && a === null) a = odd;
      }
      // Strictly require ALL 3 non-suspended outcomes & valid bookmaker overround for 1X2
      if (h && d && a) {
        const ov = (1 / h) + (1 / d) + (1 / a);
        if (ov >= 0.95 && ov <= 1.40) {
          entry.moneyline = {
            home: { close: { odds: String(h) } },
            draw: { close: { odds: String(d) } },
            away: { close: { odds: String(a) } }
          };
        }
      }
    }

    const ou = odds.find((o: { id?: number; name?: string }) => Number(o.id) === 36 || Number(o.id) === 25 || /^over\/under line$|^match goals$/i.test(String(o.name || '')));
    if (ou?.values?.length) {
      const av = ou.values.filter((v: { suspended?: boolean; handicap?: unknown }) => !v.suspended && String(v.handicap ?? '').trim() !== '');
      const mo = av.find((v: { value?: string; main?: boolean }) => /^over$/i.test(String(v.value || '')) && v.main) || av.find((v: { value?: string }) => /^over$/i.test(String(v.value || '')));
      if (mo) {
        const ln = String(mo.handicap).trim();
        const mu = av.find((v: { value?: string; handicap?: unknown }) => /^under$/i.test(String(v.value || '')) && String(v.handicap).trim() === ln);
        const o = parseOdd(mo.odd), u = parseOdd(mu?.odd);
        if (o || u) entry.total = { ...(o ? { over: { close: { line: ln, odds: String(o) } } } : {}), ...(u ? { under: { close: { line: ln, odds: String(u) } } } : {}) };
      }
      const ouOpts: ExtraMarketOption[] = [];
      for (const v of av) {
        const side = String(v?.value || '').trim().toUpperCase();
        const ln = String(v?.handicap || '').trim();
        const odd = parseOdd(v?.odd);
        if ((side === 'OVER' || side === 'UNDER') && ln && odd) {
          ouOpts.push({ pick: `${side}_${ln}`, label: `${side === 'OVER' ? 'Over' : 'Under'} ${ln}`, line: Number(ln), odds: odd });
        }
      }
      if (ouOpts.length) entry.extraMarkets!.push({ marketKey: 'GOALS_OU', title: 'Total Goals Over / Under', category: 'main', options: ouOpts.slice(0, 12) });
    }

    // Live Both Teams To Score
    const btts = odds.find((o: { id?: number; name?: string }) => Number(o.id) === 69 || /both teams to score/i.test(String(o.name || '')));
    if (btts?.values?.length) {
      const av = btts.values.filter((v: { suspended?: boolean }) => !v.suspended);
      const opts: ExtraMarketOption[] = [];
      const y = parseOdd(av.find((v: { value?: string }) => /^yes$/i.test(String(v.value || '').trim()))?.odd);
      const n = parseOdd(av.find((v: { value?: string }) => /^no$/i.test(String(v.value || '').trim()))?.odd);
      if (y) opts.push({ pick: 'YES', label: 'Yes', line: null, odds: y });
      if (n) opts.push({ pick: 'NO', label: 'No', line: null, odds: n });
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'BTTS', title: 'Both Teams To Score', category: 'main', options: opts });
    }

    // Live Double Chance
    const dc = odds.find((o: { id?: number; name?: string }) => Number(o.id) === 20 || /double chance/i.test(String(o.name || '')));
    if (dc?.values?.length) {
      const av = dc.values.filter((v: { suspended?: boolean }) => !v.suspended);
      const opts: ExtraMarketOption[] = [];
      for (const v of av) {
        const raw = String(v?.value || '').trim().toLowerCase();
        const odd = parseOdd(v?.odd);
        if (!odd) continue;
        if (raw.includes('home/draw') || raw === '1x' || raw.includes('1x')) opts.push({ pick: '1X', label: '1X', line: null, odds: odd });
        else if (raw.includes('home/away') || raw === '12') opts.push({ pick: '12', label: '12', line: null, odds: odd });
        else if (raw.includes('draw/away') || raw === 'x2') opts.push({ pick: 'X2', label: 'X2', line: null, odds: odd });
      }
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'DOUBLE_CHANCE', title: 'Double Chance', category: 'main', options: opts });
    }

    // Live Corners
    const cor = odds.find((o: { id?: number; name?: string }) => /total corners|corner/i.test(String(o.name || '')));
    if (cor?.values?.length) {
      const av = cor.values.filter((v: { suspended?: boolean; handicap?: unknown }) => !v.suspended && String(v.handicap ?? '').trim() !== '');
      const opts: ExtraMarketOption[] = [];
      for (const v of av) {
        const side = String(v?.value || '').trim().toUpperCase();
        const ln = String(v?.handicap || '').trim();
        const odd = parseOdd(v?.odd);
        if ((side === 'OVER' || side === 'UNDER') && ln && odd) {
          opts.push({ pick: `${side}_${ln}`, label: `${side === 'OVER' ? 'Over' : 'Under'} ${ln}`, line: Number(ln), odds: odd });
        }
      }
      if (opts.length) entry.extraMarkets!.push({ marketKey: 'CORNERS_OU', title: 'Corners Over / Under', category: 'corners', options: opts.slice(0, 10) });
    }

    if (!entry.extraMarkets?.length) delete entry.extraMarkets;
    if (entry.moneyline || entry.total || entry.extraMarkets?.length) map.set(id, entry);
  }
  return map;
}

// deno-lint-ignore no-explicit-any
function afStatus(st: any, dateStr: string) {
  const short = String(st?.short || 'NS').toUpperCase();
  const isLive = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'SUSP', 'INT', 'LIVE'].includes(short);
  const isPost = ['FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD', 'AWD', 'WO'].includes(short);
  const state = isLive ? 'in' : (isPost ? 'post' : 'pre');
  let clock = '', detail = short;
  if (short === 'HT') { clock = 'HT'; detail = 'HT'; }
  else if (isLive && Number.isFinite(Number(st?.elapsed))) { clock = `${st.elapsed}${st.extra ? `+${st.extra}` : ''}'`; detail = clock; }
  else if (!isPost && dateStr) {
    const dt = new Date(dateStr);
    if (!Number.isNaN(dt.getTime())) detail = `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')} UTC`;
  }
  return { displayClock: clock, type: { state, completed: isPost, shortDetail: detail, detail: st?.long || detail, description: st?.long || detail } };
}

const shortName = (n: string) => { const w = String(n || '').trim().split(/\s+/); return n.length <= 13 ? n : (w.length >= 2 && `${w[0]} ${w[1]}`.length <= 14 ? `${w[0]} ${w[1]}` : w[0].slice(0, 12)); };

// deno-lint-ignore no-explicit-any
function mapAfEvent(fx: any, odd: OddsEntry | null) {
  const id = String(fx?.fixture?.id || ''), d = String(fx?.fixture?.date || '');
  const lid = Number(fx?.league?.id || 0), slug = AF_ID_TO_SLUG.get(lid) || `af.${lid || 'other'}`;
  const status = afStatus(fx?.fixture?.status, d);
  const country = String(fx?.league?.country || '');
  const h = fx?.teams?.home || {}, a = fx?.teams?.away || {};
  return {
    id, date: d, _leagueSlug: slug, _leagueName: String(fx?.league?.name || slug),
    _leagueCountry: country, _leagueFlag: flagForCountry(country), _leagueLogo: String(fx?.league?.logo || ''), _provider: 'api_football', status,
    competitions: [{
      id, date: d, status, venue: { fullName: String(fx?.fixture?.venue?.name || '') },
      competitors: [
        { homeAway: 'home', score: fx?.goals?.home ?? '' , team: { id: String(h.id || ''), displayName: String(h.name || 'Home'), shortDisplayName: shortName(String(h.name || 'Home')), abbreviation: String(h.name || 'HOM').slice(0, 3).toUpperCase(), logo: String(h.logo || '') } },
        { homeAway: 'away', score: fx?.goals?.away ?? '' , team: { id: String(a.id || ''), displayName: String(a.name || 'Away'), shortDisplayName: shortName(String(a.name || 'Away')), abbreviation: String(a.name || 'AWY').slice(0, 3).toUpperCase(), logo: String(a.logo || '') } }
      ],
      odds: odd ? [odd] : []
    }]
  };
}

const STAT_MAP: Record<string, string> = {
  'Ball Possession': 'possessionPct', 'Corner Kicks': 'wonCorners', 'Total Shots': 'totalShots',
  'Shots on Goal': 'shotsOnTarget', 'Blocked Shots': 'blockedShots', 'Offsides': 'offsides',
  'Yellow Cards': 'yellowCards', 'Red Cards': 'redCards', 'Fouls': 'foulsCommitted',
  'Goalkeeper Saves': 'saves', 'Total passes': 'totalPasses', 'Passes accurate': 'accuratePasses'
};

// deno-lint-ignore no-explicit-any
function mapAfSummary(fx: any, odd: OddsEntry | null) {
  const id = String(fx?.fixture?.id || ''), d = String(fx?.fixture?.date || ''), status = afStatus(fx?.fixture?.status, d);
  const h = fx?.teams?.home || {}, a = fx?.teams?.away || {}, hId = String(h.id || ''), aId = String(a.id || '');
  // deno-lint-ignore no-explicit-any
  const boxscoreTeams = (Array.isArray(fx?.statistics) ? fx.statistics : []).map((t: any) => ({
    team: { id: String(t?.team?.id || ''), displayName: String(t?.team?.name || '') },
    homeAway: String(t?.team?.id || '') === hId ? 'home' : 'away',
    // deno-lint-ignore no-explicit-any
    statistics: (Array.isArray(t?.statistics) ? t.statistics : []).filter((s: any) => STAT_MAP[s?.type] && s?.value !== null && s?.value !== undefined)
      // deno-lint-ignore no-explicit-any
      .map((s: any) => ({ name: STAT_MAP[s.type], displayValue: String(s.value).replace('%', '').trim() }))
  }));
  const rawEv = Array.isArray(fx?.events) ? fx.events : [];
  // deno-lint-ignore no-explicit-any
  const keyEvents = rawEv.map((ev: any) => {
    const el = ev?.time?.elapsed ?? 0, clk = `${el}${ev?.time?.extra ? `+${ev.time.extra}` : ''}'`;
    const isGoal = /^goal$/i.test(String(ev?.type || '')), det = String(ev?.detail || ev?.type || '');
    const p = String(ev?.player?.name || ''), as = String(ev?.assist?.name || '');
    const txt = [det, p, as ? `(ast: ${as})` : ''].filter(Boolean).join(' • ');
    return { clock: { displayValue: clk }, period: { number: el <= 45 ? 1 : 2 }, type: { text: isGoal ? 'Goal' : det }, scoringPlay: isGoal, team: { id: String(ev?.team?.id || ''), displayName: String(ev?.team?.name || '') }, shortText: txt, text: txt, participants: p ? [{ athlete: { displayName: p } }] : [] };
  });
  // deno-lint-ignore no-explicit-any
  const commentary = rawEv.map((ev: any) => {
    const el = ev?.time?.elapsed ?? 0, clk = `${el}${ev?.time?.extra ? `+${ev.time.extra}` : ''}'`;
    const tn = String(ev?.team?.name || ''), pn = String(ev?.player?.name || ''), ty = String(ev?.type || ''), det = String(ev?.detail || ty);
    let text = `${det} (${tn})`;
    if (/^goal$/i.test(ty)) text = `Goal! ${pn || tn} (${tn}) — ${det}.`;
    else if (/yellow card/i.test(det)) text = `Yellow card for ${pn || tn} (${tn}).`;
    else if (/red card/i.test(det)) text = `Red card for ${pn || tn} (${tn}).`;
    else if (/var/i.test(ty) || /\bvar\b/i.test(det)) text = `VAR Review: ${det} (${tn}).`;
    return { time: { displayValue: clk }, play: { period: { number: el <= 45 ? 1 : 2 } }, text };
  });
  // deno-lint-ignore no-explicit-any
  const pStats = new Map<string, any>();
  for (const tp of Array.isArray(fx?.players) ? fx.players : []) {
    for (const pl of Array.isArray(tp?.players) ? tp.players : []) {
      const s = pl?.statistics?.[0];
      if (pl?.player?.id && s) pStats.set(String(pl.player.id), { g: s?.goals?.total || 0, a: s?.goals?.assists || 0, sot: s?.shots?.on || 0, y: s?.cards?.yellow || 0, r: s?.cards?.red || 0 });
    }
  }
  // deno-lint-ignore no-explicit-any
  const rosters = (Array.isArray(fx?.lineups) ? fx.lineups : []).map((lu: any) => {
    // deno-lint-ignore no-explicit-any
    const mp = (it: any, starter: boolean) => {
      const p = it?.player || {}, st = pStats.get(String(p.id || '')) || { g: 0, a: 0, sot: 0, y: 0, r: 0 };
      return { athlete: { displayName: String(p.name || 'Player') }, position: { abbreviation: String(p.pos || '') }, jersey: String(p.number ?? ''), starter, stats: [{ name: 'totalGoals', displayValue: String(st.g) }, { name: 'goalAssists', displayValue: String(st.a) }, { name: 'shotsOnTarget', displayValue: String(st.sot) }, { name: 'yellowCards', displayValue: String(st.y) }, { name: 'redCards', displayValue: String(st.r) }] };
    };
    return {
      team: { id: String(lu?.team?.id || ''), displayName: String(lu?.team?.name || '') },
      homeAway: String(lu?.team?.id || '') === hId ? 'home' : 'away',
      formation: String(lu?.formation || ''),
      // deno-lint-ignore no-explicit-any
      roster: [...(lu?.startXI || []).map((x: any) => mp(x, true)), ...(lu?.substitutes || []).map((x: any) => mp(x, false))]
    };
  });
  return {
    header: { competitions: [{ id, status, competitors: [
      { homeAway: 'home', score: fx?.goals?.home ?? '', team: { id: hId, displayName: String(h.name || 'Home'), abbreviation: String(h.name || 'HOM').slice(0, 3).toUpperCase(), logo: String(h.logo || ''), logos: h.logo ? [{ href: String(h.logo) }] : [] } },
      { homeAway: 'away', score: fx?.goals?.away ?? '', team: { id: aId, displayName: String(a.name || 'Away'), abbreviation: String(a.name || 'AWY').slice(0, 3).toUpperCase(), logo: String(a.logo || ''), logos: a.logo ? [{ href: String(a.logo) }] : [] } }
    ], odds: odd ? [odd] : [] }] },
    gameInfo: { venue: { fullName: String(fx?.fixture?.venue?.name || '') } },
    boxscore: { teams: boxscoreTeams }, keyEvents, commentary, rosters, odds: odd ? [odd] : [], _provider: 'api_football'
  };
}

// deno-lint-ignore no-explicit-any
function mapAfStandings(node: any) {
  const rows = Array.isArray(node?.league?.standings?.[0]) ? node.league.standings[0] : [];
  // deno-lint-ignore no-explicit-any
  const entries = rows.map((r: any) => ({
    team: { id: String(r?.team?.id || ''), displayName: String(r?.team?.name || 'Team'), shortDisplayName: shortName(String(r?.team?.name || 'Team')), abbreviation: String(r?.team?.name || 'T').slice(0, 3).toUpperCase(), logo: String(r?.team?.logo || ''), logos: r?.team?.logo ? [{ href: String(r.team.logo) }] : [] },
    stats: [
      { name: 'rank', displayValue: String(r?.rank || 0) }, { name: 'gamesPlayed', displayValue: String(r?.all?.played || 0) },
      { name: 'wins', displayValue: String(r?.all?.win || 0) }, { name: 'ties', displayValue: String(r?.all?.draw || 0) },
      { name: 'losses', displayValue: String(r?.all?.lose || 0) }, { name: 'pointsFor', displayValue: String(r?.all?.goals?.for || 0) },
      { name: 'pointsAgainst', displayValue: String(r?.all?.goals?.against || 0) }, { name: 'pointDifferential', displayValue: String(r?.goalsDiff || 0) },
      { name: 'points', displayValue: String(r?.points || 0) }
    ]
  }));
  return { children: [{ standings: { seasonDisplayName: String(node?.league?.season || ''), entries } }], _provider: 'api_football' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { ok: false, error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!supabaseUrl || !serviceKey) return json(req, { ok: false, error: 'Server not configured' }, 500);

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return json(req, { ok: false, error: 'UNAUTHORIZED_AUTH_REQUIRED' }, 401);

  const callerClient = createClient(supabaseUrl, anonKey || serviceKey, {
    global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: uData, error: uErr } = await callerClient.auth.getUser();
  const caller = uData?.user;
  if (uErr || !caller) return json(req, { ok: false, error: 'UNAUTHORIZED_INVALID_SESSION' }, 401);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  let isPro = (caller.email || '').toLowerCase() === BOOTSTRAP_PRO_EMAIL && Boolean(caller.email_confirmed_at);
  if (!isPro) {
    const { data: rr } = await admin.from('user_roles').select('admin_tier, disabled').eq('user_id', caller.id).maybeSingle();
    isPro = Boolean(rr) && !rr.disabled && rr.admin_tier === 'pro';
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '').trim().toLowerCase();
  const league = String(body?.league || '').trim();
  const forceFresh = Boolean(body?.forceFresh);

  const { data: settingsRow } = await admin.from('sportsbook_settings')
    .select('enabled, visible_to_users, maintenance_mode, provider_mode').eq('id', 'default').maybeSingle();
  const { data: secretsRow } = await admin.from('sportsbook_provider_secrets')
    .select('provider_type, sports_api_key, live_api_key, sports_base_url, live_base_url').eq('id', 'default').maybeSingle();

  const envAf = (Deno.env.get('APIFOOTBALL_KEY') || Deno.env.get('API_FOOTBALL_KEY') || '').trim();
  const envOdds = (Deno.env.get('THE_ODDS_API_KEY') || '').trim();
  const envFd = (Deno.env.get('FOOTBALL_DATA_KEY') || '').trim();
  const envOr = (Deno.env.get('ODDSRELAY_KEY') || '').trim();
  const rawS = String(secretsRow?.sports_api_key || '').trim();
  const rawL = String(secretsRow?.live_api_key || '').trim();
  const providerType = String(secretsRow?.provider_type || (envOr ? 'oddsrelay' : (envAf ? 'api_football' : 'espn_public')));
  const orKey = envOr || (providerType === 'oddsrelay' ? (rawS || rawL) : '');
  const orBase = (providerType === 'oddsrelay' ? (normalizeHttpsBaseUrl(secretsRow?.sports_base_url) || normalizeHttpsBaseUrl(secretsRow?.live_base_url)) : '') || DEFAULT_ODDSRELAY_BASE;
  const afKey = (providerType === 'api_football' ? (rawL || rawS) : '') || envAf;
  const afBase = normalizeHttpsBaseUrl(secretsRow?.live_base_url) || normalizeHttpsBaseUrl(secretsRow?.sports_base_url) || DEFAULT_AF_BASE;
  const activeS = rawS || envOr || envOdds || envAf;
  const activeL = rawL || (providerType === 'api_football' ? rawS : '') || envOr || envAf || envFd;

  const log = (prov: string, ep: string, lg: string, code: number, ms: number, hit: boolean, liveCnt: number | null, err: string | null) => {
    admin.from('sportsbook_provider_logs').insert({
      provider: prov, endpoint_action: ep, league_slug: lg || 'system',
      status_code: code, latency_ms: ms, cache_hit: hit,
      live_match_count: liveCnt, error_msg: err ? err.slice(0, 290) : null
    }).then(() => {}).catch(() => {});
  };

  // --- PRO: Save keys & normalized URLs (NEVER blocked by league/status probes) ---
  if (action === 'save_provider_config' || action === 'save_keys') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    const allowedTypes = new Set(['auto', 'espn_public', 'oddsrelay', 'api_football', 'the_odds_api', 'football_data_org', 'custom']);
    const pType = allowedTypes.has(String(body?.provider_type || '')) ? String(body.provider_type) : 'espn_public';
    const nextSUrl = normalizeHttpsBaseUrl(body?.sports_base_url) || (pType === 'oddsrelay' ? DEFAULT_ODDSRELAY_BASE : (pType === 'api_football' ? DEFAULT_AF_BASE : ''));
    const nextLUrl = normalizeHttpsBaseUrl(body?.live_base_url) || (pType === 'oddsrelay' ? DEFAULT_ODDSRELAY_BASE : (pType === 'api_football' ? DEFAULT_AF_BASE : ''));
    const warnings: string[] = [];
    if (body?.sports_base_url && !/^https:\/\//i.test(String(body.sports_base_url).trim())) warnings.push('sports_base_url auto-normalized to HTTPS');
    if (body?.live_base_url && !/^https:\/\//i.test(String(body.live_base_url).trim())) warnings.push('live_base_url auto-normalized to HTTPS');

    const patch: Record<string, unknown> = { id: 'default', provider_type: pType, sports_base_url: nextSUrl, live_base_url: nextLUrl, updated_by: caller.id };
    if (typeof body?.sports_api_key === 'string' && body.sports_api_key.trim()) patch.sports_api_key = body.sports_api_key.trim().slice(0, 256);
    else if (body?.clear_sports_key === true) patch.sports_api_key = '';
    if (typeof body?.live_api_key === 'string' && body.live_api_key.trim()) patch.live_api_key = body.live_api_key.trim().slice(0, 256);
    else if (body?.clear_live_key === true) patch.live_api_key = '';

    const { error: upErr } = await admin.from('sportsbook_provider_secrets').upsert(patch, { onConflict: 'id' });
    if (upErr) return json(req, { ok: false, error: upErr.message }, 400);
    memCache.clear();
    const pMode = body?.provider_mode === 'demo' ? 'demo' : (body?.provider_mode === 'live' ? 'live' : null);
    await admin.from('sportsbook_settings').update(pMode ? { provider_mode: pMode, provider_primary: pType } : { provider_primary: pType }).eq('id', 'default');

    const finalS = (patch.sports_api_key as string | undefined) ?? rawS;
    const finalL = (patch.live_api_key as string | undefined) ?? rawL;
    const sSet = isSet(finalS || (pType === 'oddsrelay' ? envOr : '') || envOdds || (pType === 'api_football' ? envAf : ''));
    const lSet = isSet(finalL || (pType === 'oddsrelay' ? (finalS || envOr) : '') || (pType === 'api_football' ? finalS : '') || envAf || envFd);
    log(pType, 'save_keys', 'system', 200, 1, false, null, warnings.length ? warnings.join('; ') : null);
    return json(req, {
      ok: true, saved: true, provider_type: pType, warnings,
      sports_base_url: nextSUrl, live_base_url: nextLUrl,
      sports_key_set: sSet, sports_key_configured: sSet, sports_key_hint: hint4(finalS || envOr || envOdds || envAf),
      live_key_set: lSet, live_key_configured: lSet, live_key_hint: hint4(finalL || (pType === 'oddsrelay' ? (finalS || envOr) : '') || (pType === 'api_football' ? finalS : '') || envAf || envFd),
      oddsrelay_ready: isSet(envOr || (pType === 'oddsrelay' ? (finalS || finalL) : '')),
      secret_rotation_cmd: pType === 'oddsrelay'
        ? 'supabase secrets set ODDSRELAY_KEY="YOUR_KEY"'
        : 'supabase secrets set APIFOOTBALL_KEY="YOUR_KEY"'
    }, 200);
  }

  // --- PRO: Masked status only (never returns plaintext secrets) ---
  if (action === 'get_provider_status') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    const sSet = isSet(activeS), lSet = isSet(activeL);
    const defaultUrl = providerType === 'oddsrelay'
      ? DEFAULT_ODDSRELAY_BASE
      : (providerType === 'api_football' ? DEFAULT_AF_BASE : '');
    return json(req, {
      ok: true, provider_type: providerType, provider_mode: settingsRow?.provider_mode || 'live',
      sports_base_url: normalizeHttpsBaseUrl(secretsRow?.sports_base_url) || defaultUrl,
      live_base_url: normalizeHttpsBaseUrl(secretsRow?.live_base_url) || defaultUrl,
      sports_key_configured: sSet, sports_key_set: sSet, sports_key_hint: hint4(rawS || activeS),
      live_key_configured: lSet, live_key_set: lSet, live_key_hint: hint4(rawL || (providerType === 'api_football' ? rawS : '') || activeL),
      api_football_ready: isSet(afKey),
      oddsrelay_ready: isSet(orKey),
      env_keys: { oddsrelay: isSet(envOr), api_football: isSet(envAf), the_odds_api: isSet(envOdds), football_data_org: isSet(envFd) }
    }, 200);
  }

  // Helper to persist OddsRelay sync state (tokens/ETag/cursor)
  const persistOrSync = async (syncKey: string, endpoint: string, etag: string | null, status: number, tokens: { cost: number | null; remaining: number | null; limit: number | null; resetAt: string | null }, err: string | null, nextCursor: string | null = null) => {
    try {
      await admin.from('oddsrelay_sync_state').upsert({
        sync_key: syncKey, endpoint, etag, next_cursor: nextCursor,
        tokens_last_cost: tokens.cost, tokens_remaining: tokens.remaining,
        tokens_limit: tokens.limit, tokens_reset_at: tokens.resetAt,
        last_status: status, last_error: err ? err.slice(0, 290) : null,
        last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString()
      }, { onConflict: 'sync_key' });
    } catch { /* table may not exist before migration 16 */ }
  };

  // --- PRO: OddsRelay v2 Health (api.oddsrelay.io/v2/health requires Authorization: Bearer) ---
  if (action === 'oddsrelay_health') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(orKey)) {
      return json(req, {
        ok: false, status: 'NOT_SET', key_configured: false, base_url: orBase,
        error: 'ODDSRELAY_KEY_NOT_CONFIGURED',
        hint: 'Add ODDSRELAY_KEY in Supabase Edge Function Secrets (supabase secrets set ODDSRELAY_KEY="...").'
      }, 200);
    }
    const r = await fetchOddsRelay(orBase, '/v2/health', orKey, { requireAuth: true, timeoutMs: 8000 });
    log('oddsrelay', 'health', 'system', r.status, r.latencyMs, false, null, r.error || null);
    return json(req, {
      ok: r.ok, status: r.status, latency_ms: r.latencyMs,
      key_configured: true, base_url: orBase,
      tokens: r.tokens, data: r.json, error: r.error || null
    }, 200);
  }

  // --- PRO: OddsRelay v2 Full Global Discovery & Coverage Audit (0-token lookup endpoints) ---
  if (action === 'oddsrelay_discover') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(orKey)) {
      return json(req, {
        ok: false, status: 'NOT_SET',
        error: 'ODDSRELAY_KEY_NOT_CONFIGURED',
        hint: 'Add ODDSRELAY_KEY in Supabase Edge Function Secrets (supabase secrets set ODDSRELAY_KEY="...").'
      }, 200);
    }
    const [sportsRes, regionsRes, booksRes, covRes, healthRes] = await Promise.all([
      fetchOddsRelayPaged(orBase, '/v2/sports', orKey, { arrayKeys: ['sports'], maxPages: 20 }),
      fetchOddsRelay(orBase, '/v2/regions', orKey, { timeoutMs: 10000 }),
      fetchOddsRelayPaged(orBase, '/v2/bookmakers', orKey, { arrayKeys: ['bookmakers'], maxPages: 12 }),
      fetchOddsRelay(orBase, '/v2/coverage', orKey, { timeoutMs: 12000 }),
      fetchOddsRelay(orBase, '/v2/health', orKey, { requireAuth: true, timeoutMs: 8000 })
    ]);

    const rawSports = sportsRes.items as Array<Record<string, unknown>>;
    const footballSports = rawSports.filter(isFootballSport);
    const rawRegions = extractArray(regionsRes.json, 'regions');
    const rawBooks = booksRes.items as Array<Record<string, unknown>>;

    const regionCodes: string[] = rawRegions.map((rg) => String(typeof rg === 'string' ? rg : (rg?.code ?? rg?.key ?? rg?.region ?? ''))).filter(Boolean);
    const regionParam = String(body?.region || (regionCodes.includes('global') ? 'global' : (regionCodes.slice(0, 3).join(',') || 'uk,eu,us')));

    // Discover events (free paged endpoint) across soccer competitions + track event states
    const evMap = new Map<string, Record<string, unknown>>();
    const [evRes, stateRes] = await Promise.all([
      fetchOddsRelayPaged(orBase, `/v2/events?sports=soccer&region=${encodeURIComponent(regionParam)}`, orKey, { arrayKeys: ['events'], maxPages: 20 }),
      fetchOddsRelay(orBase, `/v2/events/state?region=${encodeURIComponent(regionParam)}`, orKey, { timeoutMs: 10000 })
    ]);
    const stateItems = stateRes.ok ? extractArray(stateRes.json, 'states', 'events') : [];
    const stateByEventId = new Map<string, string>();
    for (const si of stateItems as Array<Record<string, unknown>>) {
      const sid = String(si?.id ?? si?.event_id ?? '').trim();
      const sVal = String(si?.state ?? si?.status ?? '').trim().toLowerCase();
      if (sid && sVal) stateByEventId.set(sid, sVal);
    }

    const compLiveCount = new Map<string, number>();
    const compUpCount = new Map<string, number>();
    let endedFilteredCount = 0;
    for (const rawEv of evRes.items as Array<Record<string, unknown>>) {
      const id = String(rawEv?.id ?? rawEv?.event_id ?? '').trim();
      if (!id || evMap.has(id)) continue;
      evMap.set(id, rawEv);
      const ck = String(rawEv?.sport_key ?? rawEv?.sport ?? rawEv?.competition ?? '');
      const mergedState = stateByEventId.get(id) || String(rawEv?.state ?? rawEv?.status ?? '').toLowerCase();
      if (/post|finished|complete|ended|settled|gone|cancel/.test(mergedState)) {
        endedFilteredCount++;
        continue;
      }
      const isLv = (!stateByEventId.has(id) && Boolean(rawEv?.in_play)) || /live|in_play|inplay|started|1h|2h|ht/.test(mergedState);
      if (ck) {
        if (isLv) compLiveCount.set(ck, (compLiveCount.get(ck) || 0) + 1);
        else compUpCount.set(ck, (compUpCount.get(ck) || 0) + 1);
      }
    }

    // Build normalized global football competition catalog
    const compRows = footballSports.map((s) => {
      const key = String(s.key ?? s.sport_key ?? s.id ?? '').trim();
      const title = String(s.title ?? s.name ?? key).trim();
      const { country, region } = inferCountryFromSport(key, title, String(s.country ?? ''));
      const liveCnt = compLiveCount.get(key) || 0;
      const upCnt = compUpCount.get(key) || 0;
      const avail = (liveCnt + upCnt) > 0 ? 'available_with_events' : 'available_no_events';
      return {
        competition_key: key,
        sport_group: 'Soccer',
        country,
        country_region: region,
        title,
        active: s.active !== false,
        availability_status: avail,
        has_live_events: liveCnt > 0,
        has_upcoming_events: upCnt > 0,
        live_event_count: liveCnt,
        upcoming_event_count: upCnt,
        available_markets: extractArray(s.markets, 'markets').map(String),
        regions: Array.isArray(s.regions) ? s.regions.map(String) : [],
        bookmakers: Array.isArray(s.bookmakers) ? s.bookmakers.map(String) : [],
        last_synced_at: new Date().toISOString()
      };
    });

    const countriesSet = new Set(compRows.map((c) => c.country));
    const priorityReport = buildPriorityCoverageReport(compRows, {
      discoveryErrorStatus: !sportsRes.ok ? sportsRes.status : null,
      discoveryError: !sportsRes.ok ? sportsRes.error : null
    });
    const marketKeysSet = new Set<string>();
    for (const c of compRows) {
      for (const mk of c.available_markets) {
        const cls = classifyFootballMarket(mk);
        if (!cls.blocked) marketKeysSet.add(cls.key);
      }
    }
    const covMarkets = extractArray((covRes.json as Record<string, unknown>)?.markets, 'markets');
    for (const mk of covMarkets) {
      const k = typeof mk === 'string' ? mk : String((mk as Record<string, unknown>)?.key ?? '');
      if (k) {
        const cls = classifyFootballMarket(k);
        if (!cls.blocked) marketKeysSet.add(cls.key);
      }
    }
    const marketAvailability = summarizeMarketAvailability(marketKeysSet);

    const regionRows = rawRegions.map((rg) => {
      const code = String(typeof rg === 'string' ? rg : (rg?.code ?? rg?.key ?? rg?.region ?? '')).trim();
      const name = String(typeof rg === 'string' ? rg : (rg?.name ?? rg?.title ?? code)).trim();
      return { region_code: code, name, scope: code.toLowerCase() === 'global' ? 'global' : 'regional', authorized: true, last_synced_at: new Date().toISOString() };
    }).filter((r) => r.region_code);

    const bookRows = rawBooks.map((bk) => {
      const key = String(bk?.key ?? bk?.id ?? '').trim();
      const bRegions = Array.isArray(bk?.regions) ? bk.regions.map(String) : (bk?.region ? [String(bk.region)] : []);
      return {
        bookmaker_key: key,
        title: String(bk?.title ?? bk?.name ?? key).trim(),
        region_codes: bRegions,
        is_global: Boolean(bk?.global || bk?.is_global || bRegions.includes('global')),
        is_exchange: Boolean(bk?.exchange || bk?.is_exchange || /exchange|betfair|smarkets|matchbook/i.test(String(bk?.title || key))),
        active: bk?.active !== false,
        last_synced_at: new Date().toISOString()
      };
    }).filter((b) => b.bookmaker_key);

    const latestTokens = combineTokenUsage([
      healthRes.tokens,
      sportsRes.tokens,
      regionsRes.tokens,
      booksRes.tokens,
      covRes.tokens,
      evRes.tokens,
      stateRes.tokens
    ]);
    const endpointStatus = {
      health: { ok: healthRes.ok, status: healthRes.status, error: healthRes.error || null },
      sports: { ok: sportsRes.ok, status: sportsRes.status, pages: sportsRes.pages, truncated: sportsRes.truncated, partial: sportsRes.partial, error: sportsRes.error || null },
      regions: { ok: regionsRes.ok, status: regionsRes.status, error: regionsRes.error || null },
      bookmakers: { ok: booksRes.ok, status: booksRes.status, pages: booksRes.pages, truncated: booksRes.truncated, partial: booksRes.partial, error: booksRes.error || null },
      coverage: { ok: covRes.ok, status: covRes.status, error: covRes.error || null },
      events: { ok: evRes.ok, status: evRes.status, pages: evRes.pages, truncated: evRes.truncated, partial: evRes.partial, error: evRes.error || null },
      events_state: { ok: stateRes.ok, status: stateRes.status, count: stateItems.length, error: stateRes.error || null }
    };
    const totalLive = [...compLiveCount.values()].reduce((a, b) => a + b, 0);
    const totalUp = [...compUpCount.values()].reduce((a, b) => a + b, 0);
    const anyTruncated = Boolean(sportsRes.truncated || booksRes.truncated || evRes.truncated);
    const providerStatus = !sportsRes.ok ? ((sportsRes.status === 401 || sportsRes.status === 403) ? 'permission_restricted' : 'api_error') : (healthRes.ok ? 'healthy' : 'degraded');

    // Best-effort persist to Supabase catalog & audit tables (requires migration 16)
    try {
      if (regionRows.length) await admin.from('oddsrelay_regions').upsert(regionRows, { onConflict: 'region_code' });
      if (bookRows.length) await admin.from('oddsrelay_bookmakers').upsert(bookRows, { onConflict: 'bookmaker_key' });
      if (compRows.length) await admin.from('oddsrelay_competitions').upsert(compRows, { onConflict: 'competition_key' });
      await admin.from('oddsrelay_coverage_audits').insert({
        triggered_by: 'discovery',
        provider_status: providerStatus,
        total_countries: countriesSet.size,
        total_competitions: compRows.length,
        available_with_events: compRows.filter((c) => c.availability_status === 'available_with_events').length,
        available_no_events: compRows.filter((c) => c.availability_status === 'available_no_events').length,
        priority_available: priorityReport.available_with_events + priorityReport.available_no_events,
        priority_unavailable: priorityReport.unavailable,
        live_event_count: totalLive,
        upcoming_event_count: totalUp,
        regions_count: regionRows.length,
        bookmakers_count: bookRows.length,
        global_bookmakers_count: bookRows.filter((b) => b.is_global).length,
        market_keys: [...marketKeysSet],
        tokens_cost: latestTokens.cost ?? 0,
        tokens_remaining: latestTokens.remaining ?? null,
        summary: {
          priority_report: priorityReport,
          endpoint_status: endpointStatus,
          market_availability: marketAvailability,
          events_state_count: stateItems.length,
          ended_filtered_count: endedFilteredCount,
          sports_truncated: sportsRes.truncated,
          bookmakers_truncated: booksRes.truncated,
          events_truncated: evRes.truncated,
          truncated: anyTruncated,
          region_param: regionParam,
          correlated_pricing_supported: false
        }
      });
    } catch { /* non-blocking before migration 16 */ }

    const firstErr = sportsRes.error || evRes.error || regionsRes.error || booksRes.error || null;
    await persistOrSync('discover:football', '/v2/sports,/v2/events,/v2/regions,/v2/bookmakers,/v2/coverage,/v2/events/state', sportsRes.etag, sportsRes.status, latestTokens, firstErr);
    log('oddsrelay', 'discover', 'global', sportsRes.status, healthRes.latencyMs, false, totalLive, firstErr);

    return json(req, {
      ok: sportsRes.ok,
      provider: 'oddsrelay',
      provider_status: providerStatus,
      error: !sportsRes.ok ? (sportsRes.error || `ODDSRELAY_HTTP_${sportsRes.status}`) : null,
      correlated_pricing_supported: false,
      bet_builder_real_money_allowed: false,
      total_countries: countriesSet.size,
      total_competitions: compRows.length,
      available_with_events: compRows.filter((c) => c.availability_status === 'available_with_events').length,
      available_no_events: compRows.filter((c) => c.availability_status === 'available_no_events').length,
      live_event_count: totalLive,
      upcoming_event_count: totalUp,
      ended_filtered_count: endedFilteredCount,
      events_state_count: stateItems.length,
      sports_truncated: sportsRes.truncated,
      bookmakers_truncated: booksRes.truncated,
      events_truncated: evRes.truncated,
      truncated: anyTruncated,
      endpoint_status: endpointStatus,
      market_availability: marketAvailability,
      regions: regionRows,
      bookmakers_total: bookRows.length,
      global_bookmakers: bookRows.filter((b) => b.is_global).length,
      bookmakers: bookRows.slice(0, 120),
      market_keys: [...marketKeysSet],
      competitions: compRows.slice(0, 500),
      priority_report: priorityReport,
      tokens: latestTokens,
      synced_at: new Date().toISOString()
    }, 200);
  }

  // --- PRO: OddsRelay quote=true cost preview BEFORE expensive raw odds calls ---
  if (action === 'oddsrelay_quote') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(orKey)) return json(req, { ok: false, error: 'ODDSRELAY_KEY_NOT_CONFIGURED' }, 200);
    const region = String(body?.region || 'global').replace(/[^a-z0-9,_-]/gi, '').slice(0, 64) || 'global';
    const sports = String(body?.sports || 'soccer').replace(/[^a-z0-9,_-]/gi, '').slice(0, 128) || 'soccer';
    const markets = String(body?.markets || 'h2h,totals').replace(/[^a-z0-9,_-]/gi, '').slice(0, 256) || 'h2h';
    const inPlay = body?.in_play ? `&in_play=${encodeURIComponent(String(body.in_play))}` : '';
    const r = await fetchOddsRelay(orBase, `/v2/odds/raw?quote=true&region=${encodeURIComponent(region)}&sports=${encodeURIComponent(sports)}&markets=${encodeURIComponent(markets)}${inPlay}`, orKey);
    log('oddsrelay', 'quote', sports, r.status, r.latencyMs, false, null, r.error || null);
    return json(req, { ok: r.ok, status: r.status, tokens: r.tokens, quote: r.json, error: r.error || null }, 200);
  }

  // --- OddsRelay event state changes (updated-since synchronization) ---
  if (action === 'oddsrelay_changes') {
    if (!isSet(orKey)) return json(req, { ok: false, error: 'ODDSRELAY_KEY_NOT_CONFIGURED' }, 200);
    const since = String(body?.since || '').trim().slice(0, 64);
    const qs = since ? `?since=${encodeURIComponent(since)}` : '';
    const r = await fetchOddsRelay(orBase, `/v2/events/changes${qs}`, orKey);
    return json(req, { ok: r.ok, status: r.status, tokens: r.tokens, data: r.json, error: r.error || null }, 200);
  }

  // --- OddsRelay single-event raw odds (ALL available markets for that match) ---
  if (action === 'oddsrelay_event_odds') {
    if (!isSet(orKey)) return json(req, { ok: false, error: 'ODDSRELAY_KEY_NOT_CONFIGURED' }, 200);
    const evId = String(body?.eventId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    if (!evId) return json(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400);
    const expectedState = String(body?.event_state || body?.state || '').trim().toLowerCase().slice(0, 32);
    const ck = `or:evodd:${evId}`;
    const rawCached = getCache(ck) as { etag: string | null; state?: string; data: unknown } | null;
    const cached = (!forceFresh && rawCached && (!expectedState || !rawCached.state || rawCached.state === expectedState)) ? rawCached : null;
    const r = await fetchOddsRelay(orBase, `/v2/odds/event/${encodeURIComponent(evId)}`, orKey, { etag: cached?.etag || null });
    if (r.notModified && cached) {
      return json(req, { ok: true, provider: 'oddsrelay', not_modified: true, cached: true, tokens: r.tokens, data: cached.data }, 200, 10);
    }
    if (!r.ok) return json(req, { ok: false, provider: 'oddsrelay', error: r.error, status: r.status, tokens: r.tokens }, 200);
    const foundMarkets = new Set<string>();
    const mapped = mapOddsRelayEventToNovaBet(r.json, foundMarkets, expectedState);
    const nextState = mapped?.status?.type?.state || expectedState || '';
    setCache(ck, { etag: r.etag, state: nextState, data: mapped }, nextState === 'in' ? 10000 : 20000);
    await persistOrSync(ck, `/v2/odds/event/${evId}`, r.etag, r.status, r.tokens, null);
    return json(req, {
      ok: true, provider: 'oddsrelay', cached: false, etag: r.etag, tokens: r.tokens,
      market_keys: [...foundMarkets], market_availability: summarizeMarketAvailability(foundMarkets),
      correlated_pricing_supported: false, data: mapped
    }, 200, 10);
  }

  // --- PRO: Validate API-Football key against /status (0 quota). Optional league probe is WARNING only. ---
  if (action === 'check_key' || action === 'status' || action === 'test_api_football') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(afKey)) {
      return json(req, { ok: false, status: 'NOT_SET', error: 'API_FOOTBALL_KEY_NOT_CONFIGURED' }, 200);
    }
    const base = normalizeHttpsBaseUrl(body?.base_url) || afBase;
    const st = await fetchAf(base, '/status', afKey, 9000);
    // deno-lint-ignore no-explicit-any
    const resp = (st.json?.response || {}) as any;
    log('api_football', 'check_key', 'system', st.status, st.latencyMs, false, null, st.error || null);
    if (!st.ok) {
      return json(req, { ok: false, status: 'KEY_ERROR', http_status: st.status, latency_ms: st.latencyMs, base_url: base, error: st.error || `HTTP_${st.status}`, fallback_recommended: true }, 200);
    }
    const warnings: string[] = [];
    const probeSlug = String(body?.probeLeague || '').trim();
    if (probeSlug && AF_LEAGUE_IDS[probeSlug]) {
      const pr = await fetchAf(base, `/standings?league=${AF_LEAGUE_IDS[probeSlug]}&season=${leagueSeason(probeSlug)}`, afKey, 8000);
      if (!pr.ok) warnings.push(`League probe (${probeSlug}) restricted/warn: ${pr.error}`);
      log('api_football', 'probe_league', probeSlug, pr.status, pr.latencyMs, false, null, pr.error || null);
    } else if (probeSlug) {
      warnings.push(`Unknown probe league "${probeSlug}" ignored (key /status is valid).`);
    }
    return json(req, {
      ok: true, status: warnings.length ? 'WARNING' : 'READY', http_status: st.status, latency_ms: st.latencyMs, base_url: base,
      subscription: { plan: resp?.subscription?.plan || 'Unknown', active: Boolean(resp?.subscription?.active), end: resp?.subscription?.end || '' },
      requests: { current: Number(resp?.requests?.current || 0), limit_day: Number(resp?.requests?.limit_day || 0) },
      warnings
    }, 200);
  }

  // --- PRO: List ALL leagues available in the configured API-Football key (cached 6h) ---
  if (action === 'list_leagues') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(afKey)) {
      return json(req, { ok: false, error: 'API_FOOTBALL_KEY_NOT_CONFIGURED', leagues: [] }, 200);
    }
    const ck = 'af:leagues:current';
    let rawJson = getCache(ck, forceFresh ? 60000 : 0) as Record<string, unknown> | null;
    if (!rawJson) {
      const r = await fetchAf(afBase, '/leagues?current=true', afKey, 12000);
      log('api_football', 'list_leagues', 'all', r.status, r.latencyMs, false, null, r.error || null);
      if (!r.ok || !Array.isArray(r.json?.response)) {
        return json(req, { ok: false, error: r.error || `HTTP_${r.status}`, leagues: [] }, 200);
      }
      rawJson = r.json;
      setCache(ck, rawJson, 6 * 3600000);
    }
    // Count today's fixtures per league from cache if available
    const todayIso = toIsoDate(body?.date);
    const dayCache = (getCache(`af:day:${todayIso}`) as Record<string, unknown> | null)?.response;
    const fxCounts = new Map<number, number>();
    if (Array.isArray(dayCache)) {
      for (const fx of dayCache as Array<{ league?: { id?: number } }>) {
        const lid = Number(fx?.league?.id || 0);
        if (lid) fxCounts.set(lid, (fxCounts.get(lid) || 0) + 1);
      }
    }
    // deno-lint-ignore no-explicit-any
    const leagues = ((rawJson.response as any[]) || []).map((item) => {
      const lg = item?.league || {};
      const ct = item?.country || {};
      const lid = Number(lg.id || 0);
      const slug = AF_ID_TO_SLUG.get(lid) || `af.${lid}`;
      const seasons = Array.isArray(item?.seasons) ? item.seasons : [];
      const cur = seasons.find((s: { current?: boolean }) => s.current) || seasons[seasons.length - 1] || {};
      return {
        id: lid,
        slug,
        name: String(lg.name || slug),
        type: String(lg.type || 'League'),
        logo: String(lg.logo || ''),
        country: String(ct.name || ''),
        flag: flagForCountry(ct.name || ''),
        season: Number(cur?.year || 0),
        coverage_odds: Boolean(cur?.coverage?.odds),
        coverage_fixtures: Boolean(cur?.coverage?.fixtures?.events || cur?.coverage?.fixtures?.statistics_fixtures || true),
        today_fixtures: fxCounts.get(lid) || 0
      };
    }).sort((a, b) => {
      if (b.today_fixtures !== a.today_fixtures) return b.today_fixtures - a.today_fixtures;
      if (Number(b.coverage_odds) !== Number(a.coverage_odds)) return Number(b.coverage_odds) - Number(a.coverage_odds);
      const ca = a.country.localeCompare(b.country);
      return ca !== 0 ? ca : a.name.localeCompare(b.name);
    });
    return json(req, { ok: true, provider: 'api_football', total: leagues.length, with_odds_coverage: leagues.filter((l) => l.coverage_odds).length, leagues }, 200);
  }

  // --- PRO: Inspect real API-Football odds loaded for today (visible right inside Admin Panel!) ---
  if (action === 'list_odds_preview') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(afKey)) {
      return json(req, { ok: false, error: 'API_FOOTBALL_KEY_NOT_CONFIGURED', items: [] }, 200);
    }
    const iso = toIsoDate(body?.date);
    const liveHit = getCache('af:live') as Record<string, unknown> | null;
    const dayHit = getCache(`af:day:${iso}`) as Record<string, unknown> | null;
    const lOddsHit = getCache('af:odds_live') as Record<string, unknown> | null;
    const pOddsHit = getCache(`af:odds_day:${iso}`) as Record<string, unknown> | null;

    // Fetch live/day odds if cache is empty or forceFresh requested
    let lOdds = lOddsHit ? mapLiveOdds(lOddsHit.response) : new Map<string, OddsEntry>();
    if (!lOddsHit || forceFresh) {
      const lr = await fetchAf(afBase, '/odds/live', afKey, 9000);
      if (lr.ok && Array.isArray(lr.json?.response)) {
        setCache('af:odds_live', lr.json, 45000);
        lOdds = mapLiveOdds(lr.json.response);
      }
    }
    let pOdds = pOddsHit ? mapPrematchOdds(pOddsHit.response) : new Map<string, OddsEntry>();
    if (!pOddsHit || forceFresh) {
      const merged: unknown[] = [];
      const first = await fetchAf(afBase, `/odds?date=${iso}&page=1`, afKey, 9000);
      if (first.ok && Array.isArray(first.json?.response)) {
        merged.push(...first.json.response);
        const totPages = Math.min(8, Number((first.json?.paging as { total?: number })?.total || 1));
        for (let start = 2; start <= totPages; start += 4) {
          const batch: Promise<Awaited<ReturnType<typeof fetchAf>>>[] = [];
          for (let pg = start; pg < start + 4 && pg <= totPages; pg++) {
            batch.push(fetchAf(afBase, `/odds?date=${iso}&page=${pg}`, afKey, 9000));
          }
          const resBatch = await Promise.all(batch);
          for (const pr of resBatch) {
            if (pr.ok && Array.isArray(pr.json?.response)) merged.push(...pr.json.response);
          }
        }
      }
      if (merged.length) {
        setCache(`af:odds_day:${iso}`, { response: merged }, 15 * 60000);
        pOdds = mapPrematchOdds(merged);
      }
    }

    // Build fixture lookup map
    // deno-lint-ignore no-explicit-any
    const fxMap = new Map<string, any>();
    for (const src of [dayHit?.response, liveHit?.response]) {
      if (!Array.isArray(src)) continue;
      for (const fx of src) {
        const id = String(fx?.fixture?.id || '');
        if (id) fxMap.set(id, fx);
      }
    }

    const items: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();
    const pushItem = (id: string, odd: OddsEntry, isLiveOdd: boolean) => {
      if (seen.has(id)) return;
      seen.add(id);
      const fx = fxMap.get(id);
      const bttsM = odd.extraMarkets?.find((m) => m.marketKey === 'BTTS');
      items.push({
        fixture_id: id,
        is_live: isLiveOdd,
        bookmaker: odd.provider?.displayName || 'API-Football',
        league: fx?.league?.name || '',
        country: fx?.league?.country || '',
        flag: flagForCountry(fx?.league?.country || ''),
        home: fx?.teams?.home?.name || `Fixture #${id}`,
        away: fx?.teams?.away?.name || '',
        date: fx?.fixture?.date || '',
        home_odd: odd.moneyline?.home?.close?.odds ? Number(odd.moneyline.home.close.odds) : null,
        draw_odd: odd.moneyline?.draw?.close?.odds ? Number(odd.moneyline.draw.close.odds) : null,
        away_odd: odd.moneyline?.away?.close?.odds ? Number(odd.moneyline.away.close.odds) : null,
        ou_line: odd.total?.over?.close?.line || odd.total?.under?.close?.line || null,
        over_odd: odd.total?.over?.close?.odds ? Number(odd.total.over.close.odds) : null,
        under_odd: odd.total?.under?.close?.odds ? Number(odd.total.under.close.odds) : null,
        btts_yes: bttsM?.options.find((o) => o.pick === 'YES')?.odds || null,
        btts_no: bttsM?.options.find((o) => o.pick === 'NO')?.odds || null,
        market_count: (odd.moneyline ? 1 : 0) + (odd.extraMarkets?.length || 0)
      });
    };
    for (const [id, odd] of lOdds.entries()) pushItem(id, odd, true);
    for (const [id, odd] of pOdds.entries()) pushItem(id, odd, false);

    return json(req, {
      ok: true,
      provider: 'api_football',
      date: iso,
      total_fixtures_cached: fxMap.size,
      live_odds_count: lOdds.size,
      prematch_odds_count: pOdds.size,
      total_with_odds: items.length,
      items: items.slice(0, 250)
    }, 200);
  }

  const nonProAllowed = Boolean(settingsRow?.enabled && settingsRow?.visible_to_users && !settingsRow?.maintenance_mode);
  if (!isPro && !nonProAllowed) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);

  if (action === 'health') {
    return json(req, {
      ok: true, server_time: new Date().toISOString(), provider_primary: providerType,
      provider_mode: settingsRow?.provider_mode || 'live', api_football_base: providerType === 'api_football' ? afBase : '',
      cache_entries: memCache.size, allowed_leagues_count: ALLOWED_LEAGUES.size,
      optional_keys_configured: {
        oddsrelay: isSet(orKey),
        api_football: isSet(afKey),
        the_odds_api: isSet(envOdds) || (providerType === 'the_odds_api' && isSet(activeS)),
        football_data_org: isSet(envFd) || (providerType === 'football_data_org' && isSet(activeL))
      },
      correlated_pricing_supported: false,
      settings_gate: { enabled: Boolean(settingsRow?.enabled ?? true), visible_to_users: Boolean(settingsRow?.visible_to_users), maintenance_mode: Boolean(settingsRow?.maintenance_mode) }
    }, 200);
  }

  // --- ESPN public helper (also used for fallback when API-Football returns plan/league errors) ---
  const fetchEspn = async (act: string, lg: string, rawDate = '', eventId = '') => {
    if (!ALLOWED_LEAGUES.has(lg)) return json(req, { ok: false, error: 'INVALID_LEAGUE' }, 400);
    const hasD = /^\d{8}$/.test(rawDate);
    let url = '', ck = '', ttl = 10000;
    if (act === 'scoreboard' || act === 'fixtures' || act === 'live') {
      ck = `espn:sb:${lg}:${hasD ? rawDate : 'active'}`;
      url = hasD ? `${ESPN_SITE}/${encodeURIComponent(lg)}/scoreboard?dates=${rawDate}` : `${ESPN_SITE}/${encodeURIComponent(lg)}/scoreboard`;
    } else if (act === 'summary') {
      if (!/^\d{1,16}$/.test(eventId)) return json(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400);
      ck = `espn:sum:${lg}:${eventId}`; url = `${ESPN_SITE}/${encodeURIComponent(lg)}/summary?event=${eventId}`; ttl = 8000;
    } else if (act === 'standings') {
      ck = `espn:std:${lg}`; url = `${ESPN_STD}/${encodeURIComponent(lg)}/standings`; ttl = 10 * 60 * 1000;
    } else return json(req, { ok: false, error: 'INVALID_ACTION' }, 400);
    if (!forceFresh) {
      const hit = getCache(ck);
      if (hit) { log('espn_public', act, lg, 200, 1, true, countLive(hit), null); return json(req, { ok: true, provider: 'espn_public', cached: true, fetched_at: new Date().toISOString(), data: hit }, 200, 8); }
    }
    const t0 = Date.now();
    try {
      const up = await fetch(url, { headers: { Accept: 'application/json' } });
      const ms = Math.max(1, Date.now() - t0);
      if (!up.ok) { log('espn_public', act, lg, up.status, ms, false, null, `UPSTREAM_HTTP_${up.status}`); return json(req, { ok: false, provider: 'espn_public', error: `UPSTREAM_HTTP_${up.status}` }, 502); }
      const data = await up.json();
      setCache(ck, data, ttl);
      log('espn_public', act, lg, up.status, ms, false, countLive(data), null);
      return json(req, { ok: true, provider: 'espn_public', cached: false, latency_ms: ms, fetched_at: new Date().toISOString(), data }, 200, 8);
    } catch (e) {
      const ms = Math.max(1, Date.now() - t0);
      const msg = `UPSTREAM_FETCH_ERROR: ${String((e as Error)?.message || e)}`;
      log('espn_public', act, lg, 502, ms, false, null, msg);
      return json(req, { ok: false, provider: 'espn_public', error: msg }, 502);
    }
  };

  // --- Odds endpoint (The Odds API or API-Football cached odds) ---
  if (action === 'odds' || action === 'external_odds') {
    const oddsKey = rawS || envOdds;
    if (oddsKey && providerType === 'the_odds_api') {
      const sk = String(body?.sportKey || 'soccer_epl').replace(/[^a-z0-9_]/gi, '').slice(0, 64);
      const ck = `odds:${sk}`;
      const hit = !forceFresh ? getCache(ck) : null;
      if (hit) return json(req, { ok: true, provider: 'the_odds_api', cached: true, data: hit }, 200, 15);
      const b = normalizeHttpsBaseUrl(secretsRow?.sports_base_url) || 'https://api.the-odds-api.com';
      const up = await fetch(`${b}/v4/sports/${sk}/odds/?apiKey=${encodeURIComponent(oddsKey)}&regions=eu&markets=h2h,totals&oddsFormat=decimal`, { headers: { Accept: 'application/json' } });
      if (!up.ok) return json(req, { ok: false, error: `ODDS_UPSTREAM_${up.status}` }, 502);
      const data = await up.json();
      setCache(ck, data, 60000);
      return json(req, { ok: true, provider: 'the_odds_api', cached: false, data }, 200, 15);
    }
    if (isSet(afKey)) {
      const iso = toIsoDate(body?.date);
      const liveReq = Boolean(body?.live);
      const path = liveReq ? '/odds/live' : `/odds?date=${iso}&page=1`;
      const ck = liveReq ? 'af:odds_live' : `af:odds_day:${iso}`;
      const hit = getCache(ck, forceFresh ? 25000 : 0);
      if (hit) return json(req, { ok: true, provider: 'api_football', cached: true, data: hit }, 200, 15);
      const r = await fetchAf(afBase, path, afKey, 9000);
      log('api_football', liveReq ? 'odds_live' : 'odds_day', 'all_top', r.status, r.latencyMs, false, null, r.error || null);
      if (!r.ok) return json(req, { ok: false, provider: 'api_football', error: r.error, fallback_recommended: true }, 200);
      setCache(ck, r.json, liveReq ? 45000 : 15 * 60 * 1000);
      return json(req, { ok: true, provider: 'api_football', cached: false, data: r.json }, 200, 15);
    }
    return json(req, { ok: false, error: 'NO_ODDS_API_KEY_CONFIGURED' }, 200);
  }

  // --- API-Football bulk-cached primary provider ---
  if (providerType === 'api_football' && isSet(afKey)) {
    const loadBulk = async (ck: string, path: string, ttl: number, minAge: number, ep: string, lg: string) => {
      const hit = getCache(ck, forceFresh ? minAge : 0);
      if (hit) return { ok: true, cached: true, latencyMs: 1, json: hit as Record<string, unknown>, error: '' };
      const r = await fetchAf(afBase, path, afKey);
      log('api_football', ep, lg, r.status, r.latencyMs, false, null, r.error || null);
      if (r.ok && Array.isArray(r.json?.response)) { setCache(ck, r.json, ttl); return { ok: true, cached: false, latencyMs: r.latencyMs, json: r.json, error: '' }; }
      return { ok: false, cached: false, latencyMs: r.latencyMs, json: r.json, error: r.error || `HTTP_${r.status}` };
    };

    if (action === 'scoreboard' || action === 'fixtures' || action === 'live') {
      const isBulk = action === 'live' || !league || league === 'all_top' || league === 'all';
      if (!isBulk && !ALLOWED_LEAGUES.has(league)) return json(req, { ok: false, error: 'INVALID_LEAGUE' }, 400);
      const iso = toIsoDate(body?.date);
      const rawTz = String(body?.timezone || '').trim();
      const tz = /^[A-Za-z_\/+-]{3,40}$/.test(rawTz) ? rawTz : '';
      const tzParam = tz ? `&timezone=${encodeURIComponent(tz)}` : '';
      const isToday = action === 'live' || !body?.date || iso === new Date().toISOString().slice(0, 10);
      const warnings: string[] = [];

      // Safe cache floors protect daily API-Football quotas (especially 100 req/day Free tier)
      const liveRes = isToday ? await loadBulk('af:live', '/fixtures?live=all', 45000, 25000, 'live', isBulk ? 'all_top' : league) : { ok: true, cached: true, latencyMs: 1, json: { response: [] }, error: '' };
      const dayCk = `af:day:${iso}${tz ? `:${tz}` : ''}`;
      const dayRes = action === 'live' ? { ok: true, cached: true, latencyMs: 1, json: { response: [] }, error: '' } : await loadBulk(dayCk, `/fixtures?date=${iso}${tzParam}`, isToday ? 5 * 60000 : 30 * 60000, 60000, 'fixtures', isBulk ? 'all_top' : league);
      if (!liveRes.ok && liveRes.error) warnings.push(`live: ${liveRes.error}`);
      if (!dayRes.ok && dayRes.error) warnings.push(`fixtures: ${dayRes.error}`);

      const liveArr = Array.isArray(liveRes.json?.response) ? liveRes.json.response : [];
      const dayArr = Array.isArray(dayRes.json?.response) ? dayRes.json.response : [];
      if (!liveArr.length && !dayArr.length && warnings.length) {
        return json(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${warnings.join(' | ')}` }, 502);
      }

      // deno-lint-ignore no-explicit-any
      const byId = new Map<string, any>();
      for (const fx of dayArr) { const id = String(fx?.fixture?.id || ''); if (id) byId.set(id, fx); }
      for (const fx of liveArr) { const id = String(fx?.fixture?.id || ''); if (id) byId.set(id, fx); }

      let lOdds = new Map<string, OddsEntry>(), pOdds = new Map<string, OddsEntry>();
      if (liveArr.length) {
        const lh = getCache('af:odds_live', forceFresh ? 15000 : 0);
        if (lh) lOdds = mapLiveOdds((lh as Record<string, unknown>)?.response);
        else {
          const lr = await fetchAf(afBase, '/odds/live', afKey, 8000);
          if (lr.ok && Array.isArray(lr.json?.response)) { setCache('af:odds_live', lr.json, 20000); lOdds = mapLiveOdds(lr.json.response); }
          else { setCache('af:odds_live', { response: [] }, 60000); warnings.push(`live_odds: ${lr.error}`); }
          log('api_football', 'odds_live', 'all_top', lr.status, lr.latencyMs, false, lOdds.size, lr.error || null);
        }
      }
      if (dayArr.length && action !== 'live') {
        const ph = getCache(`af:odds_day:${iso}`);
        if (ph) pOdds = mapPrematchOdds((ph as Record<string, unknown>)?.response);
        else {
          // Fetch up to 12 pages in parallel batches of 4 (cached 15m) for wide worldwide odds coverage
          const mergedOdds: unknown[] = [];
          const first = await fetchAf(afBase, `/odds?date=${iso}&page=1`, afKey, 9000);
          if (!first.ok || !Array.isArray(first.json?.response)) {
            warnings.push(`odds: ${first.error || `HTTP_${first.status}`}`);
            log('api_football', 'odds_day', 'p1', first.status, first.latencyMs, false, 0, first.error || null);
          } else {
            mergedOdds.push(...first.json.response);
            const totPages = Math.min(12, Number((first.json?.paging as { total?: number })?.total || 1));
            for (let start = 2; start <= totPages; start += 4) {
              const batch: Promise<Awaited<ReturnType<typeof fetchAf>>>[] = [];
              for (let pg = start; pg < start + 4 && pg <= totPages; pg++) {
                batch.push(fetchAf(afBase, `/odds?date=${iso}&page=${pg}`, afKey, 9000));
              }
              const resBatch = await Promise.all(batch);
              for (const pr of resBatch) {
                if (pr.ok && Array.isArray(pr.json?.response)) mergedOdds.push(...pr.json.response);
              }
            }
          }
          const combinedOdds = { response: mergedOdds };
          setCache(`af:odds_day:${iso}`, combinedOdds, mergedOdds.length ? 15 * 60000 : 300000);
          pOdds = mapPrematchOdds(mergedOdds);
          log('api_football', 'odds_day', 'all_top', 200, 1, false, pOdds.size, null);
        }
      }

      const targetId = !isBulk ? AF_LEAGUE_IDS[league] : null;
      const all = [...byId.values()];
      let list = targetId ? all.filter((f) => Number(f?.league?.id || 0) === targetId) : all;
      // Sort worldwide matches: LIVE first -> Iraq -> Top Europe & Arab -> alphabetical country & league
      if (isBulk) {
        const rankOf = (f: { fixture?: { status?: { short?: string } }; league?: { id?: number } }) => {
          const sh = String(f?.fixture?.status?.short || '').toUpperCase();
          const isLv = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(sh);
          const slug = AF_ID_TO_SLUG.get(Number(f?.league?.id || 0)) || '';
          if (isLv) return 0;
          if (slug === 'irq.1') return 1;
          if (TOP_PRIORITY_SLUGS.has(slug)) return 2;
          if (slug) return 3;
          return 4;
        };
        list = [...list].sort((a, b) => {
          const ra = rankOf(a), rb = rankOf(b);
          if (ra !== rb) return ra - rb;
          const ca = String(a?.league?.country || '');
          const cb = String(b?.league?.country || '');
          if (ca !== cb) return ca.localeCompare(cb);
          return String(a?.league?.name || '').localeCompare(String(b?.league?.name || ''));
        });
      }
      let withOddsCount = 0;
      const events = list.slice(0, 1000).map((f) => {
        const fid = String(f?.fixture?.id || '');
        const fState = afStatus(f?.fixture?.status, String(f?.fixture?.date || '')).type.state;
        // CRITICAL: For LIVE matches, NEVER fall back to pre-match odds (causes huge arbitrage losses!)
        const odd = fState === 'in'
          ? (lOdds.get(fid) || null)
          : (fState === 'pre' ? (pOdds.get(fid) || null) : null);
        if (odd) withOddsCount++;
        return mapAfEvent(f, odd);
      });
      const data = { events, _provider: 'api_football', _warnings: warnings, _total_available: all.length, _with_odds_count: withOddsCount, _odds_live_count: lOdds.size, _odds_prematch_count: pOdds.size };
      log('api_football', action, isBulk ? 'all_top' : league, 200, Math.max(dayRes.latencyMs, liveRes.latencyMs), dayRes.cached && liveRes.cached, countLive(data), warnings.join('; ') || null);
      return json(req, { ok: true, provider: 'api_football', bulk: isBulk, cached: dayRes.cached && liveRes.cached, warnings, fetched_at: new Date().toISOString(), data }, 200, 10);
    }

    if (action === 'summary') {
      const eventId = String(body?.eventId || '').trim();
      if (!/^\d{1,16}$/.test(eventId)) return json(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400);
      const ck = `af:sum:${eventId}`, hit = getCache(ck, forceFresh ? 15000 : 0);
      if (hit) { log('api_football', 'summary', league, 200, 1, true, null, null); return json(req, { ok: true, provider: 'api_football', cached: true, fetched_at: new Date().toISOString(), data: hit }, 200, 8); }
      const r = await fetchAf(afBase, `/fixtures?id=${eventId}`, afKey);
      log('api_football', 'summary', league, r.status, r.latencyMs, false, null, r.error || null);
      if (!r.ok) return json(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${r.error}` }, 502);
      const fx = Array.isArray(r.json?.response) ? r.json.response[0] : null;
      if (!fx) return json(req, { ok: false, error: 'FIXTURE_NOT_FOUND' }, 404);
      const fxState = afStatus(fx?.fixture?.status, String(fx?.fixture?.date || '')).type.state;
      const lh = getCache('af:odds_live', 15000) as Record<string, unknown> | null;
      const ph = getCache(`af:odds_day:${String(fx?.fixture?.date || '').slice(0, 10)}`) as Record<string, unknown> | null;
      // CRITICAL: For LIVE matches, ONLY use live in-play odds (never pre-match 0-0 odds!)
      let odd: OddsEntry | null = fxState === 'in'
        ? (lh ? mapLiveOdds(lh.response).get(eventId) : undefined) || null
        : (fxState === 'pre' ? ((ph ? mapPrematchOdds(ph.response).get(eventId) : undefined) || null) : null);
      // Fetch direct per-fixture REAL odds from API-Football (always refresh live odds for match detail)
      if (fxState === 'in' || (fxState === 'pre' && (!odd || !odd.extraMarkets?.length))) {
        const fxOddsPath = fxState === 'in' ? `/odds/live?fixture=${eventId}` : `/odds?fixture=${eventId}`;
        const fxCk = `af:fxodd:${fxState}:${eventId}`;
        const fxHit = getCache(fxCk, fxState === 'in' ? 10000 : (forceFresh ? 20000 : 0)) as OddsEntry | null;
        if (fxHit) {
          odd = fxHit;
        } else {
          const or = await fetchAf(afBase, fxOddsPath, afKey, 8000);
          if (or.ok && Array.isArray(or.json?.response) && or.json.response.length) {
            const parsed = fxState === 'in' ? mapLiveOdds(or.json.response).get(eventId) : mapPrematchOdds(or.json.response).get(eventId);
            if (parsed) {
              odd = parsed;
              setCache(fxCk, parsed, fxState === 'in' ? 15000 : 5 * 60000);
            }
          }
          // NEVER fall back to pre-match /odds?fixture=... during a live match!
        }
      }
      const sum = mapAfSummary(fx, odd);
      const st = sum.header.competitions[0]?.status?.type?.state;
      setCache(ck, sum, st === 'post' ? 300000 : (st === 'in' ? 25000 : 120000));
      return json(req, { ok: true, provider: 'api_football', cached: false, latency_ms: r.latencyMs, fetched_at: new Date().toISOString(), data: sum }, 200, 8);
    }

    if (action === 'standings') {
      if (!ALLOWED_LEAGUES.has(league)) return json(req, { ok: false, error: 'INVALID_LEAGUE' }, 400);
      const ck = `af:std:${league}`, hit = getCache(ck, forceFresh ? 60000 : 0);
      if (hit) { log('api_football', 'standings', league, 200, 1, true, null, null); return json(req, { ok: true, provider: 'api_football', cached: true, fetched_at: new Date().toISOString(), data: hit }, 200, 60); }
      let season = leagueSeason(league);
      let r = await fetchAf(afBase, `/standings?league=${AF_LEAGUE_IDS[league]}&season=${season}`, afKey);
      let arr = Array.isArray(r.json?.response) ? r.json.response : [];
      if (r.ok && !arr.length) {
        season -= 1;
        r = await fetchAf(afBase, `/standings?league=${AF_LEAGUE_IDS[league]}&season=${season}`, afKey);
        arr = Array.isArray(r.json?.response) ? r.json.response : [];
      }
      log('api_football', 'standings', league, r.status, r.latencyMs, false, null, r.error || null);
      if (!r.ok) return body?.fallbackEspn !== false ? await fetchEspn('standings', league) : json(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${r.error}` }, 502);
      const mapped = mapAfStandings(arr[0] || {});
      setCache(ck, mapped, 3600000);
      return json(req, { ok: true, provider: 'api_football', cached: false, latency_ms: r.latencyMs, fetched_at: new Date().toISOString(), data: mapped }, 200, 60);
    }
    return json(req, { ok: false, error: 'INVALID_ACTION' }, 400);
  }

  // --- OddsRelay v2 primary global football provider ---
  if (providerType === 'oddsrelay' && isSet(orKey)) {
    const regionParam = String(body?.region || 'global').replace(/[^a-z0-9,_-]/gi, '').slice(0, 64) || 'global';
    const sportsParam = (!league || league === 'all_top' || league === 'all') ? 'soccer' : league.replace(/[^a-z0-9,_-]/gi, '').slice(0, 128);
    if (action === 'scoreboard' || action === 'fixtures' || action === 'live' || action === 'oddsrelay_odds') {
      const inPlay = action === 'live' ? '&in_play=only' : '';
      const mkts = String(body?.markets || 'h2h,totals').replace(/[^a-z0-9,_-]/gi, '').slice(0, 256);
      const basePath = `/v2/odds/raw?region=${encodeURIComponent(regionParam)}&sports=${encodeURIComponent(sportsParam)}&markets=${encodeURIComponent(mkts)}${inPlay}`;
      const ck = `or:raw:${regionParam}:${sportsParam}:${action}:${mkts}`;
      const cached = !forceFresh ? getCache(ck) as { etag: string | null; data: Record<string, unknown> } | null : null;
      const r = await fetchOddsRelay(orBase, basePath, orKey, { etag: cached?.etag || null });
      if (r.notModified && cached) {
        log('oddsrelay', action, sportsParam, 304, r.latencyMs, true, null, null);
        return json(req, { ok: true, provider: 'oddsrelay', not_modified: true, cached: true, tokens: r.tokens, fetched_at: new Date().toISOString(), data: cached.data }, 200, 10);
      }
      if (!r.ok) {
        log('oddsrelay', action, sportsParam, r.status, r.latencyMs, false, null, r.error);
        return json(req, { ok: false, provider: 'oddsrelay', error: r.error, status: r.status, tokens: r.tokens }, 502);
      }
      let rawEvents = extractArray(r.json, 'events');
      let finalTokens = r.tokens;
      let pages = 1;
      let truncated = false;
      let lastCursor: string | null = null;
      const nextCursor = extractNextCursor(r.json);
      if (nextCursor && rawEvents.length) {
        const paged = await fetchOddsRelayPaged(orBase, basePath, orKey, {
          arrayKeys: ['events'],
          maxPages: 15,
          initialCursor: nextCursor,
          initialItems: rawEvents,
          initialTokens: r.tokens,
          initialEtag: r.etag
        });
        rawEvents = paged.items;
        finalTokens = paged.tokens;
        pages = paged.pages;
        truncated = paged.truncated;
        lastCursor = paged.nextCursor;
      }
      const seen = new Set<string>();
      const foundMarkets = new Set<string>();
      const events = rawEvents
        .filter((e) => {
          const rec = e as Record<string, unknown>;
          const id = String(rec?.id ?? rec?.event_id ?? '');
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .map((e) => mapOddsRelayEventToNovaBet(e, foundMarkets));
      const data = {
        events, _provider: 'oddsrelay', _total_available: events.length,
        _pages: pages, _truncated: truncated,
        _with_odds_count: events.filter((e) => e.competitions[0]?.odds?.length).length,
        _market_keys: [...foundMarkets],
        _market_availability: summarizeMarketAvailability(foundMarkets),
        _correlated_pricing_supported: false
      };
      setCache(ck, { etag: r.etag, data }, action === 'live' ? 12000 : 45000);
      await persistOrSync(ck, '/v2/odds/raw', r.etag, r.status, finalTokens, truncated ? 'PAGINATION_TRUNCATED' : null, truncated ? lastCursor : null);
      log('oddsrelay', action, sportsParam, r.status, r.latencyMs, false, countLive(data), truncated ? 'PAGINATION_TRUNCATED' : null);
      return json(req, { ok: true, provider: 'oddsrelay', cached: false, pages, truncated, tokens: finalTokens, fetched_at: new Date().toISOString(), data }, 200, 10);
    }
    if (action === 'summary') {
      const evId = String(body?.eventId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
      if (!evId) return json(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400);
      const ck = `or:evodd:${evId}`;
      const cached = !forceFresh ? getCache(ck) as { etag: string | null; data: ReturnType<typeof mapOddsRelayEventToNovaBet> } | null : null;
      const r = await fetchOddsRelay(orBase, `/v2/odds/event/${encodeURIComponent(evId)}`, orKey, { etag: cached?.etag || null });
      if (r.notModified && cached) {
        return json(req, { ok: true, provider: 'oddsrelay', not_modified: true, cached: true, tokens: r.tokens, data: { header: { competitions: cached.data.competitions }, odds: cached.data.competitions[0]?.odds || [], boxscore: { teams: [] }, keyEvents: [], rosters: [], _provider: 'oddsrelay' } }, 200, 8);
      }
      if (!r.ok) return json(req, { ok: false, provider: 'oddsrelay', error: r.error }, 502);
      const foundMarkets = new Set<string>();
      const mapped = mapOddsRelayEventToNovaBet(r.json, foundMarkets);
      setCache(ck, { etag: r.etag, state: mapped?.status?.type?.state || '', data: mapped }, mapped?.status?.type?.state === 'in' ? 10000 : 20000);
      await persistOrSync(ck, `/v2/odds/event/${evId}`, r.etag, r.status, r.tokens, null);
      return json(req, { ok: true, provider: 'oddsrelay', tokens: r.tokens, market_keys: [...foundMarkets], market_availability: summarizeMarketAvailability(foundMarkets), data: { header: { competitions: mapped.competitions }, odds: mapped.competitions[0]?.odds || [], boxscore: { teams: [] }, keyEvents: [], rosters: [], _provider: 'oddsrelay' } }, 200, 8);
    }
    return json(req, { ok: false, error: 'INVALID_ACTION' }, 400);
  }

  // Fallback to ESPN if provider_type is espn_public or API key is not yet configured
  return await fetchEspn(action, league, String(body?.date || ''), String(body?.eventId || ''));
});

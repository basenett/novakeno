// NovaKeno / NovaBet Sportsbook Backend Proxy (Supabase Edge Function — Deno/TS)
// Deploy: supabase functions deploy sportsbook-proxy --no-verify-jwt
// Secret (optional, recommended): supabase secrets set APIFOOTBALL_KEY=YOUR_KEY
//
// Supported actions:
//   health | get_provider_status | save_keys (save_provider_config)
//   check_key (status / test_api_football) | fixtures (scoreboard) | live
//   odds (external_odds) | summary | standings
//
// Security:
//   - Raw API keys are NEVER returned to clients or stored in public tables.
//   - Reads Deno.env APIFOOTBALL_KEY (or API_FOOTBALL_KEY), THE_ODDS_API_KEY, FOOTBALL_DATA_KEY,
//     plus service_role-only public.sportsbook_provider_secrets.
//   - Validates API-Football against /status (0 quota) first; league probes are non-blocking warnings.
//   - save_keys NEVER fails because of an upstream league/plan warning.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

type OddsEntry = {
  provider: { displayName: string; name: string };
  moneyline?: { home?: { close: { odds: string } }; draw?: { close: { odds: string } }; away?: { close: { odds: string } } };
  total?: { over?: { close: { line: string; odds: string } }; under?: { close: { line: string; odds: string } } };
};

// deno-lint-ignore no-explicit-any
function mapPrematchOdds(arr: any): Map<string, OddsEntry> {
  const map = new Map<string, OddsEntry>();
  if (!Array.isArray(arr)) return map;
  const pref = [8, 11, 4, 1, 6, 3, 2];
  for (const item of arr) {
    const id = String(item?.fixture?.id || '');
    const books = Array.isArray(item?.bookmakers) ? item.bookmakers : [];
    if (!id || !books.length) continue;
    const bk = pref.map((p) => books.find((b: { id?: number }) => Number(b.id) === p)).find(Boolean) || books[0];
    const bets = Array.isArray(bk?.bets) ? bk.bets : [];
    const entry: OddsEntry = { provider: { displayName: String(bk?.name || 'API-Football'), name: String(bk?.name || 'API-Football') } };
    const mw = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 1 || /^match winner$/i.test(String(b.name || '')));
    if (mw?.values?.length) {
      const h = parseOdd(mw.values.find((v: { value?: string }) => /^home$/i.test(String(v.value || '')))?.odd);
      const d = parseOdd(mw.values.find((v: { value?: string }) => /^draw$/i.test(String(v.value || '')))?.odd);
      const a = parseOdd(mw.values.find((v: { value?: string }) => /^away$/i.test(String(v.value || '')))?.odd);
      if (h || d || a) entry.moneyline = { ...(h ? { home: { close: { odds: String(h) } } } : {}), ...(d ? { draw: { close: { odds: String(d) } } } : {}), ...(a ? { away: { close: { odds: String(a) } } } : {}) };
    }
    const ou = bets.find((b: { id?: number; name?: string }) => Number(b.id) === 5 || /^goals over\/under$/i.test(String(b.name || '')));
    if (ou?.values?.length) {
      for (const ln of ['2.5', '3.5', '1.5', '4.5']) {
        const o = parseOdd(ou.values.find((v: { value?: string }) => String(v.value || '').trim() === `Over ${ln}`)?.odd);
        const u = parseOdd(ou.values.find((v: { value?: string }) => String(v.value || '').trim() === `Under ${ln}`)?.odd);
        if (o || u) { entry.total = { ...(o ? { over: { close: { line: ln, odds: String(o) } } } : {}), ...(u ? { under: { close: { line: ln, odds: String(u) } } } : {}) }; break; }
      }
    }
    if (entry.moneyline || entry.total) map.set(id, entry);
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
    const odds = Array.isArray(item?.odds) ? item.odds : [];
    const entry: OddsEntry = { provider: { displayName: 'API-Football Live', name: 'API-Football Live' } };
    const mw = odds.find((o: { id?: number; name?: string }) => Number(o.id) === 59 || /fulltime result|match winner|1x2/i.test(String(o.name || '')));
    if (mw?.values?.length) {
      const av = mw.values.filter((v: { suspended?: boolean }) => !v.suspended);
      const h = parseOdd(av.find((v: { value?: string }) => /^home$/i.test(String(v.value || '')))?.odd);
      const d = parseOdd(av.find((v: { value?: string }) => /^draw$/i.test(String(v.value || '')))?.odd);
      const a = parseOdd(av.find((v: { value?: string }) => /^away$/i.test(String(v.value || '')))?.odd);
      if (h || d || a) entry.moneyline = { ...(h ? { home: { close: { odds: String(h) } } } : {}), ...(d ? { draw: { close: { odds: String(d) } } } : {}), ...(a ? { away: { close: { odds: String(a) } } } : {}) };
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
    }
    if (entry.moneyline || entry.total) map.set(id, entry);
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
  const rawS = String(secretsRow?.sports_api_key || '').trim();
  const rawL = String(secretsRow?.live_api_key || '').trim();
  const providerType = String(secretsRow?.provider_type || (envAf ? 'api_football' : 'espn_public'));
  const afKey = (providerType === 'api_football' ? (rawL || rawS) : '') || envAf;
  const afBase = normalizeHttpsBaseUrl(secretsRow?.live_base_url) || normalizeHttpsBaseUrl(secretsRow?.sports_base_url) || DEFAULT_AF_BASE;
  const activeS = rawS || envOdds || envAf;
  const activeL = rawL || (providerType === 'api_football' ? rawS : '') || envAf || envFd;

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
    const allowedTypes = new Set(['auto', 'espn_public', 'api_football', 'the_odds_api', 'football_data_org', 'custom']);
    const pType = allowedTypes.has(String(body?.provider_type || '')) ? String(body.provider_type) : 'espn_public';
    const nextSUrl = normalizeHttpsBaseUrl(body?.sports_base_url) || (pType === 'api_football' ? DEFAULT_AF_BASE : '');
    const nextLUrl = normalizeHttpsBaseUrl(body?.live_base_url) || (pType === 'api_football' ? DEFAULT_AF_BASE : '');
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
    const sSet = isSet(finalS || envOdds || (pType === 'api_football' ? envAf : ''));
    const lSet = isSet(finalL || (pType === 'api_football' ? finalS : '') || envAf || envFd);
    log(pType, 'save_keys', 'system', 200, 1, false, null, warnings.length ? warnings.join('; ') : null);
    return json(req, {
      ok: true, saved: true, provider_type: pType, warnings,
      sports_base_url: nextSUrl, live_base_url: nextLUrl,
      sports_key_set: sSet, sports_key_configured: sSet, sports_key_hint: hint4(finalS || envOdds || envAf),
      live_key_set: lSet, live_key_configured: lSet, live_key_hint: hint4(finalL || (pType === 'api_football' ? finalS : '') || envAf || envFd),
      secret_rotation_cmd: 'supabase secrets set APIFOOTBALL_KEY="YOUR_KEY"'
    }, 200);
  }

  // --- PRO: Masked status only (never returns plaintext secrets) ---
  if (action === 'get_provider_status') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    const sSet = isSet(activeS), lSet = isSet(activeL);
    return json(req, {
      ok: true, provider_type: providerType, provider_mode: settingsRow?.provider_mode || 'live',
      sports_base_url: normalizeHttpsBaseUrl(secretsRow?.sports_base_url) || (providerType === 'api_football' ? DEFAULT_AF_BASE : ''),
      live_base_url: normalizeHttpsBaseUrl(secretsRow?.live_base_url) || (providerType === 'api_football' ? DEFAULT_AF_BASE : ''),
      sports_key_configured: sSet, sports_key_set: sSet, sports_key_hint: hint4(rawS || activeS),
      live_key_configured: lSet, live_key_set: lSet, live_key_hint: hint4(rawL || (providerType === 'api_football' ? rawS : '') || activeL),
      api_football_ready: isSet(afKey),
      env_keys: { api_football: isSet(envAf), the_odds_api: isSet(envOdds), football_data_org: isSet(envFd) }
    }, 200);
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

  const nonProAllowed = Boolean(settingsRow?.enabled && settingsRow?.visible_to_users && !settingsRow?.maintenance_mode);
  if (!isPro && !nonProAllowed) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);

  if (action === 'health') {
    return json(req, {
      ok: true, server_time: new Date().toISOString(), provider_primary: providerType,
      provider_mode: settingsRow?.provider_mode || 'live', api_football_base: providerType === 'api_football' ? afBase : '',
      cache_entries: memCache.size, allowed_leagues_count: ALLOWED_LEAGUES.size,
      optional_keys_configured: {
        api_football: isSet(afKey),
        the_odds_api: isSet(envOdds) || (providerType === 'the_odds_api' && isSet(activeS)),
        football_data_org: isSet(envFd) || (providerType === 'football_data_org' && isSet(activeL))
      },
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
      const isToday = action === 'live' || !body?.date || iso === new Date().toISOString().slice(0, 10);
      const warnings: string[] = [];

      const liveRes = isToday ? await loadBulk('af:live', '/fixtures?live=all', 45000, 20000, 'live', isBulk ? 'all_top' : league) : { ok: true, cached: true, latencyMs: 1, json: { response: [] }, error: '' };
      const dayRes = action === 'live' ? { ok: true, cached: true, latencyMs: 1, json: { response: [] }, error: '' } : await loadBulk(`af:day:${iso}`, `/fixtures?date=${iso}`, isToday ? 5 * 60000 : 30 * 60000, 60000, 'fixtures', isBulk ? 'all_top' : league);
      if (!liveRes.ok && liveRes.error) warnings.push(`live: ${liveRes.error}`);
      if (!dayRes.ok && dayRes.error) warnings.push(`fixtures: ${dayRes.error}`);

      const liveArr = Array.isArray(liveRes.json?.response) ? liveRes.json.response : [];
      const dayArr = Array.isArray(dayRes.json?.response) ? dayRes.json.response : [];
      if (!liveArr.length && !dayArr.length && warnings.length) {
        if (!isBulk && body?.fallbackEspn !== false) return await fetchEspn('scoreboard', league, String(body?.date || ''));
        return json(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${warnings.join(' | ')}`, fallback_recommended: true }, 502);
      }

      // deno-lint-ignore no-explicit-any
      const byId = new Map<string, any>();
      for (const fx of dayArr) { const id = String(fx?.fixture?.id || ''); if (id) byId.set(id, fx); }
      for (const fx of liveArr) { const id = String(fx?.fixture?.id || ''); if (id) byId.set(id, fx); }

      let lOdds = new Map<string, OddsEntry>(), pOdds = new Map<string, OddsEntry>();
      if (liveArr.length) {
        const lh = getCache('af:odds_live', forceFresh ? 25000 : 0);
        if (lh) lOdds = mapLiveOdds((lh as Record<string, unknown>)?.response);
        else {
          const lr = await fetchAf(afBase, '/odds/live', afKey, 8000);
          if (lr.ok && Array.isArray(lr.json?.response)) { setCache('af:odds_live', lr.json, 45000); lOdds = mapLiveOdds(lr.json.response); }
          else { setCache('af:odds_live', { response: [] }, 180000); warnings.push(`live_odds: ${lr.error}`); }
          log('api_football', 'odds_live', 'all_top', lr.status, lr.latencyMs, false, lOdds.size, lr.error || null);
        }
      }
      if (dayArr.length && action !== 'live') {
        const ph = getCache(`af:odds_day:${iso}`);
        if (ph) pOdds = mapPrematchOdds((ph as Record<string, unknown>)?.response);
        else {
          // Fetch up to 3 pages (cached 15m) so more worldwide leagues receive real bookmaker odds
          const mergedOdds: unknown[] = [];
          const maxPages = 3;
          for (let pg = 1; pg <= maxPages; pg++) {
            const pr = await fetchAf(afBase, `/odds?date=${iso}&page=${pg}`, afKey, 9000);
            if (!pr.ok || !Array.isArray(pr.json?.response)) {
              if (pg === 1) warnings.push(`odds: ${pr.error}`);
              log('api_football', 'odds_day', `p${pg}`, pr.status, pr.latencyMs, false, 0, pr.error || null);
              break;
            }
            mergedOdds.push(...pr.json.response);
            const totPages = Number((pr.json?.paging as { total?: number })?.total || 1);
            if (pg >= totPages) break;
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
      // Sort worldwide matches: LIVE first -> Top Europe & Iraq/Arab -> alphabetical country & league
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
      const events = list.slice(0, 500).map((f) => mapAfEvent(f, lOdds.get(String(f?.fixture?.id || '')) || pOdds.get(String(f?.fixture?.id || '')) || null));
      const data = { events, _provider: 'api_football', _warnings: warnings, _total_available: all.length };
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
      if (!r.ok) return json(req, { ok: false, provider: 'api_football', error: `API_FOOTBALL: ${r.error}`, fallback_recommended: true }, 502);
      const fx = Array.isArray(r.json?.response) ? r.json.response[0] : null;
      if (!fx) return json(req, { ok: false, error: 'FIXTURE_NOT_FOUND' }, 404);
      const lh = getCache('af:odds_live') as Record<string, unknown> | null;
      const ph = getCache(`af:odds_day:${String(fx?.fixture?.date || '').slice(0, 10)}`) as Record<string, unknown> | null;
      const odd = (lh ? mapLiveOdds(lh.response).get(eventId) : undefined) || (ph ? mapPrematchOdds(ph.response).get(eventId) : undefined) || null;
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

  // Fallback to ESPN if provider_type is espn_public or API-Football key is not yet configured
  return await fetchEspn(action, league, String(body?.date || ''), String(body?.eventId || ''));
});

// NovaKeno / NovaBet Sportsbook Backend Proxy (Supabase Edge Function — Self-Contained Deno/TS)
// Deploy CLI:       supabase functions deploy sportsbook-proxy --no-verify-jwt
// Deploy Dashboard: Paste this ENTIRE single file into Edge Function "sportsbook-proxy" -> Deploy
// Secret (Option 1): supabase secrets set ODDSRELAY_KEY="YOUR_ODDSRELAY_KEY"
// Secret (Option 2): Paste your key directly in Admin -> Sportsbook -> Sports / Odds API Key -> Save
//
// OddsRelay v2 Multi-Sport Raw Endpoint (matches cURL):
//   GET https://api.oddsrelay.io/v2/odds/raw
//       ?region=uk&sports=soccer,tennis,basketball,ice_hockey,american_football,volleyball&markets=h2h&includeLinks=true
//   Header: x-api-key: $ODDSRELAY_KEY (auto-fallback to Authorization: Bearer on 401/403) + Accept-Encoding: gzip

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const PROXY_VERSION = '2026-12-28-v3';
const ALLOWED_ORIGINS = new Set(['https://novvabet.com', 'https://www.novvabet.com']);
const BOOTSTRAP_PRO_EMAIL = 'rayanitawfiq@gmail.com';
const ESPN_SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const DEFAULT_AF_BASE = 'https://v3.football.api-sports.io';
const DEFAULT_OR_BASE = 'https://api.oddsrelay.io';
const DEFAULT_OR_REGION = 'uk';
const DEFAULT_OR_SPORTS = 'soccer,tennis,basketball,ice_hockey,american_football,volleyball';
const DEFAULT_OR_MARKETS = 'h2h';

type OrTokens = { cost: number | null; remaining: number | null; limit: number | null; resetAt: string | null };
type OrFetchRes = { ok: boolean; notModified: boolean; status: number; latencyMs: number; etag: string | null; tokens: OrTokens; json: any; error: string };
type BookQuote = {
  key: string; name: string; isExchange: boolean; lastUpdate: string; link: string | null;
  home: number | null; draw: number | null; away: number | null;
  homeLink: string | null; drawLink: string | null; awayLink: string | null; overround: number | null;
};

const AF_LEAGUE_IDS: Record<string, number> = {
  'eng.1': 39, 'esp.1': 140, 'ita.1': 135, 'ger.1': 78, 'fra.1': 61, 'eng.2': 40, 'eng.3': 41, 'eng.4': 42,
  'esp.2': 141, 'ger.2': 79, 'ita.2': 136, 'fra.2': 62, 'uefa.champions': 2, 'uefa.europa': 3, 'uefa.europa.conf': 848,
  'irq.1': 542, 'ksa.1': 307, 'qat.1': 305, 'uae.1': 301, 'egy.1': 233, 'mar.1': 200, 'tur.1': 203,
  'ned.1': 88, 'por.1': 94, 'sco.1': 179, 'bel.1': 144, 'usa.1': 253, 'bra.1': 71, 'arg.1': 128
};
const ALLOWED_LEAGUES = new Set(Object.keys(AF_LEAGUE_IDS));
const COUNTRY_FLAGS: Record<string, string> = {
  england: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', scotland: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', iraq: '🇮🇶', 'saudi arabia': '🇸🇦', qatar: '🇶🇦', uae: '🇦🇪',
  egypt: '🇪🇬', morocco: '🇲🇦', spain: '🇪🇸', italy: '🇮🇹', germany: '🇩🇪', france: '🇫🇷',
  belgium: '🇧🇪', netherlands: '🇳🇱', portugal: '🇵🇹', turkey: '🇹🇷', usa: '🇺🇸', brazil: '🇧🇷', argentina: '🇦🇷', international: '🌍'
};
const memCache = new Map<string, { data: unknown; exp: number; ts: number }>();

const cleanApiKey = (raw: unknown): string => {
  let s = String(raw ?? '').trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1).trim();
  return s.replace(/^bearer\s+/i, '').trim();
};
const isSet = (v: unknown) => cleanApiKey(v).length >= 8;
const hint4 = (v: unknown) => { const s = cleanApiKey(v); return s.length >= 8 ? `••••${s.slice(-4)}` : ''; };
const normTok = (v: string) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const cleanParam = (v: unknown, def: string, max = 160) => String(v || def).replace(/[^a-z0-9,_-]/gi, '').slice(0, max) || def;

function formatOrError(parsed: any, status: number, rawText = ''): string {
  const pick = (v: any, depth = 0): string => {
    if (v === null || v === undefined || depth > 3) return '';
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return v.map((x) => pick(x, depth + 1)).filter(Boolean).join('; ').slice(0, 260);
    if (typeof v === 'object') {
      const code = typeof v.code === 'string' ? v.code.trim() : '';
      const msg = pick(v.message ?? v.detail ?? v.description ?? v.reason ?? v.error ?? v.errors, depth + 1);
      if (code && msg && msg !== code) return `${code}: ${msg}`.slice(0, 260);
      if (msg) return msg.slice(0, 260);
      if (code) return code.slice(0, 120);
      try {
        const s = JSON.stringify(v);
        if (s && s !== '{}' && s !== '[]') return s.slice(0, 260);
      } catch { /* ignore */ }
    }
    return '';
  };
  const extracted = pick(parsed?.error) || pick(parsed?.errors) || pick(parsed?.message) || pick(parsed?.detail) || pick(parsed?.raw) || rawText.trim().slice(0, 220);
  if (extracted && extracted !== '[object Object]') {
    return /^ODDSRELAY_HTTP_/i.test(extracted) ? extracted : `HTTP ${status} — ${extracted}`;
  }
  return `ODDSRELAY_HTTP_${status}`;
}

function buildOrHint(status: number, errText: string, key: string): string {
  if (key.startsWith('or_pub_')) {
    return 'You entered a browser publishable key (or_pub_...). OddsRelay server requests require your secret live key (or_live_...).';
  }
  const low = errText.toLowerCase();
  if (status === 401 || /unauthoriz|invalid.?key|api.?key|missing.?key|bad.?key/.test(low)) {
    return 'Invalid or missing OddsRelay API key. Paste your or_live_... key in Admin -> Sportsbook -> Sports / Odds API Key -> Save (or set ODDSRELAY_KEY in Supabase Secrets).';
  }
  if (status === 403 || /forbid|scope|plan|permission|origin/.test(low)) {
    return 'OddsRelay returned 403 Forbidden. Check your key permissions/plan and use an or_live_ server key.';
  }
  if (status === 402 || /quota|credit|token|balance|exhaust/.test(low)) {
    return 'OddsRelay token balance/quota exhausted. Check your account usage on oddsrelay.io.';
  }
  if (status === 429 || /rate.?limit|too many/.test(low)) {
    return 'OddsRelay rate limit hit. Wait a few seconds and retry.';
  }
  if (status === 400 || status === 422 || /region|sport|param|invalid/.test(low)) {
    return 'OddsRelay rejected a query parameter. Check the exact error message above.';
  }
  return '';
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') || '').trim();
  const allow = ALLOWED_ORIGINS.has(origin) || /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ? origin : 'https://novvabet.com';
  return { 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
}

function json(req: Request, body: Record<string, unknown>, status = 200, maxAge = 0) {
  return new Response(JSON.stringify({ proxy_version: PROXY_VERSION, ...body }), {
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
  if (memCache.size > 300) { const first = memCache.keys().next().value; if (first) memCache.delete(first); }
  memCache.set(k, { data, exp: Date.now() + ttlMs, ts: Date.now() });
}

function normalizeHttpsBaseUrl(raw: unknown): string {
  let s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7);
  else if (!/^https:\/\//i.test(s)) s = /^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(s) ? 'https://' + s : '';
  if (!s) return '';
  try {
    const u = new URL(s);
    const h = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h.endsWith('.local') || /^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(h)) return '';
    return u.toString().replace(/\/+$/, '');
  } catch { return ''; }
}

function sanitizeHttpLink(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s || s.length > 1024) return null;
  try { const u = new URL(s); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.toString() : null; } catch { return null; }
}

function normalizeSportSlug(raw: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s.startsWith('american_football') || s.startsWith('americanfootball') || s.includes('nfl') || s.includes('ncaaf')) return 'american_football';
  if (s.startsWith('soccer') || s === 'football') return 'football';
  if (s.startsWith('tennis') && !s.includes('table')) return 'tennis';
  if (s.includes('table_tennis') || s.includes('tabletennis')) return 'table_tennis';
  if (s.startsWith('basketball') || s.includes('nba') || s.includes('euroleague')) return 'basketball';
  if (s.startsWith('ice_hockey') || s.startsWith('icehockey') || s.startsWith('hockey') || s.includes('nhl')) return 'hockey';
  if (s.startsWith('volleyball')) return 'volleyball';
  if (s.startsWith('cricket')) return 'cricket';
  return 'football';
}

function uiSportToOrParam(raw: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'all' || s === 'all_top' || s === 'live') return DEFAULT_OR_SPORTS;
  const map: Record<string, string> = { football: 'soccer', soccer: 'soccer', tennis: 'tennis', basketball: 'basketball', hockey: 'ice_hockey', ice_hockey: 'ice_hockey', american_football: 'american_football', volleyball: 'volleyball' };
  return map[s] || cleanParam(s, DEFAULT_OR_SPORTS, 128);
}

const sportIcon = (sp: string) => ({ football: '⚽', tennis: '🎾', basketball: '🏀', hockey: '🏒', american_football: '🏈', volleyball: '🏐', cricket: '🏏', table_tennis: '🏓' }[sp] || '🏆');

const numHdr = (h: Headers, ...names: string[]): number | null => {
  for (const n of names) { const v = h.get(n); if (v && Number.isFinite(Number(v))) return Number(v); }
  return null;
};
const extractTokens = (h: Headers): OrTokens => ({
  cost: numHdr(h, 'x-tokens-cost', 'x-token-cost', 'x-requests-last'),
  remaining: numHdr(h, 'x-tokens-remaining', 'x-token-remaining', 'x-requests-remaining'),
  limit: numHdr(h, 'x-tokens-limit', 'x-token-limit'),
  resetAt: h.get('x-tokens-reset') || h.get('x-token-reset') || null
});

async function fetchOddsRelay(base: string, path: string, rawKey: string, opts: { etag?: string | null; timeoutMs?: number } = {}): Promise<OrFetchRes> {
  const cleanBase = String(base || DEFAULT_OR_BASE).replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const key = cleanApiKey(rawKey);
  if (!key) return { ok: false, notModified: false, status: 401, latencyMs: 0, etag: null, tokens: { cost: null, remaining: null, limit: null, resetAt: null }, json: {}, error: 'ODDSRELAY_KEY_NOT_CONFIGURED' };

  const runOnce = async (mode: 'x-api-key' | 'bearer'): Promise<OrFetchRes> => {
    const headers: Record<string, string> = { Accept: 'application/json', 'Accept-Encoding': 'gzip' };
    if (mode === 'bearer') headers.Authorization = `Bearer ${key}`;
    else headers['x-api-key'] = key;
    if (opts.etag) headers['If-None-Match'] = opts.etag;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 14000);
    const t0 = Date.now();
    try {
      const res = await fetch(`${cleanBase}${cleanPath}`, { headers, signal: ctrl.signal });
      const latencyMs = Math.max(1, Date.now() - t0);
      const tokens = extractTokens(res.headers);
      if (res.status === 304) return { ok: true, notModified: true, status: 304, latencyMs, etag: res.headers.get('etag') || opts.etag || null, tokens, json: null, error: '' };
      const etag = res.headers.get('etag') || null;
      const text = await res.text();
      let parsed: any = {};
      try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = { raw: text.slice(0, 300) }; }
      if (!res.ok) return { ok: false, notModified: false, status: res.status, latencyMs, etag, tokens, json: parsed, error: formatOrError(parsed, res.status, text) };
      return { ok: true, notModified: false, status: res.status, latencyMs, etag, tokens, json: parsed, error: '' };
    } catch (e) {
      return { ok: false, notModified: false, status: 502, latencyMs: Math.max(1, Date.now() - t0), etag: null, tokens: { cost: null, remaining: null, limit: null, resetAt: null }, json: {}, error: String((e as Error)?.message || e) };
    } finally { clearTimeout(timer); }
  };

  const first = await runOnce('x-api-key');
  return (!first.ok && (first.status === 401 || first.status === 403)) ? await runOnce('bearer') : first;
}

function extractArray(payload: any, ...keys: string[]): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const k of [...keys, 'data', 'items', 'results', 'events', 'odds']) {
    if (Array.isArray(payload[k])) return payload[k];
  }
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    for (const k of [...keys, 'events', 'items', 'results', 'odds', 'sports', 'bookmakers', 'regions']) {
      if (Array.isArray(payload.data[k])) return payload.data[k];
    }
  }
  return [];
}

function extractNextCursor(payload: any): string | null {
  const c = payload?.meta?.next_cursor ?? payload?.meta?.nextCursor ?? payload?.pagination?.next_cursor ?? payload?.pagination?.nextCursor ?? payload?.next_cursor ?? payload?.nextCursor ?? payload?.cursor ?? null;
  return typeof c === 'string' && c.trim() ? c.trim() : null;
}

async function fetchOddsRelayPaged(base: string, basePath: string, key: string, opts: { arrayKeys?: string[]; maxPages?: number; initialCursor?: string | null; initialItems?: any[]; initialTokens?: OrTokens; initialEtag?: string | null } = {}) {
  const maxPages = Math.max(1, Math.min(20, opts.maxPages ?? 8));
  const items: any[] = Array.isArray(opts.initialItems) ? [...opts.initialItems] : [];
  const seen = new Set<string>();
  let cursor = opts.initialCursor || null;
  if (cursor) seen.add(cursor);
  let pages = items.length ? 1 : 0;
  let cost = opts.initialTokens?.cost ?? null, remaining = opts.initialTokens?.remaining ?? null, limit = opts.initialTokens?.limit ?? null, resetAt = opts.initialTokens?.resetAt ?? null;
  let etag = opts.initialEtag ?? null;
  const tok = (): OrTokens => ({ cost, remaining, limit, resetAt });

  while (pages < maxPages) {
    const path = cursor ? `${basePath}${basePath.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(cursor)}` : basePath;
    const r = await fetchOddsRelay(base, path, key);
    pages++;
    if (!etag && r.etag) etag = r.etag;
    if (r.tokens.cost !== null) cost = (cost ?? 0) + r.tokens.cost;
    if (r.tokens.remaining !== null) remaining = r.tokens.remaining;
    if (r.tokens.limit !== null) limit = r.tokens.limit;
    if (r.tokens.resetAt) resetAt = r.tokens.resetAt;
    if (!r.ok) return { ok: items.length > 0, items, pages, nextCursor: cursor, tokens: tok(), etag, error: r.error, status: r.status, truncated: items.length > 0 };
    const batch = extractArray(r.json, ...(opts.arrayKeys || []));
    items.push(...batch);
    const next = extractNextCursor(r.json);
    if (!next || seen.has(next) || !batch.length) return { ok: true, items, pages, nextCursor: null, tokens: tok(), etag, error: '', status: r.status, truncated: false };
    seen.add(next);
    cursor = next;
  }
  return { ok: true, items, pages, nextCursor: cursor, tokens: tok(), etag, error: '', status: 200, truncated: true };
}

function classifyMarket(rawKey: string, rawTitle = ''): { key: string; title: string; category: string; blocked?: boolean } {
  const k = String(rawKey || '').trim().toLowerCase(), t = String(rawTitle || rawKey || '').trim(), hay = `${k} ${t.toLowerCase()}`;
  if (/(^|[_\s-])var($|[_\s-])|video.?assistant.?referee/.test(hay)) return { key: 'BLOCKED', title: t, category: 'blocked', blocked: true };
  if (k === 'h2h' || k === '1x2' || k === 'moneyline' || k === 'match_odds' || /match.?result|match.?winner|match.?odds|money.?line|full.?time.?result/.test(hay)) return { key: '1X2', title: t || 'Match Winner', category: 'main' };
  if (/double.?chance/.test(hay)) return { key: 'DOUBLE_CHANCE', title: t || 'Double Chance', category: 'main' };
  if (/draw.?no.?bet|\bdnb\b/.test(hay)) return { key: 'DRAW_NO_BET', title: t || 'Draw No Bet', category: 'main' };
  if (/btts|both.?teams.?to.?score/.test(hay)) return { key: 'BTTS', title: t || 'Both Teams To Score', category: 'goals' };
  if (/handicap|spread/.test(hay)) return { key: 'SPREAD', title: t || 'Handicap / Spread', category: 'handicap' };
  if (k === 'totals' || /over.?under|total/.test(hay)) return { key: 'GOALS_OU', title: t || 'Total Over / Under', category: 'goals' };
  return { key: k.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 40) || 'OTHER', title: t || rawKey, category: 'other' };
}

function inferCountry(key: string, title: string, explicit = ''): string {
  if (explicit.trim()) return explicit.trim();
  const hay = `${key} ${title}`.toLowerCase().replace(/_/g, ' ');
  const checks: Array<[string, RegExp]> = [
    ['England', /\b(england|english|epl|efl|premier league|fa cup|carabao|championship|league one|league two)\b/],
    ['Spain', /\b(spain|spanish|la liga|laliga|segunda)\b/],
    ['Italy', /\b(italy|italian|serie a|serie b|coppa italia)\b/],
    ['Germany', /\b(germany|german|bundesliga|dfb)\b/],
    ['France', /\b(france|french|ligue 1|ligue 2)\b/],
    ['Scotland', /\b(scotland|scottish|spl|premiership)\b/],
    ['Turkey', /\b(turkey|turkiye|super lig)\b/],
    ['Saudi Arabia', /\b(saudi|roshn)\b/],
    ['Iraq', /\biraq\b/],
    ['USA', /\b(usa|mls|nfl|nba|nhl|ncaa|mlb)\b/],
    ['Brazil', /\bbrazil|brasileirao\b/],
    ['Argentina', /\bargentina\b/],
    ['International', /\b(uefa|fifa|atp|wta|euroleague|world cup|champions league|europa|conference league|nations league)\b/]
  ];
  for (const [c, rx] of checks) if (rx.test(hay)) return c;
  return 'Global';
}

function pickOddNum(o: any): number | null {
  const candidates = [o?.price, o?.odds, o?.decimal, o?.back_price, o?.backPrice, o?.best_back, o?.back?.[0]?.price, o?.back?.[0]?.odds];
  for (const v of candidates) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 1.01 && n < 250) return Number(n.toFixed(2));
  }
  return null;
}

function mapOddsRelayEvent(ev: any, marketSetOut?: Set<string>, overrideState = '') {
  const id = String(ev?.id ?? ev?.event_id ?? ev?.eventId ?? '').trim();
  const rawSportKey = String(ev?.sport_key ?? ev?.sportKey ?? ev?.sport ?? '').trim();
  const uiSport = normalizeSportSlug(rawSportKey || String(ev?.sport_title ?? ev?.competition ?? ev?.league ?? ''));
  const compTitle = String(ev?.competition_name ?? ev?.competition ?? ev?.league_name ?? ev?.league ?? ev?.tournament ?? ev?.sport_title ?? rawSportKey ?? uiSport).trim();
  const leagueSlug = String(ev?.competition_key ?? ev?.league_key ?? `${uiSport}.${normTok(compTitle).slice(0, 28) || 'general'}`).trim();
  const commence = String(ev?.commence_time ?? ev?.start_time ?? ev?.startTime ?? ev?.kickoff ?? ev?.date ?? '').trim();
  const pair = String(ev?.event_name ?? ev?.eventName ?? ev?.name ?? ev?.title ?? '').split(/\s+(?:vs\.?|v\.?|@|-)\s+/i).map((x) => x.trim()).filter(Boolean);
  const homeName = String(ev?.home_team ?? ev?.homeTeam ?? ev?.home?.name ?? ev?.participants?.[0]?.name ?? pair[0] ?? 'Home').trim();
  const awayName = String(ev?.away_team ?? ev?.awayTeam ?? ev?.away?.name ?? ev?.participants?.[1]?.name ?? pair[1] ?? 'Away').trim();
  const rawSt = String(overrideState || ev?.state || ev?.status || '').toLowerCase();
  const isLive = Boolean(!overrideState && (ev?.in_play || ev?.inPlay || ev?.is_live || ev?.live)) || /live|in_play|inplay|started|1h|2h|ht/.test(rawSt);
  const isPost = /post|finished|complete|ended|settled|gone|cancel/.test(rawSt);
  const state = isPost ? 'post' : (isLive ? 'in' : 'pre');
  const country = inferCountry(rawSportKey || leagueSlug, compTitle, String(ev?.country ?? ev?.country_name ?? ''));
  const eventLink = sanitizeHttpLink(ev?.link ?? ev?.url);

  // Normalize venue/bookmaker list across ALL OddsRelay v2 payload shapes:
  // 1) ev.bookmakers[] / ev.venues[] / ev.books[] -> each with .markets[] -> .outcomes[]
  // 2) ev.markets[] -> outcomes[] with .back[] per bookmaker OR direct .price/.odds
  let books: any[] = [];
  if (Array.isArray(ev?.bookmakers) && ev.bookmakers.length) books = ev.bookmakers;
  else if (Array.isArray(ev?.venues) && ev.venues.length) books = ev.venues;
  else if (Array.isArray(ev?.books) && ev.books.length) books = ev.books;
  else if (Array.isArray(ev?.markets) && ev.markets.length) {
    // Pivot ev.markets -> per-bookmaker synthetic records if outcomes carry back[] quotes, plus a consensus record
    const byBook = new Map<string, { key: string; name: string; is_exchange: boolean; link: string | null; last_update: string; markets: Map<string, any> }>();
    const ensureBk = (bKey: string, bName: string, isEx: boolean, bLink: string | null, upd: string) => {
      const k = bKey || normTok(bName) || 'oddsrelay';
      if (!byBook.has(k)) byBook.set(k, { key: k, name: bName || k, is_exchange: isEx, link: bLink, last_update: upd, markets: new Map() });
      return byBook.get(k)!;
    };
    for (const m of ev.markets) {
      const mKey = String(m?.key ?? m?.market_key ?? m?.type ?? 'h2h');
      const mTitle = String(m?.title ?? m?.name ?? mKey);
      const outs = Array.isArray(m?.outcomes) ? m.outcomes : (Array.isArray(m?.selections) ? m.selections : []);
      let hadBackArray = false;
      for (const o of outs) {
        const backArr = Array.isArray(o?.back) ? o.back : (Array.isArray(o?.bookmakers) ? o.bookmakers : []);
        if (backArr.length) {
          hadBackArray = true;
          for (const bq of backArr) {
            const bkName = String(bq?.bookmaker_name ?? bq?.bookmaker ?? bq?.venue ?? bq?.name ?? bq?.key ?? 'Bookmaker').trim();
            const bkKey = String(bq?.bookmaker_key ?? bq?.key ?? normTok(bkName)).trim();
            const isEx = Boolean(bq?.exchange || bq?.is_exchange || /exchange|betfair|smarkets|matchbook/i.test(`${bkKey} ${bkName}`));
            const rec = ensureBk(bkKey, bkName, isEx, sanitizeHttpLink(bq?.link ?? bq?.url), String(bq?.last_update ?? bq?.updated_at ?? ev?.updated_at ?? ''));
            if (!rec.markets.has(mKey)) rec.markets.set(mKey, { key: mKey, title: mTitle, outcomes: [] });
            rec.markets.get(mKey).outcomes.push({ name: o?.name ?? o?.label ?? o?.selection, price: bq?.price ?? bq?.odds ?? bq?.decimal, point: o?.point ?? o?.line ?? bq?.line, link: bq?.link ?? bq?.url ?? o?.link });
          }
        }
      }
      if (!hadBackArray && outs.length) {
        const rec = ensureBk('oddsrelay', 'OddsRelay', false, eventLink, String(ev?.updated_at ?? ''));
        rec.markets.set(mKey, { key: mKey, title: mTitle, outcomes: outs });
      }
    }
    books = [...byBook.values()].map((b) => ({ ...b, markets: [...b.markets.values()] }));
  }

  const hTok = normTok(homeName), aTok = normTok(awayName);
  const bookQuotes: BookQuote[] = [];
  const extraMarkets: Array<{ marketKey: string; title: string; category: string; options: Array<{ pick: string; label: string; line: number | null; odds: number }> }> = [];
  let total: any = undefined;
  const addedExtra = new Set<string>();

  for (const bk of books) {
    const bkKey = String(bk?.bookmaker_key ?? bk?.venue_key ?? bk?.key ?? bk?.id ?? '').trim();
    const bkName = String(bk?.bookmaker_name ?? bk?.venue_name ?? bk?.title ?? bk?.name ?? bkKey ?? 'Bookmaker').trim();
    const bkLink = sanitizeHttpLink(bk?.link ?? bk?.url);
    const bkUpdate = String(bk?.last_update ?? bk?.updated_at ?? ev?.updated_at ?? '');
    const isExchange = Boolean(bk?.exchange || bk?.is_exchange || /exchange|betfair|smarkets|matchbook/i.test(`${bkKey} ${bkName}`));
    let qH: number | null = null, qD: number | null = null, qA: number | null = null;
    let qHL: string | null = null, qDL: string | null = null, qAL: string | null = null, qML = bkLink;

    const bkMarkets = Array.isArray(bk?.markets) ? bk.markets : [];
    for (const m of bkMarkets) {
      if (m?.suspended === true || String(m?.status || '').toLowerCase() === 'suspended') continue;
      const cls = classifyMarket(String(m?.key ?? m?.market_key ?? m?.type ?? 'h2h'), String(m?.title ?? m?.name ?? ''));
      if (cls.blocked) continue;
      if (marketSetOut) marketSetOut.add(cls.key);
      const mktLink = sanitizeHttpLink(m?.link ?? m?.url) || bkLink;
      const rawOuts = Array.isArray(m?.outcomes) ? m.outcomes : (Array.isArray(m?.selections) ? m.selections : []);
      const outs = rawOuts
        .filter((o: any) => !o?.suspended)
        .map((o: any) => {
          const odd = pickOddNum(o);
          if (odd === null) return null;
          const lr = o?.point ?? o?.line ?? o?.handicap;
          const line = lr !== undefined && lr !== null && lr !== '' && Number.isFinite(Number(lr)) ? Number(lr) : null;
          const label = String(o?.name ?? o?.label ?? o?.selection ?? '').trim();
          return { pick: label.toUpperCase().replace(/[^A-Z0-9._-]/g, '_').slice(0, 32), label, line, odds: odd, link: sanitizeHttpLink(o?.link ?? o?.url) || mktLink };
        }).filter(Boolean) as Array<{ pick: string; label: string; line: number | null; odds: number; link: string | null }>;
      if (!outs.length) continue;

      if (cls.key === '1X2' && qH === null && qA === null) {
        if (mktLink && !qML) qML = mktLink;
        const dOut = outs.find((o) => /^(the\s+)?(draw|tie|x)$/i.test(o.label));
        const nonD = outs.filter((o) => o !== dOut);
        let hOut = nonD.find((o) => { const lt = normTok(o.label); return lt === hTok || (hTok.length >= 4 && (lt.includes(hTok) || hTok.includes(lt))) || o.pick === '1' || o.pick === 'HOME'; }) || nonD[0] || null;
        let aOut = nonD.find((o) => o !== hOut && (() => { const lt = normTok(o.label); return lt === aTok || (aTok.length >= 4 && (lt.includes(aTok) || aTok.includes(lt))) || o.pick === '2' || o.pick === 'AWAY'; })()) || nonD.find((o) => o !== hOut) || null;
        if (hOut && aOut) { qH = hOut.odds; qA = aOut.odds; qD = dOut ? dOut.odds : null; qHL = hOut.link; qAL = aOut.link; qDL = dOut ? dOut.link : null; }
      } else if (cls.key === 'GOALS_OU' && !total) {
        const ov = outs.find((o) => /^over/i.test(o.label));
        const un = outs.find((o) => /^under/i.test(o.label) && (ov?.line === null || o.line === ov?.line));
        if (ov || un) total = { ...(ov ? { over: { close: { line: String(ov.line ?? '2.5'), odds: String(ov.odds) } } } : {}), ...(un ? { under: { close: { line: String(un.line ?? '2.5'), odds: String(un.odds) } } } : {}) };
        if (!addedExtra.has(cls.key)) { addedExtra.add(cls.key); extraMarkets.push({ marketKey: cls.key, title: cls.title, category: cls.category, options: outs.slice(0, 16).map(({ pick, label, line, odds }) => ({ pick, label, line, odds })) }); }
      } else if (cls.key !== '1X2' && !addedExtra.has(cls.key)) {
        addedExtra.add(cls.key);
        extraMarkets.push({ marketKey: cls.key, title: cls.title, category: cls.category, options: outs.slice(0, 24).map(({ pick, label, line, odds }) => ({ pick, label, line, odds })) });
      }
    }

    if (qH && qA) {
      const has3 = Boolean(qD);
      const ov = has3 ? (1 / qH + 1 / qD! + 1 / qA) : (1 / qH + 1 / qA);
      if (ov >= 0.85 && ov <= 1.55) {
        bookQuotes.push({ key: bkKey || normTok(bkName), name: bkName, isExchange, lastUpdate: bkUpdate, link: qML || qHL || qAL || eventLink, home: qH, draw: qD, away: qA, homeLink: qHL, drawLink: qDL, awayLink: qAL, overround: Number(ov.toFixed(4)) });
      }
    }
  }

  bookQuotes.sort((a, b) => ((a.isExchange ? 0.04 : 0) + Math.abs((a.overround || 1.06) - 1.04)) - ((b.isExchange ? 0.04 : 0) + Math.abs((b.overround || 1.06) - 1.04)));
  const primary = bookQuotes[0] || null;
  const moneyline = primary ? { home: { close: { odds: String(primary.home) } }, ...(primary.draw ? { draw: { close: { odds: String(primary.draw) } } } : {}), away: { close: { odds: String(primary.away) } } } : undefined;

  let bestH: any = null, bestD: any = null, bestA: any = null;
  for (const q of bookQuotes) {
    if (q.home && (!bestH || q.home > bestH.odds)) bestH = { odds: q.home, bookmaker: q.name, link: q.homeLink || q.link };
    if (q.draw && (!bestD || q.draw > bestD.odds)) bestD = { odds: q.draw, bookmaker: q.name, link: q.drawLink || q.link };
    if (q.away && (!bestA || q.away > bestA.odds)) bestA = { odds: q.away, bookmaker: q.name, link: q.awayLink || q.link };
  }
  const bestOv = (bestH && bestA) ? (bestD ? (1 / bestH.odds + 1 / bestD.odds + 1 / bestA.odds) : (1 / bestH.odds + 1 / bestA.odds)) : null;
  const bestOdds = bookQuotes.length ? { home: bestH, draw: bestD, away: bestA, bookmakerCount: bookQuotes.length, hasArb: bestOv !== null && bestOv < 0.995, bestMarginPct: bestOv !== null ? Number(((bestOv - 1) * 100).toFixed(2)) : null } : null;

  const oddsEntry = (moneyline || total || extraMarkets.length) ? {
    provider: { displayName: primary ? `${primary.name}${bookQuotes.length > 1 ? ` (+${bookQuotes.length - 1})` : ''}` : 'OddsRelay', name: primary?.name || 'OddsRelay' },
    isLive: state === 'in' && Boolean(primary),
    updatedAt: primary?.lastUpdate || String(ev?.updated_at || new Date().toISOString()),
    ...(moneyline ? { moneyline } : {}), ...(total ? { total } : {}), ...(extraMarkets.length ? { extraMarkets } : {}),
    bookmakers: bookQuotes.slice(0, 16), bestOdds
  } : null;

  return {
    id, date: commence, _sport: uiSport, _sportKey: rawSportKey || uiSport, _leagueSlug: leagueSlug, _leagueName: compTitle || leagueSlug,
    _leagueCountry: country, _leagueFlag: COUNTRY_FLAGS[country.toLowerCase()] || sportIcon(uiSport), _eventLink: eventLink || primary?.link || '', _provider: 'oddsrelay',
    status: { displayClock: String(ev?.clock ?? (isLive ? 'LIVE' : '')), type: { state, completed: isPost, shortDetail: isLive ? (ev?.clock || 'LIVE') : (isPost ? 'FT' : rawSt || 'PRE'), detail: String(ev?.status || rawSt || '') } },
    competitions: [{
      id, date: commence,
      competitors: [
        { homeAway: 'home', score: ev?.scores?.home ?? ev?.home_score ?? '', team: { id: `${id}-h`, displayName: homeName, shortDisplayName: homeName.slice(0, 14), abbreviation: homeName.slice(0, 3).toUpperCase() } },
        { homeAway: 'away', score: ev?.scores?.away ?? ev?.away_score ?? '', team: { id: `${id}-a`, displayName: awayName, shortDisplayName: awayName.slice(0, 14), abbreviation: awayName.slice(0, 3).toUpperCase() } }
      ],
      odds: oddsEntry ? [oddsEntry] : []
    }]
  };
}

async function fetchAf(base: string, path: string, key: string, timeoutMs = 10000) {
  const host = (() => { try { return new URL(base).hostname.toLowerCase(); } catch { return ''; } })();
  const headers: Record<string, string> = { Accept: 'application/json', ...(host.includes('rapidapi.com') ? { 'x-rapidapi-key': key, 'x-rapidapi-host': host } : { 'x-apisports-key': key }) };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const res = await fetch(`${base}${path}`, { signal: ctrl.signal, headers });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const err = (!res.ok ? `API_FOOTBALL_HTTP_${res.status}` : '');
    return { ok: res.ok && !err, status: res.status, latencyMs: Math.max(1, Date.now() - t0), json: data, error: err };
  } catch (e) {
    return { ok: false, status: 502, latencyMs: Math.max(1, Date.now() - t0), json: {}, error: String((e as Error)?.message || e) };
  } finally { clearTimeout(timer); }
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

  const callerClient = createClient(supabaseUrl, anonKey || serviceKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } });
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

  const [{ data: settingsRow }, { data: secretsRow }] = await Promise.all([
    admin.from('sportsbook_settings').select('enabled, visible_to_users, maintenance_mode, provider_mode, provider_primary').eq('id', 'default').maybeSingle(),
    admin.from('sportsbook_provider_secrets').select('provider_type, sports_api_key, live_api_key, sports_base_url, live_base_url').eq('id', 'default').maybeSingle()
  ]);

  const envOr = cleanApiKey(Deno.env.get('ODDSRELAY_KEY') || Deno.env.get('ODDSRELAY_API_KEY') || Deno.env.get('ODDS_RELAY_KEY'));
  const envAf = cleanApiKey(Deno.env.get('APIFOOTBALL_KEY') || Deno.env.get('API_FOOTBALL_KEY'));
  const envOdds = cleanApiKey(Deno.env.get('THE_ODDS_API_KEY'));
  const envFd = cleanApiKey(Deno.env.get('FOOTBALL_DATA_KEY'));
  const rawS = cleanApiKey(secretsRow?.sports_api_key);
  const rawL = cleanApiKey(secretsRow?.live_api_key);
  const savedSUrl = normalizeHttpsBaseUrl(secretsRow?.sports_base_url);
  const savedLUrl = normalizeHttpsBaseUrl(secretsRow?.live_base_url);

  const looksLikeOddsRelay =
    secretsRow?.provider_type === 'oddsrelay' ||
    settingsRow?.provider_primary === 'oddsrelay' ||
    savedSUrl.toLowerCase().includes('oddsrelay.io') ||
    savedLUrl.toLowerCase().includes('oddsrelay.io') ||
    rawS.startsWith('or_') ||
    rawL.startsWith('or_');

  const providerType = looksLikeOddsRelay
    ? 'oddsrelay'
    : String(secretsRow?.provider_type || settingsRow?.provider_primary || (envOr ? 'oddsrelay' : (envAf ? 'api_football' : 'espn_public')));

  // Accept OddsRelay key from EITHER Admin Panel (server-side locked table) OR Supabase Edge Function Secrets!
  const dbOrKey = (providerType === 'oddsrelay' ? (rawS || rawL) : '') || (rawS.startsWith('or_') ? rawS : (rawL.startsWith('or_') ? rawL : ''));
  const orKey = dbOrKey || envOr;
  const orKeySource = dbOrKey ? 'db:sportsbook_provider_secrets' : (envOr ? 'env:ODDSRELAY_KEY' : 'none');
  const orBase = (savedSUrl.toLowerCase().includes('oddsrelay') ? savedSUrl : (savedLUrl.toLowerCase().includes('oddsrelay') ? savedLUrl : '')) || DEFAULT_OR_BASE;
  const afKey = (providerType === 'api_football' ? (rawL || rawS) : '') || envAf;
  const afBase = savedLUrl || savedSUrl || DEFAULT_AF_BASE;

  const log = (prov: string, ep: string, lg: string, code: number, ms: number, hit: boolean, liveCnt: number | null, err: string | null) => {
    admin.from('sportsbook_provider_logs').insert({ provider: prov, endpoint_action: ep, league_slug: lg || 'system', status_code: code, latency_ms: ms, cache_hit: hit, live_match_count: liveCnt, error_msg: err ? err.slice(0, 290) : null }).then(() => {}, () => {});
  };

  if (action === 'save_provider_config' || action === 'save_keys') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    const allowed = new Set(['auto', 'espn_public', 'oddsrelay', 'api_football', 'the_odds_api', 'football_data_org', 'custom']);
    const pType = allowed.has(String(body?.provider_type || '')) ? String(body.provider_type) : 'oddsrelay';
    const nextSUrl = normalizeHttpsBaseUrl(body?.sports_base_url) || (pType === 'oddsrelay' ? DEFAULT_OR_BASE : (pType === 'api_football' ? DEFAULT_AF_BASE : ''));
    const nextLUrl = normalizeHttpsBaseUrl(body?.live_base_url) || nextSUrl;
    const patch: Record<string, unknown> = { id: 'default', provider_type: pType, sports_base_url: nextSUrl, live_base_url: nextLUrl, updated_by: caller.id };
    if (typeof body?.sports_api_key === 'string' && cleanApiKey(body.sports_api_key)) patch.sports_api_key = cleanApiKey(body.sports_api_key).slice(0, 256);
    else if (body?.clear_sports_key === true) patch.sports_api_key = '';
    if (typeof body?.live_api_key === 'string' && cleanApiKey(body.live_api_key)) patch.live_api_key = cleanApiKey(body.live_api_key).slice(0, 256);
    else if (body?.clear_live_key === true) patch.live_api_key = '';

    let { error: upErr } = await admin.from('sportsbook_provider_secrets').upsert(patch, { onConflict: 'id' });
    // Graceful fallback if DB CHECK constraint does not include 'oddsrelay' yet: store as 'custom' + api.oddsrelay.io
    if (upErr && pType === 'oddsrelay' && /check constraint|provider_type/i.test(upErr.message || '')) {
      const retry = await admin.from('sportsbook_provider_secrets').upsert({ ...patch, provider_type: 'custom', sports_base_url: nextSUrl || DEFAULT_OR_BASE, live_base_url: nextLUrl || DEFAULT_OR_BASE }, { onConflict: 'id' });
      upErr = retry.error;
    }
    if (upErr) return json(req, { ok: false, error: upErr.message }, 400);
    memCache.clear();
    const pMode = body?.provider_mode === 'demo' ? 'demo' : (body?.provider_mode === 'live' ? 'live' : null);
    await admin.from('sportsbook_settings').update(pMode ? { provider_mode: pMode, provider_primary: pType } : { provider_primary: pType }).eq('id', 'default');
    const finalS = (patch.sports_api_key as string | undefined) ?? rawS, finalL = (patch.live_api_key as string | undefined) ?? rawL;
    const finalOr = (pType === 'oddsrelay' ? (finalS || finalL) : '') || envOr;
    const sSet = isSet(finalS || envOr || envOdds || envAf), lSet = isSet(finalL || finalS || envOr || envAf || envFd);
    return json(req, {
      ok: true, saved: true, provider_type: pType, sports_base_url: nextSUrl, live_base_url: nextLUrl,
      sports_key_set: sSet, sports_key_configured: sSet, sports_key_hint: hint4(finalS || envOr || envAf),
      live_key_set: lSet, live_key_configured: lSet, live_key_hint: hint4(finalL || finalS || envOr || envAf),
      oddsrelay_ready: isSet(finalOr), key_source: (pType === 'oddsrelay' && (finalS || finalL)) ? 'db:sportsbook_provider_secrets' : (envOr ? 'env:ODDSRELAY_KEY' : 'none')
    }, 200);
  }

  if (action === 'get_provider_status') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    const activeS = rawS || envOr || envOdds || envAf, activeL = rawL || rawS || envOr || envAf || envFd;
    const defUrl = providerType === 'oddsrelay' ? DEFAULT_OR_BASE : (providerType === 'api_football' ? DEFAULT_AF_BASE : '');
    return json(req, {
      ok: true, provider_type: providerType, provider_mode: settingsRow?.provider_mode || 'live',
      sports_base_url: (providerType === 'oddsrelay' ? orBase : savedSUrl) || defUrl,
      live_base_url: (providerType === 'oddsrelay' ? orBase : savedLUrl) || defUrl,
      sports_key_configured: isSet(activeS), sports_key_set: isSet(activeS), sports_key_hint: hint4(activeS),
      live_key_configured: isSet(activeL), live_key_set: isSet(activeL), live_key_hint: hint4(activeL),
      oddsrelay_ready: isSet(orKey), key_source: orKeySource, api_football_ready: isSet(afKey),
      env_keys: { oddsrelay: isSet(envOr), api_football: isSet(envAf), the_odds_api: isSet(envOdds), football_data_org: isSet(envFd) }
    }, 200);
  }

  if (action === 'oddsrelay_health' || action === 'oddsrelay_usage' || action === 'oddsrelay_pricing') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(orKey)) return json(req, { ok: false, status: 'NOT_SET', key_configured: false, error: 'ODDSRELAY_KEY_NOT_CONFIGURED', hint: 'Paste your OddsRelay key (or_live_...) in Sports / Odds API Key above and click Save, or set ODDSRELAY_KEY in Supabase Secrets.' }, 200);
    const ep = action === 'oddsrelay_usage' ? '/v2/usage' : (action === 'oddsrelay_pricing' ? '/v2/pricing' : '/v2/health');
    let r = await fetchOddsRelay(orBase, ep, orKey, { timeoutMs: 9000 });
    if (!r.ok && action === 'oddsrelay_health' && r.status === 404) {
      r = await fetchOddsRelay(orBase, '/v2/sports', orKey, { timeoutMs: 9000 });
    }
    log('oddsrelay', action.replace('oddsrelay_', ''), 'system', r.status, r.latencyMs, false, null, r.error || null);
    return json(req, { ok: r.ok, status: r.status, latency_ms: r.latencyMs, key_configured: true, key_source: orKeySource, is_pub_key: orKey.startsWith('or_pub_'), base_url: orBase, tokens: r.tokens, data: r.json, error: r.error || null, hint: !r.ok ? buildOrHint(r.status, r.error, orKey) : null }, 200);
  }

  if (action === 'oddsrelay_discover') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(orKey)) return json(req, { ok: false, status: 'NOT_SET', key_source: orKeySource, error: 'ODDSRELAY_KEY_NOT_CONFIGURED', hint: 'Paste your OddsRelay key (or_live_...) in Admin -> Sportsbook -> Sports / Odds API Key -> Save, or set ODDSRELAY_KEY in Supabase Secrets.' }, 200);
    const region = cleanParam(body?.region, DEFAULT_OR_REGION, 64), sports = cleanParam(body?.sports, DEFAULT_OR_SPORTS, 160);
    let [spRes, rgRes, bkRes, evRes] = await Promise.all([
      fetchOddsRelayPaged(orBase, '/v2/sports', orKey, { arrayKeys: ['sports'], maxPages: 6 }),
      fetchOddsRelay(orBase, '/v2/regions', orKey, { timeoutMs: 9000 }),
      fetchOddsRelayPaged(orBase, '/v2/bookmakers', orKey, { arrayKeys: ['bookmakers'], maxPages: 6 }),
      fetchOddsRelayPaged(orBase, `/v2/events?region=${encodeURIComponent(region)}&sports=${encodeURIComponent(sports)}`, orKey, { arrayKeys: ['events'], maxPages: 6 })
    ]);
    if (!evRes.ok && (evRes.status === 400 || evRes.status === 404 || evRes.status === 422)) {
      const fb = await fetchOddsRelayPaged(orBase, `/v2/events?region=${encodeURIComponent(region)}`, orKey, { arrayKeys: ['events'], maxPages: 5 });
      if (fb.ok) evRes = fb;
    }
    let rawFallbackUsed = false;
    if (!evRes.items.length) {
      // Fallback to the exact multi-sport raw odds endpoint if /v2/events returned empty or failed
      const rawR = await fetchOddsRelay(orBase, `/v2/odds/raw?region=${encodeURIComponent(region)}&sports=${encodeURIComponent(sports)}&markets=${DEFAULT_OR_MARKETS}&includeLinks=true`, orKey, { timeoutMs: 14000 });
      if (rawR.ok) {
        const rawItems = extractArray(rawR.json, 'events', 'data');
        if (rawItems.length) {
          evRes = { ok: true, items: rawItems, pages: 1, nextCursor: null, tokens: rawR.tokens, etag: rawR.etag, error: '', status: rawR.status, truncated: false };
          rawFallbackUsed = true;
        }
      } else if (!evRes.error) {
        evRes = { ...evRes, error: rawR.error, status: rawR.status };
      }
    }

    const endpoint_status = {
      sports: { ok: spRes.ok, status: spRes.status, error: spRes.error || null },
      regions: { ok: rgRes.ok, status: rgRes.status, error: rgRes.error || null },
      bookmakers: { ok: bkRes.ok, status: bkRes.status, error: bkRes.error || null },
      events: { ok: evRes.ok, status: evRes.status, error: evRes.error || null, raw_fallback: rawFallbackUsed }
    };

    const compMap = new Map<string, any>();
    for (const s of spRes.items) {
      const key = String(s?.key ?? s?.sport_key ?? s?.id ?? '').trim();
      if (!key) continue;
      const title = String(s?.title ?? s?.name ?? key).trim();
      compMap.set(key, {
        competition_key: key,
        sport_group: String(s?.group ?? s?.sport ?? normalizeSportSlug(key)),
        country: inferCountry(key, title, String(s?.country ?? '')),
        title,
        active: s?.active !== false,
        availability_status: 'available_no_events',
        live_event_count: 0,
        upcoming_event_count: 0
      });
    }

    const sportCounts: Record<string, number> = {};
    let totalLive = 0, totalUp = 0;
    for (const ev of evRes.items) {
      const rawSp = String(ev?.sport_key ?? ev?.sport ?? '').trim();
      const sp = normalizeSportSlug(rawSp || String(ev?.competition ?? ev?.league ?? ''));
      sportCounts[sp] = (sportCounts[sp] || 0) + 1;
      const isLv = Boolean(ev?.in_play || ev?.inPlay || ev?.is_live) || /live|in_play/.test(String(ev?.state ?? ev?.status ?? '').toLowerCase());
      if (isLv) totalLive++; else totalUp++;

      const compTitle = String(ev?.competition_name ?? ev?.competition ?? ev?.league_name ?? ev?.league ?? ev?.sport_title ?? rawSp ?? sp).trim();
      const compKey = String(ev?.competition_key ?? ev?.league_key ?? (compTitle && compTitle !== rawSp ? `${sp}.${normTok(compTitle).slice(0, 28)}` : (rawSp || sp))).trim();
      if (!compMap.has(compKey)) {
        compMap.set(compKey, {
          competition_key: compKey,
          sport_group: sp,
          country: inferCountry(compKey, compTitle, String(ev?.country ?? '')),
          title: compTitle || compKey,
          active: true,
          availability_status: 'available_with_events',
          live_event_count: 0,
          upcoming_event_count: 0
        });
      }
      const entry = compMap.get(compKey);
      if (isLv) entry.live_event_count += 1; else entry.upcoming_event_count += 1;
      entry.availability_status = 'available_with_events';
    }

    const comps = [...compMap.values()];
    const books = bkRes.items.map((b: any) => ({ bookmaker_key: String(b?.key ?? b?.bookmaker_key ?? ''), title: String(b?.title ?? b?.name ?? b?.key ?? ''), is_exchange: Boolean(b?.exchange || /exchange|betfair|smarkets|matchbook/i.test(String(b?.title || b?.key || ''))) })).filter((b: any) => b.bookmaker_key);
    const anyOk = spRes.ok || evRes.ok || bkRes.ok || rgRes.ok;
    const primaryErr = !anyOk ? (evRes.error || spRes.error || bkRes.error || rgRes.error || 'ODDSRELAY_DISCOVER_FAILED') : null;
    const primaryStatus = !anyOk ? (evRes.status || spRes.status || bkRes.status || rgRes.status || 502) : 200;
    const hint = !anyOk ? buildOrHint(primaryStatus, String(primaryErr || ''), orKey) : '';
    const tokens = {
      cost: evRes.tokens.cost ?? spRes.tokens.cost ?? null,
      remaining: evRes.tokens.remaining ?? spRes.tokens.remaining ?? bkRes.tokens.remaining ?? rgRes.tokens.remaining ?? null,
      limit: evRes.tokens.limit ?? spRes.tokens.limit ?? bkRes.tokens.limit ?? rgRes.tokens.limit ?? null,
      resetAt: evRes.tokens.resetAt ?? spRes.tokens.resetAt ?? bkRes.tokens.resetAt ?? rgRes.tokens.resetAt ?? null
    };
    log('oddsrelay', 'discover', sports, primaryStatus, 0, false, totalLive, primaryErr);
    return json(req, {
      ok: anyOk,
      provider: 'oddsrelay',
      provider_status: (spRes.ok && evRes.ok) ? 'healthy' : (anyOk ? 'partial' : 'api_error'),
      key_source: orKeySource,
      is_pub_key: orKey.startsWith('or_pub_'),
      base_url: orBase,
      region,
      sports_queried: sports,
      sport_event_counts: sportCounts,
      total_countries: new Set(comps.map((c: any) => c.country)).size,
      total_competitions: comps.length,
      available_with_events: comps.filter((c: any) => c.availability_status === 'available_with_events').length,
      live_event_count: totalLive,
      upcoming_event_count: totalUp,
      regions: extractArray(rgRes.json, 'regions'),
      bookmakers_total: books.length,
      bookmakers: books.slice(0, 120),
      competitions: comps.slice(0, 500),
      tokens,
      endpoint_status,
      synced_at: new Date().toISOString(),
      error: primaryErr,
      ...(hint ? { hint } : {})
    }, 200);
  }

  if (action === 'oddsrelay_quote') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(orKey)) return json(req, { ok: false, error: 'ODDSRELAY_KEY_NOT_CONFIGURED' }, 200);
    const region = cleanParam(body?.region, DEFAULT_OR_REGION, 64), sports = cleanParam(body?.sports, DEFAULT_OR_SPORTS, 160), markets = cleanParam(body?.markets, DEFAULT_OR_MARKETS, 256);
    const r = await fetchOddsRelay(orBase, `/v2/odds/raw?quote=true&region=${encodeURIComponent(region)}&sports=${encodeURIComponent(sports)}&markets=${encodeURIComponent(markets)}&includeLinks=true`, orKey);
    return json(req, { ok: r.ok, status: r.status, tokens: r.tokens, quote: r.json, error: r.error || null }, 200);
  }

  if (action === 'oddsrelay_changes') {
    if (!isSet(orKey)) return json(req, { ok: false, error: 'ODDSRELAY_KEY_NOT_CONFIGURED' }, 200);
    const since = String(body?.since || '').trim().slice(0, 64);
    const r = await fetchOddsRelay(orBase, `/v2/events/changes${since ? `?since=${encodeURIComponent(since)}` : ''}`, orKey);
    return json(req, { ok: r.ok, status: r.status, tokens: r.tokens, data: r.json, error: r.error || null }, 200);
  }

  if (action === 'check_key' || action === 'status' || action === 'test_api_football') {
    if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
    if (!isSet(afKey)) return json(req, { ok: false, status: 'NOT_SET', error: 'API_FOOTBALL_KEY_NOT_CONFIGURED' }, 200);
    const st = await fetchAf(normalizeHttpsBaseUrl(body?.base_url) || afBase, '/status', afKey, 9000);
    return json(req, { ok: st.ok, status: st.ok ? 'READY' : 'KEY_ERROR', http_status: st.status, latency_ms: st.latencyMs, error: st.error || null }, 200);
  }

  const nonProAllowed = Boolean(settingsRow?.enabled && settingsRow?.visible_to_users && !settingsRow?.maintenance_mode);
  if (!isPro && !nonProAllowed) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);

  if (action === 'health') {
    return json(req, {
      ok: true, server_time: new Date().toISOString(), provider_primary: providerType, provider_mode: settingsRow?.provider_mode || 'live',
      oddsrelay_default_region: DEFAULT_OR_REGION, oddsrelay_default_sports: DEFAULT_OR_SPORTS, key_source: orKeySource,
      cache_entries: memCache.size, allowed_leagues_count: ALLOWED_LEAGUES.size,
      optional_keys_configured: { oddsrelay: isSet(orKey), api_football: isSet(afKey), the_odds_api: isSet(envOdds), football_data_org: isSet(envFd) }
    }, 200);
  }

  // --- ODDSRELAY v2 PRIMARY MULTI-SPORT RAW ODDS PROVIDER ---
  if (providerType === 'oddsrelay' || action.startsWith('oddsrelay_')) {
    if (!isSet(orKey)) {
      return json(req, { ok: false, provider: 'oddsrelay', error: 'ODDSRELAY_KEY_NOT_CONFIGURED', hint: 'Paste your OddsRelay API key (or_live_...) in Admin -> Sportsbook -> Sports / Odds API Key -> Save, or set ODDSRELAY_KEY in Supabase Secrets.' }, 200);
    }
    const region = cleanParam(body?.region, DEFAULT_OR_REGION, 64);
    const sports = String(body?.sports || '').trim() ? cleanParam(body.sports, DEFAULT_OR_SPORTS, 160) : ((!league || league === 'all_top' || league === 'all') ? DEFAULT_OR_SPORTS : uiSportToOrParam(league));
    const mkts = cleanParam(body?.markets, DEFAULT_OR_MARKETS, 256);
    const includeLinks = body?.includeLinks === false ? 'false' : 'true';

    const loadOddsRelayRaw = async (inPlayOnly = false) => {
      const basePath = `/v2/odds/raw?region=${encodeURIComponent(region)}&sports=${encodeURIComponent(sports)}&markets=${encodeURIComponent(mkts)}&includeLinks=${includeLinks}${inPlayOnly ? '&in_play=only' : ''}`;
      const ck = `or:raw:${region}:${sports}:${mkts}:${includeLinks}:${inPlayOnly ? 'live' : 'all'}`;
      const cached = !forceFresh ? getCache(ck) as { etag: string | null; data: any } | null : null;
      const r = await fetchOddsRelay(orBase, basePath, orKey, { etag: cached?.etag || null, timeoutMs: 14000 });
      if (r.notModified && cached) return { ok: true, notModified: true, cached: true, tokens: r.tokens, data: cached.data, latencyMs: r.latencyMs, status: 304, error: '' };
      if (!r.ok) return { ok: false, notModified: false, cached: false, tokens: r.tokens, data: null, latencyMs: r.latencyMs, status: r.status, error: r.error };

      let rawEvents = extractArray(r.json, 'events', 'data');
      let finalTokens = r.tokens, pages = 1, truncated = false;
      const nextCur = extractNextCursor(r.json);
      if (nextCur && rawEvents.length) {
        const pg = await fetchOddsRelayPaged(orBase, basePath, orKey, { arrayKeys: ['events', 'data'], maxPages: 10, initialCursor: nextCur, initialItems: rawEvents, initialTokens: r.tokens, initialEtag: r.etag });
        rawEvents = pg.items; finalTokens = pg.tokens; pages = pg.pages; truncated = pg.truncated;
      }

      const seen = new Set<string>(), foundMarkets = new Set<string>(), sportCounts: Record<string, number> = {};
      const events = rawEvents.filter((e: any) => { const id = String(e?.id ?? e?.event_id ?? e?.eventId ?? ''); if (!id || seen.has(id)) return false; seen.add(id); return true; })
        .map((e: any) => { const m = mapOddsRelayEvent(e, foundMarkets); sportCounts[m._sport] = (sportCounts[m._sport] || 0) + 1; return m; });
      const data = { events, _provider: 'oddsrelay', _region: region, _sports_queried: sports, _sport_counts: sportCounts, _include_links: includeLinks === 'true', _total_available: events.length, _pages: pages, _truncated: truncated, _with_odds_count: events.filter((e: any) => e.competitions[0]?.odds?.length).length, _market_keys: [...foundMarkets] };
      setCache(ck, { etag: r.etag, data }, inPlayOnly ? 12000 : 40000);
      return { ok: true, notModified: false, cached: false, tokens: finalTokens, data, latencyMs: r.latencyMs, status: r.status, error: '', pages, truncated };
    };

    if (action === 'scoreboard' || action === 'fixtures' || action === 'live' || action === 'oddsrelay_odds') {
      const res = await loadOddsRelayRaw(action === 'live');
      const liveCnt = Array.isArray(res.data?.events) ? res.data.events.filter((e: any) => e?.status?.type?.state === 'in').length : null;
      log('oddsrelay', action, sports, res.status, res.latencyMs, res.cached, liveCnt, res.error || null);
      if (!res.ok) return json(req, { ok: false, provider: 'oddsrelay', error: res.error, status: res.status, tokens: res.tokens, hint: buildOrHint(res.status, res.error, orKey) }, 200);
      return json(req, { ok: true, provider: 'oddsrelay', bulk: true, cached: res.cached, not_modified: res.notModified, tokens: res.tokens, fetched_at: new Date().toISOString(), data: res.data }, 200, 10);
    }

    if (action === 'list_odds_preview') {
      if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
      const res = await loadOddsRelayRaw(false);
      if (!res.ok) return json(req, { ok: false, provider: 'oddsrelay', error: res.error, hint: buildOrHint(res.status, res.error, orKey) }, 200);
      const evs = res.data?.events || [];
      const items = evs.filter((e: any) => e.competitions?.[0]?.odds?.length).slice(0, 120).map((e: any) => {
        const comp = e.competitions[0], o = comp.odds[0], ml = o.moneyline || {}, tot = o.total || {};
        return {
          fixture_id: e.id, home: comp.competitors[0]?.team?.displayName || 'Home', away: comp.competitors[1]?.team?.displayName || 'Away',
          league: e._leagueName, country: e._leagueCountry, flag: e._leagueFlag, is_live: e.status?.type?.state === 'in',
          bookmaker: o.provider?.displayName || 'OddsRelay', market_count: (o.bookmakers?.length || 1),
          home_odd: Number(ml.home?.close?.odds || 0) || null, draw_odd: Number(ml.draw?.close?.odds || 0) || null, away_odd: Number(ml.away?.close?.odds || 0) || null,
          ou_line: tot.over?.close?.line || '2.5', over_odd: Number(tot.over?.close?.odds || 0) || null, under_odd: Number(tot.under?.close?.odds || 0) || null, btts_yes: null
        };
      });
      return json(req, { ok: true, provider: 'oddsrelay', total_fixtures_cached: evs.length, live_odds_count: items.filter((i: any) => i.is_live).length, prematch_odds_count: items.filter((i: any) => !i.is_live).length, total_with_odds: items.length, items }, 200);
    }

    if (action === 'list_leagues') {
      if (!isPro) return json(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403);
      const res = await loadOddsRelayRaw(false);
      if (!res.ok) return json(req, { ok: false, provider: 'oddsrelay', error: res.error, hint: buildOrHint(res.status, res.error, orKey) }, 200);
      const map = new Map<string, any>();
      for (const e of (res.data?.events || [])) {
        if (!map.has(e._leagueSlug)) map.set(e._leagueSlug, { slug: e._leagueSlug, name: e._leagueName, country: e._leagueCountry, flag: e._leagueFlag, sport: e._sport, fixtures: 0, has_odds: true });
        map.get(e._leagueSlug).fixtures += 1;
      }
      const leagues = [...map.values()];
      return json(req, { ok: true, provider: 'oddsrelay', total: leagues.length, with_odds_coverage: leagues.length, leagues }, 200);
    }

    if (action === 'oddsrelay_event_odds' || action === 'summary') {
      const evId = String(body?.eventId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
      if (!evId) return json(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400);
      const ck = `or:ev:${region}:${evId}`;
      const cached = !forceFresh ? getCache(ck) as { etag: string | null; data: any } | null : null;
      const r = await fetchOddsRelay(orBase, `/v2/odds/event/${encodeURIComponent(evId)}?region=${encodeURIComponent(region)}&includeLinks=true`, orKey, { etag: cached?.etag || null });
      const mapped = (r.notModified && cached) ? cached.data : (r.ok ? mapOddsRelayEvent((r.json?.data && !Array.isArray(r.json.data)) ? r.json.data : r.json) : null);
      if (!mapped) return json(req, { ok: false, provider: 'oddsrelay', error: r.error, status: r.status, tokens: r.tokens, hint: buildOrHint(r.status, r.error, orKey) }, 200);
      if (!r.notModified) setCache(ck, { etag: r.etag, data: mapped }, mapped?.status?.type?.state === 'in' ? 10000 : 20000);
      const out = action === 'summary'
        ? { header: { competitions: mapped.competitions }, odds: mapped.competitions[0]?.odds || [], boxscore: { teams: [] }, keyEvents: [], rosters: [], _provider: 'oddsrelay' }
        : mapped;
      return json(req, { ok: true, provider: 'oddsrelay', cached: r.notModified, tokens: r.tokens, data: out }, 200, 10);
    }
    return json(req, { ok: false, error: 'INVALID_ACTION' }, 400);
  }

  // --- ESPN PUBLIC FALLBACK ---
  if (!ALLOWED_LEAGUES.has(league)) return json(req, { ok: false, error: 'INVALID_LEAGUE' }, 400);
  const rawDate = String(body?.date || '').trim(), hasD = /^\d{8}$/.test(rawDate), evId = String(body?.eventId || '').trim();
  const url = (action === 'summary')
    ? `${ESPN_SITE}/${encodeURIComponent(league)}/summary?event=${encodeURIComponent(evId)}`
    : (action === 'standings'
      ? `https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(league)}/standings`
      : `${ESPN_SITE}/${encodeURIComponent(league)}/scoreboard${hasD ? `?dates=${rawDate}` : ''}`);
  const ck = `espn:${action}:${league}:${hasD ? rawDate : evId || 'now'}`;
  const hit = !forceFresh ? getCache(ck) : null;
  if (hit) return json(req, { ok: true, provider: 'espn_public', cached: true, fetched_at: new Date().toISOString(), data: hit }, 200, 8);
  try {
    const up = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!up.ok) return json(req, { ok: false, provider: 'espn_public', error: `UPSTREAM_HTTP_${up.status}` }, 502);
    const data = await up.json();
    setCache(ck, data, 10000);
    return json(req, { ok: true, provider: 'espn_public', cached: false, fetched_at: new Date().toISOString(), data }, 200, 8);
  } catch (e) {
    return json(req, { ok: false, provider: 'espn_public', error: String((e as Error)?.message || e) }, 502);
  }
});

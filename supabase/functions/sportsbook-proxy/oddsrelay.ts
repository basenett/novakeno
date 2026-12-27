// OddsRelay API v2 Multi-Sport Client, Best-Odds Aggregator & Coverage Auditor
// Security: ODDSRELAY_KEY is read strictly from Supabase Edge Function Secrets
// and sent via `x-api-key` header (matching OddsRelay v2 cURL) with Bearer fallback.

export const DEFAULT_ODDSRELAY_BASE = 'https://api.oddsrelay.io';
export const DEFAULT_ODDSRELAY_REGION = 'uk';
export const DEFAULT_ODDSRELAY_SPORTS = 'soccer,tennis,basketball,ice_hockey,american_football,volleyball';
export const DEFAULT_ODDSRELAY_MARKETS = 'h2h';

export type OrTokenInfo = {
  cost: number | null;
  remaining: number | null;
  limit: number | null;
  resetAt: string | null;
};

export type OrFetchResult = {
  ok: boolean;
  notModified: boolean;
  status: number;
  latencyMs: number;
  etag: string | null;
  tokens: OrTokenInfo;
  // deno-lint-ignore no-explicit-any
  json: any;
  error: string;
};

export type OrBookmakerQuote = {
  key: string;
  name: string;
  isExchange: boolean;
  lastUpdate: string;
  link: string | null;
  home: number | null;
  draw: number | null;
  away: number | null;
  homeLink: string | null;
  drawLink: string | null;
  awayLink: string | null;
  overround: number | null;
};

export type PriorityReq = {
  country: string;
  region: 'europe' | 'middle_east_asia' | 'americas' | 'africa' | 'international';
  label: string;
  patterns: string[];
};

export const PRIORITY_FOOTBALL_REQUESTS: PriorityReq[] = [
  { country: 'England', region: 'europe', label: 'Premier League', patterns: ['england', 'epl', 'premier league'] },
  { country: 'England', region: 'europe', label: 'Championship', patterns: ['efl', 'championship'] },
  { country: 'England', region: 'europe', label: 'League One', patterns: ['league one', 'efl1', 'eng_league1'] },
  { country: 'England', region: 'europe', label: 'League Two', patterns: ['league two', 'efl2', 'eng_league2'] },
  { country: 'England', region: 'europe', label: 'FA Cup', patterns: ['fa cup'] },
  { country: 'England', region: 'europe', label: 'EFL Cup', patterns: ['efl cup', 'carabao'] },
  { country: 'France', region: 'europe', label: 'Ligue 1', patterns: ['france', 'ligue 1', 'ligue_one'] },
  { country: 'Spain', region: 'europe', label: 'LaLiga', patterns: ['spain', 'la liga', 'laliga'] },
  { country: 'Italy', region: 'europe', label: 'Serie A', patterns: ['italy', 'serie a'] },
  { country: 'Germany', region: 'europe', label: 'Bundesliga', patterns: ['germany', 'bundesliga'] },
  { country: 'Scotland', region: 'europe', label: 'Premiership', patterns: ['scotland', 'premiership', 'spl'] },
  { country: 'Netherlands', region: 'europe', label: 'Eredivisie', patterns: ['netherlands', 'eredivisie'] },
  { country: 'Portugal', region: 'europe', label: 'Primeira Liga', patterns: ['portugal', 'primeira'] },
  { country: 'Turkey', region: 'europe', label: 'Super Lig', patterns: ['turkey', 'turkiye', 'super lig'] },
  { country: 'Belgium', region: 'europe', label: 'Pro League', patterns: ['belgium', 'pro league', 'jupiler'] },
  { country: 'Saudi Arabia', region: 'middle_east_asia', label: 'Saudi Pro League', patterns: ['saudi', 'roshn'] },
  { country: 'Iraq', region: 'middle_east_asia', label: 'Iraq Stars League', patterns: ['iraq'] },
  { country: 'UAE', region: 'middle_east_asia', label: 'UAE Pro League', patterns: ['uae', 'emirates'] },
  { country: 'Qatar', region: 'middle_east_asia', label: 'Stars League', patterns: ['qatar'] },
  { country: 'Japan', region: 'middle_east_asia', label: 'J.League', patterns: ['japan', 'j_league', 'j1'] },
  { country: 'Brazil', region: 'americas', label: 'Serie A', patterns: ['brazil'] },
  { country: 'USA', region: 'americas', label: 'MLS', patterns: ['usa', 'mls'] },
  { country: 'Argentina', region: 'americas', label: 'Primera Division', patterns: ['argentina'] },
  { country: 'Egypt', region: 'africa', label: 'Egyptian Premier League', patterns: ['egypt'] },
  { country: 'Morocco', region: 'africa', label: 'Botola Pro', patterns: ['morocco', 'botola'] },
  { country: 'International', region: 'international', label: 'UEFA Champions League', patterns: ['champions league', 'ucl'] },
  { country: 'International', region: 'international', label: 'UEFA Europa League', patterns: ['europa league', 'uel'] },
  { country: 'International', region: 'international', label: 'FIFA World Cup', patterns: ['world cup', 'fifa', 'qualifier'] }
];

const numHeader = (h: Headers, ...names: string[]): number | null => {
  for (const n of names) {
    const v = h.get(n);
    if (v !== null && v.trim() !== '') {
      const parsed = Number(v);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
};

export function extractTokens(headers: Headers): OrTokenInfo {
  return {
    cost: numHeader(headers, 'x-tokens-cost', 'x-token-cost', 'x-requests-last'),
    remaining: numHeader(headers, 'x-tokens-remaining', 'x-token-remaining', 'x-requests-remaining'),
    limit: numHeader(headers, 'x-tokens-limit', 'x-token-limit'),
    resetAt: headers.get('x-tokens-reset') || headers.get('x-token-reset') || null
  };
}

export function sanitizeHttpsLink(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s || s.length > 1024) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function normalizeOddsRelaySportSlug(rawSport: string): string {
  const s = String(rawSport || '').trim().toLowerCase();
  if (!s) return 'football';
  if (s.startsWith('american_football') || s.includes('nfl') || s.includes('ncaaf')) return 'american_football';
  if (s.startsWith('soccer') || s === 'football') return 'football';
  if (s.startsWith('tennis') && !s.includes('table')) return 'tennis';
  if (s.includes('table_tennis') || s.includes('ping_pong')) return 'table_tennis';
  if (s.startsWith('basketball') || s.includes('nba') || s.includes('euroleague')) return 'basketball';
  if (s.startsWith('ice_hockey') || s.startsWith('hockey') || s.includes('nhl')) return 'hockey';
  if (s.startsWith('volleyball')) return 'volleyball';
  if (s.startsWith('cricket')) return 'cricket';
  return 'football';
}

export function uiSportToOddsRelayParam(rawSport: string): string {
  const s = String(rawSport || '').trim().toLowerCase();
  if (!s || s === 'all' || s === 'all_top' || s === 'live') return DEFAULT_ODDSRELAY_SPORTS;
  const map: Record<string, string> = {
    football: 'soccer',
    soccer: 'soccer',
    tennis: 'tennis',
    basketball: 'basketball',
    hockey: 'ice_hockey',
    ice_hockey: 'ice_hockey',
    american_football: 'american_football',
    volleyball: 'volleyball'
  };
  return map[s] || s.replace(/[^a-z0-9,_-]/gi, '').slice(0, 128) || DEFAULT_ODDSRELAY_SPORTS;
}

export function sportDefaultFlag(uiSport: string): string {
  const map: Record<string, string> = {
    football: '⚽',
    tennis: '🎾',
    basketball: '🏀',
    hockey: '🏒',
    american_football: '🏈',
    volleyball: '🏐',
    cricket: '🏏',
    table_tennis: '🏓'
  };
  return map[uiSport] || '🏆';
}

export async function fetchOddsRelay(
  baseUrl: string,
  path: string,
  apiKey: string,
  opts: { etag?: string | null; timeoutMs?: number; requireAuth?: boolean; authMode?: 'x-api-key' | 'bearer' } = {}
): Promise<OrFetchResult> {
  const cleanBase = String(baseUrl || DEFAULT_ODDSRELAY_BASE).replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!apiKey && opts.requireAuth !== false) {
    return {
      ok: false, notModified: false, status: 401, latencyMs: 0, etag: null,
      tokens: { cost: null, remaining: null, limit: null, resetAt: null },
      json: {}, error: 'ODDSRELAY_KEY_NOT_CONFIGURED'
    };
  }

  const runOnce = async (mode: 'x-api-key' | 'bearer'): Promise<OrFetchResult> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip'
    };
    if (apiKey) {
      if (mode === 'bearer') headers.Authorization = `Bearer ${apiKey}`;
      else headers['x-api-key'] = apiKey;
    }
    if (opts.etag) headers['If-None-Match'] = opts.etag;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 12000);
    const t0 = Date.now();
    try {
      const res = await fetch(`${cleanBase}${cleanPath}`, { headers, signal: ctrl.signal });
      const latencyMs = Math.max(1, Date.now() - t0);
      const tokens = extractTokens(res.headers);
      if (res.status === 304) {
        const etag304 = res.headers.get('etag') || opts.etag || null;
        return { ok: true, notModified: true, status: 304, latencyMs, etag: etag304, tokens, json: null, error: '' };
      }
      const etag = res.headers.get('etag') || null;
      const text = await res.text();
      let json: unknown = {};
      try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text.slice(0, 300) }; }
      if (!res.ok) {
        const msg = String((json as Record<string, unknown>)?.error || (json as Record<string, unknown>)?.message || `ODDSRELAY_HTTP_${res.status}`);
        return { ok: false, notModified: false, status: res.status, latencyMs, etag, tokens, json, error: msg };
      }
      return { ok: true, notModified: false, status: res.status, latencyMs, etag, tokens, json, error: '' };
    } catch (e) {
      return {
        ok: false, notModified: false, status: 502, latencyMs: Math.max(1, Date.now() - t0),
        etag: null, tokens: { cost: null, remaining: null, limit: null, resetAt: null },
        json: {}, error: String((e as Error)?.message || e)
      };
    } finally {
      clearTimeout(timer);
    }
  };

  const primaryMode = opts.authMode || 'x-api-key';
  const first = await runOnce(primaryMode);
  if (!first.ok && first.status === 401 && apiKey && !opts.authMode) {
    return await runOnce('bearer');
  }
  return first;
}

// deno-lint-ignore no-explicit-any
export function extractArray(payload: any, ...keys: string[]): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const k of [...keys, 'data', 'items', 'results', 'events']) {
    if (Array.isArray(payload[k])) return payload[k];
  }
  return [];
}

// deno-lint-ignore no-explicit-any
export function extractNextCursor(payload: any): string | null {
  const c = payload?.meta?.next_cursor ?? payload?.meta?.nextCursor ?? payload?.next_cursor ?? payload?.nextCursor ?? payload?.cursor ?? null;
  const s = typeof c === 'string' ? c.trim() : '';
  return s || null;
}

export function combineTokenUsage(list: OrTokenInfo[]): OrTokenInfo {
  let cost: number | null = null;
  let remaining: number | null = null;
  let limit: number | null = null;
  let resetAt: string | null = null;
  for (const t of list) {
    if (!t) continue;
    if (t.cost !== null && Number.isFinite(t.cost)) cost = (cost ?? 0) + t.cost;
    if (t.remaining !== null && Number.isFinite(t.remaining)) remaining = t.remaining;
    if (t.limit !== null && Number.isFinite(t.limit)) limit = t.limit;
    if (t.resetAt) resetAt = t.resetAt;
  }
  return { cost, remaining, limit, resetAt };
}

export async function fetchOddsRelayPaged(
  baseUrl: string,
  basePath: string,
  apiKey: string,
  opts: { arrayKeys?: string[]; maxPages?: number; timeoutMs?: number; initialCursor?: string | null; initialItems?: unknown[]; initialTokens?: OrTokenInfo; initialEtag?: string | null } = {}
): Promise<{ ok: boolean; partial: boolean; items: unknown[]; pages: number; nextCursor: string | null; tokens: OrTokenInfo; etag: string | null; error: string; status: number; truncated: boolean }> {
  const maxPages = Math.max(1, Math.min(30, opts.maxPages ?? 12));
  const items: unknown[] = Array.isArray(opts.initialItems) ? [...opts.initialItems] : [];
  const seenCursors = new Set<string>();
  let cursor: string | null = opts.initialCursor ? String(opts.initialCursor).trim() : null;
  if (cursor) seenCursors.add(cursor);
  let pages = items.length ? 1 : 0;
  let totalCost: number | null = opts.initialTokens?.cost ?? null;
  let lastRemaining: number | null = opts.initialTokens?.remaining ?? null;
  let lastLimit: number | null = opts.initialTokens?.limit ?? null;
  let lastResetAt: string | null = opts.initialTokens?.resetAt ?? null;
  let firstEtag: string | null = opts.initialEtag ?? null;
  const makeTokens = (): OrTokenInfo => ({ cost: totalCost, remaining: lastRemaining, limit: lastLimit, resetAt: lastResetAt });

  while (pages < maxPages) {
    const sep = basePath.includes('?') ? '&' : '?';
    const path = cursor ? `${basePath}${sep}cursor=${encodeURIComponent(cursor)}` : basePath;
    const r = await fetchOddsRelay(baseUrl, path, apiKey, { timeoutMs: opts.timeoutMs ?? 12000 });
    pages++;
    if (!firstEtag && r.etag) firstEtag = r.etag;
    if (r.tokens.cost !== null) totalCost = (totalCost ?? 0) + r.tokens.cost;
    if (r.tokens.remaining !== null) lastRemaining = r.tokens.remaining;
    if (r.tokens.limit !== null) lastLimit = r.tokens.limit;
    if (r.tokens.resetAt) lastResetAt = r.tokens.resetAt;
    if (!r.ok) {
      const hasPartial = items.length > 0;
      return { ok: hasPartial, partial: hasPartial, items, pages, nextCursor: cursor, tokens: makeTokens(), etag: firstEtag, error: r.error, status: r.status, truncated: hasPartial };
    }
    const batch = extractArray(r.json, ...(opts.arrayKeys || []));
    items.push(...batch);
    const next = extractNextCursor(r.json);
    if (!next || seenCursors.has(next) || !batch.length) {
      return { ok: true, partial: false, items, pages, nextCursor: null, tokens: makeTokens(), etag: firstEtag, error: '', status: r.status, truncated: false };
    }
    seenCursors.add(next);
    cursor = next;
  }
  return { ok: true, partial: false, items, pages, nextCursor: cursor, tokens: makeTokens(), etag: firstEtag, error: '', status: 200, truncated: true };
}

export function isFootballSport(s: Record<string, unknown>): boolean {
  const key = String(s.key ?? s.sport_key ?? s.id ?? '').toLowerCase();
  const group = String(s.group ?? s.sport ?? s.category ?? '').toLowerCase();
  const title = String(s.title ?? s.name ?? '').toLowerCase();
  if (key.includes('american') || key.includes('aussie') || key.includes('afl') || key.includes('nfl') || key.includes('rugby') || key.includes('gaelic')) return false;
  if (group.includes('american football') || title.includes('american football')) return false;
  return group.includes('soccer') || key.startsWith('soccer') || key.startsWith('football') || title.includes('soccer') || group === 'football';
}

export function inferCountryFromSport(key: string, title: string, explicitCountry = ''): { country: string; region: string } {
  if (explicitCountry && explicitCountry.trim()) {
    const c = explicitCountry.trim();
    const matched = PRIORITY_FOOTBALL_REQUESTS.find((p) => c.toLowerCase().includes(p.country.toLowerCase()));
    return { country: c, region: matched?.region || 'other' };
  }
  const hay = `${key} ${title}`.toLowerCase().replace(/_/g, ' ');
  for (const p of PRIORITY_FOOTBALL_REQUESTS) {
    if (p.country === 'International' || p.country === 'Africa') continue;
    const cLow = p.country.toLowerCase();
    const extraAliases: Record<string, string[]> = {
      'england': ['eng ', 'english', 'premier league', 'epl', 'efl'],
      'scotland': ['scottish'], 'turkey': ['turkiye', 'turkish'],
      'saudi arabia': ['saudi'], 'usa': ['united states', 'nfl', 'nba', 'nhl', 'mls'],
      'uae': ['emirates']
    };
    if (hay.includes(cLow) || (extraAliases[cLow] || []).some((a) => hay.includes(a))) {
      return { country: p.country, region: p.region };
    }
  }
  if (/uefa|fifa|afc|caf|conmebol|concacaf|world cup|international|atp|wta|euroleague|cev/.test(hay)) {
    return { country: 'International', region: 'international' };
  }
  return { country: 'Global', region: 'other' };
}

export function classifyFootballMarket(rawKey: string, rawTitle = ''): { key: string; title: string; category: string; blocked?: boolean } {
  const k = String(rawKey || '').trim().toLowerCase();
  const t = String(rawTitle || rawKey || '').trim();
  const hay = `${k} ${t.toLowerCase()}`;
  if (/(^|[_\s-])var($|[_\s-])|video.?assistant.?referee/.test(hay)) {
    return { key: k.toUpperCase(), title: t, category: 'blocked', blocked: true };
  }
  if (k === 'h2h' || k === '1x2' || k === 'moneyline' || /match.?result|full.?time.?result|match.?winner|money.?line/.test(hay)) {
    return { key: '1X2', title: t || 'Match Winner', category: 'main' };
  }
  if (/double.?chance/.test(hay)) return { key: 'DOUBLE_CHANCE', title: t || 'Double Chance', category: 'main' };
  if (/draw.?no.?bet|\bdnb\b/.test(hay)) return { key: 'DRAW_NO_BET', title: t || 'Draw No Bet', category: 'main' };
  if (/btts|both.?teams.?to.?score/.test(hay)) return { key: 'BTTS', title: t || 'Both Teams To Score', category: 'goals' };
  if (/corner/.test(hay)) return { key: 'CORNERS_OU', title: t || 'Total Corners', category: 'corners' };
  if (/card|booking|yellow|red/.test(hay)) return { key: 'CARDS_OU', title: t || 'Total Cards', category: 'cards' };
  if (/handicap|spread/.test(hay)) return { key: 'SPREAD', title: t || 'Handicap / Spread', category: 'handicap' };
  if (k === 'totals' || /over.?under|total/.test(hay)) return { key: 'GOALS_OU', title: t || 'Total Over / Under', category: 'goals' };
  return { key: k.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 48) || 'OTHER', title: t || rawKey, category: 'other' };
}

export function buildPriorityCoverageReport(
  discoveredComps: Array<{ competition_key: string; title: string; country: string; availability_status: string; live_event_count: number; upcoming_event_count: number }>,
  opts: { discoveryErrorStatus?: number | null; discoveryError?: string | null } = {}
) {
  const errStatus = opts.discoveryErrorStatus ?? null;
  const fallbackStatus = (errStatus === 401 || errStatus === 403)
    ? 'permission_restricted'
    : (errStatus && errStatus >= 400 ? 'api_error' : (opts.discoveryError ? 'api_error' : 'unavailable'));

  const results = PRIORITY_FOOTBALL_REQUESTS.map((req) => {
    const matches = discoveredComps.filter((c) => {
      const hay = `${c.competition_key} ${c.title} ${c.country}`.toLowerCase().replace(/_/g, ' ');
      const countryHit = req.country === 'International' || req.country === 'Africa'
        ? true
        : c.country.toLowerCase().includes(req.country.toLowerCase()) || hay.includes(req.country.toLowerCase());
      return countryHit && req.patterns.some((pat) => hay.includes(pat));
    });
    if (!matches.length) {
      return { country: req.country, region: req.region, label: req.label, status: fallbackStatus, matched_keys: [], live_events: 0, upcoming_events: 0 };
    }
    const liveEvents = matches.reduce((sum, m) => sum + Number(m.live_event_count || 0), 0);
    const upcomingEvents = matches.reduce((sum, m) => sum + Number(m.upcoming_event_count || 0), 0);
    const status = (liveEvents + upcomingEvents) > 0 ? 'available_with_events' : 'available_no_events';
    return {
      country: req.country,
      region: req.region,
      label: req.label,
      status,
      matched_keys: matches.map((m) => m.competition_key),
      live_events: liveEvents,
      upcoming_events: upcomingEvents
    };
  });
  return {
    total_requested: results.length,
    available_with_events: results.filter((r) => r.status === 'available_with_events').length,
    available_no_events: results.filter((r) => r.status === 'available_no_events').length,
    unavailable: results.filter((r) => r.status === 'unavailable').length,
    api_error: results.filter((r) => r.status === 'api_error').length,
    permission_restricted: results.filter((r) => r.status === 'permission_restricted').length,
    items: results
  };
}

export function summarizeMarketAvailability(marketKeys: Iterable<string>) {
  const keys = [...marketKeys].map((k) => String(k || '').toUpperCase());
  const has = (rx: RegExp) => keys.some((k) => rx.test(k));
  return {
    match_result: has(/^1X2$|^MATCH_WINNER$|^DOUBLE_CHANCE$|^DRAW_NO_BET$/),
    goals: has(/^GOALS_OU$|^BTTS$|^TEAM_TOTALS$/),
    corners: has(/^CORNERS_/),
    cards: has(/^CARDS_|^RED_CARDS$/),
    shots: has(/SHOTS|_SOT$/),
    offsides: has(/^OFFSIDES$/),
    fouls: has(/^FOULS$/),
    penalties: has(/^PENALTIES$/),
    player_markets: has(/^PLAYER_/),
    bet_builder_supported: false
  };
}

const normTok = (v: string) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function splitTeamsFromName(eventName: string): [string, string] {
  const s = String(eventName || '').trim();
  const parts = s.split(/\s+(?:vs\.?|v\.?|@|-)\s+/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts[1]];
  return ['Home', 'Away'];
}

// Normalizes an OddsRelay v2 raw multi-sport event + ALL bookmakers + deep links into NovaBet schema
// deno-lint-ignore no-explicit-any
export function mapOddsRelayEventToNovaBet(ev: any, marketSetOut?: Set<string>, overrideState = '') {
  const id = String(ev?.id ?? ev?.event_id ?? '').trim();
  const rawSportKey = String(ev?.sport_key ?? ev?.sport ?? '').trim();
  const uiSport = normalizeOddsRelaySportSlug(rawSportKey || String(ev?.sport_title ?? ev?.competition ?? ''));
  const compTitle = String(ev?.competition ?? ev?.league ?? ev?.tournament ?? ev?.sport_title ?? rawSportKey ?? uiSport).trim();
  const leagueSlug = String(ev?.competition_key ?? ev?.league_key ?? (compTitle ? `${uiSport}.${normTok(compTitle).slice(0, 28)}` : rawSportKey || uiSport)).trim();
  const commence = String(ev?.commence_time ?? ev?.start_time ?? ev?.date ?? '').trim();
  const fallbackPair = splitTeamsFromName(String(ev?.event_name ?? ev?.name ?? ''));
  const homeName = String(ev?.home_team ?? ev?.home?.name ?? ev?.participants?.[0]?.name ?? fallbackPair[0]).trim() || 'Home';
  const awayName = String(ev?.away_team ?? ev?.away?.name ?? ev?.participants?.[1]?.name ?? fallbackPair[1]).trim() || 'Away';
  const rawStatus = String(overrideState || ev?.state || ev?.status || '').toLowerCase();
  const isLive = Boolean(!overrideState && (ev?.in_play || ev?.is_live || ev?.live)) || /live|in_play|inplay|started|1h|2h|ht/.test(rawStatus);
  const isPost = /post|finished|complete|ended|settled|gone|cancel/.test(rawStatus);
  const state = isPost ? 'post' : (isLive ? 'in' : 'pre');
  const { country, region } = inferCountryFromSport(rawSportKey || leagueSlug, compTitle, String(ev?.country ?? ''));
  const eventLink = sanitizeHttpsLink(ev?.link ?? ev?.url);

  const books = Array.isArray(ev?.bookmakers) ? ev.bookmakers : [];
  const hTok = normTok(homeName);
  const aTok = normTok(awayName);
  const isSoccer = uiSport === 'football';

  const bookmakerQuotes: OrBookmakerQuote[] = [];
  const extraMarkets: Array<{ marketKey: string; title: string; category: string; options: Array<{ pick: string; label: string; line: number | null; odds: number }> }> = [];
  let total: { over?: { close: { line: string; odds: string } }; under?: { close: { line: string; odds: string } } } | undefined;
  const addedExtraKeys = new Set<string>();

  for (const bk of books) {
    const bkKey = String(bk?.bookmaker_key ?? bk?.key ?? bk?.id ?? '').trim();
    const bkName = String(bk?.bookmaker_name ?? bk?.title ?? bk?.name ?? bkKey ?? 'Bookmaker').trim();
    const bkLink = sanitizeHttpsLink(bk?.link ?? bk?.url);
    const bkUpdate = String(bk?.last_update ?? bk?.updated_at ?? bk?.last_read ?? ev?.updated_at ?? '');
    const isExchange = Boolean(bk?.exchange || bk?.is_exchange || /exchange|betfair|smarkets|matchbook/i.test(`${bkKey} ${bkName}`));
    const mkts = Array.isArray(bk?.markets) ? bk.markets : [];

    let qHome: number | null = null, qDraw: number | null = null, qAway: number | null = null;
    let qHomeLink: string | null = null, qDrawLink: string | null = null, qAwayLink: string | null = null;
    let qMktLink: string | null = bkLink;

    for (const m of mkts) {
      if (m?.suspended === true || String(m?.status || '').toLowerCase() === 'suspended') continue;
      const mKeyRaw = String(m?.key ?? m?.market_key ?? '');
      const cls = classifyFootballMarket(mKeyRaw, String(m?.title ?? m?.name ?? ''));
      if (cls.blocked) continue;
      if (marketSetOut && mKeyRaw) marketSetOut.add(cls.key);
      const mktLink = sanitizeHttpsLink(m?.link ?? m?.url) || bkLink;

      const rawOuts = Array.isArray(m?.outcomes) ? m.outcomes : [];
      const outs = rawOuts
        .filter((o: { suspended?: boolean }) => !o?.suspended)
        .map((o: { name?: string; label?: string; price?: unknown; odds?: unknown; point?: unknown; line?: unknown; link?: unknown; url?: unknown }) => {
          const odd = Number(o.price ?? o.odds);
          if (!Number.isFinite(odd) || odd <= 1.01 || odd >= 250) return null;
          const lineRaw = o.point ?? o.line;
          const line = lineRaw !== undefined && lineRaw !== null && lineRaw !== '' && Number.isFinite(Number(lineRaw)) ? Number(lineRaw) : null;
          const label = String(o.name ?? o.label ?? '').trim();
          const oLink = sanitizeHttpsLink(o.link ?? o.url) || mktLink;
          return {
            pick: label.toUpperCase().replace(/[^A-Z0-9._-]/g, '_').slice(0, 32),
            label,
            line,
            odds: Number(odd.toFixed(2)),
            link: oLink
          };
        })
        .filter(Boolean) as Array<{ pick: string; label: string; line: number | null; odds: number; link: string | null }>;
      if (!outs.length) continue;

      if (cls.key === '1X2' && qHome === null && qAway === null) {
        if (mktLink && !qMktLink) qMktLink = mktLink;
        const findDraw = outs.find((o) => /^(draw|tie|x)$/i.test(o.label.trim()));
        const nonDraw = outs.filter((o) => o !== findDraw);
        let hOut = nonDraw.find((o) => {
          const lt = normTok(o.label);
          return lt === hTok || (hTok.length >= 4 && (lt.includes(hTok) || hTok.includes(lt))) || o.pick === '1' || o.pick === 'HOME';
        }) || null;
        let aOut = nonDraw.find((o) => {
          if (o === hOut) return false;
          const lt = normTok(o.label);
          return lt === aTok || (aTok.length >= 4 && (lt.includes(aTok) || aTok.includes(lt))) || o.pick === '2' || o.pick === 'AWAY';
        }) || null;
        if (!hOut && nonDraw.length >= 2) hOut = nonDraw[0];
        if (!aOut && nonDraw.length >= 2) aOut = nonDraw.find((o) => o !== hOut) || null;

        if (hOut && aOut) {
          qHome = hOut.odds;
          qAway = aOut.odds;
          qDraw = findDraw ? findDraw.odds : null;
          qHomeLink = hOut.link;
          qAwayLink = aOut.link;
          qDrawLink = findDraw ? findDraw.link : null;
        }
      } else if (cls.key === 'GOALS_OU' && !total) {
        const ov = outs.find((o) => /^over/i.test(o.label));
        const un = outs.find((o) => /^under/i.test(o.label) && (ov?.line === null || o.line === ov?.line));
        if (ov || un) {
          total = {
            ...(ov ? { over: { close: { line: String(ov.line ?? '2.5'), odds: String(ov.odds) } } } : {}),
            ...(un ? { under: { close: { line: String(un.line ?? '2.5'), odds: String(un.odds) } } } : {})
          };
        }
        if (!addedExtraKeys.has(cls.key)) {
          addedExtraKeys.add(cls.key);
          extraMarkets.push({ marketKey: cls.key, title: cls.title, category: cls.category, options: outs.slice(0, 16).map(({ pick, label, line, odds }) => ({ pick, label, line, odds })) });
        }
      } else if (cls.key !== '1X2' && !addedExtraKeys.has(cls.key)) {
        addedExtraKeys.add(cls.key);
        extraMarkets.push({ marketKey: cls.key, title: cls.title, category: cls.category, options: outs.slice(0, 24).map(({ pick, label, line, odds }) => ({ pick, label, line, odds })) });
      }
    }

    if (qHome && qAway) {
      const has3 = Boolean(qDraw);
      const ov = has3 ? (1 / qHome + 1 / qDraw! + 1 / qAway) : (1 / qHome + 1 / qAway);
      if (ov >= 0.90 && ov <= 1.45 && (!isSoccer || has3)) {
        bookmakerQuotes.push({
          key: bkKey || normTok(bkName),
          name: bkName,
          isExchange,
          lastUpdate: bkUpdate,
          link: qMktLink || qHomeLink || qAwayLink || eventLink,
          home: qHome,
          draw: qDraw,
          away: qAway,
          homeLink: qHomeLink,
          drawLink: qDrawLink,
          awayLink: qAwayLink,
          overround: Number(ov.toFixed(4))
        });
      }
    }
  }

  // Sort bookmakers: sharpest valid margin first (prefer non-exchange sportsbooks for primary display, keep exchanges in comparison)
  bookmakerQuotes.sort((a, b) => {
    const aPen = (a.isExchange ? 0.04 : 0) + Math.abs((a.overround || 1.06) - 1.04);
    const bPen = (b.isExchange ? 0.04 : 0) + Math.abs((b.overround || 1.06) - 1.04);
    return aPen - bPen;
  });

  const primaryQuote = bookmakerQuotes[0] || null;
  const moneyline = primaryQuote
    ? {
        home: { close: { odds: String(primaryQuote.home) } },
        ...(primaryQuote.draw ? { draw: { close: { odds: String(primaryQuote.draw) } } } : {}),
        away: { close: { odds: String(primaryQuote.away) } }
      }
    : undefined;

  // Compute Best Market Odds across ALL bookmakers (highlighting top prices + links!)
  let bestHome: { odds: number; bookmaker: string; link: string | null } | null = null;
  let bestDraw: { odds: number; bookmaker: string; link: string | null } | null = null;
  let bestAway: { odds: number; bookmaker: string; link: string | null } | null = null;
  for (const q of bookmakerQuotes) {
    if (q.home && (!bestHome || q.home > bestHome.odds)) bestHome = { odds: q.home, bookmaker: q.name, link: q.homeLink || q.link };
    if (q.draw && (!bestDraw || q.draw > bestDraw.odds)) bestDraw = { odds: q.draw, bookmaker: q.name, link: q.drawLink || q.link };
    if (q.away && (!bestAway || q.away > bestAway.odds)) bestAway = { odds: q.away, bookmaker: q.name, link: q.awayLink || q.link };
  }
  const bestOverround = (bestHome && bestAway)
    ? (bestDraw ? (1 / bestHome.odds + 1 / bestDraw.odds + 1 / bestAway.odds) : (1 / bestHome.odds + 1 / bestAway.odds))
    : null;
  const bestOdds = bookmakerQuotes.length
    ? {
        home: bestHome,
        draw: bestDraw,
        away: bestAway,
        bookmakerCount: bookmakerQuotes.length,
        hasArb: bestOverround !== null && bestOverround < 0.995,
        bestMarginPct: bestOverround !== null ? Number(((bestOverround - 1) * 100).toFixed(2)) : null
      }
    : null;

  const oddsEntry = (moneyline || total || extraMarkets.length) ? {
    provider: {
      displayName: primaryQuote ? `${primaryQuote.name}${bookmakerQuotes.length > 1 ? ` (+${bookmakerQuotes.length - 1})` : ''}` : 'OddsRelay',
      name: primaryQuote?.name || 'OddsRelay'
    },
    isLive: state === 'in' && Boolean(primaryQuote),
    updatedAt: primaryQuote?.lastUpdate || String(ev?.updated_at || new Date().toISOString()),
    ...(moneyline ? { moneyline } : {}),
    ...(total ? { total } : {}),
    ...(extraMarkets.length ? { extraMarkets } : {}),
    bookmakers: bookmakerQuotes.slice(0, 16),
    bestOdds
  } : null;

  const hScore = ev?.scores?.home ?? ev?.home_score ?? '';
  const aScore = ev?.scores?.away ?? ev?.away_score ?? '';

  return {
    id,
    date: commence,
    _sport: uiSport,
    _sportKey: rawSportKey || uiSport,
    _leagueSlug: leagueSlug,
    _leagueName: compTitle || leagueSlug,
    _leagueCountry: country,
    _leagueRegion: region,
    _leagueFlag: sportDefaultFlag(uiSport),
    _eventLink: eventLink || primaryQuote?.link || '',
    _provider: 'oddsrelay',
    status: {
      displayClock: String(ev?.clock ?? (isLive ? 'LIVE' : '')),
      type: { state, completed: isPost, shortDetail: isLive ? (ev?.clock || 'LIVE') : (isPost ? 'FT' : rawStatus || 'PRE'), detail: String(ev?.status || rawStatus || '') }
    },
    competitions: [{
      id,
      date: commence,
      competitors: [
        { homeAway: 'home', score: hScore, team: { id: `${id}-h`, displayName: homeName, shortDisplayName: homeName.slice(0, 14), abbreviation: homeName.slice(0, 3).toUpperCase() } },
        { homeAway: 'away', score: aScore, team: { id: `${id}-a`, displayName: awayName, shortDisplayName: awayName.slice(0, 14), abbreviation: awayName.slice(0, 3).toUpperCase() } }
      ],
      odds: oddsEntry ? [oddsEntry] : []
    }]
  };
}

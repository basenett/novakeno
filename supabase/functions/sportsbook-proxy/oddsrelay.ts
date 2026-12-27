// OddsRelay API v2 Global Football Client & Coverage Auditor
// Security: ODDSRELAY_KEY is passed strictly via Authorization: Bearer header
// from Supabase Edge Function Secrets (NEVER via URL query string, NEVER exposed to browser).

export const DEFAULT_ODDSRELAY_BASE = 'https://api.oddsrelay.io';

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

export type PriorityReq = {
  country: string;
  region: 'europe' | 'middle_east_asia' | 'americas' | 'africa' | 'international';
  label: string;
  patterns: string[];
};

// User's explicit priority list (NOT a closed list — API response is always source of truth!)
export const PRIORITY_FOOTBALL_REQUESTS: PriorityReq[] = [
  // Europe
  { country: 'England', region: 'europe', label: 'Premier League', patterns: ['england', 'epl', 'premier league'] },
  { country: 'England', region: 'europe', label: 'Championship', patterns: ['efl', 'championship'] },
  { country: 'England', region: 'europe', label: 'League One', patterns: ['league one', 'efl1', 'eng_league1'] },
  { country: 'England', region: 'europe', label: 'League Two', patterns: ['league two', 'efl2', 'eng_league2'] },
  { country: 'England', region: 'europe', label: 'National League', patterns: ['national league'] },
  { country: 'England', region: 'europe', label: 'FA Cup', patterns: ['fa cup'] },
  { country: 'England', region: 'europe', label: 'EFL Cup', patterns: ['efl cup', 'carabao'] },
  { country: 'France', region: 'europe', label: 'Ligue 1', patterns: ['france', 'ligue 1', 'ligue_one'] },
  { country: 'France', region: 'europe', label: 'Ligue 2', patterns: ['ligue 2', 'ligue_two'] },
  { country: 'France', region: 'europe', label: 'France Cups / National', patterns: ['coupe de france', 'championnat national'] },
  { country: 'Spain', region: 'europe', label: 'LaLiga', patterns: ['spain', 'la liga', 'laliga'] },
  { country: 'Spain', region: 'europe', label: 'Segunda Division', patterns: ['segunda'] },
  { country: 'Spain', region: 'europe', label: 'Copa del Rey', patterns: ['copa del rey'] },
  { country: 'Italy', region: 'europe', label: 'Serie A', patterns: ['italy', 'serie a'] },
  { country: 'Italy', region: 'europe', label: 'Serie B', patterns: ['serie b'] },
  { country: 'Italy', region: 'europe', label: 'Serie C', patterns: ['serie c'] },
  { country: 'Italy', region: 'europe', label: 'Coppa Italia', patterns: ['coppa italia'] },
  { country: 'Germany', region: 'europe', label: 'Bundesliga', patterns: ['germany', 'bundesliga'] },
  { country: 'Germany', region: 'europe', label: '2. Bundesliga', patterns: ['2. bundesliga', 'bundesliga2', 'bundesliga 2'] },
  { country: 'Germany', region: 'europe', label: '3. Liga', patterns: ['3. liga', '3_liga', 'liga 3'] },
  { country: 'Germany', region: 'europe', label: 'DFB-Pokal', patterns: ['dfb', 'pokal'] },
  { country: 'Scotland', region: 'europe', label: 'Premiership', patterns: ['scotland', 'premiership', 'spl'] },
  { country: 'Scotland', region: 'europe', label: 'Scottish Championship / L1 / L2', patterns: ['scottish championship', 'scottish league'] },
  { country: 'Ireland', region: 'europe', label: 'Premier / First Division', patterns: ['ireland', 'loi', 'first division'] },
  { country: 'Belgium', region: 'europe', label: 'Pro League', patterns: ['belgium', 'pro league', 'jupiler'] },
  { country: 'Switzerland', region: 'europe', label: 'Super / Challenge League', patterns: ['switzerland', 'swiss', 'challenge league'] },
  { country: 'Romania', region: 'europe', label: 'Liga I', patterns: ['romania', 'liga 1', 'liga i', 'superliga'] },
  { country: 'Turkey', region: 'europe', label: 'Super Lig / 1. Lig / Cup', patterns: ['turkey', 'turkiye', 'super lig', '1. lig'] },
  { country: 'Serbia', region: 'europe', label: 'SuperLiga', patterns: ['serbia'] },
  { country: 'Finland', region: 'europe', label: 'Veikkausliiga', patterns: ['finland', 'veikkausliiga'] },
  { country: 'Russia', region: 'europe', label: 'Premier League', patterns: ['russia', 'rfpl'] },
  { country: 'Belarus', region: 'europe', label: 'Premier League', patterns: ['belarus'] },
  { country: 'Estonia', region: 'europe', label: 'Meistriliiga', patterns: ['estonia', 'meistriliiga'] },
  { country: 'Latvia', region: 'europe', label: 'Virsliga', patterns: ['latvia', 'virsliga'] },
  { country: 'Greece', region: 'europe', label: 'Super League', patterns: ['greece'] },
  { country: 'Netherlands', region: 'europe', label: 'Eredivisie', patterns: ['netherlands', 'eredivisie'] },
  { country: 'Portugal', region: 'europe', label: 'Primeira Liga', patterns: ['portugal', 'primeira'] },
  { country: 'Austria', region: 'europe', label: 'Bundesliga', patterns: ['austria'] },
  { country: 'Poland', region: 'europe', label: 'Ekstraklasa', patterns: ['poland', 'ekstraklasa'] },
  { country: 'Croatia', region: 'europe', label: 'HNL', patterns: ['croatia', 'hnl'] },
  { country: 'Czech Republic', region: 'europe', label: 'First League', patterns: ['czech'] },
  { country: 'Ukraine', region: 'europe', label: 'Premier League', patterns: ['ukraine'] },
  { country: 'Denmark', region: 'europe', label: 'Superliga', patterns: ['denmark', 'superliga'] },
  { country: 'Sweden', region: 'europe', label: 'Allsvenskan', patterns: ['sweden', 'allsvenskan'] },
  { country: 'Norway', region: 'europe', label: 'Eliteserien', patterns: ['norway', 'eliteserien'] },
  // Middle East & Asia
  { country: 'Saudi Arabia', region: 'middle_east_asia', label: 'Saudi Pro League', patterns: ['saudi', 'roshn'] },
  { country: 'Iraq', region: 'middle_east_asia', label: 'Iraq Stars League', patterns: ['iraq'] },
  { country: 'Iran', region: 'middle_east_asia', label: 'Persian Gulf Pro League', patterns: ['iran', 'persian gulf'] },
  { country: 'Kuwait', region: 'middle_east_asia', label: 'Premier League', patterns: ['kuwait'] },
  { country: 'UAE', region: 'middle_east_asia', label: 'UAE Pro League', patterns: ['uae', 'emirates'] },
  { country: 'Oman', region: 'middle_east_asia', label: 'Oman Professional League', patterns: ['oman'] },
  { country: 'Israel', region: 'middle_east_asia', label: 'Premier League', patterns: ['israel'] },
  { country: 'Qatar', region: 'middle_east_asia', label: 'Stars League', patterns: ['qatar'] },
  { country: 'Bahrain', region: 'middle_east_asia', label: 'Premier League', patterns: ['bahrain'] },
  { country: 'Jordan', region: 'middle_east_asia', label: 'Pro League', patterns: ['jordan'] },
  { country: 'Lebanon', region: 'middle_east_asia', label: 'Premier League', patterns: ['lebanon'] },
  { country: 'Japan', region: 'middle_east_asia', label: 'J.League', patterns: ['japan', 'j_league', 'j1'] },
  { country: 'South Korea', region: 'middle_east_asia', label: 'K League', patterns: ['korea', 'k_league'] },
  { country: 'China', region: 'middle_east_asia', label: 'Super League', patterns: ['china', 'csl'] },
  { country: 'Australia', region: 'middle_east_asia', label: 'A-League', patterns: ['australia', 'a-league', 'aleague'] },
  // Americas
  { country: 'Brazil', region: 'americas', label: 'Serie A / B / C / D / Cups', patterns: ['brazil'] },
  { country: 'USA', region: 'americas', label: 'MLS / USL', patterns: ['usa', 'mls', 'usl'] },
  { country: 'Canada', region: 'americas', label: 'Canadian Premier League', patterns: ['canada', 'cpl'] },
  { country: 'Colombia', region: 'americas', label: 'Primera A / B', patterns: ['colombia'] },
  { country: 'Ecuador', region: 'americas', label: 'LigaPro', patterns: ['ecuador'] },
  { country: 'Argentina', region: 'americas', label: 'Primera Division', patterns: ['argentina'] },
  { country: 'Mexico', region: 'americas', label: 'Liga MX', patterns: ['mexico', 'liga mx', 'liga_mx'] },
  { country: 'Chile', region: 'americas', label: 'Primera Division', patterns: ['chile'] },
  { country: 'Uruguay', region: 'americas', label: 'Primera Division', patterns: ['uruguay'] },
  { country: 'Paraguay', region: 'americas', label: 'Primera Division', patterns: ['paraguay'] },
  { country: 'Peru', region: 'americas', label: 'Liga 1', patterns: ['peru'] },
  { country: 'Bolivia', region: 'americas', label: 'Division Profesional', patterns: ['bolivia'] },
  { country: 'Costa Rica', region: 'americas', label: 'Primera Division', patterns: ['costa rica'] },
  // Africa
  { country: 'Africa', region: 'africa', label: 'CAF Champions League', patterns: ['caf champions'] },
  { country: 'Africa', region: 'africa', label: 'CAF Confederation Cup', patterns: ['caf confederation'] },
  { country: 'South Africa', region: 'africa', label: 'PSL / Domestic', patterns: ['south africa'] },
  { country: 'Egypt', region: 'africa', label: 'Egyptian Premier League', patterns: ['egypt'] },
  { country: 'Morocco', region: 'africa', label: 'Botola Pro', patterns: ['morocco', 'botola'] },
  { country: 'Algeria', region: 'africa', label: 'Ligue 1', patterns: ['algeria'] },
  { country: 'Tunisia', region: 'africa', label: 'Ligue 1', patterns: ['tunisia'] },
  { country: 'Nigeria', region: 'africa', label: 'NPFL', patterns: ['nigeria'] },
  { country: 'Ghana', region: 'africa', label: 'Premier League', patterns: ['ghana'] },
  { country: 'Kenya', region: 'africa', label: 'Premier League', patterns: ['kenya'] },
  { country: 'Tanzania', region: 'africa', label: 'Premier League', patterns: ['tanzania'] },
  { country: 'Senegal', region: 'africa', label: 'Ligue 1', patterns: ['senegal'] },
  { country: 'DR Congo', region: 'africa', label: 'Linafoot', patterns: ['congo', 'linafoot'] },
  // International
  { country: 'International', region: 'international', label: 'FIFA World Cup & Qualifiers', patterns: ['world cup', 'fifa', 'qualifier'] },
  { country: 'International', region: 'international', label: 'UEFA Champions League', patterns: ['champions league', 'ucl'] },
  { country: 'International', region: 'international', label: 'UEFA Europa League', patterns: ['europa league', 'uel'] },
  { country: 'International', region: 'international', label: 'UEFA Conference League', patterns: ['conference league', 'uecl'] },
  { country: 'International', region: 'international', label: 'AFC Champions League', patterns: ['afc'] },
  { country: 'International', region: 'international', label: 'National Team Friendlies', patterns: ['friendly', 'friendlies'] }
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

export async function fetchOddsRelay(
  baseUrl: string,
  path: string,
  apiKey: string,
  opts: { etag?: string | null; timeoutMs?: number; requireAuth?: boolean } = {}
): Promise<OrFetchResult> {
  const cleanBase = String(baseUrl || DEFAULT_ODDSRELAY_BASE).replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip'
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  else if (opts.requireAuth !== false) {
    return {
      ok: false, notModified: false, status: 401, latencyMs: 0, etag: null,
      tokens: { cost: null, remaining: null, limit: null, resetAt: null },
      json: {}, error: 'ODDSRELAY_KEY_NOT_CONFIGURED'
    };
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
}

// Generic array extractor supporting OddsRelay envelopes ({ data: [] }, { items: [] }, { events: [] }, { sports: [] }, [])
// deno-lint-ignore no-explicit-any
export function extractArray(payload: any, ...keys: string[]): any[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const k of [...keys, 'data', 'items', 'results']) {
    if (Array.isArray(payload[k])) return payload[k];
  }
  return [];
}

// deno-lint-ignore no-explicit-any
export function extractNextCursor(payload: any): string | null {
  const c = payload?.meta?.next_cursor ?? payload?.meta?.nextCursor ?? payload?.next_cursor ?? payload?.nextCursor ?? null;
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
  // Pass 1: Match explicit country names first so generic titles ("Pro League", "Premier League") never collide
  for (const p of PRIORITY_FOOTBALL_REQUESTS) {
    if (p.country === 'International' || p.country === 'Africa') continue;
    const cLow = p.country.toLowerCase();
    const extraAliases: Record<string, string[]> = {
      'england': ['eng '], 'scotland': ['scottish'], 'turkey': ['turkiye', 'turkish'],
      'saudi arabia': ['saudi'], 'czech republic': ['czech'],
      'south korea': ['korea'], 'usa': ['united states'], 'uae': ['emirates'], 'dr congo': ['congo']
    };
    if (hay.includes(cLow) || (extraAliases[cLow] || []).some((a) => hay.includes(a))) {
      return { country: p.country, region: p.region };
    }
  }
  // Pass 2: Distinctive unique league tokens (never generic "pro league" / "premier league" / "ligue 1")
  const uniqueLeagueTokens: Array<[RegExp, string, string]> = [
    [/\bepl\b|efl cup|fa cup|carabao/, 'England', 'europe'],
    [/\blaliga\b|la liga|segunda|copa del rey/, 'Spain', 'europe'],
    [/\bbundesliga\b|dfb.?pokal/, 'Germany', 'europe'],
    [/coppa italia|serie c/, 'Italy', 'europe'],
    [/coupe de france/, 'France', 'europe'],
    [/jupiler/, 'Belgium', 'europe'],
    [/eredivisie/, 'Netherlands', 'europe'],
    [/primeira liga/, 'Portugal', 'europe'],
    [/veikkausliiga/, 'Finland', 'europe'],
    [/meistriliiga/, 'Estonia', 'europe'],
    [/virsliga/, 'Latvia', 'europe'],
    [/ekstraklasa/, 'Poland', 'europe'],
    [/allsvenskan/, 'Sweden', 'europe'],
    [/eliteserien/, 'Norway', 'europe'],
    [/roshn/, 'Saudi Arabia', 'middle_east_asia'],
    [/persian gulf/, 'Iran', 'middle_east_asia'],
    [/j\.?league|\bj1\b/, 'Japan', 'middle_east_asia'],
    [/k.?league/, 'South Korea', 'middle_east_asia'],
    [/a.?league/, 'Australia', 'middle_east_asia'],
    [/\bmls\b|\busl\b/, 'USA', 'americas'],
    [/liga mx/, 'Mexico', 'americas'],
    [/ligapro/, 'Ecuador', 'americas'],
    [/botola/, 'Morocco', 'africa'],
    [/linafoot/, 'DR Congo', 'africa'],
    [/\bcaf\b/, 'Africa', 'africa']
  ];
  for (const [rx, country, region] of uniqueLeagueTokens) {
    if (rx.test(hay)) return { country, region };
  }
  if (/uefa|fifa|afc|caf|conmebol|concacaf|world cup|international|friendly|friendlies|nations league|euro\b|copa america/.test(hay)) {
    return { country: 'International', region: 'international' };
  }
  return { country: 'Other / Global', region: 'other' };
}

// Dynamic market classifier covering all requested categories.
// Explicitly refuses to invent or expose VAR betting markets.
export function classifyFootballMarket(rawKey: string, rawTitle = ''): { key: string; title: string; category: string; blocked?: boolean } {
  const k = String(rawKey || '').trim().toLowerCase();
  const t = String(rawTitle || rawKey || '').trim();
  const hay = `${k} ${t.toLowerCase()}`;

  // Never invent or expose VAR betting markets
  if (/(^|[_\s-])var($|[_\s-])|video.?assistant.?referee/.test(hay)) {
    return { key: k.toUpperCase(), title: t, category: 'blocked', blocked: true };
  }
  if (k === 'h2h' || k === '1x2' || /match.?result|full.?time.?result|match.?winner/.test(hay)) {
    return { key: '1X2', title: t || '1X2 Match Result', category: 'main' };
  }
  if (/double.?chance/.test(hay)) return { key: 'DOUBLE_CHANCE', title: t || 'Double Chance', category: 'main' };
  if (/draw.?no.?bet|\bdnb\b/.test(hay)) return { key: 'DRAW_NO_BET', title: t || 'Draw No Bet', category: 'main' };
  if (/btts|both.?teams.?to.?score/.test(hay)) return { key: 'BTTS', title: t || 'Both Teams To Score', category: 'goals' };
  if (/corner/.test(hay)) {
    if (/handicap|spread/.test(hay)) return { key: 'CORNERS_HANDICAP', title: t || 'Corner Handicap', category: 'corners' };
    if (/1st|first|ht|half/.test(hay)) return { key: 'CORNERS_H1', title: t || 'First-Half Corners', category: 'corners' };
    if (/home|away|team/.test(hay)) return { key: 'CORNERS_TEAM', title: t || 'Team Corners', category: 'corners' };
    return { key: 'CORNERS_OU', title: t || 'Total Corners', category: 'corners' };
  }
  if (/card|booking|yellow|red/.test(hay)) {
    if (/red/.test(hay)) return { key: 'RED_CARDS', title: t || 'Red Cards', category: 'cards' };
    if (/handicap|spread/.test(hay)) return { key: 'CARDS_HANDICAP', title: t || 'Card Handicap', category: 'cards' };
    if (/1st|first|ht|half/.test(hay)) return { key: 'CARDS_H1', title: t || 'First-Half Cards', category: 'cards' };
    if (/home|away|team/.test(hay)) return { key: 'CARDS_TEAM', title: t || 'Team Cards', category: 'cards' };
    return { key: 'CARDS_OU', title: t || 'Total Cards', category: 'cards' };
  }
  if (/shot/.test(hay)) {
    if (/player/.test(hay) && /target|sot/.test(hay)) return { key: 'PLAYER_SOT', title: t || 'Player Shots on Target', category: 'shots' };
    if (/player/.test(hay)) return { key: 'PLAYER_SHOTS', title: t || 'Player Shots', category: 'shots' };
    if (/target|sot/.test(hay)) return { key: 'SHOTS_ON_TARGET', title: t || 'Shots on Target', category: 'shots' };
    if (/home|away|team/.test(hay)) return { key: 'TEAM_SHOTS', title: t || 'Team Shots', category: 'shots' };
    return { key: 'SHOTS_TOTAL', title: t || 'Total Shots', category: 'shots' };
  }
  if (/asian.?handicap|\bah\b/.test(hay)) return { key: 'ASIAN_HANDICAP', title: t || 'Asian Handicap', category: 'handicap' };
  if (/european.?handicap|3.?way.?handicap/.test(hay)) return { key: 'EUROPEAN_HANDICAP', title: t || 'European Handicap', category: 'handicap' };
  if (/handicap|spread/.test(hay)) {
    if (/1st|first|ht|half/.test(hay)) return { key: 'FIRST_HALF_HANDICAP', title: t || 'First-Half Handicap', category: 'handicap' };
    return { key: 'MATCH_HANDICAP', title: t || 'Match Handicap', category: 'handicap' };
  }
  if (/offside/.test(hay)) return { key: 'OFFSIDES', title: t || 'Offsides', category: 'other' };
  if (/foul/.test(hay)) return { key: 'FOULS', title: t || 'Fouls', category: 'other' };
  if (/penalt/.test(hay)) return { key: 'PENALTIES', title: t || 'Penalties', category: 'other' };
  if (/own.?goal/.test(hay)) return { key: 'OWN_GOALS', title: t || 'Own Goals', category: 'other' };
  if (/first.?team.?to.?score|1st.?goal/.test(hay)) return { key: 'FIRST_TO_SCORE', title: t || 'First Team To Score', category: 'other' };
  if (/last.?team.?to.?score/.test(hay)) return { key: 'LAST_TO_SCORE', title: t || 'Last Team To Score', category: 'other' };
  if (/ht.?ft|half.?time.*full.?time/.test(hay)) return { key: 'HT_FT', title: t || 'Half-Time / Full-Time', category: 'other' };
  if (/correct.?score|exact.?score/.test(hay)) return { key: 'CORRECT_SCORE', title: t || 'Correct Score', category: 'goals' };
  if (/goal.?band/.test(hay)) return { key: 'GOAL_BANDS', title: t || 'Goal Bands', category: 'goals' };
  if (/assist/.test(hay)) return { key: 'PLAYER_ASSISTS', title: t || 'Player Assists', category: 'scorers' };
  if (/scorer|anytime|goalscorer/.test(hay)) return { key: 'PLAYER_SCORER', title: t || 'Player Goalscorer', category: 'scorers' };
  if (/player/.test(hay)) return { key: k.toUpperCase().replace(/[^A-Z0-9_]/g, '_'), title: t, category: 'scorers' };
  if (/1st|first.?half|h1/.test(hay) && /goal|total|over|under/.test(hay)) return { key: 'H1_GOALS_OU', title: t || 'First-Half Goals', category: 'goals' };
  if (/2nd|second.?half|h2/.test(hay) && /goal|total|over|under/.test(hay)) return { key: 'H2_GOALS_OU', title: t || 'Second-Half Goals', category: 'goals' };
  if (/team.?total/.test(hay)) return { key: 'TEAM_TOTALS', title: t || 'Team Total Goals', category: 'goals' };
  if (k === 'totals' || /over.?under|total.?goals/.test(hay)) return { key: 'GOALS_OU', title: t || 'Total Goals Over / Under', category: 'goals' };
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
    match_result: has(/^1X2$|^DOUBLE_CHANCE$|^DRAW_NO_BET$/),
    goals: has(/^GOALS_OU$|^BTTS$|^TEAM_TOTALS$|^H[12]_GOALS_OU$|^CORRECT_SCORE$|^GOAL_BANDS$/),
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

// Normalizes an OddsRelay event + optional bookmaker odds into NovaBet's unified event schema
// deno-lint-ignore no-explicit-any
export function mapOddsRelayEventToNovaBet(ev: any, marketSetOut?: Set<string>, overrideState = '') {
  const id = String(ev?.id ?? ev?.event_id ?? '').trim();
  const sportKey = String(ev?.sport_key ?? ev?.sport ?? ev?.competition ?? '').trim();
  const commence = String(ev?.commence_time ?? ev?.start_time ?? ev?.date ?? '').trim();
  const homeName = String(ev?.home_team ?? ev?.home?.name ?? ev?.participants?.[0]?.name ?? 'Home').trim();
  const awayName = String(ev?.away_team ?? ev?.away?.name ?? ev?.participants?.[1]?.name ?? 'Away').trim();
  const rawStatus = String(overrideState || ev?.state || ev?.status || '').toLowerCase();
  const isLive = Boolean(!overrideState && ev?.in_play) || /live|in_play|inplay|started|1h|2h|ht/.test(rawStatus);
  const isPost = /post|finished|complete|ended|settled|gone|cancel/.test(rawStatus);
  const state = isPost ? 'post' : (isLive ? 'in' : 'pre');
  const { country, region } = inferCountryFromSport(sportKey, String(ev?.sport_title ?? ev?.league ?? sportKey), String(ev?.country ?? ''));

  // Extract raw markets across ALL returned bookmakers (no fake odds, skip suspended!)
  const books = Array.isArray(ev?.bookmakers) ? ev.bookmakers : [];
  const chosenBk = books.find((b: { is_global?: boolean }) => b?.is_global) || books[0] || null;
  const extraMarkets: Array<{ marketKey: string; title: string; category: string; options: Array<{ pick: string; label: string; line: number | null; odds: number }> }> = [];
  let moneyline: { home?: { close: { odds: string } }; draw?: { close: { odds: string } }; away?: { close: { odds: string } } } | undefined;
  let total: { over?: { close: { line: string; odds: string } }; under?: { close: { line: string; odds: string } } } | undefined;

  for (const bk of books) {
    for (const m of Array.isArray(bk?.markets) ? bk.markets : []) {
      const mKeyRaw = String(m?.key ?? m?.market_key ?? '');
      const cls = classifyFootballMarket(mKeyRaw, String(m?.title ?? m?.name ?? ''));
      if (cls.blocked) continue;
      if (marketSetOut && mKeyRaw) marketSetOut.add(cls.key);
    }
  }

  if (chosenBk && Array.isArray(chosenBk.markets)) {
    for (const m of chosenBk.markets) {
      if (m?.suspended === true || String(m?.status || '').toLowerCase() === 'suspended') continue;
      const cls = classifyFootballMarket(String(m?.key ?? m?.market_key ?? ''), String(m?.title ?? m?.name ?? ''));
      if (cls.blocked) continue;
      const outs = (Array.isArray(m?.outcomes) ? m.outcomes : [])
        .filter((o: { suspended?: boolean; price?: unknown; odds?: unknown }) => !o?.suspended)
        .map((o: { name?: string; label?: string; price?: unknown; odds?: unknown; point?: unknown; line?: unknown }) => {
          const odd = Number(o.price ?? o.odds);
          if (!Number.isFinite(odd) || odd <= 1.01 || odd >= 250) return null;
          const lineRaw = o.point ?? o.line;
          const line = lineRaw !== undefined && lineRaw !== null && lineRaw !== '' && Number.isFinite(Number(lineRaw)) ? Number(lineRaw) : null;
          const label = String(o.name ?? o.label ?? '').trim();
          return { pick: label.toUpperCase().replace(/[^A-Z0-9._-]/g, '_').slice(0, 32), label, line, odds: Number(odd.toFixed(2)) };
        })
        .filter(Boolean) as Array<{ pick: string; label: string; line: number | null; odds: number }>;
      if (!outs.length) continue;

      if (cls.key === '1X2' && !moneyline) {
        const h = outs.find((o) => o.label.toLowerCase() === homeName.toLowerCase() || o.pick === '1' || o.pick === 'HOME');
        const d = outs.find((o) => /draw|tie|^x$/i.test(o.label));
        const a = outs.find((o) => o.label.toLowerCase() === awayName.toLowerCase() || o.pick === '2' || o.pick === 'AWAY');
        if (h && d && a) {
          const ov = (1 / h.odds) + (1 / d.odds) + (1 / a.odds);
          if (ov >= 0.95 && ov <= 1.40) {
            moneyline = {
              home: { close: { odds: String(h.odds) } },
              draw: { close: { odds: String(d.odds) } },
              away: { close: { odds: String(a.odds) } }
            };
          }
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
        extraMarkets.push({ marketKey: cls.key, title: cls.title, category: cls.category, options: outs.slice(0, 16) });
      } else {
        extraMarkets.push({ marketKey: cls.key, title: cls.title, category: cls.category, options: outs.slice(0, 24) });
      }
    }
  }

  const oddsEntry = (moneyline || total || extraMarkets.length) ? {
    provider: { displayName: String(chosenBk?.title || chosenBk?.key || 'OddsRelay'), name: String(chosenBk?.title || chosenBk?.key || 'OddsRelay') },
    isLive: state === 'in' && Boolean(chosenBk),
    updatedAt: String(chosenBk?.last_update || ev?.updated_at || new Date().toISOString()),
    ...(moneyline ? { moneyline } : {}),
    ...(total ? { total } : {}),
    ...(extraMarkets.length ? { extraMarkets } : {})
  } : null;

  const hScore = ev?.scores?.home ?? ev?.home_score ?? '';
  const aScore = ev?.scores?.away ?? ev?.away_score ?? '';

  return {
    id,
    date: commence,
    _leagueSlug: sportKey,
    _leagueName: String(ev?.sport_title ?? ev?.league ?? sportKey),
    _leagueCountry: country,
    _leagueRegion: region,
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

// NovaKeno Private Sportsbook Backend Proxy (Supabase Edge Function)
// Uses ONLY the genuinely free, zero-API-key ESPN Soccer public feed with:
//   - Dynamic Origin CORS allow-list (production domain, AI Studio preview, localhost)
//   - Server-side auth + sportsbook_settings access gate (Pro Admin always allowed;
//     non-Pro users blocked unless enabled && visible_to_users && !maintenance_mode)
//   - Allow-listed endpoints: scoreboard, summary, standings, health
//   - Best-effort provider telemetry & security logging into Supabase
//   - Zero fake/leaked API keys (optional keyed providers reported strictly as booleans)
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

const ALLOWED_LEAGUES = new Set([
  'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1',
  'eng.2', 'esp.2', 'ger.2', 'ita.2', 'fra.2',
  'uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'uefa.nations',
  'eng.fa', 'eng.league_cup', 'esp.copa_del_rey', 'ger.dfb_pokal', 'ita.coppa_italia', 'fra.coupe_de_france',
  'ksa.1', 'afc.champions', 'jpn.1', 'chn.1',
  'tur.1', 'ned.1', 'por.1', 'sco.1', 'bel.1', 'gre.1', 'sui.1', 'aut.1', 'den.1', 'swe.1', 'nor.1', 'rus.1',
  'usa.1', 'mex.1', 'bra.1', 'arg.1', 'conmebol.libertadores', 'concacaf.champions'
]);

const memCache = new Map<string, { data: unknown; expiresAt: number }>();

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

function jsonResponse(req: Request, body: Record<string, unknown>, status = 200, cacheMaxAge = 10) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json',
      'Cache-Control': `private, max-age=${cacheMaxAge}`
    }
  });
}

function getCache(key: string) {
  const hit = memCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memCache.delete(key);
    return null;
  }
  return hit.data;
}

function setCache(key: string, data: unknown, ttlMs: number) {
  if (memCache.size > 180) {
    const oldest = memCache.keys().next().value;
    if (oldest) memCache.delete(oldest);
  }
  memCache.set(key, { data, expiresAt: Date.now() + ttlMs });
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

  // Check sportsbook_settings gate (if table exists)
  let settingsRow: { enabled?: boolean; visible_to_users?: boolean; maintenance_mode?: boolean; stale_feed_seconds?: number } | null = null;
  try {
    const { data } = await adminClient
      .from('sportsbook_settings')
      .select('enabled, visible_to_users, maintenance_mode, stale_feed_seconds')
      .eq('id', 'default')
      .maybeSingle();
    if (data) settingsRow = data;
  } catch (_) {
    // Table may not be migrated yet — default safely to Pro-only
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

  // Health & optional provider capability check (NEVER exposes key values)
  if (action === 'health') {
    const hasApiFootball = Boolean((Deno.env.get('API_FOOTBALL_KEY') || '').trim());
    const hasTheOddsApi = Boolean((Deno.env.get('THE_ODDS_API_KEY') || '').trim());
    return jsonResponse(req, {
      ok: true,
      server_time: new Date().toISOString(),
      provider_primary: 'espn_public',
      cache_entries: memCache.size,
      allowed_leagues_count: ALLOWED_LEAGUES.size,
      optional_keys_configured: {
        api_football: hasApiFootball,
        the_odds_api: hasTheOddsApi
      },
      settings_gate: {
        enabled: settingsRow ? Boolean(settingsRow.enabled) : true,
        visible_to_users: settingsRow ? Boolean(settingsRow.visible_to_users) : false,
        maintenance_mode: settingsRow ? Boolean(settingsRow.maintenance_mode) : false
      }
    }, 200, 0);
  }

  if (!ALLOWED_LEAGUES.has(league)) {
    return jsonResponse(req, { ok: false, error: 'INVALID_LEAGUE' }, 400, 0);
  }

  let upstreamUrl = '';
  let cacheKey = '';
  let ttlMs = 30000;

  if (action === 'scoreboard') {
    const rawDate = String(body?.date || '').trim();
    const hasDate = /^\d{8}$/.test(rawDate);
    cacheKey = `sb:${league}:${hasDate ? rawDate : 'active'}`;
    upstreamUrl = hasDate
      ? `${ESPN_SITE_BASE}/${encodeURIComponent(league)}/scoreboard?dates=${rawDate}`
      : `${ESPN_SITE_BASE}/${encodeURIComponent(league)}/scoreboard`;
    ttlMs = 30000;
  } else if (action === 'summary') {
    const eventId = String(body?.eventId || '').trim();
    if (!/^\d{1,16}$/.test(eventId)) {
      return jsonResponse(req, { ok: false, error: 'INVALID_EVENT_ID' }, 400, 0);
    }
    cacheKey = `sum:${league}:${eventId}`;
    upstreamUrl = `${ESPN_SITE_BASE}/${encodeURIComponent(league)}/summary?event=${eventId}`;
    ttlMs = 15000; // fast live refresh inside Match Live Center while staying polite
  } else if (action === 'standings') {
    cacheKey = `std:${league}`;
    upstreamUrl = `${ESPN_STANDINGS_BASE}/${encodeURIComponent(league)}/standings`;
    ttlMs = 10 * 60 * 1000; // standings update slowly — 10 min cache
  } else {
    return jsonResponse(req, { ok: false, error: 'INVALID_ACTION' }, 400, 0);
  }

  const logProvider = (statusCode: number, latencyMs: number, cacheHit: boolean, liveCount: number | null, errorMsg: string | null) => {
    adminClient.from('sportsbook_provider_logs').insert({
      provider: 'espn_public',
      endpoint_action: action,
      league_slug: league,
      status_code: statusCode,
      latency_ms: latencyMs,
      cache_hit: cacheHit,
      live_match_count: liveCount,
      error_msg: errorMsg ? errorMsg.slice(0, 290) : null
    }).then(() => {}).catch(() => {});
  };

  if (!forceFresh) {
    const cached = getCache(cacheKey);
    if (cached) {
      logProvider(200, 1, true, countLiveEvents(action, cached), null);
      return jsonResponse(req, { ok: true, cached: true, fetched_at: new Date().toISOString(), data: cached }, 200, 10);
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
      logProvider(upRes.status, latencyMs, false, null, `UPSTREAM_HTTP_${upRes.status}`);
      return jsonResponse(req, { ok: false, error: `UPSTREAM_HTTP_${upRes.status}` }, 502, 0);
    }
    const data = await upRes.json();
    setCache(cacheKey, data, ttlMs);
    logProvider(upRes.status, latencyMs, false, countLiveEvents(action, data), null);
    return jsonResponse(req, { ok: true, cached: false, latency_ms: latencyMs, fetched_at: new Date().toISOString(), data }, 200, 10);
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - t0);
    const msg = `UPSTREAM_FETCH_ERROR: ${String((err as Error)?.message || err)}`;
    logProvider(502, latencyMs, false, null, msg);
    return jsonResponse(req, { ok: false, error: msg }, 502, 0);
  } finally {
    clearTimeout(timer);
  }
});

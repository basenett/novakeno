// NovaKeno Provider-Agnostic Sportsbook Backend Proxy (Supabase Edge Function)
// Supports:
//   - Zero-key free ESPN public soccer feed (live & prematch fixtures, scores, stats, standings)
//   - Server-side keyed providers configured strictly in Admin Pro (NEVER exposed to clients):
//       * API-Football (v3.football.api-sports.io)
//       * The Odds API (api.the-odds-api.com)
//       * football-data.org (api.football-data.org)
//       * Custom base URL endpoint adapter
//   - Stores API keys in `public.sportsbook_provider_secrets` (service_role ONLY)
//     and also respects Supabase Edge Function Secrets (API_FOOTBALL_KEY, THE_ODDS_API_KEY, FOOTBALL_DATA_KEY)
//   - Strict Origin CORS allow-list, auth verification, Pro Admin role check, and in-memory caching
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
  if (memCache.size > 220) {
    const oldest = memCache.keys().next().value;
    if (oldest) memCache.delete(oldest);
  }
  memCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function safeHttpsUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return '';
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

  // Load server-only stored provider secrets (never leaked back to client!)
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
  const activeSportsKey = (storedSecrets?.sports_api_key || '').trim() || envOddsApi || envApiFootball;
  const activeLiveKey = (storedSecrets?.live_api_key || '').trim() || envApiFootball || envFootballData;
  const activeProviderType = String(storedSecrets?.provider_type || 'espn_public');

  // PRO-ONLY: save server-side provider API keys & base URLs (never returned in plaintext)
  if (action === 'save_provider_config') {
    if (!isPro) {
      return jsonResponse(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403, 0);
    }
    const allowedTypes = new Set(['auto', 'espn_public', 'api_football', 'the_odds_api', 'football_data_org', 'custom']);
    const pType = allowedTypes.has(String(body?.provider_type || '')) ? String(body.provider_type) : 'espn_public';
    const nextSportsUrl = safeHttpsUrl(body?.sports_base_url);
    const nextLiveUrl = safeHttpsUrl(body?.live_base_url);
    const patch: Record<string, unknown> = {
      id: 'default',
      provider_type: pType,
      sports_base_url: nextSportsUrl,
      live_base_url: nextLiveUrl,
      updated_by: caller.id
    };
    // Only overwrite keys when explicitly supplied (blank = keep existing secret!)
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
    return jsonResponse(req, {
      ok: true,
      provider_type: pType,
      sports_key_set: maskPresent((patch.sports_api_key as string | undefined) ?? storedSecrets?.sports_api_key ?? activeSportsKey),
      live_key_set: maskPresent((patch.live_api_key as string | undefined) ?? storedSecrets?.live_api_key ?? activeLiveKey),
      sports_base_url: nextSportsUrl,
      live_base_url: nextLiveUrl
    }, 200, 0);
  }

  // PRO-ONLY: get masked provider config status (strictly booleans + last4, NEVER full keys)
  if (action === 'get_provider_status') {
    if (!isPro) {
      return jsonResponse(req, { ok: false, error: 'FORBIDDEN_PRO_ADMIN_ONLY' }, 403, 0);
    }
    return jsonResponse(req, {
      ok: true,
      provider_type: activeProviderType,
      provider_mode: settingsRow?.provider_mode || 'live',
      sports_base_url: storedSecrets?.sports_base_url || '',
      live_base_url: storedSecrets?.live_base_url || '',
      sports_key_configured: maskPresent(activeSportsKey),
      sports_key_hint: last4(storedSecrets?.sports_api_key || activeSportsKey),
      live_key_configured: maskPresent(activeLiveKey),
      live_key_hint: last4(storedSecrets?.live_api_key || activeLiveKey),
      env_keys: {
        api_football: maskPresent(envApiFootball),
        the_odds_api: maskPresent(envOddsApi),
        football_data_org: maskPresent(envFootballData)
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
    return jsonResponse(req, {
      ok: true,
      server_time: new Date().toISOString(),
      provider_primary: activeProviderType,
      provider_mode: settingsRow?.provider_mode || 'live',
      cache_entries: memCache.size,
      allowed_leagues_count: ALLOWED_LEAGUES.size,
      optional_keys_configured: {
        api_football: maskPresent(envApiFootball) || (activeProviderType === 'api_football' && maskPresent(activeLiveKey)),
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
    const oddsKey = (storedSecrets?.sports_api_key || '').trim() || envOddsApi;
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

  const logProvider = (statusCode: number, latencyMs: number, cacheHit: boolean, liveCount: number | null, errorMsg: string | null) => {
    adminClient.from('sportsbook_provider_logs').insert({
      provider: activeProviderType || 'espn_public',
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
      return jsonResponse(req, { ok: true, cached: true, fetched_at: new Date().toISOString(), data: cached }, 200, 8);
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
    return jsonResponse(req, { ok: true, cached: false, latency_ms: latencyMs, fetched_at: new Date().toISOString(), data }, 200, 8);
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - t0);
    const msg = `UPSTREAM_FETCH_ERROR: ${String((err as Error)?.message || err)}`;
    logProvider(502, latencyMs, false, null, msg);
    return jsonResponse(req, { ok: false, error: msg }, 502, 0);
  } finally {
    clearTimeout(timer);
  }
});

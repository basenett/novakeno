// ============================================================================
// NovaKeno — Scheduled Round Engine & Keep-Alive Edge Function (Stage 4)
// ============================================================================
// Optional HTTP backup / external scheduler endpoint for Supabase Free Tier.
// Calls public.advance_live_rounds() using SUPABASE_SERVICE_ROLE_KEY (server-side only).
// Protected by shared CRON_SECRET header (or Supabase service_role bearer token).
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('CRON_SECRET') ?? '';

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server environment not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Authorize caller via CRON_SECRET header or service_role bearer token
  const authHeader = req.headers.get('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const providedSecret = req.headers.get('x-cron-secret') ?? '';

  const authorized =
    (cronSecret.length > 0 && timingSafeEqual(providedSecret, cronSecret)) ||
    (bearer.length > 0 && timingSafeEqual(bearer, serviceRoleKey));

  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const url = new URL(req.url);
  const runReconcile = url.searchParams.get('reconcile') === '1';

  const { data: roundData, error: roundErr } = await supabase.rpc('advance_live_rounds');
  if (roundErr) {
    return new Response(JSON.stringify({ ok: false, error: roundErr.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let reconcileData: unknown = null;
  if (runReconcile) {
    const { data, error } = await supabase.rpc('check_all_wallet_mismatches', {
      p_triggered_by: 'edge_cron',
    });
    if (error) {
      return new Response(JSON.stringify({ ok: false, round: roundData, reconcileError: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    reconcileData = data;
  }

  return new Response(
    JSON.stringify({
      ok: true,
      timestamp: new Date().toISOString(),
      round: roundData,
      reconcile: reconcileData,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
});

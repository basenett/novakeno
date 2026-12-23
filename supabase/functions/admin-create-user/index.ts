// NovaKeno Admin User Creator (Supabase Edge Function)
// Allows active Pro Admins and Normal Sub-Admins to create player / sub-admin accounts
// without signing out their own session and with immediate email confirmation.
// Deploy: supabase functions deploy admin-create-user --no-verify-jwt

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const BOOTSTRAP_ADMIN_EMAIL = 'rayanitawfiq@gmail.com';

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ ok: false, error: 'Server not configured' }, 500);
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  const callerClient = createClient(supabaseUrl, anonKey || serviceKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: callerData, error: callerErr } = await callerClient.auth.getUser();
  const caller = callerData?.user;
  if (callerErr || !caller) {
    return jsonResponse({ ok: false, error: 'Invalid session' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // Determine caller admin tier
  const callerEmail = (caller.email || '').toLowerCase();
  const isBootstrapPro = callerEmail === BOOTSTRAP_ADMIN_EMAIL && Boolean(caller.email_confirmed_at);
  const { data: callerRole } = await adminClient
    .from('user_roles')
    .select('admin_tier, admin_balance, disabled')
    .eq('user_id', caller.id)
    .maybeSingle();

  const isPro = isBootstrapPro || (Boolean(callerRole) && !callerRole.disabled && callerRole.admin_tier === 'pro');
  const isNormal = !isPro && Boolean(callerRole) && !callerRole.disabled && callerRole.admin_tier === 'normal';
  if (!isPro && !isNormal) {
    return jsonResponse({ ok: false, error: 'Admin privileges required' }, 403);
  }

  const body = await req.json().catch(() => ({}));
  const email = String(body?.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(body?.password || '');
  const displayName = String(body?.displayName || '').trim().slice(0, 50) || 'Nova Player';
  const username = String(body?.username || '').trim().toLowerCase().slice(0, 40) || null;
  const requestedRole = isPro ? String(body?.role || 'player') : 'player';
  const requestedTier = isPro ? (body?.adminTier === 'normal' ? 'normal' : (body?.adminTier === 'pro' ? 'pro' : null)) : null;
  const startBalance = Math.max(0, Math.min(100_000_000_000, Math.round(Number(body?.startBalance || 0))));
  const requestId = String(body?.requestId || crypto.randomUUID());

  if (!email.includes('@') || password.length < 6) {
    return jsonResponse({ ok: false, error: 'Valid email/username and password (6+ chars) required' }, 400);
  }

  if (isNormal && startBalance > Number(callerRole?.admin_balance || 0)) {
    return jsonResponse({ ok: false, error: 'Insufficient admin balance limit' }, 400);
  }

  // Create Auth user with immediate email confirmation so synthetic @novakeno.app works immediately
  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: displayName,
      display_name: displayName,
      username
    }
  });
  if (createErr || !created?.user) {
    return jsonResponse({ ok: false, error: createErr?.message || 'Could not create user' }, 400);
  }

  const newUid = created.user.id;
  const isNormalAdminTarget = requestedRole === 'admin' && requestedTier === 'normal';

  // Ensure profile reflects creator metadata (handle_new_user trigger already inserted the base row + wallet)
  await adminClient
    .from('profiles')
    .update({
      display_name: displayName,
      username,
      email,
      role: requestedRole === 'admin' ? 'admin' : 'player',
      status: 'active',
      created_by_admin: true,
      created_by_uid: caller.id
    })
    .eq('id', newUid);

  // If creating an Admin / Normal Admin, upsert user_roles
  if (requestedRole === 'admin') {
    await adminClient
      .from('user_roles')
      .upsert({
        user_id: newUid,
        email,
        display_name: displayName,
        username,
        admin_tier: requestedTier || 'pro',
        admin_balance: isNormalAdminTarget ? startBalance : 0,
        disabled: false,
        granted_by: caller.id
      }, { onConflict: 'user_id' });
  }

  // Credit initial player balance atomically using caller's JWT via admin_adjust_balance RPC
  if (startBalance > 0 && !isNormalAdminTarget) {
    const { error: balErr } = await callerClient.rpc('admin_adjust_balance', {
      p_target_user_id: newUid,
      p_delta: startBalance,
      p_note: isPro ? 'Starting balance (Admin Pro)' : 'Starting balance (Normal Admin)',
      p_request_id: requestId
    });
    if (balErr) {
      return jsonResponse({ ok: false, userId: newUid, error: balErr.message }, 400);
    }
  }

  return jsonResponse({
    ok: true,
    userId: newUid,
    email,
    displayName,
    username
  });
});

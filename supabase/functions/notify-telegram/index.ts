// NovaKeno Server-Side Telegram Alert Relay (Supabase Edge Function)
// Keeps Telegram bot_token strictly server-side (integration_settings is Pro-Admin / service_role only).
// Deploy: supabase functions deploy notify-telegram --no-verify-jwt

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = String(dataUrl || '').split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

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

  // Verify caller JWT
  const userClient = createClient(supabaseUrl, anonKey || serviceKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse({ ok: false, error: 'Invalid session' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const payload = await req.json().catch(() => ({}));
  const kind = String(payload?.kind || 'WALLET').toUpperCase();
  const text = String(payload?.text || '').trim().slice(0, 3500);
  const imageDataUrl = typeof payload?.imageDataUrl === 'string' ? payload.imageDataUrl : '';
  if (!text) {
    return jsonResponse({ ok: false, error: 'Empty alert text' }, 400);
  }

  const { data: tgCfg, error: cfgErr } = await adminClient
    .from('integration_settings')
    .select('enabled, bot_token, chat_id, notify_deposit, notify_withdraw, notify_support')
    .eq('id', 'telegram')
    .maybeSingle();

  if (cfgErr || !tgCfg || !tgCfg.enabled || !tgCfg.bot_token || !tgCfg.chat_id) {
    return jsonResponse({ ok: true, skipped: true });
  }

  if (kind === 'DEPOSIT' && tgCfg.notify_deposit === false) {
    return jsonResponse({ ok: true, skipped: true });
  }
  if (kind === 'WITHDRAW' && tgCfg.notify_withdraw === false) {
    return jsonResponse({ ok: true, skipped: true });
  }
  if (kind === 'SUPPORT' && tgCfg.notify_support === false) {
    return jsonResponse({ ok: true, skipped: true });
  }

  const token = String(tgCfg.bot_token).trim();
  const chatId = String(tgCfg.chat_id).trim();

  try {
    if (imageDataUrl.startsWith('data:image/')) {
      const blob = dataUrlToBlob(imageDataUrl);
      if (blob) {
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('caption', text.slice(0, 1020));
        form.append('photo', blob, blob.type.includes('png') ? 'proof.png' : 'proof.jpg');
        const photoResp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendPhoto`, {
          method: 'POST',
          body: form
        });
        const photoJson = await photoResp.json().catch(() => ({}));
        if (photoResp.ok && photoJson?.ok !== false) {
          return jsonResponse({ ok: true, sent: 'photo' });
        }
      }
    }

    const msgResp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true
      })
    });
    const msgJson = await msgResp.json().catch(() => ({}));
    if (!msgResp.ok || msgJson?.ok === false) {
      return jsonResponse({ ok: false, error: msgJson?.description || `Telegram HTTP ${msgResp.status}` }, 502);
    }
    return jsonResponse({ ok: true, sent: 'message' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err instanceof Error ? err.message : 'Telegram relay failed' }, 502);
  }
});

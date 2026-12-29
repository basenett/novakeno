// NovaKeno — Sportsbook Proxy Reset (Zero-Key Direct Mode)
// Sportsbook now runs 100% directly in the browser from Kambi CDN
// (Unibet ub / Paf paf / Unibet UK ubuk / ATG atg) with Access-Control-Allow-Origin: *.
// Zero API keys, zero proxy errors, zero HTTP 400/502.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8'
};

Deno.serve((req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  return new Response(
    JSON.stringify({
      ok: true,
      mode: 'direct_keyless_kambi',
      proxy_version: '2026-12-29-reset-zero',
      key_configured: true,
      key_source: 'none_required',
      message: 'sportsbook-proxy reset to zero. Frontend fetches live & upcoming odds directly from Kambi CDN (Unibet/Paf/BetRivers) with CORS *.',
      events: []
    }),
    { status: 200, headers: CORS_HEADERS }
  );
});

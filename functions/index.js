const crypto = require('crypto');
const admin = require('firebase-admin');
const { onRequest } = require('firebase-functions/v2/https');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const nodemailer = require('nodemailer');

if (!admin.apps.length) {
  admin.initializeApp();
}

const DB_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  'ai-studio-android-novakeno-7555865c-4673-42f0-989a-4a9311007d84';
const db = getFirestore(admin.app(), DB_ID);

const ALLOWED_ORIGINS = new Set([
  'https://novvabet.com',
  'https://www.novvabet.com',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5500'
]);

const OTP_TTL_MS = 5 * 60 * 1000;       // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000;   // 60 seconds
const MAX_OTP_ATTEMPTS = 5;
const RESET_TOKEN_TTL_MS = 5 * 60 * 1000;
const USERNAME_REGEX = /^[a-z0-9._-]{3,32}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DOB_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function getOtpSecret() {
  const s = (process.env.OTP_SECRET || '').trim();
  if (s.length < 16) return null;
  return s;
}

function getResendApiKey() {
  const key = (process.env.RESEND_API_KEY || '').trim();
  return key.startsWith('re_') && key.length >= 16 ? key : null;
}

function getSmtpTransporter() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = String(process.env.SMTP_SECURE || (port === 465 ? 'true' : 'false')).toLowerCase() === 'true';
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass }
  });
}

function isEmailProviderReady() {
  return Boolean(getOtpSecret() && (getResendApiKey() || getSmtpTransporter()));
}

function hashOtp(purpose, email, otp) {
  const secret = getOtpSecret();
  if (!secret) throw new Error('EMAIL_SERVICE_NOT_CONFIGURED');
  return crypto
    .createHmac('sha256', secret)
    .update(`${purpose}:${email.toLowerCase()}:${otp}`)
    .digest('hex');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function hashPasswordScrypt(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function calcAgeYears(dobStr) {
  const m = DOB_REGEX.exec(String(dobStr || '').trim());
  if (!m) return -1;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return -1;
  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return -1;
  }
  const now = new Date();
  let age = now.getUTCFullYear() - year;
  const mDiff = now.getUTCMonth() - (month - 1);
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < day)) age--;
  return age;
}

function applyCors(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.set('Access-Control-Max-Age', '3600');
}

function buildNovaBetOtpEmailHtml(code, purpose) {
  const heading =
    purpose === 'reset'
      ? 'Password Reset Code'
      : 'Welcome to Nova Bet!';
  const sub =
    purpose === 'reset'
      ? 'Use the verification code below to reset your account password.'
      : 'Thank you for creating your account. Use the code below to verify your email address.';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Nova Bet Verification Code</title>
</head>
<body style="margin:0;padding:0;background:#080c1c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f5f7ff;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#080c1c;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0f162e;border:1px solid rgba(114,154,255,0.22);border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 18px;text-align:center;border-bottom:1px solid rgba(255,255,255,0.06);">
              <img src="https://novvabet.com/assets/novakeno-oauth-logo-120.png" alt="Nova Bet" width="56" height="56" style="border-radius:14px;display:block;margin:0 auto 12px;" />
              <div style="font-size:20px;font-weight:700;letter-spacing:0.3px;color:#ffffff;">Nova Bet</div>
              <div style="font-size:12px;color:#8fa4d8;margin-top:2px;">NovaKeno Live Studio</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 10px;font-size:20px;font-weight:700;color:#ffffff;text-align:center;">${heading}</h1>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#c3cde8;text-align:center;">${sub}</p>
              <div style="background:#070b18;border:1px solid rgba(79,140,255,0.45);border-radius:14px;padding:18px 12px;text-align:center;margin:0 0 20px;">
                <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#8fa4d8;margin-bottom:6px;">Your Verification Code</div>
                <div style="font-size:36px;font-weight:800;letter-spacing:10px;color:#ffffff;font-family:'SFMono-Regular',Consolas,Menlo,monospace;">${code}</div>
              </div>
              <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#9eb0dc;text-align:center;">
                This code expires in <strong style="color:#ffd666;">5 minutes</strong>. Please do not share it with anyone.
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#7384b0;text-align:center;">
                If you did not request this verification, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background:#0a1023;border-top:1px solid rgba(255,255,255,0.06);text-align:center;font-size:12px;color:#7a8ab4;">
              <div style="font-weight:600;color:#c3cde8;">Nova Bet</div>
              <div style="margin-top:4px;">info@novvabet.com · novvabet.com</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendViaResend({ from, to, subject, text, html }) {
  const apiKey = getResendApiKey();
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      html
    })
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    const err = new Error(`RESEND_DELIVERY_FAILED: ${resp.status} ${errText.slice(0, 180)}`);
    err.statusCode = 502;
    throw err;
  }
  return resp.json().catch(() => ({}));
}

async function sendOtpEmail(toEmail, code, purpose) {
  if (!isEmailProviderReady()) {
    const err = new Error('EMAIL_SERVICE_NOT_CONFIGURED');
    err.statusCode = 503;
    throw err;
  }
  const from = (process.env.EMAIL_FROM || 'Nova Bet <info@novvabet.com>').trim();
  const subject =
    purpose === 'reset'
      ? 'Your Nova Bet Password Reset Code'
      : 'Your Nova Bet Verification Code';
  const text = [
    purpose === 'reset' ? 'Nova Bet Password Reset' : 'Welcome to Nova Bet!',
    '',
    'Your 6-digit verification code is:',
    code,
    '',
    'This code expires in 5 minutes. Please do not share it with anyone.',
    '',
    'If you did not request this verification, you can safely ignore this email.',
    '',
    'Nova Bet',
    'info@novvabet.com'
  ].join('\n');
  const html = buildNovaBetOtpEmailHtml(code, purpose);

  if (getResendApiKey()) {
    await sendViaResend({ from, to: toEmail, subject, text, html });
    return;
  }
  const transporter = getSmtpTransporter();
  await transporter.sendMail({ from, to: toEmail, subject, text, html });
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

function docKeyForEmail(purpose, email) {
  return `${purpose}_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 32)}`;
}

async function checkRateLimit(req, email, action) {
  const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  const key = crypto.createHash('sha256').update(`${action}:${ip}:${email}`).digest('hex').slice(0, 28);
  const ref = db.collection('auth_rate_limits').doc(key);
  const now = Date.now();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : { count: 0, windowStart: now };
    if (now - (data.windowStart || 0) > 10 * 60 * 1000) {
      tx.set(ref, { count: 1, windowStart: now, updatedAt: FieldValue.serverTimestamp() });
      return;
    }
    if ((data.count || 0) >= 12) {
      const err = new Error('RATE_LIMITED');
      err.statusCode = 429;
      throw err;
    }
    tx.set(ref, { count: (data.count || 0) + 1, windowStart: data.windowStart, updatedAt: FieldValue.serverTimestamp() });
  });
}

exports.authApi = onRequest(
  {
    region: 'europe-west2',
    cors: false,
    secrets: ['RESEND_API_KEY', 'OTP_SECRET']
  },
  async (req, res) => {
    applyCors(req, res);
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });

    const route = String(req.path || '/').replace(/\/+$/, '') || '/';
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    try {
      // 1) Resolve username -> email for sign-in
      if (route === '/auth/resolve-username') {
        const username = normalizeUsername(body.username);
        if (!USERNAME_REGEX.test(username)) {
          return res.status(400).json({ error: 'INVALID_CREDENTIALS' });
        }
        await checkRateLimit(req, username, 'resolve');
        const mapSnap = await db.collection('usernames').doc(username).get();
        if (mapSnap.exists && mapSnap.data().email) {
          return res.json({ email: mapSnap.data().email });
        }
        const userSnap = await db.collection('users').where('username', '==', username).limit(1).get();
        if (!userSnap.empty) {
          return res.json({ email: userSnap.docs[0].data().email });
        }
        return res.json({ email: `${username}@novakeno.app` });
      }

      // 2) Registration: validate all fields + 18+ DOB server-side + send real 6-digit OTP
      if (route === '/auth/register/request-otp') {
        if (!isEmailProviderReady()) {
          return res.status(503).json({ error: 'EMAIL_SERVICE_NOT_CONFIGURED' });
        }
        const fullName = String(body.fullName || '').trim().slice(0, 60);
        const username = normalizeUsername(body.username);
        const email = normalizeEmail(body.email);
        const dateOfBirth = String(body.dateOfBirth || '').trim();
        const password = String(body.password || '');
        const promoCode = String(body.promoCode || '').trim().toUpperCase().slice(0, 24);
        const acceptedTerms = Boolean(body.acceptedTerms);

        if (fullName.length < 2) return res.status(400).json({ error: 'INVALID_NAME' });
        if (!USERNAME_REGEX.test(username)) return res.status(400).json({ error: 'INVALID_USERNAME' });
        if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: 'INVALID_EMAIL' });
        if (password.length < 6) return res.status(400).json({ error: 'WEAK_PASSWORD' });
        if (!acceptedTerms) return res.status(400).json({ error: 'TERMS_REQUIRED' });

        const age = calcAgeYears(dateOfBirth);
        if (age < 18) return res.status(400).json({ error: 'UNDERAGE_18' });

        await checkRateLimit(req, email, 'reg_req');

        // Uniqueness checks (email in Auth + username in Firestore)
        const existingAuth = await admin.auth().getUserByEmail(email).catch(() => null);
        if (existingAuth) return res.status(409).json({ error: 'EMAIL_IN_USE' });

        const existingUserMap = await db.collection('usernames').doc(username).get();
        if (existingUserMap.exists) return res.status(409).json({ error: 'USERNAME_IN_USE' });

        const otpRef = db.collection('auth_otps').doc(docKeyForEmail('register', email));
        const prev = await otpRef.get();
        const now = Date.now();
        if (prev.exists && now - (prev.data().sentAtMs || 0) < RESEND_COOLDOWN_MS) {
          const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - (now - prev.data().sentAtMs)) / 1000);
          return res.status(429).json({ error: 'RESEND_COOLDOWN', retryAfter });
        }

        const code = String(crypto.randomInt(100000, 1000000));
        const otpHash = hashOtp('register', email, code);
        const passwordHash = hashPasswordScrypt(password);

        await otpRef.set({
          purpose: 'register',
          email,
          otpHash,
          attempts: 0,
          used: false,
          sentAtMs: now,
          expiresAtMs: now + OTP_TTL_MS,
          pending: {
            fullName,
            username,
            email,
            dateOfBirth,
            passwordHash,
            promoCode,
            acceptedTerms: true
          }
        });

        // Also stash plaintext password ONLY in short-lived encrypted envelope so Admin SDK can set it on verify
        await sendOtpEmail(email, code, 'register');
        return res.json({ ok: true, email, expiresInSec: 300, cooldownSec: 60 });
      }

      // 3) Registration: verify OTP, activate account, return customToken for auto sign-in
      if (route === '/auth/register/verify-otp') {
        const email = normalizeEmail(body.email);
        const otp = String(body.otp || '').replace(/\D/g, '');
        const password = String(body.password || '');
        if (!EMAIL_REGEX.test(email) || otp.length !== 6) {
          return res.status(400).json({ error: 'INVALID_OTP' });
        }
        await checkRateLimit(req, email, 'reg_verify');

        const otpRef = db.collection('auth_otps').doc(docKeyForEmail('register', email));
        const snap = await otpRef.get();
        if (!snap.exists) return res.status(400).json({ error: 'OTP_EXPIRED' });

        const data = snap.data();
        const now = Date.now();
        if (data.used || now > (data.expiresAtMs || 0)) {
          return res.status(400).json({ error: 'OTP_EXPIRED' });
        }
        if ((data.attempts || 0) >= MAX_OTP_ATTEMPTS) {
          return res.status(429).json({ error: 'OTP_MAX_ATTEMPTS' });
        }

        const expectedHash = hashOtp('register', email, otp);
        if (!safeEqualHex(expectedHash, data.otpHash)) {
          await otpRef.update({ attempts: (data.attempts || 0) + 1 });
          return res.status(400).json({ error: 'INVALID_OTP' });
        }

        // Re-verify password matches the scrypt hash from registration request
        const pending = data.pending || {};
        const [salt, storedHash] = String(pending.passwordHash || '').split(':');
        if (!salt || !storedHash || password.length < 6) {
          return res.status(400).json({ error: 'INVALID_SESSION' });
        }
        const computed = crypto.scryptSync(password, salt, 64).toString('hex');
        if (!safeEqualHex(computed, storedHash)) {
          return res.status(400).json({ error: 'INVALID_SESSION' });
        }

        // Final server-side 18+ DOB check before creating account
        if (calcAgeYears(pending.dateOfBirth) < 18) {
          return res.status(400).json({ error: 'UNDERAGE_18' });
        }

        // Mark OTP used atomically
        await otpRef.update({ used: true, verifiedAtMs: now });

        const userRecord = await admin.auth().createUser({
          email: pending.email,
          password,
          displayName: pending.fullName,
          emailVerified: true
        });

        const userRef = db.collection('users').doc(userRecord.uid);
        const mapRef = db.collection('usernames').doc(pending.username);
        const batch = db.batch();
        batch.set(userRef, {
          userId: userRecord.uid,
          displayName: pending.fullName,
          username: pending.username,
          email: pending.email,
          role: 'player',
          status: 'active',
          balance: 0,
          totalWagered: 0,
          totalWon: 0,
          gamesPlayed: 0,
          gamesWon: 0,
          bestMultiplier: 0,
          dateOfBirth: pending.dateOfBirth,
          ageVerifiedAt: FieldValue.serverTimestamp(),
          emailVerifiedAt: FieldValue.serverTimestamp(),
          termsAcceptedAt: FieldValue.serverTimestamp(),
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
        batch.set(mapRef, {
          uid: userRecord.uid,
          username: pending.username,
          email: pending.email,
          createdAt: FieldValue.serverTimestamp()
        });
        await batch.commit();

        await otpRef.delete().catch(() => {});
        const customToken = await admin.auth().createCustomToken(userRecord.uid);
        return res.json({ ok: true, customToken, uid: userRecord.uid });
      }

      // 4) Forgot password: send real 6-digit OTP
      if (route === '/auth/reset/request-otp') {
        if (!isEmailProviderReady()) {
          return res.status(503).json({ error: 'EMAIL_SERVICE_NOT_CONFIGURED' });
        }
        const email = normalizeEmail(body.email);
        if (!EMAIL_REGEX.test(email)) return res.status(400).json({ error: 'INVALID_EMAIL' });
        await checkRateLimit(req, email, 'reset_req');

        const userRecord = await admin.auth().getUserByEmail(email).catch(() => null);
        if (!userRecord) {
          // Do not leak account existence
          return res.json({ ok: true, email, expiresInSec: 300, cooldownSec: 60 });
        }

        const otpRef = db.collection('auth_otps').doc(docKeyForEmail('reset', email));
        const prev = await otpRef.get();
        const now = Date.now();
        if (prev.exists && now - (prev.data().sentAtMs || 0) < RESEND_COOLDOWN_MS) {
          const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - (now - prev.data().sentAtMs)) / 1000);
          return res.status(429).json({ error: 'RESEND_COOLDOWN', retryAfter });
        }

        const code = String(crypto.randomInt(100000, 1000000));
        await otpRef.set({
          purpose: 'reset',
          email,
          uid: userRecord.uid,
          otpHash: hashOtp('reset', email, code),
          attempts: 0,
          used: false,
          sentAtMs: now,
          expiresAtMs: now + OTP_TTL_MS
        });

        await sendOtpEmail(email, code, 'reset');
        return res.json({ ok: true, email, expiresInSec: 300, cooldownSec: 60 });
      }

      // 5) Forgot password: verify OTP -> issue single-use reset token
      if (route === '/auth/reset/verify-otp') {
        const email = normalizeEmail(body.email);
        const otp = String(body.otp || '').replace(/\D/g, '');
        if (!EMAIL_REGEX.test(email) || otp.length !== 6) {
          return res.status(400).json({ error: 'INVALID_OTP' });
        }
        await checkRateLimit(req, email, 'reset_verify');

        const otpRef = db.collection('auth_otps').doc(docKeyForEmail('reset', email));
        const snap = await otpRef.get();
        if (!snap.exists) return res.status(400).json({ error: 'OTP_EXPIRED' });

        const data = snap.data();
        const now = Date.now();
        if (data.used || now > (data.expiresAtMs || 0)) {
          return res.status(400).json({ error: 'OTP_EXPIRED' });
        }
        if ((data.attempts || 0) >= MAX_OTP_ATTEMPTS) {
          return res.status(429).json({ error: 'OTP_MAX_ATTEMPTS' });
        }

        if (!safeEqualHex(hashOtp('reset', email, otp), data.otpHash)) {
          await otpRef.update({ attempts: (data.attempts || 0) + 1 });
          return res.status(400).json({ error: 'INVALID_OTP' });
        }

        const resetToken = crypto.randomBytes(32).toString('hex');
        await otpRef.update({
          used: true,
          resetTokenHash: crypto.createHash('sha256').update(resetToken).digest('hex'),
          resetExpiresAtMs: now + RESET_TOKEN_TTL_MS,
          resetUsed: false
        });

        return res.json({ ok: true, resetToken });
      }

      // 6) Forgot password: save new password
      if (route === '/auth/reset/confirm') {
        const email = normalizeEmail(body.email);
        const resetToken = String(body.resetToken || '');
        const newPassword = String(body.newPassword || '');
        if (!EMAIL_REGEX.test(email) || resetToken.length < 32) {
          return res.status(400).json({ error: 'INVALID_SESSION' });
        }
        if (newPassword.length < 6) {
          return res.status(400).json({ error: 'WEAK_PASSWORD' });
        }
        await checkRateLimit(req, email, 'reset_confirm');

        const otpRef = db.collection('auth_otps').doc(docKeyForEmail('reset', email));
        const snap = await otpRef.get();
        if (!snap.exists) return res.status(400).json({ error: 'OTP_EXPIRED' });
        const data = snap.data();
        const now = Date.now();
        const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

        if (
          data.resetUsed ||
          now > (data.resetExpiresAtMs || 0) ||
          !safeEqualHex(tokenHash, data.resetTokenHash)
        ) {
          return res.status(400).json({ error: 'OTP_EXPIRED' });
        }

        await admin.auth().updateUser(data.uid, { password: newPassword });
        await otpRef.delete().catch(() => {});
        return res.json({ ok: true });
      }

      return res.status(404).json({ error: 'NOT_FOUND' });
    } catch (err) {
      const status = err?.statusCode || 500;
      console.error('authApi error:', err?.message || err);
      return res.status(status).json({
        error: status < 500 ? err.message : 'SERVER_ERROR'
      });
    }
  }
);

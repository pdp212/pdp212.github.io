/**
 * worker.js — Cloudflare Worker Backend for alopdp.com/admin
 * Handles:
 *   - Google OAuth 2.0 Sign-In (/auth/google, /auth/callback, /auth/logout, /api/auth/me)
 *   - CMS Content API on Cloudflare KV (/api/cms/content GET/PUT, /api/cms/reset POST)
 *   - Media Image Upload to Cloudflare R2 (/api/cms/upload POST)
 *   - Static assets fallback via env.ASSETS.fetch(request)
 */

const CMS_KEY = 'site_content_v1';
const SESSION_COOKIE = 'cms_session';
const STATE_COOKIE = 'oauth_state';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (images)
const MAX_SINGLE_VIDEO_BYTES = 12 * 1024 * 1024; // 12 MB single PUT limit
const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB multipart limit
const ALLOWED_MIME = new Map([
  ['image/webp', 'webp'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
]);
const ALLOWED_VIDEO_MIME = new Map([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
]);

function safeVideoSlug(filename) {
  const base = String(filename || 'video')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'video';
}

function isValidVideoKey(key) {
  return typeof key === 'string' && key.startsWith('cms/videos/') && !key.includes('..') && key.length <= 180;
}

function getPublicMediaUrl(env, key) {
  const publicBase = String(env.R2_PUBLIC_URL || 'https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev').replace(/\/+$/, '');
  return `${publicBase}/${key}`;
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function redirect(location, cookies = []) {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
  });
  for (const c of cookies) {
    headers.append('Set-Cookie', c);
  }
  return new Response(null, { status: 302, headers });
}

function parseCookies(request) {
  const raw = request.headers.get('Cookie') || '';
  const map = {};
  for (const pair of raw.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    map[key] = decodeURIComponent(val);
  }
  return map;
}

function buildCookie(name, value, maxAge, isSecure) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function getHmacKey(secret) {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signSession(payload, secret) {
  const enc = new TextEncoder();
  const dataB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await getHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(dataB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${dataB64}.${sigB64}`;
}

async function verifySession(token, secret) {
  if (!token || !secret) return null;
  const dot = token.indexOf('.');
  if (dot === -1) return null;
  const dataB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  try {
    const enc = new TextEncoder();
    const key = await getHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(dataB64));
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(dataB64)));
    if (!payload || !payload.email || !payload.exp) return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function getAllowedAdminEmail(env) {
  return String(env.ADMIN_EMAIL || 'phanducphat2310@gmail.com').trim().toLowerCase();
}

function isAllowedOrigin(request, url) {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // non-CORS same-origin requests may omit Origin
  try {
    const o = new URL(origin);
    if (o.origin === url.origin) return true;
    const allowedHosts = new Set(['alopdp.com', 'www.alopdp.com', 'portfolio.alopdp.com']);
    return allowedHosts.has(o.hostname);
  } catch {
    return false;
  }
}

async function getAuthenticatedUser(request, env) {
  if (!env.SESSION_SECRET) return null;
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const session = await verifySession(token, env.SESSION_SECRET);
  if (!session) return null;
  if (session.email.toLowerCase() !== getAllowedAdminEmail(env)) return null;
  return session;
}

function isOauthConfigured(env) {
  return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SESSION_SECRET);
}

function randomHex(byteLen = 24) {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();
    const isSecure = url.protocol === 'https:';

    // ── AUTH: Start Google OAuth 2.0 ──
    if (pathname === '/auth/google' && method === 'GET') {
      if (!isOauthConfigured(env)) {
        return redirect('/admin/?setup=missing-oauth');
      }
      const state = randomHex(24);
      const callbackUrl = `${url.origin}/auth/callback`;
      const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      googleUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
      googleUrl.searchParams.set('redirect_uri', callbackUrl);
      googleUrl.searchParams.set('response_type', 'code');
      googleUrl.searchParams.set('scope', 'openid email profile');
      googleUrl.searchParams.set('state', state);
      googleUrl.searchParams.set('prompt', 'select_account');
      return redirect(googleUrl.toString(), [
        buildCookie(STATE_COOKIE, state, 600, isSecure),
      ]);
    }

    // ── AUTH: Google OAuth Callback ──
    if (pathname === '/auth/callback' && method === 'GET') {
      if (!isOauthConfigured(env)) {
        return redirect('/admin/?setup=missing-oauth');
      }
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const errParam = url.searchParams.get('error');
      const cookies = parseCookies(request);
      const expectedState = cookies[STATE_COOKIE];
      const clearState = buildCookie(STATE_COOKIE, '', 0, isSecure);

      if (errParam) {
        return redirect('/admin/?error=oauth_denied', [clearState]);
      }
      if (!code || !state || !expectedState || state !== expectedState) {
        return redirect('/admin/?error=invalid_state', [clearState]);
      }

      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: env.GOOGLE_CLIENT_ID,
            client_secret: env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${url.origin}/auth/callback`,
            grant_type: 'authorization_code',
          }),
        });
        if (!tokenRes.ok) {
          console.error('Google token exchange failed:', tokenRes.status);
          return redirect('/admin/?error=token_exchange', [clearState]);
        }
        const tokens = await tokenRes.json();
        const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        });
        if (!userRes.ok) {
          console.error('Google userinfo failed:', userRes.status);
          return redirect('/admin/?error=userinfo', [clearState]);
        }
        const user = await userRes.json();
        const email = String(user.email || '').trim().toLowerCase();
        const allowed = getAllowedAdminEmail(env);

        if (!user.email_verified || email !== allowed) {
          return redirect(`/admin/?error=unauthorized&email=${encodeURIComponent(email)}`, [clearState]);
        }

        const sessionToken = await signSession(
          {
            email,
            name: user.name || 'Admin',
            picture: user.picture || '',
            exp: Date.now() + SESSION_TTL_SEC * 1000,
          },
          env.SESSION_SECRET
        );

        return redirect('/admin/', [
          clearState,
          buildCookie(SESSION_COOKIE, sessionToken, SESSION_TTL_SEC, isSecure),
        ]);
      } catch (err) {
        console.error('OAuth callback error:', err);
        return redirect('/admin/?error=server', [clearState]);
      }
    }

    // ── AUTH: Logout ──
    if (pathname === '/auth/logout' && (method === 'POST' || method === 'GET')) {
      const clear = buildCookie(SESSION_COOKIE, '', 0, isSecure);
      if (method === 'POST') {
        return json({ ok: true }, 200, { 'Set-Cookie': clear });
      }
      return redirect('/admin/', [clear]);
    }

    // ── API: Current Auth Status ──
    if (pathname === '/api/auth/me' && method === 'GET') {
      const user = await getAuthenticatedUser(request, env);
      return json({
        ok: true,
        oauthConfigured: isOauthConfigured(env),
        authenticated: !!user,
        user: user ? { email: user.email, name: user.name, picture: user.picture } : null,
        adminEmail: getAllowedAdminEmail(env),
        callbackUrl: `${url.origin}/auth/callback`,
      });
    }

    // ── API: Read CMS Content (Public) ──
    if (pathname === '/api/cms/content' && method === 'GET') {
      if (!env.CMS_KV) {
        return json({ ok: false, error: 'KV binding CMS_KV is not configured' }, 503);
      }
      const raw = await env.CMS_KV.get(CMS_KEY);
      if (!raw) {
        return json({ ok: true, content: null, updatedAt: null });
      }
      try {
        const parsed = JSON.parse(raw);
        return json({
          ok: true,
          content: parsed.content || null,
          updatedAt: parsed.updatedAt || null,
          updatedBy: parsed.updatedBy || null,
        });
      } catch {
        return json({ ok: true, content: null, updatedAt: null });
      }
    }

    // ── API: Save CMS Content (Authenticated) ──
    if (pathname === '/api/cms/content' && method === 'PUT') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) {
        return json({ ok: false, error: 'Unauthorized' }, 401);
      }
      if (!env.CMS_KV) {
        return json({ ok: false, error: 'KV binding CMS_KV is not configured' }, 503);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: 'Invalid JSON body' }, 400);
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return json({ ok: false, error: 'Content must be an object' }, 400);
      }
      const payload = {
        content: body,
        updatedAt: new Date().toISOString(),
        updatedBy: user.email,
      };
      const serialized = JSON.stringify(payload);
      if (serialized.length > 512 * 1024) {
        return json({ ok: false, error: 'Payload too large (max 512 KB)' }, 413);
      }
      await env.CMS_KV.put(CMS_KEY, serialized);
      return json({ ok: true, updatedAt: payload.updatedAt, updatedBy: payload.updatedBy });
    }

    // ── API: Reset CMS Content to Code Defaults (Authenticated) ──
    if (pathname === '/api/cms/reset' && method === 'POST') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) {
        return json({ ok: false, error: 'Unauthorized' }, 401);
      }
      if (!env.CMS_KV) {
        return json({ ok: false, error: 'KV binding CMS_KV is not configured' }, 503);
      }
      await env.CMS_KV.delete(CMS_KEY);
      return json({ ok: true, reset: true });
    }

    // ── API: Upload Image to R2 (Authenticated) ──
    if (pathname === '/api/cms/upload' && method === 'POST') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) {
        return json({ ok: false, error: 'Unauthorized' }, 401);
      }
      if (!env.MEDIA_R2) {
        return json({ ok: false, error: 'R2 binding MEDIA_R2 is not configured' }, 503);
      }
      let formData;
      try {
        formData = await request.formData();
      } catch {
        return json({ ok: false, error: 'Expected multipart/form-data' }, 400);
      }
      const file = formData.get('file');
      if (!file || typeof file === 'string') {
        return json({ ok: false, error: 'Missing file field' }, 400);
      }
      const ext = ALLOWED_MIME.get(file.type);
      if (!ext) {
        return json({ ok: false, error: 'Only WebP, JPEG, and PNG images are allowed' }, 400);
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return json({ ok: false, error: 'Image must be 5 MB or smaller' }, 413);
      }
      const objectKey = `cms/${Date.now()}-${randomHex(6)}.${ext}`;
      const buffer = await file.arrayBuffer();
      await env.MEDIA_R2.put(objectKey, buffer, {
        httpMetadata: {
          contentType: file.type,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      const publicBase = String(env.R2_PUBLIC_URL || 'https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev').replace(/\/+$/, '');
      return json({
        ok: true,
        key: objectKey,
        url: `${publicBase}/${objectKey}`,
      });
    }

    // ── API: Video Single Upload (<= 12 MB, Authenticated) ──
    if (pathname === '/api/cms/video/single' && method === 'PUT') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthorized' }, 401);
      if (!env.MEDIA_R2) return json({ ok: false, error: 'R2 binding MEDIA_R2 is not configured' }, 503);

      const contentType = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      const ext = ALLOWED_VIDEO_MIME.get(contentType);
      if (!ext) {
        return json({ ok: false, error: 'Only MP4, WebM, and MOV videos are allowed' }, 400);
      }
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength === 0) return json({ ok: false, error: 'Empty video body' }, 400);
      if (buffer.byteLength > MAX_SINGLE_VIDEO_BYTES) {
        return json({ ok: false, error: 'Use multipart upload for videos larger than 12 MB' }, 413);
      }
      const filename = request.headers.get('X-File-Name') || 'video';
      const objectKey = `cms/videos/${Date.now()}-${safeVideoSlug(filename)}-${randomHex(4)}.${ext}`;
      await env.MEDIA_R2.put(objectKey, buffer, {
        httpMetadata: {
          contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      return json({ ok: true, key: objectKey, url: getPublicMediaUrl(env, objectKey) });
    }

    // ── API: Start R2 Multipart Video Upload (Authenticated) ──
    if (pathname === '/api/cms/video/start' && method === 'POST') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthorized' }, 401);
      if (!env.MEDIA_R2) return json({ ok: false, error: 'R2 binding MEDIA_R2 is not configured' }, 503);

      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'Invalid JSON body' }, 400); }
      const contentType = String(body.contentType || 'video/mp4').split(';')[0].trim().toLowerCase();
      const ext = ALLOWED_VIDEO_MIME.get(contentType);
      if (!ext) return json({ ok: false, error: 'Only MP4, WebM, and MOV videos are allowed' }, 400);
      const size = Number(body.size || 0);
      if (size > MAX_VIDEO_BYTES) {
        return json({ ok: false, error: 'Video must be 500 MB or smaller' }, 413);
      }
      const objectKey = `cms/videos/${Date.now()}-${safeVideoSlug(body.filename)}-${randomHex(4)}.${ext}`;
      const mpu = await env.MEDIA_R2.createMultipartUpload(objectKey, {
        httpMetadata: {
          contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });
      return json({ ok: true, key: mpu.key, uploadId: mpu.uploadId });
    }

    // ── API: Upload R2 Multipart Video Chunk (Authenticated) ──
    if (pathname === '/api/cms/video/part' && method === 'PUT') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthorized' }, 401);
      if (!env.MEDIA_R2) return json({ ok: false, error: 'R2 binding MEDIA_R2 is not configured' }, 503);

      const key = url.searchParams.get('key') || '';
      const uploadId = url.searchParams.get('uploadId') || '';
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!isValidVideoKey(key) || !uploadId || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
        return json({ ok: false, error: 'Invalid key, uploadId, or partNumber' }, 400);
      }
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength === 0) return json({ ok: false, error: 'Empty chunk' }, 400);
      const mpu = env.MEDIA_R2.resumeMultipartUpload(key, uploadId);
      const uploaded = await mpu.uploadPart(partNumber, buffer);
      return json({ ok: true, partNumber: uploaded.partNumber, etag: uploaded.etag });
    }

    // ── API: Complete R2 Multipart Video Upload (Authenticated) ──
    if (pathname === '/api/cms/video/complete' && method === 'POST') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthorized' }, 401);
      if (!env.MEDIA_R2) return json({ ok: false, error: 'R2 binding MEDIA_R2 is not configured' }, 503);

      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'Invalid JSON body' }, 400); }
      const { key, uploadId, parts } = body || {};
      if (!isValidVideoKey(key) || !uploadId || !Array.isArray(parts) || parts.length === 0) {
        return json({ ok: false, error: 'Invalid multipart completion payload' }, 400);
      }
      const mpu = env.MEDIA_R2.resumeMultipartUpload(key, uploadId);
      await mpu.complete(parts.map((p) => ({ partNumber: Number(p.partNumber), etag: String(p.etag) })));
      return json({ ok: true, key, url: getPublicMediaUrl(env, key) });
    }

    // ── API: Abort R2 Multipart Video Upload (Authenticated) ──
    if (pathname === '/api/cms/video/abort' && method === 'POST') {
      if (!isAllowedOrigin(request, url)) {
        return json({ ok: false, error: 'Forbidden origin' }, 403);
      }
      const user = await getAuthenticatedUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthorized' }, 401);
      if (!env.MEDIA_R2) return json({ ok: false, error: 'R2 binding MEDIA_R2 is not configured' }, 503);

      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'Invalid JSON body' }, 400); }
      const { key, uploadId } = body || {};
      if (!isValidVideoKey(key) || !uploadId) {
        return json({ ok: false, error: 'Invalid key or uploadId' }, 400);
      }
      try {
        await env.MEDIA_R2.resumeMultipartUpload(key, uploadId).abort();
      } catch {}
      return json({ ok: true });
    }

    // ── Default: Serve Static Assets from _site/ ──
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
};

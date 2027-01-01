// Notifications on the phone with the app closed. The database calls this as soon as something happens; here they are
// encrypted for each phone (only that phone can read them) and handed to its push service: Google for Android and
// Chrome, Apple for the iPhone, Mozilla for Firefox. Without the three keys everything is off and nothing breaks.
import { createHash, timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';

const SITE = 'https://morethere-production.up.railway.app/support.html';
const conf = () => ({ secret: process.env.PUSH_SECRET || '', pub: process.env.VAPID_PUBLIC || '', priv: process.env.VAPID_PRIVATE || '' });
export const pushReady = () => { const c = conf(); return Boolean(c.secret && c.pub && c.priv); };
// Only real push services: this server must never be sent to call another address.
const KNOWN = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function knownEndpoint(u) { try { const url = new URL(u); return url.protocol === 'https:' && !url.username && !url.port && KNOWN.some(k => k.test(url.hostname)); } catch { return false; } }
const same = (a, b) => { const h = s => createHash('sha256').update(String(s)).digest(); return timingSafeEqual(h(a), h(b)); };
const json = (res, code, body) => { const b = JSON.stringify(body); res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(b) }); res.end(b); };
const text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

async function read(req, max = 64 * 1024) { let n = 0; const parts = []; for await (const c of req) { n += c.length; if (n > max) throw new Error('too_large'); parts.push(c); } return JSON.parse(Buffer.concat(parts).toString('utf8')); }

/** Sends one notification to several phones. @returns {{ sent, gone: [endpoints that no longer exist], failed }} */
export async function deliver({ to = [], title, body, go, tag }, { get = fetch } = {}) {
  const c = conf(); const payload = JSON.stringify({ title: text(title, 80) || 'morethere', body: text(body, 160), go: text(go, 120), tag: text(tag, 80) });
  const topic = createHash('sha256').update(text(tag, 80)).digest('base64url').slice(0, 24); // phone off: only the last one of the same kind waits
  const out = { sent: 0, gone: [], failed: 0 };
  await Promise.all(to.slice(0, 50).filter(s => s && knownEndpoint(s.endpoint)).map(async s => {
    try {
      const r = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: 'high', topic, contentEncoding: 'aes128gcm', vapidDetails: { subject: SITE, publicKey: c.pub, privateKey: c.priv } });
      const a = await get(process.env.PUSH_RELAY || r.endpoint, { method: 'POST', headers: r.headers, body: r.body, redirect: 'error', signal: AbortSignal.timeout(8000) });
      if (a.status === 404 || a.status === 410) out.gone.push(s.endpoint); else if (a.ok) out.sent += 1; else { out.failed += 1; console.warn('push', new URL(s.endpoint).hostname, a.status); }
    } catch (e) { out.failed += 1; console.warn('push', e.message); }
  }));
  return out;
}

async function forget(endpoints, get = fetch) {
  const url = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, ''); const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ''; if (!url || !endpoints.length) return;
  await get(`${url}/rest/v1/rpc/push_gone`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_secret: conf().secret, p_endpoints: endpoints }), signal: AbortSignal.timeout(5000) }).catch(() => {});
}

/** GET: the public key the phone needs to subscribe. POST: a notification from our database, and from nobody else. */
export async function handlePush(req, res) {
  if (!pushReady()) return json(res, 503, { error: 'off' });
  if (req.method === 'GET') return json(res, 200, { key: conf().pub });
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  if (!same(req.headers.authorization || '', `Bearer ${conf().secret}`)) { req.resume(); return json(res, 401, { error: 'not_allowed' }); }
  let n; try { n = await read(req); } catch { return json(res, 400, { error: 'bad_request' }); }
  const r = await deliver(n); if (r.gone.length) await forget(r.gone);
  return json(res, 200, { sent: r.sent, gone: r.gone.length, failed: r.failed });
}

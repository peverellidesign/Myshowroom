/* Server del preventivatore: accesso con password, archivio su volume, Claude con la chiave dell'azienda.
   Variabili: PASSWORD (obbligatoria), ANTHROPIC_API_KEY e ANTHROPIC_MODEL (senza, la lettura con Claude resta spenta). */
import { createServer } from 'node:http';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, rename, readdir, unlink, mkdir } from 'node:fs/promises';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';

const QUI = dirname(fileURLToPath(import.meta.url)), DATI = process.env.DATI || process.env.RAILWAY_VOLUME_MOUNT_PATH || join(QUI, 'dati'), { PASSWORD, ANTHROPIC_API_KEY, ANTHROPIC_MODEL } = process.env;
if (!PASSWORD || PASSWORD.length < 12) { console.error('Manca PASSWORD (almeno 12 caratteri).'); process.exit(1); }
const RACCOLTE = ['voci', 'preventivi', 'impostazioni'], ID = /^[\w-]{1,64}$/;
for (const r of [...RACCOLTE, 'piante']) mkdirSync(join(DATI, r), { recursive: true });
const fs_ = join(DATI, 'segreto'); if (!existsSync(fs_)) writeFileSync(fs_, randomBytes(32).toString('hex'), { mode: 0o600 });
/* cambiando la password, chi era dentro deve rientrare */
const chiave = scryptSync(PASSWORD, readFileSync(fs_, 'utf8'), 32);
const firma = s => createHmac('sha256', chiave).update(s).digest('hex');
const uguali = (a, b) => { const x = createHmac('sha256', chiave).update(a).digest(), y = createHmac('sha256', chiave).update(b).digest(); return timingSafeEqual(x, y); };
const GIORNI = 60, pass = () => { const f = String(Date.now() + GIORNI * 864e5); return f + '.' + firma(f); };
const dentro = q => { const [f, s] = (/(?:^|; )emmebi=([\w.]+)/.exec(q.headers.cookie || '')?.[1] || '').split('.'); return !!f && !!s && +f > Date.now() && uguali(s, firma(f)); };

const TIPI = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const FILE = /^\/(?:(?:voci|motore|app|ponte)\.js|stile\.css|(?:font|img|lib)\/[\w.-]+\.(?:js|svg|woff2|ttf))$/, LIBERI = /^\/(?:stile\.css|font\/mona-sans\.woff2|img\/[\w-]+\.svg)$/;
const claude = ANTHROPIC_API_KEY && ANTHROPIC_MODEL ? new Anthropic() : null;
const corpo = async (q, max) => { const p = []; let n = 0; for await (const c of q) { if ((n += c.length) > max) throw Object.assign(new Error('grande'), { stato: 413 }); p.push(c); } return Buffer.concat(p); };
const di = (r, stato, o) => { r.writeHead(stato, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(o)); };
const scrivi = async (f, d) => { const t = f + '.' + randomBytes(4).toString('hex') + '.tmp'; await writeFile(t, d); await rename(t, f); };

const porta = male => `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>Preventivatore Emmebi</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/img/icona.svg" type="image/svg+xml"><link rel="stylesheet" href="/stile.css"></head><body><header class="testata"><span></span><span class="marchio"><img src="/img/logo.svg" alt="Emmebi Ristrutturazioni" width="158" height="36"></span><span></span></header><main><section class="testa"><h1>Preventivi</h1><p>Entra con la password.</p><form method="post" action="/entra" style="width:min(100%,360px);display:grid;gap:26px;text-align:start"><input type="text" name="utente" value="emmebi" autocomplete="username" hidden><label>Password<input type="password" name="password" autocomplete="current-password" required autofocus></label>${male ? `<p class="stima" role="alert" style="margin:0;font-size:16px">${male}</p>` : ''}<button class="tasto">Entra</button></form></section></main></body></html>`;
let errori = []; /* al massimo 20 password sbagliate ogni 10 minuti, in tutto */

async function chiedi(q, r) {
  if (!claude) return di(r, 503, { code: 'sampling_disabled' });
  const { testo, immagini = [], fatica } = JSON.parse(await corpo(q, 30e6));
  if (typeof testo !== 'string' || !testo || testo.length > 250000 || !Array.isArray(immagini) || immagini.length > 8) return di(r, 400, { code: 'invalid_request' });
  const S = claude.beta.messages.stream({
    model: ANTHROPIC_MODEL, max_tokens: 64000, output_config: { effort: fatica === 'high' ? 'high' : 'medium' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    messages: [{ role: 'user', content: [...immagini.map(data => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text: testo }] }]
  });
  /* spazi ogni 10 secondi: la connessione resta viva mentre Claude pensa */
  r.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); r.write(' '); const t = setInterval(() => r.write(' '), 10000); r.on('close', () => { if (!r.writableEnded) S.abort(); });
  let o;
  try {
    const m = await S.finalMessage();
    o = m.stop_reason === 'refusal' ? { code: 'refused' } : m.stop_reason === 'max_tokens' ? { code: 'invalid_json' } : { testo: m.content.filter(b => b.type === 'text').map(b => b.text).join('') };
  } catch (x) {
    if (!(x instanceof Anthropic.APIUserAbortError)) console.error('Claude:', x.status || '', x.message);
    o = { code: x instanceof Anthropic.RateLimitError ? 'rate_limited' : x instanceof Anthropic.AuthenticationError || x instanceof Anthropic.PermissionDeniedError ? 'chiave' : x instanceof Anthropic.BadRequestError ? (/credit balance/i.test(x.message) ? 'credito' : 'invalid_request') : 'upstream_error' };
  }
  clearInterval(t); r.end(JSON.stringify(o));
}

async function rispondi(q, r) {
  const { pathname: p } = new URL(q.url, 'http://x'), m = q.method;
  r.setHeader('X-Robots-Tag', 'noindex, nofollow'); r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'same-origin'); r.setHeader('X-Frame-Options', 'DENY');
  r.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  if (p === '/salute') return di(r, 200, { ok: true });
  /* le scritture arrivano solo da questa pagina */
  if (m !== 'GET' && m !== 'HEAD' && q.headers.origin && new URL(q.headers.origin === 'null' ? 'http://no' : q.headers.origin).host !== q.headers.host) return di(r, 403, { code: 'origine' });
  if (p === '/entra' && m === 'POST') {
    const ora = Date.now(); errori = errori.filter(t => ora - t < 6e5); const html = (s, t) => { r.writeHead(s, { 'Content-Type': TIPI['.html'], 'Cache-Control': 'no-store' }); r.end(porta(t)); };
    if (errori.length >= 20) return html(429, 'Troppi tentativi. Riprova fra dieci minuti.');
    const pw = new URLSearchParams((await corpo(q, 4000)).toString()).get('password') || '';
    if (!uguali(pw.trim(), PASSWORD)) { errori.push(ora); return html(401, 'Password sbagliata.'); }
    r.writeHead(303, { Location: '/', 'Set-Cookie': `emmebi=${pass()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${GIORNI * 86400}${q.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}` }); return r.end();
  }
  const si = dentro(q);
  if ((p === '/' || p === '/index.html') && m === 'GET') {
    r.writeHead(200, { 'Content-Type': TIPI['.html'], 'Cache-Control': 'no-store' });
    return r.end(si ? (await readFile(join(QUI, 'index.html'), 'utf8')).replace('<script src="voci.js">', '<script src="ponte.js"></script>\n<script src="voci.js">') : porta());
  }
  if (FILE.test(p) && m === 'GET' && (si || LIBERI.test(p))) {
    const b = await readFile(join(QUI, p)).catch(() => null); if (!b) return di(r, 404, {});
    r.writeHead(200, { 'Content-Type': TIPI[extname(p)], 'Cache-Control': /^\/(font|lib)\//.test(p) ? 'private, max-age=604800' : 'no-cache' }); return r.end(b);
  }
  if (!si) return di(r, 401, { code: 'session_expired' });
  if (p === '/api/stato') return di(r, 200, { claude: !!claude });
  if (p === '/api/claude' && m === 'POST') return chiedi(q, r);
  if (p === '/api/esci' && m === 'POST') { r.setHeader('Set-Cookie', 'emmebi=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return di(r, 200, {}); }
  const [, a, b, c] = p.split('/');
  if (a === 'api' && RACCOLTE.includes(b)) {
    if (!c && m === 'GET') { const o = {}; for (const f of await readdir(join(DATI, b))) if (f.endsWith('.json')) try { o[f.slice(0, -5)] = JSON.parse(await readFile(join(DATI, b, f), 'utf8')); } catch (x) { if (x.code !== 'ENOENT') throw x; } return di(r, 200, o); }
    if (ID.test(c || '')) {
      const f = join(DATI, b, c + '.json');
      if (m === 'PUT') { const v = JSON.parse(await corpo(q, 2e6)); if (!v || typeof v !== 'object' || Array.isArray(v)) return di(r, 400, {}); await scrivi(f, JSON.stringify(v)); return di(r, 200, {}); }
      if (m === 'DELETE') { await unlink(f).catch(x => { if (x.code !== 'ENOENT') throw x; }); return di(r, 200, {}); }
    }
  }
  if (p === '/api/piante' && m === 'POST') { const d = await corpo(q, 25e6); if (d[0] !== 0xff || d[1] !== 0xd8) return di(r, 415, {}); const id = randomBytes(12).toString('hex'); await scrivi(join(DATI, 'piante', id + '.jpg'), d); return di(r, 200, { id }); }
  if (a === '_blob' && ID.test(b || '') && m === 'GET') { const d = await readFile(join(DATI, 'piante', b + '.jpg')).catch(() => null); if (!d) return di(r, 404, {}); r.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=604800' }); return r.end(d); }
  di(r, 404, {});
}
const S = createServer((q, r) => rispondi(q, r).catch(x => { if (!x.stato && !(x instanceof SyntaxError)) console.error(x); if (!r.headersSent) di(r, x.stato || (x instanceof SyntaxError ? 400 : 500), {}); else r.end(); }));
S.requestTimeout = 0; S.listen(process.env.PORT || 8080, () => console.log('Preventivatore aperto. Claude: ' + (claude ? 'acceso' : 'spento, manca la chiave')));
process.on('SIGTERM', () => S.close(() => process.exit(0)));

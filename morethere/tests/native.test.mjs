// The iPhone app, as close as a browser gets: the production build served from its own address, with the
// Capacitor bridge in place. Its server is elsewhere, so every request, link and invitation must say where.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';
const { chromium } = createRequire(import.meta.url)('playwright');

const SITE = 'https://morethere-production.up.railway.app';
const URL_ = process.env.SUPABASE_URL; const ANON = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const admin = createClient(URL_, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const run = Date.now().toString(36); const email = `native.${run}@e2e.morethere.local`; const password = 'Native-pass-12345';
let dir; let server; let port; let browser; let page; let up = true; const calls = []; const errors = [];

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mt-native-'));
  execFileSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir'], { env: { ...process.env, VITE_SUPABASE_URL: URL_, VITE_SUPABASE_ANON_KEY: ANON }, stdio: 'ignore' });
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
  server = createServer(async (req, res) => { const p = new URL(req.url, 'http://x').pathname; try { const f = await readFile(join(dir, p === '/' ? 'index.html' : p)); res.writeHead(200, { 'Content-Type': types[extname(p) || '.html'] || 'application/octet-stream' }); res.end(f); } catch { res.writeHead(404); res.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); port = server.address().port;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  await admin.from('profiles').upsert({ id: data.user.id, handle: `nat${run}`, display_name: 'Nadia Test', first_name: 'Nadia', last_name: 'Test' });
  browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
  await ctx.addInitScript(() => {
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    window.__native = []; window.__shared = [];
    window.Capacitor = { PluginHeaders: [{ name: 'Geolocation', methods: [{ name: 'requestPermissions', rtype: 'promise' }, { name: 'getCurrentPosition', rtype: 'promise' }] }],
      nativePromise: async (plugin, method) => { window.__native.push(`${plugin}.${method}`); return method === 'requestPermissions' ? { location: 'granted', coarseLocation: 'granted' } : { coords: { latitude: 45.808123, longitude: 9.085234 } }; } };
    navigator.canShare = () => true; navigator.share = async d => { window.__shared.push({ text: d.text || '', files: (d.files || []).map(f => f.name) }); };
  });
  page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.route(`${SITE}/**`, r => { if (!up) return r.abort(); calls.push(r.request().url().slice(SITE.length)); return r.fulfill({ json: r.request().url().includes('/api/where') ? { place: 'Como', area: 'Lombardia' } : { cards: [] }, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } }); });
  await page.goto(`http://127.0.0.1:${port}/`);
});
after(async () => { await browser?.close(); server?.close(); if (dir) await rm(dir, { recursive: true, force: true }); });

test('sign-up links to the full addresses of the legal pages', async () => {
  await page.getByRole('button', { name: 'Crea un account' }).click();
  assert.equal(await page.locator('.consent a').first().getAttribute('href'), `${SITE}/terms.html`);
  assert.equal(await page.locator('.consent a').last().getAttribute('href'), `${SITE}/privacy.html`);
  await page.getByRole('button', { name: /Hai già un account/ }).click();
});
test('signs in, talks only to the full server address, installs no worker', async () => {
  await page.getByLabel('EMAIL').fill(email); await page.getByLabel('PASSWORD').fill(password);
  await page.locator('form.authForm button[type=submit]').click(); await page.getByLabel('Cerca o incolla un link').waitFor();
  const later = page.getByRole('button', { name: /^(Più tardi|Fatto)$/ }); await page.waitForTimeout(1200); if (await later.isVisible().catch(() => false)) await later.click();
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
  await page.getByLabel('Cerca o incolla un link').fill('https://example.com/articolo'); await page.getByLabel('Cerca o incolla un link').press('Enter'); await page.waitForTimeout(2500);
  assert.ok(calls.some(c => c.startsWith('/api/preview?')), `preview goes to the server: ${calls}`);
  const close = page.getByRole('dialog').getByRole('button', { name: /Chiudi|Lascia/ }).first(); if (await close.isVisible().catch(() => false)) await close.click();
});
test('export opens the share sheet with the file', async () => {
  await page.getByRole('button', { name: 'Il mio profilo' }).click();
  const exp = page.getByText('Esporta i miei dati'); if (!(await exp.isVisible().catch(() => false))) await page.getByText(/^Impostazioni/).first().click();
  await exp.click(); await page.waitForFunction(() => window.__shared.length > 0);
  assert.match((await page.evaluate(() => window.__shared[0].files))[0], /^morethere-\d{4}-\d\d-\d\d\.json$/);
});
test('location uses the system request and sends only a rounded position', async () => {
  await page.getByRole('button', { name: /^Apri le chat/ }).click(); await page.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  await page.locator('.fmMe').click(); await page.waitForTimeout(500);
  if (!(await page.locator('.useHere').isVisible().catch(() => false))) await page.getByRole('dialog').getByText(/Sono qui|Sono già qui|Dove sono/).first().click();
  await page.locator('.useHere').click();
  await page.waitForFunction(() => window.__native.includes('Geolocation.getCurrentPosition'));
  await page.waitForTimeout(800); assert.ok(calls.includes('/api/where?lat=45.81&lon=9.09'), calls.filter(c => c.includes('where')).join());
});
test('a file from a space goes to Safari through the page itself, not through a lost window', async () => {
  const src = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.match(src, /isNative\(\) \? null : window\.open\('', '_blank'\)/); assert.match(src, /else if \(isNative\(\)\) window\.location\.href = u/);
});
test('deleting the account removes every upload, also from a space already left', async () => {
  const mk = async tag => { const mail = `${tag}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email: mail, password, email_confirm: true }); const id = data.user.id;
    await admin.from('profiles').upsert({ id, handle: `${tag}${run}`, display_name: `${tag} Test`, first_name: tag, last_name: 'Test' });
    const c = createClient(URL_, ANON, { auth: { persistSession: false } }); await c.auth.signInWithPassword({ email: mail, password }); return { id, mail, c }; };
  const ok = r => { assert.equal(r.error, null, r.error?.message); return r.data; };
  const a = await mk('del'); const b = await mk('stay');
  ok(await admin.from('connections').insert({ requester_id: b.id, addressee_id: a.id, status: 'accepted', responded_at: new Date().toISOString() }));
  const w = ok(await b.c.from('worlds').insert({ owner_id: b.id, name: 'Spazio' }).select().single());
  ok(await b.c.rpc('invite_to_world', { p_world: w.id, p_user: a.id })); ok(await a.c.rpc('respond_world_invite', { p_world: w.id, p_accept: true }));
  const jpg = await readFile(new URL('./fixtures/photo-noexif.jpg', import.meta.url)); const u = () => crypto.randomUUID();
  const up = [['media', `${a.id}/${u()}.jpg`, 'image/jpeg'], ['files', `${a.id}/${u()}.pdf`, 'application/pdf'], ['chat', `${a.id}/${b.id}/${u()}.jpg`, 'image/jpeg'], ['chat', `w/${w.id}/${a.id}/${u()}.jpg`, 'image/jpeg']];
  for (const [bucket, path, contentType] of up) ok(await a.c.storage.from(bucket).upload(path, jpg, { contentType }));
  const keep = `${b.id}/${a.id}/${u()}.jpg`; ok(await b.c.storage.from('chat').upload(keep, jpg, { contentType: 'image/jpeg' }));
  ok(await admin.from('world_members').delete().eq('world_id', w.id).eq('user_id', a.id)); // has left the space
  assert.equal(ok(await a.c.rpc('my_uploads')).length, 4); assert.equal((await b.c.rpc('my_uploads')).data.length, 1, 'only your own');
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } }); const p = await ctx.newPage(); p.on('dialog', d => d.accept('ELIMINA'));
  await p.goto(`http://127.0.0.1:${port}/`); await p.getByLabel('EMAIL').fill(a.mail); await p.getByLabel('PASSWORD').fill(password); await p.locator('form.authForm button[type=submit]').click();
  await p.getByLabel('Cerca o incolla un link').waitFor(); await p.waitForTimeout(1200); const later = p.getByRole('button', { name: /^(Più tardi|Fatto)$/ }); if (await later.isVisible().catch(() => false)) await later.click();
  await p.getByRole('button', { name: 'Il mio profilo' }).click(); const del = p.getByText('Elimina il mio account'); if (!(await del.isVisible().catch(() => false))) await p.getByText(/^Impostazioni/).first().click();
  await del.click(); await p.getByRole('heading', { name: 'Accedi a morethere.' }).waitFor({ timeout: 20000 }); await ctx.close();
  for (const [bucket, path] of up) assert.ok((await admin.storage.from(bucket).download(path)).error, `${bucket}/${path} is gone`);
  assert.equal((await admin.storage.from('chat').download(keep)).error, null, "the friend's own photo stays");
  assert.ok((await admin.auth.admin.getUserById(a.id)).error, 'the account is gone');
});
test('without a connection the app still opens its own screen, not a blank page', async () => {
  up = false; await page.route(`${URL_}/**`, r => r.abort()); await page.reload();
  await page.getByLabel('Cerca o incolla un link').waitFor({ timeout: 30000 });
  assert.deepEqual(errors, []);
});
test('the server answers the app, and only the app', async () => {
  const p = 18000 + Math.floor(Math.random() * 2000); const srv = spawn('node', ['server.mjs'], { env: { ...process.env, PORT: String(p) }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(`http://127.0.0.1:${p}/health`); break; } catch { await new Promise(r => setTimeout(r, 150)); } }
    const ask = origin => fetch(`http://127.0.0.1:${p}/api/preview?url=x`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' } });
    const ok = await ask('capacitor://localhost'); assert.equal(ok.status, 204); assert.equal(ok.headers.get('access-control-allow-origin'), 'capacitor://localhost');
    assert.equal((await ask('https://evil.example')).headers.get('access-control-allow-origin'), null);
    assert.equal((await fetch(`http://127.0.0.1:${p}/api/preview?url=https://example.com`, { headers: { Origin: 'capacitor://localhost' } })).status, 401, 'still needs an account');
    assert.match((await fetch(`http://127.0.0.1:${p}/robots.txt`)).headers.get('content-type'), /text\/plain/);
    const errs = []; const c = await browser.newPage(); c.on('console', m => m.type() === 'error' && errs.push(m.text())); await c.goto(`http://127.0.0.1:${p}/`); await c.waitForTimeout(500);
    assert.equal(errs.filter(e => /Content Security/.test(e) && /script/.test(e)).length, 0, errs.join('\n')); await c.close();
  } finally { srv.kill(); }
});

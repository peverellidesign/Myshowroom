// End-to-end test: two real people using the app in separate browsers,
// against a real Supabase stack. Requires the Vite dev server to be running
// with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY pointing at that stack.
//
//   APP_URL=http://127.0.0.1:5173 SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run test:e2e

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);

// «Trova i tuoi amici» opens by itself for a new account without friends: the tests about other things close it
// when it shows up (the «Trova i tuoi amici» test turns this off with keepFind).
let keepFind = false;
function quietFind(b) {
  const make = b.newContext.bind(b);
  // The streets and the address search are never the real ones: tests must not weigh on services others share.
  b.newContext = async (...a) => { const c = await make(...a); await c.route('https://tiles.openfreemap.org/**', r => (r.request().url().endsWith('/planet') ? r.fulfill({ json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } }) : r.fulfill({ status: 204, body: '' }))); await c.route('**/api/spot?**', r => r.fulfill({ json: { state: 'none' } })); await c.route('**/api/towns?**', r => r.fulfill({ json: { towns: [] } })); c.on('page', p => p.addLocatorHandler(p.getByRole('dialog', { name: 'Trova i tuoi amici' }), async d => { if (!keepFind) await d.getByRole('button', { name: /^(Più tardi|Fatto)$/ }).click({ timeout: 2500 }).catch(() => {}); }, { noWaitAfter: true })); return c; };
}

let playwright;
try { playwright = require('playwright'); } catch { playwright = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright'); }

const APP = process.env.APP_URL || 'http://127.0.0.1:5173';
const SHOTS = process.env.SCREENSHOT_DIR;
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const run = Date.now().toString(36);
const people = {
  alice: { email: `alice.${run}@e2e.morethere.local`, name: 'Alice', password: 'Alice-pass-123' },
  bob: { email: `bob.${run}@e2e.morethere.local`, name: 'Bob', password: 'Bob-pass-1234' },
  carol: { email: `carol.${run}@e2e.morethere.local`, name: 'Carol', password: 'Carol-pass-123' },
};
let browser;
const ctx = {};
const PHOTO = fileURLToPath(new URL('../public/icon-512.png', import.meta.url));
const EXIF_PHOTO = fileURLToPath(new URL('./fixtures/photo-exif.jpg', import.meta.url));
let pageServer; let pageUrl;

const shot = async (page, name) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  // Let entrance animations (the fanned cards) settle before the picture.
  await page.waitForTimeout(700);
  // The app scrolls inside its frame: for a full-page picture, let the page grow for a moment.
  const full = !/sheet/.test(name) && !(await page.locator('.wmap').count()); // the map fills the screen as it is
  if (process.env.OVERFLOW_DEBUG) { const o = await page.evaluate(() => { const m = document.querySelector('.app>main'); const W = window.innerWidth; const bad = [...document.querySelectorAll('.app *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > W + 1 || r.left < -1) && getComputedStyle(e).position !== 'fixed'; }).filter(e => !e.closest('[style*="overflow"]')).slice(0, 6).map(e => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} ${Math.round(e.getBoundingClientRect().left)}..${Math.round(e.getBoundingClientRect().right)}`); return { sw: m?.scrollWidth, cw: m?.clientWidth, dw: document.documentElement.scrollWidth, W, bad }; }); if (o.sw > o.cw || o.dw > o.W) console.log('OVERFLOW', name, JSON.stringify(o)); }
  if (full) await page.addStyleTag({ content: 'html,body,#root,.app{height:auto!important;overflow:visible!important}.app>main{overflow:visible!important}', }).then(h => h.evaluate(n => n.setAttribute('data-shot', '1')));
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });
  if (full) await page.evaluate(() => document.querySelectorAll('style[data-shot]').forEach(n => n.remove()));
};
// Switch a toggle on (whatever its default).
const turnOn = async (page, text) => { const t = page.locator('.toggle', { hasText: text }); if (!(await t.locator('input').isChecked())) await t.click(); };
// Your Circle → I tuoi amici → a friend.
const openFriendPage = async (page, name) => {
  await page.getByRole('tab', { name: /^I tuoi amici/ }).click();
  await page.locator('.friendRow', { hasText: name }).first().click();
};
// Your Circle → Occasioni e regali (no longer a tab of its own).
const openOccasions = async page => { await page.getByRole('button', { name: /Apri Your Circle/ }).click(); await page.getByRole('tab', { name: /^Occasioni e regali/ }).click(); await page.locator('.giftsPage').first().waitFor(); };
// «Sposta e condividi» on a discovery opens on a tap (and stays open on that device).
const openActs = async page => { await page.waitForTimeout(300); const h = page.getByRole('button', { name: /^Sposta e condividi/ }); if (await h.count() && await h.getAttribute('aria-expanded') === 'false') await h.click(); };
const toast = (page, text) => page.locator('.toast', { hasText: text }).waitFor({ timeout: 10000 });
const close = async page => {
  const exit = page.getByRole('button', { name: 'Chiudi procedura', exact: true });
  if (await exit.isVisible()) await exit.click();
  await page.getByRole('button', { name: 'Le mie scoperte' }).click();
};
// The word "world" must not appear anywhere in the interface.
const noWorld = async page => assert.doesNotMatch(await page.locator('body').innerText(), /world/i, 'no "world" on screen');

async function signUp(page, p) {
  await page.goto(APP);
  await page.getByRole('button', { name: 'Crea un account' }).click();
  // Name, surname and a username of one's own: no gender, nothing the app does not use.
  await page.getByLabel('Nome', { exact: true }).fill(p.name);
  await page.getByLabel('COGNOME').fill('Test');
  assert.equal(await page.getByRole('radio', { name: 'Altro' }).count(), 0, 'gender is not asked');
  await page.getByLabel('NOME UTENTE').fill(`${p.name.toLowerCase()}.${run}`);
  await page.getByText('✓ Disponibile').waitFor();
  await page.getByLabel('EMAIL').fill(p.email);
  // The password typed twice: different ones stop the sign-up.
  await page.getByLabel('Password', { exact: true }).fill(p.password);
  await page.getByLabel('Ripeti la password').fill(p.password + 'x');
  await page.getByText('Non coincidono ancora').waitFor();
  await page.getByRole('button', { name: 'Crea account' }).click();
  await page.getByText('Le due password non coincidono').waitFor();
  await page.getByLabel('Ripeti la password').fill(p.password);
  await page.getByText('✓ Coincidono').waitFor();
  // Consent is an explicit tick, before any data is sent.
  await page.getByRole('button', { name: 'Crea account' }).click();
  await page.getByText('conferma di aver letto i Termini').waitFor();
  await page.getByRole('checkbox', { name: /accetto i Termini di utilizzo/ }).check();
  await page.getByRole('button', { name: 'Crea account' }).click();
  await page.getByLabel('Cerca o incolla un link').waitFor();
}

before(async () => {
  // A small page to test link previews (the dev server runs with PREVIEW_ALLOW_PRIVATE=1).
  pageServer = createServer((req, res) => {
    if (req.url.startsWith('/cover.png')) {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return res.end(readFileSync(PHOTO));
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<html><head><title>fallback</title><meta property="og:title" content="Trattoria da Mario — Milano"><meta name="description" content="Cucina lombarda dal 1962"><meta property="og:image" content="/cover.png">'
      + '<script type="application/ld+json">{"@type":"Restaurant","servesCuisine":"Lombarda","address":{"streetAddress":"Via Solferino 12","addressLocality":"Milano"},"priceRange":"€€"}</script></head>'
      + '<body><p>Dal 1962 la Trattoria da Mario serve a Milano la cucina lombarda di casa, con il risotto giallo come piatto simbolo.</p></body></html>');
  });
  await new Promise(r => pageServer.listen(0, '127.0.0.1', r));
  pageUrl = `http://127.0.0.1:${pageServer.address().port}/trattoria`;
  browser = await playwright.chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  quietFind(browser);
  for (const n of Object.keys(people)) {
    ctx[n] = await browser.newContext({ viewport: { width: Number(process.env.VW || 390), height: Number(process.env.VH || 844) }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write', 'microphone'] });
    // Trasferisci a AI opens Claude or ChatGPT in a new window: record where, offline.
    await ctx[n].addInitScript(() => { window.open = u => { window.__opened = String(u); return {}; }; });
    people[n].page = await ctx[n].newPage();
    people[n].page.on('pageerror', e => console.log('PAGEERROR', n, e.message));
    people[n].page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|WebSocket|net::|404|400|401|403|429/.test(m.text())) console.log('CONSOLEERR', n, m.text().slice(0, process.env.CONSOLE_FULL ? 6000 : 200)); });
    people[n].page.on('pageerror', e => console.error(`[${n}] pageerror`, e.message));
    if (process.env.CONSOLE_FULL) { const cdp = await ctx[n].newCDPSession(people[n].page); await cdp.send('Runtime.enable'); let shown = 0; cdp.on('Runtime.consoleAPICalled', e => { const t = (e.args || []).map(x => x.value || '').join(' '); if (/Maximum update depth/.test(t) && shown++ < 2) console.log('LOOPSTACK', n, (e.stackTrace?.callFrames || []).map(f => `${f.functionName}@${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`).join(' <- ')); }); }
  }
});

after(async () => {
  pageServer?.close();
  await browser?.close();
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  for (const u of data?.users || []) if (u.email?.endsWith(`${run}@e2e.morethere.local`)) await admin.auth.admin.deleteUser(u.id);
});

test('sign-up auth screen is shown first and the archive is empty and private', async () => {
  const { page } = people.alice;
  await page.goto(APP);
  await page.getByText('Accedi a morethere.').waitFor();
  await shot(page, '01-auth');
});

test('on-device prototype data is imported only after consent', async () => {
  const { page } = people.alice;
  await page.evaluate(() => {
    localStorage.setItem('mt_items', JSON.stringify([
      { id: 'legacy-1', title: 'Kyoto inspiration', url: 'https://example.com/kyoto', note: '', category: 'Pagine', created: Date.now() - 86400000, collection: 'Viaggi' },
      { id: 'legacy-2', title: 'Idea segreta', url: '', note: 'Solo per me', category: 'Appunti', created: Date.now() - 3600000, collection: 'Idee' },
    ]));
    localStorage.setItem('mt_collections', JSON.stringify(['Idee', 'Viaggi', 'Posti da provare', 'Design']));
  });
  await signUp(page, people.alice);
  await page.getByText('Hai 2 scoperte salvate su questo dispositivo').waitFor();
  await shot(page, '02-import-offer');
  assert.equal(await page.locator('.item').count(), 0, 'nothing imported without consent');
  await page.getByRole('button', { name: 'Importa' }).click();
  await toast(page, '2 scoperte importate');
  await page.locator('.item', { hasText: 'Kyoto inspiration' }).waitFor();
  await page.getByRole('button', { name: 'Filtri' }).click();
  assert.ok(await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Design', exact: true }).isVisible(), 'custom collection imported');
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Chiudi' }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('mt_items')), null, 'device copy removed');
});

async function leaveInIdee(page) {
  const sheet = page.getByRole('dialog', { name: 'Metti in una raccolta' });
  await sheet.getByRole('heading', { name: 'In quale raccolta la metti?' }).waitFor();
  await sheet.getByRole('button', { name: 'Lascia in «Idee»' }).click();
  await toast(page, 'Lasciata in «Idee»');
}

test('saving a link and a note works as in the prototype', async () => {
  const { page } = people.alice;
  await page.getByPlaceholder('Cerca o incolla un link…').fill('https://www.example.org/ristorante');
  await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
  await leaveInIdee(page);
  await page.locator('.item', { hasText: 'example.org' }).waitFor();
  await page.getByPlaceholder('Cerca o incolla un link…').fill('kyoto');
  assert.equal(await page.locator('.item').count(), 1);
  // memory search: several words, any order, accents and case ignored, raccolta included
  await page.getByPlaceholder('Cerca o incolla un link…').fill('VIAGGI kyotò');
  assert.equal(await page.locator('.item').count(), 1);
  await page.getByPlaceholder('Cerca o incolla un link…').fill('ristorante org');
  await page.locator('.item', { hasText: 'example.org' }).waitFor();
  await page.getByPlaceholder('Cerca o incolla un link…').fill('');
  await page.reload();
  await page.locator('.item', { hasText: 'example.org' }).waitFor();
  assert.equal(await page.locator('.item').count(), 3, 'persisted on the server');
  await shot(page, '03-home');
});

test('link preview: real page title and cover image, stored as a private photo', async () => {
  const { page } = people.alice;
  await page.getByPlaceholder('Cerca o incolla un link…').fill(pageUrl);
  await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
  await leaveInIdee(page);
  const card = page.locator('.item', { hasText: 'Trattoria da Mario — Milano' });
  await card.waitFor({ timeout: 15000 });
  await card.locator('.preview img').waitFor({ timeout: 15000 });
  assert.ok(await card.locator('.preview img').evaluate(img => (img.complete && img.naturalWidth > 0) || new Promise(r => { img.addEventListener('load', () => r(true)); img.addEventListener('error', () => r(false)); setTimeout(() => r(img.naturalWidth > 0), 8000); })), 'cover image loads');
  assert.match(await card.locator('.preview img').getAttribute('src'), /\/storage\/v1\/object\/sign\/media\//, 'served from private storage, not the original site');
  await shot(page, '03a-link-preview');
  // "In breve": the note becomes key facts and why it matters, worked out without AI.
  await card.locator('.itemtitle').click();
  // Laid out as a list ("In breve") and a card ("Perché ti interessa").
  await page.locator('.keyPoints li', { hasText: 'Cucina: Lombarda' }).waitFor({ timeout: 15000 });
  await page.locator('.keyPoints li', { hasText: 'Indirizzo: Via Solferino 12, Milano' }).waitFor();
  await page.locator('.keyPoints li', { hasText: 'Dal 1962 la Trattoria da Mario serve a Milano' }).waitFor();
  await page.locator('.whyCard', { hasText: 'Un indirizzo di cucina lombarda a Milano.' }).waitFor();
  // Only concrete reasons: no "you like food", no stock ending.
  assert.ok(!/avvicinando|Segui spesso|Salvi spesso|da provare/.test(await page.locator('.whyCard').innerText()));
  await close(page);
  // A second link about the same place gets its own judgment too.
  await page.getByPlaceholder('Cerca o incolla un link…').fill(`${pageUrl}-bis`);
  await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
  await leaveInIdee(page);
  // Read the saved note (the server keeps it), then remove the extra copy.
  let again;
  for (let k = 0; k < 90 && !again; k++) {
    const { data } = await admin.from('items').select('id, note').like('url', '%trattoria-bis%');
    again = data?.find(r => /Perché ti interessa: .*Un indirizzo di cucina lombarda a Milano\./.test(r.note) && !/avvicinando/.test(r.note));
    if (!again) await page.waitForTimeout(500);
  }
  assert.ok(again, 'the second link has its judgment');
  // "Collegati": the other discovery about the same place, one tap away.
  await page.reload();
  await page.locator('.item', { hasText: 'Trattoria da Mario' }).first().locator('.itemtitle').click();
  await page.locator('.related .relatedRow', { hasText: 'Trattoria da Mario — Milano' }).waitFor();
  await shot(page, '03c-collegati');
  await close(page);
  await admin.from('items').delete().eq('id', again.id);
  await page.reload();
  await page.locator('.item', { hasText: 'Trattoria da Mario' }).first().locator('.itemtitle').click();
  await shot(page, '03b-in-breve');
  await close(page);
});

test('a new photo opens its memory in edit mode, dated from the camera', async () => {
  const { page } = people.alice;
  await page.locator('input[type=file]').setInputFiles(EXIF_PHOTO);
  await toast(page, 'Foto salvata');
  // The memory opens straight away, ready to be described.
  await page.locator('img.hero').waitFor();
  assert.equal(await page.getByLabel('DATA DEL RICORDO').inputValue(), '2019-08-15', 'date read from the camera data');
  assert.equal(await page.getByLabel('TITOLO').inputValue(), 'Foto del 15 agosto 2019');
  assert.ok(await page.getByLabel('TITOLO').evaluate(el => document.activeElement === el), 'title focused, ready to type');
  await page.getByLabel('TITOLO').fill('Tramonto a Kyoto');
  await page.getByLabel('NOTA').fill('Con Sofia, dopo il tempio. Il cielo era arancione.');
  await shot(page, '05a-new-photo-edit');
  await page.getByRole('button', { name: 'Salva' }).click();
  await toast(page, 'Modifiche salvate');
  await page.getByRole('heading', { name: 'Tramonto a Kyoto' }).waitFor();
  await page.getByText('Foto, 15 agosto 2019').waitFor();
  await close(page);
  const card = page.locator('.item', { hasText: 'Tramonto a Kyoto' });
  await card.locator('.preview img').waitFor();
  assert.ok(await card.locator('.preview img').evaluate(img => (img.complete && img.naturalWidth > 0) || new Promise(r => { img.addEventListener('load', () => r(true)); img.addEventListener('error', () => r(false)); setTimeout(() => r(img.naturalWidth > 0), 8000); })), 'thumbnail loads');
  assert.match(await card.locator('.preview img').getAttribute('src'), /\/storage\/v1\/object\/sign\/media\//, 'served by a signed URL');
  // "Per data" groups memories by month, oldest month last.
  await page.getByRole('button', { name: 'Filtri' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('group', { name: 'Mostra per' }).getByRole('button', { name: 'Per data' }).click();
  // Same rows as everywhere else: one per month.
  await page.locator('.shelf h3', { hasText: 'Agosto 2019' }).waitFor();
  const labels = await page.locator('.shelf h3').allInnerTexts();
  assert.equal(labels[labels.length - 1].toLowerCase(), 'agosto 2019');
  assert.ok(await page.locator('.shelf', { hasText: 'Agosto 2019' }).getByText('Tramonto a Kyoto').isVisible());
  await shot(page, '05b-by-date');
  await page.getByRole('button', { name: 'Filtri' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('group', { name: 'Mostra per' }).getByRole('button', { name: 'Recenti' }).click();
  // A second photo, to share later.
  await page.locator('input[type=file]').setInputFiles(PHOTO);
  await toast(page, 'Foto salvata');
  await page.locator('img.hero').waitFor();
  await page.getByRole('button', { name: 'Salva' }).click();
  await toast(page, 'Modifiche salvate');
  // Put it in the "Viaggi" collection so it can be shared later.
  await openActs(page);
  await page.getByLabel('RACCOLTA').selectOption('Viaggi');
  await shot(page, '03b-photo-detail');
  await close(page);
});

test('edit an item, rename and delete a collection', async () => {
  const { page } = people.alice;
  await page.locator('.item', { hasText: 'Idea segreta' }).locator('.itemtitle').click();
  await page.getByRole('button', { name: 'Modifica' }).click();
  await page.getByLabel('TITOLO').fill('Idea segreta (rivista)');
  await page.getByLabel('NOTA').fill('Solo per me, aggiornata');
  await page.getByRole('button', { name: 'Salva' }).click();
  await toast(page, 'Modifiche salvate');
  await page.getByRole('heading', { name: 'Idea segreta (rivista)' }).waitFor();
  await close(page);
  await page.getByRole('button', { name: 'Filtri' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Design', exact: true }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: /^Mostra \d+ scopert/ }).click();
  await page.getByRole('button', { name: /^Gestisci la raccolta/ }).click();
  await page.getByRole('dialog', { name: /^Raccolta / }).getByRole('button', { name: 'Rinomina' }).click();
  await page.getByLabel('Nuovo nome').fill('Design e casa');
  await page.getByLabel('Rinomina raccolta').getByRole('button', { name: 'Salva' }).click();
  await toast(page, 'Raccolta rinominata');
  await page.locator('.sectionLabel', { hasText: 'Design e casa' }).waitFor();
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: /^Gestisci la raccolta/ }).click();
  await page.getByRole('dialog', { name: /^Raccolta / }).getByRole('button', { name: 'Elimina raccolta' }).click();
  await toast(page, 'Raccolta eliminata');
  await page.locator('.sectionLabel', { hasText: 'Design e casa' }).waitFor({ state: 'detached' });
});

const myOrder = async p => {
  await p.getByRole('button', { name: 'Filtri' }).click();
  const f = p.getByRole('dialog', { name: 'Filtri' });
  await f.getByRole('radio', { name: 'Il mio ordine' }).click();
  await f.getByRole('button', { name: 'Chiudi' }).click();
};
test('newest first by default; drag and drop: your own order, kept on every device', async () => {
  const { page } = people.alice;
  // Dynamic filters: themes and sources worked out from the discoveries themselves.
  await page.getByRole('button', { name: 'Filtri' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Tema: Cibo' }).waitFor();
  await shot(page, '05b-filter-sheet');
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Fonte: Note' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: /^Mostra \d+ scopert/ }).click();
  await page.getByRole('button', { name: /Togli il filtro Note/ }).waitFor();
  assert.ok(await page.locator('.cards .item', { hasText: 'Idea segreta' }).count() >= 1, 'notes filter shows notes');
  assert.equal(await page.locator('.cards .item', { hasText: 'Trattoria da Mario' }).count(), 0, 'and not links');
  await page.getByRole('button', { name: 'Filtri' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Fonte: Note' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Tema: Cibo' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: /^Mostra \d+ scopert/ }).click();
  await page.locator('.cards .item', { hasText: 'Trattoria da Mario' }).first().waitFor();
  // Several filters at once: Cibo and Note together keep only notes about food.
  await page.getByRole('button', { name: 'Filtri' }).click();
  assert.equal(await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Tema: Cibo' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Fonte: Note' }).click();
  assert.equal(await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Tema: Cibo' }).getAttribute('aria-pressed'), 'true', 'the sheet stays open and both stay on');
  await shot(page, '05b2-filter-multi');
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: /^Mostra \d+ scopert/ }).click();
  await page.getByRole('button', { name: /Togli il filtro Note/ }).waitFor();
  await page.getByRole('button', { name: /Togli il filtro Cibo/ }).waitFor();
  await page.getByLabel('2 filtri attivi').waitFor();
  assert.equal(await page.locator('.cards .item', { hasText: 'Trattoria da Mario' }).count(), 0, 'a link is not a note');
  await shot(page, '05c-filters');
  await page.getByRole('button', { name: 'Azzera', exact: true }).click();
  await page.locator('.cards .item', { hasText: 'Trattoria da Mario' }).first().waitFor();
  // Your own order: in Raccolte, inside each collection's row.
  await page.getByRole('button', { name: 'Filtri' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('group', { name: 'Mostra per' }).getByRole('button', { name: 'Raccolte' }).click();
  const row = page.locator('.shelf').first();
  const titles = () => row.locator('.item .itemtitle').allInnerTexts();
  // By default the last one saved comes first, and nothing moves by mistake: dragging belongs to «Il mio ordine».
  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const { data: mineRows } = await admin.from('items').select('title, created_at, collections(name)').eq('owner_id', users.find(u => u.email === people.alice.email).id).order('created_at', { ascending: false });
  const rowName = await row.locator('.shelfTitle h3').innerText();
  const newest = mineRows.filter(i => (i.collections?.name || 'Senza raccolta') === rowName).map(i => i.title);
  assert.deepEqual(await titles(), newest, 'newest first by default');
  assert.equal(await page.getByText(/trascinala per cambiarne/).count(), 0);
  await myOrder(page);
  const start = await titles();
  assert.ok(start.length >= 3, 'enough discoveries to reorder');
  await page.getByText(/trascinala per cambiarne/).waitFor();

  // With the mouse: the second card goes first.
  const cards = row.locator('.item');
  await cards.nth(0).scrollIntoViewIfNeeded();
  // Wait until photos have loaded, so the cards do not move while we drag.
  await page.waitForFunction(() => [...document.querySelectorAll('.cards img')].every(i => i.complete));
  await page.waitForTimeout(300);
  // …and the cards have finished sliding in.
  await page.waitForFunction(() => document.getAnimations().every(x => x.playState !== 'running' || x.effect?.getTiming().iterations === Infinity || !(x.timeline instanceof DocumentTimeline)));
  // …and nothing above them is still arriving: the card stands still for half a second.
  for (let k = 0, y = -1; k < 20; k++) { const now = (await cards.nth(1).boundingBox()).y; if (now === y) break; y = now; await page.waitForTimeout(500); }
  const from = await cards.nth(1).locator('.itembody').boundingBox();
  const to = await cards.nth(0).locator('.itembody').boundingBox();
  // What the page sees during the drag, told only if it fails.
  await page.evaluate(() => { const L = window.__drag = []; const t0 = performance.now(); const say = (k, e) => L.push(`${Math.round(performance.now() - t0)} ${k} ${e?.target?.className || e?.target?.nodeName || ''} ${Math.round(e?.clientX || 0)},${Math.round(e?.clientY || 0)}`);
    ['mousedown', 'mouseup', 'click', 'dragstart', 'pointercancel', 'scroll'].forEach(k => window.addEventListener(k, e => say(k, e), true)); window.addEventListener('resize', () => say('resize')); document.addEventListener('visibilitychange', () => say('visibility')); });
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  for (let k = 1; k <= 12; k++) await page.mouse.move(from.x + 20 + (to.x - from.x) * k / 12, from.y + 10);
  await page.mouse.up();
  const moved = [start[1], start[0], ...start.slice(2)];
  await page.waitForFunction(t => document.querySelector('.shelf .item .itemtitle')?.innerText === t, moved[0]).catch(async () => { await shot(page, '05z-drag-failed'); assert.fail(`the drag did not move the card: ${JSON.stringify([start, await titles(), from, await cards.nth(1).boundingBox(), await page.evaluate(() => window.__drag)])}`); });
  assert.deepEqual(await titles(), moved);

  // A tap is still a tap: it opens the discovery, it does not move it.
  // (For 50 ms after a drop the library ignores clicks, so the drop never opens a card; no person taps that fast.)
  await page.waitForTimeout(200);
  await cards.nth(1).locator('.itemtitle').click();
  await page.getByRole('button', { name: 'Modifica' }).waitFor();
  await close(page);

  // Another device (a phone, by touch): same order; long press and drag the first card after the second.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const p2 = await phone.newPage();
  await p2.goto(APP);
  await p2.getByLabel('EMAIL').fill(people.alice.email);
  await p2.getByLabel('PASSWORD').fill(people.alice.password);
  await p2.getByRole('button', { name: 'Entra' }).click();
  // A new device opens on Raccolte, with the same order.
  const row2 = p2.locator('.shelf').first();
  await row2.locator('.item').first().waitFor();
  await myOrder(p2);
  await row2.locator('.item').first().scrollIntoViewIfNeeded();
  assert.deepEqual(await row2.locator('.item .itemtitle').allInnerTexts(), moved, 'the order is saved');
  const a = await row2.locator('.item').nth(0).locator('.itembody').boundingBox();
  const b = await row2.locator('.item').nth(1).locator('.itembody').boundingBox();
  const cdp = await phone.newCDPSession(p2);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', a.x + 20, a.y + 10);
  await p2.waitForTimeout(600); // long press
  // Drop on the middle of the next card (in a sideways row the card's centre decides the place).
  for (let k = 1; k <= 12; k++) await touch('touchMove', a.x + 20 + (b.x - a.x) * k / 12, a.y + 10);
  await touch('touchEnd');
  const swapped = [moved[1], moved[0], ...moved.slice(2)]; // back to the starting order
  await p2.waitForFunction(t => document.querySelector('.shelf .item .itemtitle')?.innerText === t, swapped[0]);
  assert.deepEqual(await row2.locator('.item .itemtitle').allInnerTexts(), swapped);
  await phone.close();

  await page.reload();
  await row.locator('.item').first().waitFor();
  assert.deepEqual(await titles(), swapped, 'back on the first device, the new order is there');
});

test('More of me without anyone yet: add a person right there, by invite link', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await signUp(bob, people.bob);

  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await noWorld(alice);
  // One page: friends, spaces and occasions, each one tap away.
  const door = alice.getByRole('tab', { name: /^I tuoi amici/ });
  await alice.getByRole('tab', { name: /^Occasioni e regali/ }).waitFor();
  await shot(alice, '09-circle-press');
  // Adding a friend lives in Amici.
  await door.click();
  await alice.getByText('Ancora nessun amico').waitFor();
  await alice.getByRole('button', { name: /Aggiungi un amico/ }).click();
  const sheet = alice.getByRole('dialog', { name: 'Aggiungi una persona' });
  // As in a social network: typing a name lists the people it matches.
  await sheet.getByPlaceholder('Cerca per nome o @nomeutente').fill('Bo');
  await sheet.getByRole('button', { name: new RegExp(`^Aggiungi Bob Test \\(@bob\\.${run}`) }).waitFor();
  await shot(alice, '04a-find-people-sheet');
  await sheet.getByPlaceholder('Cerca per nome o @nomeutente').fill('');
  await sheet.getByRole('button', { name: 'Invita con un link' }).click();
  const link = await alice.getByLabel("Link d'invito").inputValue();
  assert.match(link, /#invite=[A-Za-z0-9_-]{40,}/);
  await shot(alice, '04-more-of-me-first-person');
  await noWorld(alice);

  await bob.goto(link);
  await bob.getByText('Alice Test ti invita nel suo Circle').waitFor();
  await shot(bob, '05-invite');
  await bob.getByRole('button', { name: 'Accetta' }).click();
  await toast(bob, 'Ora siete connessi');
  await bob.getByRole('tab', { name: /^I tuoi amici: 1/ }).waitFor();

  // Reusing the link fails.
  await bob.goto(link);
  await bob.getByText('Invito non disponibile').waitFor();
  await bob.getByRole('button', { name: 'Ok' }).click();
});

test('More of me: the person sees exactly the chosen collection', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await alice.getByRole('dialog', { name: 'Aggiungi una persona' }).getByRole('button', { name: 'Chiudi' }).click();
  // Alice's screen updates by realtime sync: Bob is now one of her people.
  // A guided flow, one question at a time.
  await alice.getByRole('button', { name: /Cosa vedono di te/ }).click();
  await alice.getByRole('button', { name: /^Bob Test: Non vede ancora/ }).click();
  await alice.getByRole('heading', { name: 'Cosa può vedere Bob?' }).waitFor();
  await alice.getByRole('checkbox', { name: /Viaggi/ }).click();
  // Two steps: who, then what they see and can do, on the same screen.
  await turnOn(alice, 'Bob può salvarne una copia');
  await turnOn(alice, "Può usarle con l'AI");
  await shot(alice, '06a-more-of-me-step2');
  await alice.getByRole('button', { name: 'Aggiungi Bob' }).click();
  await alice.getByRole('heading', { name: 'Fatto.' }).waitFor();
  await shot(alice, '06-share-saved');

  await bob.goto(APP);
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(bob, 'Alice');
  await noWorld(bob);
  await bob.getByRole('button', { name: 'Salva Kyoto inspiration' }).waitFor();
  // The photo in the shared collection is visible to Bob, through a signed URL.
  await bob.locator('.scItem .scThumb img').first().waitFor();
  assert.ok(await bob.locator('.scItem .scThumb img').first().evaluate(img => (img.complete && img.naturalWidth > 0) || new Promise(r => { img.addEventListener('load', () => r(true)); img.addEventListener('error', () => r(false)); setTimeout(() => r(img.naturalWidth > 0), 8000); })), 'shared photo loads');
  assert.equal(await bob.getByText('Idea segreta').count(), 0, 'private item not visible');
  assert.equal(await bob.getByText('example.org').count(), 0, 'item outside the grant not visible');
  await shot(bob, '07-person');
  await bob.getByRole('button', { name: 'Salva Kyoto inspiration' }).click();
  await toast(bob, 'Salvato nel tuo archivio');

  await openActs(bob);
  await bob.getByRole('button', { name: 'Trasferisci a AI' }).click();
  await shot(bob, '07b-ai-sheet');
  await bob.getByRole('dialog', { name: 'Trasferisci a AI' }).getByRole('button', { name: /ChatGPT/ }).click();
  await toast(bob, 'Apro ChatGPT');
  assert.match(await bob.evaluate(() => window.__opened), /^https:\/\/chatgpt\.com\/\?q=.*Kyoto/);
  const ctxText = await bob.evaluate(() => navigator.clipboard.readText());
  assert.match(ctxText, /MORETHERE — SHARED CONTEXT/);
  assert.match(ctxText, /Kyoto inspiration/);
  assert.doesNotMatch(ctxText, /Idea segreta/);
});

test('revoking access is immediate', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await alice.getByRole('button', { name: 'Torna a Your Circle' }).click();
  await alice.getByRole('tab', { name: /^I tuoi amici/ }).click();
  await alice.getByRole('button', { name: /Cosa vedono di te/ }).click();
  await shot(alice, '06b-more-of-me-list');
  await alice.getByRole('button', { name: /^Bob Test: Vede Viaggi/ }).click();
  await alice.getByRole('button', { name: 'Smetti di condividere con Bob' }).click();
  await toast(alice, 'Tolto dalla tua raccolta');
  await bob.reload();
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(bob, 'Alice');
  await bob.getByText('Alice Test non condivide ancora nulla con te.').waitFor();
  await close(bob);
});

test('More for you arrives in real time', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await close(alice);
  await alice.locator('.item', { hasText: 'example.org' }).getByRole('button', { name: /^More for you/ }).click();
  // One sheet: who, an optional message, send. Only friends and other apps here.
  const sheet = alice.getByRole('dialog', { name: /^Manda «/ });
  await sheet.waitFor();
  assert.equal(await sheet.getByRole('button', { name: 'Aggiungi', exact: true }).count(), 0);
  await shot(alice, '07b-more-for-you-friend');
  await sheet.getByRole('button', { name: 'Bob Test', exact: true }).click();
  assert.equal(await sheet.getByRole('button', { name: 'Bob Test', exact: true }).getAttribute('aria-pressed'), 'true');
  await sheet.getByLabel('Messaggio').fill('Ci andiamo insieme?');
  // Permissions are one tap away, off by default.
  await sheet.getByRole('button', { name: /Permessi: solo da vedere/ }).click();
  await turnOn(alice, 'Bob può salvarne una copia');
  await shot(alice, '08-more-for-you');
  await noWorld(alice);
  await sheet.getByRole('button', { name: 'Manda a Bob' }).click();
  await toast(alice, 'Mandato a Bob');
  await sheet.waitFor({ state: 'detached' });
  // Bob has not reloaded: the badge comes from realtime sync.
  await bob.getByRole('button', { name: /^Notifiche, \d+ nuov/ }).click({ timeout: 10000 });
  await bob.getByRole('heading', { name: 'Da fare' }).waitFor();
  const note = bob.locator('.nRow', { hasText: 'Ci andiamo insieme?' });
  await note.waitFor();
  await shot(bob, '09-notifications');
  // Opened once, the red number goes away, even though the item is still there to do.
  assert.equal(await bob.getByRole('button', { name: /^Notifiche, \d+ nuov/ }).count(), 0);
  await bob.getByRole('button', { name: /^Indietro/ }).click();
  await bob.getByRole('button', { name: 'Notifiche', exact: true }).waitFor();
  await bob.getByRole('button', { name: 'Notifiche', exact: true }).click();
  await note.waitFor();
  await note.getByRole('button', { name: /^(Apri|Rispondi)$/ }).click();
  await bob.locator('.chatCard', { hasText: 'example.org' }).first().click();
  await bob.getByRole('dialog').getByRole('button', { name: '+ Salva nel mio archivio' }).click();
  await toast(bob, 'Salvato nel tuo archivio');
  await bob.goto(APP);
  await bob.locator('.item', { hasText: 'example.org' }).waitFor();
});

test('Chiedi consigli: Bob goes to Florence, Alice answers with her places', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await bob.goto(APP);
  // Chiedi consigli opens its own page: your requests, who asks you, and a new request.
  // By default Consigli knows where Bob is: the phone gives the position, the server the city.
  await ctx.bob.grantPermissions(['geolocation']);
  await ctx.bob.setGeolocation({ latitude: 43.7712, longitude: 11.2539 });
  let asked = '';
  await bob.route('**/api/where**', route => { asked = route.request().url(); route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ place: 'Firenze', area: 'Toscana', country: 'Italia' }) }); });
  await bob.getByRole('button', { name: /^Apri le chat/ }).click();
  await bob.getByRole('heading', { name: 'Chat' }).waitFor();
  // No location box on the Chat page: the place is asked for only when you ask for advice.
  assert.equal(await bob.getByRole('button', { name: 'Sei a Firenze' }).count(), 0);
  // «Dove sei? Dove vai?»: one tap and his friends see the city in their chats.
  // «Sto andando…» opens the sheet on «Sto andando», not on «Sono qui».
  await bob.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  await bob.getByRole('button', { name: 'Dove sei? Dove vai?' }).click();
  const goSheet = bob.getByRole('dialog', { name: 'Dove sei o dove vai' });
  await goSheet.getByRole('heading', { name: 'Dove sei?' }).waitFor();
  await goSheet.getByRole('button', { name: 'Sto andando' }).click();
  await goSheet.getByRole('heading', { name: 'Dove stai andando?' }).waitFor();
  assert.equal(await goSheet.getByRole('button', { name: 'Sto andando' }).getAttribute('aria-pressed'), 'true');
  await shot(bob, '09a00-going-sheet');
  await goSheet.getByRole('button', { name: 'Sono qui' }).click();
  await shot(bob, '09a00-here-sheet');
  await goSheet.getByRole('button', { name: /Usa la mia posizione/ }).click();
  await toast(bob, 'I tuoi amici sanno dove sei');
  await bob.locator('.fmMe', { hasText: 'Sei a Firenze' }).waitFor();
  await shot(bob, '09a00-where');
  assert.equal(await bob.locator('.askComposer').count(), 0, 'no separate request form');
  // «Nuova chat» lists every friend, whether you already talk or not.
  await bob.getByRole('button', { name: 'Nuova chat' }).first().click();
  await bob.getByRole('dialog', { name: 'Nuova chat' }).getByLabel('Cerca un amico').fill('ali');
  await bob.getByRole('button', { name: 'Scrivi a Alice Test' }).click();
  await bob.getByRole('button', { name: 'Allega' }).click();
  await bob.getByRole('dialog', { name: 'Allega' }).waitFor();
  await shot(bob, '09d-plus-sheet');
  await bob.getByRole('dialog', { name: 'Allega' }).getByRole('button', { name: 'Chiedi un consiglio' }).click();
  await bob.getByRole('button', { name: 'Sei a Firenze' }).waitFor();
  await shot(bob, '09a0-here');
  assert.match(asked, /lat=43\.77.*lon=11\.25/);
  // A chip turns the place into a clear question.
  await bob.getByRole('button', { name: /Dove mangiare/ }).click();
  await bob.locator('.askPreview', { hasText: 'Dove mangiare a Firenze' }).waitFor();
  await bob.getByRole('button', { name: /Dove mangiare/ }).click();
  await bob.getByLabel('La tua richiesta').fill('Firenze, a maggio');
  await bob.locator('.askPreview', { hasText: 'Firenze, a maggio' }).waitFor();
  await shot(bob, '09a-ask');
  await bob.getByRole('button', { name: 'Chiedi', exact: true }).click();
  await toast(bob, 'Chiesto a Alice');
  await bob.locator('.askBubble', { hasText: 'Firenze, a maggio' }).waitFor();
  assert.equal(await bob.getByLabel('Scrivi un messaggio').count(), 1, 'back to a normal message after asking');
  await bob.getByRole('button', { name: /^Indietro/ }).click();
  // Back where he was (the map), one tap to the conversations.
  await bob.getByRole('tab', { name: /^Conversazioni/ }).click();
  await bob.locator('.chatRow', { hasText: 'Hai chiesto: Firenze, a maggio' }).waitFor();

  // Alice gets the request live and answers in the chat, with her discoveries.
  await alice.goto(APP);
  await alice.getByPlaceholder('Cerca o incolla un link…').fill('Gelateria dei Neri, Firenze');
  await alice.getByRole('button', { name: 'Salva come nota', exact: true }).click();
  await leaveInIdee(alice);
  await alice.locator('.item', { hasText: 'Gelateria dei Neri' }).waitFor();
  await alice.getByRole('button', { name: /^Notifiche, \d+ nuov/ }).click({ timeout: 10000 });
  const askRow = alice.locator('.nRow', { hasText: 'Firenze, a maggio' });
  await askRow.waitFor();
  await alice.locator('.nRow', { hasText: 'Bob Test è a Firenze' }).first().waitFor();
  await shot(alice, '09b-asked');
  await askRow.getByRole('button', { name: 'Consiglia' }).click();
  await alice.getByText('Bob ti chiede un consiglio').first().waitFor();
  // Smart: her place in Florence is one tap away.
  await alice.locator('.chatSuggest', { hasText: 'I tuoi posti a Firenze' }).waitFor();
  await alice.getByRole('button', { name: 'Allega Gelateria dei Neri, Firenze' }).click();
  // "+" opens her collections: she picks one more from there.
  await alice.getByRole('button', { name: 'Allega' }).click();
  await alice.getByRole('dialog', { name: 'Allega' }).getByRole('button', { name: 'Manda scoperte dalle tue raccolte' }).click();
  await alice.locator('.colRow').first().click();
  await alice.locator('.attachSheet .pickTile[aria-checked="false"]').first().click();
  await shot(alice, '09c0-attach');
  await alice.getByRole('button', { name: /^Allega \d/ }).click();
  const chosen = await alice.locator('.trayT').allTextContents();
  assert.equal(chosen.length, 2);
  await shot(alice, '09c-answer-pick');
  const say = alice.getByLabel('Scrivi un messaggio');
  await say.fill('Da non perdere!');
  await alice.getByRole('button', { name: 'Manda', exact: true }).click();
  await alice.locator('.msg.me .bubble', { hasText: 'Da non perdere!' }).waitFor();
  await alice.locator('.msg.me .chatCard').nth(1).waitFor();
  // A TikTok she found elsewhere becomes a discovery only if she chooses so, from the "+".
  await alice.getByRole('button', { name: 'Allega' }).click();
  await alice.getByRole('dialog', { name: 'Allega' }).getByRole('button', { name: 'Manda scoperte dalle tue raccolte' }).click();
  await alice.getByLabel('Una nuova scoperta da un link').fill('https://www.tiktok.com/@firenzefood/video/7300000000000000000');
  await alice.getByRole('button', { name: 'Aggiungi il link' }).click();
  await toast(alice, 'Salvato nella tua raccolta');
  await alice.getByRole('button', { name: /^Allega 1/ }).click();
  await alice.getByRole('button', { name: 'Manda', exact: true }).click();
  await alice.locator('.msg.me .chatCard').nth(2).waitFor();
  // What she types is a message, never a discovery.
  await say.fill('Al mercato di Sant\'Ambrogio il lampredotto è il migliore');
  await say.press('Enter');
  await alice.locator('.msg.me .bubble', { hasText: 'lampredotto' }).waitFor();
  assert.equal(await alice.locator('.msg.me .chatCard', { hasText: 'lampredotto' }).count(), 0, 'a message is not a discovery');
  await shot(alice, '09c1-chat-alice');
  await noWorld(alice);

  // Bob finds the answers in the chat, live.
  await bob.locator('.chatRow', { hasText: 'Alice Test' }).click();
  for (const x of [...chosen, /tiktok/i]) await bob.locator('.msg.them .chatCard', { hasText: x }).first().waitFor({ timeout: 10000 });
  await bob.locator('.msg.them .bubble', { hasText: 'Da non perdere!' }).waitFor();
  await bob.locator('.msg.them .bubble', { hasText: 'lampredotto' }).waitFor();
  // Bob can just chat back: "Ciao" is a message, in both chats, live.
  await bob.getByLabel('Scrivi un messaggio').fill('Ciao Alice, grazie!');
  await bob.getByLabel('Scrivi un messaggio').press('Enter');
  await bob.locator('.msg.me .bubble', { hasText: 'Ciao Alice, grazie!' }).waitFor();
  await alice.locator('.msg.them .bubble', { hasText: 'Ciao Alice, grazie!' }).waitFor({ timeout: 10000 });
  // A photo from the phone's library: Bob sees it at once, Alice gets it live and opens it full screen.
  await bob.getByRole('button', { name: 'Manda una foto' }).click();
  const photoSheet = bob.getByRole('dialog', { name: 'Manda una foto' });
  await shot(bob, '09d0-photo-sheet');
  const [chooser] = await Promise.all([bob.waitForEvent('filechooser'), photoSheet.getByRole('button', { name: 'Scegli dalla libreria' }).click()]);
  assert.equal(chooser.isMultiple(), true, 'more photos at once from the library');
  await chooser.setFiles(PHOTO);
  await photoSheet.waitFor({ state: 'detached' });
  await bob.getByRole('dialog', { name: 'Manda a Alice' }).getByRole('button', { name: 'Invia' }).click();
  await bob.locator('.msg.me .photoBubble img').waitFor();
  await bob.locator('.msg.me.sending').waitFor({ state: 'detached', timeout: 15000 });
  const gotPhoto = alice.locator('.msg.them .photoBubble img');
  await gotPhoto.waitFor({ timeout: 15000 });
  assert.match(await gotPhoto.getAttribute('src'), /^https?:.*\/chat\//, 'a private, signed link');
  await alice.getByRole('button', { name: 'Foto di Bob' }).click();
  await alice.locator('.photoViewer img').waitFor();
  await shot(alice, '09d1-photo-viewer-sheet');
  await alice.locator('.photoViewer').getByRole('button', { name: 'Chiudi' }).click();
  // "Scatta una foto" opens the camera.
  await bob.getByRole('button', { name: 'Manda una foto' }).click();
  assert.equal(await bob.locator('input[aria-label="Scatta una foto"]').getAttribute('capture'), 'environment');
  await bob.getByRole('dialog', { name: 'Manda una foto' }).getByRole('button', { name: 'Annulla' }).click();
  // A voice note: tap the microphone, speak, send.
  await bob.getByRole('button', { name: 'Registra un messaggio vocale' }).click();
  await bob.locator('.recBar').waitFor();
  await bob.waitForTimeout(1600);
  await shot(bob, '09d2-recording-sheet');
  await bob.getByRole('button', { name: 'Manda il messaggio vocale' }).click();
  await bob.locator('.msg.me .voiceNote').waitFor();
  await bob.locator('.msg.me.sending').waitFor({ state: 'detached', timeout: 15000 });
  await alice.locator('.msg.them .voiceNote:not(.loading)').waitFor({ timeout: 15000 });
  await alice.getByRole('button', { name: /^Ascolta il messaggio vocale/ }).waitFor();
  // It really plays: the received voice note starts and its time runs.
  await alice.getByRole('button', { name: /^Ascolta il messaggio vocale/ }).first().click();
  await alice.waitForFunction(() => { const a = document.querySelector('.msg.them audio.vnAudio'); return a && (a.currentTime > 0.2 || a.ended); }, null, { timeout: 10000 });
  assert.equal(await alice.locator('.msg.them .vnTime', { hasText: 'Non si apre' }).count(), 0);
  await shot(alice, '09d3-voice-sheet');
  // When the phone's player refuses the file (iPhone), the audio engine plays it instead.
  await alice.getByRole('button', { name: 'Pausa' }).click().catch(() => {});
  await alice.evaluate(() => { HTMLMediaElement.prototype.play = function () { return Promise.reject(Object.assign(new Error('no'), { name: 'NotSupportedError' })); }; });
  await alice.getByRole('button', { name: /^Ascolta il messaggio vocale/ }).first().click();
  await alice.locator('.msg.them .voiceNote.playing').waitFor({ timeout: 10000 });
  assert.equal(await alice.locator('.msg.them .vnTime', { hasText: 'Non si apre' }).count(), 0);
  await alice.getByRole('button', { name: 'Pausa' }).click();
  // The bin throws a recording away.
  await bob.getByRole('button', { name: 'Registra un messaggio vocale' }).click();
  await bob.locator('.recBar').waitFor();
  await bob.getByRole('button', { name: 'Annulla il messaggio vocale' }).click();
  await bob.locator('.recBar').waitFor({ state: 'detached' });
  assert.equal(await bob.locator('.msg.me .voiceNote').count(), 1, 'a cancelled recording is not sent');
  await shot(bob, '09d-answers');
  await bob.locator('.chatCard', { hasText: chosen[0] }).click();
  await bob.getByRole('dialog').getByRole('button', { name: '+ Salva nel mio archivio' }).click();
  await toast(bob, 'Salvato nel tuo archivio');
  await bob.getByRole('dialog').getByRole('button', { name: 'Chiudi' }).click();
  // "Visto": the answers leave the news.
  const seen = bob.getByRole('button', { name: /^(Visto|Visti tutti)/ });
  if (await seen.count()) { await seen.click(); await seen.waitFor({ state: 'detached' }); }
  // Answers live in the chat, not mixed into the memories opened to you.
  await bob.goto(APP);
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  assert.equal(await bob.getByText('Le tue richieste').count(), 0, 'Circle stays simple: requests live in Consigli');
  await bob.getByRole('button', { name: /^Apri le chat/ }).click();
  await bob.locator('.chatRow', { hasText: 'Alice Test' }).getByText(/Tu: 🎤 Messaggio vocale/).waitFor();
  assert.equal(await bob.locator('.chatRow.unread').count(), 0, 'read chats are not bold');
  assert.equal(await bob.getByText(/nuov[oi] consigl[io] per te/).count(), 0, 'seen answers are no longer news');
  // Without a connection a message says so, and goes once it is back.
  await ctx.alice.setOffline(true);
  await alice.getByLabel('Scrivi un messaggio').fill('Ci vediamo alle otto');
  await alice.getByLabel('Scrivi un messaggio').press('Enter');
  await alice.locator('.msg.failed .bubble', { hasText: 'Ci vediamo alle otto' }).waitFor({ timeout: 15000 });
  await shot(alice, '09c2-chat-failed');
  await ctx.alice.setOffline(false);
  await alice.getByRole('button', { name: 'Riprova' }).click();
  await alice.locator('.msg.me:not(.failed):not(.sending) .bubble', { hasText: 'Ci vediamo alle otto' }).waitFor({ timeout: 15000 });
  // @ in chat, like a tag: «@Firuz Mil» finds the real place; the message carries a card that opens the maps.
  await alice.route('**/api/places**', r => r.fulfill({ json: { places: [{ name: 'Firuz', address: 'Via Roma 1, Milano', kind: 'Ristorante' }] } }));
  const typing = alice.getByLabel('Scrivi un messaggio');
  await typing.fill('Prova @Firuz Mil');
  const firuz = alice.getByRole('option', { name: 'Firuz, Via Roma 1, Milano' });
  await firuz.waitFor();
  await shot(alice, '09c2b-mention');
  await firuz.click();
  assert.equal(await typing.inputValue(), 'Prova 📍Firuz ');
  await typing.press('Enter');
  const card = alice.locator('.msg.me .placeChip', { hasText: 'Firuz' });
  await card.waitFor({ timeout: 15000 });
  assert.match(await card.getAttribute('href'), /google\.com\/maps\/search\/\?api=1&query=Firuz%2C%20Via%20Roma%201%2C%20Milano/);
  await bob.locator('.placeChip', { hasText: 'Firuz' }).waitFor({ timeout: 15000 }).catch(() => {});
  await shot(alice, '09c2c-place-card');

  await alice.getByRole('button', { name: /^Apri le chat/ }).click();
  await alice.locator('.chatBlock .chatRow').first().waitFor();
  // Da fare: from the conversations, the appointment she wrote to Bob.
  const todo = alice.getByRole('region', { name: 'Da fare' });
  // «alle otto» is the next eight o'clock: tonight at 20:00, or tomorrow at 8:00 when the test runs after 20:00.
  await todo.getByRole('button', { name: /^(Oggi|Domani) alle (20:00|0?8:00) con Bob/ }).waitFor();
  await shot(alice, '09c3-chat-list');
  if (SHOTS) { const vp = alice.viewportSize(); await alice.setViewportSize({ width: 1280, height: 860 }); await alice.waitForTimeout(300); await alice.screenshot({ path: `${SHOTS}/09c4-chat-list-desktop.png` }).catch(() => {}); await alice.setViewportSize(vp); }
  // Chat has three tabs like Circle: Amici, Gruppi, Mappa. On the map Bob's portrait sits on Florence.
  await alice.route('**/api/place**', r => r.fulfill({ json: /kyoto/i.test(r.request().url()) ? { lat: 35.01, lon: 135.77 } : /milano/i.test(r.request().url()) ? { lat: 45.46, lon: 9.19 } : { lat: 43.77, lon: 11.25 } }));
  await alice.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  const map = alice.getByRole('region', { name: 'La vostra mappa' });
  await map.getByRole('button', { name: 'Bob è a Firenze', exact: true }).waitFor();
  // Alice says where she's going, right from the map: «Dove sei? Dove vai?» → «Sto andando».
  await map.getByRole('button', { name: 'Dove sei? Dove vai?' }).click();
  const ws = alice.getByRole('dialog', { name: 'Dove sei o dove vai' });
  await ws.getByRole('button', { name: 'Sto andando' }).click();
  await ws.getByLabel('Città').fill('Kyoto');
  await ws.getByLabel(/Da dove parti/).fill('Milano');
  await ws.getByRole('button', { name: 'Fallo sapere agli amici' }).click();
  await map.locator('.fmMe', { hasText: 'Stai andando a Kyoto' }).waitFor();
  // Her own saved places in Kyoto: a ring on her portrait, and a story when she taps it.
  let suggestUrl = '';
  await alice.route('**/api/suggest**', r => { suggestUrl = r.request().url(); r.fulfill({ json: { places: [{ name: 'Kyoto Tower', kind: 'view', label: 'Panorama', address: 'Shimogyo', lat: 34.97, lon: 135.77 }, { name: 'Kaikado Café', kind: 'cafe', label: 'Caffè', address: '', lat: 35, lon: 135.76 }] } }); });
  await map.locator('.fmPin.me.hasStory').waitFor();
  await alice.waitForTimeout(2300);
  await map.locator('.fmPin.me.hasStory').click();
  const st = alice.getByRole('dialog', { name: 'I tuoi posti a Kyoto' });
  await st.getByRole('heading', { name: 'Tramonto a Kyoto' }).waitFor();
  await shot(alice, '09c5a-map-story');
  // Places people she knows saved come first: with her own places in Kyoto, nothing is asked to the internet.
  await alice.waitForTimeout(800);
  assert.equal(suggestUrl, '', 'no places from the internet when people you know saved some');
  assert.equal(await st.getByText(/^Scelto per te/).count(), 0);
  await st.getByRole('button', { name: 'Chiudi' }).click();
  await st.waitFor({ state: 'detached' });
  await alice.waitForTimeout(2300);
  await map.locator('.fmTrip .fmPlane').waitFor({ state: 'attached' });
  await shot(alice, '09c5-map');
  await map.getByRole('button', { name: 'Bob è a Firenze', exact: true }).click();
  // A friend's portrait: the places you saved in their city first, to recommend in one tap; nothing from the internet.
  const bs = alice.getByRole('dialog', { name: 'I posti di Bob a Firenze' });
  // Bob already saved the gelateria Alice sent him: it is his place there now, shown once.
  await bs.getByRole('heading', { name: 'Gelateria dei Neri, Firenze' }).waitFor();
  assert.equal(await bs.getByText(/^Per Bob · /).count(), 0, 'nothing from the internet');
  assert.equal(suggestUrl, '', 'no places from the internet when you know some there');
  await shot(alice, '09c5b0-friend-for-them');
  await bs.getByRole('button', { name: 'Chiudi' }).click();
  await bs.waitFor({ state: 'detached' });
  await alice.waitForTimeout(1000);
  await shot(alice, '09c5b-map-focus');
  await map.getByRole('button', { name: 'Avvicina' }).click();
  await alice.waitForTimeout(600);
  // Back to the whole world with one tap. Stop sharing: from the same sheet.
  await map.getByRole('button', { name: 'Tutto il mondo' }).click();
  await map.locator('.fmMe').click();
  await ws.getByRole('button', { name: 'Non mostrare più dove sono' }).click();
  await map.getByRole('button', { name: 'Dove sei? Dove vai?' }).waitFor();
  await map.getByRole('button', { name: 'Consiglia un posto a Bob' }).click();
  await alice.locator('.friendWhere', { hasText: 'Bob è a Firenze' }).waitFor();
  await alice.keyboard.press('Escape');
  await alice.getByRole('button', { name: /^Apri le chat/ }).click();
  await alice.getByRole('tab', { name: /^Conversazioni/ }).click();
  await alice.locator('.chatBlock .chatRow').first().waitFor();
  await alice.locator('.chatRow', { hasText: 'Bob' }).click();
  // Bob is in Florence: the chat says so, and offers to suggest a place there.
  const where = alice.locator('.friendWhere', { hasText: 'Bob è a Firenze' });
  await where.waitFor();
  await shot(alice, '09c6-friend-where');
  await where.getByRole('button', { name: 'Consiglia un posto' }).click();
  const advise = alice.getByRole('dialog', { name: 'Manda le tue scoperte' });
  await advise.waitFor();
  assert.equal(await advise.getByLabel('Cerca nelle tue scoperte').inputValue(), 'Firenze');
  await advise.getByRole('button', { name: 'Chiudi' }).click();
  // ⋯ in the chat header: profile, report, block, remove — like any social app.
  await alice.getByRole('button', { name: /^Altre azioni per Bob/ }).click();
  const menu = alice.getByRole('dialog', { name: /^Azioni per Bob/ });
  for (const n of ['Vedi il profilo', 'Segnala', 'Blocca', 'Rimuovi dal Circle']) await menu.getByRole('button', { name: n, exact: true }).waitFor();
  await shot(alice, '09c5-person-menu');
  await menu.getByRole('button', { name: 'Annulla' }).click();
  await menu.waitFor({ state: 'detached' });
  // The name at the top of a chat opens that person's profile.
  await alice.getByRole('button', { name: /^Apri il profilo di Bob/ }).click();
  await alice.locator('.personHero.heroBand').waitFor();
  await alice.getByRole('button', { name: /^Indietro/ }).click();
  await alice.getByRole('button', { name: /^Apri il profilo di Bob/ }).waitFor();
  await close(bob);
});

test('More of us: as many shared spaces as you like, started from a person', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await alice.goto(APP);
  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(alice, 'Bob');
  await alice.getByRole('button', { name: /More of us/ }).click();
  // Bob is already chosen: only the name is missing.
  await alice.getByRole('button', { name: 'Chi inviti: Bob Test. Modifica' }).waitFor();
  assert.equal(await alice.getByRole('button', { name: 'Crea e invita Bob' }).isDisabled(), true);
  await noWorld(alice);
  await alice.getByLabel('Nome dello spazio').fill('Japan 2027');
  await alice.getByRole('button', { name: 'Crea e invita Bob' }).click();
  await toast(alice, 'Lo spazio è pronto');
  await alice.getByRole('heading', { name: 'Japan 2027' }).waitFor();
  await alice.getByText('Lo spazio è ancora vuoto').waitFor();
  await shot(alice, '10b-space-empty');
  await alice.getByRole('button', { name: 'Aggiungi', exact: true }).click();
  const addSheet = alice.getByRole('dialog', { name: 'Aggiungi allo spazio' });
  await addSheet.getByRole('button', { name: 'Aggiungi Kyoto inspiration' }).click();
  await toast(alice, 'Aggiunto al vostro spazio');
  await addSheet.getByRole('button', { name: 'Già aggiunto: Kyoto inspiration' }).waitFor();
  await shot(alice, '10c-space-add-sheet');
  await addSheet.getByRole('button', { name: 'Fatto' }).click();
  await alice.locator('.item', { hasText: 'Kyoto inspiration' }).waitFor();
  // A cover photo of their choice.
  await alice.getByTestId('cover-input').setInputFiles(EXIF_PHOTO);
  await toast(alice, 'Copertina aggiornata');
  await alice.locator('.spaceHero .heroMosaic.n1 img').waitFor();
  assert.ok(await alice.locator('.spaceHero .heroMosaic img').evaluate(img => (img.complete && img.naturalWidth > 0) || new Promise(r => { img.addEventListener('load', () => r(true)); img.addEventListener('error', () => r(false)); setTimeout(() => r(img.naturalWidth > 0), 8000); })), 'cover loads');
  await alice.getByRole('button', { name: 'Cambia copertina' }).waitFor();
  await shot(alice, '10e-space-cover');
  await noWorld(alice);
  // Back goes where you came from, and says so: the space → Bob (the creation step is not
  // a place to go back to) → Amici → Circle; then the tab bar goes home.
  const backArrow = alice.getByRole('button', { name: /^Indietro/ });
  await alice.getByRole('button', { name: 'Indietro · Bob' }).click();
  await alice.getByRole('heading', { name: 'Bob Test', exact: true }).waitFor();
  // Friends live inside the Circle page now: back goes straight there, on «Amici».
  assert.equal(await backArrow.getAttribute('aria-label'), 'Indietro · Circle');
  await backArrow.click();
  await alice.getByLabel('Cerca tra i tuoi amici').waitFor();
  await alice.getByRole('tab', { name: /^I tuoi amici/, selected: true }).waitFor();
  assert.equal(await backArrow.count(), 0, 'Circle is a section: no back arrow');
  await alice.getByRole('button', { name: 'Le mie scoperte' }).click();
  await alice.getByLabel('Cerca o incolla un link').waitFor();

  // A second space with the same person.
  await alice.goto(APP);
  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(alice, 'Bob');
  await alice.getByRole('button', { name: /More of us/ }).click();
  // A space for work: chosen when it's created, then the list splits by kind.
  await alice.getByRole('radio', { name: /^Lavoro/ }).click();
  await alice.getByRole('radio', { name: /^Lavoro/, checked: true }).waitFor();
  await alice.getByLabel('Nome dello spazio').fill('Ristoranti a Milano');
  await alice.getByRole('button', { name: 'Crea e invita Bob' }).click();
  await toast(alice, 'Lo spazio è pronto');
  await alice.getByRole('heading', { name: 'Ristoranti a Milano' }).waitFor();
  await alice.locator('.heroKind', { hasText: 'Lavoro' }).waitFor();
  // A work space has a cronoprogramma: activities with dates, who does them, done or late.
  await alice.getByRole('tab', { name: 'Tempi: cronoprogramma' }).click();
  await alice.getByText('Metti in fila il lavoro').waitFor();
  const addTask = async (title, from, to) => {
    await alice.getByRole('button', { name: 'Attività', exact: true }).click();
    const sh = alice.getByRole('dialog', { name: 'Nuova attività' });
    await sh.getByLabel("Cosa c'è da fare").fill(title);
    await sh.getByLabel('Dal', { exact: true }).fill(from);
    await sh.getByLabel('Al', { exact: true }).fill(to);
    await sh.getByRole('button', { name: 'Aggiungi' }).click();
    await toast(alice, 'Attività aggiunta');
  };
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  await addTask('Sopralluogo', day(-10), day(-4));
  await addTask('Consegna tavole', day(-2), day(12));
  await alice.locator('.gRow.late', { hasText: 'Sopralluogo' }).waitFor();
  await alice.getByText(/1 in ritardo/).waitFor();
  // drag a bar two days later with the mouse
  const bar = alice.locator('.gRow', { hasText: 'Consegna tavole' }).locator('.gBar');
  await bar.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' })); // above the toasts
  await alice.locator('.gToToday').click();
  await alice.waitForTimeout(1200);
  const bb = await bar.boundingBox();
  const cb = await alice.locator('.gChart').boundingBox();
  const x0 = Math.max(bb.x, cb.x + 112) + 16, y0 = bb.y + bb.height / 2; // clear of the sticky names
  await alice.mouse.move(x0, y0);
  await alice.mouse.down();
  await alice.mouse.move(x0 + 22, y0, { steps: 6 });
  await alice.mouse.move(x0 + 44, y0, { steps: 6 });
  await alice.locator('.gTip').waitFor();
  await alice.mouse.up();
  await toast(alice, 'Attività aggiornata');
  await alice.locator('.gRow', { hasText: 'Sopralluogo' }).locator('.gName').click();
  const ed = alice.getByRole('dialog', { name: 'Modifica attività' });
  await ed.getByRole('button', { name: 'Fatta' }).click();
  await ed.getByRole('button', { name: 'Salva' }).click();
  await toast(alice, 'Attività aggiornata');
  await alice.locator('.gRow.done', { hasText: 'Sopralluogo' }).waitFor();
  await alice.getByText('1 di 2 fatte').waitFor();
  await shot(alice, '09c6b-gantt');
  // Work Piano: deadlines in agenda, Decisioni, one budget for the project
  await alice.getByRole('tab', { name: 'Piano' }).click();
  await alice.locator('.agendaList .isTask', { hasText: 'Consegna tavole' }).waitFor();
  if (await alice.getByRole('textbox', { name: 'Il tuo budget in euro' }).count()) throw new Error('per-person budget shown in a work space');
  await alice.getByRole('textbox', { name: 'Cosa c’è da decidere?' }).fill('Fornitore delle sedie');
  await alice.getByRole('button', { name: 'Aggiungi da decidere' }).click();
  await toast(alice, 'Da decidere');
  await alice.locator('.decRow.open', { hasText: 'Fornitore delle sedie' }).click();
  const dec = alice.getByRole('dialog', { name: 'Decisione' });
  await dec.getByLabel('Cosa avete deciso').fill('Prendiamo Kartell');
  await dec.getByRole('button', { name: 'Segna come decisa' }).click();
  await toast(alice, 'Decisione registrata');
  await alice.locator('.decRow.done', { hasText: 'Prendiamo Kartell' }).waitFor();
  await alice.getByRole('textbox', { name: 'Budget del progetto in euro' }).fill('5000');
  await alice.locator('.pbSet').getByRole('button', { name: 'Salva' }).click();
  await toast(alice, 'Budget del progetto salvato');
  await alice.getByRole('button', { name: 'Cambia il budget del progetto' }).waitFor();
  await alice.locator('.decis').scrollIntoViewIfNeeded();
  await shot(alice, '09c6c-work-plan');

  // The invitations and all the spaces are in Circle.
  await bob.getByRole('button', { name: 'Apri Your Circle, 2 inviti' }).click({ timeout: 10000 });
  await bob.getByRole('tab', { name: /^I tuoi spazi/ }).click();
  await shot(bob, '09c-spaces-page');
  await bob.locator('.person', { hasText: 'Japan 2027' }).getByRole('button', { name: 'Entra' }).click();
  await toast(bob, 'Ecco il vostro spazio');
  // Bob sees the cover Alice chose, on the space card.
  await bob.locator('.spaceCard', { hasText: 'Japan 2027' }).locator('img').waitFor({ timeout: 10000 });
  await bob.locator('.person', { hasText: 'Ristoranti a Milano' }).getByRole('button', { name: 'Entra' }).click();
  await toast(bob, 'Ecco il vostro spazio');
  // Leisure and work, split in the list.
  // Filtri, like Scoperte: one sheet, a pill on the bar while it's on.
  await bob.getByRole('button', { name: 'Filtri degli spazi' }).click();
  const sf = bob.getByRole('dialog', { name: 'Filtri degli spazi' });
  await sf.getByRole('button', { name: 'Lavoro', exact: true }).click();
  await shot(bob, '09c1-spaces-filters');
  await sf.getByRole('button', { name: /^Mostra 1 spazio/ }).click();
  await bob.locator('.spaceCard', { hasText: 'Ristoranti a Milano' }).locator('.stKind[aria-label="Lavoro"]').waitFor();
  assert.equal(await bob.locator('.spaceCard', { hasText: 'Japan 2027' }).count(), 0);
  await shot(bob, '09c2-spaces-work');
  await bob.getByRole('button', { name: 'Togli il filtro Lavoro' }).click();
  await bob.locator('.spaceCard', { hasText: 'Japan 2027' }).waitFor();
  // «Spazi», in the menu, only makes a new one: a single page, no list and no steps.
  await bob.getByRole('button', { name: 'Crea uno spazio condiviso' }).click();
  await bob.getByRole('heading', { name: 'Nuovo spazio' }).waitFor();
  assert.equal(await bob.locator('.spaceCard').count(), 0);
  assert.equal(await bob.getByRole('button', { name: 'Crea lo spazio' }).isDisabled(), true);
  await bob.getByRole('radio', { name: 'Lavoro' }).click();
  await bob.getByLabel('Nome dello spazio').fill('Prova da solo');
  // The friends stay out of the page: one line opens the list, and what you tick comes back to it.
  await bob.getByRole('button', { name: 'Chi inviti?' }).click();
  const who = bob.getByRole('dialog', { name: 'Chi inviti?' });
  // The search is there with few friends too.
  await who.getByLabel('Cerca un amico').fill('zzz');
  await who.getByText('Nessun amico con questo nome.').waitFor();
  await who.getByLabel('Cerca un amico').fill('ali');
  await who.getByRole('checkbox', { name: /^Alice/ }).click();
  await who.getByRole('button', { name: 'Fatto · 1' }).click();
  await bob.getByRole('button', { name: 'Crea e invita Alice' }).waitFor();
  await bob.getByRole('button', { name: /^Chi inviti: Alice/ }).click();
  await who.getByRole('checkbox', { name: /^Alice/, checked: true }).click();
  await who.getByRole('button', { name: 'Fatto', exact: true }).click();
  await shot(bob, '09c3-new-space');
  await bob.getByRole('button', { name: 'Crea lo spazio' }).click();
  await bob.getByRole('heading', { name: 'Prova da solo' }).waitFor();
  await bob.locator('.heroKind', { hasText: 'Lavoro' }).waitFor();
  // Back leads to all the spaces, in Circle.
  await bob.getByRole('button', { name: 'Indietro · Circle' }).click();
  await bob.locator('.spaceCard', { hasText: 'Prova da solo' }).waitFor();
  await admin.from('worlds').delete().eq('name', 'Prova da solo');
  await bob.locator('.stGrid').first().waitFor();
  await bob.getByRole('button', { name: /Japan 2027/ }).click();
  await bob.locator('.item', { hasText: 'Aggiunto da Alice' }).waitFor();
  await bob.getByRole('button', { name: 'Aggiungi', exact: true }).click();
  await bob.getByRole('dialog', { name: 'Aggiungi allo spazio' }).getByRole('button', { name: 'Aggiungi example.org' }).click();
  await toast(bob, 'Aggiunto al vostro spazio');
  await bob.getByRole('button', { name: 'Fatto' }).click();

  // Alice's page for Bob lists both spaces.
  await alice.goto(APP);
  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await alice.getByRole('tab', { name: 'I tuoi spazi: 2' }).click();
  await alice.locator('.spaceCard img').first().waitFor({ timeout: 10000 });
  await alice.locator('.spaceCard', { hasText: 'Japan 2027' }).waitFor();
  await shot(alice, '09e-spaces-list');
  // Scrolled down, the sticky switch keeps a clean white band: nothing shows through around it.
  const vp0 = alice.viewportSize(); await alice.setViewportSize({ width: vp0.width, height: 560 });
  await alice.locator('.app>main').evaluate(m => m.scrollTo(0, 260));
  await alice.waitForTimeout(250);
  await shot(alice, '09f-circle-scrolled-sheet');
  await alice.locator('.app>main').evaluate(m => m.scrollTo(0, 0));
  await alice.setViewportSize(vp0);
  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(alice, 'Bob');
  await alice.getByRole('button', { name: /Japan 2027/ }).waitFor();
  await alice.getByRole('button', { name: /Ristoranti a Milano/ }).waitFor();
  await shot(alice, '10a-person-spaces');
  await alice.getByRole('button', { name: /Japan 2027/ }).click();
  // Alice sees Bob's contribution.
  await alice.locator('.item', { hasText: 'Aggiunto da Bob' }).waitFor({ timeout: 10000 });
  await shot(alice, '10-space');
  // Filter by who added it, then order by date.
  await alice.getByRole('button', { name: 'Filtri' }).click();
  await alice.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: /^Da Bob/ }).click();
  await alice.locator('.item', { hasText: 'example.org' }).waitFor();
  assert.equal(await alice.locator('.item', { hasText: 'Kyoto inspiration' }).count(), 0, 'filtered out');
  await alice.getByRole('button', { name: /Togli il filtro Da Bob/ }).click();
  await alice.getByRole('button', { name: 'Filtri' }).click();
  await alice.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Per data', exact: true }).click();
  await alice.locator('.spacePage .monthLabel').first().waitFor();
  assert.equal(await alice.locator('.spacePage .item:not(.addItem)').count(), 2, 'both back');
  await shot(alice, '10f-space-by-date');
  await alice.getByRole('button', { name: 'Filtri' }).click();
  await alice.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Recenti', exact: true }).click();
  // Tapping a discovery opens it.
  await alice.locator('.item', { hasText: 'Aggiunto da Bob' }).locator('.itemtitle').click();
  await alice.getByRole('dialog').getByText('Aggiunto da Bob').waitFor();
  await alice.getByRole('dialog').getByRole('button', { name: 'Chiudi' }).click();

  // AI export respects Bob's consent.
  await openActs(alice);
  await alice.getByRole('button', { name: 'Trasferisci a AI' }).click();
  await alice.getByRole('dialog', { name: 'Trasferisci a AI' }).getByRole('button', { name: /Claude/ }).click();
  await toast(alice, 'Apro Claude');
  assert.match(await alice.evaluate(() => window.__opened), /^https:\/\/claude\.ai\/new\?q=/);
  let text = await alice.evaluate(() => navigator.clipboard.readText());
  assert.match(text, /Kyoto inspiration/);
  assert.doesNotMatch(text, /From: Bob/);
  await bob.getByRole('button', { name: /^Persone dello spazio/ }).click();
  await bob.locator('.toggle', { hasText: 'I miei contributi con AI' }).click();
  await alice.getByRole('button', { name: /^Persone dello spazio/ }).click();
  await alice.getByText('Partecipa · AI consentita').waitFor({ timeout: 10000 });
  await shot(alice, '10d-space-people');
  await alice.getByRole('dialog', { name: 'Persone dello spazio' }).getByRole('button', { name: 'Chiudi' }).click();
  await openActs(alice);
  await alice.getByRole('button', { name: 'Trasferisci a AI' }).click();
  await alice.getByRole('dialog', { name: 'Trasferisci a AI' }).getByRole('button', { name: /Claude/ }).click();
  await alice.waitForTimeout(300);
  text = await alice.evaluate(() => navigator.clipboard.readText());
  assert.match(text, /From: Bob/);
});

test('Spazi: a group chat with photos, and a plan with dates, budget and expenses', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await alice.goto(APP);
  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await alice.getByRole('tab', { name: /^I tuoi spazi/ }).click();
  await alice.locator('.spaceCard', { hasText: 'Japan 2027' }).click();
  await alice.getByRole('tab', { name: /^Chat del gruppo/ }).click();
  await alice.getByLabel('Scrivi al gruppo').fill('Partiamo a maggio?');
  await alice.getByLabel('Scrivi al gruppo').press('Enter');
  await alice.locator('.msg.me .bubble', { hasText: 'Partiamo a maggio?' }).waitFor();
  // Bob finds the group in Chat, with what Alice wrote, and answers.
  await bob.goto(APP);
  await bob.getByRole('button', { name: /^Apri le chat/ }).click();
  await bob.getByRole('tab', { name: /^Gruppi/ }).click();
  const group = bob.locator('.groupRow', { hasText: 'Japan 2027' });
  await group.getByText(/Alice.*: Partiamo a maggio\?/).waitFor({ timeout: 10000 });
  await shot(bob, '14a-chat-groups');
  await group.click();
  await bob.locator('.msg.them .gName', { hasText: 'Alice' }).waitFor();
  await bob.getByLabel('Scrivi al gruppo').fill('Sì! Io sono libero');
  await bob.getByLabel('Scrivi al gruppo').press('Enter');
  await alice.locator('.msg.them .bubble', { hasText: 'Sì! Io sono libero' }).waitFor({ timeout: 10000 });
  // A photo to the whole group.
  await bob.getByRole('button', { name: 'Manda una foto' }).click();
  const [chooser] = await Promise.all([bob.waitForEvent('filechooser'), bob.getByRole('dialog', { name: 'Manda una foto' }).getByRole('button', { name: 'Scegli dalla libreria' }).click()]);
  await chooser.setFiles(PHOTO); await bob.getByRole('dialog', { name: 'Manda al gruppo' }).getByRole('button', { name: 'Invia' }).click();
  await alice.locator('.msg.them .photoBubble img').waitFor({ timeout: 15000 });
  await shot(alice, '14b-group-chat');
  await alice.locator('.app>main').evaluate(m => m.scrollTo(0, m.scrollHeight));
  await alice.waitForTimeout(250);
  await shot(alice, '14b2-group-chat-bottom-sheet');

  // The plan: both mark the same three days next month, the best dates appear, Alice fixes them.
  await alice.getByRole('tab', { name: 'Piano' }).click();
  await bob.getByRole('tab', { name: 'Piano' }).click();
  // A free name, no fixed categories; a trip is «Più giorni».
  await alice.getByLabel('Nome del piano').fill('Weekend a Kyoto');
  await alice.getByLabel('Nome del piano').press('Enter');
  await toast(alice, 'Nome del piano salvato');
  await bob.getByLabel('Nome del piano').and(bob.locator('[value="Weekend a Kyoto"]')).waitFor({ timeout: 10000 });
  await alice.getByRole('radio', { name: 'Più giorni' }).click();
  await toast(alice, 'Più giorni');
  // The calendar is the centre: tap a day, say you're in.
  for (const page of [alice, bob]) {
    await page.getByRole('button', { name: 'Mese successivo' }).click();
    for (const k of [9, 10, 11]) {
      await page.locator('.calDay:not([disabled])').nth(k).click();
      const sheet = page.locator('.dayHub'); await sheet.waitFor();
      await sheet.getByRole('radio', { name: 'Ci sono' }).click();
      await sheet.getByRole('radio', { name: 'Ci sono', checked: true }).waitFor();
      if (page === alice && k === 9) await shot(alice, '14b3-plan-day-sheet');
      await sheet.getByRole('button', { name: 'Chiudi' }).click(); await sheet.waitFor({ state: 'detached' });
    }
    await page.locator('.calDay.yes').nth(2).waitFor();
  }
  const best = alice.locator('.bestChip', { hasText: 'Tutti liberi' }).first();
  await best.waitFor({ timeout: 10000 });
  await shot(alice, '14c-plan-dates');
  await best.click();
  await toast(alice, 'Date fissate');
  await alice.locator('#plan-when', { hasText: '3 giorni' }).waitFor();
  await alice.locator('.whoList li', { hasText: 'Bob' }).locator('.whoState', { hasText: 'C’è' }).first().waitFor({ timeout: 10000 });
  // Budget: everyone writes their own amount; the lowest works for all.
  await alice.getByLabel('Il tuo budget in euro').fill('600');
  await alice.getByLabel('Il tuo budget in euro').press('Enter');
  await toast(alice, 'Budget salvato');
  await bob.getByLabel('Il tuo budget in euro').fill('300');
  await bob.getByLabel('Il tuo budget in euro').press('Enter');
  await toast(bob, 'Budget salvato');
  await alice.locator('.bsFig', { hasText: /300\s€/ }).waitFor({ timeout: 10000 });
  await alice.locator('.bsList li', { hasText: 'Bob' }).locator('.bsVal', { hasText: /300\s€/ }).waitFor();
  // Shared expenses, split equally: Alice paid 300, Bob 100 → Bob gives Alice 100.
  await alice.locator('.spese summary').click();
  await alice.getByLabel('Cosa avete pagato').fill('Volo');
  await alice.getByLabel('Importo in euro').fill('300');
  await alice.getByRole('button', { name: 'Aggiungi spesa' }).click();
  await toast(alice, 'Spesa aggiunta');
  await bob.locator('.spese[open]').waitFor({ timeout: 10000 });
  await bob.getByLabel('Cosa avete pagato').fill('Hotel');
  await bob.getByLabel('Importo in euro').fill('100');
  await bob.getByRole('button', { name: 'Aggiungi spesa' }).click();
  await toast(bob, 'Spesa aggiunta');
  await bob.locator('.stRow', { hasText: /Tu dai 100\s€ a Alice/ }).waitFor({ timeout: 10000 });
  await alice.locator('.stRow', { hasText: /Bob dà 100\s€ a te/ }).waitFor({ timeout: 10000 });
  await alice.locator('.spese summary', { hasText: /400\s€ · 200\s€ a testa/ }).waitFor();
  await shot(alice, '14d-plan-budget');
  // The chat shows the plan at a glance.
  await bob.getByRole('tab', { name: /^Chat del gruppo/ }).click();
  await bob.locator('.planStrip', { hasText: /200\s€ di 300\s€ a testa/ }).waitFor({ timeout: 10000 });
  // Any plan: a dinner on one day, at a time and a place, set from the day itself.
  await alice.getByRole('tab', { name: 'Piano' }).click();
  await bob.getByRole('tab', { name: 'Piano' }).click();
  await alice.getByLabel('Nome del piano').fill('Cena di venerdì');
  await alice.getByLabel('Nome del piano').press('Enter');
  await toast(alice, 'Nome del piano salvato');
  await alice.getByRole('radio', { name: 'Un giorno' }).click();
  await toast(alice, 'Un giorno');
  await alice.locator('.calDay.trip').first().click();
  const day = alice.locator('.dayHub'); await day.waitFor();
  await day.locator('input[type=time]').first().fill('20:30');
  await day.getByLabel('Dove').fill('Trattoria da Gigi');
  await day.getByRole('button', { name: 'Salva', exact: true }).click();
  await toast(alice, 'Data fissata');
  await alice.locator('#plan-when', { hasText: 'alle 20:30' }).waitFor();
  await alice.locator('.chTop small', { hasText: 'Trattoria da Gigi' }).waitFor();
  await day.getByRole('button', { name: 'Aggiungi una data da ricordare' }).click();
  await day.getByLabel('Cosa ricordare').fill('Biglietti del concerto in vendita');
  await day.getByRole('button', { name: 'Salva la data' }).click();
  await toast(alice, 'Data salvata');
  await day.locator('.dateList li', { hasText: 'Biglietti del concerto' }).waitFor();
  await day.getByRole('button', { name: 'Chiudi' }).click();
  await alice.locator('.agendaList li', { hasText: 'Biglietti del concerto' }).waitFor();
  await alice.locator('.calDay.trip .cdPin').first().waitFor();
  await shot(alice, '14e-plan-dinner');
  await bob.getByRole('tab', { name: /^Chat del gruppo/ }).click();
  await bob.locator('.planStrip', { hasText: 'Cena di venerdì' }).waitFor({ timeout: 10000 });
  await bob.locator('.planStrip', { hasText: /Biglietti del con/ }).waitFor({ timeout: 10000 });
});

test('from a discovery straight into a shared space', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await close(alice);
  await alice.locator('.item', { hasText: 'Idea segreta' }).locator('.itemtitle').click();
  await openActs(alice);
  await alice.getByRole('button', { name: /Aggiungi a uno spazio condiviso/ }).click();
  const sheet = alice.getByRole('dialog', { name: 'More of us' });
  await sheet.getByRole('button', { name: 'Aggiungi a Japan 2027' }).click();
  await toast(alice, 'Aggiunto a Japan 2027');
  await sheet.getByRole('button', { name: 'Già in Japan 2027' }).waitFor();
  await shot(alice, '10g-to-space-sheet');
  await sheet.getByRole('button', { name: 'Chiudi' }).click();
  // Bob sees it in the space.
  await bob.goto(APP);
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  await bob.getByRole('tab', { name: /^I tuoi spazi/ }).click();
  await bob.locator('.spaceCard', { hasText: 'Japan 2027' }).first().click();
  await bob.locator('.item', { hasText: 'Idea segreta' }).first().waitFor({ timeout: 10000 });

  // Straight into the space from outside the collection: a TikTok and a note.
  await alice.getByRole('button', { name: /Apri Your Circle/ }).click();
  await alice.getByRole('tab', { name: /^I tuoi spazi/ }).click();
  await alice.locator('.spaceCard', { hasText: 'Japan 2027' }).first().click();
  await alice.getByRole('button', { name: 'Aggiungi', exact: true }).click();
  const add = alice.getByRole('dialog', { name: 'Aggiungi allo spazio' });
  const field = add.getByLabel('Incolla un link o scrivi una nota per lo spazio');
  await field.fill('https://www.tiktok.com/@tokyofood/video/7311111111111111111');
  await field.press('Enter');
  await toast(alice, 'Aggiunto al vostro spazio');
  // A file for the whole space: a PDF (DWG and PNG work the same way).
  await alice.getByTestId('space-file-input').setInputFiles({ name: 'pianta-ryokan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF') });
  await toast(alice, 'File aggiunto allo spazio');
  await bob.locator('.item', { hasText: 'pianta-ryokan.pdf' }).first().waitFor({ timeout: 10000 });
  await bob.locator('.item', { hasText: 'pianta-ryokan.pdf' }).first().locator('.itemtitle').click();
  await bob.getByRole('button', { name: /Scarica/ }).click();
  await bob.waitForFunction(() => /\/storage\/v1\/object\/sign\/files\//.test(window.__opened || ''));
  await bob.getByRole('dialog').getByRole('button', { name: 'Chiudi' }).click();
  await field.fill('Onsen a Hakone: prenotare con due mesi di anticipo');
  await add.getByRole('button', { name: 'Aggiungi allo spazio' }).click();
  await alice.locator('.toast', { hasText: 'Aggiunto al vostro spazio' }).last().waitFor();
  await shot(alice, '10h-space-add-outside-sheet');
  await add.getByRole('button', { name: 'Chiudi' }).click();
  await bob.locator('.item', { hasText: 'Onsen a Hakone' }).first().waitFor({ timeout: 10000 });
  await bob.locator('.item', { hasText: /TikTok/i }).first().waitFor({ timeout: 10000 });
  // They are in Alice's own collection too.
  await close(alice);
  await alice.locator('.item', { hasText: 'Onsen a Hakone' }).first().waitFor();
});

test('More of you: a wish, shown after consent, a birthday, and "Lo regalo io"', async () => {
  const alice = people.alice.page;
  const bob = people.bob.page;
  await alice.goto(APP);
  await alice.locator('.item', { hasText: 'Kyoto inspiration' }).first().locator('.itemtitle').click();
  await alice.getByRole('button', { name: /Lo vorrei in regalo/ }).click();
  await toast(alice, 'Segnato: ti piacerebbe in regalo');
  await alice.getByText('Per farlo sapere ai tuoi amici').waitFor();
  // Bob does not see it yet.
  await bob.goto(APP);
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(bob, 'Alice');
  await bob.getByRole('button', { name: /Gli interessi di Alice/ }).click();
  await bob.getByRole('heading', { name: 'Idee regalo per Alice' }).waitFor();
  await shot(bob, '11z-insight-alice');
  await bob.waitForTimeout(800);
  assert.equal(await bob.locator('.giftItem').count(), 0, 'no wish before consent');
  await openOccasions(alice);
  // No wish-list section: the sticker under the post is enough. Consent and birthday live in the Profile.
  assert.equal(await alice.getByText('La tua lista dei desideri').count(), 0);
  await alice.getByRole('button', { name: 'Il mio profilo' }).click();
  await alice.getByRole('button', { name: /^Impostazioni/ }).click();
  await alice.locator('.toggle', { hasText: 'Idee regalo' }).click();
  await toast(alice, 'I tuoi amici ora vedono i tuoi desideri');
  const d = new Date(Date.now() + 5 * 86400000);
  await alice.getByLabel('COMPLEANNO').fill(`1990-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  await toast(alice, 'Compleanno salvato');
  // Bob, in Regali: Alice's birthday is coming, her wish is there, he books it.
  await openOccasions(bob);
  const occasion = bob.getByRole('button', { name: /^Compleanno di Alice Test, tra 5 giorni/ });
  await occasion.getByText(/1 desiderio/).waitFor({ timeout: 10000 });
  await shot(bob, '12-more-of-you');
  await occasion.click();
  await bob.locator('.giftItem', { hasText: 'Kyoto inspiration' }).getByRole('button', { name: 'Lo regalo io' }).click();
  await toast(bob, 'Prenotato');
  await bob.locator('.giftItem', { hasText: 'Kyoto inspiration' }).getByRole('button', { name: 'Annulla' }).waitFor();
  await shot(bob, '12a-gift-for-alice');
  // Gift ideas for Alice, each with its reason (rules only, no AI).
  await bob.getByRole('heading', { name: 'Idee regalo per Alice' }).waitFor();
  assert.ok(await bob.locator('.ideaCard').count() > 0, 'at least one gift idea');
  await bob.locator('.ideaWhy').first().waitFor();
  // Stickers: Bob tells Alice how he feels about the memory she opened to him.
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  await openFriendPage(bob, 'Alice');
  // Memories between you are one row on the friend's page, opening their own page.
  await bob.getByRole('button', { name: /^Scoperte che vi siete mandati/ }).click();
  await shot(bob, '12a1-memories');
  const memory = bob.locator('.noteCard', { hasText: 'example.org' }).first();
  await memory.getByRole('button', { name: '✈️ Ci voglio andare' }).click();
  await memory.getByRole('button', { name: '✈️ Ci voglio andare' }).and(bob.locator('[aria-pressed="true"]')).waitFor();
  await alice.getByRole('button', { name: /^Notifiche/ }).click();
  await alice.locator('.nRow', { hasText: 'Bob Test ha reagito' }).waitFor({ timeout: 10000 });
  await shot(alice, '12b-reaction-news');
  // Match: Alice's discovery that Bob wants too, with a way to propose it to him.
  await openOccasions(alice);
  await alice.getByRole('button', { name: /^Tu e Bob Test: 1 cosa in comune/ }).click();
  const match = alice.locator('.matchCard', { hasText: 'example.org' });
  await match.getByText('Bob ✈️ ci voglio andare').waitFor({ timeout: 10000 });
  await shot(alice, '12d-match');
  // «Proponi a Bob» opens the send sheet with Bob already chosen: one tap sends.
  await match.getByRole('button', { name: /Proponi a Bob/ }).click();
  const propose = alice.getByRole('dialog', { name: /^Manda «/ });
  assert.equal(await propose.getByRole('button', { name: 'Bob Test', exact: true }).getAttribute('aria-pressed'), 'true');
  await propose.getByRole('button', { name: 'Manda a Bob' }).waitFor();
  await propose.getByRole('button', { name: 'Chiudi' }).click();
  // Closing the flow returns to the match page it started from.
  await alice.locator('.opinion', { hasText: 'Ci voglio andare' }).waitFor();
  await shot(alice, '12c-more-of-bob');
});

test('share to morethere from another app, and from morethere to other apps', async () => {
  const alice = people.alice.page;
  // The phone's share sheet cannot open in a headless browser: record what it would receive.
  await alice.addInitScript(() => {
    window.__shared = [];
    navigator.share = async d => { window.__shared.push({ title: d.title, text: d.text, files: (d.files || []).length }); window.__sharedFile = d.files?.[0] || null; };
    navigator.canShare = () => true;
  });
  // From Instagram (Android share sheet → /share-target → ?share=1…)
  await alice.goto(`${APP}/?share=1&title=Instagram&text=${encodeURIComponent('Guarda che posto https://www.example.org/da-instagram')}`);
  await leaveInIdee(alice);
  await alice.getByRole('heading', { name: 'example.org' }).waitFor();
  assert.doesNotMatch(alice.url(), /share=/, 'the address is cleaned');
  await alice.getByRole('link', { name: /Apri la fonte/ }).waitFor();
  await close(alice);
  // From an iPhone Shortcut or any link (?add=…)
  await alice.goto(`${APP}/?add=${encodeURIComponent('Un appunto dalle Note')}`);
  await leaveInIdee(alice);
  await alice.getByRole('heading', { name: 'Un appunto dalle Note' }).waitFor();
  await close(alice);
  // Out to other apps, straight to the share sheet.
  await alice.locator('.item', { hasText: 'example.org' }).first().getByRole('button', { name: /^More for you/ }).click();
  // One tap on "Fuori app" opens the phone's share sheet.
  await alice.getByRole('button', { name: 'Fuori app', exact: true }).click();
  await toast(alice, "Condiviso con un'altra app");
  const shared = await alice.evaluate(() => window.__shared);
  assert.equal(shared.length, 1);
  assert.match(shared[0].text, /example\.org\/da-instagram/);
  assert.match(shared[0].text, /da morethere/);

  // A photo leaves with the morethere mark; the one in the archive stays as it was.
  await alice.goto(APP);
  const card = alice.locator('.item', { hasText: 'Trattoria da Mario' }).first();
  const original = await card.locator('.preview img').getAttribute('src');
  await card.getByRole('button', { name: /^More for you/ }).click();
  await alice.waitForFunction(() => document.querySelector('.sendSheet'));
  await alice.waitForTimeout(1500); // the marked copy is prepared in the background
  await alice.getByRole('button', { name: 'Fuori app', exact: true }).click();
  await toast(alice, "Condiviso con un'altra app");
  const marks = await alice.evaluate(async (src) => {
    // Brightness in the bottom-right corner, where the mark goes, before and after.
    const corner = async blob => { const b = await createImageBitmap(blob); const c = new OffscreenCanvas(b.width, b.height); const x = c.getContext('2d'); x.drawImage(b, 0, 0); const w = Math.round(b.width * 0.35), h = Math.round(b.height * 0.08); const d = x.getImageData(b.width - w, b.height - h, w, h).data; let white = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) white++; return white; };
    const f = window.__sharedFile;
    return { type: f?.type, after: f ? await corner(f) : -1, before: await corner(await (await fetch(src)).blob()), data: f ? await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }) : '' };
  }, original);
  assert.equal(marks.type, 'image/jpeg');
  assert.ok(marks.after > marks.before + 50, `the mark is drawn (${marks.before} → ${marks.after} white pixels)`);
  if (SHOTS) writeFileSync(`${SHOTS}/12-shared-photo.jpg`, Buffer.from(marks.data.split(',')[1], 'base64'));
  assert.equal(await card.locator('.preview img').getAttribute('src').catch(() => original), original, 'the archive photo is unchanged');
});

test('Trasferisci a AI: only a trip, with the question already written', async () => {
  const alice = people.alice.page;
  await alice.goto(APP);
  // Trasferisci a AI lives with the discoveries (no tab of its own).
  assert.equal(await alice.locator('.tab', { hasText: 'AI' }).count(), 0);
  // From a collection: Filtri → the collection → its menu → Trasferisci a AI.
  await alice.getByRole('button', { name: 'Filtri' }).click();
  await alice.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Viaggi', exact: true }).click();
  await alice.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: /^Mostra \d+ scopert/ }).click();
  await alice.getByRole('button', { name: /^Gestisci la raccolta/ }).click();
  await alice.getByRole('dialog', { name: /^Raccolta / }).getByRole('button', { name: 'Trasferisci a AI', exact: true }).click();
  await alice.getByRole('heading', { name: 'Cosa vuoi trasferire?' }).waitFor();
  await alice.getByRole('radio', { name: /Un luogo o un tema/ }).click();
  await alice.getByLabel('Luogo o tema').fill('kyoto');
  const rows = alice.locator('.aiRow');
  await rows.first().waitFor();
  const found = await rows.allInnerTexts();
  assert.ok(found.length >= 2 && found.every(t => /kyoto/i.test(t)), 'only Kyoto memories');
  await rows.last().click(); // leave one out
  await alice.getByRole('button', { name: 'Organizzami un itinerario' }).click();
  await shot(alice, '11c-ai');
  // Every time you choose between Claude and ChatGPT, on their official sites.
  await alice.getByRole('button', { name: new RegExp(`Trasferisci a AI · ${found.length - 1}`) }).click();
  const sheet = alice.getByRole('dialog', { name: 'Trasferisci a AI' });
  await sheet.getByText('claude.ai · sito ufficiale Anthropic').waitFor();
  await sheet.getByText('chatgpt.com · sito ufficiale OpenAI').waitFor();
  await shot(alice, '11d-ai-sheet');
  await sheet.getByRole('button', { name: /Claude/ }).click();
  await toast(alice, 'Apro Claude');
  assert.match(new URL(await alice.evaluate(() => window.__opened)).searchParams.get('q'), /My request: Organizzami un itinerario/);
  const text = await alice.evaluate(() => navigator.clipboard.readText());
  assert.match(text, /Scope: everything about "kyoto"/);
  assert.match(text, /My request: Organizzami un itinerario/);
  assert.doesNotMatch(text, /example\.org/);
  assert.doesNotMatch(text, new RegExp(found[found.length - 1].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('profile: edit, export data, sign out', async () => {
  const alice = people.alice.page;
  await alice.goto(APP);
  // The profile is one tap away from the home page, at the right edge of the bar.
  const pb = await alice.getByRole('button', { name: 'Il mio profilo' }).boundingBox();
  const vw = alice.viewportSize().width;
  assert.ok(vw - (pb.x + pb.width) < 40, `profile button sits at the right edge (${Math.round(pb.x + pb.width)} of ${vw})`);
  await alice.getByRole('button', { name: 'Il mio profilo' }).click();
  // Profile photo: square, private, seen by her people.
  await alice.getByTestId('avatar-input').setInputFiles(EXIF_PHOTO);
  await toast(alice, 'Foto profilo aggiornata');
  await alice.locator('.profileHero img.faceImg').waitFor();
  assert.ok(await alice.locator('.profileHero img.faceImg').evaluate(img => (img.complete && img.naturalWidth > 0) || new Promise(r => { img.addEventListener('load', () => r(true)); img.addEventListener('error', () => r(false)); setTimeout(() => r(img.naturalWidth > 0), 8000); })), 'own photo loads');
  // Tap the photo to see it large; tap again to close.
  await alice.getByRole('button', { name: 'Ingrandisci la tua foto' }).click();
  const big = alice.getByRole('dialog', { name: /Foto di Alice/ });
  await big.locator('img').waitFor();
  await alice.waitForTimeout(400); // the photo grows in
  assert.ok((await big.locator('img').boundingBox()).width > 300, 'shown large');
  await shot(alice, '11a-photo-large');
  await big.click();
  await big.waitFor({ state: 'detached' });
  const bob = people.bob.page;
  await bob.goto(APP);
  await bob.getByRole('button', { name: /Apri Your Circle/ }).click();
  await bob.getByRole('tab', { name: /^I tuoi amici/ }).click();
  await bob.locator('.friendRow', { hasText: 'Alice' }).locator('img.faceImg').waitFor({ timeout: 10000 });
  // Faces load lazily: wait for the image to finish loading, then check it.
  const loaded = await bob.locator('.friendRow', { hasText: 'Alice' }).locator('img.faceImg').evaluate(img => (img.complete && img.naturalWidth > 0) || new Promise(r => { img.addEventListener('load', () => r(img.naturalWidth > 0)); img.addEventListener('error', () => r(false)); setTimeout(() => r(img.naturalWidth > 0), 8000); }));
  assert.ok(loaded, 'Bob sees Alice\'s photo');
  await shot(bob, '11b-circle-with-photo');
  // Search among friends by first or last name.
  await bob.getByLabel('Cerca tra i tuoi amici').fill('test ali');
  await bob.locator('.friendRow', { hasText: 'Alice' }).waitFor();
  await bob.getByLabel('Cerca tra i tuoi amici').fill('nessuno così');
  await bob.getByText('Nessun amico con questo nome').waitFor();
  await alice.getByRole('button', { name: 'Modifica profilo' }).click();
  await alice.getByLabel('DI COSA TI OCCUPI').fill('Travel · Food · Architecture');
  await alice.getByRole('button', { name: 'Salva' }).click();
  await toast(alice, 'Profilo aggiornato');
  await shot(alice, '11-profile');
  // Her photo is on the Profilo tab.
  await alice.getByRole('button', { name: 'Le mie scoperte' }).click();
  await alice.locator('.tabFace img.faceImg').waitFor();
  await shot(alice, '11c-home-with-profile');
  await alice.getByRole('button', { name: 'Il mio profilo' }).click();
  await alice.getByRole('button', { name: /^Impostazioni/ }).click();
  const [download] = await Promise.all([
    alice.waitForEvent('download'),
    alice.getByRole('button', { name: /Esporta i miei dati/ }).click(),
  ]);
  assert.match(download.suggestedFilename(), /^morethere-.*\.json$/);
  await alice.getByRole('button', { name: 'Esci' }).click();
  await alice.getByText('Accedi a morethere.').waitFor();
});

test('Raccogli: two hotels into «Hotel» with one tap, a few picked into a new collection', async () => {
  const { page } = people.carol;
  await page.goto(APP);
  await signUp(page, people.carol);
  const save = async (url, n) => {
    await page.getByPlaceholder('Cerca o incolla un link…').fill(url);
    await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
    await leaveInIdee(page);
    await page.locator('.item').nth(n).waitFor();
  };
  await save('https://www.example.org/hotel-splendido-portofino', 0);
  await save('https://www.example.net/relais-la-suvera', 1);
  await save('https://www.example.com/trattoria-da-gino', 2);
  // Our own algorithm notices the two hotels: one tap puts them together.
  const hint = page.getByRole('region', { name: 'Suggerimento' });
  await hint.getByText('Hai salvato 2 hotel').waitFor();
  await shot(page, '22-gather-hint');
  // The filters stay at hand while you scroll.
  // (On a short screen: with three discoveries the page can fit a tall one, and nothing would scroll.)
  const vp = page.viewportSize(); await page.setViewportSize({ width: vp.width, height: 480 });
  await page.locator('main').evaluate(m => m.scrollTo(0, 700));
  await page.waitForTimeout(300);
  const chipsTop = await page.locator('.chips.quick').evaluate(el => el.getBoundingClientRect().top - el.closest('main').getBoundingClientRect().top);
  assert.ok(Math.abs(chipsTop) < 2, `filters stuck at the top (${chipsTop})`);
  await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/22a-sticky.png` });
  await page.setViewportSize(vp);
  await page.locator('main').evaluate(m => m.scrollTo(0, 0));
  await hint.getByRole('button', { name: 'Organizza' }).click();
  await toast(page, '2 scoperte spostate in «Hotel»');
  await page.locator('.shelf', { hasText: 'Hotel' }).locator('.item').nth(1).waitFor();
  await hint.waitFor({ state: 'detached' });
  // Or pick a few by hand and name the collection.
  // Hold a discovery: choosing starts, with that one already ticked.
  await page.locator('.item.disc', { hasText: 'example.com' }).locator('.preview').scrollIntoViewIfNeeded();
  const box = await page.locator('.item.disc', { hasText: 'example.com' }).locator('.preview').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  await page.getByText('1 selezionata').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Seleziona example.com' }).getAttribute('aria-pressed'), 'true', 'still ticked after letting go');
  await page.getByRole('button', { name: 'Seleziona example.net' }).click();
  await page.getByText('2 selezionate').waitFor();
  await shot(page, '22b-picking');
  await page.getByRole('region', { name: 'Selezione' }).getByRole('button', { name: 'Organizza' }).click();
  const sheet = page.getByRole('dialog', { name: 'Metti in una raccolta' });
  await sheet.getByLabel('Nome della raccolta').fill('Weekend in Toscana');
  await shot(page, '22c-gather-sheet');
  await sheet.getByRole('button', { name: 'Crea' }).click();
  await toast(page, '2 scoperte spostate in «Weekend in Toscana»');
  // Also from the button next to «La tua raccolta».
  await page.getByRole('button', { name: /Organizza: scegli le scoperte/ }).click();
  await page.getByText('Tocca le scoperte').waitFor();
  await page.getByRole('button', { name: 'Annulla la scelta' }).click();
  await page.locator('.shelf', { hasText: 'Weekend in Toscana' }).locator('.item').nth(1).waitFor();
  await page.reload();
  await page.locator('.shelf', { hasText: 'Weekend in Toscana' }).locator('.item').nth(1).waitFor();
  assert.equal(await page.locator('.shelf', { hasText: /^Hotel/ }).locator('.item').count(), 1, 'one hotel left in Hotel');
  // From a single discovery: "Nuova raccolta…" in its menu.
  await page.locator('.shelf', { hasText: /^Hotel/ }).locator('.itemtitle').first().click();
  await openActs(page);
  await page.getByLabel('Raccolta').selectOption('__new');
  await page.getByRole('dialog', { name: 'Metti in una raccolta' }).getByLabel('Nome della raccolta').fill('Liguria');
  await page.getByRole('dialog', { name: 'Metti in una raccolta' }).getByRole('button', { name: 'Crea' }).click();
  await toast(page, 'Spostata in «Liguria»');
  for (let t = 0; t < 30 && await page.getByLabel('Raccolta').inputValue() !== 'Liguria'; t++) await page.waitForTimeout(100);
  assert.equal(await page.getByLabel('Raccolta').inputValue(), 'Liguria');
  await close(page);
  // Right after saving, the app asks where it goes: a guess or one you already have.
  await page.getByPlaceholder('Cerca o incolla un link…').fill('https://www.example.org/ristorante-da-provare');
  await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
  const fresh = page.getByRole('dialog', { name: 'Metti in una raccolta' });
  await fresh.getByRole('heading', { name: 'In quale raccolta la metti?' }).waitFor();
  await fresh.getByText('Salvata').waitFor();
  await shot(page, '22d-after-save');
  await fresh.getByRole('button', { name: /Weekend in Toscana/ }).click();
  await toast(page, 'Spostata in «Weekend in Toscana»');
  await page.locator('.shelf', { hasText: 'Weekend in Toscana' }).locator('.item').nth(2).waitFor();
  // Next time, the collection you used last is on top.
  await page.getByPlaceholder('Cerca o incolla un link…').fill('https://www.example.org/un-altro-posto');
  await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
  const again = page.getByRole('dialog', { name: 'Metti in una raccolta' });
  await again.locator('.gsRow').first().getByText('Ultima usata').waitFor();
  assert.match(await again.locator('.gsRow').first().innerText(), /Weekend in Toscana/);
  await again.getByRole('button', { name: 'Lascia in «Idee»' }).click();
  // The same link again (with tracking bits): no copy, it opens the one you have.
  await page.getByPlaceholder('Cerca o incolla un link…').fill('https://example.org/ristorante-da-provare/?utm_source=ig');
  await page.getByPlaceholder('Cerca o incolla un link…').press('Enter');
  await toast(page, "Ce l'hai già, in «Weekend in Toscana»");
  await page.getByRole('heading', { name: 'example.org' }).waitFor();
  // «Provata», as on Pinterest.
  await page.getByRole('button', { name: 'Segna come provata' }).click();
  const how = page.getByRole('dialog', { name: 'Com’era?' }); await how.getByRole('button', { name: 'Fatto' }).click();
  await toast(page, 'Segnata come provata');
  await page.getByRole('button', { name: /^Provata/ }).click(); await how.getByLabel('Due parole per chi ci andrà').fill('Da rifare in primavera'); await how.getByRole('button', { name: 'Fatto' }).click();
  await page.getByRole('button', { name: 'Cambia le tue parole' }).filter({ hasText: 'Da rifare in primavera' }).waitFor();
  await page.getByRole('button', { name: /^Provata/ }).waitFor();
  await shot(page, '22e-tried');
  await close(page);
  await page.locator('.item', { hasText: 'example.org' }).locator('.triedBadge').first().waitFor();
  await page.getByRole('button', { name: /^Filtri/ }).click();
  await page.getByRole('button', { name: 'Stato: provate' }).click();
  await page.getByRole('button', { name: /^Mostra 1 scoperta/ }).click();
  assert.equal(await page.locator('.item.disc').count(), 1, 'only the tried one');
  await page.getByRole('button', { name: /^Filtri/ }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Azzera' }).click();
  await page.getByRole('dialog', { name: 'Filtri' }).getByRole('button', { name: 'Chiudi' }).click();
  await page.reload();
  await page.locator('.item .triedBadge').first().waitFor();
});

test('Map story: going to Kyoto, Bob sees what Alice saved there', async () => {
  const bob = people.bob.page;
  // Alice shares everything with Bob again (her Kyoto places are in it).
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const idOf = email => users.users.find(u => u.email === email).id;
  await admin.from('world_shares').upsert({ owner_id: idOf(people.alice.email), grantee_id: idOf(people.bob.email), scope: 'all', can_save: true }, { onConflict: 'owner_id,grantee_id' });
  // Bob says he's going to Kyoto, from the map.
  await bob.route('**/api/place**', r => r.fulfill({ json: /kyoto/i.test(r.request().url()) ? { lat: 35.01, lon: 135.77 } : { lat: 43.77, lon: 11.25 } }));
  await bob.route('**/api/suggest**', r => r.fulfill({ json: { places: [{ name: 'Philosopher Path', kind: 'nature', label: 'Parco', address: '', lat: 35.02, lon: 135.79 }] } }));
  await bob.goto(APP);
  await bob.getByRole('button', { name: /^Apri le chat/ }).click();
  await bob.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  const map = bob.getByRole('region', { name: 'La vostra mappa' });
  await map.locator('.fmMe').click();
  const ws = bob.getByRole('dialog', { name: 'Dove sei o dove vai' });
  await ws.getByRole('button', { name: 'Sto andando' }).click();
  await ws.getByLabel('Città').fill('Kyoto');
  await ws.getByLabel(/Da dove parti/).fill('Firenze');
  await ws.getByRole('button', { name: 'Fallo sapere agli amici' }).click();
  await map.locator('.fmMe', { hasText: 'Stai andando a Kyoto' }).waitFor();
  await bob.waitForTimeout(2300);
  await map.locator('.fmPin.me.hasStory').click();
  const st = bob.getByRole('dialog', { name: 'I tuoi posti a Kyoto' });
  await st.waitFor(); await shot(bob, '18-story-open');
  for (let k = 0; k < 6 && !(await st.getByText(/^Salvato da Alice/).count()); k++) await st.getByRole('button', { name: 'Posto successivo' }).click();
  await st.getByText(/^Salvato da Alice/).waitFor();
  await st.getByRole('button', { name: 'Chiedi ad Alice' }).waitFor();
  await shot(bob, '18-story-friends-saved');
  await st.getByRole('button', { name: 'Chiudi' }).click();
});

test('Segnala e blocca: a message from a friend, reported and blocked in one go, then unblocked', async () => {
  const page = people.carol.page;
  const idOf = async email => { const { data } = await admin.auth.admin.listUsers({ perPage: 1000 }); return data.users.find(u => u.email === email).id; };
  const [aliceId, carolId] = [await idOf(people.alice.email), await idOf(people.carol.email)];
  await admin.from('connections').insert({ requester_id: aliceId, addressee_id: carolId, status: 'accepted', responded_at: new Date().toISOString() });
  // A discovery that is only a note, with no link: it says so and offers a search.
  const { data: note } = await admin.from('items').insert({ owner_id: aliceId, title: 'Post Navedano', note: 'Da provare', category: 'Appunti' }).select().single();
  await admin.from('thoughts').insert({ sender_id: aliceId, recipient_id: carolId, item_title: 'Post Navedano', item_note: 'Da provare', source_item_id: note.id, message: '', created_at: new Date(Date.now() - 60000).toISOString() });
  await admin.from('direct_messages').insert({ sender_id: aliceId, recipient_id: carolId, body: 'Questo è un messaggio molesto' });
  if (SHOTS) { // a second, older conversation, so the page shows its whole rhythm
    const bobId = await idOf(people.bob.email);
    await admin.from('connections').insert({ requester_id: bobId, addressee_id: carolId, status: 'accepted', responded_at: new Date(Date.now() - 864e5).toISOString() });
    await admin.from('direct_messages').insert({ sender_id: carolId, recipient_id: bobId, body: 'Domenica al mercato delle Pulci?', created_at: new Date(Date.now() - 36e5 * 5).toISOString() });
  }
  await page.goto(APP);
  await page.getByRole('button', { name: /^Apri le chat/ }).click();
  await page.locator('.chatRow', { hasText: 'Alice' }).waitFor();
  await page.waitForTimeout(700);
  // New messages: the row stays like the others, with a darker line and a count; no big card on top.
  const fresh = page.locator('.chatRow.unread', { hasText: 'Alice' });
  await fresh.locator('.unreadCount').waitFor();
  assert.ok(await fresh.locator('.cPrev').evaluate(e => +getComputedStyle(e).fontWeight) >= 500, 'the new line stands out');
  assert.match(await fresh.locator('.unreadCount').innerText(), /^[1-9]/);
  assert.equal(await page.locator('.chHero').count(), 0, 'no big card for new messages');
  await shot(page, '13a-chat-home');
  await page.locator('.chatRow', { hasText: 'Alice' }).click();
  await page.getByRole('button', { name: /^Altre azioni per Alice/ }).waitFor();
  await page.locator('.chatCard', { hasText: 'Post Navedano' }).click();
  const noteSheet = page.getByRole('dialog', { name: 'Post Navedano' });
  await noteSheet.getByText('una nota, senza link').waitFor();
  assert.match(await noteSheet.getByRole('link', { name: 'Cerca su Maps' }).getAttribute('href'), /maps\/search\/\?api=1&query=Navedano$/);
  await shot(page, '13a0-note-card-sheet');
  await noteSheet.getByRole('button', { name: 'Chiudi' }).click();
  // No position from the phone: a clear sheet with the steps, and the city written by hand.
  await page.getByRole('button', { name: 'Allega' }).click();
  await page.getByRole('dialog', { name: 'Allega' }).getByRole('button', { name: 'Chiedi un consiglio' }).click();
  await page.getByRole('button', { name: 'Aggiungi dove sei' }).click();
  const geo = page.getByRole('dialog', { name: 'Dove sei' });
  await geo.getByLabel('Oppure scrivi la città').fill('como');
  await shot(page, '13b-geo-help');
  await geo.getByRole('button', { name: 'Usa' }).click();
  await page.getByRole('button', { name: 'Sei a Como' }).waitFor();
  await page.locator('.msg.them .bubble', { hasText: 'messaggio molesto' }).click({ button: 'right' });
  const menu = page.getByRole('dialog', { name: 'Messaggio', exact: true });
  assert.equal(await menu.getByRole('button', { name: 'Elimina' }).count(), 0, 'only your own messages can be deleted');
  await menu.getByRole('button', { name: 'Segnala' }).click();
  const sheet = page.getByRole('dialog', { name: 'Segnala' });
  await sheet.getByText('Questo è un messaggio molesto').waitFor();
  assert.equal(await sheet.getByRole('button', { name: 'Invia segnalazione' }).isDisabled(), true, 'a reason is needed');
  await sheet.getByRole('radio', { name: /Offese, minacce/ }).click();
  await sheet.getByLabel('Dettagli (facoltativo)').fill('Mi scrive di continuo');
  await shot(page, '13-report-sheet');
  await sheet.getByRole('button', { name: 'Invia segnalazione' }).click();
  await toast(page, 'Segnalazione inviata');
  const { data: reports } = await admin.from('reports').select('*').eq('reporter_id', carolId);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].snapshot, 'Questo è un messaggio molesto');
  assert.equal(reports[0].reason, 'abuse');
  // Blocked: no longer a friend, and Carol cannot write.
  const { data: conns } = await admin.from('connections').select('*').or(`requester_id.eq.${aliceId},addressee_id.eq.${aliceId}`).or(`requester_id.eq.${carolId},addressee_id.eq.${carolId}`);
  assert.equal(conns.length, 0, 'the friendship is gone');
  // Unblock from the profile.
  await page.getByRole('button', { name: 'Il mio profilo' }).click();
  await page.getByRole('button', { name: /^Impostazioni/ }).click();
  await page.getByRole('button', { name: 'Persone bloccate' }).click();
  const list = page.getByRole('dialog', { name: 'Persone bloccate' });
  await list.getByRole('button', { name: /^Sblocca Alice/ }).click();
  await toast(page, 'Hai sbloccato');
  await list.getByText('Non hai bloccato nessuno.').waitFor();
});

test('Map story: who is in a place adds photos, friends see them with what is saved there; others never', async () => {
  const mk = async name => { const k = name.toLowerCase(); const email = `st${k}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); await admin.from('profiles').upsert({ id: data.user.id, handle: `st${k}${run}`, display_name: `${name} Test`, first_name: name, last_name: 'Test', gender: 'altro' }); return { id: data.user.id, email }; };
  const [nora, ugo] = [await mk('Nora'), await mk('Ugo')]; const browser = people.alice.page.context().browser();
  await admin.from('connections').insert({ requester_id: nora.id, addressee_id: ugo.id, status: 'accepted', responded_at: new Date().toISOString() });
  await admin.from('world_shares').upsert({ owner_id: nora.id, grantee_id: ugo.id, scope: 'all', can_save: true }, { onConflict: 'owner_id,grantee_id' });
  const enter = async u => { const context = await browser.newContext({ viewport: { width: 393, height: 852 } }); const page = await context.newPage(); await page.route('**/api/place**', r => r.fulfill({ json: { lat: 38.72, lon: -9.14 } })); await page.goto(APP); await page.getByLabel('EMAIL').fill(u.email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345'); await page.locator('form.authForm button[type=submit]').click(); return { context, page }; };
  const toMap = async page => { await page.getByRole('button', { name: /^Apri le chat/ }).click({ timeout: 12000 }).catch(async e => { await shot(page, '18z-stuck'); throw e; }); await page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); return page.getByRole('region', { name: 'La vostra mappa' }); };
  const n = await enter(nora); const map = await toMap(n.page);
  assert.equal(await map.getByRole('button', { name: /^Aggiungi una foto/ }).count(), 0, 'no photos before you say where you are');
  await map.locator('.fmMe').click(); const ws = n.page.getByRole('dialog', { name: 'Dove sei o dove vai' });
  await ws.getByLabel('Città').fill('Lisbona'); await ws.getByRole('button', { name: 'Fallo sapere agli amici' }).click();
  await map.locator('.fmMe', { hasText: 'Sei a Lisbona' }).waitFor(); await n.page.waitForTimeout(2300); await shot(n.page, '18b-map-camera');
  const [fc] = await Promise.all([n.page.waitForEvent('filechooser'), map.getByRole('button', { name: 'Aggiungi una foto da Lisbona' }).click()]); await fc.setFiles(EXIF_PHOTO);
  const sheet = n.page.getByRole('dialog', { name: 'Aggiungi alla tua storia' }); await sheet.getByLabel('Una frase (facoltativa)').fill('Tramonto dal miradouro'); await shot(n.page, '18c-story-add');
  await sheet.getByRole('button', { name: 'Aggiungi alla storia' }).click(); await toast(n.page, 'È nella tua storia');
  // Saved while she is there: the title names no city, and it is in the story all the same. A place elsewhere is not.
  await admin.from('items').insert([{ owner_id: nora.id, title: 'Cervejaria Ramiro', url: 'https://ramiro.example/', category: 'Luoghi' }, { owner_id: nora.id, title: 'Trattoria a Roma', url: 'https://roma.example/', category: 'Luoghi' }]);
  const u = await enter(ugo); const umap = await toMap(u.page); await umap.getByRole('button', { name: /2 nella storia$/ }).waitFor({ timeout: 15000 }); await u.page.waitForTimeout(1500);
  await umap.locator('.fmCard', { hasText: 'Nora' }).locator('.fmWho').click();
  const st = u.page.getByRole('dialog', { name: 'I posti di Nora a Lisbona' }); await st.getByRole('heading', { name: 'Tramonto dal miradouro' }).waitFor(); await st.locator('.stSlide.photo img').waitFor(); await shot(u.page, '18d-story-friend');
  await st.getByRole('button', { name: 'Segnala' }).waitFor(); await st.getByRole('button', { name: 'Posto successivo' }).click(); await st.getByRole('heading', { name: 'Cervejaria Ramiro' }).waitFor(); await st.getByText('Salvato lì').waitFor(); await st.getByRole('button', { name: 'Salva' }).waitFor();
  await st.getByRole('button', { name: 'Posto precedente' }).click(); await st.getByRole('button', { name: 'Segnala' }).click();
  const rep = u.page.getByRole('dialog', { name: 'Segnala' }); await rep.getByRole('heading', { name: 'Segnala la foto' }).waitFor(); await rep.getByRole('button', { name: 'Chiudi' }).click();
  // Hers to delete.
  await n.page.locator('.fmPin.me').click(); const mine = n.page.getByRole('dialog', { name: 'I tuoi posti a Lisbona' }); await mine.getByRole('button', { name: 'Aggiungi foto' }).waitFor(); await shot(n.page, '18e-story-mine');
  n.page.once('dialog', d => d.accept()); await mine.getByRole('button', { name: 'Elimina' }).click(); await toast(n.page, 'Foto eliminata');
  assert.equal((await admin.from('place_photos').select('id').eq('user_id', nora.id)).data.length, 0);
  for (const c of [n, u]) await c.context.close(); for (const x of [nora, ugo]) await admin.auth.admin.deleteUser(x.id);
});

test('Going: a yes in the chat or ✈️ puts the place in the collection of its city, and in its story', async () => {
  const mk = async name => { const email = `go${name.toLowerCase()}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); await admin.from('profiles').upsert({ id: data.user.id, handle: `go${name.toLowerCase()}${run}`.slice(0, 20), display_name: name }); return { id: data.user.id, email }; };
  const [rita, timo] = [await mk('Rita'), await mk('Timo')]; const browser = people.alice.page.context().browser();
  const cols = async u => (await admin.from('collections').select('id, name').eq('owner_id', u.id)).data;
  const inCol = async (u, name) => { const c = (await cols(u)).find(x => x.name === name); return c ? (await admin.from('items').select('title').eq('collection_id', c.id)).data.map(i => i.title) : null; };
  const until = async (f, what) => { for (let k = 0; k < 40; k++) { if (await f()) return; await new Promise(r => setTimeout(r, 250)); } assert.fail(what); };
  const idee = async u => (await cols(u)).find(c => c.name === 'Idee')?.id || (await admin.from('collections').insert({ owner_id: u.id, name: 'Idee' }).select('id').single()).data.id;
  await admin.from('connections').insert({ requester_id: rita.id, addressee_id: timo.id, status: 'accepted', responded_at: new Date().toISOString() });
  const { data: rif } = await admin.from('items').insert({ owner_id: rita.id, title: 'Rifugio Cristina', url: 'https://rifugio.example/', category: 'Luoghi', collection_id: await idee(rita) }).select('id').single();
  await admin.from('items').insert([{ owner_id: timo.id, title: 'Trattoria a Lisbona', url: 'https://lisbona.example/', category: 'Luoghi', collection_id: await idee(timo) }, { owner_id: timo.id, title: 'Lampada in vetro', url: 'https://lampada.example/', category: 'Pagine', collection_id: await idee(timo) }]);
  const sent = await admin.from('thoughts').insert({ sender_id: rita.id, recipient_id: timo.id, source_item_id: rif.id, item_title: 'Rifugio Cristina', item_url: 'https://rifugio.example/', item_category: 'Luoghi', message: 'Ci andiamo sabato ad Aprica?', allow_save: true }); assert.ok(!sent.error, sent.error?.message);
  const enter = async u => { const context = await browser.newContext({ viewport: { width: 393, height: 852 } }); const page = await context.newPage(); await page.route('**/api/place**', r => r.fulfill({ json: { lat: 46.15, lon: 10.15 } })); await page.goto(APP); await page.getByLabel('EMAIL').fill(u.email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345'); await page.locator('form.authForm button[type=submit]').click(); return { context, page }; };
  const t = await enter(timo); const page = t.page; const chats = () => page.getByRole('button', { name: /^Apri le chat/ }).click();
  await chats(); await page.locator('.chatRow, button', { hasText: 'Rita' }).first().click(); const box = page.locator('.chatBar textarea');
  await box.fill('Che bello!'); await box.press('Enter'); await page.getByText('Che bello!').first().waitFor(); await page.waitForTimeout(1500); assert.equal(await inCol(timo, 'Aprica'), null, 'a compliment is not a yes');
  await box.fill('Sì, ci andiamo!'); await box.press('Enter'); await toast(page, '«Rifugio Cristina» è in «Aprica»'); await shot(page, '18f-going-toast');
  assert.deepEqual(await inCol(timo, 'Aprica'), ['Rifugio Cristina']);
  // Undone: nothing is left, and it does not come back.
  await page.getByRole('button', { name: 'Annulla', exact: true }).click(); await toast(page, 'Annullato'); assert.equal(await inCol(timo, 'Aprica'), null); assert.equal((await admin.from('items').select('id').eq('owner_id', timo.id)).data.length, 2);
  await page.reload(); await page.getByRole('button', { name: /^Apri le chat/ }).waitFor(); await page.waitForTimeout(2500); assert.equal(await inCol(timo, 'Aprica'), null);
  // For who proposed it, their own discovery moves from Idee to the collection of the city.
  const r = await enter(rita); await until(async () => (await inCol(rita, 'Aprica'))?.length === 1, 'Rita has it in Aprica'); assert.deepEqual(await inCol(rita, 'Idee'), []);
  // ✈️ on a discovery: Lisbona from its title; no city said, nothing happens.
  const open = async title => { await page.getByRole('button', { name: new RegExp(title) }).first().click(); await page.getByRole('button', { name: '✈️ Ci voglio andare' }).click(); };
  await open('Lampada in vetro'); await page.waitForTimeout(1200); assert.equal((await cols(timo)).some(c => c.name === 'Lampada'), false); assert.ok((await inCol(timo, 'Idee')).includes('Lampada in vetro'));
  await page.goto(APP); await open('Trattoria a Lisbona'); await toast(page, '«Trattoria a Lisbona» è in «Lisbona»'); assert.deepEqual(await inCol(timo, 'Lisbona'), ['Trattoria a Lisbona']);
  // From the collection to its story, and back.
  await page.goto(APP); await page.locator('.shelf, section, .sharedCol, button', { hasText: 'Lisbona' }).first().waitFor(); await shot(page, '18g-going-home');
  // The story of Rita's trip on the map tells it too.
  await r.page.getByRole('button', { name: /^Apri le chat/ }).click(); await r.page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); await r.page.locator('.fmMe').click();
  const ws = r.page.getByRole('dialog', { name: 'Dove sei o dove vai' }); await ws.getByLabel('Città').fill('Aprica'); await ws.getByRole('button', { name: 'Fallo sapere agli amici' }).click(); await r.page.locator('.fmMe', { hasText: 'Sei ad Aprica' }).or(r.page.locator('.fmMe', { hasText: 'Aprica' })).first().waitFor(); await r.page.waitForTimeout(2300);
  await r.page.locator('.fmPin.me').click(); const st = r.page.getByRole('dialog', { name: /^I tuoi posti a/ }); await st.getByRole('heading', { name: 'Rifugio Cristina' }).waitFor(); await shot(r.page, '18h-going-story');
  await st.getByRole('button', { name: 'Apri la raccolta Aprica' }).click(); await r.page.getByText('Rifugio Cristina').first().waitFor(); await shot(r.page, '18i-going-collection');
  for (const c of [t, r]) await c.context.close(); for (const x of [rita, timo]) await admin.auth.admin.deleteUser(x.id);
});

test('Chat memory: a photo or a video with its words in one message, and what you say, on the map of who is in the chat', async () => {
  const mk = async name => { const email = `me${name.toLowerCase()}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); await admin.from('profiles').upsert({ id: data.user.id, handle: `me${name.toLowerCase()}${run}`.slice(0, 20), display_name: name }); return { id: data.user.id, email }; };
  const [lea, ivo, zoe] = [await mk('Lea'), await mk('Ivo'), await mk('Zoe')]; const browser = people.alice.page.context().browser();
  for (const x of [ivo, zoe]) await admin.from('connections').insert({ requester_id: lea.id, addressee_id: x.id, status: 'accepted', responded_at: new Date().toISOString() });
  await admin.from('direct_messages').insert({ sender_id: ivo.id, recipient_id: lea.id, body: 'Ciao Lea' });
  const enter = async (u, w = 393) => { const context = await browser.newContext({ viewport: { width: w, height: 852 } }); const page = await context.newPage(); await page.route('**/api/place**', r => r.fulfill({ json: { lat: 46.15, lon: 10.15 } })); await page.goto(APP); await page.getByLabel('EMAIL').fill(u.email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345'); await page.locator('form.authForm button[type=submit]').click(); await page.getByRole('button', { name: /^Apri le chat/ }).click(); return { context, page }; };
  const talk = async (page, name) => { await page.locator('.chatRow, button', { hasText: name }).first().click(); await page.locator('.chatBar textarea').waitFor(); };
  const attach = async (page, file) => { await page.getByRole('button', { name: 'Manda una foto' }).click(); const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Scegli dalla libreria' }).click()]); await fc.setFiles(file); const d = page.getByRole('dialog', { name: 'Manda a Ivo' }); await d.waitFor(); return d; };
  const l = await enter(lea), i = await enter(ivo); await talk(l.page, 'Ivo'); await talk(i.page, 'Lea');
  // One message: the photo and its words, and the city read from them before it goes.
  let d = await attach(l.page, EXIF_PHOTO); await d.getByRole('button', { name: 'Dove?' }).waitFor(); await d.getByLabel('Didascalia').fill('Primo giorno ad Aprica ❄️'); await d.getByRole('button', { name: 'Luogo: Aprica. Cambia' }).waitFor(); await shot(l.page, '18j-compose');
  await d.getByRole('button', { name: 'Invia' }).click(); await i.page.locator('.msg.them .capBubble', { hasText: 'Primo giorno ad Aprica' }).locator('img').waitFor({ timeout: 15000 });
  let { data: sent } = await admin.from('direct_messages').select('*').eq('sender_id', lea.id); assert.equal(sent.length, 1, 'one message'); assert.equal(sent[0].body, 'Primo giorno ad Aprica ❄️'); assert.equal(sent[0].place, 'Aprica'); assert.equal(sent[0].media_kind, 'photo');
  // A video too, with a still of itself.
  d = await attach(l.page, new URL('./fixtures/clip.webm', import.meta.url).pathname); await d.locator('video').waitFor(); await d.getByLabel('Didascalia').fill('La pista da Aprica'); await d.getByRole('button', { name: 'Invia' }).click();
  await i.page.getByRole('button', { name: 'Video di Lea' }).click({ timeout: 20000 }); await i.page.waitForFunction(() => document.querySelector('.photoViewer video')?.currentTime > 0, null, { timeout: 10000 }); await i.page.getByRole('button', { name: 'Chiudi' }).click(); await shot(i.page, '18k-captions');
  // One kept off the map.
  d = await attach(l.page, EXIF_PHOTO); await d.getByLabel('Didascalia').fill('Segreto di Aprica'); await d.getByRole('button', { name: 'Non metterla sulla mappa' }).click(); await d.getByRole('button', { name: 'Invia' }).click(); await i.page.locator('.capBubble', { hasText: 'Segreto' }).locator('img').waitFor({ timeout: 15000 });
  // Just talking: a place named, and one agreed on without sending any discovery.
  const say = async (page, t) => { const b = page.locator('.chatBar textarea'); await b.fill(t); await b.press('Enter'); await page.locator('.msg.me.sending').waitFor({ state: 'detached', timeout: 10000 }); };
  await say(l.page, 'Ieri cena all’Osteria del Lupo, buonissima'); await say(l.page, 'Sabato andiamo al rifugio Cristina?'); await i.page.getByText('Sabato andiamo al rifugio Cristina?').waitFor(); await say(i.page, 'Sì!'); await toast(i.page, '«Rifugio Cristina» è in «Aprica»');
  // On his map: Aprica, with the photo, the video, the restaurant, the hut; the secret one is not there.
  await i.page.goto(APP); await i.page.getByRole('button', { name: /^Apri le chat/ }).click(); await i.page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); const map = i.page.getByRole('region', { name: 'La vostra mappa' });
  await map.getByRole('button', { name: 'Aprica, 1 tua scoperta · 3 ricordi dalle chat' }).waitFor({ timeout: 15000 }); await i.page.waitForTimeout(2500); await shot(i.page, '18l-memory-map'); await map.getByRole('button', { name: /^Aprica, 1 tua/ }).click();
  // The city's page: the hut once, the restaurant named in the chat, the photo and the video; the secret is not there.
  const pl = i.page.getByRole('dialog', { name: 'Aprica: cosa sapete' }); await pl.locator('.plRow', { hasText: 'Osteria del Lupo' }).getByText('Dalla chat con Lea').waitFor(); assert.equal(await pl.locator('.plRow', { hasText: /Rifugio Cristina/i }).count(), 1);
  await pl.getByRole('button', { name: /^Video: La pista da Aprica/ }).waitFor(); assert.equal(await pl.locator('.plShot').count(), 2); await shot(i.page, '18m-place-page');
  await pl.getByRole('button', { name: 'Salva Osteria del Lupo' }).click(); await toast(i.page, '«Osteria del Lupo» è in «Aprica»'); await pl.getByRole('button', { name: 'Salva Osteria del Lupo' }).waitFor({ state: 'detached' });
  // A photo opens full screen, right there, and says whose it is and who can see it.
  await pl.getByRole('button', { name: /^Foto: Primo giorno ad Aprica/ }).click(); const st = i.page.getByRole('dialog', { name: /^I tuoi posti a/ }); await st.getByRole('heading', { name: /Primo giorno/ }).waitFor(); await st.locator('.stSlide.photo img').waitFor(); await st.getByText('Tu e Lea').waitFor(); await st.getByText(/solo per voi due/).waitFor(); await shot(i.page, '18n-memory-photo'); await st.getByRole('button', { name: 'Chiudi' }).click();
  await pl.getByRole('button', { name: 'Chiudi' }).click();
  const { data: col } = await admin.from('collections').select('id').eq('owner_id', ivo.id).eq('name', 'Aprica').single(); assert.deepEqual((await admin.from('items').select('title').eq('collection_id', col.id)).data.map(x => x.title).sort(), ['Osteria del Lupo', 'Rifugio Cristina']);
  // A friend of hers who is not in that chat: nothing.
  const z = await enter(zoe, 320); await z.page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); await z.page.waitForTimeout(2500); assert.equal(await z.page.getByRole('button', { name: /^Aprica/ }).count(), 0); assert.equal(await z.page.locator('.fmSpot').count(), 0); await z.page.getByRole('button', { name: 'Cerca un luogo' }).click(); assert.equal(await z.page.locator('.placesSheet .plCity').count(), 0); await z.page.getByRole('dialog', { name: 'Tutti i luoghi' }).getByRole('button', { name: 'Chiudi' }).click();
  // Three stills and one video, nothing else, in their private folder.
  const files = async () => (await admin.storage.from('chat').list(`${lea.id}/${ivo.id}`)).data.length; assert.equal(await files(), 4);
  for (const c of [l, i, z]) await c.context.close(); for (const x of [lea, ivo, zoe]) await admin.auth.admin.deleteUser(x.id);
});

test('Per te: what you miss and a friend has, a space for two, a friend on a trip, then the news', async () => {
  const mk = async (k, name) => { const email = `mx${k}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); await admin.from('profiles').upsert({ id: data.user.id, handle: `mx${k}${run}`, display_name: `${name} Test`, first_name: name, last_name: 'Test', gender: 'altro' }); return { id: data.user.id, email }; };
  const lia = await mk('a', 'Lia'), elio = await mk('b', 'Elio');
  const box = async id => (await admin.from('collections').select('id').eq('owner_id', id).eq('name', 'Idee').maybeSingle()).data || (await admin.from('collections').insert({ owner_id: id, name: 'Idee' }).select('id').single()).data;
  const put = async (id, title) => { const r = await admin.from('items').insert({ owner_id: id, title, note: '', category: 'Luoghi', collection_id: (await box(id)).id, url: `https://mx.e2e.invalid/${encodeURIComponent(title)}` }); assert.ok(!r.error, r.error?.message); };
  for (const t of ['Osteria uno, Lisbona', 'Ristorante due, Lisbona', 'Bar tre, Lisbona']) await put(lia.id, t);
  for (const t of ['Hotel Alfama, Lisbona', 'Hotel Belém, Lisbona', 'Un bar a Roma']) await put(elio.id, t);
  await admin.from('connections').insert({ requester_id: lia.id, addressee_id: elio.id, status: 'accepted' });
  await admin.from('world_shares').upsert({ owner_id: elio.id, grantee_id: lia.id, scope: 'all', can_save: true }, { onConflict: 'owner_id,grantee_id' });
  await admin.from('whereabouts').upsert({ user_id: elio.id, place: 'Roma', mode: 'going', expires_at: new Date(Date.now() + 86400000).toISOString() });
  const context = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } }); await context.addInitScript(() => localStorage.setItem('mt.perte', '1')); const page = await context.newPage();
  await page.route('**/api/foryou**', r => r.fulfill({ json: { cards: [{ kind: 'news', topic: 'Lisbona', rank: 1, title: 'Lisbona, riapre lo storico tram', url: 'https://news.example.com/tram', source: 'Corriere', at: Date.now() - 60000 }] } }));
  await page.goto(APP); await page.getByLabel('EMAIL').fill(lia.email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345'); await page.locator('form.authForm button[type=submit]').click();
  const card = page.locator('.rdBook > .rediscover'); const next = async () => { await page.getByRole('button', { name: 'Avanti: la prossima scheda' }).click(); await page.locator('.rdBook.flipping').waitFor({ state: 'detached', timeout: 4000 }); };
  // What is missing: restaurants of yours, a hotel of Elio's.
  await card.getByText('Lisbona · dove dormire').waitFor({ timeout: 15000 }); await card.getByText('Hai 3 posti dove mangiare. Questo lo ha salvato Elio').waitFor(); await shot(page, '29b-per-te-manca');
  await next(); await card.getByText('Tu ed Elio').waitFor(); await card.getByText('5 posti a Lisbona, tra i tuoi e i suoi. Ne fate un piano?').waitFor(); await card.getByText('3 tuoi, 2 di Elio').waitFor(); await shot(page, '29c-per-te-insieme');
  await next(); await card.getByText('Lisbona, riapre lo storico tram').waitFor();
  await next(); await card.getByText('Elio va a Roma').waitFor(); await card.getByText('Lo ha salvato Elio').waitFor();
  for (const w of [320, 820]) { await page.setViewportSize({ width: w, height: 852 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); } await page.setViewportSize({ width: 393, height: 852 });
  // Saved with the friend's permission: it is yours now, and the card is gone.
  await next(); await card.getByText('Lisbona · dove dormire').waitFor(); await card.getByRole('button', { name: 'Scrivi a Elio' }).waitFor();
  const hotel = await card.locator('.rdTitle').innerText(); await card.getByRole('button', { name: 'Salva', exact: true }).click(); await toast(page, 'Salvata nelle tue scoperte');
  await card.getByText('Lisbona · dove dormire').waitFor({ state: 'detached' });
  assert.equal((await admin.from('items').select('id').eq('owner_id', lia.id).eq('title', hotel)).data.length, 1);
  // The space for two: the page comes filled in, nothing is made before the button.
  for (let k = 0; k < 4 && !await card.getByText('Tu ed Elio').count(); k++) await next();
  await card.getByRole('button', { name: 'Crea lo spazio' }).click(); await page.getByText(/^Dentro, i tuoi \d posti a Lisbona$/).waitFor(); assert.equal(await page.getByLabel('Nome dello spazio').inputValue(), 'Lisbona'); await shot(page, '29d-per-te-spazio');
  assert.equal((await admin.from('worlds').select('id').eq('owner_id', lia.id)).data?.length || 0, 0);
  await page.getByRole('button', { name: 'Crea e invita Elio' }).click(); await toast(page, /Lo spazio è pronto/);
  const { data: w } = await admin.from('worlds').select('id, name').eq('owner_id', lia.id).single(); const { data: inside } = await admin.from('world_items').select('title').eq('world_id', w.id); assert.ok(inside.length >= 3, 'your places are in it: ' + inside.length);
  await context.close(); for (const u of [lia, elio]) await admin.auth.admin.deleteUser(u.id);
});
test('The map as a shared memory: every city in one list, its page with what friends know, a space made from it', async () => {
  const mk = async name => { const k = name.toLowerCase(); const email = `at${k}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); await admin.from('profiles').upsert({ id: data.user.id, handle: `at${k}${run}`, display_name: `${name} Test`, first_name: name, last_name: 'Test', gender: 'altro' }); return { id: data.user.id, email }; };
  const [ada, leo, tom] = [await mk('Ada'), await mk('Leo'), await mk('Tom')]; const context = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } }); const page = await context.newPage();
  await admin.from('connections').insert([leo, tom].map(x => ({ requester_id: x.id, addressee_id: ada.id, status: 'accepted', responded_at: new Date().toISOString() })));
  await admin.from('world_shares').upsert({ owner_id: leo.id, grantee_id: ada.id, scope: 'all', can_save: true }, { onConflict: 'owner_id,grantee_id' }); // Tom shares nothing
  const cities = ['Roma', 'Napoli', 'Firenze', 'Torino', 'Bologna', 'Venezia', 'Parigi', 'Londra', 'Madrid', 'Berlino', 'Vienna', 'Praga'];
  const place = (o, title, extra = {}) => ({ owner_id: o.id, title, category: 'Luoghi', ...extra }); const url = 'https://ramiro.example/';
  const put = async l => { const { error } = await admin.from('items').insert(l); assert.equal(error, null); };
  await put([...cities.map(c => place(ada, `Trattoria del centro, ${c}`)), place(ada, 'Cervejaria Ramiro, Lisbona', { url }), place(ada, 'Museo del fado, Lisbona', { url: null })]);
  await put([place(leo, 'Ramiro a Lisbona', { url }), place(leo, 'Taberna das Flores, Lisbona', { url: 'https://taberna.example/' }), place(leo, 'Hotel Memmo, Lisbona', { url: null })]); await put([place(tom, 'Bar segreto a Lisbona')]);
  await admin.from('whereabouts').upsert({ user_id: ada.id, place: 'Lisbona', mode: 'going', starts_on: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10), expires_at: new Date(Date.now() + 40 * 864e5).toISOString() });
  await page.route('**/api/place**', r => r.fulfill({ json: { lat: 38.72, lon: -9.14 } })); await page.goto(APP); await page.getByLabel('EMAIL').fill(ada.email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345'); await page.locator('form.authForm button[type=submit]').click();
  await page.getByRole('button', { name: /^Apri le chat/ }).click({ timeout: 15000 }); await page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); const map = page.getByRole('region', { name: 'La vostra mappa' });
  // Near cities stand together with their number, and one row leads to all of them.
  await map.locator('.fmSpot.many').first().waitFor({ timeout: 15000 }); await map.getByRole('button', { name: /^Cerca un luogo 13 luoghi, \d nazioni$/ }).click();
  const list = page.getByRole('dialog', { name: 'Tutti i luoghi' }); await list.locator('.plCity').nth(12).waitFor(); assert.match(await list.locator('.plCity').first().innerText(), /^Lisbona\nCi vai dal/); await shot(page, '30a-places');
  await list.getByLabel('Cerca un paese, una città o un amico').fill('leo'); assert.equal(await list.locator('.plCity').count(), 1);
  // Any city in the world, even one nobody has been to: its page, and what to do with it.
  await list.getByLabel('Cerca un paese, una città o un amico').fill('Oslo'); await list.getByRole('button', { name: 'Oslo', exact: true }).click(); const oslo = page.getByRole('dialog', { name: 'Oslo: cosa sapete' }); await oslo.getByText('Ancora niente qui, né tuo né dei tuoi amici').waitFor();
  for (const name of ['Aggiungi un posto', 'Andiamoci insieme', 'Chiedi agli amici']) await oslo.getByRole('button', { name }).waitFor(); await page.waitForTimeout(900); await shot(page, '30a2-anywhere'); await oslo.getByRole('button', { name: 'Chiudi' }).click(); await map.getByRole('button', { name: /^Cerca un luogo/ }).click(); // back to what is in sight, and to the search
  await list.getByLabel('Cerca un paese, una città o un amico').fill('lisb'); await list.locator('.plCity').click();
  // One city: the same place once with both on it, what a friend adds, nothing from who does not share.
  const pl = page.getByRole('dialog', { name: 'Lisbona: cosa sapete' }); await pl.getByText('Salvato da te e Leo').waitFor(); assert.equal(await pl.locator('.plRow', { hasText: 'Ramiro' }).count(), 1); await pl.getByRole('heading', { name: 'Dove dormire 1' }).waitFor(); assert.equal(await pl.getByText('Bar segreto').count(), 0);
  await page.waitForTimeout(900); await shot(page, '30b-place'); for (const w of [320, 820]) { await page.setViewportSize({ width: w, height: 852 }); assert.ok(await pl.evaluate(e => e.scrollWidth <= e.clientWidth), `no sideways scroll at ${w}`); } await page.setViewportSize({ width: 393, height: 852 });
  await pl.getByRole('button', { name: 'Salva Taberna das Flores, Lisbona' }).click(); await toast(page, /Taberna das Flores/); await pl.locator('.plRow', { hasText: 'Taberna das Flores' }).getByText('Salvato da te e Leo').waitFor();
  // «Andiamoci insieme» is a message to a person: no space is made until they say yes.
  await pl.getByRole('button', { name: 'Andiamoci con Leo' }).click(); const inv = page.getByRole('dialog', { name: 'Con chi?' }); assert.equal(await inv.getByLabel('Il tuo invito').inputValue(), 'Andiamo a Lisbona insieme?'); assert.equal(await inv.getByRole('checkbox', { name: 'Leo Test' }).getAttribute('aria-checked'), 'true'); await shot(page, '30b2-invite');
  await inv.getByRole('button', { name: 'Manda l’invito' }).click(); await toast(page, /^Invito mandato/); assert.equal((await admin.from('worlds').select('id').eq('owner_id', ada.id)).data.length, 0);
  // Leo sees two answers under the message; the yes is a message too.
  const c2 = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } }); const lp = await c2.newPage(); lp.setDefaultTimeout(15000); await lp.goto(APP); await lp.getByLabel('EMAIL').fill(leo.email); await lp.getByLabel('PASSWORD').fill('Fy-pass-12345'); await lp.locator('form.authForm button[type=submit]').click();
  await lp.getByRole('button', { name: /^Apri le chat/ }).click(); await lp.locator('.chatRow', { hasText: 'Ada' }).click(); await lp.getByRole('button', { name: 'Non posso' }).waitFor(); await shot(lp, '30b3-invited'); await lp.getByRole('button', { name: 'Ci sto' }).click(); await lp.getByRole('button', { name: 'Ci sto' }).waitFor({ state: 'detached' });
  await c2.close();
  // From the yes, a space with both people and what each has there: nothing is made before the button.
  await page.getByRole('tab', { name: /^Conversazioni/ }).click(); await page.locator('.chatRow', { hasText: 'Leo' }).click(); await page.getByRole('button', { name: 'Crea lo spazio «Lisbona»' }).click({ timeout: 30000 }); await page.getByText('Dentro, 4 posti: 3 tuoi e 1 di Leo').waitFor(); assert.equal(await page.getByLabel('Nome dello spazio').inputValue(), 'Lisbona'); await shot(page, '30b4-from-yes');
  await page.getByRole('button', { name: 'Crea e invita Leo' }).click(); await toast(page, /Lo spazio è pronto/); const { data: w } = await admin.from('worlds').select('id').eq('owner_id', ada.id).single(); assert.equal((await admin.from('world_items').select('id').eq('world_id', w.id)).data.length, 4);
  // The space knows its city: one tap and it is on the map.
  await page.getByRole('button', { name: 'Vedi Lisbona sulla mappa' }).click(); await pl.getByRole('button', { name: 'Apri «Lisbona»' }).waitFor(); await pl.getByRole('button', { name: 'Chiudi' }).click();
  // A second yes finds the space already there: one tap to let that person in, never on its own.
  for (const [f, to, body] of [[ada, tom, 'Andiamo a Lisbona insieme?'], [tom, ada, 'Volentieri!']]) assert.equal((await admin.from('direct_messages').insert({ sender_id: f.id, recipient_id: to.id, body })).error, null);
  await page.getByRole('button', { name: /^Apri le chat/ }).click(); await page.getByRole('tab', { name: /^Conversazioni/ }).click(); await page.locator('.chatRow', { hasText: 'Tom' }).click(); await page.getByRole('button', { name: 'Invita in «Lisbona»' }).click({ timeout: 30000 }); await toast(page, 'Invito in «Lisbona» mandato'); assert.equal((await admin.from('world_members').select('user_id').eq('world_id', w.id).eq('user_id', tom.id)).data.length, 1);
  // A new one: Lisbon has its space now, so it is no longer among the ideas; the friends' question starts from the city.
  await page.getByRole('button', { name: 'Crea uno spazio condiviso' }).click(); await page.getByRole('heading', { name: 'Nuovo spazio' }).waitFor(); await page.waitForTimeout(600); assert.equal(await page.locator('.smIdeas .plCity', { hasText: 'Lisbona' }).count(), 0); await shot(page, '30c-new-space');
  await page.getByRole('button', { name: /^Apri le chat/ }).click(); await page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); await page.getByRole('button', { name: /^Cerca un luogo/ }).click(); await list.locator('.plCity').first().click(); await pl.getByRole('button', { name: 'Apri «Lisbona»' }).waitFor(); await pl.getByRole('button', { name: /chiedi agli amici$/i }).click(); const ask = page.getByRole('dialog', { name: 'Chiedi a' }); assert.match(await ask.getByLabel('La tua domanda').inputValue(), /^Vado a Lisbona: mi consigli .+\?$/); await shot(page, '30d-ask');
  await ask.getByLabel('La tua domanda').fill('Vado a Lisbona: dove si sente il fado?'); await ask.getByRole('checkbox', { name: 'Leo Test' }).click(); await ask.getByRole('button', { name: 'Manda', exact: true }).click(); await toast(page, 'Mandata');
  const { data: q } = await admin.from('direct_messages').select('recipient_id, body, forwarded').eq('sender_id', ada.id).like('body', 'Vado%'); assert.deepEqual(q, [{ recipient_id: leo.id, body: 'Vado a Lisbona: dove si sente il fado?', forwarded: false }]);
  await context.close(); for (const u of [ada, leo, tom]) await admin.auth.admin.deleteUser(u.id);
});
test('Provato and all your places at once: two words for friends, one tap to give, one tap to keep', async () => {
  const mk = async name => { const k = name.toLowerCase(); const email = `gv${k}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); await admin.from('profiles').upsert({ id: data.user.id, handle: `gv${k}${run}`, display_name: `${name} Test`, first_name: name, last_name: 'Test', gender: 'altro' }); return { id: data.user.id, email }; };
  const [gio, rea] = [await mk('Gio'), await mk('Rea')]; const browser = people.alice.page.context().browser();
  await admin.from('connections').insert({ requester_id: gio.id, addressee_id: rea.id, status: 'accepted', responded_at: new Date().toISOString() });
  await admin.from('world_shares').upsert({ owner_id: gio.id, grantee_id: rea.id, scope: 'all', can_save: false }, { onConflict: 'owner_id,grantee_id' });
  const put = async l => { const { error } = await admin.from('items').insert(l); assert.equal(error, null); };
  await put(['Trattoria Masuelli, Milano', 'Fondazione Prada, Milano', 'Pasticceria Marchesi, Milano'].map(title => ({ owner_id: gio.id, title, category: 'Luoghi' }))); await put([{ owner_id: gio.id, title: 'Milano, sciopero dei treni', url: 'https://www.corriere.it/cronache/26_dicembre_30/sciopero.shtml', category: 'Pagine' }]);
  await admin.from('whereabouts').upsert({ user_id: rea.id, place: 'Milano', mode: 'going', starts_on: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), expires_at: new Date(Date.now() + 9 * 864e5).toISOString() });
  const enter = async u => { const context = await browser.newContext({ viewport: { width: 393, height: 852 } }); const page = await context.newPage(); await page.goto(APP); await page.getByLabel('EMAIL').fill(u.email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345'); await page.locator('form.authForm button[type=submit]').click(); await page.getByRole('button', { name: /^Apri le chat/ }).click({ timeout: 15000 }); return { context, page }; };
  const city = async page => { await page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); await page.getByRole('button', { name: /^Cerca un luogo/ }).click(); await page.getByRole('dialog', { name: 'Tutti i luoghi' }).locator('.plCity', { hasText: 'Milano' }).click(); return page.getByRole('dialog', { name: 'Milano: cosa sapete' }); };
  const g = await enter(gio); const pl = await city(g.page);
  // Been there: a tap, and a few words that whoever sees the place will read. Threats and hate do not pass.
  await pl.getByRole('button', { name: 'Segna come provato: Trattoria Masuelli' }).click(); const how = g.page.getByRole('dialog', { name: 'Com’era?' });
  await how.getByLabel('Due parole per chi ci andrà').fill('Se vieni ti accoltello'); await how.getByRole('button', { name: 'Fatto' }).click(); await toast(g.page, 'Queste parole non sono ammesse'); assert.ok(await g.page.locator('.toast').evaluate(t => +getComputedStyle(t).zIndex > +getComputedStyle(document.querySelector('.triedOv')).zIndex), 'the notice is above the sheet');
  await how.getByLabel('Due parole per chi ci andrà').fill('Prendi la cotoletta, prenota il venerdì'); await shot(g.page, '31a-tried'); await how.getByRole('button', { name: 'Fatto' }).click(); await toast(g.page, 'Lo leggerà chi vede questa scoperta'); await pl.getByText('Tu: «Prendi la cotoletta, prenota il venerdì»').waitFor();
  const tried = async () => (await admin.from('items').select('done_at, done_note').eq('owner_id', gio.id).eq('title', 'Trattoria Masuelli, Milano').single()).data; let row = await tried(); assert.ok(row.done_at); assert.equal(row.done_note, 'Prendi la cotoletta, prenota il venerdì');
  // Skipping the words is fine, and it can go back to «da provare».
  await pl.getByRole('button', { name: 'Segna come provato: Fondazione Prada' }).click(); await how.getByRole('button', { name: 'Chiudi' }).click(); await pl.getByRole('button', { name: 'Provato: Fondazione Prada' }).click(); await how.getByRole('button', { name: 'Rimetti tra quelle da provare' }).click(); await toast(g.page, 'Di nuovo da provare'); await pl.getByRole('button', { name: 'Segna come provato: Fondazione Prada' }).waitFor(); await shot(g.page, '31b-place-tried');
  // Rea is going to Milan: all the places, already ticked; not the piece of news.
  await pl.getByRole('button', { name: 'Consiglia i tuoi posti a Rea' }).click(); const give = g.page.getByRole('dialog', { name: 'Consiglia a Rea' }); await give.getByText('«Prendi la cotoletta, prenota il venerdì»').waitFor(); assert.equal(await give.getByRole('checkbox', { checked: true }).filter({ hasText: /Masuelli|Prada|Marchesi/ }).count(), 3); assert.equal(await give.getByText(/sciopero/).count(), 0);
  await give.getByLabel('Aggiungi due parole').fill('I miei preferiti'); await shot(g.page, '31c-give'); for (const w of [320, 820]) { await g.page.setViewportSize({ width: w, height: 852 }); assert.ok(await give.evaluate(e => e.scrollWidth <= e.clientWidth), `no sideways scroll at ${w}`); } await g.page.setViewportSize({ width: 393, height: 852 });
  await give.getByRole('button', { name: 'Manda 3 posti a Rea' }).click(); await toast(g.page, '3 posti mandati a Rea');
  const { data: sent } = await admin.from('thoughts').select('message, allow_save, allow_ai_export').eq('sender_id', gio.id); assert.equal(sent.length, 3); assert.ok(sent.every(t => t.message === 'I miei preferiti' && t.allow_save && !t.allow_ai_export));
  // Already given: they are not offered again, and the chat says so.
  await pl.getByRole('button', { name: 'Consiglia i tuoi posti a Rea' }).waitFor({ state: 'detached' });
  await g.page.goto(APP); await g.page.getByRole('button', { name: /^Apri le chat/ }).click({ timeout: 15000 }); await g.page.locator('.chatRow', { hasText: 'Rea' }).first().click(); await g.page.locator('.friendWhere', { hasText: 'Hai già mandato 3 posti' }).waitFor(); await g.page.getByRole('button', { name: 'Consiglia un posto' }).click(); const more = g.page.getByRole('dialog', { name: 'Manda le tue scoperte' }); assert.equal(await more.getByLabel('Cerca nelle tue scoperte').inputValue(), 'Milano', 'one more can always be given');
  // Rea: one notice for the three, one message in the chat, one tap to keep them all in «Milano».
  const r = await enter(rea); await r.page.getByRole('button', { name: /^Notifiche/ }).click(); await r.page.getByText('ti ha mandato 3 scoperte').waitFor(); await shot(r.page, '31d-notice'); await r.page.goto(APP); await r.page.getByRole('button', { name: /^Apri le chat/ }).click({ timeout: 15000 });
  await r.page.locator('.chatRow', { hasText: 'Gio' }).first().click(); await r.page.getByRole('button', { name: 'Salva tutti in «Milano»' }).click(); await toast(r.page, '3 posti in «Milano»'); assert.ok(await r.page.locator('.chatRail').evaluate(e => new Set([...e.children].map(c => Math.round(c.getBoundingClientRect().top))).size === 1 && document.documentElement.scrollWidth <= innerWidth), 'one line that scrolls sideways, inside the screen'); await r.page.locator('.takeAll').waitFor({ state: 'detached' }); await shot(r.page, '31e-taken');
  const { data: col } = await admin.from('collections').select('id').eq('owner_id', rea.id).eq('name', 'Milano').single(); assert.equal((await admin.from('items').select('id, done_note').eq('collection_id', col.id)).data.filter(i => i.done_note === '').length, 3, 'copies do not carry the words of who gave them');
  // On Rea's map the words are Gio's, next to the place.
  await r.page.goto(APP); await r.page.getByRole('button', { name: /^Apri le chat/ }).click({ timeout: 15000 }); const mi = await city(r.page); await mi.getByText('Gio: «Prendi la cotoletta, prenota il venerdì»').waitFor(); await shot(r.page, '31f-words');
  for (const c of [g, r]) await c.context.close(); for (const u of [gio, rea]) await admin.auth.admin.deleteUser(u.id);
});
test('Per te: suggestions around what you save, saved or dismissed; Combina con plans collections in sequence', async () => {
  const email = `fy.${run}@e2e.morethere.local`;
  const { data } = await admin.auth.admin.createUser({ email, password: 'Fy-pass-12345', email_confirm: true }); const id = data.user.id;
  await admin.from('profiles').upsert({ id, handle: `fy${run}`, display_name: 'Fede Test', first_name: 'Fede', last_name: 'Test', gender: 'altro' });
  let { data: idee } = await admin.from('collections').select('id').eq('owner_id', id).eq('name', 'Idee').maybeSingle();
  if (!idee) idee = (await admin.from('collections').insert({ owner_id: id, name: 'Idee' }).select('id').single()).data;
  const alb = (await admin.from('collections').insert({ owner_id: id, name: 'Alberghi', position: 2 }).select('id').single()).data;
  // Links: only public material (a saved link's title) becomes a topic, never a note of your own (F01–F08).
  const mk = (title, col) => ({ owner_id: id, title, note: '', category: 'Appunti', collection_id: col.id, url: `https://fy.e2e.invalid/${encodeURIComponent(title)}` });
  await admin.from('items').insert([mk('Rolex Daytona, il cronografo più amato', idee), mk('Rolex Submariner in acciaio', idee), mk('Sport watches #rolex', idee), mk('Hotel Lutetia Parigi', alb)]);
  await admin.from('whereabouts').upsert({ user_id: id, place: 'Como', mode: 'here', expires_at: new Date(Date.now() + 86400000).toISOString() });
  const mate = (await admin.auth.admin.createUser({ email: `fymate.${run}@e2e.morethere.local`, password: 'Fy-pass-12345', email_confirm: true })).data.user.id;
  await admin.from('profiles').upsert({ id: mate, handle: `fymate${run}`, display_name: 'Elio Amico', first_name: 'Elio', last_name: 'Amico', gender: 'altro' });
  const conn = await admin.from('connections').insert({ requester_id: id, addressee_id: mate, status: 'accepted' }); assert.ok(!conn.error, conn.error?.message);
  const context = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } }); await context.addInitScript(() => localStorage.setItem('mt.perte', '1'));
  const page = await context.newPage();
  let asked = ''; let askedCity = '';
  await page.route('**/api/foryou**', r => { const q = new URL(r.request().url()).searchParams; asked = q.get('t'); askedCity = q.get('city'); r.fulfill({ json: { cards: [
    { kind: 'place', title: 'Osteria del Gallo', url: 'https://osteriadelgallo.example', text: 'Osteria · cucina del territorio · Via Vitani 16', city: 'Como', source: 'OpenStreetMap' },
    { kind: 'news', topic: 'Rolex', title: 'Rolex, i nuovi modelli a Ginevra', url: 'https://news.example.com/rolex', source: 'Il Sole 24 ORE', at: Date.now() - 60000 },
    { kind: 'news', topic: 'Rolex', title: 'Rolex, il nuovo Daytona', url: 'https://news.example.com/rolex2', source: 'Corriere', at: Date.now() - 120000 },
    { kind: 'news', topic: 'Rolex', title: 'Rolex, la notizia di ieri', url: 'https://news.example.com/ieri', source: 'Il Sole 24 ORE', at: Date.now() - 2 * 86400000 },
  ] } }); });
  await page.goto(APP);
  await page.getByLabel('EMAIL').fill(email); await page.getByLabel('PASSWORD').fill('Fy-pass-12345');
  await page.locator('form.authForm button[type=submit]').click();
  const card = page.getByRole('region', { name: 'Per te' });
  // Only today's news that follows what you save: no places from the internet, no city sent.
  await card.getByText('Rolex, i nuovi modelli a Ginevra').waitFor({ timeout: 15000 });
  assert.match(asked, /Rolex/, 'the subject you follow is sent: ' + asked);
  assert.ok(!askedCity, 'no city is sent');
  assert.equal(await card.getByText('Osteria del Gallo').count(), 0, 'no places from the internet');
  assert.equal(await card.getByText('Rolex, la notizia di ieri').count(), 0, 'only today\'s news');
  // The next one turns like the page of a book, and every page has the same size.
  const book = page.locator('.rdBook'); const top = book.locator(':scope > .rediscover');
  const one = await top.boundingBox();
  await book.getByRole('button', { name: 'Avanti: la prossima scheda' }).click();
  await page.locator('.rdBook.flipping .rdPage').waitFor();
  await page.locator('.rdBook.flipping').waitFor({ state: 'detached', timeout: 3000 });
  await top.getByText('Rolex, il nuovo Daytona').waitFor();
  const two = await top.boundingBox();
  assert.equal(`${Math.round(one.width)}x${Math.round(one.height)}`, `${Math.round(two.width)}x${Math.round(two.height)}`);
  await shot(page, '29-per-te');
  await card.getByText('2 di 2').waitFor();
  // Why it is here: the discoveries of yours behind it, one tap away.
  await card.getByRole('button', { name: /^Hai salvato 3 scoperte su Rolex/ }).click();
  await page.locator('.detailPage').waitFor(); await page.locator('.backBtn').click();
  await top.getByText('Rolex, il nuovo Daytona').waitFor();
  // Sent to a friend: it lands in the chat with its link.
  await card.getByRole('button', { name: 'Manda a un amico' }).click();
  const send = page.getByRole('dialog', { name: 'Manda a' }); await send.getByRole('checkbox', { name: 'Elio Amico' }).click();
  await send.getByRole('button', { name: 'Manda', exact: true }).click(); await toast(page, 'Mandata');
  const { data: dm } = await admin.from('direct_messages').select('body, forwarded').eq('recipient_id', mate).single();
  assert.deepEqual(dm, { body: 'Rolex, il nuovo Daytona\nhttps://news.example.com/rolex2', forwarded: false });
  for (const w of [320, 820]) { await page.setViewportSize({ width: w, height: 852 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(page, `29-per-te-${w}`); }
  await page.setViewportSize({ width: 393, height: 852 });
  // Saved: it asks where it goes, joins your discoveries and leaves the carousel.
  await card.getByRole('button', { name: 'Salva', exact: true }).click();
  await leaveInIdee(page);
  // One left: nothing to turn to. Not for me: gone, and nothing takes its place: the carousel is news only.
  assert.equal(await page.getByRole('button', { name: 'Avanti: la prossima scheda' }).count(), 0);
  await card.getByRole('button', { name: 'Non mi interessa' }).click();
  await page.locator('.rdBook').waitFor({ state: 'detached' });
  assert.equal(await page.getByText('Te lo ricordi?').count(), 0);
  // Combina con: from «Idee», add «Alberghi» in one tap.
  await page.locator('.shelf', { hasText: 'Idee' }).getByText('Vedi tutto').click();
  const plus = page.getByRole('button', { name: "Combina «Idee» con un'altra raccolta" }); await shot(page, '30a-combina');
  for (const w of [320, 393]) { await page.setViewportSize({ width: w, height: 852 }); const [b, t] = [await plus.boundingBox(), await page.getByRole('button', { name: 'Togli il filtro Idee' }).boundingBox()]; assert.ok(b.x + b.width > w - 40 && b.x + b.width <= w && Math.abs(b.y + b.height / 2 - t.y - t.height / 2) < 4 && (w < 393 || b.x >= t.x + t.width), `on the filters' line, on the right, at ${w}`); }
  assert.equal(await page.getByRole('button', { name: /^Organizza/ }).count(), 0, 'inside a collection there is nothing left to organize');
  await plus.click(); await shot(page, '30b-combina-con');
  await page.getByRole('button', { name: 'Combina con Alberghi' }).click();
  await page.locator('.sectionLabel', { hasText: 'Idee → Alberghi' }).waitFor();
  const rows = await page.locator('.shelf').allInnerTexts();
  assert.match(rows[0], /^Idee/, 'the first row is the collection you started from');
  assert.match(rows[1], /^Alberghi/, 'then the one you added');
  const again = await page.getByRole('button', { name: /^Combina «Idee, Alberghi»/ }).count(); if (again) { const b = await page.locator('.combineBtn').boundingBox(); assert.ok(b.x + b.width <= 393); }
  await shot(page, '30-combina');
  await context.close();
});

test('Aggiornamenti: what came out after a saved article, on opening and on demand; only its public words leave the phone; every link is the newspaper’s own', async () => {
  const email = `upd.${run}@e2e.morethere.local`;
  const { data } = await admin.auth.admin.createUser({ email, password: 'Upd-pass-12345', email_confirm: true }); const id = data.user.id;
  await admin.from('profiles').upsert({ id, handle: `upd${run}`, display_name: 'Ugo Test', first_name: 'Ugo', last_name: 'Test', gender: 'altro' });
  let { data: idee } = await admin.from('collections').select('id').eq('owner_id', id).eq('name', 'Idee').maybeSingle();
  if (!idee) idee = (await admin.from('collections').insert({ owner_id: id, name: 'Idee' }).select('id').single()).data;
  await admin.from('collections').insert({ owner_id: id, name: 'Viaggio in Giappone' });
  await admin.from('items').insert({ owner_id: id, title: 'Rolex Daytona del 1970 all’asta', note: 'La mia nota privata su Ginevra', category: 'Appunti', collection_id: idee.id, url: 'https://news.e2e.invalid/economia/rolex-daytona-del-1970-all-asta.html' });
  const context = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } });
  const page = await context.newPage();
  const asked = [];
  await page.route('**/api/updates**', r => { asked.push(r.request().url()); const fresh = /fresh=1/.test(r.request().url()); r.fulfill({ json: { topic: 'Rolex Daytona', at: Date.now(), cards: [
    ...(fresh ? [{ title: 'Rolex Daytona, il prezzo sale ancora', url: 'https://news.example.com/nuovo', source: 'Nuovo Giornale', at: Date.now() - 5 * 60e3 }] : []),
    { title: 'Il Rolex Daytona del 1970 battuto all’asta', url: 'https://news.example.com/asta', source: 'Il Sole 24 ORE', at: Date.now() - 2 * 3600e3 },
    { title: 'La pagina che hai salvato', url: 'https://news.e2e.invalid/economia/rolex-daytona-del-1970-all-asta.html?utm_source=x', source: 'Stesso', at: Date.now() - 60e3 },
  ] } }); });
  await page.goto(APP);
  await page.getByLabel('EMAIL').fill(email); await page.getByLabel('PASSWORD').fill('Upd-pass-12345');
  await page.locator('form.authForm button[type=submit]').click();
  // The search bar finds a collection by its name, even an empty one, first and whole.
  await page.getByLabel('Cerca o incolla un link').fill('giappo');
  await page.locator('.shelf .shelfHead', { hasText: 'Viaggio in Giappone' }).waitFor({ timeout: 15000 });
  await shot(page, '31a-cerca-raccolta');
  await page.getByLabel('Cerca o incolla un link').fill('');
  await page.locator('.item', { hasText: 'Rolex Daytona' }).first().locator('.itemtitle').click();
  const box = page.getByRole('region', { name: 'Aggiornamenti su questa notizia' });
  await box.getByText('Il Rolex Daytona del 1970 battuto all’asta').waitFor({ timeout: 15000 });
  assert.equal(await box.getByText('La pagina che hai salvato').count(), 0, 'the page you saved is not an update of itself');
  const go = box.locator('a.updRow').first(); assert.equal(await go.getAttribute('href'), 'https://news.example.com/asta'); assert.equal(await go.getAttribute('target'), '_blank');
  assert.match(await box.locator('.updRow').first().innerText(), /Ultimo/);
  await shot(page, '31-aggiornamenti');
  // On demand: the newest available now.
  await box.getByRole('button', { name: /Cerca l’ultimo aggiornamento/ }).click();
  await box.getByText('Rolex Daytona, il prezzo sale ancora').waitFor();
  assert.match(await box.locator('.updRow').first().innerText(), /prezzo sale ancora[\s\S]*Ultimo|Ultimo[\s\S]*prezzo sale ancora/);
  // Only the words of the headline were sent: no note, no link of yours.
  for (const u of asked) { const sp = new URL(u).searchParams; assert.deepEqual([...sp.keys()].filter(k => k !== 'fresh'), ['q', 'since']); for (const w of sp.get('q').split('|')) assert.match('Rolex Daytona del 1970 all’asta', new RegExp(w)); assert.doesNotMatch(sp.get('q'), /ginevra|nota|privata/i); }
  assert.ok(asked.some(u => /fresh=1/.test(u)));
  await context.close();
});

test('Chat: answer, react, forward, delete, one message to several people, a new group from the chat', async () => {
  const mk = async (k, first) => { const email = `${k}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Chat-pass-12345', email_confirm: true }); const id = data.user.id;
    await admin.from('profiles').upsert({ id, handle: `${k}${run}`, display_name: `${first} Test`, first_name: first, last_name: 'Test', gender: 'altro' }); return { id, email }; };
  const [nora, omar, pia] = [await mk('nora', 'Nora'), await mk('omar', 'Omar'), await mk('pia', 'Pia')];
  for (const o of [omar, pia]) await admin.from('connections').insert({ requester_id: nora.id, addressee_id: o.id, status: 'accepted', responded_at: new Date().toISOString() });
  await admin.from('direct_messages').insert({ sender_id: omar.id, recipient_id: nora.id, body: 'Trattoria Ugo, provala' });
  const browser = people.alice.page.context().browser();
  const enter = async u => { const page = await (await browser.newContext({ viewport: { width: 393, height: 852 } })).newPage(); await page.goto(APP); await page.getByLabel('EMAIL').fill(u.email); await page.getByLabel('PASSWORD').fill('Chat-pass-12345'); await page.locator('form.authForm button[type=submit]').click(); await page.getByRole('button', { name: /^Apri le chat/ }).click(); return page; };
  const page = await enter(nora); page.on('dialog', d => d.accept());
  await page.locator('.chatRow', { hasText: 'Omar' }).click();
  const hold = async text => { await page.locator('.msg .bubble', { hasText: text }).last().click({ button: 'right' }); return page.getByRole('dialog', { name: 'Messaggio', exact: true }); };
  // Answer that very message.
  await (await hold('Trattoria Ugo')).getByRole('button', { name: 'Rispondi' }).click();
  await page.getByText('Rispondi a Omar').waitFor();
  await page.getByLabel('Scrivi un messaggio').fill('Ci vado sabato'); await page.getByLabel('Scrivi un messaggio').press('Enter');
  await page.locator('.msg.me:not(.sending)', { hasText: 'Ci vado sabato' }).locator('.msgQuote', { hasText: 'Trattoria Ugo' }).waitFor();
  assert.equal(await page.locator('.replyBar').count(), 0);
  // React, and take it back.
  await (await hold('Trattoria Ugo, provala')).getByRole('button', { name: 'Cuore' }).click();
  await page.locator('.msgReacts.mine', { hasText: '❤️' }).click();
  await page.getByRole('dialog', { name: 'Messaggio', exact: true }).getByRole('button', { name: 'Cuore', pressed: true }).click();
  await page.locator('.msgReacts').waitFor({ state: 'detached' });
  // Forward to Pia: she reads the words, not who wrote them.
  await (await hold('Trattoria Ugo, provala')).getByRole('button', { name: 'Inoltra' }).click();
  const fw = page.getByRole('dialog', { name: 'Inoltra a' }); await fw.getByRole('checkbox', { name: 'Pia Test' }).click(); await fw.getByRole('button', { name: 'Inoltra', exact: true }).click();
  await toast(page, 'Inoltrato');
  const { data: copy } = await admin.from('direct_messages').select('*').eq('recipient_id', pia.id).single();
  assert.equal(copy.body, 'Trattoria Ugo, provala'); assert.equal(copy.forwarded, true); assert.equal(copy.sender_id, nora.id);
  // Delete your own message: gone for both.
  await (await hold('Ci vado sabato')).getByRole('button', { name: 'Elimina' }).click();
  await toast(page, 'Messaggio eliminato');
  await page.locator('.msg', { hasText: 'Ci vado sabato' }).waitFor({ state: 'detached' });
  assert.equal((await admin.from('direct_messages').select('id').eq('body', 'Ci vado sabato')).data.length, 0);
  // The same message to several people: one each, in their own chat.
  await page.getByRole('button', { name: /^Indietro/ }).click();
  await page.getByRole('button', { name: 'Nuova chat' }).first().click();
  await page.getByRole('button', { name: 'A più persone' }).click();
  const many = page.getByRole('dialog', { name: 'A più persone' });
  await many.getByRole('checkbox', { name: 'Omar Test' }).click(); await many.getByRole('checkbox', { name: 'Pia Test' }).click();
  await many.getByLabel('Messaggio per più persone').fill('Buon anno!');
  await many.getByRole('button', { name: 'Manda a 2 persone' }).click();
  await toast(page, 'Inviato a 2 persone');
  assert.equal((await admin.from('direct_messages').select('id').eq('sender_id', nora.id).eq('body', 'Buon anno!')).data.length, 2);
  // A group from the chat with Omar: he is already chosen; the group opens on its chat and is one of the spaces.
  await page.locator('.chatRow', { hasText: 'Omar' }).click();
  await page.getByRole('button', { name: 'Allega' }).click();
  await page.getByRole('button', { name: 'Crea un gruppo' }).click();
  const g = page.getByRole('dialog', { name: 'Nuovo gruppo' });
  await g.getByRole('checkbox', { name: 'Omar Test', checked: true }).waitFor();
  await g.getByRole('checkbox', { name: 'Pia Test' }).click(); await g.getByLabel('Nome del gruppo').fill('Capodanno');
  await g.getByRole('button', { name: 'Crea il gruppo · 3 persone' }).click();
  await toast(page, 'Gruppo creato');
  await page.getByLabel('Scrivi al gruppo').fill('Chi porta il panettone?'); await page.getByLabel('Scrivi al gruppo').press('Enter');
  await page.locator('.msg.me:not(.sending)', { hasText: 'panettone' }).waitFor();
  await page.getByRole('button', { name: /Apri Your Circle/ }).click();
  await page.getByRole('tab', { name: /^I tuoi spazi/ }).click();
  await page.locator('.spaceCard', { hasText: 'Capodanno' }).waitFor();
  // Omar joins from Circle and can report or react there too.
  const his = await enter(omar);
  await his.getByRole('button', { name: 'Apri Your Circle, 1 invito' }).click();
  await his.getByRole('tab', { name: /^I tuoi spazi/ }).click();
  await his.locator('.person', { hasText: 'Capodanno' }).getByRole('button', { name: 'Entra' }).click();
  await his.locator('.spaceCard', { hasText: 'Capodanno' }).click();
  await his.getByRole('tab', { name: /^Chat del gruppo/ }).click();
  await his.locator('.msg.them .bubble', { hasText: 'panettone' }).click({ button: 'right' });
  const hm = his.getByRole('dialog', { name: 'Messaggio', exact: true });
  await hm.getByRole('button', { name: 'Va bene' }).click();
  await his.locator('.msgReacts.mine', { hasText: '👍' }).waitFor();
  await his.locator('.msg.them .bubble', { hasText: 'panettone' }).click({ button: 'right' });
  await hm.getByRole('button', { name: 'Segnala' }).click();
  const rs = his.getByRole('dialog', { name: 'Segnala' });
  await rs.getByRole('radio', { name: /Spam/ }).click(); await rs.getByText('Blocca anche Nora Test').click();
  await rs.getByRole('button', { name: 'Invia segnalazione' }).click();
  await toast(his, 'Segnalazione inviata');
  const { data: rep } = await admin.from('reports').select('*').eq('reporter_id', omar.id).single();
  assert.equal(rep.snapshot, 'Chi porta il panettone?'); assert.equal(rep.reported_id, nora.id);
  await his.context().close(); await page.context().close();
});

test('A link saved when news went through Google News becomes the newspaper’s own on opening', async () => {
  const email = `gn.${run}@e2e.morethere.local`;
  const { data } = await admin.auth.admin.createUser({ email, password: 'Gn-pass-12345', email_confirm: true }); const id = data.user.id;
  await admin.from('profiles').upsert({ id, handle: `gn${run}`, display_name: 'Gaia Test', first_name: 'Gaia', last_name: 'Test', gender: 'altro' });
  const { data: it } = await admin.from('items').insert({ owner_id: id, title: 'Pioltello, la Procura ricorre in Cassazione', note: '', category: 'Pagine', url: 'https://news.google.com/rss/articles/CBMabc?oc=5' }).select('id').single();
  const context = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } });
  const page = await context.newPage(); const direct = 'https://www.giornale.example/cronaca/pioltello-la-procura-ricorre.html';
  await page.route('**/api/updates**', r => { const sp = new URL(r.request().url()).searchParams; r.fulfill({ json: sp.get('exact') ? { card: { title: 'Pioltello, la Procura ricorre in Cassazione', url: direct, source: 'Giornale', at: Date.now() } } : { cards: [] } }); });
  await page.goto(APP);
  await page.getByLabel('EMAIL').fill(email); await page.getByLabel('PASSWORD').fill('Gn-pass-12345');
  await page.locator('form.authForm button[type=submit]').click();
  await page.locator('.item', { hasText: 'Pioltello' }).first().locator('.itemtitle').click();
  await page.locator(`a.outlink[href="${direct}"]`).waitFor({ timeout: 15000 });
  for (let k = 0; k < 20; k++) { const { data: row } = await admin.from('items').select('url').eq('id', it.id).single(); if (row.url === direct) break; if (k === 19) assert.fail('not saved'); await page.waitForTimeout(300); }
  await context.close();
});

test('Accesso limitato: a discovery read from an anti-bot wall gets its public headline and a public «In breve»', async () => {
  const email = `wall.${run}@e2e.morethere.local`;
  const { data } = await admin.auth.admin.createUser({ email, password: 'Wall-pass-12345', email_confirm: true }); const id = data.user.id;
  await admin.from('profiles').upsert({ id, handle: `wall${run}`, display_name: 'Wanda Test', first_name: 'Wanda', last_name: 'Test', gender: 'altro' });
  let { data: idee } = await admin.from('collections').select('id').eq('owner_id', id).eq('name', 'Idee').maybeSingle();
  if (!idee) idee = (await admin.from('collections').insert({ owner_id: id, name: 'Idee' }).select('id').single()).data;
  const wallNote = "• L'accesso da questo indirizzo IP è stato limitato in automatico perché abbiamo rilevato un'attività insolita, tipica dei programmi automatici\n• Se pensi che il blocco sia un errore, completa la verifica qui sotto\n\nPerché ti interessa: Per Attivita è un momento delicato.\n\nLa mia nota";
  const { data: it } = await admin.from('items').insert({ owner_id: id, title: 'Accesso limitato', note: wallNote, category: 'Appunti', collection_id: idee.id, url: 'https://wall.e2e.invalid/cronaca/caso-garlasco-respinti-ricorsi-sempio.html' }).select('id').single();
  const context = await people.alice.page.context().browser().newContext({ viewport: { width: 393, height: 852 } });
  const page = await context.newPage();
  await page.route('**/api/preview?**', r => r.fulfill({ json: { title: 'Caso Garlasco, respinti i ricorsi degli ex avvocati di Andrea Sempio', description: '', site: 'MilanoToday', blocked: true } }));
  await page.route('**/api/digest', r => r.fulfill({ json: { points: ['Garlasco, il Riesame respinge i ricorsi degli ex legali di Sempio (Corriere Milano)', 'Pubblicato da MilanoToday il 25 dicembre 2026 (cronaca)'], why: '', base: 'Da leggere.', kind: 'read', when: '', public: true } }));
  await page.route('**/api/updates**', r => r.fulfill({ json: { cards: [] } }));
  await page.goto(APP);
  await page.getByLabel('EMAIL').fill(email); await page.getByLabel('PASSWORD').fill('Wall-pass-12345');
  await page.locator('form.authForm button[type=submit]').click();
  await page.locator('.item', { hasText: /Accesso limitato|Garlasco/ }).first().locator('.itemtitle').click();
  await page.getByRole('heading', { name: 'Caso Garlasco, respinti i ricorsi degli ex avvocati di Andrea Sempio' }).waitFor({ timeout: 15000 });
  await page.getByText('il Riesame respinge i ricorsi').waitFor({ timeout: 15000 });
  const text = await page.locator('.detailPage').innerText();
  assert.doesNotMatch(text, /indirizzo IP|programmi automatici|Per Attivita/);
  assert.match(text, /La mia nota/, 'what you wrote stays');
  await shot(page, '32-accesso-limitato');
  for (let k = 0; k < 20; k++) { const { data: row } = await admin.from('items').select('title, note').eq('id', it.id).single(); if (/Riesame/.test(row.note)) { assert.match(row.title, /^Caso Garlasco/); assert.doesNotMatch(row.note, /indirizzo IP/); break; } if (k === 19) assert.fail('not saved'); await page.waitForTimeout(500); }
  await context.close();
});

test('A space shared with a link: seen without an account, joined by signing up, then turned off', async () => {
  const email = `studio.${run}@e2e.morethere.local`;
  const { data } = await admin.auth.admin.createUser({ email, password: 'Studio-pass-123', email_confirm: true }); const id = data.user.id;
  await admin.from('profiles').upsert({ id, handle: `studio${run}`, display_name: 'Sara Studio', first_name: 'Sara', last_name: 'Studio', gender: 'altro' });
  const world = (await admin.from('worlds').insert({ owner_id: id, name: 'Casa sul lago', purpose: 'lavoro' }).select().single()).data;
  const path = `${id}/${crypto.randomUUID()}.jpg`; const up = await admin.storage.from('media').upload(path, readFileSync(PHOTO), { contentType: 'image/jpeg' }); assert.ok(!up.error, up.error?.message);
  const add = await admin.from('world_items').insert([{ world_id: world.id, added_by: id, title: 'Lampada in vetro', url: 'https://example.com/lampada', note: 'Per l’ingresso', image_path: path },
    { world_id: world.id, added_by: id, title: 'Rovere chiaro per il pavimento', note: 'Doghe larghe, finitura opaca' }]); assert.ok(!add.error, add.error?.message);
  await admin.from('world_messages').insert({ world_id: world.id, sender_id: id, body: 'Margine interno: riservato' });
  const newPage = async () => { const c = await browser.newContext({ viewport: { width: 393, height: 852 }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await c.newPage(); p.setDefaultTimeout(15000); return [c, p]; };
  const [c1, studio] = await newPage(); await studio.addInitScript(() => { navigator.share = undefined; });
  await studio.goto(APP); await studio.getByLabel('EMAIL').fill(email); await studio.getByLabel('PASSWORD').fill('Studio-pass-123');
  await studio.locator('form.authForm button[type=submit]').click();
  await studio.getByRole('button', { name: /Apri Your Circle/ }).click(); await studio.locator('[role=tab]', { hasText: 'Spazi' }).click();
  await studio.locator('.spaceCard', { hasText: 'Casa sul lago' }).click();
  await studio.getByRole('button', { name: 'Condividi con un link' }).click();
  const sheet = studio.getByRole('dialog', { name: 'Condividi con un link' });
  await sheet.getByRole('button', { name: 'Crea il link' }).click();
  await sheet.getByRole('button', { name: 'Manda il link' }).click(); await toast(studio, 'Link copiato');
  await shot(studio, '40-link-sheet');
  const link = await studio.evaluate(() => navigator.clipboard.readText()); assert.match(link, /#space=[A-Za-z0-9_-]{40,}$/);

  // The client, on another phone, without an account.
  const [c2, client] = await newPage(); await client.goto(link);
  await client.getByRole('heading', { name: 'Casa sul lago' }).waitFor(); await client.getByText('Condiviso da Sara Studio').waitFor();
  await client.getByText('Rovere chiaro per il pavimento').waitFor();
  await client.waitForFunction(() => { const i = document.querySelector('.sgImg img'); return i?.complete && i.naturalWidth > 0; });
  await client.waitForTimeout(1200); assert.equal(await client.getByText('Margine interno').count(), 0); assert.doesNotMatch(client.url(), /space=/);
  await shot(client, '41-link-guest');
  for (const [w, h] of [[320, 568], [820, 1180]]) { await client.setViewportSize({ width: w, height: h }); assert.ok(await client.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no overflow at ${w}`); await shot(client, `41-link-guest-${w}`); }
  await client.setViewportSize({ width: 393, height: 852 });
  await client.getByRole('button', { name: 'Entra e partecipa' }).click();
  await client.getByRole('heading', { name: 'Entra in «Casa sul lago».' }).waitFor(); await shot(client, '42-link-signup');
  await client.getByRole('button', { name: 'Torna allo spazio' }).click(); await client.getByRole('button', { name: 'Entra e partecipa' }).click();
  await client.getByLabel('Nome', { exact: true }).fill('Carlo'); await client.getByLabel('COGNOME').fill('Cliente'); await client.getByLabel('NOME UTENTE').fill(`cliente.${run}`);
  await client.getByText('✓ Disponibile').waitFor(); await client.getByLabel('EMAIL').fill(`cliente.${run}@e2e.morethere.local`);
  await client.getByLabel('Password', { exact: true }).fill('Cliente-pass-123'); await client.getByLabel('Ripeti la password').fill('Cliente-pass-123');
  await client.getByRole('checkbox', { name: /accetto i Termini/ }).check(); await client.getByRole('button', { name: 'Crea account' }).click();
  // Straight into the space, able to add.
  await client.locator('.spaceHero').getByRole('heading', { name: 'Casa sul lago' }).waitFor(); await client.waitForTimeout(1500);
  assert.equal(await client.locator('.overlay').count(), 0, 'nothing opens on top of the space'); await shot(client, '43-link-joined');
  assert.equal(await client.getByRole('button', { name: 'Condividi con un link' }).count(), 0, 'only its owner shares it');
  const added = await admin.from('world_members').select('status, role').eq('world_id', world.id).neq('user_id', id).single(); assert.deepEqual(added.data, { status: 'active', role: 'editor' });
  await client.reload(); await client.getByLabel('Cerca o incolla un link').waitFor(); // the link is done: the app opens as usual

  // With an account already: «Accedi» keeps the way to the space.
  const [c4, known] = await newPage(); await known.goto(link); await known.getByRole('heading', { name: 'Casa sul lago' }).waitFor(); await known.getByRole('button', { name: 'Accedi', exact: true }).click();
  await known.getByRole('heading', { name: 'Accedi a morethere.' }).waitFor(); await known.getByLabel('EMAIL').fill(`cliente.${run}@e2e.morethere.local`); await known.getByLabel('PASSWORD').fill('Cliente-pass-123');
  await known.locator('form.authForm button[type=submit]').click(); await known.locator('.spaceHero').getByRole('heading', { name: 'Casa sul lago' }).waitFor(); await c4.close();

  // Turned off: the same link shows nothing.
  studio.once('dialog', d => d.accept()); await sheet.getByRole('button', { name: 'Disattiva il link' }).click(); await sheet.getByRole('button', { name: 'Crea il link' }).waitFor();
  const [c3, late] = await newPage(); await late.goto(link); await late.getByRole('heading', { name: 'Link non più attivo' }).waitFor();
  assert.equal(await late.getByText('Casa sul lago').count(), 0);
  for (const c of [c1, c2, c3]) await c.close();
});

test('Into the city: your places and your friends’ on its streets, what is near you, and which one it is when unsure', async () => {
  const mk = async (first, last) => { const email = `${first.toLowerCase()}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'St-pass-12345', email_confirm: true }); const id = data.user.id; await admin.from('profiles').upsert({ id, handle: `${first.toLowerCase()}${run}`, display_name: `${first} ${last}`, first_name: first, last_name: last, gender: 'altro' }); return { id, email }; };
  const nora = await mk('Noemi', 'Vela'), ugo = await mk('Tancredi', 'Riva');
  await admin.from('connections').insert({ requester_id: ugo.id, addressee_id: nora.id, status: 'accepted', responded_at: new Date().toISOString() });
  await admin.from('world_shares').upsert([{ owner_id: ugo.id, grantee_id: nora.id, scope: 'all', can_save: true }, { owner_id: nora.id, grantee_id: ugo.id, scope: 'all', can_save: true }], { onConflict: 'owner_id,grantee_id' });
  const put = (o, l) => admin.from('items').insert(l.map((x, k) => ({ owner_id: o.id, category: 'Luoghi', created_at: new Date(Date.now() - k * 36e5).toISOString(), url: null, note: '', ...x })));
  assert.ok(!(await put(nora, [{ title: 'Cervejaria Ramiro, Lisbona', note: 'Per il compleanno di Ugo, sorpresa' }, { title: 'Ristorante Ponto Final, Lisbona' }, { title: 'Museo del Azulejo, Lisbona', url: 'https://www.google.com/maps/place/Museu/@38.7,-9.1,17z/data=!3m1!8m2!3d38.7248!4d-9.1137' }, { title: 'Ristorante, cena da Marta, Lisbona' }])).error);
  assert.ok(!(await put(ugo, [{ title: 'Taberna da Rua das Flores, Lisbona' }])).error);
  const SPOTS = { 'Cervejaria Ramiro': { state: 'sure', spot: { lat: 38.7202, lng: -9.1357, name: 'Cervejaria Ramiro', address: 'Avenida Almirante Reis 1, Lisbona' } }, 'Taberna da Rua das Flores': { state: 'sure', spot: { lat: 38.7101, lng: -9.1436, name: 'Taberna da Rua das Flores', address: 'Rua das Flores 103, Lisbona' } }, 'Ristorante Ponto Final': { state: 'maybe', options: [{ lat: 38.6853, lng: -9.1597, name: 'Ponto Final', address: 'Rua do Ginjal 72, Almada' }, { lat: 38.7072, lng: -9.1573, name: 'Ponto Final', address: 'Travessa da Cruz, Lisbona' }] } };
  const enter = async u => { const context = await browser.newContext({ viewport: { width: 393, height: 852 }, geolocation: { latitude: 38.71234, longitude: -9.14321, accuracy: 15 }, permissions: ['geolocation'] }); const page = await context.newPage(); page.setDefaultTimeout(15000); const asked = [], out = [];
    page.on('request', r => out.push(`${r.url()} ${r.postData() || ''}`)); await page.route('**/api/spot?**', r => { const q = new URL(r.request().url()).searchParams; asked.push(`${q.get('name')} / ${q.get('city')}`); return r.fulfill({ json: SPOTS[q.get('name')] || { state: 'none' } }); });
    await page.goto(APP); await page.getByLabel('EMAIL').fill(u.email); await page.getByLabel('PASSWORD').fill('St-pass-12345'); await page.locator('form.authForm button[type=submit]').click(); await page.getByRole('button', { name: /^Apri le chat/ }).click(); await page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); return { context, page, asked, out }; };
  const n = await enter(nora); const p = n.page; await p.getByRole('button', { name: /^Cerca un luogo/ }).click(); await p.locator('.placesSheet .plCity', { hasText: 'Lisbona' }).click();
  const city = p.getByRole('dialog', { name: 'Lisbona: cosa sapete' }); await p.getByRole('button', { name: /^Taberna da Rua das Flores, / }).waitFor(); await p.locator('.cmPin', { has: p.locator('svg') }).nth(1).waitFor();
  // What left the phone: public names and the city. Not her words, not the dinner at Marta's, not the place whose link already said where it is.
  assert.deepEqual([...new Set(n.asked)].sort(), ['Cervejaria Ramiro / Lisbona', 'Ristorante Ponto Final / Lisbona', 'Taberna da Rua das Flores / Lisbona']);
  const at = async t => (await admin.from('items').select('spot_lat, spot_lng, spot_address').eq('owner_id', nora.id).like('title', t).single()).data;
  assert.deepEqual(await at('Cervejaria%'), { spot_lat: 38.7202, spot_lng: -9.1357, spot_address: 'Avenida Almirante Reis 1, Lisbona' }); assert.equal((await at('Museo%')).spot_lat, 38.7248); assert.equal((await at('%Marta%')).spot_lat, null);
  // A pin: its row, the address and the way there.
  await city.getByRole('button', { name: /^Cervejaria Ramiro/ }).first().click(); await city.getByText('Avenida Almirante Reis 1', { exact: true }).waitFor(); assert.match(await city.getByRole('link', { name: 'Indicazioni' }).getAttribute('href'), /38\.7202,-9\.1357/); await shot(p, '50-streets');
  // «Vicino a me»: nearest first, and the position goes nowhere.
  const before = n.out.length; await p.getByRole('button', { name: 'Vicino a me' }).click(); await city.locator('.plRow', { hasText: 'Taberna da Rua das Flores' }).getByText('250 m').waitFor(); await city.locator('.plRow', { hasText: 'Cervejaria Ramiro' }).getByText('1,1 km').waitFor();
  const eat = await city.locator('.plSec', { hasText: 'Dove mangiare' }).locator('.plText strong').allInnerTexts(); assert.deepEqual(eat.slice(0, 2), ['Taberna da Rua das Flores', 'Cervejaria Ramiro']); await shot(p, '51-near'); await p.waitForTimeout(1500);
  assert.ok(!n.out.some(u => /38\.71234|9\.14321|38\.712|9\.143\b/.test(u)), 'the position never leaves the phone'); assert.ok(!n.out.slice(before).some(u => /\/api\/(where|place)/.test(u)));
  // A street touched: a place of hers right there, without asking anyone where it is.
  const seen = n.asked.length; const box = await p.locator('.worldMap').boundingBox(); await p.mouse.click(box.x + box.width * .12, box.y + box.height * .3); await p.locator('.cmDrop button').click(); const add = p.getByRole('dialog', { name: 'Aggiungi un posto' }); await add.getByLabel('Nome del posto').fill('La panchina di Nora'); await add.getByRole('button', { name: /^Salva «La panchina di Nora»/ }).click(); await city.locator('.plRow', { hasText: 'La panchina di Nora' }).waitFor();
  const bench = await at('La panchina%'); assert.ok(Math.abs(bench.spot_lat - 38.71) < .2 && Math.abs(bench.spot_lng + 9.14) < .2, 'the point is where she touched'); assert.equal(n.asked.length, seen); await shot(p, '51b-touched');
  // Two with that name: she says which.
  await city.getByRole('button', { name: 'Un posto non è ancora sulla mappa' }).click(); const which = p.getByRole('dialog', { name: 'Dov’è?' }); await which.getByText('Travessa da Cruz, Lisbona').waitFor(); await shot(p, '52-which'); await which.getByRole('button', { name: /Rua do Ginjal/ }).click(); await toast(p, 'Ora è sulla mappa'); await which.waitFor({ state: 'detached' });
  assert.deepEqual(await at('%Ponto Final%'), { spot_lat: 38.6853, spot_lng: -9.1597, spot_address: 'Rua do Ginjal 72, Almada' });
  // Not there: taken off the streets, still in the list.
  await city.locator('.plRow', { hasText: 'Cervejaria Ramiro' }).locator('.plMain').click(); await city.getByRole('button', { name: 'Non è qui' }).click(); await which.getByRole('button', { name: 'Togli dalla mappa' }).click(); await toast(p, 'Tolto dalla mappa'); assert.equal((await at('Cervejaria%')).spot_lat, null); await city.locator('.plRow', { hasText: 'Cervejaria Ramiro' }).waitFor();
  for (const [w, h] of [[320, 568], [820, 1180]]) { await p.setViewportSize({ width: w, height: h }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no overflow at ${w}`); await shot(p, `53-streets-${w}`); }
  // Ugo finds her places already on the map: nobody asks twice.
  const u = await enter(ugo); await u.page.getByRole('button', { name: 'Vicino a me' }).click(); const his = u.page.getByRole('dialog', { name: 'Lisbona: cosa sapete' }); const zone = u.page.getByRole('group', { name: 'Cosa c’è qui' });
  // From the world straight to what is around him, whatever town it is in, the nearest first.
  await zone.getByRole('heading', { name: /^\d posti qui$/ }).waitFor(); await zone.getByText(/^\d di Noemi|^1 tuo e \d di Noemi/).waitFor(); await zone.getByRole('button', { name: /^Ponto Final|Ponto Final/ }).getByText(/ km/).waitFor(); await shot(u.page, '53a-near-zone'); await zone.getByRole('button', { name: /Ponto Final/ }).click(); await his.locator('.plRow', { hasText: 'Ponto Final' }).waitFor(); assert.ok(!u.asked.some(x => /Ponto Final|Azulejo/.test(x)), 'already known'); assert.equal(await his.getByRole('button', { name: 'Non è qui' }).count(), 0);
  // From the world, coming closer and closer: past the last step he is on the streets, without touching any pin.
  await his.getByRole('button', { name: 'Chiudi' }).click(); await his.waitFor({ state: 'detached' }); await u.page.getByRole('button', { name: 'Tutto il mondo' }).click(); await u.page.getByRole('button', { name: 'Vai sui tuoi amici' }).waitFor(); await u.page.waitForTimeout(900);
  const closer = u.page.getByRole('button', { name: 'Avvicina' }); for (let k = 0; k < 14 && !(await u.page.locator('.worldMap.streets .cmPin').count()); k++) { await closer.click({ timeout: 2000 }).catch(() => {}); await u.page.waitForTimeout(480); } await u.page.locator('.worldMap.streets .cmPin').first().waitFor(); await zone.getByRole('heading', { name: /posti? qui$/ }).waitFor(); await shot(u.page, '53b-from-the-world');
  // A phone that cannot draw the map: the simple globe, and the page is there all the same.
  await n.context.close(); await u.context.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
  await u.page.reload(); await u.page.getByRole('button', { name: /^Apri le chat/ }).click(); await u.page.getByRole('tab', { name: /^Mappa degli amici/ }).click(); await u.page.locator('.fmFrame').waitFor(); await u.page.getByRole('button', { name: /^Cerca un/ }).first().click(); await u.page.locator('.placesSheet .plCity', { hasText: 'Lisbona' }).click(); await his.locator('.plRow', { hasText: 'Ponto Final' }).waitFor(); await shot(u.page, '53c-simple-globe'); await u.context.close();
});

test('Any village on the map: the one you mean when more share the name, its own page, what is around it', async () => {
  const mk = async (first, last) => { const email = `${first.toLowerCase()}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Vi-pass-12345', email_confirm: true }); const id = data.user.id; await admin.from('profiles').upsert({ id, handle: `${first.toLowerCase()}${run}`, display_name: `${first} ${last}`, first_name: first, last_name: last, gender: 'altro' }); return { id, email }; };
  const zeta = await mk('Zeta', 'Monti'), otto = await mk('Otto', 'Valli');
  await admin.from('connections').insert({ requester_id: otto.id, addressee_id: zeta.id, status: 'accepted', responded_at: new Date().toISOString() }); await admin.from('world_shares').upsert({ owner_id: otto.id, grantee_id: zeta.id, scope: 'all', can_save: true }, { onConflict: 'owner_id,grantee_id' });
  assert.equal((await admin.from('items').insert([{ owner_id: zeta.id, title: 'Osteria del Ponte', category: 'Luoghi', spot_town: 'Monticello', spot_lat: null, spot_lng: null, spot_address: '' }, { owner_id: otto.id, title: 'Bar Il Molo', category: 'Luoghi', spot_town: 'Bellagio, Como', spot_lat: 45.9874, spot_lng: 9.2617, spot_address: 'Lungolago Mazzini' }])).error, null);
  const T = (name, area, kind, lat, lng, cc = 'it') => ({ name, area, cc, kind, lat, lng }); const TOWNS = { monticello: [T('Monticello', 'Lecco', 'village', 45.708, 9.3141), T('Monticello', 'Vicenza', 'village', 45.396, 11.598), T('Monticello', 'Kentucky, Stati Uniti', 'city', 36.83, -84.85, 'us')], civenna: [T('Civenna', 'Como', 'village', 45.9414, 9.2706), T('Chiavenna', 'Sondrio', 'town', 46.32, 9.4)], bellagio: [T('Bellagio', 'Como', 'village', 45.9873, 9.2613)] };
  const context = await browser.newContext({ viewport: { width: 393, height: 852 } }); const p = await context.newPage(); p.setDefaultTimeout(15000); const asked = []; await p.route('**/api/towns?**', r => { const q = new URL(r.request().url()).searchParams.get('q'); asked.push(q); return r.fulfill({ json: { towns: TOWNS[q.toLowerCase()] || [] } }); });
  const toMap = async () => { await p.getByRole('button', { name: /^Apri le chat/ }).click(); await p.getByRole('tab', { name: /^Mappa degli amici/ }).click(); }; const find = async t => { await p.getByRole('button', { name: /^Cerca un luogo/ }).click(); await p.getByLabel('Cerca un paese, una città o un amico').fill(t); };
  await p.goto(APP); await p.getByLabel('EMAIL').fill(zeta.email); await p.getByLabel('PASSWORD').fill('Vi-pass-12345'); await p.locator('form.authForm button[type=submit]').click(); await toMap();
  // Two villages with that name in Italy: asked once, never the one across the ocean.
  await find('monti'); await p.locator('.placesSheet .plCity', { hasText: 'Monticello' }).first().click(); const m = p.getByRole('dialog', { name: 'Monticello: cosa sapete' }); const which = m.getByRole('group', { name: 'Quale Monticello?' }); await which.waitFor();
  assert.deepEqual((await which.getByRole('button').allInnerTexts()).sort(), ['Lecco', 'Vicenza']); await shot(p, '60-which-town'); await which.getByRole('button', { name: 'Vicenza' }).click(); await which.waitFor({ state: 'detached' }); await m.getByRole('heading', { name: 'Monticello Vicenza' }).waitFor(); await m.locator('.plRow', { hasText: 'Osteria del Ponte' }).waitFor();
  await p.waitForFunction(() => { const c = window.__worldMap.getCenter(); return Math.abs(c.lng - 11.598) < .1 && Math.abs(c.lat - 45.396) < .1; });
  await p.reload(); await toMap(); await find('monti'); await p.locator('.placesSheet .plCity', { hasText: 'Monticello' }).first().click(); await m.getByRole('heading', { name: 'Monticello Vicenza' }).waitFor(); assert.equal(await which.count(), 0, 'asked once'); await m.getByRole('button', { name: 'Chiudi' }).click();
  // A village nobody has been to: its page, with its province and what there is around it.
  await find('Civenna'); await p.locator('.placesSheet .plCity', { hasText: 'Civenna' }).click(); const c = p.getByRole('dialog', { name: 'Civenna: cosa sapete' }); await c.getByRole('heading', { name: 'Civenna Como' }).waitFor(); await c.getByRole('heading', { name: 'Nei dintorni' }).waitFor(); await c.getByRole('button', { name: /Bar Il Molo/ }).getByText('5,2 km').waitFor(); await p.waitForTimeout(1200); await shot(p, '61-any-village');
  // The first place kept there: it carries its town, and the village is on the map from now on.
  await c.getByRole('button', { name: 'Aggiungi un posto' }).click(); await p.getByLabel('Nome del posto').fill('Belvedere del Ghisallo'); await p.getByRole('button', { name: /^Salva «Belvedere del Ghisallo»/ }).click(); await c.locator('.plRow', { hasText: 'Belvedere del Ghisallo' }).waitFor();
  assert.equal((await admin.from('items').select('spot_town').eq('owner_id', zeta.id).eq('title', 'Belvedere del Ghisallo').single()).data.spot_town, 'Civenna, Como');
  // Closed, the list is what you are looking at, whatever town it is in.
  await c.getByRole('button', { name: 'Chiudi' }).click(); const zone = p.getByRole('group', { name: 'Cosa c’è qui' }); await p.evaluate(() => window.__worldMap.jumpTo({ center: [9.27, 45.96], zoom: 10.6 })); await zone.getByRole('heading', { name: '2 posti qui' }).waitFor(); await zone.getByText('1 tuo e 1 di Otto').waitFor(); await shot(p, '62-zone');
  await p.evaluate(() => window.__worldMap.jumpTo({ center: [10.6, 44.2], zoom: 10.2 })); await zone.getByRole('heading', { name: 'Qui ancora niente' }).waitFor(); await zone.getByRole('button', { name: /^Il più vicino è Monticello, a \d+ km$/ }).click(); await m.waitFor();
  assert.ok(asked.every(q => /^(monti|Monticello|Civenna|Bellagio)$/.test(q)), `only names of towns leave the phone: ${asked}`);
  await context.close(); for (const u of [zeta, otto]) await admin.auth.admin.deleteUser(u.id);
});

test('Fingers on the map: an icon never takes a zoom, two taps come closer, two fingers go back, one tap opens', async () => {
  const email = `dita.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Di-pass-12345', email_confirm: true }); const id = data.user.id; await admin.from('profiles').upsert({ id, handle: `dita${run}`, display_name: 'Dita Rossi', first_name: 'Dita', last_name: 'Rossi', gender: 'altro' });
  assert.ok(!(await admin.from('items').insert([{ owner_id: id, title: 'Bar Luce, Milano', category: 'Luoghi' }, { owner_id: id, title: 'Museo della Scala, Milano', category: 'Luoghi' }])).error);
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }); const p = await context.newPage(); p.setDefaultTimeout(15000); await p.route('**/api/place?**', r => r.fulfill({ json: { lat: 45.464, lon: 9.19 } }));
  await p.goto(APP); await p.getByLabel('EMAIL').fill(email); await p.getByLabel('PASSWORD').fill('Di-pass-12345'); await p.locator('form.authForm button[type=submit]').click(); await p.getByRole('button', { name: /^Apri le chat/ }).click(); await p.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  const icon = p.locator('.wmAt button[aria-label^="Milano,"]'); const sheet = p.getByRole('dialog', { name: 'Milano: cosa sapete' }); await icon.waitFor(); await p.waitForFunction(() => window.__worldMap?.loaded() && !window.__worldMap.isMoving()); await p.evaluate(() => window.__worldMap.jumpTo({ center: [9.19, 45.4], zoom: 5 })); await p.waitForTimeout(400);
  const cdp = await context.newCDPSession(p); const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const zoom = () => p.evaluate(() => window.__worldMap.getZoom()); const rest = async () => { await p.waitForTimeout(700); await p.waitForFunction(() => !window.__worldMap.isMoving()); }; const at = async () => { const b = await icon.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const pinch = async ([x, y], from, to) => { const two = d => [[x - d / 2, y], [x + d / 2, y]]; await T('touchStart', two(from)); for (let k = 1; k <= 10; k++) { await T('touchMove', two(from + (to - from) * k / 10)); await p.waitForTimeout(16); } await T('touchEnd', []); await rest(); }; const tap = async q => { await T('touchStart', [q]); await p.waitForTimeout(40); await T('touchEnd', []); };
  // Both fingers start on the icon, as it happens when you zoom near a town.
  let z = await zoom(); await pinch(await at(), 24, 150); assert.ok(await zoom() > z + 1, 'it zooms'); assert.equal(await sheet.count(), 0, 'and opens nothing');
  z = await zoom(); await pinch(await at(), 150, 60); assert.ok(await zoom() < z - .5, 'and back'); assert.equal(await sheet.count(), 0);
  z = await zoom(); let q = await at(); await tap(q); await p.waitForTimeout(90); await tap(q); await rest(); assert.ok(await zoom() > z + 1, 'two taps come closer'); assert.equal(await sheet.count(), 0);
  z = await zoom(); await T('touchStart', [[120, 330], [230, 330]]); await p.waitForTimeout(60); await T('touchEnd', []); await rest(); assert.ok(await zoom() < z - 1, 'two fingers together go back'); assert.equal(await sheet.count(), 0);
  q = await at(); await T('touchStart', [q]); for (let k = 1; k < 9; k++) { await T('touchMove', [[q[0] + k * 6, q[1] + k * 3]]); await p.waitForTimeout(16); } await T('touchEnd', []); await rest(); assert.equal(await sheet.count(), 0, 'dragging from an icon moves the map');
  await p.evaluate(() => window.__worldMap.jumpTo({ center: [9.19, 45.4], zoom: 5 })); await p.waitForTimeout(400); await tap(await at()); await sheet.waitFor();
  await context.close(); await admin.auth.admin.deleteUser(id);
});

test('Your places in a town, sent with a link: seen without an account, kept with one tap, and the sender is asked as a friend', async () => {
  const mk = async first => { const email = `${first.toLowerCase()}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Lk-pass-12345', email_confirm: true }); const id = data.user.id; await admin.from('profiles').upsert({ id, handle: `${first.toLowerCase()}${run}`, display_name: `${first} Rossi`, first_name: first, last_name: 'Rossi', gender: 'altro' }); return { id, email }; };
  const irma = await mk('Irma'), nico = await mk('Nico');
  assert.ok(!(await admin.from('items').insert([{ owner_id: irma.id, title: 'Bar Pavilhão Chinês, Lisbona', category: 'Luoghi', note: 'portarci Marta', spot_lat: 38.7139, spot_lng: -9.1454, spot_address: 'Rua Dom Pedro V 89', done_at: null }, { owner_id: irma.id, title: 'Museo do Azulejo, Lisbona', category: 'Luoghi', note: '', spot_lat: null, spot_lng: null, spot_address: '', done_at: new Date().toISOString() }])).error);
  const open = async (who, opts = {}) => { const context = await browser.newContext({ viewport: { width: 393, height: 852 }, ...opts }); const p = await context.newPage(); p.setDefaultTimeout(15000); await p.route('**/api/place?**', r => r.fulfill({ json: { lat: 38.72, lon: -9.14 } })); if (who) { await p.goto(APP); await enter(p, who); } return { context, p }; };
  const enter = async (p, who) => { await p.getByLabel('EMAIL').fill(who.email); await p.getByLabel('PASSWORD').fill('Lk-pass-12345'); await p.locator('form.authForm button[type=submit]').click(); };
  const a = await open(irma); await a.p.evaluate(() => { navigator.share = async d => { window.__sent = d; }; }); await a.p.getByRole('button', { name: /^Apri le chat/ }).click(); await a.p.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  // Nobody to travel with yet: the map says so, once, under the globe.
  await a.p.getByRole('button', { name: 'Invita un amico' }).waitFor();
  // The picture of the map: drawn on the phone.
  await a.p.getByRole('button', { name: 'Condividi la tua mappa' }).click(); const card = a.p.getByRole('dialog', { name: 'La tua mappa, da condividere' }); const pic = card.locator('img'); await pic.waitFor(); await pic.evaluate(i => i.decode()); assert.deepEqual(await pic.evaluate(i => [i.naturalWidth, i.naturalHeight]), [1080, 1920]); assert.equal(await pic.getAttribute('alt'), 'La tua mappa: 1 luoghi, 1 nazioni'); await shot(a.p, '63-map-card'); await card.getByRole('button', { name: 'Chiudi' }).click();
  await a.p.locator('.wmAt button[aria-label^="Lisbona,"]').first().click(); await a.p.getByRole('button', { name: 'Manda i tuoi posti a Lisbona' }).click(); const send = a.p.getByRole('dialog', { name: 'Manda i tuoi posti a Lisbona' }); assert.equal(await send.getByRole('checkbox', { checked: true }).count(), 2); await shot(a.p, '64-send-town'); await send.getByRole('button', { name: 'Manda 2 posti' }).click();
  await a.p.waitForFunction(() => window.__sent); const { url } = await a.p.evaluate(() => window.__sent); assert.match(url, /\/p\/[\w-]{24}$/); const link = APP + new URL(url).pathname;
  // Opened by someone without an account.
  const g = await open(null); await g.p.goto(link); await g.p.getByRole('heading', { name: 'Lisbona' }).waitFor(); await g.p.getByText('2 posti di Irma', { exact: true }).waitFor(); assert.equal(await g.p.locator('.pgList li').count(), 2); assert.ok(!(await g.p.locator('body').innerText()).includes('Marta'), 'a note never leaves'); assert.equal(new URL(g.p.url()).pathname, '/'); await shot(g.p, '65-places-guest');
  await g.p.getByRole('button', { name: 'Tienili sulla tua mappa' }).click(); await g.p.getByRole('heading', { name: 'Lisbona, sulla tua mappa.' }).waitFor(); await g.p.getByRole('tab', { name: /^Accedi/ }).or(g.p.getByRole('button', { name: /^Accedi/ })).first().click(); await enter(g.p, nico);
  // Straight to the town on the map, with the places in it.
  const town = g.p.getByRole('dialog', { name: 'Lisbona: cosa sapete' }); await town.waitFor({ timeout: 25000 }); await town.locator('.plRow', { hasText: 'Bar Pavilhão Chinês' }).waitFor(); await town.locator('.plRow', { hasText: 'Museo do Azulejo' }).waitFor(); await shot(g.p, '66-places-kept');
  const kept = (await admin.from('items').select('title, spot_lat, note, done_at, collection_id').eq('owner_id', nico.id).order('title')).data; assert.deepEqual(kept.map(i => i.title), ['Bar Pavilhão Chinês', 'Museo do Azulejo']); assert.ok(Math.abs(kept[0].spot_lat - 38.7139) < 1e-4 && kept[0].collection_id && kept[0].collection_id === kept[1].collection_id); assert.ok(kept.every(i => !i.done_at && !i.note.includes('Marta')));
  const asked = (await admin.from('connections').select('status, addressee_id').eq('requester_id', nico.id)).data; assert.deepEqual(asked, [{ status: 'pending', addressee_id: irma.id }], 'asked, not friends by themselves');
  // The same link again adds nothing twice; turned off, it says so.
  await g.p.goto(`${APP}/?posti=${new URL(url).pathname.slice(3)}`); await town.waitFor({ timeout: 25000 }); await g.p.waitForTimeout(600); assert.equal((await admin.from('items').select('id').eq('owner_id', nico.id)).data.length, 2);
  await a.p.getByRole('button', { name: 'Manda i tuoi posti a Lisbona' }).click(); await send.getByRole('button', { name: 'Disattiva il link già mandato' }).click(); await a.p.getByText('Il link non funziona più').waitFor(); const late = await open(null); await late.p.goto(link); await late.p.getByRole('heading', { name: 'Link non più attivo' }).waitFor();
  for (const x of [a, g, late]) await x.context.close(); for (const u of [irma, nico]) await admin.auth.admin.deleteUser(u.id);
});

test('The loop: you arrive and find your places, you try one and tell who suggested it, you come back and are asked how it went', async () => {
  const mk = async (first, last) => { const email = `${first.toLowerCase()}.${run}@e2e.morethere.local`; const { data } = await admin.auth.admin.createUser({ email, password: 'Lo-pass-12345', email_confirm: true }); const id = data.user.id; await admin.from('profiles').upsert({ id, handle: `${first.toLowerCase()}${run}`, display_name: `${first} ${last}`, first_name: first, last_name: last, gender: 'altro' }); return { id, email }; };
  const lia = await mk('Lia', 'Sole'), gio = await mk('Gio', 'Nardi');
  await admin.from('connections').insert({ requester_id: gio.id, addressee_id: lia.id, status: 'accepted', responded_at: new Date().toISOString() });
  assert.ok(!(await admin.from('items').insert([{ owner_id: lia.id, title: 'Taberna da Rua das Flores, Lisbona', category: 'Luoghi' }, { owner_id: lia.id, title: 'Bar Pensão Amor, Lisbona', category: 'Luoghi' }])).error);
  assert.ok(!(await admin.from('thoughts').insert({ sender_id: gio.id, recipient_id: lia.id, item_title: 'Taberna da Rua das Flores, Lisbona', item_category: 'Luoghi', message: 'Vacci!', created_at: new Date(Date.now() - 864e5).toISOString() })).error);
  const context = await browser.newContext({ viewport: { width: 393, height: 852 } }); const p = await context.newPage(); p.setDefaultTimeout(15000); await p.route('**/api/place?**', r => r.fulfill({ json: { lat: 38.72, lon: -9.14 } }));
  await p.goto(APP); await p.getByLabel('EMAIL').fill(lia.email); await p.getByLabel('PASSWORD').fill('Lo-pass-12345'); await p.locator('form.authForm button[type=submit]').click(); await p.getByRole('button', { name: /^Apri le chat/ }).click(); await p.getByRole('tab', { name: /^Mappa degli amici/ }).click();
  // She arrives.
  await p.getByRole('button', { name: 'Dove sei? Dove vai?' }).click(); const go = p.getByRole('dialog', { name: 'Dove sei o dove vai' }); await go.getByRole('button', { name: 'Sono qui' }).click(); await go.locator('input').first().fill('Lisbona'); await go.locator('input').first().press('Enter');
  await p.getByRole('button', { name: 'I tuoi 2 posti qui' }).click(); const city = p.getByRole('dialog', { name: 'Lisbona: cosa sapete' }); await city.waitFor(); await shot(p, '54-arrived');
  // She tries what Gio suggested, and tells them with one tap: the words are ready, she sends them.
  await city.getByRole('button', { name: 'Segna come provato: Taberna da Rua das Flores' }).click(); const how = p.getByRole('dialog', { name: 'Com’era?' }); await how.getByLabel('Due parole per chi ci andrà').fill('Il polpo!'); await how.getByRole('button', { name: 'Fatto' }).click();
  await p.getByRole('button', { name: 'Dillo a Gio' }).click(); await p.locator('.chatBar textarea').waitFor(); await p.waitForFunction(() => document.querySelector('.chatBar textarea')?.value === 'Ho provato «Taberna da Rua das Flores»: Il polpo!'); await shot(p, '55-tell');
  assert.equal((await admin.from('direct_messages').select('id').eq('sender_id', lia.id)).data.length, 0, 'nothing is sent by itself');
  // She comes back: asked once, and only about what she has not tried.
  await admin.from('whereabouts').update({ expires_at: new Date(Date.now() - 6e4).toISOString() }).eq('user_id', lia.id); await p.goto(APP); await p.getByLabel('Cerca o incolla un link').waitFor(); await p.getByRole('button', { name: /^Notifiche/ }).click();
  await p.getByText('Com’è andata a Lisbona?').waitFor(); await shot(p, '56-how-was-it'); await p.getByText('Com’è andata a Lisbona?').click(); await city.waitFor(); await city.getByRole('button', { name: 'Segna come provato: Bar Pensão Amor' }).waitFor();
  await context.close();
});

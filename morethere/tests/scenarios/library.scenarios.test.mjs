// A01–A10: search, order, selection, notifications (src/lib/library.js); link previews (preview.mjs) with a mocked network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchItems, makeSearchIndex, orderItems, inPickOrder, markSeen, newCount, seenKey, latestSeenable } from '../../src/lib/library.js';
import { guardHop, previewWith, parsePreview, isPublicAddress } from '../../preview.mjs';

const items = [
  { id: 'b', title: 'Il caffè di Napoli', created: 3 },
  { id: 'a', title: 'Caffe\u0300 specialty a Milano'.normalize('NFD'), created: 3 },
  { id: 'c', title: 'CAFFÈ Torino', created: 1, collection: 'Colazioni' },
  { id: 'd', title: 'Tè verde', note: 'Da provare con calma', url: 'https://www.instagram.com/p/x/', created: 2, collection: 'Bevande' },
];
test('A01 «caffe» trova accenti, lettere scomposte e maiuscole, senza doppioni', () => {
  const r = searchItems([...items, items[0]], 'caffe');
  assert.deepEqual(r.map(i => i.id), ['b', 'a', 'c']);
  assert.deepEqual(searchItems(items, 'CAFFÈ').map(i => i.id), ['b', 'a', 'c']);
});
test('A02 note, raccolta e fonte si cercano', () => {
  assert.deepEqual(searchItems(items, 'provare').map(i => i.id), ['d']);
  assert.deepEqual(searchItems(items, 'colazioni').map(i => i.id), ['c']);
  assert.deepEqual(searchItems(items, 'instagram').map(i => i.id), ['d']);
});
test('A03 ordine deterministico con parità', () => {
  const r1 = orderItems(items, 'new').map(i => i.id); const r2 = orderItems([...items].reverse(), 'new').map(i => i.id);
  assert.deepEqual(r1, r2); assert.deepEqual(r1, ['a', 'b', 'd', 'c']);
});
test('A04 manuale → A–Z → manuale senza modificare la lista', () => {
  const list = items.map((i, k) => ({ ...i, position: k })); const copy = JSON.stringify(list);
  const m1 = orderItems(list, 'mine').map(i => i.id); orderItems(list, 'az'); const m2 = orderItems(list, 'mine').map(i => i.id);
  assert.deepEqual(m1, m2); assert.equal(JSON.stringify(list), copy);
});
test('A05 blocchi nell’ordine di selezione', () => {
  assert.deepEqual(inPickOrder(items, ['d', 'a', 'd', 'zz', 'b']).map(i => i.id), ['d', 'a', 'b']);
});
test('A06 stato letto idempotente e persistente', () => {
  const store = new Map(); const k = seenKey('u1');
  const seen1 = markSeen(store.get(k), 1000); store.set(k, seen1); const seen2 = markSeen(store.get(k), 1000);
  assert.equal(seen1, seen2);
  assert.equal(newCount([{ key: 'x', at: new Date(900).toISOString() }], store.get(k)), 0);
  assert.notEqual(seenKey('u1'), seenKey('u2'));
});
test('A07 una vecchia risposta di sincronizzazione non riaccende il pallino, una nuova notifica sì', () => {
  let seen = markSeen(0, Date.parse('2026-12-25T10:00:00Z'));
  const old = [{ key: 'a', at: '2026-12-25T09:00:00Z' }, { key: 'a', at: '2026-12-25T09:00:00Z' }];
  seen = markSeen(seen, Date.parse('2026-12-25T09:00:00Z')); // a late reply with older data
  assert.equal(newCount(old, seen), 0);
  assert.equal(newCount([...old, { key: 'b', at: '2026-12-25T10:05:00Z' }], seen), 1);
});

// ---- previews, network mocked ----
const page = html => ({ body: Buffer.from(html), type: 'text/html; charset=utf-8' });
test('A08 entità OG decodificate, immagine relativa risolta', async () => {
  const v = await previewWith('https://shop.example/p/1', async () => page('<head><meta property="og:title" content="Caff&egrave; &amp; dolci &#8211; Napoli"><meta property="og:image" content="/img/a.jpg"></head>'));
  assert.equal(v.title, 'Caffè & dolci – Napoli'); assert.equal(v.image, 'https://shop.example/img/a.jpg');
});
test('A09 SSRF bloccato subito e dopo un redirect, prima di connettersi', async () => {
  const lookup = async h => [{ address: { 'public.example': '93.184.216.34', 'evil.example': '169.254.169.254', localhost: '127.0.0.1' }[h] || '10.0.0.1', family: 4 }];
  for (const u of ['http://localhost/', 'http://evil.example/', 'http://10.0.0.1/', 'http://[::1]/']) await assert.rejects(guardHop(new URL(u), async h => (h.startsWith('[') ? [{ address: '::1', family: 6 }] : lookup(h))), /blocked_address/);
  for (const u of ['ftp://public.example/', 'http://user:pw@public.example/', 'http://public.example:8080/']) await assert.rejects(guardHop(new URL(u), lookup));
  assert.equal(isPublicAddress('::ffff:127.0.0.1'), false);
  let connects = 0;
  const hop = async url => { await guardHop(url, lookup); connects++; return url.hostname === 'public.example' ? { redirect: new URL('http://evil.example/latest/meta-data') } : page('<title>x</title>'); };
  await assert.rejects(previewWith('http://public.example/a', hop), /blocked_address/);
  assert.equal(connects, 1, 'nessuna connessione verso l’indirizzo interno');
});
test('A10 anteprima mancante, malformata, troppo grande o lenta → ripiego sicuro', async () => {
  assert.deepEqual(parsePreview(''), { title: '', description: '', site: '', image: '' });
  const bad = parsePreview('<head><meta property="og:title" content="senza chiusura<title>Ok</ti');
  assert.equal(typeof bad.title, 'string');
  const big = parsePreview(`<head><title>${'x'.repeat(5000)}</title></head>`); assert.ok(big.title.length <= 300);
  await assert.rejects(previewWith('https://slow.example/', async () => { throw new Error('timeout'); }), /timeout/);
  let n = 0; await assert.rejects(previewWith('https://loop.example/', async u => ({ redirect: new URL(`https://loop.example/${++n}`) })), /too_many_redirects/);
});

test('A-E1 eventi in arrivo (datati «adesso») non spostano «visto fino a»: niente ciclo di aggiornamenti', () => {
  // Found by the e2e run of 25/12: New Year within 7 days made the notifications screen update itself forever.
  const base = [{ key: 'chat-1', at: '2026-12-24T10:00:00Z' }, { key: 'occ-ny', soon: true, at: new Date().toISOString() }];
  const first = latestSeenable(base);
  const again = latestSeenable(base.map(n => (n.soon ? { ...n, at: new Date(Date.now() + 5).toISOString() } : n)));
  assert.equal(first, Date.parse('2026-12-24T10:00:00Z'));
  assert.equal(again, first, 'a re-render does not move it');
  assert.equal(latestSeenable([]), 0);
  assert.equal(markSeen(markSeen(0, first), again), first, 'stable: setting it twice changes nothing');
});

import { collectionHits } from '../../src/lib/library.js';
test('A-C1 cercare una raccolta per nome: parti di parola, accenti e maiuscole ignorati', () => {
  const names = ['Podcast', 'Città da vedere', 'Idee regalo', 'Podcast'];
  assert.deepEqual(collectionHits(names, 'pod'), ['Podcast']);
  assert.deepEqual(collectionHits(names, 'citta vedere'), ['Città da vedere']);
  assert.deepEqual(collectionHits(names, 'REGALO'), ['Idee regalo']);
  assert.deepEqual(collectionHits(names, ''), []);
  assert.deepEqual(collectionHits(names, 'mare'), []);
});

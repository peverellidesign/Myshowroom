// The drawings on a discovery's page: only what is certain, and nothing when nothing is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { insightOf, figureOf, seats, whereIs, takesOf, ageOf, postedAt, awayOf, priceOf, wantsColours } from '../src/lib/insight.js';
import { paletteOf, nameOf, colourLine, nearestOf } from '../src/lib/colors.js';
import { relatedItems } from '../src/lib/why.js';
import { factsOf, secondsOf, amountOf } from '../facts.mjs';
import { landDots } from '../src/lib/landDots.js';
import { smooth } from '../src/lib/curve.js';

const NOW = Date.parse('2027-01-02T12:00:00+01:00'); const D = 864e5; let k = 0;
const mk = (title, o = {}) => ({ id: `i${++k}`, title, note: '', url: `https://e.it/${k}`, created: NOW - (o.ago ?? 10) * D, ...o });
const fig = (line, title = 'Un articolo') => figureOf({ title, note: `• ${line}` }, NOW);

test('a figure of the article: parts of a whole, growth and falls, ratings, days to come, years', () => {
  assert.deepEqual((({ kind, on, total, strong, small }) => ({ kind, on, total, strong, small }))(fig('Il 37% degli italiani ha cenato fuori a Natale')), { kind: 'share', on: 37, total: 100, strong: '37%', small: 'degli italiani ha cenato fuori a Natale' });
  assert.deepEqual([fig('Tre anni dopo, 7 italiani su 10 leggono').on, fig('7 italiani su 10 leggono').total], [7, 10]);
  assert.deepEqual([fig('I ricavi crescono del 30%').total, fig('I ricavi crescono del 30%').on, fig('Ricavi +30%').strong], [130, 100, '+30%']);
  assert.deepEqual([fig('Le vendite calano del 12,5%').on, fig('Le vendite calano del 12,5%').strong], [88, '−12,5%']);
  assert.deepEqual([fig('La quota passa da 12 a 18 milioni').total, fig('La quota passa da 12 a 18 milioni').strong], [150, 'Da 12 a 18 milioni']);
  assert.deepEqual([fig('Valutazione 4,6/5 (1200 recensioni)').on, fig('Valutazione 4,6/5 (1200 recensioni)').strong, fig('Valutazione 4,6/5 (1200 recensioni)').small], [46, '4,6 su 5', 'Da 1200 recensioni']);
  assert.deepEqual([fig('Quando: 20 gennaio 2027, ore 21').total, fig('Quando: 20 gennaio 2027, ore 21').strong], [18, 'Tra 18 giorni']);
  assert.deepEqual([fig('Crescono del 5% gli affitti ma calano del 3% le vendite').strong, fig('Crescono del 5% gli affitti ma calano del 3% le vendite').small], ['+5%', 'Crescono del 5% gli affitti'], 'each number with its own words');
  const y = fig('Dal 1962 la Trattoria da Mario serve a Milano'); assert.deepEqual([y.kind, y.total, y.strong, y.small, y.marks], ['years', 66, '1962', '65 anni fa', [0]]);
});

test('a number that could mean something else draws nothing', () => {
  for (const l of ['Sconto del 30% sui mobili', 'Mutui: tasso al 3% dei principali istituti', 'Apre dalle 9 alle 18', 'Dal 3 al 20 marzo in piazza', 'Da 20 a 30 euro a persona', 'Prezzo: 45 €', 'Ricavi per 57 miliardi di dollari', 'Voto 8 su 10 dalla critica', 'Quando: 12 marzo 2025', 'Nel 2026 arriva il nuovo modello', 'Una sala da 1500 posti', 'Il 20% in più o in meno non cambia'])
    assert.equal(fig(l), null, l);
  assert.equal(figureOf({ title: 'Nota', note: 'ho speso il 37% del budget nel 1980' }, NOW), null, 'your own words are not the article');
});

test('a share keeps its own little word', () => { assert.equal(fig('Il 37% delle botteghe ha più di cento anni').small, 'delle botteghe ha più di cento anni'); assert.deepEqual([fig('Il 20% dell’acqua si perde').strong, fig('Il 20% dell’acqua si perde').small], ['20%', 'dell’acqua si perde'], 'the verb after is about the part, not a fall'); assert.equal(fig('Il titolo perde il 20% del valore').strong, '−20%'); });

test('how long it takes: what the page states, else the key points; nothing when it is unknown or absurd', () => {
  assert.deepEqual(takesOf(mk('x'), { kind: 'read', minutes: 7, words: 1350 }), { kind: 'read', minutes: 7, strong: '7 minuti', small: 'Per leggerla: sono 1350 parole' }); assert.equal(takesOf(mk('x'), { kind: 'read', minutes: 1, words: 180 }).strong, '1 minuto');
  assert.deepEqual([takesOf(mk('x', { note: '• Tempo: 1 h 35 min' })).strong, takesOf(mk('x', { note: '• Tempo: 1 h 35 min' })).small, takesOf(mk('x', { note: '• Durata: 12 min' })).small], ['1 ora e 35', 'Per prepararla', 'Per guardarla']); assert.equal(takesOf(mk('x'), { kind: 'watch', minutes: 1, seconds: 42 }).strong, '42 secondi');
  for (const f of [null, {}, { kind: 'read' }, { kind: 'cook', minutes: 2880 }, { minutes: 4 }]) assert.equal(takesOf(mk('x'), f), null);
});

test('how fresh it is: a calendar from the day it came out, with the day you saved it and the news since', () => {
  const it = mk('x', { ago: 11 }); const r = ageOf(it, { facts: { published: NOW - 12 * D }, now: NOW }); assert.deepEqual([r.cols, r.strong, r.small], [7, '12 giorni fa', 'Uscita il 21 dicembre, salvata il giorno dopo']); assert.deepEqual(r.cells.filter(c => c.mark).map(c => [c.k, c.mark]), [[0, 'out'], [1, 'saved'], [12, 'today']], '21 December 2026 was a Monday'); assert.equal(r.cells.filter(c => c.in).length, 13);
  const n = ageOf(it, { facts: { published: NOW - 12 * D }, updates: [{ at: NOW - 2 * D, title: 'a' }, { at: NOW - 30 * D, title: 'before' }], now: NOW }); assert.deepEqual([n.news, n.small, n.cells.filter(c => c.mark === 'news').length], [1, 'Uscita il 21 dicembre, con una novità da allora', 1]);
  const y = ageOf(mk('x', { ago: 3 }), { facts: { published: Date.parse('2023-12-04T10:00:00Z') }, now: NOW }); assert.deepEqual([y.cols, y.rows, y.strong, y.small], [12, 5, '3 anni fa', 'Uscita il 4 dicembre 2023, salvata 3 anni dopo']); assert.equal(ageOf(mk('x', { ago: 0 }), { facts: { published: NOW - 36e5 }, now: NOW }).strong, 'Oggi'); assert.match(ageOf(mk('x', { ago: 0 }), { facts: { published: Date.parse('2027-01-01T09:00:00+01:00') }, now: NOW }).small, /^Uscita il 1º gennaio, salvata/); assert.match(ageOf(mk('x', { ago: 0 }), { facts: { published: Date.parse('2026-12-08T09:00:00+01:00') }, now: NOW }).small, /^Uscita l’8 dicembre/);
  const m = ageOf(mk('Estate', { url: '', memory_date: '2024-08-12' }), { now: NOW }); assert.deepEqual([m.kind, m.strong, m.small], ['memory', '2 anni fa', 'Il ricordo è del 12 agosto 2024']);
  for (const [it2, f] of [[mk('x'), null], [mk('x'), {}], [mk('x'), { published: NOW + 9 * D }], [mk('x', { url: '' }), null]]) assert.equal(ageOf(it2, { facts: f, now: NOW }), null);
  for (let d = 0; d < 7000; d += 13) { const q = ageOf(mk('x', { ago: d / 2 }), { facts: { published: NOW - d * D }, now: NOW }); assert.ok(q.cells.some(c => c.mark === 'out') && (d === 0 || q.cells.some(c => ['today', 'out'].includes(c.mark) && c.k === q.cells.filter(x => x.in).at(-1).k)), String(d)); assert.ok(q.rows <= 21 && q.cells.length === q.rows * q.cols); }
});

test('TikTok, Instagram and X say in the link itself when a post came out; other links do not', () => {
  const day = u => { const t = postedAt(u, NOW); return t && new Date(t).toISOString().slice(0, 7); }; assert.equal(day('https://www.instagram.com/reel/C0abcdefghi/?igsh=x'), '2023-12'); assert.equal(day('https://www.tiktok.com/@a.b/video/7300000000000000000'), '2023-11'); assert.equal(day('https://x.com/a/status/1729000000000000000'), '2023-11');
  for (const u of ['', 'https://vm.tiktok.com/ZMabc/', 'https://www.instagram.com/nome/', 'https://www.facebook.com/share/r/1abc/', 'https://e.it/reel/C0abcdefghi/', 'https://www.instagram.com/p/zzzzzzzzzzz/']) assert.equal(postedAt(u, NOW), 0, u);
});

test('how far it is: a compass near you, the globe far away, nothing in the town you are in', () => {
  const como = { lat: 45.81, lng: 9.08 }, milano = { lat: 45.46, lng: 9.19 }, lisbona = { lat: 38.72, lng: -9.14 }; const a = awayOf(como, milano, { label: 'Como' }); assert.deepEqual([a.near, a.range, a.strong, a.small], [true, 50, '40 km', 'In linea d’aria da Como, verso sud']);
  const b = awayOf(como, lisbona, { label: 'Como' }); assert.equal(b.near, false); assert.match(b.strong, /^16\d\d km$/); assert.equal(awayOf(como, { lat: 45.815, lng: 9.085 }, { label: 'Como' }), null); const w = awayOf(como, { lat: 45.8145, lng: 9.0815 }, { exact: true }); assert.deepEqual([w.strong, w.small], ['500 m', 'Circa 8 minuti a piedi, verso nord']); assert.equal(awayOf(null, milano), null); assert.match(awayOf(como, milano).small, /da dove sei/);
});

test('what it costs now, only against the price you saved', () => {
  const p = mk('Divano', { note: '• Marca: Flexform\n• Prezzo: 4800 €' }); const said = t => t.replace(/\u00a0/g, ' '); const r = priceOf(p, { price: 3990, currency: 'EUR' }); assert.deepEqual([r.kind, r.on, said(r.strong), said(r.small)], ['less', 83, '3990 €', '810 € in meno: prima era 4800 €']); assert.equal(priceOf(p, { price: 5040, currency: 'EUR' }).kind, 'more'); assert.equal(priceOf(p, { price: 4800, currency: 'EUR' }).small, 'Il prezzo non è cambiato'); assert.equal(said(priceOf(mk('x', { note: '• Prezzo: 19,90 €' }), { price: 17.9, currency: 'EUR' }).strong), '17,90 €');
  for (const [i, f] of [[p, null], [p, {}], [p, { price: 3990, currency: 'USD' }], [p, { price: 12, currency: 'EUR' }], [mk('x'), { price: 10, currency: 'EUR' }]]) assert.equal(priceOf(i, f), null);
});

test('colours: for your photos, things to buy, design, fashion and art; never for the news', () => {
  assert.ok(wantsColours(mk('Estate', { url: '', category: 'Foto', image_path: 'a' }))); assert.ok(wantsColours(mk('Divano', { image_path: 'a', note: '• Prezzo: 4800 €' }))); assert.ok(!wantsColours(mk('Divano', { note: '• Prezzo: 4800 €' }))); assert.ok(!wantsColours(mk('Il governo approva la manovra', { image_path: 'a' })));
  const px = [...Array(600).fill([198, 98, 68]), ...Array(300).fill([238, 232, 215]), ...Array(90).fill([28, 42, 74]), ...Array(10).fill([255, 0, 255])]; const p = paletteOf(px); assert.deepEqual(p.map(c => c.name), ['Terracotta', 'Avorio', 'Blu notte']); assert.equal(colourLine(p), 'Terracotta, avorio e blu notte'); assert.equal(p[0].hex, '#C66244'); assert.deepEqual(paletteOf(px), p, 'always the same answer'); assert.equal(nearestOf([30, 40, 80], p), 2); assert.deepEqual(paletteOf([]), []); assert.equal(paletteOf([[10, 10, 10]]).length, 1);
  for (const [c, n] of [[[183, 192, 166], 'Tiglio'], [[95, 111, 143], 'Blu avio'], [[0, 0, 0], 'Nero'], [[255, 255, 255], 'Bianco']]) assert.equal(nameOf(c), n);
});

test('the whole page: nothing is likened to your other saves; friends are counted only for a town', () => {
  assert.equal(whereIs(mk('La Roma vince il derby in Serie A')), '', 'a team is not a city'); assert.equal(whereIs(mk('Le botteghe di Como riaprono')), 'Como');
  const items = [mk('Taberna das Flores, Lisbona', { category: 'Luoghi' }), mk('Pastéis de Belém a Lisbona', { category: 'Luoghi' }), mk('Lampada di Gae Aulenti', { collection: 'Design' }), mk('Sedia di Gae Aulenti', { collection: 'Design' })]; const friends = [{ p: { id: 'm' }, items: [mk('Time Out Market, Lisbona', { category: 'Luoghi' }), mk('Uno skate')] }, { p: { id: 'z' }, items: [mk('La lampada di Gae Aulenti')] }];
  const r = insightOf(items[0], { items, friends, now: NOW }); assert.deepEqual([r.place, r.circle.place, r.circle.you, r.circle.friends.map(f => [f.p.id, f.n])], ['Lisbona', 'Lisbona', 2, [['m', 1]]]); assert.equal(insightOf(items[2], { items, friends, now: NOW }).circle, null); assert.deepEqual(Object.keys(r).sort(), ['age', 'circle', 'colours', 'figure', 'first', 'light', 'place', 'price', 'takes', 'topics']);
});

test('«Collegati»: the same person, brand or story; never just a town, a month or an ordinary word', () => {
  const all = ['A Como i saldi interessano ancora: spenderemo 62 milioni di euro', 'Roma meta preferita, con la Befana in arrivo un altro mezzo milione di turisti', 'Le botteghe storiche di Como resistono', 'Incidente a Como, strada chiusa', 'La lampada di Gae Aulenti torna in produzione', 'Una mostra racconta Gae Aulenti', 'Tennis, la routine di Sinner', 'Tennis, Sinner trionfa agli Australian Open', 'Trattoria Milanese, Milano', 'Milano, ristorante con giardino', 'Incendio al Ninfea di Sorisole: il dolore dei gestori', 'Il Ninfea di Sorisole divorato da un incendio'].map(t => mk(t)); const of = k => relatedItems(all[k], all).map(o => all.indexOf(o));
  assert.deepEqual([0, 1, 2, 3, 8, 9].map(of), [[], [], [], [], [], []]); assert.deepEqual([of(4), of(5), of(6), of(7), of(10), of(11)], [[5], [4], [7], [6], [11], [10]]);
});

test('what a page states: length, day, price; a locked or unknown page states nothing', () => {
  const ld = o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`; const body = n => `<article>${Array.from({ length: n / 50 }, () => `<p>${'parola '.repeat(50)}</p>`).join('')}</article>`; const o = { url: 'https://g.it/a', now: NOW };
  assert.deepEqual(factsOf(ld({ '@type': 'NewsArticle', datePublished: '2026-12-21T09:00:00+01:00' }) + body(800), o), { kind: 'read', words: 800, minutes: 4, published: Date.parse('2026-12-21T09:00:00+01:00') }); assert.equal(factsOf(ld({ '@type': 'NewsArticle', wordCount: '1500' }), o).words, 1500);
  assert.deepEqual(factsOf(ld({ '@type': 'NewsArticle', isAccessibleForFree: false }) + body(300), o), {}, 'the first lines of a locked article are not its length'); assert.deepEqual(factsOf(ld({ '@type': 'NewsArticle' }) + body(150), o), {}); assert.equal(factsOf(ld({ '@type': 'NewsArticle', datePublished: '2031-01-01' }), o).published, undefined);
  assert.deepEqual(factsOf(ld({ '@type': 'Product', offers: { price: '4.800,00', priceCurrency: 'EUR' } }), o), { price: 4800, currency: 'EUR' }); assert.deepEqual(factsOf([1, 2, 3].map(k => ld({ '@type': 'Product', offers: { price: k } })).join(''), o), {}, 'a list has no price of its own'); assert.deepEqual(factsOf(ld({ '@type': 'Recipe', prepTime: 'PT20M', cookTime: 'PT1H15M' }), o), { kind: 'cook', minutes: 95 });
  assert.deepEqual(factsOf(ld({ '@type': 'VideoObject', duration: 'PT42S', uploadDate: '2026-12-30' }), o), { kind: 'watch', minutes: 1, seconds: 42, published: Date.parse('2026-12-30') }); assert.deepEqual(factsOf('<html><body>ciao</body></html>', o), {}); assert.equal(factsOf('<html></html>', { url: 'https://g.it/2026/12/20/titolo', now: NOW }).published, Date.parse('2026-12-20'), 'the day written in the link'); assert.deepEqual(factsOf('<html></html>', { url: 'https://g.it/2026/11/titolo', now: NOW }), {}, 'a month is not a day'); assert.deepEqual(factsOf('<script type="application/ld+json">{rotto', o), {});
  assert.deepEqual([secondsOf('P0DT1H4M'), secondsOf('x'), amountOf('1.299'), amountOf('19,90'), amountOf('1299.00'), amountOf('')], [3840, 0, 1299, 19.9, 1299, 0]);
});

test('the shapes: seats never overlap nor leave the disc, the land is where it should be, the curve never overshoots', () => {
  for (const n of [1, 6, 52, 500]) { const s = seats(n, 112); assert.ok(s.at.every(([x, y]) => Math.hypot(x, y) <= 112.01)); let min = Infinity; for (let i = 0; i < Math.min(n, 200); i++) for (let j = i + 1; j < Math.min(n, 200); j++) min = Math.min(min, Math.hypot(s.at[i][0] - s.at[j][0], s.at[i][1] - s.at[j][1])); assert.ok(n === 1 || min > s.dot * 2, `${n}: ${min} > ${s.dot * 2}`); }
  const land = landDots(); assert.ok(land.length > 1500); const near = (lng, lat) => land.some(([x, y]) => Math.abs(x - lng) < 2 && Math.abs(y - lat) < 2); assert.ok(near(12, 43) && near(-99, 40) && near(134, -25)); assert.ok(!near(-35, 35) && !near(-150, 0));
  assert.equal(smooth([]), ''); assert.match(smooth([[0, 0], [1, 2], [2, 2]]), /^M0,0C/);
});

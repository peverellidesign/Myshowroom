// F01–F08: «Per te». Pure parts in src/lib/foryou.js; network mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { topicsOf, visibleCards, composeCards, canonicalUrl, latestOnly } from '../../src/lib/foryou.js';

const NOW = Date.parse('2026-12-25T13:00:00Z');
const it = (title, url, extra = {}) => ({ title, url, created: NOW - 864e5, ...extra });
const names = r => r.map(t => t.topic);

test('F01 «Rolex Daytona» sei volte in un solo post → sotto soglia', () => {
  assert.deepEqual(topicsOf([it('Rolex Daytona, Rolex Daytona, Rolex Daytona. Rolex Daytona! Rolex Daytona? Rolex Daytona', 'https://a.it/1')], { now: NOW }), []);
  // copies of the same link count once
  assert.deepEqual(topicsOf([it('Rolex Daytona nuovo', 'https://a.it/1?utm_source=x'), it('Rolex Daytona nuovo', 'https://www.a.it/1')], { now: NOW }), []);
});
test('F02 «New York» e «New Balance» restano distinti; Rolex e Rolex Daytona non doppi', () => {
  const r = topicsOf([it('Weekend a New York', 'https://a.it/1'), it('Musei di New York', 'https://a.it/2'), it('Scarpe New Balance 990', 'https://a.it/3'), it('Le New Balance più belle', 'https://a.it/4')], { now: NOW });
  assert.ok(names(r).includes('New York') && names(r).includes('New Balance'));
  assert.ok(!names(r).includes('New'));
  const w = topicsOf([it('Il Rolex Daytona del 1970', 'https://a.it/5'), it('Prezzo del Rolex Daytona', 'https://a.it/6'), it('Asta Rolex Submariner', 'https://a.it/7')], { now: NOW });
  const rx = names(w).filter(t => /rolex/i.test(t));
  assert.equal(rx.length, 1, JSON.stringify(rx));
});
test('F03 solo notizie di oggi: quella di ieri sera non c\'è, quella di stamattina sparisce a mezzanotte', () => {
  const morning = new Date(NOW); morning.setHours(8, 0, 0, 0);
  const lastNight = new Date(morning); lastNight.setDate(lastNight.getDate() - 1); lastNight.setHours(23, 30, 0, 0);
  const today = { kind: 'news', title: 'x', url: 'https://n.it/a', at: morning.getTime() };
  const yesterday = { kind: 'news', title: 'y', url: 'https://n.it/b', at: lastNight.getTime() };
  assert.deepEqual(visibleCards([today, yesterday], { now: NOW }).map(c => c.url), ['https://n.it/a']);
  const tomorrow = new Date(morning); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(0, 5, 0, 0);
  assert.equal(visibleCards([today], { now: tomorrow.getTime() }).length, 0, 'a new day starts from nothing');
});
test('F09 le più recenti per prime, i posti restano al loro posto; storie dagli articoli salvati di recente', async () => {
  const { storyTopics } = await import('../../src/lib/foryou.js');
  const place = { kind: 'place', title: 'Osteria', url: 'https://maps.example/o' };
  const n = (u, h) => ({ kind: 'news', url: 'https://n.it/' + u, at: NOW - h * 3600e3 });
  assert.deepEqual(visibleCards([place, n('old', 3), n('new', 1), n('mid', 2)], { now: NOW }).map(c => c.url.split('/').pop()), ['o', 'new', 'mid', 'old']);
  assert.deepEqual(composeCards([place], [[n('a1', 5), n('a2', 1)], [n('b1', 2)]]).map(c => c.url.split('/').pop()), ['o', 'a2', 'b1', 'a1']);
  const saved = [{ title: 'Ciro Grillo, la Cassazione conferma la condanna per violenza sessuale', url: 'https://www.corriere.it/cronache/26_dicembre_20/ciro-grillo-cassazione-conferma-condanna.html', created: NOW - 2 * 864e5 },
    { title: 'Ricetta del tiramisù', url: 'https://www.instagram.com/p/abc', created: NOW - 864e5 }];
  const st = storyTopics(saved, { now: NOW });
  assert.deepEqual(st.map(t => t.topic), ['Ciro Grillo']);
  assert.ok(st[0].words.includes('Cassazione'), 'the words of the story go with its name');
  assert.match(st[0].from, /^Ciro Grillo, la Cassazione/, 'the card says which article it follows');
  assert.equal(storyTopics(saved, { now: NOW + 20 * 864e5 }).length, 1, 'still followed after twenty days');
  assert.deepEqual(storyTopics(saved, { now: NOW + 40 * 864e5 }), [], 'older than a month: no longer followed');
});
test('F04 scartata, poi riaperta offline → non torna', () => {
  const cards = [{ kind: 'place', title: 'Osteria', url: 'https://maps.example/osteria?utm_medium=x' }];
  const gone = ['https://maps.example/osteria'];
  assert.equal(visibleCards(cards, { now: NOW, gone }).length, 0);
});
test('F05 doppioni con parametri di tracciamento → uno; due articoli distinti restano', () => {
  const at = NOW - 3600e3;
  const r = composeCards([], [[{ kind: 'news', url: 'https://n.it/a?utm_source=g&x=1', at }, { kind: 'news', url: 'https://www.n.it/a?x=1&fbclid=9', at }, { kind: 'news', url: 'https://n.it/b', at }]]);
  assert.deepEqual(r.map(c => canonicalUrl(c.url)), ['https://n.it/a?x=1', 'https://n.it/b']);
});
test('F06 posti giù, 20 notizie → solo notizie, massimo 14, niente riempitivi', () => {
  const lists = Array.from({ length: 4 }, (_, t) => Array.from({ length: 5 }, (_, i) => ({ kind: 'news', url: `https://n.it/${t}/${i}`, at: NOW })));
  const r = composeCards([], lists);
  assert.ok(r.length <= 14 && r.every(c => c.kind === 'news'));
  assert.equal(visibleCards([...r, { kind: 'wiki', url: 'https://it.wikipedia.org/wiki/X' }], { now: NOW }).length, r.length);
});
test('F07 note private con il nome di un amico → nessun tema in rete', () => {
  const items = [
    { title: 'Appunti', note: 'Cena con Giulia Rossi da Giulia Rossi', created: NOW }, { title: 'Idea', note: 'Regalo per Giulia Rossi', created: NOW },
    it('Mostra di Giulia Rossi alla Triennale', 'https://a.it/1'), it('Intervista a Giulia Rossi', 'https://a.it/2'),
  ];
  assert.deepEqual(topicsOf(items, { now: NOW, exclude: ['Giulia Rossi'] }), []);
  // own notes never count, even without the exclusion
  assert.deepEqual(topicsOf(items.slice(0, 2), { now: NOW }), []);
});
test('F08 Como → Lugano veloce, la risposta di Como arriva per ultima → resta Lugano', async () => {
  const latest = latestOnly(); let shown = null;
  const ask = (city, ms) => { const ok = latest(); return new Promise(r => setTimeout(r, ms)).then(() => { if (ok()) shown = city; }); };
  await Promise.all([ask('Como', 30), ask('Lugano', 5)]);
  assert.equal(shown, 'Lugano');
});

test('F10 più argomenti: storie, nomi ricorrenti, nomi singoli con una prova, temi da tre scoperte', async () => {
  const { carouselTopics } = await import('../../src/lib/foryou.js');
  const s = (title, d, url = `https://www.instagram.com/p/${encodeURIComponent(title)}`) => ({ title, url, created: NOW - d * 864e5, note: 'nota privata su Marta' });
  const saved = [s('Ciro Grillo, la Cassazione conferma la condanna per violenza sessuale', 4, 'https://www.corriere.it/cronache/26_dicembre_20/ciro-grillo-cassazione-conferma-condanna.html'),
    s('Dove mangiare a Lisbona: ristoranti tipici', 5), s('Ristoranti a Milano con giardino', 6), s('La trattoria di Marta Neri a Bergamo', 7), s('Lisbona', 8)];
  const t = carouselTopics(saved, { now: NOW, exclude: ['Marta Neri'] }); const by = n => t.find(x => x.topic === n);
  assert.equal(by('Ciro Grillo').story, true);
  assert.equal(by('Cassazione'), undefined, 'a second name of a story already followed is not a subject');
  assert.ok(by('Milano').once && by('Milano').words.includes('ristoranti'), 'a single save goes with its other words');
  assert.ok(by('Cibo').theme && by('Cibo').words.filter(w => w === 'ristoranti').length === 2);
  assert.doesNotMatch(JSON.stringify(t), /marta|neri|nota privata/i, 'no friends, no notes');
  assert.deepEqual(carouselTopics([s('Lisbona', 1)], { now: NOW }), [], 'a bare name proves nothing');
});
test('F11 i temi trovano solo notizie vicine a ciò che salvi', async () => {
  const { NewsIndex } = await import('../../news.mjs');
  const ix = new NewsIndex({ now: () => NOW }); const add = (title, k) => ix.add({ title, url: `https://www.giornale.it/2020/x/${k}-articolo.html`.replace('2020/', ''), at: NOW - 36e5 });
  for (let i = 0; i < 1500; i++) add(`Cronaca numero${i}a del comune${i}b, lavori${i}c in corso${i}d`, `r${i}`);
  ['Nuovo ristorante a Milano, apre in Brera', 'Chef stellato apre un ristorante sul mare', 'Ristorante chiuso dopo il controllo', 'Milano, traffico in tilt', 'La ricetta dei ristoranti di Milano'].forEach((t, i) => add(t, `n${i}`));
  const got = ix.theme('Cibo', { words: ['ristoranti', 'ristoranti', 'milano', 'giardino', 'lisbona'] }).map(c => c.title);
  assert.deepEqual(got.sort(), ['Chef stellato apre un ristorante sul mare', 'Nuovo ristorante a Milano, apre in Brera']);
  assert.deepEqual(ix.theme('Sconosciuto', { words: ['ristoranti', 'milano'] }), []);
  // One save only: the name alone is not enough.
  assert.deepEqual(ix.subject('Milano', { words: ['ristoranti'], strict: true }).map(c => c.title), ['Nuovo ristorante a Milano, apre in Brera']);
});

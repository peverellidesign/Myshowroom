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
test('F12 il meglio dei temi: decide la sezione del giornale, niente cronaca nera né elenchi', async () => {
  const { NewsIndex, sectionsOf } = await import('../../news.mjs');
  const ix = new NewsIndex({ now: () => NOW }); const add = (title, url, h = 1) => ix.add({ title, url, at: NOW - h * 36e5 });
  add('Ruba vino in una cantina, il proprietario lo insegue', 'https://www.giornale.it/cronaca/ruba-vino.html');
  add('Rapina in un ristorante del centro, due arrestati', 'https://www.giornale.it/cucina/rapina-ristorante.html');
  add('Le nuove enoteche con cucina di Milano', 'https://www.giornale.it/cucina/enoteche-milano.html', 5);
  add('La pizza napoletana entra nel menu dei grandi hotel', 'https://www.gamberorosso.it/notizie/pizza-hotel.html', 1);
  add('Guida ai vini: archivi della rubrica settimanale', 'https://www.giornale.it/vino/archivi-rubrica.html');
  assert.deepEqual(ix.best('Cibo', {}).map(c => c.title), ['La pizza napoletana entra nel menu dei grandi hotel', 'Le nuove enoteche con cucina di Milano']);
  assert.deepEqual(ix.best('Sconosciuto', {}), []); assert.equal(sectionsOf('non un link'), 0);
  // Told by three newsrooms: before a newer one told by a single one.
  ['a', 'b', 'c'].forEach(h => add('Il Louvre apre una nuova ala dedicata al Rinascimento', `https://www.${h}giornale.it/cultura/louvre-nuova-ala.html`, 9));
  add('Una piccola mostra nel borgo antico', 'https://www.giornale.it/cultura/mostra-borgo.html', 1);
  assert.match(ix.best('Arte e cultura', {})[0].title, /Louvre/);
  const big = new NewsIndex({ now: () => NOW }); for (let i = 0; i < 1500; i++) big.add({ title: `Cronaca numero${i}a del comune${i}b, lavori${i}c`, url: `https://www.giornale.it/x/${i}-articolo.html`, at: NOW - 36e5 });
  assert.equal(big.sameEvent('Contrabbando di chip, incriminata Megaspeed', 'Megaspeed: trasferimento illegale di server'), true);
  assert.equal(big.sameEvent('Cronaca di Como, neve in centro', 'Cronaca di Lecco, treni fermi'), false);
});
test('F13 prima i seguiti, poi i nomi, poi i temi; dentro ogni gruppo la più recente', () => {
  const c = (u, rank, h) => ({ kind: 'news', url: `https://n.it/${u}`, at: NOW - h * 6e4, rank });
  const cards = composeCards([], [[c('tema', 2, 1), c('tema2', 2, 3)], [c('nome', 1, 2)], [c('storia', 0, 9)]]);
  assert.deepEqual(cards.map(x => x.url.split('/').pop()), ['storia', 'nome', 'tema', 'tema2']);
  assert.deepEqual(visibleCards([...cards].reverse(), { now: NOW }).map(x => x.url), cards.map(x => x.url));
});
test('F14 due «Non mi interessa» tolgono l’argomento per un mese; un «Salva» lo riporta subito', async () => {
  const { learn, withTaste, muted } = await import('../../src/lib/foryou.js');
  const T = [{ topic: 'Rolex' }, { topic: 'Design', theme: true }, { topic: 'Cibo', theme: true }];
  let t = learn({}, 'Design', false, NOW); assert.equal(withTaste(T, t, NOW).length, 3, 'once is not enough');
  t = learn(t, 'design', false, NOW); assert.equal(muted(t, 'Design', NOW), true);
  assert.deepEqual(withTaste(T, t, NOW).map(x => x.topic), ['Rolex', 'Cibo']);
  assert.equal(withTaste(T, t, NOW + 31 * 864e5).length, 3, 'forgotten after a month');
  assert.equal(muted(learn(t, 'Design', true, NOW), 'Design', NOW), false);
  assert.deepEqual(withTaste(T, learn({}, 'Cibo', true, NOW), NOW).map(x => x.topic), ['Rolex', 'Cibo', 'Design']);
  assert.deepEqual(withTaste(T, null, NOW), T);
});
test('F15 il perché di ogni notizia: la scoperta giusta, e l’amico a cui interessa', async () => {
  const { reasonFor } = await import('../../src/lib/foryou.js');
  const s = (title, d, by) => ({ title, url: `https://a.it/${encodeURIComponent(title)}`, created: NOW - d * 864e5, by });
  const saved = [s('Divano in lino, design italiano', 1), s('Lampade di design in vetro di Murano', 9), s('Rolex Daytona', 3), s('Ciro Grillo, la Cassazione conferma', 4)];
  const T = [{ topic: 'Ciro Grillo', story: true, from: 'Ciro Grillo, la Cassazione conferma' }, { topic: 'Rolex' }, { topic: 'Design', theme: true }];
  const r = (topic, title, fr) => reasonFor({ topic, title }, T, saved, fr);
  assert.equal(r('Ciro Grillo', 'Grillo, la reazione').saved[0].title, 'Ciro Grillo, la Cassazione conferma');
  const lamp = r('Design', 'Il vetro di Murano torna nelle lampade'); assert.match(lamp.saved[0].title, /^Lampade/); assert.equal(lamp.close, true);
  assert.equal(r('Design', 'Un nuovo grattacielo a Dubai'), null, 'same theme, but nothing in common: not shown');
  assert.equal(reasonFor({ topic: 'Viaggi', title: 'Lago d’Idro, il glamping è una favola' }, [{ topic: 'Viaggi', theme: true }], [s('Hotel sul lago di Como', 1)]), null, '«lago» ties nothing');
  assert.equal(r('Rolex', 'Rolex, nuovi modelli').n, 1);
  assert.equal(r('Rolex', 'Rolex, nuovi modelli', [s('Rolex Submariner', 2, 'edo')]).friend, 'edo');
  assert.equal(r('Design', 'Un nuovo grattacielo a Dubai', [s('Lampade di design', 2, 'edo')]), null);
  assert.equal(r('Altro', 'x'), null);
});
test('F16 «Regione» non è un argomento: Como e la Val d’Aosta non si legano', async () => {
  const { carouselTopics, reasonFor, subjectsOf } = await import('../../src/lib/foryou.js'); const { farApart, regionsIn } = await import('../../src/lib/italia.js'); const { NewsIndex } = await import('../../news.mjs');
  const s = (title, d, note = '') => ({ title, note, url: `https://www.ciaocomo.it/2026/12/20/${encodeURIComponent(title)}/`, created: NOW - d * 864e5 });
  const saved = [s('Regione premia 32 ‘nuove’ attività storiche di Como e provincia', 5, '• La Regione Lombardia riconosce 32 attività'), s('Bando della Regione per le botteghe', 6), s('Il Comune e la Regione per il lungolago di Como', 9)];
  const T = carouselTopics(saved, { now: NOW });
  assert.ok(!T.some(t => /^(regione|comune|bando)$/i.test(t.topic)), JSON.stringify(T.map(t => t.topic)));
  assert.ok(!subjectsOf('Il premio della Regione Lombardia').has('regione lombardia'));
  assert.ok(subjectsOf('Una sera al Duomo di Milano').has('duomo di milano'), 'a place to see stays');
  const card = { topic: 'Economia', title: 'Energia, il bonus della Regione rischia di creare valdostani di serie A e di serie B' };
  assert.equal(reasonFor(card, [{ topic: 'Economia', theme: true }], saved)?.close ?? false, false);
  assert.equal(farApart('Attività storiche di Como', 'Il bonus ai valdostani'), true);
  assert.equal(farApart('Attività storiche di Como', 'Lombardia, premi alle botteghe'), false, 'same region');
  assert.equal(farApart('Ristoranti a Milano', 'Nuovi ristoranti'), false, 'no place, no conflict');
  assert.deepEqual([...regionsIn('Un romanzo comodo sul comune')], [], 'words that only begin like a place');
  // The server's own check: a word headlines also write in lower case is not a name.
  const ix = new NewsIndex({ now: () => NOW }); const add = (title, k) => ix.add({ title, url: `https://www.giornale.it/x/${k}-articolo.html`, at: NOW - 36e5 });
  for (let i = 0; i < 30; i++) add(`Oggi ${i % 4 ? 'Superbonus' : 'superbonus'} numero${i}a lavori${i}b`, i); for (let i = 0; i < 30; i++) add(`Oggi Rolex numero${i}c modello${i}d`, `r${i}`);
  assert.equal(ix.common(ix.vocab.get('superbonus')), true); assert.equal(ix.common(ix.vocab.get('rolex')), false);
  assert.deepEqual(ix.subject('Superbonus', { words: ['lavori1b'] }), []);
});
test('F16b la città salvata da un amico non basta: serve un legame con la notizia', async () => {
  const { reasonFor } = await import('../../src/lib/foryou.js'); const mates = [{ title: 'Un sentiero a Sintra, vicino a Lisbona', url: 'https://x.example/1', by: 'elio' }]; const T = [{ topic: 'Lisbona', n: 2 }];
  assert.equal(reasonFor({ topic: 'Lisbona', title: 'Lisbona, offerto prolungamento dell’affitto' }, T, [], mates), null);
  assert.equal(reasonFor({ topic: 'Lisbona', title: 'Lisbona, riapre il sentiero di Sintra' }, T, [], mates)?.friend, 'elio');
  assert.equal(reasonFor({ topic: 'Lisbona', title: 'Lisbona, offerto prolungamento dell’affitto' }, T, [{ title: 'Ristoranti a Lisbona', url: 'https://x.example/2' }], mates)?.friend, 'elio');
});
test('F18 posti degli amici: solo condivisi, solo lì, mai quelli già tuoi', async () => {
  const { friendCards } = await import('../../src/lib/foryou.js'); const elio = { id: 'e' }, marta = { id: 'm' }; const inPlace = (l, c) => (l || []).filter(i => i.title.includes(c));
  const it = (id, title, url = `https://x.example/${id}`) => ({ id, title, url });
  const shared = { e: { items: [it(1, 'Time Out Market, Lisbona'), it(2, 'Un bar a Roma'), it(3, 'Sintra, Lisbona')], share: { can_save: true } }, m: { items: [it(4, 'Belém, Lisbona'), it(5, 'Time Out Market, Lisbona', 'https://x.example/1')] } };
  const trips = [{ id: 'e', person: elio, place: 'Lisbona', mode: 'going' }]; const run = o => friendCards(trips, shared, { inPlace, people: [elio, marta], ...o });
  assert.deepEqual(run().map(c => [c.item.id, c.by.id]), [[1, 'e'], [3, 'e'], [4, 'm']]);
  assert.deepEqual(run({ gone: ['friend:3'], saved: ['https://x.example/1'] }).map(c => c.item.id), [4]);
  assert.deepEqual(friendCards([], shared, { inPlace, people: [elio] }), []); assert.deepEqual(friendCards([{ id: 'me', mine: true, place: 'Roma', mode: 'here' }], shared, { inPlace, people: [elio, marta] }).map(c => c.item.id), [2]);
});
test('F19 il carosello: prima gli incroci, poi notizie e amici; una scheda vista riposa', async () => {
  const { mixCards, resting } = await import('../../src/lib/foryou.js');
  assert.deepEqual(mixCards({ crossings: ['x', 'y'], news: [1, 2, 3], friends: ['a'] }), ['x', 'y', 1, 'a', 2, 3]); assert.equal(mixCards({ news: Array.from({ length: 30 }, (_, i) => i) }).length, 30, 'no small cap');
  const r = resting({ a: '2026-12-29', b: '2026-12-26', c: '2026-12-20' }, ['z'], '2026-12-29'); assert.deepEqual(['a', 'b', 'c', 'z', 'new'].map(r), [false, true, false, true, false]);
});
test('F20 il luogo e il tipo di un posto, dalle parole', async () => {
  const { placeOf, groupOfPlace, atPlace } = await import('../../src/lib/crossings.js');
  for (const [t, p, g] of [['Hotel Memmo Alfama, Lisbona', 'Lisbona', 'sleep'], ['Hotel con ristorante sul lago, Como', 'Como', 'sleep'], ['Osteria del Gallo, Como', 'Como', 'eat'], ['Un sentiero a Sintra, vicino a Lisbona', 'Sintra', 'see'], ['Cena al porto', '', 'eat'], ['Spiagge di Porto Cervo', '', ''], ['Ristoranti a Porto', 'Porto', 'eat'], ['È comodo e bello', '', '']]) assert.deepEqual([placeOf({ title: t }), groupOfPlace({ title: t })], [p, g], t);
  assert.equal(placeOf({ title: 'Cervejaria Ramiro', collection: 'Lisbona 2027' }), 'Lisbona'); assert.equal(placeOf({ title: 'Bar di Nesso' }, ['Nesso, Italia']), 'Nesso');
  assert.deepEqual(['Lisbona', 'Amsterdam', 'Il Cairo', "L'Avana"].map(atPlace), ['a Lisbona', 'ad Amsterdam', 'al Cairo', 'all’Avana']);
});
test('F21 il pezzo che manca, tu e un amico, chiedi', async () => {
  const { crossCards } = await import('../../src/lib/crossings.js'); let n = 0; const it = (title, x = {}) => ({ id: `i${++n}`, title, url: `https://x.example/${n}`, category: 'Luoghi', ...x });
  const mine = [it('Osteria uno, Lisbona'), it('Ristorante due, Lisbona'), it('Bar tre, Lisbona')]; const marta = { id: 'm' }, elio = { id: 'e' };
  const hotel = it('Hotel Alfama, Lisbona'), museum = it('Museo del Azulejo, Lisbona'); const shared = { m: { items: [hotel, museum, it('Hotel a Roma')], share: { can_save: true } }, e: { items: [it('Vecchio articolo, hotel Lisbona', { url: 'https://www.quicomo.it/2026/01/02/hotel-chiuso.html' })] } };
  const run = o => crossCards({ items: mine, shared, people: [marta, elio], ...o }); const all = run();
  assert.deepEqual(all.map(c => c.kind), ['gap', 'pair', 'gap']); assert.deepEqual([all[0].item.id, all[0].by.id, all[0].group, all[0].have.group, all[0].have.items.length], [hotel.id, 'm', 'sleep', 'eat', 3]); assert.equal(all[2].item.id, museum.id);
  assert.deepEqual([all[1].by.id, all[1].place, all[1].n], ['m', 'Lisbona', 5]);
  assert.ok(!run({ spaces: [{ name: 'Weekend a Lisbona', memberIds: ['m'] }] }).some(c => c.kind === 'pair'), 'already a space of ours');
  assert.ok(!run({ rest: u => u.startsWith('gap:') }).some(c => c.kind === 'gap'));
  assert.ok(!crossCards({ items: [...mine, { ...hotel, id: 'copy' }], shared, people: [marta] }).some(c => c.item?.id === hotel.id), 'already mine');
  assert.deepEqual(crossCards({ items: mine, shared: {}, people: [elio] }).map(c => [c.kind, c.group]), [['ask', 'sleep']]);
  assert.deepEqual(crossCards({ items: mine, shared: {}, people: [] }), [], 'nobody to ask');
  assert.deepEqual(crossCards({ items: mine.slice(0, 1), shared, people: [marta] }), [], 'one save is not a plan'); assert.equal(crossCards({ items: mine.slice(0, 1), shared, people: [marta], going: ['Lisbona'] })[0].kind, 'gap', 'unless you are going');
  assert.deepEqual(crossCards({ items: [1, 2, 3].map(k => it(`Como, la protesta numero ${k} al museo`, { url: `https://www.quicomo.it/2026/12/2${k}/p.html` })), shared, people: [marta] }), [], 'town news are not places');
});
test('F22 il tema da solo non basta: Harry Potter non arriva a chi salva musei', async () => {
  const { reasonFor, carouselTopics } = await import('../../src/lib/foryou.js');
  const s = (title, d) => ({ title, url: `https://a.it/${encodeURIComponent(title)}`, created: NOW - d * 864e5 });
  const saved = [s('Mostra di Caravaggio a Milano', 1), s('Museo Egizio di Torino, la nuova sala', 2), s('La serie TV sulla moda degli anni 90', 3), s('Botteghe storiche di Como', 4), s('Censimento delle botteghe artigiane storiche', 5)];
  const r = (topic, title, list = saved) => reasonFor({ topic, title, rank: 2 }, [{ topic, theme: true }], list);
  for (const t of ['Debutto boom per la serie Hbo su Harry Potter, l’esordio più alto di sempre', 'Harry Potter torna con la serie tv e rilancia il dibattito su Rowling', 'Il misterioso addio di Raoul Bova a Don Matteo']) assert.equal(r('Arte e cultura', t), null, t);
  assert.equal(r('Arte e cultura', 'Una mostra di Caravaggio apre a Napoli'), null, 'another city than the one saved');
  assert.match(r('Arte e cultura', 'Milano, la mostra di Caravaggio prolungata').saved[0].title, /^Mostra/);
  assert.equal(r('Economia', 'Anzio, al via il censimento delle botteghe e attività storiche', saved.slice(0, 4)), null, 'the shops of Como, not of Anzio');
  assert.ok(!carouselTopics([s('Film da vedere a Natale', 1), s('Il pranzo di Natale', 2), s('Hotel per Capodanno', 3)], { now: NOW }).some(t => /natale|capodanno/i.test(t.topic)), 'a holiday is not a subject');
});
test('F23 quello che salvi mentre sei lì: posti, non notizie né altre città', async () => {
  const { savedThere } = await import('../../src/lib/crossings.js'); const at = Date.parse('2026-12-30T10:00:00Z'); const since = new Date(at).toISOString();
  const i = (id, title, h, x = {}) => ({ id, title, url: `https://x.example/${id}`, category: 'Pagine', created: at + h * 36e5, ...x });
  const list = [i('dopo', 'Cervejaria Ramiro', 5, { category: 'Luoghi' }), i('prima', 'Pastel de nata', 1, { category: 'Luoghi' }), i('vecchio', 'Osteria', -5, { category: 'Luoghi' }), i('roma', 'Trattoria a Roma', 2), i('idea', 'Lampada in vetro', 2), i('hotel', 'Hotel Alfama', 3), i('news', 'Lisbona, hotel chiuso', 3, { url: 'https://www.quicomo.it/2026/12/30/hotel-lisbona-chiuso.html' })];
  assert.deepEqual(savedThere(list, { place: 'Lisbona, Portogallo', since }).map(x => x.id), ['prima', 'hotel', 'dopo']);
  assert.deepEqual(savedThere(list, { place: 'Lisbona', since: null }), []);
});

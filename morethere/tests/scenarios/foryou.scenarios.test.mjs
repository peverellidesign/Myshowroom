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
  assert.equal(r('Design', 'Un nuovo grattacielo a Dubai').close, false, 'same theme, but nothing in common: not claimed');
  assert.equal(reasonFor({ topic: 'Viaggi', title: 'Lago d’Idro, il glamping è una favola' }, [{ topic: 'Viaggi', theme: true }], [s('Hotel sul lago di Como', 1)]).close, false, '«lago» ties nothing');
  assert.equal(r('Rolex', 'Rolex, nuovi modelli').n, 1);
  assert.equal(r('Rolex', 'Rolex, nuovi modelli', [s('Rolex Submariner', 2, 'edo')]).friend, 'edo');
  assert.equal(r('Design', 'Un nuovo grattacielo a Dubai', [s('Lampade di design', 2, 'edo')]).friend, null);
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
test('F17 prodotti nuovi: solo lanci veri dai canali dei marchi', async () => {
  const { parseFeed, launchesOf, productName, productsFor, useBrands } = await import('../../brands.mjs'); const at = d => new Date(NOW - d * 864e5);
  const rss = `<rss><channel><title>Sala stampa</title>${[['Samsung svela la gamma Soundbar 2027', 1], ['Samsung annuncia le nuove nomine ai vertici', 0], ['Risultati del trimestre: nuovi ricavi', 0], ['Football&amp;apos;s new boot launches', 2]].map(([t, d], k) => `<item><title><![CDATA[${t}]]></title><link>https://news.example.com/${k}</link><pubDate>${at(d).toUTCString()}</pubDate><media:content url="https://img.example.com/${k}.jpg" medium="image" /></item>`).join('')}</channel></rss>`;
  const items = parseFeed(rss); assert.equal(items.length, 4); assert.equal(items[0].image, 'https://img.example.com/0.jpg');
  assert.deepEqual(launchesOf({ name: 'Samsung' }, items, NOW).map(e => e.title), ['Samsung svela la gamma Soundbar 2027', "Football's new boot launches"]);
  const entry = (t, d, k) => `<entry><published>${at(d).toISOString()}</published><link rel="alternate" type="text/html" href="https://shop.example.com/products/${k}"/><title>${t}</title><summary type="html"><![CDATA[<img width="200" src="https://cdn.example.com/${k}.jpg">]]></summary></entry>`;
  const shop = [entry('MOIRE - Bags - Pouch Bag - Unisex - Beige Khaki', 3, 1), entry('MOIRE - Bags - Pouch Bag - Unisex - Black', 3, 2), entry('E. BRICE - Headwear - Hat - Kid unisex - Blue', 1, 3), ...Array.from({ length: 12 }, (_, i) => entry(`2750 COTU ${i} - Sneaker`, 0, `s${i}`))].join('');
  const list = launchesOf({ name: 'K-Way', shop: true }, parseFeed(shop), NOW);
  assert.deepEqual(list.map(e => e.title), ['Moire, Pouch Bag'], 'one per product, no children, no catalogue moved in one day'); assert.equal(list[0].image, 'https://cdn.example.com/1.jpg');
  assert.equal(productName('Zaino uomo porta pc 15,6"'), 'Zaino uomo porta pc 15,6"');
  useBrands({ 'K-Way': list, Apple: [{ title: 'Apple presenta un nuovo iPad', url: 'https://www.apple.com/1', at: NOW - 864e5, image: '' }, { title: 'Apple presenta il vecchio', url: 'https://www.apple.com/2', at: NOW - 60 * 864e5, image: '' }] });
  assert.deepEqual(productsFor([{ topic: 'Moda', theme: true }], { now: NOW }).map(p => p.brand), ['K-Way']);
  const named = productsFor([{ topic: 'Apple' }, { topic: 'Cibo', theme: true }], { now: NOW }); assert.equal(named.length, 1, 'nothing old, nothing off theme'); assert.equal(named[0].named, true);
  assert.deepEqual(productsFor([{ topic: 'Attualità', theme: true }], { now: NOW }), []); useBrands({});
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
test('F19 prodotti per un giorno, un marchio una volta; il carosello alterna', async () => {
  const { productCards, mixCards, learn } = await import('../../src/lib/foryou.js'); const p = (brand, title, d, x = {}) => ({ kind: 'product', brand, title, url: `https://${brand}.example/${title.length}`, at: NOW - d * 864e5, ...x });
  const all = [p('Rains', 'Cappotto', 1), p('Piquadro', 'Zaino porta computer', 9), p('Piquadro', 'Borsa a mano', 1), p('Apple', 'Nuovo iPad', 12, { named: true }), p('Fellow', 'Macinino', 3)]; const items = [{ title: 'Uno zaino da viaggio' }];
  const got = productCards(all, { items, today: 'oggi' }); assert.deepEqual(got.map(x => x.title), ['Nuovo iPad', 'Zaino porta computer', 'Cappotto']);
  assert.ok(!productCards(all, { items, today: 'domani', seen: { [got[0].url]: 'oggi' } }).some(x => x.brand === 'Apple'), 'seen yesterday: not news any more');
  const no = learn(learn({}, 'Rains', false), 'Rains', false); assert.ok(!productCards(all, { items, taste: no }).some(x => x.brand === 'Rains'));
  assert.deepEqual(mixCards({ news: [1, 2, 3, 4, 5], friends: ['a'], products: ['x', 'y'] }), [1, 'a', 2, 'x', 3, 4, 'y', 5]); assert.deepEqual(mixCards({ products: ['x'] }), ['x']);
});

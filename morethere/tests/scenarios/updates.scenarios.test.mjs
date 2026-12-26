// U01–U24: «Aggiornamenti» on a saved article: the same story (news.mjs: NewsIndex), only links that open
// (robotsAllow, readable), only public words leave the phone (src/lib/foryou.js: storyWords).
import test from 'node:test';
import assert from 'node:assert/strict';
import { updateTopicOf, storyWords, wordsAround, tidyUpdates, agoLabel } from '../../src/lib/foryou.js';
import { NewsIndex, headlineOf, dayInUrl, robotsAllow, readable, readList, sameTelling } from '../../news.mjs';
import { metaContent } from '../../preview.mjs';

const NOW = Date.parse('2026-12-25T12:00:00Z');
const h = n => NOW - n * 3600e3;

test('U01 argomento: il nome proprio più completo del titolo di un link', () => {
  assert.equal(updateTopicOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'Rolex Daytona, il cronografo più amato' }), 'Rolex Daytona');
  assert.equal(updateTopicOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'La lampada di Gae Aulenti' }), 'Gae Aulenti');
  assert.equal(updateTopicOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'Weekend a New York' }), 'New York');
});
test('U02 niente argomento per note, foto e titoli senza nomi: nulla esce dal telefono', () => {
  assert.equal(updateTopicOf({ title: 'Rolex Daytona' }), '', 'a note without a link');
  assert.equal(updateTopicOf({ url: 'file:///x', title: 'Rolex Daytona' }), '');
  assert.equal(updateTopicOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'ricetta del risotto' }), '');
});
test('U03 il nome di un amico non diventa mai l’argomento', () => {
  assert.equal(updateTopicOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'Edoardo Rossi alla mostra di Gae Aulenti' }, { exclude: ['Edoardo Rossi'] }), 'Gae Aulenti');
});
// Two weeks of ordinary news around the ones under test: common words become common, names stay rare.
const PLACES = 'Milano Roma Torino Como Napoli Bari Cagliari Venezia Genova Palermo'.split(' ');
const WHAT = ['il Comune approva il nuovo bilancio', 'incidente sulla statale, due feriti', 'arrestato un uomo per violenza e rapina', 'il processo in tribunale, chiesta la condanna', 'mostra in centro per Natale', 'calcio, vittoria della squadra in casa', 'aprono nuovi negozi e attività in centro', 'ospedale, nuovo reparto per bambini', 'il governo e la manovra, voto in aula', 'traffico e lavori in via principale', 'violenza sessuale, condannati in appello due uomini', 'esce di casa e scompare, tragico epilogo: ritrovato senza vita', 'anziano disperso, trovato senza vita in un canale', 'ritrovata in cerca di funghi, esce dal bosco', 'terapie e seduta prima del Natale'];
const syl = 'ba ce di fo gu la me ni po ru sa te vi zo'.split(' ');
const odd = n => { let w = ''; for (let k = 0; k < 4; k++) { w += syl[n % 14]; n = Math.floor(n / 14); } return w; };
function news(list, now = NOW) {
  const ix = new NewsIndex({ now: () => now });
  for (let k = 0; k < 4000; k++) ix.add({ title: `${k % 12 ? odd(k * 7 + 3).replace(/^./, c => c.toUpperCase()) : PLACES[(k / 12) % 10]}, ${WHAT[k % 15]} ${odd(k * 13 + 5)}`, url: `https://www.giornale${k % 40}.it/cronaca/fatto-${k}.html`, lead: `Le notizie di oggi: ${WHAT[(k + 5) % 15]}`, at: now - (k % 320) * 3600e3 });
  list.forEach(([title, hours, lead = ''], n) => ix.add({ title, lead, url: `https://n${n}.it/articolo/${n + 1}`, at: now - hours * 3600e3 }));
  return ix;
}
const art = (title, note = '', url = 'https://www.ilpost.it/2026/12/15/una-notizia/') => ({ title, note, url, created: h(200) });
const follow = (ix, item) => { const w = storyWords(item); return ix.story({ title: w.title.join(' '), lead: w.lead.join(' ') }, { since: Date.parse(w.since) }).filter(c => !c.same).sort((a, b) => b.at - a.at).map(c => c.title); };

test('U04 lo stesso processo sì; un omonimo, lo stesso reato altrove e la stessa città no', () => {
  const ix = news([
    ['Ciro Grillo, la Cassazione conferma le condanne per violenza', 2, 'La Corte su Ciro Grillo e gli amici condannati in appello a Sassari'],
    ['Beppe Grillo, nuovo post sul blog contro il governo', 1],
    ['Sassari, condannati in appello due uomini per violenza sessuale', 3],
    ['Processo a Ciro Grillo e agli amici: la difesa ricorre dopo l’appello', 30, 'I legali di Ciro Grillo'],
  ]);
  assert.deepEqual(follow(ix, art('Ciro Grillo e i suoi amici condannati in appello per violenza sessuale', '• La Corte d’appello di Sassari conferma le condanne per Ciro Grillo')), ['Ciro Grillo, la Cassazione conferma le condanne per violenza', 'Processo a Ciro Grillo e agli amici: la difesa ricorre dopo l’appello']);
});
test('U05 «botteghe storiche di Como»: le botteghe di Como, non Como né le botteghe altrove', () => {
  const ix = news([
    ['Como, chiude una delle botteghe storiche del centro', 3], ['Como, riapre il museo storico della seta', 1],
    ['Calcio Como, vittoria al Sinigaglia', 0.5], ['Bergamo, le botteghe artigiane del borgo', 2],
  ]);
  assert.deepEqual(follow(ix, art('Le botteghe storiche di Como')), ['Como, chiude una delle botteghe storiche del centro']);
});
test('U06 il reparto di un ospedale di Cagliari non è il Cagliari calcio', () => {
  const ix = news([['Cagliari, terapie per Mina: seduta prima del Natale', 1], ['Terapia intensiva pediatrica al Brotzu di Cagliari, arriva il secondo paziente', 4], ['Lutto nel calcio: morto l’ex del Cagliari', 2]]);
  assert.deepEqual(follow(ix, art('Primo ricovero nella nuova Terapia intensiva pediatrica a Cagliari', '• Il reparto del Brotzu accoglie un bambino di sei anni')), ['Terapia intensiva pediatrica al Brotzu di Cagliari, arriva il secondo paziente']);
});
test('U07 una cronaca senza nomi non pesca casi simili altrove: meglio niente', () => {
  const ix = news([['Esce di casa e non torna: ritrovato senza vita in un canale', 5], ['Esce in cerca di funghi, ritrovata senza vita', 2]]);
  assert.deepEqual(follow(ix, art('Esce di casa e scompare, tragico epilogo: ritrovato senza vita nel bosco')), []);
});
test('U08 la stessa notizia raccontata da un altro giornale non è un aggiornamento; prima dell’articolo nemmeno', () => {
  const ix = news([
    ['Disastro di Pioltello, confermate in appello le assoluzioni dei vertici Rfi', 220], ['Disastro di Pioltello, confermate in appello le assoluzioni per i vertici di Rfi', 100],
    ['Pioltello, la Procura ricorre in Cassazione contro le assoluzioni di Rfi', 20, 'Dopo l’appello sul disastro ferroviario'], ['Pioltello, Rfi: attesa per l’appello sulle assoluzioni', 300, 'Il disastro ferroviario'],
  ]);
  assert.deepEqual(follow(ix, art('Disastro di Pioltello: confermate in appello le assoluzioni dei vertici Rfi')), ['Pioltello, la Procura ricorre in Cassazione contro le assoluzioni di Rfi']);
});
test('U09 «Per te»: il soggetto è nominato come nome, non è un omonimo; un nome largo vuole una parola tua', () => {
  const ix = news([['Rolex, i nuovi modelli presentati a Ginevra', 1], ['Rubati tre orologi di lusso in gioielleria', 1], ['Jax Taylor torna in televisione', 1], ['Como, le botteghe storiche premiate dalla Regione', 1], ['Litiga in strada e finisce in caserma a Ferrara', 1], ['Ferrari, il nuovo modello svelato a Maranello', 1]]);
  const t = (n, words = []) => ix.subject(n, { words, since: h(5) }).map(c => c.title);
  assert.deepEqual(t('Rolex'), ['Rolex, i nuovi modelli presentati a Ginevra']);
  assert.deepEqual(t('Ferrari'), ['Ferrari, il nuovo modello svelato a Maranello']);
  assert.deepEqual(t('Jax', ['cane', 'tumore']), []);
  assert.deepEqual(t('Como', ['botteghe', 'storiche']), ['Como, le botteghe storiche premiate dalla Regione']);
});
test('U10 etichetta del tempo', () => {
  assert.equal(agoLabel(NOW - 20e3, NOW), 'adesso');
  assert.equal(agoLabel(NOW - 12 * 60e3, NOW), '12 min fa');
  assert.equal(agoLabel(h(1), NOW), '1 ora fa');
  assert.equal(agoLabel(h(5), NOW), '5 ore fa');
  assert.equal(agoLabel(h(30), NOW), 'ieri');
  assert.equal(agoLabel(h(24 * 4), NOW), '4 giorni fa');
});


test('U11 dal telefono escono solo le parole pubbliche dell’articolo: mai le note, un amico, un titolo riscritto per sé', () => {
  const url = 'https://www.corriere.it/cronache/26_dicembre_20/ciro-grillo-cassazione-conferma-condanna-violenza.html';
  const w = storyWords({ url, title: 'Ciro Grillo, la Cassazione conferma la condanna', note: '• La difesa annuncia ricorso\nMia nota privata su Ginevra\nPerché ti interessa: segui il caso', created: h(20) });
  assert.deepEqual(w.title, ['Ciro', 'Grillo', 'Cassazione', 'conferma', 'condanna']);
  assert.equal(w.since, '2026-12-20');
  assert.doesNotMatch(JSON.stringify(w), /Ginevra|privata|segui/);
  const own = storyWords({ url, title: 'Da far leggere a mia sorella domani', created: h(20) });
  assert.doesNotMatch(JSON.stringify(own), /sorella|leggere/i, 'your own title stays on the phone');
  assert.match(own.title.join(' '), /grillo cassazione/i);
  assert.doesNotMatch(JSON.stringify(storyWords({ url: 'https://www.ilpost.it/2026/12/20/mostra/', title: 'Edoardo Rossi alla mostra di Gae Aulenti a Milano', created: h(20) }, { exclude: ['Edoardo Rossi'] })), /Edoardo|Rossi/);
  assert.equal(storyWords({ url: 'https://www.instagram.com/p/x/', title: 'Ciro Grillo condannato in appello' }), null);
  assert.deepEqual(wordsAround([{ url: 'https://a.it/1', title: 'Le botteghe storiche di Como' }, { url: 'https://a.it/2', title: 'Como, botteghe e mercati' }], 'Como')[0], 'botteghe');
});
import { stripPromo } from '../../src/lib/text.js';
import { tidyPreview } from '../../preview.mjs';
test('U12 i richiami del sito («Segui La Zampa su Facebook (clicca qui)… newsletter») non sono contenuto', () => {
  const promo = 'Segui La Zampa su Facebook (clicca qui), Instagram (clicca qui) e X (clicca qui) - Non perderti le migliori notizie e storie, iscriviti alla newsletter settima...';
  assert.equal(stripPromo(promo), '');
  assert.equal(stripPromo(`Il cane Jax ha salvato la padrona. ${promo}`), 'Il cane Jax ha salvato la padrona.');
  assert.equal(stripPromo('Una mostra a Milano su Gae Aulenti.'), 'Una mostra a Milano su Gae Aulenti.');
  assert.equal(tidyPreview({ title: 'Jax, il cane eroe', description: promo }, 'https://www.lastampa.it/la-zampa/x').description, '');
});
test('U13 il titolo senza il nome del giornale e della sezione; il giorno scritto nel link', () => {
  assert.equal(headlineOf('Cuba, nave Usa al largo - America Latina - Ansa.it', 'ansa.it'), 'Cuba, nave Usa al largo');
  assert.equal(headlineOf('Sinner - Alcaraz, la finale di Torino', 'gazzetta.it'), 'Sinner - Alcaraz, la finale di Torino');
  assert.equal(dayInUrl('https://www.corriere.it/cronache/26_dicembre_25/x.shtml'), Date.UTC(2026, 11, 25));
  assert.equal(dayInUrl('https://www.ansa.it/notizie/2026/12/26/x.html'), Date.UTC(2026, 11, 26));
  assert.equal(dayInUrl('https://www.milanotoday.it/cronaca/x.html'), 0);
});
import { isNewsArticle } from '../../src/lib/foryou.js';
test('U14 aggiornamenti solo per gli articoli di giornale', () => {
  for (const u of ['https://www.milanotoday.it/cronaca/caso-garlasco-respinti-ricorsi.html', 'https://www.corriere.it/cronache/26_dicembre_25/ciro-grillo-politica-a1b2.shtml', 'https://www.ilpost.it/2026/12/25/botteghe-storiche-como/'])
    assert.ok(isNewsArticle({ url: u }), u);
  for (const u of ['https://open.spotify.com/episode/abc', 'https://www.instagram.com/p/x/', 'https://www.youtube.com/watch?v=1', 'https://www.amazon.it/dp/B0', 'https://it.wikipedia.org/wiki/Como', 'https://www.trattoriamario.it/', 'https://www.giallozafferano.it/ricetta/risotto-alla-milanese'])
    assert.ok(!isNewsArticle({ url: u }), u);
  assert.ok(!isNewsArticle({ url: 'https://www.ilpost.it/2026/12/25/anno-nuovo-podcast-del-giorno/', collection: 'Podcast' }), 'a podcast collection is not news');
  assert.equal(storyWords({ url: 'https://open.spotify.com/episode/abc', title: 'L’Anno che verrà: Biella e Mantova' }), null);
});

test('U15 robots.txt: il nostro gruppo se c’è, la regola più lunga vince, Allow a parità', () => {
  assert.ok(robotsAllow('', '/a'));
  assert.ok(!robotsAllow('User-agent: *\nDisallow: /', '/cronaca/x'));
  assert.ok(robotsAllow('User-agent: *\nDisallow: /cerca\nAllow: /', '/cronaca/x'));
  assert.ok(!robotsAllow('User-agent: *\nDisallow: /*?print=', '/x?print=1'));
  assert.ok(robotsAllow('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin', '/x'));
  assert.ok(!robotsAllow('User-agent: *\nAllow: /\n\nUser-agent: morethere-preview\nDisallow: /', '/x'));
});
test('U16 si mostra solo ciò che chiunque può leggere: niente abbonamento, muro anti-bot o altra pagina', () => {
  const meta = metaContent; const title = 'Pioltello, la Procura ricorre in Cassazione';
  const page = (x = '', t = title) => `<html><head><meta property="og:title" content="${t}"><meta property="article:published_time" content="2026-12-25T09:00:00+01:00">${x}</head></html>`;
  const ok = readable(page(), { title, meta });
  assert.ok(ok.ok); assert.equal(ok.at, Date.parse('2026-12-25T08:00:00Z'));
  assert.equal(readable(page('<script type="application/ld+json">{"isAccessibleForFree":"False"}</script>'), { title, meta }).why, 'paywall');
  assert.equal(readable(page('<meta property="article:content_tier" content="locked">'), { title, meta }).why, 'paywall');
  assert.equal(readable(page('', 'Accesso limitato'), { title, meta }).why, 'wall');
  assert.equal(readable(page('', 'Home page: tutte le ultime da oggi'), { title, meta }).why, 'another page');
});
test('U17 l’elenco: solo italiano, senza doppioni, pagine vecchie rilette o ri-pubblicatori; i giorni passati escono', async () => {
  let now = NOW; const ix = new NewsIndex({ days: 14, now: () => now });
  const row = (o = {}) => JSON.stringify({ date: '2026-12-25T10:00:00.000Z', url: 'https://www.ansa.it/notizie/2026/12/25/uno.html', title: 'Una notizia di oggi da Como', lang: 'it', desc: '', ...o }).replace('"lang":"', '"lang": "');
  const lines = [row(), row(), row({ lang: 'en', url: 'https://x.com/news/one-story' }), row({ url: 'https://www.ansa.it/notizie/2025/02/25/due.html' }), row({ url: 'https://www.zazoom.it/2026/12/25/tre/' }), '{rotta', row({ url: 'http://www.ilgiorno.it:443/cronaca/quattro.html' })];
  assert.equal(await readList(Buffer.from(lines.join('\n')), ix), 2);
  assert.ok(ix.at('https://www.ilgiorno.it/cronaca/quattro.html'), 'the secure address, without the port');
  now += 16 * 864e5; ix.prune(); assert.equal(ix.size, 0);
});
test('U19 la stessa decisione scritta da tre giornali è una notizia sola', () => {
  const ix = news([['Garlasco, il Riesame respinge i ricorsi degli ex legali di Andrea Sempio', 2, 'Sequestro del cellulare e perquisizioni confermati'], ['Caso Garlasco, respinti i ricorsi degli ex avvocati di Andrea Sempio sulle perquisizioni', 3, 'Il Riesame conferma il sequestro del cellulare'], ['Garlasco, Andrea Sempio sarà interrogato a gennaio a Pavia', 5, 'La convocazione della Procura']]);
  const l = ix.story({ title: 'Garlasco, l’ex avvocato di Andrea Sempio prima della perquisizione', lead: 'Il cellulare gettato' });
  const by = t => l.find(c => c.title.includes(t));
  assert.ok(sameTelling(by('respinge'), by('respinti'))); assert.ok(!sameTelling(by('respinge'), by('interrogato')));
});
test('U18 sul telefono: https, con data, senza la pagina salvata né copie, al massimo tre', () => {
  const c = (n, x = {}) => ({ title: `Notizia ${n}`, url: `https://n.it/${n}`, source: 'S', at: h(n), ...x });
  assert.deepEqual(tidyUpdates([c(3), c(1), c(2), c(4), c(9, { url: 'http://n.it/9' }), c(8, { at: NaN }), c(1, { url: 'https://n.it/1?utm_source=x' }), null], { selfUrl: 'https://www.n.it/2/' }).map(x => x.url), ['https://n.it/1', 'https://n.it/3', 'https://n.it/4']);
});

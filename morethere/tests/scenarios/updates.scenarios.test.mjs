// U01–U07: «Aggiornamenti» on a discovery (src/lib/foryou.js: updateTopicOf, pickUpdates, agoLabel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { updateTopicOf, pickUpdates, agoLabel } from '../../src/lib/foryou.js';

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
test('U04 solo notizie che nominano l’argomento, dalla più recente', () => {
  const r = pickUpdates([
    { title: 'Rolex Daytona, il nuovo modello a Ginevra', url: 'https://n.it/1', source: 'A', at: h(30) },
    { title: 'Orologi: il mercato del lusso rallenta', url: 'https://n.it/2', source: 'B', at: h(1) },
    { title: 'Il Rolex Daytona del 1970 battuto all’asta', url: 'https://n.it/3', source: 'C', at: h(2) },
  ], { topic: 'Rolex Daytona' });
  assert.deepEqual(r.map(c => c.url), ['https://n.it/3', 'https://n.it/1']);
});
test('U05 senza la pagina salvata e senza copie (stesso link con tracciamento o stesso titolo)', () => {
  const r = pickUpdates([
    { title: 'Gae Aulenti, la mostra a Milano', url: 'https://n.it/mostra?utm_source=x', source: 'A', at: h(1) },
    { title: 'Gae Aulenti, la mostra a Milano', url: 'https://altro.it/copia', source: 'B', at: h(2) },
    { title: 'Gae Aulenti: la lampada Pipistrello compie 60 anni', url: 'https://www.n.it/mia/', source: 'C', at: h(3) },
  ], { topic: 'Gae Aulenti', selfUrl: 'https://n.it/mia' });
  assert.deepEqual(r.map(c => c.source), ['A']);
});
test('U06 al massimo tre, link solo https, voci malformate scartate', () => {
  const many = Array.from({ length: 8 }, (_, k) => ({ title: `Nvidia, notizia ${k}`, url: `https://n.it/${k}`, source: 'S', at: h(k) }));
  assert.equal(pickUpdates([...many, { title: 'Nvidia x', url: 'http://n.it/x', at: h(0) }, null, { title: 'Nvidia y' }], { topic: 'Nvidia' }).length, 3);
  assert.deepEqual(pickUpdates(many, { topic: '' }), []);
});
test('U07 etichetta del tempo', () => {
  assert.equal(agoLabel(NOW - 20e3, NOW), 'adesso');
  assert.equal(agoLabel(NOW - 12 * 60e3, NOW), '12 min fa');
  assert.equal(agoLabel(h(1), NOW), '1 ora fa');
  assert.equal(agoLabel(h(5), NOW), '5 ore fa');
  assert.equal(agoLabel(h(30), NOW), 'ieri');
  assert.equal(agoLabel(h(24 * 4), NOW), '4 giorni fa');
});

import { storyOf } from '../../src/lib/foryou.js';
const news = (title, hours, n) => ({ title, url: `https://n.it/${n}`, source: 'S', at: NOW - hours * 3600e3 });

test('U08 «Le botteghe storiche di Como»: aggiornamenti sulle botteghe di Como, non su Como', () => {
  const st = storyOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'Le botteghe storiche di Como' });
  assert.equal(st.topic, 'Como');
  const r = pickUpdates([
    news('Como, chiude una delle botteghe storiche del centro', 3, 1),
    news('Como, riapre il museo storico', 1, 2),
    news('Calcio Como, vittoria al Sinigaglia', 0.5, 3),
    news('Le botteghe artigiane di Bergamo', 2, 4),
    news('Como, la bottega del liutaio compie 100 anni', 5, 5),
  ], { ...st });
  assert.deepEqual(r.map(c => c.url), ['https://n.it/1', 'https://n.it/5']);
  assert.deepEqual(st.query.slice(0, 2), ['botteghe', 'storiche']);
});
test('U09 Ciro Grillo (frase citata da un post): la storia del processo, non tutto ciò che nomina Grillo', () => {
  const st = storyOf({ url: 'https://www.fanpage.it/attualita/ciro-grillo-condannati-in-appello/', title: 'Fanpage.it on Instagram: "Ciro Grillo e i suoi amici condannati in appello per violenza sessuale"' });
  assert.equal(st.topic, 'Ciro Grillo', 'the account that posted it is not the subject');
  assert.ok(st.families.includes('giustizia'));
  const r = pickUpdates([
    news('Ciro Grillo, la Cassazione conferma le condanne', 2, 1),
    news('Beppe Grillo, nuovo post sul blog', 1, 2),
    news('Ciro Grillo avvistato in vacanza a Ibiza', 0.5, 3),
    news('Processo a Ciro Grillo: la difesa ricorre', 30, 4),
  ], { ...st });
  assert.deepEqual(r.map(c => c.url), ['https://n.it/1', 'https://n.it/4']);
  assert.ok(st.query.every(w => !/suoi/.test(w)) && st.query.includes('appello'));
});
test('U10 un post senza contenuto («Corriere on TikTok») non ha argomento', () => {
  assert.equal(storyOf({ url: 'https://www.tiktok.com/@x/video/1', title: 'Corriere della Sera on TikTok' }).topic, '');
});
test('U11 detto in altro modo: «Grillo jr» con due parole della storia, «attività storiche» per le botteghe storiche', () => {
  const g = storyOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'Ciro Grillo e gli amici condannati in appello' });
  assert.deepEqual(pickUpdates([news('Processo d’appello a Grillo jr e tre amici', 1, 1), news('Beppe Grillo, nuovo post sul blog', 0.5, 2), news('Grillo, appello al governo', 0.2, 3)], g).map(c => c.url), ['https://n.it/1']);
  const c = storyOf({ url: 'https://www.ilpost.it/2026/12/25/notizia-del-giorno-oggi/', title: 'Le botteghe storiche di Como' });
  assert.deepEqual(pickUpdates([news('Como, la Regione premia 32 attività storiche', 1, 1), news('Como, nuova attività in centro', 0.5, 2), news('Ville storiche sul lago di Como', 0.2, 3)], c).map(x => x.url), ['https://n.it/1']);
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
test('U13 «Jax» salvato non è «Jax Taylor» delle notizie; un nome solo vuole una parola della storia', () => {
  const st = storyOf({ url: 'https://www.lastampa.it/la-zampa/2026/12/20/news/jax-il-cane-eroe-123/', title: 'Jax, il cane che ha salvato la sua padrona dal tumore' });
  assert.equal(st.topic, 'Jax');
  const r = pickUpdates([
    news('Jax Taylor va in ospedale e scopre un tumore', 1, 1),
    news('L’attore Jax Taylor: «Ho avuto un tumore al rene»', 2, 2),
    news('Il cane Jax torna a casa dopo il tumore', 4, 3),
    news('Jax, nuova puntata della serie', 0.5, 4),
  ], st);
  assert.deepEqual(r.map(c => c.url), ['https://n.it/3']);
});

import { isNewsArticle } from '../../src/lib/foryou.js';
test('U14 aggiornamenti solo per gli articoli di giornale', () => {
  for (const u of ['https://www.milanotoday.it/cronaca/caso-garlasco-respinti-ricorsi.html', 'https://www.corriere.it/cronache/26_dicembre_25/ciro-grillo-politica-a1b2.shtml', 'https://www.ilpost.it/2026/12/25/botteghe-storiche-como/'])
    assert.ok(isNewsArticle({ url: u }), u);
  for (const u of ['https://open.spotify.com/episode/abc', 'https://www.instagram.com/p/x/', 'https://www.youtube.com/watch?v=1', 'https://www.amazon.it/dp/B0', 'https://it.wikipedia.org/wiki/Como', 'https://www.trattoriamario.it/', 'https://www.giallozafferano.it/ricetta/risotto-alla-milanese'])
    assert.ok(!isNewsArticle({ url: u }), u);
  assert.ok(!isNewsArticle({ url: 'https://www.ilpost.it/2026/12/25/anno-nuovo-podcast-del-giorno/', collection: 'Podcast' }), 'a podcast collection is not news');
  assert.equal(storyOf({ url: 'https://open.spotify.com/episode/abc', title: 'L’Anno che verrà: Biella e Mantova' }).topic, '');
});

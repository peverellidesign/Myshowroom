// «Di cosa parla davvero»: who and what a page names most, and the sentence that says what it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topicsOf, proseOf } from '../topics.mjs';
import { factsOf } from '../facts.mjs';
import { topicsFor, clusters } from '../src/lib/insight.js';

const P = ['L’argomento della ricerca è la torre Velasca, un grattacielo di Milano costruito negli anni Cinquanta vicino al Duomo.', 'Lo studio BBPR progettò la torre Velasca tra il 1950 e il 1955, quando a Milano si ricostruiva quasi ovunque.',
  'Una storica dell’architettura, Chiara Baglione, ha trovato nuovi disegni della torre in un archivio privato della città.', 'Secondo Baglione i disegni mostrano una facciata diversa, più chiara, che Milano non accettò subito.', 'La torre fu criticata anche all’estero: per alcuni architetti inglesi era un passo indietro rispetto al progetto moderno.',
  'I disegni saranno esposti in primavera, e Baglione ne sta preparando un catalogo insieme allo studio che ha restaurato la torre Velasca.', 'A Milano la torre Velasca è tornata a essere illuminata di sera dopo il restauro, che ha riportato la facciata al colore di un tempo.', 'I nuovi disegni chiariscono anche perché la torre si allarga in alto: serviva spazio per le case, sopra gli uffici.',
  'Per Baglione la facciata è la parte meno capita, e i disegni aiutano a leggerla come la leggeva chi la progettò.', 'Il catalogo avrà più di cento pagine, con i disegni a colori e le fotografie del cantiere, e costerà trenta euro in libreria.', 'La mostra resterà aperta tre mesi, e chi ci andrà potrà salire all’ultimo piano della torre Velasca in gruppi di dieci persone alla volta.',
  'Lo storico palazzo è oggi di un fondo straniero, che lo affitta a uffici e a qualche famiglia, e che ha pagato per intero i lavori sulle pareti.', 'Gli abitanti del quartiere, racconta la custode, hanno imparato a volergli bene poco alla volta, come succede con le persone che parlano poco.',
  'Da lassù si vede quasi tutta Milano, fino alle montagne quando il cielo è limpido, e si capisce perché la torre sia diventata un simbolo della città.'];
const text = P.join('\n');

test('the names of the page and how many times, each with the sentence that introduces it', () => {
  const t = topicsOf(text, { title: 'La torre Velasca come non l’avete mai vista', site: 'ilpost.it' }); const by = w => t.find(x => x.w === w); assert.ok(t.length >= 3 && t.length <= 6, JSON.stringify(t.map(x => [x.w, x.n])));
  assert.match(t[0].w, /^(torre|Velasca)/); assert.match(t[0].s, /grattacielo di Milano/); assert.ok(by('Milano').n >= 5); assert.equal(by('Chiara Baglione').n, 4, '«Baglione» is Chiara Baglione'); assert.match(by('Chiara Baglione').s, /storica dell’architettura/);
  for (const x of t) { assert.ok(x.s.length <= 128, x.s); assert.doesNotMatch(x.w, /^(La|Il|Per|Secondo|cento|persone|anni|volta)$/); } assert.equal(new Set(t.map(x => x.s)).size, t.length, 'never the same sentence twice');
});
test('a few lines, a list of titles or the newspaper itself say nothing', () => {
  assert.deepEqual(topicsOf(P.slice(0, 3).join('\n')), []); assert.deepEqual(topicsOf(''), []); assert.ok(!topicsOf(text.replace(/Milano/g, 'Domus'), { site: 'Domus domusweb.it' }).some(x => x.w === 'Domus'));
  assert.equal(proseOf(['Iran, il lancio della bomba', 'Riproduzione riservata © Copyright ANSA, tutti i diritti su questo articolo e sulle sue fotografie appartengono all’agenzia.', P[0], 'Accetta i cookie per continuare a leggere questo articolo gratis e senza limiti, oppure abbonati al giornale.', 'Un dato importante [12] che va letto fino in fondo, perché da qui dipende quasi tutto il resto della storia .']), `${P[0]}\nUn dato importante che va letto fino in fondo, perché da qui dipende quasi tutto il resto della storia.`);
});
test('read from an open page, never from a locked one', () => {
  const page = free => `<html><head><title>x</title><meta property="og:type" content="article"><meta property="og:title" content="La torre Velasca"><script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":${free},"datePublished":"2026-12-30T10:00:00Z"}</script></head><body><article>${P.map(x => `<p>${x}</p>`).join('')}</article></body></html>`;
  assert.ok(factsOf(page(true), { url: 'https://x.example.com/a' }).topics?.length >= 3); assert.equal(factsOf(page(false), { url: 'https://x.example.com/a' }).topics, undefined);
});
test('five at most on the drawing, side by side and inside it', () => {
  assert.equal(topicsFor({ topics: [{ w: 'a', n: 3 }, { w: 'b', n: 2 }] }), null); assert.equal(topicsFor(null), null);
  for (const ns of [[24, 11, 11, 10, 6], [3, 2, 2], [90, 60, 55, 50, 44], [2, 2, 2, 2, 2]]) { const l = clusters(ns.map((n, k) => ({ w: ['rete ovarii', 'Jennifer McKey', 'cellule', 'un nome davvero lunghissimo', 'Milano'][k], n, s: '' })));
    for (const a of l) { assert.ok(Math.abs(a.x) + a.hw <= 140.5 && Math.abs(a.y) + a.hh <= 140.5, `${ns}: ${a.w} is inside`); for (const b of l) if (a !== b) { const over = Math.min(a.hw + b.hw - Math.abs(a.x - b.x), a.hh + b.hh - Math.abs(a.y - b.y)); assert.ok(over < 9, `${ns}: ${a.w} and ${b.w} overlap by ${over.toFixed(1)}`); } } }
});

// B01–B05: pages that answer with an anti-bot wall («Accesso limitato»): only public data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockText, titleFromUrl } from '../../src/lib/text.js';
import { publicDigest } from '../../digest.mjs';

const WALL = ['Accesso limitato', "L'accesso da questo indirizzo IP è stato limitato in automatico perché abbiamo rilevato un'attività insolita, tipica dei programmi automatici",
  'Se pensi che il blocco sia un errore, completa la verifica qui sotto', 'Just a moment...', 'Access denied', 'Attention Required! | Cloudflare'];

test('B01 riconosce le pagine di blocco, non gli articoli che ne parlano per caso', () => {
  for (const w of WALL) assert.ok(isBlockText(w), w);
  for (const ok of ['Una mostra a Milano su Gae Aulenti', 'Il Comune limita l’accesso alla ZTL', 'Accesso ai fondi europei: le novità']) assert.ok(!isBlockText(ok), ok);
});
test('B02 titolo leggibile dal link, senza numeri e codici', () => {
  assert.equal(titleFromUrl('https://www.milanotoday.it/cronaca/caso-garlasco-respinti-ricorsi-sempio.html'), 'Caso garlasco respinti ricorsi sempio');
  assert.equal(titleFromUrl('https://www.corriere.it/cronache/26_dicembre_25/ciro-grillo-politica-destra-a1b2c3d4.shtml'), 'Ciro grillo politica destra');
  assert.equal(titleFromUrl('https://example.com/'), '');
});
test('B03 «In breve» solo da dati pubblici: titoli delle altre testate e chi l’ha pubblicato', () => {
  const d = publicDigest({ url: 'https://www.milanotoday.it/cronaca/caso-garlasco-respinti-ricorsi.html', interests: [], cov: {
    headline: 'Caso Garlasco, respinti i ricorsi degli ex avvocati di Andrea Sempio sulle perquisizioni', source: 'MilanoToday', at: Date.parse('2026-12-25T10:00:00Z'),
    others: [{ title: 'Garlasco, il Riesame respinge i ricorsi degli ex legali di Sempio: legittimi sequestri e perquisizioni su telefonini e computer', source: 'Corriere Milano' },
      { title: 'Caso Garlasco, respinti i ricorsi degli ex avvocati di Andrea Sempio', source: 'Altro' }] } });
  assert.equal(d.title, 'Caso Garlasco, respinti i ricorsi degli ex avvocati di Andrea Sempio sulle perquisizioni');
  assert.match(d.points[0], /Riesame .*\(Corriere Milano\)$/);
  assert.equal(d.points.filter(p => /\(Altro\)/.test(p)).length, 0, 'a headline that only repeats the title is not a point');
  assert.equal(d.points.at(-1), 'Pubblicato da MilanoToday il 25 dicembre 2026 (cronaca)');
  assert.ok(d.points.every(p => !isBlockText(p)));
});
test('B04 senza dati pubblici: nessun riassunto inventato', () => {
  assert.equal(publicDigest({ url: 'https://x.it/', cov: null }), null);
});
test('B05 il testo del blocco non entra mai nei punti', () => {
  const d = publicDigest({ url: 'https://www.milanotoday.it/cronaca/notizia-di-oggi-milano.html', cov: { headline: 'Notizia di oggi a Milano', source: 'MilanoToday', at: 0, others: [] } });
  assert.deepEqual(d.points, ['Pubblicato da MilanoToday (cronaca)']);
});

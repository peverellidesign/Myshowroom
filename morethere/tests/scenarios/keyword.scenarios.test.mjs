// K01–K06 plus the frozen holdout HK01–HK12: spans on the original string.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { keywordSpan, keywordOf } from '../../src/lib/keyword.js';

export const K = [
  ['K01', 'Il titolo sale del +12,5% in un giorno', '+12,5%'],
  ['K02', 'Prezzo finale 1.250,50 € per il set', '1.250,50 €'],
  ['K03', 'Released on March 3, 2025 worldwide', 'March 3, 2025'],
  ['K04', '#design2026 — espone Patricia Urquiola', 'Patricia Urquiola'],
  ['K05', '176 likes, 12 comments', null],
  ['K06', 'Qualità del materiale: rovere'.normalize('NFD'), 'rovere'],
];
const check = ([id, text, want]) => test(`${id} ${JSON.stringify(text).slice(0, 50)}`, () => {
  const s = keywordSpan(text);
  if (want === null) return assert.equal(s, null);
  assert.ok(s, 'nessuna evidenziazione'); assert.equal(s.text, want); assert.equal(text.slice(s.start, s.end), s.text);
  assert.deepEqual(keywordOf(text), [text.slice(0, s.start), want, text.slice(s.end)]);
});
K.forEach(check);
JSON.parse(fs.readFileSync(new URL('../fixtures/holdout/keyword.json', import.meta.url), 'utf8')).forEach(check);
test('K-X input lunghi, vuoti, solo link: nessun errore', () => {
  for (const t of ['', null, undefined, 'x'.repeat(20000), 'https://example.com/a?b=2026', '1.204 mi piace']) { const s = keywordSpan(t); assert.ok(s === null || String(t).slice(s.start, s.end) === s.text); }
});

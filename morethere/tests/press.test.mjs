// «Falla girare»: what goes out of a discovery, the reference, the file name and the PDF.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pieceOf, quoteOf, fileName, lineOf } from '../src/lib/press.js';
import { makePdf, widthOf } from '../src/lib/pdf.js';

const NOW = Date.UTC(2027, 0, 2, 12); const item = { title: 'La torre  Velasca', url: 'https://www.ilpost.it/2026/12/31/velasca/', note: '• Un punto\n• Un altro\nDa girare al gruppo\nPerché ti interessa: design' };
test('the source and the link always, your words apart, a photo only when it is yours', () => {
  const p = pieceOf(item, { facts: { published: Date.UTC(2026, 11, 31, 9), topics: [{}, {}] }, source: 'ilpost.it', photo: 'blob:x' }); assert.deepEqual([p.title, p.source, p.url, p.points, p.words, p.photo, p.topics], ['La torre Velasca', 'ilpost.it', item.url, ['Un punto', 'Un altro'], 'Da girare al gruppo', '', null]); assert.equal(lineOf(p), 'ilpost.it, 31 dicembre 2026');
  const n = pieceOf({ title: 'Estate al lago', note: 'Fino al tramonto', memory_date: '2024-08-12' }, { photo: 'blob:x' }); assert.deepEqual([n.photo, n.url, lineOf(n)], ['blob:x', '', '12 agosto 2024']); assert.equal(pieceOf({ title: 'x', url: 'javascript:alert(1)' }).url, '', 'only real links');
});
test('the reference, ready for a report', () => {
  const p = pieceOf(item, { facts: { published: Date.UTC(2026, 11, 31, 9) }, source: 'ilpost.it' }); assert.equal(quoteOf(p, NOW), '«La torre Velasca», ilpost.it, 31 dicembre 2026. https://www.ilpost.it/2026/12/31/velasca/ (consultato il 2 gennaio 2027)');
  assert.match(quoteOf({ title: 'Il «caso»', url: 'https://x.it', source: 'x.it' }, Date.UTC(2027, 0, 8, 12)), /^«Il "caso"», x\.it\. https:\/\/x\.it \(consultato l’8 gennaio 2027\)$/); assert.equal(quoteOf({ title: 'Una nota', source: '', url: '' }), '«Una nota»');
  assert.equal(fileName('L’età dell’oro: è già qui?', 'pdf'), 'l-eta-dell-oro-e-gia-qui.pdf'); assert.equal(fileName('東京', 'jpg'), 'morethere.jpg');
});
test('a PDF that any reader opens: every object where the index says, the words inside, the links that open', () => {
  const jpeg = new Uint8Array([255, 216, 255, 217]); const b = makePdf([1, 2].map(k => ({ jpeg, width: 1240, height: 1754, pw: 1984, ph: 2806, words: [{ x: 110, y: 250, w: 300, size: 58, t: `Perché è così… (${k})` }], links: [{ x: 110, y: 1600, w: 400, h: 60, url: 'https://x.it/a(b)?q=è' }] })), { title: 'Città' }); const s = Buffer.from(b).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.5')); const at = Number(s.match(/startxref\n(\d+)/)[1]); assert.ok(s.slice(at).startsWith('xref')); const rows = [...s.slice(at).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => Number(m[1])); rows.forEach((o, k) => assert.ok(s.slice(o).startsWith(`${k + 1} 0 obj`), `object ${k + 1}`));
  assert.match(s, /\/Count 2/); assert.match(s, /\/Width 1984 \/Height 2806/); assert.match(s, /<5065726368E920E820636F7385202831293E? Tj|<5065726368E920E820636F73EC85202831 ?29> Tj/); assert.match(s, new RegExp(Buffer.from('https://x.it/a(b)?q=è').toString('hex').toUpperCase())); assert.match(s, /\/Title <FEFF00430069007400740 ?0E0>/); assert.ok(widthOf('mm') > widthOf('ii'));
});

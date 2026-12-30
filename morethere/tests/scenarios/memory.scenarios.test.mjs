// K01–K09: what a chat remembers about places, and where a video was filmed never leaves the phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoriesIn, tripIn, captionOf, tidy } from '../../src/lib/chatMemory.js';
import { spotsOf, chosenIn } from '../../src/lib/going.js';
import { withoutMetadata } from '../../src/lib/cleanVideo.js';

const T0 = Date.parse('2026-12-30T10:00:00Z'); let n = 0;
const msg = (from, h, body, x = {}) => ({ kind: 'msg', from, at: new Date(T0 + h * 3600e3).toISOString(), m: { id: `k${++n}`, body, ...x } });
const pic = (from, h, body = '📷 Foto', x = {}) => msg(from, h, body, { media_path: 'a/b/c.jpg', media_kind: 'photo', ...x });
const got = (tl, o) => memoriesIn(tl, o).map(x => `${x.kind} ${x.city}${x.kind === 'spot' ? ` ${x.title}` : ''}`);

test('K01 i posti nominati parlando', () => {
  assert.deepEqual(spotsOf('Ieri cena all’Osteria del Lupo e poi al rifugio Cristina, bellissimo'), ['Osteria del Lupo', 'Rifugio Cristina']);
  assert.deepEqual(spotsOf('Il Museo del Novecento merita'), ['Museo del Novecento']); assert.deepEqual(spotsOf('Trattoria da Gino'), ['Trattoria da Gino']);
  for (const no of ['Andiamo in un bar', 'Il ristorante era pieno', 'Che bel lago stamattina', 'Bar o ristorante? Dimmi tu', 'un hotel con Marta']) assert.deepEqual(spotsOf(no), [], no);
});
test('K02 un viaggio detto, non solo una città', () => {
  for (const yes of ['Siamo ad Aprica!', 'Sabato andiamo ad Aprica', 'Siamo stati a sciare ad Aprica', 'Parto per Aprica domani']) assert.equal(tripIn(yes)?.city, 'Aprica', yes);
  for (const no of ['Hai visto Milano Inter?', 'Non andiamo ad Aprica', 'Il treno per Milano è in ritardo', 'Se andiamo ad Aprica ti dico']) assert.equal(tripIn(no), null, no);
  assert.equal(tripIn('Siamo appena arrivati ad Aprica').here, true);
});
test('K03 la foto con la sua didascalia', () => {
  const [m] = memoriesIn([pic('m', 0, 'Primo giorno ad Aprica ❄️')]); assert.equal(m.city, 'Aprica'); assert.equal(m.title, 'Primo giorno ad Aprica ❄️'); assert.equal(m.kind, 'photo');
  assert.equal(memoriesIn([pic('m', 0, 'Che neve ad Aprica', { video_path: 'x.mp4' })])[0].kind, 'video'); assert.equal(captionOf({ media_path: 'x', body: '📷 Foto' }), ''); assert.equal(captionOf({ body: 'ciao' }), '');
});
test('K04 senza parole: dove è chi la manda; altrimenti non si indovina', () => {
  assert.deepEqual(got([pic('m', 0)], { where: () => 'Lisbona, Portogallo' }), ['photo Lisbona']); assert.deepEqual(got([msg('m', 0, 'Siamo ad Aprica'), pic('m', 1)]), ['trip Aprica', 'photo Aprica']);
  assert.deepEqual(got([msg('m', 0, 'Siamo ad Aprica'), pic('io', 1)]), ['trip Aprica'], 'the other person is somewhere else'); assert.deepEqual(got([msg('m', 0, 'Siamo ad Aprica'), pic('m', 20)]), ['trip Aprica']); assert.deepEqual(got([pic('m', 0, 'Il gatto')]), []);
});
test('K05 il luogo scelto prima di inviare vince, e si può togliere', () => {
  assert.deepEqual(got([pic('m', 0, 'Dopo Milano', { place: 'Aprica' })]), ['photo Aprica']); assert.deepEqual(got([pic('m', 0, 'Osteria del Lupo ad Aprica', { place: '' })]), []);
});
test('K06 una domanda conta solo con il sì', () => {
  assert.deepEqual(got([msg('m', 0, 'Andiamo ad Aprica sabato?')]), []); assert.deepEqual(got([msg('m', 0, 'Andiamo ad Aprica sabato?'), msg('io', 1, 'Sì!')]), ['trip Aprica']);
  assert.deepEqual(got([msg('m', 0, 'Andiamo ad Aprica sabato?'), msg('io', 1, 'No, non posso'), msg('io', 2, 'Sì ho finito')]), []);
});
test('K07 il posto prende la città di cui si parla', () => {
  assert.deepEqual(got([msg('m', 0, 'Sabato andiamo ad Aprica'), msg('io', 1, 'Prova l’Osteria del Lupo')]), ['trip Aprica', 'spot Aprica Osteria del Lupo']);
  assert.deepEqual(got([msg('m', 0, 'Prova l’Osteria del Lupo')]), []); assert.deepEqual(got([msg('m', 0, 'Prova l’Osteria del Lupo ad Aprica', { forwarded: true })]), []);
  assert.equal(tidy(memoriesIn([msg('m', 0, 'Osteria del Lupo ad Aprica'), msg('io', 1, 'L’Osteria del Lupo ad Aprica è top')])).length, 1);
});
test('K08 parlando, senza mandare una scoperta: il posto confermato va nella raccolta', () => {
  const [c] = chosenIn([msg('m', 0, 'Sabato andiamo al rifugio Cristina ad Aprica?'), msg('io', 1, 'Sì!')], { tz: 'Europe/Rome' }); assert.equal(c.pin.name, 'Rifugio Cristina'); assert.equal(c.pin.address, 'Aprica'); assert.equal(c.when.civil.d, 2);
  const [d] = chosenIn([msg('m', 0, 'Domani siamo ad Aprica'), msg('io', 1, 'Ceniamo all’Osteria del Lupo?'), msg('m', 2, 'Perfetto, confermo')], { tz: 'Europe/Rome' }); assert.equal(d.pin.address, 'Aprica');
  assert.deepEqual(chosenIn([msg('m', 0, 'Com’era il rifugio Cristina?'), msg('io', 1, 'Bello, ma non ci andiamo più')]), []);
});
test('K09 dal video sparisce dove è stato girato, il video resta uguale', async () => {
  const box = (name, ...body) => { const b = Buffer.concat(body.map(x => Buffer.from(x))); const h = Buffer.alloc(8); h.writeUInt32BE(b.length + 8); h.write(name, 4, 'latin1'); return Buffer.concat([h, b]); };
  const mdat = box('mdat', 'udta immagini'); const file = Buffer.concat([box('ftyp', 'qt  '), box('moov', box('mvhd', 'x'), box('trak', box('tkhd', 'y'), box('udta', 'z')), box('meta', 'com.apple.quicktime.location.ISO6709'), box('udta', '+46.1500+010.1500/')), mdat]);
  const out = Buffer.from(await (await withoutMetadata(new Blob([file], { type: 'video/quicktime' }))).arrayBuffer());
  assert.equal(out.length, file.length); assert.equal(out.subarray(-mdat.length).equals(mdat), true); const moov = out.subarray(0, -mdat.length).toString('latin1'); assert.equal(/udta|meta/.test(moov), false); assert.equal(moov.match(/free/g).length, 3);
});

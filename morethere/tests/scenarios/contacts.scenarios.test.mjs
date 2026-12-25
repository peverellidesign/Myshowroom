// C01–C07: the address book on the phone (src/lib/contacts.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { normEmail, normPhone, parseVcf, tidyContacts, sha256Hex, fingerprints } from '../../src/lib/contacts.js';

test('C01 numeri italiani in un solo formato', () => {
  for (const v of ['333 123 4567', '+39 333 1234567', '0039 333-123-4567', '(+39) 333.123.4567', '3331234567']) assert.equal(normPhone(v), '+393331234567', v);
  assert.equal(normPhone('02 1234 5678'), '+390212345678');
  assert.equal(normPhone('+44 7700 900123'), '+447700900123');
  for (const v of ['', '123', 'ciao', '+1234567890123456']) assert.equal(normPhone(v), '', v);
});
test('C02 email in un solo formato', () => {
  assert.equal(normEmail('  Marco.Rossi@Gmail.COM '), 'marco.rossi@gmail.com');
  assert.equal(normEmail('non una email'), '');
});
test('C03 vCard 3.0 e 2.1 (righe spezzate, quoted-printable, più numeri)', () => {
  const v = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Marco Rossi\r\nTEL;TYPE=CELL:+39 333 123\r\n 4567\r\nEMAIL;TYPE=HOME:marco@example.com\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:2.1\r\nN;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:Bianchi;Nicol=C3=B2\r\nTEL;CELL:347 765 4321\r\nTEL;WORK:02 1234 5678\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:Senza niente\r\nEND:VCARD';
  const c = parseVcf(v);
  assert.equal(c.length, 3);
  assert.deepEqual(c[0], { name: 'Marco Rossi', emails: ['marco@example.com'], phones: ['+39 333 1234567'] });
  assert.equal(c[1].name, 'Nicolò Bianchi');
  assert.equal(c[1].phones.length, 2);
});
test('C04 contatti da fonti diverse (selettore del browser, plugin nativo) nello stesso formato, senza copie né vuoti', () => {
  const t = tidyContacts([
    { name: ['Marco'], email: ['marco@example.com'], tel: ['333 123 4567'] },
    { name: { display: 'Marco R.' }, emails: [{ address: 'MARCO@example.com' }], phones: [{ number: '+39 333 1234567' }] },
    { name: 'Solo nome' },
    { name: 'Lia', phones: ['347 765 4321', '3477654321'] },
  ]);
  assert.equal(t.length, 2);
  assert.deepEqual(t[0], { name: 'Marco', emails: ['marco@example.com'], phones: ['+393331234567'] });
  assert.deepEqual(t[1].phones, ['+393477654321']);
});
test('C05 impronte SHA-256 come nel database', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.match(await sha256Hex('+393331234567'), /^[0-9a-f]{64}$/);
});
test('C06 nulla in chiaro tra ciò che parte: solo impronte', async () => {
  const { hashes, byHash } = await fingerprints(tidyContacts([{ name: 'Marco', emails: ['marco@example.com'], phones: ['333 123 4567'] }]));
  assert.equal(hashes.length, 2);
  assert.ok(hashes.every(h => /^[0-9a-f]{64}$/.test(h)));
  assert.ok(!JSON.stringify(hashes).includes('marco') && !JSON.stringify(hashes).includes('333'));
  assert.equal(byHash.get(hashes[0]).name, 'Marco', 'which contact each fingerprint is stays on the phone');
});
test('C07 al massimo 3000 impronte', async () => {
  const many = Array.from({ length: 1600 }, (_, i) => ({ name: `P${i}`, emails: [`p${i}@x.it`], phones: [`33312${String(i).padStart(5, '0')}`] }));
  assert.equal((await fingerprints(tidyContacts(many))).hashes.length, 3000);
});

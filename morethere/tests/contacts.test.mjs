// «Trova i tuoi amici» against the real database (local stack): address-book matching by fingerprints,
// friends of friends, and the phone fingerprint nobody can read back.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { sha256Hex, normPhone } from '../src/lib/contacts.js';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, opts);
const run = Date.now().toString(36);
const u = {};
const PHONE = `333${String(Date.now() % 1e7).padStart(7, '0')}`; // unique per run
async function makeUser(name) {
  const email = `${name}.${run}@test.morethere.local`; const password = `pw-${run}-${name}-Secret!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } });
  if (error) throw error;
  const client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, opts);
  await client.auth.signInWithPassword({ email, password });
  const { data: p } = await client.from('profiles').select('handle').eq('id', data.user.id).single();
  return { id: data.user.id, email, client, handle: p.handle };
}
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

before(async () => { for (const n of ['ada', 'bea', 'cris', 'dino']) u[n] = await makeUser(n); });

test('CT1 la rubrica trova chi è già qui per email (maiuscole e spazi ignorati) e per numero salvato come impronta', async () => {
  ok(await u.bea.client.rpc('set_phone_key', { p_hash: await sha256Hex(normPhone(PHONE)) }));
  const hashes = [await sha256Hex(` ${u.cris.email.toUpperCase()} `.trim().toLowerCase()), await sha256Hex(normPhone(`+39 ${PHONE}`)), await sha256Hex('nessuno@x.it')];
  const rows = ok(await u.ada.client.rpc('match_contacts', { p_hashes: hashes }));
  assert.deepEqual(rows.map(r => r.handle).sort(), [u.bea.handle, u.cris.handle].sort());
  assert.equal(rows.find(r => r.handle === u.bea.handle).matched, 'phone');
  assert.ok(rows.every(r => r.relation === 'none' && hashes.includes(r.key_hash)));
  assert.ok(rows.every(r => !('email' in r)), 'never an email back');
});
test('CT2 non trova te stesso; troppe impronte o formati sbagliati vengono rifiutati', async () => {
  const self = ok(await u.ada.client.rpc('match_contacts', { p_hashes: [await sha256Hex(u.ada.email)] }));
  assert.equal(self.length, 0);
  assert.ok((await u.ada.client.rpc('match_contacts', { p_hashes: Array.from({ length: 3001 }, (_, i) => i.toString(16).padStart(64, '0')) })).error);
  assert.equal(ok(await u.ada.client.rpc('match_contacts', { p_hashes: ['nonunhash', u.cris.email] })).length, 0, 'clear values match nothing');
  assert.ok((await u.ada.client.rpc('set_phone_key', { p_hash: '3331234567' })).error, 'a number in clear is refused');
});
test('CT3 l’impronta del numero non è leggibile da nessuno, nemmeno da te', async () => {
  const r = await u.bea.client.from('phone_keys').select('*');
  assert.ok(r.error || !r.data?.length);
  assert.equal(ok(await u.bea.client.rpc('has_phone_key')), true);
  ok(await u.bea.client.rpc('set_phone_key', { p_hash: '' }));
  assert.equal(ok(await u.bea.client.rpc('has_phone_key')), false);
  ok(await u.bea.client.rpc('set_phone_key', { p_hash: await sha256Hex(normPhone(PHONE)) }));
});
test('CT4 anonimi: niente', async () => {
  const anon = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, opts);
  assert.ok((await anon.rpc('match_contacts', { p_hashes: [await sha256Hex(u.cris.email)] })).error);
  assert.ok((await anon.rpc('suggest_people')).error);
});
test('CT5 amici di amici: con quanti amici in comune, senza chi è già amico', async () => {
  const link = async (a, b) => { ok(await a.client.rpc('request_connection', { p_handle: b.handle })); ok(await b.client.rpc('request_connection', { p_handle: a.handle })); };
  await link(u.ada, u.bea); await link(u.bea, u.cris); await link(u.bea, u.dino); await link(u.ada, u.dino); await link(u.dino, u.cris);
  const sug = ok(await u.ada.client.rpc('suggest_people'));
  assert.deepEqual(sug.map(s => [s.handle, s.mutual]), [[u.cris.handle, 2]]);
  const rows = ok(await u.ada.client.rpc('match_contacts', { p_hashes: [await sha256Hex(u.bea.email)] }));
  assert.equal(rows[0].relation, 'friend');
});

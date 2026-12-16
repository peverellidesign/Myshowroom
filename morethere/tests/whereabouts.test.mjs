// Dove sei / dove vai: only friends see the city, only while it is valid.
//
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node --test tests/whereabouts.test.mjs

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL_ = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !ANON || !SERVICE) throw new Error('Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY');

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, SERVICE, opts);
const run = Date.now().toString(36);
const users = {};
async function makeUser(name) {
  const email = `${name}.w${run}@test.morethere.local`;
  const password = `pw-${run}-${name}-Secret!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } });
  if (error) throw error;
  const client = createClient(URL_, ANON, opts);
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  const { data: profile } = await client.from('profiles').select('*').eq('id', data.user.id).single();
  return { id: data.user.id, client, handle: profile.handle };
}
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const connect = async (a, b) => { ok(await a.client.rpc('request_connection', { p_handle: b.handle })); return ok(await b.client.rpc('request_connection', { p_handle: a.handle })); };

before(async () => { for (const n of ['lia', 'max', 'zoe']) users[n] = await makeUser(n); });
after(async () => { for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id); });

test('friends see where you are; strangers do not; it expires; no direct writes', async () => {
  const { lia, max, zoe } = users;
  assert.equal(await connect(lia, max), 'accepted');
  const row = ok(await lia.client.rpc('set_whereabouts', { p_place: '  firenze ', p_mode: 'here', p_starts_on: null }));
  assert.equal(row.place, 'firenze');
  assert.ok(new Date(row.expires_at) - Date.now() > 20 * 3600e3, '"here" lasts about a day');
  const seen = ok(await max.client.from('whereabouts').select('*'));
  assert.deepEqual(seen.map(w => [w.user_id, w.place, w.mode]), [[lia.id, 'firenze', 'here']]);
  assert.equal(ok(await zoe.client.from('whereabouts').select('*')).length, 0, 'not a friend: nothing');
  // Going somewhere, with a date: the date is kept, and it replaces "here".
  const d = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
  const going = ok(await lia.client.rpc('set_whereabouts', { p_place: 'Lisbona', p_mode: 'going', p_starts_on: d }));
  assert.equal(going.starts_on, d);
  assert.equal(ok(await max.client.from('whereabouts').select('*'))[0].place, 'Lisbona');
  // A trip can say where it starts: friends see «Milano → Lisbona» on the map.
  const trip = ok(await lia.client.rpc('set_whereabouts', { p_place: 'Lisbona', p_mode: 'going', p_starts_on: d, p_from: '  Milano ' }));
  assert.equal(trip.from_place, 'Milano');
  assert.equal(ok(await max.client.from('whereabouts').select('*'))[0].from_place, 'Milano');
  const here = ok(await lia.client.rpc('set_whereabouts', { p_place: 'Roma', p_mode: 'here', p_starts_on: null, p_from: 'Milano' }));
  assert.equal(here.from_place, null, 'no departure when you are already there');
  ok(await lia.client.rpc('set_whereabouts', { p_place: 'Lisbona', p_mode: 'going', p_starts_on: d }));
  // Bad input and direct writes are refused.
  assert.ok((await lia.client.rpc('set_whereabouts', { p_place: '', p_mode: 'here', p_starts_on: null })).error);
  assert.ok((await lia.client.rpc('set_whereabouts', { p_place: 'Roma', p_mode: 'boh', p_starts_on: null })).error);
  assert.ok((await lia.client.from('whereabouts').insert({ user_id: lia.id, place: 'X', mode: 'here', expires_at: new Date(Date.now() + 864e5).toISOString() })).error);
  await max.client.from('whereabouts').delete().eq('user_id', lia.id); // refused (no write rights)
  assert.equal(ok(await lia.client.from('whereabouts').select('*')).length, 1, 'a friend cannot remove it');
  // Expired: nobody sees it any more.
  ok(await admin.from('whereabouts').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('user_id', lia.id));
  assert.equal(ok(await max.client.from('whereabouts').select('*')).length, 0);
  // Cleared.
  ok(await lia.client.rpc('set_whereabouts', { p_place: 'Como', p_mode: 'here', p_starts_on: null }));
  ok(await lia.client.rpc('clear_whereabouts'));
  assert.equal(ok(await max.client.from('whereabouts').select('*')).length, 0);
  // Blocked: no longer friends, no longer visible.
  ok(await lia.client.rpc('set_whereabouts', { p_place: 'Milano', p_mode: 'here', p_starts_on: null }));
  ok(await max.client.rpc('block_user', { p_other: lia.id }));
  assert.equal(ok(await max.client.from('whereabouts').select('*')).length, 0);
});

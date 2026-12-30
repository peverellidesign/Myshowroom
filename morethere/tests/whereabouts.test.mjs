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

test('place photos: only from where you are, only friends, only while you are there, seven days at most', async () => {
  const { lia, max, zoe } = users; const jpg = new Blob([Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z', 'base64')], { type: 'image/jpeg' });
  ok(await max.client.rpc('unblock_user', { p_other: lia.id })); assert.equal(await connect(lia, max), 'accepted'); // the test above ended with a block
  const up = async u => { const path = `${u.id}/${crypto.randomUUID()}.jpg`; ok(await u.client.storage.from('media').upload(path, jpg, { contentType: 'image/jpeg' })); return path; };
  const add = (u, path, caption = null) => u.client.rpc('add_place_photo', { p_path: path, p_caption: caption });
  const path = await up(lia);
  ok(await lia.client.rpc('set_whereabouts', { p_place: 'Lisbona', p_mode: 'going', p_starts_on: null })); assert.match((await add(lia, path)).error.message, /not_here/, 'not before you arrive');
  const first = ok(await lia.client.rpc('set_whereabouts', { p_place: 'Lisbona', p_mode: 'here', p_starts_on: null }));
  const again = ok(await lia.client.rpc('set_whereabouts', { p_place: 'lisbona', p_mode: 'here', p_starts_on: null })); assert.equal(again.since, first.since, 'the same stay');
  const row = ok(await add(lia, path, '  Alba  ')); assert.deepEqual([row.place, row.caption], ['lisbona', 'Alba']);
  assert.ok((await add(max, path)).error, 'nobody else\'s file'); assert.ok((await add(lia, `${lia.id}/${crypto.randomUUID()}.jpg`)).error, 'a file that is not there');
  assert.ok((await lia.client.from('place_photos').insert({ user_id: lia.id, place: 'X', image_path: path })).error, 'no direct writes');
  const sees = async u => { const { data } = await u.client.from('place_photos').select('id').eq('user_id', lia.id); const { data: url } = await u.client.storage.from('media').createSignedUrl(path, 60); return [data?.length || 0, !!url?.signedUrl]; };
  assert.deepEqual(await sees(max), [1, true]); assert.deepEqual(await sees(zoe), [0, false], 'not a friend');
  assert.ok((await createClient(URL_, ANON, opts).from('place_photos').select('id')).error, 'not signed in');
  await max.client.from('place_photos').delete().eq('id', row.id); assert.deepEqual(await sees(max), [1, true], 'only hers to delete');
  await admin.from('place_photos').update({ created_at: new Date(Date.now() - 8 * 864e5).toISOString() }).eq('id', row.id); assert.deepEqual(await sees(max), [0, false], 'after seven days'); assert.deepEqual(await sees(lia), [1, true]);
  await admin.from('place_photos').update({ created_at: new Date().toISOString() }).eq('id', row.id);
  ok(await lia.client.rpc('set_whereabouts', { p_place: 'Porto', p_mode: 'here', p_starts_on: null })); assert.deepEqual(await sees(max), [0, false], 'left the city');
  ok(await lia.client.rpc('set_whereabouts', { p_place: 'Lisbona', p_mode: 'here', p_starts_on: null })); assert.deepEqual(await sees(max), [1, true]);
  ok(await max.client.rpc('block_user', { p_other: lia.id })); assert.deepEqual(await sees(max), [0, false], 'blocked: nothing');
  ok(await lia.client.from('place_photos').delete().eq('id', row.id)); assert.deepEqual((await sees(lia))[0], 0);
});

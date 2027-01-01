// Your places in a town sent with a link: who can make it, what it shows, what never leaves, and being asked as a friend.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL_ = process.env.SUPABASE_URL; const ANON = process.env.SUPABASE_ANON_KEY; const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, SERVICE, opts); const run = Date.now().toString(36); const U = {};
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const fails = async (p, why) => assert.ok((await p).error, why);
const guest = () => createClient(URL_, ANON, opts); const it = {}; let token;

before(async () => {
  for (const n of ['ada', 'ben', 'cleo']) {
    const email = `${n}.p${run}@test.morethere.local`; const password = `pw-${run}-Secret!`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: `${n} Rossi` } }); if (error) throw error;
    const client = createClient(URL_, ANON, opts); ok(await client.auth.signInWithPassword({ email, password })); U[n] = { id: data.user.id, client };
  }
  const row = (o, title, x = {}) => ({ owner_id: U[o].id, title, category: 'Luoghi', note: 'nota privata', url: 'https://example.com/privato', ...x });
  for (const [k, r] of Object.entries({ bar: row('ada', 'Bar Uno, Lisbona', { spot_lat: 38.71, spot_lng: -9.14, spot_address: 'Rua A 1' }), museo: row('ada', 'Museo Due', { done_at: new Date().toISOString() }), segreto: row('ada', 'Cena da Marta'), suo: row('ben', 'Di Ben') })) it[k] = ok(await admin.from('items').insert(r).select().single()).id;
});
after(async () => { for (const u of Object.values(U)) await admin.auth.admin.deleteUser(u.id); });

test('only your own places go into a link, and only through the function', async () => {
  const { ada, ben } = U;
  await fails(guest().rpc('share_places', { p_city: 'Lisbona', p_items: [it.bar] }), 'signed out');
  await fails(ada.client.rpc('share_places', { p_city: 'Lisbona', p_items: [it.bar, it.suo] }), 'someone else’s place');
  await fails(ada.client.rpc('share_places', { p_city: 'Lisbona', p_items: [] }), 'nothing chosen'); await fails(ada.client.rpc('share_places', { p_city: ' ', p_items: [it.bar] }), 'no town');
  await fails(ada.client.from('place_links').insert({ owner_id: ada.id, city: 'X', item_ids: [it.bar], token: 'a'.repeat(30) }), 'never written directly');
  token = ok(await ada.client.rpc('share_places', { p_city: '  Lisbona ', p_items: [it.bar] })); assert.match(token, /^[A-Za-z0-9_-]{24}$/);
  assert.equal(ok(await ada.client.rpc('share_places', { p_city: 'Lisbona', p_items: [it.bar, it.museo] })), token, 'sent again: same address');
  assert.deepEqual(ok(await ben.client.from('place_links').select('*')), [], 'nobody else can list them'); await fails(guest().from('place_links').select('*'), 'nor someone signed out');
});
test('the link shows names and addresses only, as they are now', async () => {
  const see = async c => ok(await c.rpc('view_place_link', { p_token: token })); const v = await see(guest());
  assert.equal(v.city, 'Lisbona'); assert.equal(v.owner, 'ada'); assert.equal(v.mine, false); assert.equal(v.friends, false); assert.equal(v.places.length, 2);
  assert.ok(!/privat|example|Marta/.test(JSON.stringify(v)), 'no notes, no links, nothing that was not chosen'); assert.ok(!JSON.stringify(v).includes(U.ada.id) && !JSON.stringify(v).includes(it.bar), 'no identifiers');
  const bar = v.places.find(p => p.title.startsWith('Bar')); assert.deepEqual(bar, { title: 'Bar Uno, Lisbona', address: 'Rua A 1', lat: 38.71, lng: -9.14, town: '', tried: false }); assert.equal(v.places.find(p => p.title === 'Museo Due').tried, true);
  assert.equal((await see(U.ada.client)).mine, true); assert.equal(ok(await guest().rpc('view_place_link', { p_token: 'x'.repeat(24) })), null);
  ok(await U.ada.client.from('items').delete().eq('id', it.museo).select()); assert.deepEqual((await see(guest())).places.map(p => p.title), ['Bar Uno, Lisbona'], 'deleted: gone from the link too');
});
test('keeping them asks the sender to be friends; a block closes the link; turned off, it is over', async () => {
  const { ada, ben, cleo } = U; await fails(guest().rpc('meet_from_place_link', { p_token: token }), 'signed out');
  assert.equal(ok(await ben.client.rpc('meet_from_place_link', { p_token: token })), 'pending'); assert.equal(ok(await ben.client.rpc('meet_from_place_link', { p_token: token })), 'pending');
  const c = ok(await admin.from('connections').select('*').eq('requester_id', ben.id)); assert.equal(c.length, 1); assert.equal(c[0].status, 'pending', 'the sender decides'); assert.equal(ok(await ada.client.rpc('meet_from_place_link', { p_token: token })), 'self');
  ok(await ada.client.rpc('respond_connection', { p_connection: c[0].id, p_accept: true })); assert.equal(ok(await ben.client.rpc('view_place_link', { p_token: token })).friends, true);
  ok(await admin.from('blocks').insert({ blocker_id: ada.id, blocked_id: cleo.id }).select()); assert.equal(ok(await cleo.client.rpc('view_place_link', { p_token: token })), null); await fails(cleo.client.rpc('meet_from_place_link', { p_token: token }), 'blocked');
  ok(await ben.client.from('place_links').delete().eq('token', token).select()); assert.ok(ok(await guest().rpc('view_place_link', { p_token: token })), 'only the sender turns it off');
  ok(await ada.client.from('place_links').delete().eq('city', 'Lisbona').select()); assert.equal(ok(await guest().rpc('view_place_link', { p_token: token })), null); await fails(ben.client.rpc('meet_from_place_link', { p_token: token }), 'turned off');
});

// The link of a shared space: who makes it, what it shows without an account, and joining from it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const URL_ = process.env.SUPABASE_URL; const ANON = process.env.SUPABASE_ANON_KEY; const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(URL_, SERVICE, opts); const run = Date.now().toString(36); const U = {};
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const fails = async (p, why) => assert.ok((await p).error, why);
const guest = token => createClient(URL_, ANON, { ...opts, global: { headers: token ? { 'x-space-link': token } : {} } });
const jpg = new Blob([Uint8Array.from([255, 216, 255, 224, 1, 2, 3])], { type: 'image/jpeg' });
let space; let other; let token; const path = {};

before(async () => {
  for (const n of ['ada', 'ben', 'cliente']) {
    const email = `${n}.l${run}@test.morethere.local`; const password = `pw-${run}-Secret!`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: n } }); if (error) throw error;
    const client = createClient(URL_, ANON, opts); ok(await client.auth.signInWithPassword({ email, password }));
    U[n] = { id: data.user.id, client };
  }
  const { ada, ben } = U;
  space = ok(await ada.client.from('worlds').insert({ name: 'Showroom', purpose: 'lavoro' }).select().single());
  other = ok(await ada.client.from('worlds').insert({ name: 'Privato' }).select().single());
  ok(await admin.from('world_members').insert({ world_id: space.id, user_id: ben.id, status: 'active' }).select());
  for (const k of ['dentro', 'altrove']) { path[k] = `${ada.id}/${randomUUID()}.jpg`; ok(await ada.client.storage.from('media').upload(path[k], jpg)); }
  ok(await admin.from('world_items').insert([
    { world_id: space.id, added_by: ada.id, title: 'Lampada', note: 'Per l’ingresso', url: 'https://example.com/l', image_path: path.dentro },
    { world_id: other.id, added_by: ada.id, title: 'Segreto', image_path: path.altrove }]).select());
  ok(await admin.from('world_messages').insert({ world_id: space.id, sender_id: ada.id, body: 'Prezzo interno 900' }).select());
});
after(async () => { for (const u of Object.values(U)) await admin.auth.admin.deleteUser(u.id); });

test('only the owner makes the link; members only know it exists; the table is closed', async () => {
  const { ada, ben, cliente } = U;
  assert.equal(ok(await ada.client.rpc('world_link', { p_world: space.id })).active, false);
  await fails(ben.client.rpc('create_world_link', { p_world: space.id }), 'a member cannot');
  await fails(cliente.client.rpc('create_world_link', { p_world: space.id }), 'a stranger cannot');
  await fails(guest().rpc('create_world_link', { p_world: space.id }), 'nor someone signed out');
  token = ok(await ada.client.rpc('create_world_link', { p_world: space.id }));
  assert.ok(token.length >= 40);
  assert.equal(ok(await ada.client.rpc('create_world_link', { p_world: space.id })), token, 'one link per space');
  assert.deepEqual(ok(await ben.client.rpc('world_link', { p_world: space.id })), { active: true, token: null });
  assert.equal(ok(await cliente.client.rpc('world_link', { p_world: space.id })), null);
  for (const c of [ada.client, ben.client, guest(token)]) await fails(c.from('world_links').select('*'), 'never read directly');
});

test('without an account: the contents of that space, and nothing else', async () => {
  const g = guest(token); const v = ok(await g.rpc('view_world_link', { p_token: token }));
  assert.equal(v.name, 'Showroom'); assert.equal(v.member_of, null); assert.deepEqual(v.items.map(i => i.title), ['Lampada']);
  assert.doesNotMatch(JSON.stringify(v), new RegExp(`Prezzo|Segreto|${path.altrove}|${space.id}|added_by|@`), 'no chat, no other space, no ids or emails');
  assert.equal(ok(await guest().rpc('view_world_link', { p_token: 'x'.repeat(43) })), null);
  for (const t of ['worlds', 'world_items', 'world_members', 'world_messages', 'profiles']) assert.ok(!(await g.from(t).select('*')).data?.length, t);
  await fails(g.rpc('join_world_link', { p_token: token }), 'joining needs an account');
  // Photos: only with the link, only of that space.
  const sign = async (c, p) => (await c.storage.from('media').createSignedUrl(p, 60)).data?.signedUrl;
  const url = await sign(g, path.dentro); assert.ok(url); assert.equal((await fetch(url)).status, 200);
  assert.ok(!await sign(g, path.altrove)); assert.ok(!await sign(guest(), path.dentro)); assert.ok(!await sign(guest('x'.repeat(43)), path.dentro));
  assert.ok((await g.storage.from('media').upload(`${U.ada.id}/${randomUUID()}.jpg`, jpg)).error, 'nothing can be written');
});

test('joining: contents and adding; a blocked person cannot; turned off, the link is dead and members stay', async () => {
  const { ada, ben, cliente } = U;
  ok(await ada.client.rpc('block_user', { p_other: cliente.id }));
  await fails(cliente.client.rpc('join_world_link', { p_token: token }), 'blocked');
  assert.equal(ok(await cliente.client.rpc('view_world_link', { p_token: token })), null);
  ok(await ada.client.rpc('unblock_user', { p_other: cliente.id }));
  assert.equal(ok(await cliente.client.rpc('join_world_link', { p_token: token })), space.id);
  assert.equal(ok(await cliente.client.rpc('join_world_link', { p_token: token })), space.id, 'twice changes nothing');
  assert.equal(ok(await cliente.client.rpc('view_world_link', { p_token: token })).member_of, space.id);
  assert.equal(ok(await cliente.client.from('world_items').select('title').eq('world_id', space.id)).length, 1);
  assert.equal(ok(await ada.client.rpc('join_world_link', { p_token: token })), space.id);
  assert.equal(ok(await ada.client.from('world_members').select('role').eq('world_id', space.id).eq('user_id', ada.id).single()).role, 'owner', 'the owner stays the owner');
  await fails(ben.client.rpc('revoke_world_link', { p_world: space.id }), 'a member cannot turn it off');
  ok(await ada.client.rpc('revoke_world_link', { p_world: space.id }));
  assert.equal(ok(await guest(token).rpc('view_world_link', { p_token: token })), null);
  assert.ok((await guest(token).storage.from('media').createSignedUrl(path.dentro, 60)).error);
  await fails(ben.client.rpc('join_world_link', { p_token: token }), 'dead');
  assert.equal(ok(await cliente.client.from('worlds').select('id').eq('id', space.id)).length, 1, 'who joined stays');
  assert.notEqual(ok(await ada.client.rpc('create_world_link', { p_world: space.id })), token, 'a new one is different');
});

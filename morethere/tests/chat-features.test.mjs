// Replies, reactions, forwarding, deleting and reporting, in the chat with a friend and in a group.
//
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node --test tests/chat-features.test.mjs

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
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
  const email = `${name}.f${run}@test.morethere.local`; const password = `pw-${run}-${name}-Secret!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name } });
  if (error) throw error;
  const client = createClient(URL_, ANON, opts);
  const { error: e2 } = await client.auth.signInWithPassword({ email, password }); if (e2) throw e2;
  const { data: profile } = await client.from('profiles').select('*').eq('id', data.user.id).single();
  return { id: data.user.id, client, handle: profile.handle };
}
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const fails = async (p, why) => assert.ok((await p).error, why);
const connect = async (a, b) => { ok(await a.client.rpc('request_connection', { p_handle: b.handle })); return ok(await b.client.rpc('request_connection', { p_handle: a.handle })); };
const send = (u, args) => u.client.rpc('send_chat', args);
const reacts = async u => ok(await u.client.from('message_reactions').select('*'));
let space;

before(async () => {
  for (const n of ['ada', 'ben', 'cleo']) users[n] = await makeUser(n);
  const { ada, ben, cleo } = users; await connect(ada, ben); await connect(ada, cleo);
  space = ok(await ada.client.from('worlds').insert({ name: 'Gruppo' }).select().single());
  ok(await ada.client.rpc('invite_to_world', { p_world: space.id, p_user: ben.id }));
  ok(await ben.client.rpc('respond_world_invite', { p_world: space.id, p_accept: true }));
});
after(async () => { for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id); });

test('reply: only to a message of the same conversation; deleting the original keeps the reply', async () => {
  const { ada, ben, cleo } = users;
  const q = ok(await send(ada, { p_to: ben.id, p_body: 'Ceniamo sabato?' }));
  const r = ok(await send(ben, { p_to: ada.id, p_body: 'Sì', p_reply: q }));
  assert.equal(ok(await ada.client.from('direct_messages').select('reply_to').eq('id', r).single()).reply_to, q);
  await fails(send(ada, { p_to: cleo.id, p_body: 'x', p_reply: q }), 'a message of another chat cannot be quoted');
  const g = ok(await send(ada, { p_world: space.id, p_body: 'Nel gruppo' }));
  ok(await send(ben, { p_world: space.id, p_body: 'Letto', p_reply: g }));
  await fails(send(ben, { p_world: space.id, p_body: 'x', p_reply: q }));
  // You delete only your own messages.
  assert.equal(ok(await ben.client.from('direct_messages').delete().eq('id', q).select('id')).length, 0);
  assert.equal(ok(await ada.client.from('direct_messages').delete().eq('id', q).select('id')).length, 1);
  assert.equal(ok(await ben.client.from('direct_messages').select('reply_to').eq('id', r).single()).reply_to, null);
});

test('send_chat: friends and members only, one recipient, no empty text', async () => {
  const { ada, ben, cleo } = users;
  await fails(send(ben, { p_to: cleo.id, p_body: 'ciao' }), 'not friends');
  await fails(send(cleo, { p_world: space.id, p_body: 'ciao' }), 'not a member');
  await fails(send(ada, { p_to: ben.id, p_world: space.id, p_body: 'ciao' }));
  await fails(send(ada, { p_body: 'ciao' }));
  await fails(send(ada, { p_to: ben.id, p_body: '   ' }));
  await fails(createClient(URL_, ANON, opts).rpc('send_chat', { p_to: ben.id, p_body: 'ciao' }), 'not signed in');
});

test('forward: a new message marked as such; a photo is copied and the first chat stays closed', async () => {
  const { ada, ben, cleo } = users;
  const src = `${ben.id}/${ada.id}/${randomUUID()}.jpg`;
  ok(await ben.client.storage.from('chat').upload(src, Buffer.from('/9j/4AAQSkZJRg==', 'base64'), { contentType: 'image/jpeg' }));
  ok(await ben.client.rpc('send_direct_media', { p_to: ada.id, p_path: src, p_kind: 'photo' }));
  const dst = `${ada.id}/${cleo.id}/${randomUUID()}.jpg`;
  ok(await ada.client.storage.from('chat').copy(src, dst));
  const id = ok(await send(ada, { p_to: cleo.id, p_path: dst, p_kind: 'photo', p_forwarded: true }));
  const m = ok(await cleo.client.from('direct_messages').select('*').eq('id', id).single());
  assert.equal(m.forwarded, true); assert.equal(m.media_path, dst); assert.equal(m.sender_id, ada.id);
  assert.ok((await cleo.client.storage.from('chat').createSignedUrl(dst, 60)).data?.signedUrl);
  assert.ok(!(await cleo.client.storage.from('chat').createSignedUrl(src, 60)).data?.signedUrl, 'the original stays between the two');
  await fails(send(ada, { p_to: cleo.id, p_path: src, p_kind: 'photo' }), 'the path of another chat is refused');
  // Someone outside cannot copy what they cannot see.
  assert.ok((await cleo.client.storage.from('chat').copy(src, `${cleo.id}/${ada.id}/${randomUUID()}.jpg`)).error);
});

test('reactions: one each, changed or taken away, seen only by who reads the message', async () => {
  const { ada, ben, cleo } = users;
  const d = ok(await send(ada, { p_to: ben.id, p_body: 'Preso!' })); const g = ok(await send(ada, { p_world: space.id, p_body: 'Preso!' }));
  ok(await ben.client.rpc('react_to_message', { p_message: d, p_group: false, p_emoji: '❤️' }));
  ok(await ben.client.rpc('react_to_message', { p_message: d, p_group: false, p_emoji: '😂' }));
  ok(await ben.client.rpc('react_to_message', { p_message: g, p_group: true, p_emoji: '👍' }));
  assert.deepEqual((await reacts(ada)).map(r => r.emoji).sort(), ['👍', '😂'].sort());
  assert.equal((await reacts(cleo)).length, 0);
  await fails(cleo.client.rpc('react_to_message', { p_message: d, p_group: false, p_emoji: '❤️' }));
  await fails(cleo.client.rpc('react_to_message', { p_message: g, p_group: true, p_emoji: '❤️' }));
  await fails(ben.client.rpc('react_to_message', { p_message: d, p_group: false, p_emoji: 'ciao' }), 'only the six emoji');
  await fails(ben.client.from('message_reactions').insert({ direct_id: d, user_id: ada.id, emoji: '❤️' }), 'written only through the function');
  ok(await ben.client.rpc('react_to_message', { p_message: d, p_group: false }));
  assert.equal((await reacts(ada)).length, 1);
});

test('report a group message: members only, with its copy, and block in one go', async () => {
  const { ada, ben, cleo } = users;
  const g = ok(await send(ben, { p_world: space.id, p_body: 'messaggio offensivo nel gruppo' }));
  const rep = (u, extra = {}) => u.client.rpc('report_group_message', { p_message: g, p_reason: 'abuse', p_details: '', p_block: false, ...extra });
  await fails(rep(cleo), 'not a member'); await fails(rep(ben), 'not your own'); await fails(rep(ada, { p_reason: 'boh' }));
  const id = ok(await rep(ada, { p_block: true }));
  const r = ok(await ada.client.from('reports').select('*').eq('id', id).single());
  assert.equal(r.snapshot, 'messaggio offensivo nel gruppo'); assert.equal(r.reported_id, ben.id);
  await fails(send(ben, { p_to: ada.id, p_body: 'ehi' }), 'blocked');
  // No reactions between people who are no longer friends.
  const old = ok(await ben.client.from('direct_messages').select('id').eq('sender_id', ada.id).limit(1))[0];
  await fails(ben.client.rpc('react_to_message', { p_message: old.id, p_group: false, p_emoji: '❤️' }));
});

test('export: your group messages and reactions, nobody else’s', async () => {
  const { ada, ben } = users; const x = ok(await ben.client.rpc('export_my_chats'));
  assert.ok(x.group_messages.length >= 2 && x.group_messages.every(m => m.sender_id === ben.id));
  assert.ok(x.message_reactions.length === 1 && x.message_reactions.every(r => r.user_id === ben.id));
  assert.equal(ok(await ada.client.rpc('export_my_chats')).message_reactions.length, 0);
});

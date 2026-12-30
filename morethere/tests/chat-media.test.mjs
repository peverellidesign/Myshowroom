// Foto e vocali in chat: only between friends, only the two can see or hear them.
//
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node --test tests/chat-media.test.mjs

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
  const email = `${name}.m${run}@test.morethere.local`;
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
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');

before(async () => { for (const n of ['ada', 'ben', 'cleo']) users[n] = await makeUser(n); });
after(async () => { for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id); });

test('photos and voice notes: friends only, private to the two', async () => {
  const { ada, ben, cleo } = users;
  assert.equal(await connect(ada, ben), 'accepted');
  // A photo to a friend: upload, then send.
  const path = `${ada.id}/${ben.id}/${randomUUID()}.jpg`;
  ok(await ada.client.storage.from('chat').upload(path, JPEG, { contentType: 'image/jpeg' }));
  const id = ok(await ada.client.rpc('send_direct_media', { p_to: ben.id, p_path: path, p_kind: 'photo' }));
  const msg = ok(await ben.client.from('direct_messages').select('*').eq('id', id).single());
  assert.equal(msg.media_kind, 'photo'); assert.equal(msg.body, '📷 Foto');
  // Both can open it; a stranger cannot.
  assert.ok((await ben.client.storage.from('chat').createSignedUrl(path, 60)).data?.signedUrl, 'the friend sees the photo');
  assert.ok((await ada.client.storage.from('chat').createSignedUrl(path, 60)).data?.signedUrl, 'the sender sees it');
  assert.ok(!(await cleo.client.storage.from('chat').createSignedUrl(path, 60)).data?.signedUrl, 'a stranger does not');
  assert.equal((await cleo.client.storage.from('chat').list(`${ada.id}/${ben.id}`)).data?.length || 0, 0);
  // A voice note keeps its length.
  const vpath = `${ben.id}/${ada.id}/${randomUUID()}.webm`;
  ok(await ben.client.storage.from('chat').upload(vpath, Buffer.from('fake-audio'), { contentType: 'audio/webm' }));
  const vid = ok(await ben.client.rpc('send_direct_media', { p_to: ada.id, p_path: vpath, p_kind: 'audio', p_ms: 4200 }));
  const v = ok(await ada.client.from('direct_messages').select('*').eq('id', vid).single());
  assert.equal(v.media_kind, 'audio'); assert.equal(v.media_ms, 4200); assert.equal(v.body, '🎤 Messaggio vocale');
  // Not a friend: no upload, no message.
  const spath = `${cleo.id}/${ada.id}/${randomUUID()}.jpg`;
  assert.ok((await cleo.client.storage.from('chat').upload(spath, JPEG, { contentType: 'image/jpeg' })).error, 'strangers cannot upload to you');
  assert.ok((await cleo.client.rpc('send_direct_media', { p_to: ada.id, p_path: spath, p_kind: 'photo' })).error);
  // No one else's file, no other folder, no file that is not there, no wrong kind.
  assert.ok((await ben.client.rpc('send_direct_media', { p_to: ada.id, p_path: path, p_kind: 'photo' })).error, "cannot resend someone else's photo");
  assert.ok((await ada.client.storage.from('chat').upload(`${ben.id}/${ada.id}/${randomUUID()}.jpg`, JPEG, { contentType: 'image/jpeg' })).error, "cannot write in someone else's folder");
  assert.ok((await ada.client.rpc('send_direct_media', { p_to: ben.id, p_path: `${ada.id}/${ben.id}/${randomUUID()}.jpg`, p_kind: 'photo' })).error, 'the file must exist');
  assert.ok((await ada.client.rpc('send_direct_media', { p_to: ben.id, p_path: path, p_kind: 'audio' })).error, 'a photo is not a voice note');
  assert.ok((await ada.client.storage.from('chat').upload(`${ada.id}/${ben.id}/${randomUUID()}.exe`, JPEG)).error, 'only photos and audio');
  // Direct inserts stay closed.
  assert.ok((await ada.client.from('direct_messages').insert({ sender_id: ada.id, recipient_id: ben.id, body: 'x', media_path: path, media_kind: 'photo' })).error);
  // Only the sender can delete the file.
  await ben.client.storage.from('chat').remove([path]);
  assert.ok((await ada.client.storage.from('chat').createSignedUrl(path, 60)).data?.signedUrl, "the friend cannot delete your photo");
  ok(await ada.client.storage.from('chat').remove([path]));
});

test('a photo or a video with its words: one message, same privacy, only from your own folder', async () => {
  const { ada, ben, cleo } = users; const dir = `${ada.id}/${ben.id}`; const id = randomUUID(); const still = `${dir}/${id}.jpg`, clip = `${dir}/${id}.mp4`;
  const up = (who, path, type) => who.client.storage.from('chat').upload(path, JPEG, { contentType: type });
  ok(await up(ada, still, 'image/jpeg')); ok(await up(ada, clip, 'video/mp4')); const send = (who, x) => who.client.rpc('send_chat_media', x);
  const mid = ok(await send(ada, { p_to: ben.id, p_path: still, p_video: clip, p_caption: '  Che neve!  ', p_place: 'Aprica' }));
  const m = ok(await ben.client.from('direct_messages').select('*').eq('id', mid).single()); assert.deepEqual([m.body, m.place, m.video_path, m.media_kind], ['Che neve!', 'Aprica', clip, 'photo']);
  assert.ok((await ben.client.storage.from('chat').createSignedUrl(clip, 60)).data?.signedUrl); assert.ok(!(await cleo.client.storage.from('chat').createSignedUrl(clip, 60)).data?.signedUrl, 'a stranger never sees the video');
  assert.equal(ok(await cleo.client.from('direct_messages').select('id').eq('id', mid)).length, 0);
  // Without words it still says what it is; not said where is null, kept off the map is ''.
  const plain = ok(await ben.client.from('direct_messages').select('body, place').eq('id', ok(await send(ada, { p_to: ben.id, p_path: still }))).single()); assert.deepEqual(plain, { body: '📷 Foto', place: null });
  assert.equal(ok(await ben.client.from('direct_messages').select('place').eq('id', ok(await send(ada, { p_to: ben.id, p_path: still, p_place: '' }))).single()).place, '');
  // Refused: a stranger, someone else's files, a video from another folder or that is not there, signed out.
  assert.ok((await up(cleo, `${cleo.id}/${ada.id}/${randomUUID()}.mp4`, 'video/mp4')).error); assert.ok((await up(ben, `${dir}/${randomUUID()}.mp4`, 'video/mp4')).error);
  const mine = `${ben.id}/${ada.id}/${randomUUID()}.jpg`; ok(await up(ben, mine, 'image/jpeg'));
  for (const x of [{ p_to: ada.id, p_path: still }, { p_to: ada.id, p_path: mine, p_video: clip }, { p_to: ada.id, p_path: mine, p_video: mine.replace('.jpg', '.mp4') }, { p_to: ada.id }, { p_to: cleo.id, p_path: mine }]) assert.ok((await send(ben, x)).error, JSON.stringify(x));
  assert.ok((await createClient(URL_, ANON, opts).rpc('send_chat_media', { p_to: ben.id, p_path: still })).error);
});

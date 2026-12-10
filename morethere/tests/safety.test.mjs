// Segnala e blocca: server-side rules (App Store guideline 1.2 for apps with chat).
//
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node --test tests/safety.test.mjs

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
  const email = `${name}.${run}@test.morethere.local`;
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

before(async () => { for (const n of ['sara', 'tom', 'eve']) users[n] = await makeUser(n); });
after(async () => { for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id); });

test('report a message: a copy is kept, only the reporter can read it', async () => {
  const { sara, tom, eve } = users;
  assert.equal(await connect(sara, tom), 'accepted');
  const id = ok(await tom.client.rpc('send_direct_message', { p_to: sara.id, p_body: 'messaggio offensivo' }));
  // Eve cannot report a message that was not sent to her.
  const bad = await eve.client.rpc('report_content', { p_user: tom.id, p_message: id, p_reason: 'abuse', p_details: '', p_block: false });
  assert.ok(bad.error, 'only the recipient can report a message');
  // Nor with an invented reason, nor herself.
  assert.ok((await sara.client.rpc('report_content', { p_user: tom.id, p_message: id, p_reason: 'boh', p_details: '', p_block: false })).error);
  assert.ok((await sara.client.rpc('report_content', { p_user: sara.id, p_message: null, p_reason: 'spam', p_details: '', p_block: false })).error);
  const rid = ok(await sara.client.rpc('report_content', { p_user: tom.id, p_message: id, p_reason: 'abuse', p_details: 'mi insulta', p_block: false }));
  // Tom deletes the message: the report still has its copy.
  ok(await tom.client.from('direct_messages').delete().eq('id', id));
  const [mine] = ok(await sara.client.from('reports').select('*').eq('id', rid));
  assert.equal(mine.snapshot, 'messaggio offensivo');
  assert.equal(mine.details, 'mi insulta');
  assert.equal(ok(await tom.client.from('reports').select('*')).length, 0, 'the reported person cannot see reports');
  assert.ok((await sara.client.from('reports').insert({ reporter_id: sara.id, reason: 'spam' })).error, 'reports are written only through report_content');
});

test('block: ends the friendship and the chat, no way back until unblocked', async () => {
  const { sara, tom } = users;
  ok(await sara.client.rpc('block_user', { p_other: tom.id }));
  assert.equal(ok(await sara.client.from('blocks').select('*')).length, 1);
  assert.equal(ok(await tom.client.from('blocks').select('*')).length, 0, 'the blocked person does not see the block');
  const conns = ok(await tom.client.from('connections').select('*'));
  assert.equal(conns.length, 0, 'the friendship is gone');
  assert.ok((await tom.client.rpc('send_direct_message', { p_to: sara.id, p_body: 'ciao?' })).error, 'no more messages');
  // Asking again looks sent but goes nowhere.
  assert.equal(ok(await tom.client.rpc('request_connection', { p_handle: sara.handle })), 'pending');
  assert.equal(ok(await sara.client.from('connections').select('*')).length, 0);
  // Nor through an invitation link from Sara.
  const [inv] = ok(await sara.client.rpc('create_invitation'));
  assert.ok((await tom.client.rpc('accept_invitation', { p_token: inv.token })).error, 'an invitation link does not bypass a block');
  // Unblocked: they can become friends again.
  ok(await sara.client.rpc('unblock_user', { p_other: tom.id }));
  assert.equal(await connect(sara, tom), 'accepted');
});

test('report and block in one go', async () => {
  const { sara, eve } = users;
  await connect(sara, eve);
  ok(await sara.client.rpc('report_content', { p_user: eve.id, p_message: null, p_reason: 'impersonation', p_details: '', p_block: true }));
  assert.equal(ok(await sara.client.from('blocks').select('blocked_id')).some(b => b.blocked_id === eve.id), true);
  assert.ok((await eve.client.rpc('send_direct_message', { p_to: sara.id, p_body: 'ehi' })).error);
});

test('my blocked list shows names even though the profile is hidden', async () => {
  const { sara, eve } = users;
  const list = ok(await sara.client.rpc('my_blocks'));
  assert.ok(list.some(p => p.id === eve.id && p.display_name), 'eve is listed with her name');
  assert.equal(ok(await eve.client.rpc('my_blocks')).length, 0);
});

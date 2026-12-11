// Spazi: the group chat and the plan are for the members of the space only.
//
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... node --test tests/space-plans.test.mjs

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
  const email = `${name}.p${run}@test.morethere.local`;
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

test('group chat, dates, budget, expenses, availability: members only', async () => {
  const { ada, ben, cleo } = users;
  assert.equal(await connect(ada, ben), 'accepted');
  const w = ok(await ada.client.from('worlds').insert({ name: `Viaggio ${run}` }).select().single());
  ok(await ada.client.rpc('invite_to_world', { p_world: w.id, p_user: ben.id }));
  // Invited but not in yet: nothing to read or write.
  assert.ok((await ben.client.rpc('send_world_message', { p_world: w.id, p_body: 'ciao' })).error, 'an invite is not enough');
  ok(await ben.client.rpc('respond_world_invite', { p_world: w.id, p_accept: true }));

  // Chat.
  ok(await ada.client.rpc('send_world_message', { p_world: w.id, p_body: '  Partiamo?  ' }));
  const seen = ok(await ben.client.from('world_messages').select('*').eq('world_id', w.id));
  assert.equal(seen.length, 1); assert.equal(seen[0].body, 'Partiamo?');
  assert.equal(ok(await cleo.client.from('world_messages').select('*').eq('world_id', w.id)).length, 0, 'strangers read nothing');
  assert.ok((await cleo.client.rpc('send_world_message', { p_world: w.id, p_body: 'x' })).error);
  assert.ok((await ada.client.rpc('send_world_message', { p_world: w.id, p_body: '   ' })).error, 'empty');
  assert.ok((await ada.client.from('world_messages').insert({ world_id: w.id, sender_id: ada.id, body: 'x' })).error, 'no direct writes');
  // Photos in the group: members upload into their own folder and read each other's; strangers do neither.
  const path = `w/${w.id}/${ben.id}/${randomUUID()}.jpg`;
  ok(await ben.client.storage.from('chat').upload(path, JPEG, { contentType: 'image/jpeg' }));
  ok(await ben.client.rpc('send_world_media', { p_world: w.id, p_path: path, p_kind: 'photo' }));
  assert.ok((await ada.client.storage.from('chat').createSignedUrl(path, 60)).data?.signedUrl, 'members see the photo');
  assert.ok(!(await cleo.client.storage.from('chat').createSignedUrl(path, 60)).data?.signedUrl, 'strangers do not');
  assert.ok((await cleo.client.storage.from('chat').upload(`w/${w.id}/${cleo.id}/${randomUUID()}.jpg`, JPEG, { contentType: 'image/jpeg' })).error, 'strangers cannot upload');
  assert.ok((await ada.client.storage.from('chat').upload(`w/${w.id}/${ben.id}/${randomUUID()}.jpg`, JPEG, { contentType: 'image/jpeg' })).error, "not in someone else's folder");
  assert.ok((await ada.client.rpc('send_world_media', { p_world: w.id, p_path: path, p_kind: 'photo' })).error, "cannot send someone else's photo");
  // Read marks.
  ok(await ada.client.rpc('mark_world_chat_read', { p_world: w.id }));
  assert.ok((await cleo.client.rpc('mark_world_chat_read', { p_world: w.id })).error);

  // Plan.
  const plan = ok(await ben.client.rpc('set_world_plan', { p_world: w.id, p_budget_cents: 120000, p_starts_on: '2027-05-10', p_ends_on: '2027-05-14' }));
  assert.equal(Number(plan.budget_cents), 120000);
  assert.equal(ok(await ada.client.from('world_plans').select('*').eq('world_id', w.id)).length, 1);
  assert.equal(ok(await cleo.client.from('world_plans').select('*').eq('world_id', w.id)).length, 0);
  assert.ok((await cleo.client.rpc('set_world_plan', { p_world: w.id, p_budget_cents: 1, p_starts_on: null, p_ends_on: null })).error);
  assert.ok((await ada.client.rpc('set_world_plan', { p_world: w.id, p_budget_cents: 1, p_starts_on: '2027-05-10', p_ends_on: '2027-05-01' })).error, 'return after departure');
  assert.ok((await ada.client.rpc('set_world_plan', { p_world: w.id, p_budget_cents: -5, p_starts_on: null, p_ends_on: null })).error, 'no negative budget');

  // Any kind of plan: a dinner with a time and a place, not only trips.
  const dinner = ok(await ben.client.rpc('save_world_plan', { p_world: w.id, p_kind: 'dinner', p_budget_cents: 8000, p_starts_on: '2027-05-12', p_ends_on: '2027-05-12', p_at_time: '20:30', p_place: '  Trattoria da Gigi ' }));
  assert.equal(dinner.kind, 'dinner'); assert.equal(dinner.place, 'Trattoria da Gigi'); assert.equal(String(dinner.at_time).slice(0, 5), '20:30');
  assert.ok((await ada.client.rpc('save_world_plan', { p_world: w.id, p_kind: 'party', p_budget_cents: null, p_starts_on: null, p_ends_on: null, p_at_time: null, p_place: null })).error, 'bad kind');
  assert.ok((await cleo.client.rpc('save_world_plan', { p_world: w.id, p_kind: 'concert', p_budget_cents: null, p_starts_on: null, p_ends_on: null, p_at_time: null, p_place: null })).error, 'strangers cannot plan');
  // A free name and the decisions taken together: proposals, votes, a choice.
  const gp = ok(await ada.client.rpc('save_group_plan', { p_world: w.id, p_title: '  Cena di venerdì ', p_multi: false, p_budget_cents: 3000, p_starts_on: '2027-05-12', p_ends_on: '2027-05-20', p_at_time: '20:30', p_place: null }));
  assert.equal(gp.title, 'Cena di venerdì'); assert.equal(gp.ends_on, gp.starts_on, 'one day is one day');
  assert.ok((await cleo.client.rpc('save_group_plan', { p_world: w.id, p_title: 'x', p_multi: true, p_budget_cents: null, p_starts_on: null, p_ends_on: null, p_at_time: null, p_place: null })).error);
  const pr = ok(await ada.client.rpc('add_world_proposal', { p_world: w.id, p_body: 'Trattoria da Gigi' }));
  ok(await ben.client.rpc('vote_world_proposal', { p_id: pr, p_on: true }));
  ok(await ben.client.rpc('vote_world_proposal', { p_id: pr, p_on: true }));
  assert.equal(ok(await ben.client.from('world_votes').select('*').eq('proposal_id', pr)).length, 2, 'the author votes for it, one vote each');
  assert.equal(ok(await cleo.client.from('world_proposals').select('*').eq('world_id', w.id)).length, 0);
  assert.equal(ok(await cleo.client.from('world_votes').select('*').eq('world_id', w.id)).length, 0);
  assert.ok((await cleo.client.rpc('vote_world_proposal', { p_id: pr, p_on: true })).error);
  assert.ok((await cleo.client.rpc('add_world_proposal', { p_world: w.id, p_body: 'x' })).error);
  assert.ok((await ada.client.rpc('add_world_proposal', { p_world: w.id, p_body: '   ' })).error);
  assert.ok((await ben.client.from('world_votes').insert({ proposal_id: pr, user_id: ada.id, world_id: w.id })).error, 'no direct votes');
  ok(await ben.client.rpc('choose_world_proposal', { p_id: pr, p_on: true }));
  assert.ok(ok(await ada.client.from('world_proposals').select('chosen_at').eq('id', pr).single()).chosen_at);
  assert.ok((await cleo.client.rpc('choose_world_proposal', { p_id: pr, p_on: false })).error);
  assert.ok((await ben.client.rpc('delete_world_proposal', { p_id: pr })).error, 'only the author or the owner removes it');
  ok(await ben.client.rpc('vote_world_proposal', { p_id: pr, p_on: false }));
  ok(await ada.client.rpc('delete_world_proposal', { p_id: pr }));
  // Dates to remember: members add and see them, strangers neither; only the author or the owner removes one.
  const d1 = ok(await ben.client.rpc('add_world_date', { p_world: w.id, p_title: 'Concerto', p_day: '2027-06-01', p_at_time: '21:00' }));
  assert.equal(ok(await ada.client.from('world_dates').select('*').eq('world_id', w.id)).length, 1);
  assert.equal(ok(await cleo.client.from('world_dates').select('*').eq('world_id', w.id)).length, 0);
  assert.ok((await cleo.client.rpc('add_world_date', { p_world: w.id, p_title: 'x', p_day: '2027-06-01' })).error);
  assert.ok((await ada.client.rpc('add_world_date', { p_world: w.id, p_title: '  ', p_day: '2027-06-01' })).error, 'a title is needed');
  assert.ok((await ada.client.rpc('add_world_date', { p_world: w.id, p_title: 'x', p_day: '2040-01-01' })).error, 'too far');
  assert.ok((await ada.client.from('world_dates').insert({ world_id: w.id, created_by: ada.id, title: 'x', day: '2027-06-02' })).error, 'no direct writes');
  assert.ok((await cleo.client.rpc('delete_world_date', { p_id: d1 })).error);
  const d2 = ok(await ada.client.rpc('add_world_date', { p_world: w.id, p_title: 'Prenotazione', p_day: '2027-06-02' }));
  assert.ok((await ben.client.rpc('delete_world_date', { p_id: d2 })).error, "only the author or the owner");
  ok(await ada.client.rpc('delete_world_date', { p_id: d2 }));
  ok(await ada.client.rpc('delete_world_date', { p_id: d1 }));
  assert.equal(ok(await ben.client.from('world_dates').select('*').eq('world_id', w.id)).length, 0);

  // Expenses: paid by a member only; strangers cannot add or delete.
  const e1 = ok(await ada.client.rpc('add_world_expense', { p_world: w.id, p_title: 'Volo', p_amount_cents: 30000, p_paid_by: null }));
  ok(await ada.client.rpc('add_world_expense', { p_world: w.id, p_title: 'Hotel', p_amount_cents: 10000, p_paid_by: ben.id }));
  assert.ok((await ada.client.rpc('add_world_expense', { p_world: w.id, p_title: 'x', p_amount_cents: 100, p_paid_by: cleo.id })).error, 'the payer must be in the space');
  assert.ok((await ada.client.rpc('add_world_expense', { p_world: w.id, p_title: 'x', p_amount_cents: 0, p_paid_by: null })).error, 'no zero amounts');
  assert.ok((await cleo.client.rpc('add_world_expense', { p_world: w.id, p_title: 'x', p_amount_cents: 100, p_paid_by: null })).error);
  assert.ok((await cleo.client.rpc('delete_world_expense', { p_id: e1 })).error);
  assert.equal(ok(await ben.client.from('world_expenses').select('*').eq('world_id', w.id)).length, 2);
  assert.equal(ok(await cleo.client.from('world_expenses').select('*').eq('world_id', w.id)).length, 0);
  ok(await ada.client.rpc('delete_world_expense', { p_id: e1 }));
  assert.equal(ok(await ben.client.from('world_expenses').select('*').eq('world_id', w.id)).length, 1);

  // Availability: your own days only.
  ok(await ada.client.rpc('set_world_availability', { p_world: w.id, p_days: ['2027-05-10', '2027-05-11'], p_state: 'yes' }));
  ok(await ben.client.rpc('set_world_availability', { p_world: w.id, p_days: ['2027-05-10'], p_state: 'maybe' }));
  const av = ok(await ben.client.from('world_availability').select('*').eq('world_id', w.id));
  assert.equal(av.length, 3);
  ok(await ada.client.rpc('set_world_availability', { p_world: w.id, p_days: ['2027-05-11'], p_state: null }));
  assert.equal(ok(await ada.client.from('world_availability').select('*').eq('world_id', w.id)).length, 2, 'cleared');
  assert.ok((await ada.client.rpc('set_world_availability', { p_world: w.id, p_days: ['2027-05-10'], p_state: 'forse' })).error, 'bad state');
  assert.ok((await ada.client.rpc('set_world_availability', { p_world: w.id, p_days: ['2040-01-01'], p_state: 'yes' })).error, 'too far');
  assert.ok((await cleo.client.rpc('set_world_availability', { p_world: w.id, p_days: ['2027-05-10'], p_state: 'yes' })).error);
  assert.ok((await ada.client.from('world_availability').insert({ world_id: w.id, user_id: ben.id, day: '2027-05-12', state: 'no' })).error, 'no writing for others');

  // Leaving the space: nothing more to read.
  ok(await admin.from('world_members').delete().eq('world_id', w.id).eq('user_id', ben.id));
  assert.equal(ok(await ben.client.from('world_messages').select('*').eq('world_id', w.id)).length, 0);
  assert.equal(ok(await ben.client.from('world_plans').select('*').eq('world_id', w.id)).length, 0);
  ok(await ada.client.from('worlds').delete().eq('id', w.id));
});

// Notifications with the app closed, from the message saved in the database to what the phone can read; and reminders.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createECDH, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import ece from 'http_ece';
import { deliver, handlePush, knownEndpoint } from '../push.mjs';
import { pushState, readGo } from '../src/lib/push.js';

const URL_ = process.env.SUPABASE_URL; const ANON = process.env.SUPABASE_ANON_KEY; const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const opts = { auth: { persistSession: false, autoRefreshToken: false } }; const admin = createClient(URL_, SERVICE, opts); const run = Date.now().toString(36); const U = {};
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; }; const fails = async (p, why) => assert.ok((await p).error, why);
const sql = q => execFileSync('docker', ['exec', '-i', 'supabase_db_morethere', 'psql', '-U', 'postgres', '-tA', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim();
const phone = () => { const e = createECDH('prime256v1'); e.generateKeys(); const auth = randomBytes(16); return { e, auth, endpoint: `https://fcm.googleapis.com/fcm/send/${randomBytes(12).toString('hex')}`, keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } }; };
const open = (ph, body) => JSON.parse(ece.decrypt(body, { version: 'aes128gcm', privateKey: ph.e, authSecret: ph.auth }).toString());
const secret = randomBytes(24).toString('hex'); const v = webpush.generateVAPIDKeys(); Object.assign(process.env, { PUSH_SECRET: secret, VAPID_PUBLIC: v.publicKey, VAPID_PRIVATE: v.privateKey });
let relay, server; const got = []; let status = 201;
const wait = async (n, ms = 9000) => { const t = Date.now(); while (got.length < n && Date.now() - t < ms) await new Promise(r => setTimeout(r, 60)); await new Promise(r => setTimeout(r, 250)); return got.splice(0); };
const save = (u, ph, mute = []) => u.client.rpc('save_push', { p_endpoint: ph.endpoint, p_p256dh: ph.keys.p256dh, p_auth: ph.keys.auth, p_mute: mute });

before(async () => {
  relay = createServer(async (req, res) => { const b = []; for await (const c of req) b.push(c); got.push({ headers: req.headers, body: Buffer.concat(b) }); res.writeHead(status); res.end(); }).listen(0, '127.0.0.1'); await new Promise(r => relay.on('listening', r)); process.env.PUSH_RELAY = `http://127.0.0.1:${relay.address().port}/`;
  process.env.VITE_SUPABASE_URL = URL_; process.env.VITE_SUPABASE_ANON_KEY = ANON; server = createServer((req, res) => handlePush(req, res)).listen(0, '0.0.0.0'); await new Promise(r => server.on('listening', r));
  const gw = execFileSync('docker', ['network', 'inspect', 'supabase_network_morethere', '-f', '{{(index .IPAM.Config 0).Gateway}}'], { encoding: 'utf8' }).trim();
  sql(`delete from vault.secrets where name in ('push_url','push_secret')`); sql(`select vault.create_secret('http://${gw}:${server.address().port}/api/push','push_url')`); sql(`select vault.create_secret('${secret}','push_secret')`);
  for (const n of ['ada', 'ben', 'cleo']) { const email = `${n}.n${run}@test.morethere.local`; const password = `pw-${run}-Secret!`; const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: `${n[0].toUpperCase()}${n.slice(1)} Rossi` } }); if (error) throw error; const client = createClient(URL_, ANON, opts); ok(await client.auth.signInWithPassword({ email, password })); U[n] = { id: data.user.id, client }; }
});
after(async () => { sql(`delete from vault.secrets where name in ('push_url','push_secret')`); for (const u of Object.values(U)) await admin.auth.admin.deleteUser(u.id); relay.close(); server.close(); relay.closeAllConnections(); server.closeAllConnections(); });

test('the server calls only real push services, and only our database can ask it to', async () => {
  for (const u of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/Q', 'https://updates.push.services.mozilla.com/wpush/v2/x']) assert.ok(knownEndpoint(u), u);
  for (const u of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.it/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com@evil.it/x', 'https://fcm.googleapis.com:8443/x', 'https://evilpush.apple.com.it/', 'https://notpush.apple.com/x', 'file:///etc', '', null]) assert.ok(!knownEndpoint(u), String(u));
  const at = `http://127.0.0.1:${server.address().port}/api/push`; assert.equal((await fetch(at, { method: 'POST', body: '{}' })).status, 401); assert.equal((await fetch(at, { method: 'POST', headers: { Authorization: 'Bearer wrong' }, body: '{}' })).status, 401); assert.equal((await (await fetch(at)).json()).key, v.publicKey);
  const r = await deliver({ to: [{ endpoint: 'https://evil.it/x', ...phone().keys }], title: 'x' }); assert.deepEqual(r, { sent: 0, gone: [], failed: 0 }); assert.equal(got.length, 0);
});
test('a phone belongs to who is signed in on it; an address that is not a push service is refused', async () => {
  const { ada, ben } = U; const ph = phone(); await fails(createClient(URL_, ANON, opts).rpc('save_push', { p_endpoint: ph.endpoint, p_p256dh: ph.keys.p256dh, p_auth: ph.keys.auth }), 'signed out');
  await fails(save(ada, { ...ph, endpoint: 'https://127.0.0.1/x' }), 'not a push service'); await fails(save(ada, { ...ph, endpoint: 'https://fcm.googleapis.com@evil.it/x' }), 'disguised'); await fails(save(ada, ph, ['all']), 'unknown kind');
  ok(await save(ada, ph)); assert.deepEqual(ok(await ben.client.from('push_subscriptions').select('*')), []); ok(await ben.client.rpc('drop_push', { p_endpoint: ph.endpoint })); assert.equal(ok(await ada.client.from('push_subscriptions').select('endpoint')).length, 1, 'nobody else can turn it off');
  ok(await save(ben, ph)); assert.equal(ok(await ada.client.from('push_subscriptions').select('endpoint')).length, 0, 'the same phone, another person: only theirs'); ok(await ben.client.rpc('drop_push', { p_endpoint: ph.endpoint }));
  await fails(ada.client.from('push_subscriptions').insert({ endpoint: ph.endpoint, user_id: ada.id, p256dh: ph.keys.p256dh, auth: ph.keys.auth }), 'only through the function'); await fails(ada.client.rpc('push_gone', { p_secret: 'x', p_endpoints: [ph.endpoint] }), 'not our server');
});
test('from the message to the locked phone: who and what, never the words', async () => {
  const { ada, ben, cleo } = U; const ph = phone(); ok(await save(ada, ph)); const read = l => l.map(x => open(ph, x.body));
  const c = ok(await admin.from('connections').insert({ requester_id: ben.id, addressee_id: ada.id, status: 'pending' }).select().single()); let n = read(await wait(1)); assert.deepEqual(n, [{ title: 'Ben', body: 'Ti chiede l’amicizia', go: 'notifiche', tag: `friend:${ben.id}` }]);
  ok(await ada.client.rpc('respond_connection', { p_connection: c.id, p_accept: true })); await wait(0, 0);
  ok(await ben.client.rpc('send_direct_message', { p_to: ada.id, p_body: 'il codice è 4471' })); const raw = await wait(1); n = read(raw); assert.deepEqual(n, [{ title: 'Ben', body: 'Ti ha scritto', go: `chat:${ben.id}`, tag: `chat:${ben.id}` }]); assert.equal(raw[0].headers['content-encoding'], 'aes128gcm'); assert.match(raw[0].headers.authorization, /^vapid t=/); assert.ok(!JSON.stringify(n).includes('4471'));
  for (const k of [1, 2, 3]) ok(await admin.from('thoughts').insert({ sender_id: ben.id, recipient_id: ada.id, item_title: `Posto ${k}` })); n = read(await wait(3)); assert.deepEqual(n.map(x => x.body).sort(), ['Ti ha mandato 2 scoperte', 'Ti ha mandato 3 scoperte', 'Ti ha mandato una scoperta']); assert.equal(new Set(n.map(x => x.tag)).size, 1, 'one place on the screen: the last replaces the others');
  ok(await ben.client.rpc('set_whereabouts', { p_place: 'Lisbona, Portogallo', p_mode: 'going', p_starts_on: null, p_from: null })); n = read(await wait(1)); assert.deepEqual([n[0].title, n[0].go], ['Ben va a Lisbona', 'mappa:Lisbona']); ok(await ben.client.rpc('set_whereabouts', { p_place: 'Lisbona, Portogallo', p_mode: 'going', p_starts_on: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), p_from: null })); assert.equal((await wait(1, 1200)).length, 0, 'only the day changed: not news');
  const w = ok(await ben.client.from('worlds').insert({ name: 'Lisbona 2027' }).select().single()); ok(await admin.from('world_members').insert({ world_id: w.id, user_id: ada.id, status: 'invited', invited_by: ben.id }).select()); assert.deepEqual(read(await wait(1)).map(x => `${x.title}: ${x.body}`), ['Ben: Ti invita in «Lisbona 2027»']);
  ok(await admin.from('world_members').update({ status: 'active' }).eq('world_id', w.id).eq('user_id', ada.id).select()); ok(await ben.client.rpc('send_world_message', { p_world: w.id, p_body: 'ci vediamo alle 8' })); n = read(await wait(1)); assert.deepEqual(n.map(x => `${x.title}: ${x.body}`), ['Lisbona 2027: Ben ha scritto']); assert.equal(n[0].go, `spazio:${w.id}`);
  // Yours never ring on your own phone; someone who is not a friend does not learn where you go.
  const ph2 = phone(); ok(await save(ben, ph2)); ok(await save(cleo, phone())); ok(await ben.client.rpc('send_world_message', { p_world: w.id, p_body: 'a dopo' })); assert.equal((await wait(1)).length, 1); ok(await ben.client.rpc('set_whereabouts', { p_place: 'Roma', p_mode: 'here', p_starts_on: null, p_from: null })); assert.equal((await wait(1)).length, 1);
});
test('silenced kinds stay silent; a phone that is gone is forgotten; a server that is down never stops a message', async () => {
  const { ada, ben } = U; await ada.client.from('push_subscriptions').select('endpoint').then(async r => { for (const s of ok(r)) ok(await ada.client.rpc('drop_push', { p_endpoint: s.endpoint })); }); const ph = phone(); ok(await save(ada, ph, ['chat'])); const write = () => ben.client.rpc('send_direct_message', { p_to: ada.id, p_body: 'ehi' });
  ok(await write()); assert.equal((await wait(1, 1200)).length, 0); ok(await save(ada, ph, [])); status = 410; ok(await write()); assert.equal((await wait(1)).length, 1); status = 201; for (let k = 0; k < 30 && ok(await ada.client.from('push_subscriptions').select('endpoint')).length; k++) await new Promise(r => setTimeout(r, 100)); assert.equal(ok(await ada.client.from('push_subscriptions').select('endpoint')).length, 0);
  ok(await save(ada, phone())); sql(`select vault.update_secret(id, null, 'push_url_off') from vault.secrets where name = 'push_url'`); ok(await write()); sql(`select vault.update_secret(id, null, 'push_url') from vault.secrets where name = 'push_url_off'`); assert.equal((await wait(1, 800)).length, 0);
});
test('«Ricordamelo»: yours only, in the future, said once, never seen by a friend', async () => {
  const { ada, ben } = U; const ph = phone(); ok(await save(ada, ph)); for (const s of ok(await ada.client.from('push_subscriptions').select('endpoint'))) if (s.endpoint !== ph.endpoint) ok(await ada.client.rpc('drop_push', { p_endpoint: s.endpoint }));
  const it = ok(await admin.from('items').insert({ owner_id: ada.id, title: 'Mostra di Morandi', category: 'Luoghi' }).select().single()); const set = (u, at) => u.client.rpc('set_reminder', { p_item: it.id, p_at: at });
  await fails(set(ben, new Date(Date.now() + 1e6).toISOString()), 'not yours'); await fails(set(ada, new Date(Date.now() - 1e6).toISOString()), 'in the past'); await fails(set(ada, new Date(Date.now() + 4 * 366 * 864e5).toISOString()), 'too far');
  ok(await set(ada, new Date(Date.now() + 1e6).toISOString())); sql('select private.send_reminders()'); assert.equal((await wait(1, 700)).length, 0, 'not yet'); sql(`update public.reminders set remind_at = now() - interval '1 minute' where item_id = '${it.id}'`); sql('select private.send_reminders()'); sql('select private.send_reminders()');
  assert.deepEqual((await wait(1)).map(x => open(ph, x.body)), [{ title: 'Te lo ricordo', body: 'Mostra di Morandi', go: `scoperta:${it.id}`, tag: `remind:${it.id}` }]); assert.ok(ok(await ada.client.from('reminders').select('sent_at'))[0].sent_at); assert.deepEqual(ok(await ben.client.from('reminders').select('*')), []);
  ok(await ada.client.from('items').delete().eq('id', it.id).select()); assert.deepEqual(ok(await ada.client.from('reminders').select('*')), []); assert.match(sql(`select schedule from cron.job where jobname = 'morethere-reminders'`), /^\*\/5/);
});
test('what the phone can do, and where a notification leads', () => {
  const st = o => pushState({ permission: 'default', can: true, isIos: false, home: false, native: false, ...o }); assert.equal(st({}), 'off'); assert.equal(st({ permission: 'denied' }), 'denied'); assert.equal(st({ permission: 'granted', sub: {} }), 'on'); assert.equal(st({ permission: 'granted' }), 'off'); assert.equal(st({ can: false, isIos: true }), 'home'); assert.equal(st({ can: false, isIos: true, home: true }), 'no'); assert.equal(st({ can: false }), 'no'); assert.equal(st({ native: true }), 'no');
  const id = '11111111-2222-3333-4444-555555555555'; assert.deepEqual(readGo(`chat:${id}`), { to: 'chat', id }); assert.deepEqual(readGo('mappa:Lisbona'), { to: 'mappa', city: 'Lisbona' }); assert.deepEqual(readGo('notifiche'), { to: 'notifiche' }); for (const x of ['', null, 'chat:1', 'https://evil.it', 'javascript:alert(1)']) assert.equal(readGo(x), null);
});

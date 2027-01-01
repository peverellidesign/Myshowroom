// The collector: bringing in what you kept elsewhere, and «Ricordamelo» dates. Nothing leaves the phone here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readSaved, readCsv, bringPlan, linksIn, unzip, readFiles, isMap } from '../src/lib/bring.js';
import { remindChoices, remindWhen, remindOn, fieldValue } from '../src/lib/remind.js';

test('Instagram: saved posts and collections from the official file, accents mended', () => {
  const posts = { saved_saved_media: [{ title: 'trattoria_da_gino', string_map_data: { 'Saved on': { href: 'https://www.instagram.com/p/AAA/', timestamp: 1700000000 } } }, { title: 'caff\u00c3\u00a8_lugano', string_map_data: { 'Salvato il': { href: 'https://www.instagram.com/reel/BBB/', timestamp: 1700000100 } } }] };
  const l = readSaved('your_instagram_activity/saved/saved_posts.json', JSON.stringify(posts)); assert.equal(l.length, 2); assert.equal(l[0].by, 'trattoria_da_gino'); assert.equal(l[1].by, 'caffè_lugano'); assert.equal(l[0].at, 1700000000000);
  const cols = { saved_saved_collections: [{ title: 'Collection', string_map_data: { Name: { value: 'Lisbona' }, 'Creation Time': { timestamp: 1700000000 } } }, { string_map_data: { Name: { href: 'https://www.instagram.com/p/CCC/', value: 'ada' }, 'Added Time': { timestamp: 1700000000 } } }, { title: 'Collection', string_map_data: { Name: { value: 'Cucina' } } }, { string_map_data: { Name: { href: 'https://www.instagram.com/p/DDD/', value: 'ben' } } }] };
  assert.deepEqual(readSaved('saved_collections.json', JSON.stringify(cols)).map(x => [x.folder, x.by]), [['Lisbona', 'ada'], ['Cucina', 'ben']]);
});
test('TikTok: favourites only, never what was watched or liked', () => {
  const d = { Activity: { 'Favorite Videos': { FavoriteVideoList: [{ Date: '2025-01-10 10:00:00', Link: 'https://www.tiktokv.com/share/video/1/' }] }, 'Like List': { ItemFavoriteList: [{ date: '2025-01-10', link: 'https://www.tiktokv.com/share/video/2/' }] }, 'Video Browsing History': { VideoList: [{ Date: '2025-01-10', Link: 'https://www.tiktokv.com/share/video/3/' }] }, 'Favorite Sounds': { FavoriteSoundList: [{ Date: '2025-01-10', Link: 'https://www.tiktok.com/music/4' }] } } };
  assert.deepEqual(readSaved('user_data_tiktok.json', JSON.stringify(d)).map(x => x.url), ['https://www.tiktokv.com/share/video/1/']);
});
test('browser bookmarks, Pocket and Google Maps lists', () => {
  const html = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p><DT><H3>Barra dei preferiti</H3><DL><p><DT><A HREF="https://ricette.it/a?x=1&amp;y=2" ADD_DATE="1700000000">Risotto &amp; zucca</A><DT><H3>Casa</H3><DL><p><DT><A HREF="https://mobili.it/b">Lampada</A></DL><p><DT><A HREF="javascript:alert(1)">No</A></DL><p></DL>';
  const l = readSaved('bookmarks.html', html); assert.deepEqual(l.map(x => [x.title, x.folder, x.url]), [['Risotto & zucca', '', 'https://ricette.it/a?x=1&y=2'], ['Lampada', 'Casa', 'https://mobili.it/b']]); assert.equal(l[0].at, 1700000000000);
  assert.deepEqual(readSaved('pocket/part_000000.csv', 'title,url,time_added,tags,status\n"Uno, due",https://a.it/1,1700000000,,unread\nhttps://a.it/2,https://a.it/2,1700000001,,archive\n').map(x => [x.title, x.url]), [['Uno, due', 'https://a.it/1'], ['', 'https://a.it/2']]);
  const maps = readSaved('Takeout/Salvati/Da provare.csv', '\ufeffTitle,Note,URL,Comment\nTrattoria Gino,"buona ""davvero""",https://www.google.com/maps/place/Trattoria+Gino/data=!4m2,\n'); assert.deepEqual([maps[0].title, maps[0].note, maps[0].folder], ['Trattoria Gino', 'buona "davvero"', 'Da provare']); assert.ok(isMap(maps[0].url));
  const geo = readSaved('Saved Places.json', JSON.stringify({ type: 'FeatureCollection', features: [{ geometry: {}, properties: { date: '2024-05-01T10:00:00Z', google_maps_url: 'http://maps.google.com/?cid=1', location: { name: 'Museo', address: 'Via Roma 1, Como' } } }] })); assert.deepEqual([geo[0].title, geo[0].note], ['Museo', 'Via Roma 1, Como']);
  assert.deepEqual(readCsv('a;b\n1;"x;y"'), [['a', 'b'], ['1', 'x;y']]);
});
test('what to bring in: no doubles, nothing already yours, by collection', () => {
  const e = (url, folder = '') => ({ url, folder, title: '', note: '' });
  const p = bringPlan([e('https://www.instagram.com/p/A/?igsh=1'), e('https://instagram.com/p/A/'), e('https://x.it/1', 'Casa'), e('https://x.it/2', 'casa'), e('https://x.it/mio'), e('https://maps.google.com/?cid=2')], u => u.includes('mio'));
  assert.equal(p.already, 1); assert.deepEqual(p.folders.map(f => [f.name, f.list.length]), [['Casa', 2], ['Da Google Maps', 1], ['Da Instagram', 1]]); assert.equal(p.total, 4); assert.equal(bringPlan(Array.from({ length: 30 }, (_, k) => e(`https://x.it/${k}`)), undefined, 10).total, 10);
});
test('many links in one paste, each once; words around them ignored', () => {
  assert.deepEqual(linksIn('guarda https://a.it/1, poi (https://b.it/2) e https://a.it/1. fine'), ['https://a.it/1', 'https://b.it/2']); assert.deepEqual(linksIn('ciao'), []); assert.deepEqual(readSaved('note.txt', 'x https://a.it/1 y').length, 1);
  for (const bad of ['{', '<html>', '', '[]', '{"a":1}', 'null']) assert.deepEqual(readSaved('saved.json', bad), []);
});
test('the .zip as it is: only the right files are opened', async () => {
  const files = [['media/posts/x.jpg', 'x'.repeat(5000)], ['your_instagram_activity/saved/saved_posts.json', JSON.stringify({ saved_saved_media: [{ title: 'ada', string_map_data: { 'Saved on': { href: 'https://www.instagram.com/p/ZIP/', timestamp: 1700000000 } } }] })], ['your_instagram_activity/messages/inbox/a/message_1.json', JSON.stringify({ messages: [{ share: { link: 'https://segreto.it/x' } }] })]];
  const parts = []; const dir = []; let off = 0;
  for (const [name, text] of files) { const n = Buffer.from(name); const raw = Buffer.from(text); const z = deflateRawSync(raw); const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26); parts.push(h, n, z); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42); dir.push(c, n); off += 30 + n.length + z.length; }
  const cd = Buffer.concat(dir); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16); const zip = new File([Buffer.concat([...parts, cd, end])], 'instagram.zip', { type: 'application/zip' });
  assert.deepEqual((await unzip(zip)).map(f => f.name), ['your_instagram_activity/saved/saved_posts.json']); assert.deepEqual((await readFiles([zip])).map(x => x.url), ['https://www.instagram.com/p/ZIP/']); await assert.rejects(unzip(new Blob(['not a zip at all, just some words'])));
});
test('«Ricordamelo»: sensible moments, on any day and hour', () => {
  for (let h = 0; h < 24 * 400; h += 7) { const now = new Date(2027, 0, 1, h, 20); const l = remindChoices(now); assert.ok(l.length >= 3, String(now)); for (const [, , d] of l) assert.ok(d - now > 36e5 && d - now < 34 * 864e5, `${now} ${d}`); assert.equal(new Set(l.map(x => x[2].toDateString())).size, l.length); assert.equal(l.find(x => x[0] === 'weekend')?.[2].getDay() ?? 6, 6); }
  const now = new Date(2027, 0, 31, 12); assert.equal(remindChoices(now).find(x => x[0] === 'month')[2].getDate(), 28); assert.equal(remindWhen(new Date(2027, 0, 31, 19), now), 'oggi alle 19:00'); assert.equal(remindWhen(new Date(2027, 1, 1, 9), now), 'domani alle 09:00'); assert.match(remindWhen(new Date(2028, 2, 12, 10), now), /^12 marzo 2028 alle 10:00$/); assert.equal(remindOn(new Date(2027, 2, 8, 10), now), 'l’8 marzo alle 10:00'); assert.equal(remindOn(new Date(2027, 2, 12, 10), now), 'il 12 marzo alle 10:00'); assert.equal(remindOn(new Date(2027, 1, 1, 9), now), 'domani alle 09:00'); assert.equal(fieldValue(new Date(2027, 1, 3, 4, 5)), '2027-02-03T04:05');
});

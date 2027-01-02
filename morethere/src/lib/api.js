// Supabase-backed data layer. Every call runs as the signed-in user; the
// database decides what that user may read or change (see supabase/migrations).

import { withoutMetadata } from './cleanVideo.js';
import { NO_WORDS } from './chatMemory.js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { supabase } from './supabase.js';
import { siteUrl } from './server.js';
import { withFilter } from './moderation.js';
// Map candidates per city, kept for an hour on the phone: switching between your taste and a friend's needs no new request.
const poolCache = new Map(); const poolInflight = new Map();

const ERRORS = {
  profile_not_found: 'Nessuna persona con questo nome utente.',
  cannot_connect_to_self: 'Questo è il tuo nome utente.',
  connection_not_found: 'Richiesta non trovata.',
  rate_limited: 'Troppe richieste. Riprova più tardi.',
  invitation_invalid: 'Questo invito non è valido, è scaduto o è già stato usato.',
  link_invalid: 'Questo link non è più attivo. Chiedine uno nuovo.',
  cannot_accept_own_invitation: 'Non puoi accettare un tuo invito.',
  video_too_big: 'Il video è troppo lungo: al massimo 50 MB.',
  not_connected: 'Potete condividere solo tra persone connesse.',
  item_not_found: 'Elemento non disponibile.',
  save_not_permitted: 'Questa persona non ha consentito di salvare copie.',
  collection_not_found: 'Raccolta non trovata.',
  world_not_found: 'Spazio non disponibile.',
  invite_not_found: 'Invito non trovato.',
  thought_not_found: 'Pensiero non trovato.',
  not_authenticated: 'Accedi per continuare.',
  geo_denied: 'Per usare la posizione, consentila a morethere nelle Impostazioni del telefono.',
  objectionable: 'Queste parole non sono ammesse su morethere. Riscrivi il testo e riprova.',
  geo_unavailable: 'Non riesco a capire dove sei. Scrivilo tu.',
  photos_unavailable: 'Le foto non sono ancora attive su questo server.',
  image_unreadable: 'Questa immagine non si può leggere. Prova con una foto JPEG o PNG.',
  'exceeded the maximum allowed size': 'La foto è troppo grande (massimo 5 MB).',
};

// iPhone app: the system's own location request, once, instead of the browser's second question.
async function nativePosition(exact = false) {
  const Geolocation = registerPlugin('Geolocation');
  const perm = await Geolocation.requestPermissions({ permissions: [exact ? 'location' : 'coarseLocation'] }).catch(() => null);
  if (perm && perm.location === 'denied' && perm.coarseLocation !== 'granted') throw new Error('geo_denied');
  return Geolocation.getCurrentPosition(exact ? { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 } : { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 })
    .catch(e => { throw new Error(/denied|permission|OS-PLUG-GLOC-0003/i.test(`${e?.code} ${e?.message}`) ? 'geo_denied' : 'geo_unavailable'); });
}

export function friendlyError(error) {
  const msg = error?.message || String(error || '');
  const key = Object.keys(ERRORS).find(k => msg.includes(k));
  if (key) return ERRORS[key];
  if (/duplicate key.*collections_owner_name/.test(msg)) return 'Hai già una raccolta con questo nome.';
  if (/duplicate key.*profiles_handle/.test(msg)) return 'Questo nome utente è già in uso.';
  if (/profiles_handle_format/.test(msg)) return 'Nome utente: 3–30 caratteri, lettere minuscole, numeri, punto o trattino basso.';
  if (msg === 'file_type') return 'Si possono allegare solo file PDF, DWG o PNG.';
  if (msg === 'file_too_big' || /exceeded the maximum allowed size|Payload too large/i.test(msg)) return 'Il file è troppo grande: al massimo 50 MB.';
  if (/Failed to fetch|Load failed|NetworkError|network connection was lost|appears to be offline/i.test(msg)) return 'Connessione assente. Riprova.';
  return 'Qualcosa non ha funzionato. Riprova.';
}

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

// ---- photos ----------------------------------------------------------------
// Resized on the device before upload (max 1600px, JPEG), stored privately.
export async function resizeImage(file, max = 1600, quality = 0.82, square = false) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bitmap) throw new Error('image_unreadable');
  const canvas = document.createElement('canvas');
  if (square) {
    // Centre crop, for profile photos.
    const side = Math.min(bitmap.width, bitmap.height);
    canvas.width = canvas.height = Math.min(max, side);
    canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  } else {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  }
  bitmap.close?.();
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('image_unreadable'))), 'image/jpeg', quality));
}

// When was this photo taken? Reads DateTimeOriginal from the JPEG's EXIF
// (resizing drops EXIF, so this runs on the original file). Falls back to the
// file's date. Returns 'YYYY-MM-DD' or null.
export async function photoTakenDate(file) {
  const iso = (y, m, d) => (y > 1800 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null);
  try {
    const buf = await file.slice(0, 256 * 1024).arrayBuffer();
    const v = new DataView(buf);
    if (v.getUint16(0) === 0xffd8) {
      let off = 2;
      while (off + 4 < v.byteLength) {
        const marker = v.getUint16(off); const len = v.getUint16(off + 2);
        if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) { // "Exif"
          const t = off + 10; const le = v.getUint16(t) === 0x4949;
          const u16 = o => v.getUint16(t + o, le); const u32 = o => v.getUint32(t + o, le);
          const readAscii = (o, n) => { let out = ''; for (let k = 0; k < n; k++) { const c = v.getUint8(t + o + k); if (!c) break; out += String.fromCharCode(c); } return out; };
          const scan = (ifd, wanted) => {
            const n = u16(ifd); const found = {};
            for (let k = 0; k < n; k++) {
              const e = ifd + 2 + k * 12; const tag = u16(e);
              if (wanted.includes(tag)) found[tag] = tag === 0x8769 ? u32(e + 8) : readAscii(u32(e + 8), 19);
            }
            return found;
          };
          const ifd0 = scan(u32(4), [0x8769, 0x0132]);
          const exif = ifd0[0x8769] ? scan(ifd0[0x8769], [0x9003, 0x9004]) : {};
          const raw = exif[0x9003] || exif[0x9004] || ifd0[0x0132];
          const m = raw?.match(/^(\d{4}):(\d{2}):(\d{2})/);
          if (m) { const r = iso(+m[1], +m[2], +m[3]); if (r) return r; }
          break;
        }
        if ((marker & 0xff00) !== 0xff00) break;
        off += 2 + len;
      }
    }
  } catch { /* not a JPEG with EXIF */ }
  if (file.lastModified) { const d = new Date(file.lastModified); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  return null;
}

const signed = new Map(); // path -> { url, exp }

const toItem = (row, collectionsById) => ({
  id: row.id,
  owner_id: row.owner_id,
  title: row.title,
  url: row.url || '',
  note: row.note || '',
  category: row.category,
  collection_id: row.collection_id,
  collection: row.collection_id ? collectionsById[row.collection_id]?.name || '' : '',
  image_path: row.image_path || null,
  memory_date: row.memory_date || null,
  wish: !!row.wish,
  done_at: row.done_at || null,
  done_note: row.done_note || '',
  spot: row.spot_lat != null && row.spot_lng != null ? { lat: row.spot_lat, lng: row.spot_lng, address: row.spot_address || '' } : null,
  town: row.spot_town || '',
  created: Date.parse(row.created_at),
  position: row.position ?? -Date.parse(row.created_at),
});

const BASE_COLS = 'id, owner_id, collection_id, title, url, note, category, created_at';
// Photo columns arrive with the second migration; until a database has it,
// the app keeps working without photos.
// The same applies to memory_date (third migration).
let photosSupported = true;
let datesSupported = true;
let orderSupported = true; // items.position arrives with the eighth migration
let wishSupported = true; // "Lo vorrei in regalo" arrives with the gift-ideas migration
let doneSupported = true; // «Provata» arrives with the items_done migration
let saidSupported = true; // its few words arrive with items_done_note
let spotSupported = true; // where a place is arrives with items_spot
let townSupported = true; // and the town it is in with items_town
const itemCols = () => BASE_COLS + (photosSupported ? ', image_path' : '') + (datesSupported ? ', memory_date' : '') + (orderSupported ? ', position' : '') + (wishSupported ? ', wish' : '') + (doneSupported ? ', done_at' : '') + (saidSupported ? ', done_note' : '') + (spotSupported ? ', spot_lat, spot_lng, spot_address' : '') + (townSupported ? ', spot_town' : '');
const missingColumn = (error, col) => error && error.code === '42703' && (error.message || '').includes(col);
async function selectItems(build) {
  let res = await build(itemCols());
  for (let k = 0; k < 8 && res.error?.code === '42703'; k++) {
    if (missingColumn(res.error, 'image_path')) photosSupported = false;
    else if (missingColumn(res.error, 'memory_date')) datesSupported = false;
    else if (missingColumn(res.error, 'position')) orderSupported = false;
    else if (missingColumn(res.error, 'wish')) wishSupported = false;
    else if (missingColumn(res.error, 'spot_town')) townSupported = false;
    else if (missingColumn(res.error, 'spot_')) spotSupported = false;
    else if (missingColumn(res.error, 'done_note')) saidSupported = false;
    else if (missingColumn(res.error, 'done_at')) doneSupported = false;
    else break;
    res = await build(itemCols());
  }
  return res;
}

let avatarsSupported = true; // profile photo column arrives with the fourth migration
let giftsSupported = true; // birthday and share_wishes arrive with the gift migrations
async function profilesById(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  let res = giftsSupported ? await supabase.from('profiles').select('id, handle, display_name, subtitle, avatar_path, birthday, share_wishes').in('id', unique) : { error: { code: '42703' } };
  if (res.error?.code === '42703' && giftsSupported) { giftsSupported = false; res = await supabase.from('profiles').select(avatarsSupported ? 'id, handle, display_name, subtitle, avatar_path' : 'id, handle, display_name, subtitle').in('id', unique); }
  if (res.error?.code === '42703' && avatarsSupported) {
    avatarsSupported = false;
    res = await supabase.from('profiles').select('id, handle, display_name, subtitle').in('id', unique);
  }
  const rows = must(res);
  return Object.fromEntries(rows.map(p => [p.id, p]));
}

export function createRemoteApi(user) { return withFilter(remoteApi(user)); }
function remoteApi(user) {
  const me = user.id;
  // The server hands out at most 1000 rows at a time: take the newest pages, give them back oldest first.
  const latest = async (query, pages) => {
    const rows = [];
    for (let k = 0; k < pages; k++) {
      const { data, error } = await query().order('created_at', { ascending: false }).order('id').range(k * 1000, k * 1000 + 999);
      if (error) return { data: rows.reverse(), error };
      rows.push(...data);
      if (data.length < 1000) break;
    }
    return { data: rows.reverse() };
  };
  const sendChat = ({ to = null, world = null }, { body = null, path = null, kind = null, ms = null, reply = null, forwarded = false }) =>
    supabase.rpc('send_chat', { p_to: to, p_world: world, p_body: body, p_path: path, p_kind: kind, p_ms: ms, p_reply: reply, p_forwarded: forwarded });

  return {
    social: true,
    me,

    // ---- profile ---------------------------------------------------------
    async loadProfile() {
      return must(await supabase.from('profiles').select('*').eq('id', me).single());
    },
    async updateProfile({ handle, display_name, subtitle, first_name, last_name, gender }) {
      const row = { handle: handle.trim().toLowerCase().replace(/^@/, ''), display_name: display_name.trim(), subtitle: subtitle.trim() };
      if (first_name !== undefined) Object.assign(row, { first_name: first_name.trim(), last_name: (last_name || '').trim(), gender: gender || '' });
      let res = await supabase.from('profiles').update(row).eq('id', me).select().single();
      if (res.error?.code === 'PGRST204' && first_name !== undefined) { // database without the sign-up migration
        delete row.first_name; delete row.last_name; delete row.gender;
        res = await supabase.from('profiles').update(row).eq('id', me).select().single();
      }
      return must(res);
    },

    // ---- personal archive -----------------------------------------------
    async loadArchive() {
      const [cols, items] = await Promise.all([
        supabase.from('collections').select('id, name, position, due_on').eq('owner_id', me).order('position').order('created_at'),
        selectItems(c => supabase.from('items').select(c).eq('owner_id', me).order('created_at', { ascending: false })),
      ]);
      const collections = must(cols);
      // Your own order (drag and drop); newest first until you move something.
      const byId = Object.fromEntries(collections.map(c => [c.id, c]));
      return { collections, items: must(items).map(r => toItem(r, byId)).sort((a, b) => a.position - b.position) };
    },
    async moveItem(id, position) {
      if (!orderSupported) throw new Error('order-unsupported');
      must(await supabase.from('items').update({ position }).eq('id', id).eq('owner_id', me));
    },
    async addItem({ title, url, note, category, collection_id, image_path, memory_date, wish }) {
      const row = { title, url: url || null, note: note || '', category, collection_id: collection_id || null };
      if (wish && wishSupported) row.wish = true;
      if (image_path) row.image_path = image_path;
      if (memory_date && datesSupported) row.memory_date = memory_date;
      return must(await supabase.from('items').insert(row).select(itemCols()).single());
    },
    async updateItem(id, patch) {
      const row = {};
      if ('collection_id' in patch) row.collection_id = patch.collection_id || null;
      for (const k of ['title', 'note', 'url', 'category', 'image_path', 'wish']) if (k in patch) row[k] = patch[k];
      if ('memory_date' in patch && datesSupported) row.memory_date = patch.memory_date || null;
      if ('done_at' in patch && doneSupported) row.done_at = patch.done_at || null;
      if ('url' in row) row.url = row.url || null;
      must(await supabase.from('items').update(row).eq('id', id));
    },
    // Tried, with a few words for who sees this discovery (checked like everything others will read).
    async setTried(id, { at = null, words = '' }) { must(await supabase.from('items').update({ done_at: at, ...(saidSupported ? { done_note: at ? words.trim().slice(0, 140) : '' } : {}) }).eq('id', id)); },
    // Where the place is (null: forget it). It changes nothing else of the discovery.
    async setSpot(id, spot) { if (!spotSupported) return; must(await supabase.from('items').update({ spot_lat: spot ? spot.lat : null, spot_lng: spot ? spot.lng : null, spot_address: spot ? String(spot.address || '').slice(0, 160) : '' }).eq('id', id)); },
    // Your places in a town, sent with a link (supabase/migrations/20270104000000_place_links.sql).
    async placeLinks() { const { data, error } = await supabase.from('place_links').select('city, token, item_ids'); if (error) { if (/place_links/.test(error.message)) return null; throw error; } return data; },
    async sharePlaces(city, ids) { return must(await supabase.rpc('share_places', { p_city: city, p_items: ids })); },
    async stopPlaceLink(city) { must(await supabase.from('place_links').delete().eq('city', city).eq('owner_id', me)); return true; },
    async viewPlaceLink(token) { return must(await supabase.rpc('view_place_link', { p_token: token })); },
    async meetFromPlaceLink(token) { return must(await supabase.rpc('meet_from_place_link', { p_token: token })); },
    async setTown(id, town) { if (!townSupported || !town) return; must(await supabase.from('items').update({ spot_town: String(town).slice(0, 120) }).eq('id', id)); },
    async findSpot(name, city) {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(siteUrl(`/api/spot?name=${encodeURIComponent(name)}&city=${encodeURIComponent(city)}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
      if (!res.ok) throw new Error('spot_unavailable');
      return res.json();
    },
    async deleteItem(item) {
      must(await supabase.from('items').delete().eq('id', item.id));
      if (item.image_path) await this.releasePhoto(item.image_path);
    },
    async addCollection(name, position, due_on = null) {
      return must(await supabase.from('collections').insert({ name, position, ...(due_on ? { due_on } : {}) }).select('id, name, position, due_on').single());
    },
    async setCollectionDue(id, due_on) {
      must(await supabase.from('collections').update({ due_on: due_on || null }).eq('id', id).eq('owner_id', me));
    },
    async moveToCollection(ids, collection_id) {
      if (!ids.length) return;
      must(await supabase.from('items').update({ collection_id: collection_id || null }).in('id', ids).eq('owner_id', me));
    },
    async renameCollection(id, name) {
      must(await supabase.from('collections').update({ name }).eq('id', id).eq('owner_id', me));
    },
    async deleteCollection(id) {
      must(await supabase.from('collections').delete().eq('id', id).eq('owner_id', me));
    },

    // ---- photos -------------------------------------------------------------
    async uploadPhoto(file) {
      if (!photosSupported) throw new Error('photos_unavailable');
      const blob = await resizeImage(file);
      const path = `${me}/${crypto.randomUUID()}.jpg`;
      must(await supabase.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' }));
      return path;
    },
    // Profile photo: square, private, visible to the people who can see the profile.
    async setAvatar(file) {
      const blob = await resizeImage(file, 512, 0.85, true);
      const path = `${me}/${crypto.randomUUID()}.jpg`;
      must(await supabase.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' }));
      const old = (await this.loadProfile()).avatar_path;
      must(await supabase.from('profiles').update({ avatar_path: path }).eq('id', me));
      if (old) await supabase.storage.from('media').remove([old]);
      return path;
    },
    async removeAvatar() {
      const old = (await this.loadProfile()).avatar_path;
      must(await supabase.from('profiles').update({ avatar_path: null }).eq('id', me));
      if (old) await supabase.storage.from('media').remove([old]);
    },
    // Delete a file unless a thought or a world still shows it.
    async releasePhoto(path) {
      if (!path?.startsWith(me + '/')) return;
      const [t, w, i] = await Promise.all([
        supabase.from('thoughts').select('id', { count: 'exact', head: true }).eq('sender_id', me).eq('item_image_path', path),
        supabase.from('world_items').select('id', { count: 'exact', head: true }).eq('added_by', me).eq('image_path', path),
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('owner_id', me).eq('image_path', path),
      ]);
      const c = await supabase.from('worlds').select('id', { count: 'exact', head: true }).eq('cover_path', path);
      if ((t.count || 0) + (w.count || 0) + (i.count || 0) + (c.error ? 0 : (c.count || 0)) === 0) await supabase.storage.from('media').remove([path]);
    },
    // Copy a photo someone shared into my own folder (for saved copies).
    async copyPhoto(path) {
      if (!path) return null;
      const dest = `${me}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from('media').copy(path, dest);
      return error ? null : dest;
    },
    async photoUrls(paths) {
      const now = Date.now();
      const missing = [...new Set(paths.filter(Boolean))].filter(p => !(signed.get(p)?.exp > now + 60_000));
      if (missing.length) {
        const { data } = await supabase.storage.from('media').createSignedUrls(missing, 3600);
        (data || []).forEach(d => { if (d.signedUrl) signed.set(d.path, { url: d.signedUrl, exp: now + 3500_000 }); });
      }
      return Object.fromEntries(paths.filter(p => signed.has(p)).map(p => [p, signed.get(p).url]));
    },

    // ---- link previews (server-side fetch, signed-in users only) ------------
    // "In breve": key facts and why it matters, written by the server with Claude.
    async digestEnabled() {
      try { const r = await fetch(siteUrl('/api/digest')); return r.ok && (await r.json()).enabled === true; } catch { return false; }
    },
    async digest({ url, title, description, interests }) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return null;
      const res = await fetch(siteUrl('/api/digest'), { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ url, title, description, interests }) });
      if (!res.ok) return null;
      return res.json();
    },
    // «Per te»: today's news on your subjects and on the articles you saved (names and public words only).
    async forYou(topics) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || !topics?.length) return null;
      const t = topics.map(x => `${x.topic}${x.words?.length ? `~${[...(x.story ? ['s'] : x.once ? ['x'] : x.theme ? ['t'] : []), ...x.words].join(',')}` : ''}`).join('|');
      const res = await fetch(siteUrl(`/api/foryou?t=${encodeURIComponent(t)}`), { headers: { Authorization: `Bearer ${token}` } });
      return res.ok ? res.json() : null;
    },
    // «Aggiornamenti»: what came out after a saved article about the same story (the public words of its headline
    // and summary are sent, nothing else). `exact`: the article with this very headline.
    async updates({ title, lead = [], since = '' }, { fresh = false, exact = false } = {}) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || !title?.length) return null;
      const q = new URLSearchParams({ q: title.join('|'), ...(lead.length ? { d: lead.join('|') } : {}), ...(since ? { since } : {}), ...(fresh ? { fresh: '1' } : {}), ...(exact ? { exact: '1' } : {}) });
      const res = await fetch(siteUrl(`/api/updates?${q}`), { headers: { Authorization: `Bearer ${token}` } });
      return res.ok ? res.json() : null;
    },
    // What the page of a saved link states of itself: how long it is, when it came out, what it costs. Read by our server, with the site's rules.
    async pageFacts(url) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || !/^https?:\/\//i.test(url)) return null;
      const res = await fetch(siteUrl(`/api/facts?url=${encodeURIComponent(url)}`), { headers: { Authorization: `Bearer ${token}` } });
      return res.ok ? res.json() : null;
    },
    async linkPreview(url) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return null;
      const res = await fetch(siteUrl(`/api/preview?url=${encodeURIComponent(url)}`), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return null;
      return res.json();
    },
    // The page's cover image, fetched by our server and returned as a Blob.
    async previewImage(imageUrl) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || !imageUrl) return null;
      const res = await fetch(siteUrl(`/api/preview-image?url=${encodeURIComponent(imageUrl)}`), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return null;
      const blob = await res.blob();
      return blob.type.startsWith('image/') && blob.size > 0 ? blob : null;
    },
    get photosEnabled() { return photosSupported; },

    // ---- consent-based import of on-device data --------------------------
    async importLegacy({ items, collections, worlds }) {
      const archive = await this.loadArchive();
      const byName = Object.fromEntries(archive.collections.map(c => [c.name.trim().toLowerCase(), c.id]));
      const wanted = [...new Set([...collections, ...items.map(i => i.collection)].filter(Boolean))];
      let pos = archive.collections.length;
      for (const name of wanted) {
        const key = name.trim().toLowerCase();
        if (!byName[key]) byName[key] = (await this.addCollection(name.trim().slice(0, 60), pos++)).id;
      }
      const rows = items.map(i => ({
        client_ref: String(i.id).slice(0, 64),
        title: String(i.title || i.url || i.note || 'Senza titolo').slice(0, 300),
        url: /^https?:\/\//i.test(i.url || '') ? i.url : null,
        note: String(i.note || '').slice(0, 10000),
        category: String(i.category || 'Appunti').slice(0, 40),
        collection_id: i.collection ? byName[i.collection.trim().toLowerCase()] || null : null,
        created_at: i.created ? new Date(i.created).toISOString() : undefined,
      }));
      const inserted = rows.length
        ? must(await supabase.from('items').upsert(rows, { onConflict: 'owner_id,client_ref', ignoreDuplicates: false, defaultToNull: false })
            .select('id, client_ref'))
        : [];
      const idByRef = Object.fromEntries(inserted.map(r => [r.client_ref, r.id]));
      for (const w of worlds || []) {
        if (!w?.name) continue;
        const world = await this.createWorld(String(w.name).slice(0, 80));
        for (const ref of w.itemIds || []) {
          if (idByRef[ref]) await this.addItemToWorld(world.id, idByRef[ref]);
        }
      }
      return inserted.length;
    },

    // ---- circle: connections, invitations -------------------------------
    async loadCircle() {
      const conns = must(await supabase.from('connections').select('*').order('created_at', { ascending: false }));
      const otherIds = conns.map(c => (c.requester_id === me ? c.addressee_id : c.requester_id));
      const people = await profilesById(otherIds);
      const connections = conns
        .filter(c => c.status !== 'declined')
        .map(c => {
          const otherId = c.requester_id === me ? c.addressee_id : c.requester_id;
          return {
            id: c.id,
            status: c.status,
            incoming: c.addressee_id === me,
            other: people[otherId] || { id: otherId, display_name: 'Persona', handle: '', subtitle: '' },
          };
        });
      const [sharesOut, sharesIn, invites] = await Promise.all([
        supabase.from('world_shares').select('*, world_share_collections(collection_id)').eq('owner_id', me),
        supabase.from('world_shares').select('*').eq('grantee_id', me),
        supabase.from('invitations').select('id, created_at, expires_at, revoked_at, accepted_at, accepted_by')
          .eq('inviter_id', me).order('created_at', { ascending: false }).limit(20),
      ]);
      return {
        connections,
        sharesOut: must(sharesOut).map(s => ({ ...s, collection_ids: (s.world_share_collections || []).map(x => x.collection_id) })),
        sharesIn: must(sharesIn),
        invitations: must(invites),
      };
    },
    // People by name or @username (name and username only), with how they relate to you.
    async searchPeople(query) {
      const res = await supabase.rpc('search_people', { p_query: query });
      if (res.error?.code === 'PGRST202') return null; // database without the search migration
      return must(res);
    },
    // Dashboard: the expenses of your shared spaces (only those you are a member of, by the database rules).
    async loadMySpending() {
      const res = await supabase.from('world_expenses').select('world_id, paid_by, amount_cents').limit(5000);
      if (res.error) return [];
      return res.data || [];
    },
    // «Trova i tuoi amici»: people whose email or phone fingerprint you send (the address book stays on the phone).
    async matchContacts(hashes) {
      if (!hashes?.length) return [];
      const res = await supabase.rpc('match_contacts', { p_hashes: hashes.slice(0, 3000) });
      if (res.error?.code === 'PGRST202') return null; // database without the contacts migration
      return must(res);
    },
    // Friends of your friends, most friends in common first.
    async suggestPeople() {
      const res = await supabase.rpc('suggest_people');
      if (res.error?.code === 'PGRST202') return null;
      return must(res);
    },
    // Your phone number, only as its fingerprint, so friends who have you in their address book find you.
    async setPhoneKey(hash) {
      const res = await supabase.rpc('set_phone_key', { p_hash: hash || '' });
      if (res.error?.code === 'PGRST202') return null;
      must(res); return true;
    },
    async hasPhoneKey() {
      const res = await supabase.rpc('has_phone_key');
      if (res.error) return false;
      return !!res.data;
    },
    // Idee regalo: a friend's wishes (only if they chose to show them), and your own consent.
    async friendWishes(friendId) {
      const res = await supabase.rpc('friend_wishes', { p_friend: friendId });
      if (res.error?.code === 'PGRST202') return null; // database without the gift-ideas migration
      return must(res);
    },
    // Reactions (stickers) on discoveries you can see: yours and those of the people who reacted.
    async loadReactions(itemIds) {
      const ids = [...new Set(itemIds.filter(Boolean))];
      const out = [];
      for (let k = 0; k < ids.length; k += 120) {
        const res = await supabase.from('reactions').select('item_id, user_id, kind, created_at').in('item_id', ids.slice(k, k + 120)).order('created_at', { ascending: false });
        if (res.error?.code === '42P01' || res.error?.code === 'PGRST205') return []; // database without reactions
        out.push(...must(res));
      }
      return out;
    },
    async react(itemId, kind, on) {
      if (on) must(await supabase.from('reactions').upsert({ item_id: itemId, user_id: me, kind }, { onConflict: 'item_id,user_id,kind', ignoreDuplicates: true }));
      else must(await supabase.from('reactions').delete().eq('item_id', itemId).eq('user_id', me).eq('kind', kind));
    },
    // Who booked which of a friend's wishes ("Lo regalo io"): only what you may see.
    async giftClaims(itemIds) {
      if (!itemIds.length) return [];
      const res = await supabase.from('gift_claims').select('item_id, claimer_id').in('item_id', itemIds);
      if (res.error?.code === '42P01' || res.error?.code === 'PGRST205') return []; // database without the gifts migration
      return must(res);
    },
    async giftJoins(itemIds) {
      if (!itemIds.length) return [];
      const res = await supabase.from('gift_joins').select('item_id, user_id').in('item_id', itemIds);
      if (res.error?.code === '42P01' || res.error?.code === 'PGRST205') return [];
      return must(res);
    },
    async joinGift(itemId, on) {
      if (on) must(await supabase.from('gift_joins').insert({ item_id: itemId, user_id: me }));
      else must(await supabase.from('gift_joins').delete().eq('item_id', itemId).eq('user_id', me));
    },
    async claimGift(itemId) { must(await supabase.from('gift_claims').insert({ item_id: itemId, claimer_id: me })); },
    async unclaimGift(itemId) { must(await supabase.from('gift_claims').delete().eq('item_id', itemId).eq('claimer_id', me)); },
    async setBirthday(date) {
      return must(await supabase.from('profiles').update({ birthday: date || null }).eq('id', me).select().single());
    },
    async setShareWishes(on) {
      return must(await supabase.from('profiles').update({ share_wishes: !!on }).eq('id', me).select().single());
    },
    async requestConnection(handle) {
      return must(await supabase.rpc('request_connection', { p_handle: handle }));
    },
    async respondConnection(id, accept) {
      return must(await supabase.rpc('respond_connection', { p_connection: id, p_accept: accept }));
    },
    async removeConnection(otherId) {
      must(await supabase.rpc('remove_connection', { p_other: otherId }));
    },
    async blockUser(otherId) { must(await supabase.rpc('block_user', { p_other: otherId })); },
    async unblockUser(otherId) { must(await supabase.rpc('unblock_user', { p_other: otherId })); },
    async listBlocked() { return must(await supabase.rpc('my_blocks')) || []; },
    async reportContent({ user, message = null, group = false, reason, details = '', block = false }) {
      if (message && group) return must(await supabase.rpc('report_group_message', { p_message: message, p_reason: reason, p_details: details, p_block: block }));
      return must(await supabase.rpc('report_content', { p_user: user, p_message: message, p_reason: reason, p_details: details, p_block: block }));
    },
    async createInvitation() {
      const [row] = must(await supabase.rpc('create_invitation'));
      return row;
    },
    async revokeInvitation(id) {
      must(await supabase.rpc('revoke_invitation', { p_invitation: id }));
    },
    async previewInvitation(token) {
      const rows = must(await supabase.rpc('preview_invitation', { p_token: token }));
      return rows[0] || null;
    },
    async acceptInvitation(token) {
      return must(await supabase.rpc('accept_invitation', { p_token: token }));
    },

    // ---- enter my world: grants -----------------------------------------
    async setShare({ granteeId, scope, canSave, allowAi, collectionIds }) {
      return must(await supabase.rpc('set_world_share', {
        p_grantee: granteeId, p_scope: scope, p_can_save: canSave,
        p_allow_ai_export: allowAi, p_collection_ids: scope === 'collections' ? collectionIds : [],
      }));
    },
    async revokeShare(granteeId) {
      must(await supabase.from('world_shares').delete().eq('owner_id', me).eq('grantee_id', granteeId));
    },
    async loadFriendWorld(ownerId) {
      const [share, cols, items] = await Promise.all([
        supabase.from('world_shares').select('*').eq('owner_id', ownerId).eq('grantee_id', me).maybeSingle(),
        supabase.from('collections').select('id, name, position').eq('owner_id', ownerId).order('position'),
        selectItems(c => supabase.from('items').select(c).eq('owner_id', ownerId).order('created_at', { ascending: false })),
      ]);
      const collections = must(cols);
      const byId = Object.fromEntries(collections.map(c => [c.id, c]));
      return { share: must(share), collections, items: must(items).map(r => toItem(r, byId)) };
    },
    async saveSharedItem(item, collectionId) {
      const id = must(await supabase.rpc('save_shared_item', { p_item: item.id, p_collection: collectionId || null }));
      const copy = await this.copyPhoto(item.image_path);
      if (copy) await supabase.from('items').update({ image_path: copy }).eq('id', id);
      if (item.owner_id && item.owner_id !== me) await supabase.from('item_origins').insert({ item_id: id, from_id: item.owner_id }).then(({ error }) => error && console.error(error)); // who it came from: for you only
      return id;
    },
    /** { discovery: friend } for what you kept from a friend's collection. */
    async loadOrigins() { const { data, error } = await supabase.from('item_origins').select('item_id, from_id'); if (error) { console.error(error); return {}; } return Object.fromEntries((data || []).map(r => [r.item_id, r.from_id])); },
    /** Many discoveries together, from the file of another app or several links in one paste. The same link twice is one. */
    async bringIn(list, onProgress) {
      const archive = await this.loadArchive(); const byName = Object.fromEntries(archive.collections.map(c => [c.name.trim().toLowerCase(), c.id])); let pos = archive.collections.length;
      for (const name of new Set(list.map(i => i.collection).filter(Boolean))) { const key = name.trim().toLowerCase(); if (!byName[key]) byName[key] = (await this.addCollection(name.trim().slice(0, 60), pos++)).id; }
      const ref = async url => 'b' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)))].slice(0, 20).map(b => b.toString(16).padStart(2, '0')).join('');
      let done = 0; const ids = [];
      for (let k = 0; k < list.length; k += 200) {
        const rows = await Promise.all(list.slice(k, k + 200).map(async i => ({ client_ref: await ref(i.ref || i.url), title: i.title.slice(0, 300), url: i.url, note: (i.note || '').slice(0, 10000), category: i.category || 'Pagine', collection_id: i.collection_id || (i.collection ? byName[i.collection.trim().toLowerCase()] : null) || null, created_at: new Date(i.at || Date.now()).toISOString() })));
        const got = must(await supabase.from('items').upsert(rows, { onConflict: 'owner_id,client_ref', ignoreDuplicates: true }).select('id')); ids.push(...got.map(r => r.id)); done += rows.length; onProgress?.(done);
      }
      return ids;
    },

    // ---- thought of you --------------------------------------------------
    async loadThoughts() {
      const rows = must(await supabase.from('thoughts').select('*').order('created_at', { ascending: false }).limit(200));
      const people = await profilesById(rows.flatMap(t => [t.sender_id, t.recipient_id]));
      // A memory opened to a friend is read live from the owner's collection
      // (RLS lets the recipient read exactly that item while access lasts).
      const ids = [...new Set(rows.map(t => t.source_item_id).filter(Boolean))];
      const live = ids.length ? await selectItems(c => supabase.from('items').select(c).in('id', ids)) : { data: [] };
      const byId = Object.fromEntries((live.data || []).map(r => [r.id, toItem(r, {})]));
      const withPeople = rows.map(t => ({ ...t, sender: people[t.sender_id], recipient: people[t.recipient_id], item: byId[t.source_item_id] || null }));
      return {
        sent: withPeople.filter(t => t.sender_id === me),
        received: withPeople.filter(t => t.recipient_id === me),
      };
    },
    // More for you: open one memory to a friend (a revocable permission).
    async sendThought({ recipientId, itemId, message, allowAi, allowSave }) {
      const res = await supabase.rpc('open_item_to', {
        p_recipient: recipientId, p_item: itemId, p_message: message, p_allow_save: !!allowSave, p_allow_ai_export: !!allowAi,
      });
      if (res.error?.code === 'PGRST202') { // database without the fifth migration
        return must(await supabase.rpc('send_thought', { p_recipient: recipientId, p_item: itemId, p_message: message, p_allow_ai_export: allowAi }));
      }
      return must(res);
    },
    // ---- Chiedi consigli ----------------------------------------------------
    // Requests you made (with the friends you asked) and requests to you.
    async loadAsks() {
      const [mine, rec] = await Promise.all([
        supabase.from('asks').select('*').eq('owner_id', me).order('created_at', { ascending: false }),
        supabase.from('ask_recipients').select('ask_id, user_id, owner_id'),
      ]);
      if (mine.error?.code === '42P01' || mine.error?.code === 'PGRST205') return { mine: [], incoming: [], messages: [], readAt: {} }; // before the ninth migration
      const own = must(mine); const rows = must(rec);
      const incomingIds = rows.filter(r => r.user_id === me).map(r => r.ask_id);
      const incoming = incomingIds.length ? must(await supabase.from('asks').select('*').in('id', incomingIds).order('created_at', { ascending: false })) : [];
      const people = await profilesById([...rows.map(r => r.user_id), ...incoming.map(a => a.owner_id)]);
      // The chat: plain messages and how far each of us has read (before the migration: none).
      const ids = [...own.map(a => a.id), ...incoming.map(a => a.id)];
      const [msgs, reads] = ids.length ? await Promise.all([
        supabase.from('ask_messages').select('*').in('ask_id', ids).order('created_at', { ascending: true }),
        supabase.from('ask_reads').select('ask_id, read_at').eq('user_id', me),
      ]) : [{ data: [] }, { data: [] }];
      const messages = msgs.error ? [] : (msgs.data || []);
      const readAt = Object.fromEntries((reads.error ? [] : (reads.data || [])).map(r => [r.ask_id, r.read_at]));
      return {
        mine: own.map(a => ({ ...a, recipients: rows.filter(r => r.ask_id === a.id).map(r => people[r.user_id]).filter(Boolean) })),
        incoming: incoming.map(a => ({ ...a, owner: people[a.owner_id] })).filter(a => a.owner),
        messages, readAt,
      };
    },
    async createAsk({ title, note, recipientIds, place }) {
      const id = must(await supabase.rpc('create_ask', { p_title: title, p_note: note || '', p_recipients: recipientIds }));
      if (place) await supabase.rpc('set_ask_place', { p_ask: id, p_place: place }); // best effort: the request is already sent
      return id;
    },
    // Dove sei / dove vai: the city your friends see in the chats (yours and theirs, while valid).
    async loadWhereabouts() { let { data, error } = await supabase.from('whereabouts').select('user_id, place, mode, starts_on, from_place, expires_at, updated_at, since'); if (error) ({ data, error } = await supabase.from('whereabouts').select('user_id, place, mode, starts_on, from_place, expires_at, updated_at')); if (error) ({ data, error } = await supabase.from('whereabouts').select('user_id, place, mode, starts_on, expires_at, updated_at')); if (error) return []; return data || []; },
    async setWhereabouts({ place, mode, startsOn = null, from = null }) { return must(await supabase.rpc('set_whereabouts', mode === 'going' ? { p_place: place, p_mode: mode, p_starts_on: startsOn, p_from: from || '' } : { p_place: place, p_mode: mode, p_starts_on: startsOn })); },
    async clearWhereabouts() { must(await supabase.rpc('clear_whereabouts')); },
    // Photos from where you are, oldest first. Friends stop seeing them after seven days; yours are deleted then.
    async loadPlacePhotos() {
      const { data, error } = await supabase.from('place_photos').select('id, user_id, place, image_path, caption, created_at').order('created_at'); if (error) return [];
      const old = data.filter(p => p.user_id === me && Date.now() - Date.parse(p.created_at) > 7 * 864e5); old.forEach(p => this.deletePlacePhoto(p).catch(() => {}));
      return data.filter(p => !old.includes(p));
    },
    async addPlacePhoto(file, caption = '') {
      const path = await this.uploadPhoto(file);
      try { return must(await supabase.rpc('add_place_photo', { p_path: path, p_caption: caption })); }
      catch (e) { await supabase.storage.from('media').remove([path]); throw e; }
    },
    async deletePlacePhoto(p) { must(await supabase.storage.from('media').remove([p.image_path])); must(await supabase.from('place_photos').delete().eq('id', p.id)); },
    // "Sono qui": the phone's position (read once, with consent) -> the city name.
    async coordsOf(place) {
      const key = 'mt_pl_' + String(place).trim().toLowerCase();
      try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c) return c; } catch { /* no storage */ }
      const { data } = await supabase.auth.getSession();
      const res = await fetch(siteUrl(`/api/place?q=${encodeURIComponent(place)}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
      if (!res.ok) return null;
      const c = await res.json();
      try { localStorage.setItem(key, JSON.stringify(c)); } catch { /* no storage */ }
      return c;
    },
    // Cronoprogramma of a shared space.
    async loadWorldTasks(worldId) { const { data, error } = await supabase.from('world_tasks').select('id, title, starts_on, ends_on, owner_id, done, created_at').eq('world_id', worldId).order('starts_on').order('created_at'); if (error) return []; return data || []; },
    async saveWorldTask(worldId, { id = null, title, startsOn, endsOn, ownerId = null, done = false }) { return must(await supabase.rpc('save_world_task', { p_world: worldId, p_id: id, p_title: title, p_starts: startsOn, p_ends: endsOn, p_owner: ownerId, p_done: done })); },
    async deleteWorldTask(id) { return must(await supabase.rpc('delete_world_task', { p_id: id })); },
    // Decisioni of a work space: open questions and what was decided.
    async loadWorldDecisions(worldId) { const { data, error } = await supabase.from('world_decisions').select('id, question, outcome, decided_by, decided_at, created_by, created_at').eq('world_id', worldId).order('created_at', { ascending: false }); if (error) return []; return data || []; },
    async saveWorldDecision(worldId, { id = null, question, outcome = null, decided = false }) { return must(await supabase.rpc('save_world_decision', { p_world: worldId, p_id: id, p_question: question, p_outcome: outcome, p_decided: !!decided })); },
    async deleteWorldDecision(id) { return must(await supabase.rpc('delete_world_decision', { p_id: id })); },
    // Scelti per te: places like the ones you save, in the city you're going to.
    async suggestPlaces(city) {
      // Only the city leaves the phone; the candidates come back the same for everyone and are chosen here (src/lib/places.js).
      const key = String(city || '').trim().toLowerCase();
      const hit = poolCache.get(key); if (hit && hit.at > Date.now() - 3600e3) return hit.places;
      if (poolInflight.has(key)) return poolInflight.get(key);
      const run = (async () => {
        const { data } = await supabase.auth.getSession();
        const res = await fetch(siteUrl(`/api/suggest?city=${encodeURIComponent(city)}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
        if (!res.ok) throw new Error('suggest_unavailable');
        const places = (await res.json()).places || [];
        if (poolCache.size > 30) poolCache.clear();
        poolCache.set(key, { at: Date.now(), places }); return places;
      })().finally(() => poolInflight.delete(key));
      poolInflight.set(key, run); return run;
    },
    // A free photo (Wikimedia Commons) taken where a suggested place is.
    async placePhoto(name, lat, lon, city = '') {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(siteUrl(`/api/placephoto?name=${encodeURIComponent(name)}&lat=${lat}&lon=${lon}&city=${encodeURIComponent(city)}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
      if (!res.ok) return null;
      return (await res.json()).photo || null;
    },
    // @ in chat: real places for what you typed.
    async searchPlaces(q, city = '') {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(siteUrl(`/api/places?q=${encodeURIComponent(q)}${city ? `&city=${encodeURIComponent(city)}` : ''}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
      if (!res.ok) return [];
      return (await res.json()).places || [];
    },
    // Towns by name, down to the smallest: `sure` when you asked for that one, not while you are still typing.
    async searchTowns(q, { sure = false } = {}) {
      const { data } = await supabase.auth.getSession();
      const res = await fetch(siteUrl(`/api/towns?q=${encodeURIComponent(q)}${sure ? '&sure=1' : ''}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
      if (!res.ok) throw new Error('towns_unavailable');
      return (await res.json()).towns || [];
    },
    // «Vicino a me»: the exact position, for this phone only. It is never sent and never kept.
    async myPosition() {
      const pos = Capacitor.isNativePlatform?.() && Capacitor.isPluginAvailable?.('Geolocation') ? await nativePosition(true) : !navigator.geolocation ? null : await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, e => reject(new Error(e.code === 1 ? 'geo_denied' : 'geo_unavailable')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }));
      if (!pos) throw new Error('geo_unavailable');
      return { lat: pos.coords.latitude, lng: pos.coords.longitude, rough: (pos.coords.accuracy || 0) > 800 };
    },
    async whereAmI() {
      const pos = Capacitor.isNativePlatform?.() && Capacitor.isPluginAvailable?.('Geolocation') ? await nativePosition() : !navigator.geolocation ? null : await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, e => reject(new Error(e.code === 1 ? 'geo_denied' : 'geo_unavailable')), { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 }));
      if (!pos) throw new Error('geo_unavailable');
      const { data } = await supabase.auth.getSession();
      // Two decimals (about a kilometre) are enough for a city: the exact position never leaves the phone.
      const res = await fetch(siteUrl(`/api/where?lat=${pos.coords.latitude.toFixed(2)}&lon=${pos.coords.longitude.toFixed(2)}`), { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } });
      if (!res.ok) throw new Error('geo_unavailable');
      return res.json();
    },
    async answerAsk({ askId, itemIds, message, allowSave, allowAi }) {
      return must(await supabase.rpc('answer_ask', { p_ask: askId, p_items: itemIds, p_message: message || '', p_allow_save: !!allowSave, p_allow_ai_export: !!allowAi }));
    },
    // ---- Chat: one per friend ----------------------------------------------------
    async loadChats() {
      const [msgs, reads, reacts] = await Promise.all([
        latest(() => supabase.from('direct_messages').select('*'), 3),
        supabase.from('chat_reads').select('other_id, read_at').eq('user_id', me),
        latest(() => supabase.from('message_reactions').select('id, direct_id, user_id, emoji, created_at').not('direct_id', 'is', null), 1),
      ]);
      if (msgs.error) return { messages: [], readAt: {}, reacts: [] }; // before the migration
      return { messages: msgs.data, readAt: Object.fromEntries((reads.data || []).map(r => [r.other_id, r.read_at])), reacts: reacts.data || [] };
    },
    // `opts`: { reply: id of the message you answer, forwarded }.
    async sendDirectMessage(to, body, opts) { return must(await (opts?.reply || opts?.forwarded ? sendChat({ to }, { body, ...opts }) : supabase.rpc('send_direct_message', { p_to: to, p_body: body }))); },
    // A message to one or more chats or groups, marked «Inoltrato». A photo or a voice note is copied, so who
    // receives it gets no access to the first chat.
    async forwardMessage(m, target) {
      if (!m.media_path) return must(await sendChat(target, { body: m.body, forwarded: !m.fresh }));
      const path = `${target.world ? `w/${target.world}/${me}` : `${me}/${target.to}`}/${crypto.randomUUID()}.${m.media_path.split('.').pop()}`;
      must(await supabase.storage.from('chat').copy(m.media_path, path));
      if (m.media_kind === 'photo' && (m.video_path || !NO_WORDS.test(m.body || ''))) { // its words and its video go along; where it was does not
        const video = m.video_path ? path.replace(/\.jpg$/, `.${m.video_path.split('.').pop()}`) : null;
        try { if (video) must(await supabase.storage.from('chat').copy(m.video_path, video));
          return must(await supabase.rpc('send_chat_media', { p_to: target.to || null, p_world: target.world || null, p_path: path, p_video: video, p_caption: NO_WORDS.test(m.body || '') ? '' : m.body, p_place: '', p_forwarded: true })); }
        catch (e) { await supabase.storage.from('chat').remove([path, video].filter(Boolean)); throw e; }
      }
      try { return must(await sendChat(target, { path, kind: m.media_kind, ms: m.media_ms, forwarded: true })); }
      catch (e) { await supabase.storage.from('chat').remove([path]); throw e; }
    },
    // Your own message, gone for everyone, with its photo or voice note.
    async deleteMessage(m, group = false) {
      const gone = must(await supabase.from(group ? 'world_messages' : 'direct_messages').delete().eq('id', m.id).select('id'));
      if (!gone.length) throw new Error('not_allowed');
      if (m.media_path) await supabase.storage.from('chat').remove([m.media_path, m.video_path].filter(Boolean));
    },
    async reactToMessage(id, group, emoji) { must(await supabase.rpc('react_to_message', { p_message: id, p_group: !!group, p_emoji: emoji || null })); },
    // Photos and voice notes: uploaded to the private "chat" bucket, then sent as a message.
    async sendChatPhoto(to, file, opts) {
      const blob = await resizeImage(file, 1600, 0.82);
      const path = `${me}/${to}/${crypto.randomUUID()}.jpg`;
      must(await supabase.storage.from('chat').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
      try { return must(await (opts?.reply ? sendChat({ to }, { path, kind: 'photo', reply: opts.reply }) : supabase.rpc('send_direct_media', { p_to: to, p_path: path, p_kind: 'photo' }))); }
      catch (e) { await supabase.storage.from('chat').remove([path]); throw e; }
    },
    // A photo or a video with its words, one message, to a person or to a group. `poster`: the still of a video.
    async sendChatMedia(target, file, { caption = '', place = null, reply = null } = {}, poster = null) {
      if (poster && file.size > 50 * 1024 * 1024) throw new Error('video_too_big');
      const dir = target.world ? `w/${target.world}/${me}` : `${me}/${target.to}`; const id = crypto.randomUUID(); const up = [];
      const put = async (path, blob, contentType) => { must(await supabase.storage.from('chat').upload(path, blob, { contentType, upsert: false })); up.push(path); return path; };
      try {
        const path = await put(`${dir}/${id}.jpg`, poster || await resizeImage(file, 1600, 0.82), 'image/jpeg'); let video = null;
        if (poster) { const ext = /quicktime/.test(file.type) || /\.mov$/i.test(file.name || '') ? 'mov' : /webm/.test(file.type) ? 'webm' : 'mp4';
          video = await put(`${dir}/${id}.${ext}`, await withoutMetadata(file), { mov: 'video/quicktime', webm: 'video/webm', mp4: 'video/mp4' }[ext]); }
        return must(await supabase.rpc('send_chat_media', { p_to: target.to || null, p_world: target.world || null, p_path: path, p_video: video, p_caption: caption, p_place: place, p_reply: reply }));
      } catch (e) { if (up.length) await supabase.storage.from('chat').remove(up); throw e; }
    },
    async sendChatAudio(to, blob, ms, opts) {
      const type = (blob.type || 'audio/webm').split(';')[0];
      const ext = type.includes('mp4') || type.includes('aac') || type.includes('m4a') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('mpeg') ? 'mp3' : 'webm';
      const contentType = ext === 'm4a' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : ext === 'mp3' ? 'audio/mpeg' : 'audio/webm';
      const path = `${me}/${to}/${crypto.randomUUID()}.${ext}`;
      must(await supabase.storage.from('chat').upload(path, blob, { contentType, upsert: false }));
      try { return must(await (opts?.reply ? sendChat({ to }, { path, kind: 'audio', ms: Math.round(ms || 0), reply: opts.reply }) : supabase.rpc('send_direct_media', { p_to: to, p_path: path, p_kind: 'audio', p_ms: Math.round(ms || 0) }))); }
      catch (e) { await supabase.storage.from('chat').remove([path]); throw e; }
    },
    async chatMediaUrls(paths) {
      if (!paths.length) return {};
      const { data } = await supabase.storage.from('chat').createSignedUrls(paths, 3600);
      return Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl]));
    },
    // ---- Spaces: group chat and the plan (dates, budget, expenses, availability) ----
    async loadSpaceChat(worldId) {
      const [msgs, read, reacts] = await Promise.all([
        latest(() => supabase.from('world_messages').select('*').eq('world_id', worldId), 2),
        supabase.from('world_chat_reads').select('read_at').eq('user_id', me).eq('world_id', worldId).maybeSingle(),
        latest(() => supabase.from('message_reactions').select('id, group_id, user_id, emoji, created_at, world_messages!inner(world_id)').eq('world_messages.world_id', worldId), 1),
      ]);
      if (msgs.error) return { messages: [], readAt: null, reacts: [] };
      return { messages: msgs.data, readAt: read.data?.read_at || null, reacts: reacts.data || [] };
    },
    // The last message of every space you are in, and when you last read each one.
    async loadSpaceChats() {
      const [msgs, reads] = await Promise.all([
        supabase.from('world_messages').select('id, world_id, sender_id, body, media_kind, media_path, video_path, place, forwarded, created_at').order('created_at', { ascending: false }).limit(1500),
        supabase.from('world_chat_reads').select('world_id, read_at').eq('user_id', me),
      ]);
      if (msgs.error) return { last: {}, unread: {} };
      const readAt = Object.fromEntries((reads.data || []).map(r => [r.world_id, r.read_at]));
      const last = {}; const unread = {};
      for (const m of msgs.data || []) {
        if (!last[m.world_id]) last[m.world_id] = m;
        if (m.sender_id !== me && (!readAt[m.world_id] || m.created_at > readAt[m.world_id])) unread[m.world_id] = (unread[m.world_id] || 0) + 1;
      }
      return { last, unread, messages: msgs.data || [] };
    },
    async sendSpaceMessage(worldId, body, opts) { return must(await (opts?.reply || opts?.forwarded ? sendChat({ world: worldId }, { body, ...opts }) : supabase.rpc('send_world_message', { p_world: worldId, p_body: body }))); },
    async sendSpacePhoto(worldId, file, opts) {
      const blob = await resizeImage(file, 1600, 0.82);
      const path = `w/${worldId}/${me}/${crypto.randomUUID()}.jpg`;
      must(await supabase.storage.from('chat').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
      try { return must(await (opts?.reply ? sendChat({ world: worldId }, { path, kind: 'photo', reply: opts.reply }) : supabase.rpc('send_world_media', { p_world: worldId, p_path: path, p_kind: 'photo' }))); }
      catch (e) { await supabase.storage.from('chat').remove([path]); throw e; }
    },
    async sendSpaceAudio(worldId, blob, ms, opts) {
      const type = (blob.type || 'audio/webm').split(';')[0];
      const ext = type.includes('mp4') || type.includes('aac') || type.includes('m4a') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('mpeg') ? 'mp3' : 'webm';
      const contentType = ext === 'm4a' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : ext === 'mp3' ? 'audio/mpeg' : 'audio/webm';
      const path = `w/${worldId}/${me}/${crypto.randomUUID()}.${ext}`;
      must(await supabase.storage.from('chat').upload(path, blob, { contentType, upsert: false }));
      try { return must(await (opts?.reply ? sendChat({ world: worldId }, { path, kind: 'audio', ms: Math.round(ms || 0), reply: opts.reply }) : supabase.rpc('send_world_media', { p_world: worldId, p_path: path, p_kind: 'audio', p_ms: Math.round(ms || 0) }))); }
      catch (e) { await supabase.storage.from('chat').remove([path]); throw e; }
    },
    async markSpaceChatRead(worldId) { const r = await supabase.rpc('mark_world_chat_read', { p_world: worldId }); if (r.error && r.error.code !== 'PGRST202') throw r.error; },
    async loadSpacePlan(worldId) {
      const [plan, expenses, avail, dates, props, votes, budgets, decisions, tasks] = await Promise.all([
        supabase.from('world_plans').select('*').eq('world_id', worldId).maybeSingle(),
        supabase.from('world_expenses').select('*').eq('world_id', worldId).order('created_at', { ascending: false }),
        supabase.from('world_availability').select('user_id, day, state').eq('world_id', worldId),
        supabase.from('world_dates').select('*').eq('world_id', worldId).order('day', { ascending: true }),
        supabase.from('world_proposals').select('*').eq('world_id', worldId).order('created_at', { ascending: true }),
        supabase.from('world_votes').select('proposal_id, user_id').eq('world_id', worldId),
        supabase.from('world_budgets').select('user_id, amount_cents').eq('world_id', worldId),
        supabase.from('world_decisions').select('id, question, outcome, decided_by, decided_at, created_by, created_at').eq('world_id', worldId).order('created_at', { ascending: false }),
        supabase.from('world_tasks').select('id, title, starts_on, ends_on, owner_id, done').eq('world_id', worldId).order('ends_on'),
      ]);
      return { plan: plan.data || null, expenses: expenses.data || [], availability: avail.data || [], dates: dates.data || [], proposals: props.data || [], votes: votes.data || [], budgets: budgets.data || [], decisions: decisions.data || [], tasks: tasks.data || [] };
    },
    async setSpacePlan(worldId, { title = null, multi = false, budgetCents = null, startsOn = null, endsOn = null, atTime = null, place = null }) {
      return must(await supabase.rpc('save_group_plan', { p_world: worldId, p_title: title || null, p_multi: !!multi, p_budget_cents: budgetCents, p_starts_on: startsOn || null, p_ends_on: endsOn || null, p_at_time: atTime || null, p_place: place || null }));
    },
    async setMyBudget(worldId, cents) { return must(await supabase.rpc('set_my_world_budget', { p_world: worldId, p_cents: cents || null })); },
    async addSpaceProposal(worldId, body) { return must(await supabase.rpc('add_world_proposal', { p_world: worldId, p_body: body })); },
    async voteSpaceProposal(id, on) { return must(await supabase.rpc('vote_world_proposal', { p_id: id, p_on: !!on })); },
    async chooseSpaceProposal(id, on) { return must(await supabase.rpc('choose_world_proposal', { p_id: id, p_on: !!on })); },
    async deleteSpaceProposal(id) { return must(await supabase.rpc('delete_world_proposal', { p_id: id })); },
    async addSpaceDate(worldId, { title, day, atTime }) { return must(await supabase.rpc('add_world_date', { p_world: worldId, p_title: title, p_day: day, p_at_time: atTime || null })); },
    async deleteSpaceDate(id) { return must(await supabase.rpc('delete_world_date', { p_id: id })); },
    // What is coming up in your spaces in the next days: the fixed date of each plan and the dates to remember.
    async loadSpaceUpcoming() {
      const d = new Date(); const iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
      const today = iso(d); const end = iso(new Date(d.getTime() + 7 * 864e5));
      const [plans, dates] = await Promise.all([
        supabase.from('world_plans').select('world_id, kind, title, starts_on, at_time, place').gte('starts_on', today).lte('starts_on', end),
        supabase.from('world_dates').select('id, world_id, title, day, at_time').gte('day', today).lte('day', end),
      ]);
      return { plans: plans.data || [], dates: dates.data || [] };
    },
    async addSpaceExpense(worldId, { title, amountCents, paidBy }) {
      return must(await supabase.rpc('add_world_expense', { p_world: worldId, p_title: title, p_amount_cents: amountCents, p_paid_by: paidBy || null }));
    },
    async deleteSpaceExpense(id) { return must(await supabase.rpc('delete_world_expense', { p_id: id })); },
    async setSpaceAvailability(worldId, days, state) { return must(await supabase.rpc('set_world_availability', { p_world: worldId, p_days: days, p_state: state })); },
    async markChatRead(other) { const r = await supabase.rpc('mark_chat_read', { p_other: other }); if (r.error && r.error.code !== 'PGRST202') throw r.error; },
    async sendAskMessage(askId, body) { return must(await supabase.rpc('send_ask_message', { p_ask: askId, p_body: body })); },
    async markAskRead(askId) { const r = await supabase.rpc('mark_ask_read', { p_ask: askId }); if (r.error && r.error.code !== 'PGRST202') throw r.error; },
    async deleteAsk(id) { must(await supabase.from('asks').delete().eq('id', id).eq('owner_id', me)); },
    async markThoughtRead(id) { must(await supabase.rpc('mark_thought_read', { p_thought: id })); },
    async saveThought(thought) {
      const id = must(await supabase.rpc('save_thought', { p_thought: thought.id }));
      const copy = await this.copyPhoto(thought.item?.image_path || thought.item_image_path);
      if (copy) await supabase.from('items').update({ image_path: copy }).eq('id', id);
      return id;
    },
    async deleteThought(id) { must(await supabase.from('thoughts').delete().eq('id', id)); },

    // ---- our little world ------------------------------------------------
    async loadWorlds() {
      const memberships = must(await supabase.from('world_members').select('world_id, status, role').eq('user_id', me));
      if (!memberships.length) return [];
      const ids = memberships.map(m => m.world_id);
      const [worlds, members, items] = await Promise.all([
        supabase.from('worlds').select('*').in('id', ids).order('created_at', { ascending: false }),
        supabase.from('world_members').select('world_id, user_id, status, role').in('world_id', ids),
        // image_path only once the photo migration exists; the count works either way.
        supabase.from('world_items').select(photosSupported ? 'world_id, image_path, created_at, source_item_id' : 'world_id, created_at, source_item_id').in('world_id', ids).order('created_at', { ascending: false }),
      ]);
      const allMembers = must(members);
      const people = await profilesById([...allMembers.map(m => m.user_id), ...must(worlds).map(w => w.owner_id)]);
      const counts = {}; const covers = {}; const sources = {};
      const itemRows = items.error?.code === '42703' ? [] : must(items);
      itemRows.forEach(i => {
        counts[i.world_id] = (counts[i.world_id] || 0) + 1;
        if (i.source_item_id) (sources[i.world_id] ||= []).push(i.source_item_id);
        if (i.image_path && (covers[i.world_id] ||= []).length < 4) covers[i.world_id].push(i.image_path);
      });
      return must(worlds).map(w => {
        const mine = memberships.find(m => m.world_id === w.id);
        return {
          ...w,
          myStatus: mine?.status,
          myRole: mine?.role,
          owner: people[w.owner_id],
          others: allMembers.filter(m => m.world_id === w.id && m.user_id !== me)
            .map(m => ({ ...m, profile: people[m.user_id] })),
          count: counts[w.id] || 0,
          covers: covers[w.id] || [],
          sourceIds: sources[w.id] || [],
        };
      });
    },
    async loadWorld(id) {
      const [world, members, items] = await Promise.all([
        supabase.from('worlds').select('*').eq('id', id).single(),
        supabase.from('world_members').select('*').eq('world_id', id),
        supabase.from('world_items').select('*').eq('world_id', id).order('created_at', { ascending: false }),
      ]);
      const m = must(members);
      const it = must(items);
      const people = await profilesById([...m.map(x => x.user_id), ...it.map(x => x.added_by)]);
      return {
        world: must(world),
        members: m.map(x => ({ ...x, profile: people[x.user_id] })),
        items: it.map(x => ({ ...x, url: x.url || '', adder: people[x.added_by] })),
      };
    },
    async createWorld(name, purpose = 'svago') {
      return must(await supabase.from('worlds').insert({ name, purpose: purpose === 'lavoro' ? 'lavoro' : 'svago' }).select().single());
    },
    async setWorldPurpose(id, purpose) { must(await supabase.from('worlds').update({ purpose }).eq('id', id)); },
    // Cover photo of a shared space: any member can set or remove it.
    async setWorldCover(worldId, file, oldPath) {
      const blob = await resizeImage(file, 1600, 0.82);
      const path = `${me}/${crypto.randomUUID()}.jpg`;
      must(await supabase.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' }));
      must(await supabase.rpc('set_world_cover', { p_world: worldId, p_path: path }));
      if (oldPath?.startsWith(me + '/')) await this.releasePhoto(oldPath);
      return path;
    },
    async removeWorldCover(worldId, oldPath) {
      must(await supabase.rpc('set_world_cover', { p_world: worldId, p_path: null }));
      if (oldPath?.startsWith(me + '/')) await this.releasePhoto(oldPath);
    },
    // The link that shows a space to someone outside (supabase/migrations/20261229000000_space_links.sql).
    async worldLink(id) { return must(await supabase.rpc('world_link', { p_world: id })); },
    async createWorldLink(id) { return must(await supabase.rpc('create_world_link', { p_world: id })); },
    async revokeWorldLink(id) { must(await supabase.rpc('revoke_world_link', { p_world: id })); return true; },
    async renameWorld(id, name) { must(await supabase.from('worlds').update({ name }).eq('id', id)); },
    async deleteWorld(id) { must(await supabase.from('worlds').delete().eq('id', id)); },
    async inviteToWorld(worldId, userId) {
      must(await supabase.rpc('invite_to_world', { p_world: worldId, p_user: userId }));
    },
    async respondWorldInvite(worldId, accept) {
      must(await supabase.rpc('respond_world_invite', { p_world: worldId, p_accept: accept }));
    },
    async removeWorldMember(worldId, userId) {
      must(await supabase.from('world_members').delete().eq('world_id', worldId).eq('user_id', userId));
    },
    async setWorldAiConsent(worldId, allow) {
      must(await supabase.rpc('set_world_ai_consent', { p_world: worldId, p_allow: allow }));
    },
    async addItemToWorld(worldId, itemId) {
      return must(await supabase.rpc('add_item_to_world', { p_world: worldId, p_item: itemId }));
    },
    async removeWorldItem(id) {
      const row = (await supabase.from('world_items').select('file_path, added_by').eq('id', id).maybeSingle()).data;
      must(await supabase.from('world_items').delete().eq('id', id));
      // The file goes too when it was yours and no other space still holds it.
      if (row?.file_path && row.added_by === me) {
        const still = await supabase.from('world_items').select('id', { count: 'exact', head: true }).eq('file_path', row.file_path);
        if (!still.count) await supabase.storage.from('files').remove([row.file_path]);
      }
    },
    // Files in a shared space: PDF, DWG, PNG up to 50 MB, readable by the space's members only.
    async addFileToWorld(worldId, file) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!['pdf', 'dwg', 'png'].includes(ext)) throw new Error('file_type');
      if (file.size > 50 * 1024 * 1024) throw new Error('file_too_big');
      const path = `${me}/${crypto.randomUUID()}.${ext}`;
      const type = { pdf: 'application/pdf', png: 'image/png', dwg: 'image/vnd.dwg' }[ext];
      must(await supabase.storage.from('files').upload(path, file, { contentType: type, cacheControl: '3600' }));
      const name = file.name.slice(0, 255);
      const res = await supabase.from('world_items').insert({ world_id: worldId, title: name.slice(0, 300), category: 'File', file_path: path, file_name: name, file_size: file.size, file_kind: ext }).select().single();
      if (res.error) { await supabase.storage.from('files').remove([path]); }
      return must(res);
    },
    async fileUrl(path, { download = '' } = {}) {
      const { data, error } = await supabase.storage.from('files').createSignedUrl(path, 600, download ? { download } : undefined);
      if (error) throw error;
      return data.signedUrl;
    },

    // ---- AI Context Builder (server-side consent checks) -----------------
    async aiExportWorld(worldId) { return must(await supabase.rpc('ai_export_world', { p_world: worldId })); },
    async aiExportShared(ownerId) { return must(await supabase.rpc('ai_export_shared', { p_owner: ownerId })); },
    async aiExportThoughts() { return must(await supabase.rpc('ai_export_thoughts')); },

    // ---- account ----------------------------------------------------------
    async exportMyData() { const [all, chats, shots, links] = await Promise.all([supabase.rpc('export_my_data'), supabase.rpc('export_my_chats'), supabase.from('place_photos').select('place, image_path, caption, created_at').eq('user_id', me), supabase.from('place_links').select('city, item_ids, created_at').eq('owner_id', me)]); const [rem, org, phones] = await Promise.all([supabase.from('reminders').select('item_id, remind_at, sent_at'), supabase.from('item_origins').select('item_id, from_id, created_at'), supabase.from('push_subscriptions').select('endpoint, mute, created_at')]); return { ...must(all), ...must(chats), place_photos: shots.data || [], place_links: links.data || [], reminders: rem.data || [], item_origins: org.data || [], notification_phones: phones.data || [] }; },
    async deleteAccount() {
      // Photos, voice notes and files first: once the account is gone nobody could remove them.
      for (let last = null; ;) {
        const mine = must(await supabase.rpc('my_uploads')) || [];
        if (!mine.length) break;
        if (mine[0].path === last) throw new Error('files_left'); // not removed: stop, and keep the account so they can retry
        last = mine[0].path;
        for (const bucket of new Set(mine.map(f => f.bucket))) {
          const paths = mine.filter(f => f.bucket === bucket).map(f => f.path);
          for (let k = 0; k < paths.length; k += 100) must(await supabase.storage.from(bucket).remove(paths.slice(k, k + 100)));
        }
      }
      must(await supabase.rpc('delete_my_account'));
      await supabase.auth.signOut({ scope: 'local' });
    },
    async signOut() { const { currentSub, turnOff } = await import('./push.js'); if (await currentSub()) await turnOff(this); await supabase.auth.signOut(); },
    // ---- notifications on this phone, and reminders ----
    async savePush({ endpoint, p256dh, auth, mute = [] }) { return must(await supabase.rpc('save_push', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_mute: mute })); },
    async dropPush(endpoint) { return must(await supabase.rpc('drop_push', { p_endpoint: endpoint })); },
    async loadReminders() { const { data, error } = await supabase.from('reminders').select('item_id, remind_at, sent_at'); if (error) { console.error(error); return []; } return data || []; },
    async setReminder(itemId, at) { return must(await supabase.rpc('set_reminder', { p_item: itemId, p_at: new Date(at).toISOString() })); },
    async dropReminder(itemId) { must(await supabase.from('reminders').delete().eq('item_id', itemId).eq('owner_id', me)); return true; },

    // ---- synchronisation ----------------------------------------------------
    // Change events are filtered by RLS on the server; on any change we
    // re-read the affected area so state always matches what we may see.
    // Live changes from the database. The phone drops the socket in the background and networks
    // come and go: every time the channel is (re)joined we tell the app, so it can catch up on
    // what it missed; if the channel fails we rejoin with a growing pause.
    subscribe(onChange, onLive = () => {}) {
      const tables = ['items', 'collections', 'connections', 'world_shares', 'world_share_collections',
        'thoughts', 'worlds', 'world_members', 'world_items', 'profiles', 'asks', 'ask_recipients', 'ask_messages', 'direct_messages', 'reactions', 'gift_claims', 'world_messages', 'message_reactions', 'world_plans', 'world_proposals', 'world_votes', 'world_expenses', 'world_availability', 'world_dates', 'world_budgets'];
      let channel = null; let retry = null; let wait = 1000; let stopped = false;
      const join = () => {
        if (stopped) return;
        channel = supabase.channel(`sync:${me}:${Date.now()}`);
        tables.forEach(table => channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange(table)));
        channel.subscribe(status => {
          if (status === 'SUBSCRIBED') { wait = 1000; onLive(); }
          else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status) && !stopped) {
            clearTimeout(retry);
            retry = setTimeout(() => { const old = channel; channel = null; supabase.removeChannel(old).finally(join); }, wait);
            wait = Math.min(wait * 2, 30000);
          }
        });
      };
      join();
      return () => { stopped = true; clearTimeout(retry); if (channel) supabase.removeChannel(channel); };
    },
  };
}

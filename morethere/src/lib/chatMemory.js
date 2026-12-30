// The memory you two (or your group) are making while you talk: the photos and videos with their words, the places you
// name, the trips you make. Read on the phone, with fixed rules and no AI, and shown on your map only: each entry comes
// from a chat, and only who is in that chat has it. When it is not clear where, it is not on the map.
import { analyse, fold } from './text.js';
import { isYes, isNo, isTentative, isQuestion, isCancel } from './todo.js';
import { placeOf } from './crossings.js';
import { pinsOf, cityOfAddress, spotsOf } from './going.js';

const HOUR = 3600e3;
export const NO_WORDS = /^(📷 Foto|🎬 Video|🎤 Messaggio vocale)$/;
/** The words under a photo or a video, '' when there are none. */
export const captionOf = m => (m?.media_path && !NO_WORDS.test(m.body || '') ? m.body || '' : '');
const HERE = /(^|[^a-z])(siamo|sono|eccoci|eccomi|arrivat[oaie]|atterrat[oaie]|sbarcat[oaie])( (appena|finalmente|ora|adesso|gia|arrivat[oaie]|atterrat[oaie]|qui|in vacanza|in gita|tutti))* (a|ad|in) $/;
const TRIP = /(^|[^a-z])(andiamo|andremo|andro|andate|vado|vai|vieni|venite|vengo|parto|partiamo|partiremo|torno|torniamo|tornati|tornat[oae]|andat[oaie]|stat[oaie]|eravamo|ero|portiamo|porto|volo|voliamo|ci vediamo|vediamoci|vacanza|vacanze|weekend|gita|viaggio|vorrei andare|voglio andare|vogliamo andare|dormiamo|sciare|sciamo)( [a-z']+){0,3} (a|ad|in|per) $/;
const NOT = /(^|[^a-z])(non|mai|neanche|nemmeno|senza|se)([^a-z]|$)/;

/** What a sentence says about being somewhere: { city, here } or null. «Hai visto Milano ieri?» says nothing. */
export function tripIn(text, known = []) {
  for (const part of String(text || '').replace(/https?:\S+/g, '').split(/[\n.!?;]+/)) {
    const city = placeOf({ title: part }, known); if (!city) continue;
    const t = fold(part).replace(/\s+/g, ' ').trim(); const at = t.indexOf(fold(city)); const before = t.slice(0, at);
    if (at < 0 || NOT.test(before)) continue;
    if (HERE.test(before)) return { city, here: true }; if (TRIP.test(before)) return { city, here: false };
  }
  return null;
}
/** The city of a photo: said before sending; in its words; where its sender is; where they had just said they were. '' = nobody says. */
export function cityOfPhoto(m, { known = [], here = '', said = '' } = {}) {
  if (m.place != null) return String(m.place).split(',')[0].trim();
  const words = captionOf(m); const pin = pinsOf(m.body)[0];
  return (pin && (placeOf({ title: pin.address }, known) || cityOfAddress(pin.address))) || (words && placeOf({ title: words }, known)) || String(here || '').split(',')[0].trim() || said || '';
}

/**
 * Everything one chat remembers about places.
 * @param timeline [{ kind, from, at, m }] oldest first
 * @param opts { known: cities you and friends are in or going to, where: (person, time) => city they had said they were in }
 * @returns [{ key, kind: 'photo'|'video'|'spot'|'trip', city, at, from, title, m, url?, address? }]
 */
export function memoriesIn(timeline, { known = [], where = () => '' } = {}) {
  const out = []; const said = {}; let topic = null; let asked = null;
  for (const x of timeline || []) {
    if (x.kind !== 'msg' || !x.m || x.m.forwarded || x.m.media_kind === 'audio') continue;
    const m = x.m; const at = +new Date(x.at); const photo = !!m.media_path; const words = photo ? captionOf(m) : m.body || '';
    const a = analyse(words); const base = { at, from: x.from, m };
    // A yes makes real what was asked: «Andiamo ad Aprica?» «Sì!»
    if (asked && x.from !== asked.from && at - asked.at < 24 * HOUR && !isQuestion(words)) { if (isNo(a)) asked = null; else if (isYes(a) && !isTentative(a)) { out.push(...asked.found); asked = null; } }
    if (isCancel(words)) { asked = null; for (let k = out.length - 1; k >= 0 && at - out[k].at < 48 * HOUR; k--) if (out[k].kind === 'trip') out.splice(k, 1); continue; }
    const trip = tripIn(words, known); const named = placeOf({ title: words.replace(/https?:\S+/g, '') }, known);
    if (named) topic = { city: named, at };
    if (trip?.here && !isQuestion(words)) said[x.from] = { city: trip.city, at };
    const near = topic && at - topic.at < 12 * HOUR ? topic.city : where(x.from, at) || '';
    const found = [];
    for (const [k, p] of pinsOf(words).entries()) { const city = placeOf({ title: p.address }, known) || cityOfAddress(p.address) || named || near; if (city) found.push({ ...base, key: `${m.id}:p${k}`, kind: 'spot', city, title: p.name, url: p.url, address: p.address }); }
    if (!found.length) for (const [k, name] of spotsOf(words).entries()) { const city = placeOf({ title: name }, known) || named || near; if (city) found.push({ ...base, key: `${m.id}:s${k}`, kind: 'spot', city, title: name }); }
    if (photo) {
      const s = said[x.from]; const city = cityOfPhoto(m, { known, here: where(x.from, at), said: s && at - s.at < 12 * HOUR ? s.city : '' });
      if (city) out.push({ ...base, key: m.id, kind: m.video_path ? 'video' : 'photo', city, title: words });
      if (m.place !== '') out.push(...found.map(f => ({ ...f, city: city || f.city }))); // kept off the map: its words too
      continue;
    }
    if (trip && !found.length) found.push({ ...base, key: `${m.id}:t`, kind: 'trip', city: trip.city, title: words.replace(/https?:\S+/g, '').trim() });
    if (!found.length || NOT.test(a.plain)) continue;
    if (isQuestion(words)) asked = { from: x.from, at, found }; else out.push(...found);
  }
  return out;
}
/** Newest first, each place once; the words about a trip only when they are the last of that chat for that city. */
export function tidy(list) {
  const seen = new Set();
  return [...list].sort((p, q) => q.at - p.at).filter(x => { const k = x.kind === 'spot' ? `s:${fold(x.city)}:${fold(x.title)}` : x.kind === 'trip' ? `t:${x.chat || ''}:${fold(x.city)}` : x.key; if (seen.has(k)) return false; seen.add(k); return true; });
}

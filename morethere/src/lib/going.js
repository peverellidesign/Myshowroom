// «Ci voglio andare»: when you choose a place, in a chat or with ✈️ / 📌, it goes by itself into the collection of its
// city, and from there into the story on the map. No AI: the words you wrote, read on the phone. When it is not clear
// which place or which city, nothing happens.
import { analyse, fold } from './text.js';
import { isYes, isNo, isTentative, isQuestion, isPlan, isCancel, whenOf } from './todo.js';
import { placeOf, groupOfPlace } from './crossings.js';

const HOUR = 3600e3;
const GO = /(^|[^a-z])(ci (andiamo|vado|vengo|voglio andare|vogliamo andare|vorrei andare|andrei|andremo|andro|sto|vediamo li)|andiamoci|andarci|(lo|la|li|le) (provo|proviamo|prenoto|prenotiamo)|prenoto io|proviamol[oaie]|confermo|confermat[oa]|prenotat[oa]|aggiudicat[oa])([^a-z]|$)|^andiamo\s*[!.]*$/;
const NOT = /(^|[^a-z])(non|mai|neanche|nemmeno|peccato|se)([^a-z]|$)/;
const PIN = /📍\s*([^\n📍?!]{2,80})/gu;
const MAPS = /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=([^\s&]+)/g;
const COUNTRY = /^(italia|italy|svizzera|francia|spagna|portogallo|germania|austria|grecia|regno unito|giappone|stati uniti|lombardia|piemonte|veneto|toscana|lazio|sicilia|sardegna|puglia|campania|liguria|valle d'aosta|trentino-alto adige|friuli-venezia giulia|emilia-romagna|umbria|marche|abruzzo|molise|basilicata|calabria)$/i;

/** The city of an address («Via Roma 3, Aprica, Italia» → Aprica). */
export function cityOfAddress(address) {
  const parts = String(address || '').split(',').map(p => p.replace(/\b\d{4,6}\b/g, '').replace(/\([^)]*\)/g, '').trim()).filter(p => p && !/\d/.test(p) && !COUNTRY.test(p));
  const last = parts.pop() || ''; return /^(via|viale|corso|piazza|piazzale|strada|largo|vicolo|rue|calle|rua|avenida)\s/i.test(last) ? '' : last;
}
/** The places written with 📍 in a message, each with the link that opens it in the maps. */
export function pinsOf(body) {
  const text = String(body || ''); const links = [...text.matchAll(MAPS)].map(m => { let q = ''; try { q = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch { /* not a link of ours */ } return { url: m[0], q }; });
  return links.filter(l => l.q && [...text.matchAll(PIN)].some(p => fold(p[1]).startsWith(fold(l.q.split(',')[0])))).map(l => { const [name, ...rest] = l.q.split(','); return { name: name.trim(), address: rest.join(',').trim(), url: l.url }; });
}

const KIND = 'osteria|trattoria|taverna|taberna|cervejaria|brasserie|ristorante|pizzeria|enoteca|birreria|bistrot|locanda|agriturismo|rifugio|malga|baita|hotel|albergo|ostello|resort|pasticceria|gelateria|panificio|caffetteria|caffe|bar|pub|museo|galleria|pinacoteca|fondazione|teatro|castello|villa|palazzo|basilica|duomo|chiesa|santuario|abbazia|parco|giardino|giardini|lago|cascata|cascate|spiaggia|cala|passo|monte|terme|mercato|libreria|stadio|torre|ponte|miradouro';
const SPOT = new RegExp(`(^|[^\\p{L}])((?:${KIND.replace('caffe|', 'caff[eè]|')})(?:\\s+(?:d[aei]|d[aei]l|d[aei]lla|d[aei]lle|dello|dallo|degli|dei|di|al|alla|ai|il|la|lo|le|de|do|dos|das|du|des|el|los|san|santa|e|&))*(?:\\s+(?:d[’']|dell[’']|all[’']|l[’'])?\\p{Lu}[\\p{L}\\p{N}’'-]*)+)`, 'giu');
/** The places named in a sentence: a kind and its own name («il rifugio Cristina», «Osteria del Lupo»). «Un bar» is no place. */
export function spotsOf(text) {
  const out = [];
  const src = String(text || '').replace(/https?:\S+/g, ' '); const re = new RegExp(SPOT.source, SPOT.flags); let m;
  while ((m = re.exec(src))) {
    // The flag that ignores capitals would take any word: the name needs a real one after its kind.
    const words = m[2].split(/\s+/); let end = 0; for (let k = 1; k < words.length; k++) { if (/^(?:\p{Ll}+[’'])?\p{Lu}/u.test(words[k])) end = k; else if (!/^(d[aei]l?l?[aeo]?|degli|dei|di|al|alla|ai|il|la|lo|le|de|do|dos|das|du|des|el|los|san|santa|e|&)$/i.test(words[k])) break; }
    const name = words.slice(0, end + 1).join(' '); re.lastIndex = m.index + m[1].length + name.length; if (!end) continue; // the next place may be in the same breath
    const nice = name[0].toUpperCase() + name.slice(1);
    if (!out.some(o => fold(o) === fold(nice))) out.push(nice);
  }
  return out;
}
/**
 * What was chosen in a chat: a discovery or a 📍 one person proposed and another said yes to. A yes counts when it says so
 * («ci andiamo», «confermo»), or answers a question or a plan («Sabato?» «Sì»). Several proposals together and no name: nothing.
 * @returns [{ key, at, from, by, thought?, pin?, text, when }]
 */
export function chosenIn(timeline, { reacts = [], tz } = {}) {
  const props = []; const out = []; let topic = null;
  const open = (before, by) => props.filter(p => !p.done && p.at < before && before - p.at < 24 * HOUR && (p.from !== by || (p.asked && p.asked !== by)));
  const choose = (p, by, at) => { p.done = true; p.by = by; p.chosenAt = at; out.push(p); };
  for (const x of timeline || []) {
    const at = +new Date(x.at);
    if (x.kind === 'disc') { const m = x.t.message || ''; props.push({ key: `t:${x.t.id}`, at, from: x.from, asked: isQuestion(m) || isPlan(m) ? x.from : null, thought: x.t, text: m, when: whenOf(m, at, tz), name: x.t.item?.title || x.t.item_title || '' }); continue; }
    if (x.kind !== 'msg' || !x.m?.body || x.m.forwarded || x.m.media_kind === 'audio') continue;
    const a = analyse(x.m.body); const pins = pinsOf(x.m.body);
    if (pins.length) { const words = x.m.body.replace(/https?:\S+/g, ''); pins.forEach((pin, k) => props.push({ key: `m:${x.m.id}:${k}`, msgId: String(x.m.id), at, from: x.from, asked: x.from, pin, text: words, when: whenOf(words, at, tz), name: pin.name })); continue; }
    if (isCancel(x.m.body)) { const last = out[out.length - 1]; if (last && at - last.chosenAt < 24 * HOUR) out.pop(); else props.filter(p => !p.done && at - p.at < 24 * HOUR).forEach(p => { p.done = true; }); continue; }
    const talk = x.m.body.replace(/https?:\S+/g, ''); const city = placeOf({ title: talk }); if (city) topic = { city, at };
    const spots = (isQuestion(talk) || isPlan(talk)) && !NOT.test(a.plain) && !isCancel(talk) ? spotsOf(talk) : [];
    if (spots.length) { // «Sabato andiamo al rifugio Cristina?»: the place is in the words, no need to send it as a discovery
      spots.forEach((name, k) => { const near = placeOf({ title: name }) || city || (topic && at - topic.at < 12 * HOUR ? topic.city : ''); props.push({ key: `m:${x.m.id}:s${k}`, msgId: String(x.m.id), at, from: x.from, asked: x.from, pin: { name, address: near, url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, near].filter(Boolean).join(', '))}` }, text: talk, when: whenOf(talk, at, tz), name }); });
      continue;
    }
    const q = isQuestion(x.m.body); const go = GO.test(a.plain) && !NOT.test(a.plain) && !isTentative(a);
    if (q || (!go && isPlan(x.m.body))) { // «Ci andiamo sabato?» after a proposal: now it waits for the other's yes
      const last = props.filter(p => !p.done && at - p.at < 24 * HOUR).pop(); if (last) { last.asked = x.from; last.when = whenOf(x.m.body, at, tz) || last.when; last.text += ` ${x.m.body}`; last.askId = String(x.m.id); }
      continue;
    }
    const cand = open(at, x.from); if (!cand.length) continue;
    if (isNo(a)) { cand[cand.length - 1].done = true; continue; }
    if (!go && !(isYes(a) && !isTentative(a) && !NOT.test(a.plain))) continue;
    let fit = x.m.reply_to ? cand.filter(p => p.msgId === String(x.m.reply_to) || p.askId === String(x.m.reply_to)) : cand;
    if (!fit.length) fit = cand;
    if (!go) fit = fit.filter(p => p.asked && p.asked !== x.from);
    const named = fit.filter(p => fold(p.name).split(/[^a-z0-9]+/).some(w => w.length >= 5 && a.plain.includes(w)));
    if (named.length) fit = named; else { const last = fit[fit.length - 1]; fit = fit.filter(p => last.at - p.at < 2 * 60e3); }
    if (fit.length === 1) { fit[0].when = whenOf(x.m.body, at, tz) || fit[0].when; choose(fit[0], x.from, at); }
  }
  // 👍 on the message that proposed the place, or asked about it.
  for (const r of reacts) { if (r.emoji !== '👍') continue; const p = props.find(y => !y.done && (y.msgId === String(r.direct_id || r.group_id) ? y.from !== r.user_id : y.askId === String(r.direct_id || r.group_id) && y.asked !== r.user_id)); if (p) choose(p, r.user_id, +new Date(r.created_at || p.at)); }
  return out.map(p => ({ key: p.key, at: p.chosenAt, from: p.from, by: p.by, thought: p.thought, pin: p.pin, text: p.text, when: p.when }));
}

/**
 * The city of something you want to go to: written in it, in its address, in the words around it; else the place you are
 * in or going to (`near`), only for somewhere to go. '' when nobody says it.
 */
export function cityOf({ title = '', note = '', collection = '', category = '', address = '', text = '' }, { near = '', known = [] } = {}) {
  const extra = [near, ...known].filter(Boolean);
  return placeOf({ title }, extra) || cityOfAddress(address) || placeOf({ title: collection }, extra) || placeOf({ title: text }, extra) || placeOf({ title: String(note).slice(0, 200) }, extra)
    || (near && (category === 'Luoghi' || address || groupOfPlace({ title })) ? String(near).split(',')[0].trim() : '');
}
/** Your collection for a city: with its name, or that names it («Weekend ad Aprica»). */
export const collectionFor = (rows, city) => { const c = fold(city); return (rows || []).find(r => fold(r.name.trim()) === c) || (rows || []).find(r => fold(placeOf({ title: r.name }, [city])) === c) || null; };
/** Collections that say nothing about where: a place leaves them for its city's one. The others you chose yourself. */
export const LOOSE = ['idee', 'viaggi', 'posti da provare'];

// T01–T24: «Da fare» scenarios from the quality brief, plus the threshold checks around each window.
// Each case runs on an engine (the current src/lib/todo.js or the baseline copy) and returns
// { pass, observed }, so the same inputs can be compared before and after.
import { conv, todoState, local, civilIso, ME, A, B, TZ } from './harness.mjs';

const j = x => JSON.stringify(x);
const st = (T, msgs, o = {}) => { const { tl, now } = conv(msgs, o); return todoState(T, tl, ME, o.now ?? now); };

/** Rows as the app builds them: todoRows when the engine has it, else the old inline logic of App.jsx. */
export function appRows(T, tl, now, { fresh = 0, person = { id: A }, name = 'A' } = {}) {
  if (T.todoRows) {
    const analysis = T.analyzeChat(tl, ME, { now, tz: TZ });
    const lastFresh = fresh ? [...tl].reverse().find(x => x.kind === 'msg' && x.from !== ME) : null;
    return T.todoRows({ analysis, person, name, fresh, lastFresh, now, tz: TZ });
  }
  const out = []; const p = person; const after = T.sinceMyLast(tl, ME); const q = T.openQuestion(tl, ME);
  const lastMsg = [...after].reverse().find(x => x.kind === 'msg');
  if (q) out.push({ key: 'q' + p.id, kind: 'reply', p, pri: 4 + (fresh ? 0.5 : 0), at: q.at, sub: q.m.body });
  else if (fresh && lastMsg) out.push({ key: 'n' + p.id, kind: 'new', p, pri: 3, at: lastMsg.at, sub: lastMsg.m.body });
  const date = T.latestPlan(tl, now);
  if (date) out.push({ key: 'd' + p.id, kind: 'date', p, pri: 3.5, at: date.at, keep: true, sub: date.m.body });
  const prom = T.openPromise(tl, ME, now);
  if (prom) out.push({ key: 'pr' + p.id, kind: 'promise', p, pri: 3.6, at: prom.at, sub: prom.m.body });
  return out;
}
const tick = rows => Object.fromEntries(rows.map(r => [r.key, { sig: String(r.sig ?? r.at ?? '') }]));

export const TODO_CASES = [
  { id: 'T01', title: 'richiesta, poi auguri: resta aperta', run(T) { const s = st(T, [[A, 'Puoi mandarmi il preventivo?'], [ME, 'Buon Natale!']]); return { pass: s.questions.length === 1 && /preventivo/.test(s.questions[0]), observed: j(s.questions) }; } },
  { id: 'T02', title: '«Ci sei domani?» → «Sì»: risolta', run(T) { const s = st(T, [[A, 'Ci sei domani?'], [ME, 'Sì']]); const rule = s.all?.find(c => c.type === 'question')?.rule; return { pass: s.questions.length === 0 && (rule == null || rule === 'answer-yesno'), observed: `${j(s.questions)} ${rule ?? ''}` }; } },
  { id: 'T03', title: 'due domande, risposta all’orario: resta il PDF', run(T) { const s = st(T, [[A, 'Mi mandi il PDF? E a che ora arrivi?'], [ME, 'Alle 19']]); return { pass: s.questions.length === 1 && /pdf/.test(s.questions[0]) && !/ora/.test(s.questions[0]), observed: j(s.questions) }; } },
  { id: 'T04', title: 'grazie in anticipo e foto del pranzo: promessa aperta', run(T) { const s = st(T, [[ME, 'Ti mando il contratto'], [A, 'Grazie in anticipo'], [ME, '', { media_path: 'u/pranzo.jpg', media_kind: 'image' }]]); return { pass: s.promises.length === 1, observed: j(s.promises) }; } },
  { id: 'T05', title: 'contratto e listino: il PDF del contratto lascia il listino', run(T) {
    const s1 = st(T, [[ME, 'Ti mando il contratto e il listino'], [ME, '', { file_path: 'u/contratto.pdf', file: 'contratto.pdf' }]]);
    const s2 = st(T, [[ME, 'Ti mando il contratto e il listino'], [ME, '', { file_path: 'u/contratto.pdf', file: 'contratto.pdf' }], [ME, '', { file_path: 'u/listino.pdf', file: 'listino.pdf' }]]);
    return { pass: s1.promises.length === 1 && j(s1.promises[0].remaining) === j(['listino']) && s2.promises.length === 0, observed: `${j(s1.promises)} → ${j(s2.promises)}` }; } },
  { id: 'T06', title: 'negazione, passato, condizionale: nessuna promessa', run(T) { const r = ['Non ti mando niente', 'Ti ho già mandato tutto', 'Se riesco forse te lo mando'].map(t => st(T, [[ME, t]]).promises.length); return { pass: r.every(n => n === 0), observed: j(r) }; } },
  { id: 'T07', title: 'offerta interrogativa: nessuna promessa', run(T) { const s = st(T, [[ME, 'Ti giro il link?']]); return { pass: s.promises.length === 0, observed: j(s.promises) }; } },
  { id: 'T08', title: 'cena domani alle 8 → forse → sì confermo', run(T) {
    const m = [[A, 'Ti va di cenare domani alle 8?'], [ME, 'Forse'], [ME, 'Sì, confermo']];
    const steps = [1, 2, 3].map(n => st(T, m.slice(0, n)));
    const when = steps.map(s => s.plans[0]?.when); const acc = steps.map(s => s.plans[0]?.accepted);
    const pass = when.every(w => w === '2026-12-26T20:00') && acc[0] && !acc[0].includes(ME) && !acc[1].includes(ME) && acc[2].includes(ME);
    return { pass: !!pass, observed: `${j(when)} accettato da me: ${j(acc.map(a => a ? a.includes(ME) : null))}` }; } },
  { id: 'T09', title: 'cena alle 20 → facciamo alle 21: un piano aggiornato', run(T) { const s = st(T, [[A, 'Cena domani alle 20'], [ME, 'Facciamo alle 21 invece']]); return { pass: s.plans.length === 1 && s.plans[0].when === '2026-12-26T21:00', observed: j(s.plans.map(p => p.when)) }; } },
  { id: 'T10', title: 'cena, tennis, salta il tennis: resta la cena', run(T) { const s = st(T, [[A, 'Cena domani alle 20'], [A, 'Tennis domenica alle 10 di mattina'], [A, 'Salta il tennis']]); return { pass: s.plans.length === 1 && s.plans[0].when === '2026-12-26T20:00', observed: j(s.plans.map(p => p.when)) }; } },
  { id: 'T11', title: '«Non annulliamo la cena, confermata»: resta attiva', run(T) { const s = st(T, [[A, 'Cena domani alle 20'], [A, 'Non annulliamo la cena, confermata']]); return { pass: s.plans.length === 1 && s.plans[0].when === '2026-12-26T20:00', observed: j(s.plans.map(p => p.when)) }; } },
  { id: 'T12', title: 'stanco, 20,30 €, versione 12.1: nessun appuntamento', run(T) { const r = ['Oggi sono stanco', 'Ho pagato 20,30 €', 'La versione 12.1 è uscita', 'Ho pagato 20.30 €'].map(t => st(T, [[A, t]]).plans.length); return { pass: r.every(n => n === 0), observed: j(r) }; } },
  { id: 'T13', title: '«?» in un link non è una domanda', run(T) { const r = [T.isQuestion('Guarda https://example.org/a?x=1'), T.isQuestion('Ci vai? https://example.org/a?x=1')]; return { pass: r[0] === false && r[1] === true, observed: j(r) }; } },
  { id: 'T14', title: '07:00 di mattina resta mattina', run(T) { const s = st(T, [[A, 'Domani alle 07:00 di mattina partiamo']]); return { pass: s.plans[0]?.when === '2026-12-26T07:00', observed: j(s.plans.map(p => p.when)) }; } },
  { id: 'T15', title: '«alle otto» alle 14 → oggi alle 20', run(T) { const s = st(T, [[A, 'Ci vediamo alle otto']]); return { pass: s.plans[0]?.when === '2026-12-25T20:00' && s.label === 'Oggi alle 20:00', observed: `${j(s.plans.map(p => p.when))} ${s.label}` }; } },
  { id: 'T16', title: 'scritto il 31/12 alle 23:50, aperto il 1/1 alle 9', run(T) { const s = st(T, [[A, 'Domani a cena alle 20']], { start: '2026-12-31T23:50', now: +new Date(local('2027-01-01T09:00')) }); return { pass: s.plans[0]?.when === '2027-01-01T20:00' && s.label === 'Oggi alle 20:00', observed: `${j(s.plans.map(p => p.when))} ${s.label}` }; } },
  { id: 'T17', title: '31/02: nessuna data inventata', run(T) { const s = st(T, [[A, 'Cena il 31/02 alle 20']]); return { pass: s.plans.every(p => p.when === null) && s.label === '', observed: `${j(s.plans.map(p => p.when))} «${s.label}»` }; } },
  { id: 'T18', title: 'cambio dell’ora: 29 marzo alle 9 locali', run(T) { const s = st(T, [[A, 'Domani alle 09:00 riunione']], { start: '2026-03-28T12:00' }); const r = T.analyzeChat ? T.analyzeChat(conv([[A, 'Domani alle 09:00 riunione']], { start: '2026-03-28T12:00' }).tl, ME, { tz: TZ, now: +new Date(local('2026-03-28T12:05')) }).plans[0]?.when?.date?.toISOString() : null; return { pass: s.plans[0]?.when === '2026-03-29T09:00' && (r == null || r === '2026-03-29T07:00:00.000Z'), observed: `${j(s.plans.map(p => p.when))} ${r ?? ''}` }; } },
  { id: 'T19', title: 'promessa citata: non è mia', run(T) { const a = st(T, [[A, 'Luca ha scritto “ti mando il file”']]); const b = st(T, [[ME, 'Luca ha scritto “ti mando il file”']]); return { pass: a.promises.length === 0 && b.promises.length === 0, observed: j([a.promises.length, b.promises.length]) }; } },
  { id: 'T20', title: 'gruppo: B conferma, io leggo', run(T) {
    const { tl, now } = conv([[A, 'Cena domani alle 20?'], [B, 'Sì, confermo']]);
    if (!T.analyzeChat) return { pass: false, observed: 'non distingue chi ha accettato' };
    const p = T.analyzeChat(tl, ME, { now, tz: TZ }).plans[0]; const unreadBefore = T.unreadCount(tl, ME, null); const unreadAfter = T.unreadCount(tl, ME, new Date(now).toISOString());
    const stillThere = T.analyzeChat(tl, ME, { now, tz: TZ }).plans.length;
    return { pass: !!p && p.accepted.has(B) && !p.accepted.has(ME) && unreadBefore === 2 && unreadAfter === 0 && stillThere === 1, observed: `accettato da ${j([...(p?.accepted || [])])}, non letti ${unreadBefore}→${unreadAfter}, piano dopo la lettura: ${stillThere}` }; } },
  { id: 'T21', title: 'stesso orario, uno spuntato, reinvio con lo stesso ID', run(T) {
    const at = local('2026-12-25T14:00');
    const base = [{ kind: 'msg', from: A, at, m: { id: 'x1', body: 'Mi mandi il PDF?' } }, { kind: 'msg', from: A, at, m: { id: 'x2', body: 'Mi giri il link?' } }];
    const now = +new Date(at) + 5 * 60e3;
    const rows1 = appRows(T, base, now);
    // Tick the first one (by its own key when the engine has per-item keys).
    const first = T.todoRows ? T.todoRows({ analysis: { questions: T.analyzeChat(base, ME, { now, tz: TZ }).questions.filter(q => q.msgId === 'x1') }, person: { id: A }, name: 'A', now, tz: TZ }) : rows1;
    const done = tick(first);
    const again = [...base, { ...base[1] }];
    const rows2 = T.groupTodos(appRows(T, again, now), done, now);
    const shown = rows2.flatMap(r => [r, ...r.more]);
    return { pass: shown.length === 1 && /link/i.test(shown[0].sub), observed: j(shown.map(r => r.sub)) }; } },
  { id: 'T22', title: 'domanda e promessa: +1, poi solo la promessa', run(T) {
    const m = [[A, 'Hai visto il film che ti ho consigliato?'], [ME, 'Ti mando il listino']];
    const { tl, now } = conv(m); const r1 = T.groupTodos(appRows(T, tl, now), {}, now);
    const { tl: tl2, now: now2 } = conv([...m, [ME, 'Sì, bellissimo']]); const r2 = T.groupTodos(appRows(T, tl2, now2), {}, now2);
    return { pass: r1.length === 1 && r1[0].kind === 'reply' && r1[0].more.length === 1 && r2.length === 1 && r2[0].kind === 'promise' && r2[0].more.length === 0, observed: `${r1.map(r => `${r.kind}+${r.more.length}`)} → ${r2.map(r => `${r.kind}+${r.more.length}`)}` }; } },
  { id: 'T23', title: 'consiglio di 11 giorni sopravvive, messaggio no', run(T) {
    const now = +new Date(local('2026-12-25T14:00')); const old = new Date(now - 11 * 864e5).toISOString();
    const rows = T.groupTodos([{ key: 'ask1', kind: 'ask', p: { id: A }, pri: 5, at: old, keep: true }, { key: 'n:1', kind: 'new', p: { id: B }, pri: 3, at: old }], {}, now);
    return { pass: rows.length === 1 && rows[0].key === 'ask1', observed: j(rows.map(r => r.key)) }; } },
  { id: 'T24', title: '«Sentiamoci in settimana», «Vediamo come va»', run(T) { const r = ['Sentiamoci in settimana', 'Vediamo come va'].map(t => st(T, [[A, t]]).plans.length); return { pass: r.every(n => n === 0), observed: j(r) }; } },
];

// Thresholds: just before, at, and just after each window (fake clock).
export const TODO_EDGES = [
  { id: 'T-E1', title: '3 ore dopo l’appuntamento', run(T) {
    const { tl } = conv([[A, 'Cena domani alle 20']]); const at20 = +new Date(local('2026-12-26T20:00'));
    const r = [-1, 0, 1].map(d => T.latestPlan(tl, at20 + 3 * 3600e3 + d * 60e3, 4, { tz: TZ }) ? 1 : 0);
    return { pass: j(r) === j([1, 1, 0]), observed: j(r) }; } },
  { id: 'T-E2', title: 'fine giornata per un piano senza ora', run(T) {
    const { tl } = conv([[A, 'Cena domani da me']]); const end = +new Date(local('2026-12-27T00:00'));
    const r = [-60e3, -1, 1].map(d => T.latestPlan(tl, end + d, 4, { tz: TZ }) ? 1 : 0);
    return { pass: j(r) === j([1, 1, 0]), observed: j(r) }; } },
  { id: 'T-E3', title: '4 giorni per un piano senza data', run(T) {
    const { tl } = conv([[A, 'Cena il 31/02 da me']]); const t0 = +new Date(tl[0].at);
    const r = [-1, 0, 1].map(d => T.latestPlan(tl, t0 + 4 * 864e5 + d * 60e3, 4, { tz: TZ }) ? 1 : 0);
    return { pass: r[0] === 1 && r[2] === 0, observed: j(r) }; } },
  { id: 'T-E4', title: '3 giorni per una promessa', run(T) {
    const { tl } = conv([[ME, 'Ti mando il link']]); const t0 = +new Date(tl[0].at);
    const r = [-1, 0, 1].map(d => T.openPromise(tl, ME, t0 + 3 * 864e5 + d * 60e3) ? 1 : 0);
    return { pass: r[0] === 1 && r[2] === 0, observed: j(r) }; } },
  { id: 'T-E5', title: '10 giorni per le righe senza keep', run(T) {
    const now = +new Date(local('2026-12-25T14:00'));
    const r = [-1, 0, 1].map(d => T.groupTodos([{ key: 'n', p: { id: A }, pri: 3, at: new Date(now - 10 * 864e5 - d * 60e3).toISOString() }], {}, now).length);
    return { pass: r[0] === 1 && r[2] === 0, observed: j(r) }; } },
  { id: 'T-E6', title: '36 ore: «presto» sale in cima', run(T) {
    if (!T.todoRows) return { pass: false, observed: 'non misurabile nella versione iniziale (calcolo dentro App.jsx)' };
    const { tl } = conv([[A, 'Cena il 28/12 alle 20']]); const at = +new Date(local('2026-12-28T20:00'));
    const pri = d => T.todoRows({ analysis: T.analyzeChat(tl, ME, { now: at - 36 * 3600e3 + d, tz: TZ }), person: { id: A }, name: 'A', now: at - 36 * 3600e3 + d, tz: TZ }).find(r => r.kind === 'date')?.pri;
    const r = [pri(-60e3), pri(0), pri(60e3)];
    return { pass: j(r) === j([3.5, 4.2, 4.2]), observed: j(r) }; } },
  { id: 'T-E7', title: '30 giorni di ricerca', run(T) {
    const { tl } = conv([[A, 'Concerto il 30/01 alle 21']]); const t0 = +new Date(tl[0].at);
    const r = [29, 31].map(d => T.latestPlan(tl, t0 + d * 864e5, 4, { tz: TZ }) ? 1 : 0);
    return { pass: j(r) === j([1, 0]), observed: j(r) }; } },
  { id: 'T-E8', title: '14 giorni per i viaggi, precedenza dei consigli, bonus non letto', run(T) {
    if (!T.todoRows) return { pass: false, observed: 'non misurabile nella versione iniziale (calcolo dentro App.jsx)' };
    const now = +new Date(local('2026-12-25T14:00')); const trip = d => T.todoRows({ analysis: { questions: [], promises: [], plans: [] }, person: { id: A }, name: 'A', now, trip: { mode: 'going', place: 'Lisbona', starts_on: new Date(now + d).toISOString() } }).length;
    const trips = [trip(14 * 864e5 - 60e3), trip(14 * 864e5 + 60e3)];
    const { tl } = conv([[A, 'Ci sei domani?']]); const rows = f => T.todoRows({ analysis: T.analyzeChat(tl, ME, { now, tz: TZ }), person: { id: A }, name: 'A', fresh: f, lastFresh: tl[0], now, tz: TZ })[0].pri;
    const ask = T.groupTodos([{ key: 'ask', p: { id: A }, pri: 5, at: tl[0].at, keep: true }, ...T.todoRows({ analysis: T.analyzeChat(tl, ME, { now, tz: TZ }), person: { id: A }, name: 'A', fresh: 1, lastFresh: tl[0], now, tz: TZ })], {}, now)[0].key;
    return { pass: j(trips) === j([1, 0]) && rows(0) === 4 && rows(1) === 4.5 && ask === 'ask', observed: `viaggi ${j(trips)}, priorità ${rows(0)}/${rows(1)}, prima riga ${ask}` }; } },
  { id: 'T-E9', title: 'scoperte: non aperte → riga; aperte → nessuna', run(T) {
    if (!T.todoRows) return { pass: false, observed: 'non misurabile nella versione iniziale (calcolo dentro App.jsx)' };
    const r = [[{ id: 's1', created_at: local('2026-12-25T14:00'), item: { title: 'Osteria' } }], []].map(unseen => T.todoRows({ analysis: { questions: [], promises: [], plans: [] }, person: { id: A }, name: 'A', unseen }).filter(x => x.kind === 'disc').length);
    return { pass: j(r) === j([1, 0]), observed: j(r) }; } },
  { id: 'T-E10', title: 'spunte salvate dalla versione precedente restano valide', run(T) {
    if (!T.todoRows) return { pass: true, observed: 'versione iniziale: chiavi originali' };
    const { tl, now } = conv([[A, 'Ci sei domani?']]); const rows = appRows(T, tl, now);
    const legacy = { ['q' + A]: { sig: tl[0].at } };
    return { pass: T.groupTodos(rows, legacy, now).filter(r => r.kind === 'reply').length === 0, observed: 'spunta con chiave q<id> e firma = data del messaggio' }; } },
];
export { civilIso };

// Extra edge cases found while probing (not in the brief).
const states = (T, m) => { const { tl, now } = conv(m); return T.analyzeChat ? T.analyzeChat(tl, ME, { now, tz: TZ }) : null; };
export const TODO_EXTRA = [
  { id: 'T-X1', title: '«Come stai?» → «Bene grazie, tu?» è una risposta', run(T) { const s = st(T, [[A, 'Come stai?'], [ME, 'Bene grazie, tu?']]); return { pass: s.questions.length === 0, observed: j(s.questions) }; } },
  { id: 'T-X2', title: '👍 risponde a una domanda sì/no', run(T) { const s = st(T, [[A, 'Hai ricevuto?'], [ME, '👍']]); return { pass: s.questions.length === 0, observed: j(s.questions) }; } },
  { id: 'T-X3', title: 'chiesta una foto, arriva un PDF: resta aperta', run(T) { const s = st(T, [[A, 'Mi mandi la foto di ieri?'], [ME, '', { file_path: 'u/doc.pdf', file: 'doc.pdf' }]]); return { pass: s.questions.length === 1, observed: j(s.questions) }; } },
  { id: 'T-X4', title: '«Sì, te lo mando dopo» diventa una promessa con l’oggetto della richiesta', run(T) { const s = st(T, [[A, "Mi mandi l'indirizzo?"], [ME, 'Sì, te lo mando dopo']]); return { pass: s.questions.length === 0 && s.promises.length === 1 && (s.promises[0].remaining == null || j(s.promises[0].remaining) === j(['indirizzo'])), observed: `${j(s.questions)} ${j(s.promises)}` }; } },
  { id: 'T-X5', title: '«Anzi facciamo sabato» sposta il piano', run(T) { const s = st(T, [[A, 'Cena venerdì?'], [ME, 'Sì!'], [A, 'Anzi facciamo sabato']]); return { pass: s.plans.length === 1 && s.plans[0].when?.startsWith('2026-12-26'), observed: j(s.plans.map(p => p.when)) }; } },
  { id: 'T-X6', title: 'due domande sì/no e un «Sì» solo: non si chiudono entrambe', run(T) { const s = st(T, [[A, 'Vieni sabato?'], [A, 'Porti il vino?'], [ME, 'Sì']]); return { pass: s.questions.length >= 1, observed: j(s.questions) }; } },
  { id: 'T-X7', title: 'messaggi duplicati dalla sincronizzazione contano una volta', run(T) { const { tl, now } = conv([[A, 'Mi mandi il PDF?']]); const s = todoState(T, [...tl, ...tl, ...tl], ME, now); return { pass: s.questions.length === 1, observed: j(s.questions) }; } },
];

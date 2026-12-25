// Shared helpers for the scenario suites: the same synthetic inputs run on the baseline copy
// (bench/baseline, the code as it was before this work) and on the current code.
import { instantOf, civilOf } from '../../src/lib/civil.js';

export const TZ = 'Europe/Rome';
export const ME = 'me', A = 'a', B = 'b';

/** Local wall time in Rome → ISO instant. '2026-12-25T14:00' */
export const local = (s, tz = TZ) => { const [d, t = '00:00'] = s.split('T'); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return instantOf({ y, m, d: dd, h, mi }, tz).toISOString(); };
export const civilIso = (date, tz = TZ) => { const c = civilOf(date, tz); return `${c.y}-${String(c.m).padStart(2, '0')}-${String(c.d).padStart(2, '0')}T${String(c.h).padStart(2, '0')}:${String(c.mi).padStart(2, '0')}`; };

/**
 * A conversation: [[from, body, extra?], …]; one minute apart from `start` (Rome), unless extra.at is given.
 * Returns { tl, now } with now = last message + `after` minutes.
 */
export function conv(msgs, { start = '2026-12-25T14:00', gap = 1, after = 5, tz = TZ } = {}) {
  const t0 = +new Date(local(start, tz)); let last = t0;
  const tl = msgs.map(([from, body, extra = {}], i) => {
    const at = extra.at ? new Date(extra.at).toISOString() : new Date(t0 + i * gap * 60e3).toISOString();
    last = Math.max(last, +new Date(at));
    const { at: _a, kind = 'msg', ...m } = extra;
    if (kind === 'disc') return { kind, from, at, t: { id: m.id ?? `d${i}`, item: { title: body } } };
    return { kind, from, at, m: { id: m.id ?? `m${i}`, body, ...m } };
  });
  return { tl, now: last + after * 60e3 };
}

/** The state both engines can be asked about. The baseline only knows one open item of each kind. */
export function todoState(T, tl, me, now, tz = TZ) {
  if (T.analyzeChat) {
    const r = T.analyzeChat(tl, me, { now, tz });
    return {
      questions: r.questions.map(q => q.text || q.msg.m?.body), promises: r.promises.map(p => ({ body: p.msg.m?.body, remaining: p.remaining })),
      plans: r.plans.map(p => ({ when: p.when ? civilIso(p.when.date, tz) : null, accepted: [...p.accepted].sort(), acts: p.activities })),
      label: r.plans[0] ? T.whenLabel(r.plans[0].when, now, tz) : '', all: r.all,
    };
  }
  const q = T.openQuestion(tl, me); const pr = T.openPromise(tl, me, now); const pl = T.latestPlan(tl, now);
  return { questions: q ? [q.m.body] : [], promises: pr ? [{ body: pr.m.body, remaining: null }] : [], plans: pl ? [{ when: pl.when ? civilIso(pl.when.date, tz) : null, accepted: null, acts: null }] : [], label: pl ? T.whenLabel(pl.when, now) : '', all: null };
}

/** Deterministic pseudo-random numbers (mulberry32) for generative tests. */
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

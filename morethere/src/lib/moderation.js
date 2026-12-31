// Filter for objectionable text (App Store guideline 1.2), with plain rules and no AI: it runs on the
// phone before anything is sent to other people. It stops hate speech, threats and sexual content about
// minors. Ordinary swearing between friends is not its business: reporting and blocking cover the rest.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// "n3gro" → "negro": digits and signs count as letters only inside a word that has letters.
// (No lookbehind anywhere: iPhones before iOS 16.4 cannot even load a file that contains one.)
const unmask = t => t.replace(/[a-z0-9@$]+/g, w => (/[a-z]/.test(w) ? w.replace(/[013457@$]/g, c => LEET[c]) : w));

const RULES = [
  // Slurs against people for who they are.
  /\b(?:frocio|froci|frocione|ricchione|ricchioni|culattone|culattoni|negraccio|negracci|sporco negro|sporchi negri|negro di merda|negri di merda|zingaro di merda|zingari di merda|ebreo di merda|ebrei di merda|terrone di merda|terroni di merda|mongoloide|mongoloidi)\b/,
  /\b(?:nigger|niggers|faggot|faggots|kike|kikes|tranny|trannies)\b/,
  // Praise of extermination and terrorism.
  /\b(?:heil hitler|sieg heil|gas the jews|morte (?:agli|ai) (?:ebrei|gay|neri|musulmani|cristiani|immigrati)|viva l'?isis)\b/,
  // Threats and incitement to self-harm. "Ti ammazzo" is left out: between friends it is a joke far more
  // often than a threat. The imperatives count only at the start of a sentence ("si sono suicidati" is news).
  /\b(?:ti stupro|vi stupro|ti accoltello|ti sparo in testa|devi morire|kill yourself|i will kill you|i'?ll kill you|i will rape you)\b/,
  /(?:^|[.!?,;:]\s*)(?:ammazzati|suicidati|impiccati|kys)\b/,
  // Sexual content about minors.
  /\b(?:pedoporno\w*|pedopornograf\w*|child porn\w*|kiddie porn)\b/,
];
export function isObjectionable(text) {
  const t = plain(text);
  if (!t.trim()) return false;
  const u = unmask(t);
  return RULES.some(r => r.test(t) || r.test(u));
}

// Everything that other people will read goes through here. Reports are left out on purpose:
// whoever reports an insult must be able to quote it.
export const CHECKED = ['sendDirectMessage', 'sendChatMedia', 'addPlacePhoto', 'sendSpaceMessage', 'forwardMessage', 'sendAskMessage', 'sendThought', 'createAsk', 'answerAsk',
  'addSpaceProposal', 'addSpaceDate', 'addSpaceExpense', 'setSpacePlan', 'saveWorldTask', 'saveWorldDecision', 'createWorld', 'renameWorld', 'updateProfile', 'setTried'];
const texts = v => (typeof v === 'string' ? [v] : v && typeof v === 'object' && !Array.isArray(v) ? Object.values(v).filter(x => typeof x === 'string') : []);
export function withFilter(api) {
  const out = { ...api };
  for (const name of CHECKED) {
    if (typeof api[name] !== 'function') continue;
    out[name] = async (...args) => {
      if (args.flatMap(texts).some(isObjectionable)) throw new Error('objectionable');
      return api[name](...args);
    };
  }
  return out;
}

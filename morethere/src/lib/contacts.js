// «Trova i tuoi amici» from the address book, on the phone. Pure functions, no AI.
// The address book never leaves the phone in clear: only SHA-256 fingerprints of normalized emails and phone
// numbers are sent (to match_contacts), and the database never stores them.
// Tested in tests/scenarios/contacts.scenarios.test.mjs (C01–C07).

/** An email in one shape: trimmed, lower case. Not an email → ''. */
export function normEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) ? e : '';
}

/**
 * A phone number in one international shape (+39…), as the database fingerprints it. Italian numbers
 * without prefix get +39 (mobile 3xx and landline 0x); 00 becomes +. Too short or too long → ''.
 */
export function normPhone(v, country = '39') {
  let s = String(v || '').replace(/[^\d+]/g, '');
  if (!s) return '';
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (!s.startsWith('+')) {
    if (country === '39' && /^(3\d{8,9}|0\d{5,10})$/.test(s)) s = `+39${s}`;
    else if (s.length >= 11) s = `+${s}`;
    else return '';
  }
  const digits = s.slice(1);
  return /^\d{8,15}$/.test(digits) ? `+${digits}` : '';
}

const unfold = text => String(text || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
const unescape = v => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
const qp = v => v.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));

/** The people of a .vcf file (vCard 2.1, 3.0, 4.0): [{ name, emails, phones }]. */
export function parseVcf(text) {
  const out = [];
  let cur = null;
  for (const line of unfold(text).split('\n')) {
    const m = line.match(/^(?:item\d+\.)?([A-Za-z-]+)((?:;[^:]*)?):(.*)$/);
    if (!m) continue;
    const key = m[1].toUpperCase(); const params = m[2].toUpperCase(); let val = m[3];
    if (/ENCODING=QUOTED-PRINTABLE/.test(params)) { try { val = decodeURIComponent(escape(qp(val))); } catch { val = qp(val); } }
    if (key === 'BEGIN' && /VCARD/i.test(val)) { cur = { name: '', emails: [], phones: [] }; continue; }
    if (!cur) continue;
    if (key === 'END') { if (cur.name || cur.emails.length || cur.phones.length) out.push(cur); cur = null; continue; }
    if (key === 'FN') cur.name = unescape(val);
    else if (key === 'N' && !cur.name) cur.name = unescape(val.split(';').slice(0, 2).reverse().join(' '));
    else if (key === 'EMAIL') cur.emails.push(unescape(val));
    else if (key === 'TEL') cur.phones.push(unescape(val).replace(/^tel:/i, ''));
  }
  return out;
}

/** Contacts from any source ({ name, emails|email, phones|tel }) in one shape, normalized, without empties and copies. */
export function tidyContacts(list, country = '39') {
  const seen = new Set(); const out = [];
  for (const c of list || []) {
    if (!c) continue;
    const name = String(Array.isArray(c.name) ? c.name[0] || '' : c.name?.display || c.name || '').trim().slice(0, 80);
    const emailsIn = [].concat(c.emails || [], c.email || []).map(e => (typeof e === 'string' ? e : e?.address || e?.value || ''));
    const phonesIn = [].concat(c.phones || [], c.tel || []).map(p => (typeof p === 'string' ? p : p?.number || p?.value || ''));
    const emails = [...new Set(emailsIn.map(normEmail).filter(Boolean))];
    const phones = [...new Set(phonesIn.map(p => normPhone(p, country)).filter(Boolean))];
    if (!emails.length && !phones.length) continue;
    const k = [...emails, ...phones].sort().join('|');
    if (seen.has(k)) continue;
    seen.add(k); out.push({ name, emails, phones });
  }
  return out;
}

/** SHA-256 in hex (Web Crypto, also in Node 18+). */
export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The fingerprints to send, and which contact each belongs to (kept on the phone, to show «Invita» to the rest). */
export async function fingerprints(contacts) {
  const byHash = new Map();
  for (const c of contacts) for (const v of [...c.emails, ...c.phones]) byHash.set(await sha256Hex(v), c);
  return { hashes: [...byHash.keys()].slice(0, 3000), byHash };
}

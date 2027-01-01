// Your places in a town, sent with a link (/p/…). Opened, it lives in this tab only; once the person chooses to keep the
// places it stays through the sign-up and the confirmation email (a new tab, or another device through ?posti=).
import { publicOrigin } from './server.js';

const TOKEN = /^[A-Za-z0-9_-]{24,64}$/; const KEY = 'mt_places';
const store = (area, fn) => { try { return fn(window[area]); } catch { return null; } };

export const placeLinkUrl = token => `${publicOrigin()}/p/${token}`;
export const readPlaceLink = () => { const going = store('localStorage', s => s.getItem(KEY)); const token = going || store('sessionStorage', s => s.getItem(KEY)); return TOKEN.test(token || '') ? { token, going: Boolean(going) } : null; };
export function clearPlaceLink() { store('localStorage', s => s.removeItem(KEY)); store('sessionStorage', s => s.removeItem(KEY)); }
export const holdPlaceLink = token => { clearPlaceLink(); store('sessionStorage', s => s.setItem(KEY, token)); return { token, going: false }; };
export const keepPlaceLink = token => { store('localStorage', s => s.setItem(KEY, token)); return { token, going: true }; };
export function capturePlaceLink() {
  const path = window.location.pathname.match(/^\/p\/([A-Za-z0-9_-]{24,64})\/?$/)?.[1]; const q = new URLSearchParams(window.location.search); const query = q.get('posti');
  if (path || query !== null) { q.delete('posti'); const rest = q.toString(); history.replaceState(null, '', '/' + (rest ? '?' + rest : '') + window.location.hash); }
  const token = path || (TOKEN.test(query || '') ? query : null); if (token && readPlaceLink()?.token !== token) { if (path) holdPlaceLink(token); else keepPlaceLink(token); }
  return readPlaceLink();
}

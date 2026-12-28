// The link of a shared space (/#space=…): kept out of server logs in the fragment, like invitations.
// Opened, it lives in this tab only; once the person chooses to come in it is kept, so it survives
// the confirmation email (which opens a new tab, or another device through ?space=).
import { createClient } from '@supabase/supabase-js';
import { publicOrigin } from './server.js';

const TOKEN = /^[A-Za-z0-9_-]{40,}$/;
const KEY = 'mt_space';
const store = (area, fn) => { try { return fn(window[area]); } catch { return null; } };

export const spaceLinkUrl = token => `${publicOrigin()}/#space=${token}`;
export const readSpaceLink = () => {
  const going = store('localStorage', s => s.getItem(KEY));
  const token = going || store('sessionStorage', s => s.getItem(KEY));
  return TOKEN.test(token || '') ? { token, going: Boolean(going) } : null;
};
export function captureSpaceLink() {
  const hash = window.location.hash.match(/space=([A-Za-z0-9_-]{40,})/)?.[1];
  const q = new URLSearchParams(window.location.search); const query = q.get('space');
  if (query !== null) { q.delete('space'); const rest = q.toString(); history.replaceState(null, '', window.location.pathname + (rest ? '?' + rest : '') + window.location.hash); }
  if (hash) history.replaceState(null, '', window.location.pathname + window.location.search);
  const token = hash || (TOKEN.test(query || '') ? query : null);
  if (token && readSpaceLink()?.token !== token) { clearSpaceLink(); store('sessionStorage', s => s.setItem(KEY, token)); }
  return readSpaceLink();
}
export const goIntoSpace = token => { store('localStorage', s => s.setItem(KEY, token)); return { token, going: true }; };
export function clearSpaceLink() { store('localStorage', s => s.removeItem(KEY)); store('sessionStorage', s => s.removeItem(KEY)); }

// The photos of the space, as someone without an account: the link itself is the permission.
export async function spaceLinkPhotos(token, paths) {
  if (!paths.length) return {};
  const guest = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'mt-guest' }, global: { headers: { 'x-space-link': token } } });
  const { data } = await guest.storage.from('media').createSignedUrls(paths, 3600);
  return Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl]));
}

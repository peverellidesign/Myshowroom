// Notifications on this phone, also with the app closed. They are turned on by the person, with a tap, and off the same way.
import { isNative } from './server.js';

const KEY = 'mt_push_mute';
export const KINDS = [['chat', 'Messaggi e consigli'], ['friends', 'Amici e dove vanno'], ['spaces', 'Spazi']];
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => Boolean(navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches);

/**
 * 'on' | 'off' | 'denied' (said no to the phone) | 'home' (iPhone: only from the Home screen) | 'no' (this browser can't).
 * `sub`: the subscription of this phone, if any.
 */
export function pushState({ sub = null, permission = globalThis.Notification?.permission, can = 'PushManager' in globalThis && 'serviceWorker' in navigator && 'Notification' in globalThis, isIos = ios(), home = installed(), native = isNative() } = {}) {
  if (native) return 'no'; if (!can) return isIos && !home ? 'home' : 'no';
  if (permission === 'denied') return 'denied'; return sub && permission === 'granted' ? 'on' : 'off';
}
const worker = async () => { const r = await navigator.serviceWorker.getRegistration('/'); if (!r) await navigator.serviceWorker.register('/sw.js'); return navigator.serviceWorker.ready; };
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const muted = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export const currentSub = async () => { try { return (await (await navigator.serviceWorker?.getRegistration('/'))?.pushManager?.getSubscription()) || null; } catch { return null; } };
const keep = (api, sub, mute) => { const k = sub.toJSON().keys; return api.savePush({ endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth, mute }); };

/** Asks the phone (only from a tap) and subscribes. @returns the new state */
export async function turnOn(api) {
  const ask = await Notification.requestPermission(); if (ask !== 'granted') return ask === 'denied' ? 'denied' : 'off';
  const r = await fetch('/api/push'); if (!r.ok) throw new Error('push_off'); const { key } = await r.json(); const reg = await worker();
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with another key no longer works: made again.
  if (sub?.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))) !== btoa(String.fromCharCode(...bytes(key)))) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); await keep(api, sub, muted()); return 'on';
}
export async function turnOff(api) { const sub = await currentSub(); if (sub) { await api.dropPush(sub.endpoint).catch(() => {}); await sub.unsubscribe().catch(() => {}); } return 'off'; }
export async function setMuted(api, list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ } const sub = await currentSub(); if (sub) await keep(api, sub, list); return list; }
/** At each opening: the phone belongs to whoever is signed in now; what was already seen leaves the screen. */
export async function refreshPush(api) { const sub = await currentSub(); if (sub && globalThis.Notification?.permission === 'granted') await keep(api, sub, muted()).catch(e => console.error(e)); return sub; }
export async function clearShown(test = () => true) { try { const reg = await navigator.serviceWorker?.getRegistration('/'); (await reg?.getNotifications?.() || []).filter(n => test(n.tag || '')).forEach(n => n.close()); await navigator.clearAppBadge?.(); } catch { /* not here */ } }

/** Where a notification leads: «chat:<id>», «amico:<id>», «spazio:<id>», «scoperta:<id>», «mappa:<city>», «notifiche». */
export function readGo(v) { const m = /^(chat|amico|spazio|scoperta):([0-9a-f-]{36})$/i.exec(v || ''); if (m) return { to: m[1], id: m[2] }; const c = /^mappa:(.{1,80})$/.exec(v || ''); return c ? { to: 'mappa', city: c[1] } : v === 'notifiche' ? { to: 'notifiche' } : null; }
/** The notification that opened the app (?vai=…), read once when the app starts and kept until it has been followed, also through signing in. */
let first = null;
if (typeof window !== 'undefined' && window.location?.search) { const q = new URLSearchParams(window.location.search); if (q.has('vai')) { first = readGo(q.get('vai')); q.delete('vai'); const rest = q.toString(); window.history.replaceState(null, '', window.location.pathname + (rest ? '?' + rest : '') + window.location.hash); } }
export const startGo = { get: () => first, done: () => { first = null; } };

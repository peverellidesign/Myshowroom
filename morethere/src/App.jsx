import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  UsersRound, Camera, Search, ArrowLeft, Plus, KeyRound, ListChecks, Trash2, ExternalLink, Copy,
  FolderHeart, Send, Check, MessageCircle, Sparkles, ArrowUpRight, ArrowDownAZ, Bookmark, PenLine, X, Link2, UserRoundPlus, ChevronRight, Eye, SquarePen, RefreshCw,
  ShieldCheck, Download, LogOut, Settings, ChevronDown, Share, Compass, Signpost, MapPin, SlidersHorizontal, MessageSquareShare, UserRoundCheck, ImagePlus, Pencil, UserRound, ArrowRight, ChevronLeft, LayoutGrid, ArrowUp, Gift, Sparkle, FileText, Library,
  FolderPlus, Forward, Reply, Map as MapIcon, HeartHandshake,
  Layers, CircleCheck, BellRing,
  Flag, EyeOff, Ban, Bell, Ellipsis, UserMinus, Share2, TrendingUp, Cpu, Trophy, Armchair, Plane, UtensilsCrossed, Palette, Shirt, Globe, Clock, CalendarDays, StickyNote, Image as ImageIcon,
  Mic, Play, Pause, LocateFixed, Lightbulb, Wallet, CalendarCheck, ThumbsUp, ThumbsDown, Briefcase,
  CalendarClock, GanttChart,
  FolderOpen, Newspaper, BarChart3, ArrowUpDown, ArrowDownWideNarrow, ArrowUpNarrowWide,
} from 'lucide-react';
import { relatedItems, ownWords } from './lib/why.js';
import { keywordOf } from './lib/keyword.js';
import { stripPromo, isPromo, isBlockText, titleFromUrl } from './lib/text.js';
import { parseVcf, tidyContacts, fingerprints, normPhone, sha256Hex } from './lib/contacts.js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNative, publicOrigin, siteUrl } from './lib/server.js';
const Dashboard = React.lazy(() => import('./Dashboard.jsx'));
import { carouselTopics, withTaste, learn, muted, reasonFor, localDay, visibleCards, friendCards, mixCards, resting, latestOnly, storyWords, tidyUpdates, agoLabel, canonicalUrl, isDatedNews } from './lib/foryou.js';
import { buildAtlas, originLine, sectionsOf, missingOf, companyOf, spaceIdeas, shortTitle, spotLine, blankCity, nextMoves, crossingLine, freshIn } from './lib/atlas.js';
import { inviteText, invitesIn } from './lib/together.js';
import { citiesLike } from './lib/world.js';
import { judgeTown, joinTown, splitTown, wellKnown, kmBetween } from './lib/towns.js';
import { zoneOf, zoneLine, nearestTo, around } from './lib/zone.js';
import { publicName, pointInUrl, metresBetween, distanceLabel, byDistance, cityNear } from './lib/spots.js';
import { noteTrip, endedTrips } from './lib/trips.js';
import { CITIES, TOWNS } from './lib/worldCities.js';
import { crossCards, atPlace, haveLine, GROUPS, savedThere, placeOf, groupOfPlace } from './lib/crossings.js';
import { chosenIn, cityOf, collectionFor, LOOSE } from './lib/going.js';
import { memoriesIn, tidy, captionOf, cityOfPhoto, tripIn } from './lib/chatMemory.js';
import { videoPoster } from './lib/videoPoster.js';
import MediaCompose from './MediaCompose.jsx';
import { spaceLinkUrl } from './lib/spaceLink.js';
import { placeLinkUrl } from './lib/placeLink.js';
import { KINDS as PUSH_KINDS, pushState, currentSub, turnOn, turnOff, setMuted, muted as mutedKinds, refreshPush, clearShown, readGo, startGo } from './lib/push.js';
import { remindChoices, remindWhen, remindOn, fieldValue } from './lib/remind.js';
import { linksIn, readFiles, bringPlan, isMap } from './lib/bring.js';
import { makeSearchIndex, searchItems, collectionHits, markSeen, newCount, latestSeenable, seenKey, scopedKey, forgetAccount, readScoped } from './lib/library.js';
import Gantt from './Gantt.jsx';
const FriendMap = React.lazy(() => import('./FriendMap.jsx'));
const PassOn = React.lazy(() => import('./PassOn.jsx'));
const NoMap = ({ onFail }) => { useEffect(() => { onFail(); }, []); return null; }; // eslint-disable-line react-hooks/exhaustive-deps
const MapPage = React.lazy(() => import('./MapPage.jsx').catch(() => ({ default: NoMap })));
const LL = new Map([...CITIES, ...TOWNS].map(([name, lat, lng]) => [name, { lat, lng }]));
// «Indicazioni» opens the maps app of the phone, already on the way there.
const wayTo = p => (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? `https://maps.apple.com/?daddr=${p.lat},${p.lng}` : `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`);
import Insight from './Insight.jsx';
import { addMark, cuesOf } from './lib/memory.js';
import { whereIs as whereIsIt } from './lib/insight.js';
import { play } from './lib/sound.js';
import { suggestGroup, nameFor, groupOf } from './lib/groups.js';
import { CUES, tasteOf, pickPlaces } from './lib/places.js';
import { themesOf, sourceOf, themeLabel, THEMES } from './lib/interests.js';
import { giftIdeas as engineIdeas, facetsOf } from './lib/gifts.js';
import { watermark } from './lib/watermark.js';
import { DndContext, closestCenter, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// One discovery that can be dragged to a new place in the grid.
function Sortable({ id, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return children({
    ref: setNodeRef,
    dragging: isDragging,
    style: { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 3 : undefined },
    // The keyboard picks up the card only when the card itself has focus, not a button inside it.
    props: { ...attributes, ...listeners, onKeyDown: e => { if (e.target === e.currentTarget) listeners?.onKeyDown?.(e); }, role: undefined, 'aria-roledescription': 'scoperta trascinabile' },
  });
}

// The three gestures of morethere, drawn as icons so they read at a glance.
// More of me: a friend steps into your collection. More for you: one memory,
// sent to one friend (a paper plane). More of us: two worlds overlapping into a shared space.
const MoreOfMeIcon = ({ size = 22 }) => <UserRoundPlus size={size} strokeWidth={1.5} />;
// Stickers: how you feel about a discovery. Friends who can see it see your reaction.
const STICKERS = [['adoro', '😍', 'Lo adoro', 'Adoro'], ['mah', '🤔', 'Mah', 'Mah'], ['no', '👎', 'Non fa per me', 'No'], ['andare', '✈️', 'Ci voglio andare', 'Ci vado'], ['fame', '🤤', 'Che fame', 'Fame'], ['provare', '📌', 'Da provare', 'Prova']];
// Holidays everyone gives presents for, shown in Occasioni e regali when they are close (days).
// Fixed or computed each year. "gift": a present for each friend; "plan": something to do together.
const nthWeekday = (y, m, wd, n) => { const d = new Date(y, m, 1); d.setDate(1 + ((wd - d.getDay() + 7) % 7) + (n - 1) * 7); return d; };
const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31); return new Date(y, mo - 1, ((h + l - 7 * m + 114) % 31) + 1); };
const THEME_ICON = { economy: TrendingUp, tech: Cpu, sport: Trophy, design: Armchair, travel: Plane, food: UtensilsCrossed, art: Palette, fashion: Shirt, world: Globe };
// Notices carry a line icon; only a friend's own reaction keeps its emoji.
const NOTE_ICON = { '👋': UserRoundPlus, '🗺️': UsersRound, '🧭': Compass, '💬': MessageCircle, '👥': UsersRound, '🔗': Link2, '🤝': UserRoundCheck, '✈️': Plane, '📍': MapPin, '🧳': Plane, '📅': CalendarDays, '📌': Clock, '🎂': Gift, '⏰': BellRing };
// Where what you saved can be asked for: every service has to give it to you, in a file.
const BRING_FROM = [
  { key: 'ig', name: 'Instagram', url: 'https://accountscenter.instagram.com/info_and_permissions/', open: 'Apri il Centro gestione account', steps: ['Tocca «Esporta le tue informazioni» e crea l’esportazione.', 'Scegli solo «Elementi salvati», formato JSON.', 'Quando Instagram ti scrive che è pronto, scarica il file e sceglilo qui: anche .zip va bene.'] },
  { key: 'tt', name: 'TikTok', steps: ['Impostazioni e privacy, poi «Account» e «Scarica i tuoi dati».', 'Scegli il formato JSON e chiedi il file.', 'Quando è pronto scaricalo e sceglilo qui.'] },
  { key: 'gm', name: 'Google Maps', url: 'https://takeout.google.com/', open: 'Apri Google Takeout', steps: ['Deseleziona tutto e scegli solo «Salvati».', 'Crea l’esportazione e scarica il file.', 'Sceglilo qui: ogni tuo elenco diventa una raccolta.'] },
  { key: 'web', name: 'Preferiti del browser', steps: ['Da computer, in Chrome, Edge, Firefox o Safari: gestione dei preferiti, poi «Esporta».', 'Ottieni un file .html: sceglilo qui.'] },
];
const HOLIDAYS = [
  { key: 'valentine', at: y => new Date(y, 1, 14), name: 'San Valentino', emoji: '💌', kind: 'gift', window: 21, line: 'Un pensiero per le persone a cui tieni' },
  { key: 'easter', at: easter, name: 'Pasqua', emoji: '🐣', kind: 'plan', window: 14, line: 'Una gita o un pranzo insieme' },
  { key: 'friendship', at: y => nthWeekday(y, 7, 0, 1), name: "Giornata dell'amicizia", emoji: '🫶', kind: 'gift', window: 14, line: 'Ricorda ai tuoi amici che ci tieni' },
  { key: 'halloween', at: y => new Date(y, 9, 31), name: 'Halloween', emoji: '🎃', kind: 'plan', window: 14, line: 'Una serata insieme, magari in maschera' },
  { key: 'thanksgiving', at: y => nthWeekday(y, 10, 4, 4), name: 'Thanksgiving', emoji: '🦃', kind: 'plan', window: 14, line: 'Friendsgiving: una cena tra amici' },
  { key: 'xmas', at: y => new Date(y, 11, 25), name: 'Natale', emoji: '🎄', kind: 'gift', window: 45, line: 'Un regalo per ogni amico, da ciò che desidera' },
  { key: 'nye', at: y => new Date(y, 11, 31), name: 'Capodanno', emoji: '🥂', kind: 'plan', window: 21, line: 'Decidete insieme dove festeggiare' },
];
// The next time a holiday comes: days from today and its date as "YYYY-MM-DD".
const nextHoliday = h => { const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let d = h.at(today.getFullYear()); if (d < today) d = h.at(today.getFullYear() + 1);
  return { n: Math.round((d - today) / 86400000), date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }; };
const STICKER = Object.fromEntries(STICKERS.map(([k, e, l]) => [k, { e, l }]));
// Same page, whatever the tracking bits: no "utm_*", no "#…", no trailing slash, no "www.".
const sameLink = (a, b) => { const k = u => { try { const x = new URL(u); [...x.searchParams.keys()].filter(q => /^(utm_|fbclid|gclid|igsh|igshid|si$|feature$)/i.test(q)).forEach(q => x.searchParams.delete(q)); return (x.hostname.replace(/^(www|m)\./, '') + x.pathname.replace(/\/+$/, '') + (x.search || '')).toLowerCase(); } catch { return u; } }; return k(a) === k(b); };
const hostOf = u => { try { return new URL(u).hostname.replace(/^(www|m)\./, ''); } catch { return ''; } };
// The tabs at the bottom: your world, your people, you.
const ROOTS = ['home', 'circle', 'spaces', 'advice', 'profile'];
// The six reactions to a message (the database accepts only these).
const REACTS = [['❤️', 'Cuore'], ['👍', 'Va bene'], ['😂', 'Che ridere'], ['😮', 'Wow'], ['😢', 'Che peccato'], ['🙏', 'Grazie']];
// Screens that are a flow of their own (a wizard): the tab bar steps aside.
// Chiedi consigli: quick chips that turn "Firenze" into a clear question.
const ASK_INTENTS = [['eat', '🍝', 'Dove mangiare', 'a'], ['drink', '🍸', 'Un aperitivo', 'a'], ['coffee', '☕', 'Un buon caffè', 'a'], ['see', '🏛️', 'Cosa vedere', 'a'], ['sleep', '🛏️', 'Dove dormire', 'a'], ['gift', '🎁', 'Un regalo', 'per']];
const fold = x => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ASK_STOP = new Set('adesso oggi domani stasera weekend settimana mese gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre dove cosa come posto posti qualcosa consigli consiglio vado andiamo vorrei cerco buono buona questo questa quello quella sono siamo fare vedere mangiare dormire'.split(' '));
const keyWords = q => fold(q).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !ASK_STOP.has(w));
// «Per te» on the home page rests until friends save enough among themselves: nothing is shown nor asked to the server.
const PER_TE = (() => { try { return import.meta.env.DEV && localStorage.getItem('mt.perte') === '1'; } catch { return false; } })();
const askText = (what, text, place) => {
  const t = text.trim(); const it = ASK_INTENTS.find(x => x[0] === what);
  if (!it) return t || (place ? `A ${place}, adesso` : '');
  const where = t || place;
  if (!where) return it[2];
  return /^(a|ad|in|per|da|vicino|al|alla|allo|ai|nel|nella|sul)\b/i.test(where) ? `${it[2]} ${where}` : `${it[2]} ${it[3]} ${where}`;
};
const FLOWS = ['thought', 'settings', 'export'];
const MoreForYouIcon = ({ size = 22 }) => <Send size={size} strokeWidth={1.5} />;
const AskIcon = ({ size = 22 }) => <Lightbulb size={size} strokeWidth={1.5} />;
// A shared space: what each one brings, around one centre. With a plus, the room left for one more.
const Petals = ({ size, strokeWidth, children }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.6 10.6H6.9A3.7 3.7 0 1 1 10.6 6.9ZM10.6 13.4v3.7a3.7 3.7 0 1 1-3.7-3.7ZM13.4 13.4h3.7a3.7 3.7 0 1 1-3.7 3.7Z" />{children}</svg>;
const MoreOfUsIcon = ({ size = 22, strokeWidth = 1.6 }) => <Petals size={size} strokeWidth={strokeWidth}><path d="M13.4 10.6V6.9a3.7 3.7 0 1 1 3.7 3.7Z" /></Petals>;
const NewSpaceIcon = ({ size = 22, strokeWidth = 1.6 }) => <Petals size={size} strokeWidth={strokeWidth}><path d="M17.1 3.9v6M14.1 6.9h6" /></Petals>;
import { buildAIContext, fromExportRows, textForLink, encodeForLink } from './lib/ai.js';
import { friendlyError, photoTakenDate } from './lib/api.js';
import { readLegacy, clearLegacy } from './lib/local.js';
import Rail from './Rail.jsx';
import { isQuestion, sinceMyLast, groupTodos as groupTodosPure, makeChatMemo, todoRows, KEEP } from './lib/todo.js';

// @ in chat: «@Firuz Milano» at the end of what you're writing.
const mentionOf = t => { const m = /(?:^|\s)@([^@\n]{1,60})$/.exec(t || ''); return m ? m[1].replace(/^\s+/, '') : null; };
const MAPS = 'https://www.google.com/maps/search/?api=1&query=';
// A date or a time in a message ("domani", "alle otto", "venerdì", "12/3"): an appointment to remember.
const mapsUrl = pl => MAPS + encodeURIComponent([pl.name, pl.address].filter(Boolean).join(', '));
const TASTE_WHY = { restaurant: 'i ristoranti', cafe: 'i caffè', bar: 'i bar e i cocktail', sweets: 'i dolci', museum: "i musei e l'arte", view: 'i panorami', nature: 'i parchi e la natura', books: 'le librerie', market: 'i mercati', sights: 'i luoghi storici', design: 'il design', hotel: 'gli hotel' };
// Why a place was chosen, in plain words: «Ami il sushi, come «Sushi B»» or «Ti piacciono i panorami».
const whyOf = (pl, taste, who) => { const subj = who ? `${who} ama` : 'Ami'; const subj2 = who ? `A ${who} piacciono` : 'Ti piacciono';
  if (pl.cue && CUES[pl.cue]) return `${subj} ${CUES[pl.cue][1]}${taste.cueEx[pl.cue] ? `, come «${taste.cueEx[pl.cue]}»` : ''}`;
  if (!taste.known) return who ? `Tra i posti più amati di questa città` : 'Tra i posti più amati: salva quelli che ti piacciono e impariamo i tuoi gusti';
  return `${subj2} ${TASTE_WHY[pl.kind] || 'posti così'}${taste.example[pl.kind] ? `, come «${taste.example[pl.kind]}»` : ''}`; };
const safeUrl = (s) => { try { const u = new URL(s); return ['http:', 'https:'].includes(u.protocol) ? u.href : null; } catch { return null; } };
const readNotes = () => { try { return JSON.parse(localStorage.getItem('mt_notes')) ?? []; } catch { return []; } };
const writeNotes = (v) => { try { localStorage.setItem('mt_notes', JSON.stringify(v)); } catch { /* ignore */ } };
const nameOf = (p) => p?.display_name || 'Qualcuno';
// A link waiting for its preview gets a readable name: "Post su Facebook", not "facebook.com".
const SOCIAL_LINKS = [[/(^|\.)facebook\.com$|^fb\.watch$|^fb\.me$/, 'Post su Facebook'], [/(^|\.)instagram\.com$/, 'Post su Instagram'], [/(^|\.)threads\.(net|com)$/, 'Post su Threads'], [/(^|\.)tiktok\.com$/, 'Video su TikTok'], [/(^|\.)youtube\.com$|^youtu\.be$/, 'Video su YouTube']];
// Long words without spaces (web addresses) may wrap after a dot, slash or dash, never mid-word.
const softBreak = t => String(t || '').replace(/(\S{12,})/g, w => w.replace(/([./_-])(?=\S)/g, '$1\u200B'));
const linkHost = url => new URL(url).hostname.replace(/^(www|m|web)\./, '');
const linkLabel = url => SOCIAL_LINKS.find(([re]) => re.test(linkHost(url)))?.[1] || linkHost(url);
const isVideoLink = url => /\/(share\/[vr]|reel|reels|videos?|watch)\b|youtu\.be|tiktok\.com/i.test(url);
const firstName = (p) => nameOf(p).trim().split(/\s+/)[0];
const fmtDate = (d) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
// memory_date is a calendar date (YYYY-MM-DD): format it without timezone shifts.
const fmtMemory = (iso, short = false) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('it-IT', short ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' });
};
const todayIso = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };

function Toggle({ checked, onChange, label, hint, icon }) {
  return (
    <label className={'toggle' + (icon ? ' withIcon' : '')}>
      {icon}<span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}

// A voice note: play/pause, a waveform drawn from the file name (stable, its own shape), the time.
// A plan is the group's own: a free name, one day or several.
const hhmm = t => (t ? String(t).slice(0, 5) : '');
const fmtSecs = ms => { const t = Math.max(0, Math.round((ms || 0) / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
// iPhone: after the microphone, sound may go to the earpiece; ask for the loudspeaker again.
const audioSession = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* not supported */ } };
// A second way to play: the system's audio engine decodes the file itself (on iPhone it reads
// the phone's own recordings even when the plain player refuses them).
let sharedCtx = null;
const audioCtx = () => { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!sharedCtx || sharedCtx.state === 'closed') sharedCtx = new C(); return sharedCtx; };
function AudioNote({ url, ms, seed = '' }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [len, setLen] = useState(ms || 0);
  const [err, setErr] = useState(false);
  const [src, setSrc] = useState(url && url.startsWith('blob:') ? url : null);
  const bytes = useRef(null); const bad = useRef(false); const wa = useRef(null);
  // Fetch the small file before any tap: iPhone refuses to start a sound after a wait.
  useEffect(() => {
    if (!url) return undefined;
    let alive = true, made = null; bad.current = false;
    (async () => {
      try {
        const r = await fetch(url); if (!r.ok) throw new Error('fetch');
        const b = await r.blob(); bytes.current = await b.arrayBuffer();
        if (url.startsWith('blob:')) { if (alive) setSrc(url); return; }
        const ext = (url.split('?')[0].split('.').pop() || '').toLowerCase();
        const type = ext === 'm4a' || ext === 'mp4' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : ext === 'mp3' ? 'audio/mpeg' : ext === 'webm' ? 'audio/webm' : (b.type || 'audio/mp4');
        made = URL.createObjectURL(new Blob([b], { type }));
        if (alive) setSrc(made); else URL.revokeObjectURL(made);
      } catch { if (alive) setSrc(url); }
    })();
    return () => { alive = false; if (made) URL.revokeObjectURL(made); stopWa(); };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const bars = useMemo(() => { let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return Array.from({ length: 28 }, (_, k) => { h = (h * 1103515245 + 12345) >>> 0; const env = Math.sin(Math.PI * (k + .5) / 28); return Math.round(22 + 78 * (.35 + .65 * env) * (.45 + (h % 1000) / 1800)); }); }, [seed]);
  useEffect(() => () => { ref.current?.pause(); stopWa(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function stopWa() { const w = wa.current; if (!w) return; wa.current = null; cancelAnimationFrame(w.raf); try { w.node.onended = null; w.node.stop(); } catch { /* done */ } setOn(false); }
  // Plays through the audio engine; the context is resumed inside the tap, so iPhone allows it.
  const playWa = (from = 0) => {
    const ctx = audioCtx(); if (!ctx || !bytes.current) { setErr(true); return; }
    const resumed = ctx.resume?.();
    const go = buf => { stopWa(); const node = ctx.createBufferSource(); node.buffer = buf; node.connect(ctx.destination); const t0 = ctx.currentTime - from; node.start(0, from);
      const w = { node, raf: 0, buf }; wa.current = w; setOn(true); setErr(false); setLen(buf.duration * 1000);
      const tick = () => { if (wa.current !== w) return; setAt((ctx.currentTime - t0) * 1000); w.raf = requestAnimationFrame(tick); }; tick();
      node.onended = () => { if (wa.current === w) { wa.current = null; cancelAnimationFrame(w.raf); setOn(false); setAt(0); } }; };
    if (decoded()) { go(decoded()); return; }
    Promise.resolve(resumed).then(() => new Promise((ok, ko) => { const p = ctx.decodeAudioData(bytes.current.slice(0), ok, ko); if (p?.then) p.then(ok, ko); })).then(buf => { bad.current = buf; go(buf); }).catch(() => setErr(true));
  };
  const decoded = () => (bad.current instanceof AudioBuffer ? bad.current : null);
  const toggle = () => {
    if (wa.current) { const t = at; stopWa(); setAt(t); return; }
    audioSession('playback');
    if (bad.current) { playWa(decoded() && at < len - 50 ? at / 1000 : 0); return; }
    const a = ref.current; if (!a || !src) return; if (!a.paused) { a.pause(); return; }
    document.querySelectorAll('audio.vnAudio').forEach(x => x !== a && x.pause()); setErr(false);
    const p = a.play(); if (p?.catch) p.catch(e => { if (e?.name === 'AbortError') return; bad.current = true; playWa(); });
  };
  const pct = len ? Math.min(1, at / len) : 0;
  return <div className={'voiceNote' + (on ? ' playing' : '') + (src ? '' : ' loading')}>
    <button type="button" className="vnPlay" aria-label={on ? 'Pausa' : `Ascolta il messaggio vocale, ${fmtSecs(len)}`} onClick={toggle} disabled={!src}>{on ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
    <span className="vnWave" aria-hidden="true" onClick={e => { const r = e.currentTarget.getBoundingClientRect(); const f = (e.clientX - r.left) / r.width; if (bad.current) { audioSession('playback'); playWa(f * (len / 1000)); return; } const a = ref.current; if (!a || !len) return; a.currentTime = f * (len / 1000); setAt(a.currentTime * 1000); }}>{bars.map((h, k) => <i key={k} style={{ height: `${h}%` }} className={k / bars.length < pct ? 'done' : ''} />)}</span>
    <span className="vnTime">{err ? 'Non si apre' : fmtSecs(on || at ? at : len)}</span>
    {src && <audio ref={ref} className="vnAudio" src={src} preload="auto" playsInline onError={() => { bad.current = bad.current || true; }} onPlay={() => setOn(true)} onPause={() => { if (!wa.current) setOn(false); }} onEnded={() => { setOn(false); setAt(0); }} onTimeUpdate={e => { if (!wa.current) setAt(e.currentTarget.currentTime * 1000); }} onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setLen(d * 1000); }} />}
  </div>;
}

function Photo({ url, alt = '', className = '' }) {
  if (!url) return null;
  return <img className={className} src={url} alt={alt} loading="lazy" decoding="async" />;
}

// A discovery's note, laid out: the key points as a list ("In breve"), the source line in small print, and your own words
// as paragraphs. Why it matters to you is drawn, not written (Insight.jsx): the sentence older notes carry is not shown.
// Social-post noise in key points: like/comment counts and hashtags are details, not sentences.
const STATS_RE = /^([\d.,]+[kKmM]?)\s+likes?,\s*([\d.,]+[kKmM]?)\s+comments?\s*[-–—]\s*([^\s]+)\s+(?:su|on)\s+([^:]+?)(?::\s*["“«]?(.*?)["”»]?\s*)?$/i;
const TAG_RE = /#[\p{L}\p{N}_]+/gu;
function splitPoint(t) {
  const st = String(t).match(STATS_RE);
  if (st) return { stats: { likes: st[1], comments: st[2], who: st[3], when: st[4].trim() } };
  const tags = String(t).match(TAG_RE) || [];
  const rest = String(t).replace(/^Temi:\s*/i, '').replace(TAG_RE, '').replace(/\s{2,}/g, ' ').trim();
  if (tags.length && rest.length < 4) return { tags };
  return { text: tags.length >= 3 ? rest : String(t), tags: tags.length >= 3 ? tags : [] };
}
function NoteView({ note }) {
  const blocks = [];
  for (const raw of String(note).split('\n')) {
    if (isBlockText(raw) || /^\s*Perché ti interessa:/.test(raw)) continue;
    // A site's calls to action («Segui … su Facebook (clicca qui)», «iscriviti alla newsletter») are not content.
    const line = raw.trim().startsWith('• ') ? (isPromo(raw) ? '' : raw.trim()) : stripPromo(raw.trim());
    const last = blocks[blocks.length - 1];
    if (!line) { if (last?.type === 'text') last.closed = true; continue; }
    if (line.startsWith('• ')) { if (last?.type === 'points') last.items.push(line.slice(2)); else blocks.push({ type: 'points', items: [line.slice(2)] }); continue; }
    if (/^Contesto:/.test(line)) continue;
    if (/^— /.test(line)) { const pts = blocks.filter(x => x.type === 'points').pop(); if (pts && !pts.source) pts.source = line.slice(2); else blocks.push({ type: 'source', text: line.slice(2) }); continue; }
    if (last?.type === 'text' && !last.closed) last.lines.push(line); else blocks.push({ type: 'text', lines: [line] });
  }
  const points = b => {
    const parts = b.items.map(splitPoint);
    const stats = parts.find(x => x.stats)?.stats;
    const tags = [...new Set(parts.flatMap(x => x.tags || []).map(t => t.toLowerCase()))].slice(0, 8);
    const lines = parts.filter(x => x.text).map(x => x.text);
    return <>
      {stats && <div className="kpMeta">{stats.who && <span>@{stats.who.replace(/^@/, '')}</span>}<span>{stats.when}</span><span>{stats.likes} like</span><span>{stats.comments} commenti</span></div>}
      {lines.length > 0 && <ul>{lines.map((t, j) => { const src = t.match(/^(.*?)(\s\([^()]{2,40}\))$/); const body = src ? src[1] : t; const tail = src ? src[2] : ''; const kw = /^Pubblicato\b/.test(t) || /^#/.test(keywordOf(body)?.[1] || '') ? null : keywordOf(body); return <li key={j} style={{ '--j': j }}>{kw ? <>{kw[0]}<mark className="hl"><b>{kw[1]}</b></mark>{kw[2]}</> : body}{tail}</li>; })}</ul>}
      {tags.length > 0 && <div className="kpTags">{tags.map(t => <span key={t}>{t}</span>)}</div>}
      {b.source && <p className="kpSource"><Link2 size={13} aria-hidden="true" /> {b.source}</p>}
    </>;
  };
  return <div className="noteView">{blocks.map((b, k) => (
    b.type === 'points' ? <section key={k} className="keyPoints"><div className="kpHead"><ListChecks size={15} aria-hidden="true" /> In breve</div>{points(b)}</section>
    : b.type === 'source' ? <p key={k} className="noteSource">{b.text}</p>
    : <p key={k} className="notebody">{b.lines.map((l, j) => <React.Fragment key={j}>{j > 0 && <br />}{l}</React.Fragment>)}</p>
  ))}</div>;
}

const NONE = [];
export default function App({ api, pendingInvite, onInviteHandled, pendingSpace, onSpaceHandled, pendingPlaces, onPlacesHandled, pendingShare, onShareHandled }) {
  // Private things kept on the phone belong to one account: another account on the same phone starts clean.
  // A value saved before under the shared key moves to the first account that reads it.
  const acct = k => scopedKey(k, api.me);
  const readAcct = (k, fallback) => { try { return readScoped(localStorage, k, api.me, fallback); } catch { return fallback; } };
  const social = api.social;

  // ---- personal archive ----------------------------------------------------
  const [items, setItems] = useState([]);
  const [collectionRows, setCollectionRows] = useState([]);
  const collections = useMemo(() => collectionRows.map(c => c.name), [collectionRows]);
  const [profile, setProfile] = useState(null);
  const [loaded, setLoaded] = useState(false);

  // ---- social --------------------------------------------------------------
  const [circle, setCircle] = useState({ connections: [], sharesOut: [], sharesIn: [], invitations: [] });
  const [thoughts, setThoughts] = useState({ sent: [], received: [] });
  const [worlds, setWorlds] = useState([]);
  const [asks, setAsks] = useState({ mine: [], incoming: [], messages: [], readAt: {} }); // Chiedi consigli
  const [chats, setChats] = useState({ messages: [], readAt: {} }); // one chat per friend
  const [whereabouts, setWhereabouts] = useState({}); // user_id -> { place, mode, starts_on, expires_at }
  const [goingMode, setGoingMode] = useState('going'); const [goingOpen, setGoingOpen] = useState(false); const [goingPlace, setGoingPlace] = useState(''); const [goingDate, setGoingDate] = useState(''); const [goingFrom, setGoingFrom] = useState(''); const [geoTarget, setGeoTarget] = useState('ask');
  const [chatsReady, setChatsReady] = useState(false);
  const [pending, setPending] = useState([]); // messages on their way: { id, to, body, at, failed }
  const [mediaUrls, setMediaUrls] = useState({}); const [photoMenu, setPhotoMenu] = useState(null); const [viewPhoto, setViewPhoto] = useState(null); const [mediaDraft, setMediaDraft] = useState(null); const [plusMenu, setPlusMenu] = useState(false);
  const [spaceSec, setSpaceSec] = useState('items'); const [spaceChat, setSpaceChat] = useState(null); const [spacePlan, setSpacePlan] = useState(null); const [spaceChats, setSpaceChats] = useState({ last: {}, unread: {} });
  const [groupDraft, setGroupDraft] = useState(''); const [dateDraft, setDateDraft] = useState(null); const [planTitle, setPlanTitle] = useState(null); const [planPlace, setPlanPlace] = useState(null); const [propDraft, setPropDraft] = useState(''); const [spaceUpcoming, setSpaceUpcoming] = useState({ plans: [], dates: [] }); const [planMonth, setPlanMonth] = useState(null); const [expDraft, setExpDraft] = useState({ title: '', amount: '', paidBy: '' }); const [budgetDraft, setBudgetDraft] = useState(null); const [datesDraft, setDatesDraft] = useState(null); const [planDay, setPlanDay] = useState(null); const spaceIdRef = useRef(null);
  const [rec, setRec] = useState(null); const recRef = useRef(null); const camInput = useRef(null); const libInput = useRef(null);
  const [chatWith, setChatWith] = useState(null); const [replyAsk, setReplyAsk] = useState(null);
  const [notes, setNotes] = useState(readNotes); // thoughts shared outside morethere (device only)
  const [syncTick, setSyncTick] = useState(0);
  const [friendWishes, setFriendWishes] = useState(null);
  const [wishesOf, setWishesOf] = useState({});
  const [friendItemsOf, setFriendItemsOf] = useState({});
  const [mapWorlds, setMapWorlds] = useState({}); // what friends on the map share with you: { id: { items, share } }
  const [todoAll, setTodoAll] = useState('');
  // «Da fare»: what you ticked off stays ticked until something new arrives for it.
  // Ticks belong to the account: another account on the same phone starts clean. Ticks saved before (one shared key) move to the first account that opens.
  const todoKey = acct('mt.todoDone');
  const readTodoDone = () => { try { return JSON.parse(readAcct('mt.todoDone', '{}')) || {}; } catch { return {}; } };
  const [todoDone, setTodoDone] = useState(readTodoDone);
  useEffect(() => { setTodoDone(readTodoDone()); }, [api.me]); // eslint-disable-line react-hooks/exhaustive-deps
  const [todoLeaving, setTodoLeaving] = useState({});
  const [todoCheer, setTodoCheer] = useState({});
  const todoDrag = useRef(null);
  // Each dashboard can be folded to its title with a tap; the choice is kept per section.
  const [dashFold, setDashFold] = useState(() => { try { return JSON.parse(localStorage.getItem('mt.dashFold') || '{}') || {}; } catch { return {}; } });
  const toggleFold = box => setDashFold(f => { const n = { ...f, [box]: !f[box] }; try { localStorage.setItem('mt.dashFold', JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const [todoUndo, setTodoUndo] = useState(null);
  const todoUndoTimer = useRef(null);
  const [worldTasks, setWorldTasks] = useState({ id: null, list: [] });
  const [decEdit, setDecEdit] = useState(null); const [decDraft, setDecDraft] = useState('');
  const [story, setStory] = useState(null); // { p, city, list, i, share }
  const [placePhotos, setPlacePhotos] = useState([]); // photos you and your friends took where you are now
  const [shotDraft, setShotDraft] = useState(null); const shotInput = useRef(null); // { file, url, caption } before it goes in the story
  const storySwipe = useRef(null);
  const [joins, setJoins] = useState([]);
  // Reactions on what is on screen (your discoveries, what friends opened to you or share with you).
  const [reactions, setReactions] = useState([]);
  const [reactTick, setReactTick] = useState(0);
  // When you last opened the notifications, per account (another account on the same phone starts clean; the old shared value moves to the first one).
  const readNotifSeen = () => Number(readAcct('mt-notif-seen', '0')) || 0;
  const [notifSeen, setNotifSeenRaw] = useState(readNotifSeen);
  useEffect(() => { setNotifSeenRaw(readNotifSeen()); }, [api.me]); // eslint-disable-line react-hooks/exhaustive-deps
  // Only forward: a late answer from the server can't move it back and relight the dot.
  const setNotifSeen = v => setNotifSeenRaw(prev => { const n = markSeen(prev, v); try { localStorage.setItem(seenKey(api.me), String(n)); } catch { /* private mode */ } return n; });
  const [reactSeen, setReactSeen] = useState(() => Number(readAcct('mt-react-seen', '0')) || 0);

  // ---- ui ------------------------------------------------------------------
  const [screen, setScreenRaw] = useState('home');
  // Navigation trail: the back arrow goes one step back, not straight home.
  // Going to a screen already in the trail returns to it; `replace` swaps the
  // current screen (after finishing a form, so back does not reopen it).
  const [trail, setTrail] = useState([]);
  // While typing on a phone the keyboard covers the bottom: the tab bar steps aside.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: coarse)').matches) return undefined;
    const field = el => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|file|button|submit|range|color)$/.test(el.type)));
    const on = e => { if (field(e.target)) setTyping(true); };
    const off = () => setTimeout(() => setTyping(field(document.activeElement)), 50);
    document.addEventListener('focusin', on); document.addEventListener('focusout', off);
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off); };
  }, []);
  const screenRef = useRef('home');
  const setScreen = (next, { replace = false, page = false } = {}) => {
    // Friends and occasions live inside the Circle page: go there, on the right part.
    if (!page && (next === 'friends' || next === 'gifts' || next === 'worlds')) { setCircleTab(next); try { localStorage.setItem('mt-circle-tab', next); } catch { /* private mode */ } next = 'circle'; }
    const cur = screenRef.current;
    // A guided flow is never a place to come back to: going on from it replaces it.
    if (FLOWS.includes(cur) && !FLOWS.includes(next)) replace = true;
    if (next === cur) return;
    setTrail(t => {
      if (ROOTS.includes(next)) return [];
      const i = t.lastIndexOf(next);
      if (i >= 0) return t.slice(0, i);
      return replace ? t : [...t, cur];
    });
    screenRef.current = next;
    setScreenRaw(next);
  };
  const [exportText, setExportText] = useState('');
  const [entry, setEntry] = useState('');

  // Filters: several at once. Within one kind (themes, sources, collections) any of them;
  // across kinds all of them. `filter` stays the single key when exactly one is on.
  const [filters, setFilters] = useState([]);
  const filter = filters.length === 1 ? filters[0] : filters.length ? '__multi' : 'Tutti';
  const setFilter = k => setFilters(k === 'Tutti' ? [] : [k]);
  const toggleFilter = k => setFilters(f => (f.includes(k) ? f.filter(x => x !== k) : [...f, k]));
  const [selected, setSelected] = useState(null);
  const [friend, setFriend] = useState(null);
  const [friendData, setFriendData] = useState(null);
  const [worldData, setWorldData] = useState(null);
  const [message, setMessage] = useState('');
  const [recipient, setRecipient] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [thoughtAi, setThoughtAi] = useState(false);
  const [thoughtSave, setThoughtSave] = useState(false);
  const [extFile, setExtFile] = useState(null); const [passOn, setPassOn] = useState(null);
  const [worldName, setWorldName] = useState('');
  const [spaceMembers, setSpaceMembers] = useState([]); // people for a new shared space
  const [spaceLink, setSpaceLink] = useState(null); const [spaceLinkOpen, setSpaceLinkOpen] = useState(false); // { active, token } of the open space
  const cameByLink = useRef(Boolean(pendingSpace || pendingPlaces)); // came for a space: nothing else opens on top of it
  const [spacePickOpen, setSpacePickOpen] = useState(false); const [spacePickQ, setSpacePickQ] = useState('');
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [inviteLink, setInviteLink] = useState(''); const [sendTown, setSendTown] = useState(null); const [mapCard, setMapCard] = useState(null);
  const [worldInvitee, setWorldInvitee] = useState(''); // eslint-disable-line no-unused-vars
  const [spaceTab, setSpaceTab] = useState('items');
  // Guided flows: one question at a time.
  const [meStep, setMeStep] = useState(1); const [meDone, setMeDone] = useState(false);
  const [forStep, setForStep] = useState(1); const [forStart, setForStart] = useState(1); const [forDone, setForDone] = useState(false); const [forSearch, setForSearch] = useState('');
  const [worldPurpose, setWorldPurpose] = useState('svago'); const [spacesKind, setSpacesKind] = useState('all');
  const [showSpaceAdd, setShowSpaceAdd] = useState(false);
  // Adding to a shared space from outside your collection: a link, a note or a photo.
  const [spaceDraft, setSpaceDraft] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [setsOpen, setSetsOpen] = useState(false);
  const [dashOpen, setDashOpen] = useState(false);
  const [spendRows, setSpendRows] = useState(null);
  const [friendSearch, setFriendSearch] = useState('');
  const friendMatch = p => { const q = friendSearch.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (!q) return true; const t = `${nameOf(p)} ${p.first_name || ''} ${p.last_name || ''} ${p.handle || ''}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return q.split(/\s+/).every(w => t.includes(w)); };
  // Files in spaces (PDF, DWG, PNG): signed links for the PNG previews on screen.
  const spaceFile = useRef();
  const [fileUrls, setFileUrls] = useState({});
  const fmtSize = n => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const addFileToSpace = async file => {
    const worldId = selected?.id;
    const r = await run(() => api.addFileToWorld(worldId, file), 'File aggiunto allo spazio');
    if (r) { reloadWorld(worldId); refreshWorlds(); }
  };
  const openFile = async (i, download = false) => {
    // Open the tab inside the tap (iPhone), then point it at the signed link.
    // In the iPhone app there are no tabs: a link outside the app goes to Safari by itself.
    const win = isNative() ? null : window.open('', '_blank');
    try { const u = await api.fileUrl(i.file_path, { download: download ? i.file_name : '' }); if (win?.location) win.location.href = u; else if (isNative()) window.location.href = u; else window.open(u, '_blank'); }
    catch (err) { win?.close(); toast(friendlyError(err)); }
  };
  // "Le tue richieste" in Your Circle: closed unless you open it (remembered on this device).
  const [asksOpen, setAsksOpen] = useState(() => { try { return localStorage.getItem('mt-asks') === '1'; } catch { return false; } });
  const toggleAsks = () => setAsksOpen(v => { try { localStorage.setItem('mt-asks', v ? '0' : '1'); } catch { /* private mode */ } return !v; });
  // "Le tue raccolte" on home: closed unless you open it (remembered on this device).
  const [railOpen, setRailOpen] = useState(() => { try { return localStorage.getItem('mt-rail') === '1'; } catch { return false; } });
  const toggleRail = () => setRailOpen(v => { try { localStorage.setItem('mt-rail', v ? '0' : '1'); } catch { /* private mode */ } return !v; });
  const spacePhoto = useRef();
  const spaceCam = useRef();
  const [spaceSearch, setSpaceSearch] = useState('');
  const [spaceFilters, setSpaceFilters] = useState([]); // 'kind:svago' | 'kind:lavoro' | 'with:<id>'
  const [spaceSort, setSpaceSort] = useState('recent');
  const [spaceFiltersOpen, setSpaceFiltersOpen] = useState(false);
  const [memTab, setMemTab] = useState('got');
  const [spaceFilter, setSpaceFilter] = useState('all'); // 'all' | 'cat:<category>' | 'by:<user id>'
  const [spaceView, setSpaceView] = useState('recent');
  const [showSpaceFilters, setShowSpaceFilters] = useState(false);
  // Segnala e blocca: a person, or one message they sent you.
  const [circleTab, setCircleTab] = useState(() => { try { return localStorage.getItem('mt-circle-tab') || 'friends'; } catch { return 'friends'; } });
  const [personMenu, setPersonMenu] = useState(null);
  const [chatTab, setChatTab] = useState('friends');
  const [placeRefs, setPlaceRefs] = useState([]); // places picked with @ in the message being written
  const [placeHits, setPlaceHits] = useState({ q: '', list: null });
  const [mapOpen, setMapOpen] = useState(false); // the ⋯ menu on a chat or a friend's page
  const [chatQ, setChatQ] = useState('');
  const [reportTarget, setReportTarget] = useState(null); // { user, message?, body? }
  const [reportReason, setReportReason] = useState('');
  // The menu of a message, the message you are answering, the one you are forwarding.
  const [msgMenu, setMsgMenu] = useState(null); // { m, group, who }
  const [replyTo, setReplyTo] = useState(null); // { m, group, name }
  const [fwd, setFwd] = useState(null); const [fwdTo, setFwdTo] = useState([]); const [fwdQ, setFwdQ] = useState('');
  const heldAt = useRef(0);
  // «Nuova chat»: one friend, a new group, or the same message to several people.
  const [newChatMode, setNewChatMode] = useState('one'); const [newChatPick, setNewChatPick] = useState([]); const [groupName, setGroupName] = useState(''); const [groupKind, setGroupKind] = useState('svago'); const [manyText, setManyText] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportBlock, setReportBlock] = useState(true);
  const [blockedList, setBlockedList] = useState(null);
  const [spaceItem, setSpaceItem] = useState(null);
  // Chiedi consigli: your request (on the advice page), an answer to a friend (answer), the answers you got (ask).
  const [askTitle, setAskTitle] = useState(''); const [askNote, setAskNote] = useState(''); const [askPeople, setAskPeople] = useState([]);
  // «Sposta e condividi» on a discovery: closed until you open it, then it stays as you left it.
  const [actOpen, setActOpenRaw] = useState(() => { try { return localStorage.getItem('mt.actOpen') === '1'; } catch { return false; } });
  const setActOpen = v => { setActOpenRaw(v); try { localStorage.setItem('mt.actOpen', v ? '1' : '0'); } catch { /* ignore */ } };
  const [combineOpen, setCombineOpen] = useState(false);
  const [fyReady, setFyReady] = useState(false); const [fyWorlds, setFyWorlds] = useState({}); const [fyFaces, setFyFaces] = useState([]); // the day's answer is in; what friends share; the photos their cards need
  const [spaceSeeds, setSpaceSeeds] = useState(null); // your places that go into the space about to be made
  const [fySeen, setFySeen] = useState(() => { try { return JSON.parse(readAcct('mt.fyseen', '{}')) || {}; } catch { return {}; } }); // the cards of your own crossings rest a week once seen: url -> the day
  const [forYou, setForYou] = useState([]); const [fyN, setFyN] = useState(0);
  const [fyTaste, setFyTaste] = useState(() => { try { return JSON.parse(readAcct('mt.fytaste', '{}')) || {}; } catch { return {}; } });
  const [fyGone, setFyGone] = useState(() => { try { return JSON.parse(readAcct('mt.fygone', '[]')) || []; } catch { return []; } });
  // Account switch on the same phone: reload what belongs to the new account; the old shared «Per te» cache is dropped.
  useEffect(() => { try { localStorage.removeItem('mt.foryou'); } catch { /* private mode */ } setReactSeen(Number(readAcct('mt-react-seen', '0')) || 0); try { setFyGone(JSON.parse(readAcct('mt.fygone', '[]')) || []); } catch { setFyGone([]); } setForYou([]); }, [api.me]); // eslint-disable-line react-hooks/exhaustive-deps
  const [rdFlip, setRdFlip] = useState(null); const rdTouch = useRef(null); const [askWhat, setAskWhat] = useState(''); const [askPicked, setAskPicked] = useState(false); const [askMore, setAskMore] = useState(false); const [askWhoOpen, setAskWhoOpen] = useState(false); const [occKey, setOccKey] = useState(null); const [chatAsk, setChatAsk] = useState(false); const [sendItem, setSendItem] = useState(null); const [sendTo, setSendTo] = useState([]); const [sendOpts, setSendOpts] = useState(false); const [newChatOpen, setNewChatOpen] = useState(false); const [newChatQ, setNewChatQ] = useState(''); const [ansMore, setAnsMore] = useState(false);
  const askInput = useRef(null);
  const [showSent, setShowSent] = useState(false);
  const [bigFace, setBigFace] = useState(null); // a profile photo, enlarged
  const [showFilters, setShowFilters] = useState(false);
  const [digesting, setDigesting] = useState(null); // id of the discovery being summarised
  // Use with AI: what to give the assistant (everything, collections, a place or theme, or a hand-picked set).
  const [aiMode, setAiMode] = useState('all'); const [aiCols, setAiCols] = useState([]); const [aiQuery, setAiQuery] = useState('');
  const [aiPicked, setAiPicked] = useState([]); const [aiSkip, setAiSkip] = useState([]); const [aiAsk, setAiAsk] = useState('');
  const [askPlace, setAskPlace] = useState(''); const [hereBusy, setHereBusy] = useState(false);
  const [geoHelp, setGeoHelp] = useState(null); const [placeDraft, setPlaceDraft] = useState('');
  const [openAskId, setOpenAskId] = useState(null);
  const [attachOpen, setAttachOpen] = useState(false); const [attachCol, setAttachCol] = useState(null); const [chatCardId, setChatCardId] = useState(null);
  const [answering, setAnswering] = useState(null);
  const [ansItems, setAnsItems] = useState([]); const [ansDraft, setAnsDraft] = useState(''); const [ansSave, setAnsSave] = useState(true);
  const [ansAi, setAnsAi] = useState(false); const [ansSearch, setAnsSearch] = useState('');
  const [renameSpace, setRenameSpace] = useState(null);
  const [showAddCollection, setShowAddCollection] = useState(false);
  // "Raccogli per…": the collection every new save goes to, until you stop. Kept on this device.
  const [focusCol, setFocusCol] = useState(() => { try { return localStorage.getItem('mt.focus') || ''; } catch { return ''; } });
  const [colMenu, setColMenu] = useState(false); const [newDue, setNewDue] = useState(''); const [newFocus, setNewFocus] = useState(true); const [freshCol, setFreshCol] = useState('');
  const omniRef = useRef(null);
  const [newCollection, setNewCollection] = useState('');
  const [notice, setNotice] = useState('');
  const [shareMode, setShareMode] = useState('item');
  const [permission, setPermission] = useState('view');
  const [shareTarget, setShareTarget] = useState('');
  const [shareCollections, setShareCollections] = useState([]);
  const [shareAi, setShareAi] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [profileDraft, setProfileDraft] = useState(null);
  const [legacy, setLegacy] = useState(() => (social ? readLegacy() : null));
  const [invite, setInvite] = useState(null);
  const [busy, setBusy] = useState(false);
  const [photoUrls, setPhotoUrls] = useState({});
  // Home view: Raccolte (one row per collection, the default), Recenti (grid, drag to order), Per data.
  // Order inside each row: yours (drag), newest, oldest, A–Z.
  // The last one saved comes first, always; your own order (by dragging) only when you ask for it in Filtri.
  const [order, setOrderRaw] = useState(() => { try { const v = localStorage.getItem('mt.order2'); return ['mine', 'new', 'old', 'az'].includes(v) ? v : 'new'; } catch { return 'new'; } });
  const setOrder = v => { setOrderRaw(v); try { localStorage.setItem('mt.order2', v); } catch { /* ignore */ } };
  const [view, setView] = useState(() => { try { const v = localStorage.getItem('mt_view2'); return ['shelves', 'recent', 'date'].includes(v) ? v : 'shelves'; } catch { return 'shelves'; } });
  const chooseView = v => { setView(v); try { localStorage.setItem('mt_view2', v); } catch { /* ignore */ } };
  const [edit, setEdit] = useState(null); // detail edit draft
  const [collectionDialog, setCollectionDialog] = useState(null); // { mode: 'rename', id, name }
  // "Raccogli": pick several discoveries on Scoperte, then put them in one collection.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState([]);
  const [gather, setGather] = useState(null); // { ids, name } — the sheet
  const [gatherOff, setGatherOff] = useState(() => { try { return JSON.parse(localStorage.getItem('mt-gather-off')) || []; } catch { return []; } });
  const fileInput = useRef();
  const photoTarget = useRef(null); // item id when replacing a photo, else null

  const toastTimer = useRef();
  const [noticeAct, setNoticeAct] = useState(null); // { label, go } beside the notice
  const toast = (t, act = null) => { setNotice(t); setNoticeAct(act); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setNotice(''), act ? 6000 : 3200); };
  const run = async (fn, ok) => {
    setBusy(true);
    try { const r = await fn(); if (ok) toast(ok); return r === undefined ? true : r; } catch (e) { console.error(e); toast(friendlyError(e)); return undefined; } finally { setBusy(false); }
  };

  // ---- loading & synchronisation ----------------------------------------------
  const refreshArchive = useCallback(async () => {
    const a = await api.loadArchive();
    setCollectionRows(a.collections);
    setItems(a.items);
  }, [api]);
  const circleReady = useRef(false);
  // «Ricordamelo», and the notifications of this phone.
  const [reminders, setReminders] = useState([]); const [remFor, setRemFor] = useState(null); const [push, setPush] = useState('no'); const [pushMute, setPushMute] = useState(mutedKinds); const [pushHelp, setPushHelp] = useState(false); const [pushHint, setPushHint] = useState(() => { try { return localStorage.getItem('mt_push_hint') !== 'no'; } catch { return false; } });
  const [origins, setOrigins] = useState({}); const [bring, setBring] = useState(null); const bringFile = useRef(null);
  const [firstRun, setFirstRun] = useState(() => { try { return localStorage.getItem(scopedKey('mt.first', api.me)) || ''; } catch { return 'done'; } });
  const keepFirst = v => { setFirstRun(v); try { localStorage.setItem(acct('mt.first'), v); } catch { /* private mode */ } };
  const refreshReminders = useCallback(async () => { if (social && api.loadReminders) setReminders(await api.loadReminders()); }, [api, social]);
  useEffect(() => { if (!social || !loaded) return undefined; refreshReminders().catch(e => console.error(e)); let live = true; api.loadOrigins?.().then(o => live && setOrigins(o)).catch(() => {}); refreshPush(api).then(sub => live && setPush(pushState({ sub }))); clearShown();
    const seen = () => { if (document.visibilityState === 'visible') { clearShown(); refreshReminders().catch(() => {}); currentSub().then(sub => live && setPush(pushState({ sub }))); } }; document.addEventListener('visibilitychange', seen); return () => { live = false; document.removeEventListener('visibilitychange', seen); }; }, [api, social, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const pushOn = async () => { if (push === 'home' || push === 'denied') return setPushHelp(true); setBusy(true); try { const st = await turnOn(api); setPush(st); if (st === 'on') toast('Fatto: ti avviso anche con l’app chiusa'); else if (st === 'denied') setPushHelp(true); } catch (e) { console.error(e); toast('Non riesco ad attivarle adesso. Riprova tra poco.'); } finally { setBusy(false); } };
  const pushOff = async () => { setPush(await turnOff(api)); toast('Notifiche spente su questo telefono'); };
  // Offered once, when it makes sense: you have just written to someone, or asked to be reminded.
  const offerPush = text => { if (push !== 'off' && push !== 'home') return false; try { if (localStorage.getItem('mt_push_asked')) return false; localStorage.setItem('mt_push_asked', '1'); } catch { return false; } toast(text, { label: 'Avvisami', go: pushOn }); return true; };
  const refreshCircle = useCallback(async () => { if (social) { setCircle(await api.loadCircle()); circleReady.current = true; } }, [api, social]);
  const refreshThoughts = useCallback(async () => { if (social) setThoughts(await api.loadThoughts()); }, [api, social]);
  const refreshWorlds = useCallback(async () => { if (social) setWorlds(await api.loadWorlds()); }, [api, social]);
  const refreshProfile = useCallback(async () => { if (social) setProfile(await api.loadProfile()); }, [api, social]);
  const refreshAsks = useCallback(async () => { if (social) setAsks(await api.loadAsks()); }, [api, social]);
  const refreshChats = useCallback(async () => { if (social) { const [c, w, g, up, ph] = await Promise.all([api.loadChats(), api.loadWhereabouts(), api.loadSpaceChats().catch(() => ({ last: {}, unread: {} })), api.loadSpaceUpcoming().catch(() => ({ plans: [], dates: [] })), api.loadPlacePhotos().catch(() => [])]); setPlacePhotos(ph); setSpaceChats(g); setSpaceUpcoming(up); setChats(c); setWhereabouts(Object.fromEntries(w.map(x => [x.user_id, x]))); setChatsReady(true); } }, [api, social]);
  // The open space: its group chat and its plan, kept fresh by the live sync.
  const refreshSpace = useCallback(async () => { const id = spaceIdRef.current; if (!id || !social) return; const [c, pl] = await Promise.all([api.loadSpaceChat(id), api.loadSpacePlan(id)]); if (spaceIdRef.current === id) { setSpaceChat({ id, ...c }); setSpacePlan({ id, ...pl }); } }, [api, social]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await Promise.all([refreshArchive(), refreshCircle(), refreshThoughts(), refreshWorlds(), refreshProfile(), refreshAsks(), refreshChats()]);
      } catch (e) { console.error(e); toast(friendlyError(e)); }
      if (alive) setLoaded(true);
    })();
    return () => { alive = false; };
  }, [refreshArchive, refreshCircle, refreshThoughts, refreshWorlds, refreshProfile, refreshAsks, refreshChats]);

  useEffect(() => {
    const pending = new Set();
    let timer;
    const areas = {
      message_reactions: ['chats', 'space'],
      items: ['archive'], collections: ['archive'], connections: ['circle'], world_shares: ['circle'],
      world_share_collections: ['circle'], thoughts: ['thoughts'], worlds: ['worlds'], world_members: ['worlds', 'circle'],
      world_items: ['worlds'], profiles: ['circle', 'profile', 'thoughts', 'asks'], asks: ['asks'], ask_recipients: ['asks'], ask_messages: ['asks'], direct_messages: ['chats'],
      reactions: ['reactions'], gift_claims: ['reactions'],
      world_messages: ['chats', 'space'], world_plans: ['space', 'chats'], world_expenses: ['space'], world_availability: ['space'], world_dates: ['space', 'chats'], world_budgets: ['space', 'chats'], world_proposals: ['space'], world_votes: ['space'], world_decisions: ['space'], world_tasks: ['space'], 
    };
    const flush = async () => {
      const todo = [...pending]; pending.clear();
      try {
        await Promise.all(todo.map(a => ({
          archive: refreshArchive, circle: refreshCircle, thoughts: refreshThoughts, worlds: refreshWorlds, profile: refreshProfile, asks: refreshAsks, chats: refreshChats, space: refreshSpace,
          reactions: async () => setReactTick(t => t + 1),
        })[a]()));
      } catch (e) { console.error(e); }
      setSyncTick(t => t + 1);
    };
    const ALL = ['archive', 'circle', 'thoughts', 'worlds', 'profile', 'asks', 'chats', 'reactions', 'space'];
    const catchUp = (list = ALL) => { list.forEach(a => pending.add(a)); clearTimeout(timer); timer = setTimeout(flush, 150); };
    let joined = false;
    const unsubscribe = api.subscribe(table => {
      (areas[table] || []).forEach(a => pending.add(a));
      clearTimeout(timer);
      timer = setTimeout(flush, 250);
    }, () => { if (joined) catchUp(); joined = true; }); // rejoined: fetch what happened while away
    // Catch up after the app was in the background, the screen was off or the device went offline.
    const onVisible = () => { if (document.visibilityState === 'visible') catchUp(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    window.addEventListener('pageshow', onVisible);
    // Safety net: while the app is on screen, conversations are checked every 20 seconds anyway.
    const poll = setInterval(() => { if (document.visibilityState === 'visible') catchUp(['chats', 'asks', 'thoughts', 'circle', 'space']); }, 20000);
    return () => { unsubscribe(); clearTimeout(timer); clearInterval(poll); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible); window.removeEventListener('pageshow', onVisible); };
  }, [api, refreshArchive, refreshCircle, refreshThoughts, refreshWorlds, refreshProfile, refreshAsks, refreshChats, refreshSpace]);

  useEffect(() => writeNotes(notes), [notes]);

  // Signed, short-lived URLs for every photo currently on screen.
  const visiblePhotos = useMemo(() => [
    ...items.map(i => i.image_path),
    ...(friendData?.items || []).map(i => i.image_path),
    ...(friendWishes || []).map(i => i.image_path),
    ...Object.values(friendItemsOf).flat().map(i => i.image_path),
    ...Object.values(mapWorlds).flatMap(w => w.items).map(i => i.image_path), ...placePhotos.map(p => p.image_path), ...fyFaces,
    ...Object.values(wishesOf).flat().map(i => i.image_path),
    ...thoughts.received.map(t => t.item?.image_path || t.item_image_path),
    ...thoughts.sent.map(t => t.item_image_path),
    ...(worldData?.items || []).map(i => i.image_path),
    ...worlds.flatMap(w => [w.cover_path, ...(w.covers || [])]),
    worldData?.world?.cover_path,
    // faces
    profile?.avatar_path, friend?.avatar_path,
    ...circle.connections.map(c => c.other?.avatar_path),
    ...worlds.flatMap(w => [w.owner?.avatar_path, ...w.others.map(m => m.profile?.avatar_path)]),
    ...(worldData?.members || []).map(m => m.profile?.avatar_path),
    ...thoughts.received.map(t => t.sender?.avatar_path),
  ].filter(Boolean), [items, friendData, friendWishes, friendItemsOf, mapWorlds, placePhotos, fyFaces, wishesOf, thoughts, worldData, worlds, profile, friend, circle]);
  useEffect(() => {
    if (!visiblePhotos.length || !api.photoUrls) return;
    let alive = true;
    api.photoUrls(visiblePhotos).then(m => alive && setPhotoUrls(prev => ({ ...prev, ...m }))).catch(() => {});
    return () => { alive = false; };
  }, [api, visiblePhotos]);

  // Complete links saved before cover images existed (a few per visit, once each).
  const enriching = useRef(false); const enrichedNow = useRef(0);
  useEffect(() => {
    if (!social || !loaded || enriching.current) return;
    let tried = [];
    try { tried = JSON.parse(localStorage.getItem('mt_enriched') || '[]'); } catch { /* ignore */ }
    const todo = items.filter(i => i.url && !i.image_path && !tried.includes(i.id)).slice(0, 5);
    if (!todo.length || enrichedNow.current >= 20) return;
    enrichedNow.current += todo.length; // twenty a visit: many links brought in together never become many calls together
    enriching.current = true;
    (async () => {
      let changed = false;
      for (const it of todo) {
        changed = (await enrichLink(it)) || changed;
        tried.push(it.id);
        try { localStorage.setItem('mt_enriched', JSON.stringify(tried.slice(-4000))); } catch { /* ignore */ }
      }
      enriching.current = false;
      if (changed) refreshArchive();
    })();
  }, [social, loaded, items]); // eslint-disable-line react-hooks/exhaustive-deps

  // Brought in with many others: its picture and title arrive when you open it.
  useEffect(() => { if (screen !== 'detail' || !social || !selected?.url || selected.image_path || Date.now() - selected.created < 15000) return; let tried = []; try { tried = JSON.parse(localStorage.getItem('mt_enriched') || '[]'); } catch { /* ignore */ } if (tried.includes(selected.id)) return; enrichLink(selected).then(d => d && refreshArchive()); }, [screen, selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Invitation link opened before/while signing in.
  useEffect(() => {
    if (!social || !pendingInvite) return;
    api.previewInvitation(pendingInvite)
      .then(p => setInvite(p ? { token: pendingInvite, ...p } : { token: pendingInvite, invalid: true }))
      .catch(() => setInvite({ token: pendingInvite, invalid: true }));
  }, [api, social, pendingInvite]);

  const accepted = circle.connections.filter(c => c.status === 'accepted');
  const incoming = circle.connections.filter(c => c.status === 'pending' && c.incoming);
  // A sound and a word when it happens live: someone accepted your request, or asks to add you.
  const [soundOn, setSoundOn] = useState(() => { try { return localStorage.getItem('mt-sound') !== 'off'; } catch { return true; } });
  const seenConnections = useRef(null);
  useEffect(() => {
    const now = new Map(circle.connections.map(c => [c.id, c.status]));
    const before = seenConnections.current;
    seenConnections.current = now;
    if (!before || !loaded) return;
    const accepted = circle.connections.find(c => c.status === 'accepted' && !c.incoming && before.get(c.id) !== 'accepted');
    const asked = circle.connections.find(c => c.status === 'pending' && c.incoming && !before.has(c.id));
    if (accepted) { play('joined'); toast(`${nameOf(accepted.other)} ha accettato: ora siete amici`); }
    else if (asked) { play('incoming'); toast(`${nameOf(asked.other)} vuole aggiungerti al suo Circle`); }
  }, [circle.connections]); // eslint-disable-line react-hooks/exhaustive-deps
  const outgoing = circle.connections.filter(c => c.status === 'pending' && !c.incoming);
  const unread = thoughts.received.filter(t => !t.read_at).length;
  const worldInvites = worlds.filter(w => w.myStatus === 'invited');
  const answeredBy = id => thoughts.sent.filter(t => t.ask_id === id);
  const askAnswers = id => thoughts.received.filter(t => t.ask_id === id);
  const asksNew = thoughts.received.filter(t => t.ask_id && !t.read_at && asks.mine.some(x => x.id === t.ask_id)).length;
  // Chat messages written to you after you last opened that chat.
  // Chat: everything between you and a friend, in one timeline — messages, the discoveries you
  // open to each other, the requests for advice between you.
  const dmWith = id => chats.messages.filter(m => (m.sender_id === id && m.recipient_id === api.me) || (m.sender_id === api.me && m.recipient_id === id));
  const chatTimeline = id => [
    ...thoughts.sent.filter(t => t.recipient_id === id).map(t => ({ kind: 'disc', t, at: t.created_at, from: api.me })),
    ...thoughts.received.filter(t => t.sender_id === id).map(t => ({ kind: 'disc', t, at: t.created_at, from: id })),
    ...asks.mine.filter(a => a.recipients.some(r => r.id === id)).map(a => ({ kind: 'ask', a, at: a.created_at, from: api.me })),
    ...asks.incoming.filter(a => a.owner_id === id).map(a => ({ kind: 'ask', a, at: a.created_at, from: id })),
    ...dmWith(id).map(m => ({ kind: 'msg', m, at: m.created_at, from: m.sender_id })),
  ].sort((x, y) => new Date(x.at) - new Date(y.at));
  // One analysis per chat, recomputed only when that chat changes or the minute moves on (src/lib/todo.js).
  const chatMemo = useRef(null); if (!chatMemo.current) chatMemo.current = makeChatMemo();
  const chatAnalysis = (id, tl, now) => chatMemo.current(id, tl, api.me, now, KEEP);
  const chatUnread = id => { const r = chats.readAt[id]; return chats.messages.filter(m => m.sender_id === id && m.recipient_id === api.me && (!r || m.created_at > r)).length + thoughts.received.filter(t => t.sender_id === id && t.ask_id && !t.read_at).length + asks.incoming.filter(a => a.owner_id === id && !answeredBy(a.id).length && (!r || a.created_at > r)).length; };
  const msgsNew = chats.messages.filter(m => m.recipient_id === api.me && (!chats.readAt[m.sender_id] || m.created_at > chats.readAt[m.sender_id])).length;
  // The cronoprogramma of the space you're in, when you look at it.
  useEffect(() => {
    if (spaceSec !== 'tasks' || !selected?.id || !api.loadWorldTasks) return undefined;
    let alive = true; const id = selected.id;
    api.loadWorldTasks(id).then(l => alive && setWorldTasks({ id, list: l })).catch(() => {});
    return () => { alive = false; };
  }, [spaceSec, selected?.id, syncTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const asksToAnswer = asks.incoming.filter(a => !answeredBy(a.id).length);
  // Da fare: what your conversations ask of you, with rules of ours (no AI). Most important first.
  // What a chat with one friend leaves to do (questions that still need a fitting answer, promises, plans): src/lib/todo.js.
  const chatTodosOf = (p, now = Date.now()) => {
    const tl = chatTimeline(p.id); const fresh = chatUnread(p.id); const after = sinceMyLast(tl, api.me);
    const lastFresh = fresh ? [...after].reverse().find(x => x.kind === 'msg') : null;
    const unseen = thoughts.received.filter(t => t.sender_id === p.id && !t.ask_id && !t.read_at);
    const w = whereOf(p.id);
    const rows = todoRows({ analysis: chatAnalysis(p.id, tl, now), person: p, name: firstName(p), fresh, lastFresh, unseen, trip: w, now });
    const seen = new Set((chats.reacts || []).filter(r => r.user_id === api.me).map(r => r.direct_id));
    return rows.filter(r => !((r.kind === 'reply' || r.kind === 'new') && seen.has(r.kind === 'new' ? lastFresh?.m?.id : r.sig) && !r.more?.length)).map(r => ({ ...r, go: r.kind === 'trip' ? () => adviseTo(p, w.place) : () => openChat(p) }));
  };
  const todos = () => {
    const out = []; const now = Date.now(); const clip = t => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > 70 ? x.slice(0, 68) + '…' : x; };
    const friends = accepted.map(c => c.other);
    asksToAnswer.forEach(a => { const p = friends.find(f => f.id === (a.owner_id || a.owner?.id)); if (p) out.push({ key: 'ask' + a.id, kind: 'ask', p, title: `${firstName(p)} ti chiede un consiglio`, sub: a.title, act: 'Consiglia', pri: 5, at: a.created_at, keep: true, go: () => openChat(p) }); });
    friends.forEach(p => out.push(...chatTodosOf(p, now)));
    friends.forEach(p => (invites.get(p.id) || []).filter(v => v.state === 'yes' && v.from === api.me && now - v.at < 30 * 864e5 && !tripSpace(v.city, p.id)).forEach(v => out.push({ key: 'tg' + v.id, kind: 'plan', p, title: `${firstName(p)} ci sta: ${v.city}`, sub: 'Create lo spazio del viaggio', act: 'Crea spazio', pri: 4.4, at: new Date(v.at).toISOString(), sig: v.id, keep: true, go: () => fromYes(v.city, p) })));
    activeSpaces.forEach(w => { const last = spaceChats.last[w.id]; if (!last || last.sender_id === api.me || !(spaceChats.unread[w.id] > 0)) return;
      const who = firstName(w.others?.find(o => o.user_id === last.sender_id)?.profile || personById(last.sender_id)) || 'Qualcuno';
      out.push({ key: 'w' + w.id, kind: isQuestion(last.body) ? 'reply' : 'new', space: w, title: w.name, sub: `${who}: «${clip(last.body)}»`, act: isQuestion(last.body) ? 'Rispondi' : 'Leggi', pri: isQuestion(last.body) ? 3.8 : 2.5, at: last.created_at, go: () => openWorld(w, { sec: 'chat' }) }); });
    return groupTodos(out);
  };
  // Nothing waiting for you: «Da fare» stays where it is, says what it is for and shows the next dates of your people.
  const calmChat = () => { const soon = accepted.map(c => c.other).filter(p => p.birthday && daysUntil(p.birthday) <= 21).sort((a, b) => daysUntil(a.birthday) - daysUntil(b.birthday)).slice(0, 2);
    const w = whereOf(api.me); const trip = w?.mode === 'going' ? w : null;
    return { icon: <Check size={17} strokeWidth={2} />, note: 'Niente in sospeso. Domande senza risposta, promesse e appuntamenti delle tue chat compaiono qui da soli.',
      rows: [...(trip ? [{ key: 'my-trip', kind: 'trip', title: `Vai ${atPlace(String(trip.place).split(',')[0])}`, act: 'Prepara', go: () => openCity(trip.place) }] : []),
        ...soon.map(p => ({ key: 'bd' + p.id, kind: 'bday', p, title: `Compleanno di ${firstName(p)}, ${whenLabel(daysUntil(p.birthday)).toLowerCase()}`, act: 'Idee', go: () => openGift(p) }))] }; };
  // Drop what you ticked or what went stale; one row per person or space, the most urgent leads, the rest ride along as «+N».
  const groupTodos = (out, maxDays = KEEP.rowDays) => groupTodosPure(out, todoDone, Date.now(), maxDays);
  const DASH_ICON = { ask: Lightbulb, reply: MessageCircle, new: MessageCircle, date: CalendarClock, promise: Send, trip: Plane, req: UserRoundPlus, disc: Link2, bday: Gift, invite: UsersRound, gift: Gift, holiday: CalendarDays, plan: CalendarDays };
  // One dashboard box for any section: tick or swipe to clear, undo, a ring of progress.
  const dashBox = (box, list, title, idle) => { const all = todoAll === box; const folded = !!dashFold[box]; const shown = all ? list : list.slice(0, 3); const ICON = DASH_ICON;
      const today = new Date().toDateString();
      const doneToday = Object.values(todoDone).filter(d => (d.box || 'chat') === box && new Date(d.at).toDateString() === today).length;
      const cheering = todoCheer.box === box && Date.now() - todoCheer.at < 5200; const undoHere = todoUndo?.box === box ? todoUndo : null;
      if (!list.length && !cheering && !undoHere) { if (!idle) return null;
        // Nothing to tick: the box stays, as a summary of the section and what you can do from here.
        return <section className={'cDash idle' + (folded ? ' folded' : '')} aria-label={title}>
          <header className="cdHead"><button type="button" className="cdToggle" aria-expanded={!folded} aria-label={`${idle.title || title}: ${folded ? 'mostra' : 'nascondi'}`} onClick={() => toggleFold(box)}><span className="cdRing calm" aria-hidden="true">{idle.icon}</span>
            <span className="cdHeadText"><strong>{idle.title || title}</strong></span><span className="cdMore" aria-hidden="true"><ChevronDown size={17} className="cdChev" /></span></button></header>
          {!folded && idle.note && <p className="cdNote">{idle.note}</p>}
          {!folded && idle.rows?.length > 0 && <ul className="cdList">{idle.rows.map((t, i) => { const Ic = ICON[t.kind] || ArrowRight; return <li key={t.key} className="cdItem" style={{ '--i': i }}><div className="cdFace">
            <button type="button" className={'cdRow ' + (t.kind || '')} onClick={t.go}>
            <span className="cdAv" aria-hidden="true">{t.p ? face(t.p) : t.space ? <span className={'av gAv ' + (t.space.purpose === 'lavoro' ? 'gWork' : hueFor(t.space.name))}>{[...t.space.name.trim()][0]?.toUpperCase()}</span> : <span className="av cdEmoji">{t.emoji || <Ic size={18} />}</span>}{(t.p || t.space) && <i className="cdBadge"><Ic size={11} /></i>}</span>
            <span className="cdText"><strong>{t.title}</strong></span><span className="cdAct">{t.act || 'Apri'}</span>
            </button></div></li>; })}</ul>}
        </section>; }
      const left = list.reduce((k, t) => k + 1 + t.more.length, 0); const total = left + doneToday; const frac = total ? doneToday / total : 1; const R = 15, C = 2 * Math.PI * R;
      const tick = rows => { rows = (Array.isArray(rows) ? rows : [rows]).filter(t => !todoLeaving[t.key]); if (!rows.length) return;
        try { navigator.vibrate?.(10); } catch { /* no haptics */ }
        setTodoLeaving(l => { const n = { ...l }; rows.forEach(t => { n[t.key] = true; }); return n; });
        const prev = todoDone; const last = rows.length >= list.length;
        setTimeout(() => {
          setTodoDone(d => { const n = { ...d }; rows.forEach(t => [t, ...(t.more || [])].forEach(x => { n[x.key] = { sig: String(x.sig ?? x.at ?? ''), at: Date.now(), box }; }));
            const old = Date.now() - 14 * 864e5; Object.keys(n).forEach(k => { if (n[k].at < old) delete n[k]; });
            try { localStorage.setItem(todoKey, JSON.stringify(n)); } catch { /* private mode */ } return n; });
          setTodoLeaving(l => { const n = { ...l }; rows.forEach(t => { delete n[t.key]; }); return n; });
          if (last) { setTodoCheer({ box, at: Date.now() }); setTimeout(() => setTodoCheer({}), 5300); }
          clearTimeout(todoUndoTimer.current); setTodoUndo({ box, prev, n: rows.reduce((k, t) => k + 1 + (t.more?.length || 0), 0) });
          todoUndoTimer.current = setTimeout(() => setTodoUndo(null), 5000);
        }, 640); };
      const undo = () => { if (!todoUndo) return; clearTimeout(todoUndoTimer.current); setTodoCheer({});
        setTodoDone(todoUndo.prev); try { localStorage.setItem(todoKey, JSON.stringify(todoUndo.prev)); } catch { /* private mode */ } setTodoUndo(null); };
      const down = (e, t) => { if (e.pointerType === 'mouse') return; todoDrag.current = { key: t.key, x: e.clientX, y: e.clientY, dx: 0, el: e.currentTarget, on: false }; };
      const move = e => { const d = todoDrag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { todoDrag.current = null; return; } if (Math.abs(dx) < 10) return; d.on = true; }
        d.dx = dx; d.el.style.setProperty('--dx', dx + 'px'); d.el.classList.add('dragging'); d.el.classList.toggle('armed', Math.abs(dx) > 84); };
      const up = t => { const d = todoDrag.current; todoDrag.current = null; if (!d?.on) return; d.el.classList.remove('dragging', 'armed');
        if (Math.abs(d.dx) > 84) { d.el.style.setProperty('--dx', (d.dx > 0 ? 1 : -1) * 420 + 'px'); tick(t); } else d.el.style.setProperty('--dx', '0px'); };
      return <section className={'cDash' + (cheering && !list.length ? ' cheer' : '') + (folded && list.length ? ' folded' : '')} aria-label={title}>
        <header className="cdHead"><button type="button" className="cdToggle" aria-expanded={!folded} aria-label={`${title}: ${folded ? 'mostra' : 'nascondi'}`} onClick={() => toggleFold(box)} disabled={!list.length}>
          <span className="cdRing" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r={R} className="cdRingBg" /><circle cx="18" cy="18" r={R} className="cdRingFg" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac) }} /></svg>{!list.length ? <Check size={15} /> : <b>{left}</b>}</span>
          <span className="cdHeadText"><strong>{list.length ? title : 'Tutto fatto'}</strong>{!list.length && <small>Sei in pari.</small>}</span>{list.length > 0 && <span className="cdMore" aria-hidden="true"><ChevronDown size={17} className="cdChev" /></span>}</button>
          {undoHere && <button type="button" className="cdUndo" onClick={undo}>Annulla</button>}
        </header>
        {!folded && list.length > 0 && <ul className="cdList">{shown.map((t, i) => { const Ic = ICON[t.kind] || MessageCircle; return <li key={t.key} className={'cdItem' + (todoLeaving[t.key] ? ' leaving' : '')} style={{ '--i': i }}
          onPointerDown={e => down(e, t)} onPointerMove={move} onPointerUp={() => up(t)} onPointerCancel={() => up(t)}>
          <span className="cdSwipe" aria-hidden="true"><Check size={18} /> Fatto</span>
          <div className="cdFace">
          <button type="button" className="cdCheck" aria-label={`Segna come fatto: ${t.title}`} onClick={() => tick(t)}><Check size={14} /></button>
          <button type="button" className={'cdRow ' + t.kind} onClick={() => { if (!todoDrag.current?.on) t.go(); }}>
          <span className="cdAv" aria-hidden="true">{t.p ? face(t.p) : t.space ? <span className={'av gAv ' + (t.space.purpose === 'lavoro' ? 'gWork' : hueFor(t.space.name))}>{[...t.space.name.trim()][0]?.toUpperCase()}</span> : <span className="av cdEmoji">{t.emoji || '✨'}</span>}<i className="cdBadge"><Ic size={11} /></i></span>
          <span className="cdText"><strong>{t.title}{t.more.length > 0 && <em className="cdMoreN" aria-label={`e altre ${t.more.length}`}>+{t.more.length}</em>}</strong></span><span className="cdAct">{t.act || 'Apri'}</span>
          </button></div></li>; })}</ul>}
        {!folded && list.length > 3 && <div className="cdFoot"><button type="button" className="cdMore" onClick={() => setTodoAll(v => (v === box ? '' : box))}>{all ? 'Mostra meno' : `Mostra tutte (${list.length})`}</button>
          {!undoHere && <button type="button" className="cdAll" onClick={() => tick(list)}><Check size={14} /> Spunta tutte</button>}</div>}
      </section>; };
  const attention = incoming.length + unread + worldInvites.length + asksToAnswer.length;
  const chatNews = msgsNew + asksNew;
  const collectionId = name => collectionRows.find(c => c.name === name)?.id || null;
  const focusRow = collectionRows.find(c => c.id === focusCol) || null;
  const setFocus = id => { setFocusCol(id || ''); try { id ? localStorage.setItem('mt.focus', id) : localStorage.removeItem('mt.focus'); } catch { /* private mode */ } };
  // Where a new save goes: the collection you are gathering for, else Idee.
  const dest = () => (focusRow ? { collection: focusRow.name, collection_id: focusRow.id } : { collection: 'Idee', collection_id: collectionId('Idee') });
  const daysTo = d => (d ? Math.round((new Date(d + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5) : null);
  const dueLabel = d => { const n = daysTo(d); return n == null || n < 0 ? '' : n === 0 ? 'Oggi' : n === 1 ? 'Domani' : `Tra ${n} giorni`; };
  const startTiles = name => <div className="startRow" role="group" aria-label={`Inizia a riempire ${name}`}>
            <button type="button" className="startTile" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => omniRef.current?.focus(), 250); }}><span className="stIc" aria-hidden="true"><Link2 size={22} /></span><strong>Incolla un link</strong><small>Un post, un sito, un video</small></button>
            <button type="button" className="startTile" onClick={() => pickPhoto()}><span className="stIc" aria-hidden="true"><Camera size={22} /></span><strong>Aggiungi una foto</strong><small>Scatta o scegli</small></button>
            <button type="button" className="startTile" onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => omniRef.current?.focus(), 250); }}><span className="stIc" aria-hidden="true"><PenLine size={22} /></span><strong>Scrivi un'idea</strong><small>Due parole bastano</small></button>
          </div>;
  const createCollection = async () => {
    const n = newCollection.trim(); if (!n) return;
    const twin = collectionRows.find(c => c.name.trim().toLowerCase() === n.toLowerCase());
    const row = twin || await run(() => api.addCollection(n.slice(0, 60), collectionRows.length, newDue || null));
    if (!row) return;
    if (twin && newDue) await run(() => api.setCollectionDue(twin.id, newDue));
    await refreshArchive();
    if (newFocus && row.id) setFocus(row.id);
    setNewCollection(''); setNewDue(''); setNewFocus(true); setShowAddCollection(false); setFilter('Tutti'); setFreshCol(row.name || n);
    setTimeout(() => setFreshCol(''), 2400); window.scrollTo({ top: 0, behavior: 'smooth' });
    toast(twin ? `«${twin.name}» c'era già: raccogli lì` : newFocus ? `Da ora raccogli in «${n}»` : `Raccolta «${n}» creata`);
  };

  // ---- archive actions (same behaviour as the prototype) -------------------------
  const add = async () => {
    const raw = entry.trim(); if (!raw) return;
    const many = linksIn(raw); if (many.length > 1 && social) return addMany(many);
    const url = safeUrl(raw) || (/^www\.\S+\.\S+$/i.test(raw) ? safeUrl(`https://${raw}`) : null);
    // Already saved? Open the one you have instead of keeping two (as Pinterest and Instagram do).
    const twin = url && items.find(i => i.url && sameLink(i.url, url));
    if (twin) { setEntry(''); toast(`Ce l'hai già${twin.collection ? `, in «${twin.collection}»` : ''}`); setSelected(twin); setEdit(null); setScreen('detail'); return; }
    const draft = { title: url ? linkLabel(url) : raw.slice(0, 70), url: url || '', note: url ? '' : raw, category: url ? (isVideoLink(url) ? 'Video' : 'Pagine') : 'Appunti', ...dest() };
    const saved = await run(() => api.addItem(draft));
    if (!saved) return;
    setEntry(''); await refreshArchive();
    // Right away: which collection does it go in? Straight into the one you are gathering for,
    // else a guess from what it is, or one you already have.
    if (focusRow) toast(`Salvata in «${focusRow.name}»`); else setGather({ ids: [saved.id], name: groupOf(draft)?.name || '', fresh: draft.title });
    // Enrich links with the real page title and cover image, in the background.
    if (url) { const done = await enrichLink({ ...draft, id: saved.id, image_path: null }); await refreshArchive(); summarize(done || { ...draft, id: saved.id }, { fresh: true }); }
  };
  // Several links pasted together: a discovery each, the ones you already have left alone.
  const addMany = async links => {
    const fresh = links.slice(0, 50).filter(u => !items.some(i => i.url && sameLink(i.url, u))); if (!fresh.length) { setEntry(''); return toast('Li hai già tutti'); }
    const ids = await run(() => api.bringIn(fresh.map(url => ({ url, ref: canonicalUrl(url), title: linkLabel(url), category: isVideoLink(url) ? 'Video' : 'Pagine', collection_id: dest().collection_id })))); if (!ids) return;
    setEntry(''); await refreshArchive(); if (focusRow) toast(`${fresh.length} scoperte in «${focusRow.name}»`); else if (ids.length) setGather({ ids, name: '', fresh: `${ids.length} scoperte` });
  };
  // «Porta qui i tuoi salvati»: the file is read here on the phone; you choose what comes in.
  const openBring = () => setBring({ step: 'pick', from: '' });
  const readBring = async e => { const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return; setBring({ step: 'reading' });
    try { const found = await readFiles(files); const plan = bringPlan(found, u => items.some(i => i.url && canonicalUrl(i.url) === canonicalUrl(u))); setBring(plan.total ? { step: 'choose', plan, off: [] } : { step: 'pick', from: '', none: plan.already ? 'Questi li hai già tutti in morethere.' : 'Qui dentro non trovo cose salvate. Controlla che sia il file giusto.' }); } catch (err) { console.error(err); setBring({ step: 'pick', from: '', none: 'Non riesco a leggere questo file. Prova a scaricarlo di nuovo.' }); } };
  const bringNow = async () => { const list = bring.plan.folders.filter(f => !bring.off.includes(f.name)).flatMap(f => f.list.map(x => ({ ...x, collection: f.name }))); if (!list.length) return; setBring(b => ({ ...b, step: 'saving', n: 0, of: list.length }));
    const named = x => x.title || (x.by && /instagram/.test(x.url) ? `${/\/reel/.test(x.url) ? 'Reel' : 'Post'} di ${x.by}` : x.by) || linkLabel(x.url);
    try { const ids = await api.bringIn(list.map(x => ({ url: x.url, ref: canonicalUrl(x.url), title: named(x), note: x.note, at: x.at, collection: x.collection, category: isMap(x.url) ? 'Luoghi' : isVideoLink(x.url) ? 'Video' : 'Pagine' })), n => setBring(b => b && { ...b, n })); await refreshArchive(); setBring(null); toast(ids.length === 1 ? 'Una scoperta portata qui' : `${ids.length} scoperte portate qui`); } catch (err) { await refreshArchive().catch(() => {}); setBring(b => b && { ...b, step: 'choose' }); toast(friendlyError(err)); } };
  // Title, description and cover image from the page. Never overwrites what
  // the person wrote: the title only while it is still the bare hostname,
  // the note only while empty, the photo only while there is none.
  // "In breve": a few key facts, at the top of the note.
  // On a fresh save it replaces the page's own description; on request it is
  // added above what you wrote.
  const digestText = d => d.points.map(p => `• ${p}`).join('\n');
  const summarize = async (item, { fresh = false, quiet = false } = {}) => {
    const url = safeUrl(item.url || '');
    if (!url || digesting === item.id) return false;
    setDigesting(item.id);
    try {
      const d = await api.digest({ url, title: item.title, description: (item.note || '').split('\n').filter(l => !/^— |^• |^Perché ti interessa|^Contesto:/.test(l)).join('\n'), interests: collections });
      if (!d?.points?.length) { if (!fresh && !quiet) toast('Non riesco a riassumere questa pagina.'); return false; }
      const byline = (item.note || '').split('\n').filter(l => /^— /.test(l)).join('\n');
      // Asked again: the new summary replaces the old one, what you wrote stays.
      const yours = (item.note || '').split('\n').filter(l => !/^— |^• |^Perché ti interessa|^Contesto:/.test(l)).join('\n').trim();
      const note = fresh ? [digestText(d), byline].filter(Boolean).join('\n\n') : [digestText(d), yours, byline].filter(Boolean).join('\n\n');
      await api.updateItem(item.id, { note: note.slice(0, 10000) });
      setItems(arr => arr.map(i => (i.id === item.id ? { ...i, note } : i)));
      setSelected(sel => (sel?.id === item.id ? { ...sel, note } : sel));
      return true;
    } catch { return false; } finally { setDigesting(null); }
  };
  // One preview per link at a time (saving a link and the background pass could both ask).
  const enrichingIds = useRef(new Set());
  // Something new straight into a shared space: it is saved in your collection too (that is
  // where your discoveries live), with the link's real title and cover, then added to the space.
  const addOutsideToSpace = async (file = null) => {
    const raw = spaceDraft.trim();
    if (!file && !raw) return;
    const worldId = selected?.id;
    const ok = await run(async () => {
      let draft;
      if (file) {
        const path = await api.uploadPhoto(file);
        const taken = (await photoTakenDate(file)) || todayIso();
        draft = { title: raw.slice(0, 70) || `Foto del ${fmtMemory(taken)}`, url: '', note: '', category: 'Foto', image_path: path, memory_date: taken };
      } else {
        const url = safeUrl(raw) || (/^www\.\S+\.\S+$/i.test(raw) ? safeUrl(`https://${raw}`) : null);
        draft = url ? { title: linkLabel(url), url, note: '', category: isVideoLink(url) ? 'Video' : 'Pagine' }
          : { title: raw.slice(0, 70), url: '', note: raw, category: 'Appunti' };
      }
      const saved = await api.addItem({ ...draft, collection: 'Idee', collection_id: collectionId('Idee') });
      if (draft.url) await enrichLink({ ...draft, id: saved.id, image_path: null }).catch(() => false);
      await api.addItemToWorld(worldId, saved.id);
    }, 'Aggiunto al vostro spazio');
    if (ok !== undefined) { setSpaceDraft(''); reloadWorld(worldId); refreshWorlds(); refreshArchive(); }
  };
  const enrichLink = async (item) => {
    const url = safeUrl(item.url || '');
    if (!url || enrichingIds.current.has(item.id)) return false;
    // A place on Google Maps: its preview is a generic map of the world, not the place.
    if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps\//.test(url)) return false;
    enrichingIds.current.add(item.id);
    try {
      try { const t = JSON.parse(localStorage.getItem('mt_enriched') || '[]'); if (!t.includes(item.id)) localStorage.setItem('mt_enriched', JSON.stringify([...t, item.id].slice(-4000))); } catch { /* ignore */ }
      const p = await api.linkPreview(url);
      if (!p) return false;
      const patch = {};
      const host = new URL(url).hostname.replace(/^www\./, '');
      const placeholder = !item.title || item.title === host || item.title === linkHost(url) || item.title === linkLabel(url);
      if (p.title && placeholder) patch.title = p.title.slice(0, 300);
      // The post's text, then who posted it ("— Adam Glyn su Facebook").
      const by = p.author ? `— ${p.author}${p.site ? ` su ${p.site}` : ''}` : '';
      const note = [p.description, by].filter(Boolean).join('\n\n');
      if (note && !item.note) patch.note = note.slice(0, 1200);
      if (p.image && !item.image_path && api.photosEnabled !== false) {
        const blob = await api.previewImage(p.image);
        if (blob) patch.image_path = await api.uploadPhoto(blob);
      }
      if (!Object.keys(patch).length) return false;
      await api.updateItem(item.id, patch);
      setSelected(sel => (sel?.id === item.id ? { ...sel, ...patch } : sel));
      return { ...item, ...patch };
    } catch { return false; } // previews are best effort
    finally { enrichingIds.current.delete(item.id); }
  };
  useEffect(() => {
    setExtFile(null);
    const url = screen === 'thought' || sendItem ? photoUrls[selected?.image_path] : null;
    if (!url) return;
    let alive = true;
    // The copy that travels outside carries the morethere mark.
    fetch(url).then(r => r.blob()).then(b => watermark(b).catch(() => b)).then(b => alive && setExtFile(new File([b], 'morethere.jpg', { type: b.type || 'image/jpeg' }))).catch(() => {});
    return () => { alive = false; };
  }, [screen, selected?.image_path, photoUrls, sendItem]);

  // Something shared to morethere from another app (Instagram, browser, photos…).
  const handledShare = useRef(false);
  useEffect(() => {
    if (!loaded || !pendingShare || handledShare.current) return;
    handledShare.current = true;
    const s = pendingShare; onShareHandled?.();
    (async () => {
      let file = null;
      if (s.media && 'caches' in window) {
        try {
          const cache = await caches.open('mt-share');
          const r = await cache.match('/__shared-media');
          if (r) { const b = await r.blob(); file = new File([b], 'condiviso.jpg', { type: b.type || 'image/jpeg' }); await cache.delete('/__shared-media'); }
        } catch { /* no shared file */ }
      }
      const all = [s.url, s.text, s.title].filter(Boolean).join(' ');
      const url = safeUrl((all.match(/https?:\/\/[^\s<>"']+/) || [])[0] || '');
      const words = [s.title, s.text].filter(Boolean).join('\n').replace(/https?:\/\/[^\s<>"']+/g, '').replace(/\s+\n/g, '\n').trim();
      await run(async () => {
        let draft;
        if (file) {
          const taken = (await photoTakenDate(file)) || todayIso();
          const image_path = await api.uploadPhoto(file);
          draft = { title: (s.title || words.split('\n')[0] || `Foto del ${fmtMemory(taken)}`).slice(0, 300), url: url || '', note: s.title ? words : '', category: 'Foto', image_path, memory_date: taken };
        } else if (url && items.some(i => i.url && sameLink(i.url, url))) {
          const twin = items.find(i => i.url && sameLink(i.url, url)); setSelected(twin); setEdit(null); setScreen('detail'); toast(`Ce l'hai già${twin.collection ? `, in «${twin.collection}»` : ''}`); return;
        } else if (url) {
          draft = { title: linkLabel(url), url, note: words.slice(0, 10000), category: isVideoLink(url) ? 'Video' : 'Pagine' };
        } else if (words) {
          draft = { title: words.slice(0, 70), url: '', note: words.slice(0, 10000), category: 'Appunti' };
        } else return;
        const saved = await api.addItem({ ...draft, ...dest() });
        let item = { ...draft, id: saved.id, ...dest(), created: Date.now(), image_path: draft.image_path || null };
        // Saved and shown at once; the cover, title and "In breve" follow in the background.
        if (url && !file) enrichLink({ ...item, note: '' }).then(done => { refreshArchive(); summarize(done || item, { fresh: !item.note }); });
        await refreshArchive();
        setSelected(sel => (sel?.id === item.id ? sel : item));
        setScreen('detail');
        if (!focusRow) setGather({ ids: [saved.id], name: groupOf(draft)?.name || '', fresh: draft.title });
      }, focusRow ? `Salvato in «${focusRow.name}»` : undefined);
    })();
  }, [loaded, pendingShare]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickPhoto = (itemId = null) => { photoTarget.current = itemId; fileInput.current?.click(); };
  const onPhotoChosen = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    const targetId = photoTarget.current; photoTarget.current = null;
    await run(async () => {
      const path = await api.uploadPhoto(file);
      if (targetId) {
        const old = items.find(i => i.id === targetId)?.image_path;
        await api.updateItem(targetId, { image_path: path });
        if (old && api.releasePhoto) await api.releasePhoto(old);
        setSelected(sel => (sel?.id === targetId ? { ...sel, image_path: path } : sel));
        await refreshArchive();
      } else {
        // Saved right away (nothing is lost), then opened so it can be described.
        const taken = (await photoTakenDate(file)) || todayIso();
        const title = entry.trim().slice(0, 70) || `Foto del ${fmtMemory(taken)}`;
        const saved = await api.addItem({ title, url: '', note: '', category: 'Foto', ...dest(), image_path: path, memory_date: taken });
        setEntry('');
        await refreshArchive();
        const item = { id: saved.id, title, url: '', note: '', category: 'Foto', ...dest(), image_path: path, memory_date: taken, created: Date.now() };
        setSelected(item);
        setEdit({ title, url: '', note: '', memory_date: taken, fresh: true });
        setScreen('detail');
      }
    }, targetId ? 'Foto aggiornata' : 'Foto salvata. Raccontala con un titolo e una nota.');
  };
  const removeItem = async (item) => {
    const prev = items; setItems(v => v.filter(x => x.id !== item.id));
    try { await api.deleteItem(item); } catch (e) { setItems(prev); toast(friendlyError(e)); }
  };
  const saveEdit = async () => {
    const title = edit.title.trim();
    if (!title) return toast('Dai un titolo a questa scoperta');
    const url = edit.url.trim() ? safeUrl(edit.url.trim()) : '';
    if (edit.url.trim() && !url) return toast('Il link deve iniziare con http:// o https://');
    const patch = { title: title.slice(0, 300), note: edit.note.slice(0, 10000), url: url || '', memory_date: edit.memory_date || null };
    const moved = selected.spot && (patch.title !== selected.title || patch.url !== (selected.url || '')); // another name or link: it is looked up again
    const ok = await run(async () => { const o = await api.updateItem(selected.id, patch); if (moved) await api.setSpot?.(selected.id, null); return o ?? true; }, 'Modifiche salvate');
    if (ok !== undefined) { if (moved) forgetSpot(selected.id); setSelected({ ...selected, ...patch, ...(moved ? { spot: null } : {}) }); setEdit(null); refreshArchive(); }
  };
  const activeCollection = collectionRows.find(c => c.name === filter);
  const stopPicking = () => { setPicking(false); setPicked([]); };
  // Hold a discovery to start choosing, with that one already chosen (as in Photos and Messages).
  const startPicking = id => { setPicking(true); setPicked(v => (v.includes(id) ? v : [...v, id])); longPressed.current = { id, t: Date.now() }; try { navigator.vibrate?.(12); } catch { /* not supported */ } };
  const pressTimer = useRef(); const pressAt = useRef(null); const longPressed = useRef(null); const dragging = useRef(false);
  const holdProps = id => ({
    onPointerDown: e => { if (picking || e.button > 0) return; pressAt.current = [e.clientX, e.clientY]; clearTimeout(pressTimer.current); pressTimer.current = setTimeout(() => { if (!dragging.current) startPicking(id); }, 480); },
    onPointerMove: e => { if (pressAt.current && Math.hypot(e.clientX - pressAt.current[0], e.clientY - pressAt.current[1]) > 10) { clearTimeout(pressTimer.current); pressAt.current = null; } },
    onPointerUp: () => { clearTimeout(pressTimer.current); pressAt.current = null; },
    onPointerCancel: () => { clearTimeout(pressTimer.current); pressAt.current = null; },
    onContextMenu: e => e.preventDefault(),
  });
  const openOrPick = i => { const lp = longPressed.current; longPressed.current = null; if (lp && lp.id === i.id && Date.now() - lp.t < 900) return; if (picking) togglePick(i.id); else { setSelected(i); setEdit(null); setScreen('detail'); } };
  const togglePick = id => setPicked(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]));
  const themeName = i => { const t = facets.get(i.id)?.themes?.[0]; return t ? themeLabel(t) : ''; };
  const openGather = ids => setGather({ ids, name: nameFor(items.filter(i => ids.includes(i.id)), themeName) });
  // Into a collection by name: the existing one (any case), or a new one.
  // «Provata»: one tap marks it, then two words for who will go after you (they can be skipped). Tapped again, it opens
  // the words, and from there it goes back to «da provare».
  const [triedFor, setTriedFor] = useState(null); const triedQueue = useRef(Promise.resolve()); // { id, title, words }
  const setTried = async (it, at, words = '') => { const put = (o, a, w) => ({ ...o, done_at: a, done_note: w }); const show = (a, w) => { setItems(arr => arr.map(i => (i.id === it.id ? put(i, a, w) : i))); setSelected(v => (v && v.id === it.id ? put(v, a, w) : v)); };
    const old = [it.done_at || null, it.done_note || '']; show(at, words.trim());
    try { const go = triedQueue.current.then(() => api.setTried(it.id, { at, words })); triedQueue.current = go.catch(() => {}); await go; return true; } catch (e) { console.error(e); show(...old); toast(e?.message === 'objectionable' ? friendlyError(e) : 'Non sono riuscito a salvarlo. Riprova.'); return false; } };
  const markTried = async it => { setTriedFor({ id: it.id, title: it.title, words: it.done_note || '', edit: !!it.done_at }); if (!it.done_at) await setTried(it, new Date().toISOString()); };
  const adviserOf = it => { const t = thoughts.received.find(x => { const src = x.item || { title: x.item_title, url: x.item_url }; return src.url && it.url ? canonicalUrl(src.url) === canonicalUrl(it.url) : fold(src.title || '') === fold(it.title); }); return t ? accepted.find(c => c.other.id === t.sender_id)?.other || null : null; };
  const triedSheet = () => { const it = items.find(i => i.id === triedFor.id); if (!it) return null; const close = () => setTriedFor(null); const words = triedFor.words.trim();
    const save = async () => { const said = words !== (it.done_note || ''); if (said && !(await setTried(it, it.done_at || new Date().toISOString(), words))) return; close();
      const p = said || !triedFor.edit ? adviserOf(it) : null; const name = shortTitle(it.title, placeOf(it, knownPlaces) || ''); // whoever suggested it would love to know
      toast(words ? 'Lo leggerà chi vede questa scoperta' : 'Segnata come provata', p ? { label: `Dillo a ${firstName(p)}`, go: () => { leaveMap(); openChat(p); setAnsDraft(words ? `Ho provato «${name}»: ${words}` : `Ho provato «${name}»: grazie del consiglio!`); } } : null); };
    return <div className="overlay triedOv" role="presentation" onClick={close}><form className="modal sheet triedSheet" role="dialog" aria-modal="true" aria-label="Com’era?" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }} onSubmit={e => { e.preventDefault(); save(); }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Com’era?</h2><button type="button" className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
      <p className="plLine">{isBlockText(it.title) ? titleFromUrl(it.url) || it.title : it.title}</p>
      <textarea className="fwAsk" rows={2} maxLength={140} enterKeyHint="done" aria-label="Due parole per chi ci andrà" placeholder="Due parole per chi verrà dopo di te" value={triedFor.words} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }} onChange={e => setTriedFor(v => ({ ...v, words: e.target.value.replace(/\n/g, ' ') }))} />
      <button type="submit" className="pill primary wide">Fatto</button>
      {triedFor.edit && <button type="button" className="plAsk" onClick={async () => { close(); if (await setTried(it, null)) toast('Di nuovo da provare'); }}>Rimetti tra quelle da provare</button>}
    </form></div>; };
  const gatherInto = async (rawName, ids) => {
    const name = rawName.trim().slice(0, 60);
    if (!name || !ids.length) return;
    const ok = await run(async () => {
      let row = collectionRows.find(c => c.name.trim().toLowerCase() === name.toLowerCase());
      if (!row) row = await api.addCollection(name, collectionRows.length);
      await api.moveToCollection(ids, row.id);
      setItems(arr => arr.map(i => (ids.includes(i.id) ? { ...i, collection: row.name, collection_id: row.id } : i)));
      if (selected && ids.includes(selected.id)) setSelected(v => ({ ...v, collection: row.name, collection_id: row.id }));
      return row.name;
    });
    if (ok === undefined) return;
    try { localStorage.setItem('mt_lastCol', ok); } catch { /* ignore */ }
    toast(`${ids.length === 1 ? 'Spostata' : `${ids.length} scoperte spostate`} in «${ok}»`);
    setGather(null); stopPicking(); refreshArchive();
  };
  const dismissGather = name => setGatherOff(v => { const n = [...v, name]; try { localStorage.setItem('mt-gather-off', JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const renameCollection = async () => {
    const name = collectionDialog.name.trim();
    if (!name) return;
    const ok = await run(() => api.renameCollection(collectionDialog.id, name), 'Raccolta rinominata');
    if (ok !== undefined) { setCollectionDialog(null); setFilter(name); refreshArchive(); }
  };
  const deleteCollection = async () => {
    if (!activeCollection) return;
    const n = items.filter(i => i.collection_id === activeCollection.id).length;
    if (!window.confirm(`Eliminare la raccolta "${activeCollection.name}"?${n ? ` Le ${n} scoperte che contiene restano nel tuo archivio, senza raccolta.` : ''}`)) return;
    const ok = await run(() => api.deleteCollection(activeCollection.id), 'Raccolta eliminata');
    if (ok !== undefined) { setFilter('Tutti'); refreshArchive(); }
  };
  // Dynamic filters: the themes and sources your discoveries actually have, worked out
  // from what each one says (not morethere's own lines), plus your collections.
  const gatherHint = useMemo(() => (loaded ? suggestGroup(items, { dismissed: gatherOff }) : null), [items, gatherOff, loaded]);
  const facets = useMemo(() => new Map(items.map(i => [i.id, { themes: themesOf(`${i.title} ${ownWords(i.note)}`, { kind: '' }), source: sourceOf(i)?.id || '' }])), [items]);
  const matches = (i, f) => {
    if (f === 'Tutti') return true;
    if (f.startsWith('tema:')) return facets.get(i.id)?.themes.includes(f.slice(5));
    if (f.startsWith('fonte:')) return facets.get(i.id)?.source === f.slice(6);
    if (f === 'desideri') return i.wish;
    if (f === 'stato:done') return !!i.done_at;
    if (f === 'stato:todo') return !i.done_at;
    return i.collection === f;
  };
  // One bar: a link is something to save, anything else searches your discoveries as you type.
  const searchIndex0 = useRef(null);
  const entryLinks = linksIn(entry);
  const entryUrl = (entryLinks.length > 1 && entryLinks[0]) || safeUrl(entry.trim()) || (/^www\.\S+\.\S+$/i.test(entry.trim()) ? safeUrl(`https://${entry.trim()}`) : null);
  const search = entryUrl ? '' : entry.trim();
  const kindOfKey = k => (k.startsWith('tema:') ? 'tema' : k.startsWith('fonte:') ? 'fonte' : k.startsWith('stato:') ? 'stato' : 'raccolta');
  const matchesAll = i => ['tema', 'fonte', 'stato', 'raccolta'].every(kd => { const on = filters.filter(k => kindOfKey(k) === kd); return !on.length || on.some(k => matches(i, k)); });
  // Search is your memory: every word must appear somewhere (title, note, link, raccolta, tipo, date), accents ignored.
  // Each discovery is folded once (src/lib/library.js); typing a letter only compares.
  // Who it came from: kept from a friend's collection, or sent to you and saved.
  const sentBy = useMemo(() => { const m = new Map(); [...(thoughts.received || [])].reverse().forEach(t => { const url = t.item?.url || t.item_url; const k = url ? canonicalUrl(url) : fold(t.item?.title || t.item_title || ''); if (k) m.set(k, t.sender_id); }); return m; }, [thoughts.received]);
  const originOf = i => { const id = i && (origins[i.id] || sentBy.get(i.url ? canonicalUrl(i.url) : fold(i.title || ''))); return id ? accepted.find(c => c.other?.id === id)?.other || null : null; };
  const originRef = useRef(originOf); originRef.current = originOf; const originKey = useRef(null); if (originKey.current?.[0] !== origins || originKey.current?.[1] !== sentBy) { originKey.current = [origins, sentBy]; searchIndex0.current?.reset(); }
  const searchIndex = searchIndex0; if (!searchIndex.current) searchIndex.current = makeSearchIndex(i => [i.memory_date && fmtMemory(i.memory_date, true), sourceOf(i)?.label, originRef.current(i)?.display_name].filter(Boolean).join(' '));
  const filtered = useMemo(() => searchItems(items.filter(matchesAll), search, searchIndex.current), [items, filters, search, facets, origins, sentBy]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Per data": by the date of the memory (or when it was saved), grouped by month.
  const posOf = i => i.position ?? -i.created;
  // Mouse: drag after a few pixels. Touch: long press, so scrolling still works.
  const dragSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const whenOf = i => i.memory_date || new Date(i.created).toISOString().slice(0, 10);
  const sorted = useMemo(() => (view === 'date' ? [...filtered].sort((a, b) => whenOf(b).localeCompare(whenOf(a)) || b.created - a.created || String(a.id).localeCompare(String(b.id))) : [...filtered].sort((a, b) => posOf(a) - posOf(b) || String(a.id).localeCompare(String(b.id)))), [filtered, view]); // eslint-disable-line react-hooks/exhaustive-deps
  // Drag and drop: the moved discovery lands halfway between its new neighbours.
  const onDragEnd = async ({ active, over, delta }) => {
    dragging.current = false;
    // Held and let go without moving: that is "choose this one", not a move.
    if (delta && Math.hypot(delta.x, delta.y) < 6) { startPicking(active.id); return; }
    if (!over || active.id === over.id) return;
    const a = sorted.find(i => i.id === active.id), b = sorted.find(i => i.id === over.id);
    if (!a || !b || (a.collection || '') !== (b.collection || '')) return; // only within its own row
    // Neighbours are taken in the same row, so the new place is exactly where it was dropped.
    const rowItems = sorted.filter(i => (i.collection || '') === (a.collection || ''));
    const from = rowItems.findIndex(i => i.id === active.id), to = rowItems.findIndex(i => i.id === over.id);
    if (from < 0 || to < 0) return;
    const moved = arrayMove(rowItems, from, to);
    const prev = moved[to - 1], next = moved[to + 1];
    const position = prev && next ? (posOf(prev) + posOf(next)) / 2 : prev ? posOf(prev) + 1000 : posOf(next) - 1000;
    const before = items;
    setItems(v => v.map(i => (i.id === active.id ? { ...i, position } : i)));
    try { await api.moveItem(active.id, position); } catch (e) { setItems(before); toast(e?.message === 'order-unsupported' ? 'Spostamento non ancora disponibile' : friendlyError(e)); }
  };
  // Every view is made of rows you scroll sideways, filtered or not:
  //   Raccolte  one row per collection (inside one collection: one row per month), drag to order
  //   Recenti   Oggi, Ieri, Questa settimana, Questo mese, then month by month, newest first
  //   Per data  one row per month of the memory
  const monthLabel = key => { const [y, m] = key.split('-').map(Number); const l = new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }); return l.charAt(0).toUpperCase() + l.slice(1); };
  const byMonthOf = (list, when) => { const g = []; for (const i of list) { const key = when(i).slice(0, 7); if (g[g.length - 1]?.key !== key) g.push({ key, name: monthLabel(key), items: [] }); g[g.length - 1].items.push(i); } return g; };
  const groupBy = view === 'shelves' && !collections.includes(filter) ? 'collection' : view === 'recent' ? 'period' : 'month';
  // Equal keys are broken by id: the same list always comes out in the same order.
  const tie = (a, b) => String(a.id).localeCompare(String(b.id));
  const orderCmp = order === 'new' ? (view === 'date' ? null : (a, b) => b.created - a.created || tie(a, b)) : order === 'old' ? (a, b) => a.created - b.created || tie(a, b) : order === 'az' ? (a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'it', { sensitivity: 'base', numeric: true }) || tie(a, b) : null;
  const orderedAll = useMemo(() => (search ? [...items.filter(matchesAll)].sort((a, b) => sorted.indexOf(a) - sorted.indexOf(b) || b.created - a.created) : sorted), [items, filters, facets, search, sorted]); // eslint-disable-line react-hooks/exhaustive-deps
  const shelvesRaw = useMemo(() => {
    if (groupBy === 'collection') {
      const today = new Date().toISOString().slice(0, 10); const bare = sorted.length === filtered.length && filter === 'Tutti';
      // Searching a collection by name: it comes first, whole (all its discoveries, even when empty).
      const named = new Set(collectionHits(collectionRows.map(c => c.name), search));
      const rows = collectionRows.map(c => ({ key: c.name, name: c.name, link: c.name, id: c.id, due: c.due_on, hit: named.has(c.name),
        items: named.has(c.name) ? orderedAll.filter(i => i.collection === c.name) : sorted.filter(i => i.collection === c.name) }))
        .filter(r => r.hit || r.items.length || (bare && !entry.trim() && (r.id === focusCol || (r.due && r.due >= today))));
      if (named.size) rows.sort((a, b) => (b.hit ? 1 : 0) - (a.hit ? 1 : 0));
      const f = rows.findIndex(r => r.id === focusCol); if (f > 0) rows.unshift(rows.splice(f, 1)[0]);
      // Collections combined from the filter bar read in the order you added them: a plan in sequence.
      const picked = filters.filter(k => kindOfKey(k) === 'raccolta');
      if (picked.length > 1) rows.sort((a, b) => ((picked.indexOf(a.name) + 1) || 99) - ((picked.indexOf(b.name) + 1) || 99));
      const loose = sorted.filter(i => !i.collection || !collections.includes(i.collection));
      if (loose.length) rows.push({ key: '__none', name: 'Senza raccolta', items: loose });
      return rows;
    }
    if (groupBy === 'period') {
      const now = new Date(); const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const week = day - ((now.getDay() + 6) % 7) * 86400000; const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const recent = [...filtered].sort((a, b) => b.created - a.created);
      const bucket = i => (i.created >= day ? ['oggi', 'Oggi'] : i.created >= day - 86400000 ? ['ieri', 'Ieri'] : i.created >= week ? ['sett', 'Questa settimana'] : i.created >= month ? ['mese', 'Questo mese'] : null);
      const rows = [];
      for (const i of recent) {
        const b = bucket(i) || [new Date(i.created).toISOString().slice(0, 7), monthLabel(new Date(i.created).toISOString().slice(0, 7))];
        if (rows[rows.length - 1]?.key !== b[0]) rows.push({ key: b[0], name: b[1], items: [] });
        rows[rows.length - 1].items.push(i);
      }
      return rows;
    }
    // Inside a collection: by when you saved them, the last one first.
    return view === 'date' ? byMonthOf(sorted, whenOf) : byMonthOf([...sorted].sort((a, b) => b.created - a.created || tie(a, b)), i => new Date(i.created).toISOString());
  }, [groupBy, sorted, filtered, collections, collectionRows, focusCol, filter, entry, view, orderedAll, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const shelves = useMemo(() => (orderCmp ? shelvesRaw.map(r => ({ ...r, items: [...r.items].sort(orderCmp) })) : shelvesRaw), [shelvesRaw, order, view]); // eslint-disable-line react-hooks/exhaustive-deps
  const byMonth = useMemo(() => {
    if (view !== 'date') return [];
    const groups = [];
    for (const i of sorted) {
      const key = whenOf(i).slice(0, 7);
      if (groups[groups.length - 1]?.key !== key) {
        const [y, m] = key.split('-').map(Number);
        const label = new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
        groups.push({ key, label: label.charAt(0).toUpperCase() + label.slice(1), items: [] });
      }
      groups[groups.length - 1].items.push(i);
    }
    return groups;
  }, [sorted, view]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (list, key) => list.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
  const themeCounts = [...count([...facets.values()].flatMap(f => f.themes)).entries()].sort((a, b) => b[1] - a[1]);
  const sourceCounts = [...count([...facets.values()].map(f => f.source).filter(Boolean)).entries()].sort((a, b) => b[1] - a[1]);
  const SOURCE_LABEL = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', x: 'X', linkedin: 'LinkedIn', threads: 'Threads', pinterest: 'Pinterest', photo: 'Foto', note: 'Note' };
  const chips = [
    { key: 'Tutti', label: 'Tutti' },
    ...themeCounts.map(([id, n]) => ({ key: `tema:${id}`, label: themeLabel(id), n, aria: `Tema: ${themeLabel(id)}` })),
    ...sourceCounts.map(([id, n]) => ({ key: `fonte:${id}`, label: SOURCE_LABEL[id] || id, n, aria: `Fonte: ${SOURCE_LABEL[id] || id}`, source: true })),
    ...collections.map(c => ({ key: c, label: c, collection: true, n: items.filter(i => i.collection === c).length })),
    ...(items.some(i => i.done_at) ? [{ key: 'stato:todo', label: 'Da provare', n: items.filter(i => !i.done_at).length, aria: 'Stato: da provare', state: true }, { key: 'stato:done', label: 'Provate', n: items.filter(i => i.done_at).length, aria: 'Stato: provate', state: true }] : []),
  ];
  // On a phone: "Tutti", the three themes you have most, and "Filtri" for everything else.
  const quickChips = [chips[0], ...chips.filter(c => c.key.startsWith('tema:')).slice(0, 3)];
  const activeChip = chips.find(c => c.key === filter);
  const activeChips = filters.map(k => chips.find(c => c.key === k)).filter(Boolean);
  // Only collections picked: offer the others to combine, in sequence (Idee → Alberghi → Regali).
  const onlyCols = filters.length > 0 && filters.every(k => kindOfKey(k) === 'raccolta' && collections.includes(k));
  const combinable = onlyCols ? collectionRows.filter(c => !filters.includes(c.name) && items.some(i => i.collection === c.name)) : [];
  // A filter that no longer applies (its last discovery was removed) falls back to all.
  useEffect(() => { if (loaded && filters.some(k => /^(tema|fonte):/.test(k) && !chips.some(c => c.key === k))) setFilters(f => f.filter(k => !/^(tema|fonte):/.test(k) || chips.some(c => c.key === k))); }, [filters, chips.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = () => { setTrail([]); screenRef.current = 'home'; setScreenRaw('home'); setSelected(null); setFriend(null); setFriendData(null); setWorldData(null); setEdit(null); };
  const goBack = () => {
    let k = trail.length - 1;
    while (k >= 0 && FLOWS.includes(trail[k]) && FLOWS.includes(screen) === false) k -= 1;
    const prev = trail[k];
    if (!prev || prev === 'home') return back();
    setTrail(t => t.slice(0, k));
    setEdit(null);
    if (prev === 'worlds' || prev === 'spaces' || prev === 'circle') setWorldData(null);
    screenRef.current = prev;
    setScreenRaw(prev);
  };

  // ---- AI Context Builder ----------------------------------------------------------
  // Trasferisci a AI: copy the context and open Claude or ChatGPT with it already in the
  // message box. Both run inside the tap (iPhone allows the clipboard and new windows only
  // there); when the text is too long for a link, the assistant opens empty and you paste.
  // The official sites: claude.ai (Anthropic) and chatgpt.com (OpenAI).
  const AI_DEST = { claude: { name: 'Claude', site: 'claude.ai', by: 'Anthropic', url: 'https://claude.ai/new', q: 'q' }, chatgpt: { name: 'ChatGPT', site: 'chatgpt.com', by: 'OpenAI', url: 'https://chatgpt.com/', q: 'q' } };
  const [aiDest, setAiDestRaw] = useState(() => { try { return localStorage.getItem('mt-ai-dest') || ''; } catch { return ''; } });
  const setAiDest = d => { setAiDestRaw(d); try { localStorage.setItem('mt-ai-dest', d); } catch { /* private mode */ } };
  const [aiPending, setAiPending] = useState(null);
  // "Aggiungi a uno spazio" from a discovery: which item, and the spaces it went to now.
  const [toSpace, setToSpace] = useState(null);
  const addToSpace = async (item, w) => {
    const r = await run(() => api.addItemToWorld(w.id, item.id), `Aggiunto a ${w.name}`);
    if (r !== undefined) refreshWorlds();
  };
  const sendToAI = (text, dest) => {
    const d = AI_DEST[dest]; if (!d) return;
    setAiDest(dest); setAiPending(null);
    let copied = true;
    try { navigator.clipboard.writeText(text).catch(() => {}); } catch { copied = false; }
    const short = textForLink(text);
    const fits = !!short;
    const url = fits ? `${d.url}?${d.q}=${encodeForLink(short)}` : d.url;
    const win = window.open(url, '_blank', 'noopener');
    if (!win && !copied) { setExportText(text); setScreen('export'); return; }
    toast(fits ? `Apro ${d.name} con le tue scoperte già scritte: premi invio.` : `Copiato. In ${d.name} tieni premuto nel messaggio e scegli Incolla.`);
  };
  // Every time you choose: Claude or ChatGPT.
  const deliverAI = text => setAiPending(text);
  const exportAI = async (data = items) => deliverAI(buildAIContext(data));
  // Trasferisci a AI from what you are looking at: a collection, a search, or everything.
  const startAI = ({ collection = '', query = '' } = {}) => {
    setAiMode(collection ? 'collection' : query ? 'search' : 'all'); setAiCols(collection ? [collection] : []); setAiQuery(query); setAiPicked([]); setAiSkip([]); setAiAsk('');
    setScreen('ai');
  };
  const foldText = x => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const aiFound = useMemo(() => {
    const words = foldText(aiQuery).split(/[\s,]+/).filter(Boolean);
    if (!words.length) return [];
    return items.filter(i => { const t = foldText([i.title, i.note, i.url, i.collection, i.category].join(' ')); return words.every(w => t.includes(w)); });
  }, [items, aiQuery]); // eslint-disable-line react-hooks/exhaustive-deps
  const aiItems = aiMode === 'all' ? items
    : aiMode === 'collection' ? items.filter(i => aiCols.includes(i.collection))
    : aiMode === 'search' ? aiFound.filter(i => !aiSkip.includes(i.id))
    : items.filter(i => aiPicked.includes(i.id));
  const aiScope = aiMode === 'all' ? 'my whole collection' : aiMode === 'collection' ? `collections ${aiCols.map(c => `"${c}"`).join(', ')}` : aiMode === 'search' ? `everything about "${aiQuery.trim()}"` : 'discoveries I chose';
  const copyForAI = () => (aiItems.length ? deliverAI(buildAIContext(aiItems, { scope: aiScope, request: aiAsk.trim() })) : toast('Scegli almeno una scoperta.'));
  const exportShared = async (rows, heading, source) => {
    if (!rows?.length) return toast('Nessun contenuto disponibile per l\'AI.');
    return deliverAI(buildAIContext(fromExportRows(rows), { heading, source }));
  };

  // ---- thought of you ---------------------------------------------------------
  // The friend it suits most: what they share with you is closest to it. Never who already has it, sent it, or got it from you.
  const mateFor = it => { if (!social || !it) return null; const same = o => (it.url && o.url ? sameLink(o.url, it.url) : fold(o.title || '') === fold(it.title)); let best = null;
    for (const { other: p } of accepted) { const theirs = [...(mapWorlds[p.id]?.items || []), ...(thoughts.received || []).filter(t => t.sender_id === p.id).map(t => ({ title: t.item_title || '', url: t.item_url, created: Date.parse(t.created_at) || 0 }))]; if (!theirs.length || originOf(it)?.id === p.id || theirs.some(same) || (thoughts.sent || []).some(t => t.recipient_id === p.id && same({ url: t.item_url, title: t.item_title }))) continue;
      const n = relatedItems(it, theirs, 5).length; if (n && (!best || n > best.n)) best = { p, n }; } return best?.p || null; };
  const startMoreForYou = ({ item = null, personId = '' } = {}) => {
    // A discovery in hand: one sheet — who, an optional message, send.
    if (item) { setSelected(item); setMessage(''); setThoughtAi(false); setThoughtSave(false); setSendOpts(false); setSendTo(personId ? [personId] : []); setSendItem(item); return; }
    setSelected(item); setMessage(''); setRecipient(''); setForSearch('');
    setRecipientId(personId || accepted[0]?.other.id || ''); setThoughtAi(false); setThoughtSave(false);
    // Discovery and friend already chosen (e.g. «Proponi a Beatrice»): straight to the dedication.
    const start = item && personId ? 3 : item ? 2 : 1;
    // Going back from the first step shown returns to where you came from, not to steps you skipped.
    setForStep(start); setForStart(start); setForDone(false); setScreen('thought');
  };
  const share = (item) => startMoreForYou({ item });
  const sendThought = async () => {
    if (!selected) return;
    if (social && recipientId && recipientId !== '__external') {
      const ok = await run(() => api.sendThought({ recipientId, itemId: selected.id, message: message.trim(), allowAi: thoughtAi, allowSave: thoughtSave }));
      if (ok) { await refreshThoughts(); setForDone(true); }
      return;
    }
    return shareOut();
  };
  const sendNow = async () => {
    if (!sendItem || !sendTo.length) return;
    const names = sendTo.map(id => firstName(personById(id)));
    const ok = await run(async () => { for (const id of sendTo) await api.sendThought({ recipientId: id, itemId: sendItem.id, message: message.trim(), allowAi: thoughtAi, allowSave: thoughtSave }); return true; }, `Mandato a ${names.length > 2 ? `${names.length} amici` : names.join(' e ')}`);
    if (ok) { setSendItem(null); setSendTo([]); setMessage(''); play('sent'); refreshThoughts(); }
  };
  // Outside morethere: hand it to the phone's share sheet (WhatsApp, Instagram, Mail…).
  // Called directly from the tap, so the phone allows the share sheet to open.
  const shareOut = async () => {
    if (!selected) return toast('Scegli prima un ricordo');
    const text = [message.trim(), selected.title, selected.url || selected.note, '— da morethere'].filter(Boolean).join('\n\n');
    const data = { title: selected.title, text };
    if (extFile && navigator.canShare?.({ files: [extFile] })) data.files = [extFile];
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(text); toast('Testo copiato: incollalo nell\'app che preferisci'); }
    } catch (e) {
      if (e?.name === 'AbortError') return; // closed the share sheet: stay here
      try { await navigator.clipboard.writeText(text); toast('Testo copiato: incollalo nell\'app che preferisci'); } catch { return toast('Condivisione non riuscita'); }
    }
    setNotes(v => [{ id: crypto.randomUUID(), recipient: recipient.trim() || 'Fuori da morethere', message: message.trim(), item: { title: selected.title, url: selected.url, note: selected.note }, created: Date.now() }, ...v]);
    if (sendItem) { setSendItem(null); toast('Condiviso con un\'altra app'); } else setForDone('out');
  };

  // ---- their worlds -------------------------------------------------------------
  // Idee regalo: the friend's wishes (if they share them); state declared near the top.
  useEffect(() => {
    if (!['friend', 'gift', 'insight'].includes(screen) || !friend || !social) return undefined;
    let alive = true;
    api.friendWishes(friend.id).then(w => alive && setFriendWishes(w)).catch(() => alive && setFriendWishes(null));
    return () => { alive = false; };
  }, [screen, friend, api, social, syncTick]);
  const toggleWish = async (item) => {
    const wish = !item.wish;
    setItems(arr => arr.map(i => (i.id === item.id ? { ...i, wish } : i)));
    setSelected(sel => (sel?.id === item.id ? { ...sel, wish } : sel));
    try { await api.updateItem(item.id, { wish }); toast(wish ? 'Segnato: ti piacerebbe in regalo' : 'Tolto «Lo vorrei in regalo»'); }
    catch (err) { toast(friendlyError(err)); refreshArchive(); }
  };
  // ---- Regali ------------------------------------------------------------------------
  // Days until the next birthday (0 = today), from a "YYYY-MM-DD" date.
  const daysUntil = b => {
    if (!b) return null;
    const [, m, d] = b.split('-').map(Number); const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let next = new Date(now.getFullYear(), m - 1, d); if (next < today) next = new Date(now.getFullYear() + 1, m - 1, d);
    return Math.round((next - today) / 86400000);
  };
  const fmtDay = b => (b ? new Date(2000, Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : '');
  const whenLabel = n => (n === 0 ? 'Oggi' : n === 1 ? 'Domani' : `Tra ${n} giorni`);
  // Wishes of every friend who shares them (for the Regali tab), and claims on the open friend's.

  const [claims, setClaims] = useState([]);
  useEffect(() => {
    if (!(['gifts', 'advice', 'occasion'].includes(screen) || (screen === 'circle' && circleTab === 'gifts')) || !social) return undefined;
    let alive = true;
    const sharing = accepted.map(c => c.other).filter(p => p.share_wishes !== false);
    Promise.all(sharing.map(p => api.friendWishes(p.id).then(w => [p.id, w || []]).catch(() => [p.id, []])))
      .then(pairs => alive && setWishesOf(Object.fromEntries(pairs)));
    // What each friend shares with you, to find what you both want.
    Promise.all(accepted.map(c => api.loadFriendWorld(c.other.id).then(d => [c.other.id, d?.items || []]).catch(() => [c.other.id, []])))
      .then(pairs => alive && setFriendItemsOf(Object.fromEntries(pairs)));
    return () => { alive = false; };
  }, [screen, circleTab, social, api, circle.connections, syncTick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (screen !== 'gift' || !friendWishes?.length) { setClaims([]); return undefined; }
    let alive = true;
    api.giftClaims(friendWishes.map(w => w.id)).then(c => alive && setClaims(c)).catch(() => {});
    api.giftJoins(friendWishes.map(w => w.id)).then(j => alive && setJoins(j)).catch(() => {});
    return () => { alive = false; };
  }, [screen, friendWishes, api, syncTick]);
  const matchBoth = (friend, { title = 'Volete entrambi', max = 0 } = {}) => { const first = firstName(friend); const all = matchesWith(friend); const m = max ? all.slice(0, max) : all; return (
          <section className="block"><div className="blockHead"><h2>{title}</h2>{all.length > 0 && <span className="count">{all.length}</span>}{max > 0 && all.length > max && <button type="button" className="linkBtn blockMore" onClick={() => openMatch(friend)}>Vedi tutti</button>}</div>
            {max > 0 && <p className="blockSub">Quello che avete salvato tutti e due, o che all'altro è piaciuto.</p>}
            {m.length ? <div className={'matchGrid' + (max ? ' matchRow' : '')}>{m.map(({ item, mine: own, why }) => <div key={item.id} className="matchCard">
              <button className={'wishImg' + (photoUrls[item.image_path] ? '' : ' ideaArt' + tintOf(item.title))} aria-label={`Apri ${item.title}`} onClick={() => { if (own) { setSelected(item); setEdit(null); setScreen('detail'); } else if (safeUrl(item.url || '')) window.open(item.url, '_blank', 'noopener'); }}>{photoUrls[item.image_path] ? <Photo url={photoUrls[item.image_path]} /> : <b aria-hidden="true">{(hostOf(item.url || '') || item.title || '?').replace(/^www\./, '')[0]?.toUpperCase()}</b>}</button>
              <strong className="wishTitle">{item.title}</strong><small className="matchWhy">{why}</small>
              {own ? <button className="matchAct" onClick={() => startMoreForYou({ item, personId: friend.id })}><span className="av tiny" aria-hidden="true">{face(friend)}</span><span aria-hidden="true">Proponi</span><span className="sr">Proponi a {first}</span><Send size={14} className="maGo" aria-hidden="true" /></button>
                : safeUrl(item.url || '') ? <a className="matchAct" href={item.url} target="_blank" rel="noopener noreferrer"><span>Apri</span><ExternalLink size={14} className="maGo" aria-hidden="true" /></a> : null}
            </div>)}</div> : (max ? <p className="quietEmpty">Niente in comune, per ora. Quando salvate la stessa cosa, o mettete 😍 a una scoperta dell'altro, compare qui.</p> : blank(HeartHandshake, 'Ancora nessun match', `Reagite con gli sticker alle scoperte che vi mandate: quando volete la stessa cosa, compare qui.`))}
          </section>);};
  const matchOpinions = friend => { const theirOnMine = reactions.filter(r => r.user_id === friend.id && myIds.has(r.item_id)); return <>{theirOnMine.length > 0 && <section className="block"><div className="blockHead"><h2>Cosa pensa delle tue scoperte</h2><span className="count">{theirOnMine.length}</span></div>
            <div className="opinionList">{theirOnMine.slice(0, 12).map(r => { const it = items.find(i => i.id === r.item_id); return <button key={`${r.item_id}-${r.kind}`} className="opinion" onClick={() => { if (it) { setSelected(it); setEdit(null); setScreen('detail'); } }}><span className="opEmoji" aria-hidden="true">{STICKER[r.kind]?.e}</span><span className="frText"><strong>{STICKER[r.kind]?.l}</strong><small>{it?.title}</small></span></button>; })}</div></section>}</>; };
  const openMatch = person => { setFriend(person); setScreen('match'); };
  const openInsight = person => { setFriend(person); setFriendWishes(null); setScreen('insight'); };
  const openGift = person => { setFriend(person); setFriendData(null); setFriendWishes(null); setScreen('gift'); };
  const claim = async (w, on) => {
    const r = await run(() => (on ? api.claimGift(w.id) : api.unclaimGift(w.id)), on ? 'Prenotato: gli altri amici vedranno che è già preso' : 'Prenotazione tolta');
    if (r !== undefined) { setClaims(await api.giftClaims(friendWishes.map(x => x.id)).catch(() => claims)); if (on) play('sent'); }
  };
  const joinGift = async (w, on) => {
    const r = await run(() => api.joinGift(w.id, on), on ? 'Partecipi al regalo di gruppo' : 'Non partecipi più');
    if (r !== undefined) { setJoins(await api.giftJoins(friendWishes.map(x => x.id)).catch(() => joins)); if (on) play('sent'); }
  };
  const [wishDraft, setWishDraft] = useState('');
  const addWish = async () => {
    const raw = wishDraft.trim(); if (!raw) return;
    const url = safeUrl(raw) || (/^www\.\S+\.\S+$/i.test(raw) ? safeUrl(`https://${raw}`) : null);
    const draft = url ? { title: linkLabel(url), url, note: '', category: 'Pagine' } : { title: raw.slice(0, 70), url: '', note: raw, category: 'Appunti' };
    const saved = await run(() => api.addItem({ ...draft, collection: 'Idee', collection_id: collectionId('Idee'), wish: true }), 'Aggiunto alla tua lista dei desideri');
    if (!saved) return;
    setWishDraft(''); await refreshArchive();
    if (url) { await enrichLink({ ...draft, id: saved.id, image_path: null }).catch(() => {}); refreshArchive(); }
  };
  const [bdayDraft, setBdayDraft] = useState('');
  const saveBirthday = async (date) => { const p = await run(() => api.setBirthday(date), date ? 'Compleanno salvato' : 'Compleanno tolto'); if (p) setProfile(p); };
  // Tastes of a person from texts (wishes, shared discoveries).
  // Tastes as numbers: a count per theme, from discoveries, reactions and what people wrote
  // about themselves. Reactions weigh: 😍 ✈️ 🤤 📌 +1, 🤔 0, 👎 -1.
  const REACT_W = { adoro: 1, andare: 1, fame: 1, provare: 1, mah: 0, no: -1 };
  const textOf = id => { const i = items.find(x => x.id === id) || (friendData?.items || []).find(x => x.id === id) || thoughts.received.find(t => t.item?.id === id)?.item; return i ? `${i.title} ${ownWords(i.note)}` : ''; };
  const tasteVector = ({ texts = [], userId = null, subtitle = '' }) => {
    const v = {};
    for (const t of texts) for (const th of themesOf(t)) v[th] = (v[th] || 0) + 1;
    if (userId) for (const r of reactions.filter(x => x.user_id === userId)) for (const th of themesOf(textOf(r.item_id))) v[th] = (v[th] || 0) + (REACT_W[r.kind] ?? 0);
    const declared = subtitle.split(/[·,|/•]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
    for (const th of THEMES) if (declared.some(d => th.profile.includes(d))) v[th.id] = (v[th.id] || 0) + 2;
    for (const k of Object.keys(v)) if (v[k] <= 0) delete v[k];
    return v;
  };
  const topOf = (v, n = 4) => Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, n);
  const affinity = (a, b) => { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); let d = 0, na = 0, nb = 0; for (const k of ks) { const x = a[k] || 0, y = b[k] || 0; d += x * y; na += x * x; nb += y * y; } return na && nb ? Math.round((d / Math.sqrt(na * nb)) * 100) : null; };
  const myTastes = useMemo(() => tasteVector({ texts: items.map(i => `${i.title} ${ownWords(i.note)}`), userId: api.me, subtitle: profile?.subtitle || '' }), [items, reactions, profile]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendTastes = p => tasteVector({ texts: [...(wishesOf[p.id] || []), ...(friend?.id === p.id ? [...(friendWishes || []), ...(friendData?.items || [])] : [])].map(i => `${i.title} ${ownWords(i.note)}`), userId: p.id, subtitle: p.subtitle || '' });
  // Match: what you and a friend both want. Your discoveries they reacted to with 😍 ✈️ 🤤 📌,
  // theirs you reacted to, and the same place or link saved by both.
  const POSITIVE = ['adoro', 'andare', 'fame', 'provare'];
  const keyOf = i => (safeUrl(i.url || '') ? i.url.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase() : `t:${(i.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()}`);
  const matchesWith = p => {
    const first = firstName(p); const out = new Map();
    const theirs = friendItemsOf[p.id] || (friend?.id === p.id ? friendData?.items : null) || [];
    const posBy = (uid, id) => reactions.find(r => r.user_id === uid && r.item_id === id && POSITIVE.includes(r.kind));
    for (const i of items) { const r = posBy(p.id, i.id); if (r) out.set(i.id, { item: i, mine: true, why: `${first} ${STICKER[r.kind].e} ${STICKER[r.kind].l.toLowerCase()}` }); }
    for (const i of theirs) { const r = posBy(api.me, i.id); if (r && !out.has(i.id)) out.set(i.id, { item: i, mine: false, why: `Tu ${STICKER[r.kind].e} · l'ha salvato ${first}` }); }
    const myKeys = new Map(items.map(i => [keyOf(i), i]));
    for (const i of theirs) { const m = myKeys.get(keyOf(i)); if (m && !out.has(m.id)) out.set(m.id, { item: m, mine: true, why: "L'avete salvato entrambi" }); }
    return [...out.values()];
  };
  // Gift ideas for a friend: our own engine (src/lib/gifts.js), no AI. It reads every signal
  // you have about them — the trips they asked you about, their stickers on your discoveries,
  // what they share and send you, their wishes, how they describe themselves — and connects them.
  const giftIdeas = (p, shared = []) => {
    const wishes = p.id === friend?.id ? friendWishes || [] : wishesOf[p.id] || [];
    const sharedAll = [...shared, ...(friendItemsOf[p.id] || [])];
    const signals = [
      ...asks.incoming.filter(a => (a.owner_id || a.owner?.id) === p.id).map(a => ({ kind: 'ask', title: a.title, place: a.place, text: a.note || '', at: a.created_at })),
      ...reactions.filter(r => r.user_id === p.id).map(r => { const it = items.find(i => i.id === r.item_id); return it && { kind: 'react', react: r.kind, emoji: STICKER[r.kind]?.e, title: it.title, text: ownWords(it.note), at: r.created_at }; }).filter(Boolean),
      ...sharedAll.map(i => ({ kind: 'shared', title: i.title, url: i.url, text: ownWords(i.note), at: i.created_at, mine: !!api.me && (i.owner_id || i.user_id) === api.me })),
      ...thoughts.received.filter(t => t.sender_id === p.id && !t.ask_id).map(t => ({ kind: 'shared', title: t.item?.title || t.item_title || '', text: t.message || '', at: t.created_at })),
      ...wishes.map(w => ({ kind: 'wish', title: w.title, text: ownWords(w.note), at: w.created_at })),
      ...(p.subtitle ? [{ kind: 'profile', text: p.subtitle }] : []),
    ];
    const exclude = [...wishes, ...sharedAll].flatMap(i => [i.title, i.url].filter(Boolean));
    return engineIdeas({ signals, mine: items.map(i => ({ id: i.id, title: i.title, note: ownWords(i.note), url: i.url, image_path: i.image_path })), exclude });
  };
  const tastesFrom = list => { const counts = {}; for (const i of list) for (const t of themesOf(`${i.title} ${ownWords(i.note)}`)) counts[t] = (counts[t] || 0) + 1; return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t); };

  // ---- Reactions -----------------------------------------------------------------------
  const reactIds = useMemo(() => [...new Set([
    ...items.map(i => i.id),
    ...thoughts.received.map(t => t.item?.id).filter(Boolean),
    ...(friendData?.items || []).map(i => i.id),
    ...Object.values(friendItemsOf).flat().map(i => i.id),
  ])].sort(), [items, thoughts.received, friendData, friendItemsOf]);
  const reactKey = reactIds.join(',');
  useEffect(() => {
    if (!social || !api.loadReactions || !reactIds.length) return undefined;
    let alive = true;
    const t = setTimeout(() => api.loadReactions(reactIds).then(r => alive && setReactions(r)).catch(() => {}), 150);
    return () => { alive = false; clearTimeout(t); };
  }, [reactKey, reactTick, social, api]); // eslint-disable-line react-hooks/exhaustive-deps
  const react = async (item, kind) => {
    const on = !reactions.some(r => r.item_id === item.id && r.user_id === api.me && r.kind === kind);
    setReactions(rs => (on ? [{ item_id: item.id, user_id: api.me, kind, created_at: new Date().toISOString() }, ...rs] : rs.filter(r => !(r.item_id === item.id && r.user_id === api.me && r.kind === kind))));
    if (on) play('sent');
    if (on && (kind === 'andare' || kind === 'provare')) putInPlace({ item, thought: thoughts.received.find(t => t.item?.id === item.id) });
    try { await api.react(item.id, kind, on); } catch (err) { toast(friendlyError(err)); setReactTick(t => t + 1); }
  };
  // Everyone who might react: you, your friends, people in your spaces.
  const personById = id => (id === api.me ? profile : accepted.find(c => c.other.id === id)?.other || worlds.flatMap(w => w.others.map(m => m.profile)).find(p => p?.id === id) || null);
  // The sticker row: yours to tap, and what the others felt.
  const reactionBar = (item, { own = false } = {}) => {
    if (!social || !item?.id) return null;
    const mine = new Set(reactions.filter(r => r.item_id === item.id && r.user_id === api.me).map(r => r.kind));
    const theirs = reactions.filter(r => r.item_id === item.id && r.user_id !== api.me);
    return <div className="reactBar">
      <div className={'stickers n' + (own ? 7 : 6)} role="group" aria-label="Cosa ne pensi?">
        {STICKERS.map(([k, e, l, short]) => <button key={k} className={'sticker' + (mine.has(k) ? ' on' : '')} aria-pressed={mine.has(k)} aria-label={`${e} ${l}`} title={l} onClick={() => react(item, k)}><span className="stkE" aria-hidden="true">{e}</span><span className="stkL" aria-hidden="true">{short}</span></button>)}
        {own && <button className={'sticker' + (item.wish ? ' on' : '')} aria-pressed={!!item.wish} aria-label="🎁 Lo vorrei in regalo" title="Lo vorrei in regalo" onClick={() => toggleWish(item)}><span className="stkE" aria-hidden="true">🎁</span><span className="stkL" aria-hidden="true">Regalo</span></button>}
      </div>
      {own && item.wish && <small className="wishHint">{profile?.share_wishes ? '🎁 I tuoi amici sanno che ti piacerebbe in regalo' : '🎁 Segnato. Per farlo sapere ai tuoi amici attiva «Idee regalo» nel Profilo'}</small>}
      {theirs.length > 0 && <div className="theirReacts">{theirs.slice(0, 6).map(r => <span key={`${r.user_id}-${r.kind}`} className="theirReact"><b>{firstName(personById(r.user_id)) || 'Un amico'}</b> {STICKER[r.kind]?.e} {STICKER[r.kind]?.l.toLowerCase()}</span>)}</div>}
    </div>;
  };
  // News: reactions by friends to your discoveries since you last looked.
  const myIds = useMemo(() => new Set(items.map(i => i.id)), [items]);
  const newReacts = reactions.filter(r => r.user_id !== api.me && myIds.has(r.item_id) && Date.parse(r.created_at) > reactSeen);
  const seeReacts = () => { const now = Date.now(); setReactSeen(now); try { localStorage.setItem(acct('mt-react-seen'), String(now)); } catch { /* private mode */ } };

  const openFriend = async (person) => {
    setFriend(person); setFriendData(null); setScreen('friend');
  };
  useEffect(() => {
    if (!['friend', 'gift', 'insight'].includes(screen) || !friend || !social) return;
    let alive = true;
    api.loadFriendWorld(friend.id).then(d => alive && setFriendData(d)).catch(e => toast(friendlyError(e)));
    return () => { alive = false; };
  }, [screen, friend, api, social, syncTick]);

  // ---- our little worlds -----------------------------------------------------
  const [making, setMaking] = useState(false);
  const createWorld = async () => {
    if (making) return; if (!worldName.trim()) return toast('Dai un nome al vostro spazio');
    if (!social) return toast('Accedi per creare uno spazio condiviso');
    setMaking(true); let w; let lost = null; const seeds = seedSpots(spaceSeeds); const seedCity = spaceSeeds?.name || '';
    try { w = await run(() => api.createWorld(worldName.trim(), worldPurpose));
      // Invites and discoveries leave together: the space opens already full.
      if (w) { const ids = []; for (const q of seeds) { const id = q.mine ? q.item.id : await fileInPlace(q.mem ? { pin: { name: q.title, address: q.mem.address || seedCity, url: q.mem.url || mapsUrl({ name: q.title, address: seedCity }) }, city: seedCity, quiet: true } : { item: q.item, city: seedCity, canSave: true, quiet: true }).catch(e => { console.error(e); return null; }); if (id) ids.push(id); }
        if (seeds.some(q => !q.mine)) refreshArchive().catch(() => {});
        const done = await Promise.allSettled([...spaceMembers.map(id => api.inviteToWorld(w.id, id)), ...[...new Set(ids)].map(id => api.addItemToWorld(w.id, id))]); lost = done.find(x => x.status === 'rejected')?.reason || null; }
    } finally { setMaking(false); }
    if (!w) return;
    setSpaceSeeds(null);
    setWorldName(''); setSpaceMembers([]); setWorldPurpose('svago'); await refreshWorlds();
    if (lost) toast(`Lo spazio è pronto, ma non tutto è partito: ${friendlyError(lost)}`); else toast(spaceMembers.length ? 'Lo spazio è pronto: abbiamo mandato gli inviti' : 'Il tuo spazio è pronto');
    // From the menu, going back leads to all the spaces; from a friend, back to them.
    if (screenRef.current === 'spaces') setScreen('worlds');
    openWorld(w, { replace: screenRef.current === 'worlds' });
  };
  const startMoreOfMe = (personId = '') => { pickShareTarget(personId); setMeStep(personId ? 2 : 1); setMeDone(false); setScreen('settings'); };
  // ---- Chiedi consigli ----------------------------------------------------------
  // One screen, like a message: what you look for, a quick chip, who (the smart default: the friends
  // who know that place, otherwise everyone), send. No steps, no confirmation page.
  const resetAsk = (personIds = []) => { setAskTitle(''); setAskNote(''); setAskPlace(''); setAskWhat(''); setAskMore(false); setAskPeople(personIds); setAskPicked(personIds.length > 0); };
  const askQuestion = askText(askWhat, askTitle, askPlace);
  const askSubject = (askTitle.trim() || askPlace).trim();
  const knowsCount = p => { const ws = keyWords(askSubject); if (!ws.length) return 0; return [...(friendItemsOf[p.id] || []), ...(wishesOf[p.id] || [])].filter(i => { const t = fold(`${i.title} ${i.note || ''} ${i.url || ''}`); return ws.some(w => t.includes(w)); }).length; };
  const askFriends = accepted.map(c => ({ p: c.other, k: knowsCount(c.other) })).sort((a, b) => b.k - a.k);
  const askSmart = askFriends.some(f => f.k) ? askFriends.filter(f => f.k).map(f => f.p.id) : askFriends.map(f => f.p.id);
  const askTo = askPicked ? askPeople : askSmart;
  // "Sono qui": read the position once and write the city; only the name is kept.
  // Dove sei / dove vai, as your friends read it.
  const whereOf = id => { const w = whereabouts[id]; return w && new Date(w.expires_at) > new Date() ? w : null; };
  const mapReadAt = useRef({});
  // The map shows a ring on friends with a story where they are: load what they share, again when it is a minute old.
  const mapShown = mapOpen || (screen === 'advice' && chatTab === 'map');
  // The places your chats remember (src/lib/chatMemory.js): worked out on the phone when the map is open.
  // Which town a name means on this phone: { lat, lng, area, kind } the only one or the one you chose, { options } more than one.
  const [townsOf, setTownsOf] = useState(() => { try { return JSON.parse(localStorage.getItem('mt.towns.' + (api.me || '')) || '{}') || {}; } catch { return {}; } });
  const rememberTown = (key, v) => setTownsOf(m => { const next = Object.fromEntries([...Object.entries(m).filter(([k]) => k !== key), [key, { ...v, at: Date.now() }]].slice(-400)); try { localStorage.setItem('mt.towns.' + (api.me || ''), JSON.stringify(next)); } catch { /* private mode */ } return next; });
  const ownTowns = useMemo(() => items.map(i => i.town).filter(Boolean).map(t => splitTown(t).name).filter(n => n.length > 3), [items]);
  const knownPlaces = useMemo(() => [...new Set([...Object.values(whereabouts).map(x => x.place).filter(Boolean), ...ownTowns])], [whereabouts, ownTowns.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const whereAt = (id, at) => { const w = whereabouts[id]; return w?.mode === 'here' && at >= +new Date(w.since || w.updated_at) && at <= +new Date(w.expires_at) ? w.place : ''; };
  const memoriesOf = ({ to, world }) => {
    const list = world ? [...((spaceChats.messages || []).filter(m => m.world_id === world))].reverse() : dmWith(to);
    return memoriesIn(list.map(m => ({ kind: 'msg', m, at: m.created_at, from: m.sender_id })).sort((x, y) => new Date(x.at) - new Date(y.at)), { known: knownPlaces, where: whereAt }).map(x => ({ ...x, chat: world || to })); };
  const [memOff, setMemOff] = useState(() => { try { return JSON.parse(localStorage.getItem(acct('mt.memoff')) || '[]'); } catch { return []; } });
  const memories = useMemo(() => (!social || !mapShown ? [] : tidy([
    ...accepted.flatMap(c => memoriesOf({ to: c.other.id }).map(x => ({ ...x, withP: c.other }))),
    ...worlds.flatMap(w => memoriesOf({ world: w.id }).map(x => ({ ...x, inW: w }))),
  ]).filter(x => !memOff.includes(x.key))), [social, mapShown, chats.messages, spaceChats, circle.connections, worlds, whereabouts, memOff]); // eslint-disable-line react-hooks/exhaustive-deps
  // Everything you and your friends know, city by city (src/lib/atlas.js): the map, its pages and the ideas for a new space.
  const [placeAt, setPlaceAt] = useState(null); /* a town opened by name or by touch: { key, name, area, lat, lng, kind } */ const [placeAdd, setPlaceAdd] = useState(null); /* { city, q, hits, at } */ const [drop, setDrop] = useState(null); // the point you touched on the streets
  const [placeOpen, setPlaceOpen] = useState(''); const [placesOpen, setPlacesOpen] = useState(false); const [placesQ, setPlacesQ] = useState(''); const [placeMore, setPlaceMore] = useState([]);
  // The streets of the open city: where each place is, which one is chosen, how far you are.
  const [cityAt, setCityAt] = useState({}); const [placeSel, setPlaceSel] = useState(''); const [sheetUp, setSheetUp] = useState(false); const [flatMap, setFlatMap] = useState(false); /* no way to draw the map on this phone: the simple globe */ const [townHits, setTownHits] = useState(null);
  const [near, setNear] = useState(null); const [nearBusy, setNearBusy] = useState(false); const [whereIs, setWhereIs] = useState(null); // { ids, k, q, hits }
  const [spotOf, setSpotOf] = useState(() => { try { return JSON.parse(localStorage.getItem('mt.spots.' + (api.me || '')) || '{}') || {}; } catch { return {}; } });
  const spotRef = useRef(spotOf); spotRef.current = spotOf;
  const rememberSpot = (id, v) => { const all = Object.entries({ ...spotRef.current, [id]: { ...v, at: Date.now() } }).slice(-600); const next = Object.fromEntries(all); spotRef.current = next; setSpotOf(next); try { localStorage.setItem('mt.spots.' + (api.me || ''), JSON.stringify(next)); } catch { /* private mode */ } };
  const forgetSpot = id => { const { [id]: _gone, ...next } = spotRef.current; spotRef.current = next; setSpotOf(next); try { localStorage.setItem('mt.spots.' + (api.me || ''), JSON.stringify(next)); } catch { /* private mode */ } };
  // Yours stays on the discovery, so your friends find it already in place.
  const keepSpot = async (id, spot) => { await api.setSpot(id, spot); setItems(v => v.map(i => (i.id === id ? { ...i, spot } : i))); setSelected(v => (v && v.id === id ? { ...v, spot } : v)); };
  const pointOf = q => { const i = q.item; const p = i?.spot || (i && spotOf[i.id]?.off ? null : pointInUrl(i?.url || q.mem?.url || '')) || (i && spotOf[i.id]?.state === 'sure' ? spotOf[i.id].spot : null); return p; };
  const knownCity = city => { const c = LL.get(city); if (c) return c; try { const k = JSON.parse(localStorage.getItem('mt_pl_' + city.trim().toLowerCase()) || 'null'); return k ? { lat: k.lat, lng: k.lon } : null; } catch { return null; } };
  const atlasOn = mapShown || screen === 'spaces';
  const townPicks = useMemo(() => Object.fromEntries(Object.entries(townsOf).filter(([k, v]) => v.area && !k.includes('|')).map(([k, v]) => [k, v.area])), [townsOf]);
  const atlas = useMemo(() => (!atlasOn ? [] : buildAtlas({ items, memories, known: knownPlaces, picks: townPicks, friends: [...accepted.map(c => ({ p: c.other, ...(mapWorlds[c.other.id] || {}) })), ...accepted.map(c => ({ p: c.other, items: (worldData?.items || []).filter(i => i.added_by === c.other.id), share: null }))],
    where: [{ id: api.me, p: { ...profile, id: api.me }, me: true }, ...accepted.map(c => ({ id: c.other.id, p: c.other }))].map(x => { const w = whereOf(x.id); return w && { ...x, place: w.place, mode: w.mode, starts_on: w.starts_on }; }).filter(Boolean) })), [atlasOn, items, memories, knownPlaces, townPicks, mapWorlds, worldData, circle.connections, whereabouts, profile]); // eslint-disable-line react-hooks/exhaustive-deps
  // Where a town is: the one you chose, the list on the phone, the places in it, the likeliest of those with its name.
  const townPoint = e => { if (e.at) return e.at; const t = townsOf[e.key]; if (t?.lat != null) return t; const k = !e.area && LL.get(e.city); if (k) return k; const pts = e.spots.map(pointOf).filter(Boolean); if (pts.length) return pts[Math.floor(pts.length / 2)]; return t?.options?.[0] || cityAt[e.key] || knownCity(e.city); };
  // What a new place there carries with it, so that its town is always the right one: nothing for a well-known city.
  const townTag = e => (!e || (!e.area && LL.get(e.city)) ? '' : joinTown(e.city, e.area || townsOf[e.key]?.area || ''));
  // What each friend shows you, for the drawings on a discovery's page.
  const insightFriends = useMemo(() => accepted.map(c => ({ p: c.other, items: mapWorlds[c.other.id]?.items || [] })), [circle.connections, mapWorlds]); // eslint-disable-line react-hooks/exhaustive-deps
  const placeLL = name => { const c = String(name || '').split(',')[0].trim(); if (!c) return null; const e = atlas.find(x => x.key === fold(c)); return (e && townPoint(e)) || LL.get(c) || cityAt[fold(c)] || knownCity(c); };
  // «Quanto è lontana»: from the town you said you are in (or leave from), or from the position read when you ask: kept until the app closes, on this phone only.
  const [posNow, setPosNow] = useState(null); const farHere = (() => { if (posNow) return posNow; const w = whereOf(api.me); const town = w && (w.mode === 'here' ? w.place : w.from_place); const c = town && placeLL(town); return c ? { lat: c.lat, lng: c.lng, label: String(town).split(',')[0], exact: false } : null; })();
  const findMe = async () => { try { const me = await api.myPosition(); setPosNow({ lat: me.lat, lng: me.lng, label: '', exact: !me.rough }); } catch (e) { setGeoTarget('far'); setGeoHelp(e?.message === 'geo_denied' ? 'denied' : 'unavailable'); } };
  // What the page of a discovery states (length, day, price): asked once and kept on this phone; a price is asked again the next day.
  // The days you opened each discovery, for «Ancora accese» in the Dashboard: on this phone only, one a day at most.
  const [memLog, setMemLog] = useState(() => { try { return JSON.parse(readAcct('mt.memory', '{}')) || {}; } catch { return {}; } });
  const markMet = (id, grade) => setMemLog(l => { const n = addMark(l, id, grade); if (n !== l) try { localStorage.setItem(acct('mt.memory'), JSON.stringify(n)); } catch { /* full or private */ } return n; });
  useEffect(() => { if (screen !== 'detail' || !selected?.id || edit) return undefined; const id = selected.id; const h = setTimeout(() => markMet(id, 'o'), 4000); return () => clearTimeout(h); }, [screen, selected?.id, !!edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const metWith = i => { const gave = originOf(i); if (gave) return { p: gave, gave: true }; const url = i.url ? canonicalUrl(i.url) : ''; const t = (thoughts.sent || []).find(x => x.item_id === i.id || x.item?.id === i.id || (url && canonicalUrl(x.item?.url || x.item_url || '') === url)); const p = t && accepted.find(c => c.other?.id === t.recipient_id)?.other; return p ? { p, gave: false } : null; };
  const feelOf = i => { const r = social && reactions.find(x => x.item_id === i.id && x.user_id === api.me); const s = r && STICKERS.find(x => x[0] === r.kind); return s ? { emoji: s[1], label: s[2] } : null; };
  const addCue = (i, k) => { if (k === 'image') pickPhoto(i.id); else if (k === 'place') setWhereIs({ ids: [i.id], k: 0, q: '', hits: null, city: '' }); else if (k === 'who') share(i); else if (k === 'feel') document.querySelector('.detailPage .reactBar')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else { setEdit({ title: i.title, url: i.url || '', note: String(i.note || '').replace(/\n*^Perché ti interessa:.*$/gm, '').trim(), memory_date: i.memory_date || '' }); setTimeout(() => { const el = document.getElementById('e-note'); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); el?.scrollIntoView({ block: 'center' }); }, 60); } };
  const factsAsk = useRef(new Map());
  const factsFor = async it => { const key = acct('mt.facts'); const read = () => { try { return JSON.parse(readAcct('mt.facts', '{}')) || {}; } catch { return {}; } };
    const k = it.url; const had = read()[k]; const sells = /^• Prezzo: /m.test(it.note || ''); const fine = had?.r === 2 && Date.now() - had.at < (sells ? 864e5 : Object.keys(had.v).length ? 90 * 864e5 : 3 * 864e5); if (fine) return had.v;
    if (!api.pageFacts) return null; const wait = factsAsk.current; if (!wait.has(k)) wait.set(k, api.pageFacts(k).catch(() => null).finally(() => wait.delete(k))); const v = await wait.get(k); if (!v) return had?.v || null;
    const left = Object.entries(read()).filter(([u]) => u !== k).sort((a, b) => b[1].at - a[1].at).slice(0, 300); try { localStorage.setItem(key, JSON.stringify(Object.fromEntries([[k, { at: Date.now(), r: 2, v }], ...left]))); } catch { /* full or private */ } return v; };
  const coverOf = e => { const x = e.media.find(m => m.m?.media_path); return x ? mediaUrls[x.m.media_path] || '' : photoUrls[e.spots.find(q => q.item?.image_path && photoUrls[q.item.image_path])?.item.image_path] || ''; };
  useEffect(() => { const want = atlas.flatMap(e => e.media.slice(0, e.key === placeOpen ? 12 : 1).map(x => x.m?.media_path)).filter(c => c && !mediaUrls[c]).slice(0, 60); if (want.length) api.chatMediaUrls([...new Set(want)]).then(u => setMediaUrls(v => ({ ...v, ...u }))).catch(() => {}); }, [atlas, placeOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const want = (story?.list || []).map(i => i.mem?.m?.media_path).filter(c => c && !mediaUrls[c]); if (want.length) api.chatMediaUrls([...new Set(want)]).then(u => setMediaUrls(v => ({ ...v, ...u }))).catch(() => {}); }, [story?.list]); // eslint-disable-line react-hooks/exhaustive-deps
  const playVideo = async (path, poster, blob) => { let u = blob || mediaUrls[path]; if (!u) { const r = await api.chatMediaUrls([path]).catch(() => ({})); setMediaUrls(v => ({ ...v, ...r })); u = r[path]; } if (u) setViewPhoto({ video: u, poster }); else toast('Non riesco ad aprire il video: riprova'); };
  // A photo or a video in a bubble, its words right under it.
  const photoBubble = (r, me, name, hold) => { const m = r.m; const u = r.tmp?.preview || mediaUrls[m.media_path]; const video = r.tmp ? r.tmp.clip : m.video_path; const cap = r.tmp ? captionOf({ ...m, media_path: 'x' }) : captionOf(m);
    const pic = <button type="button" className={'bubble photoBubble' + (video ? ' clip' : '')} aria-label={video ? (me ? 'Il tuo video' : `Video di ${name}`) : me ? 'La tua foto' : `Foto di ${name}`} onClick={() => { if (!u || justHeld()) return; if (video) playVideo(m.video_path, u, r.tmp?.clip); else setViewPhoto(u); }} {...hold}>{u ? <img src={u} alt={cap} loading="lazy" decoding="async" onLoad={e => { const box = e.currentTarget.closest('.app>main'); if (box && box.scrollHeight - box.scrollTop - box.clientHeight < e.currentTarget.offsetHeight + 140) box.scrollTop = box.scrollHeight; }} /> : <span className="phWait" />}{video && <span className="phPlay" aria-hidden="true"><Play size={22} /></span>}</button>;
    return cap ? <div className="capBubble">{pic}<p {...hold}>{linkify(cap)}</p></div> : pic; };
  useEffect(() => { if (mapShown && social) refreshChats().catch(() => {}); }, [mapShown, social]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const inDetail = screen === 'detail'; if ((!atlasOn && !inDetail) || !social) return; // on a discovery: to say which friend it suits
    accepted.map(c => c.other).filter(p => Date.now() - (mapReadAt.current[p.id] || 0) > (inDetail ? 600_000 : 60_000)).slice(0, inDetail ? 20 : undefined).forEach(p => { mapReadAt.current[p.id] = Date.now(); api.loadFriendWorld(p.id)
      .then(d => setMapWorlds(m => ({ ...m, [p.id]: { items: d?.items || [], share: d?.share || null } })))
      .catch(() => { mapReadAt.current[p.id] = 0; setMapWorlds(m => (m[p.id] ? m : { ...m, [p.id]: { items: [], share: null } })); }); });
  }, [atlasOn, screen === 'detail', social, whereabouts, circle.connections]); // eslint-disable-line react-hooks/exhaustive-deps
  const shortDay = d => new Date(`${d}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const whereText = (w, who) => { if (!w) return ''; if (w.mode === 'here') return who ? `${who} è a ${w.place}` : `Sei a ${w.place}`; const when = w.starts_on ? (w.starts_on <= new Date().toISOString().slice(0, 10) ? ' adesso' : ` dal ${shortDay(w.starts_on)}`) : ''; return who ? `${who} va a ${w.place}${when}` : `Vai a ${w.place}${when}`; };
  const saveWhere = async (place, mode, startsOn = null, from = '') => { const v = place.trim().replace(/\s+/g, ' '); if (!v) return; const f = String(from || '').trim().replace(/\s+/g, ' '); const row = await run(() => api.setWhereabouts({ place: v[0].toUpperCase() + v.slice(1), mode, startsOn: startsOn || null, from: mode === 'going' && f ? f[0].toUpperCase() + f.slice(1) : null }), mode === 'here' ? 'I tuoi amici sanno dove sei' : 'I tuoi amici sanno dove vai'); if (row) { setWhereabouts(m => ({ ...m, [api.me]: row })); if (mode === 'here') { setAskPlace(row.place); const n = placesIn(items, String(row.place).split(',')[0].trim()).filter(i => !isDatedNews(i) || groupOfPlace(i)).length; if (n) toast('I tuoi amici sanno dove sei', { label: n === 1 ? 'Il tuo posto qui' : `I tuoi ${n} posti qui`, go: () => openCity(row.place) }); } } };
  const clearWhere = async () => { await run(() => api.clearWhereabouts(), 'Posizione tolta'); setWhereabouts(m => { const n = { ...m }; delete n[api.me]; return n; }); };
  const imHere = async () => { setHereBusy(true); try { const w = await api.whereAmI(); await saveWhere(w.place, 'here'); } catch (e) { setGeoTarget('status'); setPlaceDraft(''); setGeoHelp(e?.message === 'geo_denied' ? 'denied' : 'unavailable'); } finally { setHereBusy(false); } };
  const locateMe = async ({ quiet = false } = {}) => {
    setHereBusy(true);
    try {
      const w = await api.whereAmI();
      setAskPlace(w.place);
      setAskTitle(t => (/^A .+, adesso$/.test(t) ? '' : t));
    } catch (e) { if (!quiet) { setGeoTarget('ask'); setPlaceDraft(''); setGeoHelp(e?.message === 'geo_denied' ? 'denied' : 'unavailable'); } } finally { setHereBusy(false); }
  };
  // By default Consigli knows where you are: the city is read once per visit (only the name,
  // never stored). If you said no to the position, it stays off; tap "Sei a…" to remove it.
  const autoLocated = useRef(false);
  useEffect(() => {
    if (!chatAsk || !social || autoLocated.current || askPlace) return;
    const mine = whereOf(api.me); if (mine) { setAskPlace(mine.place); return; }
    autoLocated.current = true;
    (async () => {
      // Only if you already allowed it: the system question comes only when you tap «Aggiungi dove sei».
      try { const st = await navigator.permissions?.query({ name: 'geolocation' }); if (st?.state !== 'granted') return; } catch { return; }
      locateMe({ quiet: true });
    })();
  }, [chatAsk, social]); // eslint-disable-line react-hooks/exhaustive-deps
  const sendAsk = async () => {
    if (!askQuestion || !askTo.length) return;
    const names = askTo.map(id => firstName(personById(id)));
    const id = await run(() => api.createAsk({ title: askQuestion, note: askNote.trim(), recipientIds: askTo, place: askPlace }), `Chiesto a ${names.length > 2 ? `${names.length} amici` : names.join(' e ')}`);
    if (id) { resetAsk(); refreshAsks(); }
  };
  // Consigli is a chat: each request is a conversation, answered with your discoveries and collections.
  // An open request from this friend you have not answered yet: discoveries you send answer it.
  const openRequestFrom = id => [...asks.incoming].filter(a => a.owner_id === id && !answeredBy(a.id).length).sort((x, y) => (y.created_at > x.created_at ? 1 : -1))[0] || null;
  // Circle doors rest in the app's greys and bloom into their own colour when tapped.
  const bloomGo = (e, go) => {
    const el = e.currentTarget; if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { go(); return; }
    el.classList.add('bloom', 'going'); const from = screenRef.current;
    setTimeout(() => { if (screenRef.current === from) go(); el.classList.remove('bloom', 'going'); }, 480);
  };
  // The colour arrives as soon as the finger touches the door, not only after the tap.
  const bloomPress = {
    onPointerDown: e => e.currentTarget.classList.add('bloom'),
    onPointerLeave: e => { if (!e.currentTarget.classList.contains('going')) e.currentTarget.classList.remove('bloom'); },
    onPointerCancel: e => { if (!e.currentTarget.classList.contains('going')) e.currentTarget.classList.remove('bloom'); },
  };
  const openReport = (user, message = null, photo = null) => { setReportReason(''); setReportDetails(''); setReportBlock(true); setReportTarget({ user, message: message?.id || null, group: !!message?.world_id, body: message?.body || '', photo }); };
  const sendReport = async () => {
    const t = reportTarget; if (!t || !reportReason) return;
    const ok = await run(() => api.reportContent({ user: t.user.id, message: t.message, group: t.group, reason: reportReason, details: `${t.photo ? `Foto nella storia, ${t.photo.place} (${t.photo.image_path}). ` : ''}${reportDetails}`.slice(0, 1000), block: reportBlock }), reportBlock ? `Segnalazione inviata e hai bloccato ${nameOf(t.user)}.` : 'Segnalazione inviata: la esaminiamo entro 24 ore.');
    if (ok === undefined) return;
    setReportTarget(null);
    if (reportBlock) { await refreshCircle(); setScreen('circle', { replace: true }); }
  };
  const removeFriend = async user => {
    if (!window.confirm(`Rimuovere ${nameOf(user)} dal tuo Circle? Gli accessi tra voi verranno revocati.`)) return;
    await run(() => api.removeConnection(user.id), 'Connessione rimossa'); await refreshCircle(); setScreen('circle', { replace: true });
  };
  const blockPerson = async user => {
    if (!window.confirm(`Bloccare ${nameOf(user)}? Non potrà più scriverti, vedere ciò che condividi o chiederti l'amicizia. Non riceverà nessun avviso. Puoi sbloccare dal tuo profilo.`)) return;
    const ok = await run(() => api.blockUser(user.id), `Hai bloccato ${nameOf(user)}`);
    if (ok === undefined) return;
    await refreshCircle(); setScreen('circle', { replace: true });
  };
  // Tieni premuto un messaggio (o clic destro): reazioni, rispondi, inoltra, copia, elimina o segnala.
  const holdPress = (m, who, group) => { let t; const clear = () => clearTimeout(t);
    const open = () => { heldAt.current = Date.now(); try { navigator.vibrate?.(8); } catch { /* no haptics */ } document.activeElement?.blur?.(); setMsgMenu({ m, who, group }); };
    return { onContextMenu: e => { e.preventDefault(); clear(); open(); }, onPointerDown: e => { if (e.pointerType === 'mouse') return; t = setTimeout(open, 450); }, onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear };
  };
  const justHeld = () => Date.now() - heldAt.current < 700; // the finger that opened the menu is still lifting
  const msgPreview = m => (m.media_kind === 'photo' ? captionOf(m) || (m.video_path ? 'Video' : 'Foto') : m.media_kind === 'audio' ? 'Messaggio vocale' : linkless(m.body));
  const refreshMsgs = group => Promise.all([refreshChats(), group ? refreshSpace() : null]);
  const reactTo = async (m, group, emoji) => { setMsgMenu(null); const mine = reactsOf(m, group).find(r => r.user_id === api.me);
    await run(() => api.reactToMessage(m.id, group, mine?.emoji === emoji ? null : emoji)); refreshMsgs(group).catch(() => {}); };
  const reactsOf = (m, group) => (group ? spaceChat?.reacts || [] : chats.reacts || []).filter(r => (group ? r.group_id : r.direct_id) === m.id);
  const deleteMsg = async (m, group) => { setMsgMenu(null);
    if (!window.confirm('Eliminare il messaggio? Sparirà per tutti.')) return;
    if (await run(() => api.deleteMessage(m, group).then(() => true), 'Messaggio eliminato')) { if (replyTo?.m.id === m.id) setReplyTo(null); refreshMsgs(group).catch(() => {}); } };
  const copyMsg = async m => { setMsgMenu(null); try { await navigator.clipboard.writeText(m.body); toast('Copiato'); } catch { toast('Non riesco a copiare da qui'); } };
  const answerMsg = (m, group, who) => { setMsgMenu(null); setChatAsk(false); setReplyTo({ m, group, name: m.sender_id === api.me ? 'te' : firstName(who) || 'un membro' }); setTimeout(() => document.querySelector('.chatBar textarea')?.focus(), 60); };
  const forwardMsg = m => { setMsgMenu(null); setFwdTo((m.pick || []).map(id => 'p:' + id)); setFwdQ(''); setFwd(m); };
  const sendForward = async () => { const left = []; let n = 0;
    await run(async () => { for (const key of fwdTo) { try { await api.forwardMessage(fwd, key.startsWith('w:') ? { world: key.slice(2) } : { to: key.slice(2) }); n += 1; } catch (e) { if (e?.message === 'objectionable') throw e; console.error(e); left.push(key); } } });
    if (n) refreshMsgs(true).catch(() => {});
    if (left.length) { setFwdTo(left); return toast(n ? 'A qualcuno non è arrivato: riprova con chi è rimasto scelto' : 'Non inoltrato: riprova'); }
    if (n) { const sent = fwd.fresh ? 'Mandata' : 'Inoltrato'; const invited = !!fwd.trip; setFwd(null); toast(invited ? 'Invito mandato: al primo sì create lo spazio' : n === 1 ? sent : `${sent} in ${n} chat`); } };
  // «Andiamoci insieme»: first the question, in a chat you already have. The shared space is born from a yes.
  const goTogether = (city, ids = []) => { const pick = [...new Set(ids)].filter(id => accepted.some(c => c.other.id === id)); leaveMap(); forwardMsg({ body: inviteText(city), fresh: true, ask: true, trip: city, first: pick, pick: pick.length === 1 ? pick : [] }); };
  const invites = useMemo(() => new Map(accepted.map(c => [c.other.id, invitesIn(chatTimeline(c.other.id), { known: knownPlaces, reacts: chats.reacts || [] })])), [circle.connections, chats, thoughts, asks, knownPlaces]); // eslint-disable-line react-hooks/exhaustive-deps
  const tripSpace = (city, pid) => activeSpaces.find(w => fold(w.name).includes(fold(city)) && (!pid || w.others.some(o => o.user_id === pid)));
  const planTogether = (city, ids) => { leaveMap(); setWorldName(city); setSpaceMembers(ids); setWorldPurpose('svago'); setSpaceSeeds({ name: city, with: ids }); setScreen('spaces'); };
  const answerInvite = (v, p, yes) => run(async () => { await api.sendDirectMessage(p.id, yes ? 'Ci sto!' : 'Questa volta non posso', { reply: v.id }); await refreshMsgs(); return true; });
  // Under an invitation: two ways to answer it. Under the yes: the space, one tap away.
  const inviteActs = (id, p) => { const v = (invites.get(p.id) || []).find(x => x.state !== 'no' && (x.state === 'yes' ? x.anchor : x.id) === id); if (!v) return null; const w = tripSpace(v.city, p.id);
    if (v.state === 'open') return v.from === api.me ? null : <div className="invActs"><button type="button" className="cta" disabled={busy} onClick={() => answerInvite(v, p, true)}>Ci sto</button><button type="button" className="cta quiet" disabled={busy} onClick={() => answerInvite(v, p, false)}>Non posso</button></div>;
    if (w) return <div className="invActs"><button type="button" className="cta" onClick={() => openWorld(w)}>Apri «{w.name}»</button></div>;
    if (v.from !== api.me) return null; const mineToo = tripSpace(v.city); const own = mineToo && mineToo.owner_id === api.me ? mineToo : null;
    return <div className="invActs">{own && <button type="button" className="cta" disabled={busy} onClick={() => run(async () => { await api.inviteToWorld(own.id, p.id); await refreshWorlds(); return true; }, `Invito in «${own.name}» mandato`)}>Invita in «{own.name}»</button>}<button type="button" className={'cta' + (own ? ' quiet' : '')} onClick={() => planTogether(v.city, [p.id])}>{own ? 'Crea un altro spazio' : `Crea lo spazio «${v.city}»`}</button></div>; };
  const fromYes = (city, p) => (tripSpace(city)?.owner_id === api.me ? (leaveMap(), openChat(p)) : planTogether(city, [p.id]));
  // What sits around a bubble: who it answers, «Inoltrato», the reactions.
  const msgTop = (m, list, nameFor) => <>
    {m.forwarded && <small className="fwdTag"><Forward size={12} aria-hidden="true" /> Inoltrato</small>}
    {m.reply_to && (() => { const q = list.find(x => x.id === m.reply_to); return <button type="button" className="msgQuote" aria-label={`In risposta a: ${q ? msgPreview(q) : 'un messaggio precedente'}`} onClick={() => { const el = document.getElementById(`m-${m.reply_to}`); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1400); }}><b>{q ? nameFor(q.sender_id) : 'Messaggio precedente'}</b>{q && <span>{msgPreview(q)}</span>}</button>; })()}</>;
  const msgReacts = (m, group, who) => { const l = reactsOf(m, group); if (!l.length) return null; const kinds = [...new Set(l.map(r => r.emoji))];
    return <button type="button" className={'msgReacts' + (l.some(r => r.user_id === api.me) ? ' mine' : '')} aria-label={`Reazioni: ${l.map(r => `${r.emoji} ${r.user_id === api.me ? 'tu' : firstName(personById(r.user_id)) || 'un membro'}`).join(', ')}`} onClick={() => setMsgMenu({ m, who, group })}>{kinds.join('')}{l.length > 1 && <b>{l.length}</b>}</button>; };
  const replyBar = group => replyTo && !!replyTo.group === group && <div className="replyBar"><Reply size={17} aria-hidden="true" /><span><strong>Rispondi a {replyTo.name}</strong><small>{msgPreview(replyTo.m)}</small></span><button type="button" aria-label="Annulla la risposta" onClick={() => setReplyTo(null)}><X size={16} /></button></div>;
  const takeReply = () => { const id = replyTo?.m.id || null; if (id) setReplyTo(null); return id; };
  // A new group is a shared space seen from its chat: same people, same plan.
  const openNewChat = (mode = 'one', pick = []) => { setNewChatQ(''); setNewChatPick(pick); setGroupName(''); setGroupKind('svago'); setManyText(''); setNewChatMode(mode); setNewChatOpen(true); };
  const createGroup = async () => { const name = groupName.trim(); const ids = newChatPick; if (!name || !ids.length) return;
    const w = await run(() => api.createWorld(name, groupKind)); if (!w) return;
    let missed = 0; for (const id of ids) { try { await api.inviteToWorld(w.id, id); } catch (e) { console.error(e); missed += 1; } }
    setNewChatOpen(false); await refreshWorlds(); openWorld(w, { sec: 'chat' });
    toast(missed ? 'Gruppo creato. Qualche invito non è partito: riprova da «Persone»' : 'Gruppo creato: gli inviti sono partiti'); };
  const sendMany = async () => { const text = manyText.trim(); if (!text || !newChatPick.length) return; const left = []; let n = 0;
    await run(async () => { for (const id of newChatPick) { try { await api.sendDirectMessage(id, text); n += 1; } catch (e) { if (e?.message === 'objectionable') throw e; console.error(e); left.push(id); } } });
    if (n) refreshChats().catch(() => {});
    if (left.length) { setNewChatPick(left); return toast(n ? 'A qualcuno non è arrivato: riprova con chi è rimasto scelto' : 'Non inviato: riprova'); }
    if (n) { setNewChatOpen(false); toast(n === 1 ? 'Messaggio inviato' : `Inviato a ${n} persone`); } };
  const openChat = p => { if (!p) return; setReplyTo(null); setChatWith(p); setAnsItems([]); setAnsDraft(''); setAnsSave(true); setAnsAi(false); setAnsSearch(''); setAttachOpen(false); setAttachCol(null); setChatCardId(null); setReplyAsk(openRequestFrom(p.id)?.id || null); setChatAsk(false); setAskWhat(''); setScreen('chat'); };
  const openAsk = a => openChat(a.recipients[0]);
  const startAnswer = a => openChat(a.owner);
  // Two different things, like any chat: what you type is a message (it never becomes a discovery);
  // discoveries go only from the "+" (your collections, or a new link you choose to save).
  // A request for advice, asked inside the chat: the intent chip and the typed words make the
  // question; the place comes from the location on the Chat page.
  const chatAskQ = chatAsk ? askText(askWhat, ansDraft, askPlace) : '';
  const sendChatAsk = async p => {
    if (!chatAskQ) return;
    const id = await run(() => api.createAsk({ title: chatAskQ, note: '', recipientIds: [p.id], place: askPlace }), `Chiesto a ${firstName(p)}`);
    if (id) { setChatAsk(false); setAnsDraft(''); setAskWhat(''); refreshAsks(); }
  };
  const sendChat = async p => {
    const text = ansDraft.trim(); const ids = ansItems.slice(0, 30);
    if (!text && !ids.length) return;
    if (ids.length) {
      const ask = replyAsk && asks.incoming.find(a => a.id === replyAsk && a.owner_id === p.id);
      const n = await run(async () => {
        if (ask) return api.answerAsk({ askId: ask.id, itemIds: ids, message: '', allowSave: ansSave, allowAi: ansAi });
        for (const itemId of ids) await api.sendThought({ recipientId: p.id, itemId, message: '', allowSave: ansSave, allowAi: ansAi });
        return ids.length;
      });
      if (!n) return;
      setAnsItems([]); setReplyAsk(null); await Promise.all([refreshThoughts(), refreshAsks()]);
    }
    if (text) {
      setAnsDraft(''); const body = withPlaces(text); setPlaceRefs([]);
      await deliver({ id: `tmp-${Date.now()}`, to: p.id, body, reply: takeReply(), at: new Date().toISOString(), failed: false });
    }
  };
  // A message shows at once, quietly faded until the server has it; if it fails it says so and can be sent again.
  const deliver = async m => {
    setPending(v => [...v.filter(x => x.id !== m.id), { ...m, failed: false }]);
    try {
      if (m.world) { if (m.kind === 'photo') await api.sendChatMedia({ world: m.world }, m.file, { caption: captionOf({ ...m, media_path: 'x' }), place: m.place, reply: m.reply }, m.still); else if (m.kind === 'audio') await api.sendSpaceAudio(m.world, m.blob, m.ms, { reply: m.reply }); else await api.sendSpaceMessage(m.world, m.body, { reply: m.reply }); await Promise.all([refreshSpace(), refreshChats()]); }
      else { if (m.kind === 'photo') await api.sendChatMedia({ to: m.to }, m.file, { caption: captionOf({ ...m, media_path: 'x' }), place: m.place, reply: m.reply }, m.still); else if (m.kind === 'audio') await api.sendChatAudio(m.to, m.blob, m.ms, { reply: m.reply }); else await api.sendDirectMessage(m.to, m.body, { reply: m.reply }); await refreshChats(); }
      setPending(v => v.filter(x => x.id !== m.id)); if (m.to) offerPush(`Vuoi sapere quando ${firstName(personById(m.to)) || 'ti'} risponde?`); }
    catch (e) {
      // Not allowed: it does not stay there asking to be sent again.
      if (e?.message === 'objectionable') { setPending(v => v.filter(x => x.id !== m.id)); return toast(friendlyError(e)); }
      console.error(e); setPending(v => v.map(x => (x.id === m.id ? { ...x, failed: true } : x))); }
  };
  // Photos: taken now or chosen from the library, shown at once while they upload.
  const sendPhotos = async ({ target, label }, files) => {
    setPhotoMenu(null); const isVideo = f => /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm)$/i.test(f.name);
    let list = [...(files || [])].filter(f => isVideo(f) || /^image\//.test(f.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name)).slice(0, 10);
    const big = list.filter(f => isVideo(f) && f.size > 50 * 1024 * 1024); if (big.length) { toast('Il video è troppo lungo: al massimo 50 MB'); list = list.filter(f => !big.includes(f)); }
    if (!list.length) return;
    const ready = await Promise.all(list.map(async file => { const url = URL.createObjectURL(file); if (!isVideo(file)) return { file, url }; const still = await videoPoster(file); return { file, url, video: true, still, poster: URL.createObjectURL(still) }; }));
    setMediaDraft({ target, label, group: !!target.world, items: ready });
  };
  const sendMedia = (list, caption, place) => {
    const { target } = mediaDraft; setMediaDraft(null); const reply = takeReply();
    // One caption: it goes with the first, the others follow it.
    list.forEach((x, k) => deliver({ id: `tmp-ph-${Date.now()}-${k}`, ...target, reply: k ? null : reply, kind: 'photo', file: x.file, still: x.still || null, preview: x.poster || x.url, clip: x.video ? x.url : null, place, body: (!k && caption) || (x.video ? '🎬 Video' : '📷 Foto'), at: new Date(Date.now() + k).toISOString() }));
  };
  // The city a photo would go to, read from its words, from what was just said, from where you are.
  const placeForMedia = words => { const me = api.me; const target = mediaDraft?.target || {}; const now = Date.now();
    const talk = memoriesOf(target).filter(x => x.from === me && x.kind === 'trip' && now - x.at < 12 * 3600e3 && tripIn(x.title, knownPlaces)?.here).pop();
    return cityOfPhoto({ media_path: 'x', body: words }, { known: knownPlaces, here: whereAt(me, now), said: talk?.city || '' }); };
  // Voice notes: tap the microphone, speak, tap send (or the bin to throw it away). Two minutes at most.
  const startRec = async target => {
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') return toast('Qui non riesco a registrare: aggiorna il telefono e riprova');
    let stream;
    audioSession('play-and-record');
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { audioSession('playback'); return toast('Il microfono è spento per morethere: attivalo nelle Impostazioni'); }
    const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    let ctx, raf; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); const an = ctx.createAnalyser(); an.fftSize = 256; ctx.createMediaStreamSource(stream).connect(an); const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); setRec(r => r && { ...r, level: m / 128, levels: [...r.levels.slice(-23), m / 128] }); raf = requestAnimationFrame(tick); }; tick(); } catch { /* the meter is a nicety */ }
    const start = Date.now();
    recRef.current = { mr, stream, chunks, start, target, stop: () => { cancelAnimationFrame(raf); ctx?.close?.(); stream.getTracks().forEach(t => t.stop()); audioSession('playback'); } };
    mr.start(); setRec({ start, level: 0, levels: [], now: start });
  };
  const stopRec = (send) => {
    const r = recRef.current; if (!r) return; recRef.current = null; setRec(null);
    const reply = send ? takeReply() : null;
    r.mr.onstop = () => { r.stop(); const ms = Date.now() - r.start; if (!send) return; if (ms < 700) return toast('Tieni il microfono un po’ di più'); const blob = new Blob(r.chunks, { type: r.mr.mimeType || 'audio/webm' }); deliver({ id: `tmp-au-${Date.now()}`, ...r.target, reply, kind: 'audio', blob, ms, preview: URL.createObjectURL(blob), body: '🎤 Messaggio vocale', at: new Date().toISOString() }); };
    try { r.mr.stop(); } catch { r.stop(); }
  };
  useEffect(() => { if (!rec) return; const t = setInterval(() => { const r = recRef.current; if (!r) return; if (Date.now() - r.start >= 120000) stopRec(true); else setRec(x => x && { ...x, now: Date.now() }); }, 250); return () => clearInterval(t); }, [!!rec]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { const r = recRef.current; if (r) { recRef.current = null; try { r.mr.stop(); } catch { /* gone */ } r.stop(); } }, []);
  useEffect(() => { if (recRef.current) stopRec(false); }, [screen, spaceSec]); // eslint-disable-line react-hooks/exhaustive-deps
  // Signed links for the photos and voice notes in the open chat.
  useEffect(() => {
    if (screen !== 'chat' || !chatWith) return;
    const want = chats.messages.filter(m => m.media_path && !mediaUrls[m.media_path] && (m.sender_id === chatWith.id || m.recipient_id === chatWith.id)).map(m => m.media_path);
    if (want.length) api.chatMediaUrls([...new Set(want)]).then(u => setMediaUrls(v => ({ ...v, ...u }))).catch(() => {});
  }, [screen, chatWith, chats.messages]);
  useEffect(() => {
    const want = (spaceChat?.messages || []).filter(m => m.media_path && !mediaUrls[m.media_path]).map(m => m.media_path);
    if (want.length) api.chatMediaUrls([...new Set(want)]).then(u => setMediaUrls(v => ({ ...v, ...u }))).catch(() => {});
  }, [spaceChat]);
  // The open space: which one the live sync should keep fresh; its chat is read while you look at it.
  useEffect(() => { spaceIdRef.current = screen === 'world' && selected?.id ? selected.id : null; if (spaceIdRef.current) refreshSpace().catch(() => {}); }, [screen, selected?.id, refreshSpace]);
  const spaceUnreadHere = screen === 'world' && selected?.id ? (spaceChats.unread[selected.id] || 0) : 0;
  useEffect(() => {
    if (screen !== 'world' || spaceSec !== 'chat' || !selected?.id || !spaceUnreadHere) return;
    api.markSpaceChatRead(selected.id).then(refreshChats).catch(() => {});
  }, [screen, spaceSec, selected?.id, spaceUnreadHere]); // eslint-disable-line react-hooks/exhaustive-deps
  // "+" → a link you want to send as a discovery: saved in your collection, then attached.
  const [attachLink, setAttachLink] = useState('');
  const attachNewLink = async () => {
    const url = safeUrl(attachLink.trim()); if (!url) return toast('Incolla un link valido');
    const draft = { title: linkLabel(url), url, note: '', category: isVideoLink(url) ? 'Video' : 'Pagine', collection: 'Idee', collection_id: collectionId('Idee') };
    const saved = await run(() => api.addItem(draft), 'Salvato nella tua raccolta');
    if (!saved) return;
    setAttachLink(''); setAnsItems(v => [...v, saved.id]);
    await refreshArchive();
    enrichLink({ ...draft, id: saved.id, image_path: null }).then(refreshArchive).catch(() => {});
  };
  // Your discoveries that fit a request: same place first (only that place when one is named).
  const rankFor = a => {
    const askT = `${a.place || ''} ${a.title} ${a.note || ''}`;
    const ws = keyWords(askT); const af = new Set(facetsOf(askT));
    const placeFs = [...af].filter(f => f.startsWith('place:')); const placeWs = keyWords(a.place || '');
    const score = i => { const t = fold([i.title, i.note, i.url, i.collection].join(' ')); const fs = facetsOf(`${i.title} ${i.note || ''}`);
      if ((placeFs.length || placeWs.length) && !placeFs.some(f => fs.includes(f)) && !placeWs.some(w => t.includes(w))) return 0;
      let v = ws.filter(w => t.includes(w)).length * 2; for (const f of fs) if (af.has(f)) v += f.startsWith('place:') ? 3 : 1; return v; };
    return items.map(i => ({ i, v: score(i) })).filter(x => x.v > 0).sort((x, y) => y.v - x.v).map(x => x.i).slice(0, 9);
  };
  // Opening a chat reads it: messages, and the discoveries that answered your requests.
  const chatNew = screen === 'chat' && chatWith ? chatUnread(chatWith.id) : 0;
  useEffect(() => {
    if (screen !== 'chat' || !chatWith || !chatNew) return;
    const unseen = thoughts.received.filter(t => t.sender_id === chatWith.id && t.ask_id && !t.read_at);
    Promise.all([api.markChatRead(chatWith.id), ...unseen.map(t => api.markThoughtRead(t.id))]).then(() => Promise.all([refreshChats(), unseen.length ? refreshThoughts() : null])).catch(() => {});
  }, [screen, chatWith, chatNew]); // eslint-disable-line react-hooks/exhaustive-deps
  // A chat opens at the last message.
  const threadLen = screen === 'chat' && chatWith ? chatTimeline(chatWith.id).length + pending.filter(x => x.to === chatWith.id).length : 0;
  const threadSeen = useRef(null);
  // Words prepared by the app («Dillo a…», a question) show whole, as if you had typed them.
  useEffect(() => { const t = screen === 'chat' && document.querySelector('.chatBar textarea'); if (!t || document.activeElement === t) return; t.style.height = 'auto'; if (ansDraft) t.style.height = `${Math.min(t.scrollHeight, 132)}px`; else t.style.height = ''; }, [ansDraft, screen]);
  useEffect(() => { if (screen !== 'chat') { threadSeen.current = null; return; } const m = document.querySelector('.app>main'); if (!m) return; const first = threadSeen.current !== chatWith?.id; threadSeen.current = chatWith?.id; requestAnimationFrame(() => m.scrollTo({ top: m.scrollHeight, behavior: first || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); }, [screen, chatWith, threadLen]);
  const agoText = d => { const t = fmtAgo(d); return t === 'ora' ? 'adesso' : /(min| h| g)$/.test(t) ? `${t} fa` : t; };
  const fmtAgo = d => { const m = (Date.now() - new Date(d)) / 60000; if (m < 1) return 'ora'; if (m < 60) return `${Math.round(m)} min`; const h = m / 60; if (h < 24) return `${Math.round(h)} h`; const dd = Math.round(h / 24); if (dd < 7) return dd === 1 ? 'ieri' : `${dd} g`; return new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); };
  // From «Per te»: the page that makes a space, already filled in; nothing is made or sent until you tap its button.
  const planWith = c => { setWorldName(c.place); setSpaceMembers([c.by.id]); setWorldPurpose('svago'); setSpaceSeeds({ name: c.place, ids: c.mine.map(i => i.id) }); setScreen('spaces'); };
  const startMoreOfUs = (memberIds = []) => { setSpaceSeeds(null); setSpaceMembers(memberIds); setWorldName(''); setWorldPurpose('svago'); if (memberIds.length) setScreen('worlds', { page: true }); else setScreen('spaces'); };
  const openWorld = (w, opts) => { setReplyTo(null); setSpaceSec(opts?.sec || 'items'); setSpaceChat(null); setSpacePlan(null); setGroupDraft(''); setPlanMonth(null); setBudgetDraft(null); setDatesDraft(null); setSelected(w); setWorldData(null); setSpaceTab('items'); setSpaceFilter('all'); setShowSpaceAdd(false); setSpaceItem(null); setScreen('world', opts); };
  // @ in chat: what you type after @ is looked up among your discoveries and among real places.
  const mentionQ = (mentionOf(ansDraft) ?? mentionOf(groupDraft) ?? '').trim();
  useEffect(() => {
    if (mentionQ.length < 3) return undefined;
    let live = true;
    const t = setTimeout(() => { api.searchPlaces(mentionQ).then(list => { if (live) setPlaceHits({ q: mentionQ, list }); }).catch(() => { if (live) setPlaceHits({ q: mentionQ, list: [] }); }); }, 650);
    return () => { live = false; clearTimeout(t); };
  }, [mentionQ]); // eslint-disable-line react-hooks/exhaustive-deps
  const withPlaces = text => { const used = placeRefs.filter(r => text.includes('📍' + r.name)); return used.length ? `${text}\n${used.map(mapsUrl).join('\n')}` : text; };
  const mentionBox = (draft, setDraft, canAttach) => {
    const raw = mentionOf(draft); if (raw === null) return null;
    const q = raw.trim(); const words = fold(q).split(/\s+/).filter(Boolean);
    const strip = () => draft.replace(/@([^@\n]{1,60})$/, '').replace(/\s+$/, '');
    const mine = words.length ? items.filter(i => { const t = fold([i.title, i.url, i.note, i.place, i.collection].filter(Boolean).join(' ')); return words.every(w => t.includes(w)); }).slice(0, 3) : [];
    const hits = placeHits.q === q ? placeHits.list : null;
    const pickItem = i => { if (canAttach) { setAnsItems(v => (v.includes(i.id) ? v : [...v, i.id])); setDraft(strip()); } else setDraft(`${strip()}${strip() ? ' ' : ''}${i.title}${i.url ? ` ${i.url}` : ''} `); };
    const pickPlace = pl => { setPlaceRefs(v => [...v.filter(x => x.name !== pl.name), pl]); setDraft(`${strip()}${strip() ? ' ' : ''}📍${pl.name} `); };
    return <div className="mentionBox" role="listbox" aria-label="Suggerimenti per @">
      {mine.length > 0 && <><small className="mbHead">Le tue scoperte</small>{mine.map(i => <button key={i.id} type="button" role="option" aria-selected="false" className="mbRow" onClick={() => pickItem(i)}><span className="mbIcon" aria-hidden="true">{photoUrls[i.image_path] ? <img src={photoUrls[i.image_path]} alt="" /> : i.url ? <Link2 size={16} /> : <PenLine size={16} />}</span><span className="mbText"><strong>{i.title}</strong><small>{i.collection || (i.url ? hostOf(i.url) : 'Nota')}</small></span></button>)}</>}
      <small className="mbHead">Posti</small>
      {q.length < 3 ? <p className="mbNote">Scrivi il nome del posto e la città, es. @Firuz Milano</p>
        : !hits ? <p className="mbNote mbWait">Cerco «{q}»…</p>
        : hits.length ? hits.map(pl => <button key={pl.name + pl.address} type="button" role="option" aria-selected="false" className="mbRow" aria-label={`${pl.name}${pl.address ? `, ${pl.address}` : ''}`} onClick={() => pickPlace(pl)}><span className="mbIcon pin" aria-hidden="true"><MapPin size={17} /></span><span className="mbText"><strong>{pl.name}</strong><small>{[pl.kind, pl.address].filter(Boolean).join(' · ')}</small></span></button>)
        : <p className="mbNote">Non lo trovo sulla mappa libera: puoi mandarlo comunque.</p>}
      {/* Always a way through: the words as they are, opened in the maps app by whoever taps them. */}
      {q.length >= 3 && hits && <button type="button" role="option" aria-selected="false" className="mbRow mbAny" aria-label={`Manda «${q}» come posto`} onClick={() => pickPlace({ name: q, address: '' })}><span className="mbIcon" aria-hidden="true"><Search size={16} /></span><span className="mbText"><strong>«{q}»</strong><small>Manda come posto, si apre nelle mappe</small></span></button>}
    </div>;
  };
  const linkify = txt => txt.split(/(https?:\/\/[^\s]+)/g).map((part, k, all) => {
    if (!/^https?:\/\//.test(part) || !safeUrl(part)) return /^\s+$/.test(part) && all[k + 1]?.startsWith(MAPS) ? null : part;
    if (part.startsWith(MAPS)) {
      let q = ''; try { q = new URL(part).searchParams.get('query') || ''; } catch { /* keep the link */ }
      const [name, ...rest] = q.split(', ');
      return <a key={k} className="placeChip" href={part} target="_blank" rel="noopener noreferrer" aria-label={`${name}: apri nelle mappe`}><span className="pcPin" aria-hidden="true"><MapPin size={17} /></span><span className="pcText"><strong>{name}</strong>{rest.length > 0 && <small>{rest.join(', ')}</small>}</span><span className="pcGo" aria-hidden="true">Mappe <ArrowUpRight size={13} /></span></a>;
    }
    return <a key={k} href={part} target="_blank" rel="noopener noreferrer">{part}</a>;
  });
  const profOf2 = (wd, id) => wd?.members.find(m => m.user_id === id)?.profile;
  const reloadWorld = useCallback(async (id) => setWorldData(await api.loadWorld(id)), [api]);
  // Money and days for the plan of a space.
  const euro = c => (c / 100).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const parseEuro = t => { let x = String(t || '').replace(/[€\s]/g, ''); if (!x) return null; if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); else if (!/^\d+\.\d{1,2}$/.test(x)) x = x.replace(/\./g, ''); const v = Number(x); return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null; };
  const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayOf = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const shortDate = iso => dayOf(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const rangeText = (a, b) => (a === b ? shortDate(a) : dayOf(a).getMonth() === dayOf(b).getMonth() ? `${dayOf(a).getDate()}–${shortDate(b)}` : `${shortDate(a)} – ${shortDate(b)}`);
  const daysBetween = (a, b) => Math.round((dayOf(b) - dayOf(a)) / 864e5) + 1;
  const NEXT_STATE = { undefined: 'yes', yes: 'maybe', maybe: 'no', no: null };
  const markDay = async (worldId, day) => {
    const cur = spacePlan?.availability.find(a => a.day === day && a.user_id === api.me)?.state;
    const next = NEXT_STATE[cur];
    setSpacePlan(v => v && { ...v, availability: [...v.availability.filter(a => !(a.day === day && a.user_id === api.me)), ...(next ? [{ user_id: api.me, day, state: next }] : [])] });
    try { await api.setSpaceAvailability(worldId, [day], next); } catch (e) { toast(friendlyError(e)); refreshSpace(); }
  };
  const sendGroup = target => { const text = groupDraft.trim(); if (!text) return; setGroupDraft(''); const body = withPlaces(text); setPlaceRefs([]); deliver({ id: `tmp-g-${Date.now()}`, ...target, body, reply: takeReply(), at: new Date().toISOString() }); };
  useEffect(() => {
    const pngs = (worldData?.items || []).filter(i => i.file_kind === 'png' && !fileUrls[i.file_path]);
    if (!pngs.length) return undefined;
    let alive = true;
    Promise.all(pngs.map(i => api.fileUrl(i.file_path).then(u => [i.file_path, u]).catch(() => null)))
      .then(pairs => alive && setFileUrls(m => ({ ...m, ...Object.fromEntries(pairs.filter(Boolean)) })));
    return () => { alive = false; };
  }, [worldData, api]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (screen !== 'world' || !selected?.id || !social) return;
    reloadWorld(selected.id).catch(e => { toast(friendlyError(e)); goBack(); });
  }, [screen, selected?.id, social, syncTick, reloadWorld]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- enter my world ------------------------------------------------------------
  const pickShareTarget = (id) => {
    setShareTarget(id);
    const s = circle.sharesOut.find(x => x.grantee_id === id);
    setShareMode(s?.scope === 'all' ? 'all' : 'item');
    setPermission(s?.can_save ? 'save' : 'view');
    setShareAi(Boolean(s?.allow_ai_export));
    setShareCollections(s?.collection_ids || []);
  };
  const saveShare = async () => {
    if (!shareTarget) return toast('Scegli con chi condividere');
    if (shareMode === 'item' && !shareCollections.length) return toast('Scegli almeno una raccolta');
    const ok = await run(() => api.setShare({ granteeId: shareTarget, scope: shareMode === 'all' ? 'all' : 'collections', canSave: permission === 'save', allowAi: shareAi, collectionIds: shareCollections }));
    if (ok !== undefined) { await refreshCircle(); setMeDone(true); }
  };
  const revokeShare = async (granteeId) => {
    await run(() => api.revokeShare(granteeId), 'Tolto dalla tua raccolta');
    if (shareTarget === granteeId) pickShareTarget(granteeId);
    await refreshCircle();
  };
  const copyInvite = async () => {
    if (!social) {
      const t = `Ecco alcune scoperte che ho salvato su morethere.\n\n${items.map(i => '- ' + i.title + (i.url ? ' ' + i.url : '')).join('\n')}\n\nQuesto è un riepilogo condiviso, non un accesso permanente.`;
      await navigator.clipboard?.writeText(t); return toast('Riepilogo copiato');
    }
    const inv = await run(() => api.createInvitation());
    if (!inv) return;
    const link = `${publicOrigin()}/#invite=${inv.token}`;
    const text = `${nameOf(profile)} ti invita su morethere.\n${link}\n\nIl link è personale, vale una sola volta e scade tra 7 giorni.`;
    try {
      if (navigator.share) await navigator.share({ title: 'morethere', text });
      else { await navigator.clipboard.writeText(text); toast('Link d\'invito copiato'); }
    } catch { /* share sheet dismissed */ }
    setInviteLink(link);
    await refreshCircle();
  };

  // ---- circle actions --------------------------------------------------------------
  const requestConnection = async (handle = null) => {
    const h = (handle || handleInput).trim(); if (!h) return toast('Scrivi un nome o un nome utente');
    const r = await run(() => api.requestConnection(h));
    if (r) {
      play(r === 'accepted' ? 'joined' : 'sent');
      setHandleInput(''); setPeopleFound(null); setShowAddPerson(false);
      toast(r === 'accepted' ? 'Ora siete connessi' : 'Richiesta inviata: la vedrai qui finché non accetta');
      await refreshCircle();
    }
    return r;
  };
  // «Trova i tuoi amici»: right after signing up (once, while you have no friends) and from «Aggiungi una persona».
  // Friends of friends, and the people of your address book already here: the address book stays on the phone
  // (only fingerprints are compared, src/lib/contacts.js), the rest can be invited with your link.
  const [findOpen, setFindOpen] = useState(false);
  const [found, setFound] = useState({ suggested: null, matches: null, invite: 0, reading: false, phoneSaved: false });
  const [myPhone, setMyPhone] = useState('');
  const vcfRef = useRef(null);
  const openFind = async () => {
    setFindOpen(true);
    const [sug, has] = await Promise.all([api.suggestPeople?.().catch(() => null), api.hasPhoneKey?.().catch(() => false)]);
    setFound(f => ({ ...f, suggested: sug || [], phoneSaved: !!has }));
  };
  useEffect(() => {
    if (!social || !loaded || findOpen || !circleReady.current || pendingInvite || invite || cameByLink.current) return;
    if (accepted.length || incoming.length || circle.connections.length) return;
    if (readAcct('mt.findShown', false)) return;
    try { localStorage.setItem(acct('mt.findShown'), 'true'); } catch { /* private mode */ }
    openFind();
  }, [social, loaded, circle, pendingInvite, invite]); // eslint-disable-line react-hooks/exhaustive-deps
  // An invitation takes the stage: accept it first (its friend may be the first one you have).
  useEffect(() => { if (invite) setFindOpen(false); }, [invite]);
  const matchList = async raw => {
    const contacts = tidyContacts(raw);
    if (!contacts.length) { setFound(f => ({ ...f, reading: false })); return toast('Nessun contatto con numero o email'); }
    const { hashes, byHash } = await fingerprints(contacts);
    const rows = await run(() => api.matchContacts(hashes));
    if (!rows) { setFound(f => ({ ...f, reading: false })); return; }
    const on = new Set(rows.map(r => byHash.get(r.key_hash)).filter(Boolean));
    setFound(f => ({ ...f, reading: false, matches: rows.map(r => ({ ...r, contactName: byHash.get(r.key_hash)?.name || '' })), invite: contacts.length - on.size }));
  };
  const readContacts = async () => {
    setFound(f => ({ ...f, reading: true }));
    try {
      if (Capacitor.isNativePlatform?.() && Capacitor.isPluginAvailable?.('Contacts')) {
        const Contacts = registerPlugin('Contacts');
        const perm = await Contacts.requestPermissions().catch(() => ({ contacts: 'denied' }));
        if (perm.contacts !== 'granted' && perm.contacts !== 'limited') { setFound(f => ({ ...f, reading: false })); return toast('Per cercare i tuoi amici serve l’accesso ai contatti (Impostazioni › morethere)'); }
        const r = await Contacts.getContacts({ projection: { name: true, phones: true, emails: true } });
        return await matchList(r?.contacts || []);
      }
      if ('contacts' in navigator && 'select' in navigator.contacts) {
        const picked = await navigator.contacts.select(['name', 'email', 'tel'], { multiple: true });
        return await matchList(picked || []);
      }
      setFound(f => ({ ...f, reading: false }));
      vcfRef.current?.click();
    } catch { setFound(f => ({ ...f, reading: false })); }
  };
  const readVcf = async file => {
    if (!file) return;
    setFound(f => ({ ...f, reading: true }));
    try { await matchList(parseVcf(await file.text())); } catch { setFound(f => ({ ...f, reading: false })); toast('Non riesco a leggere questo file'); }
  };
  const addFound = async p => {
    const r = await requestConnection(p.handle);
    if (!r) return;
    const rel = r === 'accepted' ? 'friend' : 'sent';
    setFound(f => ({ ...f, suggested: (f.suggested || []).map(x => (x.id === p.id ? { ...x, relation: rel } : x)), matches: f.matches && f.matches.map(x => (x.id === p.id ? { ...x, relation: rel } : x)) }));
  };
  const savePhone = async () => {
    const n = normPhone(myPhone);
    if (!n) return toast('Scrivi il numero con il prefisso, es. +39 333 123 4567');
    const hash = await sha256Hex(n);
    if (await run(() => api.setPhoneKey(hash), 'Numero salvato: ora i tuoi amici possono trovarti')) { setMyPhone(''); setFound(f => ({ ...f, phoneSaved: true })); }
  };
  // Typing a name shows the people it matches, as in a social network.
  const [peopleFound, setPeopleFound] = useState(null);
  useEffect(() => {
    const q = handleInput.trim().replace(/^@/, '');
    if (!showAddPerson || q.length < 2) { setPeopleFound(null); return undefined; }
    let alive = true;
    const t = setTimeout(async () => { try { const r = await api.searchPeople(q); if (alive) setPeopleFound(r); } catch { if (alive) setPeopleFound(null); } }, 220);
    return () => { alive = false; clearTimeout(t); };
  }, [handleInput, showAddPerson, api]);
  const respond = async (id, yes) => { const r = await run(() => api.respondConnection(id, yes), yes ? 'Ora siete connessi' : 'Richiesta rifiutata'); if (r && yes) play('joined'); await refreshCircle(); };
  const acceptInvite = async () => {
    const r = await run(() => api.acceptInvitation(invite.token), 'Ora siete connessi');
    setInvite(null); onInviteHandled?.();
    if (r) { await refreshCircle(); setScreen('circle', { replace: true }); }
  };

  // ---- local data import (explicit consent) -----------------------------------------
  const importLegacy = async () => {
    const n = await run(() => api.importLegacy(legacy));
    if (n !== undefined) { clearLegacy(); setLegacy(null); await Promise.all([refreshArchive(), refreshWorlds()]); toast(`${n} ${n === 1 ? 'scoperta importata' : 'scoperte importate'} nel tuo account`); }
  };

  // ---- account ----------------------------------------------------------------------
  const avatarInput = useRef();
  const coverInput = useRef();
  const onAvatarChosen = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    const ok = await run(() => api.setAvatar(file), 'Foto profilo aggiornata');
    if (ok !== undefined) { await refreshProfile(); refreshCircle(); refreshWorlds(); }
  };
  const removeAvatar = async () => {
    if (!window.confirm('Togliere la foto profilo?')) return;
    const ok = await run(() => api.removeAvatar(), 'Foto profilo tolta');
    if (ok !== undefined) { await refreshProfile(); refreshCircle(); refreshWorlds(); }
  };
  // Name in two parts (older accounts: split from the full name the first time).
  const draftFromProfile = p => {
    const parts = (p?.display_name || '').trim().split(/\s+/);
    const first = p?.first_name || (p?.last_name ? '' : parts[0] || '');
    const last = p?.last_name || (p?.first_name ? '' : parts.slice(1).join(' '));
    return { first_name: first, last_name: last, gender: p?.gender || '', handle: p?.handle || '', subtitle: p?.subtitle || '', loaded: Boolean(p) };
  };
  const profileDirty = !!profileDraft && !!profile && (() => { const f = draftFromProfile(profile); return ['first_name', 'last_name', 'gender', 'handle', 'subtitle'].some(k => (profileDraft[k] || '') !== (f[k] || '')); })();
  const openProfile = () => { setProfileDraft(draftFromProfile(profile)); setScreen('profile'); };
  // Profile opened before it finished loading: fill the form once it arrives, keeping anything typed.
  useEffect(() => {
    if (!profile || !profileDraft || profileDraft.loaded) return;
    setProfileDraft(d => { const f = draftFromProfile(profile); return { ...f, ...Object.fromEntries(Object.entries(d).filter(([k, v]) => v && k !== 'loaded')), loaded: true }; });
  }, [profile, profileDraft]);
  const saveProfile = async () => {
    if (!profileDraft.first_name.trim()) return toast('Scrivi il tuo nome');
    const display_name = `${profileDraft.first_name.trim()} ${profileDraft.last_name.trim()}`.trim();
    const p = await run(() => api.updateProfile({ ...profileDraft, display_name }), 'Profilo aggiornato');
    if (p) { setProfile(p); setEditOpen(false); }
  };
  const downloadData = async () => {
    const data = await run(() => api.exportMyData());
    if (!data) return;
    const name = `morethere-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    // In the iPhone app a page cannot download files: the share sheet saves it to File or sends it.
    if (isNative()) {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); } catch { /* closed */ } return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // As the last thing, when the app has closed: nothing can write again after it.
  const gone = useRef(false); useEffect(() => { const me = api.me; return () => { if (gone.current) try { forgetAccount(localStorage, me); } catch { /* private mode */ } }; }, [api.me]);
  const deleteAccount = async () => {
    const answer = window.prompt('Questa azione elimina per sempre le tue scoperte, le chat, i tuoi spazi e le amicizie. Scrivi ELIMINA per confermare.');
    if (answer !== 'ELIMINA') return;
    gone.current = true; if (!await run(() => api.deleteAccount())) gone.current = false;
  };

  // Older ones first — the joy is finding again what you had forgotten.
  const agoLong = ts => { const d = Math.max(0, Math.floor((Date.now() - ts) / 86400000)); return d < 1 ? 'oggi' : d === 1 ? 'ieri' : d < 14 ? `${d} giorni fa` : d < 60 ? `${Math.round(d / 7)} settimane fa` : d < 365 ? `${Math.round(d / 30)} mesi fa` : `${Math.round(d / 365) === 1 ? 'un anno' : `${Math.round(d / 365)} anni`} fa`; };
  // «Per te»: what the web offers around the subjects you save most (Wikipedia, news), refreshed daily.
  // Friends' names never become a subject that leaves the phone.
  const fyFriendNames = accepted.map(c => c.other?.display_name).filter(Boolean).join('|');
  // «Aggiornamenti» on the open discovery: what came out after that very article, about the same story (only the
  // public words of its headline and summary leave the phone). Loaded when you open it, kept 30 minutes; the
  // button asks again now.
  const [upd, setUpd] = useState({});
  const repaired = useRef(new Set());
  const updStory = selected?.url ? storyWords(selected, { exclude: fyFriendNames.split('|').filter(Boolean) }) : null;
  const updTopic = updStory ? JSON.stringify(updStory) : '';
  const loadUpdates = (topic, fresh = false) => {
    if (!topic || !api.updates) return;
    setUpd(m => ({ ...m, [topic]: { ...(m[topic] || {}), loading: true } }));
    api.updates(JSON.parse(topic), { fresh }).then(r => setUpd(m => ({ ...m, [topic]: { cards: r?.cards || m[topic]?.cards || [], at: r ? Date.now() : m[topic]?.at || 0, loading: false, failed: !r } })))
      .catch(() => setUpd(m => ({ ...m, [topic]: { ...(m[topic] || {}), loading: false, failed: true } })));
  };
  useEffect(() => { if (!updTopic) return; const u = upd[updTopic]; if (u && (u.loading || (!u.failed && Date.now() - (u.at || 0) < 30 * 60e3))) return; loadUpdates(updTopic); }, [updTopic]); // eslint-disable-line react-hooks/exhaustive-deps
  // Saved from the carousel when its links still went through Google News: on opening, the newspaper's own address
  // takes their place (found by the headline). Once per discovery and session.
  useEffect(() => {
    const it = selected; if (!it?.title || !/^https:\/\/news\.google\.com\//.test(it.url || '') || repaired.current.has(it.id) || !api.updates) return;
    repaired.current.add(it.id);
    api.updates({ title: String(it.title).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1).slice(0, 24) }, { exact: true }).then(async r => {
      const url = r?.card?.url; if (!url) return;
      await api.updateItem(it.id, { url });
      setItems(arr => arr.map(i => (i.id === it.id ? { ...i, url } : i)));
      setSelected(sel => (sel?.id === it.id ? { ...sel, url } : sel));
    }).catch(() => {});
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // A discovery read from an anti-bot wall («Accesso limitato»): on opening, its public headline replaces the wall's
  // title and «In breve» is rebuilt from public data only. Once per discovery and session.
  useEffect(() => {
    const it = selected; if (!it?.url || repaired.current.has(it.id)) return;
    if (!isBlockText(it.title) && !String(it.note || '').split('\n').some(l => isBlockText(l))) return;
    repaired.current.add(it.id);
    (async () => {
      const p = await api.linkPreview(it.url).catch(() => null);
      const title = p?.title && !isBlockText(p.title) ? p.title.slice(0, 300) : (isBlockText(it.title) ? titleFromUrl(it.url) : it.title);
      const note = String(it.note || '').split('\n').filter(l => !isBlockText(l) && !/^\s*(• |Perché ti interessa:)/.test(l)).join('\n').trim();
      const fixed = { ...it, title: title || it.title, note };
      await api.updateItem(it.id, { title: fixed.title, note }).catch(() => {});
      setItems(arr => arr.map(i => (i.id === it.id ? { ...i, title: fixed.title, note } : i)));
      setSelected(sel => (sel?.id === it.id ? { ...sel, title: fixed.title, note } : sel));
      summarize(fixed, { quiet: true });
    })();
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fyDay, setFyDay] = useState(localDay());
  useEffect(() => { const t = setInterval(() => setFyDay(d => (d === localDay() ? d : localDay())), 60e3); const v = () => setFyDay(localDay()); document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); }; }, []);
  // What your friends chose to share with you counts too: the discoveries they sent you and those in what they share,
  // by public title and link only (never their notes), loaded once a day.
  const [fyShared, setFyShared] = useState([]);
  const fyFriendIds = accepted.map(c => c.other?.id).filter(Boolean).slice(0, 15).join('|');
  useEffect(() => { if (!PER_TE) return undefined;
    if (!social || !fyFriendIds || !api.loadFriendWorld) { setFyShared([]); setFyWorlds({}); return undefined; }
    let alive = true;
    Promise.all(fyFriendIds.split('|').map(id => api.loadFriendWorld(id).then(d => { if (alive) setFyWorlds(m => ({ ...m, [id]: { items: d?.items || [], share: d?.share || null } })); return (d?.items || []).map(i => ({ ...i, by: id })); }).catch(() => [])))
      .then(lists => { if (alive) setFyShared(lists.flat().filter(i => i?.url).map(i => ({ title: i.title, url: i.url, created: i.created, by: i.by }))); });
    return () => { alive = false; };
  }, [social, fyFriendIds, fyDay]); // eslint-disable-line react-hooks/exhaustive-deps
  const fyMates = useMemo(() => [...fyShared, ...(thoughts.received || []).filter(t => t.item_url).map(t => ({ title: t.item_title, url: t.item_url, created: Date.parse(t.created_at) || 0, by: t.sender_id }))], [fyShared, thoughts.received]);
  const fyPool = useMemo(() => [...items, ...fyMates], [items, fyMates]);
  // The subjects you (and your friends, for you) save most, then the stories of the articles saved lately: today's news on both.
  // First the follow-ups of the articles you saved lately (the precise story, newest first), then your usual subjects.
  const fyTopics = useMemo(() => withTaste(carouselTopics(fyPool, { exclude: fyFriendNames.split('|') }), fyTaste), [fyPool, fyFriendNames, fyTaste]);
  const [fyTick, setFyTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setFyTick(n => n + 1), 3600e3); return () => clearInterval(t); }, []);
  const fyLatest = useRef(latestOnly());
  // A friend's saved places in the city where they are (or are going): their title, note,
  // link or collection names the city. No AI: the words are already there.
  const placesIn = (list, city) => {
    const c = fold(String(city || '').split(',')[0]).trim(); if (c.length < 3) return [];
    const re = new RegExp(`(^|[^a-z0-9])${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s_+-]*')}([^a-z0-9]|$)`);
    return (list || []).filter(i => re.test(fold([i.title, i.note, i.collection, decodeURIComponent(String(i.url || '').replace(/%(?![0-9a-f]{2})/gi, ''))].join(' '))));
  };
  // Something you want to go to: into the collection of its city (made if missing), once, one at a time. The story on
  // the map reads that collection. What a friend did not allow to copy stays theirs: the story shows it from them.
  const goingQueue = useRef(Promise.resolve());
  const putInPlace = c => { goingQueue.current = goingQueue.current.then(() => fileInPlace(c)).catch(err => console.error(err)); return goingQueue.current; };
  const fileInPlace = async ({ item, thought, pin, text = '', when = null, city = '', town = '', canSave = false, quiet = false }) => {
    if (!social) return;
    const src = pin ? { title: pin.name, url: pin.url, category: 'Luoghi', address: pin.address } : item || thought?.item || { title: thought?.item_title, url: thought?.item_url, note: thought?.item_note, category: thought?.item_category };
    if (!src?.title) return;
    const mine = whereOf(api.me)?.place || ''; const w = thought && thought.sender_id !== api.me ? whereOf(thought.sender_id) : null; const theirs = w?.mode === 'here' ? w.place : '';
    const near = mine && theirs && fold(mine) !== fold(theirs) ? '' : mine || theirs;
    const place = city ? String(city).split(',')[0].trim() : cityOf({ ...src, text: `${text} ${thought?.message || ''}` }, { near, known: Object.values(whereabouts).map(x => x.place) });
    if (!place) return;
    const a = await api.loadArchive();
    const own = a.items.find(i => i.id === src.id) || a.items.find(i => (src.url && i.url ? canonicalUrl(i.url) === canonicalUrl(src.url) : fold(i.title) === fold(src.title)));
    let col = collectionFor(a.collections, place); if (own && col && own.collection_id === col.id) return own.id;
    if (own?.collection_id && !LOOSE.includes(fold(own.collection || ''))) return own.id; // you had put it somewhere yourself
    const share = canSave || !!mapWorlds[src.owner_id]?.share?.can_save || (friend?.id === src.owner_id && !!friendData?.share?.can_save);
    if (!own && !pin && !thought?.allow_save && !share) return;
    const made = !col; const c = when?.civil; const due = c ? `${c.y}-${String(c.m).padStart(2, '0')}-${String(c.d).padStart(2, '0')}` : null;
    if (made) col = await api.addCollection(place.slice(0, 60), a.collections.length, due);
    let id = own?.id;
    if (own) await api.updateItem(own.id, { collection_id: col.id });
    else if (pin) id = (await api.addItem({ title: pin.name, url: pin.url, note: pin.address || '', category: 'Luoghi', collection_id: col.id })).id;
    else if (thought?.allow_save) { id = await api.saveThought(thought); await api.updateItem(id, { collection_id: col.id }); }
    else id = await api.saveSharedItem(src, col.id);
    if (pin?.at) await api.setSpot(id, pin.at).catch(e => console.error(e));
    if (town && api.setTown) await api.setTown(id, town).catch(e => console.error(e)); // a village, or one of two towns with the same name
    if (quiet) return id;
    await refreshArchive(); if (thought) refreshThoughts();
    const short = src.title.length > 34 ? src.title.slice(0, 32).trimEnd() + '…' : src.title;
    toast(`«${short}» è in «${col.name}»`, { label: 'Annulla', go: async () => {
      await run(async () => { if (own) await api.updateItem(own.id, { collection_id: own.collection_id || null }); else await api.deleteItem((await api.loadArchive()).items.find(i => i.id === id) || { id }); if (made && !(await api.loadArchive()).items.some(i => i.collection_id === col.id)) await api.deleteCollection(col.id); return true; }, 'Annullato'); refreshArchive(); } });
  };
  // What you two chose in the chats of the last two days, read on this phone; each choice is looked at once.
  const takeChosen = list => {
    const key = acct('mt.going'); let seen = []; try { seen = JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* ignore */ }
    const fresh = list.filter(c => Date.now() - c.at < 2 * 864e5 && !seen.includes(c.key)); if (!fresh.length) return;
    try { localStorage.setItem(key, JSON.stringify([...seen, ...fresh.map(c => c.key)].slice(-300))); } catch { /* private mode */ }
    fresh.forEach(c => putInPlace(c));
  };
  useEffect(() => {
    if (!social || !loaded || !chatsReady) return;
    const since = Date.now() - 3 * 864e5;
    takeChosen(accepted.map(c => c.other?.id).filter(Boolean).flatMap(id => { const tl = chatTimeline(id).filter(x => +new Date(x.at) > since); return tl.length > 1 || chats.reacts?.length ? chosenIn(tl, { reacts: chats.reacts || [] }) : []; }));
  }, [chats, thoughts, loaded, chatsReady, circle.connections]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!social || !loaded || !spaceChat?.messages?.length) return;
    const tl = spaceChat.messages.filter(m => Date.now() - new Date(m.created_at) < 3 * 864e5).map(m => ({ kind: 'msg', m, at: m.created_at, from: m.sender_id })).sort((x, y) => new Date(x.at) - new Date(y.at));
    takeChosen(chosenIn(tl, { reacts: spaceChat.reacts || [] }).filter(c => c.by === api.me || c.from === api.me));
  }, [spaceChat, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  // Where you are, or where you're going: typical places to eat there, not the tourist ones.
  // «Per te» is today's news only: no places from the internet (map stories show what people you know saved).
  const fyWhere = whereOf(api.me);
  const fyKey = fyTopics.map(t => t.topic).sort().join('|');
  const fyCacheKey = `${fyDay}#cross#${fyKey}`;
  useEffect(() => {
    if (!PER_TE) return undefined;
    if (!fyKey || !api.forYou) { const t = setTimeout(() => setFyReady(true), 1500); return () => clearTimeout(t); }
    // The phone keeps today's answer for an hour; a new day starts from nothing (yesterday's news drop out, see visibleCards).
    try { const c = JSON.parse(localStorage.getItem(acct('mt.foryou')) || 'null'); if (c && c.key === fyCacheKey && Date.now() - (c.at || 0) < 3600e3 && Array.isArray(c.cards)) { setForYou(c.cards); setFyReady(true); return undefined; } } catch { /* ignore */ }
    let alive = true; const current = fyLatest.current();
    const t = setTimeout(() => api.forYou(fyTopics).then(r => { if (!alive || !current() || !r?.cards) return; r = { ...r, cards: r.cards.filter(c => c.kind !== 'place') }; setForYou(r.cards); try { localStorage.setItem(acct('mt.foryou'), JSON.stringify({ key: fyCacheKey, at: Date.now(), cards: r.cards })); } catch { /* ignore */ } }).catch(() => {}).finally(() => { if (alive) setFyReady(true); }), 600);
    return () => { alive = false; clearTimeout(t); };
  }, [fyCacheKey, fyTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const savedUrls = useMemo(() => new Set(items.map(i => i.url).filter(Boolean)), [items]);
  // First the crossings between your discoveries and your friends', then today's news and the places friends saved where they are going.
  const fyShown = visibleCards(forYou.filter(c => c.kind === 'news' && !muted(fyTaste, c.topic)), { gone: fyGone, saved: [...savedUrls] });
  // The reason of each one, from your own discoveries; a theme in common is not enough.
  const fyWhy = useMemo(() => new Map(fyShown.map(c => [c.url, reasonFor(c, fyTopics, items, fyMates)])), [fyShown.map(c => c.url).join('|'), fyTopics, items, fyMates]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nothing of yours behind it: left out.
  const fyNear = fyShown.filter(c => fyWhy.get(c.url));
  const fyPeople = accepted.map(c => c.other).filter(p => p?.id);
  const fyTrips = [...fyPeople.map(p => ({ p, w: whereOf(p.id) })).filter(x => x.w).map(({ p, w }) => ({ id: p.id, person: p, place: w.place, mode: w.mode })), ...(fyWhere ? [{ id: 'me', mine: true, place: fyWhere.place, mode: fyWhere.mode }] : [])];
  // The first page waits for the day's news, so it does not change under your eyes.
  const fyRest = resting(fySeen, fyGone, fyDay);
  const fyCross = useMemo(() => crossCards({ items, shared: fyWorlds, people: fyPeople, going: fyWhere ? [fyWhere.place] : [], spaces: worlds.map(w => ({ name: w.name, memberIds: (w.others || []).map(o => o.user_id) })), rest: fyRest }), [items, fyWorlds, worlds, circle.connections, fyWhere?.place, fySeen, fyGone, fyDay]); // eslint-disable-line react-hooks/exhaustive-deps
  const fyList = !PER_TE || !fyReady ? [] : mixCards({ crossings: fyCross, news: fyNear,
    friends: friendCards(fyTrips, fyWorlds, { inPlace: (l, city) => placesIn(l, city), people: fyPeople, gone: [...fyGone, ...fyCross.filter(c => c.kind === 'gap').map(c => `friend:${c.item.id}`)], saved: [...savedUrls] }) });
  const fyPhotoKey = fyList.filter(c => c.item?.image_path).map(c => c.item.image_path).join('|');
  useEffect(() => { setFyFaces(fyPhotoKey ? fyPhotoKey.split('|') : []); }, [fyPhotoKey]);
  const fyAt = fyList.length ? ((fyN % fyList.length) + fyList.length) % fyList.length : 0;
  const fyCard = fyList[fyAt] || null;
  useEffect(() => {
    if (screen !== 'home' || !['gap', 'pair', 'ask'].includes(fyCard?.kind) || fySeen[fyCard.url] === fyDay) return;
    setFySeen(m => { const next = Object.fromEntries([...Object.entries(m).filter(([k]) => k !== fyCard.url), [fyCard.url, fyDay]].slice(-200)); try { localStorage.setItem(acct('mt.fyseen'), JSON.stringify(next)); } catch { /* ignore */ } return next; });
  }, [fyCard?.url, screen]); // eslint-disable-line react-hooks/exhaustive-deps
  const HUES = ['hueTerra', 'hueSage', 'hueSky', 'hueOchre'];
  const hueFor = t => HUES[[...(t || '')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7) % HUES.length];
  // How new a discovery is, for the last week only: oggi, ieri, 3 giorni fa.
  // In previews a link reads as its site: «Firuz · google.com» instead of a long address.
  const linkless = t => String(t || '').replace(/https?:\/\/[^\s]+/g, u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'link'; } });
  const freshLabel = at => { if (!at) return null; const d = Math.floor((new Date(new Date().toDateString()) - new Date(new Date(at).toDateString())) / 864e5); return d <= 0 ? 'oggi' : d === 1 ? 'ieri' : d < 7 ? `${d} giorni fa` : null; };
  const renderCard = (i, d) => (<article className={'item disc' + (d?.dragging ? ' dragging' : '') + (picking ? ' picking' : '') + (picked.includes(i.id) ? ' picked' : '')} key={i.id} ref={d?.ref} style={d?.style} {...(d?.props || {})}><div className="discMedia" {...holdProps(i.id)}>{i.done_at && !picking && <span className="triedBadge" title="Provata"><CircleCheck size={13} aria-hidden="true" /> Provata</span>}<button className={'preview' + (photoUrls[i.image_path] ? ' hasphoto' : '') + (!photoUrls[i.image_path] && !i.image_path && i.url ? ' linkTile ' + hueFor(hostOf(i.url)) : '') + (!i.image_path && !i.url ? ' noteTile ' + hueFor(i.title) : '')} aria-label={picking ? `Seleziona ${i.title}` : `Apri ${i.title}`} aria-pressed={picking ? picked.includes(i.id) : undefined} onClick={() => openOrPick(i)}>{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : (i.image_path ? <span><Camera size={26} /></span> : i.url ? <span className="phLink"><b className="phLetter">{(hostOf(i.url).replace(/^www\./, '')[0] || '?').toUpperCase()}</b><small>{hostOf(i.url).replace(/^www\./, '')}</small></span> : <span className="phNote">{ownWords(i.note).trim() || i.title}</span>)}</button>{picking ? <span className="pickMark" aria-hidden="true"><Check size={15} strokeWidth={3} /></span> : <button className="discSend" onClick={() => share(i)} aria-label={`More for you: apri ${i.title} a un amico`}><MoreForYouIcon size={16} /></button>}</div><div className="itembody"><div className="eyebrow">{i.category}{i.memory_date ? <>, {fmtMemory(i.memory_date, true)}</> : freshLabel(i.created) ? <span className="fresh"> · {freshLabel(i.created)}</span> : null}</div><button className="itemtitle" onClick={() => openOrPick(i)}><span className="clamp2">{softBreak(i.title)}</span></button></div></article>);
  const pendingInvites = circle.invitations.filter(i => !i.accepted_at && !i.revoked_at && Date.parse(i.expires_at) > Date.now());
  // No photo: the initial on a soft tint of its own, the same for that person everywhere.
  const hueOf = p => { const k = String(p?.id || p?.handle || nameOf(p)); let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) % 360; return h; };
  const initial = p => <span className="ini" style={{ '--h': hueOf(p) }}>{(nameOf(p)[0] || '?').toUpperCase()}</span>;
  // A person's face: their profile photo if they have one, else their initial.
  const face = p => (photoUrls[p?.avatar_path] ? <img className="faceImg" src={photoUrls[p.avatar_path]} alt="" loading="lazy" /> : initial(p));
  // Tap a profile photo to see it large.
  const enlargeable = p => Boolean(photoUrls[p?.avatar_path]);
  const enlarge = p => enlargeable(p) && setBigFace({ url: photoUrls[p.avatar_path], name: nameOf(p) });
  // Pick people by tapping their avatar. `single`: exactly one; otherwise toggles.
  const peoplePicker = (selectedIds, onPick, { external = false, add = true } = {}) => (
    <div className="pickRow" role="group" aria-label="Persone">
      {accepted.map(c => { const on = selectedIds.includes(c.other.id); return <button key={c.other.id} type="button" className={'pick' + (on ? ' on' : '')} aria-pressed={on} onClick={() => onPick(c.other.id)}><span className="av" aria-hidden="true">{face(c.other)}{on && <span className="avCheck"><Check size={13} /></span>}</span><span className="pn">{nameOf(c.other)}</span></button>; })}
      {external && <button type="button" className={'pick' + (selectedIds.includes('__external') ? ' on' : '')} aria-pressed={selectedIds.includes('__external')} onClick={() => onPick('__external')}><span className="av" aria-hidden="true"><Share size={17} /></span><span className="pn">Fuori app</span></button>}
      {add && <button type="button" className="pick add" onClick={() => setShowAddPerson(true)}><span className="av" aria-hidden="true"><Plus size={20} /></span><span className="pn">Aggiungi</span></button>}
    </div>
  );
  // The step shown now: the header's back chevron (and the edge swipe) go to the previous step.
  const wizBack = useRef(null);
  wizBack.current = null;
  const wizard = ({ n, total, question, hint, children, canNext = true, onNext, nextLabel = 'Avanti', onBack }) => { wizBack.current = onBack || null; return (
    <div className="wiz">
      {isRoot && onBack && <button type="button" className="wizBackInline" onClick={onBack}><ChevronLeft size={18} aria-hidden="true" />{n === 1 ? 'Annulla' : 'Indietro'}</button>}
      <div className="wizTop"><span className="wizCount">{n} di {total}</span><span className="wizBar" aria-hidden="true">{Array.from({ length: total }, (_, k) => <i key={k} className={k < n ? 'on' : ''} />)}</span></div>
      <h2 className="wizQ">{question}</h2>{hint && <p className="wizHint">{hint}</p>}
      <div className="wizBody">{children}</div>
      <div className="wizNav"><button type="button" className="pill dark wizNext" disabled={!canNext || busy} onClick={onNext}>{nextLabel}{/^Avanti/.test(nextLabel) && <ArrowRight size={16} />}</button></div>
    </div>
  ); };
  const option = ({ on, title, desc, onClick, multi = false, key, art }) => <button key={key} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on} className={'opt' + (on ? ' on' : '') + (multi ? ' multi' : '')} onClick={onClick}><span className="optMark" aria-hidden="true">{on && (multi ? <Check size={13} /> : <i />)}</span><span className="optText"><strong>{title}</strong>{desc && <small>{desc}</small>}</span>{art}</button>;
  const doneView = ({ title, text, actions }) => <div className="wizDone"><span className="doneMark" aria-hidden="true"><Check size={28} /></span><h2>{title}</h2><p className="muted">{text}</p><div className="doneActions">{actions}</div></div>;
  const step = (n, label) => <div className="step"><span className="stepNum">{n}</span><span className="stepLabel">{label}</span></div>;
  const shareSummary = sh => `${sh.scope === 'all' ? 'tutto il tuo archivio' : `${sh.collection_ids.length} ${sh.collection_ids.length === 1 ? 'raccolta' : 'raccolte'}`} · ${sh.can_save ? 'lettura e copia' : 'solo lettura'}${sh.allow_ai_export ? ' · AI' : ''}`;
  const spacesWith = id => worlds.filter(w => w.myStatus === 'active' && w.others.some(m => m.user_id === id));
  const activeSpaces = worlds.filter(w => w.myStatus === 'active');
  // Arrived from the link of a space: straight into it.
  useEffect(() => { const w = pendingSpace && worlds.find(x => x.id === pendingSpace); if (!w) return; openWorld(w); onSpaceHandled?.(); }, [pendingSpace, worlds]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSpaceLink(null); setSpaceLinkOpen(false); if (screen !== 'world' || !social || !selected?.id) return undefined; let live = true; api.worldLink(selected.id).then(l => { if (live) setSpaceLink(l); }).catch(() => {}); return () => { live = false; }; }, [screen, selected?.id, api]); // eslint-disable-line react-hooks/exhaustive-deps
  const makeSpaceLink = async () => { const token = await run(() => api.createWorldLink(selected.id)); if (token) setSpaceLink({ active: true, token }); };
  const sendSpaceLink = async () => { const url = spaceLinkUrl(spaceLink.token);
    try { if (navigator.share) await navigator.share({ title: selected.name, text: `«${selected.name}» su morethere`, url }); else { await navigator.clipboard.writeText(url); toast('Link copiato'); } } catch { /* share sheet dismissed */ } };
  const cover = (paths, cls = 'mosaic', label) => { const urls = (paths || []).map(x => photoUrls[x]).filter(Boolean).slice(0, 4); const tint = label ? ' tint' + ([...label].reduce((h, ch) => h + ch.charCodeAt(0), 0) % 3) : ''; return <span className={`${cls} n${urls.length}${urls.length ? '' : tint}`} aria-hidden="true">{urls.length ? urls.map(u => <img key={u} src={u} alt="" loading="lazy" />) : label ? <b className="mosaicLetter">{label.trim()[0]?.toUpperCase()}</b> : <FolderHeart size={22} />}</span>; };
  // The fanned-cards detail, used across the app: up to three tiles (photo, initial or emoji)
  // that open like a hand of cards when they appear and spread when touched or chosen.
  const tintOf = t => ' tint' + ([...(t || '')].reduce((h, ch) => h + ch.charCodeAt(0), 0) % 3);
  const fan = (tiles, cls = '') => { const a = tiles.slice(0, 3); return <span className={'fan ' + cls} aria-hidden="true">{a.map((t, k) => { const pos = a.length === 1 ? 't2' : a.length === 2 ? ['t1', 't3'][k] : 't' + (k + 1); return <span key={t.key || k} className={'fanTile ' + pos + (t.img ? '' : t.emoji ? ' emo' : tintOf(t.label)) + (a.length === 2 && k === 1 ? ' front' : '')}>{t.img ? <img src={t.img} alt="" loading="lazy" /> : t.emoji ? t.emoji : <b>{(t.label || '?').trim()[0]?.toUpperCase()}</b>}</span>; })}</span>; };
  const spaceTiles = w => { const photos = (w.cover_path ? [w.cover_path] : w.covers || []).map(x => photoUrls[x]).filter(Boolean); return photos.length ? photos.slice(0, 3).map(u => ({ key: u, img: u })) : [{ key: w.id, label: w.name }]; };
  const collectionTiles = c => { const photos = items.filter(i => i.collection_id === c.id && photoUrls[i.image_path]).map(i => photoUrls[i.image_path]); return photos.length ? photos.slice(0, 3).map(u => ({ key: u, img: u })) : [{ key: c.id, label: c.name }]; };
  // Friends on the world map: full screen from a chat, or right inside the Mappa tab of Chat.
  // The story of a place, told by who is there: their photos, what they are saving there, then what they had saved before.
  const storyFor = (pid, city) => {
    const uid = pid === 'me' ? api.me : pid; const all = pid === 'me' ? items : mapWorlds[pid]?.items; const w = whereOf(uid);
    const here = w?.mode === 'here' && fold(w.place) === fold(city);
    const shots = here ? placePhotos.filter(p => p.user_id === uid && fold(p.place) === fold(city)).map(p => ({ id: `ph-${p.id}`, shot: p, title: p.caption || '', image_path: p.image_path })) : [];
    const now = here ? savedThere(all, { place: city, since: w.since || w.updated_at }).map(i => ({ ...i, now: true })) : []; const ids = new Set(now.map(i => i.id));
    const saved = placesIn(all, city).filter(i => !ids.has(i.id)); const have = new Set([...now, ...saved].map(i => fold(i.title)));
    // From your chats, in your own story only: who was not in that chat never sees it.
    const mem = pid === 'me' ? memories.filter(x => fold(x.city) === fold(String(city).split(',')[0]) && !(x.kind === 'spot' && have.has(fold(x.title)))).map(x => ({ id: `mem-${x.key}`, mem: x, title: x.title })) : [];
    return { list: [...shots, ...mem, ...now, ...saved], here, share: pid === 'me' ? null : mapWorlds[pid]?.share || null };
  };
  const openStory = (x, startId) => { const from = l => Math.max(0, startId ? l.findIndex(q => q.id === startId) : 0);
    const { list, share, here } = storyFor(x.id, x.place);
    const city = x.place;
    // Places people you know saved there (only what they share with you), with their face on it: first the
    // person's own, then your friends'. Never places from the internet.
    const seen = new Set(list.filter(i => !i.shot).map(i => fold(i.title)));
    const fresh = i => { const k = fold(i.title || ''); if (!k || seen.has(k)) return false; seen.add(k); return true; };
    const fromFriends = accepted.map(c => c.other).filter(fp => fp.id !== x.id).flatMap(fp => placesIn(mapWorlds[fp.id]?.items, city).map(i => ({ ...i, id: `fr-${fp.id}-${i.id}`, src: i.id, by: fp, byShare: mapWorlds[fp.id]?.share || null }))).concat(placesIn((thoughts.received || []).map(t => ({ ...(t.item || { title: t.item_title, url: t.item_url, note: t.item_note, image_path: t.item_image_path, category: t.item_category }), id: `th-${t.id}`, thought: t })), city).map(i => ({ ...i, by: personById(i.thought.sender_id), byShare: { can_save: i.thought.allow_save } })).filter(i => i.by && i.by.id !== x.id)).filter(fresh);
    if (x.id !== 'me') {
      // A friend who is there tells their own story. On the way there: theirs, then what you and your other friends saved.
      const fromMe = placesIn(items, city).filter(fresh).map(i => ({ ...i, id: `me-${i.id}`, by: profile ? { ...profile, id: api.me } : null, byMe: true }));
      const known = here && list.length ? list : [...list, ...fromMe, ...fromFriends];
      setStory({ p: x.p, here, me: false, first: x.first, face: x.face, city, list: known.length ? known : [{ id: 'sg-none', none: true }], share, i: 0 });
      return;
    }
    // Yours: what you saved there, then what your friends saved there.
    const known = [...list, ...fromFriends];
    setStory({ p: x.p, here, me: true, first: x.first, face: x.face, city, list: known.length ? known : [{ id: 'sg-none', none: true }], share: null, i: from(known) });
  };
  // Their places in that city, one after the other, like a story: tap right for the next,
  // left for the one before, hold to pause, swipe down to close.
  const storyGo = d => setStory(st => { if (!st) return st; const i = st.i + d; if (i < 0) return { ...st, i: 0, t: Date.now() }; if (i >= st.list.length) return null; return { ...st, i, t: Date.now() }; });
  const storyView = () => {
    const it = story.list[story.i]; const mem = it.mem; const img = mem ? mediaUrls[mem.m.media_path] : photoUrls[it.image_path];
    return createPortal(<div className={'story' + (story.paused ? ' paused' : '')} role="dialog" aria-modal="true" aria-label={`${story.me ? 'I tuoi posti' : `I posti di ${story.first}`} ${atPlace(story.city)}`}
      onKeyDown={e => { if (e.key === 'Escape') setStory(null); if (e.key === 'ArrowRight') storyGo(1); if (e.key === 'ArrowLeft') storyGo(-1); }}
      onPointerDown={e => { storySwipe.current = e.clientY; setStory(st => st && { ...st, paused: true }); }}
      onPointerUp={e => { const from = storySwipe.current; storySwipe.current = null; setStory(st => st && { ...st, paused: false }); if (from != null && e.clientY - from > 90) setStory(null); }}>
      <div className="stBars" aria-hidden="true">{story.list.map((x, k) => <i key={x.id} className={k < story.i ? 'done' : ''}>{k === story.i && !(x.none && k === story.list.length - 1) && <b key={story.t || 0} onAnimationEnd={() => storyGo(1)} />}</i>)}</div>
      <header className="stHead">
        <span className="stFace" aria-hidden="true">{story.face}</span>
        <span className="stWho"><strong>{story.me ? 'La tua storia' : story.first}</strong><small>{atPlace(story.city)}{it.none ? '' : ` · ${story.i + 1} di ${story.list.length}`}</small></span>
        <button type="button" className="stClose" aria-label="Chiudi" autoFocus onClick={() => setStory(null)}><X size={22} /></button>
      </header>
      <div key={it.id} className={'stSlide' + (img ? ' photo' : ' ideaArt' + tintOf(it.title || story.city)) + (it.none ? ' forYou' : '')}>
        {img && <img src={img} alt="" />}
        {it.none ? <div className="stText"><h2>{story.me && story.here ? `Racconta ${String(story.city).split(',')[0]}` : `Ancora niente da ${String(story.city).split(',')[0]}`}</h2><p>{story.me && story.here ? 'Le tue foto e i posti che salvi qui: li vedono i tuoi amici, sulla mappa.' : story.me ? 'Quando arrivi puoi aggiungere le tue foto.' : `Quando ${story.first} aggiunge una foto o salva un posto, lo trovi qui.`}</p></div>
          : mem ? <div className="stText"><em>{mem.inW ? `In «${mem.inW.name}»` : `Tu e ${firstName(mem.withP)}`}</em>{mem.title && <h2 className={mem.kind === 'spot' ? undefined : 'stCap'}>{mem.kind === 'trip' ? `«${mem.title}»` : mem.title}</h2>}<small>{mem.from === api.me ? 'Tu' : firstName(personById(mem.from)) || 'Un membro'}, {agoLabel(mem.at)} · dalla chat, {mem.inW ? 'solo per il gruppo' : 'solo per voi due'}</small></div>
          : it.shot ? <div className="stText">{it.title && <h2 className="stCap">{it.title}</h2>}<small>{agoLabel(Date.parse(it.shot.created_at))}</small></div>
          : <div className="stText">
          {it.by ? <em className="stBy"><span className="stByFace" aria-hidden="true">{face(it.by)}</span>{it.byMe ? 'Salvato da te' : `Salvato da ${firstName(it.by)}`}</em> : it.now ? <em>{story.me ? 'Salvato qui' : 'Salvato lì'}</em> : it.collection && (story.me && it.collection_id ? <button type="button" className="stCol" aria-label={`Apri la raccolta ${it.collection}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setStory(null); setMapOpen(false); setFilter(it.collection); setScreen('home'); }}>{it.collection} <ChevronRight size={14} aria-hidden="true" /></button> : <em>{it.collection}</em>)}
          <h2>{it.title}</h2>
          {it.done_at && it.done_note ? <p className="stSaid">«{it.done_note}»</p> : it.note && <p>{it.note}</p>}
          {it.url && <small>{hostOf(it.url)}</small>}
        </div>}
      </div>
      <button type="button" className="stTap prev" aria-label="Posto precedente" onClick={() => storyGo(-1)} />
      <button type="button" className="stTap next" aria-label="Posto successivo" onClick={() => storyGo(1)} />
      <footer className="stActs" onPointerDown={e => e.stopPropagation()}>
        {mem && <button type="button" className="stAct slim" aria-label="Togli dalla mappa" onClick={() => { const next = [...memOff, mem.key].slice(-500); setMemOff(next); try { localStorage.setItem(acct('mt.memoff'), JSON.stringify(next)); } catch { /* private mode */ } setStory(null); toast('Tolto dalla mappa: in chat resta'); }}><EyeOff size={17} aria-hidden="true" /></button>}
        {mem?.kind === 'spot' && <button type="button" className="stAct" disabled={busy} onClick={() => putInPlace({ pin: { name: mem.title, address: mem.address || mem.city, url: mem.url || mapsUrl({ name: mem.title, address: mem.city }) }, city: mem.city })}><Plus size={17} aria-hidden="true" /> Salva</button>}
        {mem?.kind === 'video' && <button type="button" className="stAct" onClick={() => { setStory(null); playVideo(mem.m.video_path, img); }}><Play size={16} aria-hidden="true" /> Guarda</button>}
        {mem && <button type="button" className="stAct main" onClick={() => { setStory(null); setMapOpen(false); if (mem.inW) openWorld(mem.inW, { sec: 'chat' }); else openChat(mem.withP); }}><MessageCircle size={16} aria-hidden="true" /> Vai alla chat</button>}
        {it.url && <a className="stAct" href={it.url} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={17} aria-hidden="true" /> Apri</a>}
        {it.byMe && !story.me && <button type="button" className="stAct main" onClick={() => { const p = story.p; const t = it.title; const u = it.url; setStory(null); setMapOpen(false); openChat(p); setAnsDraft(`Ti consiglio «${t}» a ${story.city}: ${u}`); }}><Send size={16} aria-hidden="true" /> Consiglialo</button>}
        {it.by && it.byShare?.can_save && <button type="button" className="stAct" disabled={busy} onClick={async () => { await putInPlace({ item: it.thought ? undefined : { ...it, id: it.src }, thought: it.thought, city: story.city, canSave: true }); }}><Plus size={17} aria-hidden="true" /> Salva</button>}
        {it.by && !it.byMe && <button type="button" className="stAct main" onClick={() => { const p = it.by; const t = it.title; setStory(null); setMapOpen(false); openChat(p); setAnsDraft(`Su «${t}»: `); }}><Send size={16} aria-hidden="true" /> Chiedi {/^[aeiou]/i.test(firstName(it.by)) ? 'ad' : 'a'} {firstName(it.by)}</button>}
        {!story.me && !it.by && !it.shot && !it.none && story.share?.can_save && <button type="button" className="stAct" disabled={busy} onClick={async () => { await putInPlace({ item: it, city: story.city, canSave: true }); }}><Plus size={17} aria-hidden="true" /> Salva</button>}
        {story.me && it.shot && <button type="button" className="stAct" disabled={busy} onClick={async () => { const p = it.shot; if (!window.confirm('Eliminare questa foto? Sparisce anche per i tuoi amici.')) return; await run(async () => { await api.deletePlacePhoto(p); return true; }, 'Foto eliminata'); setStory(null); refreshChats(); }}><Trash2 size={17} aria-hidden="true" /> Elimina</button>}
        {story.me && story.here && !mem && <button type="button" className="stAct main" onClick={() => shotInput.current?.click()}><Camera size={17} aria-hidden="true" /> Aggiungi foto</button>}
        {!story.me && it.shot && <button type="button" className="stAct" onClick={() => { const p = story.p; setStory(null); setMapOpen(false); openReport(p, null, it.shot); }}><Flag size={16} aria-hidden="true" /> Segnala</button>}
        {!story.me && !it.by && !it.none && <button type="button" className="stAct main" onClick={() => { const p = story.p; const t = it.title; const own = it.shot; setStory(null); setMapOpen(false); openChat(p); setAnsDraft(own ? `Sulla tua foto ${atPlace(story.city)}: ` : `Su «${t}»: `); }}><Send size={16} aria-hidden="true" /> Rispondi</button>}
      </footer>
    </div>, document.body);
  };
  // Opening a city puts its places on the streets, one at a time: first what a link already says, then the name of the
  // place and the city, asked by our server. Never the chats, never your words, never who you are.
  useEffect(() => {
    const e = placeOpen && mapShown && social ? entryOf(placeOpen) : null; if (!e) return undefined; const where = townTag(e) || e.city;
    let on = true; let fails = 0, asked = 0;
    (async () => {
      const todo = e.spots.filter(x => x.item && !x.item.spot);
      for (let q = todo.shift(); q; q = todo.shift()) {
        if (!on || fails > 2 || asked >= 40) return; const { id } = q.item; const link = pointInUrl(q.item.url);
        try {
          if (link && !spotRef.current[id]?.off) { if (q.mine) await keepSpot(id, { ...link, address: '' }); continue; }
          const had = spotRef.current[id]; if (had && (had.state === 'sure' || Date.now() - had.at < 30 * 864e5)) continue;
          const name = publicName(q.item, e.city); if (!name) continue;
          asked += 1; const got = await api.findSpot(name, where); if (!on) return;
          if (got.state === 'sure' && q.mine) await keepSpot(id, got.spot); else rememberSpot(id, got);
        } catch (x) { fails += 1; todo.push(q); await new Promise(done => setTimeout(done, 1500 * fails)); } // no signal for a moment: the others first, then again
      }
    })();
    return () => { on = false; };
  }, [placeOpen, mapShown]); // eslint-disable-line react-hooks/exhaustive-deps
  // Towns no list on the phone knows are looked up by name, one at a time. Where more share it, you are asked once.
  const findTown = async (city, area = '') => { const l = await api.searchTowns(city, { sure: true }); const r = judgeTown(city, l, { area, near: atlas.map(e => LL.get(e.city)).filter(Boolean).slice(0, 40) }); return r.state === 'sure' ? r.town : r.state === 'doubt' ? { options: r.options } : { none: true }; };
  const lostTowns = mapShown && social ? atlas.filter(e => !LL.get(e.city) || e.area).filter(e => { const t = townsOf[e.key]; return !(t && (t.lat != null || t.options || (t.none && Date.now() - t.at < 7 * 864e5))); }).map(e => e.key).join('|') : '';
  useEffect(() => { if (!lostTowns || !api.searchTowns) return undefined; let on = true;
    (async () => { for (const key of lostTowns.split('|').slice(0, 20)) { const e = atlas.find(x => x.key === key); if (!e) continue; try { const t = await findTown(e.city, e.area); if (!on) return; if (t.none && !knownCity(e.city)) { const c = await Promise.resolve(api.coordsOf?.(e.city)).catch(() => null); if (!on) return; if (c) setCityAt(m => ({ ...m, [key]: { lat: c.lat, lng: c.lon } })); } rememberTown(key, t); if (!t.none) return; } catch { return; } } })(); // one found changes the list: it starts again from there
    return () => { on = false; }; }, [lostTowns]); // eslint-disable-line react-hooks/exhaustive-deps
  // Where a trip starts from, when it is not a well-known city.
  const farFrom = mapShown ? [...new Set(Object.values(whereabouts).flatMap(w => [w.mode === 'going' && w.from_place, w.place]).filter(n => n && !placeLL(n)))].join('|') : '';
  useEffect(() => { if (!farFrom || !api.coordsOf) return undefined; let on = true; (async () => { for (const n of farFrom.split('|').slice(0, 20)) { const c = await Promise.resolve(api.coordsOf(n)).catch(() => null); if (!on) return; if (c) setCityAt(m => ({ ...m, [fold(n.split(',')[0].trim())]: { lat: c.lat, lng: c.lon } })); } })(); return () => { on = false; }; }, [farFrom]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!mapShown) { setNear(null); setPlaceSel(''); setSheetUp(false); setDrop(null); } }, [mapShown]);
  // «Vicino a me»: the position is read now, used here and forgotten when the map closes.
  const goNear = async (e = null) => { if (nearBusy) return; if (near) { setNear(null); if (e || !flatMap) return; } setNearBusy(true);
    try { const me = await api.myPosition();
      if (e) { const c = placeLL(e.city) || e; const m = c.lat != null ? metresBetween(me, c) : 0; if (m > 60000) toast(`${e.city} è a ${distanceLabel(m)} da qui: riprova quando ci sei`); else { setPlaceSel(''); setNear(me); } }
      else if (!flatMap) setNear(me);
      else { const c = cityNear(me, atlas.filter(x => x.spots.length).map(x => ({ key: x.key, ...(townPoint(x) || { lat: 0, lng: 0 }) }))); if (c) { openPlace(c.key); setNear(me); } else toast('Qui vicino non avete ancora posti salvati'); }
    } catch (x) { setGeoTarget('near'); setGeoHelp(x?.message === 'geo_denied' ? 'denied' : 'unavailable'); } finally { setNearBusy(false); } };
  const settling = useRef(0); // the list moving by itself to the chosen place is not you raising the sheet
  const pickSpot = (id, key = placeOpen) => { setDrop(null); setPlaceSel(id); setSheetUp(false); settling.current = Date.now() + 900; const e = atlas.find(x => x.key === key); const q = e?.spots.find(x => x.id === id); if (q) setPlaceMore(v => (v.includes(q.group) ? v : [...v, q.group])); setTimeout(() => document.getElementById(`pl-${id}`)?.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60); };
  // What friends have added since you last looked at a town: opened, it is no longer new.
  const [mapSeen, setMapSeen] = useState(() => { let v = {}; try { v = JSON.parse(localStorage.getItem(acct('mt.map.seen')) || '{}'); } catch { /* private mode */ } return v.base ? v : { ...v, base: Date.now() }; });
  useEffect(() => { if (social) try { localStorage.setItem(acct('mt.map.seen'), JSON.stringify(mapSeen)); } catch { /* private mode */ } }, [mapSeen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!placeOpen) return; const now = Date.now(); setMapSeen(v => (freshIn(atlas.find(x => x.key === placeOpen) || { spots: [] }, v, now) ? { ...Object.fromEntries(Object.entries(v).filter(([k, t]) => k === 'base' || now - t < 30 * 864e5)), [placeOpen]: now } : v)); }, [placeOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const openPlace = (key, at = null, keepDrop = false) => { setPlaceAt(at); if (!keepDrop) setDrop(null); setPlaceMore([]); setPlaceSel(''); setSheetUp(false); setPlacesOpen(false); setPlaceOpen(key); };
  // Any town of the world has its page, even before anyone has kept something there: by its name, or by the touch on the
  // map, which says exactly which one it is.
  const cityPage = city => { const { name, area } = splitTown(city); const key = fold(name); openPlace(key, { key, name, area }); };
  const townTap = (t, keepDrop = false) => { const k = wellKnown(t.name, t); const name = k?.name || t.name; const same = atlas.filter(x => fold(x.city) === fold(name));
    const hit = same.find(x => { const p = townPoint(x); return p && kmBetween(p, t) < 25; }) || same.find(x => townsOf[x.key]?.options?.some(o => kmBetween(o, t) < 8)); if (hit) return openPlace(hit.key, null, keepDrop);
    const key = same.length ? `${fold(name)}@${t.lat.toFixed(2)},${t.lng.toFixed(2)}` : fold(name); return openPlace(key, { key, name, area: t.area || '', lat: t.lat, lng: t.lng, kind: t.kind }, keepDrop); };
  const chooseTown = (e, o) => { rememberTown(e.key, { name: o.name, lat: o.lat, lng: o.lng, area: o.area, kind: o.kind }); toast(`${e.city}, ${o.area}: ora è al suo posto`); };
  // A place in the list of an area: the page of its town, with that place chosen.
  const openSpot = (q, e) => { openPlace(e.key); if (pointOf(q)) setTimeout(() => pickSpot(q.id, e.key), 30); else setPlaceMore([q.group]); };
  // Touching a street far from the open town opens the town that street is in.
  const dropAt = async at => { setPlaceSel(''); setDrop(at); const e = placeOpen ? entryOf(placeOpen) : null; const p = e && townPoint(e); const far = p ? kmBetween(p, at) : Infinity;
    if (e && (!at.town || far < 2.5 || kmBetween(at.town, at) > far / 2.5)) return; if (at.town) return townTap(at.town, true); if (e) return;
    const n = nearestTo(at, atlas, townPoint, 12); if (n) return openPlace(n.e.key, null, true); const w = await Promise.resolve(api.townOfPoint?.(at)).catch(() => null); if (w?.place) { const key = fold(w.place); openPlace(key, { key, name: w.place, area: '', lat: at.lat, lng: at.lng }, true); } };
  // Opened from a chat or a space, the page of a city closes back to where you were.
  const soloCity = useRef(false);
  const openCity = city => { soloCity.current = true; setMapOpen(true); cityPage(city); };
  const entryOf = key => { const e = atlas.find(x => x.key === key); if (e || !placeAt || placeAt.key !== key) return e || null; const at = placeAt.lat != null ? { lat: placeAt.lat, lng: placeAt.lng } : null;
    return (at && atlas.find(x => fold(x.city) === fold(placeAt.name) && townPoint(x) && kmBetween(townPoint(x), at) < 12)) || { ...blankCity(placeAt.name, placeAt.area || townsOf[key]?.area || ''), key, at, kind: placeAt.kind }; };
  // The place just saved there made it a town of yours: the page goes on as that one.
  const openKey = placeOpen ? entryOf(placeOpen)?.key || '' : ''; useEffect(() => { if (openKey && openKey !== placeOpen) setPlaceOpen(openKey); }, [openKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // The province of a town you touched, and the place of one you only named.
  useEffect(() => { const t = placeAt; if (!mapShown || !t || t.key !== placeOpen || !api.searchTowns || atlas.some(x => x.key === t.key) || (t.lat != null ? t.area || wellKnown(t.name, t) : LL.get(t.name) || townsOf[t.key]?.lat != null)) return undefined; let on = true;
    (async () => { try { if (t.lat != null) { const l = await api.searchTowns(t.name, { sure: true }); const n = l.filter(o => fold(o.name) === fold(t.name) && kmBetween(o, t) < 12)[0]; if (on && n) setPlaceAt(v => (v?.key === t.key ? { ...v, area: n.area, kind: v.kind || n.kind } : v)); return; }
      const r = await findTown(t.name, t.area); if (!on) return; if (r.none) { const c = knownCity(t.name) || await Promise.resolve(api.coordsOf?.(t.name)).then(x => x && { lat: x.lat, lng: x.lon }).catch(() => null); if (on && c) setPlaceAt(v => (v?.key === t.key ? { ...v, ...c } : v)); } else rememberTown(t.key, r); } catch { const c = knownCity(t.name); if (on && c) setPlaceAt(v => (v?.key === t.key ? { ...v, lat: c.lat, lng: c.lng } : v)); } })();
    return () => { on = false; }; }, [mapShown, placeOpen, placeAt?.key, placeAt?.lat]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaveMap = () => { soloCity.current = false; setPlaceOpen(''); setPlacesOpen(false); setMapOpen(false); };
  const placeWho = w => (w.mode === 'here' ? (w.me ? 'Sei qui' : `${firstName(w.p)} è qui`) : `${w.me ? 'Ci vai' : `${firstName(w.p)} ci va`}${w.starts_on ? (w.starts_on <= new Date().toISOString().slice(0, 10) ? ' adesso' : ` dal ${shortDay(w.starts_on)}`) : ''}`);
  const listNames = l => (l.length < 3 ? l.join(' e ') : `${l.slice(0, 2).join(', ')} e ${l.length === 3 ? l[2] : `altri ${l.length - 2}`}`);
  // What goes into a space born from a city: your places there, those a friend lets you keep, those you two named in the chat.
  const seedSpots = s => !s ? [] : s.ids ? s.ids.map(id => ({ mine: true, item: { id } })) : (atlas.find(e => e.key === fold(s.name))?.spots || []).filter(q => (q.mine ? q.item : q.item ? q.share?.can_save && q.by.some(p => s.with.includes(p.id)) : q.mem?.withP && s.with.includes(q.mem.withP.id))).slice(0, 30);
  const seedLine = s => { const l = seedSpots(s); if (!l.length) return ''; const mine = l.filter(q => q.mine).length, chat = l.filter(q => !q.item).length, theirs = l.length - mine - chat;
    if (s.collection) return `Dentro, le tue ${l.length} scoperte`; if (mine === l.length) return `Dentro, ${mine === 1 ? 'il tuo posto' : `i tuoi ${mine} posti`} ${atPlace(s.name)}`;
    const who = [...new Set(l.filter(q => !q.mine && q.item).flatMap(q => q.by.filter(p => s.with.includes(p.id)).map(firstName)))];
    return `Dentro, ${l.length === 1 ? 'un posto' : `${l.length} posti`}: ${listNames([mine && (mine === 1 ? '1 tuo' : `${mine} tuoi`), theirs && `${theirs} di ${listNames(who)}`, chat && `${chat} dalla chat`].filter(Boolean))}`; };
  const planCity = e => { const people = companyOf(e); const ids = e.spots.filter(q => q.mine && q.item).map(q => q.item.id).slice(0, 30); leaveMap(); setWorldName(e.city); setSpaceMembers(people.map(p => p.id)); setWorldPurpose('svago'); setSpaceSeeds(ids.length ? { name: e.city, ids } : null); setScreen('spaces'); };
  // Under the globe: who is out, then what your places, your friends' and your chats make possible together.
  const mapMoves = () => { if (!social) return []; const asked = accepted.flatMap(c => (invites.get(c.other.id) || []).filter(v => v.from === api.me && v.state !== 'no').map(v => ({ ...v, p: c.other })));
    const yes = asked.filter(v => v.state === 'yes' && !tripSpace(v.city, v.p.id)).map(v => ({ key: fold(v.city), city: v.city, p: v.p, line: `${firstName(v.p)} ci sta: create lo spazio`, act: 'space', to: [v.p.id] }));
    const list = [...yes, ...nextMoves(atlas.filter(e => !asked.some(v => fold(v.city) === e.key)), { spaces: activeSpaces, first: firstName, seen: mapSeen })].slice(0, 4);
    if (!accepted.length) list.unshift({ key: 'invite', city: 'Con chi viaggi?', line: 'Invita gli amici sulla tua mappa', act: 'invite' });
    return list.map(m => { const e = atlas.find(x => x.key === m.key); return { ...m, act: m.act === 'go' && !accepted.length ? 'see' : m.act, at: atPlace(m.city), img: e ? coverOf(e) : null, face: m.p ? face(m.p) : null }; }); };
  // One city: what you, your friends and your chats know about it, and what to do with it.
  const spotBy = (q, e) => spotLine(q, firstName, listNames) || (q.mem ? (q.mem.inW ? `Dalla chat di «${q.mem.inW.name}»` : `Dalla chat con ${firstName(q.mem.withP)}`) : q.item?.collection && q.item.collection !== 'Idee' && fold(q.item.collection) !== fold(e.city) ? `In «${q.item.collection}»` : '');
  const closePlace = () => { setPlaceOpen(''); setNear(null); setPlaceSel(''); setDrop(null); setSheetUp(false); if (soloCity.current) { soloCity.current = false; setMapOpen(false); } };
  // More towns with this name: which one, asked once and then remembered.
  const whichTown = e => { const l = townsOf[e.key]?.options; return l?.length > 1 && !e.area && !e.at ? <div className="plWhich" role="group" aria-label={`Quale ${e.city}?`}><strong>Quale {e.city}?</strong><div>{l.slice(0, 5).map(o => <button key={o.area + o.lat} type="button" onClick={() => chooseTown(e, o)}>{o.area || o.name}</button>)}</div></div> : null; };
  const placeParts = (e, streets) => { const close = closePlace; const point = townPoint(e); const area = e.area || townsOf[e.key]?.area || '';
    const lost = streets ? e.spots.filter(q => q.mine && q.item && !pointOf(q) && ['maybe', 'none'].includes(spotOf[q.item.id]?.state) && publicName(q.item, e.city)) : [];
    const meP = profile ? { ...profile, id: api.me } : { id: api.me }; const mine = e.spots.filter(q => q.mine).length;
    const space = activeSpaces.find(w => placeOf({ title: w.name }, [e.city]) === e.city); const missing = missingOf(e); const going = e.people.some(p => p.me && p.mode !== 'here');
    // Real enough for the blue button: a place someone kept, or someone there. A sentence in a chat stays a sentence.
    const real = e.spots.some(q => q.item) || e.people.length > 0; const mates = [...new Map([...companyOf(e), ...e.trips.map(t => t.withP), ...e.spots.map(q => q.mem?.withP)].filter(Boolean).map(p => [p.id, p])).values()].slice(0, 2);
    const ask = accepted.flatMap(c => (invites.get(c.other.id) || []).filter(v => v.state !== 'no' && fold(v.city) === e.key).map(v => ({ ...v, p: c.other }))).sort((a, b) => (b.state === 'yes') - (a.state === 'yes') || b.at - a.at)[0];
    const by = q => spotBy(q, e);
    const row = q => { const url = safeUrl(q.item?.url || q.mem?.url || '');
      const inside = <>{spotPic(q)}<span className="plText"><strong>{shortTitle(q.title, e.city)}</strong>{(q.m < Infinity || by(q)) && <small className={q.said.length ? 'plWords' : undefined}>{q.m < Infinity && <b className="plFar">{distanceLabel(q.m, near?.rough)}{by(q) ? ' · ' : ''}</b>}{by(q)}</small>}</span></>;
      const go = () => { if (q.mine) { leaveMap(); setSelected(items.find(i => i.id === q.item.id) || q.item); setEdit(null); setScreen('detail'); } else if (q.mem) { leaveMap(); if (q.mem.inW) openWorld(q.mem.inW, { sec: 'chat' }); else openChat(q.mem.withP); } else { leaveMap(); openChat(q.owner); setAnsDraft(`Su «${q.title}»: `); } };
      const own = q.mine && (items.find(i => i.id === q.item.id) || q.item); const at = streets ? pointOf(q) : null; const on = placeSel === q.id;
      return <React.Fragment key={q.id}><div id={`pl-${q.id}`} className={'plRow' + (on ? ' on' : '')}>{at && !on ? <button type="button" className="plMain" onClick={() => pickSpot(q.id)}>{inside}</button> : !q.mine && !q.mem && url ? <a className="plMain" href={url} target="_blank" rel="noopener noreferrer">{inside}</a> : <button type="button" className="plMain" onClick={go}>{inside}</button>}
        {own && <button type="button" className={'plTry' + (own.done_at ? ' on' : '')} aria-pressed={!!own.done_at} aria-label={`${own.done_at ? 'Provato' : 'Segna come provato'}: ${shortTitle(q.title, e.city)}`} onClick={() => markTried(own)}><span aria-hidden="true">{own.done_at && <Check size={14} strokeWidth={3} />}</span></button>}
        {!q.mine && (q.mem || q.share?.can_save) && <button type="button" className="plSave" aria-label={`Salva ${q.title}`} disabled={busy} onClick={() => (q.mem ? putInPlace({ pin: { name: q.title, address: q.mem.address || e.city, url: q.mem.url || mapsUrl({ name: q.title, address: e.city }) }, city: e.city, town: townTag(e) }) : putInPlace({ item: q.item, city: e.city, town: townTag(e), canSave: true }))}>Salva</button>}</div>
        {on && at && <div className="plWhere">{at.address && <span>{at.address.replace(new RegExp(`, ${e.city}$`, 'i'), '')}</span>}<a href={wayTo(at)} target="_blank" rel="noopener noreferrer">Indicazioni</a><button type="button" onClick={go}>{q.mine ? 'Apri' : q.mem ? 'Vai alla chat' : `Chiedi a ${firstName(q.owner)}`}</button>{q.mine && <button type="button" className="quiet" onClick={() => setWhereIs({ ids: [q.item.id], k: 0, q: '', hits: null, city: e.city, fix: true })}>Non è qui</button>}</div>}</React.Fragment>; };
    // Nothing here yet: what you all have around it, the closest first.
    const nearby = !e.spots.length && point ? around(point, atlas, { townAt: townPoint, spotAt: pointOf, not: e.key }) : [];
    const light = !(space || real || ask?.state === 'yes'); const askAll = accepted.length > 0 && <button type="button" className="plAsk" onClick={() => { leaveMap(); forwardMsg({ body: `${going ? 'Vado' : e.people.some(p => p.me) ? 'Sono' : 'Vorrei andare'} ${atPlace(e.city)}: mi consigli ${missing || (mine ? 'altri posti' : 'qualche posto')}?`, fresh: true, ask: true, first: [...new Set(e.spots.flatMap(q => q.by.map(p => p.id)))] }); }}>{missing ? `Vi manca ${missing}: chiedi agli amici` : 'Chiedi agli amici'}</button>;
    const head = <div className="sheetHead"><h2>{e.city}{area && <small> {area}</small>}</h2>{social && e.spots.some(q => q.mine && q.item) && <button type="button" className="close plSend" aria-label={`Manda i tuoi posti ${atPlace(e.city)}`} title="Manda i tuoi posti" onClick={() => openSend(e)}><Share size={19} /></button>}<button className="close" aria-label="Chiudi" autoFocus={!streets} onClick={close}><X /></button></div>;
    const body = <>
      <p className="plLine">{originLine(e, firstName) || (e.people.length ? 'Ancora nessun posto salvato' : 'Ancora niente qui, né tuo né dei tuoi amici')}</p>
      {whichTown(e)}
      {e.people.length > 0 && <div className="plPeople">{e.people.map(w => <div key={w.id} className="plRow"><span className="av" aria-hidden="true">{face(w.p)}</span><span className="plText"><strong>{placeWho(w)}</strong></span>{!w.me && (placesToGive(w.p, e.city).length > 0 ? <button type="button" className="plSave" aria-label={`Consiglia i tuoi posti a ${firstName(w.p)}`} onClick={() => adviseTo(w.p, e.city)}>Consiglia</button> : <button type="button" className="plSave" aria-label={`Scrivi a ${firstName(w.p)}`} onClick={() => { leaveMap(); openChat(w.p); }}>Scrivi</button>)}</div>)}</div>}
      {e.trips.slice(0, 2).map(x => <button key={x.key} type="button" className="plMain plSaid" onClick={() => { leaveMap(); if (x.inW) openWorld(x.inW, { sec: 'chat' }); else openChat(x.withP); }}><span className="plText"><strong>«{x.title}»</strong><small>{x.from === api.me ? 'Tu' : firstName(personById(x.from)) || 'Un membro'}, {agoLabel(x.at)} · dalla chat</small></span></button>)}
      {e.media.length > 0 && <div className="plShots" role="group" aria-label="I vostri ricordi">{e.media.slice(0, 12).map(x => { const u = mediaUrls[x.m?.media_path]; return <button key={x.key} type="button" className="plShot" aria-label={`${x.kind === 'video' ? 'Video' : 'Foto'}${x.title ? `: ${x.title}` : ''}, dalla chat ${x.inW ? `di ${x.inW.name}` : `con ${firstName(x.withP)}`}`} onClick={() => openStory({ id: 'me', p: meP, place: e.city, first: firstName(meP), face: face(meP) }, `mem-${x.key}`)}>{u && <img src={u} alt="" />}{x.kind === 'video' && <Play size={18} aria-hidden="true" />}</button>; })}</div>}
      {sectionsOf(near ? { ...e, spots: byDistance(e.spots.map(q => ({ ...q, at2: pointOf(q) })), near) } : e).map(sec => { const all = placeMore.includes(sec.group) || sec.spots.length <= 5; return <section key={sec.group || 'more'} className="plSec"><h3>{sec.title} <span>{sec.spots.length}</span></h3>{(all ? sec.spots : sec.spots.slice(0, 4)).map(row)}{!all && <button type="button" className="plAll" onClick={() => setPlaceMore(v => [...v, sec.group])}>Vedi altri {sec.spots.length - 4}</button>}</section>; })}
      {lost.length > 0 && <button type="button" className="plAll plLost" onClick={() => setWhereIs({ ids: lost.map(q => q.item.id), k: 0, q: '', hits: null, city: e.city })}>{lost.length === 1 ? 'Un posto non è ancora sulla mappa' : `${lost.length} posti non sono ancora sulla mappa`}</button>}
      <button type="button" className="plMain plAdd" onClick={() => setPlaceAdd({ city: e.city, town: townTag(e), q: '', hits: null, at: drop })}><span className="plPic" aria-hidden="true"><Plus size={18} /></span><span className="plText"><strong>Aggiungi un posto</strong></span></button>
      {!light && askAll}
      <div className={'plActs' + (light ? ' light' : '')}>
        {space ? <button type="button" className="pill primary wide" onClick={() => { leaveMap(); openWorld(space); }}><MoreOfUsIcon size={19} /> Apri «{space.name}»</button>
          : ask?.state === 'yes' && ask.from === api.me ? <button type="button" className="pill primary wide" onClick={() => planTogether(e.city, [ask.p.id])}><NewSpaceIcon size={19} /> Crea lo spazio con {firstName(ask.p)}</button>
          : ask ? <button type="button" className="plAsk" onClick={() => { leaveMap(); openChat(ask.p); }}>{ask.from === api.me ? `Hai chiesto a ${firstName(ask.p)} di andarci: apri la chat` : `${firstName(ask.p)} ti chiede di andarci: rispondi`}</button>
          : accepted.length > 0 ? <button type="button" className={real ? 'pill primary wide' : 'plAsk'} onClick={() => goTogether(e.city, mates.map(p => p.id))}>{real && <NewSpaceIcon size={19} />} {mates.length ? `Andiamoci con ${listNames(mates.map(firstName))}` : 'Andiamoci insieme'}</button>
          : mine > 0 && <button type="button" className="pill primary wide" onClick={() => planCity(e)}><NewSpaceIcon size={19} /> Crea uno spazio</button>}
        {light && askAll}
      </div>
      {nearby.length > 0 && <section className="plSec plNear"><h3>Nei dintorni</h3>{nearby.map(x => <button key={x.e.key + x.q.id} type="button" className="plMain" onClick={() => openSpot(x.q, x.e)}>{spotPic(x.q)}<span className="plText"><strong>{shortTitle(x.q.title, x.e.city)}</strong><small><b className="plFar">{distanceLabel(x.km * 1000)}</b> · {x.e.city}</small></span></button>)}</section>}
    </>; return { head, body, close }; };
  const spotPic = q => { const img = photoUrls[q.item?.image_path]; return <span className="plPic" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" /> : [...String(q.title).trim()][0]?.toUpperCase()}</span>; };
  // The same page on a phone that cannot draw the map.
  const placeView = () => { const e = entryOf(placeOpen); if (!e) return null; const { head, body, close } = placeParts(e, false);
    return <div className="overlay placeOv" role="dialog" aria-modal="true" aria-label={`${e.city}: cosa sapete`} onClick={close} onKeyDown={ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } }}><div className="modal sheet tall placeSheet" onClick={ev => ev.stopPropagation()}><div className="sheetGrab" aria-hidden="true" />{head}{body}</div></div>; };
  // What is in the piece of world you are looking at, whatever town it is in: the places when they are few, the towns when they are many.
  const zoneView = v => { const placed = q => !!pointOf(q); const z = zoneOf(atlas, { towns: v.towns, spots: v.spots, placed }); const total = z.towns.length;
    const doubt = !v.far && z.towns.map(t => t.e).find(e => townsOf[e.key]?.options?.length > 1 && !e.area); const close2 = !z.n && !total && v.center && !v.far ? nearestTo(v.center, atlas, townPoint) : null;
    const by = (q, e) => { const l = spotBy(q, e); return !l || l.startsWith('In «') ? '' : l[0].toLowerCase() + l.slice(1); }; const flat = near ? byDistance(z.list.map(x => ({ ...x.q, at2: pointOf(x.q), e: x.e })), near) : z.list.map(x => ({ ...x.q, e: x.e }));
    const town = ({ e, n }) => { const img = coverOf(e); return <button key={e.key} type="button" className="plMain plCity" onClick={() => openPlace(e.key)}><span className="plPic" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" /> : <MapPin size={18} />}</span><span className="plText"><strong>{e.city}</strong><small>{e.people[0] ? placeWho(e.people[0]) : originLine(e, firstName)}</small></span>{n > 0 && <span className="plCount" aria-hidden="true">{n}</span>}</button>; };
    if (!total && v.far) return null;
    if (!total) return <div className="zoneHead"><h3>Qui ancora niente</h3>{close2 && <button type="button" className="plAsk" onClick={() => openPlace(close2.e.key)}>Il più vicino è {close2.e.city}, a {distanceLabel(close2.km * 1000)}</button>}</div>;
    return <div className="zone"><div className="zoneHead" role="status"><h3>{v.far ? 'I vostri luoghi' : z.n ? (z.n === 1 ? '1 posto qui' : `${z.n} posti qui`) : total === 1 ? '1 luogo qui' : `${total} luoghi qui`}</h3>{!v.far && z.n > 0 && <p>{zoneLine(z, firstName)}</p>}</div>
      {doubt && whichTown(doubt)}
      {v.far || z.n > 12 || !z.n ? z.towns.slice(0, 80).map(town) : flat.map(q => <button key={q.e.key + q.id} type="button" className="plMain" onClick={() => openSpot(q, q.e)}>{spotPic(q)}<span className="plText"><strong>{shortTitle(q.title, q.e.city)}</strong><small>{q.m < Infinity && <><b className="plFar">{distanceLabel(q.m, near?.rough)}</b> · </>}{[q.e.city, by(q, q.e)].filter(Boolean).join(', ')}</small></span>{(q.done || q.tried.length > 0) && <Check size={16} className="plDone" aria-label="Già provato" />}</button>)}
    </div>; };
  // A place the map could not find by itself: whoever saved it says where it is, once.
  useEffect(() => { const t = whereIs?.q?.trim() || ''; if (t.length < 3) return undefined; let live = true;
    const h = setTimeout(() => { api.searchPlaces(t, whereIs.city).then(l => l.filter(x => x.lat != null)).catch(() => []).then(hits => { if (live) setWhereIs(v => v && { ...v, hits }); }); }, 600); return () => { live = false; clearTimeout(h); }; }, [whereIs?.q, whereIs?.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const whereSheet = () => { const { ids, k, q, hits, city, fix } = whereIs; const it = items.find(i => i.id === ids[k]); if (!it) return null; const close = () => setWhereIs(null); const next = () => (k + 1 < ids.length ? setWhereIs(v => ({ ...v, k: k + 1, q: '', hits: null })) : close());
    const list = q.trim().length >= 3 ? hits : fix ? null : spotOf[it.id]?.options || null;
    const choose = async h => { const ok = await run(async () => { await keepSpot(it.id, { lat: h.lat, lng: h.lng, address: h.address || '' }); return true; }); if (!ok) return; next(); toast('Ora è sulla mappa'); };
    return <div className="overlay triedOv" role="presentation" onClick={close}><div className="modal sheet tall placeSheet whereSheet" role="dialog" aria-modal="true" aria-label="Dov’è?" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Dov’è?</h2><button type="button" className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
      <p className="plLine">{shortTitle(it.title, city)}</p>
      <div className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Cerca il nome o la via" placeholder="Il nome o la via" autoComplete="off" enterKeyHint="search" maxLength={60} value={q} onChange={e => setWhereIs(v => ({ ...v, q: e.target.value, hits: null }))} /></div>
      <div className="plList">{(list || []).map((h, j) => <button key={j} type="button" className="plMain" disabled={busy} onClick={() => choose(h)}><span className="plPic" aria-hidden="true"><MapPin size={18} /></span><span className="plText"><strong>{h.name}</strong><small>{h.address}</small></span></button>)}</div>
      {q.trim().length >= 3 && hits && !hits.length && <p className="plLine">Non lo trovo {atPlace(city)}. Prova con la via.</p>}
      {fix ? <button type="button" className="plAsk" disabled={busy} onClick={async () => { if (await run(async () => { await keepSpot(it.id, null); rememberSpot(it.id, { state: 'none', off: true }); return true; }, 'Tolto dalla mappa')) { setPlaceSel(''); close(); } }}>Togli dalla mappa</button> : k + 1 < ids.length && <button type="button" className="plAsk" onClick={next}>Salta</button>}
    </div></div>; };
  useEffect(() => { const t = placeAdd && !placeAdd.at ? placeAdd.q.trim() : ''; if (t.length < 3) return undefined; let live = true;
    const h = setTimeout(() => { api.searchPlaces(t, placeAdd.town || placeAdd.city).then(l => l.filter(x => x.lat != null)).catch(() => []).then(hits => { if (live) setPlaceAdd(v => v && { ...v, hits }); }); }, 600); return () => { live = false; clearTimeout(h); }; }, [placeAdd?.q]); // eslint-disable-line react-hooks/exhaustive-deps
  // A place you add yourself: by its name, or right where you touched the map.
  const addSheet = () => { const { city, town, q, hits, at } = placeAdd; const close = () => setPlaceAdd(null); const name = q.trim().replace(/\s+/g, ' ');
    const save = (title, address, point) => { close(); setDrop(null); putInPlace({ pin: { name: title, address: address || city, url: mapsUrl({ name: title, address: address || city }), at: point ? { lat: point.lat, lng: point.lng, address: address || '' } : null }, city, town }); };
    const line = (key, title, sub, go) => <button key={key} type="button" className="plMain" disabled={busy} onClick={go}><span className="plPic" aria-hidden="true"><MapPin size={18} /></span><span className="plText"><strong>{title}</strong>{sub && <small>{sub}</small>}</span></button>;
    return <div className="overlay triedOv" role="presentation" onClick={close}><div className="modal sheet tall placeSheet whereSheet" role="dialog" aria-modal="true" aria-label="Aggiungi un posto" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Aggiungi un posto</h2><button type="button" className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
      <p className="plLine">{at?.street ? `${at.street}, ${city}` : town || city}</p>
      <form onSubmit={e => { e.preventDefault(); if (name.length > 1) save(name, at?.street, at); }}><div className="search"><MapPin size={19} aria-hidden="true" /><input autoFocus aria-label="Nome del posto" placeholder="Come si chiama?" autoComplete="off" autoCapitalize="words" enterKeyHint="done" maxLength={80} value={q} onChange={e => setPlaceAdd(v => ({ ...v, q: e.target.value, hits: null }))} /></div></form>
      <div className="plList">{!at && (hits || []).map((h, j) => line(j, h.name, h.address, () => save(h.name, h.address, h)))}{name.length > 1 && line('own', `Salva «${name}»`, at ? (at.street ? '' : 'Nel punto che hai toccato') : 'Così come l’hai scritto', () => save(name, at?.street, at))}</div>
    </div></div>; };
  // All the cities, however many: found by name, or by who is behind them. Then the rest of the world.
  useEffect(() => { const t = fold(placesQ.trim()); if (!placesOpen || t.length < 3 || !api.searchTowns) return undefined; let live = true;
    const h = setTimeout(() => { api.searchTowns(placesQ.trim()).catch(() => []).then(list => { if (live) setTownHits({ q: t, list }); }); }, 450); return () => { live = false; clearTimeout(h); }; }, [placesQ, placesOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // What starts like what you wrote; only if nothing does, what sounds like it.
  const sharpen = (l, q) => { const hit = l.filter(t => fold(t.name).startsWith(q)); return hit.length ? hit : l.slice(0, 4); };
  const placesView = () => { const close = () => setPlacesOpen(false); const q = fold(placesQ.trim()); const asked = placesQ.trim().replace(/\s+/g, ' ').slice(0, 40);
    const whoOf = e => { const m = new Map(); e.people.filter(p => !p.me).forEach(p => m.set(p.p.id, p.p)); e.spots.forEach(x => x.by.forEach(p => m.set(p.id, p))); return [...m.values()]; };
    const list = atlas.filter(e => !q || fold(e.city).includes(q) || whoOf(e).some(p => fold(nameOf(p)).startsWith(q))); const world = q ? citiesLike(q, { not: atlas.map(e => e.city) }) : [];
    const found = (q.length > 2 && townHits?.q === q ? sharpen(townHits.list, q) : []).filter(t => !(wellKnown(t.name, t) && world.includes(wellKnown(t.name, t).name)) && !atlas.some(e => fold(e.city) === fold(t.name) && townPoint(e) && kmBetween(townPoint(e), t) < 12)).slice(0, 8);
    return (<div className="overlay placeOv" role="presentation" onClick={close}><div className="modal sheet tall placeSheet placesSheet" role="dialog" aria-modal="true" aria-label="Tutti i luoghi" onClick={ev => ev.stopPropagation()} onKeyDown={ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Luoghi</h2><button className="close" aria-label="Chiudi" autoFocus onClick={close}><X /></button></div>
      <div className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Cerca un paese, una città o un amico" placeholder="Un paese, una città o un amico" autoComplete="off" enterKeyHint="search" value={placesQ} onChange={ev => setPlacesQ(ev.target.value)} /></div>
      <div className="plList">{list.slice(0, 200).map(e => { const img = coverOf(e); const who = whoOf(e); return <button key={e.key} type="button" className="plMain plCity" onClick={() => openPlace(e.key)}><span className="plPic" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" /> : <MapPin size={18} />}</span><span className="plText"><strong>{e.city}</strong><small>{[atlas.some(x => x !== e && fold(x.city) === fold(e.city)) && (e.area || townsOf[e.key]?.area), e.people[0] ? placeWho(e.people[0]) : originLine(e, firstName)].filter(Boolean).join(', ')}</small></span>{who.length > 0 && memberStack(who, 3)}</button>; })}</div>
      {world.length + found.length > 0 && <div className="plList plWorld">{list.length > 0 && <h3>Nel mondo</h3>}{world.map(n => <button key={n} type="button" className="plMain plCity" onClick={() => cityPage(n)}><span className="plPic" aria-hidden="true"><Globe size={18} /></span><span className="plText"><strong>{n}</strong></span></button>)}{found.map(t => <button key={`${t.name}${t.lat}${t.lng}`} type="button" className="plMain plCity" onClick={() => townTap(t)}><span className="plPic" aria-hidden="true"><MapPin size={18} /></span><span className="plText"><strong>{t.name}</strong>{t.area && <small>{t.area}</small>}</span></button>)}</div>}
      {!list.length && !world.length && !found.length && <div className="plNone">{q ? q.length > 2 && <button type="button" className="plAsk" disabled={busy} onClick={async () => { const c = knownCity(asked) || await run(() => Promise.resolve(api.coordsOf?.(asked)).then(x => x || false)); if (c) cityPage(asked[0].toUpperCase() + asked.slice(1)); else if (c === false) toast(`Non trovo «${asked}» sulla mappa`); }}>Cerca «{asked}» sulla mappa</button> : <p>Quando salvi un posto, o ne parlate in chat, la sua città compare qui. Intanto cercane una qualsiasi.</p>}</div>}
    </div></div>); };
  const [adviseFor, setAdviseFor] = useState(null); // { p, city, ids, words, save }
  const placesToGive = (p, place) => { const city = String(place || '').split(',')[0].trim(); const sent = new Set(thoughts.sent.filter(t => t.recipient_id === p.id).map(t => t.source_item_id)); return placesIn(items, city).filter(i => !sent.has(i.id) && !(isDatedNews(i) && !groupOfPlace(i))); };
  // What there is to say about it: what you could still give, or what you gave.
  const givenLine = (p, place) => { const n = placesToGive(p, place).length; if (n) return `Hai ${n === 1 ? 'un posto salvato' : `${n} posti salvati`} lì`; const all = new Set(placesIn(items, String(place || '').split(',')[0].trim()).map(i => i.id)); const g = new Set(thoughts.sent.filter(t => t.recipient_id === p.id && all.has(t.source_item_id)).map(t => t.source_item_id)).size; return g ? `Hai già mandato ${g === 1 ? 'un posto' : `${g} posti`}` : 'Hai un posto da consigliare?'; };
  const adviseTo = (p, place) => { const city = String(place || '').split(',')[0].trim(); const l = placesToGive(p, city);
    if (l.length) return setAdviseFor({ p, city, ids: l.slice(0, 30).map(i => i.id), words: '', save: true });
    // Nothing of yours there yet: the chat, with your discoveries and a link to paste.
    leaveMap(); if (screen !== 'chat' || chatWith?.id !== p.id) openChat(p); setTimeout(() => { setAttachCol(null); setAnsSearch(city); setAttachOpen(true); }, 260); };
  const sendAdvice = async () => { const { p, ids, words, save } = adviseFor; let n = 0; if (busy || !ids.length) return;
    const ok = await run(async () => { for (const itemId of ids) { await api.sendThought({ recipientId: p.id, itemId, message: words.trim(), allowSave: save, allowAi: false }); n += 1; } return true; });
    refreshThoughts().catch(() => {});
    if (!ok) { if (n) setAdviseFor(v => v && { ...v, ids: v.ids.slice(n) }); return; } // what already left is not sent twice
    setAdviseFor(null); play('sent'); toast(n === 1 ? `Mandato a ${firstName(p)}` : `${n} posti mandati a ${firstName(p)}`, { label: 'Vedi', go: () => { leaveMap(); openChat(p); } }); };
  const adviseSheet = () => { const { p, city, ids, words, save } = adviseFor; const close = () => setAdviseFor(null); const l = placesToGive(p, city).slice(0, 30); const n = ids.length;
    return <div className="overlay triedOv" role="presentation" onClick={close}><div className="modal sheet tall placeSheet adviseSheet" role="dialog" aria-modal="true" aria-label={`Consiglia a ${firstName(p)}`} onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Per {firstName(p)}</h2><button type="button" className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
      <p className="plLine">I tuoi posti {atPlace(city)}</p>
      <textarea className="fwAsk" rows={1} maxLength={300} aria-label="Aggiungi due parole" placeholder="Aggiungi due parole, se vuoi" value={words} onChange={e => setAdviseFor(v => ({ ...v, words: e.target.value }))} />
      <div role="group" aria-label="Posti da mandare">{l.map(i => { const on = ids.includes(i.id); const img = photoUrls[i.image_path]; const t = shortTitle(isBlockText(i.title) ? titleFromUrl(i.url) || i.title : i.title, city); return <button key={i.id} type="button" role="checkbox" aria-checked={on} aria-label={t} className="plMain plCity" onClick={() => setAdviseFor(v => ({ ...v, ids: on ? v.ids.filter(x => x !== i.id) : [...v.ids, i.id] }))}>
        <span className="plPic" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" /> : [...t][0]?.toUpperCase()}</span><span className="plText"><strong>{t}</strong>{i.done_at && <small>{i.done_note ? `«${i.done_note}»` : 'Provato'}</small>}</span><span className={'ncCheck' + (on ? ' on' : '')} aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}</div>
      <div className="plActs"><div className="wizSwitches"><Toggle checked={save} onChange={on => setAdviseFor(v => ({ ...v, save: on }))} label={`${firstName(p)} può salvarli`} /></div><button type="button" className="pill primary wide" disabled={!n || busy} onClick={sendAdvice}>{!n ? 'Scegline almeno uno' : n === 1 ? `Manda a ${firstName(p)}` : `Manda ${n} posti a ${firstName(p)}`}</button></div>
    </div></div>; };
  // Your places in a town for someone who is not here: a link, made of the ones you choose. What does not look like the
  // name of a public place («cena da Marta») starts unticked.
  const openSend = e => { const list = e.spots.filter(q => q.mine && q.item).map(q => items.find(i => i.id === q.item.id) || q.item).slice(0, 40); const good = list.filter(i => publicName(i, e.city)).map(i => i.id);
    setSendTown({ city: e.city, list, ids: good, link: '' }); api.placeLinks().then(rows => { const r = rows?.find(x => x.city === e.city); if (r) setSendTown(v => v && v.city === e.city && { ...v, link: r.token }); }).catch(err => console.error(err)); };
  const sendTownNow = async () => { const { city, ids } = sendTown; const token = await run(() => api.sharePlaces(city, ids)); if (!token) return; setSendTown(v => v && { ...v, link: token }); const url = placeLinkUrl(token); const text = `I miei posti ${atPlace(city)}`;
    try { if (navigator.share) { await navigator.share({ title: text, text, url }); setSendTown(null); } else { await navigator.clipboard.writeText(url); toast('Link copiato'); } } catch { /* share sheet dismissed */ } };
  const sendSheet = () => { const { city, list, ids, link } = sendTown; const close = () => setSendTown(null); const n = ids.length;
    return <div className="overlay triedOv" role="presentation" onClick={close}><div className="modal sheet tall placeSheet adviseSheet" role="dialog" aria-modal="true" aria-label={`Manda i tuoi posti ${atPlace(city)}`} onClick={x => x.stopPropagation()} onKeyDown={x => { if (x.key === 'Escape') { x.stopPropagation(); close(); } }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Manda {city}</h2><button type="button" className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
      <p className="plLine">Chi riceve il link vede questi posti, anche senza morethere. Note e foto restano tue.</p>
      <div role="group" aria-label="Posti da mandare">{list.map(i => { const on = ids.includes(i.id); const img = photoUrls[i.image_path]; const t = shortTitle(isBlockText(i.title) ? titleFromUrl(i.url) || i.title : i.title, city); return <button key={i.id} type="button" role="checkbox" aria-checked={on} aria-label={t} className="plMain plCity" onClick={() => setSendTown(v => ({ ...v, ids: on ? v.ids.filter(x => x !== i.id) : [...v.ids, i.id] }))}>
        <span className="plPic" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" /> : [...t][0]?.toUpperCase()}</span><span className="plText"><strong>{t}</strong>{i.done_at && <small>Provato</small>}</span><span className={'ncCheck' + (on ? ' on' : '')} aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}</div>
      <div className="plActs">{link && <button type="button" className="plAsk" disabled={busy} onClick={async () => { if (await run(() => api.stopPlaceLink(city), 'Il link non funziona più')) setSendTown(v => v && { ...v, link: '' }); }}>Disattiva il link già mandato</button>}<button type="button" className="pill primary wide" disabled={!n || busy} onClick={sendTownNow}>{!n ? 'Scegline almeno uno' : n === 1 ? 'Manda un posto' : `Manda ${n} posti`}</button></div>
    </div></div>; };
  // The picture of your map, for your stories.
  const openCard = async () => { const mine = atlas.filter(x => x.spots.some(q => q.mine)).map(townPoint).filter(Boolean); if (!mine.length) return; setMapCard({ url: '', file: null });
    try { const [{ drawMapCard, toFile }, j] = await Promise.all([import('./lib/mapCard.js'), import('./lib/countries110m.json')]); const { canvas, facts } = await drawMapCard({ towns: mine, lands: j.default || j, name: profile?.first_name || '' }); const file = await toFile(canvas); setMapCard(v => v && { url: URL.createObjectURL(file), file, facts }); } catch (err) { console.error(err); setMapCard(null); toast('Non riesco a creare l’immagine. Riprova.'); } };
  const closeCard = () => { if (mapCard?.url) URL.revokeObjectURL(mapCard.url); setMapCard(null); };
  const shareCard = async () => { const text = `La mia mappa su morethere: ${publicOrigin()}`; const data = { files: [mapCard.file], text };
    try { if (navigator.canShare?.(data)) await navigator.share(data); else { const a = document.createElement('a'); a.href = mapCard.url; a.download = mapCard.file.name; a.click(); toast('Immagine salvata'); } } catch { /* share sheet dismissed */ } };
  // Someone's places, kept from their link: on your map, in the collection of that town, once.
  const keeping = useRef(false); useEffect(() => { if (!social || !loaded || !pendingPlaces || keeping.current) return; keeping.current = true; const token = pendingPlaces; onPlacesHandled?.(); (async () => {
    const v = await run(async () => { const l = await api.viewPlaceLink(token); if (!l?.places?.length) throw new Error('link_invalid'); if (l.mine) return { ...l, n: 0 }; const a = await api.loadArchive(); let col = collectionFor(a.collections, l.city); let n = 0; const have = new Set(a.items.map(i => fold(shortTitle(i.title, l.city))));
      for (const p of l.places) { const name = shortTitle(p.title, l.city); if (have.has(fold(name))) continue; have.add(fold(name)); col ||= await api.addCollection(l.city.slice(0, 60), a.collections.length);
        const it = await api.addItem({ title: name, url: mapsUrl({ name, address: p.address || l.city }), note: p.address || '', category: 'Luoghi', collection_id: col.id }); if (p.lat != null) await api.setSpot(it.id, { lat: p.lat, lng: p.lng, address: p.address || '' }).catch(err => console.error(err)); if (p.town) await api.setTown(it.id, p.town).catch(err => console.error(err)); n += 1; }
      if (!l.friends) await api.meetFromPlaceLink(token).catch(err => console.error(err)); return { ...l, n }; });
    keeping.current = false; if (!v) return; await Promise.all([refreshArchive(), refreshCircle()]).catch(() => {}); openCity(v.city); if (v.n) toast(v.n === 1 ? `Un posto di ${v.owner}, sulla tua mappa` : `${v.n} posti di ${v.owner}, sulla tua mappa`); })(); }, [social, loaded, pendingPlaces]); // eslint-disable-line react-hooks/exhaustive-deps
  // The other side: what a friend sent you together goes into the city's collection together.
  const haveIt = t => { const src = t.item || { title: t.item_title, url: t.item_url }; return items.some(i => (src.url && i.url ? canonicalUrl(i.url) === canonicalUrl(src.url) : fold(i.title) === fold(src.title || ''))); };
  const takeable = ts => { const l = ts.filter(t => t.sender_id !== api.me && t.allow_save && !haveIt(t)); if (l.length < 2) return null;
    const count = {}; l.forEach(t => { const c = placeOf(t.item || { title: t.item_title }, knownPlaces); if (c) count[c] = (count[c] || 0) + 1; }); const city = Object.keys(count).sort((a, b) => count[b] - count[a])[0]; return city ? { list: l, city } : null; };
  const takeAll = async ({ list, city }) => { let n = 0; const col = await run(async () => { const a = await api.loadArchive(); const c = collectionFor(a.collections, city) || await api.addCollection(city.slice(0, 60), a.collections.length); for (const t of list) { const id = await api.saveThought(t); await api.updateItem(id, { collection_id: c.id }); n += 1; } return c; });
    if (n) await Promise.all([refreshArchive(), refreshThoughts()]).catch(() => {}); if (col) toast(`${n} posti in «${col.name}»`, { label: 'Vedi', go: () => { setFilter(col.name); setScreen('home'); } }); };
  const mapView = inline => { const fr = accepted.map(c => c.other);
      const pick = (p, w) => ({ id: p.id, p, first: firstName(p), face: face(p), place: w.place, from: w.mode === 'going' ? w.from_place || '' : '', startsOn: w.mode === 'going' ? w.starts_on || '' : '', mode: w.mode, when: w.mode === 'going' && w.starts_on ? ` dal ${shortDay(w.starts_on)}` : '', label: whereText(w, firstName(p)) });
      const people = fr.map(p => ({ p, w: whereOf(p.id) })).filter(x => x.w).map(x => pick(x.p, x.w));
      const mw = whereOf(api.me); const meP = profile ? { ...profile, id: api.me } : { id: api.me };
      const me = mw ? { ...pick(meP, mw), id: 'me' } : null;
      const where = { onWhere: () => { setMapOpen(false); setGoingMode(mw?.mode || 'here'); setGoingPlace(mw?.place || ''); setGoingDate(mw?.mode === 'going' ? mw.starts_on || '' : ''); setGoingFrom(mw?.mode === 'going' ? mw.from_place || '' : mw?.place || ''); setGoingOpen(true); } };
      if (!flatMap && social) { const e = placeOpen ? entryOf(placeOpen) : null; const point = e && townPoint(e); const at = x => { const c = placeLL(x.place); const f = x.from ? placeLL(x.from) : null; return { ...x, cross: x.id !== 'me' && mw ? crossingLine(mw, whereOf(x.id), { day: shortDay }) : '', lat: c?.lat, lng: c?.lng, from: f, fromName: x.from }; }; const here = fold(String(mw?.place || '').split(',')[0]);
        const kept = q => q.mine || !q.item; const shown = atlas.filter(x => x.n).map(x => ({ x, c: townPoint(x) })).filter(o => o.c);
        const towns = shown.map(({ x, c }) => ({ key: x.key, city: x.city, lat: c.lat, lng: c.lng, mine: x.spots.some(kept) || x.media.length > 0 || x.trips.length > 0, line: originLine(x, firstName), img: coverOf(x), face: x.spots.every(q => !q.mine) && !x.media.length && !x.trips.length && x.spots[0]?.by[0] ? face(x.spots[0].by[0]) : null, dot: x.key !== here, fresh: !!freshIn(x, mapSeen) }));
        const spots = shown.flatMap(({ x }) => x.spots.map(q => { const c = pointOf(q); if (!c) return null; const line = spotBy(q, x); const title = shortTitle(q.title, x.city); return { id: q.id, key: x.key, lat: c.lat, lng: c.lng, title, label: `${title}${line ? `, ${line}` : ''}`, group: q.group, tried: q.done || q.tried.length > 0, face: !q.mine && q.by[0] ? face(q.by[0]) : null }; })).filter(Boolean);
        const parts = e ? placeParts(e, true) : null; const openTown = e ? { key: e.key, city: e.city, kind: e.kind || townsOf[e.key]?.kind || (LL.get(e.city) && !e.area ? 'city' : ''), lat: point?.lat, lng: point?.lng } : null;
        return <React.Suspense fallback={<div className="mapWait" aria-label="Carico la mappa" />}><MapPage inline={inline} people={people.map(at).sort((a, b) => !!b.cross - !!a.cross)} me={me && at(me)} moves={mapMoves()} towns={towns} spots={spots} open={openTown} sel={placeSel} near={near} nearBusy={nearBusy} drop={drop} count={atlas.length} zone={zoneView} townHead={parts?.head} townBody={parts?.body} raised={sheetUp} onRaise={setSheetUp} quiet={settling}
          storyCount={x => storyFor(x.id, x.place).list.length} onStory={openStory} onAdvise={x => adviseTo(x.p, whereOf(x.id)?.place || x.place)} onChat={x => { setMapOpen(false); openChat(x.p); }} onMove={m => (m.act === 'invite' ? copyInvite() : m.act === 'go' ? goTogether(m.city, m.to) : m.act === 'space' ? fromYes(m.city, m.p) : openPlace(m.key))} onCard={shown.some(({ x }) => x.spots.some(q => q.mine)) ? openCard : undefined}
          onPlace={k => openPlace(k)} onTown={townTap} onSpot={id => { const x = atlas.find(o => o.key === placeOpen && o.spots.some(q => q.id === id)) || atlas.find(o => o.spots.some(q => q.id === id)); if (!x) return; if (x.key !== placeOpen) openPlace(x.key); setTimeout(() => pickSpot(id, x.key), x.key === placeOpen ? 0 : 30); }} onAway={() => { soloCity.current = false; closePlace(); }}
          onDrop={dropAt} onAdd={() => { const x = placeOpen ? entryOf(placeOpen) : null; if (x) setPlaceAdd({ city: x.city, town: townTag(x), q: '', hits: null, at: drop }); }} {...where} onPhoto={mw?.mode === 'here' ? () => shotInput.current?.click() : undefined} onSearch={() => { setPlacesQ(''); setPlacesOpen(true); }} onNear={api.myPosition ? x => goNear(x || null) : undefined} onClose={leaveMap} onFail={() => setFlatMap(true)} /></React.Suspense>; }
      return <React.Suspense fallback={<div className="mapWait" aria-label="Carico la mappa" />}><FriendMap inline={inline} places={atlas.filter(e => e.n && e.key !== fold(String(mw?.place || '').split(',')[0])).map(e => ({ city: e.city, key: e.key, n: e.n, mine: e.spots.some(q => q.mine) || e.media.length > 0 || e.trips.length > 0, line: originLine(e, firstName), img: coverOf(e), face: e.spots.every(q => !q.mine) && !e.media.length && !e.trips.length && e.spots[0]?.by[0] ? face(e.spots[0].by[0]) : null }))} total={atlas.length} onNear={social && api.myPosition ? () => goNear() : undefined} nearBusy={nearBusy} goTo={placeOpen} onSearch={() => { setPlacesQ(''); setPlacesOpen(true); }} onPlace={x => openPlace(x.key)} onCity={cityPage} moves={mapMoves()} onMoveCard={m => (m.act === 'invite' ? copyInvite() : m.act === 'go' ? goTogether(m.city, m.to) : m.act === 'space' ? fromYes(m.city, m.p) : openPlace(m.key))} onPhoto={mw?.mode === 'here' ? () => shotInput.current?.click() : undefined} onExpand={() => setMapOpen(true)} storyCount={x => (x.id === 'me' ? Math.max(1, storyFor(x.id, x.place).list.length) : storyFor(x.id, x.place).list.length)} onStory={openStory} people={people} me={me} onWhere={() => { setMapOpen(false); setGoingMode(mw?.mode || 'here'); setGoingPlace(mw?.place || ''); setGoingDate(mw?.mode === 'going' ? mw.starts_on || '' : ''); setGoingFrom(mw?.mode === 'going' ? mw.from_place || '' : mw?.place || ''); setGoingOpen(true); }} coordsOf={pl => (api.coordsOf ? api.coordsOf(pl) : Promise.resolve(null))} onClose={() => setMapOpen(false)}
        onOpen={x => { setMapOpen(false); openChat(x.p); }}
        onAdvise={x => adviseTo(x.p, whereOf(x.id)?.place || x.place)} /></React.Suspense>; };
  const blank = (Ic, title, text, action) => <div className="spacesEmpty blankPage"><Ic size={34} strokeWidth={1.3} aria-hidden="true" /><strong>{title}</strong><small>{text}</small>{action}</div>;
  const memberStack = (profiles, max = 4) => <span className="memberStack" aria-hidden="true">{profiles.slice(0, max).map((p, k) => <span key={k} className="mav">{face(p)}</span>)}{profiles.length > max && <span className="mav more">+{profiles.length - max}</span>}</span>;
  const spaceRow = w => { const others = w.others.filter(m => m.status === 'active'); const waiting = w.others.filter(m => m.status === 'invited'); return <button key={w.id} className="spaceCard" onClick={() => openWorld(w)}><span className="scArt">{fan(spaceTiles(w))}</span><span className="scBody"><strong>{w.name}</strong><small>{w.purpose === 'lavoro' && <em className="kindTag">Lavoro</em>}{others.length ? 'Con ' + others.map(m => nameOf(m.profile)).join(', ') : 'Solo tu, per ora'}{waiting.length ? ` · ${waiting.length} ${waiting.length === 1 ? 'invito' : 'inviti'} in attesa` : ''}</small><span className="scMeta">{memberStack([profile, ...others.map(m => m.profile)].filter(Boolean))}<span>{w.count} {w.count === 1 ? 'scoperta' : 'scoperte'}</span></span></span><ChevronRight size={18} /></button>; };
  const title = { notifications: 'Notifiche', home: 'morethere', circle: 'Your Circle', spaces: 'Nuovo spazio', friend: firstName(friend), worlds: 'Nuovo spazio', memories: 'Scoperte scambiate', world: 'Spazio condiviso', thought: 'More for you', detail: 'La tua scoperta', settings: 'More of me', export: 'Trasferisci a AI', profile: 'Il mio profilo', askNew: 'Chiedi consigli', chat: nameOf(chatWith),  ai: 'Trasferisci a AI', gifts: 'Occasioni e regali', occasion: 'Occasione', match: `Tu e ${firstName(friend)}`, insight: `I gusti di ${firstName(friend)}`, gift: `Regali per ${firstName(friend)}`, advice: 'Chat', wishes: 'I miei desideri', friends: 'I tuoi amici' }[screen] || 'morethere';
  const signInHint = <p className="hint">Questa versione funziona solo su questo dispositivo. Configura il backend Supabase e accedi per connetterti alle persone di cui ti fidi.</p>;

  // A memory a friend opened to you (also used for answers to your requests).
  const receivedCard = (t, { grouped = false, compact = false } = {}) => { const it = t.item; const img = photoUrls[it?.image_path || t.item_image_path]; const url = it ? it.url : t.item_url; return <div className={'note' + (compact ? ' noteCard' : '') + (t.read_at ? '' : ' unread')} key={t.id}>{!grouped && <><strong className="noteFrom">{compact && <span className="av mini" aria-hidden="true">{face(t.sender)}</span>}Da {nameOf(t.sender)}</strong>{t.message && <p>{t.message}</p>}</>}{it ? <>{img && <Photo className="notephoto" url={img} alt={it.title} />}<span className="openedTitle">{it.title}</span>{!compact && it.note && <small className="openedNote">{it.note.slice(0, 160)}</small>}</> : <small>{t.item_title} · non è più disponibile</small>}
          {it && reactionBar(it)}
          {it && (() => { const link = safeUrl(url || ''); const q = (it.title || t.item_title || '').replace(/^(post|reel|video|foto|storia|story)\s+(di\s+|del\s+|della\s+)?/i, '').trim(); const seen = () => api.markThoughtRead(t.id).then(refreshThoughts).catch(() => {});
            return <div className="openActs">{link ? <a className="pill dark" href={link} target="_blank" rel="noopener noreferrer" onClick={seen}><ExternalLink size={15} /> Apri {/instagram|tiktok|facebook|youtube|youtu\.be/i.test(hostOf(link)) ? `su ${hostOf(link).replace(/^www\.|^m\./, '').split('.')[0].replace(/^./, c => c.toUpperCase())}` : 'il link'}</a>
              : <><span className="oaNote"><PenLine size={14} aria-hidden="true" /> {firstName(t.sender) || 'Ti'} ha mandato una nota, senza link.</span>{q && <><a className="pill dark" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer" onClick={seen}><MapPin size={15} /> Cerca su Maps</a><a className="pill outline" href={`https://www.google.com/search?q=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer" onClick={seen}><Search size={15} /> Cerca sul web</a></>}</>}</div>; })()}
          {it && <div className="noteactions">{t.allow_save && <button className="textlink" disabled={busy} onClick={async () => { const r = await run(() => api.saveThought(t), 'Salvato nel tuo archivio'); if (r) { refreshArchive(); refreshThoughts(); } }}>+ Salva nel mio archivio</button>}{!t.read_at && <button className="textlink" onClick={() => api.markThoughtRead(t.id).then(refreshThoughts).catch(() => {})}>Segna come visto</button>}{t.allow_ai_export && <button className="textlink" onClick={() => exportShared([{ title: it.title, url: it.url, note: t.message ? `${it.note}\nDedication: ${t.message}` : it.note, category: it.category, collection: 'More for you', added_by_name: nameOf(t.sender) }], 'MORETHERE — SHARED CONTEXT', nameOf(t.sender))}>Trasferisci a AI</button>}</div>}</div>; };
  // Answers stay new until you tap "Visto" on the request (your choice, not on opening).

  const friendShare = friendData?.share;
  const friendGroups = useMemo(() => {
    if (!friendData) return [];
    const groups = friendData.collections.map(c => ({ id: c.id, name: c.name, items: friendData.items.filter(i => i.collection_id === c.id) }));
    const loose = friendData.items.filter(i => !i.collection_id);
    if (loose.length) groups.push({ id: 'loose', name: 'Senza raccolta', items: loose });
    return groups.filter(g => g.items.length);
  }, [friendData]);

  const myMembership = worldData?.members.find(m => m.user_id === api.me);
  const isWorldOwner = worldData?.world.owner_id === api.me;
  const worldSourceIds = new Set((worldData?.items || []).map(i => i.source_item_id));
  const memberIds = new Set((worldData?.members || []).map(m => m.user_id));

  // Discover's data, shared by the page and an occasion's own page.
  const discoverData = () => {
    const friends = accepted.map(c => c.other);
    const groups = friends.map(p => ({ p, m: matchesWith(p) })).filter(g => g.m.length).sort((a, b) => b.m.length - a.m.length);
    const matchN = Object.fromEntries(groups.map(g => [g.p.id, g.m.length]));
    const wishN = p => (wishesOf[p.id] || []).length;
    const ideaN = Object.fromEntries(friends.map(p => [p.id, giftIdeas(p).length]));
    const giftBits = p => [wishN(p) ? `${wishN(p)} ${wishN(p) === 1 ? 'desiderio' : 'desideri'}` : '', ideaN[p.id] ? `${ideaN[p.id]} ${ideaN[p.id] === 1 ? 'idea' : 'idee'}` : ''].filter(Boolean);
    const byGifts = list => [...list].sort((a, b) => (wishN(b) + ideaN[b.id]) - (wishN(a) + ideaN[a.id]));
    const byMatch = list => [...list].sort((a, b) => (matchN[b.id] || 0) - (matchN[a.id] || 0));
    const occasions = [
      ...friends.filter(p => p.birthday).map(p => ({ key: 'b' + p.id, kind: 'bday', n: daysUntil(p.birthday), date: p.birthday, emoji: '🎂', title: `Compleanno di ${firstName(p)}`, people: [p] })),
      ...(friends.length ? HOLIDAYS.map(h => ({ key: h.key, kind: 'holiday', plan: h.kind === 'plan', line: h.line, ...nextHoliday(h), emoji: h.emoji, title: h.name, people: h.kind === 'plan' ? byMatch(friends) : byGifts(friends), window: h.window })).filter(o => o.n <= o.window) : []),
    ].sort((a, b) => a.n - b.n);
    const inCalendar = new Set(occasions.some(o => o.kind === 'holiday' && !o.plan) ? friends.map(p => p.id) : occasions.filter(o => o.kind === 'bday').map(o => o.people[0].id));
    const others = byGifts(friends.filter(p => !inCalendar.has(p.id) && (wishN(p) || ideaN[p.id])));
    return { friends, groups, matchN, giftBits, occasions, others };
  };
  // A date set as on an invitation: the day large, the month beside it. Then the same thing small, for the list.
  const occDay = o => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + o.n); return d; };
  const bigDate = o => { const d = occDay(o); return <span className="ocBig" aria-hidden="true"><b>{d.getDate()}</b><span>{d.toLocaleDateString('it-IT', { month: 'long' })}<small>{d.toLocaleDateString('it-IT', { weekday: 'long' })}</small></span></span>; };
  const dateTile = o => { const d = occDay(o); return <span className="ocDay" aria-hidden="true"><b>{d.getDate()}</b><small>{d.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '')}</small></span>; };
  const ocRow = ({ key, aria, lead, title, sub, end, go }) => <button key={key} type="button" className="ocRow" aria-label={aria} onClick={go}>{lead}<span className="ocText"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>{end}</button>;
  const giftIcon = x => { const of = f => (f.startsWith('cuisine:') ? UtensilsCrossed : f.startsWith('place:') ? Plane : THEME_ICON[f.replace('theme:', '')]); const Ic = (x.needs || []).map(of).find(Boolean) || Gift; return <Ic size={30} strokeWidth={1.3} aria-hidden="true" />; };
  const ocFace = p => <span className="av" aria-hidden="true">{face(p)}</span>;
  const noteIcon = (e, size) => { const Ic = NOTE_ICON[e] || (HOLIDAYS.some(h => h.emoji === e) ? CalendarDays : null); return Ic ? <Ic size={size} strokeWidth={size > 16 ? 1.5 : 2} aria-hidden="true" /> : e; };
  const openOccasion = key => { setOccKey(key); setScreen('occasion'); };

  const isRoot = ROOTS.includes(screen);
  // The header shows its hairline only once the page slides under it.
  const appRef = useRef(null);
  useEffect(() => {
    const el = appRef.current; if (!el) return undefined;
    el.classList.remove('scrolled');
    const on = e => { if (e.target?.tagName === 'MAIN') el.classList.toggle('scrolled', e.target.scrollTop > 4); };
    el.addEventListener('scroll', on, true);
    return () => el.removeEventListener('scroll', on, true);
  }, [screen]);
  // The back button says where it goes, as on iPhone.
  const NAMES = { notifications: 'Notifiche', home: 'Scoperte', circle: 'Circle', spaces: 'Spazi', ai: 'AI', profile: 'Profilo', friend: firstName(friend) || 'Amico', worlds: 'Spazi', memories: 'Scambiate', world: 'Spazio', detail: 'Scoperta', chat: 'Chat', gifts: 'Occasioni', occasion: 'Occasione', match: 'Match', insight: 'Gusti', gift: 'Regali', advice: 'Chat', wishes: 'Desideri', friends: 'Amici' };
  const prevScreen = [...trail].reverse().find(t => !FLOWS.includes(t)) || 'home';
  const backLabel = FLOWS.includes(screen) ? 'Indietro' : NAMES[prevScreen] || 'Indietro';
  const tab = isRoot ? screen : [...trail].reverse().find(t => ROOTS.includes(t)) || 'home';
  // Swipe from the left edge to go back, as in every iPhone app.
  const swipe = useRef(null);
  useEffect(() => {
    if (isRoot) return undefined;
    const main = () => document.querySelector('.app > main');
    const start = e => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX > 28 || document.querySelector('.overlay')) { swipe.current = null; return; }
      swipe.current = { x: t.clientX, y: t.clientY, dx: 0, on: false };
    };
    const move = e => {
      const s = swipe.current; if (!s) return;
      const t = e.touches[0]; const dx = t.clientX - s.x; const dy = Math.abs(t.clientY - s.y);
      if (!s.on && (dy > 14 || dx < 0)) { swipe.current = null; return; }
      if (dx > 10) { s.on = true; s.dx = dx; const m = main(); if (m) { m.style.transition = 'none'; m.style.transform = `translateX(${Math.min(dx, window.innerWidth) * 0.9}px)`; } }
    };
    const end = () => {
      const s = swipe.current; swipe.current = null;
      const m = main(); if (!s?.on || !m) return;
      if (s.dx > 90) { m.style.transform = ''; stepBack(); document.querySelector('.app > main')?.scrollTo(0, 0); }
      else { m.style.transition = 'transform .2s ease'; m.style.transform = ''; }
    };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: true });
    document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
    return () => { document.removeEventListener('touchstart', start); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', end); document.removeEventListener('touchcancel', end); };
  });
  const stepBack = () => (wizBack.current ? wizBack.current() : goBack());
  // Leaving a guided flow returns to where it started (the discovery, the friend, the section).
  const leaveFlow = () => {
    const k = trail.map(t => !FLOWS.includes(t)).lastIndexOf(true);
    if (k < 0) return back();
    const to = trail[k];
    setTrail(trail.slice(0, k)); setEdit(null); screenRef.current = to; setScreenRaw(to);
  };
  const goTab = t => {
    if (t === screen) { document.querySelector('.app > main')?.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    setSelected(null); setFriend(null); setFriendData(null); setWorldData(null); setEdit(null);
    if (t === 'profile') setProfileDraft(draftFromProfile(profile));
    setTrail([]); screenRef.current = t; setScreenRaw(t); document.querySelector('.app > main')?.scrollTo(0, 0);
  };
  const news = attention + (newReacts.length ? 1 : 0);
  const [trips, setTrips] = useState(() => { try { return JSON.parse(localStorage.getItem('mt.trips.' + (api.me || '')) || '[]'); } catch { return []; } });
  const myWhere = whereOf(api.me); const myWhereKey = myWhere ? `${myWhere.place}|${myWhere.mode}|${myWhere.starts_on || ''}|${myWhere.expires_at || ''}` : '';
  useEffect(() => { if (social && loaded && chatsReady) setTrips(l => noteTrip(l, myWhere)); }, [myWhereKey, loaded, chatsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { localStorage.setItem('mt.trips.' + (api.me || ''), JSON.stringify(trips)); } catch { /* private mode */ } }, [trips]);
  const ended = endedTrips(trips);
  // Notifiche: everything that happens in the app, in one place. «Da fare» waits for you;
  // «Attività» is what happened; «In arrivo» what is coming.
  const notifs = (() => {
    if (!social) return [];
    const L = [];
    const nm = p => <b>{nameOf(p) || 'Un amico'}</b>;
    incoming.forEach(c => L.push({ key: `req-${c.id}`, todo: true, at: c.created_at, who: c.other, icon: '👋', text: <>{nm(c.other)} vuole aggiungerti al suo Circle</>, acts: [['Accetta', () => respond(c.id, true), true], ['Rifiuta', () => respond(c.id, false)]] }));
    reminders.filter(r => Date.parse(r.remind_at) <= Date.now()).forEach(r => { const it = items.find(i => i.id === r.item_id); if (!it) return; const go = () => { setSelected(it); setEdit(null); setScreen('detail'); };
      L.push({ key: `rem-${r.item_id}-${r.remind_at}`, todo: true, at: r.remind_at, who: null, icon: '⏰', text: <>Te lo ricordo: «{isBlockText(it.title) ? titleFromUrl(it.url) || it.title : it.title}»</>, sub: it.collection && it.collection !== 'Idee' ? `In «${it.collection}»` : '', open: go, acts: [['Fatto', () => dropRemind(it), true], ['Più tardi', () => setRemFor(it)]] }); });
    worldInvites.forEach(w => L.push({ key: `inv-${w.id}`, todo: true, at: w.created_at, who: w.owner, icon: '🗺️', text: <>{nm(w.owner)} ti invita nello spazio «{w.name}»</>, acts: [['Entra', async () => { await run(() => api.respondWorldInvite(w.id, true), 'Ecco il vostro spazio'); refreshWorlds(); }, true], ['Rifiuta', async () => { await run(() => api.respondWorldInvite(w.id, false)); refreshWorlds(); }]] }));
    asksToAnswer.forEach(a => L.push({ key: `ask-${a.id}`, todo: true, at: a.created_at, who: a.owner, icon: '🧭', text: <>{nm(a.owner)} ti chiede un consiglio: «{a.title}»</>, sub: a.place ? `${firstName(a.owner)} è a ${a.place}` : '', acts: [['Consiglia', () => startAnswer(a), true]] }));
    accepted.map(c => c.other).forEach(p => { const n = chatUnread(p.id); if (!n) return; const last = dmWith(p.id).filter(m => m.sender_id === p.id).slice(-1)[0]; const t = thoughts.received.filter(x => x.sender_id === p.id && !x.read_at).slice(-1)[0];
      const q = asks.incoming.filter(a => a.owner_id === p.id && !answeredBy(a.id).length).slice(-1)[0];
      const at = [last?.created_at, t?.created_at, q?.created_at].filter(Boolean).sort().slice(-1)[0] || '';
      L.push({ key: `chat-${p.id}`, todo: true, at, who: p, icon: '💬', text: <>{nm(p)} ti ha scritto{n > 1 ? ` ${n} messaggi` : ''}</>, sub: last?.body ? `«${last.body.slice(0, 90)}»` : t ? (t.message ? `🔗 «${t.message.slice(0, 90)}»` : `🔗 ${t.item?.title || t.item_title || 'una scoperta'}`) : '', open: () => openChat(p), acts: [['Rispondi', () => openChat(p), true]] }); });
    worlds.filter(w => w.myStatus === 'active' && spaceChats.unread[w.id]).forEach(w => { const last = spaceChats.last[w.id]; const n = spaceChats.unread[w.id]; const who = last && (w.others?.find(o => o.user_id === last.sender_id)?.profile || personById(last.sender_id));
      L.push({ key: `grp-${w.id}`, todo: true, at: last?.created_at || '', who: who || null, icon: '👥', text: <>{n > 1 ? `${n} messaggi nuovi` : 'Un messaggio nuovo'} in <b>«{w.name}»</b></>, sub: last ? `${firstName(who) || 'Qualcuno'}: ${last.body.slice(0, 90)}` : '', open: () => openWorld(w, { sec: 'chat' }), acts: [['Rispondi', () => openWorld(w, { sec: 'chat' }), true]] }); });
    { const got = new Map(); thoughts.received.filter(t => !t.ask_id && !t.read_at && !accepted.some(c => c.other.id === t.sender_id && chatUnread(t.sender_id))).forEach(t => { const k = [...got.values()].find(l => l[0].sender_id === t.sender_id && (l[0].message || '') === (t.message || '') && Math.abs(Date.parse(l.at(-1).created_at) - Date.parse(t.created_at)) < 120000); if (k) k.push(t); else got.set(t.id, [t]); });
      got.forEach(l => { const t = l[0]; const p = personById(t.sender_id); L.push({ key: `th-${t.id}`, todo: true, at: t.created_at, who: p, icon: '🔗', text: l.length > 1 ? <>{nm(p)} ti ha mandato {l.length} scoperte</> : <>{nm(p)} ti ha mandato «{t.item?.title || t.item_title || 'una scoperta'}»</>, sub: t.message ? `«${t.message.slice(0, 90)}»` : l.length > 1 ? l.slice(0, 3).map(x => x.item?.title || x.item_title).filter(Boolean).join(', ').slice(0, 90) : '', open: () => openChat(p), acts: [['Apri', () => openChat(p), true]] }); }); }
    reactions.filter(r => r.user_id !== api.me && myIds.has(r.item_id) && Date.now() - Date.parse(r.created_at) < 14 * 864e5).forEach(r => { const p = personById(r.user_id); const it = items.find(i => i.id === r.item_id); L.push({ key: `re-${r.user_id}-${r.item_id}-${r.kind}`, at: r.created_at, who: p, icon: <>{STICKER[r.kind]?.e || ''}</>, text: <>{nm(p)} ha reagito {STICKER[r.kind]?.e} a «{it?.title || 'una tua scoperta'}»</>, open: it ? () => { setSelected(it); setEdit(null); setScreen('detail'); } : null }); });
    accepted.filter(c => !c.incoming && c.responded_at && Date.now() - Date.parse(c.responded_at) < 14 * 864e5).forEach(c => L.push({ key: `ok-${c.id}`, at: c.responded_at, who: c.other, icon: '🤝', text: <>{nm(c.other)} ha accettato la tua richiesta</>, open: () => openFriend(c.other) }));
    accepted.map(c => c.other).forEach(p => { const w = whereOf(p.id); if (!w || Date.now() - Date.parse(w.updated_at) > 3 * 864e5) return; // Your saved places there: the notification says how many, and Consiglia opens the chat on them, ready to send.
      const city = String(w.place || '').split(',')[0].trim(); const mine = placesToGive(p, city).length;
      const advise = () => adviseTo(p, city);
      L.push({ key: `wh-${p.id}-${w.updated_at}`, todo: mine > 0, at: w.updated_at, who: p, icon: w.mode === 'going' ? '✈️' : '📍', text: <>{nm(p)} {w.mode === 'going' ? `va a ${w.place}` : `è a ${w.place}`}</>, sub: givenLine(p, city), ...(givenLine(p, city).startsWith('Hai già') ? { open: () => openChat(p) } : { open: advise, acts: [['Consiglia', advise, true]] }) }); });
    ended.forEach(t => { const n = placesIn(items, t.city).filter(i => !i.done_at && (!isDatedNews(i) || groupOfPlace(i))).length; if (!n) return; const go = () => { setTrips(l => l.map(x => (x.key === t.key && x.ended === t.ended ? { ...x, asked: true } : x))); openCity(t.city); };
      L.push({ key: `trip-${t.key}-${t.ended}`, todo: !t.asked, at: new Date(t.ended).toISOString(), who: null, icon: '🧳', text: <>Com’è andata {atPlace(t.city)}?</>, sub: 'Segna i posti provati: li leggerà chi ci va dopo di te', open: go, acts: [['Racconta', go, true]] }); });
    { const dIn = d => Math.round((new Date(d + 'T12:00:00') - new Date(new Date().toDateString() + ' 12:00')) / 864e5);
      const wById = id => worlds.find(w => w.id === id && w.myStatus === 'active');
      spaceUpcoming.plans.forEach(pl => { const w = wById(pl.world_id); if (!w) return; const n = dIn(pl.starts_on);
        L.push({ key: `plan-${pl.world_id}-${pl.starts_on}`, soon: true, at: new Date().toISOString(), n, who: null, icon: '📅', text: <>{whenLabel(n)}: <b>«{pl.title || w.name}»</b></>, sub: [hhmm(pl.at_time) && `alle ${hhmm(pl.at_time)}`, pl.place].filter(Boolean).join(' · '), open: () => openWorld(w, { sec: 'plan' }) }); });
      spaceUpcoming.dates.forEach(d => { const w = wById(d.world_id); if (!w) return; const n = dIn(d.day);
        L.push({ key: `wd-${d.id}`, soon: true, at: new Date().toISOString(), n, who: null, icon: '📌', text: <>{whenLabel(n)}: {d.title}</>, sub: [hhmm(d.at_time) && `alle ${hhmm(d.at_time)}`, `in «${w.name}»`].filter(Boolean).join(' · '), open: () => openWorld(w, { sec: 'plan' }) }); }); }
    if (accepted.length) discoverData().occasions.filter(o => o.n <= 7).forEach(o => L.push({ key: `occ-${o.key}`, soon: true, at: new Date().toISOString(), n: o.n, who: o.kind === 'bday' ? o.people[0] : null, icon: o.emoji, text: o.kind === 'bday' ? <>{whenLabel(o.n)}: compleanno di {nm(o.people[0])}</> : <>{whenLabel(o.n)}: {o.title}</>, open: () => (o.kind === 'bday' ? openGift(o.people[0]) : openOccasion(o.key)), acts: o.kind === 'bday' ? [['Scegli il regalo', () => openGift(o.people[0]), false]] : null }));
    return L.sort((x, y) => (x.at < y.at ? 1 : -1));
  })();
  // The red number counts only what arrived after you last opened the notifications: once seen, it goes away
  // (what still needs doing stays in the list). Today's and tomorrow's events light it once a day.
  // The first minute: only for who starts from nothing, gone once done or put away.
  const firstSteps = (() => { if (!social || !loaded || firstRun === 'done' || (!firstRun && items.length >= 3)) return null; const n = items.length; const f = accepted.length + (circle.connections || []).filter(c => c.status === 'pending' && c.requester_id === api.me).length;
    return [{ key: 'save', text: 'Salva tre cose da non perdere', hint: 'Un link, una foto, un’idea', done: n >= 3, count: `${Math.min(n, 3)} di 3`, go: () => omniRef.current?.focus() },
      { key: 'bring', text: 'Porta qui quelle che hai già', hint: 'Da Instagram, TikTok, Google Maps', done: n >= 3, go: openBring },
      { key: 'people', text: 'Invita due amici', hint: 'Le scoperte migliori arrivano da loro', done: f >= 2, count: `${Math.min(f, 2)} di 2`, go: () => setShowAddPerson(true) },
      ...(push === 'no' ? [] : [{ key: 'push', text: 'Attiva le notifiche', hint: 'Per sapere quando ti scrivono', done: push === 'on', go: pushOn }])]; })();
  const firstAll = !!firstSteps && firstSteps.every(s => s.done);
  useEffect(() => { if (!social || !loaded) return; if (!firstRun) keepFirst(items.length >= 3 ? 'done' : 'on'); else if (firstRun === 'on' && firstAll) { keepFirst('done'); toast('Fatto: ora morethere lavora per te'); } }, [social, loaded, firstRun, firstAll]); // eslint-disable-line react-hooks/exhaustive-deps
  const notifNew = newCount(notifs, notifSeen);
  // Where a tapped notification leads: with the app open (from the worker) or opening it (?vai=…), once its person or space is loaded.
  const [pendingGo, setPendingGo] = useState(startGo.get);
  useEffect(() => { const h = e => { if (e.data?.type === 'mt-go') setPendingGo(readGo(e.data.go)); }; navigator.serviceWorker?.addEventListener('message', h); return () => navigator.serviceWorker?.removeEventListener('message', h); }, []);
  const follow = g => { const space = g.to === 'spazio' && worlds.find(w => w.id === g.id && w.myStatus === 'active'); const person = ['chat', 'amico'].includes(g.to) && accepted.find(c => c.other.id === g.id)?.other; const it = g.to === 'scoperta' && items.find(i => i.id === g.id);
    if (person) { if (g.to === 'chat') openChat(person); else openFriend(person); } else if (space) openWorld(space, { sec: 'chat' }); else if (it) { setSelected(it); setEdit(null); setScreen('detail'); } else if (g.to === 'mappa') openCity(g.city); else if (g.to === 'notifiche') openNotifs(); else return false; return true; };
  const followRef = useRef(follow); followRef.current = follow;
  useEffect(() => { if (!pendingGo || !loaded) return undefined; if (followRef.current(pendingGo)) { startGo.done(); setPendingGo(null); return undefined; } const t = setTimeout(() => { startGo.done(); setPendingGo(null); openNotifs(); }, 6000); return () => clearTimeout(t); }, [pendingGo, loaded, circle, worlds, items]); // eslint-disable-line react-hooks/exhaustive-deps
  // «Ricordamelo».
  const remOf = i => reminders.find(r => r.item_id === i?.id) || null; const remAhead = i => { const r = remOf(i); return r && Date.parse(r.remind_at) > Date.now() ? r : null; };
  const setRemind = async (it, at) => { const r = await run(() => api.setReminder(it.id, at)); if (!r) return; setReminders(l => [...l.filter(x => x.item_id !== it.id), r]); setRemFor(null); if (!offerPush(`Te lo ricordo ${remindOn(at)}`)) toast(`Te lo ricordo ${remindOn(at)}`); };
  const dropRemind = async it => { if (await run(() => api.dropReminder(it.id)) === undefined) return; setReminders(l => l.filter(x => x.item_id !== it.id)); setRemFor(null); };
  // Upcoming events carry «now» as their time (recomputed every render): they light the dot once a day through
  // newCount and must not move «seen up to», or the notifications screen would update itself forever.
  const notifLatest = latestSeenable(notifs);
  useEffect(() => { if (screen === 'notifications' && notifLatest > notifSeen) setNotifSeen(notifLatest); }, [screen, notifLatest]); // eslint-disable-line react-hooks/exhaustive-deps
  const openNotifs = () => { setScreen('notifications'); const now = Math.max(Date.now(), latestSeenable(notifs)); setNotifSeen(now); seeReacts(); };
  const tabs = [
    { id: 'home', label: 'Scoperte', aria: 'Le mie scoperte', icon: <Library size={23} strokeWidth={1.6} /> },
    ...(social ? [{ id: 'spaces', label: 'Spazi', aria: 'Crea uno spazio condiviso', icon: <NewSpaceIcon size={23} /> }] : []),
    ...(social ? [{ id: 'advice', label: 'Chat', aria: chatNews ? `Apri le chat, ${chatNews} novità` : 'Apri le chat', icon: <MessageCircle size={23} strokeWidth={1.6} />, badge: chatNews }] : []),
    { id: 'circle', label: 'Circle', aria: worldInvites.length ? `Apri Your Circle, ${worldInvites.length} ${worldInvites.length === 1 ? 'invito' : 'inviti'}` : 'Apri Your Circle', icon: <UsersRound size={23} strokeWidth={1.6} />, badge: worldInvites.length },
    ...(social && profile ? [{ id: 'profile', label: 'Profilo', aria: 'Il mio profilo', icon: <span className="tabFace">{face(profile)}</span> }] : []),
  ];

  // The three parts of the Circle, shown in the Circle page itself and on their own pages.
  const friendsBody = () => <>
      <section className="frBox" aria-label="I tuoi amici">
      <div className="gsHead frHead">
        <button type="button" className="gsToggle" aria-expanded={!dashFold['fr-list']} onClick={() => toggleFold('fr-list')}><span className="gsText"><strong>I tuoi amici</strong><ChevronDown size={19} className="frChev" aria-hidden="true" /></span></button>
        <button type="button" className="frIcon eye" aria-label="Cosa vedono di te" title="Cosa vedono di te" onClick={() => startMoreOfMe()}><Eye size={18} /></button>
        <button type="button" className="frIcon add" aria-label="Aggiungi un amico" title="Aggiungi un amico" onClick={() => setShowAddPerson(true)}><UserRoundPlus size={18} /></button>
      </div>
      {accepted.length > 0 && !dashFold['fr-list'] && <div className="search friendSearch"><Search size={18} /><input type="search" aria-label="Cerca tra i tuoi amici" placeholder="Cerca per nome o cognome" autoCapitalize="words" value={friendSearch} onChange={e => setFriendSearch(e.target.value)} /></div>}
      {!dashFold['fr-list'] && <>
      {accepted.length || outgoing.length ? <div className="friendList">
          {accepted.filter(c => friendMatch(c.other)).map(c => {
            const p = c.other;
            const inn = circle.sharesIn.find(x => x.owner_id === p.id);
            const out = circle.sharesOut.find(x => x.grantee_id === p.id);
            const sp = spacesWith(p.id).length;
            const fresh = thoughts.received.filter(t => t.sender_id === p.id && !t.read_at).length;
            const bits = [
              inn && (inn.scope === 'all' ? 'ti condivide tutto' : 'ti condivide alcune raccolte'),
              out && 'vede le tue raccolte',
              sp > 0 && `${sp} ${sp === 1 ? 'spazio' : 'spazi'} insieme`,
            ].filter(Boolean);
            const line = bits.length ? bits.join(' · ') : 'nessuna condivisione, per ora';
            return <div key={c.id} className="friendItem"><button className={'friendRow' + (inn ? ' shares' : '')} aria-label={`${nameOf(p)}: ${line}${fresh ? `, ${fresh} novità` : ''}`} onClick={() => openFriend(p)}>
              <span className="av" aria-hidden="true">{face(p)}</span>
              <span className="frText"><strong>{nameOf(p)}</strong><small>{line[0].toUpperCase() + line.slice(1)}</small></span>
              {fresh > 0 && <span className="frNew" aria-hidden="true">{fresh}</span>}
            </button><button type="button" className="frChat" aria-label={`Scrivi a ${nameOf(p)}`} onClick={() => openChat(p)}><MessageCircle size={19} /></button></div>;
          })}
          {outgoing.filter(c => friendMatch(c.other)).map(c => <button key={c.id} className="friendRow pending" aria-label={`${nameOf(c.other)}, richiesta in attesa`} onClick={async () => { if (!window.confirm(`Annullare la richiesta a ${nameOf(c.other)}?`)) return; await run(() => api.removeConnection(c.other.id), 'Richiesta annullata'); refreshCircle(); }}><span className="av" aria-hidden="true">{face(c.other)}</span><span className="frText"><strong>{nameOf(c.other)}</strong><small>Invito in attesa · tocca per annullare</small></span></button>)}
        </div>
          : blank(UsersRound, 'Ancora nessun amico', 'Tocca «Aggiungi» qui sopra: lo cerchi per nome o gli mandi un invito.')}
      {friendSearch.trim() && ![...accepted, ...outgoing].some(c => friendMatch(c.other)) && <div className="empty compact">Nessun amico con questo nome. Per aggiungerne uno nuovo tocca «Aggiungi» qui sopra.</div>}
      </>}
      </section>
    </>;
  // «Spazi» in Circle: every shared space, to find again; invitations first. They are created in «Spazi», in the menu.
  const worldsBody = () => <>
      {!social && signInHint}
      {social && <>{worldInvites.length > 0 && <><h2>Ti hanno invitato</h2><div className="people">{worldInvites.map(w => <div key={w.id} className="person inviteCard"><span className="av inviteFace" aria-hidden="true">{face(w.owner)}<span className="inviteBadge"><MoreOfUsIcon size={12} /></span></span><span><strong>{w.name}</strong><small>{firstName(w.owner)} ti invita nel vostro spazio</small></span><button className="pill dark small" disabled={busy} onClick={async () => { await run(() => api.respondWorldInvite(w.id, true), 'Ecco il vostro spazio'); refreshWorlds(); }}>Entra</button><button className="iconbtn" aria-label="Rifiuta" disabled={busy} onClick={async () => { await run(() => api.respondWorldInvite(w.id, false)); refreshWorlds(); }}><X size={18} /></button></div>)}</div></>}
      {(() => {
        // Spaces, the way Scoperte works: a bar that follows you down (Filtri), covers in a row.
        if (!activeSpaces.length) return blank(MoreOfUsIcon, 'Nessuno spazio, per ora', 'Una raccolta da riempire insieme: un viaggio, una cena, un progetto.', <button type="button" className="pill dark" onClick={() => goTab('spaces')}>Crea uno spazio</button>);
        const lastOf = w => [spaceChats.last[w.id]?.created_at, w.updated_at, w.created_at].filter(Boolean).sort().pop() || '';
        const peopleIn = {}; activeSpaces.forEach(w => w.others.filter(m => m.status === 'active' && m.profile).forEach(m => { (peopleIn[m.profile.id] ||= { p: m.profile, n: 0 }).n += 1; }));
        const people = Object.values(peopleIn).sort((a, b) => b.n - a.n || nameOf(a.p).localeCompare(nameOf(b.p)));
        const kinds = [['kind:svago', 'Amici', MoreOfUsIcon, activeSpaces.filter(w => w.purpose !== 'lavoro').length], ['kind:lavoro', 'Lavoro', Briefcase, activeSpaces.filter(w => w.purpose === 'lavoro').length]].filter(k => k[3] > 0);
        const fk = spaceFilters.filter(f => f.startsWith('kind:')); const fw = spaceFilters.filter(f => f.startsWith('with:'));
        const q = fold(spaceSearch.trim());
        const shown = activeSpaces
          .filter(w => !fk.length || fk.includes(w.purpose === 'lavoro' ? 'kind:lavoro' : 'kind:svago'))
          .filter(w => !fw.length || w.others.some(m => m.status === 'active' && fw.includes('with:' + m.profile?.id)))
          .filter(w => !q || fold([w.name, ...w.others.map(m => nameOf(m.profile))].join(' ')).includes(q))
          .sort((a, b) => (spaceSort === 'name' ? a.name.localeCompare(b.name) : spaceSort === 'size' ? b.count - a.count : lastOf(b).localeCompare(lastOf(a))));
        const toggle = key => setSpaceFilters(v => (v.includes(key) ? v.filter(x => x !== key) : [...v, key]));
        const labelOf = key => key.startsWith('kind:') ? kinds.find(k => k[0] === key)?.[1] || '' : `Con ${firstName(peopleIn[key.slice(5)]?.p)}`;
        const nActive = spaceFilters.length + (q ? 1 : 0);
        const tile = w => { const others = w.others.filter(m => m.status === 'active'); const cover = spaceTiles(w)[0]; const nNew = spaceChats.unread[w.id] || 0;
          const work = w.purpose === 'lavoro';
          return <button key={w.id} type="button" className={'spaceCard stTile ' + (work ? 'work' : 'fun')} onClick={() => openWorld(w)}>
            <span className="stCover">{cover.img ? <img src={cover.img} alt="" /> : <span className={'stMono ' + (work ? 'gWork' : hueFor(w.name))} aria-hidden="true">{[...w.name.trim()][0]?.toUpperCase()}</span>}
              <i className="stKind" aria-label={work ? 'Lavoro' : 'Amici'}>{work ? <Briefcase size={13} /> : <MoreOfUsIcon size={13} />}</i>{nNew > 0 && <span className="stNew" aria-label={`${nNew} messaggi nuovi`}>{nNew > 9 ? '9+' : nNew}</span>}</span>
            <span className="stName">{w.name}</span>
            <span className="stMeta">{memberStack([profile, ...others.map(m => m.profile)].filter(Boolean), 3)}<span>{w.count} {w.count === 1 ? 'scoperta' : 'scoperte'}</span></span>
          </button>; };
        return <>
          {activeSpaces.length > 1 && <div className="chips quick spacesBar">
            <button type="button" className="chip filtersBtn" aria-haspopup="dialog" aria-label={nActive ? `Filtri degli spazi, ${nActive} attivi` : 'Filtri degli spazi'} onClick={() => setSpaceFiltersOpen(true)}><SlidersHorizontal size={15} /> Filtri{nActive > 0 && <span className="filterCount" aria-hidden="true">{nActive}</span>}</button>
            {spaceFilters.map(key => <button key={key} type="button" className="chip active activePill" aria-label={`Togli il filtro ${labelOf(key)}`} onClick={() => toggle(key)}>{labelOf(key)} <X size={14} /></button>)}
            {q && <button type="button" className="chip active activePill" aria-label="Togli la ricerca" onClick={() => setSpaceSearch('')}>«{spaceSearch.trim()}» <X size={14} /></button>}
          </div>}
          {shown.length ? (() => { const fun = shown.filter(w => w.purpose !== 'lavoro'), work = shown.filter(w => w.purpose === 'lavoro');
            const sec = (list, isW) => list.length > 0 && <section className={'gSec stSec ' + (isW ? 'work' : 'fun') + (dashFold['sp-' + (isW ? 'work' : 'fun')] ? ' folded' : '')} aria-label={isW ? 'Spazi di lavoro' : 'Spazi con gli amici'}>
              <header className="gsHead"><button type="button" className="gsToggle" aria-expanded={!dashFold['sp-' + (isW ? 'work' : 'fun')]} onClick={() => toggleFold('sp-' + (isW ? 'work' : 'fun'))}><span className="gsIcon" aria-hidden="true">{isW ? <Briefcase size={18} /> : <MoreOfUsIcon size={18} />}</span>
                <span className="gsText"><strong>{isW ? 'Lavoro' : 'Amici e svago'}</strong><small>{isW ? 'Progetti, scadenze, decisioni' : 'Viaggi, cene, uscite'}</small></span>
                <span className="gsCount">{list.length}</span><span className="cdMore gsChev" aria-hidden="true"><ChevronDown size={17} /></span></button></header>
              {!dashFold['sp-' + (isW ? 'work' : 'fun')] && <Rail className="stGrid spRail" bleed={12} label={isW ? "Spazi di lavoro" : "Spazi con gli amici"}>{list.map(tile)}</Rail>}</section>;
            return <div className="gSecs">{sec(fun, false)}{sec(work, true)}</div>; })()
            : <div className="spacesNone"><strong>Nessuno spazio con questi filtri</strong><button type="button" className="textlink" onClick={() => { setSpaceFilters([]); setSpaceSearch(''); }}>Togli i filtri</button></div>}
          {spaceFiltersOpen && <div className="overlay" role="presentation" onClick={() => setSpaceFiltersOpen(false)}><div className="modal sheet tall filterSheet fs2" role="dialog" aria-modal="true" aria-label="Filtri degli spazi" onClick={e => e.stopPropagation()}>
            <div className="sheetGrab" aria-hidden="true" />
            <div className="fsHead"><div><h2>Filtri</h2><p>{nActive ? `${shown.length} di ${activeSpaces.length} spazi` : `Tutti i ${activeSpaces.length} spazi`}</p></div>{nActive > 0 && <button type="button" className="fsReset" onClick={() => { setSpaceFilters([]); setSpaceSearch(''); }}>Azzera</button>}<button className="close" aria-label="Chiudi" onClick={() => setSpaceFiltersOpen(false)}><X /></button></div>
            {activeSpaces.length > 3 && <div className="search friendSearch fsSearch"><Search size={18} /><input type="search" aria-label="Cerca tra i tuoi spazi" placeholder="Cerca uno spazio o una persona" value={spaceSearch} onChange={e => setSpaceSearch(e.target.value)} /></div>}
            <section className="fsSec"><div className="fsSecHead"><h3>Ordina</h3></div>
              <div className="fsSeg" role="group" aria-label="Ordina gli spazi" style={{ '--i': ['recent', 'name', 'size'].indexOf(spaceSort) }}><span className="fsThumb" aria-hidden="true" />{[['recent', 'Recenti', Clock], ['name', 'A–Z', ArrowDownAZ], ['size', 'Più pieni', LayoutGrid]].map(([v, label, I]) => <button key={v} type="button" className={spaceSort === v ? 'on' : ''} aria-pressed={spaceSort === v} onClick={() => setSpaceSort(v)}><I size={16} aria-hidden="true" />{label}</button>)}</div></section>
            {kinds.length > 1 && <section className="fsSec"><div className="fsSecHead"><h3>Tipo</h3><small>Svago o lavoro</small></div><div className="fGrid">{kinds.map(([key, label, Ic, n]) => { const on = spaceFilters.includes(key); return <button key={key} type="button" className={'fTile' + (on ? ' on' : '')} aria-label={label} aria-pressed={on} onClick={() => toggle(key)}><span className="fIco" aria-hidden="true">{on ? <Check size={18} strokeWidth={2.4} /> : <Ic size={18} />}</span><span className="fName">{label}</span><span className="fN" aria-hidden="true">{n}</span></button>; })}</div></section>}
            {people.length > 0 && <section className="fsSec"><div className="fsSecHead"><h3>Con chi</h3><small>Gli amici nei tuoi spazi</small></div>
              <div className="fList">{people.map(({ p, n }) => { const key = 'with:' + p.id; const on = spaceFilters.includes(key); return <button key={key} type="button" className={'fRow' + (on ? ' on' : '')} aria-label={`Con ${nameOf(p)}`} aria-pressed={on} onClick={() => toggle(key)}><span className="fCov fFace" aria-hidden="true">{face(p)}</span><span className="fName">{nameOf(p)}</span><span className="fN">{n}</span><span className="fCheck" aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}</div></section>}
            <div className="fsFoot"><button type="button" className="pill primary showResults" onClick={() => setSpaceFiltersOpen(false)}>Mostra {shown.length} {shown.length === 1 ? 'spazio' : 'spazi'}</button></div>
          </div></div>}
        </>;
      })()}</>}</>;
  // «Spazi», in the menu: one page that makes a shared space: name, kind, friends, one button.
  const spaceMaker = () => { const name = worldName.trim(); const n = spaceMembers.length;
    const ideas = !social || name || n || spaceSeeds ? [] : spaceIdeas({ atlas, spaces: activeSpaces, collections: collectionRows.map(c => ({ id: c.id, name: c.name, items: items.filter(i => i.collection_id === c.id) })), birthdays: accepted.map(c => c.other).filter(p => p.birthday).map(p => ({ id: p.id, first: firstName(p), n: daysUntil(p.birthday) })) });
    const chosen = spaceMembers.map(id => accepted.find(c => c.other.id === id)?.other).filter(Boolean);
    const names = chosen.length < 3 ? chosen.map(firstName).join(' e ') : `${chosen.slice(0, 2).map(firstName).join(', ')} e ${chosen.length === 3 ? firstName(chosen[2]) : `altri ${chosen.length - 2}`}`;
    return <form className="spaceMaker" onSubmit={e => { e.preventDefault(); if (name && !busy && !making) createWorld(); }}>
      <button type="button" className="smPeople" aria-haspopup="dialog" aria-label={n ? `Chi inviti: ${chosen.map(nameOf).join(', ')}. Modifica` : 'Chi inviti?'} onClick={() => { if (!accepted.length) return setShowAddPerson(true); setSpacePickQ(''); setSpacePickOpen(true); }}>
        <span className="smRings" aria-hidden="true"><span className="smRing"><i>{face(profile)}</i></span>{chosen.slice(0, 3).map(p => <span key={p.id} className="smRing in"><i>{face(p)}</i></span>)}{n > 3 && <span className="smRing in"><i className="more">+{n - 3}</i></span>}{!n && <span className="smRing add"><i><Plus size={22} strokeWidth={1.5} /></i></span>}</span>
        <span className="cta">{n ? `Con ${names}` : 'Chi inviti?'}</span></button>
      <input className="smName" type="text" maxLength={60} enterKeyHint="done" autoComplete="off" aria-label="Nome dello spazio" placeholder={worldPurpose === 'lavoro' ? 'Nome del progetto' : 'Nome dello spazio'} value={worldName}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} onChange={e => setWorldName(e.target.value)} />
      <div className="smKind" role="radiogroup" aria-label="Per cosa">{[['svago', 'Amici', MoreOfUsIcon], ['lavoro', 'Lavoro', Briefcase]].map(([k, t, Ic]) => <button key={k} type="button" role="radio" aria-checked={worldPurpose === k} className={worldPurpose === k ? 'on' : ''} onClick={() => setWorldPurpose(k)}><Ic size={17} strokeWidth={1.7} aria-hidden="true" />{t}</button>)}</div>
      {seedLine(spaceSeeds) && <p className="smSeeds"><span>{seedLine(spaceSeeds)}</span><button type="button" aria-label="Non metterli nello spazio" onClick={() => setSpaceSeeds(null)}><X size={16} aria-hidden="true" /></button></p>}
      <button type="submit" className="pill primary smGo" disabled={!name || busy || making}>{making ? 'Creo lo spazio…' : n ? `Crea e invita ${n === 1 ? firstName(chosen[0]) || '1 amico' : `${n} amici`}` : 'Crea lo spazio'}</button>
      {!name && !n && !spaceSeeds && ideas.length > 0 && <section className="smIdeas" aria-label="Punti di partenza"><h2>Oppure parti da</h2>{ideas.map(x => { const img = x.entry ? coverOf(x.entry) : photoUrls[items.find(i => x.ids.includes(i.id) && photoUrls[i.image_path])?.image_path]; const w = x.entry?.people[0];
        const line = [x.bday && whenLabel(x.bday.n), w && placeWho(w), x.ids.length > 0 && `${x.ids.length} ${x.ids.length === 1 ? 'tua scoperta' : 'tue scoperte'}`, !w && x.people.length > 0 && `con ${listNames(x.people.map(firstName))}`].filter(Boolean).slice(0, 2).join(' · ');
        return <button key={x.key} type="button" className="plMain plCity" onClick={() => { setWorldName(x.name); setSpaceMembers(x.people.map(p => p.id)); setWorldPurpose('svago'); setSpaceSeeds(x.entry && x.people.length ? { name: x.name, with: x.people.map(p => p.id) } : x.ids.length ? { name: x.name, ids: x.ids.slice(0, 30), collection: x.collection } : null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><span className="plPic" aria-hidden="true">{img ? <img src={img} alt="" loading="lazy" /> : x.bday ? <Gift size={18} /> : x.entry ? <MapPin size={18} /> : [...x.name.trim()][0]?.toUpperCase()}</span><span className="plText"><strong>{x.name}</strong><small>{line}</small></span><ChevronRight size={18} aria-hidden="true" /></button>; })}</section>}
    </form>; };
  // What waits for you in the shared spaces, on top of their list.
  const spacesDash = () => { const out = []; let idle;
        activeSpaces.forEach(w => { const last = spaceChats.last[w.id]; const n = spaceChats.unread[w.id] || 0; if (!last || !n || last.sender_id === api.me) return; const q = isQuestion(last.body);
          const who = firstName(w.others?.find(o => o.user_id === last.sender_id)?.profile || personById(last.sender_id)) || 'Qualcuno';
          out.push({ key: 'w' + w.id, kind: q ? 'reply' : 'new', space: w, title: w.name, sub: `${who}: «${(last.body || '').slice(0, 60)}»`, act: q ? 'Rispondi' : 'Leggi', pri: q ? 4 : 3, at: last.created_at, go: () => openWorld(w, { sec: 'chat' }) }); });
      if (activeSpaces.length) { const lastAt2 = w => [spaceChats.last[w.id]?.created_at, w.updated_at, w.created_at].filter(Boolean).sort().pop() || ''; const recent = [...activeSpaces].sort((a, b) => lastAt2(b).localeCompare(lastAt2(a)))[0]; const nWork2 = activeSpaces.filter(w => w.purpose === 'lavoro').length;
                idle = { icon: <Clock size={18} strokeWidth={1.6} />, title: 'Negli spazi', line: activeSpaces.length ? `Niente in sospeso · ${activeSpaces.length} ${activeSpaces.length === 1 ? 'spazio' : 'spazi'}${nWork2 ? `, ${nWork2} di lavoro` : ''}` : 'Un viaggio, una cena, un progetto',
                  rows: [recent && { key: 'last', kind: 'plan', space: recent, title: `Riprendi «${recent.name}»`, sub: `${recent.count || 0} ${recent.count === 1 ? 'scoperta' : 'scoperte'} · attivo ${agoText(lastAt2(recent))}`, act: 'Apri', go: () => openWorld(recent) }].filter(Boolean) };
      }
      return dashBox('worlds', groupTodos(out, 30), 'Negli spazi', idle); };
  const giftsBody = () => { const { friends, occasions, groups, others, giftBits } = discoverData();
    if (!friends.length) return blank(CalendarDays, 'Le occasioni arrivano con gli amici', 'Compleanni, feste e regali giusti, al momento giusto.', <button type="button" className="pill dark" onClick={() => setShowAddPerson(true)}><UserRoundPlus size={16} /> Aggiungi un amico</button>);
    const next = occasions[0]?.n <= 30 ? occasions[0] : null; const rest = occasions.filter(o => o !== next); const bday = o => o.kind === 'bday';
    const open = o => (bday(o) ? openGift(o.people[0]) : openOccasion(o.key)); const aria = o => `${bday(o) ? `Compleanno di ${nameOf(o.people[0])}` : o.title}, ${whenLabel(o.n).toLowerCase()}`; const bits = o => (bday(o) ? giftBits(o.people[0]).join(', ') : '');
    return <div className="ocPage">
      {next && <button type="button" className="ocNext" aria-label={aria(next)} onClick={() => open(next)}>
        <span className="ocTop">{bigDate(next)}{bday(next) ? ocFace(next.people[0]) : memberStack(next.people, 3)}</span>
        <strong>{next.title}</strong><small>{[whenLabel(next.n), bits(next)].filter(Boolean).join('. ')}</small>
        <span className="cta">{bday(next) ? 'Scegli il regalo' : next.plan ? 'Organizza' : 'Scegli i regali'}</span></button>}
      {rest.length > 0 && <section className="ocBlock"><h2>{next ? 'Più avanti' : 'In calendario'}</h2>{rest.map(o => ocRow({ key: o.key, aria: aria(o), lead: dateTile(o), title: o.title, sub: [whenLabel(o.n), bits(o)].filter(Boolean).join('. '), end: bday(o) ? ocFace(o.people[0]) : null, go: () => open(o) }))}</section>}
      {!occasions.length && <p className="ocNone">Nessuna data in vista. I compleanni dei tuoi amici compaiono qui.</p>}
      {groups.length > 0 && <section className="ocBlock"><h2>Volete entrambi</h2>{groups.map(({ p, m }) => ocRow({ key: p.id, aria: `Tu e ${nameOf(p)}: ${m.length} ${m.length === 1 ? 'cosa' : 'cose'} in comune`, lead: ocFace(p), title: `Tu e ${firstName(p)}`, sub: m.slice(0, 2).map(x => x.item.title).join(', '), end: <span className="ocN">{m.length}</span>, go: () => openMatch(p) }))}</section>}
      {others.length > 0 && <section className="ocBlock"><h2>Idee regalo</h2>{others.map(p => ocRow({ key: p.id, aria: `Regali per ${nameOf(p)}`, lead: ocFace(p), title: nameOf(p), sub: giftBits(p).join(', '), go: () => openGift(p) }))}</section>}
    </div>; };
  return <div ref={appRef} className={'app' + (FLOWS.includes(screen) ? ' inFlow' : '') + (typing ? ' typing' : '') + (isRoot ? '' : ' push')}><header className={isRoot ? 'rootHead' : 'pushHead'}>{isRoot
    ? <div className="headTitle"><h1 className={'brand' + (screen === 'home' ? ' wordmark' : '')}>{screen === 'home' ? 'morethere' : title}</h1></div>
    : <><button className="backBtn" aria-label={`Indietro · ${backLabel}`} onClick={stepBack}><ChevronLeft size={26} strokeWidth={1.8} />{screen !== 'chat' && <span className="backLabel">{backLabel}</span>}</button>{screen === 'chat' && chatWith ? <button type="button" className="pushTitle pushWho" aria-label={`Apri il profilo di ${nameOf(chatWith)}`} onClick={() => openFriend(chatWith)}><span className="av" aria-hidden="true">{face(chatWith)}</span><span className="pwName">{nameOf(chatWith)}</span><ChevronRight size={15} aria-hidden="true" /></button> : <span className="pushTitle" aria-hidden="true">{title}</span>}</>}{isRoot && social && <button type="button" className={'headBell' + (notifNew ? ' on' : '')} aria-label={notifNew ? `Notifiche, ${notifNew} nuove` : 'Notifiche'} onClick={openNotifs}><Bell size={22} strokeWidth={1.7} />{notifNew > 0 && <span className="bellBadge" aria-hidden="true">{notifNew > 9 ? '9+' : notifNew}</span>}</button>}{(screen === 'chat' && chatWith || screen === 'friend' && friend) && <button type="button" className="headMore" aria-label={`Altre azioni per ${nameOf(screen === 'chat' ? chatWith : friend)}`} onClick={() => setPersonMenu(screen === 'chat' ? chatWith : friend)}><Ellipsis size={22} /></button>}{screen === 'detail' && selected && !edit && <button type="button" className="headMore" aria-label="Falla girare" onClick={() => setPassOn({ item: selected })}><Share size={21} strokeWidth={1.8} /></button>}{screen === 'advice' && accepted.length > 0 && <button type="button" className="headMore" aria-label="Nuova chat" onClick={() => openNewChat()}><SquarePen size={21} /></button>}{FLOWS.includes(screen) && <button className="headClose" aria-label="Chiudi procedura" onClick={leaveFlow}><X size={20} /></button>}</header>

    {/* Outside the pages: a photo can be added from the home and from a discovery. */}
    <input ref={fileInput} type="file" accept="image/*" hidden aria-hidden="true" onChange={onPhotoChosen} />
    {screen === 'home' && <main className="homePage">
      {legacy && <div className="panel"><strong>Hai {legacy.items.length} {legacy.items.length === 1 ? 'scoperta salvata' : 'scoperte salvate'} su questo dispositivo</strong><small>Vuoi portarle nel tuo account privato? Resteranno visibili solo a te. Dopo l'importazione verranno rimosse da questo dispositivo.</small><div className="choices"><button className="chosen" disabled={busy} onClick={importLegacy}>Importa</button><button onClick={() => setLegacy(null)}>Non ora</button></div></div>}
      <div className="omni"><Search size={19} className="omniIcon" /><input ref={omniRef} type="search" aria-label="Cerca o incolla un link" enterKeyHint={entryUrl ? 'done' : 'search'} autoCapitalize="none" value={entry} onPaste={e => { const l = linksIn(e.clipboardData?.getData('text')); if (l.length > 1) { e.preventDefault(); setEntry(l.join(' ')); } }} onChange={e => setEntry(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { if (entryUrl) add(); else e.currentTarget.blur(); } }} placeholder="Cerca o incolla un link…" />{entry && <button className="omniClear" aria-label="Cancella" onClick={() => setEntry('')}><X size={16} /></button>}<button className="square" aria-label={entryLinks.length > 1 ? `Salva ${entryLinks.length} link` : entryUrl ? 'Salva il link' : entry.trim() ? 'Salva come nota' : 'Aggiungi una foto'} disabled={busy} onClick={() => (entry.trim() ? add() : pickPhoto())}>{entry.trim() ? <Plus /> : <Camera />}</button></div>
      {entry.trim() && !entryUrl && <button className="saveNote" disabled={busy} onClick={add}><PenLine size={15} /> Salva “{entry.trim().length > 40 ? entry.trim().slice(0, 40) + '…' : entry.trim()}” come nota</button>}
      {entryUrl && <p className="hint omniHint">{entryLinks.length > 1 ? `Tocca + per salvare ${entryLinks.length} link, una scoperta ciascuno.` : 'Tocca + per salvare il link nella tua raccolta.'}</p>}
      <div className="chips quick"><button className="chip filtersBtn" aria-haspopup="dialog" onClick={() => setShowFilters(true)}><SlidersHorizontal size={15} /> Filtri{activeChips.length > 0 && <span className="filterCount" aria-label={activeChips.length === 1 ? '1 filtro attivo' : `${activeChips.length} filtri attivi`}>{activeChips.length}</span>}</button>{activeChips.map(c => <button key={c.key} className="chip active activePill" aria-label={`Togli il filtro ${c.label}`} onClick={() => toggleFilter(c.key)}>{c.label} <X size={14} /></button>)}{activeChips.length > 1 && <button className="chip clearFilters" onClick={() => setFilters([])}>Azzera</button>}{onlyCols && !picking && combinable.length > 0 && <button type="button" className="chip gatherBtn combineBtn" aria-haspopup="dialog" aria-label={`Combina «${activeChips.map(c => c.label).join(', ')}» con un'altra raccolta`} onClick={() => setCombineOpen(true)}><Plus size={16} aria-hidden="true" /> Combina</button>}{(picking || (filtered.length > 1 && !onlyCols)) && <button className={'chip gatherBtn' + (picking ? ' on' : '')} aria-label={picking ? 'Annulla la scelta' : 'Organizza: scegli le scoperte da raccogliere'} onClick={() => (picking ? stopPicking() : setPicking(true))}>{picking ? <><X size={15} /> Annulla</> : <><Layers size={15} /> Organizza</>}</button>}{!picking && !activeChips.length && <button className="chip gatherBtn newColBtn" aria-haspopup="dialog" aria-label="Nuova raccolta" onClick={() => setShowAddCollection(true)}><FolderPlus size={15} /> Nuova</button>}</div>
      {firstSteps && filter === 'Tutti' && !entry.trim() && !picking && <section className="firstSteps" aria-label="Primi passi"><div className="fsHead"><h2>Primi passi</h2><button type="button" className="close" aria-label="Nascondi i primi passi" onClick={() => keepFirst('done')}><X size={18} /></button></div>
        {firstSteps.map(s => <button key={s.key} type="button" className={'fsRow' + (s.done ? ' done' : '')} disabled={s.done} onClick={s.go}><span className="fsMark" aria-hidden="true">{s.done ? <Check size={15} strokeWidth={2.4} /> : null}</span><span className="fsText"><strong>{s.text}</strong>{s.hint && !s.done && <small>{s.hint}</small>}</span>{s.done ? <span className="sr">fatto</span> : s.count ? <span className="fsCount">{s.count}</span> : <ChevronRight size={17} aria-hidden="true" />}</button>)}</section>}
      {focusRow && !picking && <div className="focusBar"><button type="button" className="fbMain" onClick={() => setFilter(focusRow.name)} aria-label={`Stai raccogliendo per ${focusRow.name}. Apri la raccolta`}><span className={'fbCover ' + hueFor(focusRow.name)} aria-hidden="true">{[...focusRow.name.trim()][0]?.toUpperCase()}</span><span className="fbText"><small>{dueLabel(focusRow.due_on) ? `Ogni scoperta va qui · ${dueLabel(focusRow.due_on).toLowerCase()}` : 'Ogni scoperta va qui'}</small><strong>{focusRow.name}</strong></span></button><button type="button" className="fbStop" onClick={() => { setFocus(''); toast('Le nuove scoperte tornano in Idee'); }}>Fine</button></div>}
{fyCard && filter === 'Tutti' && !entry.trim() && !activeCollection && (() => {
        const cur = fyCard;
        // Flip like the page of a book: the lower half lifts on its fold and lands on top, showing the next piece of news.
        const turn = dir => { if (rdFlip || fyList.length < 2) return; const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; if (!reduce) { setRdFlip({ from: cur, dir, k: Date.now() }); setTimeout(() => setRdFlip(null), 900); } setFyN(n => n + dir); };
        const saveFy = async c => {
          if (c.item) { if (await run(() => api.saveSharedItem(c.item, focusRow?.id || collectionId('Viaggi') || collectionId('Idee')), 'Salvata nelle tue scoperte')) refreshArchive(); return; }
          const r = await run(() => api.addItem({ title: c.title, url: c.url, note: c.text ? `• ${c.text}` : '', category: 'Pagine', ...dest() }), focusRow ? `Salvata in «${focusRow.name}»` : undefined); if (r) { teach(c, true); refreshArchive(); if (!focusRow) setGather({ ids: [r.id], name: groupOf({ title: c.title, url: c.url })?.name || '', fresh: c.title }); } };
        const teach = (c, liked) => { if (c.kind !== 'news') return; const next = learn(fyTaste, c.topic, liked); setFyTaste(next); try { localStorage.setItem(acct('mt.fytaste'), JSON.stringify(next)); } catch { /* ignore */ } if (!liked && muted(next, c.topic)) toast(`Per un mese niente più notizie su ${c.topic}`); };
        const skipFy = c => { teach(c, false); const next = [...fyGone, c.url].slice(-300); setFyGone(next); try { localStorage.setItem(acct('mt.fygone'), JSON.stringify(next)); } catch { /* ignore */ } };
        // Someone who saved things like this one: already chosen when you send it.
        const mateOf = c => { if (c.kind !== 'news') return null; const id = fyWhy.get(c.url)?.friend; return id ? accepted.find(x => x.other?.id === id)?.other : null; };
        const sendFy = c => { forwardMsg({ body: `${c.title}\n${c.url}`, fresh: true }); const m = mateOf(c); if (m) setFwdTo(['p:' + m.id]); };
        // The discovery of yours behind it, with its photo: the news belongs to what you keep, not to a feed.
        const why = (c, ghost) => {
          if (c.kind === 'friend') return <span className="fyWhy"><span className="av fyAv" aria-hidden="true">{face(c.by)}</span><span>Lo ha salvato {firstName(c.by)}</span></span>;
          const thumbs = l => <span className="fyThumbs" aria-hidden="true">{l.slice(0, 3).map(i => <i key={i.id}>{photoUrls[i.image_path] ? <img src={photoUrls[i.image_path]} alt="" /> : [...i.title.trim()][0]?.toUpperCase()}</i>)}</span>;
          // Yours on the left, and what the friend adds in words: this is where the card comes from.
          if (c.kind === 'gap') return <span className="fyWhy">{thumbs(c.have.items)}<span>Hai {haveLine(c.have.items.length, c.have.group)}. Questo lo ha salvato {firstName(c.by)}</span></span>;
          if (c.kind === 'ask') return <span className="fyWhy">{thumbs(c.have.items)}<span>Hai {haveLine(c.have.items.length, c.have.group)}</span></span>;
          if (c.kind === 'pair') return <span className="fyWhy"><span className="av fyAv" aria-hidden="true">{face(c.by)}</span><span>{c.mine.length} {c.mine.length === 1 ? 'tuo' : 'tuoi'}, {c.theirs.length} di {firstName(c.by)}</span></span>;
          const w = fyWhy.get(c.url); const mate = mateOf(c); const cut = t => (t.length > 44 ? t.slice(0, 42).trimEnd() + '…' : t); const first = w?.saved[0];
          const text = !first ? `Legato a ${c.topic}` : w.story ? `Seguito di «${cut(first.title)}»` : c.rank === 2 || w.n === 1 ? `Hai salvato «${cut(first.title)}»` : `Hai salvato ${w.n === 1 ? 'una scoperta' : `${w.n} scoperte`} su ${c.topic}`;
          const inside = <><span className="fyThumbs" aria-hidden="true">{(w?.saved || []).slice(0, w?.close && (w.story || c.rank === 2) ? 1 : 3).map(i => <i key={i.id}>{photoUrls[i.image_path] ? <img src={photoUrls[i.image_path]} alt="" /> : [...i.title.trim()][0]?.toUpperCase()}</i>)}</span><span>{text}{mate && <> · interessa anche a {firstName(mate)}</>}</span></>;
          return first ? <button type="button" className="fyWhy" tabIndex={ghost ? -1 : undefined} aria-label={`${text}. Apri la tua scoperta`} onClick={() => openOrPick(first)}>{inside}</button> : <span className="fyWhy">{inside}</span>; };
        const card = (r, ghost) => {
          const mate = !!r.item; const pic = mate ? photoUrls[r.item.image_path] : r.image; const href = mate ? r.item.url : r.kind === 'news' ? r.url : ''; const by = r.by ? firstName(r.by) : '';
          const title = mate ? linkless(r.item.title) : r.kind === 'pair' ? `${r.n} posti ${atPlace(r.place)}, tra i tuoi e i suoi. Ne fate un piano?` : r.kind === 'ask' ? `Chi sa ${GROUPS[r.group]} ${atPlace(r.place)}?` : r.title;
          const eyebrow = r.kind === 'gap' ? `${r.place} · ${GROUPS[r.group]}` : r.kind === 'ask' ? r.place : r.kind === 'pair' ? `Tu ${/^e/i.test(by) ? 'ed' : 'e'} ${by}` : mate ? (r.trip.mine ? `${r.trip.mode === 'here' ? 'Sei' : 'Vai'} ${atPlace(r.trip.place)}` : whereText({ ...r.trip, starts_on: null }, firstName(r.trip.person))) : `Oggi · ${r.topic}`;
          const meta = mate ? (r.item.collection && r.item.collection !== 'Idee' ? r.item.collection : '') : r.kind === 'news' ? `${r.source}${r.at ? ` · ${agoLabel(r.at)}` : ''}` : '';
          return <section className={'rediscover fyCard rdPlain ' + hueFor(r.topic) + (pic ? ' fyPic' : '')} aria-label={ghost ? undefined : 'Per te'} aria-hidden={ghost || undefined} inert={ghost ? '' : undefined}>
          <span className="rdMedia" aria-hidden="true"><span className="rdArt"><b><Newspaper size={34} strokeWidth={1.6} /></b></span></span>
          <div className="rdBody">
            <em className="rdEyebrow">{eyebrow}</em>
            {fyList.length > 1 && <small className="fyCount">{fyList.findIndex(x => x.url === r.url) + 1} di {fyList.length}</small>}
            <div className="fyMain"><div>
              {href ? <a className="rdTitle" href={href} target="_blank" rel="noopener noreferrer" tabIndex={ghost ? -1 : undefined}>{title}</a> : <strong className="rdTitle">{title}</strong>}
              {r.text && <p className="fyText">{r.text}</p>}
              {meta && <small className="rdMeta">{meta}</small>}
            </div>{pic && <img className="fyShot" src={pic} alt="" decoding="async" />}</div>
            {why(r, ghost)}
            <div className="rdActs">
              {r.kind === 'pair' && <button type="button" className="pill small dark" onClick={() => planWith(r)}><Plus size={14} /> Crea lo spazio</button>}
              {r.kind === 'ask' && <button type="button" className="pill small dark" onClick={() => forwardMsg({ body: `Vorrei andare ${atPlace(r.place)}: mi consigli ${GROUPS[r.group]}?`, fresh: true })}><Send size={14} /> Chiedi agli amici</button>}
              {(r.kind === 'news' || (mate && r.share?.can_save)) && <button type="button" className="pill small dark" disabled={busy} onClick={() => saveFy(r)}><Plus size={14} /> Salva</button>}
              {mate ? <button type="button" className={r.share?.can_save ? 'fyIcon' : 'pill small dark'} aria-label={`Scrivi a ${firstName(r.by)}`} onClick={() => { openChat(r.by); setAnsDraft(`Su «${title}»: `); }}>{r.share?.can_save ? <MessageCircle size={18} strokeWidth={1.8} /> : <><MessageCircle size={14} /> Scrivi</>}</button>
                : r.kind === 'news' && accepted.length > 0 && <button type="button" className="fyIcon" aria-label="Manda a un amico" onClick={() => sendFy(r)}><Send size={18} strokeWidth={1.8} /></button>}
              <button type="button" className="fyIcon" aria-label="Non mi interessa" onClick={() => skipFy(r)}><ThumbsDown size={18} strokeWidth={1.8} /></button>
              {fyList.length > 1 && <button type="button" className="rdNext" aria-label="Avanti: la prossima scheda" onClick={() => turn(1)}><ChevronRight size={18} /></button>}
            </div>
          </div>
        </section>; };
        const f = rdFlip;
        // A page of a book: forward, the current one turns on its left edge and uncovers the next;
        // back, the previous one comes back from the left and lands on top.
        return <div className={'rdBook' + (f ? ' flipping ' + (f.dir > 0 ? 'fwd' : 'bwd') : '')}
          onTouchStart={e => { rdTouch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={e => { const t = rdTouch.current; rdTouch.current = null; if (!t) return; const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) turn(dx < 0 ? 1 : -1); }}>
          {card(cur)}
          {f && <i key={`c${f.k}`} className="rdCast" aria-hidden="true" />}
          {f && <div key={f.k} className="rdTurn" aria-hidden="true">
            {f.dir < 0 && <div className="rdUnder">{card(f.from, true)}</div>}
            <div className="rdPage">
              <div className="rdFace rdFront">{card(f.dir > 0 ? f.from : cur, true)}<i className="rdGloss" /></div>
              <div className="rdFace rdBack"><i className="rdPaper" /></div>
            </div>
          </div>}
        </div>; })()}{gatherHint && filter === 'Tutti' && !picking && !entry.trim() && <section className="gatherHint" aria-label="Suggerimento"><div className="ghTiles" aria-hidden="true">{gatherHint.items.slice(0, 3).map(i => <span key={i.id} className={'ghTile ' + hueFor(i.title)}>{photoUrls[i.image_path] ? <img src={photoUrls[i.image_path]} alt="" /> : (i.title[0] || '?').toUpperCase()}</span>)}</div><div className="ghText"><strong>Hai salvato {gatherHint.phrase}</strong><small>{collections.some(c => c.toLowerCase() === gatherHint.name.toLowerCase()) ? `Spostali nella raccolta «${gatherHint.name}».` : `Organizzali in una raccolta «${gatherHint.name}».`}</small></div><div className="ghActions"><button className="pill dark" disabled={busy} onClick={() => gatherInto(gatherHint.name, gatherHint.items.map(i => i.id))}>Organizza</button><button className="ghLater" aria-label="Non ora" onClick={() => dismissGather(gatherHint.name)}><X size={16} /></button></div></section>}<div className={'sectionRow' + (!picking && !activeChips.length ? ' plain' : '')}><div className="sectionTop"><div className="sectionLabel">{picking ? 'Scegli le scoperte' : activeChips.length === 1 ? activeChips[0].label : activeChips.length > 1 ? activeChips.map(c => c.label).join(onlyCols ? ' → ' : ' · ') : 'La tua raccolta'}{!picking && activeChips.length > 0 && <small className="filterNote">{activeChips.length > 1 ? (onlyCols ? `${activeChips.length} raccolte in sequenza` : `${activeChips.length} filtri`) : filter.startsWith('tema:') ? 'Tema' : filter.startsWith('fonte:') ? 'Fonte' : 'Raccolta'} · {filtered.length} {filtered.length === 1 ? 'scoperta' : 'scoperte'}</small>}</div>{activeCollection && !picking && <button type="button" className="colMenuBtn" aria-haspopup="dialog" aria-label={`Gestisci la raccolta ${activeCollection.name}`} onClick={() => setColMenu(true)}><Ellipsis size={20} /></button>}</div>
        </div>{!loaded && <div className="cards" aria-busy="true" aria-label="Caricamento">{[0, 1, 2, 3].map(k => <div key={k} className="skelCard"><div className="preview" /><div className="itembody"><i /><i /><i /></div></div>)}</div>}{loaded && <DndContext sensors={dragSensors} collisionDetection={closestCenter} onDragStart={() => { dragging.current = true; clearTimeout(pressTimer.current); }} onDragCancel={() => { dragging.current = false; }} onDragEnd={onDragEnd}>{shelves.map(sh => <section key={sh.key} className={'shelf' + (sh.id && sh.id === focusCol ? ' focus' : '') + (freshCol === sh.name ? ' fresh' : '') + (!sh.items.length ? ' bare' : '')}><div className="shelfHead">{sh.link ? <button className="shelfTitle" onClick={() => setFilter(sh.link)} aria-label={`${sh.name}, ${sh.items.length} ${sh.items.length === 1 ? 'scoperta' : 'scoperte'}${dueLabel(sh.due) ? ', ' + dueLabel(sh.due).toLowerCase() : ''}`}><h3>{sh.name}</h3><span className="count">{sh.items.length}</span>{dueLabel(sh.due) && <span className="shelfDue">{dueLabel(sh.due)}</span>}{sh.items.length > 0 && <span className="shelfMore">Vedi tutto <ChevronRight size={15} /></span>}</button> : <div className="shelfTitle"><h3>{sh.name}</h3><span className="count">{sh.items.length}</span></div>}</div>{!sh.items.length ? startTiles(sh.name) : groupBy === 'collection' && order === 'mine' && !picking ? <SortableContext items={sh.items.map(i => i.id)} strategy={horizontalListSortingStrategy}><Rail className="shelfRow cards" label={sh.name}>{sh.items.map(i => <Sortable key={i.id} id={i.id}>{d => renderCard(i, d)}</Sortable>)}</Rail></SortableContext> : <Rail className="shelfRow cards" label={sh.name}>{sh.items.map(i => renderCard(i))}</Rail>}</section>)}</DndContext>}{!picking && sorted.length > 1 && <p className="hint dragHint">{groupBy === 'collection' && order === 'mine' ? 'Tieni premuta una scoperta per sceglierla e raccoglierla con altre; trascinala per cambiarne l\'ordine.' : 'Tieni premuta una scoperta per sceglierla e raccoglierla con altre.'}</p>}{loaded && !filtered.length && activeCollection && !search && filters.length === 1 && startTiles(activeCollection.name)}{loaded && !filtered.length && items.length + (search ? 1 : 0) > 0 && !(activeCollection && !search && filters.length === 1) && !(search && collectionHits(collections, search).length) && <div className="empty">{search ? <>Nessuna scoperta per “{search}”.<br />Puoi salvarla come nota qui sopra.</> : items.length ? 'Nessuna scoperta con questo filtro.' : null}</div>}{loaded && !items.length && !search && !firstSteps && blank(Bookmark, 'Salva la tua prima scoperta', 'Incolla un link qui sopra, scrivi una nota o scatta una foto: ogni scoperta trova il suo posto.')}</main>}

    {screen === 'notifications' && <main className="notifPage">
      {(() => { const todo = notifs.filter(n => n.todo); const soon = notifs.filter(n => n.soon).sort((x, y) => x.n - y.n); const done = notifs.filter(n => !n.todo && !n.soon);
        const day = d => { const t = new Date(d); const now = new Date(); const diff = Math.floor((new Date(now.toDateString()) - new Date(t.toDateString())) / 864e5); return diff <= 0 ? 'Oggi' : diff === 1 ? 'Ieri' : diff < 7 ? 'Questa settimana' : 'Prima'; };
        const row = (n, k) => <article key={n.key} className={'nRow' + (n.todo ? ' todo' : '') + (!n.todo && !n.soon && Date.parse(n.at) > notifSeen ? ' fresh' : '')} style={{ '--k': k }}>
          <button type="button" className="nMain" disabled={!n.open} onClick={() => n.open?.()}>
            <span className="nFace" aria-hidden="true">{n.who ? <span className="av">{face(n.who)}</span> : <span className="nEmoji">{noteIcon(n.icon, 21)}</span>}{n.who && <i className="nIcon">{noteIcon(n.icon, 12)}</i>}</span>
            <span className="nText"><span className="nLine">{n.text}</span>{n.sub && <small className="nSub">{n.sub}</small>}{!n.soon && <small className="nWhen">{fmtAgo(n.at)}</small>}</span>
          </button>
          {n.acts && <span className="nActs">{n.acts.map(([label, fn, primary]) => <button key={label} type="button" className={'pill small ' + (primary ? 'dark' : 'outline')} disabled={busy} onClick={fn}>{label}</button>)}</span>}
        </article>;
        const groups = []; done.forEach(n => { const g = day(n.at); const last = groups[groups.length - 1]; if (last && last.g === g) last.list.push(n); else groups.push({ g, list: [n] }); });
        const hint = pushHint && (push === 'off' || push === 'home') && <div className="pushHint"><span>Saperlo subito, anche con l’app chiusa</span><button type="button" className="txtAct" disabled={busy} onClick={pushOn}>Attiva</button><button type="button" className="close" aria-label="Non ora" onClick={() => { setPushHint(false); try { localStorage.setItem('mt_push_hint', 'no'); } catch { /* private mode */ } }}><X size={17} /></button></div>;
        if (!notifs.length) return <>{hint}{blank(Bell, 'Nessuna notifica', 'Qui arrivano richieste, messaggi, consigli, reazioni, inviti e le occasioni in arrivo.')}</>;
        return <>{hint}
          {todo.length > 0 && <section className="nSec"><div className="nHead"><h2>Da fare</h2><span className="nCount">{todo.length}</span></div><div className="nList">{todo.map(row)}</div></section>}
          {soon.length > 0 && <section className="nSec"><div className="nHead"><h2>In arrivo</h2></div><div className="nList">{soon.map(row)}</div></section>}
          {groups.map(g => <section key={g.g} className="nSec"><div className="nHead"><h2>{g.g}</h2></div><div className="nList">{g.list.map(row)}</div></section>)}
        </>; })()}
    </main>}
    {screen === 'circle' && <main className="circlePage">
      {!social && signInHint}
      {/* 3. Friends, shared spaces, occasions: all on this page, one tap to switch */}
      {social && (() => {
        const freshFriends = accepted.filter(c => thoughts.received.some(t => t.sender_id === c.other.id && !t.read_at)).length;
        const occ = accepted.length ? discoverData().occasions : [];
        const soon = occ.filter(o => o.n <= 7).length;
        const parts = [
          ['friends', 'Amici', `I tuoi amici: ${accepted.length}${outgoing.length ? `, ${outgoing.length} in attesa` : ''}`, accepted.length, freshFriends, 'hueTerra'],
          ['worlds', 'Spazi', `I tuoi spazi: ${activeSpaces.length}`, activeSpaces.length, worldInvites.length, 'hueSage'],
          ['gifts', 'Occasioni', `Occasioni e regali: ${occ.length} in arrivo`, occ.length, soon, 'hueOchre'],
        ];
        const hueNow = parts.find(x => x[0] === circleTab)?.[5] || 'hueTerra';
        const pick = id => { setCircleTab(id); try { localStorage.setItem('mt-circle-tab', id); } catch { /* private mode */ } };
        return <>
          <nav className={'circleSeg ' + hueNow} role="tablist" aria-label="Il tuo Circle" style={{ '--i': parts.findIndex(x => x[0] === circleTab) }}>
            <span className="csThumb" aria-hidden="true" />
            {parts.map(([id, label, aria, n, badge, hue]) => <button key={id} type="button" role="tab" aria-selected={circleTab === id} aria-label={aria} className={(circleTab === id ? 'on ' : '') + hue} onClick={() => pick(id)}><span className="csLabel">{label}</span>{n > 0 && <span className="csN">{n}</span>}{badge > 0 && <i className="csDot" aria-hidden="true" />}</button>)}
          </nav>
          <div key={circleTab} className={'circlePane ' + hueNow + (circleTab === 'gifts' ? ' giftsPage' : '')} role="tabpanel">
            {circleTab === 'worlds' ? activeSpaces.length > 0 && spacesDash() : circleTab === 'gifts' ? null : (() => { const yr = new Date().getFullYear(); const out = [];
              const openO = o => (o.kind === 'bday' ? openGift(o.people[0]) : openOccasion(o.key));
              if (circleTab === 'friends') {
                incoming.forEach(c => out.push({ key: 'req' + c.id, kind: 'req', p: c.other, title: `${firstName(c.other)} vuole aggiungerti`, sub: 'Al tuo Circle', act: 'Accetta', pri: 6, at: c.created_at, go: () => respond(c.id, true) }));
                accepted.forEach(c => { const p = c.other; const ts = thoughts.received.filter(t => !t.ask_id && !t.read_at && t.sender_id === p.id); if (!ts.length) return; const t = ts[ts.length - 1];
                  out.push({ key: 'disc' + p.id, kind: 'disc', p, title: ts.length > 1 ? `${firstName(p)} ti ha mandato ${ts.length} scoperte` : `${firstName(p)} ti ha mandato una scoperta`, sub: `«${t.item?.title || t.item_title || 'una scoperta'}»`, act: 'Vedi', pri: 5, at: t.created_at, go: () => openChat(p) }); });
                occ.filter(o => o.kind === 'bday' && o.n <= 7).forEach(o => out.push({ key: `bday-${o.people[0].id}-${yr}`, kind: 'bday', p: o.people[0], title: `Compleanno di ${firstName(o.people[0])}`, sub: o.n === 0 ? 'È oggi: fai gli auguri' : `${whenLabel(o.n)}: pensa al regalo`, act: 'Regalo', pri: 4 + (7 - o.n) / 10, at: '', go: () => openO(o) }));
              }
              let idle;
              if (circleTab === 'friends' && accepted.length) { const lastWith = accepted.map(c => c.other).map(p => { const tl = chatTimeline(p.id); return { p, at: tl[tl.length - 1]?.at || '' }; }).filter(x => x.at).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
                idle = { icon: <UsersRound size={17} />, title: 'Dai tuoi amici', line: accepted.length ? `Niente in sospeso · ${accepted.length} ${accepted.length === 1 ? 'amico' : 'amici'}${outgoing.length ? `, ${outgoing.length} in attesa` : ''}` : 'Il tuo Circle comincia da qui',
                  rows: [lastWith && { key: 'last', kind: 'new', p: lastWith.p, title: `Riprendi con ${firstName(lastWith.p)}`, sub: `Ultimo messaggio: ${agoText(lastWith.at)}`, act: 'Scrivi', go: () => openChat(lastWith.p) },
                    social && { key: 'inv', kind: 'req', emoji: <UserRoundPlus size={18} />, title: accepted.length ? 'Porta qualcun altro' : 'Invita il primo amico', sub: 'Mandi un link, si entra con un tocco', act: 'Invita', go: copyInvite }].filter(Boolean) };
              }
              return dashBox(circleTab, groupTodos(out, 30), 'Dai tuoi amici', idle); })()}
            {circleTab === 'friends' ? friendsBody() : circleTab === 'worlds' ? worldsBody() : giftsBody()}
          </div>
        </>;
      })()}
      </main>}
    {screen === 'friend' && friend && <main><div className="personHero centered heroBand">{photoUrls[friend.avatar_path] && <span className="heroBg" aria-hidden="true" style={{ backgroundImage: `url(${photoUrls[friend.avatar_path]})` }} />}{enlargeable(friend) ? <button className="faceBtn" aria-label={`Ingrandisci la foto di ${nameOf(friend)}`} onClick={() => enlarge(friend)}><span className="av big" aria-hidden="true">{face(friend)}</span></button> : <span className="av big" aria-hidden="true">{face(friend)}</span>}<h1>{nameOf(friend)}</h1><p className="muted">@{friend.handle}</p>{friend.subtitle && <p className="personSub">{friend.subtitle}</p>}
        {(() => { const inn = circle.sharesIn.find(x => x.owner_id === friend.id); const out = circle.sharesOut.find(x => x.grantee_id === friend.id); const sp = spacesWith(friend.id).length; const tags = [inn && (inn.scope === 'all' ? 'Ti condivide tutto' : 'Ti condivide alcune raccolte'), out && (out.scope === 'all' ? 'Vede tutto di te' : `Vede ${out.collection_ids.length} ${out.collection_ids.length === 1 ? 'tua raccolta' : 'tue raccolte'}`), sp > 0 && `${sp} ${sp === 1 ? 'spazio' : 'spazi'} insieme`].filter(Boolean); return tags.length > 0 && <div className="relTags">{tags.map(t => <span key={t} className="relTag">{t}</span>)}</div>; })()}</div>
        {(() => { const n = chatUnread(friend.id); const mine = circle.sharesOut.find(x => x.grantee_id === friend.id);
          // Four things you do with a friend, side by side like on a phone's contact card.
          const acts = [
            ['chat', 'Scrivi', `Chat con ${firstName(friend)}${n ? `, ${n} novità` : ''}`, <MessageCircle size={21} />, () => openChat(friend), n],
            ['insight', 'Interessi', `Gli interessi di ${firstName(friend)}`, <Sparkles size={21} />, () => openInsight(friend), 0],
            ['share', mine ? 'Cosa vede' : 'Condividi', `More of me: ${mine ? 'cambia cosa vede' : 'condividi le tue raccolte con'} ${nameOf(friend)}`, <MoreOfMeIcon />, () => startMoreOfMe(friend.id), 0],
            ['space', 'Spazio', `More of us: crea un nuovo spazio condiviso con ${nameOf(friend)}`, <NewSpaceIcon size={21} />, () => startMoreOfUs([friend.id]), 0],
          ];
          return <div className="contactActs">{acts.map(([id, label, aria, icon, fn, badge]) => <button key={id} type="button" className={'contactAct ' + id} aria-label={aria} onClick={fn}><span className="caIcon" aria-hidden="true">{icon}{badge > 0 && <i className="caBadge">{badge > 9 ? '9+' : badge}</i>}</span><span className="caLabel">{label}</span></button>)}</div>; })()}
      <section className="block sharesFirst"><h2>Cosa condivide con te</h2>
      {!friendData ? <div className="empty compact">Caricamento…</div> : !friendShare ? <p className="quietEmpty">{nameOf(friend)} non condivide ancora nulla con te. Quando lo farà, le sue raccolte compariranno qui.</p> : <>
        <div className="sharedCols">{friendGroups.map(c => { const cover = photoUrls[c.items.find(i => i.image_path && photoUrls[i.image_path])?.image_path]; return <article className="sharedCol" key={c.id}><header className="scHead"><span className={'scCover ' + (cover ? '' : hueFor(c.name))} aria-hidden="true">{cover ? <Photo url={cover} /> : [...c.name.trim()][0]?.toUpperCase()}</span><span className="scName"><small>Raccolta</small><strong>{c.name}</strong></span><span className="scN">{c.items.length} {c.items.length === 1 ? 'scoperta' : 'scoperte'}</span></header><div className="scItems">{c.items.map(i => <div key={i.id} className="scItem"><span className={'scThumb ' + (photoUrls[i.image_path] ? '' : hueFor(i.url ? hostOf(i.url) : i.title))} aria-hidden="true">{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} alt="" /> : (i.url ? <Link2 size={15} /> : <PenLine size={15} />)}</span>{safeUrl(i.url) ? <a className="scTitle" href={i.url} target="_blank" rel="noopener noreferrer">{i.title}<small>{hostOf(i.url)}</small></a> : <span className="scTitle">{i.title}<small>Nota</small></span>}{friendShare.can_save && <button className="scSave" aria-label={`Salva ${i.title}`} disabled={busy} onClick={async () => { const r = await run(() => api.saveSharedItem(i, collectionId('Idee')), 'Salvato nel tuo archivio'); if (r) refreshArchive(); }}><Plus size={14} /> Salva</button>}</div>)}</div></article>; })}</div>
        {!friendGroups.length && <div className="empty compact">Nessun elemento condiviso per ora.</div>}
        <div className="shareFoot">{friendShare.allow_ai_export && <button className="pill outline small aiBtn" disabled={busy} onClick={async () => exportShared(await run(() => api.aiExportShared(friend.id)), 'MORETHERE — SHARED CONTEXT', nameOf(friend))}><MessageSquareShare size={16} /> Trasferisci a AI</button>}
        <p className="shareNote"><ShieldCheck size={13} className="inline" /> {friendShare.can_save ? 'Puoi salvarne una copia' : 'Solo da guardare'}{friendShare.allow_ai_export ? ' · anche con l\'AI' : ''}</p></div></>}</section>
      {(() => { const mine = circle.sharesOut.find(x => x.grantee_id === friend.id); const sp = spacesWith(friend.id); return <>
        {dashBox('fr-' + friend.id, groupTodos(chatTodosOf(friend), 30), `Da fare con ${firstName(friend)}`, { icon: <MessageCircle size={17} />, title: `Da fare con ${firstName(friend)}`, rows: [{ key: 'w', kind: 'new', p: friend, title: 'Niente in sospeso nelle vostre chat', act: 'Scrivi', go: () => openChat(friend) }] })}
        {matchBoth(friend, { title: 'Avete in comune', max: 6 })}
        {(() => {
          const got = thoughts.received.filter(t => t.sender_id === friend.id && !t.ask_id);
          const sent = thoughts.sent.filter(n => n.recipient_id === friend.id);
          if (!got.length && !sent.length) return null;
          const unread = got.filter(t => !t.read_at).length;
          const tiles = [...got, ...sent].map(t => photoUrls[t.item?.image_path || t.item_image_path]).filter(Boolean);
          return <section className="block"><button className="friendsEntry door hueTerra" aria-label={`Scoperte che vi siete mandati: ${got.length + sent.length}`} onClick={() => { setMemTab(got.length ? 'got' : 'sent'); setScreen('memories'); }}>
            <span className="doorArt" aria-hidden="true">{tiles.length ? fan([...new Set(tiles)].slice(0, 3).map(u => ({ key: u, img: u }))) : <Send size={24} strokeWidth={1.4} />}</span>
            <span className="frText"><strong>Scoperte scambiate</strong><small>{[got.length && `${got.length} da ${firstName(friend)}`, sent.length && `${sent.length} da te`].filter(Boolean).join(' · ')}</small></span>
            {unread > 0 && <span className="frNew countNew" aria-hidden="true">{unread}</span>}
            <ChevronRight size={18} className="frGo" aria-hidden="true" />
          </button></section>;
        })()}
        {sp.length > 0 && <section className="block"><div className="blockHead"><h2>I vostri spazi</h2><span className="count">{sp.length}</span></div><div className="stack">{sp.map(spaceRow)}</div></section>}</>; })()}
      <button type="button" className="safetyLink" onClick={() => setPersonMenu(friend)}><ShieldCheck size={14} aria-hidden="true" /> Segnala, blocca o rimuovi {firstName(friend)}</button></main>}

    {screen === 'memories' && friend && (() => {
      const got = thoughts.received.filter(t => t.sender_id === friend.id && !t.ask_id);
      const sent = thoughts.sent.filter(n => n.recipient_id === friend.id);
      return <main>
        <div className="viewToggle tabs memSeg" role="tablist"><button role="tab" aria-selected={memTab === 'got'} className={memTab === 'got' ? 'on' : ''} onClick={() => setMemTab('got')}>Da {firstName(friend)} · {got.length}</button><button role="tab" aria-selected={memTab === 'sent'} className={memTab === 'sent' ? 'on' : ''} onClick={() => setMemTab('sent')}>Da te · {sent.length}</button></div>
        {memTab === 'got' ? (got.length ? <div className="memList">{got.map(t => receivedCard(t, { compact: true }))}</div> : blank(Send, 'Ancora nessun ricordo', `Quando ${firstName(friend)} ti apre una scoperta, la trovi qui.`))
          : sent.length ? <div className="memList">{sent.map(n => { const img = photoUrls[n.item?.image_path || n.item_image_path]; return <div className="memSent" key={n.id}><span className="memThumb">{img ? <img src={img} alt="" /> : <Send size={18} />}</span><span className="memText"><strong>{n.item?.title || n.item_title}</strong>{n.message && <span className="memMsg">“{n.message}”</span>}<small>{n.read_at ? 'Visto' : 'Non ancora visto'} · {fmtDate(n.created_at)} · {n.allow_save ? 'può salvarlo' : 'solo guardare'}{n.allow_ai_export ? ' · AI' : ''}</small></span><button className="textlink danger memOff" onClick={async () => { if (!window.confirm(`Togliere a ${nameOf(n.recipient)} l'accesso a questo ricordo?`)) return; await run(() => api.deleteThought(n.id), 'Accesso tolto'); refreshThoughts(); }}>Togli</button></div>; })}</div>
          : blank(Send, `Non hai ancora mandato nulla a ${firstName(friend)}`, 'Apri una tua scoperta e tocca «More for you» per mandarla.')}
      </main>;
    })()}
    {(screen === 'spaces' || screen === 'worlds') && <main className="makerPage">{social ? spaceMaker() : signInHint}</main>}

    {screen === 'world' && selected && <main className="spacePage">
      {!worldData ? <div className="empty compact">Caricamento…</div> : (() => {
        const active = worldData.members.filter(m => m.status === 'active');
        const others = active.filter(m => m.user_id !== api.me);
        const invited = worldData.members.filter(m => m.status === 'invited');
        const custom = worldData.world.cover_path && photoUrls[worldData.world.cover_path] ? [worldData.world.cover_path] : null;
        const heroPaths = custom || worldData.items.map(i => i.image_path).filter(x => photoUrls[x]).slice(0, 4);
        // The city this space is about: in its name, or where most of its discoveries are.
        const spaceCity = placeOf({ title: worldData.world.name }, knownPlaces) || (() => { const m = {}; worldData.items.forEach(i => { const c = placeOf(i, knownPlaces); if (c) m[c] = (m[c] || 0) + 1; }); const [c, k] = Object.entries(m).sort((x, y) => y[1] - x[1])[0] || []; return k >= 2 && k >= worldData.items.length / 2 ? c : ''; })();
        const eligible = accepted.filter(c => !memberIds.has(c.other.id));
        const q = spaceSearch.trim().toLowerCase();
        const pickable = items.filter(i => !q || [i.title, i.note, i.url].join(' ').toLowerCase().includes(q));
        return <>
          <div className={'spaceHero' + (heroPaths.length ? ' withPhotos' : '')}>
            {heroPaths.length > 0 && cover(heroPaths, 'heroMosaic')}
            {myMembership?.status === 'active' && <div className="coverTools">{spaceCity && <button type="button" className="coverBtn iconOnly" aria-label={`Vedi ${spaceCity} sulla mappa`} onClick={() => openCity(spaceCity)}><MapIcon size={17} /></button>}{isWorldOwner && <button type="button" className="coverBtn iconOnly" aria-label="Condividi con un link" onClick={() => setSpaceLinkOpen(true)}><Link2 size={17} /></button>}<button className="coverBtn" disabled={busy} aria-label={worldData.world.cover_path ? 'Cambia copertina' : 'Aggiungi una copertina'} onClick={() => coverInput.current?.click()}><Camera size={17} /></button>{worldData.world.cover_path && <button className="coverBtn iconOnly" disabled={busy} aria-label="Togli la copertina" onClick={async () => { if (!window.confirm('Togliere la copertina? Tornerà il mosaico con le foto dello spazio.')) return; const ok = await run(() => api.removeWorldCover(selected.id, worldData.world.cover_path), 'Copertina tolta'); if (ok !== undefined) { reloadWorld(selected.id); refreshWorlds(); } }}><X size={16} /></button>}<input ref={coverInput} type="file" accept="image/*" hidden aria-hidden="true" data-testid="cover-input" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; const ok = await run(() => api.setWorldCover(selected.id, file, worldData.world.cover_path), 'Copertina aggiornata'); if (ok !== undefined) { reloadWorld(selected.id); refreshWorlds(); } }} /></div>}
            <div className="spaceHeroText"><span className="heroEyebrow">Spazio condiviso</span>
              {worldData.world.purpose === 'lavoro' && <span className="heroKind"><Briefcase size={13} aria-hidden="true" /> Lavoro</span>}<div className="heroTitle"><h1>{worldData.world.name}</h1>{isWorldOwner && <button className="iconbtn onDark" aria-label="Rinomina lo spazio" onClick={() => setRenameSpace(worldData.world.name)}><Pencil size={16} /></button>}</div>
              <div className="heroMembers" role="button" tabIndex={0} aria-label={`Persone dello spazio: ${active.length}${invited.length ? `, ${invited.length} in attesa` : ''}`} onClick={() => setSpaceTab('people')} onKeyDown={e => { if (e.key === 'Enter') setSpaceTab('people'); }}>{memberStack(active.map(m => m.profile).filter(Boolean), 5)}<span>{others.length ? 'Tu e ' + others.map(m => nameOf(m.profile)).join(', ') : 'Solo tu, per ora'}{invited.length ? ` · ${invited.length} ${invited.length === 1 ? 'invito' : 'inviti'} in attesa` : ''}</span></div></div>
          </div>
          <nav className={'spaceSeg' + (worldData.world.purpose === 'lavoro' ? ' four' : '')} role="tablist" aria-label="Sezioni dello spazio" style={{ '--i': (worldData.world.purpose === 'lavoro' ? ['items', 'chat', 'tasks', 'plan'] : ['items', 'chat', 'plan']).indexOf(spaceSec), '--n': worldData.world.purpose === 'lavoro' ? 4 : 3 }}>
            <span className="ssThumb" aria-hidden="true" />
            {[['items', 'Scoperte', LayoutGrid, worldData.items.length], ['chat', 'Chat', MessageCircle, spaceChats.unread[selected.id] || 0], ...(worldData.world.purpose === 'lavoro' ? [['tasks', 'Tempi', GanttChart, 0]] : []), ['plan', 'Piano', CalendarCheck, 0]].map(([k, label, Ic, n]) => <button key={k} type="button" role="tab" aria-selected={spaceSec === k} aria-label={k === 'chat' && n ? `Chat del gruppo, ${n} da leggere` : k === 'chat' ? 'Chat del gruppo' : k === 'plan' ? 'Piano' : k === 'tasks' ? 'Tempi: cronoprogramma' : `Scoperte: ${n}`} onClick={() => setSpaceSec(k)}><Ic size={16} aria-hidden="true" /> {label}{k === 'chat' && n > 0 && <span className="ssBadge" aria-hidden="true">{n > 9 ? '9+' : n}</span>}</button>)}
          </nav>

          {spaceSec === 'items' && (worldData.items.length ? (() => {
            // Filter by category or by who added it; order by recency or by the date of the memory.
            const cats = [...new Set(worldData.items.map(i => i.category))];
            const adders = [...new Map(worldData.items.map(i => [i.added_by, i.adder])).entries()];
            const kindOf = i => (i.image_path ? 'photo' : i.url ? 'link' : 'note');
            const kinds = [['photo', 'Foto'], ['link', 'Link'], ['note', 'Note']].map(([k, label]) => [k, label, worldData.items.filter(i => kindOf(i) === k).length]).filter(([, , n]) => n > 0);
            const matches = (i, f) => f === 'all' || (f.startsWith('cat:') ? i.category === f.slice(4) : f.startsWith('kind:') ? kindOf(i) === f.slice(5) : i.added_by === f.slice(3));
            const shown = worldData.items.filter(i => matches(i, spaceFilter));
            const when = i => i.memory_date || String(i.created_at).slice(0, 10);
            const ordered = spaceView === 'date' ? [...shown].sort((x, y) => when(y).localeCompare(when(x)) || String(y.created_at).localeCompare(String(x.created_at))) : shown;
            const groups = [];
            if (spaceView === 'date') for (const i of ordered) { const key = when(i).slice(0, 7); if (groups[groups.length - 1]?.key !== key) { const [y, m] = key.split('-').map(Number); const label = new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }); groups.push({ key, label: label.charAt(0).toUpperCase() + label.slice(1), items: [] }); } groups[groups.length - 1].items.push(i); }
            const spaceCard = i => (<article className="item disc" key={i.id}><button className={'preview' + (photoUrls[i.image_path] || fileUrls[i.file_path] ? ' hasphoto' : '') + (!photoUrls[i.image_path] && !i.file_kind && i.url ? ' linkTile' + tintOf(hostOf(i.url)) : '')} aria-label={`Apri ${i.title}`} onClick={() => setSpaceItem(i)}>{i.file_kind === 'png' && fileUrls[i.file_path] ? <Photo url={fileUrls[i.file_path]} /> : i.file_kind ? <span className={'fileTile ' + i.file_kind}><FileText size={26} /><b>{i.file_kind.toUpperCase()}</b></span> : photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : i.url ? <span className="phLink"><b className="phLetter">{(hostOf(i.url).replace(/^www\./, '')[0] || '?').toUpperCase()}</b><small>{hostOf(i.url).replace(/^www\./, '')}</small></span> : <span className="phNote">{ownWords(i.note || '').trim() || i.title}</span>}</button><div className="itembody"><div className="eyebrow">{i.file_kind ? <>File · {i.file_kind.toUpperCase()} · {fmtSize(i.file_size)}</> : i.category}{i.memory_date ? <>, {fmtMemory(i.memory_date, true)}</> : null}</div><button className="itemtitle" onClick={() => setSpaceItem(i)}><span className="clamp2">{softBreak(i.title)}</span></button><small className="byline">{i.added_by === api.me ? 'Aggiunto da te' : 'Aggiunto da ' + nameOf(i.adder)}</small></div></article>);
            return <>
              {(() => { const label = spaceFilter === 'all' ? '' : spaceFilter.startsWith('kind:') ? (kinds.find(([k]) => 'kind:' + k === spaceFilter)?.[1] || '') : spaceFilter.startsWith('cat:') ? spaceFilter.slice(4) : (spaceFilter.slice(3) === api.me ? 'Da te' : 'Da ' + nameOf(adders.find(([id]) => id === spaceFilter.slice(3))?.[1]));
                const opt = (key, text, n) => <button key={key} className={'chip ' + (spaceFilter === key ? 'active' : '')} aria-pressed={spaceFilter === key} onClick={() => { setSpaceFilter(key); setShowSpaceFilters(false); }}>{spaceFilter === key && <Check size={14} aria-hidden="true" />}{text}{n ? <span className="chipN" aria-hidden="true">{n}</span> : null}</button>;
                const fgroups = [['Tipo', kinds.map(([k, text, n]) => opt('kind:' + k, text, n))], ['Aggiunte da', adders.length > 1 ? adders.map(([id, pr]) => opt('by:' + id, id === api.me ? 'Da te' : 'Da ' + nameOf(pr))) : []], ['Temi', cats.length > 1 ? cats.filter(c => !['Foto', 'Pagine', 'Appunti'].includes(c)).map(c => opt('cat:' + c, c)) : []]].filter(([, l]) => l.length);
                return <>
                <div className="spaceBar"><div className="sectionLabel">{label || (spaceView === 'date' ? 'Per data' : `${shown.length} ${shown.length === 1 ? 'scoperta' : 'scoperte'}`)}<small className="filterNote">{shown.length} {shown.length === 1 ? 'scoperta' : 'scoperte'}{label ? '' : spaceView === 'date' ? ' · dalla più vicina' : ' · le ultime aggiunte'}</small></div><div className="spaceBarTools"><button className="chip iconChip" aria-label="Trasferisci a AI" disabled={busy} onClick={async () => exportShared(await run(() => api.aiExportWorld(selected.id)), 'MORETHERE — SHARED SPACE CONTEXT', worldData.world.name)}><MessageSquareShare size={15} /></button>{label && <button className="chip active activePill" aria-label={`Togli il filtro ${label}`} onClick={() => setSpaceFilter('all')}>{label} <X size={14} /></button>}<button className="chip filtersBtn" aria-haspopup="dialog" onClick={() => setShowSpaceFilters(true)}><SlidersHorizontal size={15} /> Filtri{label && <span className="filterCount" aria-label="1 filtro attivo">1</span>}</button></div></div>
                {showSpaceFilters && <div className="overlay" role="presentation" onClick={() => setShowSpaceFilters(false)}><div className="modal sheet filterSheet" role="dialog" aria-modal="true" aria-label="Filtri" onClick={e => e.stopPropagation()}>
                  <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Filtri</h2><button className="close" aria-label="Chiudi" onClick={() => setShowSpaceFilters(false)}><X /></button></div>
                  <section className="filterGroup"><div className="filterGroupHead">Mostra per</div><div className="filterWrap" role="group" aria-label="Mostra per">{[['recent', 'Recenti'], ['date', 'Per data']].map(([v, text]) => <button key={v} className={'chip ' + (spaceView === v ? 'active' : '')} aria-pressed={spaceView === v} onClick={() => { setSpaceView(v); setShowSpaceFilters(false); }}>{text}</button>)}</div></section>
                  {fgroups.map(([name, list]) => <section key={name} className="filterGroup"><div className="filterGroupHead">{name}</div><div className="filterWrap">{list}</div></section>)}
                  {spaceFilter !== 'all' && <div className="filterActions"><button className="pill outline" onClick={() => { setSpaceFilter('all'); setShowSpaceFilters(false); }}>Mostra tutto</button></div>}
                </div></div>}
                </>; })()}
              {!shown.length ? <div className="empty compact">Nessuna scoperta con questo filtro.</div>
                : spaceView === 'date' ? groups.map(g => <section key={g.key} className="monthGroup"><h3 className="monthLabel">{g.label}</h3><div className="cards">{g === groups[0] && (myMembership?.status === 'active' ? <article key="__add" className="item addItem"><button type="button" className="preview addTile" aria-label="Aggiungi" onClick={() => { setSpaceSearch(''); setShowSpaceAdd(true); }}><span className="atPlus" aria-hidden="true"><Plus size={24} strokeWidth={2.2} /></span></button><div className="itembody"><div className="eyebrow">Nuovo</div><strong className="itemtitle atTitle">Aggiungi</strong><small className="atSub">Link, foto, file o una tua scoperta</small></div></article> : null)}{g.items.map(spaceCard)}</div></section>)
                : <div className="cards">{(myMembership?.status === 'active' ? <article key="__add" className="item addItem"><button type="button" className="preview addTile" aria-label="Aggiungi" onClick={() => { setSpaceSearch(''); setShowSpaceAdd(true); }}><span className="atPlus" aria-hidden="true"><Plus size={24} strokeWidth={2.2} /></span></button><div className="itembody"><div className="eyebrow">Nuovo</div><strong className="itemtitle atTitle">Aggiungi</strong><small className="atSub">Link, foto, file o una tua scoperta</small></div></article> : null)}{ordered.map(spaceCard)}</div>}
            </>;
          })()
            : <div className="spaceEmpty blankPage"><FolderPlus size={34} strokeWidth={1.3} aria-hidden="true" /><strong>Lo spazio è ancora vuoto</strong><small>Aggiungete la prima scoperta: un posto, un link, una foto, un'idea.</small><button className="pill dark" onClick={() => { setSpaceSearch(''); setShowSpaceAdd(true); }}><Plus size={18} /> Aggiungi</button></div>)}

          {spaceSec === 'chat' && (() => {
            const sc = spaceChat?.id === selected.id ? spaceChat : null;
            const target = { world: selected.id };
            const msgs = sc?.messages || [];
            const mineSent = msgs.filter(m => m.sender_id === api.me);
            const waiting = pending.filter(x => x.world === selected.id && (x.kind || !(!x.failed && mineSent.some(m => m.body === x.body && new Date(m.created_at) >= new Date(x.at) - 60000))));
            const all = [...msgs.map(m => ({ key: m.id, from: m.sender_id, at: m.created_at, m })), ...waiting.map(x => ({ key: x.id, from: api.me, at: x.at, m: { id: x.id, body: x.body, media_kind: x.kind, media_ms: x.ms, reply_to: x.reply }, tmp: x }))];
            const profOf = id => worldData.members.find(m => m.user_id === id)?.profile;
            const day = at => new Date(at).toDateString();
            const clock = at => new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
            const dayLabel = at => { const d = new Date(at); const now = new Date(); if (day(d) === day(now)) return 'Oggi'; if (day(d) === day(Date.now() - 864e5)) return 'Ieri'; const l = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); return l.charAt(0).toUpperCase() + l.slice(1); };
            const near = (x, y) => x && y && x.from === y.from && day(x.at) === day(y.at) && Math.abs(new Date(y.at) - new Date(x.at)) < 300000;
            const pl = spacePlan?.id === selected.id ? spacePlan : null;
            const spent = (pl?.expenses || []).reduce((a, e) => a + Number(e.amount_cents), 0);
            const plan = pl?.plan || {};
            return <section className="chatPage groupChat" aria-label="Chat del gruppo">
              <button type="button" className="planStrip" aria-label="Apri il piano" onClick={() => setSpaceSec('plan')}>
                {plan.title && <span className="psItem psTitle">{plan.title}</span>}
                <span className="psItem"><CalendarDays size={15} aria-hidden="true" /> {plan.starts_on ? (plan.kind === 'trip' ? rangeText(plan.starts_on, plan.ends_on || plan.starts_on) : [shortDate(plan.starts_on), hhmm(plan.at_time)].filter(Boolean).join(' · ')) : 'Quando?'}</span>
                {(() => { const t = isoDay(new Date()); const nx = (pl?.dates || []).find(d => d.day >= t); return nx ? <span className="psItem"><CalendarCheck size={15} aria-hidden="true" /> {nx.title.length > 18 ? nx.title.slice(0, 17) + '…' : nx.title} · {shortDate(nx.day)}</span> : null; })()}
                <span className="psItem"><Wallet size={15} aria-hidden="true" /> {(() => { const nn = Math.max(1, active.length); const pp = Math.round(spent / nn); const bs = (pl?.budgets || []).map(b => Number(b.amount_cents)); const gb = bs.length ? Math.min(...bs) : Number(plan.budget_cents || 0); if (worldData?.world.purpose === 'lavoro') { const tb = Number(plan.budget_cents || 0); return tb ? `${euro(spent)} di ${euro(tb)}` : spent ? `${euro(spent)} spesi` : 'Budget da fissare'; } return gb ? `${euro(pp)} di ${euro(gb)} a testa` : spent ? `${euro(pp)} a testa` : 'Budget da fissare'; })()}</span>
                <ChevronRight size={16} aria-hidden="true" className="psGo" />
              </button>
              {!sc && <div className="chatSkel" aria-busy="true" aria-label="Carico la chat"><i /><i /><i /></div>}
              {sc && !all.length && <div className="chatEmpty groupEmpty"><p>La chat di «{worldData.world.name}»: scrivete qui per organizzarvi. Date, budget e spese sono nel <button type="button" className="textlink" onClick={() => setSpaceSec('plan')}>Piano</button>.</p></div>}
              {all.map((r, k) => { const me = r.from === api.me; const prev = all[k - 1], next = all[k + 1]; const cont = near(prev, r), more = near(r, next); const who = profOf(r.from);
                const sep = (!prev || day(prev.at) !== day(r.at)) && <div key={`d-${r.key}`} className="daySep" role="separator"><span>{dayLabel(r.at)}</span></div>;
                const cls = 'msg ' + (me ? 'me' : 'them') + (cont ? ' cont' : '') + (more ? ' more' : '') + (r.tmp ? (r.tmp.failed ? ' failed' : ' sending') : '');
                const u = r.m.media_kind ? (r.tmp?.preview || mediaUrls[r.m.media_path]) : null;
                const hold = r.tmp ? {} : holdPress(r.m, who, true);
                const bubble = r.m.media_kind === 'photo' ? photoBubble(r, me, firstName(who) || 'un membro', hold)
                  : r.m.media_kind === 'audio' ? <div className="bubble audioBubble" {...hold}><AudioNote url={u} ms={r.m.media_ms} seed={r.m.media_path || r.m.id} /></div>
                  : <div className="bubble" {...hold}>{linkify(r.m.body)}</div>;
                return [sep, <div key={r.key} id={`m-${r.m.id}`} className={cls + (me ? '' : ' grp')}>
                  {!me && <span className={'gFace av' + (more ? ' ghost' : '')} aria-hidden="true">{!more && face(who)}</span>}
                  <div className="msgBody">{!me && !cont && <small className="gName">{nameOf(who) || 'Un membro'}</small>}{msgTop(r.m, msgs, id => (id === api.me ? 'Tu' : firstName(profOf(id)) || 'Un membro'))}{bubble}{!r.tmp && msgReacts(r.m, true, who)}{r.tmp?.failed ? <small className="msgWho msgErr">Non inviato · <button type="button" className="retry" onClick={() => deliver(r.tmp)}>Riprova</button></small> : r.tmp ? <small className="msgWho">Invio…</small> : !more && <small className="msgWho">{clock(r.at)}</small>}</div>
                </div>];
              })}
              <div className="chatComposer">
                {mentionBox(groupDraft, setGroupDraft, false)}{replyBar(true)}
                {rec ? <div className="recBar" role="group" aria-label="Registrazione del messaggio vocale">
                  <button type="button" className="recCancel" aria-label="Annulla il messaggio vocale" onClick={() => stopRec(false)}><Trash2 size={19} /></button>
                  <span className="recDot" aria-hidden="true" /><span className="recTime">{fmtSecs(rec.now - rec.start)}</span>
                  <span className="recWave" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => { const v = rec.levels[rec.levels.length - 24 + k]; return <i key={k} style={{ height: `${v == null ? 8 : Math.max(8, Math.min(100, v * 260))}%` }} />; })}</span>
                  <small className="recHint">Max 2:00</small>
                  <button type="button" className="composerSend ready recSend" aria-label="Manda il messaggio vocale" onClick={() => stopRec(true)}><ArrowUp size={18} strokeWidth={2.2} /></button>
                </div>
                : <form className="composer chatBar" onSubmit={e => { e.preventDefault(); const ta = e.currentTarget.querySelector('textarea'); if (ta) ta.style.height = ''; sendGroup(target); }}>
                  <textarea rows={1} aria-label="Scrivi al gruppo" enterKeyHint="send" autoCapitalize="sentences" placeholder={`Scrivi in «${worldData.world.name}»`} value={groupDraft} onChange={e => { setGroupDraft(e.target.value); const t = e.target; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 132)}px`; }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
                  {!groupDraft.trim() && <button type="button" className="inCam" aria-label="Manda una foto" onClick={() => setPhotoMenu({ target, label: worldData.world.name, cover: <LayoutGrid size={20} /> })}><Camera size={20} strokeWidth={1.8} /></button>}
                  {!groupDraft.trim()
                    ? <button type="button" className="composerSend micBtn" aria-label="Registra un messaggio vocale" onClick={() => startRec(target)}><Mic size={19} strokeWidth={2} /></button>
                    : <button type="submit" className="composerSend ready" aria-label="Manda"><ArrowUp size={18} strokeWidth={2.2} /></button>}
                </form>}
              </div>
            </section>;
          })()}

          {spaceSec === 'tasks' && (() => {
            const members = worldData.members.filter(m => m.status === 'active').map(m => ({ ...(m.profile || {}), id: m.user_id }));
            const list = worldTasks.id === selected.id ? worldTasks.list : [];
            const reload = () => api.loadWorldTasks(selected.id).then(l => setWorldTasks({ id: selected.id, list: l }));
            return <Gantt tasks={list} members={members} meId={api.me} busy={busy} faceOf={face} nameOf={p => firstName(p)}
              onSave={async t => { const r = await run(() => api.saveWorldTask(selected.id, t), t.id ? 'Attività aggiornata' : 'Attività aggiunta'); if (r !== undefined) await reload(); return r; }}
              onDelete={async id => { const r = await run(() => api.deleteWorldTask(id), 'Attività eliminata'); if (r !== undefined) await reload(); return r; }} />;
          })()}
          {spaceSec === 'plan' && (() => {
            const pl = spacePlan?.id === selected.id ? spacePlan : null;
            if (!pl) return <div className="chatSkel" aria-busy="true" aria-label="Carico il piano"><i /><i /><i /></div>;
            const people = active.map(m => ({ id: m.user_id, p: m.profile })).filter(x => x.p);
            const n = Math.max(1, people.length);
            const plan = pl.plan || {};
            const range = plan.kind === 'trip';
            const av = {}; pl.availability.forEach(a => { (av[a.day] ||= {})[a.user_id] = a.state; });
            const today = isoDay(new Date());
            const base = planMonth || (plan.starts_on && plan.starts_on >= today.slice(0, 7) ? plan.starts_on : today).slice(0, 7);
            const [Y, M] = base.split('-').map(Number);
            const lead = (new Date(Y, M - 1, 1).getDay() + 6) % 7; const dim = new Date(Y, M, 0).getDate();
            const cells = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, k) => isoDay(new Date(Y, M - 1, k + 1)))];
            const shift = d => { const x = new Date(Y, M - 1 + d, 1); setPlanMonth(isoDay(x).slice(0, 7)); };
            const count = (d, st) => people.filter(x => av[d]?.[x.id] === st).length;
            const inTrip = d => plan.starts_on && d >= plan.starts_on && d <= (plan.ends_on || plan.starts_on);
            // The best stretches: days ahead when everyone is free (or at least nobody said no).
            const marked = Object.keys(av).filter(d => d >= today).sort();
            const runs = level => { const out = []; let cur = null; for (const d of marked) { const ok = level === 'all' ? count(d, 'yes') === n : count(d, 'yes') + count(d, 'maybe') === n; const prevDay = cur && isoDay(new Date(dayOf(cur.to).getTime() + 864e5)); if (ok && cur && prevDay === d) cur.to = d; else if (ok) { cur = { from: d, to: d, level }; out.push(cur); } else cur = null; } return out; };
            const best = (range ? [...runs('all'), ...runs('maybe')] : [...runs('all'), ...runs('maybe')].flatMap(r => { const o = []; for (let d = r.from; d <= r.to; d = isoDay(new Date(dayOf(d).getTime() + 864e5))) o.push({ from: d, to: d, level: r.level }); return o; })).filter((r, k, arr) => r.level === 'all' || !arr.some(o => o.level === 'all' && o.from <= r.to && o.to >= r.from)).sort((a, b) => (a.level === b.level ? 0 : a.level === 'all' ? -1 : 1) || daysBetween(b.from, b.to) - daysBetween(a.from, a.to) || a.from.localeCompare(b.from)).slice(0, 3);
            const whoMarked = people.filter(x => marked.some(d => av[d]?.[x.id]));
            // Budget: what was spent, who paid, who owes whom (split equally).
            const expenses = pl.expenses;
            const spent = expenses.reduce((a, e) => a + Number(e.amount_cents), 0);
            const budget = plan.budget_cents ? Number(plan.budget_cents) : null; // a persona
            const total = budget ? budget * n : null;
            const paid = Object.fromEntries(people.map(x => [x.id, 0])); expenses.forEach(e => { paid[e.paid_by] = (paid[e.paid_by] || 0) + Number(e.amount_cents); });
            const share = spent / n;
            const bal = people.map(x => ({ ...x, v: Math.round((paid[x.id] || 0) - share) }));
            const debtors = bal.filter(b => b.v < -50).map(b => ({ ...b, v: -b.v })).sort((a, b) => b.v - a.v); const creditors = bal.filter(b => b.v > 50).sort((a, b) => b.v - a.v);
            const settle = []; { let i = 0, j = 0; const D = debtors.map(x => ({ ...x })), C = creditors.map(x => ({ ...x })); while (i < D.length && j < C.length) { const amt = Math.min(D[i].v, C[j].v); settle.push({ from: D[i], to: C[j], amt }); D[i].v -= amt; C[j].v -= amt; if (D[i].v <= 50) i++; if (C[j].v <= 50) j++; } }
            const nm = x => (x.id === api.me ? 'Tu' : firstName(x.p));
            const cur = { title: plan.title || null, multi: range, budgetCents: budget, startsOn: plan.starts_on, endsOn: plan.ends_on, atTime: hhmm(plan.at_time) || null, place: plan.place || null };
            const savePlan = (patch, msg) => run(() => api.setSpacePlan(selected.id, { ...cur, ...patch }), msg).then(refreshSpace);
            const saveDates = async (a, b, extra = {}) => { if (!a) return toast(range ? 'Scegli il giorno di partenza' : 'Scegli il giorno'); const e = range && b && b >= a ? b : a; await savePlan({ startsOn: a, endsOn: e, ...extra }, range ? 'Date fissate' : 'Data fissata'); setDatesDraft(null); };
            const budgets = pl.budgets || []; const myBudget = budgets.find(x => x.user_id === api.me)?.amount_cents;
            const setBudgets = budgets.filter(x => people.some(p => p.id === x.user_id)).map(x => Number(x.amount_cents));
            const isWork = worldData.world.purpose === 'lavoro';
            const groupBudget = isWork ? budget : setBudgets.length ? Math.min(...setBudgets) : (budget || null);
            const saveProjBudget = async () => { const raw = (budgetDraft ?? '').trim(); const c = raw ? parseEuro(raw) : null; if (raw && !c) return toast('Scrivi un importo, per esempio 5000'); setBudgetDraft(null); await savePlan({ budgetCents: c }, c ? 'Budget del progetto salvato' : 'Budget tolto'); };
            const decisions = pl.decisions || [];
            const openQs = decisions.filter(d => !d.decided_at); const decided = decisions.filter(d => d.decided_at).sort((a, b) => b.decided_at.localeCompare(a.decided_at));
            const addQuestion = async e => { e.preventDefault(); const q = decDraft.trim(); if (!q) return; const r = await run(() => api.saveWorldDecision(selected.id, { question: q }), 'Da decidere'); if (r !== undefined) { setDecDraft(''); refreshSpace(); } };
            const saveDecision = async () => { const q = decEdit.question.trim(); if (!q) return toast('Scrivi cosa c’è da decidere'); const out = decEdit.outcome.trim(); const r = await run(() => api.saveWorldDecision(selected.id, { id: decEdit.id, question: q, outcome: out || null, decided: !!out }), out ? 'Decisione registrata' : 'Salvato'); if (r !== undefined) { setDecEdit(null); refreshSpace(); } };
            const whoName = id => { const x = people.find(y => y.id === id); return x ? nm(x) : 'Qualcuno'; };
            const saveBudget = async () => { const raw = (budgetDraft ?? '').trim(); const c = raw ? parseEuro(raw) : null; if (raw && !c) return toast('Scrivi un importo, per esempio 300'); await run(() => api.setMyBudget(selected.id, c), c ? 'Budget salvato' : 'Budget tolto'); setBudgetDraft(null); refreshSpace(); };
            const setMulti = v => { if (v === range) return; savePlan({ multi: v, endsOn: v ? plan.ends_on : plan.starts_on }, v ? 'Più giorni' : 'Un giorno'); };
            const saveTitle = async () => { const t = (planTitle ?? '').trim(); setPlanTitle(null); if (t === (plan.title || '')) return; await savePlan({ title: t || null }, t ? 'Nome del piano salvato' : 'Nome tolto'); };
            const dates = pl.dates || [];
            const addDate = async e => { e.preventDefault(); if (!dateDraft.title.trim()) return toast('Scrivi cosa ricordare'); if (!dateDraft.day) return toast('Scegli il giorno'); await run(() => api.addSpaceDate(selected.id, { title: dateDraft.title.trim(), day: dateDraft.day, atTime: dateDraft.time || null }), 'Data salvata'); setDateDraft(null); refreshSpace(); };
            const dayLong = d => dayOf(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
            const inDays = d => Math.round((dayOf(d) - dayOf(today)) / 864e5);
            const fixedText = plan.starts_on ? (range ? `${rangeText(plan.starts_on, plan.ends_on || plan.starts_on)} · ${daysBetween(plan.starts_on, plan.ends_on || plan.starts_on)} ${daysBetween(plan.starts_on, plan.ends_on || plan.starts_on) === 1 ? 'giorno' : 'giorni'}` : [dayLong(plan.starts_on), hhmm(plan.at_time) && `alle ${hhmm(plan.at_time)}`].filter(Boolean).join(' ')) : null;
            const addExpense = async e => { e.preventDefault(); const c = parseEuro(expDraft.amount); if (!expDraft.title.trim()) return toast('Scrivi cosa avete pagato'); if (!c) return toast('Scrivi l’importo, per esempio 45,50'); await run(() => api.addSpaceExpense(selected.id, { title: expDraft.title.trim(), amountCents: c, paidBy: expDraft.paidBy || api.me }), 'Spesa aggiunta'); setExpDraft({ title: '', amount: '', paidBy: expDraft.paidBy }); refreshSpace(); };
            const fixedDays = d => plan.starts_on && d >= plan.starts_on && d <= (plan.ends_on || plan.starts_on);
            const fixedList = plan.starts_on ? (() => { const o = []; for (let d = plan.starts_on; d <= (plan.ends_on || plan.starts_on); d = isoDay(new Date(dayOf(d).getTime() + 864e5))) o.push(d); return o; })() : [];
            // Who is in for the fixed day(s): free on all of them, maybe, can't, or no answer yet.
            const stateFor = x => { if (!fixedList.length) return null; const st = fixedList.map(d => av[d]?.[x.id]); if (st.some(v => v === 'no')) return 'no'; if (st.every(v => v === 'yes')) return 'yes'; if (st.some(v => v)) return 'maybe'; return 'none'; };
            const STATE_TXT = { yes: 'C’è', maybe: 'Forse', no: 'Non può', none: 'Non ha risposto' };
            const pinsOn = d => dates.filter(x => x.day === d);
            const agenda = [...(plan.starts_on && (plan.ends_on || plan.starts_on) >= today ? [{ key: 'plan', day: plan.starts_on, title: plan.title || (range ? 'Si parte' : 'Il giorno fissato'), sub: [fixedText, plan.place].filter(Boolean).join(' · '), plan: true }] : []),
              ...dates.filter(x => x.day >= today).map(x => ({ key: x.id, day: x.day, title: x.title, sub: [dayLong(x.day), hhmm(x.at_time)].filter(Boolean).join(' · ') })),
              ...(worldData.world.purpose === 'lavoro' ? (pl.tasks || []).filter(t => !t.done && t.ends_on >= today).slice(0, 6).map(t => ({ key: 't' + t.id, day: t.ends_on, title: t.title, sub: ['Scadenza', t.owner_id && (people.find(y => y.id === t.owner_id) ? nm(people.find(y => y.id === t.owner_id)) : null)].filter(Boolean).join(' · '), task: true })) : [])].sort((a, b) => a.day.localeCompare(b.day));
            const openDay = d => { setPlanDay(d); setDateDraft(null); setDatesDraft(plan.starts_on && fixedDays(d) ? { time: hhmm(plan.at_time), place: plan.place || '' } : null); };
            return <div className="planPage hub">
              <form className="planName" onSubmit={e => { e.preventDefault(); saveTitle(); e.currentTarget.querySelector('input')?.blur(); }}>
                <label htmlFor="plan-name">Cosa organizzate?</label>
                <div className="pnField"><input id="plan-name" aria-label="Nome del piano" placeholder={worldData.world.purpose === 'lavoro' ? 'Una riunione, una consegna, una trasferta…' : 'Una cena, un weekend, un concerto…'} maxLength={80} value={planTitle ?? plan.title ?? ''} onFocus={() => setPlanTitle(plan.title || '')} onChange={e => setPlanTitle(e.target.value)} onBlur={saveTitle} enterKeyHint="done" /><Pencil size={15} aria-hidden="true" /></div>
              </form>

              <section className="calHub" aria-labelledby="plan-when" id="sec-when">
                <header className="chTop">
                  <div><span className="chEyebrow">{fixedText ? (range ? 'Le date' : 'Il giorno') : 'Quando'}</span><h2 id="plan-when">{fixedText ? fixedText : 'Scegliete il giorno'}</h2><small>{fixedText ? (plan.place || 'Tocca il giorno per ora e luogo') : 'Tocca un giorno: dici se ci sei e vedi chi c’è'}</small></div>
                  <div className="dayMode" role="radiogroup" aria-label="Durata"><button type="button" role="radio" aria-checked={!range} className={!range ? 'on' : ''} onClick={() => setMulti(false)}>Un giorno</button><button type="button" role="radio" aria-checked={range} className={range ? 'on' : ''} onClick={() => setMulti(true)}>Più giorni</button></div>
                </header>
                {best.length > 0 && !plan.starts_on && <div className="bestRow" aria-label={range ? 'Le date migliori' : 'I giorni migliori'}>{best.map(r => <button key={r.from} type="button" className={'bestChip ' + r.level} onClick={() => saveDates(r.from, r.to)}><Check size={14} aria-hidden="true" /><span><strong>{range ? rangeText(r.from, r.to) : dayOf(r.from).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}</strong><small>{r.level === 'all' ? 'Tutti liberi · fissa' : 'Nessuno ha detto no · fissa'}</small></span></button>)}</div>}
                <div className="calHead"><button type="button" className="calNav" aria-label="Mese precedente" onClick={() => shift(-1)}><ChevronLeft size={18} /></button><strong className="calMonth">{new Date(Y, M - 1, 1).toLocaleDateString('it-IT', { month: 'long' })} <span>{Y}</span></strong><button type="button" className="calNav" aria-label="Mese successivo" onClick={() => shift(1)}><ChevronRight size={18} /></button></div>
                <div className="cal" role="grid" aria-label="Calendario del piano" key={base}>
                  {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d, k) => <span key={`h${k}`} className="calDow" aria-hidden="true">{d}</span>)}
                  {cells.map((d, k) => { if (!d) return <span key={`e${k}`} />; const mine = av[d]?.[api.me]; const y = count(d, 'yes'); const all = y === n && n > 0; const past = d < today; const pins = pinsOn(d); const nb = o => isoDay(new Date(dayOf(d).getTime() + o * 864e5)); const col = k % 7;
                    const tripCls = inTrip(d) ? ' trip' + (!inTrip(nb(-1)) || col === 0 ? ' tS' : '') + (!inTrip(nb(1)) || col === 6 ? ' tE' : '') : '';
                    return <button key={d} type="button" role="gridcell" style={{ '--k': k }} disabled={past && !pins.length && !inTrip(d)} className={'calDay' + (mine ? ' ' + mine : '') + (all ? ' allFree' : '') + tripCls + (col >= 5 ? ' wkend' : '') + (d === today ? ' today' : '') + (past ? ' past' : '')} aria-label={`${dayLong(d)}: ${mine === 'yes' ? 'ci sei' : mine === 'maybe' ? 'forse' : mine === 'no' ? 'non puoi' : 'non hai risposto'}, ${y} su ${n} liberi${inTrip(d) ? ', data fissata' : ''}${pins.length ? `, ${pins.length} da ricordare` : ''}`} onClick={() => openDay(d)}>
                      <span className="cdNum">{dayOf(d).getDate()}</span>
                      <span className="cdDots" aria-hidden="true">{people.filter(x => x.id !== api.me && av[d]?.[x.id]).slice(0, 4).map(x => <i key={x.id} className={av[d][x.id]} />)}</span>
                      {pins.length > 0 && <span className="cdPin" aria-hidden="true" />}
                    </button>; })}
                </div>
                <p className="calLegend"><span><i className="yes" /> Ci sei</span><span><i className="maybe" /> Forse</span><span><i className="no" /> No</span><span><i className="pin" /> Da ricordare</span></p>
              </section>

              <section className="hubBlock" aria-labelledby="plan-who">
                <h3 id="plan-who">Chi c’è</h3>
                {(() => { const st = people.map(stateFor); const c = k => st.filter(v => v === k).length; const y = fixedList.length ? c('yes') : people.filter(x => Object.keys(av).some(d => d >= today && av[d][x.id] === 'yes')).length;
                  return <div className="whoSum"><span className="whoFaces" aria-hidden="true">{people.slice(0, 5).map(x => <span key={x.id} className="av">{face(x.p)}</span>)}</span><span className="whoTxt"><strong>{y} di {n}</strong> {fixedList.length ? (y === 1 ? 'c’è' : 'ci sono') : (y === 1 ? 'ha segnato i giorni liberi' : 'hanno segnato i giorni liberi')}</span>
                    {fixedList.length > 0 && <span className="whoBar" aria-hidden="true">{['yes', 'maybe', 'no', 'none'].map(k => c(k) > 0 && <i key={k} className={'wb-' + k} style={{ flexGrow: c(k) }} />)}</span>}</div>; })()}
                <ul className="whoList">{people.map(x => { const st = stateFor(x); const daysMarked = Object.keys(av).filter(d => d >= today && av[d][x.id] === 'yes').length;
                  return <li key={x.id} className={st ? 'w-' + st : ''}><span className="av" aria-hidden="true">{face(x.p)}</span><strong>{nm(x)}</strong><span className="whoState">{st ? STATE_TXT[st] : daysMarked ? `${daysMarked} ${daysMarked === 1 ? 'giorno libero' : 'giorni liberi'}` : 'Non ha segnato giorni'}</span></li>; })}</ul>
              </section>

              <section className="hubBlock" aria-labelledby="plan-agenda">
                <h3 id="plan-agenda">In agenda</h3>
                {agenda.length ? <ul className="agendaList">{agenda.map(x => { const dd = dayOf(x.day); const k = inDays(x.day);
                  return <li key={x.key}><button type="button" className={x.plan ? 'isPlan' : x.task ? 'isTask' : ''} onClick={() => { if (x.task) { setSpaceSec('tasks'); return; } setPlanMonth(x.day.slice(0, 7)); openDay(x.day); }}><span className="dTile" aria-hidden="true"><b>{dd.getDate()}</b><small>{dd.toLocaleDateString('it-IT', { month: 'short' }).replace('.', '')}</small></span><span className="dText"><strong>{x.title}</strong><small>{x.sub}</small></span><em className={k <= 7 ? 'near' : ''}>{k === 0 ? 'oggi' : k === 1 ? 'domani' : `tra ${k} giorni`}</em></button></li>; })}</ul>
                  : <p className="planHint">Fissate il giorno o aggiungete una data da ricordare toccando il calendario.</p>}
              </section>

              {isWork && <section className="hubBlock decis" aria-labelledby="plan-dec">
                <h3 id="plan-dec">Decisioni</h3>
                <form className="decAdd" onSubmit={addQuestion}><input aria-label="Cosa c’è da decidere?" placeholder="Cosa c’è da decidere?" maxLength={200} value={decDraft} onChange={e => setDecDraft(e.target.value)} /><button type="submit" className="decGo" aria-label="Aggiungi da decidere" disabled={!decDraft.trim() || busy}><Plus size={18} /></button></form>
                {decisions.length ? <ul className="decList">
                  {openQs.map(d => <li key={d.id}><button type="button" className="decRow open" onClick={() => setDecEdit({ id: d.id, question: d.question, outcome: '' })}><span className="decMark" aria-hidden="true" /><span className="decTxt"><strong>{d.question}</strong><small>Da decidere · {whoName(d.created_by)}</small></span><ChevronRight size={16} aria-hidden="true" className="decGoTo" /></button></li>)}
                  {decided.map(d => <li key={d.id}><button type="button" className="decRow done" onClick={() => setDecEdit({ id: d.id, question: d.question, outcome: d.outcome || '' })}><span className="decMark" aria-hidden="true"><Check size={12} strokeWidth={3} /></span><span className="decTxt"><strong>{d.question}</strong>{d.outcome && <q>{d.outcome}</q>}<small>Deciso · {whoName(d.decided_by)}, {shortDate(d.decided_at.slice(0, 10))}</small></span><ChevronRight size={16} aria-hidden="true" className="decGoTo" /></button></li>)}
                </ul> : <p className="planHint">Le domande aperte del progetto: quando le decidete, resta scritto cosa avete deciso, chi e quando.</p>}
              </section>}

              <section className="hubBlock budgetSimple" aria-labelledby="plan-budget" id="sec-budget">
                {isWork ? <>
                  <h3 id="plan-budget">Budget del progetto</h3>
                  {budget && budgetDraft === null ? <button type="button" className="pbLead" aria-label="Cambia il budget del progetto" onClick={() => setBudgetDraft(String(budget / 100))}>
                    <span className="bsFig">{euro(budget)}</span>
                    <span className="bsCap">{spent ? (spent > budget ? `Speso ${euro(spent)} · oltre di ${euro(spent - budget)}` : `Speso ${euro(spent)} · restano ${euro(budget - spent)}`) : 'Ancora nessuna spesa'}</span>
                    <span className="pbBar" role="progressbar" aria-label="Speso sul budget" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((spent / budget) * 100))}><i className={spent > budget ? 'over' : ''} style={{ width: `${Math.min(100, (spent / budget) * 100)}%` }} /></span>
                  </button>
                  : <form className="pbSet" onSubmit={e => { e.preventDefault(); saveProjBudget(); }}><span className="bsCap">Quanto potete spendere in tutto?</span><div className="pbRow"><label className="moneyIn"><span aria-hidden="true">€</span><input inputMode="decimal" enterKeyHint="done" aria-label="Budget del progetto in euro" placeholder="0" value={budgetDraft ?? ''} onChange={e => setBudgetDraft(e.target.value)} /></label><button type="submit" className="pill small dark" disabled={busy}>Salva</button></div></form>}
                </> : <>
                <h3 id="plan-budget">Budget</h3>
                <p className="bsLead">{groupBudget ? <><span className="bsFig">{euro(groupBudget)}</span><span className="bsCap">a testa · la cifra che va bene a tutti</span></> : <span className="bsCap">Ognuno scrive quanto vuole spendere: la cifra più bassa va bene per tutti.</span>}</p>
                <ul className="bsList">{people.map(x => { const v = budgets.find(b => b.user_id === x.id)?.amount_cents; const me = x.id === api.me;
                  return <li key={x.id} className={me ? 'me' : ''}><span className="av" aria-hidden="true">{face(x.p)}</span><strong>{nm(x)}</strong>
                    {me ? <form className="bsMine" onSubmit={e => { e.preventDefault(); saveBudget(); e.currentTarget.querySelector('input')?.blur(); }}><label className="moneyIn"><span aria-hidden="true">€</span><input inputMode="decimal" enterKeyHint="done" aria-label="Il tuo budget in euro" placeholder="—" value={budgetDraft ?? (myBudget ? String(Number(myBudget) / 100) : '')} onFocus={() => setBudgetDraft(myBudget ? String(Number(myBudget) / 100) : '')} onChange={e => setBudgetDraft(e.target.value)} onBlur={() => { if (budgetDraft !== null && (parseEuro(budgetDraft) || null) !== (myBudget ? Number(myBudget) : null)) saveBudget(); else setBudgetDraft(null); }} /></label></form>
                      : <span className="bsVal">{v ? euro(Number(v)) : 'Non ancora'}</span>}</li>; })}</ul>
                </>}
                <details className="spese" open={expenses.length > 0 || undefined}>
                  <summary><span>{isWork ? 'Spese del progetto' : 'Spese condivise'}</span><em>{spent ? `${euro(spent)} · ${euro(Math.round(share))} a testa` : 'nessuna'}</em></summary>
                  {!isWork && groupBudget && spent > 0 && <div className="bmBar" role="progressbar" aria-label="Speso a testa sul budget" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((share / groupBudget) * 100))}><i style={{ width: `${Math.min(100, (share / groupBudget) * 100)}%` }} className={share > groupBudget ? 'over' : ''} /></div>}
                  <form className="expForm" onSubmit={addExpense}>
                    <input aria-label="Cosa avete pagato" placeholder="Cosa? Es. Biglietti, Cena" value={expDraft.title} maxLength={120} onChange={e => setExpDraft(v => ({ ...v, title: e.target.value }))} />
                    <label className="moneyIn"><span aria-hidden="true">€</span><input inputMode="decimal" aria-label="Importo in euro" placeholder="0" value={expDraft.amount} onChange={e => setExpDraft(v => ({ ...v, amount: e.target.value }))} /></label>
                    <label className="payer"><span>Ha pagato</span><select aria-label="Chi ha pagato" value={expDraft.paidBy || api.me} onChange={e => setExpDraft(v => ({ ...v, paidBy: e.target.value }))}>{people.map(x => <option key={x.id} value={x.id}>{x.id === api.me ? 'Tu' : nameOf(x.p)}</option>)}</select></label>
                    <button type="submit" className="pill small dark" disabled={busy}><Plus size={15} /> Aggiungi spesa</button>
                  </form>
                  {expenses.length > 0 && <ul className="expList">{expenses.map(e => { const payer = people.find(x => x.id === e.paid_by); const canDel = e.created_by === api.me || e.paid_by === api.me || isWorldOwner; return <li key={e.id}><span className="exFace av" aria-hidden="true">{face(payer?.p || profOf2(worldData, e.paid_by))}</span><span className="exText"><strong>{e.title}</strong><small>{payer ? (payer.id === api.me ? 'Hai pagato tu' : `Ha pagato ${firstName(payer.p)}`) : 'Pagato'}</small></span><span className="exAmt">{euro(Number(e.amount_cents))}</span>{canDel && <button type="button" className="exDel" aria-label={`Togli la spesa ${e.title}`} onClick={async () => { await run(() => api.deleteSpaceExpense(e.id), 'Spesa tolta'); refreshSpace(); }}><X size={14} /></button>}</li>; })}</ul>}
                  {!isWork && spent > 0 && <div className="settle">{settle.length ? settle.map((x, k) => <div key={k} className="stRow"><span className="av" aria-hidden="true">{face(x.from.p)}</span><span><strong>{nm(x.from)}</strong> {x.from.id === api.me ? 'dai' : 'dà'} <strong>{euro(Math.round(x.amt))}</strong> a <strong>{x.to.id === api.me ? 'te' : firstName(x.to.p)}</strong></span></div>) : <div className="stRow even"><Check size={16} /> Siete pari</div>}</div>}
                </details>
              </section>

              {decEdit && createPortal(<div className="app photoLayer"><div className="overlay" role="presentation" onClick={() => setDecEdit(null)}><div className="modal sheet decSheet" role="dialog" aria-modal="true" aria-label="Decisione" onClick={e => e.stopPropagation()}>
                <div className="sheetGrab" aria-hidden="true" />
                <div className="sheetHead"><h2>{decisions.find(x => x.id === decEdit.id)?.decided_at ? 'Decisione' : 'Da decidere'}</h2><button className="close" aria-label="Chiudi" onClick={() => setDecEdit(null)}><X /></button></div>
                <input className="decQ" aria-label="La domanda" maxLength={200} value={decEdit.question} onChange={e => setDecEdit(v => ({ ...v, question: e.target.value }))} />
                <label className="decOutLbl" htmlFor="dec-out">Cosa avete deciso</label>
                <textarea id="dec-out" className="decOut" rows={3} maxLength={600} placeholder="Scrivilo quando avete deciso" value={decEdit.outcome} onChange={e => setDecEdit(v => ({ ...v, outcome: e.target.value }))} />
                <div className="decActs">
                  {(decisions.find(x => x.id === decEdit.id)?.created_by === api.me || isWorldOwner) && <button type="button" className="gDel" aria-label="Elimina" disabled={busy} onClick={async () => { const r = await run(() => api.deleteWorldDecision(decEdit.id), 'Eliminata'); if (r !== undefined) { setDecEdit(null); refreshSpace(); } }}><Trash2 size={17} /></button>}
                  <button type="button" className="pill dark decSave" disabled={busy || !decEdit.question.trim()} onClick={saveDecision}>{decEdit.outcome.trim() && !decisions.find(x => x.id === decEdit.id)?.decided_at ? 'Segna come decisa' : 'Salva'}</button>
                </div>
              </div></div></div>, document.body)}
              {planDay && (() => { const d = planDay; const mine = av[d]?.[api.me]; const isFixed = fixedDays(d); const pins = pinsOn(d); const past = d < today;
                const setMine = async st => { const next = st === mine ? null : st; setSpacePlan(v => v && { ...v, availability: [...v.availability.filter(a => !(a.day === d && a.user_id === api.me)), ...(next ? [{ user_id: api.me, day: d, state: next }] : [])] }); try { await api.setSpaceAvailability(selected.id, [d], next); } catch (e) { toast(friendlyError(e)); refreshSpace(); } };
                return createPortal(<div className="app photoLayer"><div className="overlay" role="presentation" onClick={() => setPlanDay(null)}><div className="modal sheet dayHub" role="dialog" aria-modal="true" aria-label={dayLong(d)} onClick={e => e.stopPropagation()}>
                  <div className="sheetGrab" aria-hidden="true" />
                  <div className="sheetHead"><h2>{dayLong(d).replace(/^./, c => c.toUpperCase())}</h2><button className="close" aria-label="Chiudi" onClick={() => setPlanDay(null)}><X /></button></div>
                  {!past && <div className="dhBlock"><small>Tu ci sei?</small><div className="dhMine" role="radiogroup" aria-label="La tua disponibilità">{[['yes', 'Ci sono'], ['maybe', 'Forse'], ['no', 'No']].map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={mine === k} className={'dh-' + k + (mine === k ? ' on' : '')} onClick={() => setMine(k)}>{t}</button>)}</div></div>}
                  <div className="dhBlock"><small>Il gruppo · {count(d, 'yes')} su {n} liberi</small><ul className="whoList compact">{people.map(x => { const st = av[d]?.[x.id] || 'none'; return <li key={x.id} className={'w-' + st}><span className="av" aria-hidden="true">{face(x.p)}</span><strong>{nm(x)}</strong><span className="whoState">{STATE_TXT[st]}</span></li>; })}</ul></div>
                  {!past && <div className="dhBlock">
                    {isFixed ? <>
                      <small>{range ? `Date fissate · ${rangeText(plan.starts_on, plan.ends_on || plan.starts_on)}` : 'È il giorno fissato'}</small>
                      <form className="dhFixed" onSubmit={e => { e.preventDefault(); saveDates(plan.starts_on, plan.ends_on, { place: (datesDraft?.place ?? plan.place ?? '').trim() || null, ...(range ? {} : { atTime: (datesDraft?.time ?? hhmm(plan.at_time)) || null }) }); }}>
                        {!range && <label><span>Ora</span><input type="time" value={datesDraft?.time ?? hhmm(plan.at_time) ?? ''} onChange={e => setDatesDraft(v => ({ ...(v || {}), time: e.target.value }))} /></label>}
                        <label className="dfWide"><span>Dove</span><input aria-label="Dove" placeholder="Un posto, un indirizzo, una città" maxLength={120} value={datesDraft?.place ?? plan.place ?? ''} onChange={e => setDatesDraft(v => ({ ...(v || {}), place: e.target.value }))} /></label>
                        <div className="dfActs"><button type="button" className="pill small outline danger" onClick={async () => { await savePlan({ startsOn: null, endsOn: null, atTime: null }, 'Data tolta'); setPlanDay(null); }}>Togli la data</button><button type="submit" className="pill small dark">Salva</button></div>
                      </form>
                    </> : range ? <div className="dhActs">
                      <button type="button" className="pill dark" onClick={() => saveDates(d, plan.ends_on && plan.ends_on >= d ? plan.ends_on : d)}>Si parte questo giorno</button>
                      {plan.starts_on && d > plan.starts_on && <button type="button" className="pill outline" onClick={() => saveDates(plan.starts_on, d)}>Si torna questo giorno</button>}
                    </div> : <div className="dhActs"><button type="button" className="pill dark" onClick={() => saveDates(d, d)}>Fissa questo giorno</button></div>}
                  </div>}
                  <div className="dhBlock"><small>Da ricordare</small>
                    {pins.length > 0 && <ul className="dateList">{pins.map(x => { const canDel = x.created_by === api.me || isWorldOwner; return <li key={x.id}><span className="dText"><strong>{x.title}</strong><small>{hhmm(x.at_time) || 'tutto il giorno'}</small></span>{canDel && <button type="button" className="exDel" aria-label={`Togli la data ${x.title}`} onClick={async () => { await run(() => api.deleteSpaceDate(x.id), 'Data tolta'); refreshSpace(); }}><X size={14} /></button>}</li>; })}</ul>}
                    {dateDraft === null ? <button type="button" className="pill small outline dhAdd" onClick={() => setDateDraft({ title: '', day: d, time: '' })}><Plus size={14} /> Aggiungi una data da ricordare</button>
                      : <form className="dateForm" onSubmit={addDate}>
                        <input aria-label="Cosa ricordare" placeholder="Es. Concerto, prenotazione, biglietti in vendita" maxLength={120} value={dateDraft.title} onChange={e => setDateDraft(v => ({ ...v, title: e.target.value }))} autoFocus />
                        <label><span>Ora</span><input type="time" aria-label="Ora, se c’è" value={dateDraft.time} onChange={e => setDateDraft(v => ({ ...v, time: e.target.value }))} /></label>
                        <div className="dfActs"><button type="button" className="pill small outline" onClick={() => setDateDraft(null)}>Annulla</button><button type="submit" className="pill small dark" disabled={busy}>Salva la data</button></div>
                      </form>}
                  </div>
                </div></div></div>, document.body); })()}
            </div>;
          })()}

          {spaceTab === 'people' && <div className="overlay" role="presentation" onClick={() => setSpaceTab('items')}><div className="modal sheet tall peopleSheet" role="dialog" aria-modal="true" aria-label="Persone dello spazio" onClick={e => e.stopPropagation()}><div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Persone</h2><button className="close" aria-label="Chiudi" onClick={() => setSpaceTab('items')}><X /></button></div>
            <div className="people">{worldData.members.map(m => <div key={m.user_id} className="person"><div className="avatar">{face(m.profile)}</div><span><strong>{m.user_id === api.me ? 'Tu' : nameOf(m.profile)}</strong><small>{m.role === 'owner' ? 'Ha creato questo spazio' : m.status === 'invited' ? 'Invito in attesa' : 'Partecipa'}{m.status === 'active' ? (m.allow_ai_export ? ' · AI consentita' : ' · AI non consentita') : ''}</small></span>{isWorldOwner && m.role !== 'owner' && <button className="iconbtn" aria-label="Rimuovi persona" onClick={async () => { if (!window.confirm('Rimuovere questa persona dallo spazio?')) return; await run(() => api.removeWorldMember(selected.id, m.user_id)); reloadWorld(selected.id); }}><X size={18} /></button>}</div>)}</div>
            <div className="panel stepped"><div className="stepLabel">Invita qualcuno</div>{eligible.length ? <div className="pickRow">{eligible.map(c => <button key={c.other.id} type="button" className="pick" aria-label={`Invita ${nameOf(c.other)}`} disabled={busy} onClick={async () => { await run(() => api.inviteToWorld(selected.id, c.other.id), `Invito mandato a ${nameOf(c.other)}`); reloadWorld(selected.id); refreshWorlds(); }}><span className="av" aria-hidden="true">{face(c.other)}</span><span className="pn">{nameOf(c.other)}</span></button>)}<button type="button" className="pick add" onClick={() => setShowAddPerson(true)}><span className="av" aria-hidden="true"><Plus size={20} /></span><span className="pn">Aggiungi</span></button></div> : <small>Tutte le tue persone sono già qui. <button className="textlink inlineLink" onClick={() => setShowAddPerson(true)}>Aggiungi una persona</button></small>}{isWorldOwner ? <button type="button" className="textlink slOpen" onClick={() => { setSpaceTab('items'); setSpaceLinkOpen(true); }}><Link2 size={16} aria-hidden="true" /> {spaceLink?.active ? 'Link attivo' : 'Invita con un link'}</button> : spaceLink?.active && <small>Questo spazio ha un link: chi lo apre ne vede foto, link e note.</small>}</div>
            <div className="panel stepped"><div className="stepLabel">Tipo di spazio</div>{isWorldOwner ? <div className="kindSeg inSheet" role="radiogroup" aria-label="Tipo di spazio">{[['svago', 'Svago e amici'], ['lavoro', 'Lavoro']].map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={(worldData.world.purpose || 'svago') === k} className={'ks-' + k + ((worldData.world.purpose || 'svago') === k ? ' on' : '')} onClick={async () => { if ((worldData.world.purpose || 'svago') === k) return; await run(() => api.setWorldPurpose(selected.id, k), k === 'lavoro' ? 'Ora è uno spazio di lavoro' : 'Ora è uno spazio di svago'); reloadWorld(selected.id); refreshWorlds(); }}>{t}</button>)}</div> : <small>{worldData.world.purpose === 'lavoro' ? 'Lavoro' : 'Svago e amici'} · lo sceglie chi ha creato lo spazio</small>}</div>
            {myMembership && <div className="panel"><Toggle checked={myMembership.allow_ai_export} onChange={async v => { await run(() => api.setWorldAiConsent(selected.id, v)); reloadWorld(selected.id); }} label="I miei contributi con AI" hint="Consenti agli altri di includere ciò che aggiungi quando usano questo spazio con un assistente AI." /></div>}
            <p className="hint">Il pulsante <MessageSquareShare size={12} className="inline" /> include i tuoi contributi e quelli di chi lo ha consentito.</p>
            {isWorldOwner ? <button className="textlink danger" onClick={async () => { if (!window.confirm('Eliminare questo spazio per tutti?')) return; await run(() => api.deleteWorld(selected.id), 'Spazio eliminato'); await refreshWorlds(); setScreen('worlds', { replace: true }); }}>Elimina questo spazio</button> : <button className="textlink danger" onClick={async () => { if (!window.confirm('Lasciare questo spazio?')) return; await run(() => api.removeWorldMember(selected.id, api.me), 'Hai lasciato lo spazio'); await refreshWorlds(); setScreen('worlds', { replace: true }); }}>Lascia questo spazio</button>}
          </div></div>}

          {spaceLinkOpen && <div className="overlay" role="presentation" onClick={() => setSpaceLinkOpen(false)}><div className="modal sheet slSheet" role="dialog" aria-modal="true" aria-label="Condividi con un link" onClick={e => e.stopPropagation()}><div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Condividi con un link</h2><button className="close" aria-label="Chiudi" onClick={() => setSpaceLinkOpen(false)}><X /></button></div>
            <p>Chi lo apre vede subito foto, link e note, anche senza account.</p>
            <p>Se si iscrive entra nello spazio: può aggiungere e vede tutto, chat, file e piani compresi.</p>
            {spaceLink?.active && spaceLink.token ? <><button type="button" className="pill primary wide" onClick={sendSpaceLink}><Share size={18} aria-hidden="true" /> Manda il link</button>
              <button type="button" className="textlink slOff" disabled={busy} onClick={async () => { if (!window.confirm('Disattivare il link? Chi lo ha ricevuto non potrà più aprirlo. Chi è già entrato resta nello spazio.')) return; if (await run(() => api.revokeWorldLink(selected.id), 'Link disattivato')) setSpaceLink({ active: false, token: null }); }}>Disattiva il link</button></>
              : <button type="button" className="pill primary wide" disabled={busy} onClick={makeSpaceLink}><Link2 size={18} aria-hidden="true" /> Crea il link</button>}
          </div></div>}

          {showSpaceAdd && <div className="overlay" role="presentation" onClick={() => setShowSpaceAdd(false)}><div className="modal sheet tall" role="dialog" aria-modal="true" aria-label="Aggiungi allo spazio" onClick={e => e.stopPropagation()}><div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Aggiungi a {worldData.world.name}</h2><button className="close" aria-label="Chiudi" onClick={() => setShowSpaceAdd(false)}><X /></button></div>
            {/* One screen, no tabs: write or paste at the top, a photo or a file in one tap, then what you already saved. */}
            <form className="composer addComposer" onSubmit={e => { e.preventDefault(); addOutsideToSpace(); }}><input aria-label="Incolla un link o scrivi una nota per lo spazio" enterKeyHint="send" autoCapitalize="sentences" placeholder="Incolla un link o scrivi una nota" value={spaceDraft} onChange={e => setSpaceDraft(e.target.value)} /><button type="submit" className="composerSend" aria-label="Aggiungi allo spazio" disabled={busy || !spaceDraft.trim()}><ArrowUp size={18} /></button></form>
            <div className="addQuick">
              <button type="button" disabled={busy} onClick={() => spaceCam.current?.click()}><span className="aqIco" aria-hidden="true"><Camera size={22} /></span>Scatta</button>
              <button type="button" disabled={busy} onClick={() => spacePhoto.current?.click()}><span className="aqIco" aria-hidden="true"><ImageIcon size={22} /></span>Foto</button>
              <button type="button" disabled={busy} onClick={() => spaceFile.current?.click()}><span className="aqIco" aria-hidden="true"><FileText size={22} /></span>File</button>
            </div>
            <input ref={spaceCam} type="file" accept="image/*" capture="environment" hidden aria-hidden="true" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addOutsideToSpace(f); }} />
            <input ref={spacePhoto} type="file" accept="image/*" hidden aria-hidden="true" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addOutsideToSpace(f); }} />
            <input ref={spaceFile} type="file" accept=".pdf,.dwg,.png,application/pdf,image/png,image/vnd.dwg,application/acad" hidden aria-hidden="true" data-testid="space-file-input" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addFileToSpace(f); }} />
            {busy && <p className="addBusy" role="status">Aggiungo…</p>}
            <div className="addMineHead"><h3>Dalle tue scoperte</h3><small>Un tocco e la vedono tutti</small></div>
            {items.length > 8 && <div className="search"><Search size={19} /><input aria-label="Cerca nel tuo archivio" placeholder="Cerca tra le tue scoperte" value={spaceSearch} onChange={e => setSpaceSearch(e.target.value)} /></div>}
            <div className="pickGrid">{pickable.map(i => { const added = worldSourceIds.has(i.id); return <button key={i.id} className={'pickTile' + (added ? ' added' : '')} disabled={busy || added} aria-label={`${added ? 'Già aggiunto: ' : 'Aggiungi '}${i.title}`} onClick={async () => { const r = await run(() => api.addItemToWorld(selected.id, i.id), 'Aggiunto al vostro spazio'); if (r !== undefined) { reloadWorld(selected.id); refreshWorlds(); } }}><span className={'ptImg' + (photoUrls[i.image_path] ? '' : ' ptPlain ' + hueFor(i.url ? hostOf(i.url) : i.title))}>{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : (i.url ? <Link2 size={20} /> : <PenLine size={20} />)}{added && <span className="ptCheck"><Check size={14} /></span>}</span><span className="ptTitle">{i.title}</span></button>; })}</div>
            {!pickable.length && <div className="empty compact">{items.length ? 'Nessun risultato.' : 'Il tuo archivio è vuoto: salva prima qualcosa dalla home.'}</div>}
            <p className="addNote">I link e le foto finiscono anche nella tua raccolta. I file (PDF, DWG o PNG, fino a 50 MB) li aprono solo i membri dello spazio.</p>
            <button className="pill dark wide" onClick={() => setShowSpaceAdd(false)}>Fatto</button></div></div>}

          {spaceItem && <div className="overlay" role="presentation" onClick={() => setSpaceItem(null)}><div className="modal sheet" role="dialog" aria-modal="true" aria-label={spaceItem.title} onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setSpaceItem(null)}><X /></button>{photoUrls[spaceItem.image_path] && <Photo className="hero" url={photoUrls[spaceItem.image_path]} alt={spaceItem.title} />}{spaceItem.file_kind === 'png' && fileUrls[spaceItem.file_path] && <Photo className="hero" url={fileUrls[spaceItem.file_path]} alt={spaceItem.title} />}<div className="eyebrow">{spaceItem.file_kind ? `File ${spaceItem.file_kind.toUpperCase()} · ${fmtSize(spaceItem.file_size)}` : spaceItem.category}{spaceItem.memory_date ? <> · {fmtMemory(spaceItem.memory_date)}</> : null}</div><h2>{spaceItem.title}</h2>{spaceItem.note && <p className="notebody">{spaceItem.note}</p>}{safeUrl(spaceItem.url || '') && <a className="outlink" href={spaceItem.url} target="_blank" rel="noopener noreferrer">Apri la fonte <ExternalLink size={17} /></a>}{spaceItem.file_path && <div className="fileActions">{spaceItem.file_kind !== 'dwg' && <button className="pill outline" onClick={() => openFile(spaceItem)}><ExternalLink size={17} /> Apri</button>}<button className="pill dark" onClick={() => openFile(spaceItem, true)}><Download size={17} /> Scarica · {fmtSize(spaceItem.file_size)}</button></div>}{spaceItem.file_kind === 'dwg' && <small className="hint">I file DWG si aprono con AutoCAD o con un visualizzatore DWG dopo averli scaricati.</small>}<small className="byline">{spaceItem.added_by === api.me ? 'Aggiunto da te' : 'Aggiunto da ' + nameOf(spaceItem.adder)} · {fmtDate(spaceItem.created_at)}</small>{(spaceItem.added_by === api.me || isWorldOwner) && <button className="textlink danger" onClick={async () => { await run(() => api.removeWorldItem(spaceItem.id), 'Tolto dallo spazio'); setSpaceItem(null); reloadWorld(selected.id); refreshWorlds(); }}>Togli dallo spazio</button>}</div></div>}

          {renameSpace !== null && <div className="overlay" role="presentation" onClick={() => setRenameSpace(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="Rinomina lo spazio" onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setRenameSpace(null)}><X /></button><h2>Rinomina lo spazio</h2><input aria-label="Nome dello spazio" maxLength={80} value={renameSpace} onChange={e => setRenameSpace(e.target.value)} /><button className="pill dark wide" disabled={busy || !renameSpace.trim()} onClick={async () => { const ok = await run(() => api.renameWorld(selected.id, renameSpace.trim()), 'Spazio rinominato'); if (ok !== undefined) { setRenameSpace(null); reloadWorld(selected.id); refreshWorlds(); } }}>Salva</button></div></div>}
        </>; })()}</main>}

    {screen === 'detail' && selected && <main className={'detailPage' + (photoUrls[selected.image_path] ? '' : ' noPhoto')}><div className="eyebrow">{selected.category}{selected.memory_date && !edit ? <>, {fmtMemory(selected.memory_date)}</> : null}{!edit && originOf(selected) && <>, <button type="button" className="fromWho" onClick={() => openFriend(originOf(selected))}>da {firstName(originOf(selected))}</button></>}</div>
      {photoUrls[selected.image_path] && (safeUrl(selected.url || '') && !edit ? <a className="heroLink" href={selected.url} target="_blank" rel="noopener noreferrer" aria-label={`Apri la fonte: ${selected.title}`}><Photo className="hero" url={photoUrls[selected.image_path]} alt={selected.title} /><span className="heroGo" aria-hidden="true"><ExternalLink size={15} /> {linkLabel(selected.url)}</span></a> : <Photo className="hero" url={photoUrls[selected.image_path]} alt={selected.title} />)}
      {!photoUrls[selected.image_path] && !edit && (() => { const u = safeUrl(selected.url || '') ? selected.url : ''; const cat = selected.category || '';
        const Ic = /luog/i.test(cat) ? MapPin : /video/i.test(cat) ? Play : !u ? StickyNote : null;
        const lab = u ? linkLabel(u) : cat || 'Nota';
        const body = <><span className="ncMark" aria-hidden="true">{Ic ? <Ic size={30} strokeWidth={1.8} /> : [...(u ? linkHost(u) : lab).replace(/^www\./, '')][0]?.toUpperCase()}</span><span className="ncLabel">{lab}</span>{u && <span className="ncGo" aria-hidden="true"><ExternalLink size={14} /></span>}</>;
        return u ? <a className="noCover" href={u} target="_blank" rel="noopener noreferrer" aria-hidden="true" tabIndex={-1}>{body}</a> : <div className="noCover" aria-hidden="true">{body}</div>; })()}
      {edit ? <div className="panel"><label htmlFor="e-title">Titolo</label><input id="e-title" maxLength={300} autoFocus={!!edit.fresh} onFocus={e => edit.fresh && e.target.select()} value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /><label htmlFor="e-url">Link</label><input id="e-url" inputMode="url" autoCapitalize="none" placeholder="https://…" value={edit.url} onChange={e => setEdit({ ...edit, url: e.target.value })} /><label htmlFor="e-note">Nota</label><textarea id="e-note" rows="5" maxLength={10000} placeholder={edit.fresh ? 'Dove eravate, con chi, cosa ricordi…' : ''} value={edit.note} onChange={e => setEdit({ ...edit, note: e.target.value })} /><label htmlFor="e-date">Data del ricordo</label><div className="dateRow"><input id="e-date" type="date" className={edit.memory_date ? '' : 'empty'} aria-describedby="e-date-hint" min="1800-01-01" max="2200-12-31" value={edit.memory_date || ''} onChange={e => setEdit({ ...edit, memory_date: e.target.value })} />{edit.memory_date ? <button type="button" className="textlink" onClick={() => setEdit({ ...edit, memory_date: '' })}>Togli</button> : <button type="button" className="textlink" onClick={() => setEdit({ ...edit, memory_date: todayIso() })}>Oggi</button>}</div><button className="pill dark wide" disabled={busy} onClick={saveEdit}><Check size={18} /> Salva</button><button className="pill outline wide" onClick={() => setEdit(null)}>Annulla</button></div>
        : <><h1>{isBlockText(selected.title) ? (titleFromUrl(selected.url) || selected.title) : selected.title}</h1><div className="detailCta">{safeUrl(selected.url || '') && <a className="outlink" href={selected.url} target="_blank" rel="noopener noreferrer">Apri la fonte <ExternalLink size={17} /></a>}<button type="button" className={'triedBtn' + (selected.done_at ? ' on' : '')} aria-pressed={!!selected.done_at} aria-label={selected.done_at ? `Provata · ${fmtDate(Date.parse(selected.done_at))}` : 'Segna come provata'} onClick={() => markTried(selected)}>{selected.done_at ? <><CircleCheck size={17} aria-hidden="true" /> Provata · {fmtDate(Date.parse(selected.done_at))}</> : <><CircleCheck size={17} aria-hidden="true" /> Provata?</>}</button></div>{selected.done_at && selected.done_note && <button type="button" className="triedWords" aria-label="Cambia le tue parole" onClick={() => markTried(selected)}>«{selected.done_note}»</button>}{social && api.setReminder && <div className="quietActs"><button type="button" className={'remBtn' + (remAhead(selected) ? ' on' : '')} aria-label={remAhead(selected) ? `Te lo ricordo ${remindOn(remAhead(selected).remind_at)}. Cambia` : 'Ricordamelo'} onClick={() => setRemFor(selected)}><Bell size={16} aria-hidden="true" /> {remAhead(selected) ? `Te lo ricordo ${remindOn(remAhead(selected).remind_at)}` : 'Ricordamelo'}</button>{(() => { const p = mateFor(selected); return p && <button type="button" className="remBtn mateBtn" aria-label={`Può piacere a ${nameOf(p)}. Manda`} onClick={() => startMoreForYou({ item: selected, personId: p.id })}><span className="av" aria-hidden="true">{face(p)}</span> Può piacere a {firstName(p)}</button>; })()}</div>}{digesting === selected.id && <p className="digestWait"><ListChecks size={14} className="inline" /> Sto scrivendo i punti salienti…</p>}{selected.note && <NoteView note={selected.note} />}<Insight item={selected} items={items} friends={insightFriends} known={knownPlaces} point={placeLL} img={i => photoUrls[i.image_path]} letter={i => ([...((i.url ? linkHost(i.url) : i.title) || '?').replace(/^www\./, '')][0] || '?').toUpperCase()} face={p => face(p || profile)} first={firstName} {...(() => { const met = social ? metWith(selected) : null, feel = feelOf(selected); return { cues: cuesOf(selected, { place: selected.town?.split(',')[0] || whereIsIt(selected) || (selected.spot ? 'Sulla mappa' : ''), who: met && { name: firstName(met.p), gave: met.gave }, feel }).filter(c => social || (c.k !== 'who' && c.k !== 'feel')), who: met?.p, feel, onCue: k => addCue(selected, k) }; })()} updates={(upd[updTopic]?.cards || NONE).filter(c => c.at)} loadFacts={factsFor} here={farHere} onPlace={openCity} onFriend={openFriend} onLocate={findMe} onCopy={async hex => { try { await navigator.clipboard.writeText(hex); toast(`${hex} copiato`); } catch { toast('Non riesco a copiare da qui'); } }} onNews={() => document.querySelector('.detailPage .updates')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />{reactionBar(selected, { own: true })}{(() => { const rel = relatedItems(selected, items); return rel.length > 0 && <div className="related"><div className="relatedHead">Collegati</div>{rel.map(o => <button key={o.id} className="relatedRow" onClick={() => { setSelected(o); setEdit(null); document.querySelector('.app > main')?.scrollTo(0, 0); }}><span className="relatedThumb">{photoUrls[o.image_path] ? <Photo url={photoUrls[o.image_path]} /> : (o.url ? <Link2 size={16} /> : <PenLine size={16} />)}</span><span className="relatedText"><strong>{o.title}</strong><small>{fmtDate(o.created)}{o.collection ? ` · ${o.collection}` : ''}</small></span><ChevronRight size={16} /></button>)}</div>; })()}{updTopic && (() => { const u = upd[updTopic] || { loading: true }; const list = tidyUpdates(u.cards, { selfUrl: selected.url });
          return <section className="related updates" aria-label="Aggiornamenti su questa notizia"><div className="relatedHead">Aggiornamenti<button type="button" className="updRefresh" aria-label="Cerca l’ultimo aggiornamento" disabled={!!u.loading} onClick={() => loadUpdates(updTopic, true)}><RefreshCw size={16} className={u.loading ? 'spinning' : ''} /></button></div>
            {list.length ? list.map((c, k) => <a key={c.url} className="relatedRow updRow" href={c.url} target="_blank" rel="noopener noreferrer"><span className="relatedThumb"><Newspaper size={16} /></span><span className="relatedText"><strong>{c.title}</strong><small>{k === 0 && <b className="updLatest">Ultimo</b>}{c.source} · {agoLabel(c.at)}</small></span><ExternalLink size={16} /></a>)
              : <p className="updEmpty">{u.loading ? 'Cerco l’ultimo aggiornamento…' : u.failed ? 'Non riesco a raggiungere le notizie adesso. Riprova tra poco.' : `Ancora nessuna novità su questa notizia.`}</p>}
          </section>; })()}
          </>}
      <section className={'actFold' + (actOpen ? ' open' : '')}><button type="button" className="actHead" aria-expanded={actOpen} onClick={() => setActOpen(!actOpen)}><span className="ixi" aria-hidden="true"><Share2 /></span><span><strong>Sposta e condividi</strong><small>{selected.collection ? `In «${selected.collection}»` : 'Senza raccolta'} · amici, spazi, AI</small></span><ChevronDown className="actChev" aria-hidden="true" /></button>
        {actOpen && <div className="stack actGroup"><label className="feature actRow colRow" htmlFor="col"><span className="ixi" aria-hidden="true"><FolderOpen /></span><span><strong>Raccolta</strong></span><select id="col" value={selected.collection || ''} onChange={async e => { const v = e.target.value; if (v === '__new') { openGather([selected.id]); return; } const id = collectionId(v); setItems(arr => arr.map(i => i.id === selected.id ? { ...i, collection: v, collection_id: id } : i)); setSelected({ ...selected, collection: v, collection_id: id }); try { await api.updateItem(selected.id, { collection_id: id, collection: v }); } catch (err) { toast(friendlyError(err)); refreshArchive(); } }}>{!selected.collection && <option value="">—</option>}{collections.map(c => <option key={c}>{c}</option>)}<option value="__new">Nuova raccolta…</option></select><ChevronRight /></label><button className="feature actRow" onClick={() => share(selected)}><span className="ixi" aria-hidden="true"><MoreForYouIcon /></span><span><strong>Manda a un amico</strong><small>Con una dedica, solo per quella persona</small></span><ChevronRight /></button>{social && <button className="feature actRow" onClick={() => setToSpace(selected)}><span className="ixi" aria-hidden="true"><MoreOfUsIcon /></span><span><strong>Aggiungi a uno spazio condiviso</strong><small>Un viaggio, una cena, un progetto</small></span><ChevronRight /></button>}<button className="feature actRow" onClick={() => exportAI([selected])}><span className="ixi" aria-hidden="true"><MessageSquareShare /></span><span><strong>Trasferisci a AI</strong><small>Claude o ChatGPT, già pronta</small></span><ChevronRight /></button></div>}</section>{!edit && <div className="detailtools footTools"><button className="textlink" onClick={() => setEdit({ title: selected.title, url: selected.url || '', note: String(selected.note || '').replace(/\n*^Perché ti interessa:.*$/gm, '').trim(), memory_date: selected.memory_date || '' })}><Pencil size={14} /> Modifica</button><button className="textlink" disabled={busy} onClick={() => pickPhoto(selected.id)}><ImagePlus size={14} /> {selected.image_path ? 'Cambia foto' : 'Aggiungi foto'}</button>{social && safeUrl(selected.url || '') && !selected.image_path && <button className="textlink" disabled={busy} onClick={async () => { setBusy(true); const ok = await enrichLink(selected); setBusy(false); toast(ok ? 'Anteprima aggiornata' : 'Questa pagina non offre un\'anteprima'); if (ok) refreshArchive(); }}><Link2 size={14} /> Anteprima</button>}{safeUrl(selected.url || '') && <button className="textlink" disabled={digesting === selected.id} onClick={() => summarize(selected)}><ListChecks size={14} /> {digesting === selected.id ? 'Riassumo…' : 'In breve'}</button>}</div>}{!edit && <button className="textlink danger deleteItem" onClick={async () => { if (!window.confirm(`Eliminare "${selected.title}"?`)) return; await removeItem(selected); goBack(); }}><Trash2 size={14} /> Elimina questa scoperta</button>}</main>}



    {screen === 'chat' && chatWith && (() => {
      const p = chatWith; const first = firstName(p);
      const tl = chatTimeline(p.id);
      // Discoveries sent together are one message.
      const rows = [];
      for (const x of tl) { const last = rows[rows.length - 1]; if (x.kind === 'disc' && last?.kind === 'disc' && last.from === x.from && (last.ts[0].ask_id || null) === (x.t.ask_id || null) && (last.ts[0].message || '') === (x.t.message || '') && Math.abs(new Date(x.at) - new Date(last.at)) < 120000) last.ts.push(x.t); else rows.push(x.kind === 'disc' ? { ...x, key: x.t.id, ts: [x.t] } : { ...x, key: (x.m || x.a).id }); }
      const reply = replyAsk && asks.incoming.find(a => a.id === replyAsk);
      const open = openRequestFrom(p.id);
      const ranked = reply ? rankFor(reply).filter(i => !ansItems.includes(i.id)) : [];
      const thumb = i => photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : <span className="trayIcon">{i.url ? <Link2 size={14} /> : <PenLine size={14} />}</span>;
      const card = t => { const it = t.item; const img = photoUrls[it?.image_path || t.item_image_path]; const ttl = it?.title || t.item_title || ''; const letter = ((it?.url && hostOf(it.url).replace(/^www\./, '')[0]) || ttl[0] || '?').toUpperCase(); const theirs = t.sender_id !== api.me;
        return <button key={t.id} type="button" className={'chatCard' + (theirs && !t.read_at ? ' fresh' : '')} aria-label={ttl} onClick={() => { if (theirs) setChatCardId(t.id); else if (it) { setSelected(items.find(x => x.id === it.id) || it); setEdit(null); setScreen('detail'); } }}>
          <span className={'ccImg' + (img ? '' : ' ideaArt' + tintOf(ttl))}>{img ? <Photo url={img} /> : (it?.url || t.item_url) ? <b aria-hidden="true">{letter}</b> : <span className="ccNoteArt" aria-hidden="true"><PenLine size={22} /></span>}{!img && <span className="ccKind" aria-hidden="true">{(it?.url || t.item_url) ? hostOf(it?.url || t.item_url).replace(/^www\./, '').split('.')[0] : 'Nota'}</span>}</span><span className="ccTitle">{ttl}</span></button>; };
      const askTitleOf = id => [...asks.mine, ...asks.incoming].find(a => a.id === id)?.title;
      const q = ansSearch.trim().toLowerCase();
      const tile = i => { const on = ansItems.includes(i.id); return <button key={i.id} type="button" role="checkbox" aria-checked={on} aria-label={i.title} className={'pickTile' + (on ? ' added' : '')} onClick={() => setAnsItems(v => (on ? v.filter(x => x !== i.id) : [...v, i.id]))}><span className={'ptImg' + (photoUrls[i.image_path] ? '' : ' ptPlain ' + hueFor(i.url ? hostOf(i.url) : i.title))}>{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : (i.url ? <Link2 size={20} /> : <PenLine size={20} />)}{on && <span className="ptCheck"><Check size={14} /></span>}</span><span className="ptTitle">{i.title}</span></button>; };
      const openCard = chatCardId && thoughts.received.find(t => t.id === chatCardId);
      // Real messages plus the ones on their way (hidden once the server copy has arrived).
      const mine = dmWith(p.id).filter(m => m.sender_id === api.me);
      const waiting = pending.filter(x => x.to === p.id && (x.kind || !(!x.failed && mine.some(m => m.body === x.body && new Date(m.created_at) >= new Date(x.at) - 60000))));
      const all = [...rows, ...waiting.map(x => ({ kind: 'msg', key: x.id, from: api.me, at: x.at, m: { id: x.id, body: x.body, media_kind: x.kind, media_ms: x.ms, reply_to: x.reply }, tmp: x }))];
      const day = at => new Date(at).toDateString();
      const dayLabel = at => { const d = new Date(at); const now = new Date(); if (day(d) === day(now)) return 'Oggi'; if (day(d) === day(Date.now() - 86400000)) return 'Ieri'; const l = d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }); return l.charAt(0).toUpperCase() + l.slice(1); };
      const clock = at => new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      // Messages from the same person within five minutes read as one group, with one time at the end.
      const near = (x, y) => x && y && x.from === y.from && day(x.at) === day(y.at) && Math.abs(new Date(y.at) - new Date(x.at)) < 300000 && x.kind !== 'ask' && y.kind !== 'ask';
      return <main className="chatPage">
        <button type="button" className="chatMeta chatWho" onClick={() => openFriend(p)}><span className="av" aria-hidden="true">{face(p)}</span><strong>{nameOf(p)}</strong><span className="cwSub"><u>Apri il profilo</u></span></button>
        {(() => { const w = whereOf(p.id); const mine = whereOf(api.me); return <>
          {w && <div className={'friendWhere ' + (w.mode === 'going' ? 'going' : 'here')}><span className="fwIcon" aria-hidden="true">{w.mode === 'going' ? <Plane size={18} /> : <MapPin size={18} />}</span><span className="fwText"><strong>{whereText(w, firstName(p))}</strong><small>{givenLine(p, w.place)}</small></span><button type="button" className={'pill small ' + (givenLine(p, w.place).startsWith('Hai già') ? 'outline' : 'dark')} aria-label="Consiglia un posto" onClick={() => adviseTo(p, w.place)}>{givenLine(p, w.place).startsWith('Hai già') ? 'Un altro' : 'Consiglia'}</button></div>}
          {mine && <p className="myWhereNote">{firstName(p)} vede che {mine.mode === 'here' ? `sei a ${mine.place}` : `vai a ${mine.place}`}.</p>}
        </>; })()}
        {!chatsReady && <div className="chatSkel" aria-busy="true" aria-label="Carico la conversazione"><i /><i /><i /></div>}
        {all.map((r, k) => { const me = r.from === api.me; const prev = all[k - 1], next = all[k + 1];
          const cont = near(prev, r), more = near(r, next); const when = clock(r.at);
          const sep = (!prev || day(prev.at) !== day(r.at)) && <div key={`d-${r.key}`} className="daySep" role="separator"><span>{dayLabel(r.at)}</span></div>;
          const cls = 'msg ' + (me ? 'me' : 'them') + (cont ? ' cont' : '') + (more ? ' more' : '') + (r.tmp ? (r.tmp.failed ? ' failed' : ' sending') : '') + (k === all.length - 1 && Date.now() - new Date(r.at) < 15000 ? ' arrive' : '');
          if (r.kind === 'msg') return [sep, <div key={r.key} id={`m-${r.m.id}`} className={cls}><div className="msgBody">{msgTop(r.m, chats.messages, id => (id === api.me ? 'Tu' : first))}{r.m.media_kind === 'photo' ? photoBubble(r, me, first, r.tmp ? {} : holdPress(r.m, p, false))
              : r.m.media_kind === 'audio' ? <div className="bubble audioBubble" {...(r.tmp ? {} : holdPress(r.m, p, false))}><AudioNote url={r.tmp?.preview || mediaUrls[r.m.media_path]} ms={r.m.media_ms} seed={r.m.media_path || r.m.id} /></div>
              : <div className="bubble" {...(r.tmp ? {} : holdPress(r.m, p, false))}>{linkify(r.m.body)}</div>}{!r.tmp && msgReacts(r.m, false, p)}{!r.tmp && inviteActs(r.m.id, p)}{r.tmp?.failed ? <small className="msgWho msgErr">Non inviato · <button type="button" className="retry" onClick={() => deliver(r.tmp)}>Riprova</button></small> : r.tmp ? <small className="msgWho">Invio…</small> : !more && <small className="msgWho">{when}</small>}</div></div>];
          if (r.kind === 'ask') return [sep, <div key={r.key} className={cls}><div className="msgBody"><small className="msgWho askNote"><Lightbulb size={12} className="inline" /> {me ? (r.a.recipients.length > 1 ? `Hai chiesto a ${r.a.recipients.map(firstName).join(', ')}` : 'Hai chiesto un consiglio') : `${first} ti chiede un consiglio`}</small><div className="bubble askBubble"><strong>{r.a.title}</strong>{r.a.note && <span>{r.a.note}</span>}{r.a.place && <small><MapPin size={12} className="inline" /> {me ? 'Eri' : `${first} è`} a {r.a.place}</small>}</div>
            {!me && !answeredBy(r.a.id).length && <button type="button" className="pill small outline answerAsk" onClick={() => { setReplyAsk(r.a.id); setAttachCol(null); setAnsSearch(''); setAttachOpen(true); }}><Plus size={14} /> Rispondi con le tue scoperte</button>}
            <small className="msgWho">{when}</small></div></div>];
          return [sep, <div key={r.key} className={cls}><div className="msgBody">{r.ts[0].ask_id && askTitleOf(r.ts[0].ask_id) && <small className="msgWho askNote">Per «{askTitleOf(r.ts[0].ask_id)}»</small>}<div className="chatRail">{r.ts.map(card)}</div>{r.ts[0].message && <div className="bubble">{r.ts[0].message}</div>}{!me && (k => k && <button type="button" className="takeAll" disabled={busy} onClick={() => takeAll(k)}><Plus size={17} aria-hidden="true" /> Salva {k.list.length === r.ts.length ? 'tutti' : `gli altri ${k.list.length}`} in «{k.city}»</button>)(takeable(r.ts))}{!more && <small className="msgWho">{r.ts.length} {r.ts.length === 1 ? 'scoperta' : 'scoperte'} · {when}</small>}</div></div>];
        })}
        {chatsReady && !all.length && <div className="chatEmpty"><p>Inizia la conversazione con {first}: una scoperta, un consiglio o due parole.</p><div className="ceActions"><button type="button" className="pill small outline" onClick={() => { setAttachCol(null); setAnsSearch(''); setAttachOpen(true); }}><Plus size={15} /> Una scoperta</button><button type="button" className="pill small outline" onClick={() => { setChatAsk(true); setAskWhat(''); }}><Lightbulb size={15} /> Un consiglio</button><button type="button" className="pill small outline" onClick={() => document.querySelector('.chatBar textarea')?.focus()}><PenLine size={15} /> Due parole</button></div></div>}
        <div className="chatComposer">
          {mentionBox(ansDraft, setAnsDraft, true)}{replyBar(false)}
          {ansItems.length > 0 && <div className="chatTray">{ansItems.map(id => { const i = items.find(x => x.id === id); return i && <span key={id} className="trayChip">{thumb(i)}<span className="trayT">{i.title}</span><button type="button" aria-label={`Togli ${i.title}`} onClick={() => setAnsItems(v => v.filter(x => x !== id))}><X size={12} /></button></span>; })}</div>}
          {ansItems.length > 0 && open && <button type="button" className={'replyTo' + (reply ? ' on' : '')} aria-pressed={!!reply} onClick={() => setReplyAsk(reply ? null : open.id)}><Lightbulb size={13} /> {reply ? `Risposta a «${reply.title}»` : `Rispondi a «${open.title}»`}</button>}
          {chatAsk && <div className="askInChat">
            <small><Lightbulb size={12} className="inline" /> Chiedi un consiglio a {first}</small>
            <div className="askWhere">{askPlace
              ? <><button type="button" className="hereNow" aria-label={`Sei a ${askPlace}`} disabled={hereBusy} onClick={() => locateMe()}><MapPin size={14} aria-hidden="true" /> {hereBusy ? 'Cerco dove sei…' : `Sei a ${askPlace}`}</button><button type="button" className="askWhereOff" onClick={() => setAskPlace('')}>Togli</button><span className="askWhereHint">{first} vede solo la città</span></>
              : <><button type="button" className="hereAdd" disabled={hereBusy} onClick={() => locateMe()}><MapPin size={14} aria-hidden="true" /> {hereBusy ? 'Cerco dove sei…' : 'Aggiungi dove sei'}</button><span className="askWhereHint">Per consigli sul posto: {first} vedrà solo la città</span></>}</div>
            <div className="askChips" role="group" aria-label="Cosa cerchi">{ASK_INTENTS.map(([k, e, l]) => <button key={k} type="button" className={'askChip' + (askWhat === k ? ' on' : '')} aria-pressed={askWhat === k} onClick={() => setAskWhat(w => (w === k ? '' : k))}><span aria-hidden="true">{e}</span> {l}</button>)}</div>
            {chatAskQ && <p className="askPreview"><small>Chiederai</small><strong>«{chatAskQ}»</strong></p>}
          </div>}
          {!chatAsk && !ansItems.length && ranked.length > 0 && <div className="chatSuggest"><small><Sparkle size={12} className="inline" /> {reply.place ? `I tuoi posti a ${reply.place}` : `Per «${reply.title}»`}</small><div className="suggestRow">{ranked.slice(0, 8).map(i => <button key={i.id} type="button" className="suggestChip" aria-label={`Allega ${i.title}`} onClick={() => setAnsItems(v => [...v, i.id])}>{thumb(i)}<span>{i.title}</span><Plus size={14} aria-hidden="true" /></button>)}</div></div>}
          {rec ? <div className="recBar" role="group" aria-label="Registrazione del messaggio vocale">
            <button type="button" className="recCancel" aria-label="Annulla il messaggio vocale" onClick={() => stopRec(false)}><Trash2 size={19} /></button>
            <span className="recDot" aria-hidden="true" /><span className="recTime" aria-live="off">{fmtSecs(rec.now - rec.start)}</span>
            <span className="recWave" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => { const v = rec.levels[rec.levels.length - 24 + k]; return <i key={k} style={{ height: `${v == null ? 8 : Math.max(8, Math.min(100, v * 260))}%` }} />; })}</span>
            <small className="recHint">Max 2:00</small>
            <button type="button" className="composerSend ready recSend" aria-label="Manda il messaggio vocale" onClick={() => stopRec(true)}><ArrowUp size={18} strokeWidth={2.2} /></button>
          </div> :
          <form className={'composer chatBar' + (chatAsk ? ' asking' : '')} onSubmit={e => { e.preventDefault(); const ta = e.currentTarget.querySelector('textarea'); if (ta) ta.style.height = ''; if (chatAsk) sendChatAsk(p); else sendChat(p); }}>
            {chatAsk ? <button type="button" className="attachBtn askBtn on" aria-label="Annulla la richiesta di consiglio" onClick={() => { setChatAsk(false); setAskWhat(''); }}><X size={18} /></button>
              : <button type="button" className="attachBtn" aria-label="Allega" aria-expanded={plusMenu} onClick={() => setPlusMenu(true)}><Plus size={20} /></button>}
            <textarea rows={1} aria-label={chatAsk ? 'La tua richiesta' : 'Scrivi un messaggio'} enterKeyHint="send" autoCapitalize="sentences" placeholder={chatAsk ? (askPlace ? `Cosa cerchi a ${askPlace}?` : 'Dove vai? Cosa cerchi?') : `Scrivi a ${first}`} value={ansDraft} onChange={e => { setAnsDraft(e.target.value); const t = e.target; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 132)}px`; }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
            {!chatAsk && !ansDraft.trim() && <button type="button" className="inCam" aria-label="Manda una foto" aria-expanded={!!photoMenu} onClick={() => setPhotoMenu({ target: { to: p.id }, label: first, who: p })}><Camera size={20} strokeWidth={1.8} /></button>}
            {!chatAsk && !ansDraft.trim() && !ansItems.length
              ? <button type="button" className="composerSend micBtn" aria-label="Registra un messaggio vocale" onClick={() => startRec({ to: p.id })}><Mic size={19} strokeWidth={2} /></button>
              : <button type="submit" className={'composerSend' + ((chatAsk ? chatAskQ : (ansDraft.trim() || ansItems.length)) ? ' ready' : '')} aria-label={chatAsk ? 'Chiedi' : 'Manda'} disabled={busy || (chatAsk ? !chatAskQ : (!ansDraft.trim() && !ansItems.length))}><ArrowUp size={18} strokeWidth={2.2} /></button>}
          </form>}
        </div>
        {plusMenu && createPortal(<div className="app photoLayer"><div className="overlay" role="presentation" onClick={() => setPlusMenu(false)}><div className="modal sheet actionSheet plusSheet" role="dialog" aria-modal="true" aria-label="Allega" onClick={e => e.stopPropagation()}>
          <div className="sheetGrab" aria-hidden="true" />
          <div className="asGroup">
            <button type="button" className="asRow asRich" aria-label="Manda scoperte dalle tue raccolte" onClick={() => { setPlusMenu(false); setAttachCol(null); setAnsSearch(''); setAttachOpen(true); }}><span className="asIc"><Library size={20} /></span><span><strong>Manda una scoperta</strong><small>Un posto, un link, una nota dalle tue raccolte</small></span></button>
            <button type="button" className="asRow asRich" aria-label="Chiedi un consiglio" onClick={() => { setPlusMenu(false); setChatAsk(true); setAskWhat(''); }}><span className="asIc"><Lightbulb size={20} /></span><span><strong>Chiedi un consiglio</strong><small>{first} ti risponde con i suoi posti</small></span></button>
            <button type="button" className="asRow asRich" aria-label="Foto" onClick={() => { setPlusMenu(false); setPhotoMenu({ target: { to: p.id }, label: first, who: p }); }}><span className="asIc"><ImageIcon size={20} /></span><span><strong>Foto</strong><small>Scatta ora o scegli dalla libreria</small></span></button>
            <button type="button" className="asRow asRich" aria-label="Crea un gruppo" onClick={() => { setPlusMenu(false); openNewChat('group', [p.id]); }}><span className="asIc"><UsersRound size={20} /></span><span><strong>Crea un gruppo</strong><small>Con {first} e chi vuoi tu</small></span></button>
          </div>
          <button type="button" className="asCancel" onClick={() => setPlusMenu(false)}>Annulla</button>
        </div></div></div>, document.body)}
        {openCard && <div className="overlay" role="presentation" onClick={() => setChatCardId(null)}><div className="modal sheet" role="dialog" aria-modal="true" aria-label={openCard.item?.title || openCard.item_title} onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setChatCardId(null)}><X /></button>{receivedCard(openCard, { grouped: true })}</div></div>}
        {attachOpen && createPortal(<div className="app photoLayer"><div className="overlay" role="presentation" onClick={() => setAttachOpen(false)}><div className="modal sheet tall attachSheet" role="dialog" aria-modal="true" aria-label="Manda le tue scoperte" onClick={e => e.stopPropagation()}>
          <div className="attachHead">{attachCol ? <button type="button" className="textlink backLink" onClick={() => setAttachCol(null)}><ChevronLeft size={16} /> Raccolte</button> : <strong>Manda a {first}</strong>}<button className="close" aria-label="Chiudi" onClick={() => setAttachOpen(false)}><X /></button></div>
          {attachCol ? (() => { const c = collectionRows.find(x => x.id === attachCol); const its = items.filter(i => i.collection_id === attachCol); const all = its.length > 0 && its.every(i => ansItems.includes(i.id));
            return <><h3 className="attachTitle">{c?.name}</h3><button type="button" className={'pill wide ' + (all ? 'outline' : 'dark')} onClick={() => setAnsItems(v => (all ? v.filter(id => !its.some(i => i.id === id)) : [...new Set([...v, ...its.slice(0, 30).map(i => i.id)])]))}>{all ? 'Togli tutta la raccolta' : `Tutta la raccolta · ${Math.min(its.length, 30)}`}</button><div className="pickGrid">{its.map(tile)}</div></>; })()
            : <>
              <div className="search"><Search size={19} /><input aria-label="Cerca nelle tue scoperte" placeholder="Cerca nelle tue scoperte" value={ansSearch} onChange={e => setAnsSearch(e.target.value)} /></div>
              <form className="composer newLink" onSubmit={e => { e.preventDefault(); attachNewLink(); }}><Link2 size={17} aria-hidden="true" /><input aria-label="Una nuova scoperta da un link" autoCapitalize="none" placeholder="Nuova scoperta: incolla un link" value={attachLink} onChange={e => setAttachLink(e.target.value)} /><button type="submit" className="composerSend" aria-label="Aggiungi il link" disabled={busy || !attachLink.trim()}><Plus size={17} /></button></form>
              {q && (() => { const hits = items.filter(i => [i.title, i.note, i.url, i.category, i.collection].join(' ').toLowerCase().includes(q)); return hits.length ? <div className="pickGrid">{hits.map(tile)}</div> : <p className="attachNone">Nessuna tua scoperta parla di «{ansSearch.trim()}». Scegline una dalle raccolte qui sotto, oppure incolla un link.</p>; })()}
              {(!q || !items.some(i => [i.title, i.note, i.url, i.category, i.collection].join(' ').toLowerCase().includes(q))) && <>
                {reply && rankFor(reply).length > 0 && <><div className="pickLabel"><Sparkle size={13} /> Per «{reply.title}»</div><div className="pickGrid">{rankFor(reply).map(tile)}</div></>}
                <div className="pickLabel">Le tue raccolte</div>
                <div className="colList">{collectionRows.map(c => { const its = items.filter(i => i.collection_id === c.id); if (!its.length) return null; const nSel = its.filter(i => ansItems.includes(i.id)).length; return <button key={c.id} type="button" className="friendRow colRow" onClick={() => setAttachCol(c.id)}>{fan(collectionTiles(c), 'mini')}<span className="frText"><strong>{c.name}</strong><small>{its.length} {its.length === 1 ? 'scoperta' : 'scoperte'}{nSel ? ` · ${nSel} ${nSel === 1 ? 'scelta' : 'scelte'}` : ''}</small></span><ChevronRight size={18} className="frGo" aria-hidden="true" /></button>; })}</div>
                {!items.length && <div className="empty compact">Salva qui ciò che ti ispira: incolla un link qui sopra e non lo perderai più.</div>}
              </>}
            </>}
          <div className="attachFoot"><div className="wizSwitches"><Toggle checked={ansSave} onChange={setAnsSave} label={`${first} può salvarne una copia`} /><Toggle checked={ansAi} onChange={setAnsAi} label="Può usarle con l'AI" /></div><button type="button" className="pill dark wide" onClick={() => setAttachOpen(false)}>{ansItems.length ? `Allega ${ansItems.length}` : 'Fatto'}</button></div>
        </div></div></div>, document.body)}
      </main>;
    })()}

    {screen === 'thought' && <main>
      {(() => {
        const external = !social || !accepted.length || recipientId === '__external';
        const to = accepted.find(c => c.other.id === recipientId)?.other;
        const who = external ? (recipient.trim() || 'questa persona') : firstName(to);
        if (forDone) return doneView({ title: forDone === 'out' ? 'Condiviso.' : 'Fatto.', text: forDone === 'out' ? `Hai condiviso “${selected?.title || 'il tuo ricordo'}” con un'altra app.` : `${who} ora può vedere “${selected?.title || 'il tuo ricordo'}”. Resta nella tua raccolta: puoi toglierglielo quando vuoi.`, actions: <><button className="pill dark wide" onClick={() => startMoreForYou()}>Apri un altro ricordo</button><button className="pill outline wide" onClick={() => setScreen('circle')}>Torna a Your Circle</button></> });
        const q = forSearch.trim().toLowerCase();
        const pickable = items.filter(i => !q || [i.title, i.note, i.url].join(' ').toLowerCase().includes(q));
        const total = 3;
        return <>
          {forStep === 1 && wizard({ n: 1, total, question: 'Quale scoperta vuoi mandare?', hint: 'Scegli tra le tue scoperte.', canNext: !!selected, onNext: () => setForStep(2), children: <>
            <div className="search"><Search size={19} /><input aria-label="Cerca nel tuo archivio" placeholder="Cerca nella tua raccolta..." value={forSearch} onChange={e => setForSearch(e.target.value)} /></div>
            <div className="pickGrid">{pickable.map(i => <button key={i.id} type="button" role="radio" aria-checked={selected?.id === i.id} aria-label={i.title} className={'pickTile' + (selected?.id === i.id ? ' added' : '')} onClick={() => setSelected(i)}><span className={'ptImg' + (photoUrls[i.image_path] ? '' : ' ptPlain ' + hueFor(i.url ? hostOf(i.url) : i.title))}>{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : (i.url ? <Link2 size={20} /> : <PenLine size={20} />)}{selected?.id === i.id && <span className="ptCheck"><Check size={14} /></span>}</span><span className="ptTitle">{i.title}</span></button>)}</div>
            {!pickable.length && <div className="empty compact">{items.length ? 'Nessun risultato.' : 'La tua raccolta è vuota: salva prima qualcosa dalla home.'}</div>}</> })}
          {forStep === 2 && wizard({ n: 2, total, question: 'A quale amico?', hint: social && accepted.length ? 'Solo questa persona potrà vederlo, finché vuoi tu.' : 'Non hai ancora amici su morethere: per ora puoi mandarlo con un\'altra app. Gli amici si aggiungono da Your Circle.', canNext: external ? true : !!recipientId, onBack: forStart >= 2 ? undefined : () => setForStep(1), onNext: () => setForStep(3), children: <>
            {selected && <div className="chosenItem">{photoUrls[selected.image_path] ? <Photo className="rowthumb" url={photoUrls[selected.image_path]} alt="" /> : <span className="chosenIcon">{selected.url ? <Link2 size={18} /> : <PenLine size={18} />}</span>}<span><strong>{selected.title}</strong><small>{selected.url || selected.note}</small></span><button className="textlink" onClick={() => setForStep(1)}>Cambia</button></div>}
            {social && peoplePicker([recipientId], id => (id === '__external' ? shareOut() : setRecipientId(id)), { external: true, add: false })}
            <p className="wizNote">Tocca <strong>Fuori app</strong> per mandarlo con WhatsApp, Instagram, Mail o qualsiasi altra app.</p></> })}
          {forStep === 3 && wizard({ n: 3, total, question: 'Vuoi aggiungere una dedica?', hint: `«${selected?.title || 'La tua scoperta'}» per ${who}. Due parole bastano, o lasciala vuota.`, onBack: forStart >= 3 ? undefined : () => setForStep(2), onNext: sendThought, nextLabel: external ? 'Condividi con un\'altra app' : `Apri a ${who}`, children: <>
            <textarea id="msg" aria-label="LA TUA DEDICA" rows="4" maxLength={1000} placeholder="Ho visto questo e ho pensato subito a te..." value={message} onChange={e => setMessage(e.target.value)} />
            {!external && <div className="wizSwitches"><Toggle checked={thoughtSave} onChange={setThoughtSave} label={`${who} può salvarne una copia`} hint="Altrimenti lo vede nella tua raccolta, sempre aggiornato." /><Toggle checked={thoughtAi} onChange={setThoughtAi} label="Può usarlo con l'AI" hint="Per esempio per chiedere consigli a un assistente AI." /></div>}</> })}
        </>;
      })()}</main>}

    {screen === 'settings' && <main>
      {social ? (() => {
        const target = accepted.find(c => c.other.id === shareTarget)?.other;
        const who = firstName(target);
        const existing = circle.sharesOut.find(x => x.grantee_id === shareTarget);
        const chosenNames = collectionRows.filter(c => shareCollections.includes(c.id)).map(c => c.name);
        if (meDone) return doneView({ title: 'Fatto.', text: `${who} è nella tua raccolta: vede ${shareMode === 'all' ? 'tutto' : chosenNames.join(', ')}. Puoi toglierlo quando vuoi.`, actions: <><button className="pill dark wide" onClick={() => target && openFriend(target)}>Vai alla pagina di {who}</button><button className="pill outline wide" onClick={() => setScreen('circle')}>Torna a Your Circle</button></> });
        return <>
          {meStep === 1 && <div className="wiz">
            <div className="wizTop"><span className="wizCount">1 di 2</span><span className="wizBar" aria-hidden="true"><i className="on" /><i /></span></div>
            <h2 className="wizQ">Con chi condividi le tue raccolte?</h2><p className="wizHint">{accepted.length ? 'Tocca un amico per scegliere cosa vede.' : 'Prima aggiungi un amico: tocca Aggiungi.'}</p>
            <div className="shareList">
              {[...accepted].sort((x, y) => Number(!!circle.sharesOut.find(s => s.grantee_id === y.other.id)) - Number(!!circle.sharesOut.find(s => s.grantee_id === x.other.id))).map(c => { const sh = circle.sharesOut.find(x => x.grantee_id === c.other.id); const line = sh ? `${sh.scope === 'all' ? 'Vede tutto' : `Vede ${collectionRows.filter(r => sh.collection_ids.includes(r.id)).map(r => r.name).join(', ')}`} · ${sh.can_save ? 'può salvare' : 'solo guarda'}` : 'Non vede ancora le tue raccolte';
                return <button key={c.other.id} type="button" className={'shareRow' + (sh ? ' on' : '')} aria-label={`${nameOf(c.other)}: ${line}`} onClick={() => { pickShareTarget(c.other.id); setMeStep(2); }}>
                  <span className="av" aria-hidden="true">{face(c.other)}{sh && <span className="avCheck"><Check size={12} /></span>}</span>
                  <span className="frText"><strong>{nameOf(c.other)}</strong><small>{line}</small></span>
                  {sh ? <ChevronRight size={18} className="frGo" aria-hidden="true" /> : <span className="shareAdd" aria-hidden="true"><Plus size={16} /></span>}
                </button>; })}
              <button type="button" className="shareRow addRow" onClick={() => setShowAddPerson(true)}><span className="av" aria-hidden="true"><Plus size={20} /></span><span className="frText"><strong>Aggiungi un amico</strong><small>Cercalo per nome o mandagli un invito</small></span></button>
            </div>
          </div>}
          {meStep === 2 && wizard({ n: 2, total: 2, question: `Cosa può vedere ${who}?`, canNext: shareMode === 'all' || shareCollections.length > 0, onBack: () => setMeStep(1), onNext: saveShare, nextLabel: existing ? 'Salva le modifiche' : `Aggiungi ${who}`, children: <>{existing && <button type="button" className="textlink danger stopShare" disabled={busy} onClick={async () => { await revokeShare(shareTarget); setMeStep(1); }}>Smetti di condividere con {who}</button>}
            <div className="opts" role="radiogroup">{option({ on: shareMode === 'item', title: 'Solo alcune raccolte', desc: 'Scegli tu quali.', onClick: () => setShareMode('item') })}{option({ on: shareMode === 'all', title: 'Tutto', desc: 'Tutte le tue raccolte, anche quelle nuove.', onClick: () => setShareMode('all') })}</div>
            {shareMode === 'item' && <><div className="ixCap subCap">Quali raccolte?</div><div className="opts">{collectionRows.map(c => { const n = items.filter(i => i.collection_id === c.id).length; return option({ key: c.id, multi: true, art: fan(collectionTiles(c), 'mini'), on: shareCollections.includes(c.id), title: c.name, desc: `${n} ${n === 1 ? 'scoperta' : 'scoperte'}`, onClick: () => setShareCollections(v => (v.includes(c.id) ? v.filter(x => x !== c.id) : [...v, c.id])) }); })}</div></>}
            <div className="wizSwitches"><Toggle checked={permission === 'save'} onChange={v => setPermission(v ? 'save' : 'view')} label={`${who} può salvarne una copia`} hint="Altrimenti le vede soltanto, sempre aggiornate." /><Toggle checked={shareAi} onChange={setShareAi} label="Può usarle con l'AI" hint="Per esempio per chiedere consigli a un assistente AI." /></div></> })}
          <p className="hint"><ShieldCheck size={13} className="inline" /> Solo gli amici che aggiungi vedono le tue raccolte. Puoi toglierli quando vuoi.</p></>;
      })()
        : <div className="panel"><label>Accesso</label><div className="choices"><button className={shareMode === 'item' ? 'chosen' : ''} onClick={() => setShareMode('item')}>Alcune raccolte</button><button className={shareMode === 'all' ? 'chosen' : ''} onClick={() => setShareMode('all')}>Tutto il mio archivio</button></div>{signInHint}<button className="pill dark wide" onClick={copyInvite}><Copy size={18} /> Copia riepilogo</button></div>}</main>}

    {screen === 'profile' && profileDraft && <main className="profilePage">
      <section className="igHead">
        <div className="igTop profileHero"><span className="avatarEdit">{enlargeable(profile) ? <button className="faceBtn" aria-label="Ingrandisci la tua foto" onClick={() => enlarge(profile)}><span className="av big" aria-hidden="true">{face(profile)}</span></button> : <button className="faceBtn" aria-label="Aggiungi una foto profilo" disabled={busy} onClick={() => avatarInput.current?.click()}><span className="av big" aria-hidden="true">{face(profile)}</span></button>}<button className="avatarBadge" aria-label={profile?.avatar_path ? 'Cambia foto profilo' : 'Aggiungi una foto profilo'} disabled={busy} onClick={() => avatarInput.current?.click()}><Camera size={15} /></button></span><input ref={avatarInput} type="file" accept="image/*" hidden aria-hidden="true" data-testid="avatar-input" onChange={onAvatarChosen} />
          <div className="idStats">
          <button type="button" onClick={() => goTab('home')}><b>{items.length}</b><small>{items.length === 1 ? 'scoperta' : 'scoperte'}</small></button>
          <button type="button" onClick={() => { setFriendSearch(''); setScreen('friends'); }}><b>{accepted.length}</b><small>{accepted.length === 1 ? 'amico' : 'amici'}</small></button>
          <button type="button" onClick={() => { setSpaceSearch(''); setScreen('worlds'); }}><b>{activeSpaces.length}</b><small>{activeSpaces.length === 1 ? 'spazio' : 'spazi'}</small></button>
        </div>
        </div>
        <h1 className="igName">{profile?.display_name}</h1>
        <p className="igHandle">@{profile?.handle}</p>
        {profile?.subtitle ? <p className="igBio">{profile.subtitle}</p> : <button type="button" className="idBioAdd" onClick={() => setEditOpen(true)}>+ Aggiungi due parole su di te</button>}
        <div className="igActs">
          <button className={'pill ' + (editOpen ? 'dark' : 'outline')} aria-expanded={editOpen} onClick={() => setEditOpen(v => !v)}>{editOpen ? 'Chiudi modifica' : 'Modifica profilo'}</button>
          {social && <button type="button" className="pill outline" disabled={busy} onClick={copyInvite}>Invita amici</button>}
          <button type="button" className="pill outline igIcon" aria-label="Cosa vedono di te" onClick={() => startMoreOfMe()}><Eye size={18} /></button>
        </div>
      </section>
      {editOpen && <>
      <div className="panel photoPanel"><span className="setLabel"><strong>Foto profilo</strong><small>La vedono solo le persone del tuo Circle e chi condivide uno spazio con te.</small></span><div className="avatarLinks"><button type="button" className="pill small outline" disabled={busy} onClick={() => avatarInput.current?.click()}><Camera size={14} /> {profile?.avatar_path ? 'Cambia foto' : 'Aggiungi una foto'}</button>{profile?.avatar_path && <button type="button" className="textlink danger" disabled={busy} onClick={removeAvatar}>Togli</button>}</div></div>
      <div className="panel"><div className="nameRow"><div><label htmlFor="pn">Nome</label><input id="pn" maxLength={40} autoComplete="given-name" value={profileDraft.first_name} onChange={e => setProfileDraft({ ...profileDraft, first_name: e.target.value })} /></div><div><label htmlFor="pl">Cognome</label><input id="pl" maxLength={40} autoComplete="family-name" value={profileDraft.last_name} onChange={e => setProfileDraft({ ...profileDraft, last_name: e.target.value })} /></div></div><label htmlFor="ph">Nome utente</label><input id="ph" maxLength={31} autoCapitalize="none" autoCorrect="off" value={profileDraft.handle} onChange={e => setProfileDraft({ ...profileDraft, handle: e.target.value })} /><label htmlFor="ps">Di cosa ti occupi</label><input id="ps" maxLength={120} placeholder="Travel · Food · Architecture" value={profileDraft.subtitle} onChange={e => setProfileDraft({ ...profileDraft, subtitle: e.target.value })} /><button className="pill dark wide" disabled={busy || !profileDirty} onClick={saveProfile}><Check size={18} /> {profileDirty ? 'Salva' : 'Salvato'}</button></div>
      <p className="hint">Nome e nome utente servono agli amici per trovarti quando ti cercano. La descrizione la vedono solo le persone del tuo Circle e degli spazi condivisi.</p>
      </>}
      <button type="button" className={'setsToggle dashToggle' + (dashOpen ? ' on' : '')} aria-expanded={dashOpen} onClick={() => { setDashOpen(v => !v); if (!spendRows && social) api.loadMySpending?.().then(r => setSpendRows(r || [])).catch(() => setSpendRows([])); }}>
        <span className="stIco" aria-hidden="true"><BarChart3 size={19} /></span><span className="stTxt"><strong>Dashboard</strong><small>Le tue statistiche: scoperte, amici, mete, spese</small></span><ChevronDown size={19} className="stChev" aria-hidden="true" />
      </button>
      {dashOpen && <React.Suspense fallback={null}><Dashboard me={api.me} items={items} collections={collections} friends={accepted.map(c => ({ id: c.other?.id, name: c.other?.display_name || '' })).filter(f => f.id)} spaces={worlds} messages={chats.messages || []} thoughts={thoughts} going={whereabouts[api.me] || null} expenses={spendRows || []} memory={{ log: memLog, photo: i => photoUrls[i.image_path], placeOf: i => i.town?.split(',')[0] || whereIsIt(i), whoOf: i => { const p = originOf(i); return p ? firstName(p) : ''; }, onMet: markMet, onOpen: i => { setSelected(i); setEdit(null); setScreen('detail'); } }} /></React.Suspense>}
      <button type="button" className={'setsToggle' + (setsOpen ? ' on' : '')} aria-expanded={setsOpen} onClick={() => setSetsOpen(v => !v)}>
        <span className="stIco" aria-hidden="true"><Settings size={19} /></span><span className="stTxt"><strong>Impostazioni</strong><small>Compleanno, privacy, dati, aiuto</small></span><ChevronDown size={19} className="stChev" aria-hidden="true" />
      </button>
      {setsOpen && <div className="setsBody">
      <div className="setGroup"><div className="setHead">Preferenze</div>
        <div className="setRow"><span className="setLabel withIcon"><i className="setIco hueOchre" aria-hidden="true"><CalendarDays size={18} strokeWidth={1.6} /></i><span>Compleanno<small>Lo vedono i tuoi amici</small></span></span><input id="pb" type="date" aria-label="COMPLEANNO" value={profile?.birthday || ''} onChange={e => saveBirthday(e.target.value)} /></div>
        <div className="setRow toggleRow"><Toggle checked={!!profile?.share_wishes} onChange={async v => { const p = await run(() => api.setShareWishes(v), v ? 'I tuoi amici ora vedono i tuoi desideri' : 'Desideri nascosti agli amici'); if (p) setProfile(p); }} icon={<span className="setIco hueTerra" aria-hidden="true"><Gift size={18} strokeWidth={1.6} /></span>} label="Idee regalo" hint="Gli amici vedono cosa ti piacerebbe ricevere" /></div>
        <div className="setRow toggleRow"><Toggle checked={soundOn} onChange={v => { setSoundOn(v); try { localStorage.setItem('mt-sound', v ? 'on' : 'off'); } catch { /* private mode */ } if (v) play('joined'); }} icon={<span className="setIco hueSky" aria-hidden="true"><Bell size={18} strokeWidth={1.6} /></span>} label="Suoni" hint="Un piccolo suono per amicizie e inviti" /></div>
      </div>
      {social && push !== 'no' && <div className="setGroup"><div className="setHead">Notifiche</div>
        <div className="setRow toggleRow"><Toggle checked={push === 'on'} onChange={v => (v ? pushOn() : pushOff())} icon={<span className="setIco hueSky" aria-hidden="true"><BellRing size={18} strokeWidth={1.6} /></span>} label="Su questo telefono" hint={push === 'denied' ? 'Sono bloccate: tocca per riattivarle' : 'Anche con l’app chiusa. Mai il testo dei messaggi'} /></div>
        {push === 'on' && PUSH_KINDS.map(([k, label]) => <div key={k} className="setRow toggleRow sub"><Toggle checked={!pushMute.includes(k)} onChange={async v => { const next = v ? pushMute.filter(x => x !== k) : [...pushMute, k]; setPushMute(next); if (await run(() => setMuted(api, next)) === undefined) setPushMute(pushMute); }} label={label} /></div>)}
      </div>}
      <div className="setGroup"><div className="setHead">Privacy e sicurezza</div>
        <button type="button" className="setRow" onClick={() => startMoreOfMe()}><span className="setLabel withIcon"><i className="setIco hueSky" aria-hidden="true"><Eye size={17} /></i><span>Cosa vedono di te<small>Raccolte e permessi per ogni amico</small></span></span><ChevronRight size={18} className="frGo" /></button>
        <button type="button" className="setRow" onClick={async () => { setBlockedList([]); const l = await run(() => api.listBlocked()); setBlockedList(l || []); }}><span className="setLabel withIcon"><i className="setIco hueSky" aria-hidden="true"><Ban size={17} /></i><span>Persone bloccate<small>Chi hai bloccato non può scriverti né trovarti</small></span></span><ChevronRight size={18} className="frGo" /></button>
        {social && <button className="setRow" onClick={openBring}><span className="setLabel withIcon"><i className="setIco hueSky" aria-hidden="true"><FolderPlus size={17} /></i><span>Porta qui i tuoi salvati<small>Da Instagram, TikTok, Google Maps o dal browser</small></span></span><ChevronRight size={18} className="frGo" /></button>}
        <button className="setRow" disabled={busy} onClick={downloadData}><span className="setLabel withIcon"><i className="setIco hueSage" aria-hidden="true"><Download size={17} /></i><span>Esporta i miei dati<small>Tutto in un file JSON</small></span></span><ChevronRight size={18} className="frGo" /></button>
      </div>
      <div className="setGroup"><div className="setHead">Aiuto e note legali</div>
        <a className="setRow" href={siteUrl('/support.html')} target="_blank" rel="noopener"><span className="setLabel withIcon"><i className="setIco hueSky" aria-hidden="true"><ShieldCheck size={17} /></i><span>Supporto e regole d'uso</span></span><ChevronRight size={18} className="frGo" /></a>
        <a className="setRow" href={siteUrl('/terms.html')} target="_blank" rel="noopener"><span className="setLabel withIcon"><i className="setIco hueSky" aria-hidden="true"><FileText size={17} /></i><span>Termini di utilizzo</span></span><ChevronRight size={18} className="frGo" /></a>
        <a className="setRow" href={siteUrl('/privacy.html')} target="_blank" rel="noopener"><span className="setLabel withIcon"><i className="setIco hueSage" aria-hidden="true"><KeyRound size={17} /></i><span>Informativa sulla privacy</span></span><ChevronRight size={18} className="frGo" /></a>
      </div>
      <div className="setGroup">
        <button className="setRow center" onClick={() => api.signOut()}><LogOut size={18} /> Esci</button>
        <button className="setRow center danger" onClick={deleteAccount}>Elimina il mio account</button>
      </div>
      </div>}
    </main>}

    {screen === 'friends' && <main>{friendsBody()}</main>}

    {screen === 'advice' && <main className="chatsPage">
      {(() => {
        const friends = accepted.map(c => c.other);
        const rows = friends.map(p => { const tl = chatTimeline(p.id); const x = tl[tl.length - 1]; if (!x) return null;
          const me = x.from === api.me; const pre = me ? 'Tu: ' : '';
          const preview = x.kind === 'msg' ? pre + linkless(x.m.body) : x.kind === 'ask' ? (me ? `Hai chiesto: ${x.a.title}` : `Ti chiede: ${x.a.title}`) : `${pre}${tl.filter(y => y.kind === 'disc' && y.from === x.from && Math.abs(new Date(y.at) - new Date(x.at)) < 120000).length > 1 ? 'alcune scoperte' : `🔗 ${x.t.item?.title || x.t.item_title}`}`;
          const disc = x.kind === 'disc' ? (x.t.item?.title || x.t.item_title || '') : '';
          return { p, last: x.at, preview, fresh: chatUnread(p.id), disc }; }).filter(Boolean).sort((x, y) => (y.last > x.last ? 1 : -1));
        const quiet = friends.filter(p => !rows.some(r => r.p.id === p.id));
        const unreadAll = rows.reduce((n, r) => n + r.fresh, 0);
        const cq = fold(chatQ.trim()); const hit = p => !cq || fold(nameOf(p)).includes(cq) || fold(p.handle || '').includes(cq);
        const said = p => cq && [...dmWith(p.id)].reverse().find(m => !m.media_path && fold(m.body).includes(cq));
        const shown = rows.filter(r => hit(r.p) || said(r.p)).map(r => { const m = !hit(r.p) && said(r.p); return m ? { ...r, preview: (m.sender_id === api.me ? 'Tu: ' : '') + linkless(m.body), last: m.created_at } : r; });
        // In primo piano: the conversation waiting for you (or the latest one); the others follow in one even rhythm.
        const lead = null;
        const rest = shown;
        const rowEl = ({ p, last, preview, fresh, disc }, k) => <button key={p.id} className={'chatRow' + (fresh ? ' unread' : '')} style={{ '--k': k, '--h': hueOf(p) }} aria-label={`Chat con ${nameOf(p)}: ${fresh ? `${fresh} ${fresh === 1 ? 'messaggio nuovo' : 'messaggi nuovi'}, ` : ''}${preview}`} onClick={() => openChat(p)}>
            
            <span className="chatAv" aria-hidden="true"><span className="av">{face(p)}</span></span>
            <span className="frText"><span className="cTop"><strong>{nameOf(p)}</strong><span className="cWhen">{fmtAgo(last)}</span></span><small><span className="cPrev">{preview}</span>{fresh > 0 ? <span className="unreadCount" aria-hidden="true">{fresh > 9 ? '9+' : fresh}</span> : disc && <span className={'chatThumb ' + hueFor(disc)} aria-hidden="true">{[...disc.trim()][0]?.toUpperCase()}</span>}</small></span>
          </button>;
        const today = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
        return <>
          {(() => {
            const groupsNew = activeSpaces.reduce((n, w) => n + (spaceChats.unread[w.id] || 0), 0);
            const outN = friends.filter(p => whereOf(p.id)).length;
            const parts = [
              ['friends', 'Conversazioni', `Conversazioni: ${rows.length}${unreadAll ? `, ${unreadAll} da leggere` : ''}`, rows.length, unreadAll],
              ['groups', 'Gruppi', `Gruppi: ${activeSpaces.length}${groupsNew ? `, ${groupsNew} da leggere` : ''}`, activeSpaces.length, groupsNew],
              ['map', 'Mappa', `Mappa degli amici: ${outN} in giro`, outN, 0],
            ];
            return <nav className="circleSeg hueTerra chatSeg" role="tablist" aria-label="Le tue chat" style={{ '--i': parts.findIndex(x => x[0] === chatTab) }}>
              <span className="csThumb" aria-hidden="true" />
              {parts.map(([id, label, aria, n, badge]) => <button key={id} type="button" role="tab" aria-selected={chatTab === id} aria-label={aria} className={chatTab === id ? 'on' : ''} onClick={() => setChatTab(id)}><span className="csLabel">{label}</span>{n > 0 && <span className="csN">{n}</span>}{badge > 0 && <i className="csDot" aria-hidden="true" />}</button>)}
            </nav>; })()}
          <div key={chatTab} className={'circlePane chatPane ' + chatTab} role="tabpanel">
          {chatTab === 'map' ? (mapOpen && !flatMap && social ? null : mapView(true)) : chatTab === 'groups' ? (() => { const gs = [...activeSpaces].sort((a, b) => String(spaceChats.last[b.id]?.created_at || b.updated_at || '').localeCompare(String(spaceChats.last[a.id]?.created_at || a.updated_at || '')));
            const gOut = []; gs.forEach(w => { const last = spaceChats.last[w.id]; const n = spaceChats.unread[w.id] || 0; if (!last || !n || last.sender_id === api.me) return; const q = isQuestion(last.body);
              gOut.push({ key: 'g' + w.id, kind: q ? 'reply' : 'new', space: w, title: w.name, act: q ? 'Rispondi' : 'Leggi', pri: q ? 4 : 3, at: last.created_at, go: () => openWorld(w, { sec: 'chat' }) }); });
            const gIdle = gs.length ? { icon: <UsersRound size={17} />, title: 'Nei gruppi',
              rows: [{ key: 'last', kind: 'new', space: gs[0], title: `Riprendi «${gs[0].name}»`, act: 'Scrivi', go: () => openWorld(gs[0], { sec: 'chat' }) },
                { key: 'new', kind: 'plan', emoji: <Plus size={18} />, title: 'Nuovo gruppo', act: 'Crea', go: () => openNewChat('group') }] } : null;
            return <>
              {gs.length > 0 && dashBox('groups', groupTodos(gOut, 30), 'Nei gruppi', gIdle)}
              {gs.length ? (() => { const gRow = (w, k, work) => { const last = spaceChats.last[w.id]; const nNew = spaceChats.unread[w.id] || 0; const who = last ? (last.sender_id === api.me ? 'Tu' : firstName(w.others?.find(o => o.user_id === last.sender_id)?.profile || personById(last.sender_id)) || 'Qualcuno') : '';
              const preview = last ? `${who}: ${last.body}` : ((w.others || []).length ? `${(w.others || []).length + 1} persone · scrivete per organizzarvi` : 'Solo tu, per ora · invita qualcuno');
              return <button key={w.id} type="button" className={'chatRow groupRow' + (work ? ' work' : ' fun') + (nNew ? ' unread' : '')} style={{ '--k': k, '--h': hueOf({ id: w.id }) }} aria-label={`Gruppo ${w.name}: ${nNew ? `${nNew} da leggere` : preview}`} onClick={() => openWorld(w, { sec: 'chat' })}>
                
                <span className="chatAv" aria-hidden="true">{(() => { const t = spaceTiles(w)[0]; return <>{t.img ? <span className="av gAv"><img src={t.img} alt="" /></span> : <span className={'av gAv ' + (work ? 'gWork' : hueFor(w.name))}>{[...w.name.trim()][0]?.toUpperCase()}</span>}<i className="gKind">{work ? <Briefcase size={11} /> : <MoreOfUsIcon size={11} />}</i></>; })()}</span>
                <span className="frText"><span className="cTop"><strong>{w.name}</strong><span className="cWhen">{last ? fmtAgo(last.created_at) : ''}</span></span><small><span className="cPrev">{preview}</span>{nNew > 0 && <span className="unreadCount" aria-hidden="true">{nNew > 9 ? '9+' : nNew}</span>}</small></span>
              </button>; };
                const fun = gs.filter(w => w.purpose !== 'lavoro'), work = gs.filter(w => w.purpose === 'lavoro');
                const sec = (list, isW) => list.length > 0 && <section className={'gSec ' + (isW ? 'work' : 'fun') + (dashFold['ch-' + (isW ? 'work' : 'fun')] ? ' folded' : '')} aria-label={isW ? 'Gruppi di lavoro' : 'Gruppi di amici'}>
                  <header className="gsHead"><button type="button" className="gsToggle" aria-expanded={!dashFold['ch-' + (isW ? 'work' : 'fun')]} onClick={() => toggleFold('ch-' + (isW ? 'work' : 'fun'))}><span className="gsIcon" aria-hidden="true">{isW ? <Briefcase size={18} /> : <MoreOfUsIcon size={18} />}</span>
                    <span className="gsText"><strong>{isW ? 'Lavoro' : 'Amici e svago'}</strong><small>{isW ? 'Progetti, scadenze, decisioni' : 'Viaggi, cene, uscite'}</small></span>
                    <span className="gsCount">{list.length}</span><span className="cdMore gsChev" aria-hidden="true"><ChevronDown size={17} /></span></button></header>
                  {!dashFold['ch-' + (isW ? 'work' : 'fun')] && <div className="chatList groupList">{list.map((w, k) => gRow(w, k, isW))}</div>}</section>;
                return <div className="gSecs">{sec(fun, false)}{sec(work, true)}</div>; })()
                : blank(UsersRound, 'Nessun gruppo, per ora', 'Scrivetevi in più persone e organizzate tutto lì.', <button type="button" className="pill dark" onClick={() => openNewChat('group')}><Plus size={16} /> Nuovo gruppo</button>)}
            </>; })() : <>
          {/* No row of faces on top: the same people are in the list right below, and the pencil starts a new chat. */}
          {dashBox('chat', todos(), 'Da fare', rows.length > 0 ? calmChat() : null)}
          {rows.length > 3 && <div className="search chatSearch"><Search size={18} /><input type="search" aria-label="Cerca nelle chat" placeholder="Cerca" value={chatQ} onChange={e => setChatQ(e.target.value)} /></div>}
          <section className={'block chatBlock' + (dashFold['ch-list'] ? ' folded' : '')}>
          {rows.length > 0 && <div className="gsHead frHead convHead"><button type="button" className="gsToggle" aria-expanded={!dashFold['ch-list']} onClick={() => toggleFold('ch-list')}><span className="gsText"><strong>Conversazioni</strong></span><span className="cdMore gsChev" aria-hidden="true"><ChevronDown size={17} /></span></button></div>}
          {rest.length > 0 && !dashFold['ch-list'] && <div className="chatList">{rest.map(rowEl)}</div>}
          {rows.length > 0 && cq && !shown.length && <div className="empty compact">Nessuna chat parla di questo.</div>}
          {!friends.length && blank(MessageCircle, 'Nessuna chat, per ora', 'Aggiungi qualcuno: potrete scrivervi e scambiarvi le scoperte.', <button type="button" className="pill dark" onClick={() => setShowAddPerson(true)}><UserRoundPlus size={16} /> Aggiungi un amico</button>)}
          </section></>}
          </div>
        </>;
      })()}
    </main>}

    {screen === 'gifts' && <main className="giftsPage">{giftsBody()}</main>}

    {screen === 'occasion' && <main className="giftsPage">{(() => { const { occasions, matchN, giftBits } = discoverData(); const o = occasions.find(x => x.key === occKey);
      if (!o) return blank(CalendarDays, 'Questa festa è passata', 'In Occasioni trovi le prossime.');
      return <div className="ocPage"><div className="ocNext"><span className="ocTop">{bigDate(o)}</span><h1>{o.title}</h1><small>{whenLabel(o.n)}. {o.line}</small></div>
        <section className="ocBlock"><h2>{o.plan ? 'Con chi' : 'Per chi'}</h2>{o.people.map(p => ocRow(o.plan
          ? { key: p.id, aria: `${matchN[p.id] ? 'Cose in comune con' : 'Scrivi a'} ${nameOf(p)}`, lead: ocFace(p), title: nameOf(p), sub: matchN[p.id] ? `${matchN[p.id]} ${matchN[p.id] === 1 ? 'cosa' : 'cose'} in comune` : '', go: () => (matchN[p.id] ? openMatch(p) : openChat(p)) }
          : { key: p.id, aria: `Regali per ${nameOf(p)}`, lead: ocFace(p), title: nameOf(p), sub: giftBits(p).join(', '), go: () => openGift(p) }))}</section>
        {o.plan && <button type="button" className="pill primary wide ocAll" onClick={() => forwardMsg({ body: `${o.title}: lo passiamo insieme?`, fresh: true })}>Proponi agli amici</button>}</div>; })()}</main>}

    {screen === 'match' && friend && <main className="giftsPage">
      {(() => { const first = firstName(friend); return <>
          <div className="matchHero"><span className="faceStack" aria-hidden="true"><span className="av">{face(profile)}</span><span className="av">{face(friend)}</span></span><h1>Tu e {first}</h1></div>
        {matchBoth(friend)}{matchOpinions(friend)}
      </>; })()}
    </main>}
    {(screen === 'gift' || screen === 'insight') && friend && <main className="giftsPage">
      {(() => {
        const first = firstName(friend); const n = daysUntil(friend.birthday);
        const fv = friendTastes(friend); const aff = affinity(myTastes, fv); const ftop = topOf(fv, 5); const fmax = ftop[0]?.[1] || 1;
        const common = Object.keys(fv).filter(k => myTastes[k]).sort((a, b) => (fv[b] + myTastes[b]) - (fv[a] + myTastes[a])).slice(0, 2);
        const t = ftop.map(([k]) => k);
        const theirOnMine = reactions.filter(r => r.user_id === friend.id && myIds.has(r.item_id));
        const ideas = giftIdeas(friend, friendData?.items || []);
        const claimOf = id => claims.find(c => c.item_id === id);
        return <>
          <div className="personHero centered">{<span className="av big" aria-hidden="true">{face(friend)}</span>}<h1>{nameOf(friend)}</h1>
            {(() => { const hol = HOLIDAYS.filter(h => h.kind === 'gift').map(h => ({ h, k: nextHoliday(h).n })).filter(x => x.k <= x.h.window)[0]; const soon = friend.birthday && (!hol || n <= hol.k); return <p className="muted">{soon ? `Compie gli anni il ${fmtDay(friend.birthday)}, ${whenLabel(n).toLowerCase()}` : hol ? `${hol.h.name}, ${whenLabel(hol.k).toLowerCase()}` : `@${friend.handle}`}</p>; })()}
            {ftop.length > 0 && <p className="ocLoves">Ama {ftop.slice(0, 3).map(([k]) => themeLabel(k).toLowerCase()).join(', ')}</p>}</div>
          {screen === 'insight' && matchBoth(friend)}
          <section className="block"><div className="blockHead"><h2>Idee regalo per {first}</h2>{(ideas.length + (friendWishes?.length || 0)) > 0 && <span className="count">{ideas.length + (friendWishes?.length || 0)}</span>}</div>
            {friendWishes === null ? <div className="empty compact">Caricamento…</div> : (friendWishes.length || ideas.length) ? <><Rail className="matchRail">{friendWishes.map(w => { const c = claimOf(w.id); const mineC = c?.claimer_id === api.me; const img = photoUrls[w.image_path];
              return <div key={w.id} className={'matchCard ideaCard giftItem' + (c && !mineC ? ' taken' : '')}><span className={'wishImg' + (img ? '' : ' ideaArt')}>{img ? <Photo url={img} /> : <Gift size={30} strokeWidth={1.3} aria-hidden="true" />}</span><span className="ideaTag wishTag">Lo desidera</span><strong className="wishTitle">{w.title}</strong>{safeUrl(w.url || '') && <a className="textlink seeLink" href={w.url} target="_blank" rel="noopener noreferrer">Vedi <ExternalLink size={12} /></a>}<div className="giftBody">
                {(() => { const js = joins.filter(j => j.item_id === w.id); const inIt = js.some(j => j.user_id === api.me); const names = js.filter(j => j.user_id !== api.me).map(j => firstName(personById(j.user_id)) || 'un amico');
                  return mineC ? <><span className="pill small claimed"><Check size={15} /> Lo regali tu</span><button className="textlink undoLink" disabled={busy} onClick={() => claim(w, false)}>Annulla</button>{names.length > 0 && <small className="joinNote">Regalo di gruppo con {names.join(', ')}</small>}</>
                    : c ? <><span className="takenNote">Già preso da un amico{js.length ? ` · ${js.length + 1} partecipano` : ''}</span><button className={'pill small ' + (inIt ? 'claimed' : 'outline')} disabled={busy} onClick={() => joinGift(w, !inIt)}>{inIt ? <><Check size={15} /> Partecipi · annulla</> : <><UsersRound size={15} /> Partecipo anch'io</>}</button></>
                    : <button className="pill dark small" disabled={busy} onClick={() => claim(w, true)}><Gift size={15} /> Lo regalo io</button>; })()}</div></div>; })}{ideas.map(x => { const img = x.item && photoUrls[x.item.image_path]; return <div key={x.key} className="matchCard ideaCard">
              <span className={'wishImg' + (img ? '' : ' ideaArt')}>{img ? <Photo url={img} /> : giftIcon(x)}</span>
              {x.surprise && <span className="ideaTag">Due cose che ama</span>}<strong className="wishTitle">{x.title}</strong><small className="ideaWhy">{x.why.replace(/^./, c => c.toUpperCase())}</small>
              {x.item ? <button className="matchAct" onClick={() => startMoreForYou({ item: items.find(i => i.id === x.item.id), personId: friend.id })}><span className="av tiny" aria-hidden="true">{face(friend)}</span><span aria-hidden="true">Proponi</span><span className="sr">Proponi a {first}</span><Send size={14} className="maGo" aria-hidden="true" /></button> : null}
            </div>; })}</Rail>
              <p className="hint">{first} non vede chi ha prenotato cosa: la sorpresa resta.</p></>
              : blank(Gift, 'Ancora nessuna idea', `Arrivano da quello che ${first} desidera, ti chiede e ti condivide.`)}
          </section>
          {screen === 'insight' && matchOpinions(friend)}
        </>;
      })()}
    </main>}

    {screen === 'ai' && <main>
      <h2 className="wizQ">Cosa vuoi trasferire?</h2><p className="wizHint">Poi scegli Claude o ChatGPT: lo trovi già scritto nel messaggio.</p>
      <div className="opts" role="radiogroup" aria-label="Cosa trasferire">
        {option({ on: aiMode === 'all', title: 'Tutto', desc: `${items.length} ${items.length === 1 ? 'scoperta' : 'scoperte'}`, onClick: () => setAiMode('all') })}
        {option({ on: aiMode === 'collection', title: 'Una raccolta', desc: collections.slice(0, 3).join(', ') + (collections.length > 3 ? '…' : ''), onClick: () => setAiMode('collection') })}
        {option({ on: aiMode === 'search', title: 'Un luogo o un tema', desc: 'Firenze, ristoranti, Giappone…', onClick: () => setAiMode('search') })}
        {option({ on: aiMode === 'pick', title: 'Scelgo io', desc: 'Una per una', onClick: () => setAiMode('pick') })}
      </div>
      {aiMode === 'collection' && <div className="chips aiChips">{collections.map(c => { const on = aiCols.includes(c); const n = items.filter(i => i.collection === c).length; return <button key={c} className={'chip' + (on ? ' active' : '')} aria-pressed={on} onClick={() => setAiCols(v => (on ? v.filter(x => x !== c) : [...v, c]))}>{c} · {n}</button>; })}</div>}
      {aiMode === 'search' && <>
        <div className="search aiSearch"><Search size={19} /><input aria-label="Luogo o tema" autoFocus placeholder="Firenze, ristoranti…" value={aiQuery} onChange={e => { setAiQuery(e.target.value); setAiSkip([]); }} /></div>
        {aiQuery.trim() && (aiFound.length ? <div className="aiList">{aiFound.map(i => { const on = !aiSkip.includes(i.id); return <button key={i.id} type="button" role="checkbox" aria-checked={on} className={'aiRow' + (on ? ' on' : '')} onClick={() => setAiSkip(v => (on ? [...v, i.id] : v.filter(x => x !== i.id)))}><span className="optMark" aria-hidden="true">{on && <Check size={13} />}</span><span className="aiThumb">{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : (i.url ? <Link2 size={16} /> : <PenLine size={16} />)}</span><span className="aiTitle">{i.title}</span></button>; })}</div> : <div className="empty compact">Niente su “{aiQuery.trim()}” nella tua raccolta.</div>)}
      </>}
      {aiMode === 'pick' && <div className="pickGrid">{items.map(i => { const on = aiPicked.includes(i.id); return <button key={i.id} type="button" role="checkbox" aria-checked={on} aria-label={i.title} className={'pickTile' + (on ? ' added' : '')} onClick={() => setAiPicked(v => (on ? v.filter(x => x !== i.id) : [...v, i.id]))}><span className={'ptImg' + (photoUrls[i.image_path] ? '' : ' ptPlain ' + hueFor(i.url ? hostOf(i.url) : i.title))}>{photoUrls[i.image_path] ? <Photo url={photoUrls[i.image_path]} /> : (i.url ? <Link2 size={20} /> : <PenLine size={20} />)}{on && <span className="ptCheck"><Check size={14} /></span>}</span><span className="ptTitle">{i.title}</span></button>; })}</div>}
      <label className="aiAskLabel" htmlFor="ai-ask">Cosa vuoi chiedere? <span>(facoltativo)</span></label>
      <div className="chips aiSuggest">{['Organizzami un itinerario', 'Dove mangio?', 'Riassumi', 'Cosa mi piace davvero?'].map(t => <button key={t} className={'chip' + (aiAsk === t ? ' active' : '')} onClick={() => setAiAsk(aiAsk === t ? '' : t)}>{t}</button>)}</div>
      <textarea id="ai-ask" className="aiAsk" rows="2" maxLength={500} placeholder="Per esempio: un weekend a Firenze a maggio, con i posti che ho salvato." value={aiAsk} onChange={e => setAiAsk(e.target.value)} />
      <button className="pill dark wide aiCopy" disabled={!aiItems.length} onClick={copyForAI}><MessageSquareShare size={18} /> Trasferisci a AI · {aiItems.length} {aiItems.length === 1 ? 'scoperta' : 'scoperte'}</button>
    </main>}

    {screen === 'export' && <main><h1>AI Context</h1><textarea readOnly rows="16" value={exportText} /><button className="pill dark wide" onClick={() => navigator.clipboard?.writeText(exportText).then(() => toast('Copiato'))}><Copy size={18} /> Copia</button></main>}

    {picking && screen === 'home' && <div className="pickBar" role="region" aria-label="Selezione"><span className="pbCount" aria-live="polite">{picked.length ? `${picked.length} ${picked.length === 1 ? 'selezionata' : 'selezionate'}` : 'Tocca le scoperte'}</span><button className="pbGo" disabled={!picked.length} onClick={() => openGather(picked)}><Layers size={17} /> Organizza</button></div>}
    {gather && <div className="overlay" role="presentation" onClick={() => setGather(null)}><div className="modal sheet gatherSheet" role="dialog" aria-modal="true" aria-label="Metti in una raccolta" onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setGather(null)}><X /></button>{gather.fresh ? <div className="gsFresh"><span className="gsOk" aria-hidden="true"><Check size={16} /></span><span><small>Salvata</small><strong>{gather.fresh}</strong></span></div> : null}<h2>{gather.fresh ? 'In quale raccolta la metti?' : gather.ids.length === 1 ? 'Metti in una raccolta' : `${gather.ids.length} scoperte in una raccolta`}</h2><form className="gsNew" onSubmit={e => { e.preventDefault(); gatherInto(gather.name, gather.ids); }}><input aria-label="Nome della raccolta" placeholder="Nuova raccolta, es. Hotel" maxLength={60} autoFocus={!gather.fresh} value={gather.name} onChange={e => setGather({ ...gather, name: e.target.value })} /><button className="pill dark" disabled={busy || !gather.name.trim()}>{collections.some(c => c.toLowerCase() === gather.name.trim().toLowerCase()) ? 'Sposta' : 'Crea'}</button></form>{collections.length > 0 && <><div className="gsCap">Oppure in una che hai già</div><div className="gsList">{(() => { let last = ''; try { last = localStorage.getItem('mt_lastCol') || ''; } catch { /* ignore */ } return [...collectionRows].sort((x, y) => (y.name === last) - (x.name === last)).map(c => { const n = items.filter(i => i.collection_id === c.id).length; const isLast = c.name === last; return <button key={c.id} type="button" className={'gsRow' + (isLast ? ' gsLast' : '')} disabled={busy} onClick={() => gatherInto(c.name, gather.ids)}><strong>{c.name}{isLast && <em className="gsLastTag">Ultima usata</em>}</strong><small>{n}</small><ChevronRight size={16} aria-hidden="true" /></button>; }); })()}</div></>}{gather.fresh && <button type="button" className="pill outline wide gsLater" onClick={() => { setGather(null); toast('Lasciata in «Idee»: la sposti quando vuoi'); }}>Lascia in «Idee»</button>}</div></div>}
    {colMenu && activeCollection && (() => { const c = activeCollection; const on = focusCol === c.id; const close = () => setColMenu(false);
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet colMenu" role="dialog" aria-modal="true" aria-label={`Raccolta ${c.name}`} onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={close}><X /></button>
        <div className="cmHead"><span className={'cmCover ' + hueFor(c.name)} aria-hidden="true">{[...c.name.trim()][0]?.toUpperCase()}</span><span className="cmTitle"><h2>{c.name}</h2><small>{filtered.length} {filtered.length === 1 ? 'scoperta' : 'scoperte'}{dueLabel(c.due_on) ? ` · ${dueLabel(c.due_on).toLowerCase()}` : ''}</small></span></div>
        <div className="cmGroup">
          <label className="ncRow"><span className="ncRowIc" aria-hidden="true"><FolderPlus size={18} /></span><span className="ncRowText"><strong>Raccogli qui</strong><small>{on ? 'Le nuove scoperte finiscono qui' : 'Le nuove scoperte vanno in Idee'}</small></span><input type="checkbox" role="switch" className="ncSwitch" checked={on} onChange={() => { setFocus(on ? '' : c.id); toast(on ? 'Le nuove scoperte tornano in Idee' : `Da ora raccogli in «${c.name}»`); }} /></label>
          <label className="ncRow"><span className="ncRowIc" aria-hidden="true"><CalendarDays size={18} /></span><span className="ncRowText"><strong>Per quando?</strong><small>{c.due_on ? `${fmtMemory(c.due_on)}${dueLabel(c.due_on) ? ' · ' + dueLabel(c.due_on).toLowerCase() : ''}` : 'Facoltativo: conta i giorni che mancano'}</small></span><input type="date" aria-label={`Data di ${c.name}`} value={c.due_on || ''} onChange={async e => { const v = e.target.value; await run(() => api.setCollectionDue(c.id, v)); await refreshArchive(); }} /></label>
        </div>
        <div className="cmGroup cmList">
          {(() => { const city = social && placeOf({ title: c.name }, Object.values(whereabouts).map(x => x.place)); return city && <button type="button" className="cmRow" onClick={() => { close(); openStory({ id: 'me', p: { ...profile, id: api.me }, place: city, first: firstName(profile), face: face(profile) }); }}><MapPin size={18} /> Storia di {city}</button>; })()}
          <button type="button" className="cmRow" onClick={() => { close(); setCollectionDialog({ id: c.id, name: c.name }); }}><Pencil size={18} /> Rinomina</button>
          {filtered.length > 0 && <button type="button" className="cmRow" onClick={() => { close(); let kept = {}; try { kept = JSON.parse(readAcct('mt.facts', '{}')) || {}; } catch { /* unreadable */ } setPassOn({ review: { title: c.name, list: filtered.slice(0, 120), factsOf: i => kept[i.url]?.v || null, sourceOf: i => (safeUrl(i.url || '') ? linkLabel(i.url) : '') } }); }}><FileText size={18} /> Rassegna in PDF</button>}
          <button type="button" className="cmRow" onClick={() => { close(); startAI({ collection: c.name }); }}><MessageSquareShare size={18} /> Trasferisci a AI</button>
          <button type="button" className="cmRow danger" onClick={() => { close(); deleteCollection(); }}><Trash2 size={18} /> Elimina raccolta</button>
        </div></div></div>; })()}
    {showAddCollection && (() => { const nm = newCollection.trim(); const due = dueLabel(newDue); const close = () => { setShowAddCollection(false); setNewDue(''); };
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet ncSheet" role="dialog" aria-modal="true" aria-label="Nuova raccolta" onClick={e => e.stopPropagation()}>
        <div className="sheetGrab" aria-hidden="true" />
        <div className="ncTop"><span className="ncEyebrow">Nuova raccolta</span><button className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
        <form className="ncForm" onSubmit={e => { e.preventDefault(); if (!busy) createCollection(); }}>
          <input aria-label="Nome della raccolta" className="ncTitle" placeholder="Dai un nome" maxLength={60} autoFocus enterKeyHint="done" value={newCollection} onChange={e => setNewCollection(e.target.value)} />
          <p className="ncSub">{due ? <><CalendarDays size={14} aria-hidden="true" /> {due}</> : 'Inizia vuota, riempila quando vuoi.'}</p>
          {!nm && <div className="ncIdeas" role="group" aria-label="Idee">{['Il mio matrimonio', 'Casa nuova', 'Prossimo viaggio', 'Regali', 'Da provare'].map(t => <button type="button" key={t} className="ncIdea" onClick={() => setNewCollection(t)}>{t}</button>)}</div>}
          <div className="ncGroup">
            <label className="ncRow"><span className="ncRowIc" aria-hidden="true"><CalendarDays size={17} /></span><span className="ncRowText"><strong>Per quando?</strong><small>{newDue ? fmtMemory(newDue) : 'Facoltativo'}</small></span><input type="date" aria-label="Per quando" min={new Date().toISOString().slice(0, 10)} value={newDue} onChange={e => setNewDue(e.target.value)} /><ChevronRight size={17} aria-hidden="true" className="ncGo" /></label>
            <label className="ncRow"><span className="ncRowIc" aria-hidden="true"><FolderPlus size={17} /></span><span className="ncRowText"><strong>Raccogli qui da ora</strong><small>Le nuove scoperte finiscono qui</small></span><input type="checkbox" role="switch" className="ncSwitch" checked={newFocus} onChange={e => setNewFocus(e.target.checked)} /></label>
          </div>
          <button className="pill primary wide ncCreate" type="submit" disabled={busy || !nm}>{nm ? `Crea «${nm.length > 22 ? nm.slice(0, 21) + '…' : nm}»` : 'Crea la raccolta'}</button>
        </form></div></div>; })()}

    {findOpen && social && (() => { const row = (p, sub) => <div key={p.id} role="listitem" className="foundRow"><span className="av" aria-hidden="true">{initial(p)}</span><span className="frText"><strong>{p.display_name}</strong><small>{sub}</small></span>
        {p.relation === 'friend' ? <span className="foundState"><Check size={14} /> Amici</span>
          : p.relation === 'sent' ? <span className="foundState">In attesa</span>
          : <button className="pill dark small" disabled={busy} aria-label={`${p.relation === 'received' ? 'Accetta' : 'Aggiungi'} ${p.display_name}`} onClick={() => addFound(p)}>{p.relation === 'received' ? 'Accetta' : <><UserRoundPlus size={15} /> Aggiungi</>}</button>}</div>;
      const addable = (found.matches || []).filter(p => p.relation === 'none' || p.relation === 'received');
      return <div className="overlay" role="presentation" onClick={() => setFindOpen(false)}><div className="modal sheet findSheet" role="dialog" aria-modal="true" aria-label="Trova i tuoi amici" onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setFindOpen(false)}><X size={20} /></button>
        <h2>Trova i tuoi amici</h2>
        <p className="muted findLead">morethere è più bello con chi conosci: vedi cosa salvano, consigliatevi posti, organizzate insieme.</p>
        {found.suggested?.length > 0 && <section className="findBlock" aria-label="Amici di amici"><div className="findHead">Amici di amici</div><div className="peopleFound" role="list">{found.suggested.map(p => row(p, p.mutual === 1 ? '1 amico in comune' : `${p.mutual} amici in comune`))}</div></section>}
        <section className="findBlock" aria-label="Dalla rubrica">
          <div className="findHead">Dalla tua rubrica</div>
          {found.matches === null ? <>
            <button className="pill primary wide" disabled={found.reading} onClick={readContacts}><UsersRound size={18} /> {found.reading ? 'Cerco…' : 'Cerca nella rubrica'}</button>
            <small className="findNote">Leggiamo i contatti solo ora, sul telefono: al server mandiamo un’impronta (hash) di numeri ed email, solo per il confronto, e non la conserviamo.</small>
            {!Capacitor.isNativePlatform?.() && !('contacts' in navigator) && <small className="findNote">Su iPhone dal browser: in Contatti tieni premuto su «Tutti i contatti» › Esporta, poi scegli qui il file.</small>}
            <input ref={vcfRef} type="file" accept=".vcf,text/vcard,text/x-vcard" hidden aria-label="File dei contatti" onChange={e => { readVcf(e.target.files?.[0]); e.target.value = ''; }} />
          </> : <>
            {found.matches.length ? <>
              <div className="peopleFound" role="list">{found.matches.map(p => row(p, p.contactName && p.contactName !== p.display_name ? `In rubrica come ${p.contactName}` : `@${p.handle}`))}</div>
              {addable.length > 1 && <button className="pill outline wide" disabled={busy} onClick={async () => { for (const p of addable) await addFound(p); }}><UserRoundPlus size={17} /> Aggiungi tutti ({addable.length})</button>}
            </> : <p className="hint">Nessuno dei tuoi contatti è ancora su morethere.</p>}
            {found.invite > 0 && <button className="pill outline wide" disabled={busy} onClick={copyInvite}><Link2 size={17} /> Invita gli altri {found.invite === 1 ? '(1 contatto)' : `(${found.invite} contatti)`}</button>}
          </>}
        </section>
        <section className="findBlock" aria-label="Fatti trovare">
          <div className="findHead">Fatti trovare</div>
          {found.phoneSaved ? <p className="hint"><Check size={14} className="inline" /> Il tuo numero è salvato come impronta: chi ti ha in rubrica ti trova. <button type="button" className="textlink" disabled={busy} onClick={async () => { if (await run(() => api.setPhoneKey(''), 'Numero tolto')) setFound(f => ({ ...f, phoneSaved: false })); }}>Togli il numero</button></p> : <>
            <div className="findPhone"><input type="tel" inputMode="tel" autoComplete="tel" aria-label="Il tuo numero di telefono" placeholder="Il tuo numero (facoltativo)" value={myPhone} onChange={e => setMyPhone(e.target.value)} /><button className="pill dark small" disabled={busy || !myPhone.trim()} onClick={savePhone}>Salva</button></div>
            <small className="findNote">Lo conserviamo come impronta (hash), mai in chiaro, solo per farti trovare da chi ti ha in rubrica. Puoi toglierlo quando vuoi.</small>
          </>}
        </section>
        <button className="textlink findLater" onClick={() => setFindOpen(false)}>{accepted.length || [...(found.suggested || []), ...(found.matches || [])].some(p => p.relation === 'sent' || p.relation === 'friend') || found.phoneSaved ? 'Fatto' : 'Più tardi'}</button>
      </div></div>; })()}

    {showAddPerson && social && <div className="overlay" role="presentation" onClick={() => setShowAddPerson(false)}><div className="modal sheet" role="dialog" aria-modal="true" aria-label="Aggiungi una persona" onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setShowAddPerson(false)}><X /></button><h2>Aggiungi una persona</h2><p className="muted">Entra tra le tue persone quando accetta. Nessuno vede nulla di te finché non lo decidi tu.</p>
      <label htmlFor="handle">Se è già su morethere</label><div className="search peopleSearch"><Search size={19} /><input id="handle" type="search" enterKeyHint="search" placeholder="Cerca per nome o @nomeutente" autoCapitalize="none" autoCorrect="off" value={handleInput} onChange={e => setHandleInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && peopleFound === null) requestConnection(); }} /></div>
      {peopleFound && (peopleFound.length ? <div className="peopleFound" role="list">{peopleFound.map(p => <div key={p.id} role="listitem" className="foundRow"><span className="av" aria-hidden="true">{initial(p)}</span><span className="frText"><strong>{p.display_name}</strong><small>@{p.handle}</small></span>
        {p.relation === 'friend' ? <span className="foundState"><Check size={14} /> Amici</span>
          : p.relation === 'sent' ? <span className="foundState">In attesa</span>
          : <button className="pill dark small" disabled={busy} aria-label={`${p.relation === 'received' ? 'Accetta' : 'Aggiungi'} ${p.display_name} (@${p.handle})`} onClick={() => requestConnection(p.handle)}>{p.relation === 'received' ? 'Accetta' : <><UserRoundPlus size={15} /> Aggiungi</>}</button>}
      </div>)}</div> : <p className="hint">Nessuno con questo nome. Invitalo con un link qui sotto.</p>)}
      <button className="pill outline wide findFromBook" disabled={busy} onClick={() => { setShowAddPerson(false); openFind(); }}><UsersRound size={18} /> Trova dalla rubrica</button>
      <div className="orLine"><span>oppure</span></div>
      <label>Se non c'è ancora</label><button className="pill outline wide" disabled={busy} onClick={copyInvite}><Link2 size={18} /> Invita con un link</button>{inviteLink && <input readOnly aria-label="Link d'invito" value={inviteLink} onFocus={e => e.target.select()} />}<small className="sheetNote">Il link è personale, vale una volta e scade dopo 7 giorni.{profile ? <> Il tuo nome utente è <strong>@{profile.handle}</strong>.</> : null}</small>
      {pendingInvites.map(i => <div key={i.id} className="inviteRow"><span>Invito del {fmtDate(i.created_at)} · scade il {fmtDate(i.expires_at)}</span><button className="textlink" onClick={async () => { await run(() => api.revokeInvitation(i.id), 'Invito revocato'); refreshCircle(); }}>Revoca</button></div>)}</div></div>}

    {collectionDialog && <div className="overlay" role="presentation" onClick={() => setCollectionDialog(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="Rinomina raccolta" onClick={e => e.stopPropagation()}><button className="close" aria-label="Chiudi" onClick={() => setCollectionDialog(null)}><X /></button><h2>Rinomina raccolta</h2><input aria-label="Nuovo nome" maxLength={60} value={collectionDialog.name} onChange={e => setCollectionDialog({ ...collectionDialog, name: e.target.value })} onKeyDown={e => e.key === 'Enter' && renameCollection()} /><button className="pill dark wide" disabled={busy} onClick={renameCollection}>Salva</button></div></div>}

    {toSpace && <div className="overlay" role="presentation" onClick={() => setToSpace(null)}><div className="modal sheet spaceSheet" role="dialog" aria-modal="true" aria-label="More of us" onClick={e => e.stopPropagation()}>
      <div className="sheetGrab" aria-hidden="true" />
      <div className="sheetHead"><h2>More of us</h2><button className="close" aria-label="Chiudi" onClick={() => setToSpace(null)}><X /></button></div>
      <p className="hint">Scegli lo spazio condiviso: “{toSpace.title}” comparirà lì: la vedono tutti quelli che ne fanno parte. Resta anche nella tua raccolta.</p>
      {activeSpaces.length ? <div className="spacePick">{activeSpaces.map(w => { const done = w.sourceIds?.includes(toSpace.id); const who = w.others.filter(m => m.status === 'active').map(m => firstName(m.profile)).filter(Boolean); return <button key={w.id} className={'spaceRow' + (done ? ' done' : '')} disabled={busy || done} aria-label={`${done ? 'Già in ' : 'Aggiungi a '}${w.name}`} onClick={() => addToSpace(toSpace, w)}><span className="spaceThumb">{photoUrls[w.cover_path || w.covers?.[0]] ? <Photo url={photoUrls[w.cover_path || w.covers[0]]} /> : <MoreOfUsIcon size={20} />}</span><span className="spaceText"><strong>{w.name}</strong><small>{who.length ? `Con ${who.join(', ')}` : 'Solo tu, per ora'} · {w.count} {w.count === 1 ? 'scoperta' : 'scoperte'}</small></span>{done ? <span className="spaceDone"><Check size={16} /> Aggiunta</span> : <Plus size={20} />}</button>; })}</div>
        : <div className="empty compact">Non hai ancora spazi condivisi.</div>}
      <button className="pill outline wide" onClick={() => { setToSpace(null); startMoreOfUs(); }}><NewSpaceIcon size={18} /> Nuovo spazio</button>
    </div></div>}
    {aiPending !== null && <div className="overlay" role="presentation" onClick={() => setAiPending(null)}><div className="modal sheet aiSheet" role="dialog" aria-modal="true" aria-label="Trasferisci a AI" onClick={e => e.stopPropagation()}>
      <div className="sheetGrab" aria-hidden="true" />
      <div className="sheetHead"><h2>Trasferisci a AI</h2><button className="close" aria-label="Chiudi" onClick={() => setAiPending(null)}><X /></button></div>
      <p className="hint">Il testo che hai scelto arriva al servizio che tocchi qui sotto, già scritto nel messaggio. Se non vuoi, chiudi.</p>
      <div className="aiDests">{Object.entries(AI_DEST).map(([k, d]) => <button key={k} className="aiDest" onClick={() => sendToAI(aiPending, k)}><span className="aiDestText"><strong>{d.name}</strong><small>{d.site} · sito ufficiale {d.by}</small></span><ExternalLink size={18} /></button>)}</div>
      <button className="textlink" onClick={() => { const t = aiPending; setAiPending(null); try { navigator.clipboard.writeText(t).then(() => toast('Copiato: incollalo dove vuoi.'), () => { setExportText(t); setScreen('export'); }); } catch { setExportText(t); setScreen('export'); } }}><Copy size={14} className="inline" /> Copia soltanto</button>
    </div></div>}
    {reportTarget && <div className="overlay" role="presentation" onClick={() => setReportTarget(null)}><div className="modal sheet reportSheet" role="dialog" aria-modal="true" aria-label="Segnala" onClick={e => e.stopPropagation()}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>{reportTarget.message ? 'Segnala il messaggio' : reportTarget.photo ? 'Segnala la foto' : `Segnala ${nameOf(reportTarget.user)}`}</h2><button className="close" aria-label="Chiudi" onClick={() => setReportTarget(null)}><X /></button></div>
      {reportTarget.body && <blockquote className="reportQuote">{reportTarget.body}</blockquote>}
      <div className="reportReasons" role="radiogroup" aria-label="Motivo">{[['abuse', 'Offese, minacce o molestie'], ['inappropriate', 'Contenuti inappropriati o illegali'], ['spam', 'Spam o truffa'], ['impersonation', "Si spaccia per un'altra persona"], ['other', 'Altro']].map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={reportReason === k} className={'reportReason' + (reportReason === k ? ' on' : '')} onClick={() => setReportReason(k)}><span className="rrDot" aria-hidden="true" />{label}</button>)}</div>
      <textarea className="reportDetails" aria-label="Dettagli (facoltativo)" placeholder="Vuoi aggiungere qualcosa? (facoltativo)" maxLength={1000} rows={3} value={reportDetails} onChange={e => setReportDetails(e.target.value)} />
      <Toggle checked={reportBlock} onChange={setReportBlock} label={`Blocca anche ${nameOf(reportTarget.user)}`} hint="Non potrà più scriverti, vedere ciò che condividi o chiederti l'amicizia." />
      <p className="hint">La segnalazione arriva a chi gestisce morethere con una copia di ciò che segnali. La esaminiamo entro 24 ore e, se viola le regole, rimuoviamo il contenuto o l'account.</p>
      <button className="pill dark wide" disabled={!reportReason || busy} onClick={sendReport}>Invia segnalazione</button>
    </div></div>}
    {mapOpen && mapView(false)}
    {placesOpen && mapShown && placesView()}
    {placeOpen && mapShown && (flatMap || !social) && placeView()}
    {placeAdd && addSheet()}
    {triedFor && triedSheet()}
    {adviseFor && adviseSheet()}
    {bring && (() => { const busyNow = ['reading', 'saving'].includes(bring.step); const close = () => !busyNow && setBring(null); const n = bring.plan ? bring.plan.folders.filter(f => !bring.off.includes(f.name)).reduce((s, f) => s + f.list.length, 0) : 0;
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet bringSheet" role="dialog" aria-modal="true" aria-label="Porta qui i tuoi salvati" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        <input ref={bringFile} type="file" multiple hidden aria-hidden="true" accept=".zip,.json,.html,.htm,.csv,.txt,application/zip,application/json,text/html,text/csv,text/plain" onChange={readBring} />
        <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Porta qui i tuoi salvati</h2><button type="button" className="close" aria-label="Chiudi" autoFocus disabled={busyNow} onClick={close}><X /></button></div>
        {busyNow ? <p className="bringWait" role="status"><RefreshCw size={17} className="spinning" aria-hidden="true" /> {bring.step === 'reading' ? 'Leggo il file…' : `${bring.n} di ${bring.of}`}</p>
          : bring.step === 'choose' ? <><p className="muted">Scegli cosa portare. Ogni gruppo diventa una raccolta, visibile solo a te.{bring.plan.already > 0 && ` ${bring.plan.already === 1 ? 'Una la hai' : `${bring.plan.already} le hai`} già.`}</p>
            <div className="bringList" role="group" aria-label="Raccolte">{bring.plan.folders.map(f => { const on = !bring.off.includes(f.name); return <button key={f.name} type="button" role="checkbox" aria-checked={on} onClick={() => setBring(b => ({ ...b, off: on ? [...b.off, f.name] : b.off.filter(x => x !== f.name) }))}><span className={'fsMark' + (on ? ' on' : '')} aria-hidden="true">{on && <Check size={15} strokeWidth={2.4} />}</span><strong>{f.name}</strong><small>{f.list.length}</small></button>; })}</div>
            <button type="button" className="pill dark wide" disabled={!n} onClick={bringNow}>{n ? `Porta qui ${n === 1 ? 'una scoperta' : `${n} scoperte`}` : 'Scegli almeno un gruppo'}</button></>
          : <><p className="muted">{bring.none || 'Chiedi all’app il file con i tuoi salvati e scegli quello. Lo legge solo questo telefono.'}</p>
            <div className="bringFrom">{BRING_FROM.map(s => { const on = bring.from === s.key; return <div key={s.key}><button type="button" aria-expanded={on} onClick={() => setBring(b => ({ ...b, from: on ? '' : s.key }))}><strong>{s.name}</strong><ChevronDown size={18} aria-hidden="true" className={on ? 'up' : ''} /></button>{on && <ol className="geoSteps">{s.url && <li><a className="linkBtn" href={s.url} target="_blank" rel="noopener noreferrer">{s.open}</a></li>}{s.steps.map((t, k) => <li key={k}>{t}</li>)}</ol>}</div>; })}</div>
            <button type="button" className="pill dark wide" onClick={() => bringFile.current?.click()}>Scegli il file</button></>}
      </div></div>; })()}
    {remFor && (() => { const close = () => setRemFor(null); const now = new Date(); const has = remAhead(remFor);
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet remSheet" role="dialog" aria-modal="true" aria-label="Ricordamelo" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Ricordamelo</h2><button type="button" className="close" aria-label="Chiudi" autoFocus onClick={close}><X /></button></div>
        <div className="remList">{remindChoices(now).map(([k, label, d]) => <button key={k} type="button" disabled={busy} onClick={() => setRemind(remFor, d)}><strong>{label}</strong><small>{remindWhen(d, now)}</small></button>)}
          <form onSubmit={e => { e.preventDefault(); const d = new Date(e.currentTarget.elements.at.value); if (Number.isNaN(+d) || d <= new Date()) return toast('Scegli un momento che deve ancora arrivare'); setRemind(remFor, d); }}><label htmlFor="rem-at">Un altro momento</label><span><input id="rem-at" name="at" type="datetime-local" min={fieldValue(now)} defaultValue={fieldValue(has ? new Date(has.remind_at) : remindChoices(now)[0][2])} /><button type="submit" className="txtAct" disabled={busy}>Scegli</button></span></form></div>
        {has && <button type="button" className="txtAct quiet" disabled={busy} onClick={() => dropRemind(remFor)}>Togli il promemoria</button>}
      </div></div>; })()}
    {pushHelp && (() => { const close = () => setPushHelp(false); const home = push === 'home'; const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && 'ontouchend' in document);
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet geoSheet" role="dialog" aria-modal="true" aria-label="Attivare le notifiche" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>{home ? 'Metti morethere nella schermata Home' : 'Le notifiche sono bloccate'}</h2><button type="button" className="close" aria-label="Chiudi" autoFocus onClick={close}><X /></button></div>
        <p className="muted">{home ? 'Su iPhone le notifiche arrivano solo alle app nella schermata Home. Bastano tre tocchi:' : 'Il telefono non lascia passare gli avvisi di morethere. Per riattivarli:'}</p>
        <ol className="geoSteps">{home ? <><li>In Safari tocca <b>Condividi</b>, il quadrato con la freccia.</li><li>Scegli <b>Aggiungi alla schermata Home</b>.</li><li>Apri morethere da lì e attiva le notifiche.</li></>
          : ios ? <><li>Apri <b>Impostazioni</b> › <b>Notifiche</b> › <b>morethere</b>.</li><li>Attiva <b>Consenti notifiche</b>.</li><li>Torna qui.</li></>
            : <><li>Tocca l’icona accanto all’indirizzo › <b>Autorizzazioni</b> › <b>Notifiche</b> › <b>Consenti</b>.</li><li>Torna qui e attivale di nuovo.</li></>}</ol></div></div>; })()}
    {sendTown && sendSheet()}
    {passOn && <React.Suspense fallback={null}><PassOn {...(passOn.review ? { review: passOn.review } : { item: passOn.item, source: safeUrl(passOn.item.url || '') ? linkLabel(passOn.item.url) : '', photo: originOf(passOn.item) ? '' : photoUrls[passOn.item.image_path] || '', facts: () => (passOn.item.url ? factsFor(passOn.item) : null) })} toast={toast} onClose={() => setPassOn(null)} /></React.Suspense>}
    {mapCard && <div className="overlay" role="presentation" onClick={closeCard}><div className="modal sheet cardSheet" role="dialog" aria-modal="true" aria-label="La tua mappa, da condividere" onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); closeCard(); } }}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>La tua mappa</h2><button type="button" className="close" aria-label="Chiudi" autoFocus onClick={closeCard}><X /></button></div>
      <div className="cardPic">{mapCard.url && <img src={mapCard.url} alt={`La tua mappa: ${mapCard.facts.towns} luoghi, ${mapCard.facts.lands.length} nazioni`} />}</div>
      <button type="button" className="pill primary wide" disabled={!mapCard.file} onClick={shareCard}><Share size={18} aria-hidden="true" /> Condividi</button></div></div>}
    {whereIs && whereSheet()}
    {story && storyView()}
    {mapShown && <input ref={shotInput} type="file" accept="image/*" hidden aria-label="Foto per la tua storia" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setStory(null); setShotDraft({ file: f, url: URL.createObjectURL(f), caption: '' }); }} />}
    {shotDraft && (() => { const w = whereOf(api.me); const close = () => { URL.revokeObjectURL(shotDraft.url); setShotDraft(null); };
      return <div className="overlay" role="presentation" onClick={close}><form className="modal sheet shotSheet" role="dialog" aria-modal="true" aria-label="Aggiungi alla tua storia" onClick={e => e.stopPropagation()} onSubmit={async e => { e.preventDefault(); const r = await run(() => api.addPlacePhoto(shotDraft.file, shotDraft.caption), 'È nella tua storia'); if (r) { close(); refreshChats(); } }}>
        <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>{w ? w.place : 'La tua storia'}</h2><button type="button" className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
        <img className="shotPic" src={shotDraft.url} alt="La foto scelta" />
        <input aria-label="Una frase (facoltativa)" placeholder="Una frase, se vuoi" maxLength={140} value={shotDraft.caption} onChange={e => setShotDraft(d => ({ ...d, caption: e.target.value }))} />
        <button type="submit" className="pill dark wide" disabled={busy || w?.mode !== 'here'}>Aggiungi alla storia</button>
        <p className="hint">La vedono solo i tuoi amici, finché sei qui sulla mappa e per 7 giorni al massimo. Resti visibile qui almeno fino a domani.</p>
      </form></div>; })()}
    {goingOpen && (() => { const close = () => setGoingOpen(false); const today = new Date().toISOString().slice(0, 10);
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet whereSheet" role="dialog" aria-modal="true" aria-label="Dove sei o dove vai" onClick={e => e.stopPropagation()}>
        <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>{goingMode === 'here' ? 'Dove sei?' : 'Dove stai andando?'}</h2><button className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
        <div className="fsSeg whereSeg" role="group" aria-label="Sono qui o sto andando" style={{ '--i': goingMode === 'here' ? 0 : 1 }}><span className="fsThumb" aria-hidden="true" />{[['here', 'Sono qui', MapPin], ['going', 'Sto andando', Plane]].map(([m, l, I]) => <button key={m} type="button" className={goingMode === m ? 'on' : ''} aria-pressed={goingMode === m} onClick={() => setGoingMode(m)}><I size={16} aria-hidden="true" />{l}</button>)}</div>
        <form onSubmit={e => { e.preventDefault(); if (!goingPlace.trim()) return; saveWhere(goingPlace, goingMode, goingMode === 'going' ? goingDate : null, goingFrom); close(); }}>
          {goingMode === 'here' && <><button type="button" className="useHere" disabled={hereBusy} onClick={() => { close(); imHere(); }}><span className="uhIcon" aria-hidden="true"><LocateFixed size={18} /></span><span className="uhText"><strong>{hereBusy ? 'Cerco…' : 'Usa la mia posizione'}</strong><small>Ne prendiamo solo la città</small></span></button><p className="orLine"><span>oppure scrivi la città</span></p></>}
          <label htmlFor="wPlace" className={goingMode === 'here' ? 'sr' : ''}>Città</label>
          <div className="geoRow"><input id="wPlace" placeholder={goingMode === 'here' ? 'Es. Firenze' : 'Es. Lisbona'} autoCapitalize="words" value={goingPlace} onChange={e => setGoingPlace(e.target.value)} /></div>
          {goingMode === 'going' && <><label htmlFor="wFrom">Da dove parti? (facoltativo)</label><input id="wFrom" placeholder="Es. Milano" autoCapitalize="words" value={goingFrom} onChange={e => setGoingFrom(e.target.value)} /><label htmlFor="wDate">Quando (facoltativo)</label><input id="wDate" type="date" min={today} value={goingDate} onChange={e => setGoingDate(e.target.value)} /></>}
          <p className="hint">{goingMode === 'here' ? 'Resta visibile fino a domani.' : goingDate ? 'Resta visibile fino a una settimana dopo la partenza.' : 'Resta visibile per due settimane.'} I tuoi amici vedono solo la città.</p>
          <button type="submit" className="pill dark wide" disabled={busy || !goingPlace.trim()}>Fallo sapere agli amici</button>
          {whereOf(api.me) && <button type="button" className="textBtn whereOff" onClick={() => { close(); clearWhere(); }}>Non mostrare più dove sono</button>}
        </form>
      </div></div>; })()}
    {geoHelp && (() => { const ua = navigator.userAgent; const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document); const chromeIos = /CriOS/.test(ua); const close = () => setGeoHelp(null);
      const forMap = geoTarget === 'near' || geoTarget === 'far'; const usePlace = () => { const v = placeDraft.trim().replace(/\s+/g, ' ').slice(0, 60); if (!v) return; if (geoTarget === 'status') saveWhere(v, 'here'); else setAskPlace(v[0].toUpperCase() + v.slice(1)); close(); };
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet geoSheet" role="dialog" aria-modal="true" aria-label="Dove sei" onClick={e => e.stopPropagation()}>
        <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>{geoHelp === 'denied' ? 'La posizione è spenta per morethere' : 'Non riesco a capire dove sei'}</h2><button className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
        {geoHelp === 'denied' ? <>
          <p className="muted">Il telefono non dà la posizione a morethere. Per attivarla:</p>
          <ol className="geoSteps">{isNative() ? <>
            <li><button type="button" className="linkBtn" onClick={() => { window.location.href = 'app-settings:'; }}>Apri le Impostazioni di morethere</button></li>
            <li>Tocca <b>Posizione</b> e scegli <b>Mentre usi l'app</b>.</li>
            <li>Torna qui e riprova.</li>
          </> : ios ? <>
            <li>Apri <b>Impostazioni</b> › <b>Privacy e sicurezza</b> › <b>Localizzazione</b>: deve essere attiva.</li>
            <li>Nello stesso elenco tocca <b>{chromeIos ? 'Chrome' : 'Siti web di Safari'}</b> e scegli <b>Mentre usi l'app</b>.</li>
            {!chromeIos && <li>In Safari, su questa pagina: tocca <b>aA</b> nella barra › <b>Impostazioni sito web</b> › <b>Posizione</b> › <b>Consenti</b>.</li>}
            <li>Torna qui e tocca di nuovo <b>{forMap ? 'Vicino a me' : 'Aggiungi dove sei'}</b>.</li>
          </> : <>
            <li>Tocca il lucchetto accanto all'indirizzo › <b>Autorizzazioni</b> › <b>Posizione</b> › <b>Consenti</b>.</li>
            <li>Controlla che la <b>posizione</b> del telefono sia accesa.</li>
            <li>Torna qui e tocca di nuovo <b>{forMap ? 'Vicino a me' : 'Aggiungi dove sei'}</b>.</li>
          </>}</ol>
        </> : <p className="muted">Il segnale non basta o ci vuole troppo. Riprova all'aperto{forMap ? '.' : ', oppure scrivi la città.'}</p>}
        {!forMap && <form className="geoManual" onSubmit={e => { e.preventDefault(); usePlace(); }}><label htmlFor="geoCity">Oppure scrivi la città</label><div className="geoRow"><input id="geoCity" placeholder="Es. Firenze" autoCapitalize="words" value={placeDraft} onChange={e => setPlaceDraft(e.target.value)} /><button type="submit" className="pill dark" disabled={!placeDraft.trim()}>Usa</button></div></form>}
        <div className="geoActs"><button type="button" className="pill outline" disabled={hereBusy} onClick={() => { close(); if (geoTarget === 'far') findMe(); else if (forMap) goNear(placeOpen ? entryOf(placeOpen) : null); else if (geoTarget === 'status') imHere(); else locateMe(); }}>Riprova</button></div>
        <p className="hint">{forMap ? 'La posizione resta su questo telefono: non la inviamo e non la salviamo.' : 'I tuoi amici vedono solo il nome della città, mai la posizione precisa.'}</p>
      </div></div>; })()}
    {photoMenu && createPortal(<div className="app photoLayer"><div className="overlay" role="presentation" onClick={() => setPhotoMenu(null)}><div className="modal sheet actionSheet photoSheet" role="dialog" aria-modal="true" aria-label="Manda una foto" onClick={e => e.stopPropagation()}>
      <div className="sheetGrab" aria-hidden="true" />
      <div className="asWho"><span className="av" aria-hidden="true">{photoMenu.cover || face(photoMenu.who)}</span><span><strong>Foto o video {photoMenu.target.world ? 'al gruppo' : `a ${photoMenu.label}`}</strong><small>{photoMenu.target.world ? `Solo per chi è in «${photoMenu.label}»` : 'Solo per voi due'}</small></span></div>
      <div className="asGroup">
        <button type="button" className="asRow" onClick={() => camInput.current?.click()}><Camera size={20} /> Scatta una foto o un video</button>
        <button type="button" className="asRow" onClick={() => libInput.current?.click()}><ImageIcon size={20} /> Scegli dalla libreria</button>
      </div>
      <button type="button" className="asCancel" onClick={() => setPhotoMenu(null)}>Annulla</button>
    </div></div></div>, document.body)}
    {photoMenu && <input ref={camInput} type="file" accept="image/*,video/*" capture="environment" hidden aria-label="Scatta una foto" onChange={e => { sendPhotos(photoMenu, [...e.target.files]); e.target.value = ''; }} />}
    {photoMenu && <input ref={libInput} type="file" accept="image/*,video/*" multiple hidden aria-label="Foto dalla libreria" onChange={e => { sendPhotos(photoMenu, [...e.target.files]); e.target.value = ''; }} />}
    {mediaDraft && <MediaCompose draft={mediaDraft} placeFor={placeForMedia} onSend={sendMedia} onClose={() => { mediaDraft.items.forEach(x => URL.revokeObjectURL(x.url)); setMediaDraft(null); }} />}
    {viewPhoto && createPortal(<div className="photoViewer" role="dialog" aria-modal="true" aria-label={viewPhoto.video ? 'Video' : 'Foto'} onClick={() => setViewPhoto(null)}>{viewPhoto.video ? <video src={viewPhoto.video} poster={viewPhoto.poster} controls autoPlay playsInline onClick={e => e.stopPropagation()} /> : <img src={viewPhoto} alt="" />}<button type="button" className="pvClose" aria-label="Chiudi" onClick={() => setViewPhoto(null)}><X size={22} /></button></div>, document.body)}
    {personMenu && (() => { const p = personMenu; const close = () => setPersonMenu(null); const act = f => () => { close(); f(); };
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet actionSheet" role="dialog" aria-modal="true" aria-label={`Azioni per ${nameOf(p)}`} onClick={e => e.stopPropagation()}>
        <div className="sheetGrab" aria-hidden="true" />
        <div className="asWho"><span className="av" aria-hidden="true">{face(p)}</span><span><strong>{nameOf(p)}</strong>{p.handle && <small>@{p.handle}</small>}</span></div>
        <div className="asGroup">
          {screen === 'chat' ? <button type="button" className="asRow" onClick={act(() => openFriend(p))}><UserRound size={20} /> Vedi il profilo</button>
            : <button type="button" className="asRow" onClick={act(() => openChat(p))}><MessageCircle size={20} /> Scrivi un messaggio</button>}
        </div>
        <div className="asGroup">
          <button type="button" className="asRow" onClick={act(() => openReport(p))}><Flag size={20} /> Segnala</button>
          <button type="button" className="asRow danger" onClick={act(() => blockPerson(p))}><Ban size={20} /> Blocca</button>
          <button type="button" className="asRow danger" onClick={act(() => removeFriend(p))}><UserMinus size={20} /> Rimuovi dal Circle</button>
        </div>
        <p className="asNote">Chi blocchi non riceve nessun avviso. Le segnalazioni le esaminiamo entro 24 ore.</p>
        <button type="button" className="asCancel" onClick={close}>Annulla</button>
      </div></div>; })()}
    {blockedList && <div className="overlay" role="presentation" onClick={() => setBlockedList(null)}><div className="modal sheet" role="dialog" aria-modal="true" aria-label="Persone bloccate" onClick={e => e.stopPropagation()}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>Persone bloccate</h2><button className="close" aria-label="Chiudi" onClick={() => setBlockedList(null)}><X /></button></div>
      {blockedList.length ? <div className="friendList">{blockedList.map(b => <div key={b.id} className="friendRow"><span className="av" aria-hidden="true">{face(b)}</span><span className="frText"><strong>{nameOf(b)}</strong><small>@{b.handle}</small></span><button type="button" className="pill outline small" aria-label={`Sblocca ${nameOf(b)}`} onClick={async () => { const ok = await run(() => api.unblockUser(b.id), `Hai sbloccato ${nameOf(b)}`); if (ok !== undefined) setBlockedList(l => l.filter(x => x.id !== b.id)); }}>Sblocca</button></div>)}</div> : <div className="empty compact">Non hai bloccato nessuno.</div>}
      <p className="hint">Sbloccare non vi rende di nuovo amici: dovrete riaggiungervi.</p>
    </div></div>}
    {combineOpen && <div className="overlay" role="presentation" onClick={() => setCombineOpen(false)}><div className="modal sheet combineSheet" role="dialog" aria-modal="true" aria-label="Combina con un'altra raccolta" onClick={e => e.stopPropagation()}>
      <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><div><h2>Combina {activeChips.length === 1 ? `«${activeChips[0].label}» ` : ''}con…</h2><p className="muted">Le vedi una dopo l'altra.</p></div><button className="close" aria-label="Chiudi" onClick={() => setCombineOpen(false)}><X /></button></div>
      <div className="fList">{combinable.map(c => { const n = items.filter(i => i.collection === c.name).length; return <button key={c.name} type="button" className="fRow" aria-label={`Combina con ${c.name}`} onClick={() => { toggleFilter(c.name); setCombineOpen(false); toast(`«${c.name}» aggiunta in sequenza`); }}><span className={'fCov ' + hueFor(c.name)} aria-hidden="true">{[...c.name.trim()][0]?.toUpperCase()}</span><span className="fName">{c.name}<small>{n} {n === 1 ? 'scoperta' : 'scoperte'}</small></span><Plus size={18} aria-hidden="true" className="fGo" /></button>; })}</div>
    </div></div>}
    {showFilters && (() => {
      const SOURCE_ICON = { photo: ImageIcon, note: StickyNote };
      const iconOf = c => { const id = c.key.split(':')[1]; if (c.state) { const S = id === 'done' ? CircleCheck : Clock; return <S size={18} />; } const I = c.source ? (SOURCE_ICON[id] || Link2) : (THEME_ICON[id] || Sparkle); return <I size={18} />; };
      const groupsF = [['Temi', 'Di cosa parlano', chips.filter(c => c.key.startsWith('tema:'))], ['Fonti', 'Da dove arrivano', chips.filter(c => c.source)], ['Stato', 'Da provare o già provate', chips.filter(c => c.state)]];
      const picked = list => list.filter(c => filters.includes(c.key)).length;
      const tile = c => { const on = filters.includes(c.key); return <button key={c.key} className={'fTile' + (on ? ' on' : '')} aria-label={c.aria} aria-pressed={on} onClick={() => toggleFilter(c.key)}><span className="fIco" aria-hidden="true">{on ? <Check size={18} strokeWidth={2.4} /> : iconOf(c)}</span><span className="fName">{c.label}</span><span className="fN" aria-hidden="true">{c.n}</span></button>; };
      const cols = chips.filter(c => c.collection);
      return <div className="overlay" role="presentation" onClick={() => setShowFilters(false)}><div className="modal sheet tall filterSheet fs2" role="dialog" aria-modal="true" aria-label="Filtri" onClick={e => e.stopPropagation()}>
        <div className="sheetGrab" aria-hidden="true" />
        <div className="fsHead"><div><h2>Filtri</h2><p>{filters.length ? `${filters.length} ${filters.length === 1 ? 'filtro attivo' : 'filtri attivi'} · ${filtered.length} ${filtered.length === 1 ? 'scoperta' : 'scoperte'}` : `Tutte le ${items.length} scoperte`}</p></div>{filters.length > 0 && <button type="button" className="fsReset" onClick={() => setFilters([])}>Azzera</button>}<button className="close" aria-label="Chiudi" onClick={() => setShowFilters(false)}><X /></button></div>
        <section className="fsSec"><div className="fsSecHead"><h3>Mostra per</h3></div>
          <div className="fsSeg" role="group" aria-label="Mostra per" style={{ '--i': ['shelves', 'recent', 'date'].indexOf(view) }}><span className="fsThumb" aria-hidden="true" />{[['shelves', 'Raccolte', Layers], ['recent', 'Recenti', Clock], ['date', 'Per data', CalendarDays]].map(([v, label, I]) => <button key={v} className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => { chooseView(v); setShowFilters(false); }}><I size={16} aria-hidden="true" />{label}</button>)}</div></section>
        <section className="fsSec"><div className="fsSecHead"><h3>Ordina</h3><small>Dentro ogni riga</small></div>
          <div className="fsOrder" role="radiogroup" aria-label="Ordina">{[['new', 'Più recenti', ArrowDownWideNarrow], ['old', 'Meno recenti', ArrowUpNarrowWide], ['az', 'A–Z', ArrowDownAZ], ['mine', 'Il mio ordine', ArrowUpDown]].filter(([v]) => v !== 'mine' || view === 'shelves').map(([v, label, I]) => [v, label, I, order === v || (v === 'new' && order === 'mine' && view !== 'shelves')]).map(([v, label, I, on]) => <button key={v} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => setOrder(v)}><I size={16} aria-hidden="true" />{label}</button>)}</div></section>
        {groupsF.map(([name, sub, list]) => list.length > 0 && <section key={name} className="fsSec"><div className="fsSecHead"><h3>{name}</h3><small>{picked(list) ? `${picked(list)} ${picked(list) === 1 ? 'scelto' : 'scelti'}` : sub}</small></div><div className="fGrid">{list.map(tile)}</div></section>)}
        <section className="fsSec"><div className="fsSecHead"><h3>Raccolte</h3><small>{picked(cols) ? `${picked(cols)} ${picked(cols) === 1 ? 'scelta' : 'scelte'}` : 'Le tue raccolte'}</small></div>
          <div className="fList">{cols.map(c => { const on = filters.includes(c.key); return <button key={c.key} className={'fRow' + (on ? ' on' : '')} aria-label={c.label} aria-pressed={on} onClick={() => toggleFilter(c.key)}><span className={'fCov ' + hueFor(c.label)} aria-hidden="true">{[...c.label.trim()][0]?.toUpperCase()}</span><span className="fName">{c.label}</span><span className="fN">{c.n}</span><span className="fCheck" aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}
            <button className="fRow fAdd" onClick={() => { setShowFilters(false); setShowAddCollection(true); }}><span className="fCov" aria-hidden="true"><Plus size={18} /></span><span className="fName">Nuova raccolta</span></button></div></section>
        <p className="fsNote">Puoi sceglierne più di uno. Tra temi (o tra fonti) basta che ne abbia uno; tra gruppi diversi deve averli tutti.</p>
        <div className="fsFoot"><button className="pill primary showResults" onClick={() => setShowFilters(false)}>Mostra {filtered.length} {filtered.length === 1 ? 'scoperta' : 'scoperte'}</button></div>
      </div></div>; })()}
    {bigFace && <div className="overlay faceView" role="dialog" aria-modal="true" aria-label={`Foto di ${bigFace.name}`} onClick={() => setBigFace(null)} onKeyDown={e => e.key === 'Escape' && setBigFace(null)}><img src={bigFace.url} alt={`Foto di ${bigFace.name}`} /><span className="faceName">{bigFace.name}</span><button className="faceClose" aria-label="Chiudi" autoFocus onClick={() => setBigFace(null)}><X size={20} /></button></div>}
    {invite && <div className="overlay" role="presentation"><div className="modal" role="dialog" aria-modal="true" aria-label="Invito"><UserRoundCheck size={28} />{invite.invalid ? <><h2>Invito non disponibile</h2><p className="muted">Questo link non è valido, è scaduto o è già stato usato. Chiedi un nuovo invito.</p><button className="pill dark wide" onClick={() => { setInvite(null); onInviteHandled?.(); }}>Ok</button></> : <><h2>{invite.inviter_name} ti invita nel suo Circle</h2><p className="muted">Accettando diventerete connessi. Nessuno dei due vedrà nulla dell'altro finché non sceglierete di condividerlo.</p><button className="pill dark wide" disabled={busy} onClick={acceptInvite}>Accetta</button><button className="pill outline wide" onClick={() => { setInvite(null); onInviteHandled?.(); }}>Non ora</button></>}</div></div>}

    {!FLOWS.includes(screen) && <nav className="tabbar" aria-label="Sezioni">{tabs.map(t => <button key={t.id} className={'tab' + (tab === t.id ? ' on' : '')} aria-label={t.aria} aria-current={tab === t.id ? 'page' : undefined} onClick={() => goTab(t.id)}><span className="tabIcon">{t.icon}{t.badge > 0 && <span className="badge">{t.badge}</span>}</span><span className="tabLabel">{t.label}</span></button>)}</nav>}
    {newChatOpen && (() => { const q = fold(newChatQ.trim()); const mode = newChatMode; const all = accepted.map(c => c.other);
      const list = all.filter(p => !q || fold(nameOf(p)).includes(q) || fold(p.handle || '').includes(q)).sort((x, y) => nameOf(x).localeCompare(nameOf(y)));
      const title = mode === 'group' ? 'Nuovo gruppo' : mode === 'many' ? 'A più persone' : 'Nuova chat'; const n = newChatPick.length;
      const pick = id => setNewChatPick(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]));
      return <div className="overlay" role="presentation" onClick={() => setNewChatOpen(false)}><div className="modal sheet tall newChatSheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="sheetHead"><h2>{title}</h2><button className="close" aria-label="Chiudi" onClick={() => setNewChatOpen(false)}><X /></button></div>
        {mode === 'group' && <><input className="ncName" aria-label="Nome del gruppo" placeholder="Nome del gruppo" maxLength={60} enterKeyHint="done" value={groupName} onChange={e => setGroupName(e.target.value)} />
          <div className="fsSeg two" role="radiogroup" aria-label="Per cosa è il gruppo" style={{ '--i': groupKind === 'lavoro' ? 1 : 0 }}><span className="fsThumb" aria-hidden="true" />{[['svago', 'Amici', MoreOfUsIcon], ['lavoro', 'Lavoro', Briefcase]].map(([k, l, I]) => <button key={k} type="button" role="radio" aria-checked={groupKind === k} className={groupKind === k ? 'on' : ''} onClick={() => setGroupKind(k)}><I size={16} aria-hidden="true" />{l}</button>)}</div></>}
        {(mode === 'one' || all.length > 6) && all.length > 0 && <div className="search"><Search size={19} /><input aria-label="Cerca un amico" placeholder="Cerca un amico" value={newChatQ} onChange={e => setNewChatQ(e.target.value)} /></div>}
        {mode === 'one' && !q && all.length > 0 && <div className="ncDoors"><button type="button" onClick={() => { setNewChatPick([]); setNewChatMode('group'); }}><UsersRound size={19} aria-hidden="true" /> Nuovo gruppo</button>{all.length > 1 && <button type="button" onClick={() => { setNewChatPick([]); setNewChatMode('many'); }}><Send size={18} aria-hidden="true" /> A più persone</button>}</div>}
        <div className="friendList ncList">{list.map(p => { const on = newChatPick.includes(p.id); return mode === 'one'
          ? <button key={p.id} type="button" className="friendRow" aria-label={`Scrivi a ${nameOf(p)}`} onClick={() => { setNewChatOpen(false); openChat(p); }}><span className="av" aria-hidden="true">{face(p)}</span><span className="frText"><strong>{nameOf(p)}</strong></span><ChevronRight size={18} className="frGo" aria-hidden="true" /></button>
          : <button key={p.id} type="button" role="checkbox" aria-checked={on} className={'friendRow' + (on ? ' on' : '')} aria-label={nameOf(p)} onClick={() => pick(p.id)}><span className="av" aria-hidden="true">{face(p)}</span><span className="frText"><strong>{nameOf(p)}</strong></span><span className={'ncCheck' + (on ? ' on' : '')} aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}</div>
        {!list.length && <div className="empty compact">{all.length ? 'Nessun amico con questo nome.' : 'Aggiungi prima un amico.'}</div>}
        {mode === 'one' || !all.length ? <button type="button" className="pill outline wide" onClick={() => { setNewChatOpen(false); setShowAddPerson(true); }}><UserRoundPlus size={16} /> Aggiungi un amico</button>
          : mode === 'group' ? <button type="button" className="pill primary wide" disabled={busy || !groupName.trim() || !n} onClick={createGroup}>Crea il gruppo{n ? ` · ${n + 1} persone` : ''}</button>
          : <div className="ncMany"><p className="hint">Ognuno lo riceve nella sua chat, senza vedere gli altri.</p><textarea className="ncText" rows={2} aria-label="Messaggio per più persone" maxLength={2000} placeholder="Scrivi il messaggio" value={manyText} onChange={e => setManyText(e.target.value)} /><button type="button" className="pill primary wide" disabled={busy || !n || !manyText.trim()} onClick={sendMany}>Manda{n ? ` a ${n} ${n === 1 ? 'persona' : 'persone'}` : ''}</button></div>}
      </div></div>; })()}
    {spacePickOpen && (() => { const q = fold(spacePickQ.trim()); const all = accepted.map(c => c.other); const n = spaceMembers.length;
      // The people you already share spaces with come first, then by name.
      const shared = id => activeSpaces.filter(w => w.others.some(m => m.user_id === id && m.status === 'active')).length;
      const list = all.filter(p => !q || fold(nameOf(p)).includes(q) || fold(p.handle || '').includes(q)).sort((a, b) => shared(b.id) - shared(a.id) || nameOf(a).localeCompare(nameOf(b)));
      const close = () => setSpacePickOpen(false);
      return <div className="overlay" role="presentation" onClick={close}><div className="modal sheet tall newChatSheet smSheet" role="dialog" aria-modal="true" aria-label="Chi inviti?" onClick={e => e.stopPropagation()}>
        <div className="sheetHead"><h2>Chi inviti?</h2><button className="close" aria-label="Chiudi" onClick={close}><X /></button></div>
        <div className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Cerca un amico" placeholder="Cerca un amico" autoComplete="off" enterKeyHint="done" value={spacePickQ} onChange={e => setSpacePickQ(e.target.value)} /></div>
        <div className="friendList ncList" role="group" aria-label="Amici">{list.map(p => { const on = spaceMembers.includes(p.id); return <button key={p.id} type="button" role="checkbox" aria-checked={on} className={'friendRow' + (on ? ' on' : '')} aria-label={nameOf(p)} onClick={() => { setSpaceMembers(v => (v.includes(p.id) ? v.filter(x => x !== p.id) : [...v, p.id])); if (q) setSpacePickQ(''); }}><span className="av" aria-hidden="true">{face(p)}</span><span className="frText"><strong>{nameOf(p)}</strong></span><span className={'ncCheck' + (on ? ' on' : '')} aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}
          {!list.length && <div className="empty compact">Nessun amico con questo nome.</div>}
          {!q && <button type="button" className="friendRow smAdd" onClick={() => { close(); setShowAddPerson(true); }}><span className="av" aria-hidden="true"><Plus size={20} strokeWidth={1.8} /></span><span className="frText"><strong>Aggiungi un amico</strong></span></button>}</div>
        <button type="button" className="pill primary wide" onClick={close}>{n ? `Fatto · ${n}` : 'Fatto'}</button>
      </div></div>; })()}
    {msgMenu && (() => { const { m, group, who } = msgMenu; const me = m.sender_id === api.me; const mine = reactsOf(m, group).find(r => r.user_id === api.me)?.emoji;
      return <div className="overlay" role="presentation" onClick={() => !justHeld() && setMsgMenu(null)}><div className="modal sheet actionSheet msgSheet" role="dialog" aria-modal="true" aria-label="Messaggio" onClick={e => e.stopPropagation()}>
        <div className="sheetGrab" aria-hidden="true" />
        <div className="msgEmojis" role="group" aria-label="Reagisci">{REACTS.map(([e, l]) => <button key={e} type="button" className={mine === e ? 'on' : ''} aria-label={l} aria-pressed={mine === e} onClick={() => reactTo(m, group, e)}>{e}</button>)}</div>
        <div className="asGroup">
          <button type="button" className="asRow" onClick={() => answerMsg(m, group, who)}><Reply size={20} aria-hidden="true" /> Rispondi</button>
          <button type="button" className="asRow" onClick={() => forwardMsg(m)}><Forward size={20} aria-hidden="true" /> Inoltra</button>
          {!m.media_path && <button type="button" className="asRow" onClick={() => copyMsg(m)}><Copy size={20} aria-hidden="true" /> Copia</button>}
          {me ? <button type="button" className="asRow danger" onClick={() => deleteMsg(m, group)}><Trash2 size={20} aria-hidden="true" /> Elimina</button>
            : who && <button type="button" className="asRow danger" onClick={() => { setMsgMenu(null); openReport(who, m); }}><Flag size={20} aria-hidden="true" /> Segnala</button>}
        </div>
        <button type="button" className="asCancel" onClick={() => setMsgMenu(null)}>Annulla</button>
      </div></div>; })()}
    {fwd && (() => { const q = fold(fwdQ.trim()); const at = p => chatTimeline(p.id).slice(-1)[0]?.at || '';
      const rows = [...accepted.map(c => c.other).map(p => ({ key: 'p:' + p.id, name: nameOf(p), at: at(p), av: <span className="av" aria-hidden="true">{face(p)}</span> })),
        ...activeSpaces.map(w => ({ key: 'w:' + w.id, name: w.name, sub: 'Gruppo', at: spaceChats.last[w.id]?.created_at || '', av: <span className={'av gAv ' + (w.purpose === 'lavoro' ? 'gWork' : hueFor(w.name))} aria-hidden="true">{[...w.name.trim()][0]?.toUpperCase()}</span> }))]
        .filter(r => !q || fold(r.name).includes(q)).sort((x, y) => (fwd.first?.includes(y.key.slice(2)) || 0) - (fwd.first?.includes(x.key.slice(2)) || 0) || String(y.at).localeCompare(String(x.at)));
      return <div className="overlay" role="presentation" onClick={() => setFwd(null)}><div className="modal sheet tall newChatSheet" role="dialog" aria-modal="true" aria-label={fwd.trip ? 'Con chi?' : fwd.ask ? 'Chiedi a' : fwd.fresh ? 'Manda a' : 'Inoltra a'} onClick={e => e.stopPropagation()}>
        <div className="sheetHead"><h2>{fwd.trip ? 'Con chi?' : fwd.ask ? 'Chiedi a' : fwd.fresh ? 'Manda a' : 'Inoltra a'}</h2><button className="close" aria-label="Chiudi" onClick={() => setFwd(null)}><X /></button></div>
        {fwd.ask && <textarea className="fwAsk" rows={2} maxLength={500} aria-label={fwd.trip ? 'Il tuo invito' : 'La tua domanda'} value={fwd.body} onChange={e => setFwd(v => ({ ...v, body: e.target.value }))} />}
        {accepted.length + activeSpaces.length > 6 && <div className="search"><Search size={19} /><input aria-label="Cerca una chat" placeholder="Cerca" value={fwdQ} onChange={e => setFwdQ(e.target.value)} /></div>}
        <div className="friendList ncList">{rows.map(r => { const on = fwdTo.includes(r.key); return <button key={r.key} type="button" role="checkbox" aria-checked={on} className={'friendRow' + (on ? ' on' : '')} aria-label={r.sub ? `${r.sub} ${r.name}` : r.name} onClick={() => setFwdTo(v => (on ? v.filter(x => x !== r.key) : [...v, r.key]))}>{r.av}<span className="frText"><strong>{r.name}</strong>{r.sub && <small>{r.sub}</small>}</span><span className={'ncCheck' + (on ? ' on' : '')} aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</span></button>; })}</div>
        <button type="button" className="pill primary wide" disabled={busy || !fwdTo.length || (fwd.ask && !fwd.body.trim())} onClick={sendForward}>{fwd.trip ? 'Manda l’invito' : fwd.fresh ? 'Manda' : 'Inoltra'}{fwdTo.length > 1 ? ` in ${fwdTo.length} chat` : ''}</button>
      </div></div>; })()}
    {sendItem && (() => {
      const it = sendItem; const kw = keyWords(`${it.title} ${it.note || ''}`);
      // Smart order: friends who saved or wish for something alike first, then the ones you talk to most recently.
      const fits = p => { if (!kw.length) return 0; return [...(friendItemsOf[p.id] || []), ...(wishesOf[p.id] || [])].filter(i => { const t = fold(`${i.title} ${i.note || ''}`); return kw.some(w => t.includes(w)); }).length; };
      const lastAt = p => chatTimeline(p.id).slice(-1)[0]?.at || '';
      const people = accepted.map(c => c.other).map(p => ({ p, f: fits(p), at: lastAt(p) })).sort((a, b) => (b.f - a.f) || (b.at > a.at ? 1 : b.at < a.at ? -1 : 0));
      const one = sendTo.length === 1 ? firstName(personById(sendTo[0])) : '';
      return <div className="overlay" role="presentation" onClick={() => setSendItem(null)}><div className="modal sheet sendSheet" role="dialog" aria-modal="true" aria-label={`Manda «${it.title}»`} onClick={e => e.stopPropagation()}>
        <div className="sendHead"><span className="sendThumb">{photoUrls[it.image_path] ? <Photo url={photoUrls[it.image_path]} /> : (it.url ? <Link2 size={18} /> : <PenLine size={18} />)}</span><span className="frText"><strong>{it.title}</strong><small>{it.url ? hostOf(it.url).replace(/^www\./, '') : 'Una tua scoperta'}</small></span><button className="close" aria-label="Chiudi" onClick={() => setSendItem(null)}><X /></button></div>
        {social && accepted.length ? <div className="pickRow sendPeople" role="group" aria-label="A chi">
          {people.map(({ p, f }) => { const on = sendTo.includes(p.id); return <button key={p.id} type="button" className={'pick' + (on ? ' on' : '')} aria-label={nameOf(p)} aria-pressed={on} onClick={() => setSendTo(v => (on ? v.filter(x => x !== p.id) : [...v, p.id]))}><span className="av" aria-hidden="true">{face(p)}{on && <span className="avCheck"><Check size={13} /></span>}</span><span className="pn">{firstName(p)}</span>{f > 0 && <span className="knows" aria-hidden="true">nei suoi gusti</span>}</button>; })}
          <button type="button" className="pick" aria-label="Fuori app" onClick={shareOut}><span className="av" aria-hidden="true"><Share size={17} /></span><span className="pn">Altre app</span></button>
        </div> : <p className="hint">Non hai ancora amici su morethere: puoi mandarlo con un'altra app.</p>}
        {social && accepted.length > 0 && <>
          <input className="sendMsg" aria-label="Messaggio" maxLength={1000} placeholder={one ? `Due parole per ${one}? (facoltativo)` : 'Aggiungi un messaggio (facoltativo)'} value={message} onChange={e => setMessage(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendNow()} />
          {sendOpts ? <div className="wizSwitches"><Toggle checked={thoughtSave} onChange={setThoughtSave} label={one ? `${one} può salvarne una copia` : 'Possono salvarne una copia'} /><Toggle checked={thoughtAi} onChange={setThoughtAi} label={one ? "Può usarlo con l'AI" : "Possono usarlo con l'AI"} /></div>
            : <button type="button" className="textlink sendMore" onClick={() => setSendOpts(true)}>Permessi: {thoughtSave ? 'può salvarne una copia' : 'solo da vedere'}{thoughtAi ? ' · con l\'AI' : ''} · Cambia</button>}
          <button type="button" className="pill dark wide" disabled={busy || !sendTo.length} onClick={sendNow}><Send size={16} /> {sendTo.length ? `Manda a ${sendTo.length > 2 ? `${sendTo.length} amici` : sendTo.map(id => firstName(personById(id))).join(' e ')}` : 'Scegli a chi mandarlo'}</button>
        </>}
        {(!social || !accepted.length) && <button type="button" className="pill dark wide" onClick={shareOut}><Share size={16} /> Manda con un'altra app</button>}
      </div></div>;
    })()}
    {notice && <div className="toast" role="status"><Check size={17} />{notice}{noticeAct && <button type="button" className="toastAct" onClick={() => { const g = noticeAct.go; setNotice(''); g(); }}>{noticeAct.label}</button>}</div>}
  </div>;
}

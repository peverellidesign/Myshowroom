import React, { useEffect, useMemo, useState } from 'react';
import { Check, KeyRound, Mail, MailCheck } from 'lucide-react';
import { publicOrigin, siteUrl } from './lib/server.js';
import { isObjectionable } from './lib/moderation.js';
import App from './App.jsx';
import SpaceGuest from './SpaceGuest.jsx';
import { captureSpaceLink, readSpaceLink, goIntoSpace, clearSpaceLink } from './lib/spaceLink.js';
import PlacesGuest from './PlacesGuest.jsx';
import { capturePlaceLink, readPlaceLink, holdPlaceLink, keepPlaceLink, clearPlaceLink } from './lib/placeLink.js';
import { supabase, isConfigured, emailLink } from './lib/supabase.js';
import { createRemoteApi } from './lib/api.js';
import { createLocalApi } from './lib/local.js';

// Invitation tokens travel in the URL fragment so they are never sent to a server.
// They are kept in localStorage, so the invite survives the trip through the
// confirmation email (which opens a new tab). After confirming on another
// device the token comes back as ?invite= in the redirect address.
const TOKEN = /^[A-Za-z0-9_-]{20,}$/;
const keep = { get: () => { try { return localStorage.getItem('mt_invite'); } catch { return null; } },
  set: t => { try { localStorage.setItem('mt_invite', t); } catch { /* ignore */ } },
  del: () => { try { localStorage.removeItem('mt_invite'); sessionStorage.removeItem('mt_invite'); } catch { /* ignore */ } } };
function captureInvite() {
  const fromHash = window.location.hash.match(/invite=([A-Za-z0-9_-]{20,})/)?.[1];
  const q = new URLSearchParams(window.location.search);
  const fromQuery = TOKEN.test(q.get('invite') || '') ? q.get('invite') : null;
  if (fromQuery || q.has('invite')) {
    q.delete('invite');
    const rest = q.toString();
    history.replaceState(null, '', window.location.pathname + (rest ? '?' + rest : '') + window.location.hash);
  }
  if (fromHash) history.replaceState(null, '', window.location.pathname + window.location.search);
  const token = fromHash || fromQuery;
  if (token) keep.set(token);
  return keep.get();
}

// Where links in emails bring people back, carrying the invite if there is one.
const returnUrl = () => { const t = keep.get(); const s = readSpaceLink(), l = readPlaceLink(); return publicOrigin() + '/' + (s?.going ? '?space=' + s.token : l?.going ? '?posti=' + l.token : t ? '?invite=' + t : ''); };

// Something shared to morethere: from the Android share sheet (?share=1&title&text&url[&media])
// or from an iPhone Shortcut / any link (?add=<link or text>). Kept until signed in.
function captureShare() {
  const q = new URLSearchParams(window.location.search);
  let found = null;
  if (q.get('share') === '1') found = { title: q.get('title') || '', text: q.get('text') || '', url: q.get('url') || '', media: q.get('media') === '1' };
  else if (q.get('add')) found = { title: '', text: q.get('add'), url: '', media: false };
  if (found) {
    try { sessionStorage.setItem('mt_share', JSON.stringify(found)); } catch { /* ignore */ }
    history.replaceState(null, '', window.location.pathname + window.location.hash);
  }
  try { return JSON.parse(sessionStorage.getItem('mt_share') || 'null'); } catch { return null; }
}

const AUTH_ERRORS = [
  [/Invalid login credentials/i, 'Email o password non corretti.'],
  [/Email not confirmed/i, 'Conferma prima la tua email: controlla la posta.'],
  [/User already registered/i, 'Esiste già un account con questa email. Accedi con la tua password o tocca "Password dimenticata?".'],
  [/Password should be at least/i, 'La password deve avere almeno 8 caratteri.'],
  [/rate limit|too many/i, 'Troppi tentativi. Riprova tra qualche minuto.'],
  [/valid email|invalid format/i, 'Inserisci un indirizzo email valido.'],
  [/^names$/, 'Scrivi nome e cognome.'],
  [/^gender$/, 'Scegli un\'opzione per il sesso.'],
  [/^handle_format$/, 'Il nome utente può avere da 3 a 30 caratteri: lettere minuscole, numeri, punto e trattino basso.'],
  [/^handle_taken$/, 'Questo nome utente è già preso: scegline un altro.'],
];
// A username suggestion from the name: "Maria Rossi" -> "maria.rossi".
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const suggestHandle = (first, last) => [fold(first), fold(last)].filter(Boolean).join('.').slice(0, 30);
const HANDLE_RE = /^[a-z0-9_.]{3,30}$/;
const authError = (e) => AUTH_ERRORS.find(([re]) => re.test(e?.message || ''))?.[1] || 'Accesso non riuscito. Riprova.';

const LINK_ERROR = 'Il link non è più valido: è scaduto o è già stato usato. Chiedine uno nuovo qui sotto.';

function AuthScreen({ hasInvite, space, places, onBack, recovery, linkError, onRecovered }) {
  const [mode, setMode] = useState(recovery ? 'recover' : linkError ? 'reset' : (space || places)?.start || (hasInvite || space || places ? 'signup' : 'signin'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [handle, setHandle] = useState('');
  const [handleTouched, setHandleTouched] = useState(false);
  const [handleFree, setHandleFree] = useState(null); // null = not checked yet
  // Until the person types their own, the username follows the name.
  useEffect(() => { if (!handleTouched) setHandle(suggestHandle(first, last)); }, [first, last, handleTouched]);
  useEffect(() => {
    if (mode !== 'signup' || !HANDLE_RE.test(handle)) { setHandleFree(null); return undefined; }
    let alive = true;
    const t = setTimeout(async () => {
      const { data, error: err } = await supabase.rpc('handle_available', { p_handle: handle });
      if (alive) setHandleFree(err ? null : data);
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [handle, mode]);
  const [error, setError] = useState(linkError ? LINK_ERROR : '');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const go = (m) => { setMode(m); setError(''); setInfo(''); setUnconfirmed(false); setPassword2(''); };
  const twice = mode === 'signup' || mode === 'recover';

  const resend = async () => {
    setError(''); setInfo(''); setBusy(true);
    try {
      const { error: err } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: returnUrl() } });
      if (err) throw err;
      setInfo('Email inviata di nuovo. Guarda anche nello spam.');
    } catch (err) { setError(authError(err)); } finally { setBusy(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) { if (/not confirmed/i.test(err.message)) setUnconfirmed(true); throw err; }
      } else if (mode === 'signup') {
        if (!first.trim() || !last.trim()) throw new Error('names');
        if (!HANDLE_RE.test(handle)) throw new Error('handle_format');
        if (handleFree === false) throw new Error('handle_taken');
        if (password.length < 8) throw new Error('Password should be at least 8');
        if (password !== password2) throw new Error('mismatch');
        if (!agreed) throw new Error('consent');
        if ([first, last, handle.replace(/[._]/g, ' ')].some(isObjectionable) || isObjectionable(`${first} ${last}`)) throw new Error('objectionable');
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { display_name: `${first.trim()} ${last.trim()}`, first_name: first.trim(), last_name: last.trim(), handle, terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() }, emailRedirectTo: returnUrl() },
        });
        if (err) throw err;
        // An address that already has an account: Supabase sends nothing and
        // returns a user without identities. Say so instead of waiting for an email.
        if (!data.session && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) { setMode('signin'); setPassword(''); throw new Error('User already registered'); }
        if (!data.session) setMode('check');
      } else if (mode === 'reset') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: returnUrl() });
        if (err) throw err;
        setInfo('Se esiste un account con questa email, riceverai un link per scegliere una nuova password. Guarda anche nello spam.');
      } else if (mode === 'recover') {
        if (password.length < 8) throw new Error('Password should be at least 8');
        if (password !== password2) throw new Error('mismatch');
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) throw err;
        onRecovered();
      }
    } catch (err) {
      setError(err?.message === 'name' ? 'Scrivi il tuo nome: è così che ti vedranno i tuoi amici.' : err?.message === 'mismatch' ? 'Le due password non coincidono: riscrivile uguali.' : err?.message === 'objectionable' ? 'Questo nome non è ammesso su morethere: scegline un altro.' : err?.message === 'consent' ? 'Per creare l\'account conferma di aver letto i Termini e l\'Informativa sulla privacy.' : authError(err));
    } finally {
      setBusy(false);
    }
  };

  const header = <header className="authHead"><div className="headTitle"><span className="brand authBrand"><img src="/icon.svg" alt="" width="30" height="30" />morethere</span><div className="subtitle">La memoria di tutto ciò che ti ispira.</div></div></header>;

  if (mode === 'check') return (
    <div className="app">
      {header}
      <main>
        <div className="eyebrow">Ultimo passo</div>
        <h1>Controlla la tua email.</h1>
        <p className="muted">Ti abbiamo scritto a <strong>{email.trim()}</strong>. Apri il link nell'email per attivare l'account{space ? ' ed entrare nello spazio' : places ? ' e ritrovare i posti sulla tua mappa' : hasInvite ? ' e accettare l\'invito' : ''}.</p>
        <div className="panel">
          <MailCheck size={28} />
          <small>Non la trovi? Guarda nello spam o nelle promozioni. Il link funziona anche se lo apri da un altro telefono o computer.</small>
          {error && <p className="formerror" role="alert">{error}</p>}
          {info && <p className="forminfo" role="status"><Check size={15} className="inline" /> {info}</p>}
          <button className="pill outline wide" type="button" disabled={busy} onClick={resend}><Mail size={18} /> Invia di nuovo</button>
        </div>
        <div className="authlinks">
          <button className="textlink" onClick={() => go('signin')}>Ho già confermato: accedi</button>
          <button className="textlink" onClick={() => go('signup')}>Email sbagliata? Torna indietro</button>
        </div>
      </main>
    </div>
  );

  const heading = { signin: 'Accedi a morethere.', signup: space ? (space.name ? `Entra in «${space.name}».` : 'Entra nello spazio.') : places ? (places.city ? `${places.city}, sulla tua mappa.` : 'Sulla tua mappa.') : hasInvite ? 'Ti stanno aspettando.' : 'Crea il tuo account.', reset: 'Reimposta la password.', recover: 'Scegli una nuova password.' }[mode];
  const intro = mode === 'reset' ? 'Scrivi l\'email del tuo account: ti mandiamo un link per scegliere una nuova password.'
    : mode === 'recover' ? 'Almeno 8 caratteri. Dopo entri subito.'
    : space ? (mode === 'signup' ? 'Crea il tuo account, ci vuole un minuto: poi vedi tutto e aggiungi anche tu.' : 'Accedi: ti portiamo subito nello spazio.')
    : places ? (mode === 'signup' ? 'Crea il tuo account, ci vuole un minuto: i posti ti aspettano lì.' : 'Accedi: li trovi subito sulla tua mappa.')
    : hasInvite ? (mode === 'signup' ? 'Qualcuno ti ha invitato nel suo Circle. Crea il tuo account: ci vuole un minuto.' : 'Qualcuno ti ha invitato nel suo Circle. Accedi per accettare.')
    : 'Un luogo per raccogliere ciò che conta e condividerlo con le persone di cui ti fidi.';

  return (
    <div className="app">
      {header}
      <main>
        {(mode === 'signin' || mode === 'signup') ? <div className="authSeg" role="group" aria-label="Hai già un account?" style={{ '--i': mode === 'signup' ? 1 : 0 }}>
          <button type="button" aria-pressed={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => go('signin')}>Accedi<small>Ho già un account</small></button>
          <button type="button" aria-pressed={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => go('signup')}>Registrati<small>Non ho un account</small></button>
        </div> : <div className="eyebrow">Password</div>}
        <h1>{heading}</h1>
        <p className="muted">{intro}</p>
        <form className="panel authForm" onSubmit={submit} noValidate>
          {mode === 'signup' && <>
            <div className="nameRow"><div><label htmlFor="a-first">Nome</label><input id="a-first" autoComplete="given-name" autoCapitalize="words" maxLength={40} value={first} onChange={e => setFirst(e.target.value)} /></div>
              <div><label htmlFor="a-last">Cognome</label><input id="a-last" autoComplete="family-name" autoCapitalize="words" maxLength={40} value={last} onChange={e => setLast(e.target.value)} /></div></div>
            <label htmlFor="a-handle">Nome utente</label>
            <div className="handleField"><span aria-hidden="true">@</span><input id="a-handle" autoCapitalize="none" autoCorrect="off" spellCheck="false" maxLength={30} value={handle} onChange={e => { setHandleTouched(true); setHandle(e.target.value.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_.]/g, '')); }} /></div>
            <small className={'handleHint' + (handleFree === false ? ' bad' : handleFree ? ' good' : '')} role="status">{!handle ? 'Con questo nome gli amici ti trovano.' : !HANDLE_RE.test(handle) ? 'Da 3 a 30 caratteri: lettere minuscole, numeri, punto e trattino basso.' : handleFree === false ? 'Già preso: prova un\'altra variante.' : handleFree ? '✓ Disponibile' : 'Controllo…'}</small>
          </>}
          {mode !== 'recover' && <><label htmlFor="a-email">Email</label><input id="a-email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required value={email} onChange={e => setEmail(e.target.value)} /></>}
          {mode !== 'reset' && <><label htmlFor="a-pass">{mode === 'recover' ? 'Nuova password' : 'Password'}</label><input id="a-pass" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={e => setPassword(e.target.value)} />{twice && <small>Almeno 8 caratteri.</small>}</>}
          {twice && <><label htmlFor="a-pass2">Ripeti la password</label><input id="a-pass2" type="password" autoComplete="new-password" minLength={8} required value={password2} onChange={e => setPassword2(e.target.value)} />
            {password2 && <small className={'handleHint ' + (password2 === password ? 'good' : 'bad')} role="status">{password2 === password ? '✓ Coincidono' : 'Non coincidono ancora'}</small>}</>}
          {mode === 'signup' && <label className="consent"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
            <span>Ho almeno 14 anni, accetto i <a href={siteUrl('/terms.html')} target="_blank" rel="noopener">Termini di utilizzo</a> e ho letto l'<a href={siteUrl('/privacy.html')} target="_blank" rel="noopener">Informativa sulla privacy</a>: so quali dati raccoglie morethere e come li usa.</span></label>}
          {error && <p className="formerror" role="alert">{error}</p>}
          {unconfirmed && <button type="button" className="textlink" disabled={busy} onClick={resend}>Invia di nuovo l'email di conferma</button>}
          {info && <p className="forminfo" role="status"><Check size={15} className="inline" /> {info}</p>}
          <button className="pill dark wide" type="submit" disabled={busy}>
            {mode === 'reset' ? <><Mail size={18} /> Invia link</> : <><KeyRound size={18} /> {mode === 'signup' ? 'Crea account' : mode === 'recover' ? 'Salva password' : 'Entra'}</>}
          </button>
        </form>
        <div className="authlinks">
          {mode === 'signin' && <><button className="textlink" onClick={() => go('reset')}>Password dimenticata?</button><div className="authOr"><span>Prima volta qui?</span></div><button className="pill outline wide" onClick={() => go('signup')}>Crea un account</button></>}
          {(mode === 'signup' || mode === 'reset') && <button className="textlink" onClick={() => go('signin')}>Hai già un account? Accedi</button>}
          {onBack && <button className="textlink" onClick={onBack}>Torna allo spazio</button>}
        </div>
        <p className="hint">Il tuo archivio è privato per impostazione predefinita: nessuno lo vede finché non scegli tu cosa condividere e con chi. Niente pubblicità, niente tracciamento. <a href={siteUrl('/terms.html')} target="_blank" rel="noopener">Termini</a> · <a href={siteUrl('/privacy.html')} target="_blank" rel="noopener">Privacy</a></p>
      </main>
    </div>
  );
}

// Bump when the Terms or the Privacy notice change in substance: kept with the account as proof of what was accepted.
const TERMS_VERSION = '2026-12-28';

export default function Root() {
  const [invite, setInvite] = useState(() => captureInvite());
  const [incoming, setIncoming] = useState(() => captureShare());
  // A shared space opened from its link: first what is inside, then (signing in if needed) the space itself.
  const [spaceLink, setSpaceLink] = useState(() => captureSpaceLink());
  const [spaceSeen, setSpaceSeen] = useState(null); // its name, for the sign-up page
  const [openSpace, setOpenSpace] = useState(null); // the space to open inside the app
  const leaveLink = () => { clearSpaceLink(); setSpaceLink(null); };
  // The same for a friend's places in a town.
  const [placeLink, setPlaceLink] = useState(() => capturePlaceLink()); const [placesSeen, setPlacesSeen] = useState(null);
  const leavePlaces = () => { clearPlaceLink(); setPlaceLink(null); };
  const clearIncoming = () => { try { sessionStorage.removeItem('mt_share'); } catch { /* ignore */ } setIncoming(null); };
  const [session, setSession] = useState(undefined);
  const [recovery, setRecovery] = useState(emailLink.recovery);
  const linkError = Boolean(emailLink.error);
  useEffect(() => { if (emailLink.error) history.replaceState(null, '', window.location.pathname + window.location.search); }, []);
  const localApi = useMemo(() => (isConfigured ? null : createLocalApi()), []);

  // An invitation link opened in a tab where the app is already running.
  useEffect(() => {
    const onHash = () => { const t = captureInvite(); if (t) setInvite(t); setSpaceLink(captureSpaceLink()); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!isConfigured) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // Only swap the API when the signed-in user actually changes.
      setSession(prev => (prev?.user?.id === s?.user?.id && prev ? prev : s));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  const api = useMemo(() => (userId ? createRemoteApi({ id: userId }) : null), [userId]);
  const clearInvite = () => { keep.del(); setInvite(null); };

  if (!isConfigured) return <App api={localApi} pendingShare={incoming} onShareHandled={clearIncoming} />;
  // Same picture as the launch screen, so opening the app has no flash.
  if (session === undefined) return <div className="boot" aria-label="morethere"><div><img src="/icon.svg" alt="" width="72" height="72" />morethere</div></div>;
  if (spaceLink && !recovery && !linkError && (session || !spaceLink.going)) return <SpaceGuest key={spaceLink.token + (userId || '')} token={spaceLink.token} signedIn={Boolean(session)} going={spaceLink.going}
    onEnter={(s, start = 'signup') => { setSpaceSeen({ ...s, start }); setSpaceLink(goIntoSpace(spaceLink.token)); window.scrollTo(0, 0); }} onOpen={id => { leaveLink(); setOpenSpace(id); }} onClose={leaveLink} />;
  if (placeLink && !spaceLink && !recovery && !linkError && !placeLink.going) return <PlacesGuest key={placeLink.token + (userId || '')} token={placeLink.token} signedIn={Boolean(session)} onClose={leavePlaces}
    onKeep={(v, start = 'signup') => { setPlacesSeen({ city: v.city, start }); setPlaceLink(keepPlaceLink(placeLink.token)); window.scrollTo(0, 0); }} />;
  const back = spaceLink ? null : placeLink ? () => setPlaceLink(holdPlaceLink(placeLink.token)) : null;
  if (!session || recovery) return <AuthScreen places={!spaceLink && placeLink ? placesSeen || {} : null} space={spaceLink ? spaceSeen || {} : null} onBack={spaceLink ? () => { const token = spaceLink.token; clearSpaceLink(); sessionStorage.setItem('mt_space', token); setSpaceLink({ token, going: false }); } : back} hasInvite={Boolean(invite)} recovery={recovery} linkError={linkError} onRecovered={() => setRecovery(false)} />;
  return <App key={userId} api={api} pendingInvite={invite} onInviteHandled={clearInvite} pendingSpace={openSpace} onSpaceHandled={() => setOpenSpace(null)} pendingPlaces={placeLink?.going ? placeLink.token : null} onPlacesHandled={leavePlaces} pendingShare={incoming} onShareHandled={clearIncoming} />;
}

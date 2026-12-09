import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import type { User } from '../shared/types';
import { ApiError, get, isDemo, post } from './api';

/** Campo password con pulsante "Mostra/Nascondi" (meno errori di battitura, specie su telefono). */
function PasswordField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
  describedBy?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span>{props.label}</span>
      <span className="pwdWrap">
        <input
          type={show ? 'text' : 'password'}
          autoComplete={props.autoComplete}
          autoFocus={props.autoFocus}
          value={props.value}
          onChange={e => props.onChange(e.target.value)}
          aria-describedby={props.describedBy}
          required
        />
        <button type="button" className="iconBtn" aria-label={show ? 'Nascondi password' : 'Mostra password'} onClick={() => setShow(!show)}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}

const Brand = () => (
  <div className="brand">
    <strong>myshowroom</strong>
    <small>by Peverelli Design</small>
  </div>
);
const AuthHero = () => (
  <div className="authHero">
    <div className="heroOverlay">
      <span className="eyebrow">Peverelli Design · dal 1929</span>
      <h1>
        Lo showroom,
        <br />
        ovunque tu sia.
      </h1>
      <p>Prodotti, disponibilità e clienti di tutte le sedi, in un unico spazio.</p>
    </div>
  </div>
);

/** Pagina del link di invito: la persona sceglie la propria password ed entra. */
export function Invite({ token, onDone }: { token: string; onDone: () => void }) {
  const [info, setInfo] = useState<{ name: string; email: string; site: string } | null>(null);
  const [invalid, setInvalid] = useState('');
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ name: string; email: string; site: string }>(`/api/public/invite/${token}`)
      .then(setInfo)
      .catch(e => setInvalid(e instanceof ApiError && e.status !== 0 ? e.message : 'Server non raggiungibile: controlla la connessione e riprova.'));
  }, [token]);
  const longEnough = pwd.length >= 10;
  const same = pwd.length > 0 && pwd === pwd2;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!longEnough) return setError('La password deve avere almeno 10 caratteri.');
    if (!same) return setError('Le due password non coincidono: riscrivi la conferma.');
    setBusy(true);
    try {
      await post(`/api/public/invite/${token}`, { password: pwd });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Connessione non riuscita: riprova.');
    } finally {
      setBusy(false);
    }
  };
  const first = info?.name.trim().split(/\s+/)[0];
  return (
    <div className="authShell">
      <AuthHero />
      {invalid ? (
        <div className="authPanel">
          <Brand />
          <span className="eyebrow">Link di accesso</span>
          <h1>Link non valido</h1>
          <p className="lead">{invalid}</p>
          <a className="btn" href="/">
            Vai alla pagina di accesso <ArrowRight size={16} />
          </a>
        </div>
      ) : !info ? (
        <div className="authPanel">
          <Brand />
          <p className="hint">Verifico il link…</p>
        </div>
      ) : (
        <form className="authPanel" onSubmit={submit} noValidate>
          <Brand />
          <span className="eyebrow">Primo accesso</span>
          <h1>Ciao {first}</h1>
          <p className="lead">Scegli la tua password per entrare in myshowroom. Ti servirà ogni volta insieme alla tua email.</p>
          <div className="field">
            <span>Email di accesso</span>
            <span className="readonlyValue">{info.email}</span>
          </div>
          <PasswordField label="Nuova password" value={pwd} onChange={setPwd} autoComplete="new-password" autoFocus describedBy="pwd-rules" />
          <PasswordField label="Ripeti la password" value={pwd2} onChange={setPwd2} autoComplete="new-password" describedBy="pwd-rules" />
          <ul className="pwdRules" id="pwd-rules" aria-live="polite">
            <li className={longEnough ? 'ok' : ''}>
              <Check size={14} aria-hidden="true" /> Almeno 10 caratteri
            </li>
            <li className={same ? 'ok' : ''}>
              <Check size={14} aria-hidden="true" /> Le due password coincidono
            </li>
          </ul>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn" type="submit" disabled={busy}>
            {busy ? (
              'Un attimo…'
            ) : (
              <>
                Salva la password ed entra <ArrowRight size={16} />
              </>
            )}
          </button>
          <p className="hint authFoot">© Peverelli Design · Como · Milano Brera · Lugano · Dubai</p>
        </form>
      )}
    </div>
  );
}

export function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [email, setEmail] = useState(isDemo() ? 'admin@peverelli.demo' : '');
  const [password, setPassword] = useState(isDemo() ? 'myshowroom-demo' : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      onLogin((await post<{ user: User }>('/api/auth/login', { email, password })).user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Connessione non riuscita.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="authShell">
      <AuthHero />
      <form className="authPanel" onSubmit={submit}>
        <Brand />
        <span className="eyebrow">Accesso riservato</span>
        <h1>Accedi</h1>
        <p className="lead">Usa l’email aziendale e la tua password.</p>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
        </label>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? (
            'Accesso…'
          ) : (
            <>
              Accedi <ArrowRight size={16} />
            </>
          )}
        </button>
        <div className="authHelp">
          <p>
            <strong>Primo accesso?</strong> Apri il link personale che hai ricevuto via email o messaggio: lì scegli la tua password.
          </p>
          <p>
            <strong>Password dimenticata?</strong> Chiedi a un amministratore di myshowroom un nuovo link.
          </p>
        </div>
        {isDemo() && <p className="hint">Demo: credenziali precompilate. Consulente: giulia@peverelli.demo · myshowroom-demo</p>}
        <p className="hint authFoot">© Peverelli Design · Como · Milano Brera · Lugano · Dubai</p>
      </form>
    </div>
  );
}

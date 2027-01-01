import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { supabase } from './lib/supabase.js';
import { siteUrl } from './lib/server.js';
import { shortTitle } from './lib/atlas.js';

const mapsFor = (p, city) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([shortTitle(p.title, city), p.address, city].filter(Boolean).join(', '))}`;

// The places someone you know sent you, seen from their link: what they are, where, and one button to keep them.
export default function PlacesGuest({ token, signedIn, onKeep, onClose }) {
  const [list, setList] = useState(undefined); const [error, setError] = useState(''); // undefined loading, null no longer valid
  useEffect(() => { let live = true; (async () => { const { data, error: err } = await supabase.rpc('view_place_link', { p_token: token }); if (!live) return; if (err) setError('Non riesco ad aprire l’elenco. Controlla la connessione e riprova.'); else setList(data?.places?.length ? data : null); })(); return () => { live = false; }; }, [token, signedIn]);
  const head = <header className="sgHead"><span className="brand authBrand"><img src="/icon.svg" alt="" width="26" height="26" />morethere</span><button type="button" className="textlink" onClick={() => (signedIn || !list ? onClose() : onKeep(list, 'signin'))}>{signedIn ? 'Non ora' : 'Accedi'}</button></header>;
  if (list === undefined) return <div className="app sgPage">{head}<main>{error ? <div className="sgEmpty" role="alert"><p>{error}</p><button type="button" className="pill primary" onClick={() => window.location.reload()}>Riprova</button></div> : <p className="sgEmpty" role="status">Apro l’elenco…</p>}</main></div>;
  if (list === null) return <div className="app sgPage">{head}<main><div className="sgEmpty"><h1>Link non più attivo</h1><p>Chi te l’ha mandato lo ha disattivato. Chiedi un link nuovo.</p></div></main></div>;
  const n = list.places.length;
  return <div className="app sgPage pgPage">{head}
    <main>
      <h1 className="sgTitle">{list.city}</h1>
      <p className="sgBy">{n === 1 ? 'Un posto' : `${n} posti`} di {list.owner}</p>
      <ul className="pgList">{list.places.map((p, k) => { const t = shortTitle(p.title, list.city); return <li key={k}><a className="plMain" href={mapsFor(p, list.city)} target="_blank" rel="noopener noreferrer" aria-label={`${t}: apri nelle mappe`}>
        <span className="plPic" aria-hidden="true">{[...t][0]?.toUpperCase()}</span><span className="plText"><strong>{t}</strong>{(p.address || p.tried) && <small>{p.tried && <b className="pgTried"><Check size={12} strokeWidth={3} aria-hidden="true" /> Provato{p.address ? ' · ' : ''}</b>}{p.address}</small>}</span><ArrowUpRight size={16} aria-hidden="true" /></a></li>; })}</ul>
      <p className="sgLegal"><a href={siteUrl('/privacy.html')} target="_blank" rel="noopener">Privacy</a> · <a href={siteUrl('/terms.html')} target="_blank" rel="noopener">Termini</a> · <a href={siteUrl('/support.html')} target="_blank" rel="noopener">Segnala un problema</a></p>
    </main>
    <div className="sgBar"><button type="button" className="pill primary" onClick={() => onKeep(list)}>{list.mine ? 'Apri la tua mappa' : n === 1 ? 'Tienilo sulla tua mappa' : 'Tienili sulla tua mappa'}</button>{!list.mine && !list.friends && <small className="pgNote">{list.owner} riceverà la tua richiesta di amicizia</small>}</div>
  </div>;
}

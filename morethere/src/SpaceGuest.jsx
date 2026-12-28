import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, FileText, Link2, PenLine } from 'lucide-react';
import { supabase } from './lib/supabase.js';
import { siteUrl } from './lib/server.js';
import { spaceLinkPhotos } from './lib/spaceLink.js';

const host = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '') : ''; } catch { return ''; } };

// A shared space seen from its link: what is inside, and one button to come in.
export default function SpaceGuest({ token, signedIn, going, onEnter, onOpen, onClose }) {
  const [space, setSpace] = useState(undefined); // undefined loading, null not valid
  const [photos, setPhotos] = useState({});
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');

  const join = async () => {
    setBusy(true); setError('');
    const { data, error: err } = await supabase.rpc('join_world_link', { p_token: token });
    if (err) { setBusy(false); return /link_invalid/.test(err.message) ? setSpace(null) : setError('Non siamo riusciti a farti entrare. Controlla la connessione e riprova.'); }
    onOpen(data);
  };
  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error: err } = await supabase.rpc('view_world_link', { p_token: token });
      if (!live) return;
      if (err) { setError('Non riesco ad aprire lo spazio. Controlla la connessione e riprova.'); return; }
      if (data?.member_of) return onOpen(data.member_of);
      if (data && signedIn && going) return join();
      setSpace(data);
      if (data) { const got = await spaceLinkPhotos(token, [...new Set([data.cover_path, ...data.items.map(i => i.image_path)].filter(Boolean))]).catch(() => ({})); if (live) setPhotos(got); }
    })();
    return () => { live = false; };
  }, [token, signedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const head = <header className="sgHead"><span className="brand authBrand"><img src="/icon.svg" alt="" width="26" height="26" />morethere</span><button type="button" className="textlink" onClick={() => (signedIn || !space ? onClose() : onEnter(space, 'signin'))}>{signedIn ? 'Non ora' : 'Accedi'}</button></header>;
  if (space === undefined) return <div className="app sgPage">{head}<main>{error ? <div className="sgEmpty" role="alert"><p>{error}</p><button type="button" className="pill primary" onClick={() => window.location.reload()}>Riprova</button></div> : <p className="sgEmpty" role="status">Apro lo spazio…</p>}</main></div>;
  if (space === null) return <div className="app sgPage">{head}<main><div className="sgEmpty"><h1>Link non più attivo</h1><p>Chi ha creato lo spazio lo ha disattivato. Chiedi un link nuovo.</p></div></main></div>;

  const cover = photos[space.cover_path];
  return <div className="app sgPage">{head}
    <main>
      {cover && <img className="sgCover" src={cover} alt="" />}
      <h1 className="sgTitle">{space.name}</h1>
      <p className="sgBy">Condiviso da {space.owner}</p>
      {space.items.length ? <div className="sgGrid">{space.items.map(i => { const site = host(i.url); const img = photos[i.image_path]; const Tag = site ? 'a' : 'article';
        return <Tag key={i.id} className="sgCard" {...(site ? { href: i.url, target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <span className="sgImg">{img ? <img src={img} alt="" loading="lazy" /> : i.file_kind ? <FileText size={26} strokeWidth={1.6} aria-hidden="true" /> : site ? <Link2 size={26} strokeWidth={1.6} aria-hidden="true" /> : i.note ? <span className="sgNote">{i.note}</span> : <PenLine size={26} strokeWidth={1.6} aria-hidden="true" />}</span>
          <strong>{i.title}</strong>
          {i.note && (img || site || i.file_kind) && <p>{i.note}</p>}
          {site ? <small>{site} <ArrowUpRight size={13} aria-hidden="true" /></small> : i.file_kind ? <small>{i.file_kind.toUpperCase()} · si apre entrando</small> : null}
        </Tag>; })}</div>
        : <p className="sgEmpty">Ancora niente qui: entra e aggiungi la prima cosa.</p>}
      {space.total > space.items.length && <p className="sgMore">E altre {space.total - space.items.length}: le vedi entrando.</p>}
      <p className="sgLegal"><a href={siteUrl('/privacy.html')} target="_blank" rel="noopener">Privacy</a> · <a href={siteUrl('/terms.html')} target="_blank" rel="noopener">Termini</a> · <a href={siteUrl('/support.html')} target="_blank" rel="noopener">Segnala un problema</a></p>
    </main>
    <div className="sgBar">{error && <p className="formerror" role="alert">{error}</p>}<button type="button" className="pill primary" disabled={busy} onClick={() => (signedIn ? join() : onEnter(space))}>{busy ? 'Entro…' : 'Entra e partecipa'} {!busy && <ArrowRight size={18} aria-hidden="true" />}</button></div>
  </div>;
}

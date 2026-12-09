import React, { useEffect, useState } from 'react';
import { blobUrl, isDemo } from './api';

/** Segnaposto neutro per foto mancanti o non caricabili (grigio "mist" con pittogramma sottile). */
const PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="#ECEDEF"/><g fill="none" stroke="#A9ACAE" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(176 126)"><rect x="0" y="0" width="48" height="40" rx="6"/><circle cx="15" cy="13" r="4"/><path d="M48 28 34 16 6 40"/></g></svg>',
  );

/** Immagine prodotto: link https diretti, file caricati serviti dall'API (o blob nella demo). Se manca o non si carica mostra un segnaposto. */
export function Img({ src, loading = 'lazy', ...rest }: React.ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const needsBlob = isDemo() && src.startsWith('/api/');
  const [url, setUrl] = useState(needsBlob ? '' : src);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    if (!needsBlob) {
      setUrl(src);
      return;
    }
    let alive = true;
    blobUrl(src)
      .then(u => alive && setUrl(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [src, needsBlob]);
  if (!src || failed) return <img {...rest} src={PLACEHOLDER} data-missing="" />;
  return url ? <img loading={loading} decoding="async" src={url} onError={() => setFailed(true)} {...rest} /> : <img {...rest} />;
}

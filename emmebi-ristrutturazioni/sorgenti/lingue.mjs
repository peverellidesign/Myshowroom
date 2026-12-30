// Traduzioni: le pagine nascono in italiano, poi ogni testo si cerca nel dizionario della lingua (sorgenti/lingue/xx.mjs).
import { readFileSync } from 'node:fs'
export const LINGUE = [['it', 'IT', 'Italiano'], ['en', 'EN', 'English'], ['fr', 'FR', 'Français'], ['de', 'DE', 'Deutsch'], ['es', 'ES', 'Español'], ['he', 'עב', 'עברית']]
export const dizionari = Object.fromEntries(LINGUE.slice(1).map(([l]) => [l, JSON.parse(readFileSync(new URL(`./lingue/${l}.json`, import.meta.url)))]))
// i testi che scrive sito.js
export const TESTI_JS = ['Ferma le immagini', 'Fai scorrere le immagini', 'Apri la porta', 'Chiudi la porta', 'Per vederti aprire la porta.', 'E trovare la tua casa, finita.', 'Foto ingrandita', 'Ferma le storie', 'Fai scorrere le storie', 'Chiudi la foto', 'Foto precedente', 'Foto successiva', 'Chiudi', 'Scrivi il tuo nome e un numero di telefono, così possiamo richiamarti.', 'Invio in corso…', 'Richiesta inviata. Ti richiamiamo al numero che ci hai lasciato.', 'La richiesta non è partita. Riprova, oppure scrivi a {mail}.', 'Si apre la tua email già compilata: premi invia. Se non si apre, scrivi a {mail}.']
const NOMI = new Set([...LINGUE.flat(), 'Emmebi Technical Services L.L.C.', 'Emmebi', 'Peverelli Design', 'Elle Emme Immobiliare', 'Naviglio Grande', 'OpenStreetMap', 'Via Morimondo, 26', 'Audio'])
const ATTRIBUTI = /^(alt|aria-label|data-testo|data-nome|data-qui|data-invito|content|placeholder)$/
const SALTA = v => NOMI.has(v) || !/\p{L}{2}/u.test(v) || /^(https?:|mailto:|tel:|img\/|width=|#|[\w.+-]+@|index,|noindex|website|summary)/.test(v)
export const dec = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&')
const enc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Passa ogni testo visibile di una pagina a f(testo) e lo sostituisce con il risultato. */
export const passa = (html, f) => html.split(/(<(?:script|style)\b[\s\S]*?<\/(?:script|style)>|<[^>]*>)/).map((t, i) => {
  const g = v => { const [, a, x, b] = v.match(/^(\s*)([\s\S]*?)(\s*)$/); return SALTA(x) ? v : a + enc(f(dec(x))) + b }
  if (i % 2 === 0) return g(t)
  if (/^<(script|style)/.test(t)) return t
  return t.replace(/([\w-]+)="([^"]*)"/g, (m, n, v) => ATTRIBUTI.test(n) ? `${n}="${g(v)}"` : m)
}).join('')
/** Traduce una pagina intera; i testi senza traduzione restano in italiano e finiscono in manca. */
export const traduci = (html, l, manca) => passa(html, t => dizionari[l][t] ?? (manca.add(t), t))
  .replace(/(<a href="tel:\+39\d+">)(?=\d)/g, '$1+39 ').replace('<html lang="it">', `<html lang="${l}"${l === 'he' ? ' dir="rtl"' : ''}>`)

// Mappa dello showroom: strade vere (dati © OpenStreetMap, licenza ODbL) disegnate nello stile del sito. Nessun cookie, nessun servizio esterno.
import { readFileSync } from 'node:fs'
const m = JSON.parse(readFileSync(new URL('./mappa.json', import.meta.url), 'utf8'))
const via = k => m[k] ? `<path class="m-${k}" d="${m[k]}"/>` : ''
export const mappa = () => `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${['verde', 'acqua', 'vie', 'medie', 'grandi'].map(via).join('')}<path id="m-naviglio" class="m-guida" d="${m.guida || ''}"/><path class="m-mia" pathLength="1" d="${m.mia}"/><text class="m-nome" dy="-16"><textPath href="#m-naviglio" startOffset="50%" text-anchor="middle">Naviglio Grande</textPath></text><g class="m-segno"><circle class="m-onda" cx="800" cy="468" r="26"/><path d="M800 468l-30-46v-62h60v62z"/><circle cx="800" cy="391" r="10"/></g></svg>`

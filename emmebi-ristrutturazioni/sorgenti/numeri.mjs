// I NUMERI: quattro disegni in cui ogni segno vale uno (una casa, un anno, una porta, un continente)
const s = (w, h, dentro) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${dentro}</svg>`
const n = v => +v.toFixed(1)
// una casetta per progetto, una colonna alla volta
const case_ = q => { const r = 10, c = Math.ceil(q / r), p = 480 / c; return s(480, r * 19 - 4, Array.from({ length: c }, (_, x) => `<path class="nasce" style="--i:${x}" d="${Array.from({ length: Math.min(r, q - x * r) }, (_, y) => `M${n(x * p + 1)},${y * 19 + 15}v-9l${n(p / 2 - 2)},-5l${n(p / 2 - 2)},5v9z`).join('')}"/>`).join('')) }
// un metro da cantiere: una tacca per anno
const metro = (da, a) => { const q = a - da, p = 464 / q; return s(480, 186, `<path class="base" d="M8,120H472"/>${Array.from({ length: q + 1 }, (_, i) => { const t = (da + i) % 10 === 0 || !i || i === q; return `<path class="nasce${t ? ' forte' : ''}" style="--i:${i}" d="M${n(8 + i * p)},120V${t ? 40 : 82}"/>` }).join('')}<text x="8" y="150">${da}</text><text x="472" y="150" text-anchor="end">${a}</text>`) }
// una porta per nazione: si aprono una dopo l'altra
const porte = q => { const c = 10, p = 48; return s(480, Math.ceil(q / c) * 62, Array.from({ length: q }, (_, i) => { const x = i % c * p + 9, y = Math.floor(i / c) * 62 + 4; return `<path class="vano" d="M${x},${y}h30v50h-30z"/><path class="anta" style="--i:${i}" d="M${x},${y}l17,7v50l-17,-7z"/>` }).join('')) }
// l'anello dei sette continenti
const anello = q => { const R = 88, r = 58, P = (g, d) => `${n(89 + d * Math.sin(g))},${n(93 - d * Math.cos(g))}`; return s(480, 186, Array.from({ length: 7 }, (_, i) => { const a = i * Math.PI * 2 / 7 + .035, b = (i + 1) * Math.PI * 2 / 7 - .035; return `<path class="${i < q ? 'fatto' : 'resto'}" style="--i:${i * 5}" d="M${P(a, R)}A${R},${R} 0 0 1 ${P(b, R)}L${P(b, r)}A${r},${r} 0 0 0 ${P(a, r)}z"/>` }).join('')) }
export const grafici = { case_, metro, porte, anello }

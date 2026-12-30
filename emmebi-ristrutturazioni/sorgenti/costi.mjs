// Quattro lastre, tre promesse: separate sono le voci del preventivo, a scala il calendario, riunite combaciano con la sagoma promessa.
const D = 92, H = 14, C = .866
const n = x => +x.toFixed(1), pr = (x, y, z = 0) => `${n((x - y) * C)} ${n((x + y) * .5 - z)}`
const via = (v, chiuso = 1) => 'M' + v.map(q => pr(...q)).join('L') + (chiuso ? 'Z' : '')
const serie = (k, f) => Array.from({ length: k }, (_, i) => f(i)).join('')
const su = (x0, x1, y0, y1) => via([[x0, y0, H], [x1, y0, H], [x1, y1, H], [x0, y1, H]]), riga = (...v) => via(v.map(([x, y]) => [x, y, H]), 0)
const u = D / 8
const TRAME = [
  // demolizioni: mattoni, alcuni già tolti
  `<path class="fine" d="${serie(7, i => riga([0, (i + 1) * u], [D, (i + 1) * u]))}${serie(8, r => serie(4, k => { const x = (k + (r % 2 ? .5 : 1)) * D / 4; return x < D ? riga([x, r * u], [x, (r + 1) * u]) : '' }))}"/><path class="pieno" d="${[[1, 1, 1.5], [1, 4, 2], [2, 5, 1.5], [3, 6, 1], [2, 2, 3], [0, 7, 1.5]].map(([k, r]) => { const x = (k + (r % 2 ? .5 : 0)) * D / 4; return su(x, x + D / 4, r * u, (r + 1) * u) }).join('')}"/>`,
  // impianti: tubi e scatole
  `<path class="tubo" d="${riga([0, 2 * u], [3 * u, 2 * u], [3 * u, 6 * u], [6 * u, 6 * u], [6 * u, D])}${riga([0, 3 * u], [2 * u, 3 * u], [2 * u, 7 * u], [5 * u, 7 * u], [5 * u, D])}${riga([4.5 * u, 0], [4.5 * u, 4 * u], [D, 4 * u])}"/><path class="pieno" d="${su(5.9 * u, 7 * u, 1.4 * u, 2.5 * u)}${su(.8 * u, 1.6 * u, 5 * u, 5.8 * u)}"/><path class="fine" d="${riga([6.4 * u, 2.5 * u], [6.4 * u, 4 * u])}"/>`,
  // rivestimenti: piastrelle
  `<path class="grigio" d="${serie(64, k => { const x = k % 8, y = k >> 3; return (x + y) % 2 ? su(x * u, (x + 1) * u, y * u, (y + 1) * u) : '' })}"/><path class="fine" d="${serie(7, i => riga([0, (i + 1) * u], [D, (i + 1) * u]) + riga([(i + 1) * u, 0], [(i + 1) * u, D]))}"/>`,
  // finiture: parquet a spina ungherese
  `<path class="grigio" d="${serie(4, c => serie(5, r => { const x = c * D / 4, w = D / 4, a = c % 2 ? 0 : 1, y = r * D / 5, h = D / 10, k = c % 2 ? h : -h, y0 = Math.max(0, y); return via([[x, Math.min(D, Math.max(0, y0 + (a ? h : 0))), H], [x + w, Math.min(D, Math.max(0, y0 + (a ? h : 0) + k)), H], [x + w, Math.min(D, Math.max(0, y0 + (a ? h : 0) + k + h)), H], [x, Math.min(D, y0 + (a ? h : 0) + h), H]]) }))}"/><path class="fine" d="${serie(3, i => riga([(i + 1) * D / 4, 0], [(i + 1) * D / 4, D]))}"/>`
]
const lastra = `<path class="sopra" d="${su(0, D, 0, D)}"/>`, fianchi = `<path class="fy" d="${via([[0, D, 0], [D, D, 0], [D, D, H], [0, D, H]])}"/><path class="fx" d="${via([[D, 0, 0], [D, D, 0], [D, D, H], [D, 0, H]])}"/>`
const bordo = `<path class="orlo" d="${su(0, D, 0, D)}${via([[0, D, H], [0, D, 0], [D, D, 0], [D, 0, 0], [D, 0, H]], 0)}${via([[D, D, H], [D, D, 0]], 0)}"/>`
const PASSO = 34, dove = i => `--costi:92px,${152 - i * 44}px;--tempi:${n(104 + i * PASSO * C)}px,${n(142 - i * (H + PASSO / 2))}px;--fatto:92px,${n(124 - i * H)}px;--i:${i}`
const VOCI = ['Demolizioni', 'Impianti', 'Rivestimenti', 'Finiture']
// sagoma promessa: poco più larga del blocco
const g = 4, h = 4 * H, sagoma = 'M' + [[-g, -g, h + g], [D + g, -g, h + g], [D + g, -g, -g], [D + g, D + g, -g], [-g, D + g, -g], [-g, D + g, h + g]].map(q => pr(...q)).join('L') + 'Z'
const asse = (y, x = D + 15) => pr(x, y).split(' ').map(Number), [ax, ay] = asse(D), [bx, by] = asse(-3 * PASSO)
export const costi = `<svg class="costi" viewBox="0 0 320 262" aria-hidden="true"><g class="promesso" transform="translate(92 124)"><path d="${sagoma}"/></g>
<g class="tempo" transform="translate(104 142)"><path class="base" d="M${ax} ${ay}L${bx} ${by}"/><path class="corsa" pathLength="1" d="M${ax} ${ay}L${bx} ${by}"/>${serie(4, i => { const [x, y] = asse(D - i * PASSO); return `<circle cx="${x}" cy="${y}" r="2.6"/>` })}<circle class="arrivo" cx="${bx}" cy="${by}" r="5"/><text x="${ax + 10}" y="${ay + 12}">Primo giorno</text><text x="${bx - 2}" y="${by + 24}">Chiavi</text></g>
${VOCI.map((v, i) => `<g class="lastra l${i}" style="${dove(i)}">${fianchi}${lastra}${TRAME[i]}${bordo}<g class="voce"><path d="M${n(D * C)} ${n(D / 2 - H / 2)}H112"/><text x="118" y="${n(D / 2 - H / 2 + 4.5)}">${v}</text></g></g>`).join('')}
<g class="patto"><path d="M${n(92 + (D + g) * C + g * C)} ${n(124 + D / 2 - h - g)}H204"/><text x="210" y="${n(124 + D / 2 - h - g + 4.5)}">Promesso</text><path d="M${n(92 + D * C)} ${n(124 + D / 2 - 14)}H204"/><text x="210" y="${n(124 + D / 2 - 14 + 4.5)}">Fatto</text></g></svg>`
export const promesse = [
  ['Costi', 'Costi chiari', 'Un preventivo diviso voce per voce: sai quanto costa ogni lavoro prima di iniziare.'],
  ['Tempi', 'Tempi chiari', 'Un calendario con tutte le fasi, dal primo giorno alle chiavi. Sai sempre a che punto siamo.'],
  ['Promesse', 'Promesse mantenute', 'Quello che scriviamo è quello che facciamo. Se qualcosa cambia, lo decidi prima tu.']
]

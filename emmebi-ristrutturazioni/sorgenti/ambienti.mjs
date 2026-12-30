// Gli altri ambienti da toccare: showroom domotico, sala cinema, casa arredata con Peverelli Design, casa da comprare o vendere.
// Stessa stanza e stesse misure di stanza.mjs. Ogni disegno cambia con data-stato (0, 1, 2...) sul riquadro che lo contiene.
import { pezzi } from './stanza.mjs'
const { H, T, L, W, PX, FY, FZ, A, B, F, FL, FI, p, pr, i, svg, spina, tondo, pavimento, pareti, tagli, finestra, box, palla, cilindro, cerchio, pezzo, riq, fronte, fianco, copertura } = pezzi
const serie = (n, f) => Array.from({ length: n }, (_, k) => f(k)).join('')
const g = (c, x) => `<g class="${c}">${x}</g>`
const legno = id => tondo.replace('CLIP', 'taglio-' + id) + pavimento + `<g clip-path="url(#taglio-${id})">${p(spina.map(([q]) => F(...q)), 'spina')}`
const chiusa = p(A(...PX, 0, 2.1), 'anta') + p([[PX[1] - .14, 0, 1], [PX[1] - .14, 0, 1.18]], 'maniglia', 0)
const zoccolo = p([[[0, W, .13], [0, 0, .13], [PX[0], 0, .13]], [[PX[1], 0, .13], [L, 0, .13]]], 'rilievo', 0)
const led = p([[0, W, 2.46], [0, 0, 2.46], [L, 0, 2.46]], 'led', 0)
// lo schermo sulla parete di sinistra: scende a strisce, poi si accende il film
const schermo = (y0, y1, z0, z1, x = .05) => {
  const n = 9, s = (z1 - z0) / n, q = (u, v) => [x, y1 - (y1 - y0) * u, z0 + (z1 - z0) * v] // u: da sinistra a destra, v: dal basso
  const film = p(B(y0 + .06, y1 - .06, z0 + .06, z1 - .06, x), 'cielo') + p(cerchio(1, 0, 0, 0).map(([a, b]) => q(.66 + a * .085, .62 + b * .155)), 'astro')
    + p([q(.02, .03), q(.02, .3), q(.16, .5), q(.3, .3), q(.44, .62), q(.62, .24), q(.74, .4), q(.98, .16), q(.98, .03)], 'monte') + p([q(.02, .03), q(.02, .16), q(.22, .26), q(.46, .12), q(.72, .2), q(.98, .08), q(.98, .03)], 'piano')
  return p(B(y0 - .08, y1 + .08, z1, z1 + .12, x), 'cassetta') + g('telo', serie(n, k => p(B(y0, y1, z1 - (k + 1) * s, z1 - k * s, x), 'striscia', 1, i(k * 70)))) + g('film', film)
}
const fascio = (o, y0, y1, z0, z1, x = .05) => g('fascio', p([[o, [x, y0, z1], [x, y1, z1]], [o, [x, y1, z1], [x, y1, z0]], [o, [x, y0, z0], [x, y0, z1]]], 'raggio') + p([[x, y0, 0], [x, y1, 0], [1.9, y1 - .25, 0], [1.9, y0 + .25, 0]], 'riflesso'))
const proiettore = ([x, y, z]) => p([[x + .17, y, H + .35], [x + .17, y, z + .1]], 'filo-n', 0) + box(x, x + .36, y - .17, y + .17, z - .08, z + .1, ' scuro')

// 1. lo showroom: tapparelle, luci, schermo, un tasto che spegne tutto
const OCCHIO = [2.75, 2.1, 2.62]
const tapparella = g('tapparella', serie(10, k => p(B(FY[0], FY[1], FZ[1] - (k + 1) * .13, FZ[1] - k * .13), 'lamella', 1, i(k * 65))))
const quadro = p(A(2.86, 3.2, 1.3, 1.54), 'quadretto') + p(A(2.9, 3.16, 1.34, 1.5), 'spia')
const lume = (x, y) => p(cerchio(.17, 0, x, y), 'm-z') + p([[x, y, 0], [x, y, 1.45]], 'filo-n', 0) + p([...cerchio(.25, 1.45, x, y).slice(35), ...cerchio(.25, 1.45, x, y).slice(0, 16), ...cerchio(.17, 1.85, x, y).slice(0, 16).reverse(), ...cerchio(.17, 1.85, x, y).slice(35).reverse()], 'paralume') + p(cerchio(.17, 1.85, x, y), 'paralume')
const divano = (x, y0, y1) => box(x, x + .95, y0, y0 + .18, .1, .62) + box(x, x + .75, y0 + .18, (y0 + y1) / 2, .1, .44) + box(x, x + .75, (y0 + y1) / 2, y1 - .18, .1, .44) + box(x + .75, x + .95, y0 + .18, y1 - .18, .1, .84) + box(x, x + .95, y1 - .18, y1, .1, .62)
const domotica = id => svg(id, legno(id) + p([[[.35, 1.5, 0], [2.6, 2.1, 0], [2.6, 2.82, 0], [.35, 2.22, 0]], [[.35, 2.32, 0], [2.6, 2.92, 0], [2.6, 3.64, 0], [.35, 3.04, 0]]], 'sole')
  + g('luce', [1.5, 1.1, .7].map(r => p(cerchio(r, 0, .75, .62))).join('')) + '</g>' + p(F(0, L, 0, W), 'filo-n') + pareti + led + zoccolo + finestra + tapparella + chiusa + quadro
  + p([...riq(A, .95, 2.5, .3, 2.25)], 'rilievo') + schermo(.72, 3.5, .72, 2.3) + p([[1.05, 1.1, .005], [4.35, 1.1, .005], [4.35, 3.75, .005], [1.05, 3.75, .005]], 'tappeto')
  + lume(.42, .38) + cilindro(1.85, 2.42, .42, 0, .3) + divano(3.05, 1.35, 3.6) + tagli + fascio(OCCHIO, .72, 3.5, .72, 2.3) + proiettore(OCCHIO))

// 2. la sala cinema: pareti che assorbono il suono, due file di poltrone, la seconda su un gradino
const poltrona = (x, y, z) => box(x, x + .72, y, y + .13, z, z + .56, ' scuro') + box(x, x + .56, y + .13, y + .67, z, z + .38, ' scuro') + box(x + .56, x + .72, y + .13, y + .67, z, z + .92, ' scuro') + box(x, x + .72, y + .67, y + .8, z, z + .56, ' scuro')
const fila = (x, z) => [.45, 1.55, 2.65].map(y => poltrona(x, y, z)).join('')
const LENTE = [2.55, 2, 2.6]
const cinema = id => svg(id, pavimento + g('luce', [1.6, 1.2].map(r => p(cerchio(r, 0, 1.3, 2))).join('')) + pareti + led
  + serie(13, k => { const x = .2 + k * .37; return p(A(x, x + .25, .13, 2.3), 'doga') }) + p([[0, W, .13], [0, 0, .13], [L, 0, .13]], 'rilievo', 0)
  + schermo(.3, 3.7, .62, 2.3) + fila(1.75, 0) + p([[3, 0, .22], [L, 0, .22], [L, W, .22], [3, W, .22]], 'm-z') + p([[3, W, 0], [L, W, 0], [L, W, .22], [3, W, .22]], 'm-y') + p([[L, 0, 0], [L, W, 0], [L, W, .22], [L, 0, .22]], 'm-x') + p([[3, W, .11], [3, 0, .11]], 'filetto', 0) + fila(3.75, .22) + tagli + fascio(LENTE, .3, 3.7, .62, 2.3) + proiettore(LENTE))

// 3. con Peverelli Design: noi la casa, loro gli arredi
const cucina = [
  box(.1, .95, 0, .62, 0, 2.2, ' scuro') + p([[.525, .62, 0], [.525, .62, 2.2]], 'fuga', 0),
  box(.95, 3.15, 0, .62, 0, .86) + p([1.5, 2.05, 2.6].map(x => [[x, .62, .06], [x, .62, .86]]), 'filo-s', 0) + box(.95, 3.15, 0, .64, .86, .92, ' scuro'),
  box(1.35, 2.75, 0, .32, 1.5, 1.58, ' scuro') + cilindro(1.62, .16, .07, 1.58, 1.8) + cilindro(1.85, .16, .06, 1.58, 1.72) + box(2.2, 2.5, .06, .2, 1.58, 1.86),
  box(1.3, 3.5, 1.75, 2.6, 0, .86) + p([1.85, 2.4, 2.95].map(x => [[x, 2.6, .06], [x, 2.6, .86]]), 'filo-s', 0) + box(1.24, 3.56, 1.7, 2.66, .86, .93, ' scuro') + p([[1.7, 2, .93], [1.7, 2, 1.25], [1.7, 2.2, 1.25], [1.7, 2.2, 1.18]], 'filo-n', 0),
  ...[1.75, 2.4, 3.05].map(x => p([[x, 3.05, .02], [x, 3.05, .62]], 'gambo', 0) + cilindro(x, 3.05, .19, .6, .67)),
  [1.85, 2.95].map(x => p([[x, 2.18, H + .45], [x, 2.18, 1.92]], 'filo-n', 0) + cilindro(x, 2.18, .15, 1.72, 1.92)).join('')
]
const insieme = id => svg(id, g('scatola-casa', legno(id) + '</g>' + p(F(0, L, 0, W), 'filo-n') + pareti + zoccolo + finestra + chiusa
  + p([...riq(B, .22, 1.05, .25, 2.3), ...riq(B, 3.12, 3.8, .25, 2.3)], 'rilievo') + p([2.46, 2.54].map(z => [[0, W, z], [0, 0, z], [L, 0, z]]), 'rilievo', 0) + tagli)
  + g('arredi-casa', cucina.map((x, n) => pezzo(n, x)).join('')))

// 4. comprare, vendere, affittare: la casa e il suo cartello
const [cx, cy] = pr([5.9, 3.75, 1.25]).split(' ')
const agenzia = (id, nomi) => svg(id, g('fuori', fronte + fianco) + g('fuori copertura', copertura) + p([[5.9, 1.3, 0], [5.9, 3.4, 0]], 'palo', 0) + p([[[5.9, 1.55, 0], [5.9, 1.55, 1.2]], [[5.9, 3.15, 0], [5.9, 3.15, 1.2]]], 'palo', 0) + p([[5.9, .95, .75], [5.9, 3.75, .75], [5.9, 3.75, 1.75], [5.9, .95, 1.75]], 'cartello')
  + `<g transform="matrix(.866 -.5 0 1 ${cx} ${cy})">${nomi.map((n, k) => `<text class="scritta-${k}" x="84" y="0">${n}</text>`).join('')}</g>`)
export const ambienti = { domotica, cinema, insieme, agenzia }

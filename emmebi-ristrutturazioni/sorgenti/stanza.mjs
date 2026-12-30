// La stessa stanza (5 x 4 m, alta 2,70) disegnata in assonometria nelle quattro fasi. Misure in metri.
// v = [x, y, z]: x lungo la parete di destra, y lungo quella di sinistra, z in alto.
const H = 2.7, T = .22, L = 5, W = 4, S = 60
const pr = ([x, y, z = 0]) => [((x - 2.5) - (y - 2)) * .866 * S, (((x - 2.5) + (y - 2)) * .5 - z) * S].map(n => +n.toFixed(1)).join(' ')
const d = (v, chiuso = 1) => 'M' + v.map(pr).join('L') + (chiuso ? 'Z' : '')
const p = (v, c = '', chiuso = 1, altro = '') => `<path${c && ` class="${c}"`}${altro} d="${(Array.isArray(v[0][0]) ? v : [v]).map(q => d(q, chiuso)).join('')}"/>`
const i = n => ` style="--i:${Math.round(n)}"`
const A = (x0, x1, z0, z1, y = 0) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], B = (y0, y1, z0, z1, x = 0) => [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]]
const F = (x0, x1, y0, y1) => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]
const PX = [3.4, 4.3], FY = [1.3, 2.9], FZ = [.9, 2.2]
const pavimento = p(F(0, L, 0, W), 'pav'), pareti = p(B(0, W, 0, H), 'pb') + p(A(0, L, 0, H), 'pa')
const TAGLI = [[[-T, -T, H], [L, -T, H], [L, 0, H], [0, 0, H], [0, W, H], [-T, W, H]], B(-T, 0, 0, H, L), A(-T, 0, 0, H, W), B(-T, W, -.18, 0, L), A(-T, L, -.18, 0, W)]
const tagli = TAGLI.map(v => p(v, 'taglio')).join('')
const FORI = [[B(...FY, ...FZ), 'vetro'], [[[0, FY[0], FZ[0]], [-T, FY[0], FZ[0]], [-T, FY[0], FZ[1]], [0, FY[0], FZ[1]]], 'spalla'], [[[0, FY[0], FZ[0]], [0, FY[1], FZ[0]], [-T, FY[1], FZ[0]], [-T, FY[0], FZ[0]]], 'spalla'], [A(...PX, 0, 2.1), 'vano'], [[[PX[0], 0, 0], [PX[0], -T, 0], [PX[0], -T, 2.1], [PX[0], 0, 2.1]], 'spalla']]
const fori = FORI.map(([v, c]) => p(v, c)).join('') + p([[0, 2.1, FZ[0]], [0, 2.1, FZ[1]]], 'filo-s', 0)
const ANTA = B(0, .9, 0, 2.1, PX[0]), anta = p(ANTA, 'anta')
const svg = (n, x) => `<svg class="stanza" id="stanza-${n}" viewBox="-285 -325 570 505" aria-hidden="true">${x}</svg>`
const serieN = (n, f) => Array.from({ length: n }, (_, k) => f(k)).join('')

// 1. la pianta che diventa volume: i punti restano nel disegno, sito.js li muove
const m = (v, c, chiuso = 1) => p(v, c, chiuso, ` data-p="${v.map(q => q.map(n => +(+n).toFixed(2)).join()).join(' ')}"`)
const arco = Array.from({ length: 13 }, (_, k) => [PX[0] + .9 * Math.sin(k * Math.PI / 24), .9 * Math.cos(k * Math.PI / 24), 0])
const testo = (q, t) => { const [x, y] = pr(q).split(' '); return `<text data-t="${q.join()}" x="${x}" y="${y}">${t}</text>` }
const progetto = svg('progetto', m(F(0, L, 0, W), 'pav') + serieN(4, k => m([[k + 1, 0, 0], [k + 1, W, 0]], 'filo-s', 0)) + serieN(3, k => m([[0, k + 1, 0], [L, k + 1, 0]], 'filo-s', 0))
  + m(B(0, W, 0, H), 'pb') + m(A(0, L, 0, H), 'pa') + FORI.map(([v, c]) => m(v, c)).join('') + m(arco, 'tratteggio', 0) + m(ANTA, 'anta') + TAGLI.map(v => m(v, 'taglio')).join('')
  + m([[0, 4.5, 0], [L, 4.5, 0]], 'quota', 0) + m([[0, 4.38, 0], [0, 4.62, 0]], 'quota', 0) + m([[L, 4.38, 0], [L, 4.62, 0]], 'quota', 0) + m([[5.5, 0, 0], [5.5, W, 0]], 'quota', 0) + m([[5.38, 0, 0], [5.62, 0, 0]], 'quota', 0) + m([[5.38, W, 0], [5.62, W, 0]], 'quota', 0)
  + testo([2.5, 4.5, 0], '5,00') + testo([5.5, 2, 0], '4,00'))

// 2. dentro i muri: struttura, impianti, intonaco
const mattoni = serieN(15, r => { const z = r * .18, fuori = z + .18 > FZ[0] && z < FZ[1], t = fuori ? [[0, FY[0]], [FY[1], W]] : [[0, W]]; const v = t.map(([a, b]) => [[0, a, z], [0, b, z]]); for (const [a, b] of t) for (let y = (r % 2 ? .25 : .5); y < W; y += .5) if (y > a + .02 && y < b - .02) v.push([[0, y, z], [0, y, z + .18]]); return p(v, 'malta', 0, i(r * 45)) })
const montanti = serieN(9, k => { const x = .3 + k * .55; return x > PX[0] - .1 && x < PX[1] + .1 ? p([A(x, x + .07, 2.1, H)], 'montante', 1, i(300 + k * 60)) : p([A(x, x + .07, 0, H)], 'montante', 1, i(300 + k * 60)) }) + p([A(0, L, H - .07, H), A(0, PX[0], 0, .07), A(PX[1], L, 0, .07)], 'montante', 1, i(250))
const giri = []; for (let k = 0; k < 9; k++) { const y = .4 + k * .4; giri.push(...(k % 2 ? [[4.6, y, 0], [.4, y, 0]] : [[.4, y, 0], [4.6, y, 0]])) }
const impianti = p([[.4, 0, 0], ...giri], 'tubo', 0, ' pathLength="1"') + [[1.1, .9], [2.4, .4], [2.75, 1.2]].map(([x, z]) => p([[x, 0, H], [x, 0, z]], 'tubo', 0, ' pathLength="1"') + p(A(x - .1, x + .1, z - .1, z + .1), 'scatola')).join('') + p([[0, .7, H], [0, .7, 1.2], [0, 1.3, 1.2]], 'tubo', 0, ' pathLength="1"') + p(B(.6, .8, 1.1, 1.3), 'scatola')
const intonaco = serieN(16, k => p(B(k * .25, k * .25 + .25, 0, H), 'pb liscia', 1, i(k * 35))) + serieN(20, k => p(A(k * .25, k * .25 + .25, 0, H), 'pa liscia', 1, i(k * 35 + 250))) + serieN(20, k => p(F(k * .25, k * .25 + .25, 0, W), 'pav liscia', 1, i(k * 35 + 600)))
const cantiere = svg('cantiere', pavimento + pareti + `<g class="posa f0">${mattoni + montanti}</g><g class="f1">${impianti}</g><g class="posa f2">${intonaco}</g>` + fori + tagli)

// 3. i pavimenti, posati pezzo per pezzo, tra boiserie e cornici
const spina = []; for (let a = -30; a < 50; a++) for (let b = -6; b < 8; b++) { const x = a * .2 + b, y = a * .2 - b; for (const [q, n] of [[[x, x + 1, y, y + .2], 0], [[x, x + .2, y + .2, y + 1.2], 1]]) if (q[1] > .01 && q[0] < L - .01 && q[3] > .01 && q[2] < W - .01) spina.push([q, n, (a * 7 + b * 3 + n * 5) % 3]) }
const tondo = `<clipPath id="CLIP"><path d="${d(F(0, L, 0, W))}"/></clipPath>`
const rovere = spina.map(([q, , c]) => p(F(...q), 'l' + Math.abs(c), 1, i((Math.max(0, q[0]) + Math.max(0, q[2])) * 95))).join('')
// lastre a macchia aperta: venature dritte che si specchiano da una lastra all'altra
const marmo = serieN(8, k => { const c = k % 4, r = Math.floor(k / 4), x = c * 1.25, y = r * 2, sx = u => x + 1.25 * (c % 2 ? 1 - u : u), sy = u => y + 2 * (r % 2 ? 1 - u : u), v = (a, b, e, f) => [[sx(a), sy(b), 0], [sx(e), sy(f), 0]]
  return `<g${i((x + y) * 130)}>${p(F(x, x + 1.25, y, y + 2), 'lastra') + p([v(0, .2, 1, .8), v(.42, .452, .75, 1)], 'vena', 0) + p([v(0, .55, .6, 1), v(.3, 0, 1, .42)], 'vena sottile', 0)}</g>` })
const cementine = serieN(80, k => { const c = k % 10, r = Math.floor(k / 10), x = c * .5, y = r * .5, q = [[x, y, 0], [x + .5, y, 0], [x + .5, y + .5, 0], [x, y + .5, 0]], g = (c % 2) + 2 * (r % 2), o = [0, 1, 3, 2][g]; return p([q[o], q[(o + 1) % 4], q[(o + 3) % 4]], 'nera', 1, i((x + y) * 95)) })
const riq = (f, a, b, c, e) => [f(a, b, c, e), f(a + .07, b - .07, c + .07, e - .07)]
const boiserie = p([...riq(A, .3, 1.55, 1, 2.3), ...riq(A, 1.8, 3.1, 1, 2.3), ...riq(A, .3, 1.55, .25, .82), ...riq(A, 1.8, 3.1, .25, .82), ...riq(B, .22, 1.05, 1, 2.3), ...riq(B, 3.12, 3.8, 1, 2.3), ...riq(B, .22, 1.05, .25, .82), ...riq(B, 3.12, 3.8, .25, .82), ...riq(B, 1.3, 2.9, .25, .72)], 'rilievo')
  + p([2.46, 2.52, 2.6].map(z => [[0, W, z], [0, 0, z], [L, 0, z]]), 'rilievo', 0) + p([[[0, W, .13], [0, 0, .13], [PX[0], 0, .13]], [[PX[1], 0, .13], [L, 0, .13]]], 'rilievo', 0)
const finiture = svg('finiture', tondo.replace('CLIP', 'taglio-3') + pavimento + `<g clip-path="url(#taglio-3)"><g class="posa f0">${rovere}</g><g class="posa f1">${marmo}</g><g class="posa f2">${cementine}</g></g>` + p(F(0, L, 0, W), 'filo-n') + pareti + boiserie + fori + tagli)

// 4. la casa finita, di giorno e di sera
const cerchio = (r, z, x = 2.4, y = 2) => Array.from({ length: 40 }, (_, k) => [x + r * Math.cos(k * Math.PI / 20), y + r * Math.sin(k * Math.PI / 20), z])
// arredi: volumi semplici, ordinati dal fondo verso chi guarda
const box = (x0, x1, y0, y1, z0, z1, c = '') => p([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 'm-y' + c) + p([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], 'm-x' + c) + p([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 'm-z' + c)
const palla = ([x, y, z], q) => { const [a, b] = pr([x, y, z]).split(' '); return `<circle class="chioma" cx="${a}" cy="${b}" r="${q * S}"/>` }
const cilindro = (x, y, q, z0, z1) => { const giro = z => cerchio(q, z, x, y), f = giro(z0), a = giro(z1); return p([...f.slice(35), ...f.slice(0, 16), ...a.slice(0, 16).reverse(), ...a.slice(35).reverse()], 'm-x') + p(a, 'm-z') }
const pezzo = (n, x) => `<g${i(n * 130)}>${x}</g>`
const tappeto = [[.95, 1.15, 0], [3.95, 1.15, 0], [3.95, 3.35, 0], [.95, 3.35, 0]], bordoT = [[1.07, 1.27, 0], [3.83, 1.27, 0], [3.83, 3.23, 0], [1.07, 3.23, 0]]
const arredi = `<g class="posa arredi">${[
  p(tappeto, 'tappeto') + p(bordoT, 'tappeto'),
  box(0, .42, 1.2, 3.1, .12, .56) + p([[[.42, 1.83, .12], [.42, 1.83, .56]], [[.42, 2.47, .12], [.42, 2.47, .56]]], 'filo-n', 0),
  box(.2, .5, 3.4, 3.7, 0, .35) + p([[.35, 3.55, .35], [.35, 3.55, .85]], 'filo-n', 0) + palla([.35, 3.55, 1.1], .3),
  box(.68, 2.44, .08, .3, .1, .86) + box(.68, .86, .3, .98, .1, .62) + box(.86, 1.56, .3, .98, .1, .44) + box(1.56, 2.26, .3, .98, .1, .44) + box(2.26, 2.44, .3, .98, .1, .62),
  cilindro(2.4, 2.1, .46, 0, .32),
  box(3.55, 4.4, 1.85, 2, .08, .58, ' scuro') + box(3.55, 4.2, 2, 2.6, .08, .42, ' scuro') + box(3.55, 4.4, 2.6, 2.75, .08, .58, ' scuro') + box(4.22, 4.4, 1.85, 2.75, .08, .82, ' scuro')
].map((x, n) => pezzo(n, x)).join('')}</g>`
const chiavi = svg('chiavi', tondo.replace('CLIP', 'taglio-4') + pavimento + `<g clip-path="url(#taglio-4)">${p(spina.map(([q]) => F(...q)), 'spina')}${p([[[.35, 1.5, 0], [2.6, 2.1, 0], [2.6, 2.82, 0], [.35, 2.22, 0]], [[.35, 2.32, 0], [2.6, 2.92, 0], [2.6, 3.64, 0], [.35, 3.04, 0]]], 'sole')}<g class="luce">${[1.75, 1.35, .95].map(r => p(cerchio(r, 0))).join('')}</g></g>` + p(F(0, L, 0, W), 'filo-n') + pareti
  + p([[0, W, 2.42], [0, 0, 2.42], [L, 0, 2.42]], 'led', 0) + boiserie + fori + anta + arredi + tagli + p([[2.4, 2, H + .55], [2.4, 2, 1.75]], 'filo-n', 0) + p(cerchio(.42, 1.75), 'lampada'))

// la casa da toccare: stessa scala e stesso taglio, divisa nelle parti che si accendono
const g = (n, x) => `<g data-parte="${n}">${x}</g>`, BY = 2.5, BX = 2
const falda = x => [[x, -T, H], [x, 1.9, H + 1.2], [x, W, H]], piastra = []
for (let c = 0; c < 4; c++) for (let q = 0; q < 3; q++) if ((c + q) % 2 === 0) piastra.push(F(c * .5, c * .5 + .5, BY + q * .5, BY + q * .5 + .5))
// la casa finita, chiusa: si apre quando si sceglie una parte
const FL = (a, b, z0, z1) => A(a, b, z0, z1, W), FI = (a, b, z0, z1) => B(a, b, z0, z1, L), Zt = y => H + .05 + (y < 1.9 ? 1.2 * (y + T) / (1.9 + T) : 1.2 * (W - y) / (W - 1.9))
const tt = (x, y) => [x, y, Zt(y)], XA = -.42, XB = 5.22, YA = -.42, YB = 4.22
const fronte = p(FL(-T, L, -.18, H), 'est-l') + p([FL(.3, 1.5, .9, 2.2), FL(3.5, 4.7, .9, 2.2)], 'est-v') + p([[[.9, W, .9], [.9, W, 2.2]], [[4.1, W, .9], [4.1, W, 2.2]]], 'est-t', 0) + p(FL(2, 3, 0, 2.3), 'est-p') + p([[2.82, W, 1], [2.82, W, 1.3]], 'est-m', 0) + p(FL(1.85, 3.15, -.18, 0), 'est-l')
const fianco = p([[L, -T, -.18], [L, W, -.18], [L, W, H], [L, 1.9, H + 1.2], [L, -T, H]], 'est-d') + p([FI(.5, 1.7, .9, 2.2), FI(2.3, 3.5, .9, 2.2)], 'est-v') + p([[[L, 1.1, .9], [L, 1.1, 2.2]], [[L, 2.9, .9], [L, 2.9, 2.2]]], 'est-t', 0) + p(cerchio(.26, 0).map(([a, b]) => [L, 1.9 + a - 2.4, H + .45 + b - 2]), 'est-v')
const copertura = p([tt(XA, YA), tt(XB, YA), tt(XB, 1.9), tt(XA, 1.9)], 'falda') + p([tt(XA, 1.9), tt(XB, 1.9), tt(XB, YB), tt(XA, YB)], 'falda') + p([tt(XA, 1.9), tt(XB, 1.9)], 'aggraffa', 0)
  + p(Array.from({ length: 11 }, (_, k) => { const x = XA + (k + 1) * (XB - XA) / 12; return [tt(x, 1.9), tt(x, YB)] }), 'aggraffa', 0) + p([tt(1.46, 2.45), tt(2.4, 2.45), tt(2.4, 3.4), tt(1.46, 3.4)], 'est-l')
const casa = svg('casa', tondo.replace('CLIP', 'taglio-5')
  + g('muri', pavimento + pareti + p(B(.6, 1.8, ...FZ), 'vetro') + p([[0, .6, .9], [-T, .6, .9], [-T, .6, 2.2], [0, .6, 2.2]], 'spalla') + p([[0, .6, .9], [0, 1.8, .9], [-T, 1.8, .9], [-T, .6, .9]], 'spalla') + p(A(...PX, 0, 2.1), 'vano') + p([[PX[0], 0, 0], [PX[0], -T, 0], [PX[0], -T, 2.1], [PX[0], 0, 2.1]], 'spalla'))
  + g('finiture', `<g clip-path="url(#taglio-5)">${p(spina.map(([q]) => F(...q)), 'spina')}</g>` + p([...riq(A, .3, 1.55, 1, 2.3), ...riq(A, 1.8, 3.1, 1, 2.3), ...riq(A, .3, 1.55, .25, .82), ...riq(A, 1.8, 3.1, .25, .82)], 'rilievo') + p([[0, 0, .13], [PX[0], 0, .13]], 'rilievo', 0))
  + g('bagno', p(F(0, BX, BY, W), 'lastra') + p(piastra, 'nera') + p(B(BY, W, 0, 1.5), 'lastra') + p([...[.5, 1].map(z => [[0, BY, z], [0, W, z]]), ...[3, 3.5].map(y => [[0, y, 0], [0, y, 1.5]])], 'filo-s', 0)
    + p([[.25, 2.75, .6], [1.75, 2.75, .6], [1.75, 3.55, .6], [.25, 3.55, .6]], 'vasca') + p([[1.75, 2.75, 0], [1.75, 3.55, 0], [1.75, 3.55, .6], [1.75, 2.75, .6]], 'vasca') + p([[.25, 3.55, 0], [1.75, 3.55, 0], [1.75, 3.55, .6], [.25, 3.55, .6]], 'vasca') + p([[.37, 2.87, .6], [1.63, 2.87, .6], [1.63, 3.43, .6], [.37, 3.43, .6]], 'nera'))
  + g('impianti', p([[[2.45, 0, H], [2.45, 0, .5]], [[.9, 0, H], [.9, 0, 1.2]], [[2.45, 0, .5], [2.45, .5, 0], [2.45, 3.2, 0], [1.8, 3.2, 0]]], 'tubo', 0) + p([A(.8, 1, 1.1, 1.3), A(2.35, 2.55, .4, .6)], 'scatola'))
  + g('muri', p(F(0, L, 0, W), 'filo-n') + tagli)
  + g('tetto', p([0, 1.25, 2.5, 3.75, L].map(falda), 'trave', 0) + p([[[-T, 1.9, H + 1.2], [L, 1.9, H + 1.2]], [[-T, W, H], [L, W, H]]], 'trave', 0))
  + `<g class="fuori mura" data-apri="muri">${fronte + fianco}</g><g class="fuori copertura" data-apri="tetto">${copertura}</g>`)
export const stanze = { casa, progetto, cantiere, finiture, chiavi }
// pezzi usati dagli altri disegni (ambienti.mjs)
export const pezzi = { H, T, L, W, S, PX, FY, FZ, A, B, F, FL, FI, p, pr, i, svg, spina, tondo, pavimento, pareti, tagli, finestra: FORI.slice(0, 3).map(([v, c]) => p(v, c)).join('') + p([[0, 2.1, FZ[0]], [0, 2.1, FZ[1]]], 'filo-s', 0), box, palla, cilindro, cerchio, pezzo, riq, fronte, fianco, copertura }

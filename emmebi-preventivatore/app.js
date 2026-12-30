/* Le tre viste: elenco dei preventivi, un preventivo (misure, voci, invio), voci e prezzi. */
const $ = (s, r = document) => r.querySelector(s), main = $('#main');
let P = null, tab = 'misure', foto = null, arnese = null, punti = [], prov = null, lettura = null, trovate = null, scalaDa = null, storia = [];
const imp = () => Archivio.dati.impostazioni.azienda || {};
const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const salva = () => P && Archivio.salva('preventivi', P.id, P);
const opz = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${e(k)}"${k === String(v ?? '') ? ' selected' : ''}>${e(t)}</option>`).join('');
const um = v => `<select data-c="um" aria-label="Unità">${opz(Object.fromEntries([...new Set([...UNITA, v])].map(u => [u, u])), v)}</select>`;
const via = (az, t, id = '') => `<button class="via" data-az="${az}" data-id="${e(id)}" aria-label="${e(t)}" title="${e(t)}"></button>`;
let tn; function nota(t, az, fn) { const n = $('#nota'); n.textContent = t; if (az) { const b = document.createElement('button'); b.textContent = az; b.onclick = () => { n.hidden = true; fn(); }; n.append(b); } n.hidden = false; clearTimeout(tn); tn = setTimeout(() => n.hidden = true, az ? 9000 : 4500); }
Archivio.errore = (t, fn) => nota(t, fn && 'Riprova', fn);
const attesa = (t, az) => `<p class="attesa" role="status"><i></i><span>${e(t)}</span><button class="filo" data-az="${az}">Ferma</button></p>`;

/* ---- elenco ---- */
function vElenco() {
  const L = Object.entries(Archivio.dati.preventivi).map(([id, p]) => ({ ...p, id })).filter(p => p.righe).sort((a, b) => b.creato - a.creato);
  main.innerHTML = `<section class="testa"><h1>Preventivi</h1><p>Metti la pianta, controlla le misure, togli quello che non serve.</p><button class="tasto" data-az="nuovo">Nuovo preventivo</button><button class="filo" data-az="esempio">Prova con un appartamento di esempio</button></section>` +
    (L.length ? `<ul class="elenco">${L.map(p => { const c = conto(p); return `<li><a href="#p-${e(p.id)}"><b>${e(p.titolo || 'Senza nome')}</b><small>${e([p.cliente, data(p.data)].filter(Boolean).join(', '))}</small></a><output>${c.netto ? euro(c.totale) : 'Senza prezzi'}</output>${via('cancella', 'Elimina ' + (p.titolo || 'preventivo'), p.id)}</li>`; }).join('')}</ul>` : `<figure class="casa" role="img" aria-label="Pianta di esempio con le misure, le demolizioni in giallo e le nuove pareti in rosso">${ESEMPIO.svg}</figure>`);
}
function crea(es) {
  P = { id: nid(), creato: Date.now(), titolo: es ? 'Appartamento di esempio' : '', cliente: '', indirizzo: '', numero: '', data: oggi(), iva: 10, sconto: 0, condizioni: imp().condizioni || '', pianta: es ? { esempio: true } : null,
    misure: es ? structuredClone(ESEMPIO.misure) : { h: 2.7, hRiv: 2.2, porte: 0, finestre: 0, locali: [], muri: [] },
    righe: Archivio.voci().map(v => ({ id: nid(), vid: v.id, cat: v.cat, nome: v.nome, desc: v.desc, um: v.um, reg: v.reg || '', q: null, prezzo: v.prezzo ?? null, on: v.solita !== false })) };
  salva(); tab = 'misure'; location.hash = 'p-' + P.id;
}

/* ---- preventivo ---- */
function vPreventivo() {
  main.innerHTML = `<div class="nome"><textarea id="titolo" data-p="titolo" rows="1" aria-label="Nome del lavoro" placeholder="Nome del lavoro">${e(P.titolo)}</textarea></div>
  <div class="passi" role="tablist">${[['misure', 'Pianta e misure'], ['voci', 'Voci'], ['invio', 'Invio']].map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('')}</div>
  <div id="corpo"></div><div class="somma"><div><small id="stato"></small><strong id="totale"></strong></div><button class="tasto" data-tab="${{ misure: 'voci', voci: 'invio', invio: 'voci' }[tab]}">${{ misure: 'Vai alle voci', voci: 'Prepara l’invio', invio: 'Torna alle voci' }[tab]}</button></div>`;
  ({ misure: vMisure, voci: vVociP, invio: vInvio })[tab](); totale();
}
function totale() {
  const c = conto(P); $('#totale').textContent = euro(c.totale);
  $('#stato').textContent = c.senza ? `IVA compresa, ${c.senza} ${c.senza === 1 ? 'voce' : 'voci'} senza prezzo` : 'IVA compresa';
  return c;
}
/* pianta */
async function apriPianta() {
  if (!P.pianta) { foto = null; return; }
  const id = P.id, b = P.pianta.esempio ? new Blob([ESEMPIO.svg], { type: 'image/svg+xml' }) : await Archivio.prendiPianta(id, P.pianta.asset);
  if (P?.id !== id) return;
  if (foto?.url) URL.revokeObjectURL(foto.url);
  if (!b) { foto = { manca: true }; } else { const c = await immagine(b).catch(() => null); if (P?.id !== id) return; foto = c ? { url: URL.createObjectURL(b), c, w: c.width, h: c.height, id, z: 1 } : { manca: true }; }
  if (tab === 'misure' && $('#pianta')) vPianta();
}
async function mettiPianta(f) {
  const id = P.id; $('#pianta').innerHTML = `<p class="g" role="status">Apro la pianta.</p>`;
  try {
    const c = await immagine(f), b = await inBlob(c); if (P?.id !== id) return;
    if (foto?.url) URL.revokeObjectURL(foto.url);
    foto = { url: URL.createObjectURL(b), c, w: c.width, h: c.height, id, z: 1 }; P.pianta = { w: c.width, h: c.height }; delete P.misure.scala; arnese = null; salva(); vPianta();
    const a = await Archivio.mettiPianta(id, b); const q = P?.id === id ? P : Archivio.dati.preventivi[id]; if (a && q) { q.pianta = { ...q.pianta, asset: a }; Archivio.salva('preventivi', id, q); }
  } catch (x) { vPianta(); nota(x.message || 'Questo file non si apre.'); }
}
const ARNESI = { scala: 'Scala', locale: 'Locale', demolire: 'Demolire', mattoni: 'Laterizio', cartongesso: 'Cartongesso' };
function vPianta() {
  const B = $('#pianta'); if (!B) return;
  if (!foto && P.pianta) { B.innerHTML = '<p class="g" role="status">Apro la pianta.</p>'; return; }
  if (!foto || foto.manca) {
    B.innerHTML = `<label class="posa"><input type="file" id="file-pianta" accept="application/pdf,image/*"><h2>Metti qui la pianta</h2><p>${foto?.manca ? 'La pianta è rimasta sull’altro dispositivo. Rimettila qui: le misure ci sono già.' : 'PDF o foto, con le misure scritte. Giallo per le demolizioni, rosso per le costruzioni.'}</p><span class="tasto">Scegli il file</span></label><p class="g" style="margin-top:14px">Non hai la pianta? Scrivi i locali qui accanto.</p>`; return;
  }
  const ok = Claude_.s && Claude_.immagini;
  B.innerHTML = `<div class="leggi">${lettura ? attesa(lettura.t, 'ferma') : ok ? `<button class="tasto" data-az="leggi">Leggi le misure con Claude</button>` : !Claude_.pronto ? '' : `<p class="g">${window.claude?.sito ? 'La lettura con Claude non è ancora attiva.' : 'La lettura con Claude funziona aprendo questa pagina da Claude, con il tuo account.'} Intanto puoi misurare sulla pianta: parti da Scala.</p>`}</div>
  <div class="arnesi">${Object.entries(ARNESI).map(([k, t]) => `<button data-arnese="${k}" aria-pressed="${arnese === k}">${t}</button>`).join('')}<button class="spinta" data-az="meno" aria-label="Rimpicciolisci">–</button><button data-az="piu" aria-label="Ingrandisci">+</button><label class="spunta" style="color:#000;text-decoration:underline;text-underline-offset:5px">Cambia pianta<input type="file" id="file-pianta" accept="application/pdf,image/*" style="position:absolute;opacity:0;width:1px;height:1px"></label></div>
  <div class="guida" id="guida"></div><div class="foglio${arnese ? ' disegna' : ''}" tabindex="0" aria-label="Pianta"><div style="--z:${foto.z}"><img src="${foto.url}" alt="Pianta caricata"><svg viewBox="0 0 ${foto.w} ${foto.h}" preserveAspectRatio="none"></svg><div id="spilli"></div></div></div>`;
  segni(); guida();
}
function segni() {
  const s = $('.foglio svg'); if (!s) return; const X = p => `${(p[0] * foto.w).toFixed(1)},${(p[1] * foto.h).toFixed(1)}`, M = P.misure;
  const riga = (a, b, c) => { const [x1, y1] = X(a).split(','), [x2, y2] = X(b).split(','); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`; };
  s.innerHTML = M.locali.filter(l => l.pts).map(l => `<polygon points="${l.pts.map(X).join(' ')}"/>`).join('') + M.muri.filter(w => w.pts).map(w => riga(w.pts[0], w.pts[1], e(w.k))).join('') + (scalaDa ? riga(scalaDa[0], scalaDa[1], 'bozza') : '') + (punti.length ? `<polyline class="bozza ${e(arnese)}" points="${[...punti, ...(prov ? [prov] : [])].map(X).join(' ')}"/>${punti.map(p => `<circle cx="${p[0] * foto.w}" cy="${p[1] * foto.h}" r="${foto.w / 220}"/>`).join('')}` : '');
  if (!P.pianta.esempio) $('#spilli').innerHTML = [...M.locali.map(l => [l, e(l.nome) + (l.mq ? ' ' + it(l.mq) : ''), '']), ...M.muri.map(w => [w, it(w.m) + ' m', e(w.k)])].filter(([o]) => o.x > 0 && o.y > 0).map(([o, t, c]) => `<span class="spillo ${c}" style="left:${+o.x * 100}%;top:${+o.y * 100}%">${t}</span>`).join('');
}
function guida() {
  const g = $('#guida'); if (!g) return; const S = P.misure.scala;
  g.innerHTML = !arnese ? '' : scalaDa ? `<label for="quanto">Quanto è lungo, in metri?</label><input id="quanto" inputmode="decimal" autocomplete="off"><button class="filo" data-az="scala-ok">Conferma</button>` : `<span>${arnese === 'scala' ? 'Tocca i due estremi di una misura che conosci.' : !S ? 'Prima serve la scala: tocca Scala.' : arnese === 'locale' ? (punti.length > 2 ? 'Continua, o chiudi il locale.' : 'Tocca gli angoli del locale, uno dopo l’altro.') : 'Tocca l’inizio e la fine della parete.'}</span>${punti.length > 2 && arnese === 'locale' ? '<button class="filo" data-az="chiudi-locale">Chiudi il locale</button>' : ''}${punti.length ? '<button class="filo" data-az="indietro">Togli l’ultimo punto</button>' : storia.length ? '<button class="filo" data-az="annulla-segno">Annulla l’ultimo segno</button>' : ''}`;
  $('#quanto')?.focus();
}
const lung = (a, b) => Math.hypot((a[0] - b[0]) * foto.w, (a[1] - b[1]) * foto.h);
const scalaPx = () => P.misure.scala * (P.pianta.w || foto.w) / foto.w;
function misuraPts(o) {
  const k = scalaPx(), p = o.pts;
  if (p.length === 2) { o.m = tondo(lung(...p) * k); o.x = (p[0][0] + p[1][0]) / 2; o.y = (p[0][1] + p[1][1]) / 2; return; }
  let a = 0, q = 0; p.forEach((v, i) => { const n = p[(i + 1) % p.length]; a += v[0] * foto.w * n[1] * foto.h - n[0] * foto.w * v[1] * foto.h; q += lung(v, n); });
  o.mq = tondo(Math.abs(a) / 2 * k * k); o.per = tondo(q * k); o.lati = ''; o.x = p.reduce((s, v) => s + v[0], 0) / p.length; o.y = p.reduce((s, v) => s + v[1], 0) / p.length;
}
/* le linee quasi dritte si raddrizzano */
function punto(ev) {
  const r = $('.foglio svg').getBoundingClientRect(), p = [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height].map(v => Math.min(1, Math.max(0, v))), u = punti.at(-1);
  if (u) { const dx = Math.abs(p[0] - u[0]) * foto.w, dy = Math.abs(p[1] - u[1]) * foto.h; if (dy < dx * .07) p[1] = u[1]; else if (dx < dy * .07) p[0] = u[0]; } return p;
}
function tocca(ev) {
  if (!arnese || scalaDa) return; if (arnese !== 'scala' && !P.misure.scala) return guida();
  const p = punto(ev), r = $('.foglio svg').getBoundingClientRect(); prov = null;
  if (arnese === 'locale' && punti.length > 2 && lung(p, punti[0]) * r.width / foto.w < 14) return chiudi();
  if (punti.length && lung(p, punti.at(-1)) * r.width / foto.w < 4) return;
  punti.push(p);
  if (arnese !== 'locale' && punti.length === 2) {
    if (arnese === 'scala') { scalaDa = punti; punti = []; }
    else { const w = { id: nid(), k: arnese, pts: punti, da: 'disegno' }; misuraPts(w); P.misure.muri.push(w); storia.push(['muri', w.id]); punti = []; cambiate(); }
  }
  segni(); guida();
}
function chiudi() { const l = { id: nid(), nome: 'Locale ' + (P.misure.locali.length + 1), tipo: 'stanza', pts: punti, da: 'disegno' }; misuraPts(l); P.misure.locali.push(l); storia.push(['locali', l.id]); punti = []; cambiate(); segni(); guida(); $(`[data-l="${l.id}"] [data-c=nome]`)?.select(); }
const cambiate = () => { salva(); vLocali(); totale(); };
async function leggi() {
  const id = P.id, ctl = new AbortController(); lettura = { t: 'Claude legge la pianta. Può volerci un minuto.', ctl }; arnese = null; vPianta();
  try {
    const r = await Claude_.pianta(foto.c, ctl.signal); lettura = null; if (P?.id !== id) return;
    const prima = structuredClone(P.misure), M = P.misure, resta = a => a.filter(o => o.da === 'disegno' || o.da === 'mano');
    if (!r.locali.length) nota('Su questa pianta non ho trovato locali da misurare. Prova con un’immagine più nitida, o misura a mano.');
    else {
      M.locali = [...r.locali, ...resta(M.locali)]; M.muri = [...r.muri, ...resta(M.muri)]; if (r.h) M.h = r.h; M.porte = r.porte || M.porte; M.finestre = r.finestre || M.finestre; M.note = r.note; salva();
      nota(`Locali letti: ${r.locali.length}. Pareti da fare e disfare: ${r.muri.length}. Controlla le misure.`, 'Annulla', () => { if (P?.id === id) { P.misure = prima; salva(); if (tab === 'misure') vMisure(); totale(); } });
    }
    if (tab === 'misure') vMisure(); totale();
  } catch (x) { lettura = null; if (P?.id === id && tab === 'misure') vPianta(); if (x?.code !== 'cancelled') nota(Claude_.perche(x)); }
}
/* misure */
function vMisure() {
  $('#corpo').innerHTML = `<div class="due"><div id="pianta"></div><div id="locali"></div></div><dl class="metri" id="metri"></dl>`;
  vLocali(); vPianta(); if (P.pianta && foto?.id !== P.id && !foto?.manca) apriPianta();
}
function vLocali() {
  const M = P.misure, B = $('#locali'); if (!B) return;
  const st = o => o.stima ? '<small class="stima">Stimata: controlla</small>' : '';
  B.innerHTML = `<section class="blocco"><h2>Locali</h2>${M.note ? `<p class="g" style="padding-bottom:12px">${e(M.note)}</p>` : ''}${M.locali.map(l => `<div class="locale" data-l="${e(l.id)}"><label>Nome<input data-c="nome" value="${e(l.nome)}"></label><label>Lati o mq<input data-c="mis" inputmode="text" placeholder="4,20 × 3,10" value="${e(l.lati || it(l.mq))}"></label><label>Tipo<select data-c="tipo">${opz({ stanza: 'Stanza', cucina: 'Cucina', bagno: 'Bagno', esterno: 'Esterno' }, l.tipo)}</select></label>${via('via-locale', 'Togli ' + l.nome, l.id)}<div class="sotto"><small data-mq>${mqLocale(l)}</small>${st(l)}${l.tipo === 'esterno' ? '' : `<label class="spunta"><input type="checkbox" data-c="cs"${l.cs ? ' checked' : ''}>Controsoffitto</label>`}</div></div>`).join('')}<button class="filo" data-az="piu-locale">Aggiungi un locale</button></section>
  <section class="blocco"><h2>Pareti da fare e disfare</h2>${M.muri.map(w => `<div class="locale" data-m="${e(w.id)}"><label>Lavoro<select data-c="k">${opz({ demolire: 'Demolire', mattoni: 'Nuova in laterizio', cartongesso: 'Nuova in cartongesso' }, w.k)}</select></label><label>Lunghezza, m<input data-c="m" inputmode="decimal" value="${it(w.m)}"></label><label>Altezza, m<input data-c="h" inputmode="decimal" placeholder="${it(M.h)}" value="${it(w.h)}"></label>${via('via-muro', 'Togli la parete', w.id)}${w.stima ? `<div class="sotto">${st(w)}</div>` : ''}</div>`).join('')}<button class="filo" data-az="piu-muro">Aggiungi una parete</button></section>
  <section class="blocco"><h2>Tutta la casa</h2><div class="campi">${[['h', 'Altezza dei locali, m'], ['hRiv', 'Altezza rivestimento bagni, m'], ['porte', 'Porte interne'], ['finestre', 'Finestre']].map(([k, t]) => `<label>${t}<input data-g="${k}" inputmode="decimal" value="${it(M[k])}"></label>`).join('')}</div></section>`;
  vMetri();
}
const mqLocale = l => l.mq ? `${it(l.mq)} mq, perimetro ${it(tondo(perim(l)))} m${l.per ? '' : ' (stimato)'}` : 'Manca la misura';
function vMetri() {
  const T = calcola(P.misure); $('#metri').innerHTML = [['pav', 'Pavimenti'], ['pareti', 'Pareti da imbiancare'], ['soffitti', 'Soffitti'], ['rivBagni', 'Rivestimento bagni'], ['demolire', 'Pareti da demolire'], ['mattoni', 'Pareti in laterizio'], ['cartongesso', 'Pareti in cartongesso'], ['controsoffitti', 'Controsoffitti']].map(([k, t]) => `<div><dt>${t}</dt><dd>${it(T[k], 0, 1)}<span>mq</span></dd></div>`).join('') + '<p class="g" style="grid-column:1/-1;font-size:15px">Pareti contate vuoto per pieno: porte e finestre non sono sottratte.</p>';
}
/* voci del preventivo */
const slug = c => 'c-' + c.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '-');
const categorie = a => { const g = {}; for (const r of a) (g[r.cat] ??= []).push(r); return g; };
const daDove = r => r.q != null ? (r.reg ? `Scritta a mano. <button data-az="auto">Torna alla pianta</button>` : '') : r.reg && r.reg !== 'corpo' ? e(REGOLE[r.reg] || '') : r.reg ? '' : 'Da scrivere';
function vVociP() {
  $('#corpo').innerHTML = `<div class="cerca"><label>Cerca una voce<input id="cerca" type="search" autocomplete="off"></label><nav class="salti" aria-label="Categorie">${Object.keys(categorie(P.righe)).map(c => `<a href="#" data-salta="${slug(c)}">${e(c)}</a>`).join('')}</nav></div><div id="righe">${Object.keys(categorie(P.righe)).map(c => `<section class="cat" id="${slug(c)}" data-cat="${e(c)}"></section>`).join('')}</div>`;
  for (const s of document.querySelectorAll('.cat')) vCat(s);
}
function vCat(s) {
  const c = s.dataset.cat, R = P.righe.filter(r => r.cat === c), dentro = R.filter(r => r.on), fuori = R.filter(r => !r.on), T = calcola(P.misure), aperta = $('details', s)?.open;
  s.innerHTML = `<header><h2>${e(c)}</h2><output></output></header>${dentro.map(r => `<div class="riga" data-r="${e(r.id)}"><div class="che"><input data-c="nome" aria-label="Voce" value="${e(r.nome)}"><textarea data-c="desc" rows="1" aria-label="Descrizione" placeholder="Descrizione">${e(r.desc)}</textarea></div><label>Quantità<input class="n" data-c="q" inputmode="decimal" value="${it(qta(r, T))}"><small data-da>${daDove(r)}</small></label><label>Unità${um(r.um)}</label><label>Prezzo, €<input class="n" data-c="prezzo" inputmode="decimal" placeholder="0,00" value="${it(r.prezzo, 2)}"></label><output></output>${via('togli', 'Togli ' + r.nome, r.id)}</div>`).join('')}<div style="display:flex;flex-wrap:wrap;gap:0 26px;border-top:1px solid var(--linea)"><button class="filo" data-az="piu-voce">Scrivi una voce nuova</button>${dentro.length > 1 ? '<button class="filo" data-az="togli-tutte">Togli tutte</button>' : ''}</div>${fuori.length ? `<details class="fuori"${aperta ? ' open' : ''}><summary>${fuori.length} non ${fuori.length === 1 ? 'inclusa' : 'incluse'}</summary><div>${fuori.map(r => `<button class="filo" data-az="rimetti" data-id="${e(r.id)}">${e(r.nome)}</button>`).join('')}</div></details>` : ''}`;
  importi(s);
}
function importi(s) {
  const c = conto(P); for (const d of s.querySelectorAll('.riga')) { const r = P.righe.find(x => x.id === d.dataset.r), q = qta(r, c.T); d.classList.toggle('zero', !q); $('output', d).textContent = !q ? 'Non serve' : r.prezzo == null ? '' : euro(tondo(q * r.prezzo)); }
  $('header output', s).textContent = c.cat[s.dataset.cat] ? euro(c.cat[s.dataset.cat]) : ''; totale();
}
/* invio */
function vInvio() {
  const c = conto(P);
  $('#corpo').innerHTML = `<div class="due invio"><div id="carta"></div><div class="lato"><button class="tasto" data-az="pdf">Scarica il PDF</button><button class="filo" data-az="excel" style="justify-self:start">Scarica in Excel</button>
  ${c.senza ? `<p class="stima">${c.senza} ${c.senza === 1 ? 'voce è' : 'voci sono'} senza prezzo: nel PDF ${c.senza === 1 ? 'risulta' : 'risultano'} «da definire», fuori dal totale.</p>` : ''}
  <label>Cliente<input data-p="cliente" value="${e(P.cliente)}" autocomplete="off"></label><label>Indirizzo dei lavori<input data-p="indirizzo" value="${e(P.indirizzo)}" autocomplete="off"></label>
  <div class="coppia"><label>Data<input type="date" data-p="data" value="${e(P.data)}"></label><label>Numero<input data-p="numero" value="${e(P.numero)}"></label></div>
  <div class="coppia"><label>IVA<select data-p="iva">${opz({ 10: '10%', 22: '22%', 4: '4%', 0: 'Senza IVA' }, P.iva)}</select></label><label>Sconto, %<input data-p="sconto" inputmode="decimal" value="${it(P.sconto)}"></label></div>
  <label class="spunta"><input type="checkbox" data-p="unitari"${P.unitari === false ? '' : ' checked'}>Mostra i prezzi unitari</label>
  <label>Condizioni e pagamenti<textarea data-p="condizioni" rows="3" placeholder="Validità, tempi, acconti, cosa è escluso">${e(P.condizioni)}</textarea></label><label>Partita IVA di Emmebi<input id="piva" inputmode="numeric" value="${e(imp().piva)}"></label>
  <button class="filo" data-az="duplica" style="justify-self:start">Duplica questo preventivo</button></div></div>`; vCarta();
}
function vCarta() {
  const { c, g } = gruppi(P), U = P.unitari !== false;
  $('#carta').innerHTML = `<article class="carta${U ? '' : ' senza'}"><img src="img/logo.svg" alt="Emmebi Ristrutturazioni"><h2>Preventivo</h2><p class="g">${[P.cliente, P.indirizzo || P.titolo, data(P.data), P.numero && 'n. ' + P.numero].filter(Boolean).map(e).join('<br>')}</p>${g.map(([k, R]) => `<h3><span>${e(k)}</span><span>${c.cat[k] ? euro(c.cat[k]) : ''}</span></h3><ul>${R.map(r => `<li><div>${e(r.nome)}<p>${e(r.desc)}</p></div><span>${it(r.q)} ${e(r.um)}</span>${U ? `<span>${it(r.prezzo, 2)}</span>` : ''}<span>${r.v == null ? 'da definire' : it(r.v, 2)}</span></li>`).join('')}</ul>`).join('')}<div class="conto">${c.sconto ? `<div><span>Lavori</span><span>${euro(c.netto)}</span></div><div><span>Sconto ${it(P.sconto)}%</span><span>– ${euro(c.sconto)}</span></div>` : ''}<div><span>Imponibile</span><span>${euro(c.imponibile)}</span></div><div><span>IVA ${it(P.iva)}%</span><span>${euro(c.iva)}</span></div><div><span>Totale</span><span>${euro(c.totale)}</span></div></div>${P.condizioni ? `<p class="g" style="margin-top:40px;white-space:pre-line">${e(P.condizioni)}</p>` : ''}</article>`; totale();
}

/* ---- voci e prezzi ---- */
function vVoci() {
  const V = Archivio.voci(), senza = V.filter(v => v.prezzo == null).length;
  main.innerHTML = `<section class="testa"><h1>Voci e prezzi</h1><p>Il preventivo completo, da cui parte ogni nuovo lavoro. ${senza ? `${senza} voci aspettano un prezzo.` : 'Tutte le voci hanno un prezzo.'}</p></section><div id="importa" style="margin-bottom:80px"></div><div id="righe">${Object.entries(categorie(V)).map(([c, R]) => `<section class="cat" data-cat="${e(c)}"><header><h2>${e(c)}</h2></header>${R.map(v => `<div class="riga voce" data-v="${e(v.id)}"><div class="che"><input data-c="nome" aria-label="Voce" value="${e(v.nome)}"><textarea data-c="desc" rows="1" aria-label="Descrizione" placeholder="Descrizione">${e(v.desc)}</textarea></div><label>Unità${um(v.um)}</label><label>Quantità dalla pianta<select data-c="reg">${opz(REGOLE, v.reg || '')}</select></label><label>Prezzo, €<input class="n" data-c="prezzo" inputmode="decimal" placeholder="0,00" value="${it(v.prezzo, 2)}"></label>${via('via-voce', 'Elimina ' + v.nome, v.id)}<label class="spunta"><input type="checkbox" data-c="solita"${v.solita === false ? '' : ' checked'}>Già dentro ai nuovi preventivi</label></div>`).join('')}<button class="filo" data-az="nuova-voce">Aggiungi una voce</button></section>`).join('')}</div>`; vImporta();
}
function vImporta() {
  const B = $('#importa'); if (!B) return;
  if (lettura) { B.innerHTML = attesa(lettura.t, 'ferma'); return; }
  if (trovate) {
    B.innerHTML = `<h2>${trovate.length} voci trovate</h2><p class="g" style="padding:10px 0 20px">Togli la spunta a quelle che non vuoi. I prezzi sono IVA esclusa.</p>${trovate.map((t, i) => `<label class="trovata" style="font-size:16px;color:#000"><input type="checkbox" data-t="${i}"${t.si ? ' checked' : ''}><div>${e(t.nome)}<br><small>${t.id ? 'Aggiorna il prezzo di: ' + e(t.gia) : 'Nuova, in ' + e(t.cat)}${t.prezzi.length > 1 ? `. Vista ${t.prezzi.length} volte, da ${it(Math.min(...t.prezzi), 2)} a ${it(Math.max(...t.prezzi), 2)}` : ''}</small></div><span>${t.prezzo == null ? 'senza prezzo' : `${it(t.prezzo, 2)} € / ${e(t.um)}`}</span></label>`).join('')}<div class="leggi"><button class="tasto" data-az="importa-ok">Aggiungi alle voci</button><button class="filo" data-az="importa-no">Lascia stare</button></div>`; return;
  }
  B.innerHTML = Claude_.s ? `<label class="posa bassa"><input type="file" id="file-vecchi" multiple accept=".pdf,.xlsx,.xls,.xlsm,.ods,.csv,.docx,.doc,.txt,image/*"><h2>Metti qui i tuoi vecchi preventivi</h2><p>PDF, Excel, Word o foto, anche più di uno. Claude ne ricava voci e prezzi, tu scegli quali tenere.</p><span class="tasto">Scegli i file</span></label>` : !Claude_.pronto ? '' : `<p class="g">${window.claude?.sito ? 'La lettura dei vecchi preventivi non è ancora attiva.' : 'Per prendere voci e prezzi dai vecchi preventivi apri questa pagina da Claude, con il tuo account.'} Intanto puoi scriverli qui sotto.</p>`;
}
async function importa(files) {
  const ctl = new AbortController(), T = new Map(), V = Archivio.voci(), male = []; lettura = { ctl, t: '' };
  const dico = t => { lettura.t = t; vImporta(); };
  try {
    for (const [i, f] of files.entries()) {
      const che = files.length > 1 ? `${f.name}, ${i + 1} di ${files.length}` : f.name; dico(`Apro ${che}`);
      let L; try { L = await leggiFile(f); } catch (x) { male.push(f.name + ': ' + (x.message || 'non si apre')); continue; }
      if (L.immagini && !Claude_.immagini) { male.push(f.name + ': è una scansione, e qui non posso leggere immagini'); continue; }
      const N = L.testo ? pezzi(L.testo).map(testo => ({ testo })) : L.immagini.map(x => ({ immagini: [x] }));
      for (const [j, n] of N.entries()) {
        dico(`Claude legge ${che}${N.length > 1 ? `, parte ${j + 1} di ${N.length}` : ''}`);
        for (const v of await Claude_.voci(n, V, ctl.signal)) { const k = v.id || v.nome.toLowerCase() + '|' + v.um, o = T.get(k) || { ...v, prezzi: [], si: true, gia: V.find(x => x.id === v.id)?.nome }; if (v.prezzo != null) { o.prezzi.push(v.prezzo); o.prezzo = v.prezzo; o.um = v.um; } T.set(k, o); }
      }
    }
  } catch (x) { if (x?.code !== 'cancelled') male.push(Claude_.perche(x)); }
  lettura = null; const L = [...T.values()].filter(t => !t.id || t.prezzo != null);
  trovate = L.length ? L : null; if (location.hash === '#voci') vImporta(); if (male.length) nota(male.join('. ')); else if (!L.length && !ctl.signal.aborted) nota('In questi file non ho trovato lavorazioni.');
}
function importaOk() {
  let n = 0; const V = Archivio.voci(); for (const t of trovate) if (t.si) { n++; const v = t.id && V.find(x => x.id === t.id); if (v) scriviVoce(v.id, { prezzo: t.prezzo, um: t.um }); else scriviVoce(nid(), { cat: t.cat, nome: t.nome, desc: t.desc, um: t.um, reg: '', prezzo: t.prezzo ?? null, solita: false, n: 1000 + n }); }
  trovate = null; vVoci(); nota(n === 1 ? 'Una voce salvata per i prossimi preventivi.' : `${n} voci salvate per i prossimi preventivi.`);
}
/* si salvano solo le differenze rispetto alle voci di partenza */
function scriviVoce(id, d) { const { mod, chi, ...v } = Archivio.dati.voci[id] || {}; Archivio.salva('voci', id, { ...v, ...d }); }

/* ---- gesti ---- */
const AZ = {
  nuovo: () => crea(), esempio: () => crea(true),
  cancella: b => { const id = b.dataset.id, p = Archivio.dati.preventivi[id]; Archivio.salva('preventivi', id, null); vElenco(); nota('Preventivo eliminato.', 'Annulla', () => { Archivio.salva('preventivi', id, p); vai(); }); },
  leggi, ferma: () => lettura?.ctl.abort(), piu: () => zoom(1.5), meno: () => zoom(1 / 1.5),
  'scala-ok': () => { const v = num($('#quanto').value); if (!v) return nota('Scrivi la lunghezza in metri, per esempio 4,20.'); P.misure.scala = v / lung(...scalaDa) * foto.w / (P.pianta.w || foto.w); scalaDa = null; for (const o of [...P.misure.locali, ...P.misure.muri]) if (o.pts) misuraPts(o); arnese = 'locale'; cambiate(); vPianta(); },
  'chiudi-locale': chiudi, indietro: () => { punti.pop(); segni(); guida(); },
  'annulla-segno': () => { const [k, id] = storia.pop(); P.misure[k] = P.misure[k].filter(o => o.id !== id); cambiate(); segni(); guida(); },
  'piu-locale': () => { const l = { id: nid(), nome: '', tipo: 'stanza', da: 'mano' }; P.misure.locali.push(l); cambiate(); $(`[data-l="${l.id}"] input`).focus(); },
  'piu-muro': () => { const w = { id: nid(), k: 'demolire', da: 'mano' }; P.misure.muri.push(w); cambiate(); $(`[data-m="${w.id}"] select`).focus(); },
  'via-locale': b => leva('locali', b.dataset.id), 'via-muro': b => leva('muri', b.dataset.id),
  auto: b => { const d = b.closest('.riga'); P.righe.find(r => r.id === d.dataset.r).q = null; salva(); vCat(d.closest('.cat')); },
  togli: b => { const r = P.righe.find(x => x.id === b.dataset.id), s = b.closest('.cat'); r.on = false; salva(); vCat(s); nota(`Tolta: ${r.nome}`, 'Rimetti', () => { r.on = true; salva(); if (s.isConnected) vCat(s); }); },
  'togli-tutte': b => { const s = b.closest('.cat'), R = P.righe.filter(r => r.on && r.cat === s.dataset.cat); R.forEach(r => r.on = false); salva(); vCat(s); nota(`${R.length} voci tolte.`, 'Rimetti', () => { R.forEach(r => r.on = true); salva(); if (s.isConnected) vCat(s); }); },
  rimetti: b => { P.righe.find(x => x.id === b.dataset.id).on = true; salva(); vCat(b.closest('.cat')); },
  'piu-voce': b => { const s = b.closest('.cat'), r = { id: nid(), cat: s.dataset.cat, nome: '', desc: '', um: 'corpo', reg: '', q: 1, prezzo: null, on: true }; P.righe.push(r); salva(); vCat(s); $(`[data-r="${r.id}"] input`).focus(); },
  pdf: b => esporta(b, async () => scarica(nomeFile(P, 'pdf'), await pdf(P, imp()))), excel: b => esporta(b, async () => scarica(nomeFile(P, 'xlsx'), await excel(P))),
  duplica: async () => { P = { ...structuredClone(P), id: nid(), creato: Date.now(), titolo: (P.titolo || 'Preventivo') + ', copia', data: oggi() }; const da = location.hash.slice(3); salva(); const b = P.pianta && !P.pianta.esempio && await Archivio.prendiPianta(da, P.pianta.asset); if (b) await Archivio.idb('readwrite', s => s.put(b, P.id)); location.hash = 'p-' + P.id; nota('Copia pronta.'); },
  'nuova-voce': b => { const id = nid(); scriviVoce(id, { cat: b.closest('.cat').dataset.cat, nome: 'Nuova voce', desc: '', um: 'mq', reg: '', prezzo: null, solita: true, n: Date.now() }); const y = scrollY; vVoci(); scrollTo(0, y); $(`[data-v="${id}"] input`).select(); },
  'via-voce': b => { const id = b.dataset.id; scriviVoce(id, { tolta: true }); b.closest('.riga').remove(); nota('Voce eliminata.', 'Annulla', () => { scriviVoce(id, { tolta: false }); if (location.hash === '#voci') { const y = scrollY; vVoci(); scrollTo(0, y); } }); },
  'importa-ok': importaOk, 'importa-no': () => { trovate = null; vImporta(); }
};
function leva(k, id) { const prima = P.misure[k]; P.misure[k] = prima.filter(o => o.id !== id); cambiate(); segni(); nota('Tolto.', 'Annulla', () => { P.misure[k] = prima; cambiate(); segni(); }); }
function zoom(k) { foto.z = Math.min(6, Math.max(1, foto.z * k)); const f = $('.foglio'), cx = (f.scrollLeft + f.clientWidth / 2) / f.scrollWidth, cy = (f.scrollTop + f.clientHeight / 2) / f.scrollHeight; f.firstElementChild.style.setProperty('--z', foto.z); f.scrollTo(cx * f.scrollWidth - f.clientWidth / 2, cy * f.scrollHeight - f.clientHeight / 2); }
async function esporta(b, fn) {
  const t = b.textContent; b.disabled = true; b.textContent = 'Preparo il file';
  try { await fn(); } catch (x) { if (x?.code !== 'declined') nota(x?.code === 'host_unavailable' ? 'Da qui non si può salvare. Apri la pagina nel browser.' : x?.code === 'rate_limited' ? 'C’è già una richiesta aperta. Rispondi a quella e riprova.' : 'Il file non è stato creato. Riprova dal browser, con il tuo account Claude.'); }
  b.disabled = false; b.textContent = t;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('button,a'); if (!b) return;
  if (b.dataset.az) AZ[b.dataset.az]?.(b);
  else if (b.dataset.tab) { tab = b.dataset.tab; $('#nota').hidden = true; arnese = null; punti = []; scalaDa = null; vPreventivo(); if (scrollY > 200) scrollTo(0, Math.max(0, $('.nome').offsetHeight + $('.nome').offsetTop - $('.testata').offsetHeight)); }
  else if (b.dataset.arnese) { arnese = arnese === b.dataset.arnese ? null : b.dataset.arnese; punti = []; scalaDa = null; prov = null; for (const x of document.querySelectorAll('[data-arnese]')) x.setAttribute('aria-pressed', x.dataset.arnese === arnese); $('.foglio').classList.toggle('disegna', !!arnese); segni(); guida(); }
  else if (b.dataset.salta) { ev.preventDefault(); document.getElementById(b.dataset.salta).scrollIntoView({ behavior: 'smooth' }); }
});
document.addEventListener('click', ev => { if (ev.target.closest('.foglio svg')) tocca(ev); });
document.addEventListener('pointermove', ev => { if (punti.length && ev.pointerType === 'mouse' && ev.target.closest?.('.foglio svg')) { prov = punto(ev); segni(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'titolo') { ev.preventDefault(); ev.target.blur(); } if (ev.key === 'Enter' && ev.target.id === 'quanto') AZ['scala-ok'](); if (ev.key === 'Escape' && arnese) { punti = []; scalaDa = null; prov = null; segni(); guida(); } });
for (const t of ['dragover', 'dragleave', 'drop']) document.addEventListener(t, ev => { const p = ev.target.closest?.('.posa'); ev.preventDefault(); p?.classList.toggle('sopra', t === 'dragover'); if (t === 'drop' && p && ev.dataTransfer.files.length) p.querySelector('#file-pianta') ? mettiPianta(ev.dataTransfer.files[0]) : importa([...ev.dataTransfer.files]); });
document.addEventListener('change', ev => {
  const t = ev.target; if (t.id === 'file-pianta' && t.files[0]) mettiPianta(t.files[0]); if (t.id === 'file-vecchi' && t.files.length) importa([...t.files]);
  if (t.dataset.t) trovate[t.dataset.t].si = t.checked;
  if (t.closest('.locale') && t.tagName === 'SELECT') { cambiate(); if (foto?.url) segni(); }
  /* un prezzo scritto per la prima volta resta anche fra le voci */
  const r = t.dataset.c === 'prezzo' && t.closest('[data-r]') && P.righe.find(x => x.id === t.closest('[data-r]').dataset.r);
  if (r?.vid && r.prezzo != null && Archivio.voci().find(v => v.id === r.vid)?.prezzo == null) { scriviVoce(r.vid, { prezzo: r.prezzo }); nota('Prezzo salvato anche per i prossimi preventivi.'); }
});
document.addEventListener('input', ev => {
  const t = ev.target, c = t.dataset.c, v = t.type === 'checkbox' ? t.checked : t.value, d = t.closest('[data-l],[data-m],[data-r],[data-v]');
  if (t.id === 'cerca') { const s = v.trim().toLowerCase(); for (const k of document.querySelectorAll('.cat')) { let n = 0; for (const r of k.querySelectorAll('.riga')) { const ok = !s || (r.querySelector('[data-c=nome]').value + ' ' + r.querySelector('[data-c=desc]').value + ' ' + k.dataset.cat).toLowerCase().includes(s); r.hidden = !ok; n += ok; } const f = $('details', k); if (f && s) { const ok = f.textContent.toLowerCase().includes(s); f.open = ok; n += ok; } k.hidden = !!s && !n; } return; }
  if (t.id === 'piva') { const { mod, chi, ...a } = imp(); Archivio.salva('impostazioni', 'azienda', { ...a, piva: v }); return; }
  if (t.dataset.p) { const k = t.dataset.p; P[k] = k === 'iva' ? +v : k === 'sconto' ? Math.min(100, num(v) || 0) : v; if (k === 'condizioni') { const { mod, chi, ...a } = imp(); Archivio.salva('impostazioni', 'azienda', { ...a, condizioni: v }); } salva(); if (tab === 'invio' && k !== 'titolo') vCarta(); return; }
  if (t.dataset.g) { P.misure[t.dataset.g] = num(v) || 0; salva(); vMetri(); totale(); return; }
  if (!d || !c) return;
  if (d.dataset.l) {
    const l = P.misure.locali.find(x => x.id === d.dataset.l);
    if (c === 'mis') { const m = v.match(/^\s*([\d.,]+)\s*[x×X*]\s*([\d.,]+)\s*$/), a = m && num(m[1]), b = m && num(m[2]); if (a && b) Object.assign(l, { mq: tondo(a * b), per: tondo(2 * (a + b)), lati: `${it(a, 2)} × ${it(b, 2)}` }); else Object.assign(l, { mq: /[x×*]/i.test(v) ? null : num(v), per: null, lati: '' }); delete l.stima; delete l.pts; d.querySelector('.stima')?.remove(); if (foto?.url) segni(); } else l[c] = v;
    $('[data-mq]', d).textContent = mqLocale(l); salva(); vMetri(); totale();
  } else if (d.dataset.m) { const w = P.misure.muri.find(x => x.id === d.dataset.m); w[c] = c === 'k' ? v : num(v); if (c === 'm') { delete w.stima; delete w.pts; } salva(); vMetri(); totale(); }
  else if (d.dataset.r) { const r = P.righe.find(x => x.id === d.dataset.r); r[c] = c === 'q' || c === 'prezzo' ? num(v) : v; if (c === 'q') { if (r.q == null) r.q = 0; $('[data-da]', d).innerHTML = daDove(r); } salva(); importi(d.closest('.cat')); }
  else if (d.dataset.v) scriviVoce(d.dataset.v, { [c]: c === 'prezzo' ? num(v) : v });
});

/* ---- strada ---- */
function vai() {
  const h = location.hash.slice(1), id = h.startsWith('p-') && h.slice(2);
  for (const a of document.querySelectorAll('.testata .filo')) a.toggleAttribute('aria-current', a.hash === '#voci' ? h === 'voci' : h !== 'voci');
  if (id && Archivio.dati.preventivi[id]) { if (P?.id !== id || !P.righe) P = { ...structuredClone(Archivio.dati.preventivi[id]), id }; if (foto?.id !== id) foto = null; arnese = null; punti = []; scalaDa = null; storia = []; return vPreventivo(); }
  P = null; if (foto?.url) URL.revokeObjectURL(foto.url); foto = null; h === 'voci' ? vVoci() : vElenco();
}
addEventListener('hashchange', () => { if (lettura) { lettura.ctl.abort(); lettura = null; } tab = 'misure'; vai(); scrollTo(0, 0); });
/* le modifiche fatte altrove arrivano, senza disturbare chi sta scrivendo */
Archivio.avvisa = k => {
  if (!avvisa.on || document.activeElement?.matches('input,textarea,select') || lettura || punti.length || scalaDa) return; const y = scrollY;
  if (k === 'preventivi' && !P && location.hash !== '#voci') vElenco();
  if (k === 'preventivi' && P) { const n = Archivio.dati.preventivi[P.id]; if (n && n.chi !== Archivio.chi && n.mod > (P.mod || 0) && !Archivio.coda['preventivi/' + P.id]) { P = { ...structuredClone(n), id: P.id }; vPreventivo(); scrollTo(0, y); } }
  if (k === 'voci' && location.hash === '#voci' && !trovate && Object.values(Archivio.dati.voci).some(v => v.chi !== Archivio.chi && v.mod > avvisa.da)) { avvisa.da = Date.now(); vVoci(); scrollTo(0, y); }
};
const avvisa = { on: false, da: Date.now() };
async function parti(prima = {}) {
  try { await Archivio.apri(); } catch { main.innerHTML = `<section class="testa"><h2>I preventivi non si aprono</h2><p>Controlla la connessione e ricarica la pagina. Quello che hai salvato non è perso.</p></section>`; return; }
  if (prima.P) { P = prima.P; Archivio.salva('preventivi', P.id, P); } if (prima.tab) tab = prima.tab;
  avvisa.on = true; vai();
  Claude_.apri().then(() => { if (P && tab === 'misure' && !punti.length) vPianta(); if (location.hash === '#voci') vImporta(); });
}
/* dove il campo non cresce da solo (Safari meno recente) */
if (!CSS.supports('field-sizing', 'content')) { const cresci = () => { for (const t of document.querySelectorAll('textarea')) if (t.offsetParent) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 1 + 'px'; } }; new MutationObserver(cresci).observe(main, { childList: true, subtree: true }); document.addEventListener('input', ev => ev.target.tagName === 'TEXTAREA' && cresci()); addEventListener('resize', cresci); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ tab, P: P && Archivio.coda['preventivi/' + P.id] ? P : null }));
hot?.ready ? hot.ready(parti) : parti(hot?.data ?? {});

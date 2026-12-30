// TUTTI I TESTI DEL SITO SI CAMBIANO QUI. Poi: node genera.mjs
export const azienda = {
  nome: 'Emmebi Ristrutturazioni',
  dominio: 'https://www.emmebiristrutturazioni.it', // indirizzo definitivo del sito nuovo: serve a Google
  dal: 1994,
  telefono: '335 827 3415', telefonoLink: '+393358273415',
  email: 'info@emmebiristrutturazioni.it',
  via: 'Via Carlo Ravizza, 40', cap: '20149', citta: 'Milano',
  fisso: '02 8342 8435', fissoLink: '+390283428435',
  // dalla presentazione aziendale
  sedi: [
    { nome: 'Sede di Milano', via: 'Via Carlo Ravizza, 40', dove: '20149 Milano', paese: 'IT', tel: '02 8342 8435', link: '+390283428435' },
    { nome: 'Showroom di Milano', via: 'Via Morimondo, 26', dove: '20143 Milano', paese: 'IT', tel: '02 8342 8435', link: '+390283428435' },
    { nome: 'Sede di Dubai', via: 'Lake Central Tower, 9/2 Marasi Drive, ufficio 1201', dove: 'Business Bay, Dubai', paese: 'AE', tel: '+971 56 842 4955', link: '+971568424955', societa: 'Emmebi Technical Services L.L.C.' }
  ],
  facebook: 'https://www.facebook.com/EmmeBi-Ristrutturazioni-1966972076878092/',
  partitaIva: '', // obbligatoria per legge sul sito: da inserire prima della pubblicazione
  // Servizio che riceve il modulo e lo inoltra per email. Se vuoto, il modulo apre il programma di posta del cliente.
  invioModulo: ''
}

// nascosto: true toglie un progetto dal sito senza cancellarlo (qui: case con pareti verdi e rosse, fuori dalla gamma cromatica)
export const progetti = [
  {
    id: 'casa-petrolio', nascosto: true, nome: 'Casa Petrolio', tipo: 'Ristrutturazione completa', colore: '#000', chiaro: true,
    titolo: 'Casa Petrolio: archi, nicchie e parquet a spina',
    breve: 'Pareti color petrolio, nicchie ad arco e un parquet a spina che lega tutte le stanze.',
    testo: ['Un colore deciso, portato fino in fondo. Il petrolio avvolge il soggiorno e fa risaltare il bianco di cornici, archi e nicchie ricavate nel muro.', 'Lo stesso parquet attraversa la casa senza interruzioni. In sala da pranzo una parete decorata diventa il quadro della stanza; in bagno, piastrelle verdi lucide posate in corsi regolari.'],
    scheda: [['Pareti', 'Color petrolio'], ['Murature', 'Archi e nicchie'], ['Pavimenti', 'Parquet a spina'], ['Bagno', 'Piastrelle verdi lucide']],
    copertina: 'petrolio-sala',
    foto: [['petrolio-sala', 'Sala con parete decorata, tinte petrolio e parquet a spina'], ['petrolio-arco', 'Passaggio ad arco con cornice bianca'], ['petrolio-nicchie', 'Nicchie ad arco ricavate nella parete, a lavori quasi finiti'], ['petrolio-bagno', 'Bagno rivestito di piastrelle verdi lucide, con rubinetteria color ottone']]
  },
  {
    id: 'villa-del-lucernario', nome: 'Villa del Lucernario', tipo: 'Restauro di interni d’epoca', colore: '#f5f5f5',
    titolo: 'Villa del Lucernario: restauro di interni d’epoca',
    breve: 'Un lucernario ovale, una scala in ferro battuto e stucchi riportati alla luce.',
    testo: ['In una casa d’epoca il lavoro migliore è quello che sembra esserci sempre stato. Boiserie, cornici e portali sono tornati nitidi, stanza dopo stanza.', 'La scala con la ringhiera in ferro battuto sale verso il lucernario, che porta luce naturale nel cuore della casa. A terra, parquet a spina di pesce e pavimenti decorati.'],
    scheda: [['Scala', 'Ringhiera in ferro battuto'], ['Luce', 'Lucernario ovale'], ['Pareti', 'Stucchi e boiserie'], ['Pavimenti', 'Parquet a spina di pesce']],
    copertina: 'villa-scala',
    foto: [['villa-scala', 'Scala d’epoca con ringhiera in ferro battuto e pareti a riquadri'], ['villa-lucernario', 'Lucernario ovale incorniciato dagli stucchi'], ['villa-infilata', 'Porte a doppio battente e parquet a spina di pesce'], ['villa-ingresso', 'Boiserie dell’ingresso e portale in stucco'], ['villa-arco', 'Arco ribassato con cornici e boiserie'], ['villa-porte', 'Portali in stucco sopra le porte d’epoca'], ['villa-camino', 'Sala con camino in pietra e parquet']]
  },
  {
    id: 'casa-amaranto', nascosto: true, nome: 'Casa Amaranto', tipo: 'Ristrutturazione completa', colore: '#000', chiaro: true,
    titolo: 'Casa Amaranto: stucchi, boiserie e parquet a intarsio',
    breve: 'Soffitti a stucco, boiserie amaranto e un parquet a intarsio che disegna il soggiorno come un tappeto.',
    testo: ['Un appartamento d’epoca riportato al suo carattere e reso comodo per viverci oggi. Il soffitto a stucchi è tornato protagonista, mentre climatizzazione e faretti restano discreti nelle cornici.', 'Una boiserie amaranto unisce soggiorno, cucina e passaggi. A terra, rombi di legno in toni diversi con un bordo scuro. Nel bagno lo stesso colore sale fino al soffitto, su un pavimento chiaro e continuo.'],
    scheda: [['Soffitti', 'Stucchi e cornici'], ['Pareti', 'Boiserie amaranto'], ['Pavimenti', 'Parquet a intarsio'], ['Bagno', 'Pareti a tutto colore']],
    copertina: 'amaranto-soggiorno',
    foto: [['amaranto-soggiorno', 'Soggiorno con soffitto a stucchi, boiserie amaranto e parquet a intarsio'], ['amaranto-parquet', 'Parquet a rombi intarsiati, chiuso da un bordo scuro'], ['amaranto-pareti', 'Bagno con pareti amaranto fino al soffitto e pavimento chiaro continuo'], ['amaranto-passaggio', 'Passaggio verso il soggiorno, con il motivo del parquet che fa da guida']]
  },
  {
    id: 'villa-sul-bosco', nome: 'Villa sul Bosco', tipo: 'Scala e finiture interne', colore: '#e8e8e8',
    titolo: 'Villa sul Bosco: scala a sbalzo e vetro fumé',
    breve: 'Una scala che sembra sospesa, un vetro fumé che la accompagna e il bosco a tutta altezza.',
    testo: ['La scala è il disegno della casa. I gradini, rivestiti sopra, sotto e di lato con lo stesso materiale, sembrano pieghe di un unico blocco.', 'La balaustra è una lastra di vetro fumé che segue i gradini uno per uno. In cima si arriva davanti alla vetrata, con il bosco di fronte.'],
    scheda: [['Scala', 'Gradini a sbalzo rivestiti'], ['Balaustra', 'Vetro fumé'], ['Luce', 'Vetrata sul bosco'], ['Dettaglio', 'Vetro sagomato sui gradini']],
    copertina: 'bosco-rampa',
    foto: [['bosco-vetro', 'Dettaglio del vetro fumé sagomato lungo i gradini'], ['bosco-scala', 'Scala rivestita in grigio con balaustra in vetro fumé e vetrata sul bosco'], ['bosco-rampa', 'Gradini a sbalzo visti da sotto, con la balaustra in vetro fumé']]
  },
  {
    id: 'casa-della-scala', nome: 'Casa della Scala', tipo: 'Ristrutturazione su due piani', colore: '#e8e8e8',
    titolo: 'Casa della Scala: marmo, boiserie e spina di pesce',
    breve: 'Una scala in marmo scuro accesa gradino per gradino, boiserie chiare e parquet a spina di pesce.',
    testo: ['Due piani collegati da una scala in marmo scuro, con le luci incassate nel muro che la accompagnano fino in cima.', 'Nel salone le porte scompaiono nel disegno della boiserie: stesso colore, stesse cornici, nessuno stacco. Il parquet a spina di pesce corre in tutto il piano.'],
    scheda: [['Scala', 'Marmo scuro'], ['Luci', 'Segnapasso a parete'], ['Pareti', 'Boiserie e porte a filo'], ['Pavimenti', 'Parquet a spina di pesce']],
    copertina: 'scala-luci',
    foto: [['scala-salone', 'Salone con boiserie chiare, porte a filo e parquet a spina di pesce'], ['scala-marmo', 'Scala in marmo scuro con luci segnapasso'], ['scala-boiserie', 'Boiserie e parquet a spina di pesce, con la scala sullo sfondo'], ['scala-luci', 'Gradini in marmo illuminati da segnapasso incassati'], ['scala-soggiorno', 'Angolo del soggiorno con cornici a parete e parquet']]
  },
  {
    id: 'via-goldoni-milano', nascosto: true, nome: 'Via Goldoni, Milano', tipo: 'Ristrutturazione completa', colore: '#000', chiaro: true,
    titolo: 'Ristrutturazione completa in via Goldoni a Milano',
    breve: 'Docce rivestite di piastrelle decorate, un ingresso a motivi e la luce che corre nel controsoffitto.',
    testo: ['Un appartamento affacciato sul verde, ripensato da cima a fondo. Nelle docce ogni piastrella ha un decoro diverso, e le pareti grigie intorno le lasciano parlare.', 'All’ingresso, un pavimento a motivi richiama le case milanesi di una volta. Nelle stanze le porte spariscono nella parete e la luce corre nascosta nel controsoffitto.'],
    scheda: [['Docce', 'Piastrelle decorate'], ['Ingresso', 'Pavimento a motivi'], ['Porte', 'A filo parete'], ['Luce', 'Nascosta nel controsoffitto']],
    copertina: 'goldoni-mosaico',
    foto: [['goldoni-ingresso', 'Ingresso con pavimento a motivi e porte vetrate'], ['goldoni-mosaico', 'Doccia rivestita di piastrelle decorate, una diversa dall’altra'], ['goldoni-parete', 'Porte a filo, una nascosta nel motivo della parete'], ['goldoni-luce', 'Soggiorno con luce nascosta nel controsoffitto e pavimento continuo']]
  },
  {
    id: 'casa-pietra-e-rovere', nome: 'Casa Pietra e Rovere', tipo: 'Ristrutturazione di interni', colore: '#000', chiaro: true,
    titolo: 'Casa Pietra e Rovere: pareti in pietra e legno',
    breve: 'Una parete in pietra, legno a tutta altezza e luce radente che ne accende la materia.',
    testo: ['Due materiali, usati con coerenza. La pietra a spacco riveste la parete della sala; il legno sale fino al soffitto e nasconde ante e passaggi.', 'I faretti sono vicini alle pareti, così la luce scivola sulla superficie e ne mostra il rilievo. A terra, assi larghe in legno naturale.'],
    scheda: [['Parete', 'Pietra a spacco'], ['Rivestimenti', 'Legno a tutta altezza'], ['Pavimenti', 'Assi larghe in legno'], ['Luce', 'Faretti radenti']],
    copertina: 'pietra-soggiorno',
    foto: [['pietra-soggiorno', 'Soggiorno con parete in pietra e rivestimenti in legno'], ['pietra-parete', 'Parete in pietra a spacco con luce radente'], ['pietra-rovere', 'Parete in legno a tutta altezza con ante integrate']]
  }
]
// Ordine delle case nella pagina iniziale
export const inVetrina = ['villa-del-lucernario', 'casa-pietra-e-rovere', 'villa-sul-bosco', 'casa-della-scala']
// Foto di cantiere nella pagina Progetti
export const cantieri = [['cantiere-tetto', 'Un tetto nuovo: capriate in acciaio e legno a vista'], ['cantiere-travi', 'Il montaggio delle travi'], ['cantiere-corte', 'La corte interna, prima di togliere i ponteggi']]
// Prima e dopo: il cambio segue lo scorrimento, con il taglio del marchio. Con due foto dallo stesso punto usare stessoPunto
// (foto accanto al testo, come nei progetti); altrimenti le foto vanno a tutto schermo.
export const primaDopo = [
  // immagini 3D: la nota sotto il testo deve restare finché la foto non è vera
  { nome: 'La scala di Villa sul Bosco', notaPrima: 'Ricostruzione 3D', notaDopo: 'Foto del lavoro finito',
    prima: 'bosco-prima', altPrima: 'Ricostruzione 3D della scala al grezzo: cemento, parapetto provvisorio in legno e vano aperto sul bosco', testoPrima: 'Cemento grezzo e un vano aperto sul bosco.',
    dopo: 'bosco-scala', altDopo: 'La stessa scala finita, con gradini rivestiti, balaustra in vetro fumé e vetrata', testoDopo: 'Gradini rivestiti, vetro fumé, una vetrata a tutta altezza.' },
  { nascosto: true, nome: 'Un bagno, visualizzazione 3D', nota: 'Visualizzazione 3D',
    prima: 'bagno-3d-prima', altPrima: 'Visualizzazione 3D di un bagno da rifare, con intonaco scrostato, vecchie piastrelle e macerie', testoPrima: 'Muri aperti, impianti da rifare.',
    dopo: 'bagno-3d-dopo', altDopo: 'Visualizzazione 3D dello stesso bagno finito, con parete in marmo venato, luce nascosta e pavimento in pietra', testoDopo: 'Marmo a tutta parete, luce nascosta, un unico pavimento in pietra.' },
  { nascosto: true, stessoPunto: true, nome: 'Bagno in via Beatrice d’Este, Milano', parole: ['Prima', 'Dopo'],
    prima: 'este-prima', altPrima: 'Il bagno prima dei lavori, con piastrelle beige decorate e un gradino a metà stanza', testoPrima: 'Piastrelle beige e un gradino a metà stanza.', colorePrima: '#e8e8e8',
    dopo: 'este-dopo', altDopo: 'Lo stesso bagno ristrutturato, con doccia in vetro, rivestimento scuro e pavimento effetto legno', testoDopo: 'Doccia in vetro, grandi lastre scure e un pavimento unico, senza gradino.', coloreDopo: '#000' },
  { nascosto: true, stessoPunto: true, nome: 'Sala da pranzo, Casa Petrolio', parole: ['Finita', 'Abitata'],
    prima: 'murale-prima', altPrima: 'La sala vuota a lavori finiti, con parete decorata e parquet a spina', testoPrima: 'La consegniamo così: pareti, luce e pavimento pronti.', colorePrima: '#e8e8e8',
    dopo: 'murale-dopo', altDopo: 'La stessa sala arredata e abitata', testoDopo: 'E così, quando chi ci vive la fa sua.', coloreDopo: '#000' },
  { soloProgetto: true, progetto: 'casa-della-scala', prima: 'scala-cantiere', dopo: 'scala-salone', parole: ['In cantiere', 'Finita'], altPrima: 'Boiserie appena montata e pavimento protetto, durante i lavori', altDopo: 'Casa della Scala finita, con boiserie, porte a filo e parquet a spina di pesce' }
]
export const altriCantieri = ['Appartamento a Parigi', 'Chalet a Crans-Montana', 'Via Beatrice d’Este, Milano', 'Via Popoli Uniti, Milano', 'Via Giacomo Boni, Milano', 'Zona Washington, Milano', 'Milano 3', 'Varigotti, Liguria']

// La frase sotto "Che cosa facciamo"
export const frase = 'La tua casa, dall’inizio alla fine. Dal 1994, a Milano.'

// La casa da toccare nella pagina iniziale: parte del disegno, nome, spiegazione
export const parti = [
  ['tutto', 'Tutta la casa', 'Ce la affidi com’è e la ritrovi finita.'],
  ['tetto', 'Tetto', 'Strutture in legno e acciaio, travi e coperture.'],
  ['muri', 'Muri', 'Demolizioni, nuove pareti e facciate.'],
  ['impianti', 'Impianti', 'Acqua e luce, pensati insieme al progetto.'],
  ['bagno', 'Bagno', 'Piastrelle, marmo e grandi lastre. Anche come lavoro singolo.'],
  ['finiture', 'Finiture', 'Parquet, scale, stucchi e boiserie.']
]
// Le squadre da toccare: nome, cosa fanno
export const squadre = [
  ['Muratori', 'Demoliscono, costruiscono e preparano la casa.'],
  ['Idraulici', 'Bagni e cucina, al momento giusto del cantiere.'],
  ['Elettricisti', 'Luci e prese dove servono davvero.'],
  ['Falegnami', 'Porte, parquet e boiserie su misura.'],
  ['Marmisti', 'Scale, piani e rivestimenti in pietra.']
]
// Il progetto mostrato nella pagina iniziale
export const casoStudio = 'villa-del-lucernario'

// I numeri nella pagina Competenze: ogni segno del disegno vale uno. Gli anni si contano da soli da `dal`, a ogni node genera.mjs
export const numeri = { progetti: 300, nazioni: 30, continenti: 5 }
// Dal cantiere: in home, le storie dell'account Instagram aziendale (le raccoglie cantiere.mjs). Queste foto si vedono finché l'account non è collegato
export const dalCantiere = {
  testo: 'I nostri lavori, mentre succedono.',
  instagram: '', // indirizzo del profilo aziendale, es. https://www.instagram.com/nome/
  riserva: [['cantiere-tetto', 'Un tetto nuovo: capriate in acciaio e legno a vista'], ['cantiere-corte', 'La corte interna, prima di togliere i ponteggi'], ['cantiere-travi', 'Il montaggio delle travi']]
}
// Le aziende con cui lavorate
export const partner = {
  peverelli: { nome: 'Peverelli Design', sito: 'https://www.peverellidesign.com/', testo: 'Cucine, bagni, arredi di design e progettazione d’interni, con showroom a Milano, Como e Lugano.', invito: 'Scopri Peverelli Design' },
  immobiliare: { nome: 'Elle Emme Immobiliare', sito: 'https://www.elleemmeimmobiliare.it/', testo: 'Ricerca, vendita e affitto di case a Milano, dal 2013.', invito: 'Scopri Elle Emme Immobiliare' }
}
// Ambienti da toccare (disegni in ambienti.mjs): ogni tasto ha la sua frase
export const scene = {
  domotica: [
    ['Mattina', 'Le tapparelle si alzano ed entra la luce.'],
    ['Sera', 'Le tapparelle scendono e le luci si abbassano.'],
    ['Cinema', 'Scende lo schermo e la stanza si fa buia.'],
    ['Esci', 'Un tocco solo, e si spegne tutto.']
  ],
  insieme: [
    ['La stanza', 'Per la progettazione e la fornitura degli arredi ci affidiamo al nostro partner di fiducia, Peverelli Design.'],
    ['Gli arredi', 'Per la progettazione e la fornitura degli arredi ci affidiamo al nostro partner di fiducia, Peverelli Design.'],
    ['Insieme', 'Per la progettazione e la fornitura degli arredi ci affidiamo al nostro partner di fiducia, Peverelli Design.']
  ],
  cinema: [
    ['Luci accese', 'Pareti che assorbono il suono, impianti nascosti, poltrone su due livelli.'],
    ['Film', 'La luce si abbassa e resta solo lo schermo.']
  ],
  agenzia: [
    ['Compra', 'Per la ricerca e la vendita di immobili ci affidiamo al nostro partner di fiducia, Elle Emme Immobiliare.'],
    ['Vendi', 'Per la ricerca e la vendita di immobili ci affidiamo al nostro partner di fiducia, Elle Emme Immobiliare.'],
    ['Affitta', 'Per la ricerca e la vendita di immobili ci affidiamo al nostro partner di fiducia, Elle Emme Immobiliare.']
  ]
}
// La pagina dello showroom
export const showroom = {
  // Foto dello showroom: ['nome-foto', 'descrizione']. La prima è la più grande. Finché è vuoto si vedono le cornici «Foto in arrivo»
  foto: [],
  testo: 'Un appartamento tipo, tutto domotizzato. Vieni a provarlo in via Morimondo.',
  prove: [
    ['Luce', 'Scene pronte per ogni momento della giornata, da un solo comando.'],
    ['Comfort', 'Tapparelle e temperatura che seguono le tue abitudini.'],
    ['Cinema', 'Schermo, suono e buio: il salotto diventa una sala.']
  ],
  mappa: 'https://www.google.com/maps/search/?api=1&query=Via+Morimondo+26+20143+Milano'
}

// Le quattro fasi: la stessa stanza (disegni in stanza.mjs), con i tasti e la pagina a cui portano. "parte" = tasto acceso all'arrivo
export const percorso = [
  { id: 'progetto', nome: 'Progetto', testo: 'Disegniamo la casa con te e seguiamo tutte le pratiche.', tasti: ['Pianta', 'Volume'], parte: 1, vai: ['competenze.html#progetto-e-pratiche', 'Progetto e pratiche'] },
  { id: 'cantiere', nome: 'Cantiere', testo: 'Quello che non vedrai più, fatto a regola d’arte.', tasti: ['Struttura', 'Impianti', 'Intonaco'], parte: 1, vai: ['competenze.html', 'Tutte le competenze'] },
  { id: 'finiture', nome: 'Finiture', testo: 'Legno, marmo, cementine e gesso, posati pezzo per pezzo.', tasti: ['Rovere', 'Marmo', 'Cementine'], parte: 0, vai: ['progetti.html', 'Guarda i progetti'] },
  { id: 'chiavi', nome: 'Chiavi', testo: 'Accendi la luce. È casa tua, finita.', tasti: ['Di giorno', 'Di sera'], parte: 1, vai: ['#preventivo', 'Inizia dalla tua'] }
]

export const servizi = [
  { id: 'casa-completa', nome: 'Casa completa', testo: 'Ci affidi la casa e la ritrovi finita. Demolizioni, murature, impianti, pavimenti e finiture, con un calendario e un preventivo diviso voce per voce.', foto: 'pietra-soggiorno', alt: 'Soggiorno con parete in pietra e rivestimenti in legno' },
  { id: 'bagni-e-cucine', nome: 'Bagni e cucine', testo: 'Anche come intervento singolo. Piastrelle, marmo e grandi lastre, dalla vasca alla doccia, con impianti e rivestimenti pensati insieme. Per gli arredi ci affidiamo al nostro partner di fiducia, Peverelli Design.', con: 'peverelli', foto: 'goldoni-mosaico', alt: 'Parete di piastrelle decorate' },
  { id: 'finiture-di-pregio', nome: 'Finiture di pregio', testo: 'Parquet a spina di pesce, boiserie, stucchi, marmi e pareti in pietra. Nelle case d’epoca recuperiamo quello che c’è.', foto: 'villa-lucernario', alt: 'Lucernario ovale incorniciato dagli stucchi' },
  { id: 'sale-cinema', nome: 'Sale cinema', testo: 'Una stanza di casa diventa la tua sala. Seguiamo isolamento acustico, impianti, luci e rivestimenti.', scena: 'cinema', vai: ['showroom.html', 'Guarda lo showroom'] },
  { id: 'strutture-e-tetti', nome: 'Strutture e tetti', testo: 'Tetti in legno e acciaio, travi, facciate e spazi esterni. Poi restiamo noi anche per gli interni.', foto: 'cantiere-travi', alt: 'Montaggio delle travi in acciaio' },
  { id: 'progetto-e-pratiche', nome: 'Progetto e pratiche', testo: 'Catasto, conformità, certificazione energetica e detrazioni fiscali. Per la progettazione degli arredi ci affidiamo al nostro partner di fiducia, Peverelli Design.', con: 'peverelli', foto: 'disegno', alt: 'Disegno in 3D di un soggiorno con pareti in legno' },
  { id: 'comprare-vendere-affittare', nome: 'Comprare, vendere, affittare', testo: 'Cerchi casa, o vuoi venderla? Ti seguiamo anche prima e dopo i lavori.', scena: 'agenzia', con: 'immobiliare' }
]

// Dalla presentazione aziendale
export const motivi = [
  ['Un solo referente', 'Artigiani, fornitori e calendario li coordiniamo noi.'],
  ['Costi chiari', 'Il preventivo è diviso voce per voce. Se qualcosa cambia, lo decidi prima tu.'],
  ['Qualità controllata', 'Verifichiamo ogni lavorazione prima di passare alla successiva.']
]

export const team = {
  persone: [], // esempio: { nome: 'Nome Cognome', ruolo: 'Titolare', foto: 'nome-foto' }
}

export const domande = [
  ['Vi occupate di tutto?', 'Sì: sopralluogo, progetto, pratiche, cantiere, finiture e consegna. Tu parli con una persona sola e ricevi la casa finita.'],
  ['Quanto costa ristrutturare una casa?', 'Dipende dalla metratura, dagli impianti e dai materiali. Dopo il sopralluogo prepariamo un preventivo diviso voce per voce.'],
  ['Fate anche un solo bagno?', 'Sì, con la stessa cura di una casa intera.'],
  ['Vi occupate anche degli arredi?', 'Sì. Per la progettazione e la fornitura degli arredi ci affidiamo al nostro partner di fiducia, Peverelli Design.'],
  ['Mi aiutate a trovare o vendere casa?', 'Sì. Per la ricerca e la vendita di immobili ci affidiamo al nostro partner di fiducia, Elle Emme Immobiliare.'],
  ['Posso vedere una casa finita?', 'Sì. Nello showroom di via Morimondo 26 c’è un appartamento tipo, tutto domotizzato. Lascia il tuo numero e fissiamo la visita.'],
  ['Lavorate solo a Milano?', 'Soprattutto a Milano, ma abbiamo seguito case anche in Liguria, a Parigi e in Svizzera.']
]

// LO SPAZIO IN APERTURA: foto o video, uno dopo l'altro. Le luci si accendono una alla volta.
// luci: [x, y, raggio] in percentuale della foto. caldo: il punto che resta a brillare. fuoco: che cosa resta al centro (0-1), su computer e su telefono. zoom: solo telefono.
// Per un video: { video: 'video/nome.mp4', foto: 'immagine-di-attesa', alt: '...' } e metti il file in sito/video/
export const apertura = [
  { foto: 'apertura-colonna', alt: 'Soggiorno con parquet scuro e un pilastro in ferro e cemento illuminato dall’interno', luci: [[91, 25, 17], [87.5, 15, 20], [84, 8.3, 26], [79.7, 36, 17], [64, 45, 34]], caldo: [63.7, 42, 30], fuoco: [.5, .42], alto: [.8, .5] },
  { foto: 'casa-larga', alt: 'Sala da pranzo con parete in pietra, legno a tutta altezza e lampadario acceso', luci: [[60, 32, 14], [71, 33, 14], [16, 28, 17], [44, 28, 17], [31, 30, 40]], caldo: [31, 28, 30], fuoco: [.5, .45], alto: [.2, .5] },
  { foto: 'scala-marmo', alt: 'Scala in marmo scuro con luci segnapasso', luci: [[62, 41.2, 15], [64.4, 46.8, 20], [68.6, 55.5, 27], [76, 71.5, 40]], caldo: [72, 66, 34], fuoco: [.5, .66], alto: [.62, .72], zoom: 1.35 }
]

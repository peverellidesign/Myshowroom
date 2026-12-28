// TUTTI I TESTI DEL SITO SI CAMBIANO QUI. Poi: node genera.mjs
export const azienda = {
  nome: 'Emmebi Ristrutturazioni',
  dominio: 'https://www.emmebiristrutturazioni.it', // indirizzo definitivo del sito nuovo: serve a Google
  dal: 1994,
  telefono: '335 827 3415', telefonoLink: '+393358273415',
  email: 'info@emmebiristrutturazioni.it',
  via: 'Via Carlo Ravizza, 40', cap: '20149', citta: 'Milano',
  facebook: 'https://www.facebook.com/EmmeBi-Ristrutturazioni-1966972076878092/',
  partitaIva: '', // obbligatoria per legge sul sito: da inserire prima della pubblicazione
  // Servizio che riceve il modulo e lo inoltra per email. Se vuoto, il modulo apre il programma di posta del cliente.
  invioModulo: ''
}

export const progetti = [
  {
    id: 'casa-amaranto', nome: 'Casa Amaranto', tipo: 'Ristrutturazione completa', colore: '#482e38', chiaro: true,
    titolo: 'Casa Amaranto: stucchi, boiserie e parquet a intarsio',
    breve: 'Soffitti a stucco, boiserie amaranto e un parquet a intarsio che disegna il soggiorno come un tappeto.',
    testo: ['Un appartamento d’epoca riportato al suo carattere e reso comodo per viverci oggi. Il soffitto a stucchi è tornato protagonista, mentre climatizzazione e faretti restano discreti nelle cornici.', 'Una boiserie amaranto unisce soggiorno, cucina e passaggi. A terra, rombi di legno in toni diversi con un bordo scuro. Nel bagno lo stesso colore sale fino al soffitto, su un pavimento chiaro e continuo.'],
    scheda: [['Soffitti', 'Stucchi e cornici'], ['Pareti', 'Boiserie amaranto'], ['Pavimenti', 'Parquet a intarsio'], ['Bagno', 'Pareti a tutto colore']],
    copertina: 'amaranto-soggiorno',
    foto: [['amaranto-soggiorno', 'Soggiorno con soffitto a stucchi, boiserie amaranto e parquet a intarsio'], ['amaranto-parquet', 'Parquet a rombi intarsiati, chiuso da un bordo scuro'], ['amaranto-pareti', 'Bagno con pareti amaranto fino al soffitto e pavimento chiaro continuo'], ['amaranto-passaggio', 'Passaggio verso il soggiorno, con il motivo del parquet che fa da guida']]
  },
  {
    id: 'casa-della-scala', nome: 'Casa della Scala', tipo: 'Ristrutturazione su due piani', colore: '#dad8d5',
    titolo: 'Casa della Scala: marmo, boiserie e spina di pesce',
    breve: 'Una scala in marmo scuro accesa gradino per gradino, boiserie chiare e parquet a spina di pesce.',
    testo: ['Due piani collegati da una scala in marmo scuro, con le luci incassate nel muro che la accompagnano fino in cima.', 'Nel salone le porte scompaiono nel disegno della boiserie: stesso colore, stesse cornici, nessuno stacco. Il parquet a spina di pesce corre in tutto il piano.'],
    scheda: [['Scala', 'Marmo scuro'], ['Luci', 'Segnapasso a parete'], ['Pareti', 'Boiserie e porte a filo'], ['Pavimenti', 'Parquet a spina di pesce']],
    copertina: 'scala-luci',
    foto: [['scala-salone', 'Salone con boiserie chiare, porte a filo e parquet a spina di pesce'], ['scala-marmo', 'Scala in marmo scuro con luci segnapasso'], ['scala-boiserie', 'Boiserie e parquet a spina di pesce, con la scala sullo sfondo'], ['scala-luci', 'Gradini in marmo illuminati da segnapasso incassati'], ['scala-soggiorno', 'Angolo del soggiorno con cornici a parete e parquet']]
  },
  {
    id: 'via-goldoni-milano', nome: 'Via Goldoni, Milano', tipo: 'Ristrutturazione completa', colore: '#6a4a3a', chiaro: true,
    titolo: 'Ristrutturazione completa in via Goldoni a Milano',
    breve: 'Docce rivestite di piastrelle decorate, un ingresso a motivi e la luce che corre nel controsoffitto.',
    testo: ['Un appartamento affacciato sul verde, ripensato da cima a fondo. Nelle docce ogni piastrella ha un decoro diverso, e le pareti grigie intorno le lasciano parlare.', 'All’ingresso, un pavimento a motivi richiama le case milanesi di una volta. Nelle stanze le porte spariscono nella parete e la luce corre nascosta nel controsoffitto.'],
    scheda: [['Docce', 'Piastrelle decorate'], ['Ingresso', 'Pavimento a motivi'], ['Porte', 'A filo parete'], ['Luce', 'Nascosta nel controsoffitto']],
    copertina: 'goldoni-mosaico',
    foto: [['goldoni-ingresso', 'Ingresso con pavimento a motivi e porte vetrate'], ['goldoni-mosaico', 'Doccia rivestita di piastrelle decorate, una diversa dall’altra'], ['goldoni-parete', 'Porte a filo, una nascosta nel motivo della parete'], ['goldoni-luce', 'Soggiorno con luce nascosta nel controsoffitto e pavimento continuo']]
  }
]
// Prima e dopo: il cambio segue lo scorrimento, con il taglio del marchio. Con due foto dallo stesso punto usare stessoPunto
// (foto accanto al testo, come nei progetti); altrimenti le foto vanno a tutto schermo.
export const primaDopo = [
  { stessoPunto: true, nome: 'Bagno in via Beatrice d’Este, Milano', parole: ['Prima', 'Dopo'],
    prima: 'este-prima', altPrima: 'Il bagno prima dei lavori, con piastrelle beige decorate e un gradino a metà stanza', testoPrima: 'Piastrelle beige e un gradino a metà stanza.', colorePrima: '#cbb897',
    dopo: 'este-dopo', altDopo: 'Lo stesso bagno ristrutturato, con doccia in vetro, rivestimento scuro e pavimento effetto legno', testoDopo: 'Doccia in vetro, grandi lastre scure e un pavimento unico, senza gradino.', coloreDopo: '#463e39' },
  { progetto: 'casa-della-scala', prima: 'scala-cantiere', dopo: 'scala-salone', parole: ['In cantiere', 'Finita'], altPrima: 'Boiserie appena montata e pavimento protetto, durante i lavori', altDopo: 'Casa della Scala finita, con boiserie, porte a filo e parquet a spina di pesce' }
]
export const altriCantieri = ['Appartamento a Parigi', 'Chalet a Crans-Montana', 'Via Beatrice d’Este, Milano', 'Via Popoli Uniti, Milano', 'Via Giacomo Boni, Milano', 'Zona Washington, Milano', 'Milano 3', 'Varigotti, Liguria']

// La frase grande della pagina iniziale
export const frase = 'Dal 1994 ristrutturiamo case a Milano insieme ad artigiani che ci affiancano da anni. Curiamo ogni particolare, dal progetto alla consegna.'

export const competenze = [
  { id: 'ristrutturazioni-complete', nome: 'Ristrutturazioni complete', breve: 'Case e appartamenti, dalla demolizione alla consegna.', testo: 'Ripensiamo la casa da cima a fondo: demolizioni, murature, impianti, pavimenti e finiture. Coordiniamo gli artigiani e il calendario, così tu parli con un solo interlocutore. Lavoriamo anche in uffici e studi professionali.', cose: ['Case e appartamenti', 'Uffici e studi professionali', 'Costruzioni e opere murarie'], progetto: 'casa-amaranto' },
  { id: 'finiture-di-pregio', nome: 'Finiture di pregio', breve: 'Boiserie, stucchi, parquet e marmi.', testo: 'È la parte che si vede ogni giorno, e che deve durare. Posiamo parquet a spina di pesce e a intarsio, montiamo boiserie con porte a filo, realizziamo stucchi, cornici e scale in marmo.', cose: ['Boiserie e porte a filo', 'Stucchi e cornici', 'Parquet a spina e intarsiato', 'Scale e rivestimenti in marmo'], progetto: 'casa-della-scala' },
  { id: 'bagni-e-cucine', nome: 'Bagni e cucine', breve: 'Gli ambienti più complessi, risolti nei dettagli.', testo: 'Rifacciamo bagni e cucine anche come intervento singolo. Dalla vasca alla doccia, dal vecchio pavimento a uno senza gradini, con impianti e rivestimenti pensati insieme.', cose: ['Rifacimento del bagno', 'Da vasca a doccia', 'Cucine a isola e a scomparsa'], progetto: 'via-goldoni-milano' },
  { id: 'progettazione-interni', nome: 'Progettazione d’interni', breve: 'Spazi, materiali e luce decisi prima di iniziare.', testo: 'Partiamo da come vivi la casa. Definiamo insieme spazi, materiali, colori e luci, e descriviamo le lavorazioni prima di aprire il cantiere.', cose: ['Distribuzione degli spazi', 'Scelta dei materiali', 'Arredi su misura e luce'] },
  { id: 'pratiche-e-detrazioni', nome: 'Pratiche e detrazioni', breve: 'Catasto, conformità e certificazioni: ce ne occupiamo noi.', testo: 'Seguiamo la burocrazia al posto tuo: documenti di progetto, pratiche catastali, verifiche di conformità e certificazione energetica. Ti indichiamo la strada più adatta per le detrazioni fiscali disponibili.', cose: ['Pratiche catastali', 'Verifiche di conformità', 'Certificazione energetica', 'Detrazioni fiscali'] },
  { id: 'consulenza-e-compravendita', nome: 'Consulenza e compravendita', breve: 'Un occhio esperto prima di comprare o vendere.', testo: 'Prima di comprare, vendere o iniziare i lavori conviene sapere com’è messa la casa. Diamo consulenze tecniche e ti aiutiamo nella compravendita e nelle pratiche notarili.', cose: ['Consulenze tecniche', 'Assistenza alla compravendita', 'Pratiche notarili'] }
]

export const passi = [
  ['Ci racconti la casa', 'Al telefono o con il modulo. Ti richiamiamo e fissiamo un sopralluogo.'],
  ['Progetto e preventivo', 'Descriviamo le lavorazioni e scegliamo insieme i materiali, prima di iniziare.'],
  ['Cantiere', 'Coordiniamo gli artigiani e ti affianchiamo in ogni decisione.'],
  ['Consegna', 'Controlliamo ogni dettaglio e ti consegniamo la casa finita.']
]

export const team = {
  persone: [], // esempio: { nome: 'Nome Cognome', ruolo: 'Titolare', foto: 'nome-foto' }
  valori: [
    ['Ti affianchiamo in ogni scelta', 'Dal progetto alla descrizione delle lavorazioni, fino alla consegna. Le decisioni si prendono insieme.'],
    ['Artigiani di fiducia', 'Collaboriamo da anni con le stesse persone: ci conosciamo, e in cantiere si vede.'],
    ['Attenti ai dettagli e ai tempi', 'Curiamo ogni particolare e rispettiamo il calendario concordato.']
  ]
}

export const domande = [
  ['Come chiedo un preventivo?', 'Compila il modulo o chiamaci. Indica un numero di telefono: ti richiamiamo per capire il lavoro e fissare un sopralluogo.'],
  ['Quanto costa ristrutturare una casa?', 'Dipende dalla metratura, dallo stato degli impianti e dai materiali che scegli. Per questo partiamo da un sopralluogo e prepariamo un preventivo con le lavorazioni descritte.'],
  ['Lavorate solo a Milano?', 'Siamo a Milano e lavoriamo soprattutto in città, ma abbiamo seguito case anche in Liguria, a Parigi e in Svizzera.'],
  ['Vi occupate anche delle pratiche?', 'Sì: pratiche catastali, verifiche di conformità, certificazione energetica e indicazioni sulle detrazioni fiscali.'],
  ['Fate anche lavori singoli, come un bagno?', 'Sì, rifacciamo anche un solo bagno o una sola cucina, con la stessa cura di una casa intera.']
]

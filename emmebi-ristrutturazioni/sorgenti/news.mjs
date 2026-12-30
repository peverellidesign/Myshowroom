// ARTICOLI DELLA PAGINA NEWS. Per aggiungerne uno: copia un blocco { ... }, cambia i testi, poi node genera.mjs
// titolo = titolo grande; seo = titolo su Google (max 60 caratteri); desc = testo su Google (max 160)
// corpo: ogni parte è [sottotitolo, paragrafo o elenco, ...]; un elenco si scrive tra parentesi quadre; un link: [testo](pagina.html)
export const news = [
  {
    id: 'ristrutturazione-chiavi-in-mano-milano', tema: 'Metodo', data: '2026-12-30', foto: 'pietra-soggiorno', alt: 'Soggiorno finito con parete in pietra e rivestimenti in legno',
    titolo: 'Ristrutturazione chiavi in mano: come funziona', seo: 'Ristrutturazione chiavi in mano a Milano: come funziona',
    desc: 'Che cosa comprende una ristrutturazione chiavi in mano a Milano, chi coordina il cantiere e che cosa chiedere all’impresa prima di firmare.',
    sintesi: 'Con una ristrutturazione chiavi in mano affidi la casa a una sola impresa, che segue progetto, pratiche, cantiere e finiture. Tu parli con un solo referente e ricevi la casa pronta.',
    corpo: [
      ['Che cosa comprende', 'Chiavi in mano vuol dire che un solo soggetto risponde di tutto il lavoro, dal primo sopralluogo alla consegna. Di solito comprende:', ['Sopralluogo e ascolto di quello che ti serve', 'Progetto e scelta dei materiali', 'Pratiche edilizie e catastali', 'Demolizioni, murature e impianti', 'Pavimenti, rivestimenti, porte e tinteggiature', 'Controllo finale e consegna'], 'Non tutte le imprese intendono la stessa cosa. Fatti scrivere nel preventivo che cosa è incluso e, soprattutto, che cosa resta fuori: per esempio arredi, cucina o lampade.'],
      ['Che cosa cambia rispetto a gestire tutto da soli', 'In una casa lavorano muratori, idraulici, elettricisti, posatori, falegnami e marmisti. Ognuno dipende da chi è venuto prima. Se il massetto non è asciutto il parquettista si ferma, e se cambia la posizione di una doccia si muovono insieme idraulico, muratore e piastrellista.', 'Quando le squadre le coordini tu, ogni incastro diventa una tua telefonata. Con un solo referente il calendario è uno, e se nasce un problema non c’è nessuno a cui rimbalzarlo.'],
      ['Le quattro fasi', 'Noi le chiamiamo Progetto, Cantiere, Finiture e Chiavi. Nella prima si decide tutto quello che si può decidere sulla carta. Nella seconda si lavora su ciò che poi non si vede: strutture, tubi, cavi. Nella terza la casa prende la sua faccia. Nella quarta si controlla stanza per stanza e si consegna.', 'Se vuoi vedere l’ordine dei lavori nel dettaglio, leggi [le fasi di una ristrutturazione](news-fasi-ristrutturazione-casa.html).'],
      ['Che cosa chiedere prima di firmare', ['Chi è il mio referente, con nome e telefono?', 'Il preventivo è diviso voce per voce?', 'Chi presenta le pratiche in Comune?', 'Come si decide una modifica a lavori iniziati, e chi la approva?', 'Come avete lavorato in case simili alla mia?'], 'Un’impresa seria risponde a queste domande senza fretta. Le nostre case finite sono nella pagina [Progetti](progetti.html).'],
      ['E gli arredi?', 'Per la progettazione e la fornitura degli arredi ci affidiamo al nostro partner di fiducia, [Peverelli Design](team.html#partner). Per vedere una casa già finita, con luci e tapparelle automatiche, puoi visitare il nostro [showroom di via Morimondo](showroom.html).']
    ],
    faq: [['Posso scegliere io i materiali?', 'Sì. Chiavi in mano non significa scegliere da un catalogo chiuso: i materiali si decidono insieme nella fase di progetto, e il preventivo ne tiene conto.'], ['Vale anche per lavori piccoli?', 'Sì. Anche un solo bagno coinvolge più mestieri, quindi un unico referente è utile anche lì.']],
    servizio: ['competenze.html#casa-completa', 'Casa completa']
  },
  {
    id: 'preventivo-ristrutturazione-voce-per-voce', tema: 'Metodo', data: '2026-12-30', foto: 'pietra-rovere', alt: 'Parete in legno a tutta altezza con ante integrate',
    titolo: 'Come leggere un preventivo di ristrutturazione', seo: 'Preventivo ristrutturazione: come leggerlo voce per voce',
    desc: 'Come leggere e confrontare un preventivo di ristrutturazione: le voci che devono esserci, quelle che spesso mancano e come evitare sorprese.',
    sintesi: 'Un buon preventivo è diviso voce per voce, con quantità, materiali e prezzo di ogni lavorazione. Se leggi solo un totale, non puoi confrontarlo e non sai che cosa stai comprando.',
    corpo: [
      ['Le voci che devono esserci', ['Demolizioni, trasporto e smaltimento delle macerie', 'Murature, massetti e intonaci', 'Impianto elettrico, idraulico, riscaldamento e climatizzazione', 'Pavimenti e rivestimenti, con fornitura e posa separate', 'Porte e serramenti', 'Tinteggiature e finiture', 'Pratiche, direzione lavori e sicurezza', 'IVA'], 'Per ogni voce servono una quantità (metri quadri, punti luce, pezzi) e una descrizione del materiale. «Pavimento in legno» non basta: contano essenza, formato, spessore e tipo di posa.'],
      ['Perché due preventivi sono così diversi', 'Spesso la differenza non è nel prezzo ma nel contenuto. Un preventivo più basso può aver lasciato fuori lo smaltimento, le assistenze murarie agli impianti o il ripristino delle pareti dopo le tracce. Sono lavori che andranno comunque fatti e pagati.', 'Prima di guardare il totale, metti le voci una accanto all’altra e segna quelle che compaiono solo in uno dei due.'],
      ['Da che cosa dipende il costo', 'Due case della stessa metratura possono costare cifre molto diverse. Pesano soprattutto lo stato degli impianti, quanto si sposta di bagni e cucina, le strutture da toccare, l’accesso al cantiere e il livello delle finiture. Per questo un prezzo al metro quadro dato al telefono dice poco: serve vedere la casa.'],
      ['Come evitare le sorprese', 'Nessuno può vedere dentro un muro prima di aprirlo, ma si può decidere prima come gestire un imprevisto. La regola da mettere per iscritto è semplice: ogni variazione viene descritta, prezzata e approvata da te prima di essere eseguita.', 'È il modo in cui lavoriamo: costi divisi per voce e, se qualcosa cambia, lo decidi prima tu.']
    ],
    faq: [['Quanto costa ristrutturare casa a Milano?', 'Non c’è una cifra valida per tutte le case. Dipende da metratura, impianti, strutture e materiali. Dopo il sopralluogo prepariamo un preventivo diviso voce per voce.'], ['Meglio comprare da solo i materiali?', 'Puoi farlo, ma chiarisci prima chi risponde di quantità, ritardi e pezzi difettosi. Se fornitura e posa sono in mano alla stessa impresa, la responsabilità è una sola.']],
    servizio: ['competenze.html#casa-completa', 'Casa completa']
  },
  {
    id: 'fasi-ristrutturazione-casa', tema: 'Cantiere', data: '2026-12-30', foto: 'cantiere-corte', alt: 'Corte interna di un edificio con i ponteggi montati',
    titolo: 'Le fasi di una ristrutturazione, in ordine', seo: 'Fasi di una ristrutturazione di casa: l’ordine dei lavori',
    desc: 'L’ordine dei lavori in una ristrutturazione completa: demolizioni, murature, impianti, massetti, pavimenti e finiture. E che cosa allunga i tempi.',
    sintesi: 'Prima si progetta, poi si demolisce, si costruisce, si passano gli impianti, si chiudono muri e massetti, si posano i rivestimenti e si finisce con porte e tinteggiature. Saltare l’ordine costa tempo e denaro.',
    corpo: [
      ['Prima del cantiere', 'Rilievo della casa, progetto, scelta dei materiali e pratiche. È la fase che si tende ad accorciare, ed è quella che fa risparmiare più tempo dopo: ogni decisione presa qui è una fermata in meno in cantiere.'],
      ['L’ordine dei lavori', ['Protezioni e demolizioni', 'Opere strutturali, se ci sono', 'Nuove pareti e controsoffitti', 'Tracce, tubi e cavi', 'Prove degli impianti, poi intonaci e massetti', 'Impermeabilizzazioni, piastrelle e marmi', 'Prime mani di colore', 'Parquet, porte e boiserie', 'Sanitari, rubinetti, interruttori e lampade', 'Ultima mano, pulizia e controllo finale'], 'L’ordine può cambiare un po’ da casa a casa, ma il principio resta: prima quello che sporca e bagna, poi quello che si rovina.'],
      ['Che cosa allunga i tempi', 'Tre cose più delle altre. Le asciugature: massetti e intonaci hanno i loro tempi, e posare il legno su un fondo umido vuol dire rifarlo. Le consegne: marmi su misura, porte e serramenti si ordinano con largo anticipo. I ripensamenti: spostare un punto acqua a muri chiusi significa riaprirli.', 'Chiedi all’impresa un calendario con le date entro cui devi scegliere ogni materiale. È utile quanto la data di consegna.'],
      ['Si può vivere in casa durante i lavori?', 'In una ristrutturazione completa no: mancano acqua e corrente per lunghi periodi, e c’è polvere ovunque. Se i lavori riguardano una sola zona si può isolare e procedere per parti, sapendo che ci vorrà più tempo.']
    ],
    faq: [['Quanto dura una ristrutturazione completa?', 'Dipende da metratura, strutture, pratiche e materiali su misura. Dopo il sopralluogo si può preparare un calendario realistico: diffida di chi dà una data senza aver visto la casa.'], ['Quando si scelgono le piastrelle?', 'Prima di fare gli impianti. Formato e disegno di posa decidono dove vanno scarichi, rubinetti e prese.']],
    servizio: ['competenze.html#casa-completa', 'Casa completa']
  },
  {
    id: 'cila-scia-milano-ristrutturazione', tema: 'Pratiche', data: '2026-12-30', foto: 'disegno', alt: 'Disegno in 3D di un soggiorno con pareti in legno',
    titolo: 'CILA o SCIA: quale serve per la tua casa', seo: 'CILA o SCIA a Milano: quale serve per ristrutturare casa',
    desc: 'Quando basta la CILA, quando serve la SCIA e quali lavori in casa non richiedono pratiche. Una guida semplice per chi ristruttura a Milano.',
    sintesi: 'In generale: per rinnovare le finiture non serve una pratica, per spostare pareti non portanti serve la CILA, per toccare le strutture serve la SCIA. L’ultima parola spetta a un tecnico abilitato, dopo aver visto la casa.',
    corpo: [
      ['Lavori senza pratica', 'Tinteggiare, cambiare pavimenti e rivestimenti o sostituire i sanitari rientra di norma nell’edilizia libera. Attenzione però agli edifici vincolati e al regolamento di condominio, che possono chiedere altro. E «senza pratica» non vuol dire senza documenti: per gli impianti va sempre rilasciata la dichiarazione di conformità.'],
      ['Quando serve la CILA', 'La Comunicazione di Inizio Lavori Asseverata riguarda la manutenzione straordinaria che non tocca le parti strutturali. Il caso tipico è demolire o costruire un tramezzo per aprire la cucina sul soggiorno, o ricavare un secondo bagno. La prepara un tecnico abilitato, che dichiara la conformità del progetto alle norme.'],
      ['Quando serve la SCIA', 'La Segnalazione Certificata di Inizio Attività serve quando gli stessi lavori toccano le strutture: aprire un varco in un muro portante, modificare un solaio, inserire una scala interna che lo attraversa. In questi casi serve anche un progetto strutturale.', 'Per interventi più grandi, come certi ampliamenti, può servire il permesso di costruire.'],
      ['Prima di tutto, controlla la planimetria', 'La casa deve corrispondere ai documenti depositati in Comune e al catasto. Se in passato qualcuno ha spostato una parete senza dirlo, la differenza va sistemata prima di partire. Vale la pena scoprirlo presto, meglio ancora prima di comprare.', 'A fine lavori, se la distribuzione delle stanze è cambiata, si aggiorna anche la planimetria catastale.'],
      ['Chi se ne occupa', 'Le pratiche le firma un tecnico abilitato; l’impresa fornisce i suoi documenti e lavora secondo il progetto. Noi seguiamo [progetto e pratiche](competenze.html#progetto-e-pratiche) insieme al cantiere, così le due cose vanno di pari passo.']
    ],
    faq: [['Devo avvisare il condominio?', 'È bene informare l’amministratore prima di iniziare, anche per lavori interni. Se tocchi parti comuni o la facciata può servire un’autorizzazione: verifica il regolamento.'], ['Un muro spesso è sempre portante?', 'No, e uno sottile non è sempre innocuo. Lo stabilisce un tecnico con i disegni dell’edificio e una verifica sul posto.']],
    nota: 'Informazioni generali aggiornate a dicembre 2026. Le regole cambiano e ogni immobile ha la sua storia: verifica il tuo caso con un tecnico abilitato o con lo Sportello Unico per l’Edilizia.',
    servizio: ['competenze.html#progetto-e-pratiche', 'Progetto e pratiche']
  },
  {
    id: 'bonus-ristrutturazione-2027', tema: 'Pratiche', data: '2026-12-30', foto: 'villa-porte', alt: 'Portali in stucco sopra le porte di una casa d’epoca',
    titolo: 'Bonus ristrutturazione 2027: che cosa sapere', seo: 'Bonus ristrutturazione 2027: aliquote, limiti e documenti',
    desc: 'Bonus ristrutturazione 2027: detrazione al 50% per l’abitazione principale e al 36% negli altri casi, limite di spesa, pagamenti e documenti.',
    sintesi: 'Per le spese del 2027 la detrazione è del 50% sull’abitazione principale e del 36% negli altri casi, su un massimo di 96.000 euro per unità immobiliare. Si recupera in dieci rate annuali.',
    corpo: [
      ['Quanto si recupera', 'La detrazione si calcola sulle spese pagate, fino a 96.000 euro per unità immobiliare, e si divide in dieci quote uguali. Un esempio: con 60.000 euro di lavori ammessi sull’abitazione principale la detrazione è di 30.000 euro, cioè 3.000 euro l’anno per dieci anni.', 'Le quote si scalano dall’IRPEF. Se in un anno l’imposta è più bassa della quota, la parte in più si perde. Per i redditi oltre 75.000 euro ci sono anche limiti complessivi alle detrazioni.'],
      ['Quali lavori rientrano', 'Sulla singola casa rientrano, in linea generale, gli interventi di manutenzione straordinaria, restauro e ristrutturazione: nuove pareti, rifacimento degli impianti, un bagno rifatto con le sue tubature. Rinnovare solo le finiture, per esempio ridipingere o cambiare un pavimento, da solo in genere non basta.'],
      ['Come si paga', 'Serve il bonifico «parlante», quello che le banche chiamano bonifico per ristrutturazione edilizia. Riporta la causale prevista dalla legge, il codice fiscale di chi detrae e la partita IVA dell’impresa. Con un bonifico normale si rischia di perdere l’agevolazione, quindi conviene controllare prima di confermare.'],
      ['I documenti da conservare', ['Fatture con la descrizione dei lavori', 'Ricevute dei bonifici parlanti', 'Pratica edilizia, se prevista', 'Dichiarazioni di conformità degli impianti', 'Comunicazione all’ENEA, per gli interventi che riguardano il risparmio energetico'], 'Un preventivo diviso per voci aiuta anche qui: rende semplice distinguere le spese ammesse dalle altre. Ne parliamo in [come leggere un preventivo](news-preventivo-ristrutturazione-voce-per-voce.html).']
    ],
    faq: [['Conta la data dei lavori o quella del pagamento?', 'Per le persone fisiche conta, in generale, la data del pagamento.'], ['Il 50% vale anche per la seconda casa?', 'No. Il 50% riguarda l’abitazione principale; negli altri casi l’aliquota è del 36%.']],
    nota: 'Informazioni generali aggiornate al 30 dicembre 2026, basate sulla Legge di Bilancio 2027. Prima di iniziare i lavori verifica il tuo caso con il commercialista o sul sito dell’Agenzia delle Entrate.',
    servizio: ['competenze.html#progetto-e-pratiche', 'Progetto e pratiche']
  },
  {
    id: 'ristrutturare-bagno-rivestimenti', tema: 'Finiture', data: '2026-12-30', foto: 'goldoni-mosaico', alt: 'Doccia rivestita di piastrelle decorate, una diversa dall’altra',
    titolo: 'Rifare il bagno: scegliere i rivestimenti', seo: 'Ristrutturare il bagno: marmo, piastrelle o grandi lastre',
    desc: 'Marmo, piastrelle decorate o grandi lastre: come scegliere i rivestimenti del bagno, che cosa sistemare prima della posa e gli errori da evitare.',
    sintesi: 'Un bagno riuscito nasce da due cose: un fondo fatto bene, che non si vede, e un rivestimento scelto prima degli impianti. Marmo, piastrelle e grandi lastre danno risultati diversi e chiedono cure diverse.',
    corpo: [
      ['Piastrelle decorate', 'Danno carattere anche a una superficie piccola. Rendono di più se una sola parete parla e le altre restano neutre. Contano la fuga, cioè lo spazio tra un pezzo e l’altro, e il punto da cui si parte: un taglio nel posto sbagliato si nota per sempre.'],
      ['Marmo', 'Ogni lastra è unica, quindi conviene vederla prima di ordinarla e decidere insieme come far correre le venature. È un materiale naturale e poroso: teme gli acidi, compresi molti anticalcare, e va trattato e pulito con prodotti adatti.'],
      ['Grandi lastre', 'Poche fughe, pulizia facile, effetto continuo. In cambio chiedono pareti perfettamente piane, posatori esperti e un controllo semplice ma decisivo: le lastre devono passare da scale, ascensore e porte.'],
      ['Quello che non si vede', ['Tubi e scarichi nuovi, provati prima di chiudere i muri', 'Pendenza corretta verso lo scarico della doccia', 'Impermeabilizzazione sotto il rivestimento, non solo silicone sopra', 'Un buon ricambio d’aria, soprattutto nei bagni ciechi'], 'Sono le voci che fanno durare il bagno. Se un preventivo non le cita, chiedi dove sono finite.'],
      ['Da vasca a doccia', 'Togliere la vasca libera spazio e rende il bagno più comodo. Per una doccia a filo pavimento bisogna però verificare quanto spessore c’è sotto: lo scarico ha bisogno di posto e di pendenza.'],
      ['E i mobili?', 'Noi costruiamo la stanza: impianti, impermeabilizzazione, rivestimenti e pavimento. Per la progettazione e la fornitura degli arredi ci affidiamo al nostro partner di fiducia, [Peverelli Design](team.html#partner), così misure e attacchi sono definiti prima di chiudere i muri.']
    ],
    faq: [['Si può rifare solo il bagno?', 'Sì, lo facciamo anche come intervento singolo, con la stessa cura di una casa intera.'], ['Si possono posare le piastrelle nuove sopra le vecchie?', 'A volte sì, se il fondo è solido e gli impianti sono in buono stato. Ma se i tubi sono vecchi conviene demolire: coprirli rimanda solo il problema.']],
    servizio: ['competenze.html#bagni-e-cucine', 'Bagni e cucine']
  },
  {
    id: 'ristrutturare-casa-epoca-milano', tema: 'Finiture', data: '2026-12-30', foto: 'villa-lucernario', alt: 'Lucernario ovale incorniciato dagli stucchi',
    titolo: 'Ristrutturare una casa d’epoca senza snaturarla', seo: 'Ristrutturare una casa d’epoca a Milano: cosa conservare',
    desc: 'Stucchi, boiserie, parquet e porte originali: che cosa conservare in una casa d’epoca a Milano e come inserire impianti moderni senza rovinarla.',
    sintesi: 'In una casa d’epoca il lavoro migliore è quello che sembra esserci sempre stato. Si parte da ciò che vale la pena salvare, poi si nascondono gli impianti nuovi dove non disturbano.',
    corpo: [
      ['Prima si fa l’inventario', 'Stucchi, cornici, boiserie, porte a doppio battente, parquet, cementine, ringhiere. Prima di demolire qualsiasi cosa si guarda stanza per stanza che cosa c’è, in che stato è e che cosa si può recuperare. Spesso il meglio è nascosto sotto un controsoffitto o una moquette.'],
      ['Stucchi e boiserie', 'Decenni di pittura arrotondano gli spigoli e cancellano i dettagli. Pulire e consolidare riporta nitido il disegno. Dove manca un pezzo si può rifare la stessa sagoma prendendo il calco da un tratto sano.'],
      ['Parquet e pavimenti', 'Un vecchio parquet spesso si può riparare, levigare e trattare di nuovo, se lo spessore lo permette. Se le stanze hanno pavimenti diversi non è un difetto: è la storia della casa, e una soglia ben disegnata basta a tenerli insieme.'],
      ['Impianti moderni, ma discreti', 'È la parte più delicata. Ogni traccia va pensata per non tagliare una cornice o una decorazione. Si sfruttano controsoffitti già presenti, corridoi, ripostigli e battiscopa. La climatizzazione va prevista subito: aggiungerla alla fine è il modo più sicuro per rovinare un soffitto.'],
      ['Attenzione ai vincoli', 'Alcuni edifici sono tutelati e per i lavori serve anche il parere della Soprintendenza, a volte pure all’interno. Verificarlo è una delle prime cose da fare, insieme alla scelta tra [CILA e SCIA](news-cila-scia-milano-ristrutturazione.html).', 'Un esempio di questo modo di lavorare è la [Villa del Lucernario](progetto-villa-del-lucernario.html).']
    ],
    faq: [['Restaurare costa più che rifare?', 'Dipende dallo stato dei materiali. Recuperare richiede più mano d’opera, ma conserva qualcosa che nuovo non si trova più. Per questo si valuta elemento per elemento.'], ['Si può aprire la pianta di una casa d’epoca?', 'Sì, ma molti muri possono essere portanti. Prima di decidere serve la verifica di un tecnico.']],
    servizio: ['competenze.html#finiture-di-pregio', 'Finiture di pregio']
  },
  {
    id: 'parquet-spina-di-pesce', tema: 'Finiture', data: '2026-12-30', foto: 'scala-salone', alt: 'Salone con boiserie chiare, porte a filo e parquet a spina di pesce',
    titolo: 'Parquet a spina di pesce: guida alla scelta', seo: 'Parquet a spina di pesce: tipi, posa e consigli pratici',
    desc: 'Spina italiana o ungherese, legno massello o prefinito, verso di posa e riscaldamento a pavimento: come scegliere il parquet a spina di pesce.',
    sintesi: 'La spina di pesce sta bene in una casa d’epoca come in una moderna. Per un buon risultato contano tre scelte: il tipo di spina, il verso di posa e un fondo asciutto e piano.',
    corpo: [
      ['Spina italiana o ungherese', 'Nella spina italiana i listelli sono rettangolari e si incontrano ad angolo retto, creando un bordo a zig zag. In quella ungherese le teste sono tagliate in diagonale e si toccano in una punta continua, che disegna una linea dritta lungo la stanza. La prima è più classica e movimentata, la seconda più ordinata e grafica.'],
      ['Il verso di posa', 'Le punte guidano lo sguardo. Di solito si orientano verso la finestra o lungo il lato più lungo della stanza. Se il parquet attraversa più ambienti senza soglie si traccia prima una linea unica per tutta la casa, perché ogni piccolo errore cresce stanza dopo stanza.'],
      ['Massello o prefinito', 'Il massello è legno pieno: si leviga più volte e dura a lungo, ma si muove di più con l’umidità e va finito in cantiere. Il prefinito ha uno strato di legno nobile sopra un supporto stabile: arriva pronto, si posa più in fretta ed è in genere la scelta più adatta sopra un riscaldamento a pavimento.'],
      ['Il fondo decide tutto', ['Il massetto deve essere asciutto: l’umidità si misura, non si stima', 'La superficie deve essere piana, o le punte non si allineano', 'Porte e battiscopa vanno progettati con lo spessore del legno', 'Serve più materiale di scarto rispetto a una posa dritta'], 'Il parquet si posa quasi alla fine, quando in casa non si bagna più nulla. L’ordine completo è in [le fasi di una ristrutturazione](news-fasi-ristrutturazione-casa.html).'],
      ['Con che cosa abbinarlo', 'Il disegno a terra è già ricco, quindi funziona con pareti calme: boiserie chiare, porte a filo, pochi materiali. È la scelta fatta nella [Casa della Scala](progetto-casa-della-scala.html).']
    ],
    faq: [['La spina di pesce va bene in una stanza piccola?', 'Sì, scegliendo listelli di misura proporzionata. Listelli troppo grandi in una stanza stretta fanno perdere il disegno.'], ['Come si pulisce?', 'Con un panno ben strizzato e un prodotto adatto alla finitura, a olio o a vernice. Acqua stagnante e vapore vanno evitati.']],
    servizio: ['competenze.html#finiture-di-pregio', 'Finiture di pregio']
  },
  {
    id: 'scale-interne-marmo-vetro', tema: 'Finiture', data: '2026-12-30', foto: 'scala-luci', alt: 'Gradini in marmo illuminati da segnapasso incassati',
    titolo: 'Scale interne: marmo, vetro e luce', seo: 'Scale interne di design: marmo, vetro, ferro e luce',
    desc: 'Come progettare una scala interna: struttura, gradini in marmo o legno, balaustra in vetro o ferro, luci segnapasso e pratiche necessarie.',
    sintesi: 'La scala è l’oggetto più grande della casa. Si progetta presto, perché coinvolge struttura, impianti e finiture insieme, e si vede da quasi ogni stanza.',
    corpo: [
      ['Si parte dalla struttura', 'Cemento, acciaio o legno: la struttura decide che cosa si potrà fare dopo. I gradini a sbalzo, che sembrano uscire dal muro, hanno bisogno di una parete o di una struttura in grado di reggerli, e quindi del calcolo di un tecnico. Se si apre un solaio per collegare due piani serve anche una pratica edilizia: ne parliamo in [CILA o SCIA](news-cila-scia-milano-ristrutturazione.html).'],
      ['I gradini', 'Il marmo dà continuità e riflette la luce; per camminarci sicuri conviene una finitura non lucida o un bordo antiscivolo. Il legno è più caldo sotto i piedi e più silenzioso. Rivestire gradino, alzata e fianco con lo stesso materiale fa sembrare la scala scolpita in un unico blocco.'],
      ['La balaustra', 'Il vetro lascia passare la luce e quasi scompare; fumé diventa un segno più deciso. Deve essere vetro stratificato di sicurezza. Il ferro battuto, nelle case d’epoca, di solito vale la pena restaurarlo. In ogni caso altezza, resistenza e spazi vuoti seguono regole precise, che il progettista deve rispettare.'],
      ['La luce', 'I segnapasso incassati nel muro illuminano il gradino senza abbagliare. Vanno decisi prima degli intonaci, perché ogni punto ha bisogno di un cavo e di una scatola nella posizione giusta. Aggiungerli dopo significa riaprire la parete.'],
      ['Tre scale, tre idee', ['[Casa della Scala](progetto-casa-della-scala.html): marmo scuro e luci gradino per gradino', '[Villa sul Bosco](progetto-villa-sul-bosco.html): gradini a sbalzo e vetro fumé', '[Villa del Lucernario](progetto-villa-del-lucernario.html): ringhiera d’epoca in ferro battuto']]
    ],
    faq: [['Si può rivestire una scala esistente?', 'Spesso sì. Bisogna però considerare lo spessore del nuovo materiale, perché le altezze dei gradini devono restare uguali tra loro, dal primo all’ultimo.'], ['Quanto spazio serve per una scala interna?', 'Dipende dall’altezza da superare e dalla forma. Una scala comoda ha gradini non troppo alti e abbastanza profondi: ridurre lo spazio significa quasi sempre renderla più ripida.']],
    servizio: ['competenze.html#strutture-e-tetti', 'Strutture e tetti']
  },
  {
    id: 'controlli-qualita-cantiere', tema: 'Cantiere', data: '2026-12-30', foto: 'cantiere-travi', alt: 'Operai al lavoro sul montaggio delle travi in acciaio',
    titolo: 'I controlli da fare prima di chiudere i muri', seo: 'Controlli in cantiere: cosa verificare in ristrutturazione',
    desc: 'I controlli di qualità in una ristrutturazione: strutture, impianti, massetti e impermeabilizzazioni. Che cosa verificare prima che i muri si chiudano.',
    sintesi: 'Gli errori più costosi sono quelli che restano dietro una parete. La regola è controllare ogni lavorazione prima di passare alla successiva, quando correggere è ancora semplice.',
    corpo: [
      ['Perché il momento conta', 'Un tubo che perde, trovato con il muro aperto, si sistema in poco tempo. Lo stesso tubo trovato dopo la posa del marmo vuol dire demolire, asciugare e rifare. Per questo il controllo non è un esame finale ma un passaggio che si ripete a ogni fase.'],
      ['Strutture', 'Travi, solai e nuove aperture si eseguono secondo il progetto strutturale, e il direttore dei lavori li verifica. Le parti in acciaio e in legno si controllano prima che un controsoffitto o un intonaco le coprano.'],
      ['Impianti', ['Prova di tenuta di tubi e scarichi, in pressione', 'Posizione di prese, interruttori e punti luce confrontata con il progetto e con gli arredi', 'Foto di ogni parete con un metro in vista, prima di chiudere', 'Dichiarazioni di conformità, da ricevere a fine lavori'], 'Le foto sono il consiglio più semplice e più utile. Fra dieci anni ti diranno dove puoi mettere un tassello senza bucare un tubo.'],
      ['Fondi e superfici', 'Prima di posare si verifica che il massetto sia asciutto e piano, che le pareti siano in squadra dove serve e che l’impermeabilizzazione di docce e terrazzi sia continua. Un pavimento bello su un fondo sbagliato non resta bello a lungo.'],
      ['Alla consegna', 'Si gira la casa insieme, stanza per stanza: porte, rubinetti, scarichi, luci, fughe, angoli. Quello che non va si scrive in un elenco con una data. Poi si consegnano chiavi e documenti: certificati, schede dei materiali, istruzioni di manutenzione.']
    ],
    faq: [['Posso visitare il cantiere durante i lavori?', 'Sì, su appuntamento e in sicurezza. I momenti più utili sono la fine degli impianti, prima degli intonaci, e l’inizio della posa dei rivestimenti.'], ['Chi controlla il cantiere?', 'L’impresa controlla le proprie lavorazioni. Quando è previsto, il direttore dei lavori verifica per conto del cliente che tutto corrisponda al progetto.']],
    servizio: ['competenze.html#strutture-e-tetti', 'Strutture e tetti']
  }
]

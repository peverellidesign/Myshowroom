# Gli algoritmi di morethere

Scheda tecnica di tutti gli algoritmi dell'app: per spiegarli a un altro assistente o a uno sviluppatore e migliorarli.

**Regole comuni**
- Nessuna AI: sono tutte regole scritte da noi, cioè liste di parole, espressioni regolari e punteggi pesati.
- **Testo normalizzato:** prima di ogni confronto il testo passa in minuscolo, senza accenti (NFD, segni diacritici rimossi), e spesso con la punteggiatura ridotta a spazi. È la funzione `fold()`.
- **Dove girano:** quasi tutti nel telefono (file in `src/lib/`), solo sui dati dell'utente. Quelli che usano internet girano sul server (`preview.mjs`), che riceve solo l'argomento o la città, mai i contenuti dell'utente.
- **Test:** ogni algoritmo puro ha test automatici in `tests/*.test.mjs` e gli scenari con ID (T01…X04) in `tests/scenarios/`. Comando: `npm run test:unit`.
- **Testo condiviso** (`src/lib/text.js`): `analyse()` toglie link e citazioni, tiene l'originale, produce la forma normalizzata (apostrofi e spazi multipli ridotti a uno spazio) e una versione senza prezzi, percentuali, misure e versioni. Lo stesso messaggio viene analizzato una volta sola (cache limitata).
- **Date e fusi** (`src/lib/civil.js`): ora civile in un fuso esplicito (`civilOf`, `instantOf`), corretta anche al cambio dell'ora. L'orologio e il fuso si passano come parametri (`now`, `tz`).
- **Privacy:** dal telefono escono solo un argomento pubblico idoneo o una città. Mai chat, note, nomi di amici, esempi salvati, posizione precisa o profili di gusto.

---

## 1. «Da fare» nelle chat — `src/lib/todo.js` (+ `todos()` in `src/App.jsx`)

**Risposte, reazioni, inoltri.** Rispondere con «Rispondi» proprio a una domanda la chiude, anche se le parole non si somigliano; la lasciano aperta un rinvio («dopo ti dico»), un'altra domanda, o le sole parole quando era stato chiesto di mandare qualcosa. Una reazione tua alla domanda vale come risposta. Un messaggio inoltrato sono parole di altri: non crea mai domande, promesse o appuntamenti.

**Scopo:** dalle conversazioni, l'elenco delle cose che l'utente deve fare.

**Come funziona ora:** la chat viene letta come una sequenza di *impegni*, ognuno con stato, regola che l'ha deciso e ID stabile (`analyzeChat(timeline, me, { now, tz })` → `{ questions, promises, plans, all }`).
- **Stati:** `open`, `resolved`, `fulfilled`, `declined`, `cancelled`, `expired`. Ogni impegno ha `rule` (es. `answer-yesno`, `promise-send`, `withdrawn`), così un test vede *perché*.
- **Messaggi:** prima `normalise()` toglie i doppioni (stesso ID → tiene l'ultima modifica) e ordina per orario, poi per ID. Messaggi fuori ordine, ripetuti dalla sincronizzazione o modificati danno lo stesso risultato.

**Domande** (`readQuestions`):
- una per frase (`clauses()`), così «Mi mandi il PDF? E a che ora arrivi?» sono due domande;
- tipi: richiesta, orario, quantità, luogo, sì/no, altro;
- il `?` dentro un link non conta; «??» da solo non è una seconda domanda;
- si chiude solo con una risposta **adatta** (punteggio 2 forte, 1 debole): «Alle 19» chiude l'orario ma non il PDF; «Buon Natale!» non chiude niente; un pari tra due domande non chiude nessuna delle due;
- una richiesta accettata («Sì, te lo mando dopo») diventa una promessa con l'oggetto della richiesta.

**Promesse** (`readPromise`): invio, «ti faccio sapere», chiamata, azione.
- Non sono promesse: negazioni («Non ti mando niente»), passato («Ti ho già mandato tutto»), condizionali («Se riesco forse…»), offerte con «?» («Ti giro il link?»), frasi citate («Luca ha scritto “ti mando il file”»).
- Gli **oggetti** contano uno per uno: «il contratto e il listino» → contratto.pdf chiude il contratto e resta «manca: listino». Con un solo oggetto aperto basta la categoria giusta (una foto chiude «le foto», un PDF no).
- Il «ricevuto» dell'amico chiude; «grazie in anticipo» no. Il vecchio comportamento (un «grazie» chiudeva) resta disponibile con l'opzione `legacyThanks: true`.
- Durata: 14 giorni (una promessa resta una promessa anche dopo un fine settimana).

**Appuntamenti:**
- proposta → accettazione (sì / forse) → modifica («Facciamo alle 21 invece» cambia solo l'ora) → annullamento;
- si sa **chi** ha accettato (`accepted`, `tentative`, `declined`);
- «Salta il tennis» annulla solo il piano con quell'attività: se nessun piano ha quell'attività, non annulla niente;
- «Non annulliamo la cena» non è un annullamento;
- numeri che non sono orari (20,30 €, versione 12.1, +12%) non creano appuntamenti.

**Quando** (`parseWhen(testo, momento del messaggio, fuso)`):
- «domani» si calcola dal momento del messaggio; l'etichetta («Oggi alle 20:00») dal momento in cui guardi;
- date impossibili (31/02) → nessuna data, mai «oggi a quell'ora»;
- «07:00» e «di mattina» restano mattina; «alle 8» con cena diventa 20;
- un'ora senza giorno è la prossima volta che arriva;
- 29 marzo alle 9 è giusto anche il giorno del cambio dell'ora.

**Scadenze** (`KEEP` in `src/lib/todo.js`; tra parentesi il valore di prima):

| Finestra | Valore |
|---|---|
| Appuntamento «presto» (priorità 4,2) | entro 36 ore (≤) |
| Dopo un appuntamento con ora | 3 ore |
| Appuntamento con data senza ora | fine della giornata |
| Ricerca dei piani | 400 giorni: un appuntamento con una data resta fino al suo giorno (30) |
| Piano senza data | 10 giorni (4) |
| Promessa | 14 giorni (3) |
| Righe senza `keep` | 30 giorni (10) |
| Viaggi di amici | 14 giorni |

Quando non c’è niente in sospeso il riquadro «Da fare» **resta**, dice a cosa serve e mostra le prossime date (il tuo viaggio, i compleanni entro 21 giorni). Prima spariva, e sembrava tolto.

**Righe** (`todoRows`) e priorità (invariate): consiglio 5, domanda 4 (+0,5 se non letta), appuntamento presto 4,2, promessa 3,6, appuntamento 3,5, scoperte 3,2, messaggio nuovo 3, viaggio 2.
- Chiavi per impegno: spuntare una domanda non nasconde l'altra. Le spunte salvate con le vecchie chiavi (`q`/`n`/`d`/`pr` + id) restano valide.
- `groupTodos`: una riga per persona, le altre in «+N» contate **dopo** la deduplica; parità risolte per chiave.
- Le spunte sono **per account** (`mt.todoDone:<id>`): la prima volta il vecchio valore condiviso passa al primo account che apre l'app.
- **Memo per chat** (`makeChatMemo`): una chat viene riletta solo se cambia (un'impronta di ogni messaggio, anche se modificato) o passa il minuto. Il risultato è sempre uguale al ricalcolo completo (test X02).

**Limiti noti:** riconosce solo l'italiano; ironia e negazioni molto lontane dal verbo non vengono capite; «Forse» a una domanda sì/no lascia la domanda aperta (vedi H27 nel registro).

---

## 2. I disegni della scoperta — `src/lib/insight.js`, `src/Insight.jsx`

**Scopo:** dire qualcosa di utile **su quella scoperta**, e farlo vedere invece di scriverlo. Un solo linguaggio, il punto: un minuto, un giorno, l'1%. Senza AI. Nessuna somiglianza con le altre scoperte: ogni pannello è una misura, e senza un dato certo il pannello non c'è.

| Pannello | Cosa mostra | Da dove viene |
|---|---|---|
| Prezzo giù, su o fermo | 100 punti: il prezzo di oggi rispetto a quello salvato | `Prezzo:` nei punti e il prezzo dichiarato dalla pagina; stessa valuta, mai se è meno di un quarto o più del quadruplo |
| Hai un attimo? / Prenditi il tempo (oltre 15 minuti) | un quadrante di 60 raggi, uno al minuto; oltre l'ora ogni giro è un'ora | parole dell'articolo (200 al minuto), durata del video, tempo della ricetta, dichiarati dalla pagina |
| Tutto è iniziato (per un ricordo: È successo, Sembra ieri) | un calendario, una riga a settimana o una all'anno: il giorno in cui è uscita, quello in cui l'hai salvata, le novità, oggi. Toccando un giorno dice cos'è | la data della pagina; per TikTok, Instagram e X si ricava dal link, sul telefono; per le foto, la data del ricordo |
| Da qui a lì | sotto i 750 km una bussola con te al centro, oltre il globo con il percorso a puntini | il posto preciso se lo hai indicato, altrimenti la città; da dove hai detto di essere, oppure dalla posizione letta solo quando tocchi «Quanto dista da te?» |
| Segnati questo / Conto alla rovescia | la cifra che l'articolo dà: una parte («37% degli italiani»), una crescita o un calo, un voto, i giorni che mancano, gli anni («dal 1962») | i punti di «In breve», solo con una lettura certa |
| Rubale i colori | la foto ridisegnata con 560 punti nei suoi colori; fino a 5 tinte con nome e codice da copiare | i pixel della foto, sul telefono (`colors.js`); solo per le tue foto, le cose da comprare, design, moda e arte |
| Chi la sa lunga | quante scoperte ha ogni amico in quella città | solo un conteggio sulla stessa città |
| Di cosa parla davvero | i nomi e le cose che la pagina cita di più, un punto per ogni volta; toccandone uno, la frase che lo presenta | le parole dell'articolo, solo se è aperto a tutti e lungo almeno 1.500 caratteri (`topics.mjs`) |
| La luce lì | il sole di oggi in quel posto, dall'alba al tramonto, con l'ora dorata in blu; dopo il tramonto, domani | solo astronomia, sul telefono (`src/lib/sun.js`); l'ora è quella del posto |
| Fuori dal solito | tutte le tue scoperte e questa in disparte: la prima di quella città, o di quella fonte | un conteggio sulle tue scoperte, da 20 in su |

**Cosa dichiara una pagina** (`facts.mjs`, `GET /api/facts?url=`): si legge solo ciò che il sito scrive per i motori di ricerca (JSON-LD, meta) e, se l'articolo è aperto a tutti, il numero di parole. Articoli a pagamento: niente lunghezza. Più prodotti nella pagina: niente prezzo. Solo per chi ha l'accesso, 60 richieste ogni 10 minuti; rispetta `robots.txt`, una pagina al secondo per sito, risultato tenuto un giorno (6 ore se il sito rifiuta, senza ritentare). Le pagine dei social non si aprono mai. Il telefono ricorda la risposta: un giorno se c'è un prezzo, 90 giorni negli altri casi. I disegni aspettano la risposta al massimo 2,5 secondi.

**Di cosa parla davvero.** Un nome è ciò che tiene la maiuscola in mezzo alla frase («Chiara Baglione»; «Baglione» da solo conta come lei); una cosa è una parola che torna almeno 3 volte e quasi sempre dopo un articolo. Parole vuote («anni», «volta», «persone»), mesi, verbi e il nome del giornale non contano. La frase scelta è quella che presenta («la torre Velasca, un grattacielo di…», «è stato un architetto»), altrimenti la prima; mai la stessa due volte, al massimo 125 caratteri. Con meno di tre nomi il disegno non c'è. Perché i nomi e non i temi: «villa» farebbe di Gio Ponti un viaggio, e un tema uguale per cento articoli non dice niente di questo.

**La luce lì.** Alba e tramonto con il bordo del sole a −0,833°, luce dorata da 6° in giù; errore entro 3 minuti (confronto con orari pubblicati per Lisbona, New York, Tokyo, Sydney e Honolulu). Dove il sole non sorge o non tramonta il disegno non c'è. Solo per i posti dove si va a guardare: panorami, spiagge, piazze; a tavola solo se c'è una terrazza o simili; mai per una notizia su una città. Il fuso si legge da una tabella libera (CC0) sul telefono.

**Fuori dal solito.** La fonte conta solo per chi torna spesso alle stesse: se quasi ogni sito compare una volta sola, essere la prima non dice nulla.

**Cosa non si disegna:** sconti, tassi, interessi, IVA, voti detti a parole, fasce di prezzo, orari, periodi («dal 3 al 20 marzo»), importi senza confronto, numeri scritti da te nelle note. «Il 15% dei clienti perde il bagaglio» è una parte, non un calo.

Prove: `tests/facts.test.mjs`, `tests/insight.test.mjs`, `tests/topics.test.mjs`, `tests/sun.test.mjs`.

---

### La memoria: «Ti dice qualcosa?», «Ancora accese» e «Te la ricordi?» (`src/lib/memory.js`, `src/Drawing.jsx`, `src/Memory.jsx`)

Il primo disegno di ogni scoperta aiuta a ricordarla, il secondo dice di chi e di cosa parla; seguono al massimo tre misure utili (cinque in tutto, perché la mente ne tiene insieme da 3 a 5: [Cowan 2001](https://pubmed.ncbi.nlm.nih.gov/11515286/)). Tutto si calcola sul telefono.

**Ti dice qualcosa?** La foto al centro, intorno gli indizi che hai: immagine, dove, quando, chi, parole tue, cosa ne pensi. Un indizio pieno c'è davvero; uno vuoto dice cosa aggiungere, e con un tocco lo aggiungi. «Dove» si chiede solo per i luoghi. Toccando un indizio si accendono tutti gli altri: nella memoria basta un pezzo per richiamare l'insieme ([Horner e altri 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4506995)). Perché questi sei: le immagini ([Standing 1973](https://pmc.ncbi.nlm.nih.gov/articles/PMC3398125/)), le parole prodotte da te ([Bertsch e altri 2007](https://pubmed.ncbi.nlm.nih.gov/17645161/), 86 studi), l'emozione ([McGaugh 2004](https://pubmed.ncbi.nlm.nih.gov/15217324/)), il contesto di tempo e persone ([Howard e Kahana 2002](https://people.bu.edu/marc777/docs/HowardKahana02-JMP.pdf)).

**Quanto è ancora accesa** (stima, solo nella Dashboard: sulla singola scoperta «Ci rivediamo?» è stato tolto, perché la curva era la stessa per tutto ciò che salvi lo stesso giorno e il promemoria c'è già). La curva dell'oblio ([Ebbinghaus, replicato da Murre e Dros 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4492928)) con il modello aperto FSRS e i suoi parametri pubblicati: dopo `t` giorni resta `(1 + 19/81 · t/S)^-0,5`, con `S = 3,17` giorni al primo incontro. Ogni ritorno allunga `S`, tanto di più quanto la scoperta era vicina a sbiadire.

| Evento | Effetto su `S` |
|---|---|
| Apri la scheda (almeno 4 secondi, una volta al giorno) | valore atteso tra ricordata e dimenticata: una sola occhiata vale meno di un ricordo |
| «La ricordavo» | si allunga |
| «Mi era sfuggita» | riparte da poco |

**Ancora accese** (Dashboard, da 6 scoperte in su). Tutte le scoperte in un fiore: al centro quelle ancora vive (almeno 70%), verso il bordo quelle che sbiadiscono.

**Te la ricordi?** Quattro scoperte vicine a sbiadire, al massimo due per raccolta, mai salvate da meno di due giorni. Il titolo è coperto, la foto è fatta di pochi punti; ogni indizio la rende più chiara. Cercare nella memoria fissa più che rileggere ([Rowland 2014](https://pubmed.ncbi.nlm.nih.gov/25150680/)).

**I titoli.** Da app, non da manuale: due o tre parole che si leggono insieme al numero sotto («Tutto è iniziato / 11 giorni fa», «Da qui a lì / 612 km»). Devono stare bene anche sotto una notizia triste: niente battute sul contenuto. Niente parole come «mente», «curva», «indice».

**Limiti.** È una stima valida in media, non una misura di chi la guarda: lo schermo scrive sempre «stima» e l'app non promette effetti sulla salute o sulla memoria. I parametri vengono da schede di studio, non da scoperte salvate. Non si usa lo studio dei sommozzatori ([Godden e Baddeley 1975](https://pmc.ncbi.nlm.nih.gov/articles/PMC8568063)), che non è stato replicato. I giorni in cui apri le scoperte stanno solo sul telefono (`mt.memory`, per account; 24 giorni per scoperta, 1.500 scoperte): cambiando telefono si riparte dal giorno in cui hai salvato.

## 2 bis. «Perché ti interessa» (non più mostrato) — `src/lib/why.js`, `src/lib/judge.js`, `src/lib/interests.js`

> Dal 2 gennaio 2027 l'app non scrive e non mostra più questa frase: al suo posto ci sono i disegni qui sopra. La riga nelle note vecchie viene nascosta, e tolta quando modifichi la nota o rifai «In breve». L'app non chiede più a Wikipedia il campo di un argomento (`/api/context`). Restano in uso `relatedItems` (Collegati) e i temi.

**Scopo:** sotto ogni scoperta, una spiegazione concreta del suo valore per l'utente.

### a) Segnali personali (`buildWhy`, `explainWhy`)

**Estrazione dei termini:**
- **nomi propri** (`namesIn`): parole con l'iniziale maiuscola; un titolo tutto in maiuscolo viene ignorato perché è «urlato»;
- **parole lunghe** (`termsIn`): almeno 6 lettere, con singolare e plurale uniti e una lista di parole vuote (STOP) esclusa.

**Segnali e punteggi:**

| Segnale | Punti |
|---|---|
| L'avevi già salvato (duplicato) | 15 |
| Utile per una tua richiesta di consiglio aperta | 12 |
| Si collega a scoperte precedenti con gli stessi termini (3 o più = «aggiorna quello che sai su X») | 6 + numero di scoperte collegate |
| Potresti aggiungerlo a uno spazio condiviso | 7 |
| Un amico ti aveva mandato qualcosa di simile | 6 |

Le due frasi con il punteggio più alto vengono mostrate. Le frasi generiche («ti piace la tecnologia», «da guardare») sono vietate: un filtro le scarta (`concreteWhy`).

**Regole aggiunte:**
- **Copie:** lo stesso link (senza parametri di tracciamento, «www.», frammento e «/» finale) o lo stesso titolo è una copia: non crea collegamenti né falsa convergenza.
- **Un solo nome in comune non basta** se le due scoperte sono di mondi diversi («Roma vince il derby» e «Roma, guida ai musei»). Serve un tema in comune, due termini, o un nome completo («Gae Aulenti»).
- **Richieste di consiglio:** se la richiesta ha un luogo, servono luogo *e* soggetto («Sushi a Lugano»: una pizzeria a Lugano non è la risposta).
- **Variante rarità (IDF):** opzione `me.rarity`, spenta. Confrontata con la versione senza: nessuna differenza sugli scenari, quindi resta spenta.

### b) Giudizio sui fatti (`judge`)
- **Segnali positivi** (UP): record, attese superate, conti in crescita, IPO, accordi, premi, serie positive, lanci.
- **Segnali negativi** (DOWN): perdite, dimissioni, indagini, attese mancate…
- **Negazioni:** «non ha superato le attese» non è positivo; «Apple non è in crisi» non è negativo.
- **Perdite che calano** («le perdite si dimezzano») sono un miglioramento, detto così: «i conti migliorano, anche se non vuol dire che sia già in attivo».
- Contano solo le frasi che parlano del soggetto della scoperta: in «IPO record di Anthropic mentre Nvidia scende», il record vale per Anthropic e non per Nvidia.
- **Contesto:** la prima frase della voce di Wikipedia sull'argomento (`/api/context` sul server, salvata per 24 h).
- **Luoghi, eventi, prodotti e ricette:** il giudizio viene dai loro dati (indirizzo, prezzi, date).

### c) Temi (`interests.js`)
- I temi sono 9 (Economia, Tecnologia, Sport, Design, Viaggi, Cibo, Arte e cultura, Moda, Attualità), più Foto e Note per le tue foto e note. Ognuno ha le sue radici di parola.
- Una scoperta appartiene al tema con più corrispondenze tra titolo, punti chiave e campo Wikipedia.
- **I tuoi interessi** sono i temi che salvi di più, più quelli scritti nel profilo. Il motivo «ti interessa perché…» compare solo quando tema e interesse coincidono.
- **La fonte** (Instagram, TikTok, foto tua…) serve per i filtri.

### d) Collegati (`relatedItems`)
Sono le altre tue scoperte **sullo stesso soggetto**, e solo quelle. Serve una di queste condizioni:
- la stessa persona o lo stesso marchio in tutti e due i titoli, con nome e cognome, oppure con un tema in comune, oppure con almeno due nomi in comune;
- la stessa storia: almeno 3 parole proprie uguali e almeno metà del titolo in comune.

Non bastano mai da soli: una città, una regione, un Paese, un mese, una festa, parole comuni («mostra», «ristorante»), la stessa raccolta. Su 420 titoli veri di oggi i collegamenti passano da 161 (in gran parte sbagliati) a 28. Nessuna copia dello stesso link.

---

### Falla girare: la scoperta fuori da morethere (`src/PassOn.jsx`, `src/lib/press.js`, `src/lib/pdf.js`)

L'icona in alto a destra di ogni scoperta apre un solo pannello, tre forme, un pulsante.

| Forma | Cosa esce | Cosa puoi farci |
|---|---|---|
| Immagine | 1080 × 1350 con il logo, il titolo, la fonte, fino a 3 punti di «In breve» e il codice da inquadrare | AirDrop, WhatsApp e le altre app; «Copia» per incollarla in una presentazione o in una mail |
| Foglio | un A4 a 240 punti per pollice: punti, disegno dei nomi, spazio per gli appunti, link | PDF da mandare, «Stampa» |
| Link | l'indirizzo della pagina, da solo: con AirDrop si apre subito | «Copia la citazione»: titolo, fonte, data, link e giorno di consultazione |

**Rassegna in PDF** (menu di una raccolta): copertina con indice e numeri di pagina, poi le scoperte, fino a 120. Usa solo ciò che il telefono sa già: nessuna pagina viene aperta.

Regole fisse: fonte e link ci sono sempre; le tue note solo se accendi «Con la mia nota»; una foto entra solo se è tua, mai quella presa da un sito; tutto si disegna sul telefono e non passa da noi. Il PDF ha le parole sotto l'immagine, per cercare e copiare, e i link che si aprono. Le pagine si chiudono una alla volta, perché un telefono non regge molte tele grandi insieme. Nell'app per iPhone «Stampa» apre il pannello di sistema (AirPrint) con un piccolo componente nostro in `AppDelegate.swift`; aggiunta alla schermata Home, passa dal foglio di condivisione, che ha la voce «Stampa».

Prove: `tests/press.test.mjs`, `tests/collector.test.mjs`.

---

## 3. «In breve»: parola evidenziata — `src/lib/keyword.js`

**Scopo:** in ogni punto elenco, la parola chiave in grassetto con l'evidenziatore giallo.

**API:** `keywordSpan(testo)` → `{ start, end, text, rule }` sulla stringa **originale** (`testo.slice(start, end) === text`), oppure `null`. `keywordOf` resta per compatibilità: `[prima, parola, dopo]`.

**Ordine di scelta (regola):**
1. `figure`: un numero intero con il suo segno e la sua unità (`+12,5%`, `1.250,50 €`, «March 3, 2025», anni);
2. `name`: un nome proprio all'interno della frase («Patricia Urquiola»);
3. `label`: il valore di «Etichetta: valore», anche con lettere accentate scomposte;
4. `word`: la parola significativa più lunga.

**Non si evidenziano:** i link (mascherati con spazi, così le posizioni restano giuste), gli hashtag e i contatori dei social («176 likes, 12 comments» → nessuna evidenziazione).

---

## 4. «Per te»: il carosello della home — `src/lib/foryou.js` + `handleForYou` in `preview.mjs`

**Scopo:** suggerimenti nuovi ogni giorno, presi da internet, sui temi che l'utente salva.

**Argomenti dell'utente** (`topicsOf`, sul telefono):
- **anche dagli amici:** le scoperte che gli amici ti hanno mandato e quelle che condividono con te (fino a 15 amici, una volta al giorno) contano come le tue, ma solo con titolo e link pubblici, mai le loro note;
- **solo materiale pubblico:** il titolo e le righe «In breve» di un link salvato. Mai le note scritte dall'utente, mai scoperte senza link;
- i **nomi degli amici** (`exclude`) non diventano mai argomenti;
- **soggetti** (`subjectsOf`): nomi propri (anche di più parole) e hashtag. Nessuna unione per prima parola generica: «New York» e «New Balance» restano distinti, «New» da solo non è un argomento. «Musei di New York» → «New York»;
- **copie:** lo stesso link o titolo conta una volta; sei ripetizioni in un post contano una;
- **peso:** 1 / (1 + età in giorni / 30);
- **soglia:** almeno 2 scoperte distinte;
- «Rolex» e «Rolex Daytona» non si ripetono (confronto per parole intere);
- **risultato:** i 4 argomenti più forti;
- **notizie sulle tue scoperte** (`storyTopics`): le storie degli articoli di giornale salvati negli ultimi 14 giorni (la più recente prima, vedi `storyOf`), fino a 2 in più. In tutto al massimo 6 argomenti.

**Sul server** (riceve solo argomenti e città): le notizie del giorno per argomento, le 3 più recenti (cache per giorno di calendario, 1 ora), posti tipici entro 4 km (cache 24 h, punteggio invariato). **Composizione** (`composeCards`): prima un posto, poi tutte le notizie dalla più recente, un posto ogni tre, massimo 14, nessun riempitivo. I doppioni con parametri di tracciamento si contano una volta (`canonicalUrl`).

**Sul telefono** (`visibleCards`):
- **solo notizie di oggi** (giorno di calendario del telefono, `localDay`): a mezzanotte il carosello riparte da zero, anche dalla cache; le notizie sono in ordine dalla più recente, i posti restano al loro posto;
- niente Wikipedia, niente schede già salvate o scartate (scartate = per account, valgono anche offline);
- cache di 1 ora per account e per giorno; ogni ora e al cambio di giorno l'app chiede le ultime;
- solo l'ultima richiesta può aggiornare il carosello (`latestOnly`): se passi da Como a Lugano e la risposta di Como arriva dopo, resta Lugano.

---

### Pagine bloccate («Accesso limitato») — `isBlockText`, `titleFromUrl` in `src/lib/text.js`, `publicCoverage` in `preview.mjs`, `publicDigest` in `digest.mjs`

- Quando un sito risponde con un muro anti-bot («Accesso limitato… programmi automatici», «Just a moment», «Access denied», captcha), il suo testo **non è mai** contenuto.
- **Titolo:** quello pubblico dell'indice delle notizie (stesso sito, parole del link, almeno 60% in comune); se manca, un titolo leggibile dal link stesso.
- **«In breve» solo con dati pubblici:** come altre testate hanno titolato la stessa notizia (se aggiungono qualcosa al titolo), poi «Pubblicato da … il … (sezione)». Senza dati pubblici, nessun riassunto inventato.
- **Scoperte già salvate:** all'apertura il titolo e «In breve» si sistemano da soli (una volta per scoperta); quello che hai scritto resta.
- **Test:** B01–B05 e il test end-to-end «Accesso limitato».

### «Aggiornamenti» nella scheda di una scoperta — `news.mjs` + `handleUpdates` in `preview.mjs`

Un aggiornamento è una notizia uscita **dopo** l'articolo salvato, sulla **stessa storia**, con un link che **si apre**.

- **Fonte:** la *Article List* del [GDELT Project](https://www.gdeltproject.org/) (dati aperti, ogni uso consentito citando la fonte): titolo, prime parole e link diretto del giornale. Il server scarica i file pubblici ogni 5 minuti e tiene in memoria gli articoli italiani degli ultimi 14 giorni (circa 165.000). La ricerca avviene lì: nessun tema esce verso terzi. Prima si usava il feed di Google News: i suoi link passavano da una pagina intermedia e le sue condizioni vietano l'uso dentro un'app.
- **Dal telefono** (`storyWords` in `src/lib/foryou.js`, solo articoli di giornale): le parole pubbliche del titolo e di «In breve», e il giorno di uscita. Mai le note. Se il titolo è stato riscritto a mano si usano le parole del link; il nome completo di una persona che conosci viene tolto.
- **Stessa storia** (`NewsIndex.story`): ogni parola pesa quanto è rara nelle notizie di due settimane («Pioltello» molto, «Milano» poco); quelle del titolo più di quelle del riassunto. Si misura la vicinanza (coseno) tra i due testi. Entra chi:
  - ha in comune un nome completo («Ciro Grillo») e vicinanza ≥ 0,27; oppure
  - ha in comune un nome e vicinanza ≥ 0,37, con almeno due parole nei titoli; oppure
  - senza nomi in comune, vicinanza ≥ 0,60 e almeno tre parole rare. Una cronaca generica resta senza aggiornamenti: meglio niente che un caso simile altrove.
  - La stessa notizia raccontata da un altro giornale (vicinanza ≥ 0,74 o titoli quasi uguali) non è un aggiornamento.
- **Si apre** (`openArticle`): prima di mostrarlo, il server apre il link una volta rispettando `robots.txt`, al massimo una pagina al secondo per sito, e tiene l'esito un giorno. Resta fuori ciò che è in abbonamento (`isAccessibleForFree: false`, `content_tier`), dietro un controllo anti-bot, rimandato alla home o a un'altra pagina, senza data. Il giorno è quello dichiarato dalla pagina.
- **Risultato:** al massimo 3, dalla più recente; la prima è «Ultimo». Cache 30 minuti; il pulsante chiede di nuovo.
- **Limiti:** solo notizie italiane, ultimi 14 giorni. Un sito può comunque chiedere il consenso ai cookie quando si apre.
- **Solo articoli di giornale** (`isNewsArticle`): niente social, video, podcast, musica, negozi, mappe, ricette, Wikipedia.
- **Richiami del sito** (`stripPromo`): «Segui … su Facebook», «iscriviti alla newsletter» non sono contenuto e non entrano nelle parole della storia.
- **Link salvati quando passavano da Google News:** all'apertura della scoperta vengono sostituiti con quello del giornale, se il titolo è nell'elenco.
- **Test:** U01–U18 e il test end-to-end «Aggiornamenti».

**«Per te»** usa la stessa fonte e lo stesso controllo dei link, solo per le notizie di oggi: per gli articoli salvati cerca il seguito della stessa storia; per un tema ricorrente vuole il nome esatto nel titolo e, se il nome è molto comune («Como»), anche una parola di ciò che hai salvato.

---

### Cercare una raccolta — `collectionHits` in `src/lib/library.js`

- La barra di ricerca trova anche le raccolte per nome (parti di parola, accenti e maiuscole ignorati: «giappo» → «Viaggio in Giappone»). La raccolta trovata compare per prima e intera, anche se vuota. Test: A-C1 e il test end-to-end «Aggiornamenti».

---

### «Trova i tuoi amici» — `src/lib/contacts.js` + `match_contacts`, `suggest_people`, `set_phone_key` (migrazione `20261226000000_contact_match.sql`)

- **Quando:** subito dopo il primo accesso, una volta sola, se non hai ancora amici né richieste (non sopra un invito: l'invito viene prima). Sempre raggiungibile da «Aggiungi una persona» › «Trova dalla rubrica».
- **Amici di amici** (`suggest_people`): chi è amico dei tuoi amici e non lo è ancora tuo, con quanti amici in comune (al massimo 12).
- **Dalla rubrica:** app iPhone con il permesso ai contatti (plugin nativo), Android con il selettore dei contatti del browser, iPhone da browser con il file esportato da Contatti (.vcf).
  - Sul telefono: numeri in un solo formato internazionale (+39 per i numeri italiani senza prefisso), email minuscole, senza copie (`normPhone`, `normEmail`, `parseVcf`, `tidyContacts`).
  - **Partono solo impronte SHA-256** (al massimo 3000): il server le confronta con l'impronta dell'email di ogni account e con quella del numero di chi l'ha salvato, poi le dimentica. Restituisce solo nome, nome utente e relazione (come la ricerca per nome). Quale contatto corrisponde a quale impronta resta sul telefono, per mostrare «In rubrica come …» e quanti invitare.
- **Fatti trovare:** il tuo numero, facoltativo, salvato solo come impronta (`private.phone_keys`, non leggibile da nessuno, eliminabile).
- **Invita gli altri:** il link d'invito personale, per i contatti non ancora qui.
- **Test:** C01–C07 (telefono), CT1–CT5 (database: corrispondenza, niente in chiaro, impronta non leggibile, anonimi esclusi, amici di amici), onboarding «Trova i tuoi amici» (nessun dato della rubrica in chiaro nelle richieste, una volta sola).

---

**Città per «A cena a…».** Quella di «Sono qui» o «Sto andando». Se manca e hai già permesso la posizione al telefono (non la chiediamo qui), la città in cui si trova il telefono, una volta al giorno. Esce solo il nome della città; gli amici non vedono niente.

**Più notizie, stessi argomenti (27 dicembre).** `carouselTopics` manda fino a 12 argomenti precisi, invece di 6: le storie degli articoli degli ultimi 60 giorni (fino a 6), i nomi salvati almeno due volte (fino a 6), poi i nomi salvati una volta sola, per i quali la notizia deve avere nel titolo il nome e in più un'altra parola di quella scoperta («Lisbona» + «ristoranti»). Se le notizie precise sono meno di 8, il server riempie con i **temi** toccati da almeno tre scoperte (`themeTopics`, `NewsIndex.theme`): il titolo deve parlare del tema e avere due parole di ciò che hai salvato («ristorante» + «Milano»), oppure una sola se torna in più scoperte e il titolo parla solo di quello. Restano le regole di prima: solo notizie di oggi, link che si aprono, ogni notizia una volta. Con pochi salvataggi, di notte o nei festivi le notizie sono di meno. Il carosello mostra **solo notizie**: non più i ricordi delle proprie scoperte («Te lo ricordi?»), né ricette, oroscopi e offerte; senza notizie non compare.

**Aggiornamento (dicembre).** «Per te» mostra solo notizie, niente posti cercati online. Prima vengono i seguiti delle storie: per ogni articolo salvato negli ultimi 30 giorni si ricava la storia precisa (es. «Ciro Grillo»), fino a 4, dalla più recente. Poi vengono i temi salvati più spesso. Sulla scheda compare «Seguito di «titolo»». Le storie della mappa mostrano solo i posti salvati da te o dai tuoi amici. Se nessuno ha salvato niente in quella città, compare «Ancora nessun posto»: niente posti da internet.

## 5. Posti consigliati nelle storie della mappa — `src/lib/places.js` + `cityCandidates` in `preview.mjs`

**Scopo:** tocchi un amico sulla mappa e vedi posti nella sua città, scelti in base ai gusti tuoi (o suoi).

**Confine telefono/server:**
- **prima:** il telefono mandava città, tipi di posto preferiti e gusti specifici (`/api/suggest?city=…&kinds=…&cues=…`), cioè un profilo di gusto;
- **ora:** esce solo la città (`/api/suggest?city=…`). Il server restituisce a tutti la stessa lista di candidati pubblici (OpenStreetMap), con i gusti pubblici che ogni posto soddisfa (cucina, vegano…). La scelta finale avviene sul telefono. I parametri vecchi, se arrivano, vengono ignorati.
- Una sola richiesta per città, tenuta un'ora: passare dai gusti tuoi a quelli di un amico non fa nuove richieste.

**Candidati** (`composePool`, server):
- per tipo, i migliori 6 per dati pubblici, più i migliori 2 per ogni gusto specifico (massimo 10 per tipo);
- punteggio pubblico (`baseRank`): Wikidata +1,5, Wikipedia +0,5, sito +1, orari +0,3, foto +0,3, catena −3, vicinanza fino a +1,2;
- fuori dal raggio di 6 km, doppioni (stesso nome entro 90 m), dismessi o chiusi: esclusi, anche nei risultati di ripiego (Nominatim).

**Gusti** (`tasteOf`, telefono): come prima (tipi e gusti specifici dalle parole delle scoperte), ma la recenza usa la data reale di salvataggio. Un desiderio conta ×1,3; «Provata» ×1,1 (dice che ci sei andato, non che ti è piaciuto).

**Scelta** (`pickPlaces`, telefono):
- solo i tipi che ami, +2,5 per ogni gusto specifico soddisfatto;
- 9 posti con quote 4-3-2-1 per **resto più grande** (`quotas`) = 3, 3, 2, 1. Prima con `Math.round` la somma era 10;
- le quote che un tipo non riesce a riempire passano agli altri;
- mai due posti a meno di 90 m (90 m esatti sono ammessi), nessun nome ripetuto, ordine a turni tra i tipi;
- non dice mai «aperto ora».

---

**Foto dei posti.** Solo da Wikimedia Commons (licenze libere): il tag `image`/`wikimedia_commons` del posto su OpenStreetMap, oppure la foto (P18) della sua voce Wikidata, chiesta per tutta la città con una sola richiesta. La foto passa dal nostro server, che la tiene un giorno; la fonte è indicata nella pagina Termini, non sulla foto. Se il posto non ha una foto sua, cerchiamo su Commons le foto scattate lì (`/api/placephoto`): vince quella col nome del posto nel titolo, entro 80 m; altrimenti la più vicina, solo entro 25 m. Una richiesta per posto, soltanto per la storia aperta e quella dopo, in cache 7 giorni. Se Commons non ha nulla, cerchiamo su Openverse (foto Creative Commons da Flickr e altri archivi aperti, solo licenze che permettono ogni uso) con «nome del posto + città»: vale solo una foto il cui titolo contiene il nome del posto. Niente foto protette da copyright (Google, siti dei locali): se non c'è nulla di libero, resta il fondo colorato.

## 6. Idee regalo — `src/lib/gifts.js`

**Scopo:** per un compleanno o per Natale, idee regalo adatte a ogni amico.

1. **Sfaccettature** (`facetsOf`): da ogni segnale sull'amico estrae luoghi, cucine, passioni e temi. Le parole deboli («tipico», «torta») contano solo se il resto del testo conferma l'ambito.
2. **Profilo** (`buildProfile`):
   - forza del segnale: richiesta di consiglio 4, desiderio 3,5, reazione 3, condivisione 2, profilo 1,5;
   - moltiplicatore delle reazioni: adoro 1, ci vado 1,1, prova 1, fame 0,9, mah −0,4, no −1,2;
   - decadimento: dimezzamento ogni 150 giorni, tranne un viaggio richiesto da meno di 60 giorni;
   - convergenza: se più segnali diversi indicano la stessa cosa, +35% per ogni segnale in più (fino a 3);
   - pesi normalizzati da 0 a 1.
3. **Catalogo:** concetti di regalo scritti da noi, legati a una o due sfaccettature. Le coppie insolite (la città in cui va + la cucina che ama) valgono di più, ma solo se entrambe sono davvero nel profilo. Anche le tue scoperte possono diventare idee, se toccano due sue sfaccettature.
**Regole aggiunte:**
- **Antipatie dette a parole** («Non mi piace il sushi», «odio», «allergica a»): peso −4 su quelle sfaccettature, che dura a lungo (dimezzamento in 300 giorni). Niente idee di sushi.
- **👎 su un solo posto** riguarda quel posto: alla cucina o al tema arriva solo un quarto del peso negativo. Un «no» a un ristorante giapponese non cancella la passione per la cucina giapponese.
- **Copie:** lo stesso segnale (stesso link o titolo) conta una volta. Dieci copie non danno premio di convergenza.
- **Solo i segnali dell'amico:** quello che hai salvato tu (`mine`) non si attribuisce all'amico.
- **La stessa esperienza una volta sola** (G-E1): l'idea generica e quella in città («una cena in trattoria» / «a Firenze») non escono insieme, resta la più precisa. Una tua scoperta sulla stessa esperienza nello stesso posto entra nell'idea (una scheda, con «Proponi»). Due tue scoperte uguali per esperienza e posto: ne resta una.
- **Nuova passione:** ceramica (con idee come «un laboratorio di ceramica a Lisbona»).

4. **Scelta:** le idee vengono ordinate per punteggio e scelte una alla volta. Un'idea che ripete una sfaccettatura già usata perde peso, così la lista resta varia. Ogni idea porta con sé la prova («ha chiesto consigli su Lisbona»).

---

## 7. Raccolte suggerite — `src/lib/groups.js`

**Scopo:** capire che tipo di cosa è una scoperta, per proporre la raccolta giusta.
- **Gruppi:** Hotel, Case vacanza, Ristoranti, Bar e caffè, Ricette, Musei e mostre, Spiagge, Libri, Film e serie, Musica, Arredamento, Abbigliamento, Allenamento. Ognuno ha le sue parole chiave e i siti che contengono solo quel tipo (booking.com = Hotel).
- **Funzioni:** `groupScores` dà le prove per ogni gruppo; `groupOf` decide il gruppo; `suggestGroup` propone di raccogliere 2 o più scoperte simili non ancora in una raccolta.
- **Il sito è una prova, non un verdetto:** vale +2 e ogni parola +1. Un appartamento intero su booking.com è una casa vacanza. Il sito conta solo se è il dominio del link, mai se compare nel percorso di un altro sito.
- **Astensione:** se i primi due gruppi sono pari (es. «Un libro sul museo»), nessun suggerimento.
- **Copie:** lo stesso link o titolo conta una volta (due copie non fanno un gruppo).

---

## 8. Altri meccanismi — `src/lib/library.js`, `preview.mjs`
- **Ricerca** (`searchItems`, `makeSearchIndex`): ogni scoperta viene normalizzata una volta sola (titolo, note, link decodificato, raccolta, tipo, data, fonte). Mentre scrivi si confrontano solo le parole. Accenti, lettere scomposte e maiuscole non contano; ogni scoperta compare una volta.
- **Ordina** (`orderItems`): il mio ordine, più recenti, meno recenti, A–Z. A parità decide l'ID, così lo stesso elenco esce sempre nello stesso ordine. L'elenco originale non viene mai modificato.
- **Combina raccolte / selezione** (`inPickOrder`): nell'ordine in cui le hai scelte.
- **Notifiche** (`markSeen`, `newCount`): «visto fino a» per account (`mt-notif-seen:<id>`). Il valore va solo avanti: una vecchia risposta del server non riaccende il pallino, una notifica nuova sì. Ogni notifica conta una volta.
- **Dati privati sul telefono per account** (`scopedKey`, `readScoped`): spunte, notifiche viste, reazioni viste, schede scartate e cache di «Per te». Un altro account sullo stesso telefono parte pulito (test X03).
- **Anteprima dei link** (`parsePreview`):
  - entità decodificate, immagine relativa risolta;
  - ogni passaggio, anche dopo un redirect, passa da `guardHop` (schema, credenziali, porta, indirizzo pubblico) **prima** di connettersi;
  - al massimo 3 redirect; pagine mancanti, malformate, troppo grandi o lente non bloccano niente.

---

## Rispetto dei siti altrui

Non facciamo scraping né scansioni automatiche. Ogni richiesta esterna parte da un gesto della persona o da una pagina che il sito pubblica apposta. Usiamo solo servizi pubblici, rispettandone le regole.

| Richiesta | Quando | Regole rispettate |
|---|---|---|
| Anteprima e riassunto di un link | Solo quando la persona salva o apre quel link (una pagina, una volta) | Massimo 3 redirect, 5 s di attesa, 2 MB; cache 1 h; limite per persona |
| Immagine di copertina | Insieme all'anteprima | 8 MB massimo; limite per persona |
| GDELT Article List | Per «Per te» e «Aggiornamenti»: i file pubblici interi, nessun tema inviato | Dati aperti, ogni uso consentito con citazione |
| Siti dei giornali | Una pagina per ogni articolo proposto, per verificare che si apra | `robots.txt` rispettato, 1 pagina al secondo per sito, esito tenuto un giorno |
| OpenStreetMap: Nominatim | Nome di una città, posizione approssimata (~1 km), nome di un posto pubblico con la sua città quando si apre quella città sulla mappa, nome di un paese da trovare (`findTowns`, prima in Italia) | Una fila unica per tutta l'app (`geocoderTurn`): al massimo 1 richiesta ogni 1,1 s, chi guarda adesso passa avanti, oltre 40-60 in attesa si rifiuta; ogni risposta si conserva; niente ricerca mentre si scrive |
| OpenFreeMap | Riquadri della mappa, solo da vicino (zoom 4,6 in su); da lontano il mondo è nel telefono | Istanza pubblica, uso commerciale ammesso; attribuzione visibile sulla mappa; nessuno scaricamento in massa |
| OpenStreetMap: Overpass | Posti di una città, per le storie | Una richiesta per città, cache 24 h |
| Photon (komoot) | Ricerca con @ in chat e in «Dov'è?» | Pensato per la ricerca mentre si scrive: almeno 3 lettere, pausa di 650 ms, cache |
| Openverse | Foto libere di un posto senza foto su Commons | API pubblica, solo licenze commerciali libere; cache 7 giorni |
| Wikipedia, Wikidata, Wikimedia Commons | Contesto di un tema; foto dei posti | API ufficiali, cache 24 h |

Tutte le richieste dicono chi siamo: `morethere/1.0 (+…/support.html)`. Per le anteprime: `Mozilla/5.0 (compatible; morethere-preview/1.0; +…/support.html)`. È la forma standard dei bot dichiarati, non un browser finto. Indirizzi privati, porte strane e credenziali negli URL sono bloccati.

## Verifica e misure

| Cosa | Comando |
|---|---|
| Test puri + scenari con ID | `TZ=Europe/Rome npm run test:unit` |
| Stessi input, prima e dopo, per ID | `npm run bench:compare` (`node bench/compare.mjs todo|places|keyword|why|gifts|groups|foryou`) |
| Qualità sull'insieme congelato | `TZ=Europe/Rome node bench/quality.mjs` |
| Prestazioni 100/1k/10k, 30 esecuzioni | `TZ=Europe/Rome node --expose-gc bench/run.mjs 30` |

| Prima apertura a freddo (un processo per esecuzione) | `TZ=Europe/Rome node bench/cold.mjs 30` |

**Perché è veloce a regime** (ogni ottimizzazione ha un test che ne confronta il risultato con il calcolo pieno, P01–P03 e X02):
- un testo viene analizzato una volta, e le valutazioni che dipendono solo dalle parole (sì, no, forse, promesse, domande, attività) si fanno una volta per testo;
- una chat viene riletta solo se cambia: l'impronta si calcola messaggio per messaggio e si conserva;
- «Per te» rilegge solo le scoperte modificate;
- la ricerca normalizza ogni scoperta una volta;
- lo scarto del fuso si chiede a `Intl` due volte per ora, non per ogni messaggio (nelle ore con un cambio dell'ora si legge direttamente).

- La versione di partenza è copiata in `bench/baseline/` (tag git `algo-baseline`). I risultati prima/dopo sono in `docs/rapporto-algoritmi.md`.
- L'insieme congelato (`tests/fixtures/holdout/`) è stato scritto prima di cambiare le regole e non si usa per sviluppare.
- Lo stato del lavoro è in `docs/registro-algoritmi.md`.

---

## Come chiedere miglioramenti

Per ogni algoritmo conviene dare all'altro assistente:
1. il codice del file (es. `src/lib/todo.js`);
2. i test (es. `tests/todo.test.mjs` e `tests/scenarios/todo.cases.mjs`);
3. esempi reali (senza dati personali) di frasi gestite male e del risultato atteso.

Vincoli da ricordare:
- niente AI esterna;
- funzioni pure e testabili;
- testo in italiano;
- nessun dato personale inviato a servizi esterni (solo argomento o città).

## «Per te», dicembre 2026: più notizie, scelte meglio

Tre livelli, in quest'ordine (campo `rank`); dentro ogni livello la più recente prima:

1. **Seguiti** delle storie salvate (`NewsIndex.story`).
2. **Nomi** che salvi (`NewsIndex.subject`). Un nome completo salvato una volta sola («Jannik Sinner») basta; una parola sola («Lisbona») ha bisogno di un'altra parola in comune.
3. **Temi** toccati da almeno due scoperte, fino a 5 (con meno di tre temi così, anche quelli toccati una volta), che si dividono i posti rimasti (`NewsIndex.best`), solo per le notizie con almeno due parole in comune con le tue scoperte.

Il tema di un articolo lo decide il giornale: la sezione nel link (`/moda/`, `/viaggi/`) o una testata specializzata (`sectionsOf`), non una parola del titolo. Fuori cronaca nera (tranne in Attualità), ricette, oroscopi, offerte, archivi, guide TV.
Punteggio: parole in comune con le tue scoperte (fino a 4 punti), quante testate la raccontano (log2), quanto è recente (fino a 1). Lo stesso fatto raccontato da più testate compare una volta (`sameEvent`).

**Impara, solo sul telefono** (`learn`, `withTaste`, chiave `mt.fytaste` per account): «Salva» +1, «Non mi interessa» −1. A −2 l'argomento non viene più chiesto per 30 giorni; un salvataggio lo riabilita subito. Il server non riceve questi dati.

**Rispetto dei siti:** se un sito rifiuta tre volte di fila (robots.txt o errore 4xx) non viene più contattato per un giorno.

**Il perché di ogni notizia** (`reasonFor`, sul telefono): la scheda mostra le tue scoperte da cui nasce (foto e titolo, un tocco le apre). **Il tema da solo non basta:** una notizia di tema compare solo se ha in comune almeno due parole significative con una tua scoperta e, se la scoperta nomina un luogo, lo stesso luogo o la stessa regione. Meglio un carosello corto che una notizia a caso. Le feste («Natale», «Capodanno») non sono mai un argomento. Se una scoperta che un amico ha condiviso con te tocca lo stesso argomento, la scheda lo dice e «Manda» lo propone già scelto: la notizia arriva in chat con il link del giornale.

### «Per te»: posti giusti, amici e incroci (29 dicembre 2026)

**Un ente non è un argomento.** «Regione premia 32 attività storiche di Como» faceva cercare «Regione», cioè qualunque regione. Ora un ente o un nome comune con la maiuscola (`NOT_A_NAME`, `OFFICE`) non è mai un argomento da solo, e il server scarta le parole che i titoli scrivono spesso anche in minuscolo (`NewsIndex.common`: almeno 20 usi, 12% minuscoli).

**Il luogo conta.** `src/lib/italia.js` riconosce regioni, province e abitanti. Se le tue scoperte su un tema parlano di Como e la notizia parla di valdostani, `farApart` è vero: la notizia non viene legata alle tue scoperte e non compare. Lodi, Fermo, Prato, Potenza, Latina e Imperia restano fuori perché sono anche parole comuni.

**I posti degli amici** (`friendCards`). Quando un amico è o va in un posto: ciò che ha salvato lì, poi ciò che hanno salvato lì gli altri tuoi amici; lo stesso per la città dove vai tu. Solo scoperte condivise con te, al massimo 3 per viaggio e 6 in tutto. Il calcolo è sul telefono.

**Gli incroci** (`src/lib/crossings.js`). Le prime schede del carosello nascono dall'incontro tra le tue scoperte e quelle condivise dagli amici. Tutto sul telefono, senza internet e senza AI.
- `placeOf`: il luogo di una scoperta, scritto con la maiuscola nel titolo o, se manca, nel nome della raccolta («Porto» non è «il porto»). Conta il primo luogo nominato.
- `groupOfPlace`: dove dormire, dove mangiare o cosa vedere, dalle parole del titolo. Gli articoli di giornale contano solo se parlano di dove mangiare o dormire.
- **Il pezzo che manca** (`gap`): almeno 3 tuoi posti in una città (1 basta se ci vai), un tipo che non hai e un amico che lo ha salvato. La scheda dice che cosa hai e chi lo ha salvato, mai «non hai nessun…»: le parole possono non bastare per saperlo.
- **Chiedi agli amici** (`ask`): se nessuno lo ha salvato, una sola scheda per domandarlo.
- **Tu e un amico** (`pair`): almeno 2 posti a testa nella stessa città e nessuno spazio già vostro con quel nome. Il bottone apre la pagina Spazi già compilata; niente parte finché non confermi.
- Una scheda vista riposa una settimana (`resting`); una rifiutata non torna.

**L'ordine** (`mixCards`): prima gli incroci, poi le notizie alternate ai posti degli amici in viaggio. Non c'è più un tetto di 16: il server cerca fino a 18 notizie e il carosello finisce quando non c'è altro che valga la pena.

## La storia di un posto, raccontata da chi c'è (30 dicembre 2026)

**«Per te» è sospeso.** Con pochi amici che salvano, il carosello confonde. Il codice resta (`PER_TE` in `App.jsx`, spento nell'app pubblicata: nessuna scheda e nessuna richiesta al server) e si riaccenderà quando ci saranno abbastanza scoperte condivise.

**La storia sulla mappa** (`storyFor`), nell'ordine:
1. le foto aggiunte da chi è lì (`place_photos`), dalla prima all'ultima;
2. quello che sta salvando lì (`savedThere`): scoperte create da quando è arrivato (`whereabouts.since`), solo posti, mai notizie né cose che nominano un'altra città;
3. i posti di quella città che aveva già salvato (`placesIn`).

Di un amico si vedono solo le scoperte che condivide. Nessun dato da fonti esterne. Chi è ancora in viaggio non ha foto: la sua storia mostra i posti salvati da lui, da te e dagli altri amici.

**Chi vede le foto** lo decide il database, riga per riga e file per file: solo gli amici, solo mentre la persona risulta in quella città, per 7 giorni al massimo. Una foto si aggiunge solo dopo «Sono qui». Nella foto non restano posizione o altri metadati.

## «Ci voglio andare»: il posto va da solo nella raccolta della sua città (`src/lib/going.js`)

Tutto sul telefono, senza AI; nessun testo delle chat viene inviato. Scenari: `tests/scenarios/going.scenarios.test.mjs` (G01–G07).

- **Quando**: ✈️ «Ci voglio andare» o 📌 «Da provare» su una scoperta; in chat, una scoperta o un 📍 proposti da una persona e confermati da un'altra entro 24 ore («ci andiamo», «confermo», «la prenoto», o un «sì»/👍 se la proposta era una domanda). «Che bello», «forse», «ok» senza domanda, i messaggi inoltrati e chi si risponde da solo non contano. Più proposte insieme: solo quella nominata. Un «annulliamo» toglie la scelta. Negli spazi, solo se hai proposto o confermato tu.
- **Quale città**: nel titolo, nell'indirizzo del 📍, nel nome della raccolta, nelle parole intorno, nella nota; altrimenti quella in cui sei o vai (solo per un posto). Se non si capisce, non succede nulla.
- **Quale raccolta**: quella con il nome della città, o che la nomina («Weekend ad Aprica»); se manca viene creata, con la data del piano. Una scoperta si sposta solo da Idee, Viaggi e Posti da provare: se l'avevi messa tu altrove, resta lì. Mai doppioni.
- **Permessi**: una scoperta di un'altra persona si copia solo se lo ha permesso.
- **Annulla**: nell'avviso, per 6 secondi; ogni scelta viene guardata una volta sola, quindi non ritorna.
- **Collegamenti**: la storia del posto legge la raccolta (e le scoperte ricevute in chat per quella città); dalla storia si apre la raccolta, dal menu della raccolta la storia; «Salva» in una storia usa la stessa raccolta.

### Parlando normalmente

La proposta non deve essere una scoperta: «Sabato andiamo al rifugio Cristina ad Aprica?» e «Sì!» bastano (`spotsOf`: un tipo di posto più il suo nome proprio; «un bar» non è un posto). La città è nella frase, o è l'ultima nominata in quella chat nelle 12 ore prima.

## La memoria delle chat, sulla mappa (`src/lib/chatMemory.js`)

Sul telefono, con regole fisse, quando si apre la mappa. Scenari: `tests/scenarios/memory.scenarios.test.mjs` (K01–K09).

- **Cosa ricorda**: foto e video con la loro didascalia; i posti nominati («cena all’Osteria del Lupo»); i viaggi («siamo ad Aprica», «sabato andiamo ad Aprica»). Una domanda conta solo dopo il sì. Fuori: negazioni, «se…», messaggi inoltrati, città solo citate («hai visto Milano-Inter?»).
- **La città di una foto**, in ordine: quella confermata prima di inviare; la didascalia; dove si trova chi la manda; dove ha appena detto di essere (12 ore). Se nessuno lo dice, non va sulla mappa.
- **Chi la vede**: solo chi è in quella chat. Non passa mai nella storia che vedono gli altri amici.
- **Controllo**: prima di inviare si vede la città, si cambia o si toglie; dopo, «Togli dalla mappa» (il messaggio resta in chat).
- **Video**: al massimo 50 MB; prima dell’invio si cancella dal file dove è stato girato (`src/lib/cleanVideo.js`). Il fermo immagine si fa sul telefono.
- **Rete**: esce solo il nome della città, per disegnarla sulla mappa, e solo se non è già tra quelle del telefono.

## La mappa come memoria condivisa (`src/lib/atlas.js`)

Tutto sul telefono, con regole fisse, senza posti presi da internet. Scenari: `tests/scenarios/atlas.scenarios.test.mjs` (A01–A12).

- **Da dove vengono i luoghi**: le tue scoperte, quelle che gli amici ti aprono, foto/video/posti/viaggi delle tue chat, chi è o va in una città. Mai a caso: ogni riga dice da chi arriva. Le notizie su una città non sono un posto.
- **Un posto, una riga**: lo stesso link (o lo stesso titolo) salvato da più persone è una riga sola con tutti i nomi. In alto i posti scelti e provati da più persone, poi i più recenti.
- **Ordine delle città** (`buildAtlas`): dove sei o vai, dove sono o vanno gli amici, poi l'ultima toccata.
- **Tanti luoghi**: sul globo le città vicine diventano un cerchio con il numero, che si apre avvicinandosi; l'elenco «Luoghi» le ha tutte, con ricerca per città o per amico.
- **La pagina di una città**: chi c'è, le parole e le foto delle chat, dove mangiare, cosa vedere, dove dormire. Si apre qualsiasi città, anche senza ricordi: dalla ricerca (le grandi città sono nel telefono, `citiesLike` in `src/lib/world.js`; i paesi arrivano da Photon con la provincia), toccando un nome sulla mappa, o da uno spazio che ha quella città.
  - **«Andiamoci insieme»** è un messaggio, non uno spazio. `companyOf` mette per prime le persone che ci vanno, che ci hanno salvato almeno 2 posti o con cui ne hai parlato. È un pulsante blu quando c'è almeno un posto salvato o un viaggio; altrimenti è una scritta.
  - **«Chiedi agli amici»** (`missingOf`: cosa manca, solo se ci vai o hai almeno 3 posti) prepara una domanda che si può correggere prima di mandarla.
  - **«Aggiungi un posto»**: per nome (la stessa ricerca dei posti con @) o nel punto che hai toccato sulle strade.
- **Provato, in due parole** (`spotLine`): un tocco sul cerchio segna il posto come provato e chiede «Com'era?» (facoltativo, 140 caratteri). La riga del posto mostra, in quest'ordine: le parole di un amico che ci è stato, le tue, chi l'ha provato, chi l'ha salvato. Le parole stanno sulla scoperta (`items.done_note`): le legge solo chi può vederla, e non passano nelle copie che gli altri salvano.
- **I tuoi posti a chi parte** (`placesToGive`): dalla mappa, dalla pagina della città, dalla chat e dall'avviso di viaggio «Consiglia» apre i tuoi posti lì, già scelti, senza notizie e senza quelli già mandati a quella persona (al massimo 30). Chi li riceve ha un solo avviso, un solo messaggio e «Salva tutti» nella raccolta della città.
- **Punti di partenza per un nuovo spazio** (`spaceIdeas`): un viaggio, una città con almeno 2 tue scoperte, una raccolta con almeno 3, un compleanno entro 30 giorni; uno per tipo, al massimo 3, mai uno che hai già.
- **Rete**: le coordinate di 176 città e paesi sono nell'app; per le altre esce solo il nome della città.

### Dall'invito allo spazio (`src/lib/together.js`)
1. «Andiamo a Lisbona insieme?» parte in chat, con parole che puoi cambiare. `invitesIn` riconosce l'invito dal testo (vale 14 giorni) e chi lo riceve trova «Ci sto» e «Non posso».
2. La risposta è un messaggio normale o una reazione: 👍 ❤️ 😮 valgono sì. Un «sì» da solo risponde solo all'ultima domanda fatta; una citazione risponde al messaggio citato.
3. Dal sì, chi ha invitato trova «Crea lo spazio «Lisbona»» sotto il messaggio, in «Da fare» e sotto il globo. `seedSpots` prepara i tuoi posti, quelli degli amici invitati che permettono di salvarli e quelli nominati nella vostra chat (massimo 30). Lo spazio nasce solo quando premi «Crea».

### Una mappa sola, dal mondo alla strada (`src/WorldMap.jsx`, `src/MapPage.jsx`, `src/lib/mapStyle.js`)

Tre distanze, tre domande, senza cambiare schermata:

| Distanza | Domanda | Foglio in basso |
|---|---|---|
| Mondo (zoom sotto 5) | Dove siamo? | chi è in viaggio e cosa potete fare insieme |
| Zona | Dove abbiamo qualcosa? | «7 posti qui: 4 tuoi, 3 di Marco», di qualsiasi paese (`zoneOf`, `zoneLine` in `src/lib/zone.js`); oltre 12 posti, i paesi |
| Paese o strada | Cosa c'è di nostro? | la pagina del luogo |

- **Ogni nome si apre**, dalle città alle frazioni: i nomi arrivano dalla mappa. Quelli dove avete qualcosa sono i vostri segnaposti, gli altri restano grigi (`nameFilter`).
- **Un paese vuoto** mostra «Nei dintorni»: i vostri posti entro 30 km, dal più vicino (`around`). Una zona vuota dice qual è il più vicino (`nearestTo`).
- **Paesi con lo stesso nome** (`judgeTown` in `src/lib/towns.js`): se in Italia ce n'è uno solo è lui; se sono di più si chiede «Quale Monticello?» una volta, prima quelli vicini ai vostri luoghi. La risposta resta sul telefono (`mt.towns`), e i posti salvati lì portano paese e provincia (`items.spot_town`), così due paesi omonimi restano due (`buildAtlas`).
- **Senza rete** il mondo si vede lo stesso; senza WebGL resta il globo semplice (`src/FriendMap.jsx`) con le stesse pagine.
- **Scenari**: `tests/towns.test.mjs`, `tests/spot.test.mjs`, «Any village on the map» in `tests/e2e.test.mjs`.

### Le dita sulla mappa (`gestures` in `src/WorldMap.jsx`)
- Un tocco apre, due tocchi avvicinano verso il dito, due dita insieme allontanano, un dito che trascina sposta. Un'icona sotto le dita non blocca mai il gesto: i segnaposti stanno dentro la mappa, e si aprono solo con un tocco singolo e fermo (280 ms di attesa per distinguerlo dal doppio).
- **Scenario**: «Fingers on the map» in `tests/e2e.test.mjs`, con dita simulate.

### La mappa tra persone (`crossingLine`, `freshIn` in `src/lib/atlas.js`, `src/lib/mapCard.js`, `src/PlacesGuest.jsx`)
- **Vi incrociate**: quando tu e un amico siete, o sarete, nella stessa città, la sua scheda passa per prima e lo dice («Arriva dove sei tu il 4 gen»); «Scrivi» apre la chat. Si confrontano solo città e giorno che entrambi avete detto agli amici; «negli stessi giorni» vale se partite a 3 giorni di distanza al massimo, perché la data di ritorno non si chiede.
- **Nuovi dagli amici**: «2 posti nuovi di Marco», con un punto sul segnaposto, finché non apri la città e per tre settimane al massimo. La memoria di cosa hai visto è sul telefono (`mt.map.seen`) e parte dalla prima volta: nulla di vecchio sembra nuovo.
- **Senza amici** c'è una sola proposta, «Invita».
- **«Manda Lisbona»** (migrazione `20270104000000_place_links.sql`): un link `/p/…` con i posti scelti. Quello che non sembra un luogo pubblico («cena da Marta») parte non spuntato. Il link legge i posti dal vivo, mostra solo nome, indirizzo, punto e «provato», e si disattiva. Chi li tiene li ritrova in una raccolta con il nome della città, senza doppioni, e parte una richiesta di amicizia: non un'amicizia automatica.
- **L'immagine della mappa** è disegnata sul telefono con i soli luoghi tuoi: quanti luoghi, quante nazioni, nessun nome di posto e nessun amico.
- **Scenari**: `tests/social-map.test.mjs`, `tests/place-links.test.mjs` (permessi), «sent with a link» in `tests/e2e.test.mjs`.

### Il globo
- **Paesi accesi** (`countryOf`, `src/lib/countries110m.json`, Natural Earth, pubblico dominio): blu pieno dove hai qualcosa tu, più chiaro dove l'hanno solo i tuoi amici. Il calcolo è sul telefono.
- **Sotto il globo** (`nextMoves` in `src/lib/atlas.js`): prima chi è in viaggio, poi al massimo quattro proposte nate da dati vostri: un sì da trasformare in spazio, un posto che volete entrambi, una città di cui avete parlato, dove hai o hanno più posti. Mai suggerimenti presi da internet.
- **Una strada toccata** diventa un punto: il nome della via si legge dalla mappa già scaricata, senza chiedere a nessuno. «Aggiungi» lo salva lì.

### Le strade di una città (`src/lib/spots.js`, `findSpot` in `preview.mjs`)

Scenari: `tests/scenarios/spots.scenarios.test.mjs` (P01–P10); server: `tests/spot.test.mjs`.

- **Cosa si vede**: solo i posti tuoi e dei tuoi amici. Nessun negozio o insegna della mappa: strade, acqua, parchi, quartieri. Il segnaposto è il volto di chi ha salvato, o l'icona del tipo di posto se è tuo; la spunta dice «provato».
- **Dov'è un posto**, in ordine: il punto già salvato sulla scoperta; quello scritto nel link di una mappa (`pointInUrl`, nessuna richiesta); la ricerca per nome (`publicName`), entro circa 30 km dal centro della città.
- **Cosa può uscire** (`publicName`): il nome di un luogo pubblico e la città. Mai frasi, elenchi, note, chat, numeri, date, persone («cena da Anna», «casa di Giulia»).
- **Quando è sicuro** (`judge`): tutte le parole del nome tornano (senza contare «ristorante», «museo», «di»), in un solo punto della città. Più sedi o un nome che somiglia: non si indovina, «Dov'è?» lo chiede a chi l'ha salvato, una volta. I tuoi punti restano sulla scoperta, così gli amici li trovano già.
- **Vicino a me**: distanza in linea d'aria calcolata sul telefono; se la posizione è imprecisa (oltre 800 m) si dice «circa 1 km». La posizione non si invia, non si salva e si dimentica chiudendo la mappa.

### Il giro completo: arrivo, provo, lo dico, torno

- **Arrivi** («Sono qui») e hai posti salvati lì: l'avviso li apre con un tocco.
- **Provi** un posto che ti aveva mandato un amico: «Dillo a…» apre la chat con la frase già scritta. Non parte nulla da solo.
- **Torni** (`src/lib/trips.js`): quando il viaggio finisce, «Com'è andata a…?» appare una volta tra le notifiche, per 14 giorni, solo se restano posti da segnare. L'elenco dei viaggi sta sul telefono; un viaggio annullato prima di partire non conta.

## Notifiche con l'app chiusa (`push.mjs`, `src/lib/push.js`, `public/sw.js`, migrazione `20270105000000_push.sql`)

- **Chi avvisa**: il database. Un messaggio, una scoperta mandata, una richiesta, un invito o un viaggio salvati fanno partire `private.push()`, che chiede al nostro server di consegnare l'avviso (`pg_net`, in coda: se il server non risponde il messaggio è salvato lo stesso).
- **Cosa dice**: nome di battesimo e tipo («Ti ha scritto», «Ti ha mandato 3 scoperte», «Ivo va a Lisbona»). Mai il testo. È cifrato per quel telefono (RFC 8291): Google, Apple, Mozilla e Microsoft lo consegnano senza poterlo leggere.
- **Quando non suona**: app aperta davanti a te; tipo spento in Impostazioni; persona bloccata; cosa fatta da te; stesso viaggio con solo la data cambiata.
- **Tre scoperte di fila, un avviso solo**: stesso posto sullo schermo (`tag`), il conteggio è delle non lette degli ultimi due minuti.
- **Indirizzi ammessi**: solo i servizi di notifica veri, controllati sia nel database sia nel server. Un telefono che non esiste più (404/410) viene dimenticato.
- **iPhone**: funziona con morethere nella schermata Home (iOS 16.4+). Dentro l'app dell'App Store serve la chiave del programma sviluppatori Apple: finché non c'è, la voce non compare.

## Il raccoglitore

- **«Ricordamelo»** (`src/lib/remind.js`, tabella `reminders`): momenti calcolati sull'orologio del telefono, mai passati né a meno di un'ora, mai due nello stesso giorno. Ogni 5 minuti il database manda quelli arrivati, una volta sola; restano in Notifiche finché non tocchi «Fatto».
- **«Porta qui i tuoi salvati»** (`src/lib/bring.js`): legge sul telefono i file ufficiali di Instagram, TikTok, Google Maps (elenchi CSV e `Saved Places.json`), Pocket, YouTube e i preferiti del browser, anche dentro lo `.zip`, aprendo solo i file dei salvati. Cronologia, «mi piace», ricerche e messaggi non vengono letti. Doppioni e cose già tue restano fuori; ogni gruppo diventa una raccolta, con le date di allora. Le anteprime arrivano poche per volta (20 a visita) o quando apri la scoperta: nessun sito riceve raffiche.
- **Più link incollati insieme**: una scoperta ciascuno, quelli che hai già restano com'erano.
- **«da Marco»** (tabella `item_origins` e scoperte ricevute): da chi arriva una scoperta. È privato e si trova anche cercando il nome.
- **«Può piacere a Marco»** (`mateFor`): l'amico le cui cose condivise con te sono più vicine a questa, con la stessa regola di «Collegati». Mai chi ce l'ha già, chi te l'ha data o a chi l'hai già mandata. Calcolato sul telefono.
- **Primi passi**: solo per chi parte da zero (meno di tre scoperte). Spariscono quando sono fatti o li nascondi.

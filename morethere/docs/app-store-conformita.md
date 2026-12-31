# morethere: controllo per App Store e GDPR (27 dicembre 2026)

## 1. Cosa è stato controllato e sistemato nell'app

| Punto | Stato |
|---|---|
| Consenso alla registrazione | Spunta obbligatoria: «Ho almeno 14 anni, accetto i Termini e ho letto l'Informativa». Senza la spunta non parte nessun dato. Con l'account salviamo la data e la versione accettata (`terms_accepted_at`, `terms_version`): serve come prova del consenso (art. 7 GDPR). |
| Minimizzazione | Tolto il campo «Sesso» dalla registrazione e dal profilo: l'app non lo usava. |
| Posizione | Si legge solo dopo un gesto («Sono qui», «Aggiungi dove sei», «Vicino a me»: quest'ultima resta sul telefono). Prima Consigli chiedeva la posizione da solo all'apertura; ora lo fa solo se il permesso era già stato dato. |
| Rubrica | Si legge solo quando tocchi «Cerca nella rubrica». Testi onesti: «impronta (hash)», non più «nessuno può leggerlo». C'è il nuovo pulsante «Togli il numero». |
| Posti da internet | Nessuno: le storie mostrano solo ciò che salvano l'utente e i suoi amici. «Per te» mostra solo notizie, e al server arriva solo il nome del tema. |
| Font e tracciamento | Nessun font o script di Google; tolti dalla CSP. Nessuna statistica, pubblicità o tracker. |
| Cancellazione account | In app: Profilo › «Elimina il mio account» (richiesto da Apple, 5.1.1(v)). Cancella anche foto, vocali e file caricati, pure negli spazi già lasciati: verificato con una prova automatica. |
| Esportazione dati | In app: Profilo › «Esporta i miei dati» (portabilità, art. 20). |
| Contenuti degli utenti (Apple 1.2) | Filtro sui testi offensivi prima dell'invio (regole, senza AI; foto e vocali non sono filtrati, ma si possono segnalare); termini con tolleranza zero; segnala messaggio (in chat e nei gruppi) o persona; blocca; esame entro 24 ore; contatto pubblicato. |
| Manifesto privacy iOS | Aggiunto `ios/App/App/PrivacyInfo.xcprivacy`, incluso nelle risorse del progetto: nessun tracciamento, 9 tipi di dati, motivo dell'uso di UserDefaults. |
| Permessi iOS | Testi di Info.plist per fotocamera, foto, microfono, posizione e rubrica: ciascuno dice a cosa serve. |
| Crittografia | `ITSAppUsesNonExemptEncryption = false` (solo HTTPS standard). |

## 2. Rispetto dei siti altrui

- **Anteprime dei link**: una sola pagina, e solo quando un utente salva quel link. Resta in memoria per un'ora. Ci sono un limite di richieste per utente, un massimo di 1,5 MB e di 3 reindirizzamenti, e nessuna esplorazione di altre pagine. Si presenta con un nome onesto (`morethere-preview/1.0`) e un link alla pagina «Per chi gestisce un sito» (`/support.html#siti`), dove chi gestisce un sito può chiedere di essere escluso.
- **Notizie**: elenco aperto del GDELT Project, scaricato per intero; ogni articolo proposto viene aperto una volta, rispettando `robots.txt`, per verificare che sia leggibile da tutti.
- **API pubbliche**: Nominatim, Photon, Overpass, Wikipedia, Wikidata, Wikimedia Commons e Openverse. Tutte vengono usate con cache, timeout e User-Agent identificabile, come chiedono le loro regole d'uso.
- **Foto**: si usano solo foto con licenza libera (Wikimedia Commons, Openverse). Non si prendono foto da Google o dai siti dei locali.
- **Accesso a un'AI (Apple 5.1.2)**: «Trasferisci a AI» nomina i due servizi e dice che il testo arriva a quello scelto, prima di inviarlo.
- **Overpass**: non si usa più per «Per te» né per le storie. Con il codice attuale nessuna funzione dell'app la richiama.

## 3. Documenti legali aggiornati

- **`/privacy.html`** è riscritta secondo gli artt. 13-14 del GDPR. Contiene:
  - titolare e contatto;
  - ogni dato, con scopo e base giuridica;
  - destinatari e luogo dei server: Supabase a Parigi, Railway ad Amsterdam;
  - trasferimenti extra-UE;
  - tempi di conservazione e sicurezza;
  - violazioni dei dati (72 ore);
  - nessuna decisione automatizzata;
  - tutti i diritti, con risposta entro un mese;
  - reclamo al Garante;
  - età minima 14 anni;
  - modifiche.
- **`/terms.html`** contiene:
  - punto di contatto unico e segnalazione di contenuti illegali anche senza account (Digital Services Act, artt. 11, 12 e 16);
  - motivazione delle decisioni e possibilità di contestarle;
  - fonti esterne;
  - sezione Apple (clausole minime richieste da Apple per un EULA proprio).
- **`/support.html`** contiene la sezione «Per chi gestisce un sito».
- **Cookie**: l'app usa solo la memoria locale tecnica, senza cookie di profilazione, quindi non serve un banner (art. 122 Codice privacy e linee guida del Garante del 2021).

## 4. Cosa devi fare tu in App Store Connect

1. **Privacy Policy URL**: `https://morethere-production.up.railway.app/privacy.html`
2. **Support URL**: `https://morethere-production.up.railway.app/support.html`
3. **App Privacy, «Data Used to Track You»**: rispondi **No**.
4. **App Privacy, età, Digital Services Act**: tutte le risposte sono in [`app-store/scheda.md`](app-store/scheda.md).
5. **Digital Services Act**: dichiara se sei un operatore commerciale. Senza, l'app non esce nell'Unione europea.
6. **Account demo per la revisione**: Apple deve poter entrare. Crea un account di prova già confermato con qualche amico e qualche scoperta, e metti email e password nelle «App Review Information».
7. **Note per il revisore**: sono nella scheda, complete e in inglese.
8. **Linea guida 4.2 (funzionalità minima)**: l'interfaccia ora è inclusa nell'app. Correzione a una versione precedente
   di questo documento: l'app iPhone **non** funziona offline (si apre, ma i dati richiedono la rete) e **non** riceve
   ancora contenuti dal tasto «Condividi» di altre app. Non scriverlo nella scheda.
9. **Requisiti tecnici**: Xcode 26 o successivo (obbligatorio dal 28 aprile 2026), già impostato nel workflow; iOS minimo 16.4.

Nessuno può garantire l'approvazione: decide un revisore di Apple.

## 5. Consigli per dopo il lancio (non obbligatori oggi)

- Un dominio tuo (per esempio `morethere.app`), con un indirizzo dedicato tipo `privacy@morethere.app` al posto di quello Gmail personale, e un servizio email (Resend o Postmark) con SPF, DKIM e DMARC: le email non finiranno nello spam.
- Firmare il DPA (contratto di trattamento dati) di Supabase e Railway dalle loro dashboard: sono già pronti, basta accettarli.
- Tenere un breve registro dei trattamenti (art. 30). Per un progetto piccolo basta la tabella della sezione 2 dell'informativa.

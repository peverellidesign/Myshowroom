# Sito di Emmebi Ristrutturazioni

Sito statico, indipendente dal resto del repository. La cartella `sito/` è pronta da pubblicare su qualsiasi hosting.

- Testi, contatti e progetti: `sorgenti/contenuti.mjs`, poi `node genera.mjs`
- Nuova foto: `python3 prepara-foto.py originale.jpg nome-foto` (serve Pillow)
- Immagini in apertura della home: lista `apertura` in `sorgenti/contenuti.mjs` (foto con luci che si accendono, oppure un video in `sito/video/`)
- Dal cantiere (home): `cantiere.mjs` gira sul server, legge le storie dell'account Instagram aziendale (al massimo ogni 5 minuti, solo se qualcuno apre il sito) e ne tiene in archivio 12. Servono la variabile segreta `INSTAGRAM_TOKEN` (mai nel codice) e un volume, che conserva archivio e permesso rinnovato. Finché non è collegato si vedono le foto `riserva` di `dalCantiere` in `sorgenti/contenuti.mjs`; lì va anche l'indirizzo del profilo. Serve un server come quello del `Dockerfile`: su un hosting di soli file restano le foto di riserva
- I numeri (Competenze): `numeri` in `sorgenti/contenuti.mjs`; gli anni si calcolano da `azienda.dal` quando si rigenera il sito; i disegni sono in `sorgenti/numeri.mjs`
- Foto dello showroom: `python3 prepara-foto.py originale.jpg showroom-1`, poi `['showroom-1', 'descrizione']` nella lista `foto` di `showroom` in `sorgenti/contenuti.mjs`. Le prime tre compaiono anche in home. Finché la lista è vuota la pagina mostra le cornici «Foto in arrivo»: non andare online così
- Mappa dello showroom: `sorgenti/mappa.json` (strade da OpenStreetMap, licenza ODbL: lasciare la citazione sotto la mappa)
- Showroom, partner e ambienti da toccare: `showroom`, `partner` e `scene` in `sorgenti/contenuti.mjs`; i disegni sono in `sorgenti/ambienti.mjs`
- Prima e dopo: aggiungere una voce a `primaDopo` in `sorgenti/contenuti.mjs` (due foto; se sono scattate dallo stesso punto usare `stessoPunto: true` con testi e colori)
- Lingue: `sorgenti/lingue/xx.json` (italiano: traduzione). Se si cambia un testo italiano, `node genera.mjs` elenca le traduzioni mancanti; finché mancano resta l'italiano
- Grafica: `sorgenti/stile.css`; comportamento: `sorgenti/sito.js`; disegno dentro la porta: `sorgenti/porta.js` (viene unito a `sito.js`)

## Prima di andare online

1. `partitaIva` in `contenuti.mjs`.
2. `invioModulo`: indirizzo del servizio che inoltra le richieste per email. Finché è vuoto, il modulo apre la posta del cliente. Quando si attiva, serve anche l'informativa privacy.
3. `dominio`: l'indirizzo definitivo (canonical, sitemap, dati strutturati).
4. Se sostituisce il sito attuale, reindirizzare (301) le vecchie pagine: `/lavori/` e `/servizi/` a `competenze.html`, `/portfolio-progetti/` e `/project/*` a `progetti.html`, `/emmebi-ristrutturazioni/` a `team.html`, `/contatti/` a `contatti.html`.
5. Registrare la sitemap in Google Search Console e aggiornare la scheda Google dell'azienda.
- Per togliere o rimettere un progetto (o un confronto) senza cancellarlo: `nascosto: true` in `sorgenti/contenuti.mjs`
- News: gli articoli sono in `sorgenti/news.mjs` (solo italiano). Per aggiungerne uno copia un blocco, poi `node genera.mjs`: pagina, sitemap, dati per Google e «Leggi anche» si creano da soli. Se aggiorni un articolo aggiungi `aggiornato: 'AAAA-MM-GG'`. Bonus e pratiche vanno ricontrollati ogni anno.
- Copia di prova per il cliente: `Dockerfile` e `Caddyfile` servono la cartella `sito/`, esclusa da Google. Per il sito definitivo togliere `X-Robots-Tag`.

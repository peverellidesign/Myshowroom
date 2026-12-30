# Sito di Emmebi Ristrutturazioni

Sito statico, indipendente dal resto del repository. La cartella `sito/` è pronta da pubblicare su qualsiasi hosting.

- Testi, contatti e progetti: `sorgenti/contenuti.mjs`, poi `node genera.mjs`
- Nuova foto: `python3 prepara-foto.py originale.jpg nome-foto` (serve Pillow)
- Immagini in apertura della home: lista `apertura` in `sorgenti/contenuti.mjs` (foto con luci che si accendono, oppure un video in `sito/video/`)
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

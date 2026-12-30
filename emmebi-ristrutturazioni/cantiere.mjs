// DAL CANTIERE: legge le storie dell'account Instagram aziendale e le prepara per il sito. Gira accanto a Caddy, senza dipendenze.
// Serve la variabile segreta INSTAGRAM_TOKEN (mai scriverla nel codice). Senza, la home mostra le foto di riserva.
// Lavora solo quando qualcuno apre il sito, al massimo una volta ogni 5 minuti.
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, readFile, writeFile, rename, readdir, unlink } from 'node:fs/promises'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const DATI = process.env.RAILWAY_VOLUME_MOUNT_PATH || '/tmp/cantiere', MEDIA = DATI + '/media', STATO = DATI + '/stato.json'
const API = process.env.INSTAGRAM_API || 'https://graph.instagram.com', VERSIONE = '/v23.0', TOKEN = process.env.INSTAGRAM_TOKEN || ''
const MINUTO = 6e4, GIORNO = 864e5, OGNI = 5 * MINUTO, MASSIMO = 12, MINIMO = 6, PESO = 80e6
const impronta = createHash('sha256').update(TOKEN).digest('hex')

let stato = { impronta, token: TOKEN, rinnovato: 0, voci: [] }, letto = 0, lavoro = null
await mkdir(MEDIA, { recursive: true })
try { const s = JSON.parse(await readFile(STATO, 'utf8')); if (s.impronta === impronta) stato = s } catch {}
const salva = async () => { await writeFile(STATO + '.nuovo', JSON.stringify(stato), { mode: 0o600 }); await rename(STATO + '.nuovo', STATO) }

const chiedi = async (via, p = {}) => {
  const r = await fetch(API + via + '?' + new URLSearchParams({ ...p, access_token: stato.token }), { signal: AbortSignal.timeout(15e3) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw Error(`${via}: ${r.status} ${d.error?.message || ''}`.replaceAll(stato.token, '***'))
  return d
}
const TIPI = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png', 'video/mp4': 'mp4' }
const scarica = async (indirizzo, nome) => {
  const u = new URL(indirizzo)
  if (!process.env.INSTAGRAM_API && !/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)) throw Error('indirizzo non di Instagram')
  const r = await fetch(u, { signal: AbortSignal.timeout(6e4) }), est = TIPI[(r.headers.get('content-type') || '').split(';')[0]]
  if (!r.ok || !est) throw Error('contenuto non leggibile ' + r.status)
  let peso = 0; const file = `${nome}.${est}`, prova = `${MEDIA}/${file}.nuovo`
  try { await pipeline(Readable.fromWeb(r.body), new Transform({ transform(c, _, f) { (peso += c.length) > PESO ? f(Error('troppo pesante')) : f(null, c) } }), createWriteStream(prova)); await rename(prova, `${MEDIA}/${file}`) }
  catch (e) { await unlink(prova).catch(() => {}); throw e }
  return file
}
const CAMPI = 'id,media_type,media_url,thumbnail_url,timestamp,caption'
const prepara = async (m, storia) => {
  const id = String(m.id).replace(/\D/g, ''), video = m.media_type === 'VIDEO'
  if (!id || !m.media_url) return null // Instagram non consegna i video con musica protetta
  const file = await scarica(m.media_url, id), poster = video && m.thumbnail_url ? await scarica(m.thumbnail_url, id + '-p').catch(() => '') : ''
  return { id, storia, video, file, poster, quando: Date.parse(m.timestamp) || Date.now(), testo: String(m.caption || '').split('\n')[0].slice(0, 110) }
}
async function aggiorna() {
  letto = Date.now()
  if (Date.now() - stato.rinnovato > 7 * GIORNO) try { // il permesso dura 60 giorni: si rinnova da solo ogni settimana
    const n = await chiedi('/refresh_access_token', { grant_type: 'ig_refresh_token' }); if (n.access_token) { stato.token = n.access_token; stato.rinnovato = Date.now(); await salva() }
  } catch (e) { console.log('rinnovo rimandato', e.message) }
  const io = await chiedi(VERSIONE + '/me', { fields: 'user_id,username' })
  const attive = (await chiedi(`${VERSIONE}/${io.user_id || io.id}/stories`, { fields: CAMPI })).data || []
  const note = new Map(stato.voci.map(v => [v.id, v])), vive = new Set(attive.map(m => String(m.id)))
  // una storia cancellata prima delle 24 ore sparisce anche dal sito; quelle scadute restano in archivio
  for (const v of note.values()) if (v.storia && !vive.has(v.id) && Date.now() - v.quando < GIORNO - 10 * MINUTO) note.delete(v.id)
  const aggiungi = async (m, storia) => { if (!note.has(String(m.id))) try { const v = await prepara(m, storia); if (v) note.set(v.id, v) } catch (e) { console.log('saltato', e.message) } }
  for (const m of attive.slice(0, MASSIMO)) await aggiungi(m, true)
  const storie = [...note.values()].filter(v => v.storia).sort((a, b) => b.quando - a.quando).slice(0, MASSIMO)
  // poche storie? si completa con gli ultimi post e reel
  let post = []
  if (storie.length < MINIMO) {
    const ultimi = ((await chiedi(`${VERSIONE}/${io.user_id || io.id}/media`, { fields: CAMPI, limit: MASSIMO })).data || []).slice(0, MINIMO - storie.length)
    for (const m of ultimi) await aggiungi(m, false)
    post = ultimi.map(m => note.get(String(m.id))).filter(Boolean)
  }
  stato.voci = [...storie, ...post]; stato.utente = io.username || ''; await salva()
  const servono = new Set(stato.voci.flatMap(v => [v.file, v.poster]))
  for (const f of await readdir(MEDIA)) if (!servono.has(f)) await unlink(`${MEDIA}/${f}`).catch(() => {})
}
createServer(async (q, r) => {
  if (TOKEN && Date.now() - letto > OGNI && !lavoro) lavoro = aggiorna().catch(e => console.log('Instagram non risponde', e.message)).finally(() => { lavoro = null })
  if (lavoro) await Promise.race([lavoro, new Promise(s => setTimeout(s, 4e3))])
  r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' })
  r.end(JSON.stringify({ utente: stato.utente || '', voci: TOKEN ? stato.voci.map(({ video, file, poster, quando, testo }) => ({ video, file, poster, quando, testo })) : [] }))
}).listen(process.env.PORTA_CANTIERE || 9000, '127.0.0.1')

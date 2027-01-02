// Voor Podcasts in de browser of op de emulator, alleen op deze computer: node scripts/doorgeef-podcasts.mjs
// Geeft feeds, hoezen en geluid door, en heeft zelf een proefpodcast met toon, tekst en hoofdstukken op /proef/feed.xml.
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'

const POORT = 8098
// Nooit iets op het eigen netwerk doorgeven
const MAG = /(^|\.)(itunes\.apple\.com|mzstatic\.com|omnycontent\.com|omny\.fm|npo\.nl|megaphone\.fm|art19\.com|beehiiv\.com|songexploder\.net|500songs\.com|tritondigital\.com)$/
const HOOGSTENS = 60
const bewaard = new Map()

/** Een zachte toon die elke tien seconden verandert, zodat je spoelen hoort. 8 bits, mono, 8 kHz. */
function toon(seconden, speling) {
  const kop = Buffer.alloc(44)
  const n = seconden * 8000
  kop.write('RIFF', 0); kop.writeUInt32LE(36 + n, 4); kop.write('WAVEfmt ', 8); kop.writeUInt32LE(16, 16); kop.writeUInt16LE(1, 20); kop.writeUInt16LE(1, 22)
  kop.writeUInt32LE(8000, 24); kop.writeUInt32LE(8000, 28); kop.writeUInt16LE(1, 32); kop.writeUInt16LE(8, 34); kop.write('data', 36); kop.writeUInt32LE(n, 40)
  const data = Buffer.alloc(n, 128)
  for (let i = 0; i < n; i++) data[i] = 128 + 24 * Math.sin((i / 8000) * 2 * Math.PI * (220 + speling + 40 * (Math.floor(i / 80000) % 6)))
  return Buffer.concat([kop, data])
}
const tijd = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')},000`
const ZINNEN = ['Om tien over twaalf stapt er nog één reiziger in.', 'Mag ik vragen wat erin zit?', 'Dat vraagt iedereen, maar u bent de eerste die het netjes vraagt.', 'Bij Hedel gaat het licht uit.', 'Niemand zegt iets, zelfs de verwarming niet.', 'Hij legt de koffer op zijn knieën en kijkt naar buiten, waar het perron langzaam verdwijnt.', 'Er lag alleen een jas in.']
const srt = Array.from({ length: 60 }, (_, i) => `${i + 1}\n${tijd(i * 5)} --> ${tijd(i * 5 + 5)}\n${i % 3 ? 'Luna' : 'De reiziger'}: ${ZINNEN[i % ZINNEN.length]}\n`).join('\n')
const hoes = (kleur, letter) => `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${kleur}"/><circle cx="420" cy="190" r="110" fill="#F4D58A"/><text x="50" y="540" font-size="300" font-family="sans-serif" fill="#fff">${letter}</text></svg>`
function feed(thuis) {
  const dag = (n) => new Date(Date.now() - n * 86_400_000).toUTCString()
  const item = (n, titel, sec, d, meer = '') => `<item><title>${titel}</title><guid>proef-${n}</guid><pubDate>${dag(d)}</pubDate><itunes:duration>${sec}</itunes:duration><description>Een proefaflevering die een toon laat horen.</description><enclosure url="${thuis}/proef/${n}.wav?s=${sec}" type="audio/wav"/>${meer}</item>`
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>De Nachttrein</title><itunes:author>Proef</itunes:author><description>Elke aflevering één reiziger en één verhaal.</description><itunes:image href="${thuis}/proef/hoes.svg"/>
${item(1, 'De laatste trein naar Maaspoort', 300, 0, `<podcast:transcript url="${thuis}/proef/tekst.srt" type="application/srt"/><podcast:chapters url="${thuis}/proef/hoofdstukken.json" type="application/json+chapters"/>`)}
${item(2, 'Coupé 9', 40, 1)}${item(3, 'De vrouw die nooit uitstapte', 1900, 9)}</channel></rss>`
}

createServer(async (vraag, antwoord) => {
  antwoord.setHeader('access-control-allow-origin', '*')
  const hier = new URL(vraag.url, `http://${vraag.headers.host}`)
  const thuis = hier.origin
  const stuur = (soort, inhoud) => {
    const b = Buffer.from(inhoud)
    const stuk = vraag.headers.range?.match(/bytes=(\d+)-(\d*)/)
    antwoord.setHeader('content-type', soort)
    antwoord.setHeader('accept-ranges', 'bytes')
    if (!stuk) return antwoord.setHeader('content-length', b.length).end(b)
    const van = Number(stuk[1])
    const tot = stuk[2] ? Math.min(Number(stuk[2]), b.length - 1) : b.length - 1
    antwoord.writeHead(206, { 'content-range': `bytes ${van}-${tot}/${b.length}`, 'content-length': tot - van + 1 }).end(b.subarray(van, tot + 1))
  }
  const wat = hier.pathname
  if (wat === '/proef/feed.xml') return stuur('application/rss+xml', feed(thuis))
  if (wat === '/proef/tekst.srt') return stuur('application/srt', srt)
  if (wat === '/proef/hoofdstukken.json') return stuur('application/json', JSON.stringify({ chapters: [{ startTime: 0, title: 'Het perron' }, { startTime: 60, title: 'Een man met een koffer' }, { startTime: 150, title: 'Stilstand bij Hedel' }, { startTime: 240, title: 'Aankomst' }] }))
  if (wat === '/proef/hoes.svg') return stuur('image/svg+xml', hoes('#1E2A44', 'N'))
  if (/^\/proef\/\d+\.wav$/.test(wat)) return stuur('audio/wav', toon(Math.min(3600, Number(hier.searchParams.get('s')) || 30), Number(wat.match(/\d+/)[0]) * 30))
  const url = hier.searchParams.get('url') ?? ''
  try {
    const { protocol, hostname } = new URL(url)
    if (!/^https?:$/.test(protocol) || !MAG.test(hostname)) throw new Error('deze site niet')
    if (!bewaard.has(url)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000) })
      if (!r.ok) return antwoord.writeHead(r.status).end()
      bewaard.set(url, [r.headers.get('content-type') ?? 'application/octet-stream', Buffer.from(await r.arrayBuffer())])
      if (bewaard.size > HOOGSTENS) bewaard.delete(bewaard.keys().next().value)
    }
    stuur(...bewaard.get(url))
  } catch (e) {
    antwoord.writeHead(502).end(String(e.message))
  }
}).listen(POORT, process.argv[2] === 'net' ? '0.0.0.0' : '127.0.0.1', () => console.log(`Doorgeven op http://localhost:${POORT}`, process.argv[2] === 'net' ? Object.values(networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal).map((n) => n.address) : ''))

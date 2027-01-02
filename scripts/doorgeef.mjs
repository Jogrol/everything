// Geeft pagina's van de theaters en YouTube door aan Doek in de browser, alleen op deze computer: node scripts/doorgeef.mjs
import { createServer } from 'node:http'

const MAG = ['www.verkadefabriek.nl', 'www.theateraandeparade.nl', 'carre.nl', 'www.paradiso.nl', 'www.willem-twee.nl', 'www.melkweg.nl', 'www.ziggodome.nl', 'www.afaslive.nl', 'ekko.nl', 'dehelling.nl', 'app.ticketmaster.com', 'www.youtube.com']
const bewaard = new Map()
createServer(async (vraag, antwoord) => {
  antwoord.setHeader('access-control-allow-origin', '*')
  const url = new URL(vraag.url, 'http://localhost').searchParams.get('url') ?? ''
  try {
    const { protocol, host } = new URL(url)
    if (protocol !== 'https:' || !MAG.includes(host)) throw new Error('deze site niet')
    if (!bewaard.has(url)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000) })
      if (!r.ok) throw new Error(`gaf ${r.status}`)
      bewaard.set(url, await r.text())
    }
    antwoord.end(bewaard.get(url))
  } catch (e) {
    antwoord.writeHead(502).end(String(e.message))
  }
}).listen(8099, '127.0.0.1', () => console.log('Doorgeven op http://localhost:8099'))

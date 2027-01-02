// Haalt de nieuwste trailers op van een paar YouTube-kanalen: npm run trailers
// De lijst in .uit/trailers.json groeit bij elke keer en staat niet in git.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { haalTrailers, type Trailer } from '../packages/shared/uit/trailers.ts'

const PAD = '.uit/trailers.json'
let oud: Trailer[] = []
try {
  oud = JSON.parse(readFileSync(PAD, 'utf8'))
} catch {}

const haal = async (url: string) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`YouTube gaf ${r.status}`)
  return r.text()
}

const { lijst, mislukt } = await haalTrailers(haal, oud)
mkdirSync('.uit', { recursive: true })
writeFileSync(PAD, JSON.stringify(lijst, null, 1))
console.log(`${lijst.length} trailers in ${PAD}${mislukt.length ? `, niet gelukt: ${mislukt.join(', ')}` : ''}`)
if (mislukt.length) process.exitCode = 1

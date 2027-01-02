// Haalt cabaret en concerten op, hooguit één keer per dag per theater: npm run uit
// De lijst komt in .uit/agenda.json en staat niet in git: het is informatie van de theaters, voor eigen gebruik.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { komend, werkBij, type Bewaard } from '../packages/shared/uit/agenda.ts'
import { PROGRAMMA } from '../packages/shared/uit/bronnen.ts'

const PAD = '.uit/agenda.json'
let oud: Bewaard = {}
try {
  oud = JSON.parse(readFileSync(PAD, 'utf8'))
} catch {}

/** Rustig aan: per site één verzoek tegelijk, met een kleine pauze. */
const haal = async (url: string) => {
  await new Promise((r) => setTimeout(r, 300))
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`${new URL(url).host} gaf ${r.status}`)
  return r.text()
}

const nieuw = await werkBij(PROGRAMMA, oud, haal)
mkdirSync('.uit', { recursive: true })
writeFileSync(PAD, JSON.stringify(nieuw, null, 1))
for (const b of PROGRAMMA) console.log(`${b.zaal}: ${nieuw[b.id].lijst.length} data${nieuw[b.id].fout ? `, lezen mislukt (${nieuw[b.id].fout}), vorige lijst gehouden` : ''}`)
console.log(`Samen ${komend(nieuw).length} avonden die nog komen, in ${PAD}`)
if (PROGRAMMA.some((b) => nieuw[b.id].fout)) process.exitCode = 1

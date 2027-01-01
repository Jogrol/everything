import { isoVan, maandag, plus, vandaag, verschil, weekNummer } from '../garmin/datum'
import type { Sport } from '../garmin/vormen'
import { soortNaam } from './tekst'

export interface Week {
  /** De maandag. */
  id: string
  nr: number
  km: number
  lijst: Sport[]
}

/** De sport waarvan de kilometers tellen: waar je de laatste drie maanden het vaakst afstand mee maakte. Fiets en loop bij elkaar zegt niets. */
export function hoofdsport(sporten: Sport[], nu = Date.now()) {
  const keer = new Map<string, number>()
  const met = sporten.filter((s) => s.afstand)
  const recent = met.filter((s) => nu - s.start < 92 * 86400_000)
  for (const s of recent.length ? recent : met) keer.set(soortNaam(s.soort), (keer.get(soortNaam(s.soort)) ?? 0) + 1)
  return [...keer].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Van nu terug tot de eerste activiteit, minstens negen weken. De nieuwste voorop. */
export function weken(sporten: Sport[], sport: string | null, nu = vandaag()): Week[] {
  const deze = maandag(nu)
  const eerste = sporten.length ? maandag(isoVan(sporten[sporten.length - 1]!.start)) : deze
  const n = Math.max(9, Math.round(verschil(eerste, deze) / 7) + 1)
  const uit = Array.from({ length: n }, (_, i): Week => {
    const id = plus(deze, -7 * i)
    return { id, nr: weekNummer(id), km: 0, lijst: [] }
  })
  for (const s of sporten) {
    const w = uit[Math.round(verschil(maandag(isoVan(s.start)), deze) / 7)]
    if (!w) continue
    w.lijst.push(s)
    if (s.afstand && soortNaam(s.soort) === sport) w.km += s.afstand / 1000
  }
  return uit
}

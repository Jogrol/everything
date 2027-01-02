import { plain } from '@mini/shared/agent/find'
import type { Tip } from './ontdek'

/** Waar je over een album kunt lezen. Ook een klassieker zonder recensie in de feeds krijgt zo een artikel. */
export interface Leesplek {
  /** Leeg als we niets vonden en de link een zoekopdracht is. */
  bron: string
  link: string
}

/** Vraagt Wikipedia om artikelen over dit album, met een regel uitleg erbij waaraan we zien of het klopt. */
export const artikelVraag = (titel: string, artiest: string) =>
  `https://en.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=0&gsrlimit=5&prop=info%7Cdescription&inprop=url&gsrsearch=${encodeURIComponent(`${kern(titel)} ${artiest.split(', ')[0]} album`)}`

/** Spotify zet er vaak "(Remastered)" of "- Deluxe" achter. */
const kern = (titel: string) => titel.replace(/\s+[([].*$/, '').replace(/\s+-\s+.*$/, '') || titel

/** Alleen het artikel over dit album zelf: de naam klopt, en de uitleg noemt een album van deze artiest. */
export function kiesArtikel(antwoord: unknown, titel: string, artiest: string): string | null {
  const paginas = Object.values((antwoord as { query?: { pages?: Record<string, { title?: string; description?: string; fullurl?: string }> } })?.query?.pages ?? {})
  const wie = artiest.split(', ').map(plain)
  const raak = paginas.find((p) => {
    const uitleg = ` ${plain(p.description ?? '')} `
    return plain(kern(p.title ?? '')) === plain(kern(titel)) && / (album|ep|soundtrack|mixtape) /.test(uitleg) && wie.some((n) => n && uitleg.includes(` ${n} `)) && /^https:\/\/en\.wikipedia\.org\//.test(p.fullurl ?? '')
  })
  return raak?.fullurl ?? null
}

/** Er is altijd iets te lezen: de gevonden stukken, of anders een zoekopdracht. */
export const leesplekken = (t: Pick<Tip, 'lees' | 'titel' | 'artiest'>): Leesplek[] =>
  t.lees.length ? t.lees : [{ bron: '', link: `https://www.google.com/search?q=${encodeURIComponent(`${kern(t.titel)} ${t.artiest} album recensie`)}` }]

export const leesLabel = ({ bron }: Leesplek) => (!bron ? 'Zoek een recensie' : bron === 'Wikipedia' ? 'Lees op Wikipedia' : `Lees bij ${bron}`)

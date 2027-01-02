import { isoDate, longDate, monthName, parseIso, shift, weekdayName } from '@mini/shared/todos/dates'
import { hoofdletter, uur } from './dag'

export interface Gelezen {
  /** De tekst zonder dag en tijd. */
  titel: string
  dag?: string
  /** Minuten na middernacht. */
  begin?: number
  duur?: number
  heel?: boolean
}

const MAANDEN = Array.from({ length: 12 }, (_, i) => monthName(i))
const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
const los = (kern: string) => new RegExp(`(?:^|\\s)${kern}(?=\\s|,|$)`, 'i')
const TIJD = '([01]?\\d|2[0-3])(?:[:.]([0-5]\\d))'
const klok = (u?: string, m?: string) => Number(u) * 60 + Number(m ?? 0)

/** Haalt dag en tijd uit wat je typt: "Eten met Noor vrijdag 19:00", "Kapper 12 januari van 14 tot 15 uur". */
export function lees(tekst: string, vandaag: string): Gelezen {
  const uit: Gelezen = { titel: tekst }
  let rest = tekst
  const pak = (vorm: RegExp) => {
    const gevonden = rest.match(vorm)
    if (gevonden) rest = rest.replace(gevonden[0], ' ')
    return gevonden
  }

  const datum = pak(los(`(?:op\\s+)?(?:(?:${DAGEN.join('|')})\\s+)?([12]?\\d|3[01])\\s+(${MAANDEN.map((m) => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|').replace('maa(?:rt)?', '(?:maart|mrt)')})`))
  if (datum) {
    const maand = MAANDEN.findIndex((m) => m.slice(0, 3) === datum[2]!.toLowerCase().replace('mrt', 'maart').slice(0, 3))
    const jaar = parseIso(vandaag).getFullYear()
    const op = (j: number) => isoDate(new Date(j, maand, Number(datum[1]), 12))
    uit.dag = op(jaar) < vandaag ? op(jaar + 1) : op(jaar)
  } else {
    const dag = pak(los(`(?:op\\s+|aanstaande\\s+|a\\.?s\\.?\\s+)?(vandaag|vanavond|morgen|overmorgen|${DAGEN.join('|')})`))?.[1]?.toLowerCase()
    const over = { vandaag: 0, vanavond: 0, morgen: 1, overmorgen: 2 }[dag ?? '']
    if (over !== undefined) uit.dag = shift(vandaag, over)
    else if (dag) uit.dag = Array.from({ length: 7 }, (_, i) => shift(vandaag, i + 1)).find((d) => weekdayName(d) === dag)
  }

  // Met een streepje alleen als er minuten bij staan: "2-3 personen" is geen tijd
  const reeks =
    pak(los('(?:van\\s+)?([01]?\\d|2[0-3])(?:[:.]([0-5]\\d))?(?:\\s*uur)?\\s+tot\\s+([01]?\\d|2[0-4])(?:[:.]([0-5]\\d))?(?:\\s*uur)?')) ?? pak(los(`${TIJD}\\s*[-–]\\s*${TIJD}`))
  if (reeks) {
    uit.begin = klok(reeks[1], reeks[2])
    const eind = klok(reeks[3], reeks[4])
    uit.duur = eind > uit.begin ? eind - uit.begin : eind + 1440 - uit.begin
  } else {
    const half = pak(los('(?:om\\s+)?half\\s+([1-9]|1[0-2])'))
    const tijd = half ?? pak(los(`(?:om\\s+)?${TIJD}(?:\\s*uur)?`)) ?? pak(los('(?:om\\s+)?([01]?\\d|2[0-3])\\s*uur')) ?? pak(los('om\\s+([01]?\\d|2[0-3])'))
    if (half) uit.begin = Number(half[1]) * 60 - 30 + (Number(half[1]) < 9 ? 720 : 0)
    else if (tijd) uit.begin = klok(tijd[1], tijd[2])
  }
  if (uit.begin === undefined && pak(los('(?:de\\s+)?hele\\s+dag'))) uit.heel = true

  uit.titel = rest.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '')
  return uit
}

/** Wat er uit de tekst is gehaald, om te laten zien dat het begrepen is. */
export function begrepen(g: Gelezen, dag: string) {
  if (!g.dag && g.begin === undefined && !g.heel) return ''
  const tijd = g.heel ? ', hele dag' : g.begin === undefined ? '' : g.duur ? `, ${uur(g.begin)} tot ${uur(g.begin + g.duur)}` : ` om ${uur(g.begin)}`
  return hoofdletter(longDate(dag)) + tijd
}

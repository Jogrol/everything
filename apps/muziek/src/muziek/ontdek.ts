import { plain } from '@mini/shared/agent/find'
import type { Album } from '../spotify/vormen'
import type { Leesplek } from './artikel'
import { SAMEN, sleutel, type Vermelding } from './recensies'

/** De pagina Ontdek: twintig albums van buiten je eigen kast. Hier staan alleen de regels. */
export type Vak = 'besproken' | 'hip' | 'vroeger'
export const VAKKEN: [Vak, string, string][] = [
  ['besproken', 'Besproken', 'Waar nu over geschreven wordt, het dichtst bij jouw smaak voorop.'],
  ['hip', 'Nieuw en eigenwijs', 'Tips van 3voor12 en de indiesites, los van wat je al luistert.'],
  ['vroeger', 'Van vroeger', 'Oude albums van artiesten die je nog niet hebt.'],
]
export const PLEK: Record<Vak, number> = { besproken: 8, hip: 6, vroeger: 6 }
/** Zoveel komen er om de twee dagen bij. De rest blijft nog even staan. */
export const ERBIJ: Record<Vak, number> = { besproken: 3, hip: 2, vroeger: 2 }
/** Een uur speling, zodat een vast moment op de dag niet steeds opschuift. */
export const OM_DE = 47 * 3_600_000
/** Zoveel albums onthouden we om ze niet nog eens te laten zien. */
export const MAX_GEHAD = 1000
const OUD_JAREN = 10

export interface Tip extends Album {
  vak: Vak
  waarom: string
  lees: Leesplek[]
  /** We hebben al gekeken of Wikipedia er een artikel over heeft. */
  gezocht?: boolean
  /** Wanneer hij op de pagina kwam. */
  op: number
}
export interface Voorraad {
  /** Laatste keer aangevuld. */
  gevuld: number
  tips: Tip[]
  /** Alles wat er ooit stond, nieuwste eerst. */
  gehad: string[]
  /** Laatste keer dat je de pagina opende. */
  bekeken: number
}

/** Een album waar een of meer sites over schreven, met wat het met jou te maken heeft. */
export interface Kandidaat {
  artiest: string
  titel: string | null
  bronnen: { bron: string; link: string }[]
  op: number
  terug: boolean
  /** De artiest zelf zit in je likes. */
  eigen: boolean
  /** Iemand uit je likes die in het stuk genoemd wordt, en waar. */
  via: { naam: string; bron: string } | null
  punten: number
}

const lid = (naam: string, tekst: string) => {
  const i = tekst.indexOf(naam)
  return i >= 0 && !/[\p{L}\p{N}]/u.test(tekst[i - 1] ?? ' ') && !/[\p{L}\p{N}]/u.test(tekst[i + naam.length] ?? ' ')
}

/** Voegt vermeldingen van hetzelfde album samen en kijkt op de telefoon zelf of er iemand uit je likes in voorkomt. */
export function weeg(vermeldingen: Vermelding[], mijn: string[]): Kandidaat[] {
  const eigen = new Map(mijn.map((n) => [plain(n), n]))
  // Korte namen als Air of Low zijn ook gewone woorden; die tellen alleen als trefwoord
  const zoekbaar = mijn.filter((n) => n.length >= 6 || n.includes(' '))
  const op = new Map<string, Kandidaat>()
  for (const v of vermeldingen) {
    const namen = v.artiest.split(SAMEN)
    const zelf = new Set(namen.map(plain))
    const via = v.genoemd.map((g) => eigen.get(plain(g))).find((n) => n && !zelf.has(plain(n))) ?? zoekbaar.find((n) => !zelf.has(plain(n)) && lid(n, v.tekst))
    const k = op.get(sleutel(v.artiest, v.titel)) ?? { artiest: v.artiest, titel: v.titel, bronnen: [], op: 0, terug: false, eigen: namen.length === 1 && eigen.has(plain(v.artiest)), via: null, punten: 0 }
    if (!k.bronnen.some((b) => b.bron === v.bron)) k.bronnen.push({ bron: v.bron, link: v.link })
    k.op = Math.max(k.op, v.op)
    k.terug ||= !!v.terug
    if (via) k.via ??= { naam: via, bron: v.bron }
    k.punten = (k.eigen ? 3 : 0) + (k.via ? 3 : 0) + (k.bronnen.length - 1) * 2
    op.set(sleutel(v.artiest, v.titel), k)
  }
  return [...op.values()]
}

/** Om en om een tip per site, de nieuwste eerst, zodat één drukke site niet alles vult. */
export function omEnOm(lijst: Kandidaat[]): Kandidaat[] {
  const per = new Map<string, Kandidaat[]>()
  for (const k of [...lijst].sort((a, b) => b.op - a.op)) per.set(k.bronnen[0]!.bron, [...(per.get(k.bronnen[0]!.bron) ?? []), k])
  const rijen = [...per.values()]
  return Array.from({ length: Math.max(0, ...rijen.map((r) => r.length)) }, (_, i) => rijen.flatMap((r) => r[i] ?? [])).flat()
}

export function verdeel(alle: Kandidaat[]): Record<Vak, Kandidaat[]> {
  const nieuw = alle.filter((k) => !k.terug)
  const raak = nieuw.filter((k) => k.punten > 0).sort((a, b) => b.punten - a.punten || b.op - a.op)
  const rest = omEnOm(nieuw.filter((k) => k.punten === 0))
  // Is er weinig dat bij je past, dan vullen andere besprekingen aan; de nieuwste blijven voor hip
  return { besproken: [...raak, ...rest.slice(PLEK.hip * 2), ...rest.slice(0, PLEK.hip * 2)], hip: rest, vroeger: alle.filter((k) => k.terug && !k.eigen).sort((a, b) => b.op - a.op) }
}

/** Een heruitgave of een terugblik hoort bij vroeger, ook als een site hem als nieuw bespreekt. */
export const isVroeger = (jaar: string, nu: Date) => !!jaar && nu.getFullYear() - Number(jaar) >= OUD_JAREN

const en = (namen: string[]) => (namen.length < 2 ? (namen[0] ?? '') : `${namen.slice(0, -1).join(', ')} en ${namen.at(-1)}`)
export function waarom(k: Kandidaat, jaar: string, vak: Vak) {
  const sites = k.bronnen.map((b) => b.bron)
  if (vak === 'vroeger') return sites.length ? `${en(sites)} ${sites.length > 1 ? 'blikken' : 'blikt'} terug` : `Klassieker uit ${jaar}`
  if (k.eigen) return `Artiest uit je likes, besproken door ${en(sites)}`
  if (k.via) return `${k.via.bron} noemt ${k.via.naam}, uit je likes`
  return `${sites.length > 1 ? 'Besproken door' : 'Tip van'} ${en(sites)}`
}

/** Hoeveel er in elk vak bij moeten: een handvol, of meer als er plekken leeg zijn. */
export const nodig = (tips: Tip[]): Record<Vak, number> =>
  Object.fromEntries(VAKKEN.map(([v]) => [v, Math.max(ERBIJ[v], PLEK[v] - tips.filter((t) => t.vak === v).length)])) as Record<Vak, number>

/** Nieuwe voorop; wat het langst staat maakt plaats. Komt er niets bij, dan blijft alles staan. */
export const voegToe = (oud: Tip[], nieuw: Tip[]): Tip[] => VAKKEN.flatMap(([v]) => [...nieuw, ...oud].filter((t) => t.vak === v).slice(0, PLEK[v]))

/** Schreef er later nog een site over een album dat er al staat, dan komt die link erbij. */
export const metNieuweStukken = (tips: Tip[], alle: Kandidaat[]): Tip[] => {
  const op = new Map(alle.map((k) => [sleutel(k.artiest, k.titel), k.bronnen]))
  return tips.map((t) => {
    const erbij = (op.get(sleutel(t.artiest, t.titel)) ?? []).filter((b) => !t.lees.some((l) => l.bron === b.bron))
    return erbij.length ? { ...t, lees: [...erbij, ...t.lees] } : t
  })
}

export function aangevuld(nu: Date, gevuld: number, nieuw: number) {
  const dagen = Math.round((new Date(nu).setHours(0, 0, 0, 0) - new Date(gevuld).setHours(0, 0, 0, 0)) / 86_400_000)
  const wanneer = dagen <= 0 ? 'Vandaag' : dagen === 1 ? 'Gisteren' : `${dagen} dagen geleden`
  return nieuw ? `${wanneer} aangevuld met ${nieuw} ${nieuw === 1 ? 'album' : 'albums'}` : `${wanneer} aangevuld`
}

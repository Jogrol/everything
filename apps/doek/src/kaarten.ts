import type { Trailer } from '@mini/shared/uit/trailers'
import type { Voorstelling } from '@mini/shared/uit/types'

/** Van losse avonden en trailers naar kaarten, en de volgorde waarin je ze tegenkomt. Zonder React, zodat de tests erbij kunnen. */
export interface Avond {
  /** Nederlandse tijd zonder zone: 2027-01-20T20:15. Alleen de dag als de tijd nog niet bekend is. */
  start: string
  status: Voorstelling['status']
  /** De pagina van deze avond, als die een eigen pagina heeft. */
  link?: string
}
export interface AvondKaart {
  soort: 'cabaret' | 'concert'
  id: string
  titel: string
  regel: string
  beeld?: string
  midden?: string
  zaal: string
  stad: string
  link: string
  avonden: Avond[]
}
export interface TrailerKaart {
  soort: 'trailer'
  id: string
  titel: string
  regel: string
  beeld: string
  /** Het id bij YouTube. */
  video: string
  /** Dag waarop hij op YouTube kwam. */
  dag: string
  link: string
}
export type Kaart = AvondKaart | TrailerKaart
export type Tab = 'voorjou' | 'trailers' | 'cabaret' | 'concert'

/** Drie beelden uit de film zelf, zonder de titel die op het grote plaatje staat. Het middelste beeld eerst. */
export const scenes = (video: string) => [2, 1, 3].map((n) => `https://i.ytimg.com/vi/${video}/maxres${n}.jpg`)

const DAGEN = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
const delen = (iso: string) => iso.slice(0, 10).split('-').map(Number) as [number, number, number]
export const plusDagen = (iso: string, n: number) => {
  const [j, m, d] = delen(iso)
  return new Date(Date.UTC(j, m - 1, d + n)).toISOString().slice(0, 10)
}
const weekdag = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).getUTCDay()

/** 'vandaag', 'morgen' of 'wo 20 jan'; met het jaartal erbij als het niet dit jaar is. */
export function dagNaam(iso: string, vandaag: string) {
  const dag = iso.slice(0, 10)
  if (dag === vandaag) return iso.slice(11) >= '18' ? 'vanavond' : 'vandaag'
  if (dag === plusDagen(vandaag, 1)) return 'morgen'
  const [j, m, d] = delen(iso)
  return `${DAGEN[weekdag(iso)]} ${d} ${m === 3 ? 'mrt' : MAANDEN[m - 1]!.slice(0, 3)}${j === Number(vandaag.slice(0, 4)) ? '' : ` ${j}`}`
}
export const tijd = (iso: string) => iso.slice(11, 16)
/** 'wo 20 jan om 20:15', of alleen de dag. */
export const wanneer = (iso: string, vandaag: string) => dagNaam(iso, vandaag) + (tijd(iso) && ` om ${tijd(iso)}`)
export const hoofdletter = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** 'Naam - Titel' wordt 'Naam: Titel', en een naam die er twee keer staat komt er één keer in. */
export function titelVan(ruw: string) {
  const i = ruw.indexOf(' - ')
  if (i < 0) return ruw
  const [naam, rest] = [ruw.slice(0, i).trim(), ruw.slice(i + 3).trim()]
  return rest.toLowerCase().startsWith(naam.toLowerCase()) ? rest : `${naam}: ${rest}`
}

/** Eén kaart per voorstelling per zaal, met alle avonden. De lijst staat al op datum. */
export function avondKaarten(lijst: readonly Voorstelling[]): AvondKaart[] {
  const kaarten = new Map<string, AvondKaart>()
  for (const v of lijst) {
    const soort = v.soort === 'concert' ? 'concert' : 'cabaret'
    // Een vast concert heeft elke keer een eigen pagina, een voorstelling niet. De regel telt niet mee: die verandert als het uitverkoopt
    const id = soort === 'concert' ? `k:${v.zaal}:${v.titel}`.toLowerCase() : `c:${v.link}`
    const k = kaarten.get(id)
    // Hetzelfde concert kan via twee zalen binnenkomen
    if (k?.avonden.some((a) => a.start === v.start)) continue
    if (k) k.avonden.push({ start: v.start, status: v.status, link: v.link })
    else kaarten.set(id, { soort, id, titel: titelVan(v.titel), regel: v.regel || `${soort === 'concert' ? 'Concert' : 'Cabaret'} in ${v.zaal}.`, beeld: v.beeld, midden: v.midden, zaal: v.zaal, stad: v.stad, link: v.link, avonden: [{ start: v.start, status: v.status, link: v.link }] })
  }
  // De knop gaat naar de eerste avond waar nog kaartjes voor zijn
  return [...kaarten.values()].map((k) => ({ ...k, link: k.avonden.find((a) => a.status !== 'uit')?.link ?? k.link }))
}

export function trailerKaart(t: Trailer): TrailerKaart {
  const [, m, d] = delen(t.dag)
  return { soort: 'trailer', id: `t:${t.id}`, titel: t.titel, regel: `Trailer van ${d} ${MAANDEN[m - 1]}, op het kanaal van ${t.kanaal}.`, beeld: t.beeld, video: t.id, dag: t.dag, link: `https://www.youtube.com/watch?v=${t.id}` }
}

/** Wat je nog niet zag eerst, daarna wat het langst geleden is. `gezien` staat van oud naar nieuw. */
export function versEerst<K extends { id: string }>(kaarten: readonly K[], gezien: readonly string[]): K[] {
  const plek = new Map(gezien.map((id, i) => [id, i]))
  return [...kaarten].sort((a, b) => (plek.get(a.id) ?? -1) - (plek.get(b.id) ?? -1))
}

/** Om en om, `voor` begint; is de ene op, dan alleen nog de andere. */
export function meng(voor: readonly Kaart[], na: readonly Kaart[]): Kaart[] {
  const uit: Kaart[] = []
  for (let i = 0; i < Math.max(voor.length, na.length); i++) {
    if (voor[i]) uit.push(voor[i]!)
    if (na[i]) uit.push(na[i]!)
  }
  return uit
}

export interface Bronnen {
  avonden: readonly AvondKaart[]
  trailers: readonly TrailerKaart[]
  gezien: readonly string[]
}
export const opDatum = (tab: Tab): tab is AvondKaart['soort'] => tab === 'cabaret' || tab === 'concert'
/** De rij van een tabblad, één keer rond. Cabaret en concerten staan op datum, de andere beginnen met wat je nog niet zag. */
export function rijVan(tab: Tab, { avonden, trailers, gezien }: Bronnen): Kaart[] {
  const van = (soort: AvondKaart['soort']) => avonden.filter((k) => k.soort === soort)
  if (opDatum(tab)) return van(tab)
  const vers = versEerst(trailers, gezien)
  return tab === 'trailers' ? vers : meng(vers, meng(versEerst(van('cabaret'), gezien), versEerst(van('concert'), gezien)))
}

/** Nieuwe gegevens terwijl je kijkt: wat je al langs had blijft liggen, de rest schikt zich erachter. */
export function schuifIn(nu: readonly Kaart[], index: number, nieuw: readonly Kaart[]): Kaart[] {
  const vast = nu.slice(0, index + 1)
  const ids = new Set(vast.map((k) => k.id))
  return [...vast, ...nieuw.filter((k) => !ids.has(k.id))]
}

export const PERIODES = [
  ['week', 'Komende week'],
  ['maand', 'Komende maand'],
  ['kwartaal', 'Drie maanden'],
  ['alles', 'Alles'],
] as const
export type Periode = (typeof PERIODES)[number][0]
const LENGTE: Record<Periode, number> = { week: 7, maand: 31, kwartaal: 92, alles: 9999 }
export interface Regel {
  kaart: AvondKaart
  avonden: Avond[]
}
export const SOORT = { cabaret: 'Cabaret', concert: 'Concert' } as const
/** Wat er in een stad speelt, op de eerste avond binnen de periode. */
export function inDeStad(kaarten: readonly AvondKaart[], stad: string, periode: Periode, vandaag: string): Regel[] {
  const tot = plusDagen(vandaag, LENGTE[periode])
  return kaarten
    .filter((k) => k.stad === stad)
    .map((kaart) => ({ kaart, avonden: kaart.avonden.filter((a) => a.start.slice(0, 10) < tot) }))
    .filter((r) => r.avonden.length)
    .sort((a, b) => a.avonden[0]!.start.localeCompare(b.avonden[0]!.start))
}

/** Zoals de zaal het zegt: uitverkocht is het pas als elke avond vol zit. */
export const kaartjes = (avonden: readonly Avond[]) => (avonden.every((a) => a.status === 'uit') ? 'Uitverkocht' : avonden.length === 1 && avonden[0]!.status === 'bijna' ? 'Laatste kaarten' : 'Kaartjes')

/** Het moment zelf, ook als de telefoon in een andere tijdzone staat. */
export function moment(start: string) {
  const alsUtc = Date.parse(`${start}:00Z`)
  const uur = (ms: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(ms).map((d) => [d.type, d.value]))
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`)
  }
  return new Date(alsUtc - (uur(alsUtc) - alsUtc))
}

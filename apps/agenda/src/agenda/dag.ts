import { addDays, isoDate, longDate, parseIso, shortDate, shift, weekdayName } from '@mini/shared/todos/dates'
import { antwoorden, type Antwoord, type RuweAgenda, type RuweKeer } from './vormen'

/** Hoe een dag eruitziet. Zonder React en zonder telefoon, zodat alles te testen is. */
export interface Agenda {
  id: string
  naam: string
  groep: 'Google Agenda' | 'Outlook' | 'Andere agenda’s'
  /** Alleen in een agenda van Google zet deze app iets neer; de rest lees je. */
  schrijfbaar: boolean
  hoofd: boolean
  eigenaar: string
  /** Het account op de telefoon waar de agenda bij hoort. */
  account: string
  /** Staat in de bron-app uit, dus hier eerst ook. */
  eerstUit: boolean
}
export interface Afspraak {
  /** Van één keer: nummer en moment. */
  sleutel: string
  id: string
  /** Het begin zoals de telefoon het telt; daarmee wijs je één keer uit een reeks aan. */
  moment: number
  begin: number
  eind: number
  heel: boolean
  titel: string
  plek: string
  notitie: string
  gesprek: string | null
  agenda: Agenda
  herhaalt: boolean
  uitReeks: boolean
  /** Iemand anders vroeg je erbij. */
  uitnodiging: boolean
  antwoord: Antwoord | null
  vrij: boolean
  magWijzigen: boolean
}

const zelfde = (a: string | null, b: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

export function maakAgenda(r: RuweAgenda): Agenda {
  const google = r.soort === 'com.google'
  const outlook = /outlook|exchange|microsoft/i.test(r.soort ?? '')
  const naam = r.naam?.trim() || r.account || 'Agenda'
  return {
    id: r.id,
    // Google noemt je eigen agenda naar je mailadres
    naam: google && (r.hoofd || zelfde(r.eigenaar, r.account)) && naam.includes('@') ? 'Eigen' : naam,
    groep: google ? 'Google Agenda' : outlook ? 'Outlook' : 'Andere agenda’s',
    schrijfbaar: google && (r.toegang ?? 0) >= 500,
    hoofd: google && (r.hoofd || zelfde(r.eigenaar, r.account)),
    eigenaar: r.eigenaar ?? '',
    account: r.account ?? '',
    eerstUit: !r.zichtbaar,
  }
}

/** Middernacht hier, op de datum die in UTC is opgeschreven. */
const hier = (ms: number) => {
  const d = new Date(ms)
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).getTime()
}

/** Tekst uit een notitie; Outlook en Google sturen soms opmaak mee. */
export const schoon = (t: string | null) =>
  (t ?? '')
    .replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, '\n')
    .replace(/<(?!https?:)[a-z/!][^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** Het adres van een videogesprek, als dat ergens in de afspraak staat. */
export const gesprekIn = (...teksten: (string | null)[]) =>
  teksten.join(' ').match(/https:\/\/(?:teams\.(?:microsoft|live)\.com|meet\.google\.com|(?:[\w-]+\.)?zoom\.us)\/[^\s"'<>]+/i)?.[0].replace(/&amp;/g, '&') ?? null

export function maakAfspraak(r: RuweKeer, agenda: Agenda): Afspraak {
  // Ook van jou: wat je zelf in een gedeelde agenda zette, en wat Google zonder organisator bewaart
  const vanMij = !r.organisator || [agenda.eigenaar, agenda.account, 'unknownorganizer@calendar.google.com'].some((wie) => zelfde(r.organisator, wie))
  const antwoord = (Object.keys(antwoorden) as Antwoord[]).find((a) => antwoorden[a] === r.mijnAntwoord) ?? null
  return {
    sleutel: `${r.id}@${r.begin}`,
    id: r.id,
    moment: r.begin,
    begin: r.heel ? hier(r.begin) : r.begin,
    eind: r.heel ? Math.max(hier(r.eind), hier(r.begin + 86400000)) : r.eind,
    heel: r.heel,
    titel: r.titel?.trim() || 'Zonder naam',
    plek: r.plek?.trim() ?? '',
    notitie: schoon(r.notitie),
    gesprek: gesprekIn(r.plek, r.notitie),
    agenda,
    herhaalt: r.herhaalt,
    uitReeks: r.uitReeks,
    uitnodiging: agenda.schrijfbaar && !vanMij && (antwoord !== null || r.mijnAntwoord === 3),
    antwoord,
    vrij: r.vrij,
    magWijzigen: agenda.schrijfbaar && (vanMij || r.gastenMogen),
  }
}

export const dagVan = (a: Pick<Afspraak, 'begin'>) => isoDate(new Date(a.begin))
export const minuten = (ms: number) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes()
export const uur = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`
export const duur = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} uur${m % 60 ? ` ${m % 60}` : ''}`)
export const hoofdletter = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
/** Middernacht aan het begin van een dag. */
export const dagBegin = (iso: string) => parseIso(iso).setHours(0, 0, 0, 0)

/** Het deel van een afspraak dat op één dag valt, in minuten na middernacht. */
export interface Stuk {
  a: Afspraak
  van: number
  tot: number
  heel: boolean
}

export function opDag(afspraken: Afspraak[], iso: string): Stuk[] {
  const begin = dagBegin(iso)
  const eind = dagBegin(shift(iso, 1))
  return afspraken
    .filter((a) => a.begin < eind && (a.eind > begin || (a.begin === a.eind && a.begin >= begin)))
    .map((a) => {
      const van = a.begin <= begin ? 0 : minuten(a.begin)
      const tot = a.eind >= eind ? 1440 : minuten(a.eind)
      return { a, van, tot, heel: a.heel || (van === 0 && tot === 1440) }
    })
    .sort((x, y) => Number(y.heel) - Number(x.heel) || x.van - y.van || x.tot - y.tot)
}

export type Regel = { gat: number; om: number } | { stuk: Stuk }
/** Vanaf een uur vrij krijg je een plek om iets in te zetten. */
const GAT = 60

export interface Dagbeeld {
  titel: string
  eerst: Stuk | null
  /** "Over 20 min", "Nu bezig". */
  over: string
  lijst: Regel[]
  eerder: Stuk[]
  /** Wat er deze dag staat, zonder feestdagen en andere "vrije" dingen. */
  aantal: number
}

/** `nu`: minuten na middernacht als het vandaag is, anders null. */
export function dagbeeld(stukken: Stuk[], iso: string, nu: number | null): Dagbeeld {
  const heel = stukken.filter((s) => s.heel)
  const met = stukken.filter((s) => !s.heel)
  const straks = nu === null ? met : met.filter((s) => s.tot > nu || s.van >= nu)
  const eerder = nu === null ? [] : met.filter((s) => !straks.includes(s))
  const eerst = nu === null ? null : (straks.find((s) => !s.a.vrij) ?? null)
  const rest = straks.filter((s) => s !== eerst)
  const lijst: Regel[] = heel.map((stuk) => ({ stuk }))
  let bezet = eerst?.tot ?? null
  for (const stuk of rest) {
    if (bezet !== null && stuk.van - bezet >= GAT) lijst.push({ gat: stuk.van - bezet, om: bezet })
    lijst.push({ stuk })
    if (!stuk.a.vrij) bezet = Math.max(bezet ?? 0, stuk.tot)
  }
  const aantal = stukken.filter((s) => !s.a.vrij).length
  if (nu === null) return { titel: hoofdletter(weekdayName(iso)), eerst, over: '', lijst, eerder, aantal }
  if (!eerst) return { titel: heel.some((s) => !s.a.vrij) || eerder.length || rest.length ? 'Klaar voor vandaag' : 'Vandaag vrij', eerst, over: '', lijst, eerder, aantal }
  if (eerst.van > nu) return { titel: `Vrij tot ${uur(eerst.van)}`, eerst, over: `Over ${duur(eerst.van - nu)}`, lijst, eerder, aantal }
  // Wat er meteen op volgt hoort bij hetzelfde blok
  let klaar = eerst.tot
  for (const s of rest) if (!s.a.vrij && s.van <= klaar) klaar = Math.max(klaar, s.tot)
  return { titel: klaar >= 1440 ? 'Bezig tot morgen' : `Bezig tot ${uur(klaar)}`, eerst, over: 'Nu bezig', lijst, eerder, aantal }
}

/** Waar een tijd in de dagpil staat, van 0 (7 uur) tot 1 (23 uur). */
export const hoogte = (m: number) => Math.max(0, Math.min(1, (m - 420) / 960))

export const maandag = (iso: string) => shift(iso, -((parseIso(iso).getDay() + 6) % 7))
export const weekVan = (iso: string) => Array.from({ length: 7 }, (_, i) => isoDate(addDays(parseIso(maandag(iso)), i)))

/** Alle dagen van de maand waar deze dag in valt. */
export function maandVan(iso: string) {
  const d = parseIso(iso)
  return Array.from({ length: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() }, (_, i) => `${iso.slice(0, 7)}-${String(i + 1).padStart(2, '0')}`)
}

/** Eén of meer weken of maanden verder of terug: op de eerste dag ervan, of op vandaag als dat erin valt. */
export function verder(iso: string, stap: number, hele: 'week' | 'maand', vandaag: string) {
  const d = parseIso(iso)
  const eerste = hele === 'week' ? shift(maandag(iso), stap * 7) : isoDate(new Date(d.getFullYear(), d.getMonth() + stap, 1, 12))
  return (hele === 'week' ? weekVan(eerste) : maandVan(eerste)).includes(vandaag) ? vandaag : eerste
}

export interface Dagdeel {
  dag: string
  stukken: Stuk[]
}
/**
 * Alles in een week of maand, per dag. Wat al voorbij is staat apart. Iets van meer dagen komt er één keer in:
 * op de eerste dag die je ziet, of bij vandaag zolang het nog loopt.
 */
export function periode(afspraken: Afspraak[], dagen: string[], vandaag: string, nu: number) {
  const gehad = new Set<string>()
  const nieuw = (stukken: Stuk[]) => stukken.filter((s) => !gehad.has(s.a.sleutel) && gehad.add(s.a.sleutel))
  const vol = (delen: Dagdeel[]) => delen.filter((d) => d.stukken.length)
  const geweest = (s: Stuk) => !s.heel && s.tot <= nu && s.van < nu
  const nog = dagen.includes(vandaag) ? dagen.filter((d) => d >= vandaag) : dagen
  const komend = vol(nog.map((dag) => ({ dag, stukken: nieuw(opDag(afspraken, dag).filter((s) => dag !== vandaag || !geweest(s))) })))
  const eerder = vol(dagen.filter((d) => dagen.includes(vandaag) && d <= vandaag).map((dag) => ({ dag, stukken: nieuw(opDag(afspraken, dag)) })))
  return { komend, eerder }
}
export const tel = (delen: Dagdeel[]) => delen.reduce((n, d) => n + d.stukken.length, 0)

/** "11 t/m 17 januari", of "28 dec t/m 3 jan" */
export function weekNaam(iso: string) {
  const [van, tot] = [maandag(iso), shift(maandag(iso), 6)]
  const zonderDag = (t: string) => t.replace(/^\S+ /, '')
  return van.slice(0, 7) === tot.slice(0, 7) ? `${parseIso(van).getDate()} t/m ${zonderDag(longDate(tot))}` : `${zonderDag(shortDate(van))} t/m ${zonderDag(shortDate(tot))}`
}

/** Waar je tegelijk al bezig bent. */
export const tegelijk = (afspraken: Afspraak[], begin: number, eind: number, zonder?: string) =>
  afspraken.find((a) => !a.heel && !a.vrij && a.sleutel !== zonder && a.begin < eind && a.eind > begin) ?? null

export function wanneer(a: Afspraak) {
  const van = dagVan(a)
  const tot = isoDate(new Date(a.heel ? a.eind - 1 : a.eind))
  if (a.heel) return van === tot ? `${hoofdletter(longDate(van))}, hele dag` : `${hoofdletter(longDate(van))} tot en met ${longDate(tot)}`
  const t = (ms: number) => uur(minuten(ms))
  return van === tot || a.eind === dagBegin(tot) ? `${hoofdletter(longDate(van))}, ${t(a.begin)} tot ${t(a.eind)}` : `${hoofdletter(longDate(van))} ${t(a.begin)} tot ${longDate(tot)} ${t(a.eind)}`
}

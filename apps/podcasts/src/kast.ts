import { record } from '@mini/shared/lib/log'
import { createStore, useStore } from '@mini/shared/lib/store'
import { useMemo } from 'react'
import { zoekFeeds, type Gids } from './feed/apple'
import { leesFeed } from './feed/lees'
import { isNieuw, kortNaam, type Aflevering, type Podcast } from './model'
import { haal, vraag } from './net'
import { korten, lees, los, luister, maakt, nu, opgehaald, rij, schrijf, verschil, ververst, volg, zinnen, type Los } from './opslag'

/** De kast: wat je volgt en welke afleveringen daarbij horen. */

/** Afleveringen van wat je volgt, nieuwste eerst. */
export const afleveringen = createStore<Record<string, Aflevering[]>>(Object.fromEntries(Object.keys(volg.get()).map((id) => [id, lees<Aflevering[]>(`afl:${id}`, [])])))
/** Podcasts die je bekijkt zonder ze te volgen. Alleen zolang de app open is. */
export const bekeken = createStore<Record<string, { podcast: Podcast; lijst: Aflevering[] }>>({})
export const bezigMet = createStore(false)
/** Feeds die de laatste keer niet lukten. */
export const mislukt = createStore<string[]>([])

const VOOR_LATER = 120

function zetLijst(id: string, lijst: Aflevering[]) {
  afleveringen.set((n) => ({ ...n, [id]: lijst }))
  schrijf(`afl:${id}`, lijst)
}

/** Haalt een podcast op om te bekijken, met alles wat erin staat. */
export async function bekijk(feed: string, id = kortNaam(feed)) {
  const { podcast, afleveringen: lijst } = leesFeed(await haal(feed), feed, id, 1000)
  bekeken.set((n) => ({ ...n, [id]: { podcast, lijst } }))
  return { podcast, lijst }
}

/** Alles wat bij een podcast te vinden is, gevolgd of net bekeken. */
export function podcastVan(id: string): Podcast | undefined {
  return volg.get()[id] ?? bekeken.get()[id]?.podcast
}
export const lijstVan = (id: string) => bekeken.get()[id]?.lijst ?? afleveringen.get()[id] ?? []

export function vind(id: string | null | undefined): Los | undefined {
  if (!id) return
  const pod = id.split(':')[0]!
  const p = podcastVan(pod)
  const a = p && ((afleveringen.get()[pod] ?? []).find((x) => x.id === id) ?? bekeken.get()[pod]?.lijst.find((x) => x.id === id))
  return a ? { a, p: p! } : los.get()[id]
}

/** Bewaart de aflevering zelf, zodat hij blijft werken als je de podcast niet volgt of hij uit de feed verdwijnt. */
export function houd(id: string) {
  const v = vind(id)
  if (!v) return
  const { id: pid, naam, maker, over, feed, hoes } = v.p
  los.set((n) => ({ ...n, [id]: { a: v.a, p: { id: pid, naam, maker, over, feed, hoes } } }))
}
/** Ruimt op wat nergens meer voor nodig is. */
export function ruimOp() {
  const nodig = new Set([nu.get(), ...rij.get(), ...zinnen.get().map((z) => z.a), ...Object.keys(opgehaald.get()), ...Object.keys(maakt.get())])
  const over = Object.entries(los.get()).filter(([id]) => nodig.has(id))
  if (over.length !== Object.keys(los.get()).length) los.set(Object.fromEntries(over))
  const bekend = new Set([...nodig, ...Object.values(afleveringen.get()).flatMap((l) => l.map((a) => a.id))])
  const grens = Date.now() - 400 * 86_400_000
  const bij = Object.entries(luister.get()).filter(([id, l]) => bekend.has(id) || l.om > grens)
  if (bij.length !== Object.keys(luister.get()).length) luister.set(Object.fromEntries(bij))
  for (const s of [korten, verschil] as { get: () => Record<string, unknown>; set: (v: never) => void }[]) {
    const e = Object.entries(s.get())
    const blijft = e.filter(([id]) => bekend.has(id) || luister.get()[id])
    if (blijft.length !== e.length) s.set(Object.fromEntries(blijft) as never)
  }
}

export async function volgPodcast(keus: { id?: string; feed?: string }) {
  const feed = keus.feed ?? podcastVan(keus.id ?? '')?.feed
  if (!feed) throw new Error('Deze podcast heeft geen open adres')
  const id = kortNaam(feed)
  if (volg.get()[id]) return volg.get()[id]!
  const hier = bekeken.get()[id] ?? (await bekijk(feed))
  zetLijst(id, hier.lijst.slice(0, VOOR_LATER))
  volg.set((n) => ({ ...n, [id]: { ...hier.podcast, sinds: Date.now(), auto: false } }))
  return volg.get()[id]!
}

/** Geeft terug hoe je het weer ongedaan maakt. */
export function volgNiet(id: string) {
  const was = volg.get()
  const lijst = afleveringen.get()[id] ?? []
  for (const a of lijst) if (rij.get().includes(a.id) || nu.get() === a.id || zinnen.get().some((z) => z.a === a.id)) houd(a.id)
  if (was[id]) bekeken.set((n) => ({ ...n, [id]: n[id] ?? { podcast: was[id]!, lijst } }))
  volg.set(({ [id]: _, ...rest }) => rest)
  schrijf(`afl:${id}`, null)
  return () => {
    zetLijst(id, lijst)
    volg.set(was)
  }
}

export const zetAuto = (id: string, auto: boolean) => volg.set((n) => (n[id] ? { ...n, [id]: { ...n[id], auto } } : n))

async function ververEen(id: string) {
  const p = volg.get()[id]
  if (!p) return
  const r = await vraag(p.feed, { kop: p.merk && afleveringen.get()[id]?.length ? { 'If-None-Match': p.merk } : {} })
  if (r.status === 304) return
  if (r.status !== 200) throw new Error(`gaf ${r.status}`)
  const { podcast, afleveringen: lijst } = leesFeed(r.tekst, p.feed, id, VOOR_LATER)
  // Intussen gestopt met volgen: dan niets terugzetten
  if (!volg.get()[id]) return
  zetLijst(id, lijst)
  const ids = new Set(lijst.map((a) => a.id))
  bekeken.set((n) => (n[id] ? { ...n, [id]: { podcast, lijst: [...lijst, ...n[id].lijst.filter((a) => !ids.has(a.id))] } } : n))
  volg.set((n) => ({ ...n, [id]: { ...n[id]!, ...podcast, merk: r.kop.get('etag') ?? undefined } }))
}

let bezig: Promise<void> | null = null
/** Kijkt bij alles wat je volgt of er iets nieuws is, hoogstens elk kwartier tenzij je het vraagt. */
export function ververs(altijd = false): Promise<void> {
  if (bezig) return bezig
  const ids = Object.keys(volg.get())
  if (!ids.length || (!altijd && Date.now() - ververst.get() < 15 * 60_000)) return Promise.resolve()
  bezigMet.set(true)
  const fout: string[] = []
  const over = [...ids]
  const werker = async () => {
    for (let id = over.shift(); id; id = over.shift()) {
      try {
        await ververEen(id)
      } catch (e) {
        fout.push(id)
        record('feed mislukt', `${volg.get()[id]?.naam}: ${String(e)}`)
      }
    }
  }
  bezig = Promise.all([werker(), werker(), werker(), werker()])
    .then(() => {
      mislukt.set(fout)
      if (fout.length < ids.length) ververst.set(Date.now())
      ruimOp()
    })
    .finally(() => {
      bezig = null
      bezigMet.set(false)
    })
  return bezig
}

export const plek = (id: string) => luister.get()[id]?.p ?? 0
export const isGehoord = (id: string) => !!luister.get()[id]?.klaar
export const duurVan = (a: Aflevering) => luister.get()[a.id]?.d || a.duur
/** Wat er nog te horen is, in seconden bij gewone snelheid. */
export const restVan = (a: Aflevering) => Math.max(0, duurVan(a) - (isGehoord(a.id) ? duurVan(a) : plek(a.id)))

export function zetGehoord(ids: string[], klaar: boolean) {
  const was = luister.get()
  luister.set((n) => ({ ...n, ...Object.fromEntries(ids.map((id) => [id, { ...n[id], p: 0, klaar, om: Date.now() }])) }))
  return () => luister.set((n) => ({ ...n, ...Object.fromEntries(ids.map((id) => [id, was[id] ?? { p: 0, om: Date.now() }])) }))
}

export function nieuweLijst() {
  const gevolgd = volg.get()
  const gehoord = luister.get()
  const uit: Aflevering[] = []
  for (const [id, lijst] of Object.entries(afleveringen.get())) {
    const p = gevolgd[id]
    if (!p) continue
    lijst.forEach((a, i) => {
      const l = gehoord[a.id]
      if (!l?.klaar && isNieuw(a, i, p.sinds, !!l && l.p > 30)) uit.push(a)
    })
  }
  return uit.sort((a, b) => b.om - a.om)
}
/** Alles wat nieuw is, nieuwste eerst, zonder wat er nu op staat. */
export function useNieuw() {
  const [v, a, l, id] = [useStore(volg), useStore(afleveringen), useStore(luister), useStore(nu)]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => nieuweLijst().filter((x) => x.id !== id), [v, a, l, id])
}

/** Van een plek in de gids naar een podcast met een open adres. */
export async function feedVan(g: Gids) {
  const feed = g.feed ?? (await zoekFeeds(haal, [g.id]))[0]?.feed
  if (!feed) throw new Error('Deze podcast staat alleen bij Apple')
  return feed
}
export const volgtFeed = (feed?: string) => !!feed && !!volg.get()[kortNaam(feed)]

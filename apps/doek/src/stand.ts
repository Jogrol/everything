import 'expo-sqlite/localStorage/install'
import { createStore, useStore, type Store } from '@mini/shared/lib/store'
import { datumHier, gemist, komend, werkBij, type Bewaard } from '@mini/shared/uit/agenda'
import { CABARET, CONCERT, PROGRAMMA } from '@mini/shared/uit/bronnen'
import { haalTrailers, type Trailer } from '@mini/shared/uit/trailers'
import { useMemo } from 'react'
import { avondKaarten, opDatum, rijVan, schuifIn, trailerKaart, type Kaart, type Tab } from './kaarten'
import { haal } from './net'
import voorraad from './voorraad.json'

/** Alles wat Doek onthoudt. Het staat alleen op deze telefoon. */
function bewaard<T>(naam: string, begin: T): Store<T> {
  const sleutel = `doek:${naam}`
  let eerst = begin
  try {
    eerst = JSON.parse(localStorage.getItem(sleutel) ?? 'null') ?? begin
  } catch {
    // Onleesbaar: dan beginnen we opnieuw
  }
  const store = createStore(eerst)
  store.subscribe(() => localStorage.setItem(sleutel, JSON.stringify(store.get())))
  return store
}

export const agendas = bewaard<Bewaard>('cabaret', {})
/** Begint met wat er bij het maken van de app was, want de feeds van YouTube liggen soms uren plat. */
export const trailers = bewaard<Trailer[]>('trailers', voorraad)
/** Hele kaarten, zodat wat je bewaart blijft als het uit de lijst valt. */
export const hartjes = bewaard<Kaart[]>('hartjes', [])
export const weg = bewaard<string[]>('weg', [])
/** Van oud naar nieuw. */
export const gezien = bewaard<string[]>('gezien', [])
/** Per avond het nummer van de afspraak in de agenda van de telefoon. */
export const afspraken = bewaard<Record<string, string>>('afspraken', {})
const gehaald = bewaard('trailers-gehaald', 0)

export const bezig = createStore(false)
export const trailersMislukt = createStore(false)

const UREN = 3600_000
let laatst = 0
let loopt: Promise<void> | null = null

/** Trailers om de drie uur, elke zaal één keer per dag. Elke zaal verschijnt zodra die binnen is. */
export function ververs(nu = false): Promise<void> {
  if (loopt) return loopt
  if (!nu && Date.now() - laatst < 10 * 60_000) return Promise.resolve()
  laatst = Date.now()
  bezig.set(true)
  const film = async () => {
    if (!nu && trailers.get().length && Date.now() - gehaald.get() < 3 * UREN) return
    const { lijst, mislukt } = await haalTrailers(haal, trailers.get())
    const binnen = mislukt.length < 10
    trailersMislukt.set(!binnen)
    if (!binnen) return
    trailers.set(lijst)
    gehaald.set(Date.now())
  }
  const zaal = async (bron: (typeof PROGRAMMA)[number]) => {
    const een = await werkBij([bron], agendas.get(), haal)
    agendas.set((nu) => ({ ...nu, ...een }))
  }
  const zalen = async () => {
    await Promise.allSettled(PROGRAMMA.map(zaal))
    // Haperde het bij een paar, dan nog één keer, nu om de beurt
    const mis = PROGRAMMA.filter((b) => agendas.get()[b.id]?.fout)
    if (mis.length < PROGRAMMA.length) for (const b of mis) await zaal(b)
  }
  return (loopt = Promise.allSettled([film(), zalen()]).then(() => {
    bezig.set(false)
    loopt = null
  }))
}

export const vandaag = () => datumHier(new Date())
export const alleAvonden = () => avondKaarten(komend(Object.fromEntries(Object.entries(agendas.get()).filter(([id]) => PROGRAMMA.some((b) => b.id === id)))))
export const alleTrailers = () => trailers.get().map(trailerKaart)
export const vindKaart = (id: string): Kaart | undefined => alleAvonden().find((k) => k.id === id) ?? alleTrailers().find((k) => k.id === id) ?? hartjes.get().find((k) => k.id === id)

export function useAvonden() {
  const nu = useStore(agendas)
  const dag = vandaag()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(alleAvonden, [nu, dag])
}

/** Zalen in deze stad waarvan de agenda de laatste keer niet lukte. */
export const useGemist = (stad: string, soort: 'alles' | 'cabaret' | 'concert') =>
  gemist(soort === 'alles' ? PROGRAMMA : soort === 'concert' ? CONCERT : CABARET, useStore(agendas), stad)

// De stroom: welke kaarten er liggen en bij welke je bent

interface Stroom {
  tab: Tab
  rij: Kaart[]
}
export const stroom = createStore<Stroom>({ tab: 'voorjou', rij: [] })
export const plek = createStore(0)
/** Hier moet de lijst naartoe; het scherm springt en zet hem weer op null. */
export const spring = createStore<{ index: number; zacht: boolean } | null>(null)

const maakRij = (tab: Tab) => {
  const uit = new Set(weg.get())
  return rijVan(tab, { avonden: alleAvonden().filter((k) => !uit.has(k.id)), trailers: alleTrailers().filter((k) => !uit.has(k.id)), gezien: gezien.get() })
}
const naar = (index: number, zacht = false) => {
  plek.set(index)
  spring.set({ index, zacht })
}

export function kiesTab(tab: Tab) {
  stroom.set({ tab, rij: maakRij(tab) })
  naar(0)
}
/** Er kwam iets bij of iets ging weg: achter de kaart waar je bent. */
export function schik() {
  const { tab, rij } = stroom.get()
  const nieuw = maakRij(tab)
  // Op volgorde van datum is er niets te schuiven: blijf bij dezelfde kaart
  if (opDatum(tab)) {
    const hier = rij[plek.get()]
    stroom.set({ tab, rij: nieuw })
    const i = hier ? nieuw.findIndex((k) => k.id === hier.id) : -1
    if (i >= 0 && i !== plek.get()) naar(i)
    return
  }
  stroom.set({ tab, rij: rij.length ? schuifIn(rij, plek.get(), nieuw) : nieuw })
}
/** Trailers houden nooit op: aan het eind begint de rij opnieuw, met wat je het langst geleden zag. */
export function meer() {
  const { tab, rij } = stroom.get()
  if (opDatum(tab)) return
  const erbij = maakRij('trailers')
  if (erbij.length) stroom.set({ tab, rij: [...rij, ...erbij] })
}
export function ziet(index: number) {
  plek.set(index)
  const k = stroom.get().rij[index]
  if (k) gezien.set((nu) => [...nu.filter((id) => id !== k.id), k.id].slice(-3000))
}
export function toonKaart(k: Kaart) {
  const { tab, rij } = stroom.get()
  const i = rij.findIndex((x) => x.id === k.id)
  if (i >= 0) return naar(i)
  const soort: Tab = k.soort === 'trailer' ? 'trailers' : k.soort
  const eigen = tab === soort ? rij : maakRij(soort)
  const daar = eigen.findIndex((x) => x.id === k.id)
  stroom.set({ tab: soort, rij: daar >= 0 ? eigen : [k, ...eigen] })
  naar(Math.max(0, daar))
}
export function stap(n: 1 | -1) {
  const i = Math.max(0, Math.min(plek.get() + n, stroom.get().rij.length - 1))
  naar(i, true)
  return stroom.get().rij[i]
}

agendas.subscribe(schik)
trailers.subscribe(schik)
stroom.set({ tab: 'voorjou', rij: maakRij('voorjou') })

// Wat je met een kaart kunt doen

export const isBewaard = (id: string) => hartjes.get().some((k) => k.id === id)
export function zetHart(k: Kaart, aan: boolean) {
  hartjes.set((nu) => (aan ? (nu.some((x) => x.id === k.id) ? nu : [k, ...nu]) : nu.filter((x) => x.id !== k.id)))
}
/** Haalt een kaart weg en geeft de weg terug. */
export function verberg(k: Kaart) {
  const { tab, rij } = stroom.get()
  const i = plek.get()
  weg.set((nu) => [...nu.filter((id) => id !== k.id), k.id])
  const over = rij.filter((x, j) => x.id !== k.id || j < i)
  const hier = Math.min(i, Math.max(0, over.length - 1))
  stroom.set({ tab, rij: over })
  naar(hier)
  return () => {
    weg.set((nu) => nu.filter((id) => id !== k.id))
    if (stroom.get().tab !== tab) return
    stroom.set((nu) => ({ ...nu, rij: [...nu.rij.slice(0, plek.get()), k, ...nu.rij.slice(plek.get())] }))
    naar(plek.get())
  }
}
export function allesTerug() {
  weg.set([])
  schik()
}

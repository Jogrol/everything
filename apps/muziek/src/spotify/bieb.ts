import 'expo-sqlite/localStorage/install'
import { createStore, useStore, type Store } from '@mini/shared/lib/store'
import { useEffect, useState } from 'react'
import { SpotifyFout, vraag } from './api'
import { isProef } from './inlog'
import type { Voorraad } from '../muziek/ontdek'
import type { Kaart } from '../muziek/tien'
import { naarAlbum, naarLijst, naarNummer, type Album, type Artiest, type Lijst, type Nummer } from './vormen'

/** Bewaart op het toestel wat Spotify vertelde, zodat alles er direct staat en er weinig verkeer nodig is. */
const SLOT = 'muziek:'
function lees<T>(naam: string): T | null {
  if (isProef) return null
  try {
    return JSON.parse(localStorage.getItem(SLOT + naam) ?? 'null')
  } catch {
    return null
  }
}
function schrijf(naam: string, waarde: unknown) {
  if (isProef) return
  try {
    localStorage.setItem(SLOT + naam, JSON.stringify(waarde))
  } catch {
    // Vol geheugen is geen reden om te stoppen: dan halen we het de volgende keer opnieuw
  }
}
function bewaard<T>(naam: string, leeg: T): Store<T> {
  const store = createStore<T>(lees<T>(naam) ?? leeg)
  store.subscribe(() => schrijf(naam, store.get()))
  return store
}

export const ik = bewaard<string | null>('ik', null)
export const lijsten = bewaard<Lijst[] | null>('lijsten', null)
/** Het album dat net is aangetikt; zijn eigen scherm toont meteen de hoes en de titel, terwijl de nummers nog laden. */
export const aangetikt = createStore<Album | null>(null)
export const albums = bewaard<Album[] | null>('albums', null)
export const gevolgd = bewaard<Artiest[] | null>('artiesten', null)
export const favorieten = bewaard<Nummer[] | null>('favorieten', null)
/** Wat er nu in de platenbak ligt en bij welk dagdeel dat hoort; `tien.ts` vult hem. */
export const tien = bewaard<{ deel: string; platen: Kaart[] } | null>('tien', null)
/** Wat er laatst in de bak lag, nieuwste eerst. */
export const gezien = bewaard<string[]>('gezien', [])
/** De albums op de pagina Ontdek; `ontdek.ts` vult ze aan. */
export const voorraad = bewaard<Voorraad | null>('ontdek', null)
export const gezocht = bewaard<string[]>('gezocht', [])
/** De laatste fout bij het laden, tot het weer lukt. */
export const laadFout = createStore<unknown>(null)
export const MAX_FAVORIETEN = 1000
export const MAX_ALBUMS = 500
export const FAVORIETEN = 'favorieten'

/* eslint-disable @typescript-eslint/no-explicit-any -- antwoorden van Spotify, uitgelezen in vormen.ts */
async function alles(pad: string, stap: number, max: number, van = 0, velden = {}): Promise<any[]> {
  const uit: any[] = []
  for (let offset = van; offset < max; offset += stap) {
    const blad = await vraag('GET', pad, { ...velden, limit: stap, offset })
    uit.push(...(blad?.items ?? []))
    if (!blad?.next) break
  }
  return uit
}

/** Plakt de nieuwste favorieten voor wat we al hadden. Klopt het aantal dan niet, dan is er meer veranderd. */
export function voegSamen(vers: Nummer[], oud: Nummer[], totaal: number): Nummer[] | null {
  const verse = new Set(vers.map((n) => n.uri))
  const laatste = vers.at(-1)?.uri
  const raak = oud.findIndex((n) => n.uri === laatste)
  if (raak < 0) return null
  const samen = [...vers, ...oud.slice(raak + 1).filter((n) => !verse.has(n.uri))]
  return samen.length === totaal ? samen : null
}

async function laadFavorieten() {
  const eerste = await vraag('GET', '/me/tracks', { limit: 50, offset: 0 })
  const naar = (items: any[]) => items.flatMap((i) => naarNummer(i.track ?? i.item) ?? [])
  const vers = naar(eerste.items)
  if (!eerste.next) return favorieten.set(vers)
  const samen = voegSamen(vers, favorieten.get() ?? [], Math.min(MAX_FAVORIETEN, eerste.total))
  if (samen) return favorieten.set(samen)
  if (!favorieten.get()) favorieten.set(vers)
  favorieten.set([...vers, ...naar(await alles('/me/tracks', 50, MAX_FAVORIETEN, 50))])
}

let geladen = 0
let bezig: Promise<void> | null = null
/** Haalt de bibliotheek op, hoogstens eens per tien minuten tenzij je er zelf om vraagt. */
export function laadBieb(nu = false) {
  if (bezig || (!nu && Date.now() - geladen < 600_000)) return bezig ?? Promise.resolve()
  return (bezig = (async () => {
    try {
      const mij = ik.get() ?? (await vraag('GET', '/me')).id
      ik.set(mij)
      const stukken = await Promise.allSettled([
        alles('/me/playlists', 50, 500).then((l) => lijsten.set(l.filter(Boolean).map((p) => naarLijst(p, mij)))),
        alles('/me/albums', 50, MAX_ALBUMS).then((l) => albums.set(l.filter((i) => i?.album).map((i) => ({ ...naarAlbum(i.album), sinds: i.added_at?.slice(0, 4) })))),
        vraag('GET', '/me/following', { type: 'artist', limit: 50 }).then((r) => gevolgd.set(r.artists.items.map((a: any) => ({ id: a.id, naam: a.name })))),
        laadFavorieten(),
      ])
      const mis = stukken.find((s) => s.status === 'rejected')
      if (mis) throw mis.reason
      geladen = Date.now()
      laadFout.set(null)
    } catch (fout) {
      laadFout.set(fout)
    } finally {
      bezig = null
    }
  })())
}

/** Artiesten die je volgt plus die van je albums, op naam. */
export function alleArtiesten(volg: Artiest[], platen: Album[]) {
  const op = new Map(volg.map((a) => [a.id, a]))
  for (const p of platen) if (p.artiestId && !op.has(p.artiestId)) op.set(p.artiestId, { id: p.artiestId, naam: p.artiest.split(', ')[0]! })
  return [...op.values()].sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
}

// Losse pagina's: even in het geheugen, zodat terug en opnieuw openen niets kost
const geheugen = new Map<string, Promise<any>>()
function onthoud<T>(sleutel: string, haal: () => Promise<T>): Promise<T> {
  let belofte = geheugen.get(sleutel)
  if (!belofte) {
    belofte = haal()
    geheugen.set(sleutel, belofte)
    belofte.catch(() => geheugen.delete(sleutel))
  }
  return belofte
}

export const haalAlbum = (id: string) =>
  onthoud(`album:${id}`, async () => {
    const a = await vraag('GET', `/albums/${id}`)
    const album = naarAlbum(a)
    const rest = a.tracks.next ? await alles(`/albums/${id}/tracks`, 50, 500, a.tracks.items.length) : []
    return { album, nummers: [...a.tracks.items, ...rest].flatMap((t: any, plek) => {
        const n = naarNummer(t, album)
        return n ? [{ ...n, plek }] : []
    }) }
  })

export const haalArtiest = (id: string) =>
  onthoud(`artiest:${id}`, async () => {
    const [a, platen] = await Promise.all([vraag('GET', `/artists/${id}`), alles(`/artists/${id}/albums`, 10, 50, 0, { include_groups: 'album,single' })])
    return { naam: a.name as string, uri: a.uri as string, albums: platen.map(naarAlbum) }
  })

/** De nummers van een lijst. De versie hoort bij de sleutel: na een wijziging halen we hem vers op. */
export async function haalLijst(id: string) {
  let lijst = lijsten.get()?.find((l) => l.id === id)
  if (!lijst) lijst = await onthoud(`kop:${id}`, async () => naarLijst(await vraag('GET', `/playlists/${id}`), ik.get()))
  const nummers = await onthoud(`lijst:${id}:${lijst.versie}`, async () => {
    const items = await alles(`/playlists/${id}/items`, 100, 1000)
    return items.flatMap((i, plek) => {
      const n = naarNummer(i?.item ?? i?.track)
      return n ? [{ ...n, plek }] : []
    })
  })
  bekendeLijsten.set((nu) => ({ ...nu, [id]: nummers.map((n) => n.uri) }))
  return { lijst, nummers }
}
/** Wat er in de lijsten zit die deze keer al open waren. */
export const bekendeLijsten = createStore<Record<string, string[]>>({})

export interface Treffers {
  nummers: Nummer[]
  albums: Album[]
  lijsten: Lijst[]
}
export const zoek = (q: string) =>
  onthoud(`zoek:${q.toLowerCase()}`, async (): Promise<Treffers> => {
    const r = await vraag('GET', '/search', { q, type: 'track,album,playlist', limit: 6 })
    return {
      nummers: (r.tracks?.items ?? []).flatMap((t: any) => naarNummer(t) ?? []),
      albums: (r.albums?.items ?? []).filter(Boolean).map(naarAlbum),
      lijsten: (r.playlists?.items ?? []).filter(Boolean).map((p: any) => naarLijst(p, ik.get())),
    }
  })
export const zoekArtiesten = (q: string) =>
  onthoud(`zoek-artiest:${q.toLowerCase()}`, async (): Promise<Artiest[]> => ((await vraag('GET', '/search', { q, type: 'artist', limit: 5 })).artists?.items ?? []).filter(Boolean).map((a: any) => ({ id: a.id, naam: a.name })))
export const onthoudZoek = (q: string) => gezocht.set((nu) => [q, ...nu.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8))

// Wijzigen: meteen zichtbaar, en terug als Spotify het niet aanneemt
async function probeer<T>(store: Store<T>, nieuw: T, doe: () => Promise<unknown>) {
  const oud = store.get()
  store.set(nieuw)
  try {
    await doe()
  } catch (fout) {
    store.set(oud)
    throw fout
  }
}

export const bewaarAlbum = (a: Album, erin: boolean) => {
  const nu = (albums.get() ?? []).filter((x) => x.id !== a.id)
  return probeer(albums, erin ? [a, ...nu] : nu, () => vraag(erin ? 'PUT' : 'DELETE', '/me/library', { uris: a.uri }))
}
export const bewaarNummer = (n: Nummer, erin: boolean) => {
  const nu = (favorieten.get() ?? []).filter((x) => x.uri !== n.uri)
  return probeer(favorieten, erin ? [n, ...nu] : nu, () => vraag(erin ? 'PUT' : 'DELETE', '/me/library', { uris: n.uri }))
}

function werkLijstBij(id: string, aantal: number, versie: string) {
  lijsten.set((nu) => nu?.map((l) => (l.id === id ? { ...l, aantal, versie } : l)) ?? null)
}

/** Zet een nummer in een lijst. Geeft `false` als het er al in stond. */
export async function zetInLijst(id: string, n: Nummer) {
  const { nummers, lijst } = await haalLijst(id)
  if (nummers.some((x) => x.uri === n.uri)) return false
  const r = await vraag('POST', `/playlists/${id}/items`, {}, { uris: [n.uri] })
  bekendeLijsten.set((nu) => ({ ...nu, [id]: [...(nu[id] ?? []), n.uri] }))
  werkLijstBij(id, lijst.aantal + 1, r?.snapshot_id ?? `${Date.now()}`)
  return true
}

export async function haalUitLijst(id: string, n: Nummer) {
  const { nummers, lijst } = await haalLijst(id)
  const r = await vraag('DELETE', `/playlists/${id}/items`, {}, { items: [{ uri: n.uri }] })
  bekendeLijsten.set((nu) => ({ ...nu, [id]: (nu[id] ?? []).filter((u) => u !== n.uri) }))
  werkLijstBij(id, lijst.aantal - nummers.filter((x) => x.uri === n.uri).length, r?.snapshot_id ?? `${Date.now()}`)
}

export async function maakLijst(naam: string, met: Nummer | null) {
  const p = await vraag('POST', '/me/playlists', {}, { name: naam, public: false })
  // Spotify vertelt de eigenaar mee, maar van een lijst die je net maakte weten we het zeker
  const lijst = { ...naarLijst(p, ik.get()), vanMij: true }
  lijsten.set((nu) => [lijst, ...(nu ?? [])])
  if (met) await zetInLijst(lijst.id, met)
  return lijst.id
}

/** Wist alles wat van Spotify op het toestel stond; hoort bij ontkoppelen. */
export function vergeetAlles() {
  geheugen.clear()
  geladen = 0
  ik.set(null)
  lijsten.set(null)
  albums.set(null)
  gevolgd.set(null)
  favorieten.set(null)
  tien.set(null)
  gezien.set([])
  voorraad.set(null)
  gezocht.set([])
  bekendeLijsten.set({})
  laadFout.set(null)
}

/** Laadt iets voor een pagina; `opnieuw` probeert het nog eens. */
export function useHaal<T>(sleutel: string, haal: () => Promise<T>) {
  const [stand, zet] = useState<{ sleutel: string; data: T | null; fout: unknown }>({ sleutel, data: null, fout: null })
  const [keer, zetKeer] = useState(0)
  useEffect(() => {
    let weg = false
    haal().then(
      (data) => !weg && zet({ sleutel, data, fout: null }),
      (fout) => !weg && zet((nu) => ({ sleutel, data: nu.sleutel === sleutel ? nu.data : null, fout })),
    )
    return () => void (weg = true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `haal` hoort bij de sleutel
  }, [sleutel, keer])
  const zelfde = stand.sleutel === sleutel
  return { data: zelfde ? stand.data : null, fout: zelfde ? stand.fout : null, opnieuw: () => zetKeer((k) => k + 1) }
}
export const useLijstVersie = (id: string) => useStore(lijsten)?.find((l) => l.id === id)?.versie ?? ''
export const nietTeOpenen = (fout: unknown) => fout instanceof SpotifyFout && (fout.status === 404 || fout.status === 403)

import { onActive } from '@mini/shared/lib/platform'
import { createStore } from '@mini/shared/lib/store'
import { useEffect, useState } from 'react'
import { dagdeel, kiesTien, MAX_GEZIEN, totStraks, type Kaart } from '../muziek/tien'
import { vraag } from './api'
import { albums, gezien, laadBieb, laadFout, MAX_ALBUMS, tien } from './bieb'
import { inlog } from './inlog'
import { naarAlbum } from './vormen'

/** Welke plaat vooraan ligt. De bak schuift mee als iemand anders hem verzet, en staat er nog als je terugkomt. */
export const vooraan = createStore(0)

/* eslint-disable @typescript-eslint/no-explicit-any -- antwoorden van Spotify, uitgelezen in vormen.ts */
const PER = 50
/** Een paar willekeurige bladen uit een lange lijst, zodat ook wat je jaren terug bewaarde aan de beurt komt. */
async function grepen(pad: string, hoeveel: number, vanaf = 0): Promise<any[]> {
  const eerste = await vraag('GET', pad, { limit: PER, offset: vanaf })
  const over = Array.from({ length: Math.max(0, Math.ceil((eerste.total - vanaf) / PER) - 1) }, (_, i) => vanaf + (i + 1) * PER)
  const uit = [...eerste.items]
  for (let i = 1; i < hoeveel && over.length; i++) {
    const [offset] = over.splice(Math.floor(Math.random() * over.length), 1)
    uit.push(...(await vraag('GET', pad, { limit: PER, offset })).items)
  }
  return uit
}

const sinds = (jaar?: string) => (jaar ? `In je albums sinds ${jaar}` : 'In je albums')

async function haalKandidaten() {
  const mijn = (albums.get() ?? []).map((a): Kaart => ({ ...a, waarom: sinds(a.sinds) }))
  if (mijn.length >= MAX_ALBUMS) {
    const meer = await grepen('/me/albums', 3, MAX_ALBUMS)
    mijn.push(...meer.filter((i) => i?.album).map((i) => ({ ...naarAlbum(i.album), waarom: sinds(i.added_at?.slice(0, 4)) })))
  }
  const nummers = (await grepen('/me/tracks', 8)).map((i) => i.track ?? i.item).filter((t) => t?.album?.id && !t.is_local)
  return [mijn, nummers.map((t): Kaart => ({ ...naarAlbum({ ...t.album, artists: t.album.artists ?? t.artists }), waarom: `Je bewaarde ‘${t.name}’` }))] as const
}

let bezig: Promise<void> | null = null
/** Zorgt dat de tien van dit dagdeel klaarliggen. Met `nieuw` komen er meteen tien andere. Lukt het niet, dan blijft liggen wat er lag. */
export function zorgTien(nieuw = false): Promise<void> {
  if (bezig) return bezig
  if (!nieuw && tien.get()?.deel === dagdeel(new Date())) return Promise.resolve()
  return (bezig = (async () => {
    try {
      await laadBieb()
      if (!albums.get()) throw laadFout.get()
      const [mijn, likes] = await haalKandidaten()
      const nu = new Date()
      const platen = kiesTien(mijn, likes, gezien.get(), nu.getFullYear())
      // Intussen ontkoppeld: dan hoort hier niets meer te liggen
      if (!inlog.get().binnen) return
      legIn(platen, dagdeel(nu))
    } finally {
      bezig = null
    }
  })())
}

function legIn(platen: Kaart[], deel: string) {
  const verse = new Set(platen.map((a) => a.id))
  gezien.set((oud) => [...verse, ...oud.filter((id) => !verse.has(id))].slice(0, MAX_GEZIEN))
  vooraan.set(0)
  tien.set({ deel, platen })
}

/** Tien andere, met een weg terug naar wat er lag. */
export async function tienAndere() {
  const was = tien.get()
  const plek = vooraan.get()
  await zorgTien(true)
  return () => {
    if (!was) return
    tien.set({ ...was, deel: dagdeel(new Date()) })
    vooraan.set(Math.min(plek, was.platen.length - 1))
  }
}

/** Houdt de bak bij zolang hij open is, ook als het zes uur wordt. Geeft de tijd en de laatste fout. */
export function useTienBijhouden() {
  const [nu, zetNu] = useState(() => new Date())
  const [fout, zetFout] = useState<unknown>(null)
  const kijk = () => {
    zetNu(new Date())
    zetFout(null)
    zorgTien().catch(zetFout)
  }
  useEffect(() => {
    kijk()
    return onActive(kijk)
  }, [])
  useEffect(() => {
    const wekker = setTimeout(kijk, totStraks(nu) + 1000)
    return () => clearTimeout(wekker)
  }, [nu])
  return { nu, fout, kijk }
}


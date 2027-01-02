import { record } from '@mini/shared/lib/log'
import { createStore, useStore } from '@mini/shared/lib/store'
import { useEffect } from 'react'
import { leesHoofdstukken } from '../feed/lees'
import { gokVerschil, leesTekst } from '../feed/tekst'
import { duurVan, vind } from '../kast'
import type { Aflevering, Hoofdstuk, Regel } from '../model'
import { haal } from '../net'
import { lees, schrijf, verschil } from '../opslag'

/** De tekst van een aflevering: meegeleverd door de podcast, of zelf laten maken. */
export type Tekst = { stand: 'laadt' | 'geen' | 'mislukt' } | { stand: 'klaar'; regels: Regel[]; gemaakt?: boolean }
const teksten = createStore<Record<string, Tekst>>({})
const LAADT: Tekst = { stand: 'laadt' }
const GEEN: Tekst = { stand: 'geen' }
const HOOGSTENS = 30

interface Bewaard {
  regels: Regel[]
  gemaakt?: boolean
}
/** Teksten zijn groot: we houden de laatste dertig. Zelf gemaakte blijven langer, want daar is voor betaald. */
function bewaar(id: string, t: Bewaard) {
  schrijf(`tekst:${id}`, t)
  const lijst = [...lees<{ id: string; gemaakt: boolean }[]>('teksten', []).filter((x) => x.id !== id), { id, gemaakt: !!t.gemaakt }]
  const weg = lijst.filter((x) => !x.gemaakt).slice(0, -HOOGSTENS)
  for (const x of weg) schrijf(`tekst:${x.id}`, null)
  schrijf('teksten', lijst.filter((x) => !weg.includes(x)))
}
const zet = (id: string, t: Tekst) => teksten.set((n) => ({ ...n, [id]: t }))

export function zetGemaakt(id: string, regels: Regel[]) {
  bewaar(id, { regels, gemaakt: true })
  zet(id, { stand: 'klaar', regels, gemaakt: true })
}

const bezig = new Map<string, Promise<Tekst>>()
export function haalTekst(a: Aflevering): Promise<Tekst> {
  const er = teksten.get()[a.id]
  if (er && er.stand !== 'mislukt' && er.stand !== 'laadt' && !(er.stand === 'geen' && a.tekst)) return Promise.resolve(er)
  const loopt = bezig.get(a.id)
  if (loopt) return loopt
  const doe = (async (): Promise<Tekst> => {
    const hier = lees<Bewaard | null>(`tekst:${a.id}`, null)
    if (hier) return { stand: 'klaar', ...hier }
    if (!a.tekst) return GEEN
    zet(a.id, LAADT)
    try {
      const regels = leesTekst(await haal(a.tekst.url))
      bewaar(a.id, { regels })
      return { stand: 'klaar', regels }
    } catch (e) {
      record('tekst mislukt', String(e))
      return { stand: 'mislukt' }
    }
  })()
  bezig.set(a.id, doe)
  return doe.then((t) => {
    bezig.delete(a.id)
    zet(a.id, t)
    return t
  })
}

export function useTekst(a: Aflevering | undefined): Tekst {
  const alle = useStore(teksten)
  const id = a?.id
  useEffect(() => {
    if (a) void haalTekst(a)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!a?.tekst])
  return (id && alle[id]) || (a?.tekst ? LAADT : GEEN)
}

/** Zoveel seconden later klinkt een zin dan in de tekst staat. */
export function verschilVan(a: Aflevering, echt: number, gemaakt?: boolean, zelf = verschil.get()[a.id]) {
  if (zelf !== undefined) return zelf
  return gemaakt ? 0 : gokVerschil(a.duur, echt || duurVan(a))
}
export const zetVerschil = (id: string, v: number) => verschil.set((n) => ({ ...n, [id]: v }))

const hoofdstukken = createStore<Record<string, Hoofdstuk[]>>({})
const HEEL: Hoofdstuk[] = [{ s: 0, naam: 'Hele aflevering' }]
export async function haalHoofdstukken(a: Aflevering): Promise<Hoofdstuk[]> {
  if (Array.isArray(a.hfd)) return a.hfd.length > 1 ? a.hfd : HEEL
  if (!a.hfd) return HEEL
  const er = hoofdstukken.get()[a.id]
  if (er) return er
  const lijst = await haal(a.hfd)
    .then(leesHoofdstukken)
    .catch(() => [])
  const goed = lijst.length > 1 ? lijst : HEEL
  hoofdstukken.set((n) => ({ ...n, [a.id]: goed }))
  return goed
}
export function useHoofdstukken(a: Aflevering | undefined): Hoofdstuk[] {
  const alle = useStore(hoofdstukken)
  useEffect(() => void (a && haalHoofdstukken(a)), [a])
  if (!a) return HEEL
  return Array.isArray(a.hfd) && a.hfd.length > 1 ? a.hfd : (alle[a.id] ?? HEEL)
}
export const hoofdstukOp = (lijst: Hoofdstuk[], plek: number) => Math.max(0, lijst.findLastIndex((h) => h.s <= plek + 0.5))
export const tekstNu = (id: string) => {
  const v = vind(id)
  return v ? haalTekst(v.a) : Promise.resolve<Tekst>(GEEN)
}

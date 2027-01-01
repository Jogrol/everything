import { record } from '@mini/shared/lib/log'
import { initSession } from '@mini/shared/lib/session'
import { createStore } from '@mini/shared/lib/store'
import { supabase } from '@mini/shared/lib/supabase'
import { toast } from '@mini/shared/lib/toast'
import { vind } from '../kast'
import type { Kort, Regel } from '../model'
import { korten, maakt } from '../opslag'
import { zinnen } from '../feed/tekst'
import { haalTekst, zetGemaakt } from './teksten'

/** Tekst en samenvatting laten maken. De sleutels staan op de server van Thuis; de app vraagt het alleen. */

/** `null` is nog niet gevraagd. */
export const kan = createStore<{ tekst: boolean; kort: boolean } | null>(null)
/** Afleveringen waarvoor de samenvatting nu gemaakt wordt. */
export const vatSamen = createStore<Record<string, true>>({})

class Nee extends Error {}
async function vraag<T>(velden: Record<string, unknown>): Promise<T> {
  await initSession()
  if (!supabase) throw new Nee('Log eerst in bij een van de andere apps, zoals Taken.')
  const { data, error } = await supabase.functions.invoke('podcast', { body: velden })
  if (error) {
    const r = (error as { context?: Response }).context
    const uitleg = r?.status === 401 ? 'Log eerst in bij een van de andere apps, zoals Taken.' : ((await r?.json?.().catch(() => null)) as { fout?: string } | null)?.fout
    throw uitleg ? new Nee(uitleg) : error
  }
  return data as T
}
const uitleg = (e: unknown) => (e instanceof Nee ? e.message : 'Dat lukt nu niet. Probeer het straks opnieuw.')

export async function kijkWatKan() {
  try {
    kan.set(await vraag<{ tekst: boolean; kort: boolean }>({ doe: 'kan' }))
  } catch {
    // Nog niet op de server gezet, niet ingelogd of geen bereik
    if (!kan.get()) kan.set({ tekst: false, kort: false })
  }
}

/** Zoveel kost het ongeveer, in centen. Uitschrijven is tien dollarcent per uur, samenvatten hangt af van de lengte. */
export const prijs = (sec: number, metTekst: boolean) => Math.max(1, Math.round((sec / 3600) * (metTekst ? 9 : 0) + Math.max(1, (sec / 3600) * 9)))

interface Token {
  t: string
  s: number
  e: number
  w?: string
}
/** Van losse lettergrepen naar zinnen. */
export function uitTokens(tokens: Token[]): Regel[] {
  const stukken: { van: number; tot: number; wie: string; z: string }[] = []
  for (const k of tokens) {
    const wie = k.w ? `Stem ${k.w}` : ''
    const nu = stukken.at(-1)
    // Een spatie vooraan is een nieuw woord; anders hoort het bij het vorige
    if (!nu || /^\s/.test(k.t) || nu.wie !== wie) stukken.push({ van: k.s / 1000, tot: k.e / 1000, wie, z: k.t.trim() })
    else {
      nu.z += k.t.trim()
      nu.tot = k.e / 1000
    }
  }
  return zinnen(stukken.filter((s) => s.z))
}

/** Begint met uitschrijven. Daarna kijkt `kijkOfKlaar` tot het er is. */
export async function maakTekst(id: string) {
  const v = vind(id)
  if (!v || maakt.get()[id]) return
  maakt.set((n) => ({ ...n, [id]: '' }))
  try {
    const { nummer } = await vraag<{ nummer: string }>({ doe: 'tekst', url: v.a.url })
    maakt.set((n) => ({ ...n, [id]: nummer }))
    void kijkOfKlaar()
  } catch (e) {
    klaarMet(id)
    record('tekst maken mislukt', String(e))
    toast(uitleg(e))
    throw e
  }
}
const klaarMet = (id: string) => maakt.set(({ [id]: _, ...rest }) => rest)

let klok: ReturnType<typeof setTimeout> | undefined
/** Ook na opnieuw openen van de app: het nummer van de opdracht is bewaard. */
export async function kijkOfKlaar() {
  clearTimeout(klok)
  for (const [id, nummer] of Object.entries(maakt.get())) {
    // Zonder nummer is de app gestopt voordat de server antwoord gaf
    if (!nummer) continue
    try {
      const r = await vraag<{ stand: 'bezig' | 'klaar' | 'mislukt'; tokens?: Token[] }>({ doe: 'haal', nummer })
      if (r.stand === 'bezig') continue
      const regels = r.stand === 'klaar' ? uitTokens(r.tokens ?? []) : []
      klaarMet(id)
      if (!regels.length) {
        toast('Het uitschrijven is niet gelukt.')
        continue
      }
      zetGemaakt(id, regels)
      await vraag({ doe: 'wis', nummer }).catch(() => {})
      toast(`De tekst van ${vind(id)?.a.titel ?? 'de aflevering'} is klaar`)
      if (kan.get()?.kort) await vatKort(id).catch(() => {})
    } catch (e) {
      record('tekst ophalen mislukt', String(e))
      if (e instanceof Nee) klaarMet(id)
    }
  }
  if (Object.values(maakt.get()).some(Boolean)) klok = setTimeout(() => void kijkOfKlaar(), 12_000)
}
export function beginMaken() {
  // Wat bleef hangen zonder nummer kan opnieuw
  for (const [id, nummer] of Object.entries(maakt.get())) if (!nummer) klaarMet(id)
  void kijkOfKlaar()
}

/** Zoveel regels als er tot een plek klonken. */
export const regelsTot = (regels: Regel[], tot?: number) => (tot === undefined ? regels : regels.filter((r) => r.s <= tot))

/** Vat de hele aflevering samen, of alleen tot een seconde in de tekst. */
export async function vatKort(id: string, tot?: number): Promise<Kort> {
  const v = vind(id)
  const t = v && (await haalTekst(v.a))
  if (!v || t?.stand !== 'klaar') throw new Nee('Van deze aflevering is nog geen tekst.')
  vatSamen.set((n) => ({ ...n, [id]: true }))
  try {
    const k = await vraag<Kort>({ doe: 'kort', podcast: v.p.naam, titel: v.a.titel, deel: tot === undefined ? 'alles' : 'tot', regels: regelsTot(t.regels, tot).map((r) => [Math.round(r.s), r.wie, r.z]) })
    zetKort(id, k, tot)
    return k
  } finally {
    vatSamen.set(({ [id]: _, ...rest }) => rest)
  }
}
export function zetKort(id: string, k: Kort, tot?: number) {
  const was = korten.get()
  korten.set((n) => ({ ...n, [id]: { ...n[id], ...(tot === undefined ? { alles: k } : { tot: { ...k, s: tot } }) } }))
  return () => korten.set(was)
}
export const waaromNiet = uitleg

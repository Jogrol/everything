import { record } from '@mini/shared/lib/log'
import { haptic, isOffline, onActive } from '@mini/shared/lib/platform'
import { createStore, useStore } from '@mini/shared/lib/store'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { useMemo, useSyncExternalStore } from 'react'
import { afspeler } from './afspeler'
import { duurVan, houd, nieuweLijst, plek as plekVan, vind, zetGehoord } from './kast'
import type { Klank, SpelerStand } from './klank'
import { luister, nu, opgehaald, rij, sonos, toonstand } from './opslag'
import { sonosSpeler, type Stuk } from './sonos/lijn'
import { naamVan, type Groep, type Kamer } from './sonos/taal'

/** Wat er speelt, waar je bent en waar het klinkt. De schermen en Claude gebruiken allebei deze functies. */
export type Stand = Omit<SpelerStand, 'id' | 'klaar'>
const STIL: Stand = { plek: 0, duur: 0, speelt: false, laadt: false, fout: null, slaap: 0 }
export const stand = createStore<Stand>({ ...STIL, plek: plekVan(nu.get() ?? '') })
export const useStand = () => useStore(stand)
/** Eén ding uit de stand, zodat een scherm niet elke seconde opnieuw tekent. `kies` geeft tekst, een getal of ja of nee. */
export const useUitStand = <T extends string | number | boolean>(kies: (s: Stand) => T) => useSyncExternalStore(stand.subscribe, () => kies(stand.get()))

/** Of de speler van de telefoon de aflevering al vast heeft. Na het openen van de app laden we pas als je op speel tikt. */
let geladen = false
/** Zolang wij iets anders opzetten, gaan meldingen nog over het vorige. */
let wisselt = 0
let laatstBewaard = 0

const opSonos = () => sonos.get().op
export const waarNaam = () => (opSonos() ? sonos.get().naam : 'Deze telefoon')

function klank(id: string): Klank | null {
  const v = vind(id)
  if (!v) return null
  return { id, url: opgehaald.get()[id]?.pad ?? v.a.url, titel: v.a.titel, podcast: v.p.naam, hoes: v.a.hoes ?? v.p.hoes, begin: begin(id) }
}
const stuk = (id: string): Stuk | null => {
  const v = vind(id)
  return v ? { url: v.a.url, titel: v.a.titel, podcast: v.p.naam, hoes: v.a.hoes ?? v.p.hoes } : null
}
/** Verder waar je was, met een klein stukje terug om er weer in te komen. */
const begin = (id: string) => {
  const l = luister.get()[id]
  return l && !l.klaar && l.p > 10 ? Math.max(0, l.p - (Date.now() - l.om > 600_000 ? 5 : 0)) : 0
}
const klanken = (ids: string[]) => ids.map(klank).filter((k): k is Klank => !!k)

function bewaarPlek(plek: number, duur: number) {
  const id = nu.get()
  if (!id) return
  laatstBewaard = Date.now()
  luister.set((n) => ({ ...n, [id]: { p: plek, d: duur > 1 ? duur : n[id]?.d, om: Date.now() } }))
}

function mis(wat: string, e: unknown) {
  record(wat, String(e))
  toast(opSonos() ? 'De speaker antwoordt niet. Staat hij aan en zit je op wifi?' : isOffline(e) ? 'Geen verbinding. Wat is opgehaald, speelt gewoon.' : 'Afspelen lukt nu niet.')
}

/** Zet de rij bij de speler gelijk met die in de app. */
export function rijBij() {
  const op = opSonos()
  if (op) void sonosSpeler.hierna(op, stand.get().slaap === -1 || !rij.get()[0] ? null : stuk(rij.get()[0]!)).catch((e) => record('sonos hierna', String(e)))
  else if (geladen) void afspeler.rij(klanken(rij.get()))
}

/** Legt iets op de speler, op de plek waar je was of op een vaste seconde. Zegt of het lukte. */
async function leg(id: string, vanaf: number, speel: boolean) {
  wisselt++
  const d = duurVan(vind(id)!.a)
  const plek = d > 5 && vanaf > d - 3 ? 0 : vanaf
  stand.set((s) => ({ ...s, plek, duur: d, speelt: speel, laadt: speel, fout: null }))
  try {
    const op = opSonos()
    if (op) {
      await sonosSpeler.zet(op, stuk(id)!, plek, speel)
      geladen = false
      rijBij()
    } else {
      await afspeler.toon(toonstand.get().snelheid, toonstand.get().stiltes)
      await afspeler.zet(klanken([id, ...rij.get()]), plek, speel)
      geladen = true
    }
    return true
  } catch (e) {
    stand.set((s) => ({ ...s, speelt: false, laadt: false }))
    mis('afspelen mislukt', e)
    return false
  } finally {
    wisselt--
  }
}

/** Speelt een aflevering. Wat er opstond blijft bewaard en staat daarna weer bij Nieuw. */
export async function speel(id: string, vanaf?: number): Promise<void> {
  if (!vind(id)) return void toast('Deze aflevering is er niet meer.')
  await haaltBij
  if (id === nu.get() && vanaf === undefined) return stand.get().speelt ? undefined : wissel()
  if (id === nu.get() && (geladen || opSonos())) {
    await ga(vanaf!)
    return stand.get().speelt ? undefined : wissel()
  }
  bewaarNu()
  houd(id)
  nu.set(id)
  rij.set((r) => r.filter((x) => x !== id))
  const l = luister.get()[id]
  if (l?.klaar) luister.set((n) => ({ ...n, [id]: { ...l, klaar: false, p: 0, om: Date.now() } }))
  await leg(id, vanaf ?? begin(id), true)
}
function bewaarNu() {
  const s = stand.get()
  if (nu.get() && s.plek > 0) bewaarPlek(s.plek, s.duur)
}

/** Aan als het stil is, stil als het aan is. Zonder aflevering begint de nieuwste. */
export async function wissel(): Promise<void> {
  haptic()
  await haaltBij
  const id = nu.get()
  if (!id) {
    const eerste = rij.get()[0] ?? nieuweLijst()[0]?.id
    return eerste ? speel(eerste) : undefined
  }
  const aan = !stand.get().speelt
  // Na een storing opnieuw opzetten: het bestand kan intussen van de telefoon zijn gehaald
  if (aan && (!geladen || stand.get().fout) && !opSonos()) return void (await leg(id, begin(id), true))
  stand.set((s) => ({ ...s, speelt: aan, fout: null }))
  try {
    const op = opSonos()
    if (op) await (aan ? sonosSpeler.speel(op) : sonosSpeler.pauze(op))
    else await (aan ? afspeler.speel() : afspeler.pauze())
    if (!aan) bewaarNu()
  } catch (e) {
    stand.set((s) => ({ ...s, speelt: !aan }))
    mis('speel of pauze mislukt', e)
  }
}
export const pauzeer = () => (stand.get().speelt ? wissel() : Promise.resolve())

export async function ga(naar: number) {
  const s = stand.get()
  const plek = Math.max(0, s.duur ? Math.min(s.duur - 1, naar) : naar)
  stand.set({ ...s, plek })
  bewaarPlek(plek, s.duur)
  try {
    const op = opSonos()
    if (op) await sonosSpeler.ga(op, plek)
    else if (geladen) await afspeler.ga(plek)
  } catch (e) {
    mis('spoelen mislukt', e)
  }
}
export const spring = (sec: number) => ga(stand.get().plek + sec)

/** Naar de volgende in de rij. Wat er opstond telt als gehoord als je er bijna was. */
export async function volgende() {
  const id = nu.get()
  const s = stand.get()
  if (id && s.duur && s.duur - s.plek < 90) {
    zetGehoord([id], true)
    stand.set((n) => ({ ...n, plek: 0 }))
  }
  const v = rij.get()[0]
  if (v) return speel(v)
  return stop()
}
/** Haalt de aflevering van de speler. */
export async function stop() {
  bewaarNu()
  const op = opSonos()
  nu.set(null)
  geladen = false
  stand.set(STIL)
  await (op ? sonosSpeler.pauze(op) : afspeler.leeg()).catch(() => {})
}

// De rij

/** Zet een aflevering vooraan, en achteraan met `achter`. */
export function zetHierna(id: string, achter = false) {
  houd(id)
  const was = rij.get()
  const over = was.filter((x) => x !== id)
  rij.set(achter ? [...over, id] : [id, ...over])
  rijBij()
  return () => zetRij(was)
}
export function zetRij(ids: string[]) {
  rij.set(ids)
  rijBij()
}
export function uitRij(id: string) {
  const was = rij.get()
  zetRij(was.filter((x) => x !== id))
  return () => zetRij(was)
}
export function hoger(id: string) {
  const r = [...rij.get()]
  const i = r.indexOf(id)
  if (i < 1) return
  ;[r[i - 1], r[i]] = [r[i]!, r[i - 1]!]
  zetRij(r)
}

// Hoe het klinkt

export function zetToon(meer: Partial<{ snelheid: number; stiltes: boolean }>) {
  const t = { ...toonstand.get(), ...meer }
  toonstand.set(t)
  if (!opSonos()) void afspeler.toon(t.snelheid, t.stiltes)
}
/** Een Sonos speelt altijd op gewone snelheid. */
export const snelheidNu = () => (opSonos() ? 1 : toonstand.get().snelheid)

/** Minuten tot het stil wordt, 'einde' voor na deze aflevering, 0 voor niet. */
export async function zetSlaap(wat: number | 'einde') {
  const sec = wat === 'einde' ? -1 : wat * 60
  try {
    const op = opSonos()
    if (op) {
      await sonosSpeler.slaap(op, sec)
      stand.set((s) => ({ ...s, slaap: sec }))
      rijBij()
    } else {
      await afspeler.slaap(sec)
      stand.set((s) => ({ ...s, slaap: sec }))
    }
  } catch (e) {
    mis('slaaptimer mislukt', e)
  }
}

// Waar het klinkt

let sonosStil = 0
let tik: ReturnType<typeof setInterval> | undefined
let vraagt = false

/** Kijkt mee met de speaker. Alleen zolang de app open is: de speaker speelt zelf door. */
function kijkMee(aan: boolean) {
  clearInterval(tik)
  tik = undefined
  if (!aan || !opSonos()) return
  let n = 0
  tik = setInterval(() => {
    const s = stand.get()
    if (s.speelt && !s.laadt) stand.set({ ...s, plek: s.plek + 1, slaap: s.slaap > 0 ? Math.max(1, s.slaap - 1) : s.slaap })
    if (n++ % 3 === 0) void kijkOpSonos()
  }, 1000)
  void kijkOpSonos()
}
async function kijkOpSonos() {
  const op = opSonos()
  const id = nu.get()
  if (!op || !id || vraagt || wisselt) return
  vraagt = true
  try {
    const s = await sonosSpeler.stand(op)
    if (wisselt || op !== opSonos() || id !== nu.get()) return
    const eerder = stand.get()
    const volgende = rij.get()[0]
    if (volgende && s.url && s.url === vind(volgende)?.a.url && s.url !== vind(id)?.a.url) {
      zetGehoord([id], true)
      nu.set(volgende)
      rij.set((r) => r.slice(1))
      rijBij()
    } else if (s.url && s.url !== vind(id)?.a.url) {
      // Iemand zette iets anders op de speaker
      bewaarNu()
      sonos.set((n) => ({ ...n, op: null, naam: '' }))
      kijkMee(false)
      stand.set({ ...STIL, plek: eerder.plek, duur: eerder.duur })
      return
    } else if (s.stil && eerder.duur && eerder.plek > eerder.duur - 20) return void afgelopen([id])
    sonosStil = 0
    const plek = s.stil ? eerder.plek : s.plek
    stand.set((n) => ({ ...n, plek, duur: s.duur || n.duur, speelt: s.speelt, laadt: s.laadt, fout: null }))
    if (Date.now() - laatstBewaard > 10_000 && s.speelt) bewaarPlek(plek, s.duur)
  } catch (e) {
    // Eén gemist antwoord is gewoon wifi; pas bij de derde zeggen we het
    if (++sonosStil === 3) {
      stand.set((n) => ({ ...n, speelt: false, laadt: false }))
      mis('sonos antwoordt niet', e)
    }
  } finally {
    vraagt = false
  }
}

/** Verplaatst het geluid, op dezelfde plek, en zegt of dat lukte. `null` is deze telefoon. */
export async function speelOp(doel: { baas: Kamer; naam: string } | null) {
  const s = stand.get()
  const was = opSonos()
  const id = nu.get()
  if ((doel?.baas.adres ?? null) === was) return true
  bewaarNu()
  const speelde = s.speelt
  wisselt++
  try {
    if (was) await sonosSpeler.pauze(was).catch(() => {})
    else if (geladen) {
      await afspeler.slaap(0)
      await afspeler.leeg()
    }
  } finally {
    wisselt--
  }
  geladen = false
  sonos.set((n) => ({ ...n, op: doel?.baas.adres ?? null, naam: doel?.naam ?? '' }))
  stand.set((n) => ({ ...n, slaap: 0 }))
  let goed = true
  if (id && (doel || speelde)) goed = await leg(id, s.plek, doel ? true : speelde)
  else if (id) stand.set((n) => ({ ...n, speelt: false }))
  kijkMee(true)
  return goed
}
/** Alle kamers bij elkaar, met deze als leider. */
export async function overal(groepen: Groep[]) {
  const baas = (groepen.find((g) => g.baas.adres === opSonos()) ?? groepen[0]!).baas
  for (const k of groepen.flatMap((g) => g.kamers)) if (k.id !== baas.id) await sonosSpeler.mee(k, baas).catch((e) => record('sonos groep', String(e)))
  const goed = await speelOp({ baas, naam: 'Overal in huis' })
  sonos.set((n) => ({ ...n, naam: 'Overal in huis' }))
  return goed
}
export async function alleenHier(kamer: Kamer) {
  await sonosSpeler.alleen(kamer)
  if (kamer.adres === opSonos()) {
    // Deze kamer leidde de groep: het geluid gaat met de rest mee, dus hier opnieuw opzetten
    sonos.set((n) => ({ ...n, naam: kamer.naam }))
    const id = nu.get()
    return id ? leg(id, stand.get().plek, stand.get().speelt) : true
  }
  return speelOp({ baas: kamer, naam: kamer.naam })
}
export const groepNaam = naamVan

// Meekijken met de speler van de telefoon

/** Wat de speler zelf heeft uitgespeeld, ook met de app dicht. */
function afgelopen(ids: string[], door: string | null = null) {
  const id = nu.get()
  const wilStil = stand.get().slaap === -1
  zetGehoord(ids, true)
  if (door) {
    nu.set(door)
    rij.set((r) => r.slice(r.indexOf(door) + 1))
    return
  }
  if (!id || !ids.includes(id)) return
  nu.set(null)
  geladen = false
  stand.set(STIL)
  // Op een Sonos gaat hij zelf niet door als de app de volgende niet kon klaarzetten
  if (opSonos() && !wilStil && rij.get()[0]) void speel(rij.get()[0]!)
}

/** Zolang dit loopt, weten we nog niet zeker wat er speelt en waar. */
let haaltBij: Promise<void> | null = null
/** Neemt over wat er gebeurde terwijl de app niet keek. */
function bij() {
  if (!opSonos()) haaltBij ??= neemOver().finally(() => (haaltBij = null))
  return haaltBij
}
async function neemOver() {
  const was = nu.get()
  try {
    const [l, s] = await Promise.all([afspeler.laatste(), afspeler.stand()])
    // Intussen koos je iets anders; wat is uitgespeeld blijft wel gehoord
    if (wisselt || nu.get() !== was) {
      const uit = l.gehoord.filter((id) => id !== nu.get())
      if (uit.length) zetGehoord(uit, true)
      return
    }
    // Zonder app in het geheugen telt wat de speler onthield, als dat nieuwer is dan wat wij weten
    const nieuwer = !!was && !!l.id && l.om > (luister.get()[l.id]?.om ?? 0) && l.om > (l.id === was ? 0 : (luister.get()[was]?.om ?? 0))
    const op = s.id ? (s.klaar ? null : s.id) : nieuwer ? l.id : null
    // Hij ging zelf verder, of iemand drukte op volgende op de koptelefoon of in de auto
    const door = op && op !== was && !l.gehoord.includes(op) && vind(op) ? op : null
    if (l.gehoord.length || door) afgelopen(l.gehoord, door)
    if (s.id && s.id === nu.get()) {
      geladen = true
      neem(s)
    } else if (!s.id && nieuwer && l.id === nu.get()) {
      stand.set((n) => ({ ...n, plek: l.plek, duur: duurVan(vind(l.id)!.a) }))
      bewaarPlek(l.plek, stand.get().duur)
    }
  } catch (e) {
    record('speler niet bereikbaar', String(e))
  }
}
function neem(s: SpelerStand) {
  const eerder = stand.get()
  stand.set({ plek: s.plek, duur: s.duur || eerder.duur, speelt: s.speelt, laadt: s.laadt, fout: s.fout, slaap: s.slaap })
  if (s.fout && !eerder.fout) {
    record('speler fout', s.fout)
    toast(/NETWORK|TIMEOUT|IO_UNSPECIFIED|web/.test(s.fout) ? 'Geen verbinding. Wat is opgehaald, speelt gewoon.' : 'Deze aflevering wil niet spelen.')
  }
  if (Date.now() - laatstBewaard > 10_000 || (eerder.speelt && !s.speelt)) if (s.plek > 0) bewaarPlek(s.plek, s.duur)
}

let begonnen = false
export function beginSpeler() {
  if (begonnen) return
  begonnen = true
  const id = nu.get()
  if (id && !vind(id)) nu.set(null)
  else if (id) stand.set((s) => ({ ...s, duur: duurVan(vind(id)!.a) }))
  // Alleen de laatste melding telt: loopt de app even achter, dan haalt hij in één keer bij
  let laatste: SpelerStand | null = null
  afspeler.luister((m) => {
    if (!laatste)
      setTimeout(() => {
        const s = laatste!
        laatste = null
        if (wisselt || opSonos()) return
        if (s.klaar || (s.id && s.id !== nu.get())) return void bij()
        if (s.id) neem(s)
      }, 0)
    laatste = m
  })
  // De app ging open via het vergrendelscherm of stond lang op de achtergrond
  onActive(() => void bij())
  void bij()
}
/** Alleen als je kijkt praten we met de speaker. */
export const kijk = (aan: boolean) => kijkMee(aan)

// Voor de schermen

export function useNu() {
  const id = useStore(nu)
  return useMemo(() => vind(id), [id])
}
/** Springt, met een weg terug als het een grote sprong was. */
export function gaMetTerug(naar: number, zin: string) {
  const was = stand.get().plek
  const id = nu.get()!
  void ga(naar)
  // Intussen kan de volgende al op staan
  if (Math.abs(was - naar) > 60) toastUndo(zin, () => void speel(id, was))
}

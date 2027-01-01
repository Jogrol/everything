import { record } from '@mini/shared/lib/log'
import { kluis } from './kluis'
import { vormVan } from './lees'
import { stuur } from './net'

/**
 * De Personal API van Garmin: officieel, alleen lezen en alleen je eigen gegevens.
 * Met de sleutel uit je Garmin-account haal je een dagpas, en met die dagpas de gegevens.
 * https://developer.garmin.com/gc-developer-program/personal/personal-api
 */
const BASIS = 'https://personal.connectapi.garmin.com'
const PAS = '/personalapitoken-service/personal-api/personal-api-key/token'
export const SLEUTELPAGINA = 'https://connect.garmin.com/app/settings/personalApiToken'

/** `sleutel` is verlopen of ingetrokken, `druk` is te vaak gevraagd, `garmin` is de rest. */
export type Soort = 'sleutel' | 'offline' | 'druk' | 'garmin'
export class GarminFout extends Error {
  constructor(
    readonly soort: Soort,
    readonly status?: number,
  ) {
    super(`garmin ${soort}${status ? ` ${status}` : ''}`)
  }
}

/** Instelbaar voor de tests. Garmin noemt geen grens, dus rustig aan. */
export const tempo = { tussen: 300, druk: 20_000, geduld: 30_000 }
const rust = (ms: number) => new Promise<void>((klaar) => setTimeout(klaar, ms))

interface Pas {
  waarde: string
  tot: number
}
let pas: Pas | null = null
/** Telt op bij een andere sleutel, zodat een oud verzoek geen oude pas terugzet. */
let ronde = 0
let pasBezig: Promise<string> | null = null

async function post(adres: string, opties: RequestInit): Promise<Response> {
  const stop = new AbortController()
  const klok = setTimeout(() => stop.abort(), tempo.geduld)
  try {
    return await stuur(adres, { ...opties, signal: stop.signal })
  } catch {
    throw new GarminFout('offline')
  } finally {
    clearTimeout(klok)
  }
}

/** Wanneer de pas verloopt staat in de pas zelf. Lukt lezen niet, dan geldt hij een uur. */
export function verloopt(jwt: string, nu = Date.now()) {
  try {
    const deel = jwt.split('.')[1]!.replaceAll('-', '+').replaceAll('_', '/')
    const { exp } = JSON.parse(atob(deel + '='.repeat((4 - (deel.length % 4)) % 4))) as { exp?: number }
    if (typeof exp === 'number') return exp * 1000
  } catch {}
  return nu + 3600_000
}

async function ruil(sleutel: string): Promise<Pas> {
  const a = await post(BASIS + PAS, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${sleutel}` } })
  if (!a.ok) {
    record('garmin-sleutel geweigerd', String(a.status))
    throw new GarminFout(a.status === 429 ? 'druk' : a.status >= 500 ? 'garmin' : 'sleutel', a.status)
  }
  const waarde = (await a.text()).trim().replace(/^"|"$/g, '')
  if (!waarde) throw new GarminFout('garmin', a.status)
  return { waarde, tot: verloopt(waarde) }
}

/** Probeert een sleutel en bewaart hem pas als Garmin hem aanneemt. */
export async function zetSleutel(ruw: string) {
  const sleutel = ruw.replace(/\s/g, '')
  const nieuw = await ruil(sleutel)
  await kluis.zet('sleutel', sleutel)
  await kluis.zet('pas', JSON.stringify(nieuw))
  ronde++
  pas = nieuw
  pasBezig = null
}
export const leesSleutel = () => kluis.lees('sleutel')
export async function wisSleutel() {
  ronde++
  pas = null
  pasBezig = null
  await kluis.wis('sleutel')
  await kluis.wis('pas')
}

function geldigePas(nieuw: boolean): Promise<string> {
  const bijna = Date.now() + 10 * 60_000
  if (!nieuw && pas && pas.tot > bijna) return Promise.resolve(pas.waarde)
  return (pasBezig ??= (async () => {
    const mijn = ronde
    try {
      if (!nieuw && !pas) {
        const oud = JSON.parse((await kluis.lees('pas')) ?? 'null') as Pas | null
        if (oud && oud.tot > bijna) return (pas = oud).waarde
      }
      const sleutel = await leesSleutel()
      if (!sleutel) throw new GarminFout('sleutel')
      const vers = await ruil(sleutel)
      if (mijn !== ronde) throw new GarminFout('sleutel')
      pas = vers
      await kluis.zet('pas', JSON.stringify(vers))
      return vers.waarde
    } finally {
      if (mijn === ronde) pasBezig = null
    }
  })())
}

let rij: Promise<unknown> = Promise.resolve()
/** Eén verzoek tegelijk, met een adempauze ertussen. */
function opBeurt<T>(werk: () => Promise<T>): Promise<T> {
  const beurt = rij.then(werk)
  rij = beurt.catch(() => {}).then(() => rust(tempo.tussen))
  return beurt
}

const gezien = new Set<string>()
type Vraag = Record<string, string | number | boolean | undefined>

/** Haalt iets op. `null` betekent: daar heeft Garmin niets van. */
async function vraag(pad: string, v: Vraag, accept: string): Promise<Response | null> {
  const zoek = Object.entries(v).filter(([, w]) => w !== undefined).map(([k, w]) => `${k}=${encodeURIComponent(String(w))}`).join('&')
  let opnieuw = false
  for (let keer = 0; ; ) {
    const waarde = await geldigePas(opnieuw)
    const a = await opBeurt(() => post(`${BASIS}${pad}${zoek ? `?${zoek}` : ''}`, { headers: { Accept: accept, Authorization: `Bearer ${waarde}` } }))
    if (a.status === 401) {
      if (opnieuw) throw new GarminFout('sleutel', 401)
      opnieuw = true
      continue
    }
    if (a.status === 429 && keer < 3) {
      const na = Number(a.headers.get('retry-after'))
      await rust(Math.min(na > 0 ? na * 1000 : tempo.druk * 2 ** keer, 120_000))
      keer++
      opnieuw = false
      continue
    }
    if (a.status === 204 || a.status === 404) return null
    if (!a.ok) {
      record('garmin weigert', `${soortPad(pad)} ${a.status}`)
      throw new GarminFout(a.status === 429 ? 'druk' : 'garmin', a.status)
    }
    return a
  }
}
/** Zonder datums en nummers, voor het logboek. */
const soortPad = (pad: string) => pad.replace(/\/\d[\d-]*/g, '/…')

export async function haal(pad: string, v: Vraag = {}): Promise<unknown> {
  const a = await vraag(pad, v, 'application/json')
  const tekst = await a?.text()
  if (!tekst) return null
  let json: unknown
  try {
    json = JSON.parse(tekst)
  } catch {
    record('garmin stuurt geen gegevens', soortPad(pad))
    throw new GarminFout('garmin')
  }
  if (!gezien.has(soortPad(pad))) {
    gezien.add(soortPad(pad))
    record('garmin stuurt', `${soortPad(pad)} ${vormVan(json)}`)
  }
  return json
}
export async function haalBestand(pad: string): Promise<Uint8Array | null> {
  const a = await vraag(pad, {}, 'application/zip, application/octet-stream, */*')
  const b = a && new Uint8Array(await a.arrayBuffer())
  return b?.length ? b : null
}

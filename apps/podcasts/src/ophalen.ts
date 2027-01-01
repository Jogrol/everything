import { record } from '@mini/shared/lib/log'
import { createStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Directory, File, Paths } from 'expo-file-system'
import * as Network from 'expo-network'
import { Platform } from 'react-native'
import { afleveringen, houd, isGehoord, vind } from './kast'
import { nu, opgehaald, rij, volg } from './opslag'
import { rijBij } from './speler'

/** Afleveringen op de telefoon zetten, voor in de trein. */

/** Wat er nu binnenkomt, van 0 tot 1. */
export const komtBinnen = createStore<Record<string, number>>({})
const stoppers = new Map<string, AbortController>()
const map = () => new Directory(Paths.document, 'afleveringen')
const naam = (id: string) => `${id.replace(/\W/g, '-')}.mp3`

export async function haalOp(id: string, stil = false) {
  const v = vind(id)
  if (!v || opgehaald.get()[id] || stoppers.has(id)) return
  if (Platform.OS === 'web') return void toast('Ophalen kan alleen op de telefoon.')
  const stop = new AbortController()
  stoppers.set(id, stop)
  komtBinnen.set((n) => ({ ...n, [id]: 0 }))
  const doel = new File(map(), `${naam(id)}.deel`)
  try {
    map().create({ idempotent: true, intermediates: true })
    let laatst = 0
    await File.downloadFileAsync(v.a.url, doel, {
      idempotent: true,
      signal: stop.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes <= 0 || Date.now() - laatst < 500) return
        laatst = Date.now()
        komtBinnen.set((n) => ({ ...n, [id]: bytesWritten / totalBytes }))
      },
    })
    const mb = (doel.size ?? 0) / 1e6
    if (mb < 0.02) throw new Error('leeg bestand')
    const af = new File(map(), naam(id))
    if (af.exists) af.delete()
    await doel.move(af)
    houd(id)
    opgehaald.set((n) => ({ ...n, [id]: { pad: af.uri, mb } }))
    if (!stil) toast('Staat op je telefoon')
  } catch (e) {
    const resten = new File(map(), `${naam(id)}.deel`)
    if (resten.exists) resten.delete()
    if (!stop.signal.aborted) {
      record('ophalen mislukt', String(e))
      if (!stil) toast('Ophalen lukte niet. Probeer het straks opnieuw.')
    }
  } finally {
    stoppers.delete(id)
    komtBinnen.set(({ [id]: _, ...rest }) => rest)
  }
}
export const stopOphalen = (id: string) => stoppers.get(id)?.abort()

export function haalWeg(id: string) {
  const o = opgehaald.get()[id]
  if (!o) return
  opgehaald.set(({ [id]: _, ...rest }) => rest)
  try {
    const f = new File(o.pad)
    if (f.exists) f.delete()
  } catch (e) {
    record('bestand weghalen mislukt', String(e))
  }
  // De speler kan dit bestand nog klaar hebben staan
  if (rij.get().includes(id)) rijBij()
}

const HOOGSTENS = 3
let loopt = false
/** Haalt op wat nieuw is bij podcasts waar dat aan staat, alleen op wifi, en ruimt op wat gehoord is. */
export async function houdVoorraad() {
  if (Platform.OS === 'web' || loopt) return
  loopt = true
  try {
    for (const id of Object.keys(opgehaald.get())) if (isGehoord(id) && nu.get() !== id && !rij.get().includes(id)) haalWeg(id)
    const auto = Object.values(volg.get()).filter((p) => p.auto)
    if (!auto.length || (await Network.getNetworkStateAsync()).type !== Network.NetworkStateType.WIFI) return
    for (const p of auto) for (const a of (afleveringen.get()[p.id] ?? []).slice(0, HOOGSTENS)) if (!isGehoord(a.id) && a.om > p.sinds - 7 * 86_400_000) await haalOp(a.id, true)
  } catch (e) {
    record('voorraad mislukt', String(e))
  } finally {
    loopt = false
  }
}

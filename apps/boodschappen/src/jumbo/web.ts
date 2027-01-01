import { createStore } from '@mini/shared/lib/store'
import { record } from '@mini/shared/lib/log'
import { Refused, type Line, type Product, type Shop } from '@mini/shared/shopping/basket'
import type { WebView } from 'react-native-webview'
import { HOME } from './page'

/** `uit` tot er iets bij Jumbo moet gebeuren; `achtergrond` werkt onzichtbaar; de rest toont de site. */
export const webMode = createStore<'uit' | 'achtergrond' | 'inloggen' | 'bestellen'>('uit')

let view: WebView<object> | null = null
/** Waar de site begint als hij nog niet open was. */
let start = HOME
export const startPage = () => start
export function attach(next: WebView<object> | null) {
  view = next
  // Een adres dat iets toevoegt mag nooit nog eens openen
  if (next) start = HOME
}

export function show(mode: 'inloggen' | 'bestellen', path: string) {
  const url = new URL(path, HOME).toString()
  record('jumbo', `toont ${mode}`)
  if (view) view.injectJavaScript(`location.href = ${JSON.stringify(url)}; true;`)
  else start = url
  webMode.set(mode)
}

interface Waiting {
  /** Nog eens vragen kan geen kwaad. */
  again: (() => void) | null
  got: () => void
  done: (value: unknown) => void
  fail: (error: Error) => void
}
const calls = new Map<string, Waiting>()
let n = 0

export function receive(raw: string) {
  let m: { boot?: boolean; log?: string; id?: string; got?: boolean; value?: unknown; error?: string; refused?: boolean }
  try {
    m = JSON.parse(raw)
  } catch {
    return
  }
  if (m?.log) record('jumbo', m.log)
  // De site ging naar een andere pagina: wat de vorige nog moest beantwoorden, komt niet meer
  if (m?.boot) return [...calls.values()].forEach((c) => c.again?.())
  const call = calls.get(m?.id ?? '')
  if (!call) return
  if (m.got) call.got()
  else if (m.error !== undefined) call.fail(m.refused ? new Refused(m.error) : new Error(m.error))
  else call.done(m.value)
}

function ask<T>(op: string, arg: unknown = null, ms = 30_000): Promise<T> {
  if (webMode.get() === 'uit') webMode.set('achtergrond')
  const id = `${Date.now()}-${++n}`
  return new Promise<T>((resolve, reject) => {
    const send = () => view?.injectJavaScript(`window.__mini && window.__mini(${JSON.stringify(id)}, ${JSON.stringify(op)}, ${JSON.stringify(arg)}); true;`)
    // De pagina kan nog aan het laden zijn
    let again = setInterval(send, 600)
    // Bleef de site op een andere pagina hangen, zoals die van het inloggen, begin dan opnieuw
    const restart = setTimeout(() => {
      if (heard || webMode.get() !== 'achtergrond') return
      record('jumbo', `geen contact bij ${op}, opent de site opnieuw`)
      view?.injectJavaScript(`location.href = ${JSON.stringify(HOME)}; true;`)
    }, 10_000)
    let heard = false
    const end = () => {
      clearInterval(again)
      clearTimeout(limit)
      clearTimeout(restart)
      calls.delete(id)
    }
    const limit = setTimeout(() => {
      end()
      reject(new Error(heard ? `geen antwoord op ${op}` : `geen contact met de site (${op})`))
    }, ms)
    calls.set(id, {
      again:
        op === 'loggedIn' || op === 'search' || op === 'bought'
          ? () => {
              clearInterval(again)
              again = setInterval(send, 600)
              send()
            }
          : null,
      got: () => {
        heard = true
        clearInterval(again)
      },
      done: (value) => (end(), resolve(value as T)),
      fail: (error) => (end(), reject(error)),
    })
    send()
  })
}

export const jumbo: Shop & { loggedIn: (ms?: number) => Promise<boolean>; bought: () => Promise<Product[]> } = {
  loggedIn: (ms) => ask<boolean>('loggedIn', null, ms),
  bought: () => ask<Product[]>('bought'),
  search: (terms) => ask<Product[]>('search', terms),
  add: (lines) => ask<Line[]>('add', lines),
  remove: async (ids) => void (await ask('remove', ids)),
}

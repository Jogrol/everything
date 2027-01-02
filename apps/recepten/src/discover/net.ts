import type { Fetch } from './sites'

const queues = new Map<string, Promise<unknown>>()

/** Rustig aan: per site één verzoek tegelijk, met een kleine pauze. */
export const get: Fetch = (url) => {
  const site = url.split('/')[2]!
  const turn = async () => {
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 20_000)
    try {
      const r = await fetch(url, { signal: stop.signal })
      if (!r.ok) throw new Error(`${site} gaf ${r.status}`)
      return await r.text()
    } finally {
      clearTimeout(timer)
    }
  }
  const mine = (queues.get(site) ?? Promise.resolve()).then(() => new Promise((done) => setTimeout(done, 250))).then(turn)
  queues.set(site, mine.catch(() => {}))
  return mine
}

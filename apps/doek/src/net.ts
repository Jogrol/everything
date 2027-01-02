import type { Haal } from '@mini/shared/uit/types'

const rijen = new Map<string, Promise<unknown>>()

/** Rustig aan: per site één verzoek tegelijk, met een kleine pauze. */
export const haal: Haal = (url) => {
  const site = url.split('/')[2]!
  const beurt = async () => {
    const stop = new AbortController()
    const klok = setTimeout(() => stop.abort(), 30_000)
    try {
      const r = await fetch(url, { signal: stop.signal })
      if (!r.ok) throw new Error(`${site} gaf ${r.status}`)
      return await r.text()
    } finally {
      clearTimeout(klok)
    }
  }
  // YouTube is op tien verzoeken per keer berekend; de theaters krijgen er één tegelijk
  if (site === 'www.youtube.com') return beurt()
  const mijn = (rijen.get(site) ?? Promise.resolve()).then(() => new Promise((r) => setTimeout(r, 250))).then(beurt)
  rijen.set(site, mijn.catch(() => {}))
  return mijn
}

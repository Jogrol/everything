import { Platform } from 'react-native'

/** In de browser mag een pagina niet zomaar bij andere sites; dan loopt het via `node scripts/doorgeef-podcasts.mjs`. */
export const via = (url: string) => (Platform.OS === 'web' && /^https?:/.test(url) && !url.startsWith('http://localhost') ? `http://localhost:8098/?url=${encodeURIComponent(url)}` : url)

export async function vraag(url: string, { kop, wacht = 25_000, ...rest }: RequestInit & { kop?: Record<string, string>; wacht?: number } = {}) {
  const stop = new AbortController()
  const klok = setTimeout(() => stop.abort(), wacht)
  try {
    const r = await fetch(via(url), { ...rest, headers: kop, signal: stop.signal })
    // De tekst hoort binnen dezelfde tijd binnen te zijn
    return { status: r.status, kop: r.headers, tekst: r.status === 304 ? '' : await r.text() }
  } finally {
    clearTimeout(klok)
  }
}
export async function haal(url: string) {
  const r = await vraag(url)
  if (r.status !== 200) throw new Error(`${url.split('/')[2]} gaf ${r.status}`)
  return r.tekst
}

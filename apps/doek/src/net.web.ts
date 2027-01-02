import type { Haal } from '@mini/shared/uit/types'

/** Een browser mag niet zomaar bij andere sites. `node scripts/doorgeef.mjs` haalt ze op, alleen om te ontwikkelen. */
export const haal: Haal = async (url) => {
  const r = await fetch(`http://localhost:8099/?url=${encodeURIComponent(url)}`)
  if (!r.ok) throw new Error(`doorgeven gaf ${r.status}`)
  return r.text()
}

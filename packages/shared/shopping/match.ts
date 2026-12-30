import { normalize } from './categories'

export interface Candidate {
  name: string
  uses: number
}

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

function score(query: string, name: string): number | null {
  const n = normalize(name)
  if (n === query) return null
  if (n.startsWith(query)) return 0
  const words = n.split(/[\s-]+/)
  if (words.some((w) => w.startsWith(query))) return 1
  if (n.includes(query)) return 2
  const allowed = query.length >= 7 ? 2 : query.length >= 4 ? 1 : 0
  if (!allowed) return null
  const best = Math.min(...words.map((w) => distance(query, w.slice(0, query.length + 1))), distance(query, n.slice(0, query.length)))
  return best <= allowed ? 3 + best : null
}

export function suggest<T extends Candidate>(input: string, list: T[], exclude: Set<string>, limit = 4): T[] {
  const query = normalize(input)
  if (query.length < 2) return []
  return list
    .filter((c) => !exclude.has(normalize(c.name)))
    .map((c) => ({ c, s: score(query, c.name) }))
    .filter((x): x is { c: T; s: number } => x.s !== null)
    .sort((a, b) => a.s - b.s || b.c.uses - a.c.uses)
    .slice(0, limit)
    .map((x) => x.c)
}

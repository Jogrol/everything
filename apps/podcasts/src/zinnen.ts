import { houd } from './kast'
import type { Regel } from './model'
import { zinnen } from './opslag'

/** Bewaart een zin, of haalt hem weer weg. Geeft de weg terug. */
export function wisselZin(a: string, r: Regel) {
  const was = zinnen.get()
  const id = `${a}@${r.s}`
  if (was.some((z) => z.id === id)) zinnen.set(was.filter((z) => z.id !== id))
  else {
    houd(a)
    zinnen.set([{ id, a, s: r.s, wie: r.wie, z: r.z }, ...was])
  }
  return () => zinnen.set(was)
}
export function zinWeg(id: string) {
  const was = zinnen.get()
  zinnen.set(was.filter((z) => z.id !== id))
  return () => zinnen.set(was)
}

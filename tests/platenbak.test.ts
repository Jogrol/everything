import { describe, expect, it } from 'vitest'
import { bakTekst, dagdeel, kiesTien, totStraks, type Kaart } from '../apps/muziek/src/muziek/tien'

const plaat = (id: string, jaar: number, meer: Partial<Kaart> = {}): Kaart => ({ id, uri: '', titel: id, artiest: id, artiestId: `a-${id}`, jaar: `${jaar}`, hoes: null, hoesKlein: null, aantal: 10, soort: 'album', waarom: '', ...meer })
const reeks = (naam: string, n: number, jaar: number, meer = {}) => Array.from({ length: n }, (_, i) => plaat(`${naam}${i}`, jaar, meer))
const op = (u: number, m = 0, dag = 2) => new Date(2027, 0, dag, u, m)
const oud = (l: Kaart[]) => l.filter((a) => Number(a.jaar) < 2007).length

describe('de platenbak', () => {
  it('wisselt om zes uur, en de nacht hoort bij de avond ervoor', () => {
    expect(dagdeel(op(5, 59))).toBe(dagdeel(op(18, 0, 1)))
    expect(dagdeel(op(6))).not.toBe(dagdeel(op(5, 59)))
    expect(dagdeel(op(17, 59))).toBe(dagdeel(op(6)))
    expect(dagdeel(op(18))).not.toBe(dagdeel(op(17, 59)))
    expect(dagdeel(op(2, 0, 1))).toBe(dagdeel(new Date(2026, 11, 31, 20)))
    expect(totStraks(op(17, 30))).toBe(1_800_000)
    expect(totStraks(op(23))).toBe(3_600_000)
    expect(bakTekst(op(20), 10)).toEqual({ onder: 'Tien platen voor vanavond', straks: 'Morgenochtend liggen hier tien andere' })
    expect(bakTekst(op(9), 1).onder).toBe('Eén plaat voor vanochtend')
  })
  it('legt er tien neer met vier oude, uit albums en uit likes', () => {
    for (let keer = 0; keer < 50; keer++) {
      const t = kiesTien([...reeks('mijn', 20, 2015), ...reeks('mijnoud', 5, 1975)], [...reeks('like', 300, 2018), ...reeks('likeoud', 40, 1985)], [], 2027)
      expect(new Set(t.map((a) => a.id)).size).toBe(10)
      expect(oud(t)).toBe(4)
      expect(t.filter((a) => a.id.startsWith('mijn')).length).toBeGreaterThanOrEqual(3)
    }
  })
  it('nooit twee van dezelfde artiest, en singles alleen als er niets anders is', () => {
    const t = kiesTien([...reeks('zelfde', 30, 2015, { artiestId: 'x' }), ...reeks('ander', 6, 2016)], reeks('single', 20, 2020, { soort: 'single', aantal: 1 }), [], 2027)
    expect(t).toHaveLength(10)
    expect(t.filter((a) => a.artiestId === 'x')).toHaveLength(1)
    expect(t.filter((a) => a.soort === 'single')).toHaveLength(3)
  })
  it('laat rusten wat er net lag, en pakt bij gebrek het langst geleden', () => {
    const alles = reeks('p', 24, 2015)
    const eerst = kiesTien(alles, [], [], 2027).map((a) => a.id)
    const dan = kiesTien(alles, [], eerst, 2027).map((a) => a.id)
    expect(dan.some((id) => eerst.includes(id))).toBe(false)
    const derde = kiesTien(alles, [], [...dan, ...eerst], 2027).map((a) => a.id)
    expect(derde.some((id) => dan.includes(id))).toBe(false)
    // Alles ouder dan twintig jaar mag ook gewoon
    expect(kiesTien(reeks('o', 12, 1970), [], [], 2027)).toHaveLength(10)
    expect(kiesTien([], [], [], 2027)).toEqual([])
  })
})

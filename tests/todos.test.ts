import { describe, expect, it } from 'vitest'
import { deadline, monthGrid, nextSaturday, shift } from '../packages/shared/todos/dates'
import { dropPlace, finished, inList, positionBefore, positionLast, readyParent, stepsOf, type Todo } from '../packages/shared/todos/model'
import { describeTodos, joinSteps } from '../packages/shared/todos/notice'

const todo = (id: string, extra: Partial<Todo> = {}): Todo => ({
  id, household_id: 'h', created_at: '2026-01-01', title: id, notes: null, due_date: null, assignee: null, done: false, done_at: null, list: 'soon', parent_id: null, position: 1, ...extra,
})

describe('datums', () => {
  it('telt af naar een deadline', () => {
    const at = (iso: string) => deadline(iso, '2026-12-31')
    expect([at('2026-12-29'), at('2026-12-30'), at('2026-12-31'), at('2027-01-01')].map((d) => d.label)).toEqual(['2 dagen te laat', '1 dag te laat', 'Vandaag', 'Morgen'])
    expect(at('2027-01-14').label).toBe('Nog 14 dagen')
    expect(at('2027-01-15').label).toBe('Vóór vr 15 jan')
    expect(at('2026-12-30').urgency).toBe('late')
  })
  it('verspringt niet als de klok verzet wordt', () => {
    expect(shift('2027-03-27', 1)).toBe('2027-03-28')
    expect(shift('2027-03-28', 1)).toBe('2027-03-29')
    expect(shift('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('vindt het weekend', () => {
    expect(['2026-12-31', '2027-01-02', '2027-01-03'].map(nextSaturday)).toEqual(['2027-01-02', '2027-01-02', '2027-01-09'])
  })
  it('begint weken op maandag', () => {
    const jan = monthGrid(2027, 0)
    expect(jan[0]!.map((d) => d?.day ?? 0)).toEqual([0, 0, 0, 0, 1, 2, 3])
    expect(jan.flat().filter(Boolean)).toHaveLength(31)
    expect(monthGrid(2027, 1)).toHaveLength(4)
  })
})

describe('volgorde', () => {
  const list = [todo('a', { position: 10 }), todo('b', { position: 20 }), todo('c', { position: 30 })]
  it('zet een taak tussen, voor of achter de rest', () => {
    expect(positionBefore(list, 'c', 'b')).toBe(15)
    expect(positionBefore(list, 'c', 'a')).toBe(-990)
    expect(positionBefore(list, 'a', null)).toBe(1030)
    expect(positionBefore(list, 'a', 'c')).toBe(25)
  })
  it('zet een nieuwe taak altijd onderaan', () => {
    expect(positionLast(list, 500)).toBe(500)
    expect(positionLast([todo('ver', { position: 900 })], 500)).toBe(901)
    expect(positionLast([], 500)).toBe(500)
  })
  it('houdt lijsten, stappen en afgerond uit elkaar', () => {
    const all = [...list, todo('s', { parent_id: 'a' }), todo('l', { list: 'later' }), todo('oud', { done: true, done_at: '2026-02-01' }), todo('net', { done: true, done_at: '2026-03-01' })]
    expect(inList(all, 'soon').map((t) => t.id)).toEqual(['a', 'b', 'c'])
    expect(stepsOf(all, 'a').map((t) => t.id)).toEqual(['s'])
    expect(finished(all).map((t) => t.id)).toEqual(['net', 'oud'])
  })
  it('weet wanneer de laatste stap gezet is', () => {
    const all = [todo('p'), todo('s1', { parent_id: 'p', done: true }), todo('s2', { parent_id: 'p' })]
    expect(readyParent(all, 's2')?.id).toBe('p')
    expect(readyParent([...all, todo('s3', { parent_id: 'p' })], 's2')).toBeNull()
    expect(readyParent(all, 'p')).toBeNull()
  })
})

describe('slepen', () => {
  const places = [
    { list: 'soon' as const, bottom: 200, rows: [{ id: 'a', top: 50, height: 60 }, { id: 'b', top: 110, height: 60 }] },
    { list: 'later' as const, bottom: 400, rows: [] },
  ]
  it('vindt de plek onder de vinger', () => {
    expect(dropPlace(places, 60, 'b')).toEqual({ list: 'soon', beforeId: 'a' })
    expect(dropPlace(places, 60, 'a')).toEqual({ list: 'soon', beforeId: 'b' })
    expect(dropPlace(places, 190, 'a')).toEqual({ list: 'soon', beforeId: null })
    expect(dropPlace(places, 900, 'a')).toEqual({ list: 'later', beforeId: null })
  })
})

describe('melding', () => {
  const none = { added: [], removed: [], changed: [] }
  const root = todo('Kast')
  const step = todo('Schuren', { parent_id: 'Kast' })
  it('noemt een taak met stappen één keer', () => {
    expect(describeTodos({ ...none, added: [root, step] }, [root, step])).toBe('Kast is toegevoegd')
    expect(describeTodos({ ...none, removed: [step, root] }, [root, step])).toBe('Kast is verwijderd')
    expect(describeTodos({ ...none, added: [root, todo('Tuin')] }, [])).toBe('2 taken toegevoegd')
  })
  it('zegt wat er aan een taak veranderde', () => {
    const change = (patch: Partial<Todo>) => describeTodos({ ...none, changed: [{ before: root, after: { ...root, ...patch } }] }, [root])
    expect(change({ done: true })).toBe('Kast is afgevinkt')
    expect(change({ list: 'later' })).toBe('Kast staat nu bij Later')
    expect(change({ notes: 'x' })).toBe('Kast is gewijzigd')
    expect(describeTodos({ ...none, added: [step, todo('Lakken', { parent_id: 'Kast' })] }, [root, step])).toBe('Kast is gewijzigd')
    expect(describeTodos(none, [])).toBeNull()
  })
  it('voegt stappen samen die net na hun taak binnenkomen', () => {
    const joined = joinSteps({ ...none, added: [root] }, { ...none, added: [step] })
    expect(joined.added).toEqual([root, step])
    expect(joinSteps(null, { ...none, added: [step] }).added).toEqual([step])
    expect(joinSteps({ ...none, added: [todo('Tuin')] }, { ...none, added: [step] }).added).toEqual([step])
  })
})

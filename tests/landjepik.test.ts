import { expect, it, vi } from 'vitest'
import { B, H, LIJN, maakSpel } from '../apps/landjepik/src/spel/regels'
import { landkaart, tegels, vlakken } from '../apps/landjepik/src/spel/tekening'

const zaad = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647
/** Speelt tot er iets gebeurt. */
function tot(s: ReturnType<typeof maakSpel>, seconden = 8) {
  for (let t = 0; t < seconden * 120; t++) {
    const uit = s.stap(1 / 120)
    if (uit.length) return uit
  }
  return []
}
const stil = (s: ReturnType<typeof maakSpel>, x: number, y: number) => s.ballen.forEach((b) => Object.assign(b, { x, y, vx: 0.01, vy: 0.01 }))

it('pakt het stuk zonder ballen en haalt het level bij 75%', () => {
  const s = maakSpel(1, zaad(3))
  stil(s, 5.5, 40.5)
  s.stuur(0, 1)
  expect(tot(s)).toEqual(['stuk'])
  expect(s.deel).toBe(50)
  expect([s.lijn.length, s.hoeken.length]).toEqual([0, 0])
  Object.assign(s.speler, { x: 1, y: 30, nx: 1, ny: 30, p: 0 })
  s.stuur(1, 0)
  expect(tot(s)).toEqual(['stuk', 'klaar'])
  expect(s.klaar).toBe(true)
})

it('kost een leven als een bal de lijn raakt, en zet je terug aan de kant', () => {
  const s = maakSpel(1, zaad(3))
  stil(s, 5.5, 40.5)
  s.stuur(0, 1)
  while (s.lijn.length < 6) s.stap(1 / 120)
  Object.assign(s.ballen[0]!, { x: s.speler.x - 1, y: 4.5, vx: 9, vy: 0.01 })
  expect(tot(s, 1)).toEqual(['raak'])
  expect([s.levens, s.speler.x, s.speler.y, s.veld.includes(LIJN)]).toEqual([2, B >> 1, 1, false])
})

it('negeert omkeren op je lijn, en je eigen lijn kost een leven', () => {
  const s = maakSpel(1, zaad(3))
  stil(s, 5.5, 40.5)
  s.stuur(0, 1)
  while (s.lijn.length < 5) s.stap(1 / 120)
  s.stuur(0, -1)
  while (s.lijn.length < 8) expect(s.stap(1 / 120)).toEqual([])
  const loop = (dx: number, dy: number, n: number) => {
    s.stuur(dx, dy)
    for (let i = 0; i < n * 8; i++) if (s.stap(1 / 120).length) return true
    return false
  }
  expect([loop(1, 0, 3), loop(0, -1, 3), loop(-1, 0, 6)]).toEqual([false, false, true])
  expect(s.levens).toBe(2)
})

it('houdt elke bal op zijn eigen terrein, wat je ook doet', () => {
  for (const level of [1, 3, 8])
    for (let spel = 1; spel <= 12; spel++) {
      const rnd = zaad(spel * 97)
      const s = maakSpel(level, rnd)
      for (let n = 0; n < 120 * 60 && !s.klaar && !s.af; n++) {
        if (n % 30 === 0 && rnd() < 0.5) s.stuur(...([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[Math.floor(rnd() * 4)]!)
        s.stap(1 / 120)
        for (const b of s.ballen) {
          const c = s.veld[Math.floor(b.y) * B + Math.floor(b.x)]!
          if (b.land ? c < 1 : c > 0) throw new Error(`level ${level}, spel ${spel}: bal staat verkeerd`)
        }
      }
    }
})

it('tekent elk vakje precies één keer', () => {
  const s = maakSpel(1, zaad(3))
  stil(s, 5.5, 40.5)
  s.stuur(0, 1)
  tot(s)
  const maat = (v: { b: number; h: number }[]) => v.reduce((n, { b, h }) => n + b * h, 0)
  const nieuw = s.veld.filter((c) => c === 2).length
  expect(maat(tegels(s.veld, 2, [17, 42]))).toBe(nieuw)
  expect(maat(vlakken((i) => s.veld[i] === 2))).toBe(nieuw)
  expect(maat(vlakken(() => true))).toBe(B * H)
  expect(landkaart(s.veld, 2, 10).stukken).toHaveLength(1)
  expect(landkaart(s.veld, 1, 10).stukken).toHaveLength(0)
})

it('onthoudt hoe ver je bent, en Claude doet hetzelfde als de knoppen', async () => {
  vi.resetModules()
  const kast = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kast.get(k) ?? null, setItem: (k: string, v: string) => void kast.set(k, v) })
  vi.doMock('expo-sqlite/localStorage/install', () => ({}))
  vi.doMock('@mini/shared/lib/platform', () => ({ haptic: () => {} }))
  const { runAction } = await import('../packages/shared/agent/define')
  const { acties } = await import('../apps/landjepik/src/claude/acties')
  const spel = await import('../apps/landjepik/src/spel/spel')
  const doe = (naam: string, input = {}) => runAction(acties, naam, input, { late: false })

  await expect(doe('speel', { level: 4 })).rejects.toThrow('nog niet gehaald')
  spel.wijzig({ verst: 5, level: 2 })
  await doe('speel', { level: 4 })
  expect([spel.stand.get().fase, spel.stand.get().spel.level]).toEqual(['wacht', 4])
  const loopt = spel.stand.get().spel
  spel.stuur(0, 1)
  expect(spel.stand.get().fase).toBe('speelt')
  const anders = await doe('instellen', { tempo: 'rustig' })
  expect([loopt.tempo, spel.stand.get().spel]).toEqual([0.75, loopt])
  await anders.back!.run()
  expect(loopt.tempo).toBe(1)
  await expect(doe('instellen', { level: 1 })).rejects.toThrow('Er loopt een spel')
  const nieuw = await doe('speel', { level: 1 })
  await nieuw.back!.run()
  expect([spel.stand.get().spel, spel.stand.get().fase, spel.instellingen.get().level]).toEqual([loopt, 'pauze', 4])
  await doe('bedien', { wat: 'stoppen' })
  const terug = await doe('begin_opnieuw')
  expect(JSON.parse(kast.get('landjepik:stand')!)).toMatchObject({ level: 1, verst: 1 })
  await terug.back!.run()
  expect((await doe('stand')).result).toMatchObject({ verst_gekomen: 5, scherm: 'beginscherm' })
})

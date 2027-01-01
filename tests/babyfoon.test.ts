import { randomBytes } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../apps/babyfoon/src/lijn/willekeurig', () => ({ willekeurig: (n: number) => new Uint8Array(randomBytes(n)) }))

import { begin, berichtSleutel, gelijk, kamerVan, koppelKamer, nieuweCode, nieuwGeheim, open, sluit } from '../apps/babyfoon/src/lijn/geheim'
import { balken, decibel, duur, maakLuisteraar } from '../apps/babyfoon/src/lijn/geluid'

describe('koppelen', () => {
  it('geeft beide kanten dezelfde sleutel bij dezelfde code', () => {
    const [o, b] = [begin('482715'), begin('482715')]
    const [so, sb] = [o.rond('ouder', b.eigen)!, b.rond('baby', o.eigen)!]
    expect(so.sleutel).toEqual(sb.sleutel)
    expect(gelijk(so.bewijs('baby'), sb.bewijs('baby'))).toBe(true)
    expect(so.bewijs('ouder')).not.toBe(so.bewijs('baby'))
  })
  it('klopt niet bij een andere code, en weigert onzin', () => {
    const [o, b] = [begin('482715'), begin('482716')]
    expect(gelijk(o.rond('ouder', b.eigen)!.bewijs('baby'), b.rond('baby', o.eigen)!.bewijs('baby'))).toBe(false)
    expect(o.rond('ouder', '00'.repeat(32))).toBeNull()
    expect(o.rond('ouder', 'zz')).toBeNull()
    expect(o.rond('ouder', o.eigen)).toBeNull()
  })
  it('verklapt de server hooguit twee cijfers', () => {
    expect(koppelKamer('482715')).toBe('koppel-48')
    for (let i = 0; i < 50; i++) expect(nieuweCode()).toMatch(/^\d{6}$/)
  })
})

describe('berichten', () => {
  const g = nieuwGeheim()
  const s = berichtSleutel(g)
  it('gaan heen en weer, maar niet na knoeien of uit de verkeerde richting', () => {
    const doos = sluit(s, 'baby', { t: 'hallo' })
    expect(open(s, 'baby', doos)).toEqual({ t: 'hallo' })
    expect(open(s, 'ouder', doos)).toBeNull()
    expect(open(berichtSleutel(nieuwGeheim()), 'baby', doos)).toBeNull()
    expect(open(s, 'baby', doos.slice(0, -1) + (doos.endsWith('0') ? '1' : '0'))).toBeNull()
    expect(open(s, 'baby', 'onzin')).toBeNull()
  })
  it('de kamernaam is niet het geheim', () => {
    expect(kamerVan(g)).toMatch(/^[0-9a-f]{64}$/)
    expect(kamerVan(g)).not.toBe(g)
  })
})

describe('geluid', () => {
  it('rekent om naar decibel', () => {
    expect(decibel(0.5, 0.5)).toBe(0)
    expect(decibel(0.00005, 0.5)).toBeCloseTo(-40)
    expect(decibel(0, 0.5)).toBe(-100)
    expect(decibel(1, 0)).toBe(-100)
  })
  it('slaat niet aan op één tik, wel op aanhoudend geluid, en meteen op een gil', () => {
    const a = maakLuisteraar()
    expect(a(-38, 0, 'normaal')).toBe(false)
    expect(a(-70, 500, 'normaal')).toBe(false)
    expect(a(-38, 5000, 'normaal')).toBe(false)
    expect(a(-38, 5500, 'normaal')).toBe(true)
    expect(maakLuisteraar()(-20, 0, 'normaal')).toBe(true)
  })
  it('blijft aan tijdens lang huilen en wordt pas na acht stille seconden rustig', () => {
    const a = maakLuisteraar()
    for (let t = 0; t <= 600_000; t += 500) a(-30, t, 'normaal')
    expect(a(-70, 607_500, 'normaal')).toBe(true)
    expect(a(-70, 608_500, 'normaal')).toBe(false)
  })
  it('luistert naar de gekozen grens', () => {
    const twee = (v: 'zacht' | 'normaal' | 'hard') => {
      const a = maakLuisteraar()
      a(-45, 0, v)
      return a(-45, 500, v)
    }
    expect([twee('zacht'), twee('normaal'), twee('hard')]).toEqual([true, false, false])
  })
  it('vouwt een lange avond samen zonder de pieken te verliezen', () => {
    expect(balken([0, 1])).toEqual([0, 1])
    const lang = Array<number>(500).fill(0)
    lang[333] = 0.9
    expect(balken(lang)).toHaveLength(27)
    expect(Math.max(...balken(lang))).toBe(0.9)
  })
  it('zegt hoe lang', () => {
    expect([2000, 12_000, 60_000, 4_320_000, 3_660_000, 7_200_000].map(duur)).toEqual(['sinds net', 'al 12 seconden', 'al 1 minuut', 'al 1 uur en 12 minuten', 'al 1 uur en 1 minuut', 'al 2 uur'])
  })
})

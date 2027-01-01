import { describe, expect, it, vi } from 'vitest'

vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('expo-router', () => ({ router: { push: vi.fn(), setParams: vi.fn(), dismissTo: vi.fn() }, usePathname: () => '/' }))
vi.hoisted(() => {
  const la = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => la.get(k) ?? null, setItem: (k: string, w: string) => void la.set(k, w), removeItem: (k: string) => void la.delete(k), length: 0, key: () => null })
})
vi.mock('../apps/polsslag/src/garmin/sync', () => ({ ververs: async () => {}, zorgLijn: async () => true, zorgSpoor: async () => true }))

import { acties as babyfoon } from '../apps/babyfoon/src/acties'
import { bladOpen, keuzes, rol } from '../apps/babyfoon/src/lijn/keuzes'
import { acties as polsslag } from '../apps/polsslag/src/acties'
import { plus, vandaag } from '../apps/polsslag/src/garmin/datum'
import { dagen, sporten } from '../apps/polsslag/src/garmin/opslag'
import { describeActions, runAction } from '../packages/shared/agent/define'

describe('Claude en Babyfoon', () => {
  const doe = (naam: string, input: object = {}, late = false) => runAction(babyfoon, naam, input, { late })
  it('verandert alleen instellingen, in beeld en met een weg terug', async () => {
    rol.set('ouder')
    const klaar = await doe('stel_in', { geluid: 'alleen_trillen', waarschuw_vanaf: 'zacht' })
    expect(keuzes.get()).toMatchObject({ horen: 'uit', vanaf: 'zacht', camera: 'voor' })
    expect(bladOpen.get()).toBe(true)
    await klaar.back!.run()
    expect(keuzes.get()).toMatchObject({ horen: 'bij', vanaf: 'normaal' })
  })
  it('zet niets stil als de app dicht was, en kan niet aan- of uitzetten', async () => {
    await expect(doe('stel_in', { geluid: 'alleen_trillen' }, true)).rejects.toThrow('niet veranderd')
    expect(keuzes.get().horen).toBe('bij')
    expect(babyfoon.map((a) => a.name)).toEqual(['instellingen', 'stel_in'])
  })
})

describe('Claude en Polsslag', () => {
  const doe = (input: object) => runAction(polsslag, 'open', input, { late: false })
  it('houdt elk antwoord buiten de database en laat niets klaarstaan', () => {
    for (const a of describeActions(polsslag)) expect(a).toMatchObject({ live: true, readOnly: true })
  })
  it('geeft wat op het scherm staat', async () => {
    const dag = plus(vandaag(), -1)
    dagen.set({ [dag]: { rust: 51, stappen: 9000 } })
    sporten.set([])
    expect((await doe({ scherm: 'dag', dag: 'gisteren' })).result).toMatchObject({ dag, metingen: { 'Hartslag in rust': '51 per min', Stappen: '9.000' }, nacht: 'niet gemeten' })
    await expect(doe({ scherm: 'dag', dag: plus(vandaag(), 1) })).rejects.toThrow('moet nog komen')
    await expect(doe({ scherm: 'slaap', dag: '2026-02-31' })).rejects.toThrow('JJJJ-MM-DD')
    await expect(doe({ scherm: 'activiteit' })).rejects.toThrow('nog geen sport')
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

const updates = vi.hoisted(() => ({ isEnabled: true, isEmergencyLaunch: false, isEmbeddedLaunch: false, updateId: 'abc', createdAt: new Date('2027-01-02T06:00:00Z') as Date | null }))
const sent = vi.hoisted(() => [] as Record<string, unknown>[])
vi.hoisted(() => {
  vi.stubGlobal('__DEV__', false)
  const kept = new Map<string, string>([
    // Een regel van de vorige versie, nog niet verstuurd
    ['mini:logboek', JSON.stringify({ entries: [{ at: '2027-01-01T10:00:00Z', event: 'oud', detail: null, version: '1.1.0' }], unsent: 1 })],
  ])
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) })
})
vi.mock('react', () => ({ useEffect: (run: () => void) => run() }))
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { addEventListener: () => ({ remove: () => {} }) } }))
vi.mock('expo-constants', () => ({ default: { expoConfig: { version: '1.2.0' } } }))
vi.mock('expo-updates', () => updates)
vi.mock('../packages/shared/lib/supabase', () => ({
  supabase: { from: () => ({ insert: async (rows: Record<string, unknown>[]) => (sent.push(...rows), { error: null }) }) },
}))

import { sendLog, useLogSync } from '../packages/shared/lib/log'
import { running } from '../packages/shared/lib/updates'

describe('logboek', () => {
  beforeEach(() => void (sent.length = 0))

  it('stuurt pas met een login, en houdt bij elke regel de versie die hem schreef', async () => {
    await sendLog()
    expect(sent).toEqual([])
    useLogSync('muziek', 'ik')
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    expect(sent.map((r) => [r.app, r.user_id, r.event, r.version])).toEqual([
      ['muziek', 'ik', 'oud', '1.1.0'],
      ['muziek', 'ik', 'app geopend', '1.2.0'],
    ])
  })

  it('zegt welke update er draait', () => {
    expect(running()).toBe('update abc van 2027-01-02T06:00')
    updates.isEmbeddedLaunch = true
    expect(running()).toBe('zoals geïnstalleerd')
    updates.isEmergencyLaunch = true
    expect(running()).toContain('teruggevallen')
  })
})

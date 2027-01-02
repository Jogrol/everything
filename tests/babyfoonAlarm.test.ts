import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Hart = { t: 'hart'; db: number; mic: boolean; [k: string]: unknown }
const wereld = vi.hoisted(() => ({
  alarm: [] as string[],
  regels: [] as string[],
  ouderPost: null as null | ((s: unknown) => void),
  babyPost: null as null | ((s: unknown) => void),
  gestuurd: [] as any[],
  pcs: [] as any[],
  energie: 0,
}))

vi.mock('@mini/shared/lib/toast', () => ({ toast: () => {} }))
vi.mock('expo-battery', () => ({ getBatteryLevelAsync: async () => 1, getBatteryStateAsync: async () => 2, BatteryState: { CHARGING: 2, FULL: 3 } }))
vi.mock('react-native', () => ({ AppState: { currentState: 'active' } }))
vi.mock('../apps/babyfoon/src/lijn/geheim', () => ({
  berichtSleutel: () => '', kamerVan: () => 'k', nieuwId: () => Math.random().toString(36).slice(2), open: (_: unknown, __: unknown, s: unknown) => s, sluit: (_: unknown, __: unknown, s: unknown) => s,
}))
vi.mock('../apps/babyfoon/src/lijn/keuzes', () => {
  const nu = { kamer: 'Kamer', horen: 'bij', vanaf: 'normaal', camera: 'voor' }
  return { keuzes: { get: () => nu, subscribe: () => () => {} } }
})
vi.mock('../apps/babyfoon/src/lijn/post', () => ({
  ijsServers: async () => [],
  openPost: (_: string, op: (s: any) => void) => {
    wereld.ouderPost = wereld.babyPost = op
    return { stuur: (s: unknown) => wereld.gestuurd.push(s), sluit: () => {} }
  },
}))
vi.mock('../apps/babyfoon/src/lijn/toestel', () => ({
  vraagToegang: async () => ({ microfoon: true, camera: false }),
  toestel: new Proxy({}, { get: (_, naam) => (naam === 'alarm' ? (aan: boolean, kop: string) => wereld.alarm.push(aan ? kop : 'stil') : naam === 'werkBij' ? (_kamer: string, tekst: string) => wereld.regels.push(tekst) : naam === 'opActie' ? () => () => {} : naam === 'volume' ? () => 1 : naam === 'licht' ? () => null : () => {}) }),
}))
vi.mock('../apps/babyfoon/src/lijn/rtc', () => {
  class Pc {
    connectionState = 'connected'
    localDescription = { sdp: '' }
    kanaal = { readyState: 'open', berichten: [] as Hart[], onmessage: null as any, send: (s: string) => this.kanaal.berichten.push(JSON.parse(s)) }
    ondatachannel: any
    constructor() {
      wereld.pcs.push(this)
    }
    addTrack() {}
    addTransceiver = () => ({ sender: { track: null, replaceTrack: async () => {} } })
    createDataChannel = () => this.kanaal
    createOffer = async () => ({})
    createAnswer = async () => ({})
    setLocalDescription = async () => {}
    setRemoteDescription = async () => {}
    close = () => (this.connectionState = 'closed')
    getStats = async () => new Map([['m', { type: 'media-source', kind: 'audio', totalAudioEnergy: wereld.energie, totalSamplesDuration: Date.now() / 1000 }]])
  }
  return { RTCPeerConnection: Pc, openMicrofoon: async () => ({ getAudioTracks: () => [{}], getTracks: () => [] }), openCamera: async () => null, stopStroom: () => {}, speler: () => ({ volume: () => {}, stop: () => {} }), stroomVan: () => ({}) }
})

const verder = (s: number) => vi.advanceTimersByTimeAsync(s * 1000)

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  Object.assign(wereld, { gestuurd: [], pcs: [], energie: 0 })
  wereld.alarm.length = 0
  wereld.regels.length = 0
})
afterEach(() => vi.useRealTimers())

describe('alarm bij de ouder', () => {
  const begin = async () => {
    const m = await import('../apps/babyfoon/src/lijn/ouder')
    await m.startOuder('geheim')
    const hart = (mic: boolean) => ({ t: 'hart', db: -70, accu: 90, laadt: true, lux: null, mic, beeld: false, camera: true, lamp: false })
    /** Zoveel seconden hartslagen over een verse verbinding. */
    const slaan = async (s: number, mic: boolean) => {
      await verder(11)
      wereld.ouderPost!({ ...wereld.gestuurd.findLast((x) => x.t === 'hallo'), t: 'aanbod', sdp: '' })
      await verder(0)
      const pc = wereld.pcs.at(-1)
      pc.ondatachannel({ channel: pc.kanaal })
      for (let i = 0; i < s * 2; i++) {
        pc.kanaal.onmessage({ data: JSON.stringify(hart(mic)) })
        await verder(0.5)
      }
    }
    return { ...m, slaan }
  }

  it('klinkt één keer voor een kapotte microfoon en opnieuw na verloren contact', async () => {
    const { slaan, ouderStand, stopOuder } = await begin()
    await slaan(3, false)
    expect(wereld.alarm).toEqual(['Ga even kijken'])
    expect(wereld.regels.at(-1)).toMatch(/^Geen geluid/)
    await verder(17)
    expect(wereld.alarm).toEqual(['Ga even kijken', 'Geen contact'])
    expect(ouderStand.get().fase).toBe('weg')
    await slaan(3, false)
    expect(wereld.alarm).toEqual(['Ga even kijken', 'Geen contact', 'stil', 'Ga even kijken'])
    stopOuder()
  })
  it('blijft stil nadat je het stil zette, tot er iets nieuws misgaat', async () => {
    const { slaan, alarmStil, ouderStand, stopOuder } = await begin()
    await slaan(1, false)
    alarmStil()
    await slaan(2, false)
    expect(wereld.alarm).toEqual(['Ga even kijken', 'stil'])
    expect(ouderStand.get().alarmStil).toBe(true)
    await verder(17)
    expect(wereld.alarm.at(-1)).toBe('Geen contact')
    expect(ouderStand.get().alarmStil).toBe(false)
    stopOuder()
  })
  it('gaat uit als de microfoon het weer doet', async () => {
    const { slaan, stopOuder } = await begin()
    await slaan(2, false)
    await slaan(2, true)
    expect(wereld.alarm).toEqual(['Ga even kijken', 'stil'])
    stopOuder()
  })
})

describe('de microfoon bij de baby', () => {
  it('geldt na 30 seconden niets als stuk, en blijft dat na een nieuwe verbinding', async () => {
    const { startBaby } = await import('../apps/babyfoon/src/lijn/baby')
    const b = (await startBaby('geheim', 'Kamer')) as { stop: () => void }
    const verbind = async (ronde: string) => {
      wereld.babyPost!({ t: 'hallo', ouder: 'o', ronde })
      await verder(0)
      return wereld.pcs.at(-1).kanaal.berichten as Hart[]
    }
    /** De ouder laat elke seconde van zich horen, zoals in het echt. */
    const samen = async (s: number) => {
      for (let i = 0; i < s; i++) {
        wereld.pcs.at(-1).kanaal.onmessage({ data: JSON.stringify({ t: 'wens', kijk: false, lamp: false, kant: 'voor' }) })
        await verder(1)
      }
    }
    const leeft = (v: number) => void (wereld.energie += v)
    let uit = await verbind('1')
    for (let i = 0; i < 10; i++) (leeft(0.001), await samen(1))
    expect(uit.at(-1)!.mic).toBe(true)
    await samen(15)
    expect(uit.at(-1)!.mic).toBe(true)
    uit = await verbind('2')
    await samen(18)
    expect(uit.at(-1)!.mic).toBe(false)
    wereld.pcs.at(-1).connectionState = 'disconnected'
    await verder(5)
    uit = await verbind('3')
    await samen(1)
    expect(uit.every((h) => !h.mic)).toBe(true)
    leeft(0.001)
    await samen(1)
    expect(uit.at(-1)!.mic).toBe(true)
    b.stop()
  })
})

import { createStore } from '@mini/shared/lib/store'
import * as Battery from 'expo-battery'
import { AppState } from 'react-native'
import { RITME, type Hart, type Seintje, type Wens } from './afspraak'
import { decibel } from './geluid'
import { berichtSleutel, kamerVan, open, sluit } from './geheim'
import { elke } from './klok'
import { ijsServers, openPost, type Post } from './post'
import { openCamera, openMicrofoon, RTCPeerConnection, stopStroom } from './rtc'
import { toestel, vraagToegang } from './toestel'

export interface BabyStand {
  luisteraars: number
  accu: number
  laadt: boolean
  /** Iemand kijkt mee; `lamp` als het scherm licht moet geven. */
  kijkt: boolean
  lamp: boolean
  niveau: number
}
const begin: BabyStand = { luisteraars: 0, accu: 100, laadt: false, kijkt: false, lamp: false, niveau: -100 }
export const babyStand = createStore<BabyStand>(begin)

interface Lijn {
  ouder: string
  ronde: string
  pc: RTCPeerConnection
  kanaal: RTCDataChannel
  beeld: RTCRtpSender
  wachtrij: RTCIceCandidateInit[]
  klaar: boolean
  gehoord: number
  wens: Wens | null
}

const STIL = 20_000

export type StartFout = 'microfoon' | 'mislukt'

/** Zet deze telefoon aan als babyfoon. Moet gebeuren met de app in beeld: Android geeft de microfoon anders niet. */
export async function startBaby(geheim: string, kamer: string): Promise<{ fout: StartFout } | { stop: () => void }> {
  const mag = await vraagToegang('baby', true)
  if (!mag.microfoon) return { fout: 'microfoon' }
  let microfoon: MediaStream
  try {
    toestel.start('baby', 'Babyfoon staat aan', `${kamer} luistert mee`, mag.camera)
    microfoon = await openMicrofoon()
  } catch {
    toestel.stop()
    return { fout: 'mislukt' }
  }
  toestel.accuVrij()

  const sleutel = berichtSleutel(geheim)
  const lijnen = new Map<string, Lijn>()
  let post: Post | null = null
  let gestopt = false
  let camera: MediaStream | null = null
  let cameraKant = ''
  let cameraBezig = false
  let cameraOk = mag.camera
  let meting = { energie: -1, duur: 0, op: 0 }
  /** Hoe lang de microfoon al helemaal niets geeft. Loopt door over een verbroken verbinding heen. */
  let stilte = 0
  babyStand.set(begin)

  const stuur = (s: Seintje) => post?.stuur(sluit(sleutel, 'baby', s))
  const weg = (lijn: Lijn) => {
    if (lijnen.get(lijn.ouder) === lijn) lijnen.delete(lijn.ouder)
    lijn.pc.close()
  }

  async function bied(ouder: string, ronde: string) {
    const vorige = lijnen.get(ouder)
    if (vorige?.ronde === ronde) return
    if (vorige) weg(vorige)
    const pc = new RTCPeerConnection({ iceServers: await ijsServers() })
    if (gestopt) return pc.close()
    pc.addTrack(microfoon.getAudioTracks()[0]!, microfoon)
    const beeld = pc.addTransceiver('video', { direction: 'sendonly' }).sender
    const kanaal = pc.createDataChannel('lijn', { ordered: true })
    const lijn: Lijn = { ouder, ronde, pc, kanaal, beeld, wachtrij: [], klaar: false, gehoord: Date.now(), wens: null }
    const tussendoor = lijnen.get(ouder)
    if (tussendoor) weg(tussendoor)
    lijnen.set(ouder, lijn)
    pc.onicecandidate = (e) => e.candidate && stuur({ t: 'pad', ouder, ronde, naar: 'ouder', pad: e.candidate.toJSON() })
    kanaal.onmessage = (e) => {
      try {
        const m = JSON.parse(String(e.data)) as Wens
        if (m.t !== 'wens') return
        lijn.gehoord = Date.now()
        lijn.wens = m
      } catch {
        /* onleesbaar: overslaan */
      }
    }
    await pc.setLocalDescription(await pc.createOffer())
    stuur({ t: 'aanbod', ouder, ronde, sdp: pc.localDescription!.sdp })
  }

  async function ontvang(tekst: string) {
    const s = open(sleutel, 'ouder', tekst) as Seintje | null
    if (!s || gestopt) return
    if (s.t === 'hallo') return bied(s.ouder, s.ronde)
    if (s.t !== 'antwoord' && s.t !== 'pad') return
    const lijn = lijnen.get(s.ouder)
    if (!lijn || lijn.ronde !== s.ronde) return
    if (s.t === 'antwoord') {
      await lijn.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp })
      lijn.klaar = true
      for (const pad of lijn.wachtrij.splice(0)) await lijn.pc.addIceCandidate(pad)
    } else if (s.naar === 'baby') {
      if (lijn.klaar) await lijn.pc.addIceCandidate(s.pad)
      else lijn.wachtrij.push(s.pad)
    }
  }

  /** De camera staat alleen aan zolang er iemand kijkt. */
  async function regelBeeld() {
    if (cameraBezig) return
    const kijkers = [...lijnen.values()].filter((l) => l.wens?.kijk)
    const kant = kijkers[0]?.wens?.kant ?? 'voor'
    cameraBezig = true
    try {
      if (!kijkers.length || (camera && cameraKant !== kant)) {
        if (camera) {
          for (const l of lijnen.values()) await l.beeld.replaceTrack(null)
          stopStroom(camera)
          camera = null
        }
      }
      if (kijkers.length && !camera && mag.camera) {
        camera = await openCamera(kant)
        cameraKant = kant
        cameraOk = true
      }
      const spoor = camera?.getVideoTracks()[0]
      if (gestopt) {
        stopStroom(camera)
        camera = null
        return
      }
      for (const l of kijkers) {
        if (!spoor || l.beeld.track?.id === spoor.id) continue
        await l.beeld.replaceTrack(spoor)
        const p = l.beeld.getParameters()
        if (p.encodings?.[0]) {
          p.encodings[0].maxBitrate = 600_000
          await l.beeld.setParameters(p).catch(() => {})
        }
      }
      for (const l of lijnen.values()) if (!l.wens?.kijk && l.beeld.track) await l.beeld.replaceTrack(null)
    } catch {
      cameraOk = false
    } finally {
      cameraBezig = false
    }
    const lamp = kijkers.some((l) => l.wens?.lamp)
    if (lamp !== babyStand.get().lamp) toestel.lamp(lamp)
    const kijkt = kijkers.length > 0
    babyStand.set((nu) => (nu.kijkt === kijkt && nu.lamp === lamp ? nu : { ...nu, kijkt, lamp }))
  }

  async function meet() {
    const lijn = [...lijnen.values()].find((l) => l.pc.connectionState === 'connected')
    if (!lijn) {
      meting = { energie: -1, duur: 0, op: 0 }
      return -100
    }
    let db = -100
    const stats = (await lijn.pc.getStats()) as unknown as Map<string, { type: string; kind?: string; totalAudioEnergy?: number; totalSamplesDuration?: number }>
    stats.forEach((r) => {
      if (r.type !== 'media-source' || r.kind !== 'audio') return
      const energie = r.totalAudioEnergy ?? 0
      const duur = r.totalSamplesDuration ?? 0
      const nu = Date.now()
      if (meting.energie >= 0 && duur >= meting.duur) {
        db = decibel(energie - meting.energie, duur - meting.duur)
        // Een echte microfoon ruist altijd een beetje; volledige stilte betekent dat hij is afgepakt
        stilte = energie > meting.energie ? 0 : stilte + nu - meting.op
      }
      meting = { energie, duur, op: nu }
    })
    return db
  }

  let meetBezig = false
  const klok = elke(RITME, async () => {
    const nu = Date.now()
    for (const l of [...lijnen.values()]) if (nu - l.gehoord > STIL) weg(l)
    regelBeeld()
    if (meetBezig) return
    meetBezig = true
    try {
      const db = await meet().catch(() => -100)
      if (gestopt) return
      const { accu, laadt, lamp } = babyStand.get()
      const hart: Hart = {
        t: 'hart',
        db: Math.round(db),
        accu,
        laadt,
        lux: toestel.licht(),
        mic: stilte < 30_000,
        beeld: !!camera,
        camera: mag.camera && cameraOk,
        lamp: lamp && AppState.currentState === 'active',
      }
      let luisteraars = 0
      for (const l of lijnen.values()) {
        if (l.kanaal.readyState !== 'open') continue
        luisteraars++
        l.kanaal.send(JSON.stringify(hart))
      }
      babyStand.set((s) => (s.luisteraars === luisteraars && s.niveau === hart.db ? s : { ...s, luisteraars, niveau: hart.db }))
    } finally {
      meetBezig = false
    }
  })

  const accu = async () => {
    try {
      const [deel, staat] = await Promise.all([Battery.getBatteryLevelAsync(), Battery.getBatteryStateAsync()])
      const laadt = staat === Battery.BatteryState.CHARGING || staat === Battery.BatteryState.FULL
      babyStand.set((s) => ({ ...s, accu: deel < 0 ? 100 : Math.round(deel * 100), laadt: laadt || deel < 0 }))
    } catch {
      babyStand.set((s) => ({ ...s, accu: 100, laadt: true }))
    }
  }
  accu()
  const accuKlok = elke(15_000, accu)
  post = openPost(kamerVan(geheim), (tekst) => void ontvang(tekst).catch(() => {}), () => void stuur({ t: 'er' }))

  return {
    stop() {
      if (gestopt) return
      gestopt = true
      stuur({ t: 'gestopt', op: Date.now() })
      klok()
      accuKlok()
      for (const l of [...lijnen.values()]) weg(l)
      stopStroom(camera)
      stopStroom(microfoon)
      if (babyStand.get().lamp) toestel.lamp(false)
      toestel.stop()
      post?.sluit()
      babyStand.set(begin)
    },
  }
}

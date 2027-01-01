import type { Afspeler, Klank, SpelerStand } from './klank'
import { via } from './net'

/** Voor in de browser, om aan de schermen te werken: dezelfde speler, met een gewoon audio-element. */
const geluid = new Audio()
geluid.preload = 'auto'
let rij: Klank[] = []
let gehoord: string[] = []
let fout: string | null = null
let slaapt = 0
let klok: ReturnType<typeof setTimeout> | undefined
const oren = new Set<(s: SpelerStand) => void>()

const stand = (): SpelerStand => ({
  id: rij[0]?.id ?? null,
  plek: geluid.currentTime,
  duur: Number.isFinite(geluid.duration) ? geluid.duration : 0,
  speelt: !!rij.length && !geluid.paused && !geluid.ended,
  laadt: !!rij.length && geluid.readyState < 2 && !fout,
  klaar: geluid.ended,
  fout,
  slaap: slaapt < 0 ? -1 : slaapt ? Math.max(1, (slaapt - Date.now()) / 1000) : 0,
})
const meld = () => oren.forEach((o) => o(stand()))
for (const naam of ['play', 'pause', 'seeked', 'loadedmetadata']) geluid.addEventListener(naam, meld)
setInterval(() => !geluid.paused && meld(), 1000)
geluid.addEventListener('error', () => {
  if (!rij.length) return
  fout = 'web'
  meld()
})
geluid.addEventListener('ended', () => {
  gehoord.push(rij[0]!.id)
  const door = slaapt >= 0
  slaapt = 0
  if (rij.length > 1) {
    rij = rij.slice(1)
    laad(rij[0]!.begin, door)
  }
  meld()
})
function laad(plek: number, speel: boolean) {
  fout = null
  geluid.src = rij[0]!.url.startsWith('http') ? via(rij[0]!.url) : rij[0]!.url
  geluid.currentTime = plek
  if (speel) void geluid.play().catch(() => {})
}

export const afspeler: Afspeler = {
  async laatste() {
    const g = gehoord
    gehoord = []
    return { id: null, plek: 0, om: 0, gehoord: g }
  },
  stand: async () => stand(),
  async zet(items, plek, speel) {
    rij = items
    laad(plek, speel)
  },
  async rij(items) {
    if (rij.length) rij = [rij[0]!, ...items]
  },
  async speel() {
    if (fout) laad(geluid.currentTime, true)
    else await geluid.play().catch(() => {})
  },
  async pauze() {
    geluid.pause()
  },
  async ga(plek) {
    geluid.currentTime = plek
  },
  async leeg() {
    rij = []
    geluid.pause()
    geluid.removeAttribute('src')
    meld()
  },
  async toon(snelheid) {
    geluid.defaultPlaybackRate = geluid.playbackRate = snelheid
  },
  async slaap(na) {
    clearTimeout(klok)
    slaapt = na > 0 ? Date.now() + na * 1000 : na
    if (na > 0)
      klok = setTimeout(() => {
        slaapt = 0
        geluid.pause()
      }, na * 1000)
    meld()
  },
  async kleuren(url) {
    const beeld = new Image()
    beeld.crossOrigin = 'anonymous'
    beeld.src = via(url)
    await beeld.decode()
    const doek = document.createElement('canvas')
    doek.width = doek.height = 40
    const d = doek.getContext('2d')!
    d.drawImage(beeld, 0, 0, 40, 40)
    const punten = d.getImageData(0, 0, 40, 40).data
    const tel = new Map<number, [number, number, number, number]>()
    for (let i = 0; i < punten.length; i += 4) {
      const [r, g, b] = [punten[i]!, punten[i + 1]!, punten[i + 2]!]
      const k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
      const v = tel.get(k) ?? [0, 0, 0, 0]
      tel.set(k, [v[0] + r, v[1] + g, v[2] + b, v[3] + 1])
    }
    return [...tel.values()]
      .sort((a, b) => b[3] - a[3])
      .slice(0, 12)
      .map(([r, g, b, n]) => ({ kleur: `#${[r, g, b].map((x) => Math.round(x / n).toString(16).padStart(2, '0')).join('')}`.toUpperCase(), deel: n / 1600 }))
  },
  open: async () => [],
  luister(oor) {
    oren.add(oor)
    return () => oren.delete(oor)
  },
}

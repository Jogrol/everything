export type Vanaf = 'zacht' | 'normaal' | 'hard'

/** Vanaf hoeveel decibel (0 is het hardste wat de microfoon aankan) iets als geluid telt. */
export const DREMPEL: Record<Vanaf, number> = { zacht: -50, normaal: -42, hard: -32 }
const NAGALM = 8000
const VENSTER = 2000

/** Gemiddelde sterkte tussen twee metingen van WebRTC. */
export function decibel(energie: number, duur: number) {
  if (!(duur > 0) || !(energie > 0)) return -100
  return Math.max(-100, Math.min(0, 10 * Math.log10(energie / duur)))
}

/** 0 tot 1, voor de cirkel. */
export const uitslag = (db: number) => Math.max(0, Math.min(1, (db + 62) / 45))

/** Maakt van losse metingen "geluid" of "rustig". Eén tik telt niet, een harde gil wel meteen. */
export function maakLuisteraar() {
  let luid: number[] = []
  let laatst = 0
  let geluid = false
  return (db: number, nu: number, vanaf: Vanaf) => {
    const grens = DREMPEL[vanaf]
    luid = luid.filter((t) => nu - t < VENSTER)
    if (db >= grens) {
      luid.push(nu)
      if (geluid || luid.length >= 2 || db >= grens + 12) {
        geluid = true
        laatst = nu
      }
    } else if (geluid && nu - laatst > NAGALM) geluid = false
    return geluid
  }
}

export const BALKEN = 27
/** De avond in hooguit 27 balkjes: het hardste moment per stuk, 0 is stil. */
export function balken(minuten: readonly number[], n = BALKEN) {
  if (minuten.length <= n) return [...minuten]
  return Array.from({ length: n }, (_, i) => {
    const van = Math.floor((i * minuten.length) / n)
    return Math.max(...minuten.slice(van, Math.max(van + 1, Math.floor(((i + 1) * minuten.length) / n))))
  })
}

export function duur(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 5) return 'sinds net'
  if (s < 60) return `al ${s} seconden`
  const m = Math.floor(s / 60)
  if (m < 60) return `al ${m} ${m === 1 ? 'minuut' : 'minuten'}`
  const u = Math.floor(m / 60)
  return `al ${u} uur${m % 60 ? ` en ${m % 60} ${m % 60 === 1 ? 'minuut' : 'minuten'}` : ''}`
}
export const klok = (t: number) => new Date(t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })

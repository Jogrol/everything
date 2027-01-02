import { tint } from '@mini/shared/ui/tints'
import { B, H } from './regels'

/** Van het veld naar vormen op het scherm. `s` is de maat van een vakje. */
const TINTEN = [tint.zand, tint.blad, tint.lila, tint.roze, tint.stro, tint.bos, tint.oranje]
export const kleurVan = (stuk: number) => TINTEN[(stuk - 2) % TINTEN.length]!

/** Gelijke vakjes naast elkaar worden één strook, en gelijke stroken onder elkaar één vlak. */
export function vlakken(hoort: (i: number) => boolean) {
  const uit: { x: number; y: number; b: number; h: number }[] = []
  for (let y = 0; y < H; y++)
    for (let x = 0; x < B; x++) {
      if (!hoort(y * B + x)) continue
      const van = x
      while (x + 1 < B && hoort(y * B + x + 1)) x++
      const boven = uit.find((v) => v.x === van && v.b === x - van + 1 && v.y + v.h === y)
      if (boven) boven.h++
      else uit.push({ x: van, y, b: x - van + 1, h: 1 })
    }
  return uit
}

const pad = (v: ReturnType<typeof vlakken>, s: number) => v.map(({ x, y, b, h }) => `M${x * s} ${y * s}h${b * s}v${h * s}h${-b * s}z`).join('')

/** Het land tot en met stuk `tot`: een pad per tint, de grenzen tussen stukken en de schaduw op het water. */
export function landkaart(veld: Int16Array, tot: number, s: number) {
  const land = (i: number) => veld[i]! >= 1 && veld[i]! <= tot
  const stukken = Array.from({ length: Math.max(0, tot - 1) }, (_, n) => n + 2).map((n) => ({ kleur: kleurVan(n), d: pad(vlakken((i) => veld[i] === n), s) }))
  let grens = ''
  let oever = ''
  for (let y = 1; y < H; y++)
    for (let x = 1; x < B; x++) {
      const i = y * B + x
      for (const [j, opzij] of [[i - 1, true], [i - B, false]] as const) {
        const streep = (dik: number, schuif: number) => (opzij ? `M${x * s + schuif} ${y * s}h${dik}v${s}h${-dik}z` : `M${x * s} ${y * s + schuif}h${s}v${dik}h${-s}z`)
        if (land(i) && land(j) && veld[i] !== veld[j] && veld[i]! > 1 && veld[j]! > 1) grens += streep(2, -1)
        if (!land(i) && land(j)) oever += streep(s * 0.3, 0)
      }
    }
  return { kant: pad(vlakken((i) => veld[i] === 1), s), stukken, grens, oever }
}

const TEGEL = 4
/** Een vers stuk in tegels, die vanaf de plek waar je het sloot verschijnen. */
export function tegels(veld: Int16Array, stuk: number, [px, py]: readonly [number, number]) {
  const uit: { x: number; y: number; b: number; h: number; na: number }[] = []
  for (let ty = 0; ty < H; ty += TEGEL)
    for (let tx = 0; tx < B; tx += TEGEL) {
      const na = Math.round(Math.hypot(tx + TEGEL / 2 - px, ty + TEGEL / 2 - py) * 12)
      const hoort = (i: number) => veld[i] === stuk && Math.floor((i % B) / TEGEL) * TEGEL === tx && Math.floor(Math.floor(i / B) / TEGEL) * TEGEL === ty
      for (const v of vlakken(hoort)) uit.push({ ...v, na })
    }
  return uit
}

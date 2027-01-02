/** Kleuren rond een plaat, afgeleid van de hoes. De hoes zelf blijft onaangeroerd. */
export interface Tint {
  /** Voor het label en de gespeelde groeven. */
  kl: string
  /** De lichte helft van het label. */
  zacht: string
  licht: string
  donker: string
  /** Leesbaar als tekst op `licht`. */
  tekst: string
  /** Leesbaar als tekst op `donker`. */
  tekstDonker: string
}

type RGB = [number, number, number]
const naarRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
const naarHex = (rgb: RGB) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase()

function naarHsl([r, g, b]: RGB): RGB {
  const [x, y, z] = [r / 255, g / 255, b / 255]
  const max = Math.max(x, y, z)
  const min = Math.min(x, y, z)
  const d = max - min
  const l = (max + min) / 2
  if (!d) return [0, 0, l]
  const h = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}

function vanHsl(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return naarHex([f(0) * 255, f(8) * 255, f(4) * 255])
}

const helder = (hex: string) => {
  const [r, g, b] = naarRgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as RGB
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string) {
  const [x, y] = [helder(a), helder(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** Zoekt vanaf `l` de eerste lichtheid die genoeg afsteekt. */
function leesbaar(h: number, s: number, l: number, grond: string, stap: number, nodig = 4.6) {
  let kleur = vanHsl(h, s, l)
  for (let i = 0; i < 50 && contrast(kleur, grond) < nodig; i++) kleur = vanHsl(h, s, Math.max(0, Math.min(1, (l += stap))))
  return kleur
}

export function tintVan(hex: string): Tint {
  const [h, s0, l0] = naarHsl(naarRgb(hex))
  // Een grijze hoes blijft grijs; felle kleuren worden een tikje rustiger
  const s = Math.min(s0, 0.72)
  const l = Math.max(0.26, Math.min(0.48, l0))
  const licht = vanHsl(h, Math.min(s, 0.45), 0.945)
  const donker = vanHsl(h, Math.min(s, 0.24), 0.07)
  // Wit op het label moet leesbaar zijn
  const kl = leesbaar(h, s, l, '#FFFFFF', -0.01, 3.6)
  return { kl, zacht: vanHsl(h, Math.min(s, 0.6), 0.82), licht, donker, tekst: leesbaar(h, s, l, licht, -0.01), tekstDonker: leesbaar(h, Math.min(s, 0.6), 0.78, donker, 0.01) }
}

/** Kiest uit de kleuren van een hoes de meest sprekende die er ook echt veel in zit. */
export function kiesKleur(kleuren: { kleur: string; deel: number }[]) {
  let beste = { kleur: '#5B6266', score: -1 }
  for (const { kleur, deel } of kleuren) {
    const [, s, l] = naarHsl(naarRgb(kleur))
    const score = Math.sqrt(deel) * (0.12 + s * (1 - Math.abs(2 * l - 0.9)))
    if (score > beste.score) beste = { kleur, score }
  }
  return beste.kleur
}

export const RUSTIG = tintVan('#5B6266')

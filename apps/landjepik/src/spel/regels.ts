/**
 * De spelregels, zonder scherm. Een veld van B bij H vakjes:
 * 0 is water, LIJN is je eigen lijn, 1 is de kant, en vanaf 2 telt elk veroverd stuk door.
 */
export const B = 34
export const H = 44
export const DOEL = 75
export const LIJN = -1
const RAND = 2

export const tempos = { rustig: 0.75, gewoon: 1, snel: 1.3 }
export type Tempo = keyof typeof tempos

interface Bal {
  x: number
  y: number
  vx: number
  vy: number
  /** Loopt over het land in plaats van door het water. */
  land: boolean
}
export type Gebeurtenis = 'raak' | 'stuk' | 'klaar'
export type Spel = ReturnType<typeof maakSpel>

export function maakSpel(level: number, rnd: () => number = Math.random) {
  const veld = new Int16Array(B * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) if (x < RAND || y < RAND || x >= B - RAND || y >= H - RAND) veld[y * B + x] = 1
  const totaal = (B - 2 * RAND) * (H - 2 * RAND)

  const bal = (x: number, y: number, v: number, land: boolean): Bal => {
    const hoek = ((35 + rnd() * 20) * Math.PI) / 180
    return { x, y, land, vx: Math.cos(hoek) * v * (rnd() < 0.5 ? -1 : 1), vy: Math.sin(hoek) * v * (rnd() < 0.5 ? -1 : 1) }
  }
  const v = Math.min(8 + level * 0.6, 15)
  const ballen: Bal[] = []
  for (let i = 0; i < Math.min(level + 1, 8); i++) ballen.push(bal(6 + rnd() * (B - 12), 14 + rnd() * (H - 22), v, false))
  for (let i = 0; i < (level < 3 ? 0 : level < 7 ? 1 : 2); i++) ballen.push(bal(B / 2 + (i ? 6 : -6), H - 1, v * 0.8, true))

  /** Van vakje (x, y) onderweg naar (nx, ny); `p` is hoe ver. */
  const k = { x: B >> 1, y: 1, nx: B >> 1, ny: 1, p: 0, dx: 0, dy: 0 }
  const s = {
    level,
    veld,
    ballen,
    speler: k,
    /** Vakjes van de lijn, op volgorde. */
    lijn: [] as number[],
    /** Begin en bochten van de lijn. */
    hoeken: [] as [number, number][],
    levens: 3,
    /** Veroverd, in procenten. */
    deel: 0,
    tijd: 0,
    /** Nummer van het laatste stuk land. */
    stuk: 1,
    klaar: false,
    af: false,
    /** Zoveel seconden kan niets je raken. */
    veilig: 0,
    tempo: 1,
    stuur,
    stap,
    plek: (): [number, number] => [k.x + (k.nx - k.x) * k.p + 0.5, k.y + (k.ny - k.y) * k.p + 0.5],
  }
  let wens: [number, number][] = []

  function stuur(dx: number, dy: number) {
    // Twee bochten vooruit is genoeg; de laatste telt
    if (wens.length > 1) wens.pop()
    wens.push([dx, dy])
  }

  function stop() {
    k.dx = k.dy = 0
    wens = []
    s.lijn = []
    s.hoeken = []
  }

  function raak(uit: Gebeurtenis[]) {
    if (s.veilig > 0) return
    const [x, y] = s.hoeken[0] ?? [k.x, k.y]
    for (const i of s.lijn) veld[i] = 0
    stop()
    Object.assign(k, { x, y, nx: x, ny: y, p: 0 })
    s.veilig = 1.2
    s.af = --s.levens === 0
    uit.push('raak')
  }

  /** Alles waar nog een bal bij kan blijft water, de rest is van jou. */
  function sluit(uit: Gebeurtenis[]) {
    const open = new Uint8Array(B * H)
    const rij: number[] = []
    const bezoek = (i: number) => {
      if (veld[i] !== 0 || open[i]) return
      open[i] = 1
      rij.push(i)
    }
    for (const b of ballen) if (!b.land) bezoek(Math.floor(b.y) * B + Math.floor(b.x))
    while (rij.length) {
      const i = rij.pop()!
      for (const j of [i - 1, i + 1, i - B, i + B]) bezoek(j)
    }
    s.stuk++
    let water = 0
    for (let i = 0; i < veld.length; i++) {
      if (open[i]) water++
      else if (veld[i]! <= 0) veld[i] = s.stuk
    }
    stop()
    s.deel = (1 - water / totaal) * 100
    uit.push('stuk')
    if (s.deel < DOEL) return
    s.klaar = true
    uit.push('klaar')
  }

  function volgende() {
    while (wens.length) {
      const [dx, dy] = wens.shift()!
      // Omkeren op je eigen lijn kan niet: dat zou altijd een leven kosten
      if (s.lijn.length && dx === -k.dx && dy === -k.dy) continue
      if (s.lijn.length && (dx !== k.dx || dy !== k.dy)) s.hoeken.push([k.x, k.y])
      k.dx = dx
      k.dy = dy
      break
    }
    const x = k.x + k.dx
    const y = k.y + k.dy
    if (x < 0 || y < 0 || x >= B || y >= H) k.dx = k.dy = 0
    k.nx = k.x + k.dx
    k.ny = k.y + k.dy
    if (k.nx === k.x && k.ny === k.y) k.p = 0
  }

  function loop(dt: number, uit: Gebeurtenis[]) {
    if (k.nx === k.x && k.ny === k.y) volgende()
    if (k.nx === k.x && k.ny === k.y) return
    k.p += dt * 15 * Math.sqrt(s.tempo)
    if (k.p < 1) return
    const van: [number, number] = [k.x, k.y]
    const i = k.ny * B + k.nx
    const was = veld[i]
    k.p -= 1
    k.x = k.nx
    k.y = k.ny
    if (was === LIJN) {
      // Je eigen lijn kost altijd een leven, ook als je net terug bent
      s.veilig = 0
      return raak(uit)
    }
    if (was === 0) {
      if (!s.lijn.length) s.hoeken = [van]
      veld[i] = LIJN
      s.lijn.push(i)
    } else if (s.lijn.length) sluit(uit)
    if (!s.klaar) volgende()
  }

  function rol(b: Bal, dt: number) {
    let hit = false
    const dicht = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= B || y >= H) return true
      const c = veld[Math.floor(y) * B + Math.floor(x)]!
      if (c === LIJN && !b.land) hit = true
      return b.land ? c <= 0 : c !== 0
    }
    const r = 0.45
    const tx = Math.sign(b.vx) * r
    const ty = Math.sign(b.vy) * r
    const nx = b.x + b.vx * dt * s.tempo
    const ny = b.y + b.vy * dt * s.tempo
    const opzij = dicht(nx + tx, b.y)
    const omhoog = dicht(b.x, ny + ty)
    const hoek = !opzij && !omhoog && dicht(nx + tx, ny + ty)
    if (opzij || hoek) b.vx = -b.vx
    else b.x = nx
    if (omhoog || hoek) b.vy = -b.vy
    else b.y = ny
    return hit
  }

  /** Eén stapje verder; geeft terug wat er gebeurde. Neem stapjes van 1/120 seconde. */
  function stap(dt: number) {
    const uit: Gebeurtenis[] = []
    if (s.klaar || s.af) return uit
    s.tijd += dt
    s.veilig = Math.max(0, s.veilig - dt)
    loop(dt, uit)
    for (const b of ballen) {
      if (uit.length) break
      const hit = rol(b, dt)
      const [x, y] = s.plek()
      if (hit || (b.land !== s.lijn.length > 0 && Math.hypot(b.x - x, b.y - y) < 0.95)) raak(uit)
    }
    return uit
  }
  return s
}

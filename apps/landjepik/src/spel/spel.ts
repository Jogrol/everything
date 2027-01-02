import 'expo-sqlite/localStorage/install'
import { haptic } from '@mini/shared/lib/platform'
import { createStore } from '@mini/shared/lib/store'
import { maakSpel, tempos, type Spel, type Tempo } from './regels'

/** Alles wat je in de app kunt doen staat hier. De knoppen en Claude gebruiken dezelfde functies. */
export interface Instellingen {
  /** Het level dat klaarstaat. */
  level: number
  /** Het hoogste level dat je mag kiezen. */
  verst: number
  tempo: Tempo
  tril: boolean
}
/** `wacht`: het veld staat klaar en begint bij de eerste veeg. */
export type Fase = 'thuis' | 'wacht' | 'speelt' | 'pauze' | 'gehaald' | 'af'

const SLEUTEL = 'landjepik:stand'
const begin: Instellingen = { level: 1, verst: 1, tempo: 'gewoon', tril: true }
function lees(): Instellingen {
  try {
    return { ...begin, ...JSON.parse(localStorage.getItem(SLEUTEL) ?? '{}') }
  } catch {
    return begin
  }
}

export const instellingen = createStore(lees())
instellingen.subscribe(() => localStorage.setItem(SLEUTEL, JSON.stringify(instellingen.get())))

function vers(level = instellingen.get().level) {
  const s = maakSpel(level)
  s.tempo = tempos[instellingen.get().tempo]
  return s
}
export interface Stand {
  spel: Spel
  fase: Fase
  /** Is er al gespeeld? Dan zegt de hint "verder" in plaats van "beginnen". */
  hervat: boolean
}
export const stand = createStore<Stand>({ spel: vers(), fase: 'thuis', hervat: false })
/** Telt op bij elk stuk land en elk verloren leven, zodat het scherm bijwerkt. */
export const tel = createStore(0)
const naar = (fase: Fase, meer: Partial<Stand> = {}) => stand.set((nu) => ({ ...nu, fase, ...meer }))
export const bezig = () => ['wacht', 'speelt', 'pauze'].includes(stand.get().fase)

export const speel = (level?: number) => {
  if (level) instellingen.set((nu) => ({ ...nu, level }))
  naar('wacht', { spel: vers(), hervat: false })
}
export const pauzeer = () => void (['wacht', 'speelt'].includes(stand.get().fase) && naar('pauze'))
/** Na een pauze begint het pas bij de volgende veeg, zodat je niet meteen iets kwijt bent. */
export const verder = () => void (stand.get().fase === 'pauze' && naar('wacht', { hervat: true }))
export const stop = () => naar('thuis', { spel: vers(), hervat: false })
/** Zet een spel terug dat door iets anders werd onderbroken, in pauze. */
export const herstel = (oud: Stand) => stand.set({ ...oud, fase: 'pauze' })

export function wijzig(nieuw: Partial<Instellingen>) {
  instellingen.set((nu) => ({ ...nu, ...nieuw }))
  if (nieuw.tempo) stand.get().spel.tempo = tempos[nieuw.tempo]
  if (nieuw.level && !bezig()) stop()
}
/** Wist hoe ver je was en geeft de weg terug. */
export function wis() {
  const { level, verst } = instellingen.get()
  wijzig({ level: 1, verst: 1 })
  return () => wijzig({ level, verst })
}

export function stuur(dx: number, dy: number) {
  const { fase, spel } = stand.get()
  if (fase === 'wacht') naar('speelt')
  else if (fase !== 'speelt') return
  spel.stuur(dx, dy)
}

const STAP = 1 / 120
let rest = 0
/** Eén beeld verder. Na haperen halen we niet alles in, anders schieten de ballen vooruit. */
export function tik(seconden: number) {
  const { spel, fase } = stand.get()
  if (fase !== 'speelt' && fase !== 'thuis') return
  rest += Math.min(seconden, 0.05)
  for (; rest >= STAP; rest -= STAP) {
    // Op het beginscherm bewegen alleen de ballen
    if (fase === 'thuis') spel.veilig = 1
    const uit = spel.stap(STAP)
    if (!uit.length) continue
    if (instellingen.get().tril) haptic(uit.includes('klaar') ? 'success' : uit.includes('raak') ? 'warning' : 'light')
    tel.set((n) => n + 1)
    if (spel.klaar) {
      instellingen.set((nu) => ({ ...nu, level: spel.level + 1, verst: Math.max(nu.verst, spel.level + 1) }))
      naar('gehaald')
    } else if (spel.af) naar('af')
    if (stand.get().fase !== fase) break
  }
}

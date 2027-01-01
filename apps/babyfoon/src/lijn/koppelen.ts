import { begin, gelijk, koppelKamer, nieuweCode, open, sluit } from './geheim'
import { elke } from './klok'
import { openPost, type Post } from './post'

const GELDIG = 10 * 60_000
const POGINGEN = 5

const lees = (tekst: string) => {
  try {
    return JSON.parse(tekst) as { t?: string; van?: string; punt?: string; bewijs?: string; doos?: string }
  } catch {
    return {}
  }
}

/** De telefoon bij de baby: toont een code en geeft het geheim aan wie die code kent. */
export function wachtOpKoppeling(geheim: string, opCode: (code: string | null) => void, opKlaar: () => void) {
  let post: Post | null = null
  let missers = 0
  let sinds = 0

  const vernieuw = () => {
    post?.sluit()
    if (missers >= POGINGEN) {
      post = null
      opCode(null)
      return
    }
    const code = nieuweCode()
    sinds = Date.now()
    let bezig: { van: string; sleutels: NonNullable<ReturnType<ReturnType<typeof begin>['rond']>> } | null = null
    const eigen = (post = openPost(koppelKamer(code), (tekst) => {
      if (eigen !== post) return
      const m = lees(tekst)
      if (m.t === 'begin' && m.van && m.punt && !bezig) {
        // Eén poging per code: na dit antwoord is de code op, goed of fout
        const kant = begin(code)
        const sleutels = kant.rond('baby', m.punt)
        if (!sleutels) return
        bezig = { van: m.van, sleutels }
        sinds = Date.now() - GELDIG + 15_000
        eigen.stuur(JSON.stringify({ t: 'antwoord', van: m.van, punt: kant.eigen, bewijs: sleutels.bewijs('baby') }))
      } else if (m.t === 'bewijs' && bezig && m.van === bezig.van) {
        if (!gelijk(m.bewijs, bezig.sleutels.bewijs('ouder'))) {
          missers++
          return vernieuw()
        }
        eigen.stuur(JSON.stringify({ t: 'geheim', van: m.van, doos: sluit(bezig.sleutels.sleutel, 'baby', geheim) }))
        // Even open laten, zodat dit laatste bericht nog weg kan
        const stop = elke(1000, () => (stop(), stopKlok(), eigen.sluit()))
        opKlaar()
      } else if (m.t === 'fout' && bezig && m.van === bezig.van) {
        missers++
        vernieuw()
      }
    }))
    opCode(code)
  }
  const stopKlok = elke(1000, () => post && Date.now() - sinds > GELDIG && vernieuw())
  vernieuw()
  return () => {
    stopKlok()
    post?.sluit()
    post = null
  }
}

export type KoppelFout = 'code' | 'geen antwoord'

/** De telefoon van de ouder: bewijst de code te kennen en krijgt het geheim terug. */
export function koppelMet(code: string, opGeheim: (geheim: string) => void, opFout: (fout: KoppelFout) => void) {
  const kant = begin(code)
  const van = kant.eigen.slice(0, 16)
  let sleutels: ReturnType<typeof kant.rond> = null
  let klaar = false
  const stop = () => {
    klaar = true
    stopKlok()
    post.sluit()
  }
  const einde = (doe: () => void) => {
    if (klaar) return
    stop()
    doe()
  }
  const groet = () => !sleutels && post.stuur(JSON.stringify({ t: 'begin', van, punt: kant.eigen }))
  const post = openPost(
    koppelKamer(code),
    (tekst) => {
      const m = lees(tekst)
      if (klaar || m.van !== van) return
      if (m.t === 'antwoord' && m.punt && !sleutels) {
        const s = kant.rond('ouder', m.punt)
        if (!s || !gelijk(m.bewijs, s.bewijs('baby'))) {
          post.stuur(JSON.stringify({ t: 'fout', van }))
          return einde(() => opFout('code'))
        }
        sleutels = s
        post.stuur(JSON.stringify({ t: 'bewijs', van, bewijs: s.bewijs('ouder') }))
      } else if (m.t === 'geheim' && m.doos && sleutels) {
        const geheim = open(sleutels.sleutel, 'baby', m.doos)
        einde(() => (typeof geheim === 'string' && /^[0-9a-f]{64}$/.test(geheim) ? opGeheim(geheim) : opFout('code')))
      }
    },
    groet,
  )
  const start = Date.now()
  const stopKlok = elke(1000, () => {
    if (Date.now() - start > 12_000) einde(() => opFout('geen antwoord'))
  })
  return stop
}

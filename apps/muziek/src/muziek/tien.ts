import type { Album } from '../spotify/vormen'

/** De platenbak: tien albums uit je likes, elke ochtend en avond om zes uur andere. Hier staan alleen de regels. */
export const TIEN = 10
const OUD = 4
const OUD_JAREN = 20
/** Zoveel platen blijven even weg nadat ze in de bak lagen: twee weken lang twee keer per dag tien. */
export const MAX_GEZIEN = 280

export interface Kaart extends Album {
  /** Waarom hij in de bak ligt. */
  waarom: string
}

/** Het dagdeel waar de tien bij horen. Tot zes uur 's ochtends is het nog de avond ervoor. */
export function dagdeel(nu: Date) {
  const d = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() - (nu.getHours() < 6 ? 1 : 0))
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${nu.getHours() >= 6 && nu.getHours() < 18 ? 'dag' : 'avond'}`
}

/** Hoe lang het duurt tot er iets verandert: de tien zelf, of hoe we het dagdeel noemen. */
export function totStraks(nu: Date) {
  return new Date(nu.getFullYear(), nu.getMonth(), nu.getDate(), (Math.floor(nu.getHours() / 6) + 1) * 6).getTime() - nu.getTime()
}

export function bakTekst(nu: Date, aantal: number) {
  const uur = nu.getHours()
  const voor = uur < 6 ? 'vannacht' : uur < 12 ? 'vanochtend' : uur < 18 ? 'vanmiddag' : 'vanavond'
  return {
    onder: `${aantal === TIEN ? 'Tien platen' : aantal === 1 ? 'Eén plaat' : `${aantal} platen`} voor ${voor}`,
    straks: `${uur < 6 ? 'Om zes uur' : uur < 18 ? 'Vanavond' : 'Morgenochtend'} liggen hier tien andere`,
  }
}

function schud<T>(lijst: T[], kans: () => number) {
  const uit = [...lijst]
  for (let i = uit.length - 1; i > 0; i--) {
    const j = Math.floor(kans() * (i + 1))
    ;[uit[i], uit[j]] = [uit[j]!, uit[i]!]
  }
  return uit
}

/**
 * Kiest de tien. `bewaard` zijn je albums, `likes` de albums van nummers die je bewaarde, `gezien` wat er laatst lag, nieuwste eerst.
 * Om en om uit beide, hoogstens vier ouder dan twintig jaar en nooit twee van dezelfde artiest. Is er te weinig, dan rekken de regels op.
 */
export function kiesTien(bewaard: Kaart[], likes: Kaart[], gezien: string[], jaarNu: number, kans: () => number = Math.random): Kaart[] {
  const eigen = new Set(bewaard.map((a) => a.id))
  const een = schud(bewaard, kans)
  const twee = schud([...new Map(likes.filter((a) => !eigen.has(a.id)).map((a) => [a.id, a])).values()], kans)
  const pot = Array.from({ length: Math.max(een.length, twee.length) }, (_, i) => [een[i], twee[i]]).flat().filter((a): a is Kaart => !!a)
  // Singles, verzamelaars en losse deeltjes alleen als er verder niets is
  const echt = (a: Kaart) => (a.soort ?? 'album') === 'album' && a.aantal >= 5
  const geleden = new Map(gezien.map((id, i) => [id, i]))
  const rang = (a: Kaart) => (echt(a) ? 0 : 1000) + (geleden.has(a.id) ? 500 - geleden.get(a.id)! : 0)
  pot.sort((a, b) => rang(a) - rang(b))

  const oud = (a: Kaart) => !!a.jaar && jaarNu - Number(a.jaar) > OUD_JAREN
  const uit: Kaart[] = []
  const artiesten = new Set<string>()
  const pak = (lijst: Kaart[], tot: number) => {
    for (const a of lijst) {
      const wie = a.artiestId || a.artiest || a.id
      if (uit.length >= tot) return
      if (artiesten.has(wie)) continue
      artiesten.add(wie)
      uit.push(a)
    }
  }
  const vers = pot.filter((a) => rang(a) === 0)
  pak(vers.filter(oud), OUD)
  pak(vers.filter((a) => !oud(a)), TIEN)
  pak(pot, TIEN)
  return schud(uit, kans)
}

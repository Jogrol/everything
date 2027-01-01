/** Berichten die de telefoons via de versleutelde post wisselen om een verbinding op te zetten. */
export type Seintje =
  | { t: 'hallo'; ouder: string; ronde: string }
  | { t: 'aanbod'; ouder: string; ronde: string; sdp: string }
  | { t: 'antwoord'; ouder: string; ronde: string; sdp: string }
  | { t: 'pad'; ouder: string; ronde: string; naar: 'baby' | 'ouder'; pad: RTCIceCandidateInit }
  /** De babytelefoon is (weer) op de lijn. */
  | { t: 'er' }
  | { t: 'gestopt'; op: number }

/** Van de baby naar de ouder, twee keer per seconde. Blijft dit uit, dan is er iets mis. */
export interface Hart {
  t: 'hart'
  db: number
  accu: number
  laadt: boolean
  /** Lichtsterkte in de kamer; null als de telefoon dat niet kan meten. */
  lux: number | null
  /** De microfoon levert echt geluid. */
  mic: boolean
  beeld: boolean
  /** Waarom er geen beeld is terwijl erom gevraagd is. */
  camera: boolean
  lamp: boolean
}
/** Van de ouder naar de baby: ik ben er nog, en dit wil ik. */
export interface Wens {
  t: 'wens'
  kijk: boolean
  lamp: boolean
  kant: 'voor' | 'achter'
}
export const RITME = 500

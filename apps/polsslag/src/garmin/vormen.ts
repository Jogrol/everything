/** Wat Polsslag bewaart. Alles mag ontbreken: niet elk horloge meet alles, en soms lag het op tafel. */
export interface Nacht {
  /** Begin en eind, in milliseconden. */
  van: number
  tot: number
  /** Minuten. */
  duur: number
  score?: number
  wakker?: number
  droom?: number
  licht?: number
  diep?: number
  hart?: number
  adem?: number
  zuurstof?: number
}
export interface Dag {
  stappen?: number
  doel?: number
  rust?: number
  energie?: number
  energieNu?: number
  stress?: number
  calorieen?: number
  verdiepingen?: number
  intensief?: number
  variatie?: number
  vo2?: number
  nacht?: Nacht
}
export type Dagen = Record<string, Dag>

/** [minuut van de dag, waarde] */
export type Punt = [minuut: number, waarde: number]
export interface Lijn {
  hart: Punt[]
  energie: Punt[]
}

export interface Sport {
  id: number
  naam: string
  /** De sleutel van Garmin, zoals `running` of `strength_training`. */
  soort: string
  start: number
  duur: number
  afstand?: number
  /** Meter per seconde. */
  snelheid?: number
  hart?: number
  hartMax?: number
  calorieen?: number
  klim?: number
  vo2?: number
  /** Seconden in zone 1 tot en met 5. */
  zones?: number[]
}

/** Het verloop van één activiteit, uit het bestand van het horloge. Kolommen van gelijke lengte. */
export interface Spoor {
  tijd: number[]
  afstand: (number | null)[]
  hart: (number | null)[]
  hoogte: (number | null)[]
  snelheid: (number | null)[]
  /** Breedte en lengte in graden. */
  plek: ([number, number] | null)[]
  /** Seconden per hele kilometer, en het stukje dat overbleef. */
  kms: { sec: number; m: number }[]
}

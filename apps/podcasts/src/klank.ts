/** Wat de speler van de telefoon kan. De Android-kant staat in modules/afspeler. */
export interface Klank {
  id: string
  url: string
  titel: string
  podcast: string
  hoes: string
  begin: number
}
export interface SpelerStand {
  id: string | null
  plek: number
  duur: number
  speelt: boolean
  laadt: boolean
  klaar: boolean
  fout: string | null
  /** Seconden tot het stil wordt; min één is aan het einde, nul is uit. */
  slaap: number
}
export interface Afspeler {
  laatste(): Promise<{ id: string | null; plek: number; om: number; gehoord: string[] }>
  stand(): Promise<SpelerStand>
  zet(items: Klank[], plek: number, speel: boolean): Promise<void>
  rij(items: Klank[]): Promise<void>
  speel(): Promise<void>
  pauze(): Promise<void>
  ga(plek: number): Promise<void>
  leeg(): Promise<void>
  toon(snelheid: number, stiltes: boolean): Promise<void>
  slaap(na: number): Promise<void>
  kleuren(url: string): Promise<{ kleur: string; deel: number }[]>
  /** Welke adressen op het wifi op deze poort opendoen. */
  open(adressen: string[], poort: number): Promise<string[]>
  luister(oor: (s: SpelerStand) => void): () => void
}

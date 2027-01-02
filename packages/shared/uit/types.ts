export type Soort = 'cabaret' | 'concert' | 'theater' | 'film'

/** Eén avond in één zaal. Speelt iemand drie avonden, dan zijn dat er drie. */
export interface Voorstelling {
  id: string
  soort: Soort
  titel: string
  regel: string
  zaal: string
  stad: string
  /** Nederlandse tijd zonder zone: 2027-01-20T20:15. Alleen de dag als de zaal nog geen tijd noemt. */
  start: string
  status: 'vrij' | 'bijna' | 'uit' | 'weg'
  /** De pagina van de zaal zelf, daar staan ook de kaartjes. */
  link: string
  /** Foto van de zaal, liefst staand. */
  beeld?: string
  /** Waar het onderwerp zit, als object-position: '49% 69%'. */
  midden?: string
}

/** Haalt tekst op en gooit een fout als dat niet lukt. */
export type Haal = (url: string) => Promise<string>

/** Een paar losse pagina's lukten niet. Wat er wel was telt, en de volgende keer proberen we de rest. */
export class HalveLijst extends Error {
  constructor(readonly lijst: Voorstelling[]) {
    super('Niet elke pagina was te lezen')
  }
}

/** Een nieuwe zaal erbij is één zo'n blokje in bronnen.ts. */
export interface Bron {
  id: string
  zaal: string
  stad: string
  /** De site toont maar een deel: wat eerder gelezen is en nog komt, blijft staan. */
  vultAan?: boolean
  /** `vandaag` is 2027-01-01. `was` is de vorige lijst, zodat een losse pagina maar één keer gelezen wordt. */
  lees(haal: Haal, vandaag: string, was?: readonly Voorstelling[]): Promise<Voorstelling[]>
}

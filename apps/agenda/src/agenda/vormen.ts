/** Wat de telefoon teruggeeft. Tijden zijn milliseconden; een hele dag begint en eindigt op middernacht UTC. */
export interface RuweAgenda {
  id: string
  naam: string | null
  account: string | null
  /** `com.google` voor Google; Outlook en anderen hebben een eigen soort. */
  soort: string | null
  eigenaar: string | null
  /** Vanaf 500 mag je er iets in zetten. */
  toegang: number | null
  hoofd: boolean
  zichtbaar: boolean
  /** De telefoon haalt de afspraken op. */
  loopt: boolean
}
export interface RuweKeer {
  id: string
  begin: number
  eind: number
  heel: boolean
  titel: string | null
  plek: string | null
  notitie: string | null
  agenda: string
  herhaalt: boolean
  /** Eén keer uit een reeks, die apart is gewijzigd. */
  uitReeks: boolean
  organisator: string | null
  vervallen: boolean
  mijnAntwoord: number | null
  /** Staat in Google op "beschikbaar": telt niet als bezig. */
  vrij: boolean
  gastenMogen: boolean
}
export interface Bron {
  begin: number
  eind: number | null
  /** Bij een reeks, zoals P3600S of P1D. */
  duur: string | null
  heel: boolean
  zone: string | null
  regel: string | null
  losseDagen: boolean
  titel: string | null
  plek: string | null
  notitie: string | null
  agenda: string
  meldingen: number[]
  gasten: { naam: string | null; adres: string | null; antwoord: number | null }[]
}
/** Wat je wegschrijft. Alleen wat erin staat verandert. */
export interface Velden {
  agenda?: string
  titel?: string
  plek?: string | null
  notitie?: string | null
  begin?: number
  eind?: number | null
  duur?: string | null
  heel?: boolean
  zone?: string
  regel?: string | null
  /** 2 is vervallen. */
  stand?: number
}
export const VERVALLEN = 2
/** Wat je op een uitnodiging kunt zeggen, met het getal van Android. */
export const antwoorden = { Ja: 1, Misschien: 4, Nee: 2 } as const
export type Antwoord = keyof typeof antwoorden

/** De agenda-opslag van de telefoon. */
export interface Telefoon {
  mag(): boolean
  /** Vraagt toestemming. `nooit`: Android vraagt het niet meer, dat kan alleen nog in de instellingen. */
  vraag(): Promise<'ja' | 'nee' | 'nooit'>
  /** Roept `doe` aan als er iets verandert, ook door Google of Outlook. */
  volg(doe: () => void): () => void
  haalOp(): Promise<void>
  agendas(): Promise<RuweAgenda[]>
  lees(van: number, tot: number): Promise<RuweKeer[]>
  zoek(woorden: string, van: number, tot: number): Promise<RuweKeer[]>
  bron(id: string): Promise<Bron | null>
  maak(velden: Velden, meldingen: number[]): Promise<string>
  wijzig(id: string, velden: Velden): Promise<void>
  maakLos(id: string, moment: number, velden: Velden): Promise<string>
  /** Vervangt alle meldingen; minuten vooraf. */
  herinner(id: string, minuten: number[]): Promise<void>
  haalWeg(id: string): Promise<void>
  antwoord(id: string, antwoord: number): Promise<void>
}

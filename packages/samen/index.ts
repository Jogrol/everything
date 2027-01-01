import { requireOptionalNativeModule } from 'expo'

export interface Stand {
  waarde: string | null
  /** 0: deze app heeft nog nooit van een login gehoord. */
  stempel: number
}

/** Eén onderdeel van een plaatje voor een widget, in dp. Zie Tekening.kt. */
export interface Deel {
  pad?: string
  tekst?: string
  /** Bestand of naam van een plaatje in de app; `maat` is de breedte en hoogte. */
  beeld?: string
  kleur?: string
  lijn?: number
  x?: number
  y?: number
  maat?: number
  breed?: number
  rechts?: boolean
}

export interface Samen {
  /** De login zoals deze app hem bewaart. */
  lees(): Stand
  /** Nieuwe login, of `null` voor uitgelogd. `zelfde`: dezelfde login, alleen anders opgeschreven. */
  schrijf(waarde: string | null, zelfde: boolean): void
  /** Deze app weet het niet meer; de andere apps houden wat ze hebben. */
  vergeet(): void
  /** Neemt de nieuwste login van de andere apps over en geeft de uitkomst. */
  haal(): Promise<Stand>
  /** Vertelt de andere apps wat hier geldt. */
  deel(): Promise<void>
  /** Wat een widget nu bewaart, als JSON. */
  widgetStand(naam: string): string | null
  /** Maakt een plaatje en geeft het adres terug. */
  teken(doel: string, breed: number, hoog: number, delen: Deel[]): Promise<string>
}

/** Bestaat alleen op Android. In een browser bewaart elke app zijn eigen login en zijn er geen widgets. */
export const samen = requireOptionalNativeModule<Samen>('Samen')

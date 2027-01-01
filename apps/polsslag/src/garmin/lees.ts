import { isoVan, minuutVan } from './datum'
import type { Dag, Dagen, Nacht, Punt, Sport } from './vormen'

/**
 * Leest de antwoorden van Garmin. Zij beschrijven de velden, maar niet welke er altijd zijn,
 * dus alles gaat door dezelfde paar voorzichtige functies: wat er niet is of raar is, valt weg.
 */
type Ding = Record<string, unknown>
const ding = (x: unknown): Ding => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Ding) : {})
const rij = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const getal = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined)
/** Garmin gebruikt 0 en negatieve getallen voor "niet gemeten". */
const gemeten = (x: unknown) => {
  const n = getal(x)
  return n !== undefined && n > 0 ? n : undefined
}
const min = (x: unknown) => {
  const s = getal(x)
  return s === undefined || s < 0 ? undefined : Math.round(s / 60)
}

/** Een tijdstip in milliseconden. Komt als getal, als tekst zonder tijdzone (dan is het GMT) of als `{ date }`. */
export function tijdstip(x: unknown): number | undefined {
  if (typeof x === 'number') return x > 0 ? x : undefined
  if (x && typeof x === 'object') return tijdstip((x as Ding).date)
  if (typeof x !== 'string') return undefined
  const d = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?\s*(Z|[+-]\d\d:?\d\d)?$/.exec(x)
  if (!d) return undefined
  const ms = Date.UTC(+d[1]!, +d[2]! - 1, +d[3]!, +d[4]!, +d[5]!, +(d[6] ?? 0), Math.round(+`0.${d[7] ?? 0}` * 1000))
  if (!d[8] || d[8] === 'Z') return ms
  const [, teken, u, m] = /([+-])(\d\d):?(\d\d)/.exec(d[8])!
  return ms - (teken === '-' ? -1 : 1) * (+u! * 60 + +m!) * 60000
}
const datum = (x: unknown): string | undefined => {
  if (x && typeof x === 'object') return datum((x as Ding).localDate ?? (x as Ding).date)
  return typeof x === 'string' && /^\d{4}-\d\d-\d\d/.test(x) ? x.slice(0, 10) : undefined
}
/** Laat weg wat er niet is, zodat samenvoegen nooit iets goeds overschrijft met niets. */
function schoon<T extends object>(x: T): T {
  return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T
}
function perDag(lijst: unknown, naam: string, maak: (x: Ding) => Dag | undefined): Dagen {
  const uit: Dagen = {}
  for (const x of rij(lijst).map(ding)) {
    const d = datum(x[naam])
    const dag = d && maak(x)
    if (dag && Object.keys(dag).length) uit[d] = { ...uit[d], ...dag }
  }
  return uit
}

/** `/usersummary-service/v2/dailysummaries` */
export const leesDagen = (x: unknown): Dagen =>
  perDag(ding(x).data ?? x, 'calendarDate', (d) => {
    const beweging = ding(d.movement)
    const stappen = ding(beweging.steps)
    const hart = ding(d.heartRate)
    const energie = ding(d.bodyBattery)
    const inspanning = ding(d.intensityMinutes)
    const gedragen = d.includesWellnessData !== false || !!gemeten(stappen.value) || !!gemeten(hart.restingValue)
    if (!gedragen) return undefined
    const matig = getal(inspanning.moderate)
    const zwaar = getal(inspanning.vigorous)
    return schoon({
      stappen: getal(stappen.value),
      doel: gemeten(stappen.goal),
      rust: gemeten(hart.restingValue),
      energie: gemeten(energie.maxValue),
      energieNu: gemeten(energie.latestValue),
      stress: gemeten(ding(d.stress).avgLevel),
      calorieen: gemeten(ding(d.calories).burnedTotal),
      verdiepingen: getal(ding(beweging.floorsAscended).value),
      // Garmin telt zware minuten dubbel voor het weekdoel
      intensief: matig === undefined && zwaar === undefined ? undefined : (matig ?? 0) + 2 * (zwaar ?? 0),
    })
  })

/** `/usersummary-service/usersummary/daily`: vandaag, en wanneer het horloge voor het laatst langskwam. */
export function leesVandaag(x: unknown): { dag: Dag; horloge?: number } {
  const d = ding(x)
  const matig = getal(d.moderateIntensityMinutes)
  const zwaar = getal(d.vigorousIntensityMinutes)
  const trap = getal(d.floorsAscended)
  return {
    dag: schoon({
      stappen: getal(d.totalSteps),
      doel: gemeten(d.dailyStepGoal),
      rust: gemeten(d.restingHeartRate),
      energie: gemeten(d.bodyBatteryHighestValue),
      energieNu: gemeten(d.bodyBatteryMostRecentValue),
      stress: gemeten(d.averageStressLevel),
      calorieen: gemeten(d.totalKilocalories),
      verdiepingen: trap === undefined ? undefined : Math.round(trap),
      intensief: matig === undefined && zwaar === undefined ? undefined : (matig ?? 0) + 2 * (zwaar ?? 0),
    }),
    horloge: tijdstip(d.lastSyncTimestampGMT),
  }
}

/** `/sleep-service/sleep/dailySleepSummariesByDate`. Garmin geeft per fase alleen hoelang, niet wanneer. */
export const leesNachten = (x: unknown): Dagen =>
  perDag(x, 'calendarDate', (d) => {
    const van = tijdstip(d.sleepStartTimestampGMT)
    const tot = tijdstip(d.sleepEndTimestampGMT)
    const duur = min(d.sleepTimeSeconds)
    if (!van || !tot || !duur || tot <= van) return undefined
    const nacht: Nacht = schoon({
      van,
      tot,
      duur,
      score: gemeten(ding(ding(d.sleepScores).overall).value),
      wakker: min(d.awakeSleepSeconds),
      droom: min(d.remSleepSeconds),
      licht: min(d.lightSleepSeconds),
      diep: min(d.deepSleepSeconds),
      hart: gemeten(d.avgHeartRate),
      adem: gemeten(d.averageRespirationValue),
      zuurstof: gemeten(d.averageSpO2Value),
    })
    return { nacht }
  })

/** `/hrv-service/hrv/daily/…` */
export const leesVariatie = (x: unknown): Dagen => perDag(ding(x).hrvSummaries, 'calendarDate', (d) => schoon({ variatie: gemeten(d.lastNightAvg) }))

/** Kolommen staan bij Garmin los beschreven; klopt dat niet, dan geldt de gewone volgorde. */
function kolom(uitleg: unknown, zoek: RegExp, anders: number) {
  for (const k of rij(uitleg).map(ding)) {
    const naam = Object.entries(k).find(([n]) => /key$/i.test(n))?.[1]
    const plek = getal(Object.entries(k).find(([n]) => /index$/i.test(n))?.[1])
    if (typeof naam === 'string' && zoek.test(naam) && plek !== undefined) return plek
  }
  return anders
}
function punten(waarden: unknown, t: number, w: number, dag: string, hoogst: number): Punt[] {
  const uit: Punt[] = []
  for (const r of rij(waarden)) {
    const ms = tijdstip(rij(r)[t])
    const v = gemeten(rij(r)[w])
    if (!ms || !v || v > hoogst) continue
    const m = Math.round(minuutVan(ms, dag))
    if (m >= 0 && m < 1440) uit.push([m, Math.round(v)])
  }
  return uit.sort((a, b) => a[0] - b[0])
}

/** `/wellness-service/wellness/dailyHeartRate` */
export function leesHart(x: unknown, dag: string): Punt[] {
  const d = ding(x)
  const u = d.heartRateValueDescriptors
  return punten(d.heartRateValues, kolom(u, /time/i, 0), kolom(u, /heart/i, 1), dag, 250)
}

/** `/wellness-service/wellness/bodyBattery/reports/daily` */
export function leesEnergie(x: unknown): Record<string, Punt[]> {
  const uit: Record<string, Punt[]> = {}
  for (const d of rij(x).map(ding)) {
    const dag = datum(d.date ?? d.calendarDate)
    if (!dag) continue
    const u = d.bodyBatteryValueDescriptorDTOList
    const eerste = rij(rij(d.bodyBatteryValuesArray)[0])
    // Zonder uitleg: het tweede getal, of het derde als daar een woord tussen staat
    const gok = typeof eerste[1] === 'string' ? 2 : 1
    uit[dag] = punten(d.bodyBatteryValuesArray, kolom(u, /time/i, 0), kolom(u, /level/i, gok), dag, 100)
  }
  return uit
}

/** `/activitylist-service/activities/search/activities` */
export function leesSporten(x: unknown): Sport[] {
  return rij(x).map(ding).flatMap((a): Sport[] => {
    const id = getal(a.activityId)
    const start = tijdstip(a.startTimeGMT) ?? tijdstip(a.beginTimestamp)
    if (!id || !start) return []
    const zones = [1, 2, 3, 4, 5].map((z) => Math.round(getal(a[`hrTimeInZone_${z}`]) ?? 0))
    const soort = ding(a.activityType).typeKey
    return [
      schoon({
        id,
        naam: typeof a.activityName === 'string' ? a.activityName.trim() : '',
        soort: typeof soort === 'string' ? soort : 'other',
        start,
        duur: Math.round(getal(a.duration) ?? getal(a.elapsedDuration) ?? 0),
        afstand: gemeten(a.distance),
        snelheid: gemeten(a.averageSpeed),
        hart: gemeten(a.averageHR),
        hartMax: gemeten(a.maxHR),
        calorieen: gemeten(a.calories),
        klim: gemeten(a.elevationGain),
        vo2: gemeten(a.vO2MaxValue),
        zones: zones.some(Boolean) ? zones : undefined,
      }),
    ]
  })
}

/** VO₂ max staat bij de activiteit waarin hij gemeten is. */
export function vo2UitSporten(sporten: Sport[]): Dagen {
  const uit: Dagen = {}
  for (const s of sporten) if (s.vo2) uit[isoVan(s.start)] = { vo2: s.vo2 }
  return uit
}
/** `/metrics-service/metrics/maxmet/daily/…`, nauwkeuriger. */
export function leesVo2(x: unknown): Dagen {
  const uit: Dagen = {}
  for (const r of rij(x).map(ding)) {
    const g = ding(r.generic ?? r)
    const d = datum(g.calendarDate)
    const v = gemeten(g.vo2MaxPreciseValue) ?? gemeten(g.vo2MaxValue)
    if (d && v) uit[d] = { vo2: v }
  }
  return uit
}

export function samen(...delen: Dagen[]): Dagen {
  const uit: Dagen = {}
  for (const deel of delen) for (const [d, x] of Object.entries(deel)) uit[d] = { ...uit[d], ...x }
  return uit
}

/** De vorm van een antwoord zonder de inhoud, voor het logboek: zo is te zien wat Garmin stuurt zonder gezondheidsgegevens te delen. */
export function vormVan(x: unknown, diep = 0): string {
  if (Array.isArray(x)) return `[${x.length}${x.length && diep < 3 ? ` ${vormVan(x[0], diep + 1)}` : ''}]`
  if (x && typeof x === 'object') return diep > 2 ? '{}' : `{${Object.entries(x).map(([k, v]) => `${k}:${vormVan(v, diep + 1)}`).join(' ')}}`
  return x === null ? 'leeg' : ({ number: 'n', string: 't', boolean: 'b' } as Record<string, string>)[typeof x] ?? '?'
}

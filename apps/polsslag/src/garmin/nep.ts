import { strToU8, zipSync } from 'fflate'
import { beginVan, isoVan, plus, verschil } from './datum'

/**
 * Een nagemaakte Garmin met verzonnen gegevens, voor de browser en de tests. Antwoordt in de vorm die Garmin
 * beschrijft, zodat alles erachter echt meedraait. Sleutel `fout` wordt geweigerd, `offline` krijgt geen verbinding.
 */
const MIN = 60_000
const ruis = (m: number, k = 1) => Math.sin((m / 7.3) * k) * 0.5 + Math.sin((m / 17.9) * k + 1) * 0.3 + Math.sin((m / 3.1) * k + 2) * 0.35
/** Vast toeval per dag, van 0 tot 1. */
function toeval(dag: string, n: number) {
  let h = 2166136261 ^ n
  for (const c of dag) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 13), 1540483477)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 23)

interface Loop {
  id: number
  naam: string
  soort: string
  begin: number
  duur: number
  afstand: number
}
function loopVan(dag: string): Loop | null {
  const d = beginVan(dag).getDay()
  const week = Math.floor(verschil('2020-01-06', dag) / 7)
  if (week % 7 === 3) return null
  const basis = { id: 9_000_000_000 + verschil('2020-01-01', dag) * 7, begin: beginVan(dag).getTime() + 1052 * MIN }
  if (d === 2) return { ...basis, naam: 'Kracht', soort: 'strength_training', duur: 38 * 60, afstand: 0 }
  if (d === 4) return { ...basis, naam: 'Avondrondje', soort: 'running', duur: 2691, afstand: 8240 }
  if (d === 0) {
    const km = Math.round(90 + toeval(dag, 1) * 60) / 10
    return { ...basis, begin: basis.begin - 420 * MIN, naam: 'Hardlopen', soort: 'running', duur: Math.round(km * 325), afstand: km * 1000 }
  }
  return null
}
function hart(dag: string, m: number, l: Loop | null) {
  const a = l ? (l.begin - beginVan(dag).getTime()) / MIN : 9999
  const b = a + (l?.duur ?? 0) / 60
  const top = l?.soort === 'running' ? 152 : 124
  const af = toeval(dag, 2) * 6 - 3
  if (m < 415) return 51 + af - 3 * Math.sin(m / 130) + 2.5 * ruis(m)
  if (m >= a && m < b) return top - 66 * Math.exp(-(m - a) / 5) + 9 * Math.sin((m - a) / 9) + 3 * ruis(m)
  if (m >= b && m < b + 90) return 66 + (top - 70) * Math.exp(-(m - b) / 13) + 5 * ruis(m)
  return 66 + af + 12 * Math.exp(-(((m - 440) / 28) ** 2)) + 20 * Math.exp(-(((m - 505) / 15) ** 2)) + 7 * ruis(m)
}
const energie = (m: number) => (m < 415 ? 38 + (50 * m) / 415 : m < 1052 ? 88 - (31 * (m - 415)) / 637 : m < 1097 ? 57 - (17 * (m - 1052)) / 45 : 40 - (6 * (m - 1097)) / 343)

/** Zo ver was het horloge bij de laatste keer doorgeven. */
const totMinuut = (dag: string, nu: number) => (isoVan(nu) === dag ? (nu - beginVan(dag).getTime()) / MIN : 1440)

/** Schrijft een klein maar echt FIT-bestand, met een pauze van een minuut halverwege. */
export function maakFit(l: { begin: number; duur: number; afstand: number }, pauze = true, golf = 0): Uint8Array {
  const uit: number[] = []
  const u = (n: number, x: number) => {
    for (let i = 0; i < n; i++) uit.push(Math.floor(x / 256 ** i) & 255)
  }
  const t0 = Math.round(l.begin / 1000) - 631065600
  uit.push(0x40, 0, 0)
  u(2, 21)
  uit.push(3, 253, 4, 0x86, 0, 1, 0, 1, 1, 0)
  uit.push(0x41, 0, 0)
  u(2, 20)
  uit.push(7, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 78, 4, 0x86, 3, 1, 2, 5, 4, 0x86, 73, 4, 0x86)
  const klok = (t: number, soort: number) => {
    uit.push(0)
    u(4, t)
    uit.push(0, soort)
  }
  klok(t0, 0)
  const R = [[18, 78], [14, 62], [20, 47], [17, 33], [28, 20], [44, 15], [57, 22], [70, 17], [84, 27], [87, 43], [77, 52], [80, 66], [68, 76], [56, 69], [45, 74], [38, 86], [25, 85]] as const
  const half = Math.floor(l.duur / 2)
  for (let s = 0; s <= l.duur; s += 3) {
    const q = s / l.duur
    const plek = q * R.length
    const i = Math.floor(plek) % R.length
    const t = plek - Math.floor(plek)
    const g = (k: 0 | 1) => R[i]![k] * (1 - t) + R[(i + 1) % R.length]![k] * t
    const extra = pauze && s > half ? 60 : 0
    if (pauze && s > half && s - 3 <= half) {
      klok(t0 + half, 4)
      klok(t0 + half + 60, 0)
    }
    uit.push(1)
    u(4, t0 + s + extra)
    const buiten = l.afstand > 0
    u(4, buiten ? Math.round(((52 - g(1) / 5000) * 2 ** 31) / 180) : 0x7fffffff)
    u(4, buiten ? Math.round(((5 + g(0) / 3000) * 2 ** 31) / 180) : 0x7fffffff)
    u(4, buiten ? Math.round((506 + 5 * Math.sin(q * 7) + 3 * Math.sin(q * 15 + 1)) * 5) : 0xffffffff)
    u(1, Math.round((buiten ? 152 : 124) - 50 * Math.exp(-s / 200) + 9 * Math.sin(s / 540) + 3 * ruis(s / 20)))
    u(4, buiten ? Math.round((q + golf * Math.sin(q * 19)) * l.afstand * 100) : 0xffffffff)
    u(4, buiten ? Math.round((l.afstand / l.duur) * (1 + 0.04 * ruis(s / 15)) * 1000) : 0xffffffff)
  }
  klok(t0 + l.duur + (pauze ? 60 : 0), 4)
  const kop = [14, 0x20, 0x5c, 0x08]
  for (let i = 0; i < 4; i++) kop.push(Math.floor(uit.length / 256 ** i) & 255)
  return new Uint8Array([...kop, ...strToU8('.FIT'), 0, 0, ...uit, 0, 0])
}

export function nep({ jaren = 3, nu = () => Date.now(), leeg = false } = {}) {
  /** De klok loopt alleen door als het horloge langskomt: bij elke tweede keer kijken is er iets nieuws. */
  const sync = () => nu() - 2 * MIN
  const oudste = () => `${new Date(nu()).getFullYear() - jaren + 1}-03-14`
  const pas = () => `e30.${btoa(JSON.stringify({ exp: Math.floor(nu() / 1000) + 86400 }))}.x`
  const reeks = (van: string, tot: string) => {
    const uit: string[] = []
    const eind = isoVan(nu())
    for (let d = van < oudste() ? oudste() : van; d <= tot && d <= eind; d = plus(d, 1)) uit.push(d)
    return leeg ? [] : uit
  }
  const getallen = (d: string) => {
    const l = loopVan(d)
    const tot = totMinuut(d, sync())
    return {
      stappen: Math.round((tot / 1440) * (6200 + 5200 * toeval(d, 3)) + (l && tot > 1100 ? l.afstand * 0.9 : 0)),
      rust: Math.round(53 - 3 * ((verschil(oudste(), d) % 400) / 400) + 2 * toeval(d, 2)),
      energie: Math.round(72 + 22 * toeval(d, 4)),
      stress: Math.round(24 + 18 * toeval(d, 5)),
    }
  }
  const nacht = (d: string) => {
    const nul = beginVan(d).getTime()
    const van = nul + (-62 + Math.round(70 * (toeval(d, 6) - 0.5))) * MIN
    const tot = nul + (403 + Math.round(60 * (toeval(d, 7) - 0.5))) * MIN
    const lang = (tot - van) / 1000
    const score = Math.round(68 + 24 * toeval(d, 8))
    return {
      calendarDate: d, sleepTimeSeconds: lang - 720, sleepStartTimestampGMT: iso(van), sleepEndTimestampGMT: iso(tot),
      deepSleepSeconds: 111 * 60, remSleepSeconds: 128 * 60, awakeSleepSeconds: 720, lightSleepSeconds: lang - 720 - 239 * 60,
      averageSpO2Value: 95, averageRespirationValue: 13 + Math.round(20 * toeval(d, 9)) / 10, avgHeartRate: 49 + Math.round(4 * toeval(d, 2)),
      sleepScores: { overall: { value: score, qualifierKey: 'GOOD' } },
    }
  }

  function antwoord(pad: string, q: URLSearchParams): unknown {
    const delen = pad.split('/')
    const [van, tot] = [q.get('startDate') ?? delen.at(-2)!, q.get('endDate') ?? delen.at(-1)!]
    if (pad.endsWith('/usersummary/daily')) {
      const d = q.get('calendarDate')!
      if (leeg) return { calendarDate: d, totalSteps: null, lastSyncTimestampGMT: null }
      const g = getallen(d)
      return { calendarDate: d, totalSteps: g.stappen, dailyStepGoal: 10000, restingHeartRate: g.rust, averageStressLevel: g.stress, totalKilocalories: 2240, floorsAscended: 7.3, moderateIntensityMinutes: 12, vigorousIntensityMinutes: 30, bodyBatteryHighestValue: 88, bodyBatteryMostRecentValue: Math.round(energie(totMinuut(d, sync()))), lastSyncTimestampGMT: iso(sync()) }
    }
    if (pad.endsWith('/dailysummaries')) {
      return {
        data: reeks(van, tot).map((d) => {
          const g = getallen(d)
          return { calendarDate: d, includesWellnessData: true, movement: { steps: { goal: 10000, value: g.stappen }, floorsAscended: { value: Math.round(4 + 9 * toeval(d, 10)) } }, calories: { burnedTotal: Math.round(2100 + 600 * toeval(d, 11)) }, heartRate: { restingValue: g.rust, minValue: g.rust - 3, maxValue: 168 }, intensityMinutes: { goal: 150, moderate: 15, vigorous: loopVan(d) ? 35 : 0 }, stress: { avgLevel: g.stress }, bodyBattery: { maxValue: g.energie, latestValue: 34 } }
        }),
      }
    }
    if (pad.endsWith('/dailySleepSummariesByDate')) return reeks(van, tot).map(nacht)
    if (pad.includes('/hrv/daily/')) return { hrvSummaries: reeks(van, tot).map((d) => ({ calendarDate: d, lastNightAvg: Math.round(50 + 14 * toeval(d, 12)) })) }
    if (pad.includes('/maxmet/')) return reeks(van, tot).filter((d) => loopVan(d)?.afstand).map((d) => ({ generic: { calendarDate: d, vo2MaxPreciseValue: Math.round(10 * (45 + (4 * verschil(oudste(), d)) / (jaren * 365)) + 3 * toeval(d, 13)) / 10 } }))
    if (pad.endsWith('/dailyHeartRate')) {
      const d = q.get('date')!
      const nul = beginVan(d).getTime()
      const rijen: [number, number | null][] = []
      for (let m = 0; m < totMinuut(d, sync()); m += 2) rijen.push([nul + m * MIN, m > 560 && m < 590 ? null : Math.round(hart(d, m, loopVan(d)))])
      return { calendarDate: { localDate: d }, heartRateValueDescriptors: [{ index: 0, key: 'timestamp' }, { index: 1, key: 'heartrate' }], heartRateValues: reeks(d, d).length ? rijen : null }
    }
    if (pad.endsWith('/bodyBattery/reports/daily')) {
      return reeks(van, tot).map((d) => {
        const rijen: unknown[] = []
        for (let m = 0; m < totMinuut(d, sync()); m += 15) rijen.push([beginVan(d).getTime() + m * MIN, 'MEASURED', Math.round(energie(m)), 2])
        return { date: d, bodyBatteryValuesArray: rijen, bodyBatteryValueDescriptorDTOList: [{ bodyBatteryValueDescriptorIndex: 0, bodyBatteryValueDescriptorKey: 'bodyBatteryTimestamp' }, { bodyBatteryValueDescriptorIndex: 2, bodyBatteryValueDescriptorKey: 'bodyBatteryLevel' }] }
      })
    }
    if (pad.endsWith('/search/activities')) {
      const alle = reeks(van, tot).map(loopVan).filter((l): l is Loop => !!l && l.begin + l.duur * 1000 < sync()).reverse()
      const start = +(q.get('start') ?? 0)
      return alle.slice(start, start + +(q.get('limit') ?? 99)).map((l) => ({
        activityId: l.id, activityName: l.naam, activityType: { typeId: 1, typeKey: l.soort, parentTypeId: 17 }, startTimeGMT: iso(l.begin).replace('T', ' ').slice(0, 19), duration: l.duur, elapsedDuration: l.duur + 60,
        distance: l.afstand, averageSpeed: l.afstand / l.duur, averageHR: l.afstand ? 151 : 124, maxHR: 168, calories: 540, elevationGain: 21, vO2MaxValue: l.afstand ? 48 : null,
        hrTimeInZone_1: 120, hrTimeInZone_2: 300, hrTimeInZone_3: 1260, hrTimeInZone_4: 900, hrTimeInZone_5: 110,
      }))
    }
    return null
  }

  return async (adres: string, opties: RequestInit): Promise<Response> => {
    const url = new URL(adres)
    const wie = new Headers(opties.headers).get('authorization') ?? ''
    if (wie === 'ApiKey offline') throw new TypeError('Network request failed')
    if (url.pathname.endsWith('/personal-api-key/token')) return wie === 'ApiKey fout' ? new Response('', { status: 401 }) : new Response(pas())
    if (!wie.startsWith('Bearer e30.')) return new Response('', { status: 401 })
    const bestand = /\/download-service\/files\/activity\/(\d+)$/.exec(url.pathname)
    if (bestand) {
      const l = loopVan(plus('2020-01-01', (+bestand[1]! - 9_000_000_000) / 7))
      return l ? new Response(zipSync({ [`${l.id}_ACTIVITY.fit`]: maakFit(l, true, 0.004) }) as BodyInit) : new Response('', { status: 404 })
    }
    const x = antwoord(url.pathname, url.searchParams)
    return x === null ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x))
  }
}

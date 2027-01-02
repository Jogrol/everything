import { isoDate, shortDate } from '@mini/shared/todos/dates'

/** Herhalen, zoals Android en Google het opschrijven: FREQ=WEEKLY;BYDAY=MO,TH. */
export type Herhaal = 'nooit' | 'dag' | 'werkdag' | 'week' | 'maand' | 'jaar'
const WERKDAGEN = 'MO,TU,WE,TH,FR'
const regels: Record<Exclude<Herhaal, 'nooit'>, string> = {
  dag: 'FREQ=DAILY',
  werkdag: `FREQ=WEEKLY;BYDAY=${WERKDAGEN}`,
  week: 'FREQ=WEEKLY',
  maand: 'FREQ=MONTHLY',
  jaar: 'FREQ=YEARLY',
}
export const herhaalNamen: Record<Herhaal, string> = { nooit: 'Nooit', dag: 'Elke dag', werkdag: 'Elke werkdag', week: 'Elke week', maand: 'Elke maand', jaar: 'Elk jaar' }
export const maakRegel = (h: Herhaal) => (h === 'nooit' ? null : regels[h])

const DAG = 86400000
export const codes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const namen = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']

export const delen = (regel: string) => new Map(regel.replace(/^RRULE:/, '').split(';').flatMap((d) => (d.includes('=') ? [d.split('=', 2) as [string, string]] : [])))
const samen = (d: Map<string, string>) => [...d].map(([k, v]) => `${k}=${v}`).join(';')
const twee = (n: number) => String(n).padStart(2, '0')

/** Het laatste moment van een reeks, als dat erin staat. */
export function tot(regel: string) {
  const u = delen(regel).get('UNTIL')?.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d))?/)
  return u ? Date.UTC(+u[1]!, +u[2]! - 1, +u[3]!, +(u[4] ?? 23), +(u[5] ?? 59), +(u[6] ?? 59)) : null
}

/** Dezelfde regel, maar de keer op `moment` en alles erna valt weg. */
export function stopVoor(regel: string, moment: number, heel: boolean) {
  const d = delen(regel)
  d.delete('COUNT')
  const u = new Date(heel ? moment - DAG : moment - 1000)
  const dag = `${u.getUTCFullYear()}${twee(u.getUTCMonth() + 1)}${twee(u.getUTCDate())}`
  d.set('UNTIL', heel ? dag : `${dag}T${twee(u.getUTCHours())}${twee(u.getUTCMinutes())}${twee(u.getUTCSeconds())}Z`)
  return samen(d)
}

/** De regel voor het vervolg, als de eerste `al` keren bij het oude deel blijven. */
export function vervolg(regel: string, al: number) {
  const d = delen(regel)
  const n = Number(d.get('COUNT'))
  if (n) d.set('COUNT', String(Math.max(1, n - al)))
  return samen(d)
}

/** Kan de hele reeks naar een andere dag? Niet als hij op meer dagen valt. */
export function schuifbaar(regel: string) {
  const d = delen(regel)
  const dagen = d.get('BYDAY')
  if (['BYMONTHDAY', 'BYSETPOS', 'BYMONTH', 'BYYEARDAY', 'BYWEEKNO'].some((k) => d.has(k))) return false
  return !dagen || (d.get('FREQ') === 'WEEKLY' && codes.includes(dagen))
}
/** Zet de ene dag van een weekregel om naar de dag van `iso`. */
export function opDagVan(regel: string, weekdag: number) {
  const d = delen(regel)
  if (d.has('BYDAY')) d.set('BYDAY', codes[weekdag]!)
  return samen(d)
}

/** "Elke 2 weken op di en do, tot vr 5 mrt" */
export function inWoorden(regel: string) {
  const d = delen(regel)
  const n = Number(d.get('INTERVAL') ?? 1)
  const freq = d.get('FREQ') ?? ''
  const [een, meer] = { DAILY: ['dag', 'dagen'], WEEKLY: ['week', 'weken'], MONTHLY: ['maand', 'maanden'], YEARLY: ['jaar', 'jaar'] }[freq] ?? []
  if (!een) return 'Ja'
  const dagen = (d.get('BYDAY') ?? '').split(',').flatMap((c) => (codes.includes(c) ? [codes.indexOf(c)] : []))
  const werk = freq === 'WEEKLY' && n === 1 && dagen.length === 5 && dagen.every((x) => x % 6 !== 0)
  const ritme = werk ? 'Elke werkdag' : n === 1 ? `${een === 'jaar' ? 'Elk' : 'Elke'} ${een}` : `Elke ${n} ${meer}`
  const op = !werk && freq === 'WEEKLY' && dagen.length ? ` op ${dagen.map((x) => namen[x]).join(', ').replace(/, (\w+)$/, ' en $1')}` : ''
  const eind = tot(regel)
  return `${ritme}${op}${eind ? `, tot ${shortDate(isoDate(new Date(eind)))}` : ''}`
}

/** Welke van onze keuzes dit is, of null als het iets anders is. */
export function welkeKeuze(regel: string | null, weekdag: number): Herhaal | null {
  if (!regel) return 'nooit'
  const d = delen(regel)
  for (const k of ['WKST', 'INTERVAL']) if (k === 'WKST' || d.get(k) === '1') d.delete(k)
  if (d.get('FREQ') === 'WEEKLY' && d.get('BYDAY') === codes[weekdag]) d.delete('BYDAY')
  const kaal = samen(d)
  return (Object.keys(regels) as Exclude<Herhaal, 'nooit'>[]).find((h) => regels[h] === kaal) ?? null
}

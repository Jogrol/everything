/** Datums als YYYY-MM-DD in lokale tijd, zoals in de database. */
export function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(d: Date, n: number) {
  const next = new Date(d)
  next.setDate(next.getDate() + n)
  return next
}
export const parseIso = (iso: string) => new Date(`${iso}T12:00:00`)
export const shift = (iso: string, days: number) => isoDate(addDays(parseIso(iso), days))
/** Eerstvolgende zaterdag, of vandaag als het zaterdag is. */
export const nextSaturday = (today: string) => shift(today, (6 - parseIso(today).getDay() + 7) % 7)

const months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
const weekdays = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']
export const monthName = (month: number) => months[month]!
const weekdaysLong = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
export const weekdayName = (iso: string) => weekdaysLong[parseIso(iso).getDay()]!
/** zondag 3 januari */
export const longDate = (iso: string) => `${weekdayName(iso)} ${parseIso(iso).getDate()} ${months[parseIso(iso).getMonth()]}`
export function shortDate(iso: string) {
  const d = parseIso(iso)
  return `${weekdays[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]!.slice(0, 3)}`
}

export type Urgency = 'late' | 'today' | 'calm'

/** Aftellend label voor een deadline, zoals in Thuis. */
export function deadline(iso: string, today: string): { label: string; urgency: Urgency } {
  const days = Math.round((Date.parse(iso) - Date.parse(today)) / 86400000)
  if (days < 0) return { label: days === -1 ? '1 dag te laat' : `${-days} dagen te laat`, urgency: 'late' }
  if (days === 0) return { label: 'Vandaag', urgency: 'today' }
  if (days === 1) return { label: 'Morgen', urgency: 'today' }
  return { label: days <= 14 ? `Nog ${days} dagen` : `Vóór ${shortDate(iso)}`, urgency: 'calm' }
}

export interface Day {
  iso: string
  day: number
}

/** Weken van maandag tot en met zondag; null is een leeg vakje. */
export function monthGrid(year: number, month: number): (Day | null)[][] {
  const lead = (new Date(year, month, 1, 12).getDay() + 6) % 7
  const count = new Date(year, month + 1, 0, 12).getDate()
  const cells: (Day | null)[] = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= count; day++) cells.push({ iso: isoDate(new Date(year, month, day, 12)), day })
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

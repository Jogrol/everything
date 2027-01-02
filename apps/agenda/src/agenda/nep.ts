import { addDays, isoDate, nextSaturday, parseIso, shift } from '@mini/shared/todos/dates'
import { codes, delen, tot as eindVan } from './regel'
import type { Bron, RuweAgenda, RuweKeer, Telefoon, Velden } from './vormen'

/** Een nagemaakte agenda-opslag met verzonnen afspraken, voor de browser en de tests. Doet wat Android doet, zonder te bewaren. */
type Rij = Bron & { id: string; stand: number; reeks?: string; moment?: number; organisator: string | null; mijnAntwoord: number | null; vrij: boolean }

const DAG = 86400000
const IK = 'ik@voorbeeld.nl'
const agenda = (id: string, naam: string, soort: string, eigenaar: string, toegang: number, hoofd = false): RuweAgenda => ({ id, naam, soort, account: IK, eigenaar, toegang, hoofd, zichtbaar: true, loopt: true })
const AGENDAS = [
  agenda('1', IK, 'com.google', IK, 700, true),
  agenda('2', 'Gezin', 'com.google', 'gezin@groep.voorbeeld.nl', 700),
  agenda('3', 'Feestdagen in Nederland', 'com.google', 'feestdagen@voorbeeld.nl', 200),
  agenda('4', 'Werk', 'com.microsoft.office.outlook.USER_ACCOUNT', 'ik@werk.voorbeeld.nl', 700),
]

const duurMs = (d: string | null) => {
  const m = d?.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/)
  return m ? ((+(m[1] ?? 0) * 7 + +(m[2] ?? 0)) * 86400 + +(m[3] ?? 0) * 3600 + +(m[4] ?? 0) * 60 + +(m[5] ?? 0)) * 1000 : 0
}

/** Alle keren van een reeks tot `einde`. Genoeg voor de regels die wij en gewone agenda's maken. */
function keren(r: Rij, einde: number) {
  if (!r.regel) return [r.begin]
  const d = delen(r.regel)
  const n = Number(d.get('INTERVAL') ?? 1)
  const laatste = Math.min(einde, eindVan(r.regel) ?? Infinity)
  const aantal = Number(d.get('COUNT') ?? Infinity)
  const freq = d.get('FREQ')
  const dagen = (d.get('BYDAY') ?? '').split(',').filter((c) => codes.includes(c))
  const uit: number[] = []
  const eerste = new Date(r.begin)
  const week = (x: Date) => Math.floor((Math.round(x.getTime() / DAG) + 3) / 7)
  for (let i = 0; i < 4000 && uit.length < aantal; i++) {
    let t: Date
    if (freq === 'MONTHLY' || freq === 'YEARLY') {
      t = new Date(eerste)
      t.setMonth(eerste.getMonth() + i * n * (freq === 'YEARLY' ? 12 : 1))
      if (t.getDate() !== eerste.getDate()) continue
    } else {
      t = addDays(eerste, i)
      if (freq === 'DAILY' && i % n) continue
      if (freq === 'WEEKLY' && ((week(t) - week(eerste)) % n || !(dagen.length ? dagen.includes(codes[t.getDay()]!) : t.getDay() === eerste.getDay()))) continue
    }
    if (t.getTime() > laatste) break
    uit.push(t.getTime())
  }
  return uit
}

export function maakNep(vandaag = isoDate(new Date()), start: 'vol' | 'leeg' = 'vol') {
  let rijen: Rij[] = []
  let nr = 0
  let mag = true
  let agendas = AGENDAS
  const luister = new Set<() => void>()
  const meld = () => luister.forEach((l) => l())
  const naam = () => String(++nr)

  const zet = (titel: string, dag: string, van: string, duur: number, extra: Partial<Rij> = {}) => {
    const heel = van === 'heel'
    const begin = heel ? Date.parse(`${dag}T00:00:00Z`) : parseIso(dag).setHours(Number(van.split(':')[0]), Number(van.split(':')[1]), 0, 0)
    const eind = begin + duur * 60000
    const reeks = !!extra.regel
    rijen.push({
      id: naam(), titel, begin, heel, agenda: '1', zone: heel ? 'UTC' : 'Europe/Amsterdam', plek: null, notitie: null, regel: null, losseDagen: false, meldingen: [], gasten: [], stand: 1,
      organisator: null, mijnAntwoord: 0, vrij: false, eind: reeks ? null : eind, duur: reeks ? `P${duur * 60}S` : null, ...extra,
    })
  }
  if (start === 'vol') {
    const d = (n: number) => shift(vandaag, n)
    const za = nextSaturday(d(1))
    const gast = (naam: string, antwoord = 1) => ({ naam, adres: `${naam.toLowerCase()}@voorbeeld.nl`, antwoord })
    zet('Dagstart', d(-30), '9:00', 30, { agenda: '4', regel: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', organisator: 'chef@werk.voorbeeld.nl' })
    zet('Ontwerp bespreken', d(0), '10:30', 60, { agenda: '4', plek: 'Vergaderkamer 2', organisator: 'noor@werk.voorbeeld.nl' })
    zet('Tandarts', d(0), '14:00', 45, { plek: 'Lange Straat 12', meldingen: [60] })
    zet('Bellen met Bas', d(0), '16:00', 30, { meldingen: [10] })
    zet('Eten bij Noor', d(0), '19:00', 120, { plek: 'Havenkade 8', organisator: 'noor@voorbeeld.nl', mijnAntwoord: 3, gasten: [gast('Noor'), gast('Bas'), gast('Iris', 3), { naam: null, adres: IK, antwoord: 3 }] })
    zet('Lunch met Iris', d(1), '12:30', 60, { plek: 'Café Zuid' })
    zet('Kapper', d(1), '15:30', 60, { plek: 'Markt 3' })
    zet('Bandrepetitie', d(-27), '20:00', 120, { plek: 'De Loods', regel: 'FREQ=WEEKLY' })
    zet('Zwemles', shift(za, -21), '11:00', 45, { agenda: '2', plek: 'Zwembad Oost', regel: 'FREQ=WEEKLY' })
    zet('Concert in De Kade', za, '20:00', 180, { plek: 'De Kade', notitie: 'Zaal open om 19:00' })
    zet('Nieuwjaarsborrel', d(-3), '17:00', 120, { plek: 'Buurthuis' })
    zet('Ouderavond', d(6), '19:00', 120, { agenda: '2', plek: 'School' })
    zet('Iris jarig', d(9), 'heel', 1440, { agenda: '2', regel: 'FREQ=YEARLY', duur: 'P1D' })
    zet('Dagje weg', d(16), 'heel', 2880, { agenda: '2' })
    zet('Feestdag', d(4), 'heel', 1440, { agenda: '3', organisator: 'feestdagen@voorbeeld.nl', vrij: true })
  }

  const zoekRij = (id: string) => {
    const r = rijen.find((x) => x.id === id)
    if (!r) throw new Error('De afspraak bestaat niet meer')
    return r
  }
  const pas = (r: Rij, v: Velden) => Object.assign(r, v)
  const lengte = (r: Rij) => (r.regel ? duurMs(r.duur) : (r.eind ?? r.begin + duurMs(r.duur)) - r.begin)

  const telefoon: Telefoon = {
    mag: () => mag,
    async vraag() {
      mag = true
      return 'ja'
    },
    volg(doe) {
      luister.add(doe)
      return () => luister.delete(doe)
    },
    async haalOp() {},
    agendas: async () => agendas,
    async lees(van, tot) {
      const uit: RuweKeer[] = []
      for (const r of rijen) {
        for (const begin of keren(r, tot)) {
          const eind = begin + lengte(r)
          if (begin > tot || eind < van) continue
          if (r.regel && rijen.some((x) => x.reeks === r.id && x.moment === begin)) continue
          if (r.stand === 2) continue
          uit.push({
            id: r.id, begin, eind, heel: r.heel, titel: r.titel, plek: r.plek, notitie: r.notitie, agenda: r.agenda, herhaalt: !!r.regel, uitReeks: !!r.reeks,
            organisator: r.organisator ?? AGENDAS.find((a) => a.id === r.agenda)!.eigenaar, vervallen: false, mijnAntwoord: r.mijnAntwoord, vrij: r.vrij, gastenMogen: false,
          })
        }
      }
      return uit.sort((a, b) => a.begin - b.begin)
    },
    async zoek(woorden, van, tot) {
      const w = woorden.toLowerCase().split(/\s+/)
      return (await telefoon.lees(van, tot)).filter((a) => {
        const tekst = [a.titel, a.plek, a.notitie, ...zoekRij(a.id).gasten.map((g) => g.naam)].join(' ').toLowerCase()
        return w.every((x) => tekst.includes(x))
      })
    },
    async bron(id) {
      const r = rijen.find((x) => x.id === id)
      return r ? { ...r } : null
    },
    async maak(velden, meldingen) {
      const id = naam()
      rijen.push({ begin: 0, eind: null, duur: null, heel: false, zone: null, regel: null, losseDagen: false, titel: null, plek: null, notitie: null, agenda: '1', gasten: [], stand: 1, organisator: null, mijnAntwoord: 0, vrij: false, ...velden, meldingen, id })
      meld()
      return id
    },
    async wijzig(id, velden) {
      // Android rekent de keren dan niet opnieuw uit, dus hier mag het ook niet
      if ('regel' in velden && !('begin' in velden)) throw new Error('Een regel gaat altijd samen met het begin')
      pas(zoekRij(id), velden)
      meld()
    },
    async maakLos(id, moment, velden) {
      const r = zoekRij(id)
      const los: Rij = { ...r, id: naam(), reeks: id, moment, regel: null, begin: moment, duur: r.duur, eind: null }
      pas(los, velden)
      los.eind = los.begin + duurMs(los.duur)
      rijen.push(los)
      meld()
      return los.id
    },
    async herinner(id, meldingen) {
      pas(zoekRij(id), {}).meldingen = meldingen
      meld()
    },
    async haalWeg(id) {
      rijen = rijen.filter((r) => r.id !== id && r.reeks !== id)
      meld()
    },
    async antwoord(id, antwoord) {
      zoekRij(id).mijnAntwoord = antwoord
      meld()
    },
  }
  return { telefoon, rijen: () => rijen, neemToegang: () => (mag = false), zonderGoogle: () => (agendas = AGENDAS.filter((a) => a.soort !== 'com.google')) }
}

const proef = typeof location === 'undefined' ? '' : (location.search ?? '')
const nepTelefoon = maakNep(undefined, proef.includes('leeg') ? 'leeg' : 'vol')
if (proef.includes('toegang')) nepTelefoon.neemToegang()
if (proef.includes('dicht')) nepTelefoon.zonderGoogle()
export const nep = nepTelefoon.telefoon

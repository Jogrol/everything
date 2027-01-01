import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { best } from '@mini/shared/agent/find'
import { go, goBack, home } from '@mini/shared/agent/screen'
import { datumTekst, isoVan, maandag, minuutVan, plus, vandaag } from './garmin/datum'
import { dagen, leesLijn, leesSpoor, sporten, stand } from './garmin/opslag'
import { ververs, zorgLijn, zorgSpoor } from './garmin/sync'
import type { Nacht, Sport } from './garmin/vormen'
import { dagTekst, duurTekst, klok, klokMin, nl, sportNaam, soortNaam, syncTekst, tempoTekst, tijd, uurMin } from './reken/tekst'
import { MATEN, maat, verloop, type MaatId } from './reken/verloop'
import { hoofdsport, weken } from './reken/weken'

/**
 * Wat je in Polsslag ziet en opent, voor Claude. Alles is `live`: het antwoord komt niet in de database.
 * Ontkoppelen en de sleutel van Garmin blijven bij de gebruiker.
 */
const DATUM = /^\d{4}-\d\d-\d\d$/
function dagVan(tekst: string | undefined) {
  const nu = vandaag()
  const dag = !tekst || /^vandaag$/i.test(tekst) ? nu : /^gisteren$/i.test(tekst) ? plus(nu, -1) : tekst
  if (!DATUM.test(dag) || isoVan(new Date(`${dag}T12:00:00`)) !== dag) throw new Refusal('Geef de dag als JJJJ-MM-DD.')
  if (dag > nu) throw new Refusal('Die dag moet nog komen.')
  return dag
}
const met = (w: number | undefined, id: MaatId) => (w === undefined ? null : [maat(id).toon(w), maat(id).eenheid].filter(Boolean).join(' '))
const metingen = (dag: string) =>
  Object.fromEntries(Object.entries(MATEN).flatMap(([id, m]) => (dagen.get()[dag] && m.van(dagen.get()[dag]!) !== undefined ? [[m.naam, met(m.van(dagen.get()[dag]!), id as MaatId)]] : [])))
const nacht = (n: Nacht | undefined) =>
  n ? { van: klok(n.van), tot: klok(n.tot), geslapen: `${uurMin(n.duur)} u`, score: n.score, minuten: { diep: n.diep, licht: n.licht, droom: n.droom, wakker: n.wakker }, hartslag: n.hart, adem: n.adem } : 'niet gemeten'
const kort = (s: Sport) => ({ id: String(s.id), naam: sportNaam(s), dag: isoVan(s.start), om: klok(s.start), duur: duurTekst(s.duur), afstand: s.afstand ? `${nl(s.afstand / 1000, 2)} km` : undefined, tempo: tempoTekst(s) || undefined })

function vers() {
  const s = stand.get()
  return { horloge_gaf_door: syncTekst(s.horloge), ...(s.fout ? { let_op: s.fout === 'sleutel' ? 'De Garmin-sleutel werkt niet meer; er komt niets nieuws bij.' : 'Ophalen bij Garmin lukte net niet.' } : {}) }
}

function vindSport(wat: string) {
  const alle = sporten.get()
  const s = alle.find((x) => String(x.id) === wat) ?? (/^laatste$/i.test(wat) ? alle[0] : DATUM.test(wat) ? alle.find((x) => isoVan(x.start) === wat) : (best(alle, wat, sportNaam) ?? best(alle, wat, (x) => soortNaam(x.soort))))
  if (!s) throw new Refusal(alle.length ? `"${wat}" niet gevonden. De laatste: ${alle.slice(0, 5).map((x) => `${sportNaam(x)} op ${datumTekst(isoVan(x.start))}`).join(', ')}.` : 'Er staat nog geen sport in de app.')
  return s
}

const open = defineAction({
  name: 'open',
  description:
    'Opent een scherm in Polsslag (gezondheid en sport van het Garmin-horloge) en geeft wat daar staat: een dag met hartslag, slaap, stappen en meer; een nacht met de week ervoor; het verloop van één meting; de sporten van een week; of één activiteit met kilometers. Gebruik dit voor elke vraag over slaap, hartslag, conditie of sport van de gebruiker. Dit is geen medisch advies.',
  input: {
    scherm: { type: 'string', options: ['dag', 'slaap', 'verloop', 'sporten', 'activiteit', 'horloge', 'sleutel'], description: 'horloge: wanneer het horloge doorgaf en de stand van de koppeling; sleutel: waar de gebruiker zelf een nieuwe Garmin-sleutel plakt' },
    dag: { type: 'string', optional: true, description: 'vandaag, gisteren of JJJJ-MM-DD, bij dag, slaap (de ochtend van wakker worden) en sporten (die week). Standaard vandaag' },
    meting: { type: 'string', options: Object.keys(MATEN) as MaatId[], optional: true, description: 'Bij verloop. rust = hartslag in rust, variatie = HRV, score = slaapscore, intensief = actieve minuten' },
    periode: { type: 'string', options: ['maand', 'jaar', 'alles'], optional: true, description: 'Bij verloop. Standaard maand' },
    activiteit: { type: 'string', optional: true, description: 'Bij activiteit: laatste, een id, een datum, een naam of een sport' },
  },
  readOnly: true,
  live: true,
  async run({ scherm, dag: tekst, meting, periode = 'maand', activiteit }) {
    if (scherm === 'horloge') {
      home({ paneel: 'horloge' })
      const { oud, laatst } = stand.get()
      return { result: { ...vers(), laatst_gekeken: laatst ? klok(laatst) : null, geschiedenis: oud?.klaar ? `vanaf ${oud.jaar}` : 'komt nog binnen' }, said: 'opende je horloge', back: { label: 'Terug', run: () => home({ paneel: 'dicht' }) } }
    }
    if (scherm === 'sleutel') {
      go('/koppel')
      return { result: { let_op: 'De gebruiker plakt de sleutel zelf in de app, nooit in het gesprek.' }, said: 'opende je Garmin-sleutel', back: goBack }
    }
    if (scherm === 'verloop') {
      const id: MaatId = meting ?? 'rust'
      go('/verloop', { maat: id, periode })
      const v = verloop(dagen.get(), id, periode)
      return {
        result: { meting: maat(id).naam, gemiddeld: v.gemiddeld === null ? null : met(v.gemiddeld, id), vergelijking: v.zin || undefined, punten: v.punten.slice(-60).flatMap((p) => (p.v === null ? [] : [[p.naam, maat(id).toon(p.v)]])), ...vers() },
        said: `opende ${maat(id).naam}`,
        back: goBack,
      }
    }
    if (scherm === 'activiteit') {
      const s = vindSport(activiteit ?? 'laatste')
      go(`/loop/${s.id}`)
      await Promise.race([zorgSpoor(s.id), new Promise((r) => setTimeout(r, 5000))])
      return {
        result: { ...kort(s), hartslag: s.hart, hoogste_hartslag: s.hartMax, calorieen: s.calorieen, geklommen_m: s.klim, seconden_per_hartslagzone: s.zones, per_km: leesSpoor(s.id)?.kms.map((k) => (k.m === 1000 ? tijd(k.sec) : `${Math.round(k.m)} m in ${tijd(k.sec)}`)) },
        said: `opende ${sportNaam(s)}`,
        back: goBack,
      }
    }
    const dag = dagVan(tekst)
    if (scherm === 'sporten') {
      const sport = hoofdsport(sporten.get())
      const week = weken(sporten.get(), sport).find((w) => w.id === maandag(dag))
      if (!week) throw new Refusal('Zo ver terug staan er geen sporten in de app.')
      go('/sporten', { week: week.id })
      return { result: { week: week.nr, vanaf: week.id, km: sport ? `${nl(week.km, 1)} km ${sport.toLowerCase()}` : undefined, sporten: week.lijst.map(kort), ...vers() }, said: `opende je sporten van week ${week.nr}`, back: goBack }
    }
    if (scherm === 'slaap') {
      go(`/slaap/${dag}`)
      const week = Array.from({ length: 7 }, (_, i) => plus(dag, i - 6))
      return { result: { nacht: nacht(dagen.get()[dag]?.nacht), variatie_ms: dagen.get()[dag]?.variatie, week: week.map((d) => ({ dag: d, geslapen: dagen.get()[d]?.nacht ? `${uurMin(dagen.get()[d]!.nacht!.duur)} u` : null })), ...vers() }, said: dag === vandaag() ? 'opende je nacht' : `opende je nacht van ${dagTekst(dag).toLowerCase()}`, back: goBack }
    }
    home({ dag })
    await Promise.race([zorgLijn(dag), new Promise((r) => setTimeout(r, 4000))])
    const hart = leesLijn(dag)?.hart ?? []
    const hoogst = hart.reduce<(typeof hart)[number] | null>((a, p) => (a && a[1] >= p[1] ? a : p), null)
    const laatst = hart[hart.length - 1]
    return {
      result: {
        dag,
        hartslag: laatst && { laatste: laatst[1], om: klokMin(laatst[0]), hoogste: hoogst![1], hoogste_om: klokMin(hoogst![0]) },
        metingen: metingen(dag),
        nacht: nacht(dagen.get()[dag]?.nacht),
        sporten: sporten.get().filter((s) => isoVan(s.start) === dag).map((s) => ({ ...kort(s), tot: klokMin(minuutVan(s.start, dag) + s.duur / 60) })),
        ...vers(),
      },
      said: dag === vandaag() ? 'opende vandaag' : `opende ${dagTekst(dag).toLowerCase()}`,
      back: dag === vandaag() ? undefined : { label: 'Terug', run: () => home({ dag: vandaag() }) },
    }
  },
})

const halen = defineAction({
  name: 'ververs',
  description: 'Haalt nu op wat Garmin nieuw heeft. Het horloge geeft zelf af en toe door via Garmin Connect, dus dit maakt het horloge niet sneller.',
  input: {},
  readOnly: true,
  live: true,
  async run() {
    const af = await Promise.race([ververs(true).then(() => true), new Promise<false>((r) => setTimeout(() => r(false), 6000))])
    return { result: { klaar: af, ...vers() }, said: af ? 'keek bij Garmin of er iets nieuws is' : 'haalt je gegevens op' }
  },
})

export const acties: readonly AnyAction[] = [open, halen]

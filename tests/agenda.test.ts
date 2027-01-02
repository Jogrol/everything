import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('expo-sqlite/localStorage/install', () => ({}))
vi.mock('../packages/samen', () => ({ samen: null }))
vi.mock('expo-constants', () => ({ default: {} }))
vi.mock('expo-crypto', () => ({}))
vi.mock('expo-haptics', () => ({}))
vi.mock('expo-intent-launcher', () => ({}))
const app = vi.hoisted(() => ({ stand: 'active', weg: [] as ((s: string) => void)[] }))
vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
  Linking: { openURL: vi.fn(async () => {}) },
  AppState: { get currentState() { return app.stand }, addEventListener: (_: string, f: (s: string) => void) => (app.weg.push(f), { remove: () => {} }) },
}))
vi.mock('react-native-reanimated', () => ({ Easing: { bezier: () => 0 } }))
vi.hoisted(() => {
  process.env.TZ = 'Europe/Amsterdam'
  const la = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => la.get(k) ?? null, setItem: (k: string, w: string) => void la.set(k, w), removeItem: (k: string) => void la.delete(k) })
})
const houder = vi.hoisted(() => ({ nu: null as unknown }))
vi.mock('../apps/agenda/src/agenda/telefoon', () => ({ telefoon: new Proxy({}, { get: (_, k) => (houder.nu as Record<string | symbol, unknown>)[k] }) }))

import { runAction } from '../packages/shared/agent/define'
import { acties } from '../apps/agenda/src/acties'
import { antwoord, blanco, conceptVan, kerenVoor, maakAf, verwijder, voegToe, wijzig, type Concept, type Keren } from '../apps/agenda/src/agenda/bewerk'
import { dagbeeld, dagVan, gesprekIn, maandVan, minuten, opDag, periode, schoon, tel, verder, weekNaam, weekVan, uur, type Afspraak } from '../apps/agenda/src/agenda/dag'
import { lees } from '../apps/agenda/src/agenda/lezen'
import { maakNep } from '../apps/agenda/src/agenda/nep'
import { inWoorden, schuifbaar, stopVoor, vervolg, welkeKeuze } from '../apps/agenda/src/agenda/regel'
import { afspraken, agendas, begin, dag, leesTussen, gelezen, leesfout, toegang, ververs, verborgen, zetAan, zichtbaar, zoek } from '../apps/agenda/src/agenda/stand'
import { blad, eenDag } from '../apps/agenda/src/blad'

const VD = '2027-01-07' // donderdag
let nep: ReturnType<typeof maakNep>
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date(2027, 0, 7, 12, 40), toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  app.stand = 'active'
  nep = maakNep(VD)
  houder.nu = nep.telefoon
  dag.set(VD)
  verborgen.set(null)
  blad.set(null)
  await begin()
  await ververs()
})
afterEach(async () => {
  await maakAf()
  vi.useRealTimers()
})

const op = async (d: string) => zichtbaar(await leesTussen(d, d))
const namen = async (d: string) => opDag(await op(d), d).map((s) => s.a.titel)
const pak = async (titel: string, d = VD) => (await op(d)).find((a) => a.titel === titel)!
const concept = async (a: Afspraak, x: Partial<Concept> = {}) => ({ ...conceptVan(a, (await nep.telefoon.bron(a.id))!), ...x })
const tijd = (a?: Afspraak) => a && `${uur(minuten(a.begin))}-${uur(minuten(a.eind))}`

describe('als Android de agenda niet geeft', () => {
  const stuk = () => (houder.nu = { ...nep.telefoon, agendas: async () => Promise.reject(new Error('stuk')) })
  const vers = () => (gelezen.set(false), toegang.set('onbekend'), afspraken.set([]))

  it('probeert het zelf nog eens, zonder melding', async () => {
    vers()
    stuk()
    await ververs()
    expect([gelezen.get(), leesfout.get()]).toEqual([false, false])
    houder.nu = nep.telefoon
    await vi.advanceTimersByTimeAsync(1500)
    expect([gelezen.get(), leesfout.get(), toegang.get(), afspraken.get().length > 0]).toEqual([true, false, 'ja', true])
  })

  it('zegt het als het twee keer mislukt, en herstelt met opnieuw proberen', async () => {
    vers()
    stuk()
    await ververs()
    await vi.advanceTimersByTimeAsync(1500)
    expect([gelezen.get(), leesfout.get()]).toEqual([false, true])
    await ververs()
    expect(leesfout.get()).toBe(true)
    houder.nu = nep.telefoon
    await ververs()
    expect([gelezen.get(), leesfout.get()]).toEqual([true, false])
  })

  it('laat staan wat er al was', async () => {
    const n = afspraken.get().length
    stuk()
    await ververs()
    await vi.advanceTimersByTimeAsync(1500)
    expect([leesfout.get(), gelezen.get(), afspraken.get().length]).toEqual([true, true, n])
    houder.nu = nep.telefoon
    await ververs()
  })
})

it('laat Outlook ook zien als Android zegt dat hij niet ophaalt, een lege Google-agenda niet', async () => {
  const alle = (await nep.telefoon.agendas()).map((a) => (a.id === '1' ? a : { ...a, loopt: false }))
  houder.nu = { ...nep.telefoon, agendas: async () => alle }
  await ververs()
  expect(agendas.get().map((a) => a.naam)).toEqual([expect.any(String), 'Werk'])
})

describe('wat je typt', () => {
  it.each([
    ['Eten met Noor vrijdag 19:00', { titel: 'Eten met Noor', dag: '2027-01-08', begin: 1140 }],
    ['Koffie morgen om 9.30', { titel: 'Koffie', dag: '2027-01-08', begin: 570 }],
    ['Kapper 12 januari van 14 tot 15 uur', { titel: 'Kapper', dag: '2027-01-12', begin: 840, duur: 60 }],
    ['Kapper 13:00-13:45', { titel: 'Kapper', begin: 780, duur: 45 }],
    ['Feest donderdag 20 uur', { titel: 'Feest', dag: '2027-01-14', begin: 1200 }],
    ['Eten om half 8', { titel: 'Eten', begin: 1170 }],
    ['Trein om 7', { titel: 'Trein', begin: 420 }],
    ['Markt 2 jan', { titel: 'Markt', dag: '2028-01-02' }],
    ['Vergadering 3 mrt 10:00', { titel: 'Vergadering', dag: '2027-03-03', begin: 600 }],
    ['Vrij 5 maart hele dag', { titel: 'Vrij', dag: '2027-03-05', heel: true }],
    ['Tafel voor 2-3 personen', { titel: 'Tafel voor 2-3 personen' }],
    ['Zondagsrust kopen', { titel: 'Zondagsrust kopen' }],
    ['Route 66 kijken', { titel: 'Route 66 kijken' }],
  ])('%s', (tekst, uit) => expect(lees(tekst, VD)).toEqual(uit))
})

describe('een dag', () => {
  const beeld = async (nu: number | null, d = VD) => dagbeeld(opDag(await op(d), d), d, nu)
  it('vertelt hoe de dag ervoor staat, met vrije tijd ertussen', async () => {
    const b = await beeld(760)
    expect(b).toMatchObject({ titel: 'Vrij tot 14:00', over: 'Over 1 uur 20' })
    expect(b.lijst.map((r) => ('stuk' in r ? r.stuk.a.titel : `${uur(r.om)} +${r.gat}`))).toEqual(['14:45 +75', 'Bellen met Bas', '16:30 +150', 'Eten bij Noor'])
    expect(b.eerder.map((s) => s.a.titel)).toEqual(['Dagstart', 'Ontwerp bespreken'])
  })
  it('zegt tot wanneer je bezig bent, en wanneer je klaar bent', async () => {
    expect(await beeld(850)).toMatchObject({ titel: 'Bezig tot 14:45', over: 'Nu bezig' })
    expect((await beeld(1290)).titel).toBe('Klaar voor vandaag')
    expect((await beeld(null, '2027-01-08')).titel).toBe('Vrijdag')
  })
  it('telt aansluitende afspraken als één blok', async () => {
    await voegToe({ ...blanco(VD, 870), titel: 'Ophalen', duur: 45 })
    expect((await beeld(850)).titel).toBe('Bezig tot 15:15')
  })
  it('zet hele en meerdere dagen op elke dag goed, ook in een andere tijdzone dan UTC', async () => {
    expect(await namen('2027-01-22')).not.toContain('Dagje weg')
    for (const d of ['2027-01-23', '2027-01-24']) expect(await namen(d)).toContain('Dagje weg')
    expect(await namen('2027-01-25')).not.toContain('Dagje weg')
    await voegToe({ ...blanco(VD, 23 * 60), titel: 'Nachttrein', duur: 180 })
    const [stuk] = opDag(await op('2027-01-08'), '2027-01-08').filter((s) => s.a.titel === 'Nachttrein')
    expect([stuk!.van, stuk!.tot]).toEqual([0, 120])
  })
  it('vindt een videogesprek en haalt opmaak uit een notitie', () => {
    expect(gesprekIn(null, 'Join <https://teams.microsoft.com/l/meetup-join/abc?x=1&amp;y=2>')).toBe('https://teams.microsoft.com/l/meetup-join/abc?x=1&y=2')
    expect(schoon('<p>Hallo<br>daar</p> <https://x.nl>')).toBe('Hallo\ndaar\n <https://x.nl>'.replace('\n <', '\n <'))
  })
})

describe('de hele week of maand', () => {
  const week = async (d: string, nu = 760) => periode(zichtbaar(await leesTussen(weekVan(d)[0]!, weekVan(d)[6]!)), weekVan(d), VD, nu)
  const kort = (delen: { dag: string; stukken: { a: Afspraak }[] }[]) => delen.map((d) => `${d.dag.slice(8)}: ${d.stukken.map((s) => s.a.titel).join(', ')}`)

  it('zet alles van de week per dag, met wat voorbij is apart', async () => {
    const { komend, eerder } = await week(VD)
    expect(kort(komend)).toEqual(['07: Tandarts, Bellen met Bas, Eten bij Noor', '08: Dagstart, Lunch met Iris, Kapper, Bandrepetitie', '09: Zwemles, Concert in De Kade'])
    expect(kort(eerder)).toEqual(['04: Dagstart, Nieuwjaarsborrel', '05: Dagstart', '06: Dagstart', '07: Dagstart, Ontwerp bespreken'])
    expect(tel(komend) + tel(eerder)).toBe(15)
  })
  it('splitst een andere week niet in voorbij en straks', async () => {
    const { komend, eerder } = await week('2026-12-31')
    expect(komend.length).toBe(6)
    expect(eerder).toEqual([])
  })
  it('zet iets van meer dagen er één keer in, bij vandaag zolang het loopt', async () => {
    await voegToe({ ...blanco('2027-01-05', 0), titel: 'Vakantie', heel: true, dagen: 5 })
    await voegToe({ ...blanco('2027-01-04', 0), titel: 'Cursus', heel: true, dagen: 2 })
    const { komend, eerder } = await week(VD)
    expect(kort(komend)[0]).toBe('07: Vakantie, Tandarts, Bellen met Bas, Eten bij Noor')
    expect(kort(komend).filter((d) => d.includes('Vakantie')).length).toBe(1)
    expect(kort(eerder)[0]).toContain('Cursus')
    expect(kort(eerder).join()).not.toContain('Vakantie')
  })
  it('bladert per week en maand, en komt uit op vandaag als dat erin valt', () => {
    expect(verder(VD, 1, 'week', VD)).toBe('2027-01-11')
    expect(verder('2027-01-11', -1, 'week', VD)).toBe(VD)
    expect(verder('2027-01-31', 1, 'maand', VD)).toBe('2027-02-01')
    expect(verder('2027-02-01', -1, 'maand', VD)).toBe(VD)
    expect(maandVan('2028-02-10').length).toBe(29)
    expect([weekNaam('2027-01-13'), weekNaam('2026-12-31')]).toEqual(['11 t/m 17 januari', '28 dec t/m 3 jan'])
  })
  it('heeft de hele maand gelezen, hoe ver weg ook', async () => {
    for (const d of ['2026-12-01', '2026-11-28', '2027-03-08', '2027-06-30']) {
      dag.set(d)
      await ververs()
      const m = maandVan(d)
      const echt = zichtbaar(await leesTussen(m[0]!, m.at(-1)!)).length
      expect(zichtbaar(afspraken.get()).filter((a) => dagVan(a) >= m[0]! && dagVan(a) <= m.at(-1)!).length).toBe(echt)
    }
  })
})

describe('herhalen', () => {
  it('leest en schrijft regels', () => {
    expect(inWoorden('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH')).toBe('Elke 2 weken op di en do')
    expect(inWoorden('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;WKST=MO')).toBe('Elke werkdag')
    expect(welkeKeuze('FREQ=WEEKLY;WKST=MO;BYDAY=TH', 4)).toBe('week')
    expect(welkeKeuze('FREQ=WEEKLY;INTERVAL=2', 4)).toBeNull()
    expect(stopVoor('FREQ=DAILY;COUNT=10', Date.UTC(2027, 0, 8, 9), false)).toBe('FREQ=DAILY;UNTIL=20270108T085959Z')
    expect(stopVoor('FREQ=YEARLY', Date.UTC(2027, 0, 16), true)).toBe('FREQ=YEARLY;UNTIL=20270115')
    expect(vervolg('FREQ=DAILY;COUNT=10', 4)).toBe('FREQ=DAILY;COUNT=6')
    expect(schuifbaar('FREQ=MONTHLY;BYDAY=2TU')).toBe(false)
  })
  const REEKS = 'Bandrepetitie'
  const wijzigReeks = async (x: Partial<Concept>, k: Keren) => {
    const a = await pak(REEKS, '2027-01-15')
    return wijzig(a, await concept(a, x), k)
  }
  const keren = async () => Promise.all(['2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29'].map(async (d) => tijd(await pak(REEKS, d)) ?? '-'))
  const WAS = Array(4).fill('20:00-22:00')

  it.each([
    ['deze', ['20:00-22:00', '19:00-21:00', '20:00-22:00', '20:00-22:00']],
    ['later', ['20:00-22:00', '19:00-21:00', '19:00-21:00', '19:00-21:00']],
    ['alle', ['19:00-21:00', '19:00-21:00', '19:00-21:00', '19:00-21:00']],
  ] as const)('wijzigt %s en zet het terug', async (k, uit) => {
    const { terug } = await wijzigReeks({ begin: 1140 }, k)
    expect(await keren()).toEqual(uit)
    await terug!()
    expect(await keren()).toEqual(WAS)
  })
  it('schuift een hele reeks naar een andere dag', async () => {
    await wijzigReeks({ dag: '2027-01-16' }, 'alle')
    expect(await keren()).toEqual(['-', '-', '-', '-'])
    expect(await namen('2027-01-09')).toContain(REEKS)
    expect(await namen('2027-01-23')).toContain(REEKS)
  })
  it('vraagt alleen wat kan', async () => {
    const a = await pak(REEKS, '2027-01-15')
    const bron = (await nep.telefoon.bron(a.id))!
    expect(kerenVoor(a, bron, conceptVan(a, bron))).toEqual(['deze', 'later', 'alle'])
    expect(kerenVoor(a, bron, { ...conceptVan(a, bron), herhaal: 'dag' })).toEqual(['later', 'alle'])
    expect(kerenVoor(a, { ...bron, regel: 'FREQ=WEEKLY;BYDAY=TU,TH' }, { ...conceptVan(a, bron), dag: '2027-01-16', herhaal: 'anders' })).toEqual(['deze'])
  })
  it.each([
    ['deze', ['20:00-22:00', '-', '20:00-22:00', '20:00-22:00']],
    ['later', ['20:00-22:00', '-', '-', '-']],
    ['alle', ['-', '-', '-', '-']],
  ] as const)('haalt %s weg: eerst uit beeld, dan echt', async (k, uit) => {
    const voor = nep.rijen().length
    const { terug } = await verwijder(await pak(REEKS, '2027-01-15'), k)
    expect(await keren()).toEqual(uit)
    expect(nep.rijen()).toHaveLength(voor)
    await terug!()
    expect(await keren()).toEqual(WAS)
    await verwijder(await pak(REEKS, '2027-01-15'), k)
    await vi.advanceTimersByTimeAsync(8000)
    expect(verborgen.get()).toBeNull()
    expect(await keren()).toEqual(uit)
  })
})

describe('wijzigen', () => {
  it('zet alles terug, ook meldingen, en laat opmaak in de notitie met rust', async () => {
    const a = await pak('Tandarts')
    await nep.telefoon.wijzig(a.id, { notitie: '<b>Let op</b>' })
    await nep.telefoon.herinner(a.id, [10, 60])
    const nu = await pak('Tandarts')
    const c = await concept(nu)
    expect(c.melding).toBe('anders')
    const { terug } = await wijzig(nu, { ...c, begin: 915, melding: 30 }, 'deze')
    expect(tijd(await pak('Tandarts'))).toBe('15:15-16:00')
    expect(await nep.telefoon.bron(a.id)).toMatchObject({ meldingen: [30], notitie: '<b>Let op</b>' })
    await terug!()
    expect(await nep.telefoon.bron(a.id)).toMatchObject({ meldingen: [10, 60], notitie: '<b>Let op</b>', begin: a.begin })
  })
  it('gaat meteen weg als de app niet voorstaat of naar de achtergrond gaat', async () => {
    app.stand = 'background'
    const g = await verwijder(await pak('Tandarts'), 'deze')
    expect(g.terug).toBeUndefined()
    expect(nep.rijen().some((r) => r.titel === 'Tandarts')).toBe(false)
    app.stand = 'active'
    await verwijder(await pak('Bellen met Bas'), 'deze')
    app.weg.forEach((f) => f('background'))
    await vi.waitFor(() => expect(nep.rijen().some((r) => r.titel === 'Bellen met Bas')).toBe(false))
  })
  it('zet niets in Outlook, feestdagen of andermans afspraak', async () => {
    const o = await pak('Ontwerp bespreken')
    expect(o).toMatchObject({ magWijzigen: false, agenda: { groep: 'Outlook' } })
    await expect(verwijder(o, 'deze')).rejects.toThrow('alleen lezen')
    await expect(wijzig(o, await concept(o, { begin: 0 }), 'deze')).rejects.toThrow('alleen lezen')
    const { agenda } = await concept(o)
    await voegToe({ ...blanco(VD), titel: 'Iets', agenda })
    expect((await pak('Iets')).agenda.naam).toBe('Eigen')
    expect(await pak('Eten bij Noor')).toMatchObject({ magWijzigen: false, uitnodiging: true, antwoord: null })
  })
  it('beantwoordt een uitnodiging; wat je afslaat gaat uit beeld', async () => {
    const { terug } = await antwoord(await pak('Eten bij Noor'), 'Nee')
    expect(await namen(VD)).not.toContain('Eten bij Noor')
    await terug!()
    expect(await namen(VD)).toContain('Eten bij Noor')
  })
  it('zoekt ook op persoon en geeft van een reeks één keer', async () => {
    expect((await zoek('iris')).map((a) => a.titel)).toContain('Eten bij Noor')
    const [b, ...meer] = (await zoek('band')).map(dagVan)
    expect([b, meer]).toEqual(['2027-01-08', []])
  })
})

describe('Claude bedient Agenda', () => {
  const doe = (naam: string, input: object = {}, late = false) => runAction(acties, naam, input, { late })
  type Uit = { afspraken: { id: string; titel: string; agenda: string }[]; afspraak: { id: string; begin: string } }
  const id = async (titel: string, van = VD) => ((await doe('bekijk', { van })).result as Uit).afspraken.find((a) => a.titel === titel)!.id

  it('ziet Google en Outlook samen, zonder wat uit staat', async () => {
    const werk = async () => ((await doe('bekijk')).result as Uit).afspraken.filter((a) => a.agenda === 'Werk (Outlook)').length
    expect(await werk()).toBe(2)
    await doe('kies_agendas', { naam: 'werk', aan: false })
    expect(await werk()).toBe(0)
    zetAan('4', true)
  })
  it('zet iets in de agenda, laat de dag zien en zegt waar het botst', async () => {
    const klaar = await doe('voeg_toe', { titel: 'Lunch', datum: '2027-01-08', begin: '12:00', plek: 'Markt' })
    expect(klaar).toMatchObject({ said: 'zette Lunch in je agenda', result: { afspraak: { begin: '12:00', plek: 'Markt' }, tegelijk_met: { titel: 'Lunch met Iris' } } })
    expect(dag.get()).toBe('2027-01-08')
    await klaar.back!.run()
    expect(await namen('2027-01-08')).not.toContain('Lunch')
  })
  it('verzet en verwijdert met een weg terug', async () => {
    const klaar = await doe('wijzig', { id: await id('Tandarts'), begin: '15:15' })
    expect(klaar.said).toBe('verzette Tandarts naar 15:15')
    await klaar.back!.run()
    const weg = await doe('verwijder', { id: await id('Tandarts') })
    expect(await namen(VD)).not.toContain('Tandarts')
    await weg.back!.run()
    expect(tijd(await pak('Tandarts'))).toBe('14:00-14:45')
  })
  it('kiest nooit zelf een hele reeks', async () => {
    const reeks = await id('Bandrepetitie', '2027-01-08')
    await expect(doe('verwijder', { id: reeks })).rejects.toThrow('deze, later, alle')
    await doe('verwijder', { id: reeks, keren: 'deze' })
    expect(await namen('2027-01-08')).not.toContain('Bandrepetitie')
    expect(await namen('2027-01-15')).toContain('Bandrepetitie')
  })
  it('haalt niets alsnog in als de app dicht was', async () => {
    const voor = nep.rijen().length
    await expect(doe('voeg_toe', { titel: 'Dubbel', datum: VD, begin: '10:00' }, true)).rejects.toThrow('niet uitgevoerd')
    expect(nep.rijen()).toHaveLength(voor)
  })
  it('weigert rare dagen en tijden in gewone taal', async () => {
    await expect(doe('toon_dag', { datum: '2027-02-31' })).rejects.toThrow('geen datum')
    await expect(doe('voeg_toe', { titel: 'X', datum: VD, begin: '25:00' })).rejects.toThrow('geen tijd')
    await expect(doe('voeg_toe', { titel: 'X', datum: VD })).rejects.toThrow('Hoe laat')
    await expect(doe('open_afspraak', { id: '999@1' })).rejects.toThrow('bestaat niet')
  })
  it('laat een dag of de hele week zien, met een weg terug', async () => {
    eenDag.set(false)
    const { back } = await doe('toon_dag', { datum: '2027-01-20' })
    expect([dag.get(), eenDag.get()]).toEqual(['2027-01-20', true])
    await back!.run()
    expect([dag.get(), eenDag.get()]).toEqual([VD, false])
    await doe('toon_dag', { datum: '2027-01-20', weergave: 'week', alles: true })
    expect([dag.get(), eenDag.get()]).toEqual(['2027-01-20', false])
  })
  it('opent, zoekt en antwoordt op het scherm', async () => {
    const { result } = await doe('open_afspraak', { id: await id('Eten bij Noor') })
    expect(result).toMatchObject({ met: ['Noor', 'Bas', 'Iris', 'ik@voorbeeld.nl'], uitnodiging: 'nog geen antwoord' })
    expect(blad.get()?.soort).toBe('open')
    await doe('zoek', { woorden: 'noor' })
    expect(blad.get()).toEqual({ soort: 'zoek', woorden: 'noor' })
    await doe('antwoord', { id: await id('Eten bij Noor'), antwoord: 'Ja' })
    expect((await pak('Eten bij Noor')).antwoord).toBe('Ja')
    expect(afspraken.get().length).toBeGreaterThan(10)
  })
})

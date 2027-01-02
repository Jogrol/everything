import { defineAction, Refusal, type AnyAction, type Call, type Done } from '@mini/shared/agent/define'
import { best } from '@mini/shared/agent/find'
import { go, goBack, path } from '@mini/shared/agent/screen'
import { currentToast } from '@mini/shared/lib/toast'
import { router } from 'expo-router'
import { AppState, Linking } from 'react-native'
import { sluit, toon } from '../components/bladStand'
import { tabStand, type Tab } from '../components/tabStand'
import { opTafel } from '../components/tafelStand'
import { bakTekst } from '../muziek/tien'
import { uitleg } from '../spotify/api'
import { albums, bewaarAlbum, bewaarNummer, FAVORIETEN, favorieten, haalAlbum, haalArtiest, haalLijst, haalUitLijst, laadBieb, lijsten, maakLijst, onthoudZoek, tien, voorraad, zetInLijst, zoek } from '../spotify/bieb'
import { inlog } from '../spotify/inlog'
import { leesplekken } from '../muziek/artikel'
import { nietVoorMij, vulAan } from '../spotify/ontdek'
import * as sp from '../spotify/speler'
import { tienAndere, vooraan, zorgTien } from '../spotify/tien'
import type { Nummer } from '../spotify/vormen'
import { plaatVan, vindAlbum, vindArtiest, vindLijst, vindNummer } from './vind'

/** Alles wat je in Muziek kunt doen, voor Claude. Roept dezelfde functies aan als de knoppen. */

const WAT = ['artiest', 'album', 'lijst', 'nummer'] as const
const naam = { type: 'string', optional: true, description: 'Naam zoals de gebruiker hem noemde. Weglaten betekent: van wat er nu speelt.' } as const
const artiest = { type: 'string', optional: true, description: 'Artiest, als die erbij genoemd is; helpt bij albums en nummers.' } as const
const DICHT = 'Wil de gebruiker het nu horen, gebruik dan de Spotify-koppeling als je die hebt; Muziek laat het dan zien zodra hij opengaat.'

const kort = (n: Nummer) => ({ titel: n.titel, artiest: n.artiest })
const ga = (naarPad: string) => {
  sluit()
  go(naarPad)
}
/** Even laten zien waar we zijn. Is de app niet in beeld, dan valt er niets te laten zien en staan wekkers stil. */
const laatZien = (ms: number) => (AppState.currentState === 'active' ? new Promise<void>((klaar) => setTimeout(klaar, ms)) : Promise.resolve())

/** De spelerfuncties vertellen een fout al op het scherm; Claude krijgt dezelfde zin. */
async function lukt(doe: Promise<boolean>) {
  if (!(await doe)) throw new Refusal(currentToast.get()?.text ?? 'Spotify deed dit niet.')
}

/** Net geopend is de sleutel van Spotify nog niet gelezen. */
const begonnen = () =>
  inlog.get().klaar
    ? Promise.resolve()
    : new Promise<void>((klaar) => {
        const weg = inlog.subscribe(() => inlog.get().klaar && (weg(), klaar()))
      })

type Uit<S> = (input: S, call: Call) => Promise<Done>
/** Elke actie heeft Spotify nodig, en een fout van Spotify wordt een gewone zin. */
const met =
  <S>(doe: Uit<S>): Uit<S> =>
  async (input, call) => {
    await begonnen()
    if (!inlog.get().binnen) throw new Refusal('Muziek is nog niet aan Spotify gekoppeld. Dat doet de gebruiker één keer zelf in de app.')
    try {
      return await doe(input, call)
    } catch (fout) {
      throw fout instanceof Refusal ? fout : new Refusal(uitleg(fout))
    }
  }

/** Terug naar de plaat die er lag, op dezelfde plek. */
function oudePlaat() {
  const oud = sp.speler.get()
  const ms = sp.plekNu(oud)
  if (!oud.plaat) return { label: 'Zet terug', run: () => sp.speler.get().speelt && sp.wissel() } as const
  return { label: 'Zet terug', run: () => void sp.leg(oud.plaat!, oud.kant, oud.nr).then((ok) => ok && sp.naar(oud.kant, oud.nr, ms).then(() => oud.speelt || sp.wissel())) } as const
}

const speel = defineAction({
  name: 'speel',
  description:
    'Zet muziek op in de app Muziek en laat het op het scherm zien: bij een artiest gaat de app eerst naar de artiest en legt dan een album op. Gebruik dit voor "speel ...", "zet ... op". Favorieten: wat = lijst, naam = favorieten.',
  input: {
    wat: { type: 'string', options: WAT, description: 'Wat er gespeeld moet worden' },
    naam,
    artiest,
    vanaf: { type: 'number', min: 1, max: 1000, optional: true, description: 'Begin bij dit nummer van het album of de lijst, geteld vanaf 1' },
    door_elkaar: { type: 'boolean', optional: true, description: 'In willekeurige volgorde' },
  },
  whenClosed: DICHT,
  run: met(async ({ wat, naam, artiest, vanaf, door_elkaar }, { late }) => {
    let plaat: sp.Plaat
    let eerst: string | null = null
    if (wat === 'artiest') {
      const a = await vindArtiest(naam ?? artiest)
      eerst = `/artiest/${a.id}`
      ga(eerst)
      const keus = plaatVan((await haalArtiest(a.id)).albums, albums.get() ?? [])
      if (!keus) throw new Refusal(`${a.naam} heeft geen albums op Spotify.`)
      ;[plaat] = await Promise.all([sp.albumPlaat(keus.id), laatZien(1400)])
    } else if (wat === 'album') {
      const a = await vindAlbum(naam, artiest)
      eerst = `/album/${a.id}`
      ga(eerst)
      ;[plaat] = await Promise.all([sp.albumPlaat(a.id), laatZien(900)])
    } else if (wat === 'lijst') {
      if (!naam) throw new Refusal('Welke lijst?')
      const l = await vindLijst(naam)
      eerst = `/lijst/${l.id}`
      ga(eerst)
      ;[plaat] = await Promise.all([l.id === FAVORIETEN ? sp.favorietenPlaat() : sp.lijstPlaat(l.id), laatZien(900)])
    } else plaat = sp.losPlaat(await vindNummer(naam, artiest))
    if (!plaat.kanten.length) throw new Refusal(`${plaat.bron.titel} is leeg.`)

    if (late) {
      // De app was dicht toen je dit vroeg. Draait er intussen iets, bijvoorbeeld via Claude's eigen Spotify, dan blijft dat spelen
      await sp.kijk()
      if (sp.speler.get().speelt) return { result: { opgezet: false, reden: 'Er speelde al muziek toen de app openging.' } }
    }
    const back = oudePlaat()
    let plek = { kant: 0, nr: 0 }
    if (vanaf) {
      let over = Math.round(vanaf) - 1
      const kant = plaat.kanten.findIndex((k) => over < k.length || ((over -= k.length), false))
      if (kant < 0) throw new Refusal(`Zoveel nummers staan er niet op ${plaat.bron.titel}.`)
      plek = { kant, nr: over }
    }
    ga('/draaitafel')
    await lukt(door_elkaar && !vanaf ? sp.legDoorElkaar(plaat) : sp.leg(plaat, plek.kant, plek.nr, !!door_elkaar))
    const nu = sp.nummerNu(sp.speler.get())
    return { result: { speelt: nu && kort(nu), van: plaat.bron.titel, door: plaat.bron.onder }, said: `zette ${plaat.bron.titel} op`, back }
  }),
})

const naarBak = () => {
  sluit()
  if (path.get() !== '/') router.dismissTo('/')
}
const inBak = () => {
  const platen = tien.get()?.platen ?? []
  return { voor: bakTekst(new Date(), platen.length).onder, platen: platen.map((a) => ({ titel: a.titel, artiest: a.artiest, jaar: a.jaar, waarom: a.waarom })), vooraan: platen[vooraan.get()]?.titel ?? null }
}

const opOntdek = () => (voorraad.get()?.tips ?? []).map((t) => ({ titel: t.titel, artiest: t.artiest, jaar: t.jaar, vak: t.vak, waarom: t.waarom }))
const vindTip = (naam: string) => {
  const tip = best(voorraad.get()?.tips ?? [], naam, (t) => t.titel) ?? best(voorraad.get()?.tips ?? [], naam, (t) => t.artiest)
  if (!tip) throw new Refusal(`"${naam}" staat nu niet op Ontdek.`)
  return tip
}
const tipNaam = { type: 'string', description: 'Titel of artiest van een album dat nu op Ontdek staat' } as const

const vulOntdekAan = defineAction({
  name: 'vul_ontdek_aan',
  description: 'Leest nu de nieuwste recensies en zet nieuwe albums op Ontdek, zonder op de twee dagen te wachten. Kan een halve minuut duren.',
  input: {},
  run: met(async () => {
    ga('/ontdek')
    const was = voorraad.get()
    const erbij = await vulAan(true)
    if (!erbij) return { result: { erbij: 0 } }
    return { result: { erbij, albums: opOntdek() }, said: `zette ${erbij} nieuwe albums op Ontdek`, back: was ? { label: 'Zet terug', run: () => voorraad.set(was) } : undefined }
  }),
})

const nietVoorMijActie = defineAction({
  name: 'niet_voor_mij',
  description: 'Haalt een album van Ontdek en laat het niet meer terugkomen. Bewaren kan met bewaar_album, spelen met speel.',
  input: { naam: tipNaam },
  run: met(async ({ naam }) => {
    const tip = vindTip(naam)
    ga('/ontdek')
    const run = nietVoorMij(tip.id)!
    return { result: { weg: tip.titel }, said: `haalde ${tip.titel} van Ontdek`, back: { label: 'Zet terug', run } }
  }),
})

const leesRecensie = defineAction({
  name: 'lees_recensie',
  description: 'Opent op de telefoon de recensie of het artikel bij een album op Ontdek, en geeft alle links terug. Weet niemand er iets over, dan opent een zoekopdracht.',
  input: { naam: tipNaam },
  run: met(async ({ naam }) => {
    const tip = vindTip(naam)
    const lees = leesplekken(tip)
    ga(`/album/${tip.id}`)
    await Linking.openURL(lees[0]!.link)
    return { result: { album: tip.titel, recensies: lees }, said: lees[0]!.bron ? `opende ${lees[0]!.bron} over ${tip.titel}` : `zocht een recensie van ${tip.titel}` }
  }),
})

const tienAnderePlaten = defineAction({
  name: 'tien_andere_platen',
  description: 'Legt meteen tien andere albums uit de likes in de platenbak, de startpagina van Muziek. Voor "verras me", "geef me iets anders om te ontdekken". Speelt niets af; dat doe je daarna met speel.',
  input: {},
  run: met(async () => {
    naarBak()
    const terug = await tienAndere()
    return { result: inBak(), said: 'legde tien andere platen in de bak', back: { label: 'Zet terug', run: terug } }
  }),
})

const TABS = ['lijsten', 'albums', 'artiesten', 'nummers'] as const satisfies readonly Tab[]
const open = defineAction({
  name: 'open',
  description: 'Gaat in Muziek naar een scherm zonder iets af te spelen, en geeft terug wat erop staat. Voor "laat ... zien", "ga naar ...", "wat staat er op ...".',
  input: {
    scherm: { type: 'string', options: ['artiest', 'album', 'lijst', 'platenbak', 'ontdek', 'draaitafel', 'op_tafel', ...TABS, 'wachtrij', 'speakers'], description: 'platenbak is de startpagina met tien albums uit de likes, die elke ochtend en avond om zes uur wisselen; met naam erbij komt die plaat vooraan; ontdek toont twintig albums van buiten de eigen likes, uit recensies, om de twee dagen aangevuld; op_tafel is de draaitafel liggend over het hele scherm, als platenspeler voor een telefoon die op tafel ligt, en draaitafel zet hem weer rechtop; artiest, album en lijst openen er één; lijsten, albums, artiesten en nummers (favorieten) zijn de tabbladen van de bibliotheek' },
    naam,
    artiest,
  },
  run: met(async ({ scherm, naam, artiest }) => {
    if (scherm === 'artiest') {
      const a = await vindArtiest(naam ?? artiest)
      ga(`/artiest/${a.id}`)
      const { albums: platen } = await haalArtiest(a.id)
      return { result: { artiest: a.naam, albums: platen.map((p) => ({ titel: p.titel, jaar: p.jaar })) }, said: `opende ${a.naam}`, back: goBack }
    }
    if (scherm === 'album') {
      const a = await vindAlbum(naam, artiest)
      ga(`/album/${a.id}`)
      const { nummers } = await haalAlbum(a.id)
      return { result: { album: a.titel, artiest: a.artiest, jaar: a.jaar, nummers: nummers.map((n) => n.titel) }, said: `opende ${a.titel}`, back: goBack }
    }
    if (scherm === 'lijst') {
      if (!naam) throw new Refusal('Welke lijst?')
      const l = await vindLijst(naam)
      ga(`/lijst/${l.id}`)
      const nummers = l.id === FAVORIETEN ? (favorieten.get() ?? []) : (await haalLijst(l.id)).nummers
      return { result: { lijst: l.titel, aantal: nummers.length, nummers: nummers.slice(0, 100).map(kort) }, said: `opende ${l.titel}`, back: goBack }
    }
    if (scherm === 'wachtrij' || scherm === 'speakers') {
      toon(scherm === 'wachtrij' ? 'rij' : 'waar')
      return { result: scherm === 'wachtrij' ? (await sp.wachtrij()).map(kort) : (await sp.apparaten()).map((a) => a.naam) }
    }
    if (scherm === 'draaitafel' || scherm === 'op_tafel') {
      if (!sp.speler.get().plaat) throw new Refusal('Er ligt niets op de draaitafel.')
      const was = opTafel.get()
      const stond = path.get() === '/draaitafel'
      if (stond) sluit()
      else ga('/draaitafel')
      opTafel.set(scherm === 'op_tafel')
      return { result: { open: scherm }, said: scherm === 'op_tafel' ? 'legde de platenspeler op tafel' : 'opende de draaitafel', back: stond ? { label: 'Zet terug', run: () => opTafel.set(was) } : goBack }
    }
    if (scherm === 'platenbak') {
      naarBak()
      await zorgTien()
      const platen = tien.get()?.platen ?? []
      const doel = naam ? best(platen, naam, (a) => a.titel) : null
      if (naam && !doel) throw new Refusal(`"${naam}" ligt nu niet in de platenbak.`)
      if (doel) vooraan.set(platen.indexOf(doel))
      return { result: inBak(), said: doel ? `legde ${doel.titel} vooraan` : 'opende de platenbak' }
    }
    if (scherm === 'ontdek') {
      ga('/ontdek')
      await vulAan()
      return { result: opOntdek(), said: 'opende Ontdek', back: goBack }
    }
    const was = tabStand.get()
    const open = path.get() === '/bibliotheek'
    tabStand.set(scherm)
    ga('/bibliotheek')
    await laadBieb()
    const inhoud = { lijsten: () => (lijsten.get() ?? []).map((l) => l.titel), albums: () => (albums.get() ?? []).map((a) => ({ titel: a.titel, artiest: a.artiest })), artiesten: () => null, nummers: () => (favorieten.get() ?? []).slice(0, 100).map(kort) }[scherm]()
    return { result: { open: scherm, inhoud }, said: `opende je ${scherm === 'nummers' ? 'favorieten' : scherm}`, back: open ? { label: 'Terug', run: () => tabStand.set(was) } : goBack }
  }),
})

const zoekActie = defineAction({
  name: 'zoek',
  description: 'Zoekt in heel Spotify en laat de uitkomst in Muziek zien. Gebruik dit als niet duidelijk is wat de gebruiker bedoelt, of bij "zoek ...".',
  input: { tekst: { type: 'string', description: 'Waar je op zoekt' } },
  run: met(async ({ tekst }) => {
    sluit()
    go('/zoek', { q: tekst })
    const r = await zoek(tekst)
    onthoudZoek(tekst)
    return { result: { nummers: r.nummers.map(kort), albums: r.albums.map((a) => ({ titel: a.titel, artiest: a.artiest })), lijsten: r.lijsten.map((l) => l.titel) }, said: `zocht op ${tekst}`, back: goBack }
  }),
})

const stand = defineAction({
  name: 'stand',
  description: 'Wat er nu speelt in Muziek, op welke speaker, en welk scherm open is. Roep dit aan bij "dit nummer", "deze plaat", "wat is dit" of "wat speelt er".',
  input: {},
  readOnly: true,
  run: met(async () => {
    await sp.kijk()
    const s = sp.speler.get()
    const n = sp.nummerNu(s)
    return {
      result: {
        scherm: path.get() === '/' ? 'platenbak' : opTafel.get() ? 'op_tafel' : path.get(),
        vooraan_in_de_bak: path.get() === '/' ? inBak().vooraan : undefined,
        speelt: s.speelt,
        nummer: n && { ...kort(n), album: n.album, seconden: Math.round(sp.plekNu(s) / 1000), duur: Math.round(n.duur / 1000) },
        van: s.plaat?.bron.titel ?? null,
        door_elkaar: s.door,
        herhaal: s.herhaal,
        speaker: s.apparaat && { naam: s.apparaat.naam, volume: s.apparaat.volume },
      },
    }
  }),
})

const bedien = defineAction({
  name: 'bedien',
  description: 'De knoppen van de draaitafel: pauze, verder spelen, volgend of vorig nummer.',
  input: { knop: { type: 'string', options: ['pauze', 'speel_verder', 'volgende', 'vorige', 'wachtrij_overslaan'], description: 'wachtrij_overslaan spoelt door wat in Spotify nog in de wachtrij staat en speelt dan de plaat verder; voor als er steeds andere nummers tussendoor komen' } },
  whenClosed: DICHT,
  run: met(async ({ knop }, { late }) => {
    if (late) return { result: { gedaan: false, reden: 'Dit was te lang geleden gevraagd.' } }
    await sp.kijk()
    const s = sp.speler.get()
    if (!s.plaat) throw new Refusal('Er ligt niets op de draaitafel.')
    if (knop === 'pauze' || knop === 'speel_verder') {
      if (s.speelt !== (knop === 'pauze')) return { result: { stond_al_goed: true } }
      await lukt(sp.wissel())
      return { result: { speelt: knop !== 'pauze' }, said: knop === 'pauze' ? 'zette de muziek op pauze' : 'speelt verder', back: { label: 'Zet terug', run: sp.wissel } }
    }
    if (knop === 'wachtrij_overslaan') {
      await lukt(sp.slaWachtrijOver())
      return { result: { speelt: s.plaat.bron.titel }, said: 'sloeg de wachtrij over' }
    }
    await lukt(knop === 'volgende' ? sp.volgende() : sp.vorige())
    if (s.door) await laatZien(900).then(sp.kijk)
    const n = sp.nummerNu(sp.speler.get())
    return { result: { speelt: n && kort(n) }, said: knop === 'volgende' ? 'ging naar het volgende nummer' : 'ging terug' }
  }),
})

const spoel = defineAction({
  name: 'spoel',
  description: 'Zet de naald ergens anders: op een plek in het nummer, of op een ander nummer van de plaat die erop ligt.',
  input: {
    seconden: { type: 'number', min: 0, max: 36000, optional: true, description: 'Plek in het nummer, vanaf het begin. Voor "30 seconden terug" vraag je eerst stand op.' },
    nummer: { type: 'string', optional: true, description: 'Titel van een nummer op deze plaat' },
  },
  run: met(async ({ seconden, nummer }) => {
    const s = sp.speler.get()
    if (!s.plaat) throw new Refusal('Er ligt niets op de draaitafel.')
    if (seconden === undefined && !nummer) throw new Refusal('Waarheen?')
    const alle = s.plaat.kanten.flatMap((k, kant) => k.map((n, nr) => ({ n, kant, nr })))
    const doel = nummer ? best(alle, nummer, (x) => x.n.titel) : { n: sp.nummerNu(s)!, kant: s.kant, nr: s.nr }
    if (!doel) throw new Refusal(`"${nummer}" staat niet op ${s.plaat.bron.titel}.`)
    const ms = (seconden ?? 0) * 1000
    if (ms >= doel.n.duur) throw new Refusal(`${doel.n.titel} duurt maar ${Math.round(doel.n.duur / 1000)} seconden.`)
    const ms0 = sp.plekNu(s)
    await lukt(sp.naar(doel.kant, doel.nr, ms))
    return { result: { speelt: kort(doel.n), seconden: seconden ?? 0 }, said: 'verzette de naald', back: { label: 'Zet terug', run: () => sp.naar(s.kant, s.nr, ms0) } }
  }),
})

const instellen = defineAction({
  name: 'instellen',
  description: 'Volume, door elkaar spelen, herhalen, of op welke speaker het klinkt. Geef alleen wat moet veranderen.',
  input: {
    volume: { type: 'number', min: 0, max: 100, optional: true, description: 'Volume in procenten' },
    door_elkaar: { type: 'boolean', optional: true, description: 'Aan of uit' },
    herhaal: { type: 'boolean', optional: true, description: 'Dit nummer blijven herhalen' },
    speaker: { type: 'string', optional: true, description: 'Naam van de speaker, of "deze telefoon"' },
  },
  run: met(async ({ volume, door_elkaar, herhaal, speaker }) => {
    const oud = sp.speler.get()
    const klaar: string[] = []
    const weg: (() => unknown)[] = []
    if (speaker) {
      if (/telefoon/i.test(speaker)) await lukt(sp.speelHier())
      else {
        const lijst = await sp.apparaten()
        const doel = best(lijst, speaker, (a) => a.naam)
        if (!doel) throw new Refusal(`Spotify ziet "${speaker}" nu niet. Wel: ${lijst.map((a) => a.naam).join(', ') || 'geen enkele speaker'}.`)
        await lukt(sp.speelOp(doel))
      }
      klaar.push(`verplaatste de muziek naar ${/telefoon/i.test(speaker) ? 'deze telefoon' : sp.speler.get().apparaat?.naam}`)
      if (oud.apparaat?.id && !oud.apparaat.vast) weg.push(() => sp.speelOp(oud.apparaat!))
    }
    if (volume !== undefined) {
      const was = sp.speler.get().apparaat?.volume
      if (was == null) throw new Refusal('Van deze speaker kan de app het volume niet regelen.')
      await lukt(sp.zetVolume(volume))
      klaar.push(`zette het volume op ${Math.round(volume)}`)
      weg.push(() => sp.zetVolume(was))
    }
    if (door_elkaar !== undefined && door_elkaar !== oud.door) {
      await lukt(sp.zetDoor(door_elkaar))
      klaar.push(`zette door elkaar ${door_elkaar ? 'aan' : 'uit'}`)
      weg.push(() => sp.zetDoor(oud.door))
    }
    if (herhaal !== undefined && herhaal !== oud.herhaal) {
      await lukt(sp.zetHerhaal(herhaal))
      klaar.push(`zette herhalen ${herhaal ? 'aan' : 'uit'}`)
      weg.push(() => sp.zetHerhaal(oud.herhaal))
    }
    if (!klaar.length) return { result: { stond_al_goed: true } }
    const run = async () => {
      for (const w of weg) await w()
    }
    return { result: { gedaan: klaar }, said: klaar.join(' en '), back: weg.length ? { label: 'Zet terug', run } : undefined }
  }),
})

const speelHierna = defineAction({
  name: 'speel_hierna',
  description: 'Zet een nummer in de wachtrij, zodat het hierna speelt.',
  input: { naam: { type: 'string', description: 'Titel van het nummer' }, artiest },
  whenClosed: DICHT,
  run: met(async ({ naam, artiest }) => {
    const n = await vindNummer(naam, artiest)
    await lukt(sp.speelHierna(n))
    return { result: { in_wachtrij: kort(n) }, said: `zette ${n.titel} in de wachtrij` }
  }),
})

const maakLijstActie = defineAction({
  name: 'maak_lijst',
  description: 'Maakt een nieuwe afspeellijst en opent hem. Nummers zet je er daarna in met zet_in_lijst.',
  input: { naam: { type: 'string', description: 'Naam van de nieuwe lijst' } },
  run: met(async ({ naam }) => {
    const titel = naam.slice(0, 100)
    const id = await maakLijst(titel, null)
    ga(`/lijst/${id}`)
    return { result: { gemaakt: titel }, said: `maakte ${titel}` }
  }),
})

const lijstVeld = { type: 'string', description: 'Naam van een eigen lijst, of "favorieten"' } as const
const zetIn = (id: string, n: Nummer) => (id === FAVORIETEN ? (favorieten.get()?.some((x) => x.uri === n.uri) ? Promise.resolve(false) : bewaarNummer(n, true).then(() => true)) : zetInLijst(id, n))
const haalUit = (id: string, n: Nummer) => (id === FAVORIETEN ? bewaarNummer(n, false) : haalUitLijst(id, n))

const zetInLijstActie = defineAction({
  name: 'zet_in_lijst',
  description: 'Zet een nummer in een eigen afspeellijst of bij de favorieten. Zonder naam: het nummer dat nu speelt.',
  input: { lijst: lijstVeld, naam, artiest },
  run: met(async ({ lijst, naam, artiest }) => {
    const [l, n] = await Promise.all([vindLijst(lijst, true), vindNummer(naam, artiest)])
    if (!(await zetIn(l.id, n))) return { result: { stond_er_al_in: kort(n), lijst: l.titel } }
    return { result: { toegevoegd: kort(n), lijst: l.titel }, said: `zette ${n.titel} in ${l.titel}`, back: { label: 'Zet terug', run: () => haalUit(l.id, n) } }
  }),
})

const haalUitLijstActie = defineAction({
  name: 'haal_uit_lijst',
  description: 'Haalt een nummer uit een eigen afspeellijst of uit de favorieten. Zonder naam: het nummer dat nu speelt.',
  input: { lijst: lijstVeld, naam },
  destructive: true,
  run: met(async ({ lijst, naam }) => {
    const l = await vindLijst(lijst, true)
    const erin = l.id === FAVORIETEN ? (favorieten.get() ?? []) : (await haalLijst(l.id)).nummers
    const nu = naam ? null : await vindNummer()
    const n = nu ? erin.find((x) => x.uri === nu.uri) : best(erin, naam!, (x) => x.titel)
    if (!n) throw new Refusal(`${nu ? nu.titel : `"${naam}"`} staat niet in ${l.titel}.`)
    await haalUit(l.id, n)
    return { result: { weggehaald: kort(n), lijst: l.titel }, said: `haalde ${n.titel} uit ${l.titel}`, back: { label: 'Zet terug', run: () => zetIn(l.id, n) } }
  }),
})

const bewaarAlbumActie = defineAction({
  name: 'bewaar_album',
  description: 'Bewaart een album in de bibliotheek, of haalt het eruit. Zonder naam: het album van wat er nu speelt.',
  input: { naam, artiest, bewaren: { type: 'boolean', description: 'true = bewaren, false = eruit halen' } },
  run: met(async ({ naam, artiest, bewaren }) => {
    const a = await vindAlbum(naam, artiest)
    if (!!albums.get()?.some((x) => x.id === a.id) === bewaren) return { result: { stond_al_goed: a.titel } }
    await bewaarAlbum(a, bewaren)
    return { result: { album: a.titel, bewaard: bewaren }, said: bewaren ? `bewaarde ${a.titel}` : `haalde ${a.titel} uit je albums`, back: { label: 'Zet terug', run: () => bewaarAlbum(a, !bewaren) } }
  }),
})

export const acties: readonly AnyAction[] = [speel, open, tienAnderePlaten, vulOntdekAan, nietVoorMijActie, leesRecensie, zoekActie, stand, bedien, spoel, instellen, speelHierna, maakLijstActie, zetInLijstActie, haalUitLijstActie, bewaarAlbumActie]

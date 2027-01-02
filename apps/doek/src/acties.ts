import { defineAction, Refusal, type AnyAction, type Done } from '@mini/shared/agent/define'
import { findOne, plain } from '@mini/shared/agent/find'
import { go, path } from '@mini/shared/agent/screen'
import { datumHier } from '@mini/shared/uit/agenda'
import { router } from 'expo-router'
import { Linking } from 'react-native'
import { GeenAgenda, haalUitAgenda, sleutel, zetInAgenda } from './agenda'
import { open, sluit } from './blad'
import { buurt, STEDEN, zetBuurt } from './buurt'
import { dagNaam, PERIODES, tijd, type AvondKaart, type Kaart } from './kaarten'
import * as s from './stand'

/** Alles wat je in Doek kunt doen, voor Claude. Roept dezelfde functies aan als de knoppen. */

const TABS = { 'voor jou': 'voorjou', trailers: 'trailers', cabaret: 'cabaret', concerten: 'concert' } as const
const WELKE = { type: 'string', optional: true, description: 'Id of titel van de kaart. Weglaten betekent de kaart die nu in beeld is.' } as const
const DICHT = 'De app moet open staan. Vraag de gebruiker om Doek te openen.'

const voorClaude = (k: Kaart) =>
  k.soort === 'trailer'
    ? { id: k.id, soort: 'trailer', titel: k.titel, op_youtube_sinds: k.dag, link: k.link, bewaard: s.isBewaard(k.id) }
    : { id: k.id, soort: k.soort, titel: k.titel, over: k.regel, zaal: k.zaal, stad: k.stad, avonden: k.avonden.map((a) => ({ start: a.start, kaartjes: a.status, in_agenda: !!s.afspraken.get()[sleutel(k, a)] })), link: k.link, bewaard: s.isBewaard(k.id) }

const inBeeld = () => (path.get() === '/' ? s.stroom.get().rij[s.plek.get()] : undefined)
function kaart(welke?: string): Kaart {
  if (!welke) {
    const k = inBeeld()
    if (!k) throw new Refusal('Er is nu geen kaart in beeld. Noem de titel.')
    return k
  }
  const allemaal = [...s.alleAvonden(), ...s.alleTrailers()]
  const ids = new Set(allemaal.map((k) => k.id))
  return findOne([...allemaal, ...s.hartjes.get().filter((k) => !ids.has(k.id))], welke, (k) => k.titel, 'Een kaart')
}
function voorstelling(welke?: string): AvondKaart {
  const k = welke ? findOne(s.alleAvonden(), welke, (x) => x.titel, 'De voorstelling') : kaart()
  if (k.soort === 'trailer') throw new Refusal('Dit is een trailer, daar hoort geen avond bij.')
  return k
}
const begin = () => {
  sluit()
  if (path.get() !== '/') router.dismissTo('/')
}
const terugNaar = () => {
  const pad = path.get()
  const was = s.stroom.get()
  const index = s.plek.get()
  return {
    label: 'Terug',
    run: () => {
      sluit()
      s.stroom.set(was)
      s.plek.set(index)
      s.spring.set({ index, zacht: false })
      if (pad === '/') begin()
      else if (pad !== '/film') router.navigate(pad as '/buurt')
    },
  } as const
}

const isDag = (d: string) => {
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(Date.parse(d))) throw new Refusal(`${d} is geen datum. Schrijf hem als JJJJ-MM-DD.`)
  return d
}

const zoek = defineAction({
  name: 'zoek_voorstelling',
  description: 'Zoekt cabaret en concerten, op naam, soort, stad en periode. Cabaret: Verkadefabriek, Theater aan de Parade (Den Bosch) en Carré (Amsterdam). Concerten: Paradiso (de komende twee weken en wat net bekend is), Melkweg, Ziggo Dome en AFAS Live (Amsterdam), EKKO, De Helling en TivoliVredenburg (Utrecht; van Tivoli alleen wat Ticketmaster verkoopt), en Willem Twee, De Toonzaal en Theater aan de Parade (Den Bosch). Staat er bij een avond alleen een dag, dan is de tijd nog niet bekend. Gebruik dit voor "wat is er te doen" en "wanneer speelt ...". Andere zalen, toneel en bioscooptijden zitten er nog niet in.',
  input: {
    woorden: { type: 'string', optional: true, description: 'Naam van de artiest of de voorstelling' },
    soort: { type: 'string', options: ['cabaret', 'concert'], optional: true, description: 'Weglaten zoekt in allebei' },
    stad: { type: 'string', options: STEDEN, optional: true, description: 'Weglaten zoekt in alle drie de steden' },
    van: { type: 'string', optional: true, description: 'Eerste dag als JJJJ-MM-DD. Weglaten betekent vandaag.' },
    tot: { type: 'string', optional: true, description: 'Laatste dag als JJJJ-MM-DD' },
  },
  readOnly: true,
  whenClosed: DICHT,
  run: async ({ woorden, soort, stad, van, tot }) => {
    // De eerste keer per dag duurt het lezen te lang voor een antwoord; dan geldt wat er al is
    await Promise.race([s.ververs(), new Promise((r) => setTimeout(r, 8000))])
    const q = woorden ? plain(woorden) : ''
    const eerste = van ? isDag(van) : s.vandaag()
    const laatste = tot ? isDag(tot) : '9999'
    const lijst = s
      .alleAvonden()
      .filter((k) => (!stad || k.stad === stad) && (!soort || k.soort === soort) && (!q || plain(`${k.titel} ${k.regel}`).includes(q)))
      .map((k) => ({ ...k, avonden: k.avonden.filter((a) => a.start.slice(0, 10) >= eerste && a.start.slice(0, 10) <= laatste) }))
      .filter((k) => k.avonden.length)
    const niet = Object.values(s.agendas.get()).filter((b) => b.fout).length
    return { result: { gevonden: lijst.slice(0, 30).map(voorClaude), totaal: lijst.length, ...(s.bezig.get() ? { let_op: 'Doek is de agenda’s nog aan het ophalen. Vraag het over een minuut nog eens voor de hele lijst.' } : niet && { let_op: 'Niet elke zaal was bereikbaar; van die zalen is dit de vorige lijst.' }) } }
  },
})

const zoekTrailer = defineAction({
  name: 'zoek_trailer',
  description: 'Geeft de trailers in de app, nieuwste eerst, of zoekt er een op titel.',
  input: { woorden: { type: 'string', optional: true, description: 'Deel van de titel' } },
  readOnly: true,
  whenClosed: DICHT,
  run: async ({ woorden }) => {
    const q = woorden ? plain(woorden) : ''
    const lijst = s.alleTrailers().filter((k) => plain(k.titel).includes(q))
    return { result: { gevonden: lijst.slice(0, 30).map(voorClaude), totaal: lijst.length } }
  },
})

const bekijk = defineAction({
  name: 'bekijk_kaart',
  description: 'Vertelt welke kaart nu in beeld is, of geeft alles over een kaart die je noemt.',
  input: { kaart: WELKE },
  readOnly: true,
  whenClosed: DICHT,
  run: async ({ kaart: welke }) => ({ result: voorClaude(kaart(welke)) }),
})

const toon = defineAction({
  name: 'toon_kaart',
  description: 'Laat een voorstelling of trailer in de app zien. Afspelen gaat met speel_trailer. Met alle_data gaat ook het paneel met alle avonden open.',
  input: { kaart: { type: 'string', description: 'Id of titel' }, alle_data: { type: 'boolean', optional: true, description: 'Open ook het paneel met alle avonden' } },
  whenClosed: DICHT,
  run: async ({ kaart: welke, alle_data }) => {
    const k = kaart(welke)
    const back = terugNaar()
    begin()
    s.toonKaart(k)
    if (alle_data && k.soort !== 'trailer') open({ soort: 'meer', kaart: k })
    return { result: voorClaude(k), said: `opende ${k.titel}`, back }
  },
})

const tabblad = defineAction({
  name: 'toon_tabblad',
  description: 'Gaat naar Voor jou, Trailers, Cabaret of Concerten en begint daar bovenaan.',
  input: { tabblad: { type: 'string', options: ['voor jou', 'trailers', 'cabaret', 'concerten'], description: 'Welk tabblad' } },
  whenClosed: DICHT,
  run: async ({ tabblad }) => {
    const back = terugNaar()
    begin()
    s.kiesTab(TABS[tabblad])
    return { result: { open: tabblad }, said: `opende ${tabblad}`, back }
  },
})

const blader = defineAction({
  name: 'blader',
  description: 'Gaat naar de volgende of vorige kaart.',
  input: { richting: { type: 'string', options: ['volgende', 'vorige'], description: 'Welke kant op' } },
  whenClosed: DICHT,
  run: async ({ richting }) => {
    begin()
    const k = s.stap(richting === 'volgende' ? 1 : -1)
    if (!k) throw new Refusal('Er liggen nog geen kaarten.')
    return { result: voorClaude(k) }
  },
})

const inDeBuurt = defineAction({
  name: 'toon_in_de_buurt',
  description: 'Opent de lijst met wat er in een stad speelt, op datum.',
  input: {
    stad: { type: 'string', options: STEDEN, optional: true, description: 'Weglaten houdt wat er staat' },
    periode: { type: 'string', options: PERIODES.map(([id]) => id), optional: true, description: 'De komende week, maand, drie maanden (kwartaal) of alles' },
    zaal: { type: 'string', options: ['Verkadefabriek', 'Theater aan de Parade', 'Willem Twee', 'De Toonzaal', 'alle'], optional: true, description: 'Alleen één zaal in Den Bosch' },
    soort: { type: 'string', options: ['cabaret', 'concert', 'alles'], optional: true, description: 'Alleen cabaret of alleen concerten' },
  },
  whenClosed: DICHT,
  run: async ({ stad, periode, zaal, soort }) => {
    const was = buurt.get()
    const pad = path.get()
    sluit()
    zetBuurt({ ...(stad && { stad, zaal: null }), ...(periode && { periode }), ...(zaal && { zaal: zaal === 'alle' ? null : zaal, ...(zaal !== 'alle' && { stad: 'Den Bosch' as const }) }) })
    // Een filter dat nog aanstond mag de zaal of de soort waar om gevraagd is niet leegmaken
    if (soort) zetBuurt({ soort, ...(!zaal && { zaal: null }) })
    else if (zaal && zaal !== 'alle') zetBuurt({ soort: 'alles' })
    go('/buurt')
    return { result: buurt.get(), said: `toont ${buurt.get().stad}`, back: { label: 'Terug', run: () => (buurt.set(was), pad !== '/buurt' && router.canGoBack() && router.back()) } }
  },
})

const toonBewaard = defineAction({
  name: 'bewaard',
  description: 'Geeft wat de gebruiker bewaarde en opent die lijst in de app.',
  input: {},
  whenClosed: DICHT,
  run: async () => {
    sluit()
    const pad = path.get()
    go('/bewaard')
    return { result: { bewaard: s.hartjes.get().map((k) => voorClaude(s.vindKaart(k.id) ?? k)) }, said: 'opende Bewaard', back: { label: 'Terug', run: () => pad !== '/bewaard' && router.canGoBack() && router.back() } }
  },
})

const bewaar = defineAction({
  name: 'bewaar',
  description: 'Zet een hartje bij een kaart, of haalt het weg.',
  input: { kaart: WELKE, aan: { type: 'boolean', optional: true, description: 'false haalt het hartje weg. Weglaten betekent bewaren.' } },
  whenClosed: DICHT,
  run: async ({ kaart: welke, aan = true }): Promise<Done> => {
    const k = kaart(welke)
    const was = s.isBewaard(k.id)
    s.zetHart(k, aan)
    return { result: { gedaan: true, titel: k.titel }, said: `${aan ? 'bewaarde' : 'haalde het hartje weg bij'} ${k.titel}`, ...(was !== aan && { back: { label: 'Zet terug', run: () => s.zetHart(k, was) } }) }
  },
})

const nietVoorMij = defineAction({
  name: 'niet_voor_mij',
  description: 'Haalt een kaart uit de stroom, zodat de gebruiker hem niet meer ziet.',
  input: { kaart: WELKE },
  destructive: true,
  whenClosed: DICHT,
  run: async ({ kaart: welke }) => {
    const k = kaart(welke)
    return { result: { gedaan: true, titel: k.titel }, said: `haalde ${k.titel} weg`, back: { label: 'Zet terug', run: s.verberg(k) } }
  },
})

const allesTerug = defineAction({
  name: 'toon_weggetikte_kaarten',
  description: 'Legt alle kaarten terug die de gebruiker met "niet voor mij" wegtikte.',
  input: {},
  whenClosed: DICHT,
  run: async () => {
    const was = s.weg.get()
    s.allesTerug()
    return { result: { terug: was.length }, said: 'legde de weggetikte kaarten terug', back: { label: 'Zet terug', run: () => (s.weg.set(was), s.schik()) } }
  },
})

const agenda = defineAction({
  name: 'zet_in_agenda',
  description: 'Zet een avond van een voorstelling in de agenda van de telefoon, of haalt hem eruit. Speelt iets op meer avonden, vraag dan eerst welke.',
  input: { kaart: WELKE, datum: { type: 'string', optional: true, description: 'JJJJ-MM-DD, nodig als er meer avonden zijn' }, tijd: { type: 'string', optional: true, description: 'UU:MM, alleen nodig bij twee voorstellingen op één dag' }, aan: { type: 'boolean', optional: true, description: 'false haalt hem uit de agenda' } },
  whenClosed: 'Zoek de datum op en gebruik de agenda-koppeling die je hebt.',
  run: async ({ kaart: welke, datum, tijd: uur, aan = true }, { late }) => {
    if (late) throw new Refusal('De app was dicht toen dit gevraagd werd. Het is niet uitgevoerd.')
    const k = voorstelling(welke)
    const keuze = k.avonden.filter((a) => (!datum || a.start.startsWith(isDag(datum))) && (!uur || tijd(a.start) === uur.padStart(5, '0')))
    if (keuze.length !== 1) throw new Refusal(`${keuze.length ? 'Welke avond' : 'Dan speelt het niet'}? ${k.titel} speelt op ${k.avonden.slice(0, 20).map((a) => a.start.replace('T', ' ')).join(', ')}.`)
    const avond = keuze[0]!
    const was = !!s.afspraken.get()[sleutel(k, avond)]
    try {
      await (aan ? zetInAgenda : haalUitAgenda)(k, avond)
    } catch (e) {
      throw new Refusal(e instanceof GeenAgenda ? `${e.message} Die toegang geeft de gebruiker zelf.` : 'De agenda van de telefoon nam dit niet aan.')
    }
    return {
      result: { gedaan: true, titel: k.titel, avond: avond.start },
      said: `${aan ? 'zette' : 'haalde'} ${k.titel} ${aan ? 'in' : 'uit'} je agenda, ${dagNaam(avond.start, datumHier(new Date()))}`,
      ...(was !== aan && { back: { label: 'Zet terug' as const, run: () => (aan ? haalUitAgenda : zetInAgenda)(k, avond) } }),
    }
  },
})

const link = defineAction({
  name: 'open_link',
  description: 'Opent de pagina van de zaal met de kaartjes, of de trailer op YouTube. Kopen doet de gebruiker zelf.',
  input: { kaart: WELKE },
  whenClosed: DICHT,
  run: async ({ kaart: welke }, { late }) => {
    const k = kaart(welke)
    if (!late) await Linking.openURL(k.link)
    return { result: { link: k.link }, said: `opende de pagina van ${k.titel}` }
  },
})

const speel = defineAction({
  name: 'speel_trailer',
  description: 'Speelt een trailer liggend en schermvullend af, met geluid. Met aan op false sluit de trailer weer.',
  input: { kaart: WELKE, aan: { type: 'boolean', optional: true, description: 'false sluit de trailer. Weglaten betekent afspelen.' } },
  whenClosed: DICHT,
  run: async ({ kaart: welke, aan = true }): Promise<Done> => {
    if (!aan) {
      if (path.get() !== '/film') throw new Refusal('Er speelt nu geen trailer.')
      begin()
      return { result: { gedaan: true }, said: 'sloot de trailer' }
    }
    const k = welke ? findOne(s.alleTrailers(), welke, (x) => x.titel, 'De trailer') : kaart()
    if (k.soort !== 'trailer') throw new Refusal('Bij deze voorstelling hoort geen trailer.')
    const back = terugNaar()
    begin()
    s.toonKaart(k)
    router.push({ pathname: '/film', params: { id: k.video } })
    return { result: voorClaude(k), said: `speelt ${k.titel}`, back }
  },
})

const ververs = defineAction({
  name: 'ververs',
  description: 'Haalt nieuwe trailers en de agenda van de zalen op. Dat gebeurt ook vanzelf; gebruik dit alleen als de gebruiker erom vraagt.',
  input: {},
  whenClosed: DICHT,
  run: async () => {
    await s.ververs(true)
    return { result: { voorstellingen: s.alleAvonden().length, trailers: s.trailers.get().length }, said: 'haalde alles opnieuw op' }
  },
})

export const acties: readonly AnyAction[] = [zoek, zoekTrailer, bekijk, toon, tabblad, blader, inDeBuurt, toonBewaard, bewaar, nietVoorMij, allesTerug, agenda, link, speel, ververs]

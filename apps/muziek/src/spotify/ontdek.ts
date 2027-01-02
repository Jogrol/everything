import { plain } from '@mini/shared/agent/find'
import { record } from '@mini/shared/lib/log'
import { onActive } from '@mini/shared/lib/platform'
import { createStore } from '@mini/shared/lib/store'
import { useEffect } from 'react'
import { artikelVraag, kiesArtikel } from '../muziek/artikel'
import { isVroeger, MAX_GEHAD, metNieuweStukken, nodig, OM_DE, verdeel, VAKKEN, voegToe, waarom, weeg, type Kandidaat, type Tip, type Vak } from '../muziek/ontdek'
import { KLASSIEKERS } from '../muziek/klassiekers'
import { BRONNEN, leesFeed, SAMEN, sleutel, type Vermelding } from '../muziek/recensies'
import { SpotifyFout, vraag } from './api'
import { albums, favorieten, gevolgd, laadBieb, laadFout, voorraad } from './bieb'
import { inlog, isProef } from './inlog'
import { nepFeed } from './nep'
import { naarAlbum } from './vormen'

/** Is de app nu aan het aanvullen? */
export const vult = createStore(false)

async function haalFeed(url: string, headers?: Record<string, string>) {
  if (isProef) return nepFeed(url)
  const stop = new AbortController()
  const klok = setTimeout(() => stop.abort(), 20_000)
  try {
    const r = await fetch(url, { signal: stop.signal, headers })
    if (!r.ok) throw new Error(`${r.status}`)
    return await r.text()
  } finally {
    clearTimeout(klok)
  }
}

/** Valt een site uit, dan gaan de andere gewoon door. In het logboek staat alleen hoeveel elke site gaf. */
async function haalVermeldingen(): Promise<Vermelding[]> {
  const delen = await Promise.allSettled(BRONNEN.map(async (b) => leesFeed(await haalFeed(b.url), b)))
  record('ontdek bronnen', Object.fromEntries(delen.map((d, i) => [`${BRONNEN[i]!.naam}${BRONNEN.findIndex((b) => b.naam === BRONNEN[i]!.naam) < i ? ' 2' : ''}`, d.status === 'fulfilled' ? d.value.length : `mis: ${String((d.reason as Error)?.message).slice(0, 60)}`])))
  return delen.flatMap((d) => (d.status === 'fulfilled' ? d.value : []))
}

/** Alle artiesten uit je albums, je bewaarde nummers en wie je volgt. */
const mijnArtiesten = () => [...new Set([...(gevolgd.get() ?? []).map((a) => a.naam), ...[...(albums.get() ?? []), ...(favorieten.get() ?? [])].flatMap((x) => x.artiest.split(', '))])].filter(Boolean)

/* eslint-disable @typescript-eslint/no-explicit-any -- antwoorden van Spotify, uitgelezen in vormen.ts */
const titelKern = (t: string) => plain(t.replace(/\s*[([].*$/, '')) || plain(t)
/** Zoekt het album bij Spotify en neemt alleen iets aan dat echt klopt: liever niets dan de verkeerde plaat. */
async function zoekAlbum(k: Pick<Kandidaat, 'artiest' | 'titel'>, nu: Date) {
  const namen = k.artiest.split(SAMEN)
  const q = k.titel === null ? `artist:${namen[0]}` : namen.length > 1 ? `album:${k.titel}` : `album:${k.titel} artist:${k.artiest}`
  const gevonden: any[] = ((await vraag('GET', '/search', { q, type: 'album', limit: 10 })).albums?.items ?? []).filter((a: any) => {
    if (!a?.id || a.album_type === 'single' && a.total_tracks < 4) return false
    const wie = (a.artists ?? []).map((x: any) => plain(x.name))
    // Een samenwerking heet bij de site "A & B" en staat bij Spotify als twee artiesten
    const samen = plain(k.artiest)
    return namen.some((n) => wie.includes(plain(n))) || (namen.length === 1 && wie.some((w: string) => w && ` ${samen} `.includes(` ${w} `)))
  })
  if (k.titel === null) {
    const vers = gevonden.filter((a) => nu.getTime() - Date.parse(a.release_date) < 120 * 86_400_000)
    return vers.sort((a, b) => String(b.release_date).localeCompare(String(a.release_date)))[0]
  }
  const precies = plain(k.titel)
  return gevonden.find((a) => plain(a.name) === precies) ?? gevonden.find((a) => titelKern(a.name) === titelKern(k.titel!))
}

const schud = <T,>(l: T[]) => l.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x)
const klassieker = (k: { artiest: string; titel: string }): Kandidaat => ({ ...k, bronnen: [], op: 0, terug: true, eigen: false, via: null, punten: 0 })

let bezig: Promise<number> | null = null
/** Vult aan als het twee dagen geleden is, of meteen met `nu`. Geeft hoeveel er bij kwamen. Gaat het mis, dan blijft staan wat er stond. */
export function vulAan(nu = false): Promise<number> {
  if (bezig) return bezig
  const was = voorraad.get()
  if (!nu && was && Date.now() - was.gevuld < OM_DE) return Promise.resolve(0)
  vult.set(true)
  return (bezig = (async () => {
    try {
      await laadBieb()
      if (!albums.get()) throw laadFout.get()
      const nieuw = await kies(new Set(was?.gehad), was?.tips ?? [])
      if (!inlog.get().binnen) return 0
      const nu = Date.now()
      // Tijdens het zoeken kan er een tip zijn weggetikt, dus tellen we op bij wat er nu staat
      const oud = voorraad.get()
      voorraad.set({
        // Zonder nieuwe tips was er waarschijnlijk geen bereik: de volgende keer opnieuw proberen
        gevuld: nieuw.length ? nu : (oud?.gevuld ?? 0),
        tips: voegToe(oud?.tips ?? [], nieuw.map((n) => ({ ...n.tip, op: nu }))),
        gehad: [...nieuw.flatMap((n) => n.sleutels), ...(oud?.gehad ?? [])].slice(0, MAX_GEHAD),
        bekeken: oud?.bekeken ?? 0,
      })
      record('ontdek aangevuld', { nieuw: nieuw.length, totaal: voorraad.get()!.tips.length })
      void zoekArtikelen()
      return nieuw.length
    } finally {
      vult.set(false)
      bezig = null
    }
  })())
}

async function kies(gehad: Set<string>, tips: Tip[]) {
  const mijn = mijnArtiesten()
  const ken = new Set(mijn.map(plain))
  const kast = new Set((albums.get() ?? []).map((a) => a.id))
  const vermeldingen = await haalVermeldingen()
  if (!vermeldingen.length) throw new Error('geen enkele muzieksite gaf antwoord')
  const gewogen = weeg(vermeldingen, mijn)
  voorraad.set((v) => v && { ...v, tips: metNieuweStukken(v.tips, gewogen) })
  const over = verdeel(gewogen)
  // Van vroeger: om en om een terugblik van nu en een klassieker
  const klassiek = schud(KLASSIEKERS.filter((k) => !ken.has(plain(k.artiest)))).map(klassieker)
  const rijen: Record<Vak, Kandidaat[]> = { ...over, vroeger: klassiek.flatMap((k, i) => [...(over.vroeger[i] ? [over.vroeger[i]] : []), k]) }

  const nog = nodig(tips)
  const uit: { tip: Omit<Tip, 'op'>; sleutels: string[] }[] = []
  const staat = new Set(tips.map((t) => t.id))
  const wie = new Set<string>()
  let keren = 0
  let fout: unknown = null
  for (const [vak] of VAKKEN) {
    for (const k of rijen[vak]) {
      if (nog[vak] <= 0) break
      // Rem op het aantal vragen aan Spotify, ook als er bijna niets te vinden is
      if (keren >= 50) break
      const merk = sleutel(k.artiest, k.titel)
      if (gehad.has(merk)) continue
      gehad.add(merk)
      keren++
      let rauw: any
      try {
        rauw = await zoekAlbum(k, new Date())
      } catch (f) {
        fout = f
        // Zonder verbinding, login of ruimte heeft doorgaan geen zin; wat er al is telt wel
        if (f instanceof SpotifyFout && f.status !== 401 && f.status !== 429) continue
        if (!uit.length) throw f
        return uit
      }
      if (!rauw) continue
      const a = naarAlbum(rauw)
      const echt = isVroeger(a.jaar, new Date()) ? 'vroeger' : vak === 'vroeger' && !k.terug ? null : vak
      const bekend = a.artiest.split(', ').some((n) => ken.has(plain(n)))
      if (!echt || nog[echt] <= 0 || staat.has(a.id) || gehad.has(a.id) || kast.has(a.id) || wie.has(a.artiestId ?? a.artiest) || (echt === 'vroeger' && bekend)) continue
      staat.add(a.id)
      wie.add(a.artiestId ?? a.artiest)
      nog[echt]--
      uit.push({ tip: { ...a, vak: echt, waarom: waarom({ ...k, eigen: k.eigen || (bekend && !k.via) }, a.jaar, echt), lees: k.bronnen }, sleutels: [merk, a.id] })
    }
  }
  if (!uit.length && fout) throw fout
  return uit
}

let zoekt = false
/** Zoekt bij de oude albums een artikel op Wikipedia, een voor een. Zonder bereik proberen we het een volgende keer. */
export async function zoekArtikelen() {
  if (zoekt) return
  zoekt = true
  let gevonden = 0
  let keren = 0
  try {
    for (const t of voorraad.get()?.tips ?? []) {
      if (t.vak !== 'vroeger' || t.gezocht) continue
      // Wikipedia remt wie te snel vraagt, en wil weten dat er een programma vraagt
      if (keren++ && !isProef) await new Promise((k) => setTimeout(k, 1500))
      const link = kiesArtikel(JSON.parse(await haalFeed(artikelVraag(t.titel, t.artiest), { 'User-Agent': 'music-app/1.0' })), t.titel, t.artiest)
      if (link) gevonden++
      voorraad.set((v) => v && { ...v, tips: v.tips.map((x) => (x.id === t.id ? { ...x, gezocht: true, lees: link ? [...x.lees, { bron: 'Wikipedia', link }] : x.lees } : x)) })
    }
    if (keren) record('ontdek artikelen', { gezocht: keren, gevonden })
  } catch (f) {
    record('ontdek artikelen mis', String((f as Error)?.message ?? f).slice(0, 120))
  } finally {
    zoekt = false
  }
}

/** Haalt een tip weg en laat hem niet meer terugkomen. Geeft de weg terug. */
export function nietVoorMij(id: string) {
  const was = voorraad.get()
  const plek = was?.tips.findIndex((t) => t.id === id) ?? -1
  if (!was || plek < 0) return null
  const tip = was.tips[plek]!
  voorraad.set({ ...was, tips: was.tips.filter((t) => t.id !== id) })
  return () => voorraad.set((nu) => nu && { ...nu, tips: nu.tips.some((t) => t.id === id) ? nu.tips : [...nu.tips.slice(0, plek), tip, ...nu.tips.slice(plek)] })
}

export const bekeken = () => voorraad.set((nu) => nu && { ...nu, bekeken: Date.now() })
/** Wat er bij de laatste keer aanvullen bij kwam. */
export const verse = (v: { gevuld: number; tips: Tip[] } | null) => v?.tips.filter((t) => t.op === v.gevuld) ?? []

/** Kijkt bij het openen of het tijd is om aan te vullen. Lukt dat niet, dan staat het in het logboek en blijft de pagina zoals hij was. */
export function useOntdekBijhouden() {
  useEffect(() => {
    // Vond hij niets, dan niet bij elke keer openen opnieuw: een ronde kost tot vijftig vragen aan Spotify
    let laatst = 0
    const kijk = () => {
      if (Date.now() - laatst < 3_600_000) return
      laatst = Date.now()
      void zoekArtikelen()
      void vulAan().catch((f) => record('ontdek mis', String((f as Error)?.message ?? f).slice(0, 120)))
    }
    kijk()
    return onActive(kijk)
  }, [])
}

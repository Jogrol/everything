import { record } from '@mini/shared/lib/log'
import { GarminFout, haal, haalBestand, leesSleutel, wisSleutel, zetSleutel } from './bron'
import { plus, stukken, vandaag } from './datum'
import { spoorUit } from './fit'
import { leesDagen, leesEnergie, leesHart, leesNachten, leesSporten, leesVandaag, leesVariatie, leesVo2, samen, vo2UitSporten } from './lees'
import { isAf, laad, leesLijn, leesSpoor, stand, voegDagen, voegSporten, wisAlles, zetLijn, zetSpoor, zetStand } from './opslag'
import type { Dagen, Sport } from './vormen'

const PAUZE = 5 * 60_000
/** Zoveel dagen kijkt elke ververs-beurt terug: nachten en activiteiten komen soms later binnen. */
const TERUG = 6
const PER_KEER = 50
const OUDSTE = 2008

/** Mislukt één soort gegevens, dan gaat de rest door. Een slechte sleutel of geen verbinding stopt alles. */
async function probeer<T>(werk: () => Promise<T>, anders: T): Promise<T> {
  try {
    return await werk()
  } catch (fout) {
    if (!(fout instanceof GarminFout)) record('antwoord niet te lezen', String(fout))
    else if (fout.soort !== 'garmin') throw fout
    return anders
  }
}

const samenvatting = async (van: string, tot: string) => leesDagen(await haal('/usersummary-service/v2/dailysummaries', { startDate: van, endDate: tot }))
const nachten = async (van: string, tot: string) => leesNachten(await haal('/sleep-service/sleep/dailySleepSummariesByDate', { startDate: van, endDate: tot }))
const variatie = async (van: string, tot: string) => leesVariatie(await haal(`/hrv-service/hrv/daily/${van}/${tot}`))
const vo2 = async (van: string, tot: string) => leesVo2(await haal(`/metrics-service/metrics/maxmet/daily/${van}/${tot}`))
async function activiteiten(van: string, tot: string) {
  const uit: Sport[] = []
  for (;;) {
    const stuk = leesSporten(await haal('/activitylist-service/activities/search/activities', { start: uit.length, limit: PER_KEER, startDate: van, endDate: tot }))
    uit.push(...stuk)
    if (stuk.length < PER_KEER) return uit
  }
}
async function hart(dag: string) {
  return leesHart(await haal('/wellness-service/wellness/dailyHeartRate', { date: dag }), dag)
}
/** Met `chunks` komen er meer punten per dag; weigert Garmin dat, dan zonder. */
async function energie(van: string, tot: string) {
  const pad = '/wellness-service/wellness/bodyBattery/reports/daily'
  const veel = await probeer(async () => leesEnergie(await haal(pad, { startDate: van, endDate: tot, chunks: 48 })), null)
  return veel && Object.values(veel).some((p) => p.length) ? veel : leesEnergie(await haal(pad, { startDate: van, endDate: tot }))
}

/** Laadt wat er al staat. Kan zonder scherm, dus ook op de achtergrond. */
let begonnen: Promise<void> | null = null
export const begin = () =>
  (begonnen ??= (async () => {
    laad()
    const sleutel = await leesSleutel().catch(() => null)
    // Ontkoppeld en daarna afgesloten: ruim alsnog op
    if (!sleutel) return wisAlles()
    zetStand({ klaar: true, gekoppeld: true })
  })())

export async function koppel(sleutel: string) {
  await zetSleutel(sleutel)
  zetStand({ klaar: true, gekoppeld: true, fout: null })
  record('gekoppeld')
  void ververs(true)
}

let opruimen: ReturnType<typeof setTimeout> | undefined
/** Geeft een weg terug; pas daarna is alles gewist. */
export async function ontkoppel(bedenktijd = 7000) {
  const sleutel = await leesSleutel()
  await wisSleutel()
  stand.set((s) => ({ ...s, gekoppeld: false }))
  opruimen = setTimeout(wisAlles, bedenktijd)
  return async () => {
    clearTimeout(opruimen)
    if (sleutel) await koppel(sleutel)
  }
}

let bezig: Promise<void> | null = null
/** Haalt op wat er nieuw is. Vanzelf hoogstens eens in de vijf minuten, met `nu` meteen. */
export function ververs(nu = false): Promise<void> {
  const { gekoppeld, laatst, fout } = stand.get()
  if (!gekoppeld) return Promise.resolve()
  if (bezig) return bezig
  if (!nu && !fout && laatst && Date.now() - laatst < PAUZE) return oudeJaren()
  return (bezig = (async () => {
    zetStand({ bezig: true })
    try {
      await haalNieuw()
      zetStand({ laatst: Date.now(), fout: null })
    } catch (e) {
      const soort = e instanceof GarminFout ? e.soort : 'garmin'
      if (!(e instanceof GarminFout)) record('ophalen mislukt', String(e))
      zetStand({ fout: soort })
    } finally {
      bezig = null
      zetStand({ bezig: false })
    }
    if (!stand.get().fout) void oudeJaren()
  })())
}

async function haalNieuw() {
  const nu = vandaag()
  const { laatst, horloge: toen } = stand.get()
  // Het belangrijkste eerst: als dit mislukt, mislukt het geheel
  const v = leesVandaag(await haal('/usersummary-service/usersummary/daily', { calendarDate: nu }))
  voegDagen({ [nu]: v.dag })
  if (v.horloge) zetStand({ horloge: v.horloge })
  zetLijn(nu, { hart: await probeer(() => hart(nu), leesLijn(nu)?.hart ?? []), energie: leesLijn(nu)?.energie ?? [] })
  // Het horloge is niet meer langs geweest: dan is er ook niets nieuws
  if (v.horloge && v.horloge === toen && laatst && Date.now() - laatst < 3600_000) return

  const gat = laatst ? Math.ceil((Date.now() - laatst) / 86400_000) : 0
  const van = plus(nu, -Math.min(30, Math.max(TERUG, gat + 1)))
  const gister = plus(nu, -1)
  const e = await probeer(() => energie(gister, nu), {} as Record<string, never>)
  if (e[nu]?.length) zetLijn(nu, { hart: leesLijn(nu)?.hart ?? [], energie: e[nu] })
  const s = await probeer(() => activiteiten(van, nu), null)
  if (s) voegSporten(s, van)
  voegDagen(
    samen(
      await probeer(() => samenvatting(van, gister), {}),
      await probeer(() => nachten(van, nu), {}),
      await probeer(() => variatie(van, nu), {}),
      vo2UitSporten(s ?? []),
      await probeer(() => vo2(van, nu), {}),
    ),
  )
  const l = leesLijn(gister)
  if (!l || !isAf(gister, l.om)) zetLijn(gister, { hart: await probeer(() => hart(gister), l?.hart ?? []), energie: e[gister] ?? l?.energie ?? [] })
}

const gedragen = (d: Dagen) => Object.values(d).some((x) => x.stappen || x.rust)

let graaft: Promise<void> | null = null
/** Haalt jaar voor jaar de geschiedenis op, tot een jaar waarin niets staat. Gaat verder waar het bleef. */
export function oudeJaren(): Promise<void> {
  if (graaft || stand.get().oud?.klaar || !stand.get().gekoppeld) return graaft ?? Promise.resolve()
  return (graaft = (async () => {
    const nu = vandaag()
    let jaar = stand.get().oud?.jaar ?? +nu.slice(0, 4)
    const eerste = jaar
    try {
      for (; jaar >= OUDSTE; jaar--) {
        const van = `${jaar}-01-01`
        const eind = `${jaar}-12-31`
        const tot = eind < nu ? eind : nu
        const delen = stukken(van, tot, 31).reverse()
        const stappen = 3 + 2 * delen.length
        let af = 0
        const meld = async () => {
          // Wat nu nieuw is gaat voor
          if (bezig) await bezig
          if (!stand.get().gekoppeld) throw new GarminFout('sleutel')
          zetStand({ oud: { jaar, deel: af++ / stappen, klaar: false } })
        }
        await meld()
        // Niet over vandaag heen: die is net vers opgehaald
        const d = await probeer(() => samenvatting(van, tot), {})
        delete d[nu]
        await meld()
        const s = await probeer(() => activiteiten(van, tot), [])
        if (!stand.get().gekoppeld) return
        // In januari kan het nieuwe jaar nog leeg zijn
        if (!gedragen(d) && !s.length && jaar < +nu.slice(0, 4)) break
        voegDagen(samen(d, vo2UitSporten(s)))
        if (s.length) voegSporten(s)
        await meld()
        voegDagen(await probeer(() => vo2(van, tot), {}))
        for (const [a, b] of delen) {
          await meld()
          voegDagen(await probeer(() => nachten(a, b), {}))
          await meld()
          voegDagen(await probeer(() => variatie(a, b), {}))
        }
      }
      zetStand({ oud: { jaar: Math.min(eerste, jaar + 1), deel: 1, klaar: true } })
      record('geschiedenis klaar', `vanaf ${jaar + 1}`)
    } catch (e) {
      // De volgende keer verder met dit jaar
      if (e instanceof GarminFout && e.soort === 'sleutel' && stand.get().gekoppeld) zetStand({ fout: 'sleutel' })
    } finally {
      graaft = null
    }
  })())
}

const lopend = new Map<string, Promise<void>>()
function eenKeer(naam: string, werk: () => Promise<void>) {
  let p = lopend.get(naam)
  if (!p) {
    p = werk().finally(() => lopend.delete(naam))
    lopend.set(naam, p)
  }
  return p
}

/** De lijn van een oudere dag, zodra je hem opent. Geeft terug of het lukte. */
export async function zorgLijn(dag: string): Promise<boolean> {
  const er = leesLijn(dag)
  if (dag >= vandaag() || (er && isAf(dag, er.om))) return true
  try {
    await eenKeer(`lijn ${dag}`, async () => {
      const h = await probeer(() => hart(dag), [])
      const e = await probeer(() => energie(dag, dag), {} as Record<string, never>)
      zetLijn(dag, { hart: h, energie: e[dag] ?? [] })
    })
    return true
  } catch {
    return !!er
  }
}

/** Route en grafieken van een activiteit, uit het bestand van het horloge. */
export async function zorgSpoor(id: number): Promise<boolean> {
  if (leesSpoor(id) !== undefined) return true
  try {
    await eenKeer(`spoor ${id}`, async () => {
      const b = await haalBestand(`/download-service/files/activity/${id}`)
      try {
        const spoor = b && spoorUit(b)
        zetSpoor(id, spoor?.tijd.length ? spoor : null)
      } catch (e) {
        record('activiteit niet te lezen', String(e))
        // Niet bewaren: een volgende versie kan het misschien wel
        zetSpoor(id, null, false)
      }
    })
    return true
  } catch {
    return false
  }
}


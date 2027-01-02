import { HalveLijst, type Bron, type Haal, type Voorstelling } from './types'

export interface Bewaard {
  [bron: string]: { gelezen: string; lijst: Voorstelling[]; fout?: string }
}

const DAG = 20 * 3600_000 // iets minder dan een dag, zodat elke ochtend kijken ook echt elke ochtend is

/** Nederlandse datum, ook als de telefoon ergens anders is. */
export const datumHier = (nu: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(nu)

/** Leest elke bron hooguit één keer per dag. Lukt een bron niet, dan blijft zijn vorige lijst staan. */
export async function werkBij(bronnen: Bron[], oud: Bewaard, haal: Haal, nu = new Date()): Promise<Bewaard> {
  const delen = await Promise.all(
    bronnen.map(async (b): Promise<[string, Bewaard[string]]> => {
      const was = oud[b.id]
      if (was && !was.fout && nu.getTime() - Date.parse(was.gelezen) < DAG) return [b.id, was]
      try {
        const vandaag = datumHier(nu)
        const lijst = await b.lees(haal, vandaag, was?.lijst)
        const ids = new Set(lijst.map((v) => v.id))
        const eerder = b.vultAan ? (was?.lijst ?? []).filter((v) => v.start.slice(0, 10) >= vandaag && !ids.has(v.id)) : []
        return [b.id, { gelezen: nu.toISOString(), lijst: [...lijst, ...eerder] }]
      } catch (e) {
        return [b.id, { gelezen: was?.gelezen ?? '', lijst: (e instanceof HalveLijst ? e.lijst : was?.lijst) ?? [], fout: e instanceof Error ? e.message : String(e) }]
      }
    }),
  )
  return Object.fromEntries(delen)
}

/** Alles wat nog komt, op volgorde. */
export const komend = (b: Bewaard, nu = new Date()): Voorstelling[] => {
  const vandaag = datumHier(nu)
  return Object.values(b)
    .flatMap((d) => d.lijst)
    .filter((v) => v.start.slice(0, 10) >= vandaag && v.status !== 'weg')
    .sort((x, y) => x.start.localeCompare(y.start) || x.titel.localeCompare(y.titel))
}

/** Namen van de zalen in een stad waarvan het lezen de laatste keer niet lukte. */
export const gemist = (bronnen: Bron[], b: Bewaard, stad: string): string[] => bronnen.filter((z) => z.stad === stad && b[z.id]?.fout).map((z) => z.zaal)

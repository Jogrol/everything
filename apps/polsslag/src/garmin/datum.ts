/** Datums als "2026-12-31", zoals Garmin ze ook gebruikt, en tijden als milliseconden. */
const twee = (n: number) => String(n).padStart(2, '0')
export const isoVan = (d: Date | number) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${twee(x.getMonth() + 1)}-${twee(x.getDate())}`
}
/** Middernacht, op de klok van de telefoon. */
export function beginVan(iso: string) {
  const [j, m, d] = iso.split('-').map(Number)
  return new Date(j!, m! - 1, d!)
}
export function plus(iso: string, dagen: number) {
  const d = beginVan(iso)
  d.setDate(d.getDate() + dagen)
  return isoVan(d)
}
export const vandaag = () => isoVan(Date.now())
export const minuutVan = (ms: number, iso: string) => (ms - beginVan(iso).getTime()) / 60000
/** Aantal dagen tussen twee datums, ook over de zomertijd heen. */
export const verschil = (van: string, tot: string) => Math.round((beginVan(tot).getTime() - beginVan(van).getTime()) / 86400000)

/** Maandag van de week waarin deze dag valt. */
export const maandag = (iso: string) => plus(iso, -((beginVan(iso).getDay() + 6) % 7))
export function weekNummer(iso: string) {
  const donderdag = plus(maandag(iso), 3)
  const jaar = donderdag.slice(0, 4)
  return Math.floor(verschil(`${jaar}-01-01`, donderdag) / 7) + 1
}

/** Knipt een periode in stukken van hoogstens zoveel dagen, want Garmin geeft niet alles tegelijk. */
export function stukken(van: string, tot: string, dagen: number): [van: string, tot: string][] {
  const uit: [string, string][] = []
  for (let s = van; s <= tot; s = plus(s, dagen)) {
    const e = plus(s, dagen - 1)
    uit.push([s, e < tot ? e : tot])
  }
  return uit
}

export const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
export const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
export const dagNaam = (iso: string) => DAGEN[beginVan(iso).getDay()]!
export const maandNaam = (iso: string) => MAANDEN[+iso.slice(5, 7) - 1]!
/** "31 december", met het jaar erbij als dat een ander jaar is. */
export const datumTekst = (iso: string, nu = vandaag()) => `${+iso.slice(8)} ${maandNaam(iso)}${iso.slice(0, 4) === nu.slice(0, 4) ? '' : ` ${iso.slice(0, 4)}`}`

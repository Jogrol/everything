import { Refusal } from '@mini/shared/agent/define'
import { albums, alleArtiesten, FAVORIETEN, favorieten, gevolgd, haalAlbum, lijsten, zoek, zoekArtiesten } from '../spotify/bieb'
import { nummerNu, speler } from '../spotify/speler'
import type { Album, Artiest, Lijst, Nummer } from '../spotify/vormen'

/** Zonder hoofdletters, accenten, leestekens en lidwoord: zo klinkt het als je het uitspreekt. */
export const plat = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' en ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|de|het) /, '')

/** Eerst precies, dan het begin, dan ergens erin; binnen gelijk de volgorde van de lijst. */
export function beste<T>(lijst: readonly T[], naam: string, lees: (x: T) => string): T | undefined {
  const z = plat(naam)
  if (!z) return
  const op = lijst.map((x) => [x, plat(lees(x))] as const)
  return (op.find(([, t]) => t === z) ?? op.find(([, t]) => t.startsWith(`${z} `)) ?? op.find(([, t]) => ` ${t} `.includes(` ${z} `)))?.[0]
}

const mis = (wat: string, naam: string): never => {
  throw new Refusal(`${wat} "${naam}" is niet gevonden in Spotify.`)
}
const speeltNu = (): Nummer => {
  const n = nummerNu(speler.get())
  if (!n) throw new Refusal('Er ligt niets op de draaitafel, dus zeg erbij om wat het gaat.')
  return n
}
const precies = (x: { titel: string; artiest: string }, naam: string, artiest?: string) => plat(x.titel) === plat(naam) && (!artiest || ` ${plat(x.artiest)} `.includes(` ${plat(artiest)} `))
const vraagtekst = (naam: string, artiest?: string) => [naam, artiest].filter(Boolean).join(' ')

/** Zonder naam: de artiest van wat er nu speelt. */
export async function vindArtiest(naam?: string): Promise<Artiest> {
  if (!naam) {
    const n = speeltNu()
    return n.artiestId ? { id: n.artiestId, naam: n.artiest } : mis('De artiest van', n.titel)
  }
  const mijn = alleArtiesten(gevolgd.get() ?? [], albums.get() ?? []).find((a) => plat(a.naam) === plat(naam))
  if (mijn) return mijn
  const lijst = await zoekArtiesten(naam)
  return beste(lijst, naam, (a) => a.naam) ?? lijst[0] ?? mis('De artiest', naam)
}

export async function vindAlbum(naam?: string, artiest?: string): Promise<Album> {
  if (!naam) {
    const n = speeltNu()
    return n.albumId ? (await haalAlbum(n.albumId)).album : mis('Het album van', n.titel)
  }
  const mijn = (albums.get() ?? []).find((a) => precies(a, naam, artiest))
  if (mijn) return mijn
  const lijst = (await zoek(vraagtekst(naam, artiest))).albums
  return lijst.find((a) => precies(a, naam, artiest)) ?? beste(lijst, naam, (a) => a.titel) ?? lijst[0] ?? mis('Het album', naam)
}

/** Favoriete nummers tellen ook als lijst, zoals in de app. */
export async function vindLijst(naam: string, alleenMijn = false): Promise<Pick<Lijst, 'id' | 'titel' | 'vanMij'>> {
  if (/^(mijn |je )?favoriet/.test(naam.trim().toLowerCase())) return { id: FAVORIETEN, titel: 'Favoriete nummers', vanMij: true }
  const eigen = (lijsten.get() ?? []).filter((l) => !alleenMijn || l.vanMij)
  const mijn = beste(eigen, naam, (l) => l.titel)
  if (mijn) return mijn
  if (alleenMijn) throw new Refusal(`Je hebt geen eigen lijst "${naam}". Wel: ${eigen.map((l) => l.titel).slice(0, 30).join(', ') || 'nog geen enkele'}.`)
  const lijst = (await zoek(naam)).lijsten
  return beste(lijst, naam, (l) => l.titel) ?? lijst[0] ?? mis('De lijst', naam)
}

export async function vindNummer(naam?: string, artiest?: string): Promise<Nummer> {
  if (!naam) return speeltNu()
  const mijn = (favorieten.get() ?? []).find((n) => n.speelbaar && precies(n, naam, artiest))
  if (mijn) return mijn
  const lijst = (await zoek(vraagtekst(naam, artiest))).nummers.filter((n) => n.speelbaar)
  return lijst.find((n) => precies(n, naam, artiest)) ?? beste(lijst, naam, (n) => n.titel) ?? lijst[0] ?? mis('Het nummer', naam)
}

/** Welke plaat zet je op als iemand alleen een artiest noemt: een album dat je bewaarde, anders het nieuwste echte album. */
export function plaatVan(platen: readonly Album[], bewaard: readonly Album[]) {
  const van = new Set(bewaard.map((a) => a.id))
  const echt = platen.filter((a) => a.aantal >= 5)
  return platen.find((a) => van.has(a.id)) ?? [...echt].sort((a, b) => b.jaar.localeCompare(a.jaar))[0] ?? platen[0]
}

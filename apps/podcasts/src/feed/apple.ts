import type { Podcast } from '../model'

/** De podcastgids van Apple: openbaar, zonder sleutel. Alleen om te zoeken; het luisteren loopt buiten Apple om. */
interface Gevonden {
  collectionId: number
  collectionName: string
  artistName?: string
  feedUrl?: string
  artworkUrl600?: string
  artworkUrl100?: string
}
export type Gids = Pick<Podcast, 'id' | 'naam' | 'maker' | 'hoes'> & { feed?: string }

const ADRES = 'https://itunes.apple.com'
export type Haal = (url: string) => Promise<string>

const maak = (x: Gevonden): Gids => ({ id: String(x.collectionId), naam: x.collectionName, maker: x.artistName ?? '', hoes: x.artworkUrl600 ?? x.artworkUrl100 ?? '', feed: x.feedUrl })

export async function zoekGids(haal: Haal, woorden: string): Promise<Gids[]> {
  const r = JSON.parse(await haal(`${ADRES}/search?media=podcast&entity=podcast&country=nl&limit=25&term=${encodeURIComponent(woorden)}`)) as { results: Gevonden[] }
  return r.results.filter((x) => x.feedUrl).map(maak)
}
/** Feeds bij een rij nummers. Zonder feed is hij alleen bij Apple te horen. */
export async function zoekFeeds(haal: Haal, ids: string[]): Promise<Gids[]> {
  const r = JSON.parse(await haal(`${ADRES}/lookup?country=nl&id=${ids.join(',')}`)) as { results: Gevonden[] }
  return r.results.map(maak)
}
interface TopRij {
  'im:name': { label: string }
  'im:artist'?: { label: string }
  'im:image': { label: string }[]
  id: { attributes: { 'im:id': string } }
}
export async function topGids(haal: Haal): Promise<Gids[]> {
  const r = JSON.parse(await haal(`${ADRES}/nl/rss/toppodcasts/limit=100/json`)) as { feed: { entry: TopRij[] } }
  return r.feed.entry.map((x) => ({
    id: x.id.attributes['im:id'],
    naam: x['im:name'].label,
    maker: x['im:artist']?.label ?? '',
    hoes: (x['im:image'].at(-1)?.label ?? '').replace(/\/\d+x\d+bb\.(png|jpg)$/, '/600x600bb.jpg'),
  }))
}

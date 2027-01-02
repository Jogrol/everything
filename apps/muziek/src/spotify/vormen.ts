/** Wat de app van Spotify onthoudt: alleen de velden die op het scherm komen. */
export interface Nummer {
  uri: string
  /** Spotify speelt soms een andere uitgave van hetzelfde nummer; dit is dan het oorspronkelijke adres. */
  anders?: string
  titel: string
  artiest: string
  artiestId: string | null
  album: string
  albumId: string | null
  hoes: string | null
  hoesKlein: string | null
  duur: number
  schijf: number
  speelbaar: boolean
  /** Plaats in de afspeellijst bij Spotify, waar ook dingen in kunnen staan die hier niet getoond worden. */
  plek?: number
}
export interface Album {
  id: string
  uri: string
  titel: string
  artiest: string
  artiestId: string | null
  jaar: string
  hoes: string | null
  hoesKlein: string | null
  aantal: number
  /** album, single of compilation. */
  soort?: string
  /** Het jaar waarin je hem bewaarde. */
  sinds?: string
}
export interface Lijst {
  id: string
  uri: string
  titel: string
  hoes: string | null
  hoesKlein: string | null
  aantal: number
  eigenaar: string
  /** Verandert bij elke wijziging van de lijst. */
  versie: string
  /** Van mij of samen: alleen dan mag ik er iets in zetten. */
  vanMij: boolean
}
export interface Artiest {
  id: string
  naam: string
}
export interface Apparaat {
  id: string | null
  naam: string
  soort: string
  actief: boolean
  volume: number | null
  /** Sonos en zo: luistert alleen naar de Spotify-app, niet naar opdrachten via het web. */
  vast: boolean
}
export interface Stand {
  nummer: Nummer | null
  /** Album of lijst waar het nummer uit komt. */
  uit: string | null
  ms: number
  speelt: boolean
  door: boolean
  herhaal: 'off' | 'track' | 'context'
  apparaat: Apparaat | null
}

/* eslint-disable @typescript-eslint/no-explicit-any -- antwoorden van Spotify, hieronder uitgelezen */
type Rauw = any

/** Spotify levert meestal 640, 300 en 64 breed, maar dat staat niet vast. */
export function beeld(images: Rauw, breed: number): string | null {
  const lijst: { url: string; width: number | null }[] = images ?? []
  const op = [...lijst].sort((a, b) => (a.width ?? 640) - (b.width ?? 640))
  return (op.find((i) => (i.width ?? 640) >= breed) ?? op.at(-1))?.url ?? null
}

const namen = (artists: Rauw) => (artists ?? []).map((a: Rauw) => a.name).filter(Boolean).join(', ')

export function naarNummer(t: Rauw, uit?: Album): Nummer | null {
  if (!t?.uri || t.type === 'episode') return null
  return {
    uri: t.uri,
    anders: t.linked_from?.uri,
    titel: t.name,
    artiest: namen(t.artists),
    artiestId: t.artists?.[0]?.id ?? null,
    album: t.album?.name ?? uit?.titel ?? '',
    albumId: t.album?.id ?? uit?.id ?? null,
    hoes: t.album ? beeld(t.album.images, 600) : (uit?.hoes ?? null),
    hoesKlein: t.album ? beeld(t.album.images, 200) : (uit?.hoesKlein ?? null),
    duur: t.duration_ms ?? 0,
    schijf: t.disc_number ?? 1,
    speelbaar: t.is_playable !== false && !t.is_local,
  }
}

export const naarAlbum = (a: Rauw): Album => ({
  id: a.id,
  uri: a.uri,
  titel: a.name,
  artiest: namen(a.artists),
  artiestId: a.artists?.[0]?.id ?? null,
  jaar: (a.release_date ?? '').slice(0, 4),
  hoes: beeld(a.images, 600),
  hoesKlein: beeld(a.images, 200),
  aantal: a.total_tracks ?? 0,
  soort: a.album_type,
})

export const naarLijst = (p: Rauw, ik: string | null): Lijst => ({
  id: p.id,
  uri: p.uri,
  titel: p.name || 'Zonder naam',
  hoes: beeld(p.images, 600),
  hoesKlein: beeld(p.images, 200),
  aantal: p.items?.total ?? p.tracks?.total ?? 0,
  eigenaar: p.owner?.display_name ?? '',
  versie: p.snapshot_id ?? '',
  vanMij: (!!ik && p.owner?.id === ik) || !!p.collaborative,
})

export const naarApparaat = (d: Rauw): Apparaat => ({ id: d.id ?? null, naam: d.name, soort: d.type ?? '', actief: !!d.is_active, volume: d.supports_volume === false ? null : (d.volume_percent ?? null), vast: !!d.is_restricted })

export function naarStand(p: Rauw): Stand {
  return {
    nummer: naarNummer(p?.item),
    uit: p?.context?.uri ?? null,
    ms: p?.progress_ms ?? 0,
    speelt: !!p?.is_playing,
    door: !!p?.shuffle_state,
    herhaal: p?.repeat_state ?? 'off',
    apparaat: p?.device ? naarApparaat(p.device) : null,
  }
}

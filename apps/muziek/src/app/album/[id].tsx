import { useStore } from '@mini/shared/lib/store'
import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { Pagina } from '../../components/Pagina'
import { albumKanten } from '../../muziek/kanten'
import { albums, haalAlbum, tien, useHaal } from '../../spotify/bieb'
import type { Plaat } from '../../spotify/speler'

export default function AlbumScherm() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, fout, opnieuw } = useHaal(id, () => haalAlbum(id))
  // Kwam je van een hoes die al op het scherm stond, dan staat hij hier meteen
  const bewaard = useStore(albums)
  const bak = useStore(tien)
  const album = data?.album ?? bewaard?.find((a) => a.id === id) ?? bak?.platen.find((a) => a.id === id)
  const plaat = useMemo((): Plaat | null => data && { bron: { soort: 'album', id, titel: data.album.titel, onder: data.album.artiest }, kanten: albumKanten(data.nummers) }, [data, id])
  return <Pagina plaat={plaat} nummers={data?.nummers ?? null} hoes={album?.hoes ?? null} uri={`spotify:album:${id}`} album={album} fout={fout} opnieuw={opnieuw} />
}

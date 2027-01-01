import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { Pagina } from '../../components/Pagina'
import { albumKanten } from '../../muziek/kanten'
import { haalAlbum, useHaal } from '../../spotify/bieb'
import type { Plaat } from '../../spotify/speler'

export default function AlbumScherm() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, fout, opnieuw } = useHaal(id, () => haalAlbum(id))
  const plaat = useMemo((): Plaat | null => data && { bron: { soort: 'album', id, titel: data.album.titel, onder: data.album.artiest }, kanten: albumKanten(data.nummers) }, [data, id])
  return <Pagina plaat={plaat} nummers={data?.nummers ?? null} hoes={data?.album.hoes ?? null} uri={`spotify:album:${id}`} album={data?.album} fout={fout} opnieuw={opnieuw} />
}

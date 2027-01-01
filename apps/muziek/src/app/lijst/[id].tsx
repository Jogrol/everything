import { useStore } from '@mini/shared/lib/store'
import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { speelbaarVoor } from '../../components/Bieb'
import { Pagina } from '../../components/Pagina'
import { lijstKanten } from '../../muziek/kanten'
import { FAVORIETEN, favorieten, haalLijst, laadBieb, laadFout, useHaal, useLijstVersie } from '../../spotify/bieb'
import { favorietenPlaat, type Plaat } from '../../spotify/speler'

export default function LijstScherm() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return id === FAVORIETEN ? <Favorieten /> : <Lijst id={id} />
}

function Lijst({ id }: { id: string }) {
  const versie = useLijstVersie(id)
  const { data, fout, opnieuw } = useHaal(`${id}:${versie}`, () => haalLijst(id))
  const plaat = useMemo((): Plaat | null => data && { bron: { soort: 'lijst', id, titel: data.lijst.titel, onder: 'Afspeellijst' }, kanten: lijstKanten(data.nummers) }, [data, id])
  return <Pagina plaat={plaat} nummers={data?.nummers ?? null} hoes={data?.lijst.hoes ?? null} uri={`spotify:playlist:${id}`} fout={fout} opnieuw={opnieuw} />
}

function Favorieten() {
  const fav = useStore(favorieten)
  const fout = useStore(laadFout)
  const plaat = useMemo(() => fav && favorietenPlaat(), [fav])
  return <Pagina plaat={plaat} nummers={fav} hoes={null} uri="spotify:collection:tracks" fout={fout} opnieuw={() => void laadBieb(true)} plaatVanaf={(i) => favorietenPlaat(speelbaarVoor(fav ?? [], i))} />
}

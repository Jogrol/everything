import { toast, toastUndo } from '@mini/shared/lib/toast'
import { useStore } from '@mini/shared/lib/store'
import { Txt } from '@mini/shared/ui/Text'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, Linking, View } from 'react-native'
import { BabyScherm } from '../components/BabyScherm'
import { Kies } from '../components/Kies'
import { ToonCode, TypCode } from '../components/Koppel'
import { Luister } from '../components/Luister'
import { licht } from '../kleuren'
import { startBaby } from '../lijn/baby'
import { bewaarGeheim, bladOpen, geheim, keuzes, rol } from '../lijn/keuzes'
import { startOuder, stopOuder } from '../lijn/ouder'
import { ingesteld } from '../lijn/post'

type Waar = 'kies' | 'code' | 'typ' | 'baby' | 'luister'

export default function Babyfoon() {
  const [waar, setWaar] = useState<Waar>('kies')
  const [bezig, setBezig] = useState(false)
  const samen = useStore(geheim)
  const { kamer } = useStore(keuzes)
  useEffect(() => {
    rol.set(waar === 'baby' || waar === 'code' ? 'baby' : waar === 'luister' ? 'ouder' : 'geen')
    bladOpen.set(false)
  }, [waar])
  const baby = useRef<{ stop: () => void } | null>(null)

  useEffect(() => {
    if (waar !== 'code' && waar !== 'typ') return
    const terug = BackHandler.addEventListener('hardwareBackPress', () => (setWaar('kies'), true))
    return () => terug.remove()
  }, [waar])

  async function naarBaby(sleutel = geheim.get()) {
    if (!sleutel) return setWaar('code')
    setBezig(true)
    const uit = await startBaby(sleutel, keuzes.get().kamer)
    setBezig(false)
    if ('fout' in uit) {
      setWaar('kies')
      if (uit.fout === 'microfoon') toast('Zonder microfoon kan Babyfoon niet luisteren.', { label: 'Geef toegang', run: () => void Linking.openSettings() }, 8000)
      else toast('De microfoon gaat niet aan. Gebruikt een andere app hem?', undefined, 6000)
      return
    }
    baby.current = uit
    setWaar('baby')
  }
  async function naarOuder(sleutel = geheim.get()) {
    if (!sleutel) return setWaar('typ')
    setBezig(true)
    try {
      await startOuder(sleutel)
      setWaar('luister')
    } catch {
      toast('De babyfoon gaat niet aan. Probeer het nog eens.')
    } finally {
      setBezig(false)
    }
  }
  function stopBaby() {
    baby.current?.stop()
    baby.current = null
    setWaar('kies')
    toast('De babyfoon is gestopt', { label: 'Weer aan', run: () => void naarBaby() }, 6000)
  }
  function stopLuisteren() {
    stopOuder()
    setWaar('kies')
    toast('Luisteren is gestopt', { label: 'Weer aan', run: () => void naarOuder() }, 6000)
  }
  function ontkoppel() {
    const oud = geheim.get()
    bewaarGeheim('')
    toastUndo('Ontkoppeld. Doe dit op beide telefoons.', () => bewaarGeheim(oud))
  }

  if (!ingesteld)
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 30, backgroundColor: licht.ground }}>
        <Txt>Deze versie is gemaakt zonder tussenserver. Vul .env.local in en bouw de app opnieuw.</Txt>
      </View>
    )
  if (waar === 'code') return <ToonCode onTerug={() => setWaar('kies')} onKlaar={(g) => (bewaarGeheim(g), void naarBaby(g))} />
  if (waar === 'typ') return <TypCode onTerug={() => setWaar('kies')} onKlaar={(g) => (bewaarGeheim(g), void naarOuder(g))} />
  if (waar === 'baby') return <BabyScherm kamer={kamer} onStop={stopBaby} />
  if (waar === 'luister') return <Luister onStop={stopLuisteren} />
  return <Kies bezig={bezig} gekoppeld={!!samen} onBaby={() => void naarBaby()} onOuder={() => void naarOuder()} onOntkoppel={ontkoppel} />
}

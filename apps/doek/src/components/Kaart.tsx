import { toast, toastUndo } from '@mini/shared/lib/toast'
import { haptic } from '@mini/shared/lib/platform'
import { useStore } from '@mini/shared/lib/store'
import { Pill, Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color } from '@mini/shared/ui/theme'
import { Image, type ImageProps } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { memo, useState } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { sleutel, wisselAgenda } from '../agenda'
import { dagNaam, kaartjes, tijd, type Kaart as K } from '../kaarten'
import { afspraken, geluid, hartjes, vandaag, verberg, zetHart } from '../stand'

/** Breder dan dit laat de app een foto in zijn geheel zien, zodat er niemand buiten beeld valt. */
const BREED = 1.25
const WIT = 'rgba(255,255,255,0.17)'

/** Sommige trailers hebben geen groot beeld bij YouTube; het kleinere is er altijd. */
export function Beeld({ kaart, ...rest }: Omit<ImageProps, 'source'> & { kaart: K }) {
  const [klein, setKlein] = useState(false)
  const uri = kaart.beeld && (klein ? kaart.beeld.replace('maxresdefault', 'hqdefault') : kaart.beeld)
  return <Image source={uri ? { uri } : undefined} contentFit="cover" cachePolicy="disk" recyclingKey={kaart.id} {...rest} onError={() => setKlein(true)} />
}

interface Props {
  kaart: K
  hoog: number
  breed: number
  /** Hier begint het filmbeeld, op elke kaart gelijk. */
  boven: number
  onMeer: (k: K) => void
  onDag: (k: K) => void
}

export const Kaart = memo(function Kaart({ kaart, hoog, breed, boven, onMeer, onDag }: Props) {
  const { bottom } = useSafeAreaInsets()
  const [maat, setMaat] = useState(1)
  const film = kaart.soort === 'trailer'
  const heel = film || maat > BREED
  const nu = vandaag()
  const midden = kaart.soort === 'cabaret' ? kaart.midden?.split(' ') : undefined
  const avonden = kaart.soort === 'cabaret' ? kaart.avonden : []
  return (
    <View style={{ height: hoog, width: breed, overflow: 'hidden', backgroundColor: color.ink }}>
      <Beeld
        kaart={kaart}
        blurRadius={heel ? 24 : 0}
        transition={200}
        contentPosition={midden && !heel ? { left: midden[0] as `${number}%`, top: midden[1] as `${number}%` } : 'center'}
        onLoad={(e) => setMaat(e.source.width / e.source.height)}
        style={[StyleSheet.absoluteFill, heel && { opacity: 0.55, transform: [{ scale: 1.15 }] }]}
        accessible={false}
      />
      <LinearGradient pointerEvents="none" colors={['#000000B0', '#00000000', '#00000000', '#000000A8', '#000000E0']} locations={[0, 0.2, 0.38, 0.68, 1]} style={StyleSheet.absoluteFill} />
      {heel && (
        <View style={{ position: 'absolute', top: boven, left: 0, right: 0 }}>
          <Beeld kaart={kaart} style={{ width: breed, height: breed / (film ? 16 / 9 : maat), backgroundColor: '#000' }} accessible={false} />
          {film && <OnderTrailer link={kaart.link} titel={kaart.titel} />}
        </View>
      )}
      <View style={[styles.tekst, { bottom: aboveBar(bottom) }]}>
        <View style={styles.soort}>
          <View style={styles.stip} />
          <Txt size={15} weight={550} numberOfLines={1} style={{ flexShrink: 1 }}>
            {kaart.soort === 'trailer' ? 'Trailer' : `Cabaret, ${kaart.zaal} in ${kaart.stad}`}
          </Txt>
        </View>
        <Pressable accessibilityRole="button" accessibilityHint="Toont meer" onPress={() => onMeer(kaart)}>
          <Title size={kaart.titel.length > 24 ? 33 : 40} numberOfLines={4}>
            {kaart.titel}
          </Title>
          <Txt numberOfLines={3} style={{ marginTop: 9 }}>
            {kaart.regel}
          </Txt>
        </Pressable>
        {avonden.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Alle data" onPress={() => onMeer(kaart)} style={styles.uren}>
            {avonden.slice(0, 2).map((a) => (
              <Vakje key={a.start} tekst={`${dagNaam(a.start, nu)} ${tijd(a.start)}`} />
            ))}
            {avonden.length > 2 && <Vakje tekst={`+${avonden.length - 2}`} />}
          </Pressable>
        )}
        <Knoppen kaart={kaart} onDag={onDag} />
      </View>
    </View>
  )
})

const Vakje = ({ tekst }: { tekst: string }) => (
  <View style={styles.vakje}>
    <Txt size={15} weight={550} numberOfLines={1}>
      {tekst}
    </Txt>
  </View>
)

function OnderTrailer({ link, titel }: { link: string; titel: string }) {
  const aan = useStore(geluid)
  return (
    <View style={styles.onder}>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: aan }} accessibilityLabel="Geluid" onPress={() => geluid.set(!aan)} style={styles.klein}>
        <Icon name={aan ? 'luid' : 'demp'} size={21} />
        <Txt size={15} weight={550}>
          {aan ? 'Geluid aan' : 'Geluid uit'}
        </Txt>
      </Pressable>
      <Pressable accessibilityRole="link" accessibilityLabel={`${titel} op YouTube`} onPress={() => void Linking.openURL(link)} style={styles.klein}>
        <Txt size={15} weight={550}>
          Op YouTube
        </Txt>
        <Icon name="door" size={18} />
      </Pressable>
    </View>
  )
}

function Knoppen({ kaart, onDag }: { kaart: K; onDag: (k: K) => void }) {
  const hart = useStore(hartjes).some((k) => k.id === kaart.id)
  const inAgenda = useStore(afspraken)
  const bewaar = () => {
    haptic()
    zetHart(kaart, !hart)
    toast(hart ? 'Niet meer bewaard' : 'Bewaard')
  }
  const niet = <Round label="Niet voor mij" icon="kruis" box={56} fill={WIT} onPress={() => toastUndo('Zie je niet meer terug', verberg(kaart))} />
  if (kaart.soort === 'trailer')
    return (
      <View style={styles.knoppen}>
        <Pill label={hart ? 'Bewaard' : 'Bewaar'} icon={hart ? 'vink' : 'hart'} onPress={bewaar} fill={hart ? color.doek : undefined} ink={color.ink} />
        {niet}
      </View>
    )
  const erin = kaart.avonden.some((a) => inAgenda[sleutel(kaart, a)])
  return (
    <View style={styles.knoppen}>
      <Pill label={kaartjes(kaart.avonden)} icon="kaartje" onPress={() => void Linking.openURL(kaart.link)} style={{ paddingHorizontal: 10 }} />
      <Round
        label={erin ? 'Staat in je agenda' : 'Zet in je agenda'}
        icon="agenda"
        box={56}
        fill={erin ? color.doek : WIT}
        ink={erin ? color.ink : undefined}
        onPress={() => (kaart.avonden.length === 1 ? void wisselAgenda(kaart, kaart.avonden[0]!) : onDag(kaart))}
      />
      <Round label={hart ? 'Niet meer bewaren' : 'Bewaar'} icon="hart" box={56} fill={hart ? color.doek : WIT} ink={hart ? color.ink : undefined} onPress={bewaar} />
      {niet}
    </View>
  )
}

const styles = StyleSheet.create({
  tekst: { position: 'absolute', left: 20, right: 20 },
  soort: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  stip: { width: 9, height: 9, borderRadius: 5, backgroundColor: color.doek },
  uren: { flexDirection: 'row', gap: 8, marginTop: 14 },
  vakje: { minHeight: 36, paddingHorizontal: 13, borderRadius: 18, justifyContent: 'center', backgroundColor: WIT },
  knoppen: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  onder: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  klein: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7 },
})

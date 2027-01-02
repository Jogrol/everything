import { Pill } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { Icon } from '@mini/shared/ui/Icon'
import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { Image } from 'expo-image'
import type { Ref } from 'react'
import { Linking, StyleSheet, View, type ViewInstance } from 'react-native'
import { SvgXml } from 'react-native-svg'

const SVG = 'data:image/svg+xml;base64,'

/** De hoes zoals Spotify hem wil zien: heel, stil, zonder iets eroverheen. */
export function Hoes({ url, maat, schaduw }: { url: string | null; maat: number; schaduw?: boolean }) {
  const k = useTone()
  const vorm = { width: maat, height: maat, borderRadius: 4, boxShadow: schaduw ? `0 0 0 0.5px ${k.edge}, 0 14px 28px -14px #0000007A` : undefined }
  if (!url) {
    return (
      <View style={[vorm, styles.midden, { backgroundColor: k.pale }]}>
        <Icon name="album" size={maat * 0.42} color={k.soft} />
      </View>
    )
  }
  // De getekende hoezen van de proefversie
  if (url.startsWith(SVG)) {
    return (
      <View style={[vorm, { overflow: 'hidden' }]}>
        <SvgXml xml={atob(url.slice(SVG.length))} width={maat} height={maat} />
      </View>
    )
  }
  return (
    <View style={vorm}>
      <Image source={url} style={{ width: maat, height: maat, borderRadius: 4 }} contentFit="contain" recyclingKey={url} />
    </View>
  )
}

export function Namen({ boven, onder, kleur, groot = 17, naam }: { /** Ref om de naam, als die meereist. */ naam?: Ref<ViewInstance>; boven: string; onder?: string; kleur?: string; groot?: number }) {
  const k = useTone()
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View ref={naam} collapsable={!naam}>
        <Txt size={groot} weight={550} numberOfLines={1} color={kleur ?? k.ink}>
          {boven}
        </Txt>
      </View>
      {!!onder && (
        <Txt size={15} numberOfLines={1} color={k.soft}>
          {onder}
        </Txt>
      )}
    </View>
  )
}

/** Nog niets, of iets ging mis. */
export function Melding({ kop, tekst, knop, doe }: { kop: string; tekst?: string; knop?: string; doe?: () => void }) {
  return (
    <EmptyCard title={kop} text={tekst}>
      {knop && doe && <Pill wide label={knop} onPress={doe} />}
    </EmptyCard>
  )
}

/** Lege regels zolang het eerste antwoord er nog niet is. */
export function Wachten({ maat = 62, aantal = 6 }: { maat?: number; aantal?: number }) {
  const k = useTone()
  return (
    <View accessibilityLabel="Laden" accessible style={{ gap: 16, paddingTop: 8 }}>
      {Array.from({ length: aantal }, (_, i) => (
        <View key={i} style={styles.regel}>
          <View style={{ width: maat, height: maat, borderRadius: 4, backgroundColor: k.pale }} />
          <View style={{ width: `${34 + ((i * 17) % 30)}%`, height: 14, borderRadius: 7, backgroundColor: k.pale }} />
        </View>
      ))}
    </View>
  )
}

export const naarSpotify = (uri: string) => void Linking.openURL(`https://open.spotify.com/${uri.replace('spotify:', '').replaceAll(':', '/')}`)

export const styles = StyleSheet.create({
  midden: { alignItems: 'center', justifyContent: 'center' },
  regel: { flexDirection: 'row', alignItems: 'center', gap: 14 },
})

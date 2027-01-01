import { Txt } from '@mini/shared/ui/Text'
import { Image } from 'expo-image'
import { type ReactNode } from 'react'
import { Linking, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { usePalet } from './kleur'
import { Teken, type TekenNaam } from './Teken'

const SVG = 'data:image/svg+xml;base64,'

/** De hoes zoals Spotify hem wil zien: heel, stil, zonder iets eroverheen. */
export function Hoes({ url, maat, schaduw }: { url: string | null; maat: number; schaduw?: boolean }) {
  const k = usePalet()
  const vorm = { width: maat, height: maat, borderRadius: 4, boxShadow: schaduw ? `0 0 0 0.5px ${k.rand}, 0 14px 28px -14px #0000007A` : undefined }
  if (!url) {
    return (
      <View style={[vorm, styles.midden, { backgroundColor: k.pale }]}>
        <Teken naam="album" maat={maat * 0.42} kleur={k.sub} />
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

export function Rond({ naam, label, doe, maat = 48, teken = 24, vlak, kleur, dikte, uit }: { naam: TekenNaam; label: string; doe: () => void; maat?: number; teken?: number; vlak?: string; kleur?: string; dikte?: number; uit?: boolean }) {
  const k = usePalet()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={uit}
      onPress={doe}
      style={({ pressed }) => [styles.midden, { width: maat, height: maat, borderRadius: maat / 2, backgroundColor: vlak ?? k.pale }, pressed && styles.druk, uit && { opacity: 0.35 }]}
    >
      <Teken naam={naam} maat={teken} dikte={dikte} kleur={kleur ?? k.ink} />
    </Pressable>
  )
}

export function GroteKnop({ naam, tekst, doe, uit, stijl }: { naam?: TekenNaam; tekst: string; doe: () => void; uit?: boolean; stijl?: StyleProp<ViewStyle> }) {
  const k = usePalet()
  return (
    <Pressable accessibilityRole="button" disabled={uit} onPress={doe} style={({ pressed }) => [styles.groot, { backgroundColor: k.hoofd }, stijl, pressed && styles.druk, uit && { opacity: 0.35 }]}>
      {naam && <Teken naam={naam} maat={24} kleur={k.hoofdT} />}
      <Txt weight={550} color={k.hoofdT}>
        {tekst}
      </Txt>
    </Pressable>
  )
}

/** Regel met een tekening ervoor, in een paneel. */
export function MenuRegel({ naam, tekst, doe }: { naam: TekenNaam; tekst: string; doe: () => void }) {
  const k = usePalet()
  return (
    <Pressable accessibilityRole="button" onPress={doe} style={({ pressed }) => [styles.regel, { minHeight: 56 }, pressed && { opacity: 0.6 }]}>
      <Teken naam={naam} maat={25} kleur={k.ink} />
      <Txt size={18} weight={500} color={k.ink} style={{ flex: 1 }}>
        {tekst}
      </Txt>
    </Pressable>
  )
}

export function Namen({ boven, onder, kleur, groot = 17 }: { boven: string; onder?: string; kleur?: string; groot?: number }) {
  const k = usePalet()
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Txt size={groot} weight={550} numberOfLines={1} color={kleur ?? k.ink}>
        {boven}
      </Txt>
      {!!onder && (
        <Txt size={15} numberOfLines={1} color={k.sub}>
          {onder}
        </Txt>
      )}
    </View>
  )
}

export function Melding({ tekst, knop, doe }: { tekst: string; knop?: string; doe?: () => void }) {
  const k = usePalet()
  return (
    <View style={{ paddingVertical: 28, gap: 20 }}>
      <Txt size={18} color={k.ink}>
        {tekst}
      </Txt>
      {knop && doe && <GroteKnop tekst={knop} doe={doe} />}
    </View>
  )
}

/** Lege regels zolang het eerste antwoord er nog niet is. */
export function Wachten({ maat = 62, aantal = 6 }: { maat?: number; aantal?: number }) {
  const k = usePalet()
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
  druk: { transform: [{ scale: 0.95 }], opacity: 0.8 },
  groot: { height: 56, paddingHorizontal: 20, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  regel: { flexDirection: 'row', alignItems: 'center', gap: 14 },
})

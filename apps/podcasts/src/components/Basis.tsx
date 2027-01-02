import { haptic } from '@mini/shared/lib/platform'
import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Option, Round } from '@mini/shared/ui/Buttons'
import { Glyph } from '@mini/shared/ui/Glyph'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, shadow } from '@mini/shared/ui/theme'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { memo, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { isOnline } from '../bereik'
import { duurVan, podcastVan, vind } from '../kast'
import { dag, minuten, type Aflevering, type Hoofdstuk, type Podcast } from '../model'
import { via } from '../net'
import { luister, nu, opgehaald } from '../opslag'
import { speel, stand, wissel } from '../speler'
import { useTinten } from '../tinten'
import { toon } from './bladStand'

/** De hoes van de podcast zelf. Lukt het plaatje niet, dan staat de eerste letter er. */
export function Hoes({ url, naam, maat, rond, style }: { url?: string; naam: string; maat?: number; rond: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View aria-hidden style={[{ width: maat ?? '100%', aspectRatio: 1, borderRadius: rond, overflow: 'hidden', backgroundColor: color.podcasts, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Title size={(maat ?? 160) * 0.42} accessible={false} accessibilityRole="none">
        {naam.trim()[0]?.toUpperCase() ?? ''}
      </Title>
      {!!url && <Image source={{ uri: via(url) }} recyclingKey={url} contentFit="cover" transition={180} cachePolicy="disk" accessible={false} style={StyleSheet.absoluteFill} />}
    </View>
  )
}

export const Terug = ({ donker, icon = 'terug', terug }: { donker?: boolean; /** Bij een scherm dat openklapt: zijn `close`. */ terug?: () => void; icon?: 'terug' | 'neer' }) => (
  <Rond label="Terug" icon={icon} donker={donker} onPress={terug ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
)
export function Rond({ donker, ...rest }: { label: string; icon: Parameters<typeof Round>[0]['icon']; donker?: boolean; onPress: () => void }) {
  return <Round {...rest} box={50} size={22} fill={donker ? GLAS : color.white} ink={donker ? color.white : color.ink} style={!donker && { boxShadow: shadow.card }} />
}
/** Doorschijnend wit op de kleur van de hoes. */
export const GLAS = '#FFFFFF24'
export const MAT = '#FFFFFFD9'

/** "nog 21 min", "gehoord" of hoe lang hij is. */
function hoeLang(a: Aflevering, l: { p: number; klaar?: boolean } | undefined) {
  const d = duurVan(a)
  if (l?.klaar) return 'gehoord'
  if (!d) return l?.p ? 'bezig' : ''
  return l && l.p > 10 ? `nog ${minuten(d - l.p)}` : minuten(d)
}
export function useLang(a: Aflevering) {
  return hoeLang(a, useStore(luister)[a.id])
}
function useBezig(id: string) {
  const dit = useStore(nu) === id
  return useStore(stand).speelt && dit
}
const tik = (a: Aflevering, online: boolean) => {
  if (a.id === nu.get()) return void wissel()
  if (!online && !opgehaald.get()[a.id]) return toast('Deze is nog niet opgehaald.')
  haptic()
  void speel(a.id)
}

function Knop({ a, online }: { a: Aflevering; online: boolean }) {
  const speelt = useBezig(a.id)
  return (
    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center', opacity: online ? 1 : 0.5 }}>
      <Glyph name={speelt ? 'pauze' : 'speel'} size={20} />
    </View>
  )
}

/** Een aflevering bij Nieuw: de hoes groot, op de kleur van de podcast. */
export const Kaart = memo(function Kaart({ a }: { a: Aflevering }) {
  const p = podcastVan(a.pod) ?? vind(a.id)?.p
  const { licht } = useTinten(p)
  const lang = useLang(a)
  const online = useStore(isOnline)
  const kan = !!useStore(opgehaald)[a.id] || online
  const speelt = useBezig(a.id)
  return (
    <View style={[styles.kaart, { backgroundColor: licht }, !kan && { opacity: 0.6 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${a.titel}, ${p?.naam}, ${dag(a.om)}`} onPress={() => toon('aflevering', { id: a.id })} style={({ pressed }) => [styles.links, pressed && { opacity: 0.7 }]}>
        <Hoes url={a.hoes ?? p?.hoes} naam={p?.naam ?? ''} maat={92} rond={18} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Title size={20} numberOfLines={3} accessibilityRole="none" style={{ lineHeight: 23, letterSpacing: -0.7 }}>
            {a.titel}
          </Title>
          <Txt size={15} color={color.soft} numberOfLines={1} style={{ marginTop: 5 }}>
            {p?.naam}, {dag(a.om)}
          </Txt>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${speelt ? 'Pauzeer' : 'Speel'} ${a.titel}`} onPress={() => tik(a, online)} style={({ pressed }) => [styles.rechts, pressed && { opacity: 0.6 }]}>
        <Knop a={a} online={kan} />
        <Txt size={14} numberOfLines={1}>
          {lang}
        </Txt>
      </Pressable>
    </View>
  )
})

/** Dezelfde aflevering als regel in een lijst, bij de podcast zelf. */
export const Regel = memo(function Regel({ a }: { a: Aflevering }) {
  const lang = useLang(a)
  const gehoord = lang === 'gehoord'
  const online = useStore(isOnline)
  const hier = !!useStore(opgehaald)[a.id]
  const speelt = useBezig(a.id)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Option
        label={a.titel}
        sub={[dag(a.om), lang, hier && 'op je telefoon'].filter(Boolean).join(', ')}
        ink={gehoord ? color.faint : undefined}
        lines={2}
        height={74}
        onPress={() => toon('aflevering', { id: a.id })}
        style={{ flex: 1, paddingRight: 4 }}
      />
      <Round label={`${speelt ? 'Pauzeer' : 'Speel'} ${a.titel}`} icon={speelt ? 'pauze' : 'speel'} size={20} box={48} fill={color.podcastsPale} style={{ marginRight: 12 }} onPress={() => tik(a, online)} />
    </View>
  )
})

/** Voortgang, met een onderbreking bij elk hoofdstuk. */
export function Balk({ plek, duur, hoofdstukken, hoog = 6, kleur = color.white, baan = '#FFFFFF47' }: { plek: number; duur: number; hoofdstukken: Hoofdstuk[]; hoog?: number; kleur?: string; baan?: string }) {
  // Heel veel hoofdstukken worden streepjes van niets: dan liever één lijn
  const delen = duur > 0 && hoofdstukken.length <= 24 ? hoofdstukken.filter((h) => h.s < duur) : []
  const grenzen = delen.length ? delen.map((h, i) => [i ? h.s : 0, delen[i + 1]?.s ?? duur] as const) : [[0, Math.max(1, duur)] as const]
  return (
    <View style={{ flexDirection: 'row', gap: 3, height: hoog }}>
      {grenzen.map(([van, tot], i) => (
        <View key={i} style={{ flexGrow: Math.max(1, tot - van), flexBasis: 0, borderRadius: hoog / 2, backgroundColor: baan, overflow: 'hidden' }}>
          <View style={{ height: hoog, borderRadius: hoog / 2, backgroundColor: kleur, width: `${Math.max(0, Math.min(1, (plek - van) / Math.max(1, tot - van))) * 100}%` }} />
        </View>
      ))}
    </View>
  )
}

/** Hoes met naam ernaast, boven een paneel. */
export function Kop({ a, p, sub }: { a: Aflevering; p: Podcast; sub?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Hoes url={a.hoes ?? p.hoes} naam={p.naam} maat={84} rond={15} />
      <View style={{ flex: 1 }}>
        <Title size={25} numberOfLines={4} style={{ lineHeight: 28, letterSpacing: -1 }}>
          {a.titel}
        </Title>
        {!!sub && (
          <Txt size={15} color={color.soft} style={{ marginTop: 7 }}>
            {sub}
          </Txt>
        )}
      </View>
    </View>
  )
}
export const Uitleg = ({ children }: { children: ReactNode }) => (
  <Txt size={16} color={color.soft} style={{ marginHorizontal: 4, lineHeight: 23 }}>
    {children}
  </Txt>
)

const styles = StyleSheet.create({
  kaart: { flexDirection: 'row', borderRadius: 28 },
  links: { flex: 1, minWidth: 0, minHeight: 116, paddingVertical: 12, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', gap: 15 },
  rechts: { minWidth: 84, alignItems: 'center', justifyContent: 'center', gap: 6 },
})

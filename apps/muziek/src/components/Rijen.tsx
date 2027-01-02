import { Round } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { useOrigin } from '@mini/shared/ui/Opening'
import { Txt } from '@mini/shared/ui/Text'
import { useTone } from '@mini/shared/ui/tone'
import { useRouter } from 'expo-router'
import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { aantalNummers, klok } from '../muziek/kanten'
import { aangetikt } from '../spotify/bieb'
import type { Album, Lijst, Nummer } from '../spotify/vormen'
import { Hoes, Namen, styles } from './Basis'
import { toonMenu } from './bladStand'

/**
 * Een nummer. Met `cijfer` staat er geen hoes maar de plaats op het album.
 * Geef `speel` uit `useStable`, dan tekent alleen het nummer dat verandert zich opnieuw.
 */
export const NummerRij = memo(function NummerRij({ n, cijfer, aan, accent, speel, plek = 0, lijstId }: { n: Nummer; cijfer?: number; aan?: boolean; accent?: string; speel: (n: Nummer, plek: number) => void; plek?: number; lijstId?: string }) {
  const k = useTone()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', opacity: n.speelbaar ? 1 : 0.4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Speel ${n.titel} van ${n.artiest}`}
        accessibilityState={{ selected: !!aan }}
        disabled={!n.speelbaar}
        onPress={() => speel(n, plek)}
        style={({ pressed }) => [styles.regel, { flex: 1, minWidth: 0, minHeight: cijfer ? 54 : 64 }, pressed && { opacity: 0.6 }]}
      >
        {cijfer ? (
          <Txt size={16} color={k.soft} style={{ width: 22, fontVariant: ['tabular-nums'] }}>
            {cijfer}
          </Txt>
        ) : (
          <Hoes url={n.hoesKlein} maat={48} />
        )}
        <Namen boven={n.titel} onder={cijfer ? undefined : n.artiest} kleur={aan ? accent : undefined} />
        <Txt size={15} color={k.soft} style={{ fontVariant: ['tabular-nums'] }}>
          {klok(n.duur)}
        </Txt>
      </Pressable>
      <View style={{ marginRight: -12 }}>
        <Round icon="meer" label={`Meer bij ${n.titel}`} box={48} size={22} stroke={2.6} ink={k.soft} onPress={() => toonMenu(n, lijstId)} />
      </View>
    </View>
  )
})

export function LijstRij({ l }: { l: Pick<Lijst, 'id' | 'titel' | 'hoesKlein' | 'aantal'> & { hart?: boolean } }) {
  const router = useRouter()
  const { ref, part, from } = useOrigin(0)
  return (
    <Pressable ref={ref} accessibilityRole="button" onPress={() => from(() => router.push(`/lijst/${l.id}`))} style={({ pressed }) => [styles.regel, { minHeight: 78 }, pressed && { opacity: 0.6 }]}>
      <View ref={part('hoes')} collapsable={false}>
        {l.hart ? <HartVlak maat={62} /> : <Hoes url={l.hoesKlein} maat={62} />}
      </View>
      <Namen naam={part('titel', { size: 17 })} boven={l.titel} onder={aantalNummers(l.aantal)} />
    </Pressable>
  )
}

/** Favorieten hebben bij Spotify geen hoes, dus tekenen we er zelf een. */
export function HartVlak({ maat }: { maat: number }) {
  return (
    <View style={[styles.midden, { width: maat, height: maat, borderRadius: 4, backgroundColor: '#17191B', boxShadow: '0 0 0 0.5px #FFFFFF24' }]}>
      <Icon name="hart" size={maat * 0.5} color="#F6F7F6" />
    </View>
  )
}

/** `onder` is een rustige derde regel, `nieuw` zet daar "Nieuw" voor. */
export function AlbumTegel({ a, breed, sub, onder, nieuw }: { a: Album; breed: number; sub: string; onder?: string; nieuw?: boolean }) {
  const router = useRouter()
  const k = useTone()
  const { ref, part, from } = useOrigin(4)
  const open = () => {
    aangetikt.set(a)
    router.push(`/album/${a.id}`)
  }
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={[a.titel, sub, nieuw && 'nieuw', onder].filter(Boolean).join(', ')} onPress={() => from(open)} style={({ pressed }) => [{ width: breed }, pressed && { opacity: 0.7 }]}>
      <View ref={part('hoes')} collapsable={false}>
        <Hoes url={a.hoes} maat={breed} schaduw />
      </View>
      <View ref={part('titel', { size: 16 })} collapsable={false} style={{ marginTop: 10 }}>
        <Txt size={16} weight={550} numberOfLines={1}>
          {a.titel}
        </Txt>
      </View>
      <Txt size={15} numberOfLines={1} color={k.soft}>
        {sub}
      </Txt>
      {!!onder && (
        <Txt size={14} numberOfLines={2} color={k.soft} style={{ marginTop: 3 }}>
          {nieuw && (
            <Txt size={14} weight={550}>
              Nieuw.{' '}
            </Txt>
          )}
          {onder}
        </Txt>
      )}
    </Pressable>
  )
}

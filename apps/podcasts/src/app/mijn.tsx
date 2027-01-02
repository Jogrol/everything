import { useStore } from '@mini/shared/lib/store'
import { Pill } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { useClaudeControl } from '@mini/shared/ui/ClaudeControl'
import { Icon } from '@mini/shared/ui/Icon'
import { useOrigin } from '@mini/shared/ui/Opening'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Hoes, Rond } from '../components/Basis'
import { toon } from '../components/bladStand'
import { Lijstscherm } from '../components/Lijstscherm'
import { useNieuw } from '../kast'
import type { Podcast } from '../model'
import { volg, zinnen } from '../opslag'

export default function Mijn() {
  const lijst = Object.values(useStore(volg))
  const nieuw = useNieuw()
  const aantal = useStore(zinnen).length
  const { claudeButton, claudeSheet } = useClaudeControl('Vraag Claude om een podcast te zoeken, iets op te zetten of samen te vatten wat je al hoorde. De app doet het terwijl je kijkt.')
  const telt = (id: string) => nieuw.filter((a) => a.pod === id).length
  return (
    <Lijstscherm titel="Mijn podcasts" rechts={<Rond label="Haal op uit Spotify" icon="haal" onPress={() => router.push('/koppel')} />} sheets={claudeSheet}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/zinnen')}
        style={({ pressed }) => [{ minHeight: 84, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 28, backgroundColor: color.podcasts, flexDirection: 'row', alignItems: 'center', gap: 14 }, pressed && { opacity: 0.85 }]}
      >
        <View style={{ flex: 1 }}>
          <Title size={21} accessibilityRole="none" style={{ lineHeight: 25, letterSpacing: -0.7 }}>
            Bewaarde zinnen
          </Title>
          <Txt size={15}>{aantal ? `${aantal} om terug te lezen` : 'Nog leeg'}</Txt>
        </View>
        <Icon name="lint" size={26} />
      </Pressable>
      {lijst.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 20, justifyContent: 'space-between' }}>
          {lijst.map((p) => (
            <Tegel key={p.id} p={p} nieuw={telt(p.id)} />
          ))}
        </View>
      ) : (
        <EmptyCard title="Nog geen podcasts" text="Zoek er een, of neem over wat je in Spotify volgt.">
          <Pill wide icon="zoek" label="Zoek een podcast" onPress={() => toon('zoek', { vraag: '' })} />
        </EmptyCard>
      )}
      {claudeButton}
    </Lijstscherm>
  )
}

function Tegel({ p, nieuw }: { p: Podcast; nieuw: number }) {
  const { ref, part, from } = useOrigin(24)
  return (
    <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={`${p.naam}, ${nieuw ? `${nieuw} nieuw` : 'bij'}`} onPress={() => from(() => router.push(`/podcast/${p.id}`))} style={({ pressed }) => [{ width: '48%' }, pressed && { opacity: 0.75 }]}>
      <View ref={part('hoes', { radius: 24 })} collapsable={false}>
        <Hoes url={p.hoes} naam={p.naam} rond={24} />
      </View>
      <View ref={part('titel', { size: 17 })} collapsable={false} style={{ marginTop: 10, marginHorizontal: 2 }}>
        <Txt weight={550} numberOfLines={1}>
          {p.naam}
        </Txt>
      </View>
      <Txt size={15} color={color.soft} style={{ marginHorizontal: 2 }}>
        {nieuw ? `${nieuw} nieuw` : 'Bij'}
      </Txt>
    </Pressable>
  )
}

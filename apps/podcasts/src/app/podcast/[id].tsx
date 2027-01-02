import { useStore } from '@mini/shared/lib/store'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { Group, Pill, Quiet, Switch } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { Arrive, Shared, useOpening } from '@mini/shared/ui/Opening'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, shadow } from '@mini/shared/ui/theme'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { Hoes, Regel, Uitleg } from '../../components/Basis'
import { Lijstscherm } from '../../components/Lijstscherm'
import { afleveringen, bekeken, bekijk, lijstVan, podcastVan, volgNiet, volgPodcast, zetAuto } from '../../kast'
import { los, volg } from '../../opslag'
import { houdVoorraad } from '../../ophalen'

export default function EenPodcast() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const gevolgd = useStore(volg)[id]
  const hier = useStore(bekeken)[id]
  useStore(afleveringen)
  // Een losse aflevering kan van een podcast zijn die je niet volgt
  const p = podcastVan(id) ?? Object.values(los.get()).find((l) => l.p.id === id)?.p
  const lijst = lijstVan(id)
  const { opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')))
  const [n, zetN] = useState(30)
  const [stand, zetStand] = useState<'rust' | 'bezig' | 'mis'>('rust')
  const feed = p?.feed
  const haal = async () => {
    if (!feed) return
    zetStand('bezig')
    try {
      await bekijk(feed, id)
      zetStand('rust')
    } catch {
      zetStand('mis')
    }
  }
  useEffect(() => {
    if (!lijst.length) void haal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  if (!p)
    return (
      <Lijstscherm opening={opening} titel="Niet gevonden">
        <Uitleg>Deze podcast staat niet meer in de app. Zoek hem opnieuw op.</Uitleg>
      </Lijstscherm>
    )
  const meer = n < lijst.length || (!hier && lijst.length >= 120)
  return (
    <Lijstscherm
      opening={opening}
      rechts={
        <Pill
          label={gevolgd ? 'Je volgt dit' : 'Volg'}
          pale={!!gevolgd}
          fill={gevolgd ? color.white : undefined}
          onPress={() => {
            if (gevolgd) toastUndo(`Je volgt ${p.naam} niet meer`, volgNiet(id))
            else
              volgPodcast({ id }).then(
                () => toast(`Je volgt ${p.naam}`),
                () => toast('Deze podcast is nu niet te bereiken.'),
              )
          }}
          style={[{ flexGrow: 0, flexBasis: 'auto', height: 50, paddingHorizontal: 20 }, !!gevolgd && { boxShadow: shadow.card }]}
        />
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 18 }}>
        <Shared name="hoes">
          <Hoes url={p.hoes} naam={p.naam} maat={132} rond={20} />
        </Shared>
        <View style={{ flex: 1 }}>
          <Shared name="titel" size={p.naam.length > 34 ? 25 : 31}>
            <Title size={p.naam.length > 34 ? 25 : 31} numberOfLines={4}>
              {p.naam}
            </Title>
          </Shared>
          <Arrive n={5}>
            <Txt size={16} color={color.soft} numberOfLines={2} style={{ marginTop: 7 }}>
              {p.maker}
            </Txt>
          </Arrive>
        </View>
      </View>
      <Arrive n={1} style={{ gap: 20 }}>
        {!!p.over && (
          <Txt color={color.soft} numberOfLines={6} style={{ marginHorizontal: 4, lineHeight: 24 }}>
            {p.over}
          </Txt>
        )}
        {gevolgd && (
          <Group>
            <Switch
              label="Nieuwe alvast ophalen"
              sub="Via wifi, weg zodra je hem hebt gehoord"
              on={gevolgd.auto}
              onPress={() => {
                zetAuto(id, !gevolgd.auto)
                if (!gevolgd.auto) void houdVoorraad()
              }}
            />
          </Group>
        )}
        <View>
          <SectionHead title="Afleveringen" />
          {!!lijst.length && (
            <Group>
              {lijst.slice(0, n).map((a) => (
                <Regel key={a.id} a={a} />
              ))}
            </Group>
          )}
          {stand === 'bezig' && <ActivityIndicator color={color.ink} style={{ margin: 24 }} />}
          {stand === 'mis' && <Uitleg>Deze podcast is nu niet te bereiken. Probeer het straks opnieuw.</Uitleg>}
          {meer && stand === 'rust' && (
            <Quiet
              label="Toon oudere"
              ink={color.podcastsInkt}
              style={{ alignSelf: 'center', marginTop: 8, paddingHorizontal: 20 }}
              onPress={() => {
                if (!hier && n + 30 > lijst.length) void haal()
                zetN(n + 30)
              }}
            />
          )}
        </View>
      </Arrive>
    </Lijstscherm>
  )
}

import { useStable } from '@mini/shared/lib/stable'
import { useStore } from '@mini/shared/lib/store'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { haptic } from '@mini/shared/lib/platform'
import { useViewing } from '@mini/shared/lib/viewing'
import { samePage } from '@mini/shared/recipes/page'
import { useRecipes } from '@mini/shared/recipes/store'
import { isoDate } from '@mini/shared/todos/dates'
import { BarRound } from '@mini/shared/ui/Bar'
import { Chip, Group, Option, Pill, Quiet, Switch } from '@mini/shared/ui/Buttons'
import { EmptyCard, SectionHead } from '@mini/shared/ui/Cards'
import { Screen } from '@mini/shared/ui/Screen'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FindCard, siteName } from '../components/FindCard'
import { ListButton } from '../components/ListButton'
import { Tabs } from '../components/Tabs'
import { ELSEWHERE, SITES, type SiteId } from '../discover/sites'
import { busy, drop, failed, finds, keepShared, keptNow, off, refill, toggleSite, unkeep, visible, type Find } from '../discover/store'
import { keepWithUndo, openSite, visit } from '../discover/visit'

type Row = { key: string } & ({ head: string; count?: number } | { big: Find } | { pair: Find[] })

const pairs = (list: Find[]): Row[] => Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2)).map((pair) => ({ key: pair[0]!.id, pair }))

/** Nieuwe recepten van andere sites. Een tik opent de site, de plus zet hem bij je eigen recepten. */
export default function DiscoverScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useFrame()
  const { all: own, loading } = useRecipes()
  const all = useStore(finds)
  const hidden = useStore(off)
  const kept = useStore(keptNow)
  const working = useStore(busy)
  const unreachable = useStore(failed)
  const { deel, titel, site: asked } = useLocalSearchParams<{ deel?: string; titel?: string; site?: string }>()
  const [site, setSite] = useState<SiteId | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [more, setMore] = useState<Find | null>(null)
  const [open, setOpen] = useState(false)
  const today = isoDate(new Date())
  useViewing('ontdek')

  const shown = useMemo(() => visible(all, own, hidden, kept, site), [all, own, hidden, kept, site])
  const have = useMemo(() => new Set(own.map((r) => samePage(r.source_url))), [own])
  const isMine = (f: Find) => have.has(samePage(f.source_url))
  const rows = useMemo((): Row[] => {
    const fresh = shown.filter((f) => f.day === today)
    const older = shown.filter((f) => f.day !== today)
    return [
      ...(fresh.length ? [{ key: 'nieuw', head: 'Nieuw vandaag' }, { key: fresh[0]!.id, big: fresh[0]! }, ...pairs(fresh.slice(1))] : []),
      ...(older.length ? [{ key: 'eerder', head: 'Eerder deze maand', count: older.length }, ...pairs(older)] : []),
    ]
  }, [shown, today])
  const count = shown.filter((f) => f.day === today).length

  // Claude koos een site
  useEffect(() => {
    if (asked === undefined) return
    setSite(SITES.find((s) => s.id === asked)?.id ?? null)
    router.setParams({ site: undefined })
  }, [asked, router])

  // Binnengekomen via Deel in een browser. Eerst moeten je eigen recepten er zijn, anders bewaart hij iets dubbel.
  useEffect(() => {
    if (!deel || loading) return
    router.setParams({ deel: undefined, titel: undefined })
    toast('Recept bewaren…')
    void keepShared(deel, titel).then((got) => {
      if (!got) return toast('Daar zat geen link in. Deel het recept vanuit je browser.')
      if (got.again) return
      if (got.had) toast('Dit staat al bij je recepten')
      else toastUndo(got.whole ? 'Staat bij je recepten' : 'Bewaard met de link naar de site', got.undo)
      router.push(`/r/${got.id}`)
    })
  }, [deel, titel, loading, router])

  const onOpen = useStable((f: Find) => void visit(f))
  const onKeep = useStable((f: Find) => {
    haptic()
    if (isMine(f)) {
      const undo = unkeep(f)
      toastUndo('Weer uit je recepten gehaald', undo)
      keptNow.set(keptNow.get().filter((x) => x !== f.id))
    } else keepWithUndo(f)
  })
  const onMore = useStable((f: Find) => {
    setMore(f)
    setOpen(true)
  })
  const surprise = () => {
    const from = shown.filter((f) => !isMine(f))
    const one = from[Math.floor(Math.random() * from.length)]
    if (one) void visit(one)
  }
  const card = (find: Find, wide: number, big?: boolean) => <FindCard key={find.id} find={find} width={wide} big={big} kept={isMine(find)} onOpen={onOpen} onKeep={onKeep} onMore={onMore} />
  const half = (width - 2 * EDGE - 10) / 2
  const sites = SITES.filter((s) => !hidden.includes(s.id))

  return (
    <Screen
      ground={color.receptenGrond}
      fade={color.receptenGrond}
      bar={
        <>
          <BarRound place="links" label="Alle recepten" icon="raster" onPress={() => router.push('/alle')} />
          <Pill label="Verras me" icon="dobbel" disabled={!shown.length} onPress={surprise} />
          <ListButton />
        </>
      }
      sheets={
        <>
          <Sheet open={open} onClose={() => setOpen(false)} title={more?.title ?? ''}>
            {more && (
              <Group>
                <Option
                  label={`Bekijk bij ${siteName(more)}`}
                  icon="link"
                  onPress={() => {
                    setOpen(false)
                    onOpen(more)
                  }}
                />
                <Option
                  label={isMine(more) ? 'Haal uit mijn recepten' : 'Zet bij mijn recepten'}
                  icon={isMine(more) ? 'vink' : 'plus'}
                  onPress={() => {
                    setOpen(false)
                    onKeep(more)
                  }}
                />
                <Option
                  label="Niet voor mij"
                  icon="kruis"
                  onPress={() => {
                    setOpen(false)
                    toastUndo('Die zie je niet meer', drop(more))
                  }}
                />
              </Group>
            )}
          </Sheet>
          <Sheet open={choosing} onClose={() => setChoosing(false)} title="Waar haal je ideeën?" footer={<Pill label="Klaar" onPress={() => setChoosing(false)} />}>
            <Group>
              {SITES.map((s) => (
                <Switch
                  key={s.id}
                  label={s.name}
                  on={!hidden.includes(s.id)}
                  onPress={() => {
                    if (site === s.id) setSite(null)
                    toggleSite(s.id)
                  }}
                />
              ))}
            </Group>
          </Sheet>
        </>
      }
    >
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: aboveBar(insets.bottom) + 20 }}
        showsVerticalScrollIndicator={false}
        initialNumToRender={4}
        windowSize={7}
        ListHeaderComponent={
          <>
            <Tabs at="ontdek" />
            <View style={{ paddingHorizontal: EDGE + 4, marginTop: 22 }}>
              <Title size={38}>Ontdek</Title>
              <Txt size={16} color={color.soft} style={{ marginTop: 8 }}>
                {working ? 'Nieuwe recepten zoeken…' : count ? `Vandaag ${count} ${count === 1 ? 'nieuw recept' : 'nieuwe recepten'}` : unreachable ? 'Ophalen lukte niet' : 'Morgen komen er weer nieuwe bij'}
              </Txt>
            </View>
            {sites.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ paddingHorizontal: EDGE, gap: 9 }}>
                {[null, ...sites].map((s) => (
                  <Chip key={s?.id ?? ''} label={s?.name ?? 'Alles'} on={site === (s?.id ?? null)} fill={color.recepten} rest={color.field} hitSlop={{ top: 3, bottom: 3 }} onPress={() => setSite(s && s.id !== site ? s.id : null)} />
                ))}
              </ScrollView>
            )}
          </>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: EDGE }}>
            {'head' in item ? (
              <View style={{ marginTop: 22 }}>
                <SectionHead title={item.head} count={item.count} />
              </View>
            ) : 'big' in item ? (
              <View style={{ marginBottom: 16 }}>{card(item.big, width - 2 * EDGE, true)}</View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>{item.pair.map((f) => card(f, half))}</View>
            )}
          </View>
        )}
        ListFooterComponent={
          <View style={{ paddingHorizontal: EDGE }}>
            {!shown.length && !working && (
              <View style={{ marginTop: 22 }}>
                {!sites.length ? (
                  <EmptyCard title="Alle sites staan uit" text="Kies een of meer sites, dan komen er elke dag recepten bij." />
                ) : unreachable ? (
                  <EmptyCard title="Ophalen lukte niet" text="De sites geven nu geen antwoord. Kijk of je internet hebt.">
                    <Pill pale wide label="Probeer opnieuw" onPress={() => void refill({ again: true })} />
                  </EmptyCard>
                ) : (
                  <EmptyCard title="Alles gezien" text="Morgen staan hier weer nieuwe recepten." />
                )}
              </View>
            )}
            <View style={{ marginTop: 22 }}>
              <SectionHead title="Kijk ook bij" />
              <Group style={{ boxShadow: undefined, backgroundColor: color.field }}>
                {ELSEWHERE.map((s) => (
                  <Option key={s.name} accessibilityRole="link" label={s.name} icon="link" onPress={() => void openSite(s.url)} />
                ))}
              </Group>
              <Txt size={15} color={color.soft} style={{ marginTop: 10, marginHorizontal: 6, lineHeight: 21 }}>
                Iets lekkers gevonden? Kies daar Deel en dan Recepten.
              </Txt>
            </View>
            <Quiet label="Sites kiezen" icon="schuif" ink={color.receptenInkt} onPress={() => setChoosing(true)} style={{ marginTop: 8 }} />
          </View>
        }
      />
    </Screen>
  )
}

import { useStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { Check, Group, Option, Pill } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { color } from '@mini/shared/ui/theme'
import { router } from 'expo-router'
import { openURL } from 'expo-linking'
import { useState } from 'react'
import { ActivityIndicator } from 'react-native'
import { Hoes, Uitleg } from '../components/Basis'
import { Lijstscherm } from '../components/Lijstscherm'
import { volgPodcast, volgtFeed } from '../kast'
import { kanKoppelen, koppel, koppeling, type Show } from '../spotify/koppel'

/** Neemt één keer over welke podcasts je in Spotify volgt. */
export default function Koppel() {
  const k = useStore(koppeling)
  const [niet, zetNiet] = useState<Record<string, boolean>>({})
  const [bezig, zetBezig] = useState(false)
  const shows = 'shows' in k ? k.shows : []
  const open = shows.filter((s) => s.open)
  const dicht = k.stand === 'klaar' ? shows.filter((s) => !s.open) : []
  const gekozen = open.filter((s) => !niet[s.id] && !volgtFeed(s.open!.feed))
  const log = () =>
    koppel().catch(() => toast('Spotify kon niet worden geopend.'))

  async function neemOver() {
    zetBezig(true)
    let goed = 0
    for (const s of gekozen) await volgPodcast({ feed: s.open!.feed }).then(() => goed++, () => {})
    zetBezig(false)
    toast(goed === gekozen.length ? `${goed} ${goed === 1 ? 'podcast' : 'podcasts'} overgenomen` : `${goed} van de ${gekozen.length} overgenomen. De rest antwoordde niet.`)
    router.dismissTo('/')
  }

  if (!shows.length)
    return (
      <Lijstscherm titel="Uit Spotify" voet={k.stand !== 'bezig' && k.stand !== 'klaar' && <Pill wide label={k.stand === 'mis' ? 'Probeer opnieuw' : 'Log in bij Spotify'} disabled={!kanKoppelen} onPress={() => void log()} />}>
        {k.stand === 'bezig' ? (
          <ActivityIndicator color={color.ink} style={{ marginTop: 40 }} />
        ) : (
          <Uitleg>
            {k.stand === 'mis'
              ? k.zin
              : k.stand === 'klaar'
                ? 'Je volgt in Spotify geen podcasts.'
                : kanKoppelen
                  ? 'De app leest één keer welke podcasts je in Spotify volgt. Daarna kies je wat je meeneemt. In Spotify verandert er niets.'
                  : 'Ophalen uit Spotify kan alleen in de app op je telefoon.'}
          </Uitleg>
        )}
      </Lijstscherm>
    )
  return (
    <Lijstscherm titel={`${shows.length} uit Spotify`} voet={<Pill wide label={bezig ? 'Even bezig' : gekozen.length ? `Neem ${gekozen.length} over` : 'Kies er minstens één'} disabled={bezig || !gekozen.length} onPress={() => void neemOver()} />}>
      <Uitleg>{k.stand === 'zoekt' ? `Zoekt de open versie, ${Math.min(shows.length, 'gehad' in k ? k.gehad : 0)} van de ${shows.length}.` : 'Kies wat je meeneemt. In Spotify verandert er niets.'}</Uitleg>
      {!!open.length && (
        <Group>
          {open.map((s) => {
            const al = volgtFeed(s.open!.feed)
            const aan = al || !niet[s.id]
            return (
              <Option
                key={s.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: aan, disabled: al }}
                disabled={al}
                label={s.naam}
                sub={al ? 'Volg je al' : s.maker}
                lines={2}
                height={76}
                left={<Hoes url={s.open!.hoes || s.hoes} naam={s.naam} maat={52} rond={10} />}
                right={<Check on={aan} fill={color.podcasts} />}
                onPress={() => zetNiet((n) => ({ ...n, [s.id]: !n[s.id] }))}
                style={{ paddingLeft: 12 }}
              />
            )
          })}
        </Group>
      )}
      {!!dicht.length && (
        <>
          <SectionHead title="Alleen in Spotify" />
          <Group style={{ marginTop: -20 }}>
            {dicht.map((s: Show) => (
              <Option key={s.id} label={s.naam} sub="Te horen via de Spotify-app" lines={2} height={76} left={<Hoes url={s.hoes} naam={s.naam} maat={52} rond={10} />} right="Open" onPress={() => void openURL(`https://open.spotify.com/show/${s.id}`)} style={{ paddingLeft: 12 }} />
            ))}
          </Group>
        </>
      )}
    </Lijstscherm>
  )
}

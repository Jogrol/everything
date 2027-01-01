import { useStore } from '@mini/shared/lib/store'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { Group, Option, Pill, Round, Segment, Switch } from '@mini/shared/ui/Buttons'
import { SectionHead } from '@mini/shared/ui/Cards'
import { Field, Labeled } from '@mini/shared/ui/Field'
import { Icon } from '@mini/shared/ui/Icon'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useFrame } from '@mini/shared/ui/useFrame'
import { router } from 'expo-router'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { topGids, zoekGids, type Gids } from '../feed/apple'
import { bekijk, duurVan, feedVan, plek, vind, volgNiet, volgPodcast, volgtFeed, zetGehoord } from '../kast'
import { dag, keer, klok, kortNaam, minuten, over, type Kort } from '../model'
import { haal } from '../net'
import { haalOp, haalWeg, komtBinnen, stopOphalen } from '../ophalen'
import { korten, luister, maakt, nu, opgehaald, rij, sonos, toonstand, volg } from '../opslag'
import { alleenHier, ga, gaMetTerug, groepNaam, hoger, overal, snelheidNu, speel, speelOp, stop, uitRij, useStand, zetHierna, zetSlaap, zetToon } from '../speler'
import { zoekGroepen } from '../sonos/lijn'
import type { Groep } from '../sonos/taal'
import { kan, kijkWatKan, maakTekst, prijs, vatKort, vatSamen, waaromNiet } from '../tekst/samenvatting'
import { hoofdstukOp, useHoofdstukken, useTekst, verschilVan } from '../tekst/teksten'
import { Hoes, Kop, Uitleg, useLang } from './Basis'
import { sluit, toon, useBlad, zetDeel } from './bladStand'

/** Alle panelen van de app, één keer, boven elk scherm. */
export function Bladen() {
  const { blad, id } = useBlad()
  return (
    <>
      <Zoek open={blad === 'zoek'} />
      <EenAflevering open={blad === 'aflevering'} id={id} />
      <InHetKort open={blad === 'kort'} id={id} />
      <Hoofdstukken open={blad === 'hoofdstukken'} />
      <Toon open={blad === 'toon'} />
      <Waar open={blad === 'waar'} />
      <Hierna open={blad === 'rij'} />
    </>
  )
}
const Blad = (props: Omit<ComponentProps<typeof Sheet>, 'onClose'>) => <Sheet {...props} onClose={sluit} />
const Draait = () => <ActivityIndicator color={color.ink} style={{ marginVertical: 26 }} />

let top: Gids[] = []

function Zoek({ open }: { open: boolean }) {
  const { vraag } = useBlad()
  const { height } = useFrame()
  const [q, zetQ] = useState('')
  const [vonds, zetVonds] = useState<Gids[] | null>(null)
  const [stand, zetStand] = useState<'zoekt' | 'klaar' | 'mis'>('klaar')
  const beurt = useRef(0)
  useEffect(() => void (open && zetQ(vraag)), [open, vraag])
  useEffect(() => {
    if (!open) return
    const ik = ++beurt.current
    const woorden = q.trim()
    const klaar = (l: Gids[]) => {
      if (ik !== beurt.current) return
      zetVonds(l)
      zetStand('klaar')
    }
    zetStand('zoekt')
    const wacht = setTimeout(
      async () => {
        try {
          if (!woorden) return klaar((top = top.length ? top : await topGids(haal)))
          if (/^https?:\/\//.test(woorden)) {
            const { podcast } = await bekijk(woorden)
            return klaar([{ ...podcast, feed: woorden }])
          }
          klaar(await zoekGids(haal, woorden))
        } catch {
          if (ik === beurt.current) zetStand('mis')
        }
      },
      woorden ? 450 : 0,
    )
    return () => clearTimeout(wacht)
  }, [open, q])
  const leeg = !q.trim()
  const lijst = leeg ? top.slice(0, 40) : (vonds ?? [])
  return (
    <Blad open={open} title={<Field placeholder="Naam, maker of onderwerp" accessibilityLabel="Zoek een podcast" autoFocus={!vraag} value={q} onChangeText={zetQ} autoCorrect={false} autoCapitalize="none" returnKeyType="search" />}>
      <View style={{ minHeight: height * 0.66 }}>
        <SectionHead title={leeg ? 'Veel beluisterd in Nederland' : 'Gevonden'}>{stand === 'zoekt' && !!lijst.length && <ActivityIndicator size="small" color={color.soft} />}</SectionHead>
        {stand === 'mis' ? (
          <Uitleg>Zoeken lukt nu niet. Kijk of je internet hebt en probeer het opnieuw.</Uitleg>
        ) : lijst.length ? (
          <Group>
            {lijst.map((g) => (
              <Vondst key={g.id} g={g} />
            ))}
          </Group>
        ) : stand === 'zoekt' ? (
          <Draait />
        ) : (
          <Uitleg>Niets gevonden. Sommige podcasts staan alleen in Spotify. Je kunt ook het adres van een podcast plakken.</Uitleg>
        )}
      </View>
    </Blad>
  )
}

const mis = (e: unknown) => toast(/alleen bij Apple/.test(String(e)) ? 'Deze podcast is niet open te beluisteren.' : 'Deze podcast is nu niet te bereiken.')

function Vondst({ g }: { g: Gids }) {
  useStore(volg)
  const [feed, zetFeed] = useState(g.feed)
  const [bezig, zetBezig] = useState(false)
  const volgt = volgtFeed(feed)
  const doe = (wat: (feed: string) => Promise<void>) => async () => {
    if (bezig) return
    zetBezig(true)
    try {
      const f = feed ?? (await feedVan(g))
      zetFeed(f)
      await wat(f)
    } catch (e) {
      mis(e)
    } finally {
      zetBezig(false)
    }
  }
  const open = doe(async (f) => {
    if (!volgtFeed(f)) await bekijk(f)
    sluit()
    router.push(`/podcast/${kortNaam(f)}`)
  })
  const wissel = doe(async (f) => {
    if (volgtFeed(f)) volgNiet(kortNaam(f))
    else await volgPodcast({ feed: f })
  })
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', opacity: bezig ? 0.55 : 1 }}>
      <Option label={g.naam} sub={g.maker} lines={2} height={80} onPress={() => void open()} left={<Hoes url={g.hoes} naam={g.naam} maat={56} rond={11} />} style={{ flex: 1, paddingLeft: 12, paddingRight: 8 }} />
      <Pill label={volgt ? 'Volg je' : 'Volg'} accessibilityLabel={`${volgt ? 'Stop met volgen:' : 'Volg'} ${g.naam}`} pale={volgt} onPress={() => void wissel()} style={{ flexGrow: 0, flexBasis: 'auto', height: 48, marginRight: 12 }} />
    </View>
  )
}

function EenAflevering({ open, id }: { open: boolean; id: string | null }) {
  const v = vind(id)
  return v ? <Aflevering_ open={open} {...v} /> : null
}
function Aflevering_({ open, a, p }: { open: boolean } & NonNullable<ReturnType<typeof vind>>) {
  const lang = useLang(a)
  const l = useStore(luister)[a.id]
  const hier = useStore(opgehaald)[a.id]
  const komt = useStore(komtBinnen)[a.id]
  const dit = useStore(nu) === a.id
  const [alles, zetAlles] = useState(false)
  useEffect(() => void (open && zetAlles(false)), [open, a.id])
  const naarPodcast = () => {
    sluit()
    router.push(`/podcast/${p.id}`)
  }
  return (
    <Blad open={open} title={<Kop a={a} p={p} sub={[p.naam, dag(a.om), lang].filter(Boolean).join(', ')} />}>
      {!!a.over && (
        <Txt numberOfLines={alles ? undefined : 5} onPress={() => zetAlles(!alles)} style={{ marginHorizontal: 4, lineHeight: 25 }}>
          {a.over}
        </Txt>
      )}
      <View style={{ gap: 10 }}>
        <Pill
          wide
          icon="speel"
          label={l && !l.klaar && l.p > 10 ? 'Speel verder' : 'Speel'}
          onPress={() => {
            sluit()
            void speel(a.id)
            router.navigate('/speler')
          }}
        />
        {!dit && (
          <Pill
            wide
            pale
            icon="hierna"
            fill={color.white}
            label="Speel hierna"
            onPress={() => {
              const terug = zetHierna(a.id)
              sluit()
              toastUndo('Speelt hierna', terug)
            }}
          />
        )}
        <Pill wide pale icon="kort" fill={color.white} label="In het kort" onPress={() => toon('kort', { id: a.id, deel: 'alles' })} />
      </View>
      <Group>
        <Option
          label={komt !== undefined ? `Ophalen, ${Math.round(komt * 100)}%` : hier ? 'Haal van je telefoon' : 'Haal op voor onderweg'}
          sub={komt !== undefined ? 'Tik om te stoppen' : hier ? `Neemt ${Math.round(hier.mb)} MB in` : undefined}
          left={<Icon name="haal" size={21} />}
          onPress={() => (komt !== undefined ? stopOphalen(a.id) : hier ? haalWeg(a.id) : void haalOp(a.id))}
        />
        <Option
          label={l?.klaar ? 'Zet op niet gehoord' : 'Zet op gehoord'}
          left={<Icon name="vink" size={21} />}
          onPress={() => {
            const klaar = !l?.klaar
            if (dit && klaar) void stop()
            const terug = zetGehoord([a.id], klaar)
            sluit()
            toastUndo(klaar ? 'Staat op gehoord' : 'Staat weer bij wat je nog kunt horen', terug)
          }}
        />
        <Option label={`Alles van ${p.naam}`} lines={1} left={<Icon name="podcast" size={21} />} onPress={naarPodcast} />
      </Group>
    </Blad>
  )
}

function InHetKort({ open, id }: { open: boolean; id: string | null }) {
  const v = vind(id)
  return v ? <Samenvatting open={open} {...v} /> : null
}
function Samenvatting({ open, a }: { open: boolean } & NonNullable<ReturnType<typeof vind>>) {
  const { deel } = useBlad()
  const tekst = useTekst(open ? a : undefined)
  const heeft = tekst.stand === 'klaar'
  const s = useStand()
  const dit = useStore(nu) === a.id
  const wasBij = useStore(luister)[a.id]
  const hier = dit ? s.plek : (wasBij?.p ?? 0)
  const d = duurVan(a)
  const bezigTekst = useStore(maakt)[a.id] !== undefined
  const bezig = !!useStore(vatSamen)[a.id]
  const mag = useStore(kan)
  const klaar = useStore(korten)[a.id]
  const [fout, zetFout] = useState('')
  useEffect(() => {
    if (!open) return
    zetFout('')
    void kijkWatKan()
  }, [open, a.id])
  // Halverwege heb je twee keuzes; aan het begin en aan het eind is er maar één
  const midden = hier > 60 && !wasBij?.klaar && (!d || hier < d - 60)
  const keuze = midden ? deel : 'alles'
  const kort: (Kort & { s?: number }) | undefined = klaar?.[keuze]
  const schuif = heeft ? verschilVan(a, dit ? s.duur : 0, tekst.gemaakt) : 0
  const maak = async () => {
    zetFout('')
    try {
      await vatKort(a.id, keuze === 'tot' ? Math.round(hier - schuif) : undefined)
    } catch (e) {
      zetFout(waaromNiet(e))
    }
  }
  const naar = (sec: number) => {
    sluit()
    if (dit) void ga(sec + schuif)
    else void speel(a.id, sec + schuif)
    router.navigate('/speler')
  }
  const lengte = keuze === 'tot' ? hier : d
  const oud = keuze === 'tot' && kort?.s !== undefined && hier - schuif - kort.s > 240
  return (
    <Blad
      open={open}
      title={
        <View>
          <Title>In het kort</Title>
          <Txt color={color.soft} numberOfLines={2} style={{ marginTop: 9 }}>
            {a.titel}
          </Txt>
        </View>
      }
    >
      {midden && (heeft || !!klaar) && (
        <Segment
          tall
          tabs
          value={keuze}
          onChange={zetDeel}
          options={[
            ['tot', 'Tot hier'],
            ['alles', 'Hele aflevering'],
          ]}
        />
      )}
      {kort && (
        <>
          <Txt size={22} weight={500} style={{ marginHorizontal: 4, lineHeight: 28, letterSpacing: -0.7 }}>
            {kort.zin}
          </Txt>
          {!!kort.punten.length && (
            <Group>
              {kort.punten.map((p) => (
                <Option
                  key={p.s}
                  label={p.z}
                  onPress={() => naar(p.s)}
                  right={
                    <Txt size={15} weight={550} color={color.podcastsInkt}>
                      {klok(p.s + schuif)}
                    </Txt>
                  }
                />
              ))}
            </Group>
          )}
          <Uitleg>{oud ? `Dit loopt tot ${klok(kort.s! + schuif)}. Je bent nu verder.` : 'Samengevat door Claude. Tik op een punt om het te horen.'}</Uitleg>
        </>
      )}
      {bezig || bezigTekst ? (
        <>
          <Draait />
          <Uitleg>{bezigTekst ? 'De tekst wordt gemaakt. Je kunt gewoon luisteren, hij staat hier zodra hij klaar is.' : 'Claude leest mee. Dit duurt ongeveer een halve minuut.'}</Uitleg>
        </>
      ) : tekst.stand === 'laadt' ? (
        <Draait />
      ) : heeft ? (
        (!kort || oud) &&
        (mag?.kort === false ? (
          <Uitleg>Samenvatten vanuit de app staat nog niet aan. De tekst is er wel: vraag Claude om deze aflevering samen te vatten, dan komt het hier te staan.</Uitleg>
        ) : (
          <>
            <Pill wide icon="kort" label={oud ? 'Werk bij tot hier' : 'Vat samen'} onPress={() => void maak()} />
            <Uitleg>Kost ongeveer {prijs(lengte, false)} cent.</Uitleg>
          </>
        ))
      ) : (
        !kort && (
          <>
            <Txt style={{ marginHorizontal: 4, lineHeight: 25 }}>
              {tekst.stand === 'mislukt' ? 'De tekst van deze aflevering is nu niet te bereiken. Je kunt hem ook laten uitschrijven.' : 'Deze podcast levert geen tekst mee. Je kunt de aflevering laten uitschrijven. Daarna kun je meelezen, zoeken en een samenvatting krijgen.'}
            </Txt>
            {mag?.tekst === false ? (
              <Uitleg>Uitschrijven staat nog niet aan.</Uitleg>
            ) : (
              <>
                <Pill wide icon="boek" label="Maak tekst en samenvatting" onPress={() => void maakTekst(a.id).catch((e) => zetFout(waaromNiet(e)))} />
                <Uitleg>Kost ongeveer {prijs(d, true)} cent.</Uitleg>
              </>
            )}
          </>
        )
      )}
      {!!fout && <Uitleg>{fout}</Uitleg>}
    </Blad>
  )
}
function Hoofdstukken({ open }: { open: boolean }) {
  const a = vind(useStore(nu))?.a
  const lijst = useHoofdstukken(a)
  const s = useStand()
  const hier = hoofdstukOp(lijst, s.plek)
  return (
    <Blad open={open} title="Hoofdstukken">
      <Group>
        {lijst.map((h, i) => (
          <Option
            key={`${h.s}-${i}`}
            label={h.naam}
            right={klok(h.s)}
            accessibilityState={{ selected: i === hier }}
            style={i === hier && { backgroundColor: color.podcastsPale }}
            onPress={() => {
              sluit()
              gaMetTerug(h.s, `Je bent nu bij ${h.naam}`)
            }}
          />
        ))}
      </Group>
      {lijst.length === 1 && <Uitleg>Deze podcast geeft geen hoofdstukken mee.</Uitleg>}
    </Blad>
  )
}

const SNEL = [1, 1.2, 1.5, 1.8, 2].map((n) => [String(n), keer(n), `${keer(n)} keer zo snel`] as const)
const SLAAP = [
  ['0', 'Nooit'],
  ['15', '15 min'],
  ['30', '30 min'],
  ['einde', 'Einde'],
] as const

function Toon({ open }: { open: boolean }) {
  const t = useStore(toonstand)
  const s = useStand()
  const speaker = !!useStore(sonos).op
  const rest = (s.duur - s.plek) / snelheidNu()
  const [gekozen, zetGekozen] = useState<'15' | '30'>('15')
  const slaap = s.slaap < 0 ? 'einde' : s.slaap > 0 ? gekozen : '0'
  return (
    <Blad open={open} title="Hoe snel">
      {speaker ? (
        <Uitleg>Een Sonos speelt altijd op gewone snelheid. Op je telefoon gaat het weer op {keer(t.snelheid)} keer.</Uitleg>
      ) : (
        <View style={{ gap: 11 }}>
          <Segment tall options={SNEL} value={String(t.snelheid)} onChange={(v) => zetToon({ snelheid: Number(v) })} />
          {s.duur > 0 && (
            <Uitleg>
              Nog {minuten(rest)}, klaar om {over(rest)}
            </Uitleg>
          )}
        </View>
      )}
      {!speaker && (
        <Group>
          <Switch label="Stiltes inkorten" sub="Lange pauzes worden kort" on={t.stiltes} onPress={() => zetToon({ stiltes: !t.stiltes })} />
        </Group>
      )}
      <Labeled label="Stop vanzelf" hint={s.slaap > 0 ? `Stil om ${over(s.slaap)}` : undefined}>
        <Segment
          tall
          options={SLAAP}
          value={slaap}
          onChange={(v) => {
            if (v === '15' || v === '30') zetGekozen(v)
            void zetSlaap(v === 'einde' ? 'einde' : Number(v))
          }}
        />
      </Labeled>
    </Blad>
  )
}

function Waar({ open }: { open: boolean }) {
  const { op, naam } = useStore(sonos)
  const [groepen, zetGroepen] = useState<Groep[] | null>(null)
  useEffect(() => {
    if (!open) return
    let weg = false
    zetGroepen(null)
    zoekGroepen().then(
      (g) => !weg && zetGroepen(g),
      () => !weg && zetGroepen([]),
    )
    return () => void (weg = true)
  }, [open])
  const kies = (wat: () => Promise<boolean>, naam: string) => () => {
    sluit()
    wat().then(
      // Lukt het niet, dan heeft de speler dat al gezegd
      (goed) => goed && toast(nu.get() ? `Speelt nu op ${naam}` : `Straks op ${naam}`),
      () => toast('De speaker antwoordt niet. Staat hij aan en zit je op wifi?'),
    )
  }
  const samen = (groepen ?? []).filter((g) => g.kamers.length > 1)
  const kamers = (groepen ?? []).flatMap((g) => g.kamers)
  const regel = (key: string, label: string, sub: string, aan: boolean, doe: () => void) => (
    <Option key={key} label={label} sub={sub} height={66} accessibilityState={{ selected: aan }} right={aan && <Icon name="vink" size={24} stroke={2} />} style={aan && { backgroundColor: color.podcastsPale }} onPress={aan ? sluit : doe} />
  )
  return (
    <Blad open={open} title="Waar speelt het">
      <Group>
        {regel('tel', 'Deze telefoon', 'Of de koptelefoon die eraan zit', !op, kies(() => speelOp(null), 'deze telefoon'))}
        {(groepen ?? []).map((g) => regel(g.baas.id, groepNaam(g), g.kamers.length > 1 ? 'Sonos, samen' : 'Sonos', g.baas.adres === op, kies(() => speelOp({ baas: g.baas, naam: groepNaam(g) }), groepNaam(g))))}
        {samen.flatMap((g) => g.kamers.map((k) => regel(`los-${k.id}`, `Alleen ${k.naam}`, 'Sonos, los van de rest', false, kies(() => alleenHier(k), k.naam))))}
        {kamers.length > 1 && (groepen ?? []).length > 1 && regel('huis', 'Overal in huis', 'Alle Sonos-speakers samen', false, kies(() => overal(groepen!), 'alle speakers'))}
      </Group>
      {groepen === null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 6 }}>
          <ActivityIndicator color={color.ink} />
          <Uitleg>Zoekt speakers op je wifi.</Uitleg>
        </View>
      ) : groepen.length ? (
        <Uitleg>Wissel je, dan gaat het daar verder op dezelfde plek.</Uitleg>
      ) : (
        <Uitleg>{op ? `${naam} antwoordt niet. ` : ''}Geen Sonos gevonden. Zit je op hetzelfde wifi? Zet anders in de Sonos-app bij Account, Privacy en beveiliging, UPnP aan.</Uitleg>
      )}
    </Blad>
  )
}

function Hierna({ open }: { open: boolean }) {
  const ids = useStore(rij)
  const s = useStand()
  const snel = useStore(toonstand).snelheid
  useStore(sonos)
  const afl = ids.flatMap((id) => vind(id) ?? [])
  const rest = (Math.max(0, s.duur - s.plek) + afl.reduce((som, { a }) => som + Math.max(0, duurVan(a) - plek(a.id)), 0)) / (snelheidNu() || snel)
  return (
    <Blad
      open={open}
      title={
        <View>
          <Title>Hierna</Title>
          <Txt color={color.soft} style={{ marginTop: 9 }}>
            {afl.length ? `Alles samen klaar om ${over(rest)}` : 'Niets. Het stopt na deze aflevering.'}
          </Txt>
        </View>
      }
    >
      {!!afl.length && (
        <Group>
          {afl.map(({ a, p }, i) => (
            <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 4 }}>
              <Option
                label={a.titel}
                sub={p.naam}
                lines={2}
                height={76}
                left={<Hoes url={a.hoes ?? p.hoes} naam={p.naam} maat={52} rond={10} />}
                style={{ flex: 1, paddingLeft: 12, paddingRight: 4 }}
                onPress={() => {
                  sluit()
                  void speel(a.id)
                }}
              />
              <Round label={`Zet ${a.titel} hoger`} icon="op" size={20} box={48} disabled={!i} onPress={() => hoger(a.id)} />
              <Round
                label={`Haal ${a.titel} eruit`}
                icon="kruis"
                size={20}
                box={48}
                onPress={() => {
                  const terug = uitRij(a.id)
                  sluit()
                  toastUndo('Eruit gehaald', terug)
                }}
              />
            </View>
          ))}
        </Group>
      )}
    </Blad>
  )
}

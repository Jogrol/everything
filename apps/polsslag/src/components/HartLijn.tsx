import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useMemo } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'
import { minuutVan } from '../garmin/datum'
import type { Nacht, Punt, Sport } from '../garmin/vormen'
import { delen, pad, tussen, vlak, type XY } from '../reken/teken'
import { klokMin } from '../reken/tekst'
import { Kring, Onthul, Slot, useTekening } from './Beweeg'
import { Veeg } from './Basis'

const HOOG = 180
const A = color.polsslag

/** De hele dag als één lijn, van rand tot rand. Slaap en sport zijn gevulde vlakken eronder. */
export function HartLijn({ dag, punten, nacht, sporten, m, stip, levend, breed, kies }: { dag: string; punten: Punt[]; nacht?: Nacht; sporten: Sport[]; m: number | null; /** Bij de laatste meting, als er niets gekozen is. */ stip: boolean; /** Klopt mee zolang je naar nu kijkt. */ levend: boolean; breed: number; kies: (m: number | null) => void }) {
  const eind = punten[punten.length - 1]?.[0] ?? 0
  const t = useMemo(() => {
    const w = punten.map((p) => p[1])
    const laag = Math.min(40, ...w) - 2
    const hoog = Math.max(130, ...w) + 4
    const x = (min: number) => (min / 1440) * breed
    const xy = ([min, v]: Punt): XY => [x(min), HOOG - 4 - ((v - laag) / (hoog - laag)) * (HOOG - 12)]
    const stukken = delen(punten)
    const vak = (van: number, tot: number) => stukken.map((s) => vlak(tussen(s, van, tot).map(xy), HOOG + 2)).join('')
    return {
      x,
      xy,
      lijnen: stukken.map((s) => pad(s.length > 1 ? s.map(xy) : [xy(s[0]!), xy([s[0]![0] + 1, s[0]![1]])])).join(''),
      grond: stukken.map((s) => vlak(s.map(xy), HOOG + 2)).join(''),
      slaap: nacht ? vak(Math.max(0, minuutVan(nacht.van, dag)), Math.min(1440, minuutVan(nacht.tot, dag))) : '',
      sport: sporten.map((s) => vak(minuutVan(s.start, dag), minuutVan(s.start, dag) + s.duur / 60)).join(''),
    }
  }, [punten, nacht, sporten, breed, dag])

  const p = useTekening(punten.length ? dag : null, 900, 100)
  const nu = m === null ? punten[punten.length - 1] : punten.find((p) => p[0] >= m)
  const [px, py] = nu ? t.xy(nu) : [0, 0]
  // Bij vegen beweegt alleen de stip; de lange lijn blijft zoals hij is
  const vast = useMemo(
    () => (
      <Onthul p={p} breed={breed}>
        <Svg width={breed} height={HOOG + 2}>
          <Defs>
            <LinearGradient id="onder" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={A} stopOpacity={0.17} />
              <Stop offset="1" stopColor={A} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {!!t.slaap && <Path d={t.slaap} fill={color.polsslagLicht} fillOpacity={0.8} />}
          <Path d={t.grond} fill="url(#onder)" />
          {!!t.sport && <Path d={t.sport} fill={A} />}
          <Path d={t.lijnen} fill="none" stroke={A} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
      </Onthul>
    ),
    [t, p, breed],
  )
  const uren = useMemo(
    () =>
      [6, 12, 18].map((u) => (
        <Txt key={u} size={14} color={color.faint} maxFontSizeMultiplier={1.2} style={{ position: 'absolute', top: HOOG + 5, left: t.x(u * 60) - 20, width: 40, textAlign: 'center' }}>
          {u}
        </Txt>
      )),
    [t],
  )
  return (
    <View style={{ height: HOOG + 26 }}>
      {vast}
      <Slot p={p}>
        {levend && nu && <Kring x={px} y={py} slagen={nu[1]} kleur={A} />}
        <Svg width={breed} height={HOOG + 2}>
          {m !== null && <Line x1={px} x2={px} y1={0} y2={HOOG} stroke={color.ink} strokeWidth={1.5} opacity={0.8} />}
          {nu && (stip || m !== null) && <Circle cx={px} cy={py} r={6.5} fill={A} stroke={color.polsslagGrond} strokeWidth={3} />}
        </Svg>
      </Slot>
      {uren}
      {eind > 0 && (
        <Veeg
          label="Kijk terug op je dag"
          tekst={nu ? `${klokMin(nu[0])}, hartslag ${nu[1]}` : ''}
          nu={(m ?? eind) / 1440}
          stap={15 / 1440}
          // Helemaal naar rechts is weer de laatste meting
          op={(deel) => kies(deel * 1440 >= eind - 4 ? null : deel * 1440)}
          style={{ bottom: 26 }}
        />
      )}
    </View>
  )
}

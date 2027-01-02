import { Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, View } from 'react-native'
import { SvgXml } from 'react-native-svg'

/** Den Bosch, getekend. De plekken zijn bij benadering. */
const KAART = `<svg viewBox="0 0 360 230" preserveAspectRatio="xMidYMid slice"><path d="M0-30h360v290H0z" fill="#f0e9e6"/><path d="M0 166 96 146 120 260H0z" fill="#dfe6d6"/><path d="M300-30h60v290h-40q20-90-20-130T300-30z" fill="#dfe6d6"/><g stroke="#fff" stroke-width="7" fill="none"><path d="M0 62h150L238 88 360 66M150 62 176 260M238 88 250 260M60-30 76 260M150 62 190-30M176 170l134 26M0 120h168"/></g><path d="M168 70 246 44 306 102 318 192 236 232 166 202z" fill="#f8d9df"/><path d="M190-30q-6 60-20 96l-10 64 4 74 72 32 86-42-14-94-62-58-50 18M322 194l38 30M160 204 138 260" fill="none" stroke="#a9cadb" stroke-width="10" stroke-linejoin="round"/><path d="M122-30 112 90 128 260" fill="none" stroke="#8a8f93" stroke-width="3" stroke-dasharray="8 5"/></svg>`
const ZALEN = [
  { zaal: 'Verkadefabriek', x: 27, y: 32 },
  { zaal: 'Theater aan de Parade', kort: 'Parade', x: 78, y: 66 },
  { zaal: 'Willem Twee', x: 20, y: 74 },
  { zaal: 'De Toonzaal', x: 48, y: 80 },
]

export function Plattegrond({ aantal, zaal, onZaal }: { aantal: Record<string, number>; zaal: string | null; onZaal: (zaal: string) => void }) {
  return (
    <View style={styles.kaart}>
      <SvgXml xml={KAART} width="100%" height="100%" />
      {ZALEN.map((z) => {
        const n = aantal[z.zaal] ?? 0
        const aan = zaal === z.zaal
        return (
          <Pressable key={z.zaal} accessibilityRole="button" accessibilityState={{ selected: aan }} accessibilityLabel={`${z.zaal}, ${n || 'geen'} voorstellingen`} onPress={() => onZaal(z.zaal)} style={[styles.speld, { left: `${z.x}%`, top: `${z.y}%` }]}>
            <View style={[styles.rond, { backgroundColor: aan ? color.ink : color.doek }]}>
              <Txt weight={550} color={aan ? color.white : color.ink}>
                {n}
              </Txt>
            </View>
            <View style={styles.naam}>
              <Txt size={14} weight={550} numberOfLines={1}>
                {z.kort ?? z.zaal}
              </Txt>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  kaart: { height: 230, borderRadius: radius.card, overflow: 'hidden', backgroundColor: '#F0E9E6', boxShadow: shadow.card },
  speld: { position: 'absolute', width: 130, marginLeft: -65, marginTop: -36, alignItems: 'center', gap: 3 },
  rond: { minWidth: 46, height: 46, paddingHorizontal: 8, borderRadius: 23, borderWidth: 3, borderColor: color.white, alignItems: 'center', justifyContent: 'center' },
  naam: { paddingHorizontal: 8, borderRadius: 9, backgroundColor: '#FFFFFFF0' },
})

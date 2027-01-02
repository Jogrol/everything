import { Pill } from '@mini/shared/ui/Buttons'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, radius } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, View } from 'react-native'
import { uur, type Stuk } from '../agenda/dag'
import { gaNaar } from '../blad'
import { Blok } from './Blok'

/** Wat er nu is of eraan komt. */
export function Eerst({ stuk, over, groeit, onOpen }: { stuk: Stuk; over: string; /** Op een dag die openklapt. */ groeit?: boolean; onOpen: () => void }) {
  const { a } = stuk
  const heen = a.gesprek ? 'Doe mee' : a.plek ? 'Route' : null
  const inhoud = (
    <View style={[styles.eerst, !groeit && styles.vlak]}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => pressed && { opacity: 0.7 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt size={15} weight={550}>
            {over}
          </Txt>
          <Txt size={15} weight={550}>
            {uur(stuk.van)} tot {uur(stuk.tot)}
          </Txt>
        </View>
        <Title style={{ marginTop: 12 }}>{a.titel}</Title>
      </Pressable>
      <View style={styles.eerstOnder}>
        <Txt size={16} numberOfLines={2} style={{ flex: 1 }}>
          {a.gesprek ? 'Online' : a.plek || (a.agenda.hoofd ? '' : a.agenda.naam)}
        </Txt>
        {a.uitnodiging && !a.antwoord ? (
          <Pill label="Kom je?" fill={color.glass} ink={color.ink} onPress={onOpen} style={styles.knop} />
        ) : (
          heen && <Pill label={heen} icon={a.gesprek ? undefined : 'plek'} fill={color.glass} ink={color.ink} onPress={() => gaNaar(a)} style={styles.knop} />
        )}
      </View>
    </View>
  )
  if (!groeit) return inhoud
  return (
    <Blok sleutel={a.sleutel} kleur={color.agenda} rond={radius.card}>
      {inhoud}
    </Blok>
  )
}

const styles = StyleSheet.create({
  eerst: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 18 },
  vlak: { borderRadius: radius.card, backgroundColor: color.agenda },
  eerstOnder: { minHeight: 48, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  knop: { flexGrow: 0, flexBasis: 'auto', height: 48 },
})

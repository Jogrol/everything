import type { StepDraft } from '@mini/shared/todos/model'
import { Check, Group } from '@mini/shared/ui/Buttons'
import { Icon } from '@mini/shared/ui/Icon'
import { font } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

export type Draft = StepDraft & { key: string }

/** De stappen van een taak: afvinken, hernoemen, weghalen en onderaan een nieuwe typen. */
export function StepsField({ steps, onChange, typed, onType, onAdd }: { steps: Draft[]; onChange: (steps: Draft[]) => void; typed: string; onType: (text: string) => void; onAdd: () => void }) {
  const edit = (key: string, patch: Partial<Draft>) => onChange(steps.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  return (
    <Group>
      {steps.map((s) => (
        <View key={s.key} style={styles.row}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={s.title} accessibilityState={{ checked: s.done }} onPress={() => edit(s.key, { done: !s.done })} style={styles.side}>
            <Check on={s.done} fill={color.taken} mark={color.white} edge={color.takenRand} />
          </Pressable>
          <TextInput {...input} value={s.title} onChangeText={(title) => edit(s.key, { title })} accessibilityLabel="Stap" style={[styles.input, s.done && { color: color.faint }]} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Haal ${s.title || 'stap'} weg`} onPress={() => onChange(steps.filter((x) => x.key !== s.key))} style={styles.side}>
            <Icon name="kruis" size={17} color={color.soft} />
          </Pressable>
        </View>
      ))}
      <View key="nieuw" style={styles.row}>
        <View style={styles.side}>
          <Icon name="plus" size={20} stroke={1.8} color={color.taken} />
        </View>
        <TextInput {...input} value={typed} onChangeText={onType} onSubmitEditing={onAdd} submitBehavior="submit" accessibilityLabel="Stap toevoegen" placeholder="Stap toevoegen" style={styles.input} />
        {!!typed.trim() && (
          <Pressable accessibilityRole="button" accessibilityLabel="Zet stap erbij" onPress={onAdd} style={styles.side}>
            <Icon name="vink" size={21} stroke={1.8} color={color.taken} />
          </Pressable>
        )}
      </View>
    </Group>
  )
}

const input = { placeholderTextColor: color.faint, selectionColor: color.focus, cursorColor: color.ink, autoComplete: 'off', returnKeyType: 'done' } as const

const styles = StyleSheet.create({
  row: { minHeight: 53, flexDirection: 'row', alignItems: 'center' },
  side: { width: 54, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minWidth: 0, height: 52, padding: 0, fontFamily: font(500), fontSize: 16, color: color.ink },
})

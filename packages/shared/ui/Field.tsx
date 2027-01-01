import { useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { font, Txt } from './Text'
import { color, radius } from './theme'
import { useTone } from './tone'

export type FieldRef = ComponentRef<typeof TextInput>

export function Field({ label, style, ref, ...rest }: TextInputProps & { label?: string; ref?: Ref<FieldRef> }) {
  const tone = useTone()
  const [focused, setFocused] = useState(false)
  // Vlak en rand staan op een eigen laag: verandert de achtergrond van het veld zelf, dan vergeet Android de ruimte naast de tekst
  const { flex, alignSelf, borderRadius = radius.field, backgroundColor = tone.field, boxShadow, ...text } = StyleSheet.flatten(style) ?? {}
  const input = (
    <View style={{ flex, alignSelf, borderRadius, backgroundColor, boxShadow: boxShadow ?? (focused ? `0 0 0 2px ${color.focus}` : `0 0 0 0.5px ${tone.edge}`) }}>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={tone.faint}
        selectionColor={color.focus}
        cursorColor={tone.ink}
        {...rest}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          { minHeight: 54, paddingVertical: 12, paddingHorizontal: 18, color: tone.ink, fontFamily: font(500), fontSize: 17 },
          rest.multiline && { minHeight: 124, textAlignVertical: 'top', fontFamily: font(), lineHeight: 23 },
          text,
        ]}
      />
    </View>
  )
  if (!label) return input
  return (
    <Labeled label={label} silent>
      {input}
    </Labeled>
  )
}

/** Een naam boven een veld of een keuze, met eventueel een regel uitleg eronder. */
export function Labeled({ label, hint, silent, children }: { label: string; hint?: string; /** Het veld zegt zijn naam zelf al. */ silent?: boolean; children: ReactNode }) {
  const { soft } = useTone()
  return (
    <View style={{ gap: 7 }}>
      <Txt size={15} weight={550} color={soft} accessible={!silent}>
        {label}
      </Txt>
      {children}
      {!!hint && (
        <Txt size={15} color={soft}>
          {hint}
        </Txt>
      )}
    </View>
  )
}

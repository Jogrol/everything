import { useState, type ComponentRef, type Ref } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { font, Txt } from './Text'
import { color, radius } from './theme'

export type FieldRef = ComponentRef<typeof TextInput>

export function Field({ label, style, ref, ...rest }: TextInputProps & { label?: string; ref?: Ref<FieldRef> }) {
  const [focused, setFocused] = useState(false)
  const input = (
    <TextInput
      ref={ref}
      accessibilityLabel={label}
      placeholderTextColor="#6B7075"
      selectionColor="#6B9C88"
      cursorColor={color.ink}
      {...rest}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        {
          minHeight: 54,
          paddingVertical: 12,
          paddingHorizontal: 18,
          borderRadius: radius.field,
          backgroundColor: color.white,
          boxShadow: focused ? '0 0 0 2px #6B9C88' : `0 0 0 0.5px ${color.edge}`,
          color: color.ink,
          fontFamily: font(500),
          fontSize: 17,
        },
        rest.multiline && { minHeight: 124, textAlignVertical: 'top', fontFamily: font(), lineHeight: 23 },
        style,
      ]}
    />
  )
  if (!label) return input
  return (
    <View style={{ gap: 7 }}>
      <Txt size={15} weight={550} color={color.soft} accessible={false}>
        {label}
      </Txt>
      {input}
    </View>
  )
}

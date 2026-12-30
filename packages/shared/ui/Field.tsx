import { useState, type ComponentRef, type Ref } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { font, Txt } from './Text'
import { color } from './theme'

export type FieldRef = ComponentRef<typeof TextInput>

export function Field({ label, style, ref, ...rest }: TextInputProps & { label?: string; ref?: Ref<FieldRef> }) {
  const [focused, setFocused] = useState(false)
  const input = (
    <TextInput
      ref={ref}
      accessibilityLabel={label}
      placeholderTextColor={color.soft}
      selectionColor={color.ink}
      cursorColor={color.ink}
      {...rest}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        {
          minHeight: 56,
          paddingVertical: 12,
          paddingHorizontal: 18,
          borderRadius: rest.multiline ? 24 : 28,
          borderWidth: 2.5,
          borderColor: focused ? color.ink : 'transparent',
          backgroundColor: color.field,
          color: color.ink,
          fontFamily: font(),
          fontSize: 18,
        },
        rest.multiline && { minHeight: 104, textAlignVertical: 'top' },
        style,
      ]}
    />
  )
  if (!label) return input
  return (
    <View style={{ gap: 6 }}>
      <Txt size={15} weight={600} accessible={false}>
        {label}
      </Txt>
      {input}
    </View>
  )
}

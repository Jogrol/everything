import { haptic } from '@mini/shared/lib/platform'
import type { Shopping } from '@mini/shared/shopping/store'
import { Group, Option, Round, Suggestion } from '@mini/shared/ui/Buttons'
import { Field, type FieldRef } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { color } from '@mini/shared/ui/theme'
import { Image } from 'expo-image'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

export function AddSheet({ open, onClose, shop }: { open: boolean; onClose: () => void; shop: Shopping }) {
  const [text, setText] = useState('')
  const field = useRef<FieldRef>(null)
  const typed = text.trim()
  const matches = typed.length >= 2 ? shop.autofill(text) : []
  const suggestions = typed ? [] : shop.suggestions()

  useEffect(() => {
    if (!open) return
    setText('')
    // Android toont het toetsenbord pas als het veld echt op het scherm staat
    const timer = setTimeout(() => field.current?.focus(), 120)
    return () => clearTimeout(timer)
  }, [open])

  function add(value: string) {
    if (!value.trim()) return
    setText('')
    haptic()
    shop.addFromText(value)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Wat hebben we nodig?"
      footer={
        <>
          <Field
            ref={field}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => add(text)}
            submitBehavior="submit"
            placeholder="2 melk of kipfilet 500 g"
            accessibilityLabel="Boodschap toevoegen"
            returnKeyType="done"
            autoComplete="off"
            style={{ flex: 1, height: 60, borderRadius: 30, paddingHorizontal: 20 }}
          />
          <Round label="Zet op de lijst" icon="vink" ink={color.white} disabled={!typed} style={[{ width: 60, backgroundColor: color.ink }, !typed && { opacity: 0.35 }]} onPress={() => add(text)} />
        </>
      }
    >
      {suggestions.length > 0 && (
        <View style={styles.chips}>
          {suggestions.map((s) => (
            <Suggestion key={s} label={s} onPress={() => add(s)} />
          ))}
        </View>
      )}
      {matches.length > 0 && (
        <Group>
          {matches.map((m) => (
        <Option
          key={m.name}
          label={m.name}
          sub={m.product?.title}
          icon="plus"
          left={m.product?.image ? <Image source={m.product.image} style={{ width: 36, height: 36 }} contentFit="contain" /> : undefined}
          onPress={() => add(m.name)}
        />
          ))}
        </Group>
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 9 },
})

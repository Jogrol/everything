import { haptic } from '@mini/shared/lib/platform'
import type { Shopping } from '@mini/shared/shopping/store'
import { Option } from '@mini/shared/ui/Buttons'
import { Field, type FieldRef } from '@mini/shared/ui/Field'
import { Icon } from '@mini/shared/ui/Icon'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { Image } from 'expo-image'
import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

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
        <View>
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
            style={{ height: 60, borderRadius: 30, paddingRight: 64 }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zet op de lijst"
            disabled={!typed}
            onPress={() => add(text)}
            style={[styles.add, !typed && { opacity: 0.35 }]}
          >
            <Icon name="vink" size={22} stroke={2.6} color={color.white} />
          </Pressable>
        </View>
      }
    >
      {suggestions.length > 0 && (
        <View style={styles.chips}>
          {suggestions.map((s) => (
            <Pressable key={s} accessibilityRole="button" accessibilityLabel={`${s} toevoegen`} onPress={() => add(s)} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]}>
              <Icon name="plus" size={17} stroke={2.6} />
              <Txt weight={600}>{s}</Txt>
            </Pressable>
          ))}
        </View>
      )}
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
    </Sheet>
  )
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 46, paddingLeft: 13, paddingRight: 17, borderRadius: 23, backgroundColor: '#FFF0B8', flexDirection: 'row', alignItems: 'center', gap: 6 },
  add: { position: 'absolute', right: 6, top: 6, width: 48, height: 48, borderRadius: 24, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
})

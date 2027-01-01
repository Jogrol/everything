import { useStore } from '@mini/shared/lib/store'
import type { Product } from '@mini/shared/shopping/basket'
import { packsFor, searchFor } from '@mini/shared/shopping/basket'
import { Check, Group, Quiet, StepperRow } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { adjust, basket, bought, busy, jumbo } from '../jumbo/store'
import { euro } from '../money'
import { ProductImage } from './ProductImage'

export interface Target {
  id: string
  name: string
  quantity: string | null
  category: string | null
}

/** Ander product kiezen, het aantal wijzigen of iets uit het mandje halen. */
export function ProductSheet({ target: current, open, onClose }: { target: Target | null; open: boolean; onClose: () => void }) {
  const [target, setTarget] = useState(current)
  if (current && current !== target) setTarget(current)
  const placed = useStore(basket)[target?.id ?? ''] ?? null
  const waiting = useStore(busy)
  const mine = new Set(useStore(bought).map((p) => p.sku))
  const [terms, setTerms] = useState('')
  const [result, setResult] = useState<Product[] | 'bezig' | 'mis'>('bezig')

  useEffect(() => {
    if (open) setTerms('')
  }, [open, target?.id])
  useEffect(() => {
    if (!open || !target) return
    let stale = false
    setResult('bezig')
    const timer = setTimeout(
      () =>
        searchFor(jumbo, terms.trim() ? { name: terms.trim(), quantity: null } : target, bought.get()).then(
          (found) => stale || setResult(found.slice(0, 6)),
          () => stale || setResult('mis'),
        ),
      terms ? 450 : 0,
    )
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [open, target, terms])

  if (!target) return null
  const list = Array.isArray(result) ? result : []
  // Wat je nu hebt staat altijd bovenaan, ook als Jumbo het niet meer bij deze zoekterm toont
  const options = placed && !terms && Array.isArray(result) ? [placed, ...list.filter((p) => p.sku !== placed.sku)] : list
  const choose = (p: Product) => {
    onClose()
    if (p.sku !== placed?.sku) adjust(target, { sku: p.sku, title: p.title, image: p.image, size: p.size, cents: p.cents, category: p.category, count: placed?.count ?? packsFor(target.quantity, p) })
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <View style={{ gap: 6 }}>
          <Title size={34}>{target.name}</Title>
          <Txt size={16} color={color.faint}>
            {target.quantity ? `Op je lijst: ${target.quantity}` : 'Op je lijst'}
          </Txt>
        </View>
      }
      top={
        placed && (
          <StepperRow label="Aantal bij Jumbo" value={placed.count} less={placed.count > 1 && !waiting} more={placed.count < 20 && !waiting} onStep={(by) => adjust(target, { ...placed, count: placed.count + by })} />
        )
      }
    >
      <Field accessibilityLabel="Zoek bij Jumbo" placeholder="Zoek bij Jumbo" value={terms} onChangeText={setTerms} returnKeyType="search" autoComplete="off" style={{ borderRadius: 27, paddingHorizontal: 20 }} />
      {result === 'bezig' && <ActivityIndicator color={color.boodschappenInkt} style={{ height: 72 }} />}
      {result === 'mis' && <Txt color={color.faint}>Zoeken lukt nu niet. Probeer het zo opnieuw.</Txt>}
      {Array.isArray(result) && !options.length && <Txt color={color.faint}>Niets gevonden bij Jumbo.</Txt>}
      {options.length > 0 && (
        <Group>
          {options.map((p) => (
            <Pressable
              key={p.sku}
              accessibilityRole="radio"
              accessibilityState={{ checked: p.sku === placed?.sku }}
              disabled={waiting}
              onPress={() => choose(p)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.paper }]}
            >
              <ProductImage key={p.image} uri={p.image} size={50} />
              <View style={{ flex: 1 }}>
                <Txt size={16} weight={550}>
                  {p.title}
                </Txt>
                {(!!p.size || mine.has(p.sku)) && (
                  <Txt size={14} color={color.faint}>
                    {[p.size, mine.has(p.sku) && 'Eerder gekocht'].filter(Boolean).join(', ')}
                  </Txt>
                )}
              </View>
              {p.cents !== null && (
                <Txt size={16} weight={550}>
                  {euro(p.cents)}
                </Txt>
              )}
              <Check on={p.sku === placed?.sku} fill={color.boodschappen} edge={color.boodschappenRand} />
            </Pressable>
          ))}
        </Group>
      )}
      {placed && (
        <Quiet
          label="Haal uit mandje"
          ink={color.danger}
          disabled={waiting}
          style={{ alignSelf: 'center', paddingHorizontal: 12 }}
          onPress={() => {
            onClose()
            adjust(target, null)
          }}
        />
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 72, paddingVertical: 9, paddingLeft: 11, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 13 },
})

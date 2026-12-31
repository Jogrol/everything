import { categories, categoryOf, exact, parseMoney, readCost, type CategoryId, type Cost, type Period } from '@mini/shared/costs/model'
import { useCosts } from '@mini/shared/costs/store'
import { Chip, Pill, Remove, Segment, Step } from '@mini/shared/ui/Buttons'
import { Field } from '@mini/shared/ui/Field'
import { Sheet } from '@mini/shared/ui/Sheet'
import { font, Title, Txt } from '@mini/shared/ui/Text'
import { color, EDGE, radius } from '@mini/shared/ui/theme'
import { useEffect, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'

/** Wat er open staat: een bestaande post, of een nieuwe in een soort. */
export type Editing = { cost: Cost } | { category: CategoryId }

export function CostSheet({ open, onClose, editing }: { open: boolean; onClose: () => void; editing: Editing | null }) {
  const { save, remove } = useCosts()
  const cost = editing && 'cost' in editing ? editing.cost : null
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [period, setPeriod] = useState<Period>('month')
  const [variable, setVariable] = useState(false)
  const [category, setCategory] = useState<CategoryId>('overig')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!open || !editing) return
    setName(cost?.name ?? '')
    setAmount(cost ? exact(cost.amount_cents) : '')
    setPeriod(cost?.period ?? 'month')
    setVariable(cost?.variable ?? false)
    setCategory('category' in editing ? editing.category : categoryOf(editing.cost))
    setNotes(cost?.notes ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const cents = parseMoney(amount)
  /** Zonder het bedrag dat achter de naam is getypt. */
  const clean = cost ? name.trim() : readCost(name).name

  function typeName(text: string) {
    setName(text)
    if (cost) return
    const read = readCost(text)
    if (read.amount) setAmount(read.amount)
    if (read.period) setPeriod(read.period)
  }
  const step = (by: number) => setAmount(exact(Math.max(0, (cents ?? 0) + by * 500)))

  function submit() {
    if (!clean || !cents) return
    onClose()
    save({ name: clean, amount_cents: cents, period, category, variable, notes: notes.trim() || null }, cost)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <Txt size={15} color={color.soft} accessibilityRole="header">
          {cost ? 'Wijzig post' : 'Nieuwe post'}
        </Txt>
      }
      top={
        <TextInput
          value={name}
          onChangeText={typeName}
          autoFocus={!cost}
          accessibilityLabel="Naam van de post"
          placeholder="Zwemles 38 per maand"
          placeholderTextColor="#6B7075"
          selectionColor="#6B9C88"
          cursorColor={color.ink}
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={submit}
          style={styles.name}
        />
      }
      footer={
        <>
          {cost && (
            <Remove
              label="Verwijder post"
              onPress={() => {
                onClose()
                remove(cost)
              }}
            />
          )}
          <Pill label="Bewaar" icon="vink" fill={color.financien} disabled={!clean || !cents} onPress={submit} />
        </>
      }
    >
      <View style={styles.amount}>
        <Step label="5 euro minder" icon="min" disabled={!cents} onPress={() => step(-1)} />
        <View style={styles.money}>
          <Title size={32} accessible={false} style={{ letterSpacing: 0 }}>
            €
          </Title>
          <TextInput
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, ''))}
            accessibilityLabel="Bedrag in euro"
            placeholder="0"
            placeholderTextColor="#6B7075"
            selectionColor="#6B9C88"
            cursorColor={color.ink}
            keyboardType="decimal-pad"
            selectTextOnFocus
            maxLength={12}
            style={[styles.input, { width: Math.max(1, amount.length) * 19 + 14 }]}
          />
        </View>
        <Step label="5 euro meer" icon="plus" onPress={() => step(1)} />
      </View>

      <View style={{ gap: 10 }}>
        <Segment tall options={[['month', 'Per maand'], ['year', 'Per jaar']]} value={period} onChange={setPeriod} />
        <Segment tall options={[['fixed', 'Vast'], ['varies', 'Wisselt']]} value={variable ? 'varies' : 'fixed'} onChange={(v) => setVariable(v === 'varies')} />
      </View>

      <View accessibilityLabel="Soort kosten" style={styles.kinds}>
        {categories.map((c) => (
          <Chip key={c.id} label={c.title} on={c.id === category} fill={color.financien} onPress={() => setCategory(c.id)} />
        ))}
      </View>

      <Field label="Notitie" value={notes} onChangeText={setNotes} autoComplete="off" returnKeyType="done" />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  name: { marginTop: -13, marginBottom: -3, height: 48, padding: 0, fontFamily: font(500), fontSize: 34, letterSpacing: -1.7, color: color.ink },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  money: {
    flex: 1,
    height: 60,
    paddingHorizontal: EDGE,
    borderRadius: radius.field,
    backgroundColor: color.white,
    boxShadow: `0 0 0 0.5px ${color.edge}`,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  input: { flexShrink: 1, minWidth: 0, height: 60, padding: 0, fontFamily: font(500), fontSize: 32, letterSpacing: -1.6, color: color.ink },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})

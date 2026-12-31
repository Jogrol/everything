import { Chip, Segment } from '@mini/shared/ui/Buttons'
import { color } from '@mini/shared/ui/theme'
import { View } from 'react-native'

/** Een van een paar mogelijkheden; past het niet meer naast elkaar, dan worden het losse knoppen. */
export function Choice({ options, value, onChange, max = 4 }: { options: readonly (readonly [string, string])[]; value: string; onChange: (value: string) => void; max?: number }) {
  if (options.length <= max) return <Segment tall options={options} value={value} onChange={onChange} />
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([id, label]) => (
        <Chip key={id} label={label} on={id === value} fill={color.taken} onPress={() => onChange(id)} />
      ))}
    </View>
  )
}

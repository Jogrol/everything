import { toast } from '@mini/shared/lib/toast'
import type { Shopping } from '@mini/shared/shopping/store'
import { Pill } from '@mini/shared/ui/Buttons'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import * as Clipboard from 'expo-clipboard'
import { Share, View } from 'react-native'

/** De lijst als tekst, om te kopiëren of te versturen. */
export function ShareSheet({ open, onClose, shop }: { open: boolean; onClose: () => void; shop: Shopping }) {
  const groups = shop.groupItems(shop.open)
  const text = ['Boodschappen', ...groups.flatMap((g) => ['', g.title, ...g.items.map((i) => `• ${i.name}${i.quantity ? ` (${i.quantity})` : ''}`)])].join('\n')

  async function copy() {
    await Clipboard.setStringAsync(text)
    onClose()
    toast('De lijst is gekopieerd')
  }
  async function send() {
    try {
      await Share.share({ message: text })
      onClose()
    } catch {
      toast('Delen lukte niet.')
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Deel je lijst"
      footer={
        <>
          <Pill pale label="Kopieer" onPress={copy} />
          <Pill label="Verstuur" icon="deel" onPress={send} />
        </>
      }
    >
      <View style={{ paddingVertical: 16, paddingHorizontal: 18, gap: 14, borderRadius: radius.group, backgroundColor: color.white, boxShadow: shadow.card }}>
        {groups.map((g) => (
          <View key={g.id} style={{ gap: 3 }}>
            <Txt size={18} weight={650}>
              {g.title}
            </Txt>
            {g.items.map((i) => (
              <View key={i.id} style={{ flexDirection: 'row', gap: 12 }}>
                <Txt size={18} weight={500} style={{ flex: 1 }}>
                  {i.name}
                </Txt>
                <Txt size={18} weight={500}>
                  {i.quantity}
                </Txt>
              </View>
            ))}
          </View>
        ))}
      </View>
    </Sheet>
  )
}

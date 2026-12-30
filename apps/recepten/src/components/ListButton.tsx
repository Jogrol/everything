import { openApp } from '@mini/shared/lib/apps'
import { useShopping } from '@mini/shared/shopping/store'
import { Round } from '@mini/shared/ui/Buttons'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { StyleSheet, View } from 'react-native'

/** Naar de andere app, met hoeveel er nog op de lijst staat. */
export function ListButton() {
  const { length } = useShopping().open
  return (
    <Round label={`Open Boodschappen, ${length} te halen`} icon="lijst" style={{ backgroundColor: color.boodschappen }} onPress={() => openApp('boodschappen')}>
      {length > 0 && (
        <View style={styles.count}>
          <Txt size={13} weight={700} color={color.white} num>
            {length}
          </Txt>
        </View>
      )}
    </Round>
  )
}

const styles = StyleSheet.create({
  count: {
    position: 'absolute',
    right: -3,
    top: -3,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: color.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

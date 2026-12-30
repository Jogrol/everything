import { createContext, useContext } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from '../lib/store'
import { currentToast, dismissToast } from '../lib/toast'
import { Txt } from './Text'
import { BAR, color } from './theme'

export const ToastColor = createContext(color.boodschappen)

export function ToastHost() {
  const toast = useStore(currentToast)
  const { bottom } = useSafeAreaInsets()
  const backgroundColor = useContext(ToastColor)
  if (!toast) return null
  return (
    <Animated.View
      key={toast.id}
      entering={FadeInDown.duration(250)}
      exiting={FadeOutDown.duration(180)}
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor, bottom: BAR + bottom + 6 }]}
    >
      <Txt weight={600} style={{ flex: 1 }}>
        {toast.text}
      </Txt>
      {toast.action && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            toast.action?.run()
            dismissToast()
          }}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.8 }]}
        >
          <Txt weight={600} color={color.white}>
            {toast.action.label}
          </Txt>
        </Pressable>
      )}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    minHeight: 60,
    padding: 6,
    paddingLeft: 22,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 12px 30px -12px rgba(0,0,0,0.5)',
  },
  action: { height: 48, paddingHorizontal: 20, borderRadius: 24, backgroundColor: color.ink, justifyContent: 'center' },
})

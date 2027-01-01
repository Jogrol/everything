import { Pressable, StyleSheet } from 'react-native'
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from '../lib/store'
import { currentToast, dismissToast } from '../lib/toast'
import { Txt } from './Text'
import { aboveBar, color, EDGE, shadow } from './theme'

export const TOAST_HEIGHT = 70

/** `atTop` voor een scherm met de bediening onderaan. */
export function ToastHost({ lift = 0, atTop }: { lift?: number; atTop?: boolean }) {
  const toast = useStore(currentToast)
  const { top, bottom } = useSafeAreaInsets()
  if (!toast) return null
  const list = toast.tone === 'lijst'
  return (
    <Animated.View
      key={toast.id}
      entering={(atTop ? FadeInUp : FadeInDown).duration(250)}
      exiting={(atTop ? FadeOutUp : FadeOutDown).duration(180)}
      accessibilityLiveRegion="polite"
      style={[styles.toast, atTop ? { top: top + 8 } : { bottom: aboveBar(bottom) + lift }, { backgroundColor: list ? color.boodschappen : color.white }]}
    >
      <Txt size={16} weight={550} style={{ flex: 1, lineHeight: 20 }}>
        {toast.text}
      </Txt>
      {toast.action && (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => {
            toast.action?.run()
            dismissToast(toast.id)
          }}
          style={({ pressed }) => [styles.action, { backgroundColor: list ? color.white : color.pale }, pressed && { opacity: 0.7 }]}
        >
          <Txt size={15} weight={550}>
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
    left: EDGE,
    right: EDGE,
    minHeight: TOAST_HEIGHT,
    paddingVertical: 11,
    paddingLeft: 20,
    paddingRight: 12,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: shadow.toast,
  },
  action: { height: 46, paddingHorizontal: 17, borderRadius: 23, justifyContent: 'center' },
})

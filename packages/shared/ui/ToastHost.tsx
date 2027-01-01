import { Pressable, StyleSheet } from 'react-native'
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from '../lib/store'
import { currentToast, dismissToast } from '../lib/toast'
import { Txt } from './Text'
import { aboveBar, color, EDGE, radius } from './theme'
import { useTone } from './tone'

export const TOAST_HEIGHT = 70

/** `atTop` voor een scherm met de bediening onderaan; `lift` schuift hem dan omlaag, onder de kop. */
export function ToastHost({ lift = 0, atTop: high }: { lift?: number; atTop?: boolean }) {
  const tone = useTone()
  const toast = useStore(currentToast)
  const { top, bottom } = useSafeAreaInsets()
  if (!toast) return null
  const atTop = high || toast.claude
  const list = toast.tone === 'lijst'
  const ink = list ? color.ink : tone.ink
  return (
    <Animated.View
      key={toast.id}
      entering={(atTop ? FadeInUp : FadeInDown).duration(250)}
      exiting={(atTop ? FadeOutUp : FadeOutDown).duration(180)}
      accessibilityLiveRegion="polite"
      style={[styles.toast, atTop ? { top: top + 8 + (high ? lift : 0) } : { bottom: aboveBar(bottom) + lift }, { backgroundColor: list ? color.boodschappen : tone.dark ? tone.bar : color.white, boxShadow: tone.toastShadow }]}
    >
      <Txt size={16} weight={550} color={ink} style={{ flex: 1, lineHeight: 20 }}>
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
          style={({ pressed }) => [styles.action, { backgroundColor: list ? color.white : tone.pale }, pressed && { opacity: 0.7 }]}
        >
          <Txt size={15} weight={550} color={ink}>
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
    borderRadius: radius.group,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  action: { height: 46, paddingHorizontal: 17, borderRadius: 23, justifyContent: 'center' },
})

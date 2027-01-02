import { useEffect, useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { useStore } from '../lib/store'
import { currentToast, dismissToast, type Toast } from '../lib/toast'
import { move, settle } from './motion'
import { Txt } from './Text'
import { aboveBar, color, EDGE, radius } from './theme'
import { useTone } from './tone'

export const TOAST_HEIGHT = 70

/** `atTop` voor een scherm met de bediening onderaan; `lift` schuift hem dan omlaag, onder de kop. */
export function ToastHost({ lift = 0, atTop }: { lift?: number; atTop?: boolean }) {
  const toast = useStore(currentToast)
  // Blijft nog even staan om weg te kunnen schuiven
  const [shown, setShown] = useState(toast)
  if (toast && toast !== shown) setShown(toast)
  return shown && <Notice key={shown.id} toast={shown} gone={!toast} onGone={() => setShown((now) => (now?.id === shown.id ? null : now))} lift={lift} atTop={atTop} />
}

function Notice({ toast, gone, onGone, lift, atTop: high }: { toast: Toast; gone: boolean; onGone: () => void; lift: number; atTop?: boolean }) {
  const tone = useTone()
  const { top, bottom } = useSafeAreaInsets()
  const atTop = high || toast.claude
  const list = toast.tone === 'lijst'
  const ink = list ? color.ink : tone.ink
  const v = useSharedValue(0)
  useEffect(() => {
    if (gone) v.set(withTiming(0, { ...move, duration: 180 }, () => scheduleOnRN(onGone)))
    else v.set(withSpring(1, settle))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone])
  const from = atTop ? -36 : 36
  const come = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get() * 1.5), transform: [{ translateY: (1 - v.get()) * from }, { scale: 0.96 + v.get() * 0.04 }] }))
  return (
    <Animated.View
      pointerEvents={gone ? 'none' : 'auto'}
      accessibilityLiveRegion="polite"
      style={[styles.toast, atTop ? { top: top + 8 + (high ? lift : 0) } : { bottom: aboveBar(bottom) + lift }, { backgroundColor: list ? color.boodschappen : tone.dark ? tone.bar : color.white, boxShadow: tone.toastShadow }, come]}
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

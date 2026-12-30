import * as Haptics from 'expo-haptics'
import { AppState, Platform } from 'react-native'

export function haptic(kind: 'light' | 'success' | 'warning' = 'light') {
  if (Platform.OS === 'web') return
  const buzz =
    kind === 'light'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning)
  buzz.catch(() => {})
}

/** Een verzoek dat nooit aankwam, in tegenstelling tot een antwoord met een fout erin. */
export function isOffline(error: unknown) {
  const e = error as { name?: string; message?: string } | null
  return e?.name === 'AuthRetryableFetchError' || /network|failed to fetch|fetch failed|timed? ?out/i.test(e?.message ?? '')
}

export function onActive(run: () => void) {
  const sub = AppState.addEventListener('change', (state) => state === 'active' && run())
  return () => sub.remove()
}

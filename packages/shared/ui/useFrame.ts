import { useWindowDimensions } from 'react-native'
import { useSafeAreaFrame } from 'react-native-safe-area-context'

/** Afmetingen van het hele scherm, tot onder de systeembalken. In de browser is alleen het venster bekend. */
export function useFrame() {
  const frame = useSafeAreaFrame()
  const window = useWindowDimensions()
  return frame.width > 0 && frame.height > 0 ? frame : window
}

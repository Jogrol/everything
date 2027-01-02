import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { useFocusEffect } from 'expo-router'
import { useCallback, useRef } from 'react'

/** Zo lang blijft het scherm aan zonder dat je het aanraakt; langer vergeten op het aanrecht kost alleen accu. */
const LONG = 30 * 60_000
const TAG = 'recept'

/** Houdt het scherm aan terwijl je kookt. Geef het resultaat aan `onTouchStart`: elke aanraking begint de tijd opnieuw. */
export function useAwake() {
  const touched = useRef(() => {})
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | undefined
      let on: Promise<unknown> | null = null
      const release = () => {
        // Pas loslaten als het vasthouden gelukt is
        void on?.then(() => deactivateKeepAwake(TAG)).catch(() => {})
        on = null
      }
      touched.current = () => {
        on ??= activateKeepAwakeAsync(TAG).catch(() => {})
        clearTimeout(timer)
        timer = setTimeout(release, LONG)
      }
      touched.current()
      return () => {
        clearTimeout(timer)
        touched.current = () => {}
        release()
      }
    }, []),
  )
  return useCallback(() => touched.current(), [])
}

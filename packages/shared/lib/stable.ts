import { useCallback, useInsertionEffect, useRef } from 'react'

/**
 * Een functie die altijd dezelfde blijft en toch de laatste stand kent. Geef die aan regels in een lijst met `memo`,
 * dan tekent alleen de regel die verandert zich opnieuw. Alleen voor een tik of ander gebeuren, niet tijdens het tekenen.
 */
export function useStable<A extends unknown[], R>(run: (...args: A) => R): (...args: A) => R {
  const latest = useRef(run)
  useInsertionEffect(() => void (latest.current = run))
  return useCallback((...args: A) => latest.current(...args), [])
}

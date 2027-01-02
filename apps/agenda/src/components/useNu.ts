import { onActive } from '@mini/shared/lib/platform'
import { isoDate } from '@mini/shared/todos/dates'
import { useEffect, useState } from 'react'
import { minuten } from '../agenda/dag'

const lees = () => ({ vandaag: isoDate(new Date()), nu: minuten(Date.now()) })

/** De datum en de tijd; klopt ook als de app lang open blijft. */
export function useNu() {
  const [stand, zet] = useState(lees)
  useEffect(() => {
    const kijk = () =>
      zet((oud) => {
        const nu = lees()
        return nu.nu === oud.nu && nu.vandaag === oud.vandaag ? oud : nu
      })
    const klok = setInterval(kijk, 15000)
    const weg = onActive(kijk)
    return () => {
      clearInterval(klok)
      weg()
    }
  }, [])
  return stand
}

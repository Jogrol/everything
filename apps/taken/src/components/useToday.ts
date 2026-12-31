import { onActive } from '@mini/shared/lib/platform'
import { isoDate } from '@mini/shared/todos/dates'
import { useEffect, useState } from 'react'

/** De datum van vandaag; klopt ook als de app over middernacht heen open blijft. */
export function useToday() {
  const [today, setToday] = useState(() => isoDate(new Date()))
  useEffect(() => {
    const check = () => setToday(isoDate(new Date()))
    const timer = setInterval(check, 60000)
    const stop = onActive(check)
    return () => {
      clearInterval(timer)
      stop()
    }
  }, [])
  return today
}

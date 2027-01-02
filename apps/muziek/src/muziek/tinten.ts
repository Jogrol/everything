import { createStore, useStore } from '@mini/shared/lib/store'
import { useEffect } from 'react'
import { hoesKleuren } from '../spotify/lokaal'
import { kiesKleur, RUSTIG, tintVan, type Tint } from '@mini/shared/lib/tint'

const bekend = createStore<Record<string, Tint>>({})
const gevraagd = new Set<string>()

export function laadTint(hoes: string | null) {
  if (!hoes || gevraagd.has(hoes)) return
  gevraagd.add(hoes)
  hoesKleuren(hoes)
    .then((kleuren) => bekend.set((nu) => ({ ...nu, [hoes]: tintVan(kiesKleur(kleuren)) })))
    // Zonder kleuren blijft de plaat grijs; bij een volgende keer proberen we het weer
    .catch(() => gevraagd.delete(hoes))
}

/** De kleuren bij een hoes, grijs zolang ze nog niet bekend zijn. */
export function useTint(hoes: string | null): Tint {
  const alles = useStore(bekend)
  useEffect(() => laadTint(hoes), [hoes])
  return (hoes && alles[hoes]) || RUSTIG
}

import { record } from '@mini/shared/lib/log'
import { useStore } from '@mini/shared/lib/store'
import { contrast, kiesKleur, tintVan } from '@mini/shared/lib/tint'
import { useEffect, useMemo } from 'react'
import { afspeler } from './afspeler'
import type { Podcast } from './model'
import { kleuren } from './opslag'

/** De kleur van een podcast komt uit zijn eigen hoes. `diep` draagt witte tekst, `licht` zwarte. */
export interface Tinten {
  diep: string
  licht: string
}

export function tintenVan(hex: string): Tinten {
  const t = tintVan(hex)
  let diep = t.tekst
  // Ook kleine witte tekst die iets doorschijnt moet leesbaar blijven
  for (let i = 0; i < 40 && contrast(diep, '#FFFFFF') < 6.4; i++) diep = `#${[1, 3, 5].map((k) => Math.round(parseInt(diep.slice(k, k + 2), 16) * 0.95).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
  return { diep, licht: t.licht }
}
const STIL = tintenVan('#4F6B22')
const gevraagd = new Set<string>()

export function zoekKleur(p: Podcast | undefined) {
  if (!p?.hoes || kleuren.get()[p.id] || gevraagd.has(p.id)) return
  gevraagd.add(p.id)
  afspeler
    .kleuren(p.hoes)
    .then((k) => kleuren.set((n) => ({ ...n, [p.id]: kiesKleur(k) })))
    .catch((e) => {
      record('kleur van hoes mislukt', String(e))
      // Later nog eens, bijvoorbeeld als er weer bereik is
      setTimeout(() => gevraagd.delete(p.id), 60_000)
    })
}

export function useTinten(p: Podcast | undefined): Tinten {
  const hex = useStore(kleuren)[p?.id ?? '']
  useEffect(() => zoekKleur(p), [p, hex])
  return useMemo(() => (hex ? tintenVan(hex) : STIL), [hex])
}

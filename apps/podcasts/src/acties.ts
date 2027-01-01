import { defineAction, type AnyAction } from '@mini/shared/agent/define'
import { router } from 'expo-router'

/** Alles wat je in deze app kunt doen, voor Claude. Elke knop hoort hier een actie te hebben die dezelfde functie aanroept. */
const begin = defineAction({
  name: 'open_begin',
  description: 'Gaat in Podcasts naar het beginscherm.',
  input: {},
  run: async () => {
    router.navigate('/')
    return { result: { open: 'begin' }, said: 'opende Podcasts' }
  },
})

export const acties: readonly AnyAction[] = [begin]

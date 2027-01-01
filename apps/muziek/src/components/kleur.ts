import type { Tone } from '@mini/shared/ui/tone'

/** Op de draaitafel kleurt de grond mee met de plaat; deze vlakken laten die kleur erdoor. */
export const knopOp = (k: Tone) => (k.dark ? '#FFFFFF17' : '#17191B0D')
export const matOp = (k: Tone) => (k.dark ? '#FFFFFF0A' : '#17191B0B')

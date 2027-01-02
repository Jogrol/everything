import { createStore } from '@mini/shared/lib/store'

/** Ligt de telefoon op tafel, dan draait de draaitafel een kwart, ook als Android het scherm rechtop houdt. */
export const opTafel = createStore(false)

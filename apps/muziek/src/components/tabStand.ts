import { createStore } from '@mini/shared/lib/store'

export const TABS = [
  ['lijsten', 'Afspeellijsten'],
  ['albums', 'Albums'],
  ['artiesten', 'Artiesten'],
  ['nummers', 'Nummers'],
] as const
export type Tab = (typeof TABS)[number][0]
/** Blijft staan als je tussendoor de app verlaat, niet na opnieuw opstarten. */
export const tabStand = createStore<Tab>('lijsten')

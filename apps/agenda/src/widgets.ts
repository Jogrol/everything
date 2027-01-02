import { onBackground } from '@mini/shared/lib/feedWidgets'
import { widget } from '@mini/shared/lib/widget'
import { isoDate, shift } from '@mini/shared/todos/dates'
import { color } from '@mini/shared/ui/theme'
import { samen } from '@mini/samen'
import { dagBegin, uur, minuten } from './agenda/dag'
import { afspraken, leesTussen, mislukt, verborgen, zichtbaar } from './agenda/stand'
import { telefoon } from './agenda/telefoon'

const strook = widget('AgendaRegel', 'strook', { naam: 'Agenda', open: 'agenda:///', kleur: color.agenda, inkt: color.ink, icon: require('../assets/icon.png') as number, eigen: true })
const plus = { open: 'agenda:///?start=toevoegen', label: 'Nieuwe afspraak' }

/** Je volgende afspraak van vandaag of morgen, of wat er nu bezig is. */
async function teken() {
  if (!telefoon.mag()) return strook.show({ boven: 'Agenda', onder: 'Open de app' })
  const vandaag = isoDate(new Date())
  const nu = Date.now()
  const eerst = zichtbaar(await leesTussen(vandaag, shift(vandaag, 1)))
    .filter((a) => !a.heel && !a.vrij && a.eind > nu)
    .sort((a, b) => a.begin - b.begin)[0]
  if (!eerst) return strook.show({ boven: 'Niets gepland', onder: 'Vandaag en morgen', plus })
  const t = (ms: number) => uur(minuten(ms))
  const dag = eerst.begin >= dagBegin(shift(vandaag, 1)) ? 'Morgen ' : ''
  await strook.show({ boven: eerst.titel, onder: eerst.begin <= nu ? `Nu, tot ${t(eerst.eind)}` : `${dag}${t(eerst.begin)}${eerst.plek && !eerst.gesprek ? `, ${eerst.plek}` : ''}`, plus })
}

if (samen) {
  onBackground(teken)
  let klok: ReturnType<typeof setTimeout> | undefined
  const straks = () => {
    clearTimeout(klok)
    klok = setTimeout(() => void teken().catch(mislukt('widget tekenen mislukt')), 400)
  }
  afspraken.subscribe(straks)
  verborgen.subscribe(straks)
}

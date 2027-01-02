import { record } from '@mini/shared/lib/log'
import { onBackground } from '@mini/shared/lib/feedWidgets'
import { widget } from '@mini/shared/lib/widget'
import { color } from '@mini/shared/ui/theme'
import { samen } from '@mini/samen'
import { duurVan, nieuweLijst, ververs, vind } from './kast'
import { minuten } from './model'
import { houdVoorraad } from './ophalen'
import { luister, nu, volg } from './opslag'
import { stand } from './speler'

/** "Luister verder" op het beginscherm, en het werk dat met de app dicht doorgaat: nieuwe afleveringen zoeken en ophalen. */
const strook = samen && widget('PodcastsNu', 'strook', { naam: 'Podcasts', open: 'podcasts:///', kleur: color.podcasts, inkt: color.ink, icon: require('../assets/icon.png') as number, eigen: true })

async function teken() {
  if (!strook) return
  const v = vind(nu.get())
  const nieuw = nieuweLijst()
  const eerst = v?.a ?? nieuw[0]
  const l = luister.get()[eerst?.id ?? '']
  const rest = eerst ? duurVan(eerst) - (l?.p ?? 0) : 0
  await strook.show({
    boven: eerst?.titel ?? (Object.keys(volg.get()).length ? 'Alles gehoord' : 'Nog geen podcasts'),
    onder: !eerst ? 'Podcasts' : [vind(eerst.id)?.p.naam, rest > 0 && (l?.p ? `nog ${minuten(rest)}` : minuten(rest))].filter(Boolean).join(', '),
    plus: eerst && { open: 'podcasts:///?start=speel', label: 'Speel verder', beeld: 'samen_speel' },
  })
}

if (samen) {
  onBackground(async () => {
    await ververs()
    await houdVoorraad()
    await teken()
  })
  let klok: ReturnType<typeof setTimeout> | undefined
  const straks = () => {
    clearTimeout(klok)
    klok = setTimeout(() => void teken().catch((e) => record('widget tekenen mislukt', String(e))), 800)
  }
  nu.subscribe(straks)
  volg.subscribe(straks)
  let speelde = stand.get().speelt
  stand.subscribe(() => {
    if (stand.get().speelt === speelde) return
    speelde = stand.get().speelt
    straks()
  })
  straks()
}

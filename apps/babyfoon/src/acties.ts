import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { bladOpen, keuzes, kies, rol, type Camera, type Horen, type Keuzes } from './lijn/keuzes'
import type { Vanaf } from './lijn/geluid'

/**
 * Alleen de instellingen. Aanzetten, stoppen, meekijken, dempen en koppelen doet de gebruiker zelf: Claude mag een
 * babyfoon nooit ongemerkt laten luisteren of stil laten vallen, en hoort of ziet niets uit de kamer.
 */
const HOREN: Record<Horen, string> = { altijd: 'altijd', bij: 'bij_geluid', uit: 'alleen_trillen' }
const toon = (k: Keuzes) => ({ geluid: HOREN[k.horen], waarschuw_vanaf: k.vanaf, camera: k.camera, kamer: k.kamer })

const stand = defineAction({
  name: 'instellingen',
  description: 'De instellingen van Babyfoon op de telefoon van de ouder, en of hij nu aanstaat. Zegt niets over de baby: wat er in de kamer gebeurt krijg je nooit te weten.',
  input: {},
  readOnly: true,
  run: async () => ({ result: { luistert: rol.get() === 'ouder', ...toon(keuzes.get()) } }),
})

const stel = defineAction({
  name: 'stel_in',
  description: 'Verandert instellingen van Babyfoon. Geef alleen wat anders moet. Aanzetten, stoppen, dempen, meekijken en koppelen kan alleen de gebruiker zelf.',
  input: {
    geluid: { type: 'string', options: ['altijd', 'bij_geluid', 'alleen_trillen'], optional: true, description: 'Wat de ouder hoort: de hele tijd, alleen bij geluid, of alleen trillen en een melding' },
    waarschuw_vanaf: { type: 'string', options: ['zacht', 'normaal', 'hard'], optional: true, description: 'zacht: al bij brabbelen; normaal: bij jengelen en huilen; hard: alleen bij hard huilen' },
    camera: { type: 'string', options: ['uit', 'voor', 'achter'], optional: true, description: 'Welke camera bij de baby gebruikt mag worden' },
    kamer: { type: 'string', optional: true, description: 'Naam van de kamer, hoogstens 30 tekens' },
  },
  async run({ geluid, waarschuw_vanaf, camera, kamer }, { late }) {
    if (late) throw new Refusal('De app was dicht, dus dit is niet veranderd. Vraag het opnieuw nu Babyfoon open is.')
    const oud = keuzes.get()
    const nieuw: Partial<Keuzes> = {
      ...(geluid && { horen: (Object.keys(HOREN) as Horen[]).find((h) => HOREN[h] === geluid)! }),
      ...(waarschuw_vanaf && { vanaf: waarschuw_vanaf as Vanaf }),
      ...(camera && { camera: camera as Camera }),
      ...(kamer && { kamer: kamer.slice(0, 30) }),
    }
    if (!Object.keys(nieuw).length) throw new Refusal('Wat moet er anders: geluid, waarschuw_vanaf, camera of kamer?')
    kies(nieuw)
    if (rol.get() === 'ouder') bladOpen.set(true)
    return { result: toon(keuzes.get()), said: 'paste je instellingen aan', back: { label: 'Zet terug', run: () => kies(oud) } }
  },
})

export const acties: readonly AnyAction[] = [stand, stel]

import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { bezig, herstel, instellingen, pauzeer, speel, stand, stop, verder, wijzig, wis, type Fase } from '../spel/spel'

/** Alles behalve het sturen zelf: dat vraagt reacties binnen een fractie van een seconde. */
const SCHERM: Record<Fase, string> = { thuis: 'beginscherm', wacht: 'wacht op de eerste veeg', speelt: 'aan het spelen', pauze: 'pauze', gehaald: 'level gehaald', af: 'levens op' }

const level = { type: 'number', min: 1, max: 999, optional: true } as const
function mag(gevraagd: number | undefined) {
  const { verst } = instellingen.get()
  if (gevraagd === undefined) return
  if (!Number.isInteger(gevraagd)) throw new Refusal('Een level is een heel getal.')
  if (gevraagd > verst) throw new Refusal(`Level ${gevraagd} kan nog niet, want de levels ervoor zijn nog niet gehaald. Kiezen kan tot en met ${verst}.`)
}

const standActie = defineAction({
  name: 'stand',
  description: 'Hoe het ervoor staat: het level, hoeveel er veroverd is, de levens, het verst gehaalde level en de instellingen.',
  input: {},
  readOnly: true,
  run: async () => {
    const { spel, fase } = stand.get()
    const { level, verst, tempo, tril } = instellingen.get()
    const loopt = fase !== 'thuis' && { spel: { level: spel.level, veroverd_procent: Math.floor(spel.deel), nodig_procent: 75, levens: spel.levens, seconden: Math.round(spel.tijd) } }
    return { result: { scherm: SCHERM[fase], ...loopt, gekozen_level: level, verst_gekomen: verst, tempo, trillen: tril } }
  },
})

const speelActie = defineAction({
  name: 'speel',
  description: 'Zet een level klaar. Het begint zodra de speler veegt; sturen kan alleen de speler zelf. Zonder level: het level dat klaarstaat.',
  input: { level: { ...level, description: 'Welk level, tot en met het verst gekomen level' } },
  run: async ({ level }) => {
    mag(level)
    const oud = bezig() ? stand.get() : null
    const was = instellingen.get().level
    speel(level)
    const nu = stand.get().spel.level
    return {
      result: { klaar: `level ${nu}`, begint: 'bij de eerste veeg van de speler' },
      said: `zette level ${nu} klaar`,
      back: oud
        ? {
            label: 'Terug',
            run: () => {
              wijzig({ level: was })
              herstel(oud)
            },
          }
        : undefined,
    }
  },
})

const bedien = defineAction({
  name: 'bedien',
  description: 'Pauzeert het spel, gaat verder na een pauze, of stopt en gaat naar het beginscherm.',
  input: { wat: { type: 'string', options: ['pauze', 'verder', 'stoppen'], description: 'Wat er moet gebeuren' } },
  run: async ({ wat }) => {
    const oud = stand.get()
    if (!bezig()) {
      if (wat !== 'stoppen') throw new Refusal('Er loopt nu geen spel.')
      stop()
      return { result: { scherm: SCHERM.thuis } }
    }
    if (wat === 'pauze') pauzeer()
    else if (wat === 'verder') verder()
    else stop()
    const scherm = SCHERM[stand.get().fase]
    if (wat === 'stoppen') return { result: { scherm }, said: 'stopte het spel', back: { label: 'Zet terug', run: () => herstel(oud) } }
    return { result: { scherm }, said: wat === 'pauze' ? 'zette het spel op pauze' : undefined }
  },
})

const instellen = defineAction({
  name: 'instellen',
  description: 'Wijzigt het tempo, het trillen of het level dat klaarstaat. Het tempo verandert meteen, ook midden in een spel.',
  input: {
    tempo: { type: 'string', options: ['rustig', 'gewoon', 'snel'], optional: true, description: 'Hoe snel de ballen gaan' },
    trillen: { type: 'boolean', optional: true, description: 'Een tik in de hand bij elk stuk land' },
    level: { ...level, description: 'Level dat klaarstaat, zonder het te starten' },
  },
  run: async ({ tempo, trillen, level }) => {
    if (tempo === undefined && trillen === undefined && level === undefined) throw new Refusal('Zeg wat er anders moet: tempo, trillen of level.')
    mag(level)
    if (level !== undefined && bezig()) throw new Refusal('Er loopt een spel. Stop dat eerst, of start het level met speel.')
    const was = instellingen.get()
    wijzig({ ...(tempo && { tempo }), ...(trillen !== undefined && { tril: trillen }), ...(level && { level }) })
    const gedaan = [tempo && `het tempo op ${tempo}`, trillen !== undefined && `trillen ${trillen ? 'aan' : 'uit'}`, level && `level ${level} klaar`].filter(Boolean)
    const terug = { ...(tempo && { tempo: was.tempo }), ...(trillen !== undefined && { tril: was.tril }), ...(level && { level: was.level }) }
    return { result: { gezet: gedaan }, said: `zette ${gedaan.join(' en ')}`, back: { label: 'Zet terug', run: () => wijzig(terug) } }
  },
})

const opnieuw = defineAction({
  name: 'begin_opnieuw',
  description: 'Vergeet welke levels gehaald zijn en begint weer bij level 1.',
  input: {},
  destructive: true,
  run: async () => {
    if (bezig()) throw new Refusal('Er loopt een spel. Stop dat eerst.')
    return { result: { level: 1 }, said: 'begon weer bij level 1', back: { label: 'Zet terug', run: wis() } }
  },
})

export const acties: readonly AnyAction[] = [standActie, speelActie, bedien, instellen, opnieuw]

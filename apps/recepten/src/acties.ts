import { fresh } from '@mini/shared/agent/data'
import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { findOne, plain } from '@mini/shared/agent/find'
import { go, goBack, home } from '@mini/shared/agent/screen'
import { searchRecipes, sorted, type Recipe } from '@mini/shared/recipes/store'
import { frontId } from './view'

/** Wat je in Recepten ziet en opent, voor Claude. Recepten lezen, bewaren en wijzigen gaat via de connector van Thuis; de app laat dat vanzelf zien. */
const open = defineAction({
  name: 'open',
  description:
    'Laat iets zien in de app Recepten: één recept, alle recepten (met een zoekwoord of soort), of de stapel kaarten. Voor "open ...", "laat ... zien", "welke pasta\'s heb ik". Wijzigen, bewaren en op de boodschappenlijst zetten doe je met de gewone recept-tools.',
  input: {
    scherm: { type: 'string', options: ['recept', 'alle', 'kaarten'], description: 'Wat er open moet' },
    recept: { type: 'string', optional: true, description: 'Titel of id, bij scherm = recept of kaarten' },
    zoek: { type: 'string', optional: true, description: 'Zoekwoord in titel, soort of ingrediënt, bij scherm = alle' },
    soort: { type: 'string', optional: true, description: 'Soort zoals vega of pasta, bij scherm = alle' },
  },
  async run({ scherm, recept, zoek = '', soort }) {
    const all = sorted((await fresh<Recipe>('recipes')).items.get())
    if (scherm === 'alle') {
      const tags = [...new Set(all.flatMap((r) => r.tags))]
      const tag = soort ? tags.find((t) => plain(t) === plain(soort)) : null
      if (tag === undefined) throw new Refusal(`De soort "${soort}" is er niet. Wel: ${tags.join(', ')}.`)
      go('/alle', { q: zoek, soort: tag ?? '' })
      const shown = searchRecipes(all, zoek, tag)
      return {
        result: { aantal: shown.length, recepten: shown.slice(0, 60).map((r) => ({ id: r.id, titel: r.title, minuten: r.time_minutes })) },
        said: zoek || tag ? `zocht ${[tag, zoek].filter(Boolean).join(', ')}` : 'opende alle recepten',
        back: goBack,
      }
    }
    if (scherm === 'recept' && !recept) throw new Refusal('Welk recept?')
    const found = recept ? findOne(all, recept, (r) => r.title, 'Het recept') : null
    if (found) frontId.set(found.id)
    if (scherm === 'kaarten') {
      home({})
      return { result: { vooraan: (found ?? all[0])?.title ?? null }, said: 'opende de kaarten' }
    }
    go(`/r/${found!.id}`)
    const { id, title, servings, time_minutes, ingredients, steps, notes } = found!
    return { result: { id, titel: title, personen: servings, minuten: time_minutes, ingredienten: ingredients, stappen: steps, notitie: notes }, said: `opende ${title}`, back: goBack }
  },
})

export const acties: readonly AnyAction[] = [open]

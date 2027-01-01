import { fresh } from '@mini/shared/agent/data'
import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { findOne } from '@mini/shared/agent/find'
import { go, goBack, home } from '@mini/shared/agent/screen'
import { categories, categoryOf, centsPer, sum, titleOf, type Cost } from '@mini/shared/costs/model'
import { period } from '@mini/shared/costs/store'
import { blocks } from '@mini/shared/costs/wall'

const euro = (cents: number) => Math.round(cents) / 100
const filters = { alles: 'all', vast: 'fixed', wisselt: 'varies' } as const

/** Wat je in Financiën ziet en opent, voor Claude. Posten toevoegen, wijzigen en verwijderen gaat via de connector van Thuis; de app laat dat vanzelf zien. */
const open = defineAction({
  name: 'open',
  description:
    'Laat iets zien in de app Financiën, en geeft de bedragen terug: het overzicht, één soort kosten, alle posten (eventueel alleen vast of wisselend) of één post. Ook om te wisselen tussen per maand en per jaar. Posten wijzigen doe je met de gewone kosten-tools.',
  input: {
    scherm: { type: 'string', options: ['overzicht', 'soort', 'alle_posten', 'post'], description: 'Wat er open moet' },
    soort: { type: 'string', options: categories.map((c) => c.id), optional: true, description: 'Bij scherm = soort' },
    post: { type: 'string', optional: true, description: 'Naam of id van de post, bij scherm = post' },
    toon: { type: 'string', options: ['alles', 'vast', 'wisselt'], optional: true, description: 'Bij scherm = alle_posten' },
    per: { type: 'string', options: ['maand', 'jaar'], optional: true, description: 'Bedragen per maand of per jaar; weglaten laat staan wat er stond' },
  },
  async run({ scherm, soort, post, toon = 'alles', per }) {
    const costs = (await fresh<Cost>('costs')).items.get()
    const found = scherm === 'post' ? findOne(costs, post ?? '', (c) => c.name, 'De post') : null
    const block = scherm === 'soort' ? costs.filter((c) => categoryOf(c) === soort) : []
    if (scherm === 'soort' && !block.length) throw new Refusal(soort ? `Bij ${titleOf(soort)} staat nog niets.` : 'Welke soort?')
    const was = period.get()
    if (per) period.set(per === 'jaar' ? 'year' : 'month')
    const now = period.get()
    const line = (c: Cost) => ({ id: c.id, naam: c.name, bedrag: euro(centsPer(c, now)), wisselt: c.variable })
    const base = { per: now === 'year' ? 'jaar' : 'maand' }

    if (scherm === 'overzicht') {
      home({})
      return {
        result: { ...base, totaal: euro(sum(costs, now)), soorten: blocks(costs, now).map((b) => ({ soort: b.title, bedrag: euro(b.total), procent: Math.round(b.share * 100) })) },
        said: per ? `toont je kosten per ${per}` : 'opende het overzicht',
        back: now === was ? undefined : { label: 'Zet terug', run: () => period.set(was) },
      }
    }
    if (scherm === 'soort') {
      go(`/blok/${soort}`)
      return { result: { ...base, totaal: euro(sum(block, now)), posten: block.map(line) }, said: `opende ${titleOf(soort!)}`, back: goBack }
    }
    if (found) {
      go('/alle', { toon: 'all', post: found.id })
      return { result: { ...base, ...line(found), soort: titleOf(categoryOf(found)), notitie: found.notes }, said: `opende ${found.name}`, back: goBack }
    }
    go('/alle', { toon: filters[toon] })
    const shown = costs.filter((c) => toon === 'alles' || (toon === 'wisselt') === !!c.variable)
    return { result: { ...base, totaal: euro(sum(shown, now)), posten: shown.map(line) }, said: 'opende je posten', back: goBack }
  },
})

export const acties: readonly AnyAction[] = [open]

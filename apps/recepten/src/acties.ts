import { fresh } from '@mini/shared/agent/data'
import { defineAction, Refusal, type AnyAction } from '@mini/shared/agent/define'
import { findOne, plain } from '@mini/shared/agent/find'
import { go, goBack, home } from '@mini/shared/agent/screen'
import { searchRecipes, sorted, type Recipe } from '@mini/shared/recipes/store'
import { ELSEWHERE, SITES } from './discover/sites'
import { drop, finds, keep, keepShared, off, refill, savedAs, shownNow, toggleSite, unkeep, type Find } from './discover/store'
import { openSite, visit } from './discover/visit'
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

const SITE_IDS = SITES.map((s) => s.id)
const brief = (f: Find) => ({ id: f.id, titel: f.title, site: SITES.find((s) => s.id === f.site)?.name, minuten: f.time_minutes, sinds: f.day, link: f.source_url })
const pickFind = (asked: string) => findOne(shownNow(), asked, (f) => f.title, 'Het recept')

const ontdek = defineAction({
  name: 'ontdek',
  description:
    'Laat in Recepten het scherm Ontdek zien: elke dag nieuwe recepten van Ottolenghi, Lekker en Simpel en Leuke Recepten die nog niet zijn bewaard. Geeft de lijst terug. Voor "wat is er nieuw om te koken", "laat Ontdek zien", "geef me inspiratie".',
  input: { site: { type: 'string', options: SITE_IDS, optional: true, description: 'Alleen van deze site' } },
  async run({ site }) {
    await fresh<Recipe>('recipes')
    // De eerste keer van de dag duurt even; Claude wacht niet langer dan dit
    await Promise.race([refill(), new Promise((done) => setTimeout(done, 8000))])
    go('/ontdek', { site: site ?? '' })
    const list = shownNow(site ?? null)
    return { result: { aantal: list.length, recepten: list.slice(0, 60).map(brief) }, said: 'opende Ontdek', back: goBack }
  },
})

const ontdekOpen = defineAction({
  name: 'ontdek_open',
  description: 'Opent een recept uit Ontdek op de site zelf, op de telefoon. Zonder recept kiest de app er een: "verras me". Het antwoord bevat ook de ingrediënten en stappen.',
  input: { recept: { type: 'string', optional: true, description: 'Titel of id uit ontdek' } },
  async run({ recept }) {
    const list = shownNow()
    const find = recept ? pickFind(recept) : list[Math.floor(Math.random() * list.length)]
    if (!find) throw new Refusal('Er staat nu niets in Ontdek.')
    void visit(find)
    return { result: { ...brief(find), personen: find.servings, ingredienten: find.ingredients, stappen: find.steps }, said: `opende ${find.title}` }
  },
})

const ontdekBewaar = defineAction({
  name: 'ontdek_bewaar',
  description: 'Zet een recept uit Ontdek bij de eigen recepten, of haalt het er weer uit met eruit = true. Een link naar een ander recept mag ook: dan bewaart de app die pagina.',
  input: {
    recept: { type: 'string', description: 'Titel of id uit ontdek, of een link' },
    eruit: { type: 'boolean', optional: true, description: 'true haalt het weer uit de eigen recepten' },
  },
  async run({ recept, eruit }) {
    const own = (await fresh<Recipe>('recipes')).items
    if (/^https?:/i.test(recept) && !finds.get().some((f) => f.source_url === recept)) {
      if (eruit) throw new Refusal('Verwijder dit recept met de gewone recept-tools.')
      const got = (await keepShared(recept))!
      go(`/r/${got.id}`)
      return { result: { id: got.id, titel: got.title, stond_er_al: got.had, heel_recept: got.whole }, said: `bewaarde ${got.title}`, back: got.had ? undefined : { label: 'Zet terug', run: () => (goBack.run(), got.undo()) } }
    }
    // Wat je al bewaarde staat niet meer in beeld, maar moet er wel uit kunnen
    const find = eruit ? findOne(finds.get(), recept, (f) => f.title, 'Het recept') : pickFind(recept)
    go('/ontdek')
    if (eruit) {
      if (!savedAs(own.get(), find.source_url)) throw new Refusal(`${find.title} staat niet bij de recepten.`)
      return { result: brief(find), said: `haalde ${find.title} uit je recepten`, back: { label: 'Zet terug', run: unkeep(find) } }
    }
    const { id, undo } = keep(find)
    return { result: { ...brief(find), id }, said: `bewaarde ${find.title}`, back: { label: 'Zet terug', run: undo } }
  },
})

const ontdekWeg = defineAction({
  name: 'ontdek_weg',
  description: 'Haalt een recept weg uit Ontdek omdat het niets is. Het komt niet terug.',
  input: { recept: { type: 'string', description: 'Titel of id uit ontdek' } },
  async run({ recept }) {
    const find = pickFind(recept)
    go('/ontdek')
    return { result: brief(find), said: `haalde ${find.title} weg`, back: { label: 'Zet terug', run: drop(find) } }
  },
})

const ontdekSites = defineAction({
  name: 'ontdek_sites',
  description: 'Zet een site in Ontdek aan of uit, of opent een andere receptensite op de telefoon.',
  input: {
    site: { type: 'string', options: SITE_IDS, optional: true, description: 'Welke site' },
    aan: { type: 'boolean', optional: true, description: 'true is aan, false is uit' },
    bekijk: { type: 'string', options: ELSEWHERE.map((s) => s.name), optional: true, description: 'Opent deze site, daar haalt de app niets op' },
  },
  async run({ site, aan, bekijk }) {
    if (bekijk) {
      void openSite(ELSEWHERE.find((s) => s.name === bekijk)!.url)
      return { result: { geopend: bekijk }, said: `opende ${bekijk}` }
    }
    const state = () => Object.fromEntries(SITES.map((s) => [s.id, !off.get().includes(s.id)]))
    if (!site || aan === undefined) return { result: { sites: state() } }
    go('/ontdek')
    const name = SITES.find((s) => s.id === site)!.name
    if (state()[site] === aan) return { result: { sites: state() }, said: `liet ${name} ${aan ? 'aan' : 'uit'} staan` }
    toggleSite(site)
    return { result: { sites: state() }, said: `zette ${name} ${aan ? 'aan' : 'uit'}`, back: { label: 'Zet terug', run: () => toggleSite(site) } }
  },
})

export const acties: readonly AnyAction[] = [open, ontdek, ontdekOpen, ontdekBewaar, ontdekWeg, ontdekSites]

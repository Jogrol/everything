import type { Find } from './store'
import { readIngredient } from '@mini/shared/recipes/page'
import type { SiteId } from './sites'

/** Verzonnen vondsten, voor als de app zonder Thuis draait. */
export const examples = (today: string, earlier: string): Find[] =>
  (
    [
      ['ottolenghi', 'Orzo met feta en citroen', 25, ['300 g orzo', '150 g feta', '1 citroen']],
      ['lekker', 'Curry met geroosterde bloemkool', 40, ['1 bloemkool', '400 ml kokosmelk', '2 el currypasta']],
      ['leuke', 'Snelle tomatensoep', 30, ['1 kg tomaten', '1 ui', '500 ml bouillon']],
      ['ottolenghi', 'Garnalen uit de pan met knoflook', 20, ['300 g garnalen', '4 tenen knoflook']],
      ['lekker', 'Plaattaart met courgette en ricotta', 45, ['1 rol bladerdeeg', '2 courgettes', '250 g ricotta']],
      ['leuke', 'Krieltjes met kruidenboter', 35, ['1 kg krieltjes', '75 g boter']],
      ['ottolenghi', 'Salade met little gem en walnoten', 15, ['3 little gem', '50 g walnoten']],
      ['lekker', 'Havermoutkoekjes met een hele lange naam voor bij de thee', 30, ['200 g havermout', '1 ei']],
      ['leuke', 'Luchtige kaassoufflé', null, ['4 eieren', '120 g kaas']],
    ] as [SiteId, string, number | null, string[]][]
  ).map(([site, title, time_minutes, lines], i) => ({
    id: `voorbeeld-${i}`,
    site,
    day: i < 6 ? today : earlier,
    title,
    source_url: `https://example.com/recept-${i}`,
    image_url: null,
    servings: 4,
    time_minutes,
    tags: [],
    ingredients: lines.flatMap((l) => readIngredient(l) ?? []),
    notes: null,
    steps: ['Maak alles klaar en zet het op tafel.'],
  }))

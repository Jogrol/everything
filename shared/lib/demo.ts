import { supabase } from './supabase'

/** Zonder Supabase draait de app met verzonnen voorbeelden, bewaard in de browser. */
export function seedDemo() {
  if (supabase || localStorage.getItem('mini:demo')) return
  const at = (i: number) => new Date(Date.now() - i * 60000).toISOString()
  const base = (i: number) => ({ id: crypto.randomUUID(), household_id: 'demo', created_by: 'demo', created_at: at(i) })

  const shopping = [
    ['Bananen', null, 'groente-fruit'],
    ['Komkommer', null, 'groente-fruit'],
    ['Halfvolle melk', '2', 'zuivel'],
    ['Griekse yoghurt', '500 g', 'zuivel'],
    ['Volkorenbrood', null, 'brood'],
    ['Pasta', null, 'voorraad'],
    ['Vuilniszakken', null, 'huishouden'],
    ['Pindakaas', null, 'kaas-beleg', true],
  ].map(([name, quantity, category, checked], i) => ({
    ...base(100 - i),
    name,
    quantity,
    category,
    checked: !!checked,
    checked_at: checked ? at(i) : null,
    not_at_jumbo: false,
  }))

  type Ing = [string, number | null, string | null, string?, boolean?]
  const recipe = (i: number, title: string, time: number, tags: string[], ings: Ing[], steps: string[], extra = {}) => ({
    ...base(i),
    id: `demo-${i}`,
    title,
    source_url: null,
    image_url: null,
    servings: 4,
    time_minutes: time,
    tags,
    ingredients: ings.map(([name, amount, unit, note = null, pantry = false]) => ({ name, amount, unit, note, pantry })),
    steps,
    notes: null,
    ...extra,
  })
  const recipes = [
    recipe(1, 'Pasta met pompoen', 30, ['pasta', 'vega'], [
      ['Pompoen', 1, null, 'in blokjes'], ['Schelpenpasta', 400, 'g'], ['Knoflook', 2, 'teen', 'in plakjes'],
      ['Parmezaan', 60, 'g', 'geraspt'], ['Salie', 1, 'bosje'], ['Olijfolie', 3, 'el', undefined, true], ['Zout', null, null, undefined, true],
    ], ['Rooster [1 pompoen] met [2 el olijfolie] 25 minuten op 200 graden.', 'Kook [400 g schelpenpasta] beetgaar.', 'Bak [2 teen knoflook] en [1 bosje salie] in [1 el olijfolie] en schep alles door elkaar met [60 g parmezaan].'],
    { notes: 'Bewaar een kopje kookvocht om de saus smeuïg te maken.', source_url: 'https://example.com/pasta' }),
    recipe(2, 'Curry met kikkererwten en spinazie', 35, ['vega', 'snel'], [
      ['Kikkererwten', 1, 'blik', 'uitgelekt'], ['Kokosmelk', 400, 'ml'], ['Currypasta', 2, 'el'], ['Spinazie', 200, 'g'], ['Ui', 1, null, 'gesnipperd'], ['Rijst', 300, 'g', undefined, true],
    ], ['Fruit [1 ui] met [2 el currypasta].', 'Voeg [1 blik kikkererwten] en [400 ml kokosmelk] toe en laat 15 minuten pruttelen.', 'Roer [200 g spinazie] erdoor en serveer met [300 g rijst].']),
    recipe(3, 'Groene salade met sinaasappel', 10, ['salade', 'snel'], [['Little gem', 3, null], ['Sinaasappel', 2, null], ['Walnoten', 50, 'g']], ['Meng [3 little gem], [2 sinaasappel] en [50 g walnoten].']),
    recipe(4, 'Quiche met broccoli', 60, ['oven', 'vega'], [['Broccoli', 1, null], ['Eieren', 4, null], ['Bladerdeeg', 1, 'pak'], ['Geraspte kaas', 100, 'g']], ['Bekleed de vorm met [1 pak bladerdeeg].', 'Vul met [1 broccoli], [4 eieren] en [100 g geraspte kaas] en bak 40 minuten op 190 graden.']),
    recipe(5, 'Kip uit de oven', 50, ['oven'], [['Kippendijen', 600, 'g'], ['Citroen', 1, null]], ['Bak [600 g kippendijen] met [1 citroen] 40 minuten op 200 graden.'], { image_url: '/recepten/icon-512.png' }),
  ]
  const prefs = { Melk: 9, Bananen: 8, Yoghurt: 7, Kaas: 6, Koffie: 5, Tomaten: 4, Brood: 3 }
  localStorage.setItem('thuis:shopping_items:demo', JSON.stringify(shopping))
  localStorage.setItem('thuis:recipes:demo', JSON.stringify(recipes))
  localStorage.setItem('thuis:shopping-history', JSON.stringify(prefs))
  localStorage.setItem('mini:demo', '1')
}

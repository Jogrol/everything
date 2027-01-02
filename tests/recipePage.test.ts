import { describe, expect, it } from 'vitest'
import { minutes, readIngredient, readRecipe, samePage } from '../packages/shared/recipes/page'

const page = (recipe: object, extra = '') => `<html><head>${extra}<script type="application/ld+json">{"kapot</script><script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'WebPage' }, recipe] })}</script></head></html>`
const ing = (line: string) => {
  const i = readIngredient(line)!
  return [i.amount, i.unit, i.name, i.note]
}

describe('een ingrediënt lezen', () => {
  it.each([
    ['300 gr kipgehakt', [300, 'g', 'kipgehakt', null]],
    ['500g dried beans (or similar), soaked', [500, 'g', 'dried beans', 'or similar, soaked']],
    ['1 ½ tbsp sherry vinegar\u00a0', [1.5, 'el', 'sherry vinegar', null]],
    ['1½ tsp rose water', [1.5, 'tl', 'rose water', null]],
    ['1⁄2 tsp turmeric', [0.5, 'tl', 'turmeric', null]],
    ['1/2 mango', [0.5, null, 'mango', null]],
    ['0.5 theelepel knoflookpoeder', [0.5, 'tl', 'knoflookpoeder', null]],
    ['2,5 dl melk', [2.5, 'dl', 'melk', null]],
    ['350-400 gr spaghetti', [400, 'g', 'spaghetti', null]],
    ['2–3 limes: juiced', [3, null, 'limes', 'juiced']],
    ['3 teentjes knoflook', [3, 'teen', 'knoflook', null]],
    ['2 tins of chickpeas (800g), drained', [2, 'blik', 'chickpeas', '800g, drained']],
    ['Snufje zout en peper', [null, 'snufje', 'zout en peper', null]],
    ['Eventueel 2 bosuitjes', [2, null, 'bosuitjes', 'eventueel']],
    ['Parmezaanse kaas (naar smaak)', [null, null, 'Parmezaanse kaas', 'naar smaak']],
    ['2 tbsp za&amp;#39;atar', [2, 'el', "za'atar", null]],
    ['4 eieren', [4, null, 'eieren', null]],
    ['1 limoen', [1, null, 'limoen', null]],
    ['2 grote uien', [2, null, 'grote uien', null]],
  ])('%s', (line, want) => expect(ing(line)).toEqual(want))

  it('weet wat je meestal in huis hebt', () => {
    expect(['2 el olijfolie', 'zout', 'peper', '50 g tomaatjes op olie', '1 bloemkool', '50 g poedersuiker'].map((l) => readIngredient(l)!.pantry)).toEqual([true, true, true, false, false, false])
  })
})

describe('een recept uit een pagina lezen', () => {
  it('leest koppen met stappen, voegt geknipte zinnen samen en laat blokhaken weg', () => {
    const r = readRecipe(
      page({
        '@type': ['Recipe'], name: 'Soep &amp; brood', image: ['//winkel.test/cdn/shop/files/a.heic?v=1&width=1000'], recipeYield: ['3', '3 porties'], totalTime: 'PT1H5M', recipeCategory: 'Soups', keywords: 'Vegetarische',
        recipeIngredient: ['1 ui', ''],
        recipeInstructions: [{ '@type': 'HowToSection', itemListElement: [{ '@type': 'HowToStep', text: 'Doe een theelepel' }, { '@type': 'HowToStep', text: 'zout [fijn] in de pan.\n' }, { '@type': 'HowToStep', text: 'Kook.' }] }],
      }),
      'https://site.test/r/soep',
    )!
    expect(r).toMatchObject({ title: 'Soep & brood', servings: 3, time_minutes: 65, tags: ['vega', 'soep'], source_url: 'https://site.test/r/soep', image_url: 'https://winkel.test/cdn/shop/files/a.heic?v=1&width=1000&format=jpg' })
    expect(r.steps).toEqual(['Doe een theelepel zout (fijn) in de pan.', 'Kook.'])
  })
  it('geeft niets bij een pagina zonder recept', () => {
    expect(readRecipe('<html></html>', 'https://site.test')).toBeNull()
    expect(readRecipe(page({ '@type': 'Article', name: 'Tien soepen' }), 'https://site.test')).toBeNull()
  })
  it('kent tijden en dezelfde pagina', () => {
    expect([minutes('PT0H10M'), minutes('P1DT2H'), minutes('PT0M'), minutes(null)]).toEqual([10, 1560, null, null])
    expect(samePage('https://www.site.test/a/?utm_source=x#y')).toBe(samePage('http://site.test/a'))
  })
})

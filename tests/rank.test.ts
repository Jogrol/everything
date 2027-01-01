import { describe, expect, it } from 'vitest'
import { packsFor, type Product } from '../packages/shared/shopping/basket'
import { rank, stem } from '../packages/shared/shopping/rank'

/** Titels in de volgorde waarin Jumbo ze op 1 januari 2027 gaf. */
const groente = 'Aardappelen, groente en fruit'
const zuivel = 'Zuivel, boter en eieren'
const vlees = 'Vlees, vis en vega'
const p = (category: string, ...titles: string[]): Product[] => titles.map((title) => ({ sku: title, title, size: null, image: null, cents: null, category, brand: title.split(' ')[0] }))
const pick = (name: string, category: string, found: Product[], quantity: string | null = null, bought: Product[] = []) => rank({ name, quantity, category }, found, bought)[0]?.title

describe('stem', () => {
  it('ziet enkelvoud, meervoud en verkleinwoord als hetzelfde', () => {
    for (const same of [['frambozen', 'framboos'], ['tomaten', 'tomaat', 'tomaatjes'], ['bananen', 'banaan'], ['uien', 'ui'], ['wortels', 'wortelen', 'worteltjes'], ['eieren', 'ei'], ['citroenen', 'citroen']])
      expect(new Set(same.map(stem)).size, same.join()).toBe(1)
  })
})

describe('rank', () => {
  it('neemt het product zelf, niet een mix of bewerking', () => {
    expect(pick('Frambozen', 'groente-fruit', p(groente, 'Jumbo Nederlandse Framboos en Blauwe Bes 300 g', 'Jumbo Fruitmix Framboos Blauwe Bes Braam 250 g', 'Jumbo Frambozen 150 g'))).toBe('Jumbo Frambozen 150 g')
    expect(pick('Kip', 'vlees-vis', p(vlees, 'Jumbo Kiprollade spek 600 g', 'Jumbo Gourmet Mini Kipfilet 120 g', 'Jumbo Kipfilet 800 g'))).toBe('Jumbo Kipfilet 800 g')
    expect(pick('Zalm', 'vlees-vis', p(vlees, 'Jumbo Carpaccio Zalm met Honingmosterddressing 125 g', 'Jumbo Gerookte Zalm 200 g', 'Jumbo Zalmfilet Zonder Huid Naturel 230 g'))).toBe('Jumbo Zalmfilet Zonder Huid Naturel 230 g')
  })
  it('kijkt naar de afdeling van de boodschap', () => {
    const found = [...p('Wereldkeukens, kruiden, pasta en rijst', 'Verstegen Basilicum 11 g'), ...p(groente, 'Jumbo Basilicum 25 g')]
    expect(pick('Basilicum', 'groente-fruit', found)).toBe('Jumbo Basilicum 25 g')
  })
  it('past de verpakking bij de hoeveelheid', () => {
    const milk = p(zuivel, 'Jumbo Houdbare Halfvolle Melk Voordeelverpakking 6 x 1 L', 'Jumbo Verse Halfvolle Melk 1 L', 'Jumbo Halfvolle Melk 2 L')
    expect(pick('Melk', 'zuivel', milk)).toBe('Jumbo Verse Halfvolle Melk 1 L')
    expect(pick('Melk', 'zuivel', milk, '2 l')).toBe('Jumbo Halfvolle Melk 2 L')
  })
  it('kiest wat je eerder kocht, als het hetzelfde ding is', () => {
    const cola = p('Frisdrank en sappen', 'Jumbo Cola Zero Sugar 1,5 L', 'Coca-Cola Zero Sugar 1,5 L')
    expect(pick('Cola zero', 'dranken', cola)).toBe('Jumbo Cola Zero Sugar 1,5 L')
    expect(pick('Cola zero', 'dranken', cola, null, [cola[1]])).toBe('Coca-Cola Zero Sugar 1,5 L')
    const fried = p('Wereldkeukens, kruiden, pasta en rijst', 'Conimex Gebakken Uitjes 100g')
    expect(pick('Ui', 'groente-fruit', p(groente, 'Jumbo Gele Uien 1 kg'), null, fried)).toBe('Jumbo Gele Uien 1 kg')
  })
  it('vindt iets dat je eerder kocht ook als Jumbo het niet toont', () => {
    const own = p(zuivel, 'Campina Halfvolle Melk 1,5 L')
    expect(pick('Halfvolle melk', 'zuivel', p(zuivel, 'Jumbo Verse Halfvolle Melk 1 L'), null, own)).toBe('Campina Halfvolle Melk 1,5 L')
  })
  it('vertrouwt op synoniemen van Jumbo', () => {
    expect(pick('Houmous', 'kaas-beleg', p('Vleeswaren, kaas en tapas', 'Jumbo Hummus Naturel 200 g'))).toBe('Jumbo Hummus Naturel 200 g')
  })
})

it('rekent gewicht om naar pakken', () => {
  const of = (title: string) => ({ title, size: null })
  expect(packsFor('500 g', of('Gehakt 300 g'))).toBe(2)
  expect(packsFor('500 g', of('Gehakt 475 g'))).toBe(1)
  expect(packsFor('1 kg', of('Uien 3 stuks'))).toBe(1)
  expect(packsFor('2 l', of('Cola 6 x 1,5 L'))).toBe(1)
})

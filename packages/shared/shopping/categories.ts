/**
 * Supermarkt-indeling, in de volgorde waarin je ongeveer door de winkel loopt.
 * Nieuwe items worden op trefwoord ingedeeld; onbekend → "Overig".
 */
export const categories = [
  { id: 'groente-fruit', title: 'Groente & fruit', words: ['appel', 'peer', 'banaan', 'bananen', 'sinaasappel', 'mandarijn', 'citroen', 'limoen', 'druif', 'druiven', 'aardbei', 'blauwe bes', 'framboz', 'kiwi', 'mango', 'ananas', 'meloen', 'avocado', 'tomaat', 'tomaten', 'komkommer', 'paprika', 'courgette', 'aubergine', 'sla', 'spinazie', 'rucola', 'andijvie', 'boerenkool', 'broccoli', 'bloemkool', 'spruit', 'wortel', 'peen', 'ui', 'uien', 'knoflook', 'prei', 'champignon', 'paddenstoel', 'aardappel', 'krieltjes', 'zoete aardappel', 'bonen', 'sperzie', 'mais', 'gember', 'basilicum', 'peterselie', 'koriander', 'bieslook', 'munt', 'radijs', 'selderij', 'venkel', 'pompoen', 'biet', 'groente', 'fruit', 'snoeptomaat'] },
  { id: 'brood', title: 'Brood & bakkerij', words: ['brood', 'bolletje', 'broodje', 'croissant', 'stokbrood', 'wrap', 'tortilla', 'beschuit', 'krentenbol', 'pistolet', 'pita', 'naan', 'crackers', 'knäckebröd', 'rijstwafel'] },
  { id: 'kaas-beleg', title: 'Kaas & beleg', words: ['kaas', 'jong belegen', 'oude kaas', 'mozzarella', 'feta', 'parmezaan', 'brie', 'hagelslag', 'pindakaas', 'jam', 'hummus', 'smeerkaas', 'vleeswaren', 'ham', 'salami', 'kipfilet beleg', 'rookvlees', 'chocopasta', 'nutella', 'stroop', 'honing', 'vlokken'] },
  { id: 'zuivel', title: 'Zuivel & eieren', words: ['melk', 'karnemelk', 'yoghurt', 'kwark', 'vla', 'room', 'slagroom', 'boter', 'roomboter', 'margarine', 'ei', 'eieren', 'crème fraîche', 'creme fraiche', 'zure room', 'skyr', 'havermelk', 'sojamelk', 'amandelmelk', 'toetje', 'pudding'] },
  { id: 'vlees-vis', title: 'Vlees, vis & vega', words: ['kip', 'kipfilet', 'kippendij', 'gehakt', 'rundergehakt', 'biefstuk', 'speklap', 'spekjes', 'bacon', 'worst', 'rookworst', 'braadworst', 'hamburger', 'schnitzel', 'varkenshaas', 'shoarma', 'zalm', 'tonijn', 'vis', 'kabeljauw', 'garnalen', 'tofu', 'tempeh', 'vegaburger', 'vegetarisch', 'falafel'] },
  { id: 'voorraad', title: 'Voorraad', words: ['pasta', 'spaghetti', 'penne', 'macaroni', 'rijst', 'couscous', 'noedels', 'mie', 'bloem', 'meel', 'suiker', 'zout', 'peper', 'olie', 'olijfolie', 'azijn', 'saus', 'pastasaus', 'ketchup', 'mayonaise', 'mosterd', 'sojasaus', 'bouillon', 'kruiden', 'tomatenpuree', 'passata', 'blik', 'kikkererwten', 'linzen', 'muesli', 'cornflakes', 'havermout', 'granola', 'koffie', 'thee', 'cacao', 'pindas', 'noten', 'rozijnen', 'soep', 'pesto', 'curry', 'kokosmelk'] },
  { id: 'diepvries', title: 'Diepvries', words: ['diepvries', 'ijs', 'ijsjes', 'pizza', 'friet', 'patat', 'diepvriesgroente', 'doperwten', 'vissticks', 'kroket', 'frikandel', 'bitterballen', 'loempia'] },
  { id: 'dranken', title: 'Dranken', words: ['water', 'spa', 'sap', 'jus', 'appelsap', 'sinaasappelsap', 'limonade', 'siroop', 'cola', 'fris', 'frisdrank', 'bier', 'wijn', 'prosecco', 'ranja', 'tonic', 'ice tea', 'kombucha'] },
  { id: 'snacks', title: 'Snoep & snacks', words: ['chips', 'koek', 'koekjes', 'chocolade', 'snoep', 'drop', 'nootjes', 'popcorn', 'ontbijtkoek', 'stroopwafel', 'biscuit', 'reep', 'mueslireep', 'rijstwafels', 'toastjes', 'borrel'] },
  { id: 'drogisterij', title: 'Drogisterij & baby', words: ['luiers', 'billendoekjes', 'shampoo', 'conditioner', 'douchegel', 'zeep', 'tandpasta', 'tandenborstel', 'deo', 'deodorant', 'scheermes', 'maandverband', 'tampons', 'zonnebrand', 'paracetamol', 'pleisters', 'crème', 'creme', 'bodylotion', 'wattenstaafjes', 'flesvoeding', 'babyvoeding', 'fruithapje', 'knijpfruit'] },
  { id: 'huishouden', title: 'Huishouden', words: ['wc-papier', 'wcpapier', 'toiletpapier', 'keukenrol', 'tissues', 'afwasmiddel', 'vaatwas', 'vaatwastabletten', 'wasmiddel', 'wasverzachter', 'schoonmaak', 'allesreiniger', 'vuilniszak', 'vuilniszakken', 'aluminiumfolie', 'folie', 'bakpapier', 'boterhamzakjes', 'batterijen', 'lampje', 'kaarsen', 'sponsje', 'theedoek'] },
  { id: 'overig', title: 'Overig', words: [] as string[] },
] as const

export type CategoryId = (typeof categories)[number]['id']

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

export function itemKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Alle trefwoorden, het langste eerst: dan is de eerste die past de beste. */
let keywords: { id: CategoryId; word: string }[] | null = null
const sortedKeywords = () =>
  (keywords ??= categories.flatMap((c) => c.words.map((w) => ({ id: c.id, word: normalize(w) }))).sort((a, b) => b.word.length - a.word.length))

/** Zoekt de beste categorie: langste trefwoord dat als (begin van een) woord voorkomt. */
export function categorize(name: string): CategoryId {
  const n = ` ${normalize(name).replace(/[\s-]/g, ' ')}`
  return sortedKeywords().find(({ word }) => n.includes(` ${word.replace(/[\s-]/g, ' ')}`))?.id ?? 'overig'
}

const JUMBO_DEPARTMENTS: [RegExp, CategoryId][] = [
  [/aardappel|groente|fruit/i, 'groente-fruit'],
  [/brood|bakkerij|gebak/i, 'brood'],
  [/kaas|vleeswaren|tapas|beleg|ontbijt/i, 'kaas-beleg'],
  [/zuivel|eieren/i, 'zuivel'],
  [/vlees|vis|vega/i, 'vlees-vis'],
  [/diepvries/i, 'diepvries'],
  [/bier|wijn|frisdrank|sappen|water/i, 'dranken'],
  [/koek|snoep|chocolade|chips|noten/i, 'snacks'],
  [/drogisterij|baby|verzorging|gezondheid/i, 'drogisterij'],
  [/huishoud|schoonmaak|was/i, 'huishouden'],
  [/pasta|rijst|wereldkeuken|conserven|soepen|sauzen|kruiden|koffie|thee|bakken/i, 'voorraad'],
]

export function categoryFromJumbo(department: string | null | undefined): CategoryId | null {
  if (!department) return null
  return JUMBO_DEPARTMENTS.find(([re]) => re.test(department))?.[1] ?? null
}

export function orderedCategories(order: readonly string[] | null | undefined) {
  if (!order?.length) return [...categories]
  const rank = new Map(order.map((id, i) => [id, i]))
  return [...categories].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999))
}

/**
 * "2 melk" → { name: 'Melk', quantity: '2' }
 * "kipfilet 500g" → { name: 'Kipfilet', quantity: '500 g' }
 * "3x avocado" → { name: 'Avocado', quantity: '3' }
 */
export function parseItem(input: string): { name: string; quantity: string | null } {
  let s = input.trim().replace(/\s+/g, ' ')
  let quantity: string | null = null
  const unit = '(?:g|gr|gram|kg|kilo|ml|l|liter|st|stuks?|pak|pakken|zak|zakken|bak|bakjes?|blik|blikken|fles|flessen|pot|potten|x)'
  const lead = new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${unit})?\\.?\\s+(.+)$`, 'i')
  const trail = new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*(${unit})?\\.?$`, 'i')
  let m = s.match(lead)
  if (m) {
    quantity = [m[1], m[2] && m[2].toLowerCase() !== 'x' ? m[2] : ''].filter(Boolean).join(' ')
    s = m[3]
  } else if ((m = s.match(trail))) {
    quantity = [m[2], m[3] && m[3].toLowerCase() !== 'x' ? m[3] : ''].filter(Boolean).join(' ')
    s = m[1]
  }
  if (quantity) quantity = quantity.replace(/\bgr(am)?\b/i, 'g').replace(/\bkilo\b/i, 'kg')
  return { name: s.charAt(0).toUpperCase() + s.slice(1), quantity }
}

/** Hoeveelheid een stap omhoog of omlaag ("2" → "3", "500 g" → "600 g"); null als dat niet kan. */
export function stepQuantity(quantity: string | null, direction: 1 | -1): string | null {
  const m = (quantity ?? '1').match(/^(\d+(?:[.,]\d+)?)(.*)$/)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  const unit = m[2].trim().toLowerCase()
  let step = 1
  if (/^(g|ml)$/.test(unit)) step = (direction > 0 ? n >= 500 : n > 500) ? 100 : 50
  else if (/^(kg|l|liter)$/.test(unit)) step = 0.5
  const next = Math.round((n + direction * step) * 100) / 100
  return next > 0 ? `${String(next).replace('.', ',')}${m[2]}` : null
}

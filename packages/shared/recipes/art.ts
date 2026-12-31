import type { Recipe } from './model'

/** Lichte kaartkleur achter het bord. */
const GROUNDS = {
  zand: '#F4EBDF',
  roze: '#F6E7E2',
  bos: '#E9EDE2',
  blad: '#EDF1E2',
  lucht: '#E6EBF1',
  lila: '#EDE9F2',
  oranje: '#F6EADD',
  stro: '#F3EFE3',
  klei: '#EFEDE8',
}

/** Van specifiek naar algemeen: de eerste die in de titel past wint, daarna pas de tags. */
const DISHES: [dish: string, ground: keyof typeof GROUNDS, words: RegExp][] = [
  ['quiche', 'blad', /quiche|pizza|hartige taart|plaattaart|flammkuchen/],
  ['koekjes', 'oranje', /koek|snack|muffin/],
  ['souffle', 'klei', /souffl|omelet|frittata|shakshuka/],
  ['soep', 'bos', /soep|curry|ramen|stoof|dahl?\b|chili/],
  ['garnalen', 'roze', /garna/],
  ['littlegem', 'lila', /salade|little gem|\bsla\b/],
  ['bloemkool', 'bos', /bloemkool/],
  ['pompoen', 'zand', /pompoen|pasta|carbonara|spaghetti|penne|lasagne|gnocchi/],
  ['feta', 'lucht', /feta|orzo|risotto|couscous/],
  ['aardappels', 'stro', /aardappel|krieltjes/],
  ['quiche', 'blad', /broccoli/],
]

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

/** Tekening en kleur bij een recept; steeds dezelfde voor hetzelfde recept. */
export function artFor({ id, title, tags }: Pick<Recipe, 'id' | 'title' | 'tags'>, photo = false) {
  const match = (text: string) => DISHES.find(([, , re]) => re.test(text.toLowerCase()))
  const found = match(title) ?? match(tags.join(' '))
  const all = Object.values(GROUNDS)
  const ground = found && !photo ? GROUNDS[found[1]] : all[hash(id) % all.length]!
  return { dish: found?.[0] ?? 'bord', ground }
}

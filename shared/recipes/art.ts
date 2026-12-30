import type { Recipe } from './model'

/** Kaartkleur, tekstkleur daarop, en een lichte tint voor achtergrond en notities. */
export interface Look {
  card: string
  ink: string
  tint: string
}

const LOOKS = {
  oranje: { card: '#F2872B', ink: '#2A1304', tint: '#FBE3CB' },
  roze: { card: '#F6B3AC', ink: '#3B0D0A', tint: '#FCE6E3' },
  bos: { card: '#1F5A45', ink: '#FFFFFF', tint: '#DCEAE3' },
  blad: { card: '#BFDDB2', ink: '#12301A', tint: '#E8F3E3' },
  blauw: { card: '#2F4FA3', ink: '#FFFFFF', tint: '#DFE6F7' },
  lila: { card: '#D9CDF2', ink: '#24123F', tint: '#F0EBFA' },
  pruim: { card: '#6E2F4B', ink: '#FFFFFF', tint: '#F1DFE7' },
  lucht: { card: '#9CCBE6', ink: '#0B2B3D', tint: '#E1F0F8' },
  nacht: { card: '#3A3F94', ink: '#FFFFFF', tint: '#E3E4F6' },
} satisfies Record<string, Look>

const urls = import.meta.glob<string>('../dishes/*.svg', { eager: true, query: '?url', import: 'default' })
export const dishUrl = (dish: string) => urls[`../dishes/${dish}.svg`]!

/** Van specifiek naar algemeen: de eerste die in de titel past wint, daarna pas de tags. */
const DISHES: [dish: string, look: keyof typeof LOOKS, words: RegExp][] = [
  ['quiche', 'blad', /quiche|pizza|hartige taart|plaattaart|flammkuchen/],
  ['koekjes', 'pruim', /koek|snack|muffin/],
  ['souffle', 'nacht', /souffl|omelet|frittata|shakshuka/],
  ['soep', 'bos', /soep|curry|ramen|stoof|dahl?\b|chili/],
  ['garnalen', 'roze', /garna/],
  ['littlegem', 'lila', /salade|little gem|\bsla\b/],
  ['bloemkool', 'bos', /bloemkool/],
  ['pompoen', 'oranje', /pompoen|pasta|carbonara|spaghetti|penne|lasagne|gnocchi/],
  ['feta', 'blauw', /feta|orzo|risotto|couscous/],
  ['aardappels', 'lucht', /aardappel|krieltjes/],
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
  const all = Object.values(LOOKS)
  const look: Look = found && !photo ? LOOKS[found[1]] : all[hash(id) % all.length]!
  return { dish: found?.[0] ?? 'bord', look }
}

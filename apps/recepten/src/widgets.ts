import { feedWidgets } from '@mini/shared/lib/feedWidgets'
import { drawing, picture, widget } from '@mini/shared/lib/widget'
import { artFor } from '@mini/shared/recipes/art'
import { dishes } from '@mini/shared/recipes/dishes'
import { normalizeRecipe, type Recipe } from '@mini/shared/recipes/model'
import { color } from '@mini/shared/ui/theme'

const look = { naam: 'Recepten', open: 'recepten:///', kleur: color.recepten, inkt: color.white, icon: require('../assets/icon.png') as number }
const today = widget('ReceptenVandaag', 'beeld', look)

feedWidgets<Recipe>({
  table: 'recipes',
  async draw(rows) {
    if (!rows.length) return today.show({ leeg: 'Nog geen recepten' })
    // Elke dag een ander recept, en de hele dag hetzelfde
    const now = new Date()
    const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86400_000)
    const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))
    const recipe = normalizeRecipe(sorted[day % sorted.length]!)
    const { dish, ground } = artFor(recipe)
    const hoek = await drawing('bord', 94, 142, [{ beeld: picture(dishes[dish]!), x: 0, y: 14, maat: 128 }])
    await today.show({ grond: ground, hoek, inkt: color.receptenInkt, titel: recipe.title, open: `recepten:///r/${recipe.id}` })
  },
})

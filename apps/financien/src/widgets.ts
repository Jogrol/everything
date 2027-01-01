import { money, sum, type Cost } from '@mini/shared/costs/model'
import { blocks, wall } from '@mini/shared/costs/wall'
import { feedWidgets } from '@mini/shared/lib/feedWidgets'
import { drawing, widget } from '@mini/shared/lib/widget'
import { color } from '@mini/shared/ui/theme'
import { groundOf } from './view'

const look = { naam: 'Financiën', open: 'financien:///', kleur: color.financien, inkt: color.white, icon: require('../assets/icon.png') as number }
const wallWidget = widget('FinancienMuur', 'beeld', look)
const strip = widget('FinancienRegel', 'strook', look)

const WIDE = 136
/** De muur rekent met de maten van het scherm; hier is alles vier keer zo klein. */
const SCALE = 4
const rounded = (x: number, y: number, w: number, h: number, r = 7) =>
  `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0,1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0,1 ${-r},${r}h${-(w - 2 * r)}a${r},${r} 0 0,1 ${-r},${-r}v${-(h - 2 * r)}a${r},${r} 0 0,1 ${r},${-r}z`

feedWidgets<Cost>({
  table: 'costs',
  async draw(rows, late) {
    // Zonder bedrag, voor wie zijn beginscherm wel eens laat zien
    await strip.show({ boven: 'Financiën', onder: 'Bedrag verborgen', plus: { open: 'financien:///?start=toevoegen', label: 'Post toevoegen' } })
    if (!rows.length) return wallWidget.show({ leeg: 'Nog geen kosten' })
    const total = money(sum(rows, 'month'))
    const gap = 4
    let y = 0
    const shapes = wall(blocks(rows, 'month'), WIDE * SCALE, 110 * SCALE, gap * SCALE).flatMap((row) => {
      let x = 0
      const line = row.map((b) => {
        const part = { pad: rounded(x, y, b.width / SCALE, b.height / SCALE), kleur: groundOf(b.id) }
        x += b.width / SCALE + gap
        return part
      })
      y += row[0]!.height / SCALE + gap
      return line
    })
    const beeld = await drawing('muur', WIDE, 168, [
      ...shapes,
      { tekst: total, x: 0, y: 143, maat: 27, breed: WIDE },
      { tekst: late ? `per maand, van ${late}` : 'per maand', x: 0, y: 163, maat: 14, kleur: color.soft, breed: WIDE },
    ])
    await wallWidget.show({ beeld, uitleg: `Financiën, ${total} per maand` })
  },
})

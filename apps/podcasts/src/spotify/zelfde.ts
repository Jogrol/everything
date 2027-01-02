import { plain } from '@mini/shared/agent/find'
import type { Gids } from '../feed/apple'

const kaal = (naam: string) => plain(naam.replace(/\s*[|(–—].*$/, '')) || plain(naam)
/** Dezelfde podcast heet soms net anders. Bij twijfel liever niets dan de verkeerde. */
export function zelfde(show: { naam: string; maker: string }, lijst: Gids[]) {
  const precies = lijst.filter((g) => plain(g.naam) === plain(show.naam))
  const bijna = lijst.filter((g) => kaal(g.naam) === kaal(show.naam))
  const maker = (g: Gids) => !!show.maker && !!g.maker && (plain(g.maker).includes(plain(show.maker)) || plain(show.maker).includes(plain(g.maker)))
  return precies.find(maker) ?? precies[0] ?? bijna.find(maker) ?? (bijna.length === 1 ? bijna[0] : undefined)
}

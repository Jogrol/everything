import { Refusal } from './define'

/** Zonder hoofdletters, accenten, leestekens en lidwoord: zo klinkt het als je het uitspreekt. */
export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' en ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|de|het) /, '')

/** Eerst precies, dan het begin, dan ergens erin; binnen gelijk de volgorde van de lijst. */
export function best<T>(list: readonly T[], name: string, read: (x: T) => string): T | undefined {
  const q = plain(name)
  if (!q) return
  const all = list.map((x) => [x, plain(read(x))] as const)
  return (all.find(([, t]) => t === q) ?? all.find(([, t]) => t.startsWith(`${q} `)) ?? all.find(([, t]) => ` ${t} `.includes(` ${q} `)))?.[0]
}

/** Zoekt in eigen gegevens, op id of op naam. Bij meer dan één mogelijkheid kiest Claude of de gebruiker, niet de app. */
export function findOne<T extends { id: string }>(list: readonly T[], asked: string, read: (x: T) => string, what: string): T {
  const q = plain(asked)
  const exact = list.find((x) => x.id === asked) ?? list.find((x) => plain(read(x)) === q)
  if (exact) return exact
  const some = q ? list.filter((x) => plain(read(x)).includes(q)) : []
  if (some.length === 1) return some[0]!
  const names = (some.length ? some : list).slice(0, 20).map(read).join(', ')
  throw new Refusal(some.length ? `Er zijn er meer met "${asked}": ${names}.` : `${what} "${asked}" staat er niet in.${names ? ` Wel: ${names}.` : ''}`)
}

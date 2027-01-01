/**
 * Wat een app kan, één keer opgeschreven. Claude roept deze acties aan via de connector, en widgets, het
 * horloge en andere apps kunnen dezelfde lijst gebruiken. Zonder React, zodat alles hem kan lezen en testen.
 */
export type Field = {
  /** Wat hier in moet, in gewone taal: dit leest Claude. */
  description: string
  optional?: boolean
} & ({ type: 'string'; options?: readonly string[] } | { type: 'number'; min?: number; max?: number } | { type: 'boolean' })
export type Fields = Record<string, Field>

type Value<F extends Field> = F extends { options: readonly (infer O)[] } ? O : F extends { type: 'string' } ? string : F extends { type: 'number' } ? number : boolean
export type Input<S extends Fields> = { [K in keyof S as S[K] extends { optional: true } ? never : K]: Value<S[K]> } & { [K in keyof S as S[K] extends { optional: true } ? K : never]?: Value<S[K]> }

export interface Done {
  /** Het antwoord voor Claude. */
  result: unknown
  /** Komt in beeld achter "Claude", zoals "opende De Kade". Leeg bij alleen lezen. */
  said?: string
  /** De weg terug op de melding: "Terug" na openen, "Zet terug" na wijzigen. */
  back?: { label: 'Terug' | 'Zet terug'; run: () => unknown }
}

export interface Call {
  /** De opdracht lag al te wachten toen de app openging. */
  late: boolean
}

export interface Action<S extends Fields = Fields> {
  name: string
  description: string
  input: S
  readOnly?: boolean
  destructive?: boolean
  /** Voor gevoelige gegevens: het antwoord gaat rechtstreeks naar de connector en komt niet in de database. */
  live?: boolean
  /** Wat Claude intussen kan doen als de app dicht is. */
  whenClosed?: string
  run(input: Input<S>, call: Call): Promise<Done>
}

/** Los van de velden van één actie, zodat ze samen in een lijst passen. */
export type AnyAction = Omit<Action, 'run'> & { run(input: never, call: Call): Promise<Done> }

export const defineAction = <const S extends Fields>(action: Action<S>) => action

/** Een fout met een zin die Claude zo kan doorgeven. */
export class Refusal extends Error {}

/** Controleert wat er binnenkomt: er gaat niets naar een actie wat er niet in hoort. */
export function checkInput(fields: Fields, given: unknown) {
  const input = (given && typeof given === 'object' ? given : {}) as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(fields)) {
    const value = Object.hasOwn(input, key) ? input[key] : undefined
    if (value === undefined || value === null || value === '') {
      if (!field.optional) throw new Refusal(`${key} ontbreekt`)
      continue
    }
    if (typeof value !== field.type || (typeof value === 'number' && !Number.isFinite(value))) throw new Refusal(`${key} klopt niet`)
    if (field.type === 'string' && field.options && !field.options.includes(value as string)) throw new Refusal(`${key} moet een van deze zijn: ${field.options.join(', ')}`)
    if (field.type === 'number' && ((value as number) < (field.min ?? -Infinity) || (value as number) > (field.max ?? Infinity))) throw new Refusal(`${key} valt buiten het bereik`)
    out[key] = typeof value === 'string' ? value.trim().slice(0, 2000) : value
  }
  return out
}

/** Zo staat de lijst bij de connector: alles behalve de uitvoering. */
export const describeActions = (actions: readonly AnyAction[]) =>
  actions.map(({ name, description, input, readOnly = false, destructive = false, live, whenClosed }) => ({ name, description, input, readOnly, destructive, live, whenClosed }))

export async function runAction(actions: readonly AnyAction[], name: string, given: unknown, call: Call): Promise<Done> {
  const action = actions.find((a) => a.name === name)
  if (!action) throw new Refusal('Deze versie van de app kent deze opdracht nog niet.')
  return action.run(checkInput(action.input, given) as never, call)
}

import type { Samen } from '@mini/samen'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>
type Saved = { refresh_token?: string; expires_at?: number }

const read = (text: string | null): Saved | null => {
  try {
    return JSON.parse(text ?? 'null') as Saved | null
  } catch {
    return null
  }
}

/** Zo lang moet een login nog geldig zijn om hem ongewijzigd over te nemen. */
const SPARE = 90

/**
 * Eén login voor alle apps op het toestel. Elke app bewaart een exemplaar en kijkt bij de andere apps
 * voor hij vernieuwt. Dat moet: een vernieuwbewijs werkt maar één keer, en wie een oud bewijs inlevert
 * wordt overal uitgelogd. Vernieuwen er twee apps in dezelfde paar tellen, dan vindt Supabase dat goed.
 */
export function oneLogin(samen: Samen, key: string, old: Storage) {
  let ready: Promise<void> | null = null
  /** Eerste keer: neem de login van een andere app, en anders wat deze app zelf nog had van voor deze versie. */
  const begin = () =>
    (ready ??= (async () => {
      if (samen.lees().waarde === null) await samen.haal()
      const mine = old.getItem(key)
      if (mine && samen.lees().stempel === 0) samen.schrijf(mine, false)
      if (mine) old.removeItem(key)
    })())

  /**
   * Supabase vergelijkt de bewaarde login voor en na het vernieuwen, en gooit de nieuwe weg als die intussen
   * anders is. Zolang dat loopt kijken we dus niet bij de andere apps.
   */
  let hold = 0
  const soonOver = () => samen.lees().waarde === null || (read(samen.lees().waarde)?.expires_at ?? Infinity) < Date.now() / 1000 + SPARE

  return {
    begin,
    storage: {
      async getItem(name: string) {
        if (name !== key) return old.getItem(name)
        await begin()
        // Geen login, of een die bijna verloopt: misschien heeft een andere app een nieuwe
        if (soonOver() && hold < Date.now()) await samen.haal()
        return samen.lees().waarde
      },
      async setItem(name: string, value: string) {
        if (name !== key) return old.setItem(name, value)
        hold = 0
        samen.schrijf(value, read(samen.lees().waarde)?.refresh_token === read(value)?.refresh_token)
      },
      async removeItem(name: string) {
        if (name !== key) return old.removeItem(name)
        hold = 0
        // Uitgelogd blijft uitgelogd; een verlopen login vergeet alleen deze app
        if (samen.lees().waarde !== null) samen.vergeet()
      },
    },
    /** Zit tussen de app en Supabase en grijpt alleen in bij het vernieuwen. */
    fetch: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (!String(input).includes('grant_type=refresh_token') || typeof init?.body !== 'string') return fetch(input, init)
      const { waarde, stempel } = samen.lees()
      const now = read(waarde)
      const json = { 'content-type': 'application/json' }
      // In een andere app uitgelogd
      if (!now && stempel > 0) return new Response(JSON.stringify({ code: 'refresh_token_not_found', msg: 'Uitgelogd in een andere app' }), { status: 400, headers: json })
      const asked = (JSON.parse(init.body) as Saved).refresh_token
      const older = !!now && now.refresh_token !== asked
      if (older && !soonOver()) return new Response(waarde, { headers: json })
      hold = Infinity
      try {
        const answer = await fetch(input, older ? { ...init, body: JSON.stringify({ refresh_token: now.refresh_token }) } : init)
        hold = answer.ok ? Date.now() + 2000 : 0
        return answer
      } catch (e) {
        hold = 0
        throw e
      }
    },
    /** Na het inloggen: de andere apps doen meteen mee. */
    share: () => samen.deel(),
    /** Overal uit, ook in apps die nu dicht zijn. */
    async leave() {
      samen.schrijf(null, false)
      await samen.deel()
    },
    /** Is er hier een login, nu meteen? Haalt hem zo nodig bij een andere app. */
    async check() {
      await begin()
      if (samen.lees().waarde === null) await samen.haal()
      return samen.lees().waarde !== null
    },
  }
}

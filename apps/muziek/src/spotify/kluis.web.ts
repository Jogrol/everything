/** In de browser draait alleen de proefversie, zonder echte sleutels. */
const la = new Map<string, string>()
export const kluis = {
  lees: async (naam: string) => la.get(naam) ?? null,
  zet: async (naam: string, waarde: string) => void la.set(naam, waarde),
  wis: async (naam: string) => void la.delete(naam),
}

/** In de browser draait alleen de proefversie, zonder echte sleutels. */
export const kluis = {
  lees: async (naam: string) => localStorage.getItem(`proefkluis.${naam}`),
  zet: async (naam: string, waarde: string) => localStorage.setItem(`proefkluis.${naam}`, waarde),
  wis: async (naam: string) => localStorage.removeItem(`proefkluis.${naam}`),
}

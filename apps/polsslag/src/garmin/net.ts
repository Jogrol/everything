/** Het echte Garmin. In de browser vervangt `net.web.ts` dit door een nagemaakte. */
export const stuur = (adres: string, opties: RequestInit): Promise<Response> => fetch(adres, opties)

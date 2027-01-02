import { clearInitialURL, getLinkingURL } from 'expo-linking'

/**
 * Bij een koude start wacht expo-router maar 150 ms op de link waarmee de app opende. Is de telefoon druk, dan komt hij
 * te laat en zie je het beginscherm. Hier staat de link meteen klaar. Daarna gaat hij weg, anders opent hij nog eens
 * als de app zichzelf herstart voor een update.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  const link = initial ? (getLinkingURL() ?? '/') : path
  clearInitialURL()
  return link
}

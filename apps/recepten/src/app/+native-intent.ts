import { getLinkingURL } from 'expo-linking'

/**
 * Bij een koude start wacht expo-router maar 150 ms op de link waarmee de app opende. Is de telefoon druk, dan komt hij
 * te laat en zie je het beginscherm. Hier staat de link meteen klaar.
 */
export const redirectSystemPath = ({ path, initial }: { path: string; initial: boolean }) => (initial ? (getLinkingURL() ?? path) : path)

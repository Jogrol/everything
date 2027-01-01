import { Icon } from '@mini/shared/ui/Icon'
import type { IconName } from '@mini/shared/ui/icons'
import { SvgXml } from 'react-native-svg'

/** Tekeningen die alleen deze app gebruikt. */
const lijn = {
  hussel: '<path d="M4 7.500h2.800c4.400 0 5.600 9 10 9H20M4 16.500h2.800c1.700 0 2.900-1.300 3.900-2.900M13.300 10.300c1-1.600 2.100-2.800 3.500-2.800H20M17.700 5.200 20 7.500l-2.300 2.300M17.700 14.200l2.300 2.300-2.300 2.300"/>',
  herhaal: '<path d="M4.500 11.500V10A3.500 3.500 0 0 1 8 6.500h11M16.500 4 19 6.500 16.500 9M19.500 12.500V14a3.500 3.500 0 0 1-3.500 3.500H5M7.500 20 5 17.500 7.500 15"/>',
  rij: '<path d="M4.500 6.500h15M4.500 12h15M4.500 17.500h9"/>',
  meer: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.600"/>',
  speaker: '<rect x="6" y="3" width="12" height="18" rx="2.500"/><circle cx="12" cy="14.500" r="3.200"/><path d="M12 7h.01"/>',
  erbij: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  album: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12h.01"/>',
  artiest: '<circle cx="12" cy="8" r="3.8"/><path d="M5 20c.6-4 3.3-6 7-6s6.4 2 7 6"/>',
  hart: '<path d="M12 19.5C7 16 4.5 13 4.5 9.8A3.8 3.8 0 0 1 12 8.300a3.800 3.800 0 0 1 7.500 1.500C19.500 13 17 16 12 19.500Z"/>',
}
/** Gevuld. Het teken van Spotify blijft zoals Spotify het tekent, in één kleur en minstens 21 breed. */
const vol = {
  speel: '<path d="M8 5.200v13.600a.8.8 0 0 0 1.200.7l11-6.800a.8.8 0 0 0 0-1.400l-11-6.800a.8.8 0 0 0-1.200.7z"/>',
  pauze: '<rect x="6.500" y="5" width="4" height="14" rx="1.200"/><rect x="13.500" y="5" width="4" height="14" rx="1.200"/>',
  volgende: '<path d="M5 6v12a.7.7 0 0 0 1.100.6L15 12.700V18a1 1 0 0 0 1 1h1.200a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H16a1 1 0 0 0-1 1v5.300L6.100 5.400A.7.7 0 0 0 5 6z"/>',
  vorige: '<g transform="matrix(-1 0 0 1 24 0)"><path d="M5 6v12a.7.7 0 0 0 1.100.6L15 12.700V18a1 1 0 0 0 1 1h1.200a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H16a1 1 0 0 0-1 1v5.300L6.100 5.400A.7.7 0 0 0 5 6z"/></g>',
  spotify: '<path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>',
}
export type TekenNaam = keyof typeof lijn | keyof typeof vol | IconName

export function Teken({ naam, maat = 24, dikte = 1.7, kleur }: { naam: TekenNaam; maat?: number; dikte?: number; kleur: string }) {
  const gevuld = naam in vol
  const binnen = gevuld ? vol[naam as keyof typeof vol] : lijn[naam as keyof typeof lijn]
  if (!binnen) return <Icon name={naam as IconName} size={maat} stroke={dikte} color={kleur} />
  const verf = gevuld ? `fill="${kleur}"` : `fill="none" stroke="${kleur}" stroke-width="${dikte}" stroke-linecap="round" stroke-linejoin="round"`
  return <SvgXml xml={`<svg viewBox="0 0 24 24" ${verf}>${binnen}</svg>`} width={maat} height={maat} />
}

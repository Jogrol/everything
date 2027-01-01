import { useColorScheme } from 'react-native'

/** De vaste kleuren van de app; de kleur van de plaat komt daar op de draaitafel bij. */
const licht = { donker: false, grond: '#F6F7F6', vlak: '#FFFFFF', ink: '#17191B', sub: '#5F6468', pale: '#E9EBEA', lijn: '#17191B0F', hoofd: '#17191B', hoofdT: '#FFFFFF', knop: '#17191B0D', mat: '#17191B0B', rand: '#17191B1F' }
const donker: typeof licht = { donker: true, grond: '#121314', vlak: '#1F2123', ink: '#EFEDEA', sub: '#A6A9AB', pale: '#FFFFFF17', lijn: '#FFFFFF14', hoofd: '#EFEDEA', hoofdT: '#17191B', knop: '#FFFFFF17', mat: '#FFFFFF0A', rand: '#FFFFFF24' }
export type Palet = typeof licht
export const usePalet = () => (useColorScheme() === 'dark' ? donker : licht)

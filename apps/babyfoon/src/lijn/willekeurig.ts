import { getRandomBytes } from 'expo-crypto'

export const willekeurig = (n: number): Uint8Array => getRandomBytes(n)

import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import { ristretto255, ristretto255_hasher } from '@noble/curves/ed25519.js'
import { hmac } from '@noble/hashes/hmac.js'
import { hkdf } from '@noble/hashes/hkdf.js'
import { sha512 } from '@noble/hashes/sha2.js'
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js'
import { willekeurig } from './willekeurig'

/**
 * De tussenserver geeft berichten door maar mag ze niet kunnen lezen of veranderen. Daarom:
 * - koppelen met CPace: uit de korte code ontstaat een sterke sleutel, en wie de code niet weet krijgt per poging één gok;
 * - daarna is elk bericht versleuteld met een geheim dat alleen de twee telefoons kennen. De vingerafdrukken
 *   van de WebRTC-verbinding reizen in die berichten mee, dus ook geluid en beeld zijn niet af te tappen.
 */
export type Rol = 'baby' | 'ouder'

const L = 32
const afgeleid = (sleutel: Uint8Array, doel: string) => hkdf(sha512, sleutel, undefined, utf8ToBytes(`babyfoon/1/${doel}`), L)

export const nieuwGeheim = () => bytesToHex(willekeurig(L))
export const nieuwId = () => bytesToHex(willekeurig(8))
/** De naam van de kamer op de server; daaruit valt het geheim niet terug te rekenen. */
export const kamerVan = (geheim: string) => bytesToHex(afgeleid(hexToBytes(geheim), 'kamer'))

/** Zes cijfers, elk even waarschijnlijk. */
export function nieuweCode() {
  for (;;) {
    const [a, b, c, d] = willekeurig(4)
    const n = ((a! << 24) | (b! << 16) | (c! << 8) | d!) >>> 0
    if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, '0')
  }
}
/** Alleen de eerste twee cijfers gaan naar de server, om de twee telefoons bij elkaar te brengen. */
export const koppelKamer = (code: string) => `koppel-${code.slice(0, 2)}`

export function sluit(sleutel: Uint8Array, van: Rol, inhoud: unknown) {
  const nonce = willekeurig(24)
  return bytesToHex(concatBytes(nonce, xchacha20poly1305(sleutel, nonce, utf8ToBytes(van)).encrypt(utf8ToBytes(JSON.stringify(inhoud)))))
}

/** Geeft null als het bericht niet van de ander komt of onderweg veranderd is. */
export function open(sleutel: Uint8Array, van: Rol, bericht: string): unknown {
  try {
    const bytes = hexToBytes(bericht)
    const tekst = xchacha20poly1305(sleutel, bytes.subarray(0, 24), utf8ToBytes(van)).decrypt(bytes.subarray(24))
    return JSON.parse(new TextDecoder().decode(tekst))
  } catch {
    return null
  }
}

export const berichtSleutel = (geheim: string) => afgeleid(hexToBytes(geheim), 'berichten')

/** Eén kant van CPace over ristretto255. */
export function begin(code: string) {
  const generator = ristretto255_hasher.hashToCurve(utf8ToBytes(code), { DST: 'babyfoon/1/cpace' })
  const punt = ristretto255.Point
  let geheimGetal = 0n
  while (geheimGetal === 0n) geheimGetal = punt.Fn.create(BigInt(`0x${bytesToHex(willekeurig(64))}`))
  const eigen = generator.multiply(geheimGetal).toHex()
  return {
    eigen,
    /** De gedeelde sleutels, of null als de ander onzin stuurt. */
    rond(rol: Rol, ander: string) {
      try {
        const p = punt.fromHex(ander)
        if (p.is0() || ander === eigen) return null
        const [ouder, baby] = rol === 'ouder' ? [eigen, ander] : [ander, eigen]
        const gedeeld = concatBytes(p.multiply(geheimGetal).toBytes(), utf8ToBytes(`|${ouder}|${baby}`))
        const bewijs = (wie: Rol) => bytesToHex(hmac(sha512, afgeleid(gedeeld, 'bewijs'), utf8ToBytes(wie)))
        return { bewijs, sleutel: afgeleid(gedeeld, 'overdracht') }
      } catch {
        return null
      }
    },
  }
}

export function gelijk(a: unknown, b: string) {
  if (typeof a !== 'string' || a.length !== b.length) return false
  let verschil = 0
  for (let i = 0; i < b.length; i++) verschil |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return verschil === 0
}

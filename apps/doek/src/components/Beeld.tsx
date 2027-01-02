import { Image, type ImageProps } from 'expo-image'
import { useState } from 'react'
import type { Kaart as K } from '../kaarten'

/** Sommige trailers hebben geen groot beeld bij YouTube; het kleinere is er altijd. */
export function Beeld({ kaart, ...rest }: Omit<ImageProps, 'source'> & { kaart: K }) {
  const [klein, setKlein] = useState(false)
  const uri = kaart.beeld && (klein ? kaart.beeld.replace('maxresdefault', 'hqdefault') : kaart.beeld)
  return <Image source={uri ? { uri } : undefined} contentFit="cover" cachePolicy="disk" recyclingKey={kaart.id} {...rest} onError={() => setKlein(true)} />
}

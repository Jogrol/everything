import { useOpening } from '@mini/shared/ui/Opening'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Verloop } from '../../components/Verloop'
import { MATEN, type MaatId } from '../../reken/verloop'

/** Het verloop van één tegel van Vandaag, tot en met de dag die daar stond. */
export default function Meting() {
  const { maat, dag } = useLocalSearchParams<{ maat: string; dag?: string }>()
  const router = useRouter()
  const { close, opening } = useOpening(() => (router.canGoBack() ? router.back() : router.replace('/')))
  return <Verloop begin={maat in MATEN ? (maat as MaatId) : 'rust'} tot={dag} opening={opening} sluit={close} />
}

import { Koppel } from '../components/Koppel'
import { Platenbak } from '../components/Platenbak'
import { useInlog } from '../spotify/inlog'

export default function Begin() {
  return useInlog().binnen ? <Platenbak /> : <Koppel />
}

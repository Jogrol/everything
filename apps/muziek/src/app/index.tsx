import { Bieb } from '../components/Bieb'
import { Koppel } from '../components/Koppel'
import { useInlog } from '../spotify/inlog'

export default function Begin() {
  return useInlog().binnen ? <Bieb /> : <Koppel />
}

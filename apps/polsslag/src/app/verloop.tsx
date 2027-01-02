import { Balk } from '../components/Balk'
import { Verloop } from '../components/Verloop'

const BALK = <Balk nu="/verloop" />

export default function VerloopScherm() {
  return <Verloop bar={BALK} />
}

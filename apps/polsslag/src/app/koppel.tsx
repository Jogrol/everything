import { useRouter } from 'expo-router'
import { Koppel } from '../components/Koppel'

/** Een nieuwe sleutel: je gegevens blijven staan. */
export default function Vernieuw() {
  const router = useRouter()
  return <Koppel klaar={() => router.dismissTo('/')} />
}

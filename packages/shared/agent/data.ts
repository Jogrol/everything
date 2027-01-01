import { getCollection, type Collection } from '../lib/collection'
import { initSession, session } from '../lib/session'
import type { Row } from '../lib/types'
import { Refusal } from './define'

/** De gegevens van het huishouden, net opgehaald: misschien veranderde Claude ze zojuist zelf via Thuis. */
export async function fresh<T extends Row>(table: string): Promise<Collection<T>> {
  await initSession()
  const { household } = session.get()
  if (!household) throw new Refusal('Log eerst één keer in, in de app.')
  const col = getCollection<T>(table, household.id)
  await col.refresh()
  return col
}

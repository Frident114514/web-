import { openDB, type DBSchema } from 'idb'
import type { Visit, Stamp, Media, Trip, Card, Snapshot } from '../domain/trips'
interface Schema extends DBSchema {
  visits: { key: string; value: Visit; indexes: { station: [string, number] } }
  stamps: { key: string; value: Stamp }
  trips: { key: string; value: Trip }
  media: { key: string; value: Media }
  cards: { key: string; value: Card }
}
function connect() {
  return openDB<Schema>('campus-wander', 1, {
    upgrade(db) {
      db.createObjectStore('visits', { keyPath: 'id' }).createIndex('station', ['tripId', 'index'], {
        unique: true,
      })
      db.createObjectStore('stamps', { keyPath: 'code' })
      for (const key of ['trips', 'media', 'cards'] as const)
        db.createObjectStore(key, { keyPath: 'id' })
    },
  })
}
let connection: ReturnType<typeof connect> | undefined
export function database() {
  return (connection ??= connect().catch((error) => {
    connection = undefined
    throw error
  }))
}
export async function getSnapshot(): Promise<Snapshot> {
  const tx = (await database()).transaction(['visits', 'trips', 'stamps', 'cards'])
  const [visits, trips, stamps, cards] = await Promise.all([
    tx.objectStore('visits').getAll(),
    tx.objectStore('trips').getAll(),
    tx.objectStore('stamps').getAll(),
    tx.objectStore('cards').getAll(),
    tx.done,
  ])
  return { visits, trips, stamps, cards }
}
export const readMedia = async (id: string) => (await database()).get('media', id)
export async function complete<T>(
  tx: { abort: () => void; done: Promise<unknown> },
  perform: () => Promise<T>,
) {
  // Observe transaction aborts even if the request fails before it can be awaited.
  const done = tx.done
  void done.catch(() => {})
  try {
    const result = await perform()
    await done
    return result
  } catch (error) {
    try {
      tx.abort()
    } catch {
      /* already closed */
    }
    await done.catch(() => {})
    throw error
  }
}

import { validRoute } from '../domain/campuses'
import { database, complete } from './db'
import { openTrip, type Trip } from '../domain/trips'
export async function saveTrip(trip: Trip) {
  const tx = (await database()).transaction('trips', 'readwrite')
  return complete(tx, async () => {
    const current = (await tx.store.getAll()).find(openTrip)
    if (
      (current && (current.id !== trip.id || current.revision !== trip.revision)) ||
      (!current && (trip.revision !== 0 || trip.status !== 'draft' || (await tx.store.get(trip.id))))
    )
      throw new Error('路线已在别处变动，请刷新后再试。')
    if (!validRoute(trip.codes)) throw new Error('路线中有跨校区、重复或未知地点。')
    if (current?.status === 'active') {
      if (trip.status !== 'ended' || trip.codes.join() !== current.codes.join())
        throw new Error('出发后不能调整站序。')
    } else if (
      trip.status !== 'draft' &&
      !(
        trip.status === 'active' &&
        trip.codes.length >= 2 &&
        current?.codes.join() === trip.codes.join()
      )
    )
      throw new Error('请先保存至少两个地点。')
    const saved = { ...trip, revision: trip.revision + 1 }
    await tx.store.put(saved)
    return saved
  })
}

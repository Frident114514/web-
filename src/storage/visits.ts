import { campusOf, validRoute } from '../domain/campuses'
import { database, complete } from './db'
import { resolveProgress, type Media, type Visit } from '../domain/trips'
export const findVisit = async (id: string) => (await database()).get('visits', id)
export async function commitVisit(visit: Visit, photo?: Media) {
  if (!campusOf(visit.code)) throw new Error('地点不存在。')
  const db = await database()
  const tx = db.transaction(['visits', 'trips', 'media', 'stamps'], 'readwrite')
  return complete(tx, async () => {
    const visits = tx.objectStore('visits')
    const saved = await visits.get(visit.id)
    if (saved) return saved
    if (visit.photo !== photo?.id || Boolean(visit.tripId) !== (visit.index !== undefined))
      throw new Error('记录不完整，请重新选择地点或照片。')
    if (visit.tripId) {
      const trips = tx.objectStore('trips')
      const trip = await trips.get(visit.tripId)
      if (trip?.status !== 'active' || !validRoute(trip.codes))
        throw new Error('这趟漫游已结束，请返回手账。')
      const progress = resolveProgress(trip, await visits.getAll())
      if (progress.count !== visit.index || progress.current !== visit.code)
        throw new Error('站次已更新，请回到路线查看当前站。')
      if (progress.count + 1 === trip.codes.length)
        await trips.put({
          ...trip,
          status: 'completed',
          endedAt: visit.time,
          revision: trip.revision + 1,
        })
    }
    if (photo) await tx.objectStore('media').add(photo)
    await visits.add(visit)
    const stamps = tx.objectStore('stamps')
    if (!(await stamps.get(visit.code)))
      await stamps.add({ code: visit.code, time: visit.time, visitId: visit.id })
    return visit
  })
}

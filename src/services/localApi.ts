import { commitVisit, findVisit } from '../storage/visits'
import type { Visit, Media } from '../domain/trips'
export { readMedia, getSnapshot } from '../storage/db'
export { saveTrip } from '../storage/trips'
export { saveSnapshot as archiveCard } from '../storage/cards'
export async function recordVisit(visit: Visit, photo?: Media) {
  try {
    return await commitVisit(visit, photo)
  } catch (error) {
    const result = await findVisit(visit.id).catch(() => undefined)
    if (result) return result
    throw error
  }
}

import type { Card, Media } from '../domain/trips'
import { database, complete } from './db'
export async function saveSnapshot(card: Card, image: Media) {
  const tx = (await database()).transaction(['cards', 'media', 'visits', 'trips'], 'readwrite')
  return complete(tx, async () => {
    const stored = await tx.objectStore('cards').get(card.id)
    if (stored) return stored
    const source =
      card.source === 'trip'
        ? await tx.objectStore('trips').get(card.sourceId)
        : await tx.objectStore('visits').get(card.sourceId)
    if (!source || ('status' in source && source.status !== 'completed') || card.image !== image.id)
      throw new Error('找不到可制卡的足迹或完整行程。')
    const codes = 'codes' in source ? source.codes : [source.code]
    if (card.stops.map((s) => s.code).join() !== codes.join())
      throw new Error('站序不一致，请返回后重试。')
    await tx.objectStore('media').add(image)
    await tx.objectStore('cards').add(card)
    return card
  })
}

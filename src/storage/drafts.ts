import { openDB, type DBSchema } from 'idb'
import { campusOf } from '../domain/campuses'
import type { Draft } from '../domain/community'
interface DraftBook extends DBSchema {
  drafts: { key: string; value: Draft & { scope: string } }
}
const database = () =>
  openDB<DraftBook>('wander-community-drafts', 1, {
    upgrade(db) {
      db.createObjectStore('drafts', { keyPath: 'id' })
    },
  })
async function withStore<T>(action: (db: Awaited<ReturnType<typeof database>>) => Promise<T>) {
  const db = await database()
  try {
    return await action(db)
  } finally {
    db.close()
  }
}
export function saveDraft(input: Draft, scope: string) {
  const { id, editing, title, content, revision, spot, location, category, campus } = input
  const photos = input.photos.map(({ id, blob }) => ({ id, blob }))
  const record = {
    id,
    editing,
    campus,
    category,
    scope,
    title,
    content,
    revision,
    spot,
    location,
    photos,
    topics: [...input.topics],
    updated: Date.now(),
  }
  return withStore((db) => db.put('drafts', record))
}
function normalize<T extends Draft>(d: T): T {
  return { ...d, category: d.category ?? 'DAILY', campus: campusOf(d.spot) || d.campus || '' }
}
export function getDraft(id: string, scope: string) {
  return withStore(async (db) => {
    const draft = await db.get('drafts', id)
    if (!draft || (draft.scope && draft.scope !== scope))
      throw new Error('此浏览器中找不到这份草稿，请检查登录账户。')
    return normalize(draft)
  })
}
export function listDrafts(scope: string) {
  return withStore(async (db) =>
    (await db.getAll('drafts'))
      .filter((d) => d.scope === scope || !d.scope)
      .map(normalize)
      .sort((a, b) => b.updated - a.updated),
  )
}
export function removeDraft(id: string) {
  return withStore((db) => db.delete('drafts', id))
}

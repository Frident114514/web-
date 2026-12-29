import { expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { createLocal } from '../../scripts/local'
import { migrate } from '../../scripts/migrations.mjs'
import { old, seed } from '../fixtures/v2/community'
import { getDraft, listDrafts, saveDraft } from '../../src/storage/drafts'
import { emptyDraft, type Post } from '../../src/domain/community'
it('0000 升级至 0005，旧查询兼容，原行、媒体顺序、版本和互动不变', async () => {
  const mf = await createLocal(false, 1)
  try {
    const db = await mf.getD1Database('DB')
    for (const q of seed) await db.prepare(q).run()
    const legacy = async () =>
      Promise.all(
        [
          'SELECT id,photos,revision,spot,hidden FROM posts ORDER BY id',
          'SELECT id,owner FROM pictures',
          'SELECT * FROM reactions',
          'SELECT id,content FROM comments',
          'SELECT profile,nickname FROM community_profile',
        ].map(async (q) => (await db.prepare(q).all()).results),
      )
    const snapshot = await legacy()
    await migrate(db, 1)
    expect(await legacy()).toEqual(snapshot)
    const get = async (path: string) => mf.dispatchFetch('http://localhost/api/community/posts' + path)
    const page = async (query: string) => ((await (await get(query)).json()) as { items: Post[] }).items
    expect(await page('')).toHaveLength(2)
    expect((await page('?campus=YUEHAI'))[0]).toMatchObject({
      id: old.id,
      photos: old.photos,
      category: 'DAILY',
      state: 'NONE',
      author: '听雨',
      publicId: null,
      campus: 'YUEHAI',
      comments: 1,
      saved: false,
      liked: false,
      mine: false,
      revision: 7,
    })
    expect((await page(''))[1]).toMatchObject({ id: old.plain, campus: '', location: '旧食堂' })
    const previous = await mf.dispatchFetch(
      'https://campus.example/api/community/posts?tab=saved&campus=YUEHAI',
      {
        headers: { 'oai-authenticated-user-id': 'b', cookie: 'sg_session=platform' },
      },
    )
    expect(await previous.json()).toMatchObject({
      items: [{ id: old.id, liked: true, saved: true, mine: false }],
    })
    expect(await page('?campus=LIHU')).toEqual([])
    expect((await get('/' + old.hidden)).status).toBe(404)
    // Rehearse reverting app reads and writes without a destructive schema downgrade.
    await db.prepare("UPDATE posts SET title='V2',revision=revision+1 WHERE id=?").bind(old.id).run()
    expect((await page(''))[0]).toMatchObject({ title: 'V2', revision: 8, campus: 'YUEHAI' })
  } finally {
    await mf.dispose()
  }
}, 25000)
it('旧草稿按账户隔离，升级与重存保留九图、站点和版本', async () => {
  const db = await openDB('wander-community-drafts', 1, {
    upgrade(db) {
      db.createObjectStore('drafts', { keyPath: 'id' })
    },
  })
  const photos = Array.from({ length: 9 }, () => ({ id: crypto.randomUUID() }))
  const item = {
    id: old.id,
    scope: 'a',
    revision: 7,
    editing: true,
    photos,
    content: '足迹',
    topics: ['花'],
    spot: 'SZU-YH-02',
    updated: 1,
  }
  await db.put('drafts', item)
  db.close()
  await expect(getDraft(item.id, 'b')).rejects.toThrow()
  expect(await listDrafts('b')).toEqual([])
  const upgraded = await getDraft(item.id, 'a')
  expect(upgraded).toMatchObject({ ...item, campus: 'YUEHAI', category: 'DAILY' })
  await saveDraft({ ...emptyDraft(), ...upgraded }, 'a')
  expect((await listDrafts('a'))[0]).toMatchObject({ revision: 7, photos, editing: true })
})

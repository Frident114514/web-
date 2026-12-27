import 'fake-indexeddb/auto'
import { expect, it, beforeEach, vi } from 'vitest'
import { database, getSnapshot } from '../../src/storage/db'
import { commitVisit } from '../../src/storage/visits'
import * as storage from '../../src/storage/visits'
import { recordVisit, saveTrip, archiveCard } from '../../src/services/localApi'
import { resolveProgress, startTrip, type Trip } from '../../src/domain/trips'
import { winter } from '../../src/domain/presets'
const v = { id: 'a', code: winter.codes[0], time: 12, mood: '', note: '风' }
const draft: Trip = { id: 'walk', ...winter, status: 'draft', revision: 0 }
const image = { id: 'pic', blob: new Blob(['abc']), width: 1, height: 1 }
beforeEach(async () => {
  const db = await database()
  for (const store of db.objectStoreNames) await db.clear(store)
})
it('同一操作可重放，独立重访保留第一枚章', async () => {
  await Promise.all([commitVisit(v), commitVisit(v)])
  await commitVisit({ ...v, id: 'again' })
  const snap = await getSnapshot()
  expect(snap.visits).toHaveLength(2)
  expect(snap.stamps).toEqual([{ code: v.code, time: v.time, visitId: v.id }])
})
it('写入完成后丢失回执，按操作主键查回', async () => {
  const original = storage.commitVisit
  vi.spyOn(storage, 'commitVisit').mockImplementationOnce(async (input) => {
    await original(input)
    throw Error('lost')
  })
  expect(await recordVisit(v)).toEqual(v)
  expect((await getSnapshot()).visits).toHaveLength(1)
  vi.restoreAllMocks()
})
it('独立足迹不推进路线，旧站和跳站都被拒绝', async () => {
  const t = await saveTrip(startTrip(await saveTrip(draft)))
  await commitVisit(v)
  expect(resolveProgress(t, (await getSnapshot()).visits).count).toBe(0)
  const first = { ...v, id: 'first', tripId: t.id, index: 0 }
  await expect(commitVisit({ ...first, index: 1, code: t.codes[1] })).rejects.toThrow()
  await commitVisit(first)
  await expect(commitVisit({ ...first, id: 'other' })).rejects.toThrow()
  await expect(saveTrip({ ...t, codes: [...t.codes].reverse() })).rejects.toThrow()
  await saveTrip({ ...t, status: 'ended' })
  await expect(commitVisit({ ...first, id: 'b', index: 1, code: t.codes[1] })).rejects.toThrow()
  expect((await getSnapshot()).visits).toHaveLength(2)
})
it('末站图片冲突，撤回完成状态与足迹，换图重试', async () => {
  const t = await saveTrip(startTrip(await saveTrip({ ...draft, codes: winter.codes.slice(0, 2) })))
  await commitVisit({ ...v, photo: image.id, tripId: t.id, index: 0 }, image)
  const last = { ...v, id: 'b', tripId: t.id, index: 1, code: t.codes[1] }
  await expect(commitVisit({ ...last, photo: image.id }, image)).rejects.toThrow()
  const snap = await getSnapshot()
  expect(snap.trips[0].status).toBe('active')
  expect(snap.visits).toHaveLength(1)
  expect(snap.stamps).toHaveLength(1)
  await commitVisit(last)
  expect((await getSnapshot()).trips[0].status).toBe('completed')
})
it('草稿不可制作路线卡，成图不会孤立写入', async () => {
  await saveTrip(draft)
  await expect(
    archiveCard(
      {
        id: 'b',
        source: 'trip',
        sourceId: draft.id,
        title: '',
        time: 2,
        greeting: '',
        stops: [],
        image: image.id,
      },
      image,
    ),
  ).rejects.toThrow()
  expect(await (await database()).count('media')).toBe(0)
})

it('禁止跨校区、无效和重复编号写入，原始草稿保持不变', async () => {
  const saved = await saveTrip(draft)
  for (const codes of [['SZU-LH-01', 'SZU-YH-02'], ['SZU-LH-01', 'SZU-LH-01'], ['SZU-YH-13']]) {
    await expect(saveTrip({ ...saved, codes })).rejects.toThrow()
    expect(() => startTrip({ ...saved, codes })).toThrow()
  }
  await expect(commitVisit({ ...v, code: 'SZU-LH-09' })).rejects.toThrow()
  expect((await getSnapshot()).trips).toEqual([saved])
})

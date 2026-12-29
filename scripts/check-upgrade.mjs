// Exercise both compiled Workers against one isolated D1 + R2 pair. No network or real accounts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { argv } from 'node:process'
import { createHash, randomUUID } from 'node:crypto'
import { Miniflare } from 'miniflare'
import { log } from 'node:console'
import { migrate } from './migrations.mjs'
const read = (file) => readFileSync(file, 'utf8')
const previous = read(argv[2]),
  current = read('dist/server/index.js')
const options = (script) => ({
  modules: true,
  script,
  compatibilityDate: '2025-12-01',
  d1Databases: ['DB'],
  r2Buckets: ['BUCKET'],
})
const mf = new Miniflare(options(previous))
const digest = (value) => createHash('sha256').update(value).digest('hex')
const image = new Uint8Array([255, 216, 255, 224, 0, 16, 255, 217])
async function request(path, method = 'GET', data, owner = 'demo-a') {
  const r = await mf.dispatchFetch('http://localhost/api/community/' + path, {
    method,
    headers: {
      'x-campus-action': 'community',
      'content-type': data === image ? 'image/jpeg' : 'application/json',
      'oai-authenticated-user-id': owner,
      cookie: 'sg_session=platform',
    },
    body: data === image ? image : JSON.stringify(data),
  })
  assert.equal(r.status, 200, path)
  return path.startsWith('media/') && method === 'GET' ? new Uint8Array(await r.arrayBuffer()) : r.json()
}
try {
  log('V2', digest(previous))
  log('V3', digest(current))
  const db = await mf.getD1Database('DB')
  await migrate(db, 0, 1)
  const media = randomUUID()
  const item = {
    id: randomUUID(),
    content: '合成升级样本',
    spot: 'SZU-YH-04',
    topics: ['旧版'],
    photos: [media],
  }
  const path = 'posts/' + item.id
  await request('me', 'PUT', { nickname: '校内甲' })
  await request('me', 'PUT', { nickname: '校内乙' }, 'demo-b')
  await request('media/' + media, 'PUT', image)
  await request('posts', 'POST', item)
  await request(path + '/comments', 'POST', { id: randomUUID(), content: '评论样本' }, 'demo-b')
  await request(path + '/save', 'PUT', undefined, 'demo-b')
  const check = async () => {
    const { items } = await request('posts?tab=saved', 'GET', undefined, 'demo-b')
    assert.equal(items.length, 1)
    assert.equal(items[0].id, item.id)
    assert.deepEqual(items[0].photos, [media])
    assert.equal(items[0].comments, 1)
    assert.equal(digest(await request('media/' + media)), digest(image))
    return items[0]
  }
  await check()
  log('V2 0000 synthetic post, comment, saved list, media OK')
  await migrate(db, 1)
  await mf.setOptions(options(current))
  const first = await check()
  assert.equal(first.campus, 'YUEHAI')
  assert.equal(first.category, 'DAILY')
  assert.equal((await request('inbox')).unread, 1)
  const newItem = { ...item, id: randomUUID(), spot: 'SZU-LH-04', category: 'LOST', photos: [] }
  await request('posts', 'POST', newItem)
  await request('posts/' + newItem.id + '/state', 'PUT', { state: 'CLOSED', revision: 1 })
  log('V3 0001..0005 data intact, inbox and LIHU closure OK')
  await mf.setOptions(options(previous))
  await check()
  await request(path, 'PUT', { ...item, title: '回退演练', revision: 1 })
  log('V2 application rollback on expanded schema with old post edit OK')
  await mf.setOptions(options(current))
  assert.equal((await check()).revision, 2)
  const { post } = await request('posts/' + newItem.id)
  assert.equal(post.state, 'CLOSED')
  assert.equal(post.campus, 'LIHU')
  log('V3 again, no repeated DDL, old media and comments intact, V3 status retained OK')
} finally {
  await mf.dispose()
}

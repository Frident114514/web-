import { randomUUID } from 'node:crypto'
import process from 'node:process'
import console from 'node:console'

import { Miniflare } from 'miniflare'
import { readFileSync } from 'node:fs'
import { migrate } from './migrations.mjs'
import assert from 'node:assert/strict'
const sample = JSON.parse(readFileSync('worker/examples.json', 'utf8'))[0]
const code = (s) => readFileSync(s, 'utf8')
const config = (script) => ({
  script,
  modules: true,
  d1Databases: ['DB'],
  r2Buckets: ['BUCKET'],
  compatibilityDate: '2025-12-01',
})
const mf = new Miniflare(config(code(process.argv[2]))),
  base = 'http://localhost/api/community/'
const app = code('dist/server/index.js')
async function send(actor, path, method = 'GET', body, status = 200) {
  const r = await mf.dispatchFetch(base + path, {
    method,
    headers: {
      'oai-authenticated-user-id': actor,
      cookie: 'sg_session=platform',
      'x-campus-action': 'community',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  assert.equal(r.status, status, path)
  return r.json()
}
try {
  const db = await mf.getD1Database('DB')
  await migrate(db)
  const id = randomUUID(),
    who = 'local-a'
  await send(who, 'me', 'PUT', { nickname: '测试甲' })
  await send(who, 'posts', 'POST', {
    id,
    content: '升级前的独立记录',
    photos: [],
    topics: [],
    category: 'LOST',
    campus: 'LIHU',
  })
  const saved = await send(who, 'posts/' + id)
  await mf.setOptions(config(app))
  const reads = await Promise.all([send('', 'posts'), send('', 'posts'), send(who, 'posts')])
  assert.ok(reads.every((x) => x.items[0].id === id))
  assert.deepEqual(await send(who, 'posts/' + id), saved)
  console.log('Preserved the original record and permission after concurrent initial reads')
  const path = 'posts/' + sample.id
  await send(who, path + '/like', 'PUT')
  await send(who, path + '/save', 'PUT')
  await send(who, path + '/comments', 'POST', { id: randomUUID(), content: '示例的本机评论' })
  const { post } = await send('local-b', path)
  assert.equal(post.likes, 1)
  assert.equal(post.comments, 1)
  assert.equal(post.mine, false)
  assert.equal(post.saved, false)
  assert.equal((await send(who, path)).post.saved, true)
  await send(who, path, 'DELETE', undefined, 403)
  for (const actor of ['local-b', 'local-c', 'local-d']) {
    await send(actor, 'me', 'PUT', { nickname: '测试人' })
    await send(actor, path + '/report', 'POST', { reason: '演示隐藏功能' })
  }
  await send('', path, 'GET', undefined, 404)
  await mf.setOptions(config(app))
  await send('', 'posts')
  await send('', path, 'GET', undefined, 404)
  assert.equal(
    (await (await mf.getD1Database('DB')).prepare('SELECT count(*) n FROM posts').first()).n,
    25,
  )
  assert.deepEqual(await send(who, 'posts/' + id), saved)
  console.log('Like, comment, saved-list isolation, owner check, three reports and cold restart OK')
  console.log('25 total rows including 1 prior post and 24 examples; hidden sample stayed hidden.')
} finally {
  await mf.dispose()
}

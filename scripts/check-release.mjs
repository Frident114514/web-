import { migrate } from './migrations.mjs'
import console from 'node:console'
import { Miniflare } from 'miniflare'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const script = await readFile('dist/server/index.js', 'utf8')
const denied =
  /wander_demo|localCommunity|\/Users\/|localhost:4517|127\.0\.0\.1:4517|Moment-Sync-week4|\.env\.local|test-results|今晚有人一起自习吗|留给自己看的草稿|appgprj_|这场紫色的花雨|原创验收样本|合成升级样本|清晨共读第|旧版归档/
assert.doesNotMatch(script, denied)
const instance = new Miniflare({
  script,
  modules: true,
  compatibilityDate: '2025-12-01',
  d1Databases: ['DB'],
  r2Buckets: ['BUCKET'],
})
const get = (path) => instance.dispatchFetch('https://campus.example' + path)
try {
  const db = await instance.getD1Database('DB')
  await migrate(db)
  let count = 0
  for (const file of await readdir('dist', { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const path = join(file.parentPath, file.name)
    if (path.startsWith('dist/server/')) continue
    assert.match(
      path,
      /^dist\/(assets\/[\w.-]+\.(js|css)|index\.html|api\/spots\.json|scenery\/(campus|campus-lihu|places|lihu\/0[1-8]|yuehai\/(0[1-9]|1[0-2]))\.webp|[\w.-]+\.(woff|svg|txt))$/,
    )
    const data = await readFile(path)
    if (/\.(js|html|json|txt|svg)$/.test(path)) assert.doesNotMatch(data.toString(), denied)
    const response = await get(path === 'dist/index.html' ? '/' : path.slice(4))
    assert.equal(response.status, 200, path)
    assert.ok(data.equals(new Uint8Array(await response.arrayBuffer())), path)
    count++
  }
  for (const path of [
    '/.openai/hosting.json',
    '/.git/config',
    '/server/index.js',
    '/docs/demo.md',
    '/api/community/media/missing',
  ]) {
    assert.equal((await get(path)).status, 404, path)
  }
  assert.deepEqual(await (await get('/api/community/me')).json(), {
    signedIn: false,
    nickname: '',
    profile: '',
    username: '',
  })
  const samples = JSON.parse(await readFile('worker/examples.json', 'utf8'))
  const first = () => get('/api/community/posts').then((r) => r.json())
  const [a, b] = await Promise.all([first(), first()])
  assert.deepEqual(a, b)
  const rest = await (await get('/api/community/posts?offset=12')).json()
  assert.equal(a.more, true)
  assert.equal(rest.more, false)
  const all = [...a.items, ...rest.items]
  assert.equal(all.length, 24)
  assert.deepEqual(
    all.map((p) => p.id),
    samples.map((p) => p.id),
  )
  for (const p of all) {
    assert.ok(p.title.startsWith('示例｜') && p.author.endsWith(' · 示例'))
    assert.ok(!p.mine && !p.publicId && !p.liked && !p.saved && !p.comments && !p.likes)
    for (const photo of p.photos) {
      const url = '/scenery/' + p.campus.toLowerCase() + '/' + photo.slice(-2) + '.webp'
      assert.equal((await get(url)).status, 200, url)
    }
  }
  for (const campus of ['LIHU', 'YUEHAI']) {
    for (const category of ['HELP', 'BUDDY', 'LOST', 'PHOTO', 'FOOD', 'DAILY']) {
      const { items } = await (
        await get('/api/community/posts?campus=' + campus + '&category=' + category)
      ).json()
      assert.equal(items.length, 2)
      assert.ok(items.every((p) => p.campus === campus && p.category === category))
      const states = ['HELP', 'BUDDY', 'LOST'].includes(category) ? ['OPEN', 'CLOSED'] : ['NONE', 'NONE']
      assert.deepEqual(
        items.map((p) => p.state),
        states,
      )
    }
  }
  for (const table of ['reactions', 'pictures', 'comments', 'inbox_reads', 'reports']) {
    assert.equal((await db.prepare('SELECT COUNT(*) n FROM ' + table).first()).n, 0)
  }
  console.log(
    count +
      ' assets identical. 24 labelled samples, 2 campuses x 6 boards x 2 posts. Anonymous viewer, no simulated engagements or login bypass.',
  )
  console.log('Worker SHA-256 ' + createHash('sha256').update(script).digest('hex'))
} finally {
  await instance.dispose()
}

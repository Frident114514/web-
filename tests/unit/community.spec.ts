import { afterAll, beforeAll, expect, it } from 'vitest'
import { createLocal } from '../../scripts/local'
import { validatePost, emptyDraft } from '../../src/domain/community'
let mf: Awaited<ReturnType<typeof createLocal>>
beforeAll(async () => {
  mf = await createLocal()
}, 25000)
afterAll(async () => {
  await mf?.dispose()
})
const cookies = new Map<string, string>()
async function authCookie(owner: string) {
  if (!owner) return ''
  const cached = cookies.get(owner)
  if (cached) return cached
  const username = 'u_' + owner.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16)
  const res = await mf.dispatchFetch('http://localhost/api/community/auth/register', {
    method: 'POST',
    headers: { 'x-campus-action': 'community', 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: 'Passw0rd!' }),
  })
  expect(res.status, 'register ' + owner).toBe(200)
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0]
  cookies.set(owner, cookie)
  return cookie
}
const request = async (owner: string, path: string, method = 'GET', body?: unknown) => {
  const cookie = await authCookie(owner)
  return mf.dispatchFetch('http://localhost/api/community/' + path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      'x-campus-action': 'community',
      'content-type': body instanceof Uint8Array ? 'image/jpeg' : 'application/json',
    },
    body: body instanceof Uint8Array ? body : body === undefined ? undefined : JSON.stringify(body),
  })
}
it('自由发帖允许无地点、无标题和纯图片，不能全空或十图', () => {
  const post = emptyDraft()
  expect(validatePost(post)).toBeTruthy()
  expect(validatePost({ ...post, content: '有自习搭子吗' })).toBe('')
  expect(validatePost({ ...post, photos: ['a'] })).toBe('')
  expect(validatePost({ ...post, photos: Array(10).fill('a') })).toBeTruthy()
})
it('两人共享，作者可修改删除，禁止匿名写入与越权', async () => {
  for (const user of ['a', 'b'])
    expect((await request(user, 'me', 'PUT', { nickname: '同学' + user })).status).toBe(200)
  const post = { ...emptyDraft(), content: '今晚自习吗' }
  const path = 'posts/' + post.id
  expect((await request('', 'posts', 'POST', post)).status).toBe(401)
  for (let i = 0; i < 2; i++) expect((await request('a', 'posts', 'POST', post)).status).toBe(200)
  const feed = (await (await request('b', 'posts')).json()) as { items: unknown[] }
  expect(feed.items).toHaveLength(1)
  expect(feed.items[0]).toMatchObject({ mine: false, content: post.content, spot: '' })
  const updated = { ...post, revision: 1, spot: 'SZU-YH-04' }
  expect((await request('b', path, 'PUT', updated)).status).toBe(403)
  expect((await request('b', path, 'DELETE')).status).toBe(403)
  expect((await request('a', path, 'PUT', updated)).status).toBe(200)
  expect((await request('a', path, 'PUT', updated)).status).toBe(409)
  expect((await request('a', path, 'PUT', { ...updated, spot: '', revision: 2 })).status).toBe(200)
  expect((await request('a', path, 'DELETE')).status).toBe(200)
  expect((await request('', path)).status).toBe(404)
})
it('上传归属及临时图保护，只有已发布图可读，删帖后不可读', async () => {
  const id = crypto.randomUUID(),
    path = 'media/' + id
  const bytes = new Uint8Array([255, 216, 255, 224, 0, 16, 255, 217])
  expect((await request('a', path, 'PUT', bytes)).status).toBe(200)
  expect((await request('', path)).status).toBe(404)
  const post = { ...emptyDraft(), photos: [id] }
  expect((await request('b', 'posts', 'POST', post)).status).toBe(400)
  expect((await request('a', 'posts', 'POST', post)).status).toBe(200)
  expect((await request('b', path)).status).toBe(200)
  await request('a', 'posts/' + post.id, 'DELETE')
  expect((await request('b', path)).status).toBe(404)
})

it('重复互动幂等，收藏及评论权限隔离，三个不同举报后隐藏图文', async () => {
  const post = emptyDraft()
  const media = 'media/' + crypto.randomUUID(),
    url = 'posts/' + post.id
  const pictureId = media.slice(6)
  await request('author', 'me', 'PUT', { nickname: '晚风' })
  await request('reader', 'me', 'PUT', { nickname: '新绿' })
  await request('author', media, 'PUT', new Uint8Array([255, 216, 255, 224, 0, 16, 255, 217]))
  expect((await request('author', 'posts', 'POST', { ...post, photos: [pictureId] })).status).toBe(200)
  for (let n = 0; n < 2; n++) {
    await request('reader', url + '/like', 'PUT')
    await request('reader', url + '/save', 'PUT')
  }
  const reply = { id: crypto.randomUUID(), content: '想去看看' }
  for (let n = 0; n < 2; n++) await request('reader', url + '/comments', 'POST', reply)
  expect((await request('author', url + '/comments/' + reply.id, 'DELETE')).status).toBe(403)
  expect((await request('', 'posts?tab=saved')).status).toBe(401)
  expect(await (await request('author', 'posts?tab=saved')).json()).toMatchObject({ items: [] })
  expect(await (await request('reader', 'posts?tab=saved')).json()).toMatchObject({
    items: [{ id: post.id, likes: 1, comments: 1, saved: true }],
  })
  for (const who of ['reader', 'reader', 'other'])
    await request(who, url + '/report', 'POST', { reason: '重复内容' })
  expect((await request('', url)).status).toBe(200)
  await request('third', url + '/report', 'POST', { reason: '重复内容' })
  expect((await request('', url)).status).toBe(404)
  expect((await request('', media)).status).toBe(404)
})

it('三类互助的办结和重开需要作者与版本匹配，普通帖不能办结', async () => {
  await request('host', 'me', 'PUT', { nickname: '楼主' })
  for (const category of ['HELP', 'LOST', 'BUDDY', 'FOOD']) {
    const p = { ...emptyDraft(), content: '借伞', category, campus: 'LIHU' }
    const url = 'posts/' + p.id
    expect((await request('host', 'posts', 'POST', p)).status).toBe(200)
    const change = (who: string, revision: number, state = 'CLOSED') =>
      request(who, url + '/state', 'PUT', { revision, state })
    expect((await change('', 1)).status).toBe(401)
    expect((await change('b', 1)).status).toBe(403)
    if (category === 'FOOD') {
      expect((await change('host', 1)).status).toBe(409)
      continue
    }
    const results = await Promise.all([change('host', 1), change('host', 1)])
    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    expect((await request('host', url, 'PUT', { ...p, revision: 1 })).status).toBe(409)
    expect((await change('host', 2, 'OPEN')).status).toBe(200)
    const page = await request('', 'posts?state=OPEN&campus=LIHU&category=' + category)
    expect(await page.json()).toMatchObject({ items: [{ id: p.id, state: 'OPEN', revision: 3 }] })
  }
})
it('校区地点严格校验，V2 请求可继续发帖和编辑', async () => {
  const post = {
    ...emptyDraft(),
    category: undefined,
    campus: undefined,
    content: '散步',
    spot: 'SZU-LH-04',
  }
  for (const override of [
    { spot: 'SZU-LH-09' },
    { campus: 'YUEHAI' },
    { location: '手写' },
    { category: 'INVALID' },
  ])
    expect((await request('host', 'posts', 'POST', { ...post, ...override })).status).toBe(400)
  expect((await request('host', 'posts', 'POST', post)).status).toBe(200)
  expect((await request('host', 'posts/' + post.id, 'PUT', { ...post, revision: 1 })).status).toBe(200)
  expect(await (await request('', 'posts/' + post.id)).json()).toMatchObject({
    post: { campus: 'LIHU', category: 'DAILY' },
  })
})
it('只可回复同帖一级可见评论，提醒去重、已读隔离、删除后不泄露', async () => {
  for (const user of ['writer', 'reader', 'third']) await request(user, 'me', 'PUT', { nickname: user })
  const publish = async () => {
    const p = { ...emptyDraft(), content: '下雨了' }
    await request('writer', 'posts', 'POST', p)
    return 'posts/' + p.id
  }
  const url = await publish(),
    other = await publish()
  const comment = (owner: string, post: string, parentId: string | null, id = crypto.randomUUID()) =>
    request(owner, post + '/comments', 'POST', { id, content: '打伞', parentId })
  const parent = crypto.randomUUID(),
    child = crypto.randomUUID()
  expect((await comment('reader', url, null, parent)).status).toBe(200)
  expect((await comment('writer', other, parent)).status).toBe(409)
  for (let i = 0; i < 2; i++) expect((await comment('writer', url, parent, child)).status).toBe(200)
  expect((await comment('third', url, child)).status).toBe(409)
  const inbox = async (who: string, mark = false) =>
    (await request(who, mark ? 'inbox/read' : 'inbox', mark ? 'PUT' : 'GET')).json()
  expect((await request('', 'inbox')).status).toBe(401)
  expect(await inbox('third', true)).toEqual({ items: [], unread: 0 })
  expect(await inbox('writer', true)).toMatchObject({ unread: 0, items: [{ id: parent }] })
  expect(await inbox('reader')).toMatchObject({ unread: 1, items: [{ id: child, isReply: true }] })
  await request('reader', url + '/comments/' + parent, 'DELETE')
  expect(await inbox('reader')).toEqual({ unread: 0, items: [] })
  expect(await (await request('', url)).json()).toMatchObject({
    replies: [{ parentAuthor: null, id: child }],
  })
  expect((await comment('third', url, parent)).status).toBe(409)
})
it('公开主页须自愿开启，关闭后旧地址失效，再开更换随机编号', async () => {
  const who = 'writer'
  const toggle = async (enabled: boolean) => {
    await request(who, 'me/public', 'PUT', { enabled })
    return ((await (await request(who, 'me')).json()) as { publicId: string }).publicId
  }
  const id = await toggle(true)
  expect(await (await request('', 'authors/' + id)).json()).toEqual({ nickname: 'writer' })
  const feed = await (await request('', 'posts?author=' + id)).text()
  expect(feed).not.toMatch(/"(owner|profile|scope)"/)
  expect(feed).toContain(id)
  expect(await toggle(false)).toBeNull()
  expect((await request('', 'authors/' + id)).status).toBe(404)
  expect(await toggle(true)).not.toBe(id)
})

it('隐藏的父评论不再可回、提醒不引用隐藏目标，旧提醒可定位到百条之外', async () => {
  const writer = 'firstReader',
    visitor = 'secondReader'
  for (const who of [writer, visitor]) await request(who, 'me', 'PUT', { nickname: who })
  const p = { ...emptyDraft(), content: '开放时间' }
  await request(writer, 'posts', 'POST', p)
  const url = 'posts/' + p.id
  const id = crypto.randomUUID()
  await request(visitor, url + '/comments', 'POST', { id, content: '早上九点' })
  const db = await mf.getD1Database('DB')
  const account = await db
    .prepare("SELECT 'acct:'||id owner FROM accounts WHERE username_key=?")
    .bind('u_firstreader')
    .first<{ owner: string }>()
  await db
    .prepare(
      `WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<101)
 INSERT INTO comments (id,post,owner,content,created)
 SELECT 'local-'||i,?1,?2,'更多留言',?3+i FROM n`,
    )
    .bind(p.id, account!.owner, Date.now())
    .run()
  const latest = await (await request('', url)).text()
  expect(latest).not.toContain(id)
  expect(await (await request('', url + '?comment=' + id)).text()).toContain(id)
  expect(await (await request(writer, 'inbox')).json()).toMatchObject({ unread: 1 })
  await db.prepare('UPDATE comments SET hidden=1 WHERE id=?').bind(id).run()
  expect(
    (
      await request(writer, url + '/comments', 'POST', {
        id: crypto.randomUUID(),
        parentId: id,
        content: '好的',
      })
    ).status,
  ).toBe(409)
  expect(await (await request(writer, 'inbox')).json()).toEqual({ items: [], unread: 0 })
  expect(await (await request('', url + '?comment=' + id)).text()).not.toContain(id)
})

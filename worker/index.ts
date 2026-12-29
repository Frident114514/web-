import {
  validatePost,
  isBoard,
  initialState,
  validKey,
  textLength,
  normalizeTopics,
  type Post,
  type Reply,
} from '../src/domain/community'
import { check, result, bodyOf, Problem, type Env } from './types'
import { campusOf, isCampus, directory } from '../src/domain/campuses'
import { inbox } from './inbox'
import { cleanup, picture } from './media'
import { authRoute, ownerOf, profileDigest } from './auth'
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
type RecordRow = Omit<Post, 'topics' | 'photos' | 'liked' | 'saved' | 'mine' | 'spot'> & {
  topics: string
  photos: string
  liked: number
  saved: number
  mine: number
  spot: string | null
}
function decodePost(row: RecordRow): Post {
  return {
    ...row,
    topics: JSON.parse(row.topics),
    photos: JSON.parse(row.photos),
    spot: row.spot || '',
    liked: !!row.liked,
    saved: !!row.saved,
    mine: !!row.mine,
  }
}
// V2 records have no campus column value. A validated linked spot takes precedence.
// Only the compiled directory is interpolated here. Query inputs are bound below.
const campusSQL = `CASE WHEN p.spot IN ('${directory.YUEHAI.join("','")}') THEN 'YUEHAI'
WHEN p.spot IN ('${directory.LIHU.join("','")}') THEN 'LIHU' ELSE coalesce(p.campus,'') END`
const selectPost = `SELECT ${campusSQL} campus,p.category,p.state,u.public_id publicId, p.id,p.title,p.content,p.topics,p.photos,p.spot,p.location,p.created,p.updated,p.revision,
 u.nickname author,p.owner=?1 mine,
 EXISTS(SELECT 1 FROM reactions WHERE post=p.id AND kind='like' AND owner=?1) liked,
 EXISTS(SELECT 1 FROM reactions WHERE post=p.id AND kind='save' AND owner=?1) saved,
 (SELECT count(*) FROM reactions WHERE post=p.id AND kind='like') likes,
 (SELECT count(*) FROM comments WHERE post=p.id AND hidden=0) comments
 FROM posts p JOIN community_profile u ON p.owner=u.owner WHERE p.hidden=0`
async function readPosts(env: Env, owner: string, params: URLSearchParams, id?: string) {
  const args: (number | string)[] = [owner]
  if (id) {
    const row = await env.DB.prepare(selectPost + ' AND p.id=?2')
      .bind(owner, id)
      .first<RecordRow>()
    check(row, '动态已删除或暂不可见。', 404)
    const focus = params.get('comment') || ''
    const replies = await env.DB.prepare(
      `SELECT c.id,c.content,c.created,c.owner=?1 mine,u.nickname author, c.parent_id parentId,pu.nickname parentAuthor
 FROM comments c JOIN community_profile u ON u.owner=c.owner
 LEFT JOIN comments parent ON parent.id=c.parent_id AND parent.post=c.post AND parent.hidden=0
 LEFT JOIN community_profile pu ON pu.owner=parent.owner
 WHERE c.post=?2 AND c.hidden=0 ORDER BY (c.id=?3) DESC,c.created DESC,c.id LIMIT 100`,
    )
      .bind(owner, id, focus)
      .all<Reply>()
    return result({
      post: decodePost(row),
      replies: replies.results.map((c) => ({ ...c, mine: !!c.mine })),
    })
  }
  const tab = params.get('tab')
  let filter = " AND NOT EXISTS(SELECT 1 FROM reports WHERE target=p.id AND kind='post' AND reporter=?1)"
  if (tab === 'mine' || tab === 'saved') {
    check(owner, '请先登录。', 401)
    filter +=
      tab === 'mine'
        ? ' AND p.owner=?1'
        : " AND EXISTS(SELECT 1 FROM reactions WHERE post=p.id AND owner=?1 AND kind='save')"
  }
  const category = params.get('category'),
    campus = params.get('campus'),
    state = params.get('state'),
    author = params.get('author')
  if (author) {
    check(validKey(author), '主页地址无效。')
    filter += ' AND u.public_id=?'
    args.push(author)
  }
  if (campus) {
    check(isCampus(campus), '校区无效。')
    filter += ' AND ' + campusSQL + '=?'
    args.push(campus)
  }
  if (category) {
    check(isBoard(category), '板块无效。')
    filter += ' AND p.category=?'
    args.push(category)
  }
  if (state) {
    check(state === 'OPEN' || state === 'CLOSED', '状态无效。')
    filter += ' AND p.state=?'
    args.push(state)
  }
  const spot = params.get('spot'),
    topic = params.get('topic'),
    q = params.get('q')?.trim()
  if (spot) {
    check(campusOf(spot) && (!campus || campusOf(spot) === campus), '校区与地点不一致。')
    filter += ' AND p.spot=?'
    args.push(spot)
  }
  if (topic) {
    filter += ' AND EXISTS(SELECT 1 FROM json_each(p.topics) WHERE value=?)'
    args.push(topic)
  }
  if (q) {
    check(textLength(q) <= 100, '搜索词最多 100 字。')
    filter +=
      " AND instr(lower(p.title||' '||p.content||' '||p.topics||' '||p.location||' '||u.nickname),lower(?))>0"
    args.push(q)
  }
  const sort = tab === 'hot' ? 'likes DESC,comments DESC,' : ''
  const offset = Number(params.get('offset') || 0)
  check(Number.isSafeInteger(offset) && offset >= 0)
  const rows = await env.DB.prepare(
    selectPost + filter + ' ORDER BY ' + sort + ' p.created DESC,p.id LIMIT 13 OFFSET ?',
  )
    .bind(...args, offset)
    .all<RecordRow>()
  return result({ items: rows.results.slice(0, 12).map(decodePost), more: rows.results.length > 12 })
}
async function save(request: Request, env: Env, owner: string, editId: string) {
  const input = await bodyOf(request)
  const id = editId || input.id
  check(validKey(id))
  check(
    Array.isArray(input.photos) &&
      input.photos.every(validKey) &&
      new Set(input.photos).size === input.photos.length,
  )
  const photos: string[] = input.photos
  check(Array.isArray(input.topics) && input.topics.every((t) => typeof t === 'string'))
  const topics = normalizeTopics(input.topics.join(' '))
  const title = text(input.title),
    content = text(input.content),
    spot = text(input.spot),
    location = text(input.location)
  const db = env.DB
  const prior = await db
    .prepare('SELECT owner,revision,photos,hidden,category,campus,spot FROM posts WHERE id=?')
    .bind(id)
    .first<{
      owner: string
      revision: number
      photos: string
      hidden: number
      category: string
      campus: string | null
      spot: string | null
    }>()
  if (prior) check(owner === prior.owner && !prior.hidden, '只能修改自己公开的动态。', 403)
  if (!editId && prior) return result({ id })
  if (editId) {
    check(prior, '没有这条动态。', 404)
    check(input.revision === prior.revision, '动态已在其他页面更新，请保留草稿后重新打开。', 409)
  }
  const category = input.category === undefined ? (prior?.category ?? 'DAILY') : input.category
  check(isBoard(category), '请选择有效板块。')
  check(!prior || category === prior.category, '已发布的动态不能更换板块。')
  const previous = prior?.campus || campusOf(prior?.spot || '')
  const selected = input.campus === undefined ? campusOf(spot) || previous : input.campus
  check(selected === '' || isCampus(selected), '请选择有效校区。')
  const campus = selected || campusOf(spot)
  const validation = validatePost({ title, content, spot, location, topics, photos, category, campus })
  check(!validation, validation)
  const list = JSON.stringify(photos)
  const owned = await db
    .prepare('SELECT count(*) n FROM pictures WHERE owner=? AND id IN (SELECT value FROM json_each(?))')
    .bind(owner, list)
    .first<{ n: number }>()
  check(owned?.n === photos.length, '部分图片不可用，请移除后重新选择。')
  const now = Date.now()
  const args = [
    title,
    content,
    JSON.stringify(topics),
    list,
    spot || null,
    location,
    now,
    campus || null,
  ]
  if (editId && prior) {
    const edited = await db
      .prepare(
        'UPDATE posts SET title=?,content=?,topics=?,photos=?,spot=?,location=?,updated=?,campus=?,revision=revision+1 WHERE id=? AND owner=? AND revision=? AND hidden=0',
      )
      .bind(...args, id, owner, prior.revision)
      .run()
    check(edited.meta.changes, '动态已变更，请重新打开。', 409)
  } else {
    await db
      .prepare(
        'INSERT INTO posts(title,content,topics,photos,spot,location,updated,campus,id,owner,created,category,state) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      )
      .bind(...args, id, owner, now, category, initialState(category))
      .run()
  }
  const old: string[] = prior ? JSON.parse(prior.photos) : []
  await cleanup(
    env,
    old.filter((i) => !photos.includes(i)),
  ).catch(() => {})
  return result({ id })
}
async function writeAccess(env: Env, owner: string) {
  check(owner, '请先登录再发布或互动。', 401)
  const bucket = Math.floor(Date.now() / 60000)
  const accepted = await env.DB.prepare(
    'INSERT INTO write_budget(owner,bucket,hits) VALUES(?,?,1) ON CONFLICT(owner,bucket) DO UPDATE SET hits=hits+1 WHERE hits<50',
  )
    .bind(owner, bucket)
    .run()
  check(accepted.meta.changes, '操作较频繁，请稍等一分钟。', 429)
  await env.DB.prepare('DELETE FROM write_budget WHERE bucket<?')
    .bind(bucket - 2)
    .run()
}
async function handle(request: Request, env: Env) {
  const url = new URL(request.url),
    method = request.method
  const path = url.pathname.slice('/api/community/'.length)
  const db = env.DB
  if (path.startsWith('auth/')) return authRoute(request, env, path, method)
  const owner = await ownerOf(request, env)
  if (method !== 'GET') {
    check(request.headers.get('x-campus-action') === 'community', '此请求无法提交。', 403)
    const origin = request.headers.get('origin')
    check(!origin || origin === url.origin, '请回到本站操作。', 403)
    await writeAccess(env, owner)
  }
  if ((path === 'inbox' && method === 'GET') || (path === 'inbox/read' && method === 'PUT'))
    return inbox(env, owner, method === 'PUT')
  if (path === 'me/public' && method === 'PUT') {
    const { enabled } = await bodyOf(request)
    check(typeof enabled === 'boolean')
    const changed = await db
      .prepare(
        'UPDATE community_profile SET public_id=CASE WHEN ?=1 THEN coalesce(public_id,?) ELSE NULL END WHERE owner=?',
      )
      .bind(+enabled, crypto.randomUUID(), owner)
      .run()
    check(changed.meta.changes, '请先设置昵称。')
    return result({ ok: true })
  }
  if (path === 'me') {
    if (!owner) return result({ signedIn: false, nickname: '', profile: '', username: '' })
    const row = await db
      .prepare('SELECT profile,nickname,public_id publicId FROM community_profile WHERE owner=?')
      .bind(owner)
      .first<{ profile: string; nickname: string; publicId: string | null }>()
    const account = owner.startsWith('acct:')
      ? await db
          .prepare('SELECT username FROM accounts WHERE id=?')
          .bind(owner.slice(5))
          .first<{ username: string }>()
      : null
    // Partition local drafts even before a visitor chooses a public nickname.
    const profile = row?.profile || (await profileDigest(owner))
    if (method === 'GET')
      return result({
        signedIn: true,
        nickname: row?.nickname || '',
        publicId: row?.publicId || null,
        profile,
        username: account?.username || '',
      })
    check(method === 'PUT', '请求方式不正确。', 405)
    const nickname = text((await bodyOf(request)).nickname)
    check(nickname && textLength(nickname) <= 16 && !/[\r\n]/.test(nickname), '昵称请填 1 到 16 个字。')
    await db
      .prepare(
        'INSERT INTO community_profile(owner,profile,nickname) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET nickname=excluded.nickname',
      )
      .bind(owner, profile, nickname)
      .run()
    return result({
      signedIn: true,
      nickname,
      profile,
      publicId: row?.publicId || null,
      username: account?.username || '',
    })
  }
  const [resource, id = '', action = '', child = ''] = path.split('/')
  if (resource === 'authors' && validKey(id) && method === 'GET') {
    const user = await db
      .prepare('SELECT nickname FROM community_profile WHERE public_id=?')
      .bind(id)
      .first()
    check(user, '该主页未开放。', 404)
    return result(user)
  }
  if (resource === 'media') return picture(request, env, owner, id)
  if (resource === 'posts' && method === 'GET' && !action)
    return readPosts(env, owner, url.searchParams, id)
  if (resource === 'posts' && ((method === 'POST' && !id) || (method === 'PUT' && !!id && !action))) {
    check(
      await db.prepare('SELECT 1 FROM community_profile WHERE owner=?').bind(owner).first(),
      '先设置公开昵称。',
    )
    return save(request, env, owner, id)
  }
  check(resource === 'posts' && validKey(id), '没有这条动态。', 404)
  const p = await db
    .prepare('SELECT owner,photos FROM posts WHERE id=? AND hidden=0')
    .bind(id)
    .first<{ owner: string; photos: string }>()
  check(p, '动态已删除或暂不可见。', 404)
  if (method === 'PUT' && action === 'state' && !child) {
    check(p.owner === owner, '只有作者可以处理这条动态。', 403)
    const { state, revision } = await bodyOf(request)
    check(state === 'OPEN' || state === 'CLOSED', '状态无效。')
    check(typeof revision === 'number' && Number.isInteger(revision))
    const updated = await db
      .prepare(
        "UPDATE posts SET state=?,revision=revision+1 WHERE id=? AND owner=? AND hidden=0 AND revision=? AND state<>'NONE' AND state<>?",
      )
      .bind(state, id, owner, revision, state)
      .run()
    check(updated.meta.changes, '状态已变化或不适用，请刷新后再试。', 409)
    return result({ state, revision: revision + 1 })
  }
  if (method === 'DELETE' && !action) {
    check(p.owner === owner, '只能删除自己的动态。', 403)
    await db.prepare('DELETE FROM posts WHERE id=? AND owner=?').bind(id, owner).run()
    await cleanup(env, JSON.parse(p.photos)).catch(() => {})
  } else if ((action === 'like' || action === 'save') && ['PUT', 'DELETE'].includes(method)) {
    await db
      .prepare(
        method === 'PUT'
          ? 'INSERT OR IGNORE INTO reactions(post,owner,kind) VALUES(?,?,?)'
          : 'DELETE FROM reactions WHERE post=? AND owner=? AND kind=?',
      )
      .bind(id, owner, action)
      .run()
  } else if (action === 'comments' && method === 'POST') {
    const input = await bodyOf(request)
    const content = text(input.content)
    check(
      textLength(content) > 0 && textLength(content) <= 300 && validKey(input.id),
      '请填写不超过 300 字的评论。',
    )
    check(
      await db.prepare('SELECT 1 FROM community_profile WHERE owner=?').bind(owner).first(),
      '请先设置公开昵称。',
    )
    const parent = input.parentId ?? null
    check(parent === null || validKey(parent), '回复目标无效。')
    // Same-post, visible, first-level parent. Validate at insert time too.
    const inserted = await db
      .prepare(
        `INSERT OR IGNORE INTO comments(id,post,owner,content,created,parent_id)
     SELECT ?1,?2,?3,?4,?5,?6 WHERE EXISTS(SELECT 1 FROM posts WHERE id=?2 AND hidden=0)
     AND (?6 IS NULL OR EXISTS(SELECT 1 FROM comments WHERE id=?6 AND post=?2 AND parent_id IS NULL AND hidden=0))`,
      )
      .bind(input.id, id, owner, content, Date.now(), parent)
      .run()
    if (!inserted.meta.changes)
      check(
        await db
          .prepare('SELECT 1 FROM comments WHERE id=? AND post=? AND owner=?')
          .bind(input.id, id, owner)
          .first(),
        '这条评论已不可回复。',
        409,
      )
  } else if (action === 'comments' && method === 'DELETE' && child) {
    const deleted = await db
      .prepare('DELETE FROM comments WHERE post=? AND id=? AND owner=?')
      .bind(id, child, owner)
      .run()
    check(deleted.meta.changes, '只能删除自己的评论。', 403)
  } else if (action === 'report' && method === 'POST') {
    const reason = text((await bodyOf(request)).reason)
    check(reason.length >= 2 && textLength(reason) <= 200, '举报原因请填写 2 到 200 个字。')
    const target = child || id,
      kind = child ? 'comment' : 'post'
    const writer = child
      ? (
          await db
            .prepare('SELECT owner FROM comments WHERE post=? AND id=?')
            .bind(id, child)
            .first<{ owner: string }>()
        )?.owner
      : p.owner
    check(writer && writer !== owner, '无法举报该内容。')
    await db
      .prepare('INSERT OR IGNORE INTO reports(target,kind,reporter,reason,created) VALUES(?,?,?,?,?)')
      .bind(target, kind, owner, reason, Date.now())
      .run()
    const table = child ? 'comments' : 'posts'
    await db
      .prepare(
        'UPDATE ' +
          table +
          ' SET hidden=1 WHERE id=? AND (SELECT count(*) FROM reports WHERE kind=? AND target=?)>=3',
      )
      .bind(target, kind, target)
      .run()
  } else throw new Problem(404, '没有找到这个操作。')
  return result({ ok: true })
}
export async function community(request: Request, env: Env) {
  try {
    return await handle(request, env)
  } catch (error) {
    if (error instanceof Problem) return result({ message: error.message }, error.status)
    return result({ message: '社区暂时不可用，请稍后重试。' }, 503)
  }
}

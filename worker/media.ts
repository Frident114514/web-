import { maxPhotoBytes, validKey } from '../src/domain/community'
import { check, readBody, result, type Env } from './types'
const key = (id: string) => 'community/' + id + '.jpg'
const referenced = 'SELECT 1 FROM posts p,json_each(p.photos) img WHERE img.value=?'
export async function picture(request: Request, env: Env, owner: string, id: string) {
  check(validKey(id), '图片不存在。', 404)
  if (request.method === 'GET') {
    const visible = await env.DB.prepare(referenced + ' AND p.hidden=0 LIMIT 1')
      .bind(id)
      .first()
    check(visible, '图片不再公开。', 404)
    const image = await env.BUCKET.get(key(id))
    check(image, '图片不存在。', 404)
    return new Response(image.body, {
      headers: {
        'content-type': 'image/jpeg',
        'x-content-type-options': 'nosniff',
        'cache-control': 'private, no-store',
        'content-security-policy': "default-src 'none'; sandbox",
      },
    })
  }
  check(request.method === 'PUT' && owner, '当前操作不可用。', 405)
  check(request.headers.get('content-type') === 'image/jpeg', '请用压缩后的 JPEG 图片。', 415)
  const buf = await readBody(request, maxPhotoBytes)
  check(
    buf[0] === 255 && buf[1] === 216 && buf[2] === 255 && buf.at(-2) === 255 && buf.at(-1) === 217,
    '图片损坏，请重新选择。',
  )
  const prior = await env.DB.prepare('SELECT owner FROM pictures WHERE id=?')
    .bind(id)
    .first<{ owner: string }>()
  if (prior) {
    check(prior.owner === owner, '请重新选择图片。', 403)
    return result({ id })
  }
  const used = await env.DB.prepare('SELECT count(*) n FROM pictures WHERE owner=? AND created>?')
    .bind(owner, Date.now() - 86400000)
    .first<{ n: number }>()
  check((used?.n ?? 0) < 100, '今天上传的图片较多，请明天再试。', 429)
  // Immutable keys prevent an upload retry from replacing a published image.
  const written = await env.BUCKET.put(key(id), buf.buffer, { onlyIf: { etagDoesNotMatch: '*' } })
  check(written, '正在保存同一张图片，请稍后重试。', 409)
  try {
    await env.DB.prepare('INSERT INTO pictures(id,owner,created) VALUES(?,?,?)')
      .bind(id, owner, Date.now())
      .run()
  } catch (e) {
    await env.BUCKET.delete(key(id))
    throw e
  }
  return result({ id })
}
export async function cleanup(env: Env, removed: string[] = []) {
  const stale = await env.DB.prepare(
    'SELECT id FROM pictures WHERE created<? AND NOT EXISTS(SELECT 1 FROM posts p,json_each(p.photos) img WHERE img.value=pictures.id) LIMIT 4',
  )
    .bind(Date.now() - 86400000)
    .all<{ id: string }>()
  const ids = [...new Set([...removed, ...stale.results.map((s) => s.id)])]
  for (const id of ids) {
    if (
      await env.DB.prepare(referenced + ' LIMIT 1')
        .bind(id)
        .first()
    )
      continue
    await env.BUCKET.delete(key(id))
    await env.DB.prepare('DELETE FROM pictures WHERE id=?').bind(id).run()
  }
}

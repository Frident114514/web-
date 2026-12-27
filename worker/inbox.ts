import { check, result, type Env } from './types'
import type { Notification } from '../src/domain/community'

// Match Moment Sync's comment/response split. Resolve visibility on read so
// removing a post or parent cannot leave its contents in an inbox snapshot.
const visible = ` FROM comments c JOIN posts p ON p.id=c.post AND p.hidden=0
 JOIN community_profile u ON u.owner=c.owner
 LEFT JOIN comments parent ON parent.id=c.parent_id AND parent.post=c.post AND parent.hidden=0
 LEFT JOIN inbox_reads r ON r.comment_id=c.id AND r.recipient=?1
 WHERE c.hidden=0 AND c.owner<>?1
 AND ( (c.parent_id IS NULL AND p.owner=?1) OR parent.owner=?1)
 AND NOT EXISTS(SELECT 1 FROM reports WHERE reporter=?1 AND ((kind='post' AND target=p.id) OR (kind='comment' AND target=c.id)))`
export async function inbox(env: Env, owner: string, mark = false) {
  check(owner, '请先登录。', 401)
  if (mark) {
    await env.DB.prepare(
      'INSERT OR IGNORE INTO inbox_reads(recipient,comment_id) SELECT ?1,c.id' +
        visible +
        ' AND r.comment_id IS NULL',
    )
      .bind(owner)
      .run()
  }
  const rows = await env.DB.prepare(
    `SELECT c.id,c.post,c.content,c.created,u.nickname author,substr(coalesce(nullif(p.title,''),nullif(p.content,''),'图片动态'),1,40) title, c.parent_id IS NOT NULL isReply,r.comment_id IS NULL unread` +
      visible +
      ' ORDER BY c.created DESC,c.id LIMIT 100',
  )
    .bind(owner)
    .all<Notification>()
  const count = await env.DB.prepare('SELECT count(*) n' + visible + ' AND r.comment_id IS NULL')
    .bind(owner)
    .first<{ n: number }>()
  return result({
    items: rows.results.map((n) => ({ ...n, unread: !!n.unread, isReply: !!n.isReply })),
    unread: count?.n || 0,
  })
}

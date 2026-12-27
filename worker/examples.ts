import examples from './examples.json'
import type { Env } from './types'

// Fixed, non-login authors. Nothing in a visitor's request contributes to this batch.
const prefix = 'sample:wall-31:'
const authorKey = (name: string) => prefix + name
let ready = false
export async function ensureExamples(db: Env['DB']) {
  if (ready) return
  const marker = await db
    .prepare('SELECT 1 FROM community_profile WHERE owner=?')
    .bind(authorKey(examples[0].author))
    .first()
  if (!marker) {
    const authors = [...new Set(examples.map((post) => post.author))]
    // D1 applies the profiles and posts atomically. Concurrent cold starts never
    // overwrite existing rows or undo a moderation decision.
    await db.batch([
      ...authors.map((name) =>
        db
          .prepare(
            'INSERT INTO community_profile(owner, profile, nickname) VALUES(?,?,?) ON CONFLICT(owner) DO NOTHING',
          )
          .bind(authorKey(name), authorKey(name), name + ' · 示例'),
      ),
      ...examples.map((p) =>
        db
          .prepare(
            `INSERT INTO posts(id,owner,title,content,topics,photos,spot,location,created,updated,campus,category,state)
         VALUES(?,?,?,?,?,?,?,'',?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
          )
          .bind(
            p.id,
            authorKey(p.author),
            p.title,
            p.content,
            JSON.stringify(p.topics),
            JSON.stringify(p.photos),
            p.spot,
            p.created,
            p.created,
            p.campus,
            p.category,
            p.state,
          ),
      ),
    ])
  }
  ready = true
}

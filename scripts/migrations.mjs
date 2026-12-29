import { readFileSync } from 'node:fs'
const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')).entries
// Local isolated databases only. Sites manages its own journal in production.
export async function migrate(db, from = 0, to = journal.length, persistent = false) {
  if (persistent)
    await db.prepare('CREATE TABLE IF NOT EXISTS local_migrations (tag TEXT PRIMARY KEY)').run()
  for (const entry of journal.slice(from, to)) {
    if (
      persistent &&
      (await db.prepare('SELECT 1 FROM local_migrations WHERE tag=?').bind(entry.tag).first())
    )
      continue
    const sql = readFileSync('drizzle/' + entry.tag + '.sql', 'utf8')
    const statements = sql.split('--> statement-breakpoint').map((stmt) => db.prepare(stmt.trim()))
    if (persistent)
      statements.push(db.prepare('INSERT INTO local_migrations(tag) VALUES(?)').bind(entry.tag))
    await db.batch(statements)
  }
}

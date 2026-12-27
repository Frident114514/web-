import { readFileSync } from 'node:fs'
const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')).entries
// Local isolated databases only. Sites manages its own journal in production.
export async function migrate(db, from = 0, to = journal.length) {
  for (const entry of journal.slice(from, to)) {
    const sql = readFileSync('drizzle/' + entry.tag + '.sql', 'utf8')
    for (const stmt of sql.split('--> statement-breakpoint')) await db.prepare(stmt.trim()).run()
  }
}

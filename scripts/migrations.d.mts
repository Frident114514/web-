import type { Miniflare } from 'miniflare'
export function migrate(
  db: Awaited<ReturnType<Miniflare['getD1Database']>>,
  from?: number,
  to?: number,
  persistent?: boolean,
): Promise<void>

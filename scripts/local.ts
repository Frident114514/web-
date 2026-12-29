import { migrate } from './migrations.mjs'
import { Miniflare } from 'miniflare'
import { readFileSync } from 'node:fs'
import type { PreviewServer, ViteDevServer } from 'vite'
import { build } from 'esbuild'
// Local emulator only. This file is never bundled into the deployed Worker.
export async function createLocal(compiled = false, migrations?: number, preview = false) {
  const script = compiled
    ? readFileSync('dist/server/index.js', 'utf8')
    : preview
      ? (
          await build({
            entryPoints: ['worker/site.ts'],
            bundle: true,
            write: false,
            format: 'esm',
            define: { FILES: '{}' },
          })
        ).outputFiles[0].text
      : (await build({ entryPoints: ['worker/index.ts'], bundle: true, write: false, format: 'esm' }))
          .outputFiles[0].text + '\nexport default {fetch:community};'
  const mf = new Miniflare({
    modules: true,
    script,
    compatibilityDate: '2025-12-01',
    d1Databases: ['DB'],
    r2Buckets: ['BUCKET'],
    ...(!compiled && preview ? { d1Persist: '.work/local-d1', r2Persist: '.work/local-r2' } : {}),
  })
  const db = await mf.getD1Database('DB')
  await migrate(db, 0, migrations, !compiled && preview)
  return mf
}
export function localCommunity(server: ViteDevServer | PreviewServer) {
  let setup: ReturnType<typeof createLocal> | undefined
  server.httpServer?.on('close', () => {
    void setup?.then((mf) => mf.dispose())
  })
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url || '/', 'http://' + req.headers.host)
    if (!url.pathname.startsWith('/api/community/')) return next()
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      res.writeHead(403).end()
      return
    }
    try {
      const mf = await (setup ??= createLocal(
        'preview' in server || !('moduleGraph' in server),
        undefined,
        true,
      ))
      const headers: Record<string, string> = {}
      for (const key of ['origin', 'content-type', 'x-campus-action', 'cookie'])
        if (typeof req.headers[key] === 'string') headers[key] = req.headers[key]
      const data: Buffer[] = []
      for await (const chunk of req) data.push(chunk)
      const response = await mf.dispatchFetch(url.href, {
        method: req.method,
        headers,
        body: data.length ? new Uint8Array(Buffer.concat(data)) : undefined,
      })
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (e) {
      next(e)
    }
  })
}

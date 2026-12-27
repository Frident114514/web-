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
  })
  const db = await mf.getD1Database('DB')
  await migrate(db, 0, migrations)
  return mf
}
export function localCommunity(server: ViteDevServer | PreviewServer) {
  let setup: ReturnType<typeof createLocal> | undefined
  server.httpServer?.on('close', () => {
    void setup?.then((mf) => mf.dispose())
  })
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url || '/', 'http://' + req.headers.host)
    if (!url.pathname.startsWith('/api/community/') && !url.pathname.endsWith('with-chatgpt'))
      return next()
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      res.writeHead(403).end()
      return
    }
    if (['/signin-with-chatgpt', '/signout-with-chatgpt'].includes(url.pathname)) {
      const target = url.searchParams.get('return_to') || '/'
      res.setHeader(
        'Set-Cookie',
        'wander_demo=' +
          (url.pathname.startsWith('/signin') ? crypto.randomUUID() : '') +
          '; HttpOnly; SameSite=Lax; Path=/',
      )
      res.writeHead(302, { Location: target.startsWith('/#/') ? target : '/' }).end()
      return
    }
    try {
      const mf = await (setup ??= createLocal(
        'preview' in server || !('moduleGraph' in server),
        undefined,
        true,
      ))
      const headers: Record<string, string> = {}
      for (const key of ['origin', 'content-type', 'x-campus-action'])
        if (typeof req.headers[key] === 'string') headers[key] = req.headers[key]
      const account = req.headers.cookie?.match(/(?:^|; *)wander_demo=([a-f0-9-]+)/)?.[1]
      if (account) headers['oai-authenticated-user-id'] = 'local-' + account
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

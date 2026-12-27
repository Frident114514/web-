import { community } from './index'
import { ensureExamples } from './examples'
import type { Env } from './types'
declare const FILES: Record<string, [string, string]>
export default {
  async fetch(request: Request, env: Env) {
    const path = new URL(request.url).pathname
    if (
      request.method === 'GET' &&
      (path === '/api/community/posts' || path.startsWith('/api/community/posts/'))
    ) {
      // A seeding failure must not prevent access to the existing community.
      await ensureExamples(env.DB).catch(() => console.warn('Sample posts unavailable'))
    }
    if (path.startsWith('/api/community/')) return community(request, env)
    const asset = FILES[path === '/' ? '/index.html' : path]
    if (!asset || !['GET', 'HEAD'].includes(request.method))
      return new Response('Not found', { status: 404 })
    const [mime, encoded] = asset
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
    return new Response(request.method === 'HEAD' ? null : bytes, {
      headers: {
        'Content-Type': mime,
        'Cache-Control': path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  },
}

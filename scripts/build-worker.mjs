import { build } from 'esbuild'
import { readFile, mkdir, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
const types = {
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff': 'font/woff',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain',
}
const files = {}
for (const file of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue
  const path = join(file.parentPath, file.name)
  const mime = types[extname(file.name)]
  if (!mime || path.startsWith('dist/server/')) throw Error('Unexpected published asset ' + path)
  files[path.slice(4)] = [mime, (await readFile(path)).toString('base64')]
}
await mkdir('dist/server', { recursive: true })
await build({
  entryPoints: ['worker/site.ts'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  minify: true,
  define: { FILES: JSON.stringify(files) },
  outfile: 'dist/server/index.js',
})

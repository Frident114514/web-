export interface Statement {
  bind(...args: (number | string | null)[]): Statement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}
export interface Env {
  DB: { prepare(sql: string): Statement; batch(queries: Statement[]): Promise<unknown> }
  BUCKET: {
    get(key: string): Promise<{ body: ReadableStream } | null>
    put(
      key: string,
      data: ArrayBuffer,
      options: { onlyIf: { etagDoesNotMatch: string } },
    ): Promise<unknown>
    delete(key: string): Promise<void>
  }
}
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function check(ok: unknown, message = '请求内容有误。', status = 400): asserts ok {
  if (!ok) throw new Problem(status, message)
}
export function result(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
export async function readBody(request: Request, limit: number) {
  const length = Number(request.headers.get('content-length'))
  check(length <= limit, '提交内容过大。', 413)
  const reader = request.body?.getReader()
  check(reader, '没有收到内容。')
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    check(size <= limit, '提交内容过大。', 413)
    chunks.push(value)
  }
  const joined = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    joined.set(chunk, offset)
    offset += chunk.length
  }
  return joined
}
export async function bodyOf(request: Request) {
  check(request.headers.get('content-type')?.startsWith('application/json'), '请提交 JSON。', 415)
  const bytes = await readBody(request, 32000)
  try {
    const data = JSON.parse(new TextDecoder().decode(bytes))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, unknown>
  } catch {
    /* A malformed payload is a client error. */
  }
  throw new Problem(400, '动态内容格式不正确。')
}

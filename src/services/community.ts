import { validKey, type Post, type Reply } from '../domain/community'
export async function api<T = void>(path: string, method = 'GET', data?: object): Promise<T> {
  const image = data instanceof Blob
  const res = await fetch('/api/community/' + path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
    headers:
      method === 'GET'
        ? {}
        : { 'x-campus-action': 'community', 'content-type': image ? 'image/jpeg' : 'application/json' },
    body: image ? data : JSON.stringify(data),
  }).catch(() => {
    throw new Error('网络连接中断，请检查网络后重试。')
  })
  const value = await res.json().catch(() => {
    throw new Error('社区未连接，请稍后重试。')
  })
  if (!res.ok) throw new Error(value.message || '提交失败，请重试。')
  return value
}
export async function postDetail(id: string, comment = '') {
  if (!validKey(id)) throw new Error('这条动态的地址无效。')
  return api<{ post: Post; replies: Reply[] }>(
    'posts/' + id + (validKey(comment) ? '?comment=' + comment : ''),
  )
}
export const setPostState = (p: Post) =>
  api('posts/' + p.id + '/state', 'PUT', {
    state: p.state === 'OPEN' ? 'CLOSED' : 'OPEN',
    revision: p.revision,
  })
export const signIn = (path: string) =>
  '/signin-with-chatgpt?return_to=' + encodeURIComponent('/#' + path)
export const dateLabel = (time: number) =>
  new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(time)
export const field = (value: unknown) => (typeof value === 'string' ? value : '')

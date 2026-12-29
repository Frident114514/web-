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
export interface AuthResult {
  signedIn: boolean
  nickname: string
  profile: string
  publicId?: string | null
  username?: string
}
interface RecoveryResult {
  recoveryCode: string
}
export const registerAccount = (username: string, password: string) =>
  api<AuthResult & RecoveryResult>('auth/register', 'POST', { username, password })
export const loginAccount = (username: string, password: string) =>
  api<AuthResult>('auth/login', 'POST', { username, password })
export const selectPlatform = () => api('auth/platform', 'POST', {})
export const logoutAccount = () => api('auth/logout', 'POST', {})
export const replaceRecoveryCode = (password: string) =>
  api<RecoveryResult>('auth/recovery', 'POST', { password })
export const resetPassword = (username: string, code: string, password: string) =>
  api<RecoveryResult>('auth/reset', 'POST', { username, code, password })
export const dateLabel = (time: number) =>
  new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(time)
export const field = (value: unknown) => (typeof value === 'string' ? value : '')

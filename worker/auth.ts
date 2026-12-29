import { bodyOf, check, Problem, result, type Env } from './types'

const ITERATIONS = 100000
const COOKIE = 'sg_session'
const SESSION_DAYS = 30

const encoder = new TextEncoder()

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function unhex(value: string) {
  const out = new Uint8Array(value.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16)
  return out
}

function same(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return hex(new Uint8Array(bytes))
}

async function derive(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  )
  return new Uint8Array(bits)
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const USERNAME = /^[A-Za-z0-9_\u4e00-\u9fa5]{3,20}$/

function validPassword(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 64 &&
    /[A-Za-z]/.test(value) &&
    /\d/.test(value)
  )
}

export async function profileDigest(owner: string) {
  return digest('wander-drafts/' + owner)
}

function readCookie(request: Request, name: string) {
  const raw = request.headers.get('cookie') || ''
  for (const part of raw.split(';')) {
    const at = part.indexOf('=')
    if (at < 0) continue
    if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim()
  }
  return ''
}

function cookieHeader(url: URL, token: string, maxAge: number) {
  const secure = url.protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`
}

function withCookie(response: Response, cookie: string) {
  response.headers.append('Set-Cookie', cookie)
  return response
}

async function budget(env: Env, key: string, limit: number) {
  const bucket = Math.floor(Date.now() / 60000)
  const accepted = await env.DB.prepare(
    'INSERT INTO write_budget(owner,bucket,hits) VALUES(?,?,1) ON CONFLICT(owner,bucket) DO UPDATE SET hits=hits+1 WHERE hits<?',
  )
    .bind(key, bucket, limit)
    .run()
  check(accepted.meta.changes, '操作较频繁，请稍等一分钟再试。', 429)
  await env.DB.prepare('DELETE FROM write_budget WHERE bucket<?')
    .bind(bucket - 2)
    .run()
}

async function createSession(env: Env, account: AccountRow, url: URL) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const now = Date.now()
  const expires = now + SESSION_DAYS * 24 * 3600 * 1000
  await env.DB.prepare('DELETE FROM sessions WHERE expires<?').bind(now).run()
  const inserted = await env.DB.prepare(
    "INSERT INTO sessions(token_hash,owner,created,expires) SELECT ?,'acct:'||id,?,? FROM accounts WHERE id=? AND hash=?",
  )
    .bind(await digest(token), now, expires, account.id, account.hash)
    .run()
  check(inserted.meta.changes, '密码已更新，请重新登录。', 409)
  return cookieHeader(url, token, SESSION_DAYS * 24 * 3600)
}

function newRecoveryCode() {
  return hex(crypto.getRandomValues(new Uint8Array(24)))
}

// Sites verifies the platform identity. A provider choice alone grants no access.
// Never fall through to another user after logout, expiry, or a password reset.
function hostedUser(request: Request) {
  const id = request.headers.get('oai-authenticated-user-id') || ''
  return id.startsWith('acct:') || id.startsWith('sample:') ? '' : id
}

export async function ownerOf(request: Request, env: Env) {
  const token = readCookie(request, COOKIE)
  if (token === 'platform') return hostedUser(request)
  if (!/^[a-f0-9]{64}$/.test(token)) return ''
  const row = await env.DB.prepare('SELECT owner,expires FROM sessions WHERE token_hash=?')
    .bind(await digest(token))
    .first<{ owner: string; expires: number }>()
  if (!row || row.expires < Date.now()) return ''
  return row.owner
}

type AccountRow = { id: string; username: string; salt: string; hash: string; recovery_hash?: string }

async function viewerFor(env: Env, account: AccountRow) {
  const owner = 'acct:' + account.id
  const profile = await env.DB.prepare(
    'SELECT nickname,public_id publicId FROM community_profile WHERE owner=?',
  )
    .bind(owner)
    .first<{ nickname: string; publicId: string | null }>()
  return {
    signedIn: true,
    nickname: profile?.nickname || '',
    publicId: profile?.publicId || null,
    profile: await profileDigest(owner),
    username: account.username,
  }
}

export async function authRoute(request: Request, env: Env, path: string, method: string) {
  const url = new URL(request.url)
  check(method === 'POST', '请求方式不正确。', 405)
  check(request.headers.get('x-campus-action') === 'community', '此请求无法提交。', 403)
  const origin = request.headers.get('origin')
  check(!origin || origin === url.origin, '请回到本站操作。', 403)
  const source = request.headers.get('cf-connecting-ip') || 'shared'
  const input = await bodyOf(request)
  const username = text(input.username)
  const key = username.toLowerCase()

  if (path === 'auth/platform') {
    check(hostedUser(request), '未完成 ChatGPT 登录，请重新选择登录方式。', 401)
    check(!(await ownerOf(request, env)).startsWith('acct:'), '请先退出当前站内账号。', 409)
    return withCookie(result({ ok: true }), cookieHeader(url, 'platform', SESSION_DAYS * 86400))
  }

  if (path === 'auth/register') {
    await budget(env, 'auth:register:source:' + source, 40)
    check(USERNAME.test(username), '用户名需为 3–20 位字母、数字、下划线或中文。')
    const password = input.password
    check(validPassword(password), '密码需为 8–64 位，并同时包含字母和数字。')
    const id = crypto.randomUUID()
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const hash = hex(await derive(password, salt))
    const recoveryCode = newRecoveryCode()
    const inserted = await env.DB.prepare(
      'INSERT INTO accounts(id,username,username_key,salt,hash,created,recovery_hash) VALUES(?,?,?,?,?,?,?) ON CONFLICT(username_key) DO NOTHING',
    )
      .bind(id, username, key, hex(salt), hash, Date.now(), await digest(recoveryCode))
      .run()
    check(inserted.meta.changes, '这个用户名已被注册，换一个试试。', 409)
    const account = { id, username, salt: hex(salt), hash }
    const cookie = await createSession(env, account, url)
    return withCookie(result({ ...(await viewerFor(env, account)), recoveryCode }), cookie)
  }

  if (path === 'auth/login') {
    const password = typeof input.password === 'string' ? input.password : ''
    check(
      USERNAME.test(username) && password.length > 0 && password.length <= 64,
      '账号或密码不正确。',
      401,
    )
    await budget(env, 'auth:login:source:' + source, 60)
    await budget(env, 'auth:login:user:' + key, 12)
    const account = await env.DB.prepare(
      'SELECT id,username,salt,hash FROM accounts WHERE username_key=?',
    )
      .bind(key)
      .first<AccountRow>()
    const candidate = await derive(password, unhex(account?.salt || '00'.repeat(16)))
    if (!account || !same(candidate, unhex(account.hash))) throw new Problem(401, '账号或密码不正确。')
    const cookie = await createSession(env, account, url)
    return withCookie(result(await viewerFor(env, account)), cookie)
  }

  if (path === 'auth/logout') {
    const token = readCookie(request, COOKIE)
    if (/^[a-f0-9]{64}$/.test(token))
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?')
        .bind(await digest(token))
        .run()
    return withCookie(result({ ok: true }), cookieHeader(url, '', 0))
  }

  if (path === 'auth/recovery') {
    const owner = await ownerOf(request, env)
    check(owner.startsWith('acct:'), '请先登录。', 401)
    await budget(env, 'auth:recovery:' + owner, 5)
    const account = await env.DB.prepare('SELECT id,username,salt,hash FROM accounts WHERE id=?')
      .bind(owner.slice(5))
      .first<AccountRow>()
    const password = input.password
    check(account && validPassword(password), '当前密码不正确。', 401)
    check(
      same(await derive(password, unhex(account.salt)), unhex(account.hash)),
      '当前密码不正确。',
      401,
    )
    const recoveryCode = newRecoveryCode()
    const updated = await env.DB.prepare('UPDATE accounts SET recovery_hash=? WHERE id=? AND hash=?')
      .bind(await digest(recoveryCode), account.id, account.hash)
      .run()
    check(updated.meta.changes, '密码已更新，请重新登录。', 409)
    return result({ recoveryCode })
  }

  if (path === 'auth/reset') {
    const code = text(input.code).toLowerCase()
    const password = input.password
    check(USERNAME.test(username) && /^[a-f0-9]{48}$/.test(code), '请填写用户名和完整恢复码。')
    check(validPassword(password), '密码需为 8–64 位，并同时包含字母和数字。')
    await budget(env, 'auth:reset:source:' + source, 20)
    await budget(env, 'auth:reset:user:' + key, 8)
    const codeHash = await digest(code)
    const account = await env.DB.prepare('SELECT id,recovery_hash FROM accounts WHERE username_key=?')
      .bind(key)
      .first<{ id: string; recovery_hash: string | null }>()
    const invalid = '用户名或恢复码不正确，或恢复码已被使用。'
    check(account?.recovery_hash && same(unhex(codeHash), unhex(account.recovery_hash)), invalid)
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const hash = await derive(password, salt)
    const recoveryCode = newRecoveryCode()
    // A conditional update consumes the old code once. The D1 trigger revokes old sessions.
    const updated = await env.DB.prepare(
      'UPDATE accounts SET salt=?,hash=?,recovery_hash=? WHERE id=? AND recovery_hash=?',
    )
      .bind(hex(salt), hex(hash), await digest(recoveryCode), account.id, codeHash)
      .run()
    check(updated.meta.changes, invalid)
    return result({ recoveryCode })
  }

  throw new Problem(404, '没有找到这个操作。')
}

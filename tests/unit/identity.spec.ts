import { afterAll, beforeAll, expect, it } from 'vitest'
import { createLocal } from '../../scripts/local'

let mf: Awaited<ReturnType<typeof createLocal>>
beforeAll(async () => {
  mf = await createLocal()
}, 25000)
afterAll(async () => {
  await mf?.dispose()
})
async function request(path: string, cookie = '', platform = '', body?: Record<string, string>) {
  return mf.dispatchFetch('https://campus.example/api/community/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      cookie,
      'oai-authenticated-user-id': platform,
      'x-campus-action': 'community',
      'content-type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}
const data = { username: '湖边同学', password: 'LocalOnly123' }
const token = (response: Awaited<ReturnType<typeof request>>) =>
  response.headers.get('set-cookie')?.split(';')[0] || ''

it('公开入口支持独立注册和重登，重名与错误密码有反馈', async () => {
  const res = await request('auth/register', '', '', data)
  expect(res.status).toBe(200)
  expect(res.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax; Path=\/; Max-Age=\d+; Secure/)
  const session = token(res)
  expect(await (await request('me', session)).json()).toMatchObject({
    signedIn: true,
    username: data.username,
  })
  expect((await request('auth/register', '', '', data)).status).toBe(409)
  expect((await request('auth/logout', session, '', {})).status).toBe(200)
  expect(await (await request('me', session, 'other')).json()).toMatchObject({ signedIn: false })
  expect((await request('auth/login', '', '', { ...data, password: 'OtherPassword2' })).status).toBe(401)
  const login = await request('auth/login', '', '', data)
  expect(login.status).toBe(200)
  expect(token(login)).not.toBe(session)
})
it('平台登录需要明确选择及平台身份，站内账号退出后保持游客身份', async () => {
  const platform = 'hosted-person'
  expect(await (await request('me', '', platform)).json()).toMatchObject({ signedIn: false })
  expect((await request('auth/platform', '', '', {})).status).toBe(401)
  const choice = await request('auth/platform', '', platform, {})
  expect(choice.status).toBe(200)
  const old = token(choice)
  expect(await (await request('me', old, '')).json()).toMatchObject({ signedIn: false })
  const original = (await (await request('me', old, platform)).json()) as { profile: string }
  expect(original).toMatchObject({ signedIn: true, username: '' })
  const account = await request('auth/register', old, platform, { ...data, username: '独立校友' })
  const session = token(account)
  const current = (await (await request('me', session, platform)).json()) as { profile: string }
  expect(current).toMatchObject({ signedIn: true, username: '独立校友' })
  expect(current.profile).not.toBe(original.profile)
  expect((await request('auth/platform', session, platform, {})).status).toBe(409)
  await request('auth/logout', session, platform, {})
  for (const key of ['', session])
    expect(await (await request('me', key, platform)).json()).toMatchObject({ signedIn: false })
})

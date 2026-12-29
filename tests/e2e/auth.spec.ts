import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { hit, noOverflow } from './helpers'
import { label, register } from './wall-helpers'

test('本机账号 · 注册、退出、登录、跨会话恢复和旧恢复码失效', async ({ page, browser, baseURL }) => {
  test.skip(!!process.env.WALK_URL, '在隔离数据库完成账号写入')
  const username = 'walk_' + randomUUID().slice(0, 8)
  const original = 'DemoPass2026!'
  const replacement = 'NewPass2026!'
  const second = await browser.newPage({ baseURL })
  const login = async (window: typeof page, password: string) => {
    await label(window, '用户名').fill(username)
    await label(window, '密码').fill(password)
    await window.getByRole('button', { name: '登录', exact: true }).click()
  }
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#@command:me')
    await hit(page, '登录 / 注册')
    await noOverflow(page)
    const recovery = await register(page, username)
    expect(recovery).toMatch(/^[a-f0-9]{48}$/)
    await expect(page).toHaveURL(/#\/me$/)
    await label(page, '公开昵称').fill('湖边小路')
    await hit(page, '保存昵称')
    await hit(page, '退出登录')
    await hit(page, '登录 / 注册')
    await login(page, 'WrongPass1')
    await expect(page.getByRole('alert')).toContainText('账号或密码不正确')
    await login(page, original)
    await expect(page.getByRole('heading', { name: '湖边小路' })).toBeVisible()

    await second.goto('./#/auth')
    await hit(second, '忘记密码')
    await label(second, '用户名').fill(username)
    await label(second, '恢复码').fill('0'.repeat(48))
    await label(second, '新密码').fill(replacement)
    await label(second, '确认新密码').fill(replacement)
    await hit(second, '重置密码')
    await expect(second.getByRole('alert')).toContainText('恢复码不正确')
    await label(second, '恢复码').fill(recovery)
    await hit(second, '重置密码')
    await expect(second.getByRole('heading', { name: '保存恢复码' })).toBeVisible()
    expect(await label(second, '恢复码').inputValue()).not.toBe(recovery)
    await hit(second, '已保存，去登录')
    await page.reload()
    await expect(page.getByRole('heading', { name: '游客' })).toBeVisible()
    await login(second, original)
    await expect(second.getByRole('alert')).toContainText('账号或密码不正确')
    await hit(second, '忘记密码')
    await label(second, '恢复码').fill(recovery)
    await label(second, '新密码').fill(replacement)
    await label(second, '确认新密码').fill(replacement)
    await hit(second, '重置密码')
    await expect(second.getByRole('alert')).toContainText('恢复码不正确')
    await hit(second, '返回登录')
    await login(second, replacement)
    await expect(second.getByRole('heading', { name: '湖边小路' })).toBeVisible()
    await hit(second, '更新恢复码')
    await label(second, '当前密码').fill(replacement)
    await hit(second, '生成新恢复码')
    await expect(second.getByRole('heading', { name: '保存恢复码' })).toBeVisible()
  } finally {
    await second.close()
  }
})

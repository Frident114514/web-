import { expect, type Page } from '@playwright/test'
import { hit } from './helpers'
export const label = (page: Page, name: string) => page.getByLabel(name, { exact: true })
export async function login(page: Page, nickname: string) {
  if (process.env.WALK_URL) throw new Error('模拟身份仅供本机测试')
  await page.goto('./#/me')
  await hit(page, '用 ChatGPT 登录')
  await label(page, '公开昵称').fill(nickname)
  await hit(page, '保存昵称')
  await expect(page.locator('.my-profile h2')).toHaveText(nickname)
}
export function writes(page: Page) {
  const changes: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/community/') && r.method() !== 'GET') changes.push(r.url())
  })
  return changes
}
export async function publish(page: Page, edit = false) {
  await hit(page, '预览动态')
  await hit(page, edit ? '保存公开修改' : '公开发布')
  await expect(page.locator('.interaction')).toBeVisible({ timeout: 12000 })
}
export async function erase(page: Page) {
  page.once('dialog', (d) => d.accept())
  await hit(page, '删除动态')
  await expect(page).toHaveURL(/#\/explore$/)
}

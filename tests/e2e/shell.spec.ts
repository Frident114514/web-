import { test, expect } from '@playwright/test'
import { boot, hit, counts } from './helpers'
test('主导航、刷新与无效深链接', async ({ page }) => {
  await boot(page)
  await counts(page, 0, 0)
  await hit(page, '自己选点')
  await hit(page, '我的路线')
  await expect(page.getByText('选一条路线出发')).toBeVisible()
  await hit(page, '手账')
  await expect(page.getByText('还没有足迹')).toBeVisible()
  await page.reload()
  await expect(page.getByText('还没有足迹')).toBeVisible()
  for (const url of ['visit/new?spot=bad', 'card/new?trip=bad', 'trip/bad', 'card/bad']) {
    await page.goto('./#/' + url)
    await expect(page.locator('.empty a')).toBeVisible()
  }
  await counts(page, 0, 0)
})
test('一次启动只取一次目录，失败可重试，图片丢失保留地点入口', async ({ page }) => {
  let attempts = 0
  await page.route('**/api/spots.json', (route) =>
    ++attempts === 1 ? route.fulfill({ status: 503 }) : route.continue(),
  )
  await page.route('**/scenery/*.webp', (route) => route.abort())
  await page.goto('./#/map?preview=1')
  await hit(page, '重新加载')
  await expect(page.locator('.map-unavailable')).toBeVisible()
  await expect(page.locator('.art').first()).toContainText('梅瀑')
  await hit(page, '自己选点')
  await hit(page, '我的路线')
  await hit(page, '地图')
  await hit(page, '汇星楼三角梅')
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(attempts).toBe(2)
})

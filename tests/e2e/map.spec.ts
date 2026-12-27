import { test, expect } from '@playwright/test'
import { boot, hit, button, counts, shot, noOverflow } from './helpers'
test('预览和联动，缩放时 SVG 端点保持对齐', async ({ page }) => {
  await boot(page)
  await shot(page, '01-desktop')
  await page.locator('.preview-item').nth(1).hover()
  await expect(page.locator('.pin.hot')).toHaveAttribute('data-code', 'SZU-YH-05')
  await button(page, '放大地图').click()
  await expect(page.locator('.campus-map')).toHaveClass(/zoomed/)
  await page.waitForFunction(() => document.querySelector('.artboard')!.getAnimations().length === 0)
  expect(
    await page.evaluate(() => {
      const line = document.querySelector<SVGPathElement>('.paths path')!
      const p = line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM()!)
      const box = document.querySelector('.pin[data-code="SZU-YH-05"]')!.getBoundingClientRect()
      return Math.hypot(box.left + box.width / 2 - p.x, box.top + box.height / 2 - p.y)
    }),
  ).toBeLessThan(2)
  await button(page, '回到全图').click()
  await hit(page, '自己选点')
  await hit(page, '建筑')
  await expect(page.locator('.options li')).toHaveCount(4)
  await hit(page, '校园生活')
  await expect(page.locator('.options li')).toHaveCount(2)
  await hit(page, '花木')
  await expect(page.locator('.options li')).toHaveCount(6)
  await counts(page, 0, 0)
})
for (const width of [390, 1440])
  test('选择全部地点 ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await boot(page)
    await hit(page, '自己选点')
    if (width === 390) {
      for (const name of ['汇元楼光影', '汇星楼三角梅']) {
        await page.getByRole('button', { name: /相邻地点.*汇星楼三角梅/ }).click()
        await page.locator('.pin-menu').getByText(name).click()
        await expect(page.getByRole('dialog', { name })).toBeVisible()
        await button(page, '关闭详情').click()
      }
    }
    const places = page.locator('.place')
    await expect(places).toHaveCount(12)
    for (const p of await places.all()) {
      const name = await p.locator('strong').innerText()
      await p.click()
      await expect(page.getByRole('dialog', { name })).toBeVisible()
      await button(page, '关闭详情').click()
    }
    await noOverflow(page)
  })
test('添加、重复定位、删除与重排，键盘和拖动一致', async ({ page }) => {
  await boot(page)
  await hit(page, '自己选点')
  await button(page, '加入路线汇星楼三角梅').click()
  await button(page, '定位站点汇星楼三角梅').click()
  await expect(button(page, '开始漫游')).toBeDisabled()
  await hit(page, '添加地点')
  await button(page, '加入路线异木棉大道').click()
  await page.locator('.explorer .primary').click()
  await expect(page.locator('.stop-list li')).toHaveCount(2)
  await button(page, '上移异木棉大道').press('Enter')
  const first = page.locator('.stop-list li').first()
  await expect(first).toContainText('异木棉大道')
  await page.locator('.grip').first().dragTo(page.locator('.grip').last())
  await expect(first).toContainText('汇星楼三角梅')
  await button(page, '移除异木棉大道').click()
  await expect(page.locator('.stop-list li')).toHaveCount(1)
  await expect(button(page, '开始漫游')).toBeDisabled()
  await page.reload()
  await expect(page.locator('.stop-list li')).toHaveCount(1)
})

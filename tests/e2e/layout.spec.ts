import { expect, test } from '@playwright/test'
import { boot, hit, noOverflow, shot, button } from './helpers'
for (const width of [390, 768, 1440]) {
  test.describe('响应式 ' + width, () => {
    test.use({
      viewport: { width, height: width === 390 ? 844 : width === 768 ? 1024 : 900 },
      isMobile: width < 900,
      hasTouch: width < 900,
    })
    test('中途刷新，可点击返回和打卡，面板可展开', async ({ page }) => {
      await boot(page)
      await noOverflow(page)
      await expect(button(page, '用这条路线')).toBeInViewport({ ratio: 0.97 })
      await hit(page, '用这条路线')
      await hit(page, '开始漫游')
      if (width < 900) await page.locator('.checkin').tap()
      else await page.locator('.checkin').click()
      await hit(page, '保存足迹')
      await expect(page.locator('.progress')).toContainText('1 / 3')
      await page.reload()
      await expect(page.locator('.stop-data h2')).toHaveText('异木棉大道')
      await expect(page.locator('.pin.current')).toBeInViewport()
      await expect(page.locator('.checkin')).toBeInViewport()
      await noOverflow(page)
      if (width === 390) await shot(page, '02-mobile')
      if (width < 900) {
        await button(page, '展开面板').tap()
        await expect(page.locator('.journey')).toBeVisible()
        await expect(page.locator('.pin.current')).toBeInViewport()
        await button(page, '收起面板').tap()
      }
      await hit(page, '手账')
      await hit(page, '制作明信片')
      await expect(page.locator('.proof img')).toBeVisible()
      await noOverflow(page)
      const back = button(page, '返回')
      await expect(back).toBeInViewport()
      await back.click()
      await expect(page.locator('.entry')).toBeVisible()
    })
  })
}
test('手柄接受触摸拖动，正文滑动不改序，减少动效后可打卡', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await boot(page)
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  await hit(page, '用这条路线')
  const session = await page.context().newCDPSession(page)
  async function swipe(selector: string, amount: number) {
    const source = page.locator(selector).last()
    await source.scrollIntoViewIfNeeded()
    const r = (await source.boundingBox())!
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 6; i++)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y + (amount * i) / 6 }],
      })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await swipe('.stop-list strong', -115)
  await expect(page.locator('.stop-list li').first()).toContainText('汇星楼')
  await swipe('.grip', -160)
  await expect(page.locator('.stop-list li').first()).toContainText('杜鹃山')
  await hit(page, '开始漫游')
  await swipe('.sheet-handle', -95)
  await expect(page.locator('.journey')).toBeVisible()
  await hit(page, '在这里打卡')
  await hit(page, '保存足迹')
  await expect(page.getByRole('status')).toContainText('杉红')
  await expect(page.locator('.progress')).toContainText('1 / 3')
})

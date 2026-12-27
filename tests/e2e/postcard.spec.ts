import { expect, test } from '@playwright/test'
import { archiveAndDownload, boot, counts, hit, solo, submit, button } from './helpers'
test('流程 B · 自备图和插画可切换，坏图和超长寄语有提示，只有本地读写', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith('http')) return
    const target = new URL(r.url())
    const crossOrigin = page.url() !== 'about:blank' && target.origin !== new URL(page.url()).origin
    // The public host may issue its own Cloudflare challenge on initial navigation.
    // Reject every application write, cross-origin request and any user content in a request.
    const hostingRequest =
      !!process.env.WALK_URL &&
      !crossOrigin &&
      target.pathname.startsWith('/cdn-cgi/challenge-platform/')
    const contentType = r.headers()['content-type'] || ''
    const body = r.postDataBuffer()
    const personal = ['这次留下一片红', '冬天的湖边', '收下这片红'].some(
      (text) => body?.includes(text) || r.url().includes(encodeURIComponent(text)),
    )
    if (
      crossOrigin ||
      (!hostingRequest && r.method() !== 'GET') ||
      personal ||
      /multipart|image\//.test(contentType) ||
      body?.includes(Buffer.from([255, 216, 255])) ||
      body?.includes('WEBP')
    ) {
      requests.push(
        hostingRequest ? '托管服务请求包含图片或测试内容' : r.method() + ' ' + target.pathname,
      )
    }
  })
  await boot(page)
  await solo(page)
  await page.locator('#note').fill('这次留下一片红')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({
    name: 'bad.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from([255, 216, 255, 9]),
  })
  await expect(page.getByRole('alert')).toContainText('无法解码')
  await input.setInputFiles({
    name: 'large.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  })
  await expect(page.getByRole('alert')).toContainText('超过')
  await expect(page.locator('#note')).toHaveValue('这次留下一片红')
  await input.setInputFiles('public/scenery/campus.webp')
  await expect(page.locator('.visual img')).toBeVisible()
  await submit(page)
  await expect(page.locator('.entry img')).toBeVisible()
  await page.reload()
  await expect(page.locator('.entry img')).toBeVisible()
  await hit(page, '制作明信片')
  await button(page, '杜鹃山落羽杉插画').click()
  await expect(page.locator('.proof img')).toBeVisible()
  await button(page, '杜鹃山落羽杉照片').click()
  await page.locator('#greeting').fill('落'.repeat(43))
  await expect(page.getByRole('alert')).toContainText('最多 42')
  await expect(button(page, '归档明信片')).toBeDisabled()
  await page.locator('#greeting').fill('冬天的湖边\n收下这片红')
  await archiveAndDownload(page)
  await counts(page, 1, 1)
  expect(requests).toEqual([])
})
test('竖图与横图按长边压缩，最大路线可制卡', async ({ page }) => {
  await boot(page)
  await hit(page, '自己选点')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const row of await page.locator('.options li').all()) {
    await row.locator('.icon').click()
    await expect(row.locator('.icon')).toHaveAttribute('aria-label', /定位站点/)
  }
  await page.locator('.explorer .primary').click()
  await hit(page, '开始漫游')
  for (let i = 0; i < 12; i++) {
    await hit(page, '在这里打卡')
    if (i < 2) {
      const png = await page.evaluate((landscape) => {
        const cv = document.createElement('canvas')
        cv.width = landscape ? 2300 : 740
        cv.height = landscape ? 740 : 2300
        const pen = cv.getContext('2d')!
        pen.fillStyle = '#adeabb'
        pen.fillRect(0, 0, cv.width, cv.height)
        return cv.toDataURL().split(',')[1]
      }, i === 0)
      await page
        .locator('input[type=file]')
        .setInputFiles({ name: 'demo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
      await expect(page.locator('.visual img')).toBeVisible()
      await expect
        .poll(() =>
          page
            .locator('.visual img')
            .evaluate((img: HTMLImageElement) => Math.max(img.naturalWidth, img.naturalHeight)),
        )
        .toBe(1600)
    }
    await submit(page)
  }
  await counts(page, 12, 12, '12/12')
  await hit(page, '制作路线明信片')
  await expect(page.locator('.choices button')).toHaveCount(14)
  await page.locator('#greeting').fill('云'.repeat(42))
  await archiveAndDownload(page)
  await counts(page, 12, 12, '12/12')
})

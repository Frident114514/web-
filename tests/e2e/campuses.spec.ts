import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { legacyJournal } from '../fixtures/v2/journal'
import { hit, button, shot, noOverflow, counts, archiveAndDownload, submit } from './helpers'
import { login, publish, label, writes, erase } from './wall-helpers'
const directory = JSON.parse(
  await readFile('public/api/spots.json', 'utf8'),
) as import('../../src/domain/spots').Spot[]

async function watchCardLabels(page: Page) {
  await page.evaluate(() => {
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      if (this.canvas.width === 900 && text.startsWith('深圳大学 · ')) {
        const right =
          this.textAlign === 'right'
            ? x
            : x + Math.min(this.measureText(text).width, maxWidth ?? Infinity)
        document.documentElement.dataset.postcard = JSON.stringify({ text, right })
      }
      original.apply(this, maxWidth === undefined ? [text, x, y] : [text, x, y, maxWidth])
    }
  })
}
async function checkCardLabel(page: Page, campus: string) {
  const value = await page.locator('html').getAttribute('data-postcard')
  const info = JSON.parse(value || '{}')
  expect(info.text).toBe('深圳大学 · ' + campus + '校区')
  expect(info.right).toBeLessThan(620)
}
async function alignment(page: Page) {
  await page.waitForFunction(() => document.querySelector('.artboard')!.getAnimations().length === 0)
  const distances = await page.evaluate(() => {
    const pins = [...document.querySelectorAll('.pin')].map((el) => el.getBoundingClientRect())
    return [...document.querySelectorAll<SVGPathElement>('.road')].flatMap((line, i) =>
      [0, line.getTotalLength()].map((value, j) => {
        const p = line.getPointAtLength(value).matrixTransform(line.getScreenCTM()!)
        const box = pins[i + j]
        return Math.hypot(box.left + box.width / 2 - p.x, box.top + box.height / 2 - p.y)
      }),
    )
  })
  expect(distances).toHaveLength(4)
  expect(Math.max(...distances)).toBeLessThan(2)
}
test('线上游客 · 丽湖八处与粤海十二处互切，缩放和路线对齐', async ({ page }) => {
  await page.goto('./#/map')
  await expect(page.locator('.place')).toHaveCount(12)
  await button(page, '放大地图').click()
  await button(page, '丽湖 8 处').press('Enter')
  await expect(page.locator('.place')).toHaveCount(8)
  await expect(page.locator('.campus-map')).not.toHaveClass(/zoomed/)
  await expect(page.locator('.map-image')).toHaveAttribute('alt', /丽湖/)
  await shot(page, '16-lihu-map')
  for (const s of directory.filter((s) => s.campus === 'LIHU')) {
    const item = page.locator('.place').filter({ hasText: s.name })
    await item.press('Enter')
    const dialog = page.getByRole('dialog', { name: s.name })
    await expect(dialog).toContainText(s.tip)
    await expect(dialog.locator('.art img')).toHaveJSProperty('src', new URL(s.art, page.url()).href)
    await expect
      .poll(() => dialog.locator('.art img').evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(512)
    await expect(dialog.getByText('发动态')).toHaveAttribute('href', new RegExp(s.code))
    await button(page, '关闭详情').click()
  }
  await hit(page, '推荐路线 · 湖畔暮色')
  await expect(page.locator('.preview-item')).toHaveCount(3)
  await alignment(page)
  await button(page, '放大地图').click()
  await alignment(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await hit(page, '自己选点')
  await noOverflow(page)
  await hit(page, '粤海 12 处')
  await expect(page.locator('.place')).toHaveCount(12)
  await page.goto('./#/map?campus=YUEHAI&spot=SZU-LH-04')
  await expect(page.getByRole('dialog', { name: '启明楼夕照' })).toBeVisible()
  await button(page, '关闭详情').click()
  await expect(button(page, '丽湖 8 处')).toHaveAttribute('aria-pressed', 'true')
})
test('线上游客 · 草稿换校区先确认，取消后恢复，邮戳分册 20、12、8', async ({ page }) => {
  await page.goto('./#/map')
  await button(page, '加入路线汇星楼三角梅').click()
  await expect(page.locator('.explorer .primary')).toContainText('1 站')
  await hit(page, '丽湖 8 处')
  await expect(page.locator('.paths path')).toHaveCount(0)
  page.once('dialog', (d) => d.dismiss())
  await button(page, '加入路线丽湖蓝花楹').click()
  await hit(page, '我的路线')
  await expect(page.locator('.stop-list')).toContainText('汇星楼三角梅')
  await hit(page, '添加地点')
  await hit(page, '丽湖 8 处')
  page.once('dialog', (d) => d.accept())
  await button(page, '加入路线丽湖蓝花楹').click()
  await expect(button(page, '定位站点丽湖蓝花楹')).toBeVisible()
  await hit(page, '我的路线')
  await expect(page.locator('.stop-list')).toContainText('丽湖蓝花楹')
  await expect(page.locator('.stop-list li')).toHaveCount(1)
  await hit(page, '手账')
  await hit(page, '邮戳')
  for (const [name, n] of [
    ['全部 20', 20],
    ['粤海 12', 12],
    ['丽湖 8', 8],
  ] as const) {
    await hit(page, name)
    await expect(page.locator('.stamp-cell')).toHaveCount(n)
  }
})
test.describe('隔离环境', () => {
  test.skip(!!process.env.WALK_URL, '仅供本机模拟账号和合成样本')
  test('V2 升级 · 保持 1/3 进度，丽湖独立记录、发布删除、旧卡哈希不变', async ({ page }) => {
    await page.route('**/legacy-fixture', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<html lang="zh"></html>' }),
    )
    await page.goto('./legacy-fixture')
    const digest = await page.evaluate(legacyJournal)
    await login(page, '小满')
    await hit(page, '地图')
    await counts(page, 1, 1, '1/3')
    await hit(page, '丽湖 8 处')
    await expect(page.locator('.options .icon')).toHaveCount(0)
    await expect(page.locator('.paths path')).toHaveCount(0)
    await hit(page, '丽湖蓝花楹')
    await hit(page, '记一笔')
    await submit(page)
    await counts(page, 2, 2, '1/3')
    await page.locator('.entry.selected').getByText('写成动态').click()
    await label(page, '动态正文').fill('花开时节')
    await publish(page)
    await erase(page)
    await counts(page, 2, 2, '1/3')
    await page.goto('./#/card/old-card')
    const event = page.waitForEvent('download')
    await hit(page, '下载明信片')
    const bytes = await readFile(await (await event).path())
    expect([...createHash('sha256').update(bytes).digest()]).toEqual(digest)
    await hit(page, '地图')
    await hit(page, '继续漫游')
    await expect(page.locator('.progress')).toContainText('1 / 3')
  })
  test('丽湖摄影帖到三站制卡，分享只带成图，取消不上传，删帖保留原卡', async ({
    page,
    browser,
    baseURL,
  }) => {
    const artist = await browser.newPage({ baseURL })
    try {
      await login(artist, '竹影')
      await hit(artist, '发布')
      await label(artist, '发布板块').selectOption('PHOTO')
      await label(artist, '地点方式').selectOption('spot')
      await label(artist, '关联校园地点').selectOption('SZU-LH-04')
      await label(artist, '动态正文').fill('启明楼晚霞')
      await label(artist, '添加照片').setInputFiles('public/scenery/lihu/04.webp')
      await expect(artist.locator('.attachment img')).toBeVisible()
      await publish(artist)
    } finally {
      await artist.close()
    }
    await login(page, '木棉')
    const changes = writes(page)
    await hit(page, '校园墙')
    await hit(page, '丽湖')
    await hit(page, '摄影风景')
    await hit(page, '筛选')
    await label(page, '按地点筛选').selectOption('SZU-LH-04')
    const source = page.locator('.post-tile').filter({ hasText: '启明楼晚霞' })
    await expect(source).toHaveCount(1)
    await source.click()
    await page.locator('.post-meta a').last().click()
    await expect(page.getByRole('dialog', { name: '启明楼夕照' })).toBeVisible()
    await button(page, '关闭详情').click()
    await hit(page, '推荐路线 · 湖畔暮色')
    await hit(page, '用这条路线')
    await hit(page, '开始漫游')
    for (let i = 0; i < 3; i++) {
      await hit(page, '在这里打卡')
      await submit(page)
      if (!i) {
        await expect(page.locator('.progress')).toContainText('1 / 3')
        await page.reload()
        await expect(page.locator('.progress')).toContainText('1 / 3')
      }
    }
    await watchCardLabels(page)
    await hit(page, '制作路线明信片')
    await expect(button(page, '归档明信片')).toBeEnabled()
    await checkCardLabel(page, '丽湖')
    await shot(page, '17-lihu-card')
    await archiveAndDownload(page)
    await counts(page, 3, 3, '3/3')
    const card = page.url()
    expect(changes).toEqual([])
    await hit(page, '分享成图')
    await expect(label(page, '动态正文')).toHaveValue('')
    await expect(label(page, '地点方式')).toHaveValue('none')
    await expect(page.locator('.attachment img')).toHaveCount(1)
    await hit(page, '预览动态')
    await hit(page, '手账')
    await expect(page.locator('.journal')).toBeVisible()
    expect(changes).toEqual([])
    await page.goto(card)
    await hit(page, '分享成图')
    await publish(page)
    await erase(page)
    await page.goto(card)
    await expect(page.getByText('下载明信片')).toBeVisible()
    await counts(page, 3, 3, '3/3')
  })
})
test('线上游客 · 粤海一站插画制卡独立归档', async ({ page }) => {
  await page.goto('./#/map?spot=SZU-YH-04')
  await hit(page, '记一笔')
  await submit(page)
  await watchCardLabels(page)
  await hit(page, '制作明信片')
  await expect(button(page, '归档明信片')).toBeEnabled()
  await checkCardLabel(page, '粤海')
  await shot(page, '18-yuehai-card')
  await archiveAndDownload(page)
})

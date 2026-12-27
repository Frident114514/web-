import { expect, test } from '@playwright/test'
import { button, hit, noOverflow, shot } from './helpers'
import { label, writes } from './wall-helpers'
import { readFileSync } from 'node:fs'
const samples: typeof import('../../worker/examples.json') = JSON.parse(
  readFileSync('worker/examples.json', 'utf8'),
)

test('线上游客 · 双校区六板块的示例帖、配图和地点可以打开', async ({ page }) => {
  const sent = writes(page)
  const sample = samples[0]
  await page.goto('./#/explore?q=' + encodeURIComponent('示例｜'))
  const tile = (id: string) => page.locator('.post-tile[href$="' + id + '"]')
  await expect(tile(sample.id)).toBeVisible()
  await button(page, '加载更多').click()
  for (const p of samples) {
    const link = tile(p.id)
    await expect(link).toContainText(p.title)
    await expect(link).toContainText(p.author + ' · 示例')
    if (p.photos.length) {
      await expect(link.locator('img')).toHaveJSProperty('naturalWidth', 512)
    }
  }
  await noOverflow(page)
  await tile(sample.id).click()
  await expect(page.locator('.post-body h1')).toHaveText(sample.title)
  await expect(page.locator('.gallery-main img')).toHaveJSProperty('naturalWidth', 512)
  await expect(button(page, '编辑')).toHaveCount(0)
  await page.locator('.post-meta a').last().click()
  await expect(page.getByRole('dialog', { name: '丽湖蓝花楹' })).toBeVisible()
  expect(sent).toEqual([])
})

test('校园墙加载中断，重试保留丽湖、失物招领、关键词与既有结果', async ({ page }) => {
  test.skip(!!process.env.WALK_URL, '故障注入只在本机执行')
  const url = './#/explore?campus=LIHU&category=LOST&q=' + encodeURIComponent('速写本')
  const failOnce = () => page.route('**/api/community/posts?*', (r) => r.abort(), { times: 1 })
  const alert = page.locator('.feed-status[role="alert"]')
  const tile = page.locator('.post-tile')
  await failOnce()
  await page.goto(url)
  await expect(alert).toContainText('网络连接中断')
  await expect(label(page, '搜索动态')).toHaveValue('速写本')
  await expect(button(page, '丽湖')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, '失物招领')).toHaveAttribute('aria-pressed', 'true')
  await shot(page, '23-wall-retry', false)
  await hit(page, '重新加载')
  await expect(tile).toHaveCount(1)
  await expect(tile).toContainText('借阅时落下一本速写本')
  await failOnce()
  await button(page, '刷新动态').click()
  await expect(alert).toContainText('网络连接中断')
  await expect(tile).toHaveCount(1)
  await hit(page, '重新加载')
  await expect(alert).toHaveCount(0)
  await expect(tile).toHaveCount(1)
  await expect(label(page, '搜索动态')).toHaveValue('速写本')
  await expect(tile).toContainText('借阅时落下一本速写本')
  await shot(page, '24-wall-recovered', false)
})

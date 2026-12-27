import { test, expect } from '@playwright/test'
import { hit, button, shot, noOverflow } from './helpers'
import { login, publish, label, writes } from './wall-helpers'
test('线上游客 · 首页和校区筛选、可选地点、草稿恢复', async ({ page }) => {
  const sent = writes(page)
  await page.goto('./')
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(page.locator('nav a')).toHaveText(['校园墙', '地图', '发布', '手账', '我的'])
  await hit(page, '丽湖')
  await hit(page, '找搭子')
  await hit(page, '只看进行中')
  await expect(page).toHaveURL(/state=OPEN/)
  await hit(page, '美食推荐')
  await expect(page).not.toHaveURL(/state=/)
  await hit(page, '发布')
  await expect(label(page, '发布校区')).toHaveValue('LIHU')
  await expect(label(page, '发布板块')).toHaveValue('FOOD')
  await label(page, '动态正文').fill('今天试了新菜')
  await label(page, '地点方式').selectOption('spot')
  await label(page, '关联校园地点').selectOption('SZU-LH-01')
  page.once('dialog', (d) => d.dismiss())
  await label(page, '发布校区').selectOption('YUEHAI')
  await expect(label(page, '关联校园地点')).toHaveValue('SZU-LH-01')
  page.once('dialog', (d) => d.accept())
  await label(page, '发布校区').selectOption('YUEHAI')
  await expect(label(page, '地点方式')).toHaveValue('none')
  await label(page, '地点方式').selectOption('custom')
  await label(page, '手写地点').fill('食堂二楼')
  await hit(page, '存草稿')
  await expect(page.getByText(/仅在本机/).first()).toBeVisible()
  await hit(page, '我的')
  await hit(page, '草稿')
  await page.locator('.resume-draft').click()
  await expect(label(page, '发布板块')).toHaveValue('FOOD')
  await expect(label(page, '发布校区')).toHaveValue('YUEHAI')
  await hit(page, '预览动态')
  await expect(page.locator('.preview-body')).toContainText('食堂二楼')
  expect(sent).toEqual([])
})
test('V3 互助闭环 · 两会话从失物帖到找回、重开和筛选', async ({ page, browser, baseURL }) => {
  test.skip(!!process.env.WALK_URL, '模拟账号仅在隔离环境使用')
  const b = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
  try {
    await login(page, '松子')
    await login(b, '海盐')
    await hit(page, '校园墙')
    await hit(page, '丽湖')
    await hit(page, '失物招领')
    await hit(page, '发动态')
    await expect(label(page, '发布板块')).toHaveValue('LOST')
    await expect(label(page, '发布校区')).toHaveValue('LIHU')
    await expect(label(page, '地点方式')).toHaveValue('none')
    await label(page, '标题').fill('有人看见一只墨绿色的水杯吗？')
    await label(page, '动态正文').fill('下午四点左右落在启明楼附近，杯盖上挂着一枚小松果。')
    await label(page, '话题').fill('寻物')
    await publish(page)
    await expect(page.locator('.post-meta .lucide-map-pin')).toHaveCount(0)
    await expect(page.locator('.status')).toHaveText('寻找中')
    const url = page.url()
    await hit(b, '校园墙')
    await hit(b, '丽湖')
    await hit(b, '失物招领')
    await hit(b, '只看进行中')

    await label(b, '搜索动态').fill('松果')
    await label(b, '搜索动态').press('Enter')
    await hit(b, '热门')
    await expect(b.locator('.post-tile')).toHaveCount(1)
    await noOverflow(b)
    await b.locator('.post-tile').click()
    await expect(b).toHaveURL(url)
    await expect(button(b, '标记已找回')).toHaveCount(0)
    await label(b, '评论内容').fill('我在一楼服务台看到一只，去看看吧。')
    await hit(b, '发表评论')
    await expect(b.locator('.reply')).toContainText('服务台')
    await hit(b, '返回')
    await expect(label(b, '搜索动态')).toHaveValue('松果')
    await expect(button(b, '热门')).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(page.locator('.reply')).toHaveCount(1)
    await shot(page, '13-lost-open')
    page.once('dialog', (d) => d.accept())
    await hit(page, '标记已找回')
    await expect(page.locator('.status')).toHaveText('已找回')
    await shot(page, '14-lost-closed')
    await button(b, '刷新动态').click()
    await expect(b.locator('.no-posts')).toBeVisible()
    await hit(b, '只看进行中')
    await expect(b.locator('.status')).toHaveText('已找回')
    await hit(page, '我的')
    await expect(page.locator('.post-tile .status')).toHaveText('已找回')
    await page.locator('.post-tile').click()
    page.once('dialog', (d) => d.accept())
    await hit(page, '重新打开')
    await expect(page.locator('.status')).toHaveText('寻找中')
    await expect(page.locator('.reply')).toHaveCount(1)
    await hit(page, '编辑')
    await expect(label(page, '发布板块')).toBeDisabled()
  } finally {
    await b.close()
  }
})
test('V3 分页 · 组合筛选跨两页无重漏，切换热度后仍能回到原帖', async ({ page }) => {
  test.skip(!!process.env.WALK_URL, '仅使用隔离数据')
  await login(page, '秋天的风')
  const tag = '晨读小组'
  const ids = []
  for (let i = 0; i < 14; i++) {
    const id = crypto.randomUUID()
    const res = await page.request.post('./api/community/posts', {
      headers: { 'x-campus-action': 'community' },
      data: {
        category: 'BUDDY',
        campus: i === 13 ? 'LIHU' : 'YUEHAI',
        topics: [tag],
        photos: [],
        content: '清晨共读第 ' + (i + 1) + ' 天',
        id,
      },
    })
    expect(res.status()).toBe(200)
    if (i < 13) ids.push(id)
  }
  await page.goto('./#/explore?campus=YUEHAI&category=BUDDY&state=OPEN&topic=' + encodeURIComponent(tag))
  for (const sort of ['最新', '热门']) {
    await hit(page, sort)
    await expect(page.locator('.post-tile')).toHaveCount(12)
    await hit(page, '加载更多')
    await expect(page.locator('.post-tile')).toHaveCount(13)
    const actual = await page
      .locator('.post-tile')
      .evaluateAll((els) => els.map((e) => e.getAttribute('href')!.split('/').pop()))
    expect(actual.sort()).toEqual([...ids].sort())
  }
  await page.locator('.post-tile').last().click()
  await hit(page, '返回')
  await expect(page.locator('.post-tile')).toHaveCount(13)
  await expect(button(page, '找搭子')).toHaveAttribute('aria-pressed', 'true')
})

test('V3 校园墙 · 六类图文、校区与状态标签在三种宽度均可读', async ({ page }) => {
  test.skip(!!process.env.WALK_URL, '仅在隔离数据库中生成示例')
  await login(page, '小茉')
  const headers = { 'x-campus-action': 'community' }
  const entries = [
    ['DAILY', 'YUEHAI', '下课路上的小确幸', '今天在文山湖边遇到两只晒太阳的小猫。', '', ''],
    ['FOOD', 'YUEHAI', '听山的糖水回来了', '晚饭后去买了红豆沙，甜度刚好。', 'SZU-YH-12', ''],
    [
      'HELP',
      'LIHU',
      '启明楼有可以借伞的地方吗？',
      '外面突然下雨了，想借一把伞回宿舍。',
      'SZU-LH-04',
      '',
    ],
    ['PHOTO', 'LIHU', '睡莲开了', '早晨的亲水台很安静。', 'SZU-LH-02', '02'],
    ['LOST', 'YUEHAI', '捡到一串钥匙', '傍晚在汇星楼附近捡到，已交给一楼值班老师。', 'SZU-YH-04', ''],
    ['BUDDY', 'LIHU', '晚风里走一走', '周五日落前，想约两三位同学到生态体育园散步。', 'SZU-LH-07', '07'],
    ['HELP', 'YUEHAI', '求推荐安静的自习室', '想找个有插座的靠窗座位，有推荐吗？', '', ''],
    ['PHOTO', 'LIHU', '这场紫色的花雨', '沿着林荫路慢慢走。', 'SZU-LH-01', '01'],
  ]
  for (const [category, campus, title, content, spot, art] of entries) {
    const photos: string[] = []
    if (art) {
      const data = await page.evaluate(async (code) => {
        const img = new Image()
        img.src = '/scenery/lihu/' + code + '.webp'
        await img.decode()
        const c = document.createElement('canvas')
        c.width = 512
        c.height = 512
        c.getContext('2d')!.drawImage(img, 0, 0)
        return c.toDataURL('image/jpeg').split(',')[1]
      }, art)
      const id = crypto.randomUUID()
      expect(
        (
          await page.request.put('./api/community/media/' + id, {
            headers: { ...headers, 'content-type': 'image/jpeg' },
            data: Buffer.from(data, 'base64'),
          })
        ).status(),
      ).toBe(200)
      photos.push(id)
    }
    const saved = await page.request.post('./api/community/posts', {
      headers,
      data: { id: crypto.randomUUID(), title, content, spot, category, campus, photos, topics: [] },
    })
    expect(saved.status()).toBe(200)
  }
  await page.goto('./')
  await expect(page.locator('.post-tile').first()).toContainText('这场紫色的花雨')
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.evaluate(() => document.fonts.ready)
    await noOverflow(page)
    await expect(page.locator('.post-tile .post-flags').first()).toContainText('摄影风景')
    await expect(page.locator('.post-tile .post-flags').nth(2)).toContainText('招募中')
    if (width !== 768) await shot(page, width === 1440 ? '12-campus-wall' : '19-mobile-wall', false)
  }
})

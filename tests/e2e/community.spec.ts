import { test, expect } from '@playwright/test'
import { hit, button, noOverflow, boot, submit, counts, shot } from './helpers'
const publicSite = !!process.env.WALK_URL
import { label, login, writes, publish, erase } from './wall-helpers'
test('线上游客 · 探索、预览、本机存取和删除草稿均不上传', async ({ page }) => {
  const changes = writes(page)
  const response = page.waitForResponse((r) => r.url().includes('/api/community/posts?'))
  await page.goto('./#/explore')
  expect((await response).status()).toBe(200)
  await expect(page.locator('.post-tile,.prompts').first()).toBeVisible()
  await noOverflow(page)
  await shot(page, '07-explore')
  await hit(page, '发动态')
  await label(page, '动态正文').fill('今天路过图书馆，发现春天藏在窗边。')
  await expect(label(page, '地点方式')).toHaveValue('none')
  await label(page, '话题').fill('随手拍 自习搭子')
  await hit(page, '存草稿')
  await expect(page.locator('.edit-note')).toContainText('仅在本机')
  await hit(page, '我的')
  await hit(page, '草稿')
  await page.locator('.resume-draft').click()
  await expect(label(page, '动态正文')).toHaveValue('今天路过图书馆，发现春天藏在窗边。')
  await hit(page, '预览动态')
  await expect(page.locator('.preview-body')).toContainText('#自习搭子')
  await expect(button(page, '登录后发布')).toBeVisible()
  await expect(page.locator('a[hidden]')).toHaveAttribute('href', /^\/signin-with-chatgpt\?return_to=/)
  await hit(page, '我的')
  await hit(page, '草稿')
  page.once('dialog', (d) => d.accept())
  await button(page, '删除草稿').click()
  await expect(page.locator('.draft-row')).toHaveCount(0)
  expect(changes).toEqual([])
})
test.describe('隔离的本机账号和数据库', () => {
  test.skip(publicSite, '不在正式站点创建测试账号或发帖')
  test('无地点文字帖 · 登录回跳、双用户读写、搜索、评论、收藏与举报', async ({
    page,
    browser,
    baseURL,
  }) => {
    const b = await browser.newPage({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    try {
      const text = '今晚有人一起自习吗？'
      await page.goto('./#/post/new')
      await label(page, '动态正文').fill(text)
      await hit(page, '预览动态')
      await hit(page, '登录后发布')
      await expect(page).toHaveURL(/draft=/)
      await expect(label(page, '动态正文')).toHaveValue(text)
      await label(page, '公开昵称').fill('湖畔同学')
      await hit(page, '预览动态')
      await button(page, '公开发布').evaluate((el: HTMLButtonElement) => {
        el.click()
        el.click()
      })
      await expect(page.locator('.detail .interaction')).toBeVisible()
      await expect(page.locator('.post-body .prose')).toHaveText(text)
      const url = page.url()
      await b.goto(url)
      await expect(b.locator('.post-body .prose')).toHaveText(text)
      await expect(b.getByText('编辑', { exact: true })).toHaveCount(0)
      await login(b, '一片木棉')
      await hit(b, '校园墙')
      await label(b, '搜索动态').fill('自习吗')
      await label(b, '搜索动态').press('Enter')
      await hit(b, '热门')
      await expect(b.locator('.post-tile')).toHaveCount(1)
      await b.locator('.post-tile').click()
      await b.getByRole('button', { name: /点赞/ }).click()
      await expect(b.getByText('已赞 1')).toBeVisible()
      await hit(b, '收藏')
      await expect(b.getByText('已收藏')).toBeVisible()
      await label(b, '评论内容').fill('我也想去！')
      await hit(b, '发表评论')
      await expect(b.locator('.reply')).toContainText('我也想去')
      await noOverflow(b)
      await hit(b, '返回')
      await expect(label(b, '搜索动态')).toHaveValue('自习吗')
      await expect(button(b, '热门')).toHaveAttribute('aria-pressed', 'true')
      await hit(b, '我的')
      await hit(b, '收藏')
      await expect(b.locator('.post-tile')).toContainText(text)
      await page.reload()
      await expect(page.locator('.reply')).toContainText('我也想去')
      await expect(button(page, '删除评论')).toHaveCount(0)
      await hit(page, '编辑')
      await label(page, '标题').fill('晚间自习')
      await label(page, '地点方式').selectOption('custom')
      await label(page, '手写地点').fill('靠窗的一排')
      await publish(page, true)
      expect(page.url()).toEqual(url)
      await expect(page.locator('.reply')).toContainText('我也想去')
      await b.locator('.post-tile').click()
      await expect(b.locator('.post-meta')).toContainText('靠窗的一排')
      b.once('dialog', (d) => d.accept())
      await hit(b, '删除评论')
      await expect(b.locator('.reply')).toHaveCount(0)
      await hit(b, '已赞 1')
      await expect(b.getByText('点赞 0')).toBeVisible()
      await hit(b, '已收藏')
      await expect(button(b, '收藏')).toBeVisible()
      b.once('dialog', (d) => d.accept('重复内容'))
      await hit(b, '举报')
      await expect(b).toHaveURL(/#\/explore$/)
      await expect(b.getByText('已收到举报')).toBeVisible()
      await erase(page)
      await b.goto(url)
      await expect(b.getByRole('alert')).toContainText('已删除')
    } finally {
      await b.close()
    }
  })
  test('九图 · 无文字、损坏及超限、离线上传重试、首图、键盘和横划', async ({ page }) => {
    await login(page, '南风')
    await page.setViewportSize({ width: 390, height: 844 })
    await hit(page, '发动态')
    const file = label(page, '添加照片')
    await file.setInputFiles({ name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') })
    await expect(page.getByRole('alert')).toContainText('格式')
    await file.setInputFiles(
      Array.from({ length: 10 }, (_, i) =>
        i === 1 ? 'public/scenery/places.webp' : 'public/scenery/campus.webp',
      ),
    )
    await expect(page.locator('.attachment')).toHaveCount(9, { timeout: 15000 })
    await expect(page.getByRole('alert')).toContainText('最多添加 9')
    const order = await page
      .locator('.attachment img')
      .evaluateAll((pics) => pics.map((p) => p.getAttribute('src')))
    await page.getByText('设封面').first().click()
    await expect(page.locator('.attachment img').first()).toHaveAttribute('src', order[1]!)
    await noOverflow(page)
    await hit(page, '预览动态')
    await page.route('**/api/community/media/*', (r) => r.abort(), { times: 1 })
    await hit(page, '公开发布')
    await expect(page.getByRole('alert')).toContainText('网络')
    await expect(page.locator('.proof-photos img')).toHaveCount(9)
    await hit(page, '公开发布')
    await expect(page.locator('.gallery-nav img')).toHaveCount(9, { timeout: 15000 })
    const first = await page.locator('.gallery-main img').getAttribute('src')
    await button(page, '查看大图').click()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('dialog')).toContainText('2 / 9')
    await page.keyboard.press('Escape')
    await page.locator('.gallery-main').evaluate((el) => {
      const send = (type: string, x: number) => {
        const touch = new Touch({ identifier: 1, target: el, clientX: x, clientY: 50 })
        el.dispatchEvent(
          new TouchEvent(type, { touches: [touch], changedTouches: [touch], bubbles: true }),
        )
      }
      send('touchstart', 10)
      send('touchend', 130)
    })
    await expect(page.locator('.gallery-main img')).toHaveAttribute('src', first!)
    await noOverflow(page)
    await hit(page, '编辑')
    await button(page, '移除第 1 张').click()
    await publish(page, true)
    await page.reload()
    await expect(page.locator('.gallery-nav img')).toHaveCount(8)
    expect((await page.request.get(first!)).status()).toBe(404)
    await erase(page)
  })
  test('足迹转帖 · 本机照片、位置双向关联、清除地点与删帖不改 1/3', async ({ page }) => {
    await login(page, '橘子汽水')
    const changes = writes(page)
    await boot(page)
    await hit(page, '用这条路线')
    await hit(page, '开始漫游')
    await hit(page, '在这里打卡')
    await page.locator('#note').fill('午后，阳光从花架上落下来。')
    await page.locator('input[type=file]').setInputFiles('public/scenery/campus.webp')
    await expect(page.getByText('更换照片')).toBeVisible()
    await submit(page)
    await expect(page.locator('.progress')).toContainText('1 / 3')
    await hit(page, '手账')
    await hit(page, '写成动态')
    await expect(label(page, '关联校园地点')).toHaveValue('SZU-YH-04')
    await expect(page.locator('.attachment img')).toBeVisible()
    await label(page, '标题').fill('藏在花影里的校园')
    await label(page, '话题').fill('随手拍 花开时分')
    await label(page, '动态正文').fill('阳光从花架上落下来，连匆匆走过的影子都沾了点粉。')
    await hit(page, '存草稿')
    await expect(page.locator('.edit-note')).toContainText('仅在本机')
    await shot(page, '08-editor')
    expect(changes).toEqual([])
    await publish(page)
    await shot(page, '09-detail')
    await page.locator('.post-meta a').last().click()
    await hit(page, '这里的动态')
    await expect(page.locator('.post-tile').filter({ hasText: '花影' })).toHaveCount(1)
    await page.locator('.post-tile').filter({ hasText: '花影' }).click()
    await hit(page, '编辑')
    await button(page, '清除地点').click()
    await publish(page, true)
    await expect(page.locator('.post-meta')).not.toContainText('汇星楼')
    await erase(page)
    await counts(page, 1, 1, '1/3')
    await hit(page, '手账')
    await expect(page.locator('.entry')).toContainText('午后，阳光从花架上落下来。')
    await hit(page, '我的')
    await hit(page, '草稿')
    await expect(page.locator('.draft-row')).toHaveCount(0)
  })
})

test('线上游客 · 390、768、1440 的浏览、自由撰写与个人页不溢出', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#/explore')
  await expect(page.locator('.post-tile,.prompts').first()).toBeVisible()
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 970 })
    await noOverflow(page)
    await expect(page.locator('nav a')).toHaveCount(5)
    await hit(page, '发动态')
    await expect(label(page, '动态正文')).toBeVisible()
    await noOverflow(page)
    await hit(page, '我的')
    await expect(page.locator('.my-profile')).toBeVisible()
    await noOverflow(page)
    await hit(page, '校园墙')
    await expect(page.locator('.post-tile,.prompts').first()).toBeVisible()
  }
})
test('本机 · 地点加载失败可写，返回保留筛选和滚动位置，草稿对另一账号不可见', async ({ page }) => {
  test.skip(publicSite, '仅使用本机数据')
  await page.route('**/api/spots.json', (r) => r.abort())
  await page.goto('./#/post/new')
  await expect(label(page, '动态正文')).toBeVisible()
  await page.unroute('**/api/spots.json')
  await login(page, '木棉树下')
  await hit(page, '发动态')
  await label(page, '动态正文').fill('留给自己看的草稿')
  page.once('dialog', (d) => d.dismiss())
  await hit(page, '地图')
  await expect(label(page, '动态正文')).toHaveValue('留给自己看的草稿')
  await hit(page, '存草稿')
  await expect(page.locator('.edit-note')).toBeVisible()
  await hit(page, '我的')
  await hit(page, '草稿')
  await expect(page.locator('.draft-row')).toHaveCount(1)
  const localId = await page.locator('.resume-draft').getAttribute('href')
  await hit(page, '退出登录')
  await expect(page.locator('.my-profile h2')).toHaveText('游客')
  await login(page, '另一位同学')
  await hit(page, '草稿')
  await expect(page.locator('.draft-row')).toHaveCount(0)
  await page.goto('./' + localId)
  await expect(page.getByRole('alert')).toContainText('找不到这份草稿')
  const tag = '漫游随笔'
  const entries = [
    '草坪上放风筝的同学越来越多了。',
    '下课啦，想去文山湖边走走。',
    '自习室还有空位吗？',
    '风吹过球场，树叶像小铃铛一样响。',
    '听山的糖水今天有供应。',
    '图书馆的窗边，好适合发呆。',
    '晚霞出现啦！',
    '谁拍到了今天的彩虹？',
    '有人一起去晨跑吗？',
    '给路边的小猫取了个名字。',
    '今天的荔枝有点甜。',
    '三角梅又开了。',
    '明天见。',
  ]
  for (const content of entries) {
    const result = await page.request.post('./api/community/posts', {
      headers: { 'x-campus-action': 'community' },
      data: { id: crypto.randomUUID(), content, photos: [], topics: [tag] },
    })
    expect(result.status()).toBe(200)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./#/explore?topic=' + encodeURIComponent(tag))
  await expect(page.locator('.post-tile')).toHaveCount(12)
  await hit(page, '加载更多')
  await expect(page.locator('.post-tile')).toHaveCount(13)
  await noOverflow(page)
  await expect(page.locator('.post-tile').first()).toContainText('明天见')
  const positions = await page
    .locator('.post-tile')
    .evaluateAll((elements) => elements.map((el) => (el as HTMLElement).offsetTop))
  expect(positions).toEqual([...positions].sort((a, b) => a - b))
  await page.evaluate(() => window.scrollTo(0, 0))
  if (process.env.WALK_SHOTS) {
    await expect(page.locator('.toast')).toHaveCount(0)
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll('.post-tile')).every((el) => !el.getAnimations().length),
    )
    await page.screenshot({ path: 'docs/screens/10-mobile-feed.png' })
  }
  const tile = page.locator('.post-tile').last()
  await tile.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(100)
  await tile.click()
  await expect(page.locator('.interaction')).toBeVisible()
  await hit(page, '返回')
  await expect(page.locator('.post-tile')).toHaveCount(13)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(before - 10)
  await expect(page.locator('.more-strip [aria-pressed=true]')).toContainText(tag)
})

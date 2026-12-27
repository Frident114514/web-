import { expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
export const hit = (page: Page, text: string) => page.getByText(text, { exact: true }).first().click()
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export async function boot(page: Page) {
  await page.goto('./#/map')
  await expect(page.locator('.place')).toHaveCount(12)
  await hit(page, '推荐路线 · 冬日三色')
  await expect(page.locator('.preview-item')).toHaveCount(3)
  await page.evaluate(() => document.fonts.ready)
}
export async function shot(page: Page, name: string, fullPage = true) {
  if (!process.env.WALK_SHOTS) return
  await page.mouse.move(0, 0)
  await page.waitForFunction(() => !document.querySelector('.toast'))
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1350)
  await page.screenshot({ path: 'docs/screens/' + name + '.png', fullPage })
}
export async function solo(page: Page) {
  await hit(page, '杜鹃山落羽杉')
  await hit(page, '记一笔')
  await expect(page.getByText('单独记录')).toBeVisible()
}
export async function submit(page: Page) {
  await hit(page, '保存足迹')
  await expect(page.locator('.visit')).toHaveCount(0)
}
export async function counts(page: Page, n: number, k: number, progress?: string) {
  const actual = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res) => {
      const r = indexedDB.open('campus-wander')
      r.onsuccess = () => res(r.result)
    })
    const all = (table: string) =>
      new Promise<Record<string, string>[]>((res) => {
        const q = db.transaction(table).objectStore(table).getAll()
        q.onsuccess = () => res(q.result)
      })
    const [visits, stamps, trips] = await Promise.all(['visits', 'stamps', 'trips'].map(all))
    const trip = trips[0]
    db.close()
    return [
      visits.length,
      stamps.length,
      trip ? visits.filter((v) => v.tripId === trip.id).length + '/' + trip.codes.length : null,
    ]
  })
  expect(actual).toEqual([n, k, progress ?? null])
}
export async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
export async function archiveAndDownload(page: Page) {
  const bytes = async () =>
    page.locator('.proof img').evaluate(async (image: HTMLImageElement) => {
      await image.decode()
      const b = await (await fetch(image.src)).blob()
      const base = await new Promise<string>((res) => {
        const r = new FileReader()
        r.onload = () => res(String(r.result))
        r.readAsDataURL(b)
      })
      return [image.naturalWidth, image.naturalHeight, base]
    })
  await expect(button(page, '归档明信片')).toBeEnabled()
  const preview = await bytes()
  expect(preview.slice(0, 2)).toEqual([900, 1200])
  await hit(page, '归档明信片')
  for (let i = 0; i < 2; i++) {
    const link = page.getByRole('link', { name: '下载明信片' })
    await expect(link).toBeVisible()
    const event = page.waitForEvent('download')
    await link.click()
    const download = await event
    const file = await readFile(await download.path())
    expect('data:image/jpeg;base64,' + file.toString('base64') === preview[2]).toBe(true)
    if (i === 0) {
      await hit(page, '回到明信片')
      await expect(page.locator('.gallery a').first()).toBeVisible()
      await page.reload()
      await page.locator('.gallery a').first().click()
    }
  }
}

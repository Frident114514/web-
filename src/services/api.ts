import { validateSpots } from '../domain/spots'
export * from './localApi'
export async function loadSpots() {
  const response = await fetch(import.meta.env.BASE_URL + 'api/spots.json')
  if (!response.ok) throw new Error('暂时无法读取校园地点，请检查网络后重试。')
  return validateSpots(await response.json())
}
export function explain(error: unknown) {
  if (error instanceof DOMException && error.name === 'QuotaExceededError')
    return '浏览器存储空间不足，请腾出空间再重试。'
  if (error instanceof Error && /[\u4e00-\u9fff]/.test(error.message)) return error.message
  return '保存失败，请检查浏览器存储权限和剩余空间，然后重试。'
}

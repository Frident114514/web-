import { allCodes, campusOf, type Campus } from './campuses'
import { categories, winter, lihuWalk } from './presets'
export interface Spot {
  campus: Campus
  code: string
  name: string
  category: (typeof categories)[number]
  stamp: string
  location: string
  tip: string
  x: number
  y: number
  tile: number
  art: string
  months: number[]
}
export function validateSpots(value: unknown): Spot[] {
  const bad = new Error('地点目录不完整，请重新加载。')
  if (!Array.isArray(value) || value.length !== allCodes.length) throw bad
  const codes = new Set<string>()
  for (const s of value) {
    if (
      !s ||
      !campusOf(s.code) ||
      campusOf(s.code) !== s.campus ||
      codes.has(s.code) ||
      !categories.includes(s.category) ||
      ![s.name, s.location, s.stamp, s.tip].every((v) => typeof v === 'string' && v.trim()) ||
      ![s.x, s.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) ||
      !Number.isInteger(s.tile) ||
      s.tile < 0 ||
      s.tile >= 12 ||
      s.art !==
        (s.campus === 'LIHU' ? 'scenery/lihu/' + s.code.slice(-2) + '.webp' : 'scenery/places.webp') ||
      !Array.isArray(s.months) ||
      !s.months.length ||
      !s.months.every((m: number) => Number.isInteger(m) && m >= 1 && m <= 12)
    )
      throw bad
    codes.add(s.code)
  }
  if (![...winter.codes, ...lihuWalk.codes].every((code) => codes.has(code))) throw bad
  return value
}
export function season(s: Spot) {
  return s.months.length === 12 ? '四季皆宜' : s.months.join('、') + ' 月'
}

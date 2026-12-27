import type { Spot } from './spots'

export const campuses = { YUEHAI: '粤海', LIHU: '丽湖' } as const
export type Campus = keyof typeof campuses
export const isCampus = (value: unknown): value is Campus => value === 'YUEHAI' || value === 'LIHU'
const codes = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => 'SZU-' + prefix + '-' + String(i + 1).padStart(2, '0'))
export const directory = { YUEHAI: codes('YH', 12), LIHU: codes('LH', 8) }
export const allCodes = Object.values(directory).flat()
export function campusOf(code?: string): Campus | '' {
  if (!code) return ''
  return directory.YUEHAI.includes(code) ? 'YUEHAI' : directory.LIHU.includes(code) ? 'LIHU' : ''
}
// Moment-Sync ed63115 campus-map.js: visible and collected are scoped to a campus.
export const spotsForCampus = (spots: Spot[], campus: Campus | '') =>
  campus ? spots.filter((s) => s.campus === campus) : spots
export function validRoute(codes: string[]) {
  const campus = campusOf(codes[0])
  return (
    !codes.length ||
    (!!campus &&
      new Set(codes).size === codes.length &&
      codes.every((code) => campusOf(code) === campus))
  )
}
export const campusMap = (campus: Campus) =>
  campus === 'LIHU' ? '/scenery/campus-lihu.webp' : '/scenery/campus.webp'

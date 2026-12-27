import { it, expect } from 'vitest'
import { wrapGreeting } from '../../src/services/postcard'
import { fitStops, groupNearbyPins } from '../../src/domain/map'
import { validateSpots } from '../../src/domain/spots'
import spots from '../../public/api/spots.json'
it('寄语分行不丢失文本，四行或超长内容不允许归档', () => {
  const measure = (v: string) => v.length * 32
  const text = '春'.repeat(42)
  expect(wrapGreeting(text, measure).join('')).toBe(text)
  expect(() => wrapGreeting(text + '超', measure)).toThrow()
  expect(() => wrapGreeting('1\n2\n3\n4', measure)).toThrow()
})
it('小屏合并相邻点，放大后可以分开，两站适配上限生效', () => {
  const all = validateSpots(spots)
  const pair = [all[3], all[6]]
  expect(groupNearbyPins(pair, 390, 1, 38)).toHaveLength(1)
  expect(groupNearbyPins(pair, 390, 2, 38)).toHaveLength(2)
  expect(fitStops(pair).zoom).toBe(2.5)
})

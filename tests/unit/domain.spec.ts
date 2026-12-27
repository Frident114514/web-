import { segment } from '../../src/domain/map'
import { sourceRect } from '../../src/domain/spotArt'
import { expect, it } from 'vitest'
import { addStop, moveStop, removeStop, startTrip } from '../../src/domain/trips'
import { validateSpots } from '../../src/domain/spots'
import spots from '../../public/api/spots.json'
it('双校区二十站有有效素材和坐标，坏目录被拒绝', () => {
  expect(validateSpots(spots)).toHaveLength(20)
  for (const change of [
    { x: 108 },
    { art: '' },
    { name: '' },
    { code: spots[3].code },
    { months: [13] },
  ]) {
    const copy = structuredClone(spots)
    Object.assign(copy[0], change)
    expect(() => validateSpots(copy)).toThrow()
  }
})
it('添加、移动和移除不修改原数组，单站不能出发', () => {
  const input = ['a', 'b']
  expect(addStop(input, 'a')).toEqual(input)
  expect(moveStop(addStop(input, 'c'), 2, 0)).toEqual(['c', 'a', 'b'])
  const codes = removeStop(input, 'b')
  expect(() => startTrip({ id: '1', title: '', revision: 1, codes, status: 'draft' })).toThrow()
  expect(input).toEqual(['a', 'b'])
})

it('丽湖整图取景，同尾号路线按实际坐标绘制', () => {
  const points = validateSpots(spots)
  const [a, b, c] = [15, 16, 14].map((i) => points[i])
  expect(sourceRect(a, 512, 512)).toEqual({ x: 0, y: 0, w: 512, h: 512 })
  expect(sourceRect(points[0], 400, 300)).toMatchObject({ w: 100, h: 100 })
  for (const [from, to] of [
    [a, b],
    [b, c],
  ]) {
    const d = segment(from, to)
    expect(d).toMatch(/^M/)
    expect(d).not.toContain(' S')
    expect(d).toContain(String(to.x * 10))
  }
})

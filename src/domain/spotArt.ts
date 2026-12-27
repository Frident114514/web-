import type { Spot } from './spots'
// Cover art is either one tile of the Yuehai atlas, or a whole Lihu illustration.
export function sourceRect(s: Spot, width: number, height: number) {
  if (s.campus === 'LIHU') return { x: 0, y: 0, w: width, h: height }
  const w = width / 4,
    h = height / 3
  return { x: (s.tile % 4) * w, y: Math.floor(s.tile / 4) * h, w, h }
}

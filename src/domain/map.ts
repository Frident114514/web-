import type { Spot } from './spots'
export function projectSpot(s: Spot, size: number, zoom: number) {
  return { x: (s.x * size * zoom) / 100, y: (s.y * size * zoom) / 100 }
}
export function groupNearbyPins(spots: Spot[], size: number, zoom: number, diameter: number) {
  const groups: Spot[][] = []
  for (const spot of spots) {
    const at = projectSpot(spot, size, zoom)
    const near = groups.find(([other]) => {
      const p = projectSpot(other, size, zoom)
      return Math.hypot(at.x - p.x, at.y - p.y) < diameter + 3
    })
    if (near) near.push(spot)
    else groups.push([spot])
  }
  return groups
}
export function fitStops(spots: Spot[]) {
  if (spots.length < 2) return { x: 50, y: 50, zoom: 1 }
  const xs = spots.map((s) => s.x),
    ys = spots.map((s) => s.y)
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
    zoom: Math.max(1, Math.min(2.5, 76 / span)),
  }
}
// Curves are defined on the same 1000-unit artboard as the pin anchors.
export function segment(a: Spot, b: Spot) {
  const key = a.code + '/' + b.code
  if (key === 'SZU-YH-04/SZU-YH-05') return 'M270 220 C294 355 534 206 564 337 S663 388 750 440'
  if (key === 'SZU-YH-05/SZU-YH-03') return 'M750 440 C862 538 665 531 680 659 S603 745 550 810'
  const x = a.x * 10,
    y = a.y * 10,
    u = b.x * 10,
    v = b.y * 10
  const dx = (u - x) * 0.38,
    dy = (v - y) * 0.38
  const points = [x + dx + dy * 0.48, y + dy - dx * 0.48, u - dx - dy * 0.48, v - dy + dx * 0.48].map(
    (n) => Math.max(25, Math.min(975, n)),
  )
  return 'M' + x + ' ' + y + ' C' + points.join(' ') + ' ' + u + ' ' + v
}

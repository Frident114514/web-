import { dateText, pad } from '../domain/presets'
import type { Card } from '../domain/trips'
import type { Spot } from '../domain/spots'
import { sourceRect } from '../domain/spotArt'
import { campuses } from '../domain/campuses'
import { segment } from '../domain/map'
import { jpeg, decode } from './images'
type Pen = CanvasRenderingContext2D
const ink = '#123a30',
  red = '#ad321e',
  paper = '#fffaf1'
const sans = '"PingFang SC","Microsoft YaHei",sans-serif'
export const greetingMax = 42
export function wrapGreeting(text: string, width: (line: string) => number) {
  if (Array.from(text).length > greetingMax) throw new Error('寄语最多 42 个字，请精简后再归档。')
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const char of paragraph) {
      if (line && width(line + char) > 772) {
        lines.push(line)
        line = ''
      }
      line += char
    }
    lines.push(line)
  }
  if (lines.length > 3) throw new Error('排版超过三行，请减少换行或精简寄语。')
  return lines
}
function drawSeal(ctx: Pen, x: number, y: number, label: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.13)
  ctx.fillStyle = ctx.strokeStyle = red
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 64, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 1.5
  ctx.setLineDash([6, 4])
  ctx.beginPath()
  ctx.arc(0, 0, 55, 0, Math.PI * 2)
  ctx.stroke()
  ctx.font = '48px Wander,serif'
  ctx.textAlign = 'center'
  ctx.fillText(label, 0, 14)
  ctx.setLineDash([])
  for (const y of [-28, 29]) ctx.fillRect(-20, y, 40, 2)
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath()
    ctx.moveTo(-129, 16 * i)
    ctx.bezierCurveTo(-100, 16 * i - 24, -86, 16 * i + 20, -58, 16 * i)
    ctx.stroke()
  }
  ctx.restore()
}
function trail(ctx: Pen, stops: Spot[]) {
  ctx.save()
  ctx.translate(633, 615)
  ctx.scale(0.2, 0.17)
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#1d7353'
  ctx.lineWidth = 16
  for (let i = 1; i < stops.length; i++) ctx.stroke(new Path2D(segment(stops[i - 1], stops[i])))
  stops.forEach((s, i) => {
    ctx.fillStyle = i === stops.length - 1 ? red : ink
    ctx.strokeStyle = paper
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(s.x * 10, s.y * 10, 35, 0, 2 * Math.PI)
    ctx.fill()
    ctx.stroke()
  })
  ctx.restore()
  const cols = stops.length > 6 ? 6 : stops.length,
    cell = 788 / cols
  stops.forEach((s, i) => {
    const x = 56 + cell * (i % cols) + cell / 2,
      y = (stops.length > 6 ? 945 : 982) + Math.floor(i / 6) * 90
    ctx.fillStyle = red
    ctx.textAlign = 'center'
    ctx.font = '30px Wander,serif'
    ctx.fillText(pad(i + 1) + '  ' + s.stamp, x, y, cell - 5)
    ctx.font = '500 ' + (cols < 5 ? 24 : 19) + 'px ' + sans
    ctx.fillStyle = ink
    ctx.fillText(s.name, x, y + 32, cell - 8)
  })
  ctx.textAlign = 'left'
}
export async function renderPostcard(
  card: Pick<Card, 'greeting' | 'title' | 'time'>,
  stops: Spot[],
  cover: Spot,
  photo?: Blob,
) {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  ctx.font = '32px ' + sans
  const lines = wrapGreeting(card.greeting, (s) => ctx.measureText(s).width)
  await document.fonts.load('64px Wander', card.title + '拾光漫游')
  const img = await decode(photo || import.meta.env.BASE_URL + cover.art)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 900, 1200)
  // Crop inside a tile first, then fill the landscape aperture without distortion.
  const { x, y, w, h } = photo
    ? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight }
    : sourceRect(cover, img.naturalWidth, img.naturalHeight)
  const scale = Math.max(816 / w, 552 / h) * (photo ? 1 : 1.018)
  const sw = 816 / scale,
    sh = 552 / scale
  ctx.drawImage(img, x + (w - sw) / 2, y + (h - sh) / 2, sw, sh, 42, 42, 816, 552)
  ctx.fillStyle = ink
  ctx.font = '600 22px Georgia'
  // Keep metadata in the left column. The stamp and route share the right column.
  ctx.fillText('C A M P U S    W A L K     /     ' + dateText(card.time), 55, 659, 351)
  ctx.font = '500 22px ' + sans
  ctx.textAlign = 'right'
  ctx.fillText('深圳大学 · ' + campuses[stops[0].campus] + '校区', 608, 659, 179)
  ctx.textAlign = 'left'
  ctx.font = '78px Wander,serif'
  ctx.fillText(card.title, 50, 750, 570)
  const route = stops.length > 1
  if (!route) drawSeal(ctx, 765, 697, stops[0].stamp)
  ctx.font = '32px ' + sans
  lines.forEach((line, i) => ctx.fillText(line, 56, (route ? 796 : 833) + i * 46))
  if (route) trail(ctx, stops)
  else {
    ctx.fillStyle = ink
    ctx.font = '24px ' + sans
    ctx.fillText(campuses[stops[0].campus] + '校区   ·   ' + stops[0].location, 56, 1030, 775)
  }
  ctx.strokeStyle = '#547063'
  ctx.setLineDash([3, 6])
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(52, 1097)
  ctx.lineTo(848, 1097)
  ctx.stroke()
  ctx.font = '38px Wander,serif'
  ctx.fillText('拾光漫游', 52, 1154)
  ctx.font = '20px Georgia'
  ctx.textAlign = 'right'
  ctx.fillText(stops[0].campus.split('').join(' ') + '     /     S H E N Z H E N', 844, 1152)
  return jpeg(canvas, 0.94)
}

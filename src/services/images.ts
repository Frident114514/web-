import type { Media } from '../domain/trips'
export function jpeg(canvas: HTMLCanvasElement, quality = 0.91) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片生成失败，请换张图片再试。'))),
      'image/jpeg',
      quality,
    ),
  )
}
export async function decode(src: string | Blob) {
  const image = new Image()
  const url = typeof src === 'string' ? src : URL.createObjectURL(src)
  try {
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new Error('图片无法解码，请换一张有效的图片。')
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url)
  }
}
export async function preparePhoto(file: File): Promise<Media> {
  const types = ['image/jpeg', 'image/png', 'image/webp']
  if (!types.includes(file.type)) throw new Error('请选择 JPEG、PNG 或 WebP 图片。')
  if (file.size > 10 * 1024 * 1024) throw new Error('图片超过 10 MiB，请换一张小些的照片。')
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const valid = [
    header[0] === 255 && header[1] === 216 && header[2] === 255,
    header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71,
    String.fromCharCode(...header.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...header.slice(8)) === 'WEBP',
  ]
  if (!valid[types.indexOf(file.type)]) throw new Error('图片格式与内容不符，请重新选择。')
  const image = await decode(file)
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  const width = (canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)))
  const height = (canvas.height = Math.max(1, Math.round(image.naturalHeight * scale)))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0, width, height)
  return { id: crypto.randomUUID(), width, height, blob: await jpeg(canvas, 0.87) }
}

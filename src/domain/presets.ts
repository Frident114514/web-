export const winter = { title: '冬日三色', codes: ['SZU-YH-04', 'SZU-YH-05', 'SZU-YH-03'] }
export const lihuWalk = { title: '湖畔暮色', codes: ['SZU-LH-04', 'SZU-LH-02', 'SZU-LH-08'] }
export const categories = ['花木', '建筑', '校园生活'] as const
export const pad = (n: number) => String(n).padStart(2, '0')
export function dateText(time: number, clock = false) {
  const d = new Date(time)
  return (
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('.') +
    (clock ? '  ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '')
  )
}

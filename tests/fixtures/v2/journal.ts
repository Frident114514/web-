// Installed in the isolated test profile before the application reads IndexedDB.
export async function legacyJournal() {
  if (sessionStorage.getItem('v2-installed')) return
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fcf4dd'
  ctx.fillRect(0, 0, 900, 1200)
  ctx.fillStyle = '#116344'
  ctx.font = '42px serif'
  ctx.fillText('冬日三色 · 旧版归档', 50, 1040)
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg'))
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('campus-wander', 1)
    open.onupgradeneeded = () => {
      const db = open.result
      db.createObjectStore('visits', { keyPath: 'id' }).createIndex('station', ['tripId', 'index'], {
        unique: true,
      })
      db.createObjectStore('stamps', { keyPath: 'code' })
      for (const key of ['trips', 'media', 'cards']) db.createObjectStore(key, { keyPath: 'id' })
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
  const tx = db.transaction([...db.objectStoreNames], 'readwrite')
  const code = 'SZU-YH-04',
    time = 1704096000000
  tx.objectStore('trips').put({
    id: 'legacy',
    revision: 2,
    status: 'active',
    codes: [code, 'SZU-YH-05', 'SZU-YH-03'],
    title: '冬日三色',
    startedAt: time,
  })
  tx.objectStore('visits').put({
    id: 'visit',
    code,
    time,
    note: '旧记录',
    mood: '',
    tripId: 'legacy',
    index: 0,
  })
  tx.objectStore('stamps').put({ code, visitId: 'visit', time })
  tx.objectStore('media').put({ id: 'image', blob, width: 900, height: 1200 })
  tx.objectStore('cards').put({
    id: 'old-card',
    source: 'visit',
    sourceId: 'visit',
    time,
    title: '汇星楼三角梅',
    greeting: '旧记录',
    image: 'image',
    stops: [{ name: '汇星楼三角梅', code, stamp: '梅瀑', x: 27, y: 22 }],
  })
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
  db.close()
  sessionStorage.setItem('v2-installed', '1')
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())))
}

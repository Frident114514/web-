import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Post, Viewer } from '../domain/community'
import { api } from '../services/community'
import { explain } from '../services/api'
interface Page {
  items: Post[]
  more: boolean
}
export const useCommunity = defineStore('community', () => {
  const viewer = ref<Viewer>({ signedIn: false, nickname: '', profile: '' })
  const items = ref<Post[]>([]),
    more = ref(false),
    loading = ref(false),
    error = ref(''),
    key = ref('')
  let request = 0,
    auth = 0
  async function identify() {
    const current = ++auth
    const data = await api<Viewer>('me')
    if (current === auth) {
      if (
        viewer.value.profile !== data.profile &&
        (viewer.value.signedIn || key.value.includes('mine') || key.value.includes('saved'))
      )
        invalidate()
      viewer.value = data
    }
    return data
  }
  async function setNickname(nickname: string) {
    if (!nickname.trim() || Array.from(nickname.trim()).length > 16)
      throw new Error('请填写 1 到 16 个字的公开昵称。')
    ++auth
    viewer.value = await api<Viewer>('me', 'PUT', { nickname })
  }
  function invalidate() {
    request++
    key.value = ''
    items.value = []
    more.value = false
    loading.value = false
    error.value = ''
  }
  // Discard late responses after a filter change (Moment-Sync post-actions.js).
  async function feed(params: Record<string, string>, append = false) {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => !!v)).toString()
    if (query !== key.value) invalidate()
    const current = ++request
    key.value = query
    loading.value = true
    error.value = ''
    const previous = append ? items.value : []
    const total = append ? 12 : Math.max(12, items.value.length)
    try {
      let offset = previous.length
      const fresh = new Map(previous.map((p) => [p.id, p]))
      do {
        const page = await api<Page>('posts?' + query + '&offset=' + offset)
        if (current !== request) return
        for (const p of page.items) fresh.set(p.id, p)
        more.value = page.more
        offset += page.items.length
        if (!page.items.length || !page.more) break
      } while (offset < total)
      items.value = [...fresh.values()]
    } catch (e) {
      if (current === request) error.value = explain(e)
    } finally {
      if (current === request) loading.value = false
    }
  }
  return { viewer, identify, setNickname, feed, items, more, loading, error, key, invalidate }
})

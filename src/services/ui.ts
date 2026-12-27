import { onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { readMedia } from './api'
export function useMediaUrl(source: () => string | Blob | undefined) {
  const url = ref(''),
    missing = ref(false)
  watch(
    source,
    async (src, _, onCleanup) => {
      let stale = false
      onCleanup(() => {
        stale = true
        if (url.value) URL.revokeObjectURL(url.value)
        url.value = ''
      })
      missing.value = false
      if (!src) return
      const blob = typeof src === 'string' ? (await readMedia(src).catch(() => undefined))?.blob : src
      if (stale) return
      if (!blob) {
        missing.value = true
        return
      }
      url.value = URL.createObjectURL(blob)
    },
    { immediate: true },
  )
  return { url, missing }
}
export function useBack(fallback: () => string) {
  const router = useRouter()
  return () => {
    if (window.history.state?.back) router.back()
    else router.replace(fallback())
  }
}
export function guardForm(dirty: () => boolean, busy: () => boolean) {
  const allow = () =>
    !busy() && (!dirty() || confirm('内容还没有保存，离开会丢失本次编辑。确定离开吗？'))
  onBeforeRouteLeave(allow)
  onBeforeRouteUpdate(allow)
  const warn = (e: BeforeUnloadEvent) => {
    if (dirty() || busy()) {
      e.preventDefault()
      e.returnValue = true
    }
  }
  window.addEventListener('beforeunload', warn)
  onUnmounted(() => window.removeEventListener('beforeunload', warn))
}

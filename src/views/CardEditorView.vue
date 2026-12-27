<script setup lang="ts">
import { campuses } from '../domain/campuses'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, Mail } from 'lucide-vue-next'
import { useWander } from '../stores/wander'
import { useBack, guardForm, useMediaUrl } from '../services/ui'
import { readMedia, explain } from '../services/api'
import { greetingMax, renderPostcard } from '../services/postcard'
import { resolveProgress, type Card, type Visit } from '../domain/trips'
import EmptyState from '../components/EmptyState.vue'
import MediaArt from '../components/MediaArt.vue'
const store = useWander(),
  route = useRoute(),
  router = useRouter()
const trip = store.data.trips.find((t) => t.id === route.query.trip && t.status === 'completed')
const visit = store.data.visits.find((v) => v.id === route.query.visit)
const visits = trip
  ? resolveProgress(trip, store.data.visits).ordered.filter((v): v is Visit => !!v)
  : visit
    ? [visit]
    : []
const stops = visits.map((v) => store.lookup[v.code])
const valid =
  visits.length > 0 &&
  visits.length === (trip?.codes.length || 1) &&
  Boolean(trip) !== Boolean(visit) &&
  Object.keys(route.query).length === 1
const choices = visits.flatMap((v) => {
  const spot = store.lookup[v.code]
  return [...(v.photo ? [{ spot, media: v.photo }] : []), { spot, media: undefined }]
})
const title = trip?.title || stops[0]?.name
const time = trip?.startedAt || visit?.time || Date.now()
const initial =
  visit?.note && Array.from(visit.note).length <= greetingMax && visit.note.split('\n').length <= 2
    ? visit.note
    : trip
      ? '走过的每一站，都有今天的颜色。'
      : '把今天的这一刻，寄给未来的你。'
const greeting = ref(initial),
  choice = ref(0),
  error = ref(''),
  saveError = ref(''),
  pending = ref(false),
  saved = ref(false)
const length = computed(() => Array.from(greeting.value).length)
const preview = shallowRef<Blob>()
const { url } = useMediaUrl(() => preview.value)
const back = useBack(() => (trip ? '/trip/' + trip.id : '/journal?visit=' + visit?.id))
guardForm(
  () => !saved.value && (greeting.value !== initial || choice.value !== 0),
  () => store.busy,
)
watch(
  [greeting, choice],
  ([text, index], _, onCleanup) => {
    if (!valid) return
    let stale = false
    pending.value = true
    error.value = ''
    saveError.value = ''
    const timer = setTimeout(async () => {
      try {
        const c = choices[index]
        const media = c.media ? await readMedia(c.media) : undefined
        if (c.media && !media) throw new Error('找不到照片，请选择地点插画。')
        const result = await renderPostcard({ greeting: text, title, time }, stops, c.spot, media?.blob)
        if (!stale) preview.value = result
      } catch (e) {
        if (!stale) error.value = explain(e)
      } finally {
        if (!stale) pending.value = false
      }
    }, 95)
    onCleanup(() => {
      stale = true
      clearTimeout(timer)
    })
  },
  { immediate: true },
)
const operation = crypto.randomUUID()
async function archive() {
  if (!preview.value || pending.value || error.value || store.busy || !valid || saved.value) return
  const card: Card = {
    id: operation,
    title,
    time,
    source: trip ? 'trip' : 'visit',
    sourceId: trip?.id || visit!.id,
    greeting: greeting.value,
    image: 'card-' + operation,
    stops: stops.map(({ code, name, stamp, x, y }) => ({ code, name, stamp, x, y })),
  }
  try {
    const result = await store.archiveCard(card, {
      id: card.image,
      blob: preview.value,
      width: 900,
      height: 1200,
    })
    saved.value = true
    router.replace('/card/' + result.id)
  } catch (e) {
    saveError.value = explain(e)
  }
}
</script>
<template>
  <section v-if="valid" class="page studio">
    <button class="back link" @click="back"><ChevronLeft />返回</button>
    <div class="workbench">
      <div class="proof" :aria-busy="pending">
        <img v-if="url" :src="url" :alt="title + '明信片预览'" />
        <span v-if="!url || error">{{ error ? '调整内容后更新预览' : '正在绘制明信片…' }}</span>
      </div>
      <div class="controls">
        <p class="eyebrow">
          {{ campuses[stops[0].campus] }}校区 ·
          {{ trip ? '沿途纪念 · ' + stops.length + ' 站' : '单站纪念' }}
        </p>
        <h1 class="page-title">明信片</h1>
        <h2>选择封面</h2>
        <div class="choices">
          <button
            v-for="(c, i) in choices"
            :key="i"
            :aria-label="c.spot.name + (c.media ? '照片' : '插画')"
            :disabled="store.busy"
            :aria-pressed="i === choice"
            @click="choice = i"
          >
            <MediaArt :spot="c.spot" :media="c.media" />
            <span>{{ c.media ? '照片' : c.spot.stamp }}</span>
          </button>
        </div>
        <label for="greeting"
          >写下寄语 <small>{{ length }} / {{ greetingMax }}</small></label
        >
        <textarea id="greeting" v-model="greeting" :disabled="store.busy" rows="3" />
        <p v-if="error || saveError" class="error" role="alert">{{ error || saveError }}</p>
        <button class="primary" :disabled="!!error || pending || !url || store.busy" @click="archive">
          <Mail />{{ store.busy ? '归档中…' : '归档明信片' }}
        </button>
        <p class="caption">归档后可在手账中再次打开，下载 900 × 1200 像素的 JPEG 图片。</p>
      </div>
    </div>
  </section>
  <EmptyState v-else title="没有找到可用的制卡记录" hint="选择一条足迹或一趟已完成的漫游。" />
</template>
<style scoped>
h2,
label {
  display: flex;
  justify-content: space-between;
  font-size: 1.12rem;
  font-weight: 600;
  margin: 1rem 0 0.6rem;
}
.choices {
  display: flex;
  gap: 0.7rem;
  overflow: auto;
  padding: 6px 4px;
}
.choices button {
  flex: none;
  font-size: 14px;
  display: grid;
  gap: 0.4rem;
}
.choices button[aria-pressed='true'] .art {
  outline: 2px solid var(--green);
  outline-offset: 2px;
}
.choices button[aria-pressed='true'] {
  font-weight: 650;
}
.art {
  height: 70px;
  width: 70px;
  border-radius: 10px;
}
.primary {
  margin: 0.85rem 0;
  width: 100%;
}
</style>

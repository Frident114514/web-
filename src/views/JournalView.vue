<script setup lang="ts">
import { computed, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import { dateText } from '../domain/presets'
import { useWander } from '../stores/wander'
import { resolveProgress, type Visit, type Trip } from '../domain/trips'
import VisitEntry from '../components/VisitEntry.vue'
import EmptyState from '../components/EmptyState.vue'
import StampBook from '../components/StampBook.vue'
import MediaArt from '../components/MediaArt.vue'
const store = useWander(),
  route = useRoute()
const tabs = [
  { id: 'visits', label: '足迹' },
  { id: 'stamps', label: '邮戳' },
  { id: 'cards', label: '明信片' },
]
const tab = computed(() => tabs.find((t) => t.id === route.query.tab)?.id || 'visits')
const events = computed(() => {
  const result: { time: number; id: string; trip?: Trip; visits: Visit[] }[] = []
  for (const v of store.data.visits) if (!v.tripId) result.push({ time: v.time, id: v.id, visits: [v] })
  for (const trip of store.data.trips) {
    if (trip.status === 'draft') continue
    const visits = resolveProgress(trip, store.data.visits).ordered.filter((v): v is Visit => !!v)
    result.push({
      id: trip.id,
      time: trip.endedAt || visits.at(-1)?.time || trip.startedAt!,
      visits,
      trip,
    })
  }
  return result.sort((a, b) => b.time - a.time)
})
const cards = computed(() => [...store.data.cards].sort((a, b) => b.time - a.time))
const label = { active: '漫游中', ended: '提前结束', completed: '已完成', draft: '草稿' }
watch(
  () => route.query.visit,
  async (id) => {
    if (typeof id !== 'string') return
    await nextTick()
    requestAnimationFrame(() =>
      document.getElementById('entry-' + id)?.scrollIntoView({ block: 'center' }),
    )
  },
  { immediate: true },
)
</script>
<template>
  <section class="page journal">
    <div class="page-head">
      <div>
        <p class="eyebrow">WALK JOURNAL</p>
        <h1 class="page-title">我的手账</h1>
        <p class="caption">
          {{ store.data.visits.length }} 条足迹 &nbsp; · &nbsp; {{ store.data.stamps.length }} /
          {{ store.spots.length }} 枚邮戳 &nbsp; · &nbsp; {{ cards.length }} 张明信片
        </p>
      </div>
      <nav class="switches" aria-label="手账分类">
        <RouterLink
          v-for="t in tabs"
          :key="t.id"
          :to="{ name: 'journal', query: { tab: t.id } }"
          :class="{ selected: tab === t.id }"
          >{{ t.label }}</RouterLink
        >
      </nav>
    </div>
    <section v-if="tab === 'visits'" class="timeline">
      <EmptyState
        v-if="!events.length"
        title="还没有足迹"
        hint="在地图上点开一处风景，记下今天的第一笔。"
        label="去地图看看"
        target="/map"
      />
      <div v-for="event in events" :key="event.id" class="event">
        <RouterLink v-if="event.trip" class="journey" :to="'/trip/' + event.trip.id">
          <span>{{ dateText(event.time) }} · {{ label[event.trip.status] }}</span>
          <strong
            >{{ event.trip.title }} &nbsp; {{ event.visits.length }} /
            {{ event.trip.codes.length }} 站</strong
          ><ChevronRight />
        </RouterLink>
        <VisitEntry
          v-for="v in event.visits"
          :key="v.id"
          :visit="v"
          :class="{ selected: route.query.visit === v.id }"
        />
      </div>
    </section>
    <StampBook v-else-if="tab === 'stamps'" />
    <div v-else-if="cards.length" class="gallery">
      <RouterLink v-for="card in cards" :key="card.id" :to="'/card/' + card.id">
        <MediaArt :spot="store.lookup[card.stops[0].code]" :media="card.image" />
        <h3>{{ card.title }}</h3>
        <span class="caption">{{ dateText(card.time) }}</span>
      </RouterLink>
    </div>
    <EmptyState
      v-else
      title="还没有明信片"
      hint="从足迹里挑选一次到访，给未来的自己写一封信。"
      label="挑选足迹"
      target="/journal"
    />
    <p class="privacy caption">
      手账只存在当前浏览器。更换设备、网址或清除网站数据后无法找回，请及时下载喜欢的明信片。
    </p>
  </section>
</template>
<style scoped>
.journal {
  max-width: 1070px;
}
.journal > .page-head {
  border-bottom: 1px solid var(--line);
  padding-bottom: 1.4rem;
}
.journey {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem 1.2rem;
  background: #e8ecdf;
  padding: 0.9rem 1rem;
  border-radius: 14px;
}
.journey svg {
  margin-left: auto;
  width: 20px;
}
.journey span {
  font-size: 0.9rem;
}
.event + .event {
  border-top: 1px solid var(--line);
  margin-top: 0.7rem;
  padding-top: 0.7rem;
}
.timeline .selected {
  background: #fff6e4;
  box-shadow: inset 0 0 0 1px #dfc498;
}
.gallery {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2rem;
}
.gallery .art {
  width: 100%;
  aspect-ratio: 3/4;
  border-radius: 3px;
  box-shadow: 0 6px 20px #301e0a21;
  transition: transform 0.45s var(--ease);
}
.gallery a:hover .art {
  transform: translateY(-5px) rotate(-2deg);
}
.gallery h3 {
  margin: 0.85rem 0 0.25rem;
}
.privacy {
  padding-top: 2rem;
}
@media (max-width: 680px) {
  .gallery {
    gap: 1rem;
    grid-template-columns: repeat(2, 1fr);
  }
  .journey span {
    width: 100%;
  }
  .timeline .selected {
    padding: 0.7rem;
  }
}
</style>

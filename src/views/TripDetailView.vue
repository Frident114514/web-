<script setup lang="ts">
import { Check, ChevronLeft } from 'lucide-vue-next'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useWander } from '../stores/wander'
import { dateText } from '../domain/presets'
import { resolveProgress } from '../domain/trips'
import EmptyState from '../components/EmptyState.vue'
import RouteHeading from '../components/RouteHeading.vue'
import VisitEntry from '../components/VisitEntry.vue'
const route = useRoute(),
  store = useWander()
const trip = computed(() =>
  store.data.trips.find((t) => t.id === route.params.id && t.status !== 'draft'),
)
const progress = computed(() =>
  trip.value ? resolveProgress(trip.value, store.data.visits) : undefined,
)
</script>
<template>
  <section v-if="trip && progress" class="page recap">
    <RouterLink class="link back" to="/journal"><ChevronLeft />回到手账</RouterLink>
    <div class="page-head">
      <div>
        <p class="eyebrow">
          {{ dateText(trip.startedAt!) }} ·
          {{
            trip.status === 'ended' ? '提前结束' : trip.status === 'completed' ? '漫游完成' : '漫游中'
          }}
          · {{ progress.count }} / {{ trip.codes.length }} 站
        </p>
        <RouteHeading :title="trip.title" />
      </div>
      <RouterLink
        v-if="trip.status === 'completed'"
        class="primary"
        :to="{ name: 'editor', query: { trip: trip.id } }"
        >制作路线明信片</RouterLink
      >
      <RouterLink v-else-if="trip.status === 'active'" class="primary" to="/route">继续漫游</RouterLink>
    </div>
    <ol>
      <li v-for="(v, i) in progress.ordered" :key="i">
        <div class="step">
          <Check v-if="v" /><span v-else>{{ i + 1 }}</span>
        </div>
        <VisitEntry v-if="v" :visit="v" />
        <p v-else class="muted">{{ store.lookup[trip.codes[i]].name }} · 未到访</p>
      </li>
    </ol>
  </section>
  <EmptyState v-else title="没有找到这趟漫游" />
</template>
<style scoped>
.recap {
  max-width: 1020px;
}
.trip-title {
  font-size: clamp(46px, 6vw, 78px);
  margin: 0.25em 0;
}
li {
  display: flex;
  gap: 1rem;
  align-items: center;
  border-top: 1px solid var(--line);
}
.step {
  border: 1px solid var(--green);
  border-radius: 50%;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
}
.step svg {
  width: 18px;
  stroke-width: 3;
}
.entry {
  flex: 1;
  min-width: 0;
}
.muted {
  padding: 1.8rem 0;
}
@media (max-width: 550px) {
  li {
    gap: 0.6rem;
  }
  .step {
    width: 24px;
    height: 24px;
  }
}
</style>

<script setup lang="ts">
import { useWander } from '../stores/wander'
import { dateText } from '../domain/presets'
import { computed, ref } from 'vue'
import { type Campus, campuses, spotsForCampus } from '../domain/campuses'
const store = useWander()
const area = ref<Campus | ''>('')
const selected = computed(() => spotsForCampus(store.spots, area.value))
function link(code: string) {
  const earned = store.stampFor(code)
  return earned ? '/journal?visit=' + earned.visitId : '/map?spot=' + code
}
</script>
<template>
  <div class="page-head">
    <h2>
      {{ area ? campuses[area] : '全部' }}邮戳 &nbsp; {{ store.stampCount(area) }} /
      {{ selected.length }}
    </h2>
    <p class="caption">点亮的邮戳能回到第一次到访。点空章，看看下次去哪。</p>
  </div>
  <div class="switches stamp-tabs">
    <button
      v-for="(name, k) in { '': '全部', ...campuses }"
      :key="k"
      :aria-pressed="area === k"
      :class="{ selected: area === k }"
      @click="area = k"
    >
      {{ name }} {{ spotsForCampus(store.spots, k).length }}
    </button>
  </div>
  <div class="album">
    <RouterLink
      v-for="(s, i) in selected"
      :key="s.code"
      :to="link(s.code)"
      class="stamp-cell shine"
      :class="{ collected: store.stampFor(s.code) }"
      :style="{ '--tilt': ((i * 7) % 19) - 9 + 'deg' }"
    >
      <div class="seal">
        <div>{{ s.stamp }}</div>
      </div>
      <strong>{{ s.name }}</strong>
      <small>{{ store.stampFor(s.code) ? dateText(store.stampFor(s.code)!.time) : '尚未到访' }}</small>
    </RouterLink>
  </div>
</template>
<style scoped>
.stamp-tabs {
  margin-bottom: 1rem;
}
.album {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  background: #fffcf67a;
  border: 1px solid var(--line);
  border-radius: 16px;
}
.stamp-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 4px;
  padding: 1.7rem 0.4rem;
  border-right: 1px dashed var(--line);
  border-bottom: 1px dashed var(--line);
}
.stamp-cell:nth-child(4n) {
  border-right: none;
}
.seal {
  aspect-ratio: 1;
  width: min(80%, 121px);
  border: 2px dashed;
  color: #858d7c;
  display: grid;
  place-items: center;
  border-radius: 50%;
  transform: rotate(var(--tilt));
  margin-bottom: 0.85rem;
  transition: transform 0.4s var(--ease);
  font: clamp(2rem, 3.4vw, 2.8rem) var(--brush);
}
.seal div {
  display: flex;
  flex-direction: column;
  gap: 0.04em;
  align-items: center;
  justify-content: center;
  width: 90%;
  height: 90%;
  border-radius: 50%;
  border: 1px solid;
}
.seal div:before,
.seal div:after {
  content: '';
  height: 3px;
  width: 34%;
  border-block: 1px solid;
}
.collected .seal {
  color: var(--red);
  border: 3px double;
  box-shadow: 0 0 0 2px #b72c2030;
  background: #fff4e8;
}
.stamp-cell:hover .seal {
  transform: rotate(0deg) scale(1.05);
}
small {
  font-size: 14px;
}
@media (max-width: 650px) {
  .stamp-tabs {
    margin-bottom: 1rem;
  }
  .album {
    grid-template-columns: repeat(2, 1fr);
  }
  .stamp-cell:nth-child(2n) {
    border-right: none;
  }
  .seal {
    width: 94px;
  }
  .stamp-cell {
    padding-block: 1.2rem;
  }
}
</style>

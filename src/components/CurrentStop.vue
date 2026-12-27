<script setup lang="ts">
import { Stamp, Check, Camera } from 'lucide-vue-next'
import { computed } from 'vue'
import type { Spot } from '../domain/spots'
import { useWander } from '../stores/wander'
import SpotArt from './SpotArt.vue'
import StopSheet from './StopSheet.vue'
defineProps<{ stops: Spot[] }>()
const store = useWander()
const emit = defineEmits<{ end: [] }>()
const expanded = defineModel<boolean>({ default: false })
const progress = computed(() => store.progress!)
const current = computed(() => store.lookup[progress.value.current])
const next = computed(() => store.lookup[progress.value.next])
</script>
<template>
  <StopSheet v-model="expanded" class="current-sheet">
    <div :key="current.code" class="current-main">
      <div class="stop-data">
        <SpotArt :spot="current" />
        <div>
          <div class="station">第 {{ progress.count + 1 }} 站</div>
          <h2>{{ current.name }}</h2>
          <p>{{ current.location }}</p>
        </div>
      </div>
      <RouterLink
        :to="{
          name: 'visit',
          query: { spot: current.code, trip: store.current!.id, index: progress.count },
        }"
        class="primary checkin"
        ><Stamp />在这里打卡</RouterLink
      >
      <p class="following">{{ next ? '下一站 · ' + next.name : '最后一站 · 打卡后回顾漫游' }}</p>
    </div>
    <div class="journey">
      <p class="photo-tip"><Camera />{{ current.tip }}</p>
      <ol>
        <li v-for="(s, i) in stops" :key="s.code" :class="{ now: i === progress.count }">
          <span
            ><Check v-if="i < progress.count" /><template v-else>{{ i + 1 }}</template></span
          >{{ s.name
          }}<small>{{
            i < progress.count ? '已到访' : i === progress.count ? '当前站' : '待到访'
          }}</small>
        </li>
      </ol>
      <button class="link finish" :disabled="store.busy" @click="emit('end')">提前结束漫游</button>
    </div>
  </StopSheet>
</template>
<style scoped>
.current-sheet {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
}
.current-main {
  animation: lift 0.5s var(--ease);
}
.stop-data {
  display: flex;
  gap: 5%;
  align-items: center;
}
.art {
  width: 33%;
  aspect-ratio: 1.14;
}
.station {
  font-size: clamp(16px, 1.4vw, 24px);
  letter-spacing: 0.1em;
  font-weight: 550;
}
h2 {
  font-size: clamp(22px, 2.24vw, 38px);
  letter-spacing: 0.045em;
  margin: 0.28em 0 0.13em;
}
.stop-data p,
.following {
  font-size: clamp(15px, 1.22vw, 20px);
  letter-spacing: 0.08em;
  font-weight: 500;
  color: var(--muted);
  line-height: 1.45;
}
.checkin {
  margin-top: 1.35rem;
  width: 100%;
  font-size: clamp(1.15rem, 1.65vw, 1.8rem);
  letter-spacing: 0.14em;
  padding: 0.52em 1em;
}
.checkin svg {
  width: 1.48em;
  height: 1.48em;
}
.following {
  text-align: center;
  padding-top: 12px;
}
.journey {
  margin-top: 1.5rem;
}
.photo-tip {
  display: flex;
  gap: 1rem;
  color: var(--muted);
  margin: 0 0.2rem 1rem;
}
.photo-tip svg {
  width: 20px;
}
li {
  display: flex;
  align-items: center;
  gap: 12px;
  border-top: 1px solid var(--line);
  padding: 0.85rem 0.3rem;
}
.now {
  font-weight: 650;
  color: var(--green);
}
li span {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 1px solid;
  border-radius: 100%;
  font: 600 16px Georgia;
}
.now span {
  background: var(--green);
  color: white;
}
li svg {
  width: 15px;
}
li small {
  margin-left: auto;
}
.finish {
  margin-top: 0.7rem;
  color: var(--muted);
  font-size: 14px;
}
@media (max-width: 900px) {
  .current-sheet {
    overflow: visible;
  }
  .current-sheet:not(.expanded) .journey {
    display: none;
  }
  .stop-data {
    padding-inline: 1%;
  }
  .art {
    width: 35.5%;
    border-radius: 10px;
  }
  .station {
    font-size: clamp(15px, 4vw, 19px);
  }
  h2 {
    font-size: clamp(20px, 6.12vw, 30px);
    letter-spacing: 0.07em;
  }
  .stop-data p,
  .following {
    font-size: clamp(14px, 3.78vw, 18px);
    letter-spacing: 0.08em;
  }
  .checkin {
    margin-top: clamp(12px, 2dvh, 22px);
    font-size: clamp(19px, 5.2vw, 24px);
    padding: 0.47em 1em;
    gap: 0.9em;
  }
  .following {
    padding-top: 10px;
  }
}
@media (max-width: 360px) {
  h2 {
    letter-spacing: 0;
  }
  .stop-data p {
    letter-spacing: 0;
  }
}
</style>

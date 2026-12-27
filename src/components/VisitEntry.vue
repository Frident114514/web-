<script setup lang="ts">
import { campuses } from '../domain/campuses'
import { computed } from 'vue'
import type { Visit } from '../domain/trips'
import { dateText } from '../domain/presets'
import { useWander } from '../stores/wander'
import MediaArt from './MediaArt.vue'
import PostMark from './PostMark.vue'
const props = defineProps<{ visit: Visit }>()
const store = useWander()
const spot = computed(() => store.lookup[props.visit.code])
</script>
<template>
  <article class="entry" :id="'entry-' + visit.id">
    <MediaArt :spot="spot" :media="visit.photo" />
    <div class="memo">
      <p class="caption">
        {{ campuses[spot.campus] }} · {{ dateText(visit.time, true) }}
        {{ visit.mood ? ' · ' + visit.mood : '' }}
      </p>
      <h3>{{ spot.name }}</h3>
      <p v-if="visit.note" class="note">{{ visit.note }}</p>
      <RouterLink class="link" :to="{ name: 'editor', query: { visit: visit.id } }"
        >制作明信片</RouterLink
      >
      <RouterLink class="link" :to="{ name: 'compose', query: { visit: visit.id } }"
        >写成动态</RouterLink
      >
    </div>
    <PostMark :label="spot.stamp" />
  </article>
</template>
<style scoped>
.entry {
  display: flex;
  align-items: center;
  gap: 4%;
  padding: 1.25rem 1rem;
  scroll-margin-top: 5rem;
  border-radius: 16px;
}
.entry + .entry {
  border-top: 1px solid var(--line);
}
.entry .art {
  width: clamp(110px, 16%, 180px);
  aspect-ratio: 1;
}
.memo {
  min-width: 0;
  flex: 1;
}
.note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.6;
}
h3 {
  font-size: 1.4rem;
  margin: 0.38rem 0;
}
.link {
  margin-right: 1em;
  font-size: 0.95rem;
  text-decoration: underline;
  text-underline-offset: 0.32em;
}
.postmark {
  width: 13%;
  max-width: 128px;
}
@media (max-width: 650px) {
  .entry {
    padding: 1rem 0;
    align-items: flex-start;
  }
  .entry .art {
    width: 30%;
  }
  h3 {
    font-size: 1.15rem;
  }
  .caption {
    font-size: 13px;
  }
  .postmark {
    display: none;
  }
}
</style>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Camera, MapPin, X, PenLine, Plus, Check } from 'lucide-vue-next'
import type { Spot } from '../domain/spots'
import { season } from '../domain/spots'
import { useWander } from '../stores/wander'
import SpotArt from './SpotArt.vue'
import PostMark from './PostMark.vue'
defineProps<{ spot: Spot; error: string }>()
const emit = defineEmits<{ close: []; add: [] }>()
const dialog = ref<HTMLDialogElement>()
const store = useWander()
onMounted(() => dialog.value?.showModal())
</script>
<template>
  <dialog
    ref="dialog"
    class="paper"
    :aria-label="spot.name"
    @close="emit('close')"
    @click.self="dialog?.close()"
  >
    <div class="inside">
      <SpotArt :spot="spot" /><button class="close icon" aria-label="关闭详情" @click="dialog?.close()">
        <X />
      </button>
      <div class="text">
        <div class="head">
          <div>
            <span class="caption"
              >{{ spot.campus === 'LIHU' ? '丽湖' : '粤海' }} · {{ spot.category }}&emsp;·&emsp;{{
                season(spot)
              }}</span
            >
            <h2>{{ spot.name }}</h2>
          </div>
          <PostMark :label="store.stampFor(spot.code) ? spot.stamp : ''" />
        </div>
        <p class="muted"><MapPin />{{ spot.location }}</p>
        <p><Camera />{{ spot.tip }}</p>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <div class="spot-posts">
          <RouterLink class="link" :to="{ name: 'explore', query: { spot: spot.code } }"
            >这里的动态</RouterLink
          >
          <RouterLink class="link" :to="{ name: 'compose', query: { spot: spot.code } }"
            ><PenLine />发动态</RouterLink
          >
        </div>
        <div class="action-row">
          <RouterLink class="primary" :to="{ name: 'visit', query: { spot: spot.code } }"
            ><PenLine />记一笔</RouterLink
          >
          <RouterLink v-if="store.current?.status === 'active'" class="secondary" to="/route"
            >继续漫游</RouterLink
          >
          <button v-else class="secondary" :disabled="store.busy" @click="emit('add')">
            <template v-if="store.current?.codes.includes(spot.code)"><Check />已在路线</template
            ><template v-else><Plus />加入路线</template>
          </button>
        </div>
      </div>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  border: none;
  padding: 0;
  width: min(430px, 94vw);
  max-height: 90dvh;
  color: var(--ink);
  animation: lift 0.35s var(--ease);
}
dialog::backdrop {
  background: #122a2461;
  backdrop-filter: blur(4px);
}
.art {
  border-radius: 0;
  width: 100%;
  height: min(32vh, 255px);
}
.close {
  position: absolute;
  top: 13px;
  right: 13px;
  background: var(--paper);
}
.text {
  padding: clamp(16px, 5vw, 26px);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.head h2 {
  margin-top: 0.25rem;
  font-size: 1.6rem;
}
.postmark {
  width: 84px;
}
p {
  display: flex;
  gap: 0.6rem;
  margin-top: 1rem;
}
p svg {
  width: 18px;
  margin-top: 2px;
}
.spot-posts {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.8rem;
  padding-block: 0.25rem;
  border-block: 1px dashed var(--line);
}
.action-row {
  margin-top: 1rem;
}
.action-row > * {
  flex: 1;
  padding-inline: 0.6em;
}
</style>

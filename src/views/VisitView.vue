<script setup lang="ts">
import { campuses } from '../domain/campuses'
import { computed, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, ImagePlus, Stamp, MapPin, Clock3 } from 'lucide-vue-next'
import { useWander } from '../stores/wander'
import { dateText } from '../domain/presets'
import type { Media, Visit } from '../domain/trips'
import { preparePhoto } from '../services/images'
import { useMediaUrl, guardForm, useBack } from '../services/ui'
import { explain } from '../services/api'
import EmptyState from '../components/EmptyState.vue'
import SpotArt from '../components/SpotArt.vue'
const store = useWander(),
  router = useRouter(),
  route = useRoute()
const time = Date.now(),
  spot = store.lookup[String(route.query.spot)]
const trip = store.current,
  linked = 'trip' in route.query,
  index = Number(route.query.index)
const valid =
  spot &&
  (!linked
    ? !('index' in route.query)
    : trip?.status === 'active' &&
      trip.id === route.query.trip &&
      route.query.index === String(index) &&
      index === store.progress?.count &&
      trip.codes[index] === spot.code)
const note = ref(''),
  mood = ref(''),
  photo = shallowRef<Media>(),
  decoding = ref(false),
  error = ref(''),
  fileError = ref('')
const input = ref<HTMLInputElement>()
const { url } = useMediaUrl(() => photo.value?.blob)
const back = useBack(() => (linked ? '/route' : '/map'))
const saved = ref(false)
const dirty = computed(() => !!(note.value || mood.value || photo.value))
guardForm(
  () => !saved.value && dirty.value,
  () => store.busy || decoding.value,
)
function removePhoto() {
  photo.value = undefined
  fileError.value = ''
}
async function pick() {
  const file = input.value?.files?.[0]
  if (!file || !input.value) return
  input.value.value = ''
  fileError.value = ''
  decoding.value = true
  try {
    photo.value = await preparePhoto(file)
  } catch (e) {
    fileError.value = explain(e)
  } finally {
    decoding.value = false
  }
}
let operation = ''
async function submit() {
  if (!valid || store.busy || decoding.value || saved.value) return
  operation ||= crypto.randomUUID()
  error.value = ''
  const visit: Visit = {
    id: operation,
    time,
    code: spot.code,
    note: note.value.trim(),
    mood: mood.value,
  }
  if (photo.value) visit.photo = photo.value.id
  if (linked && trip) {
    visit.tripId = trip.id
    visit.index = index
  }
  try {
    const result = await store.submitVisit(visit, photo.value)
    saved.value = true
    const done = store.data.trips.find((t) => t.id === result.tripId)?.status === 'completed'
    await router.replace(
      result.tripId ? (done ? '/trip/' + result.tripId : '/route') : '/journal?visit=' + result.id,
    )
  } catch (e) {
    error.value = explain(e)
  }
}
</script>
<template>
  <section v-if="valid" class="page visit">
    <button class="back link" @click="back"><ChevronLeft />返回</button>
    <form @submit.prevent="submit">
      <div>
        <div class="visual">
          <img v-if="url" :src="url" alt="本次照片预览" /><SpotArt v-else :spot="spot" />
        </div>
        <input
          ref="input"
          hidden
          type="file"
          aria-label="选择照片文件"
          accept="image/jpeg,image/png,image/webp"
          @change="pick"
        />
        <div class="action-row">
          <button type="button" class="link" :disabled="decoding || store.busy" @click="input?.click()">
            <ImagePlus />{{ decoding ? '正在处理…' : photo ? '更换照片' : '添加照片' }}
          </button>
          <button v-if="photo" type="button" class="small-btn" @click="removePhoto">使用地点插画</button>
        </div>
        <p v-if="fileError" role="alert" class="error">{{ fileError }} 保留当前封面。</p>
        <p class="caption">一张 JPEG、PNG 或 WebP 图片，最大 10 MiB。也可以直接用插画。</p>
      </div>
      <div class="writing">
        <p class="eyebrow">{{ linked ? '本次路线 · 第 ' + (index + 1) + ' 站' : '单独记录' }}</p>
        <h1>{{ spot.name }}</h1>
        <div class="meta"><MapPin />{{ campuses[spot.campus] }}校区 · {{ spot.location }}</div>
        <div class="meta"><Clock3 />{{ dateText(time, true) }}</div>
        <fieldset>
          <legend>此刻心情</legend>
          <div class="switches">
            <button
              v-for="item in ['晴朗', '放松', '惊喜', '想念', '平静']"
              :key="item"
              type="button"
              :aria-pressed="mood === item"
              :class="{ selected: mood === item }"
              @click="mood = mood === item ? '' : item"
            >
              {{ item }}
            </button>
          </div>
        </fieldset>
        <label for="note"
          >留一句话 <small>{{ note.length }} / 140</small></label
        >
        <textarea
          id="note"
          v-model="note"
          placeholder="写下刚才留意到的一个瞬间…"
          rows="4"
          maxlength="140"
        />
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <button type="submit" class="primary" :disabled="store.busy || decoding || saved">
          <Stamp />{{ store.busy ? '正在保存…' : error ? '重试保存' : '保存足迹' }}
        </button>
        <p class="caption">
          图文只保存在当前浏览器。更换设备、网址或清除网站数据后将无法看到，请及时下载明信片。
        </p>
      </div>
    </form>
  </section>
  <EmptyState
    v-else
    title="地点或站次已失效"
    hint="本次没有写入足迹。"
    :target="linked ? '/route' : '/map'"
    :label="linked ? '回到路线' : '回到地图'"
  />
</template>
<style scoped>
.visit {
  max-width: 1100px;
  padding-top: 1rem;
}
form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7%;
  align-items: start;
}
.visual {
  aspect-ratio: 1;
  background: #fff;
  padding: 10px;
  transform: rotate(-1.5deg);
  box-shadow: 0 6px 16px #201b101f;
  margin-bottom: 1.3rem;
}
.visual > * {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 0;
}
h1 {
  font-size: clamp(27px, 3.2vw, 46px);
  margin: 0.7rem 0 1rem;
}
.meta {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--muted);
  margin: 0.4rem 0;
}
.meta svg {
  width: 17px;
}
fieldset {
  margin: 1.3rem 0 0.85rem;
  padding: 0;
  border: 0;
}
label,
legend {
  font-weight: 600;
  padding: 0;
}
label {
  display: flex;
  justify-content: space-between;
}
.switches button {
  border: 1px solid var(--line);
  font-size: 0.93rem;
  padding: 0.46rem 0.85rem;
}
.primary {
  width: 100%;
  margin: 0.8rem 0;
}
@media (max-width: 900px) {
  form {
    display: flex;
    flex-direction: column;
    gap: 1.3rem;
  }
  form > div {
    width: 100%;
  }
  .visual {
    aspect-ratio: auto;
    height: min(54vw, 320px);
    transform: rotate(-0.65deg);
    margin-bottom: 0.4rem;
  }
  .visual img {
    background: #faf7f2;
  }
  .visit {
    max-width: 580px;
    padding-top: 0.5rem;
  }
  .back {
    margin-bottom: 0.3rem;
  }
  .switches button {
    padding: 0.42rem 0.72rem;
  }
}
</style>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  Eye,
  Globe2,
  Hash,
  ImagePlus,
  MapPin,
  PenLine,
  X,
} from 'lucide-vue-next'
import {
  emptyDraft,
  normalizeTopics,
  textLength,
  validatePost,
  maxPictures,
  maxPhotoBytes,
  validKey,
} from '../domain/community'
import { guardForm, useBack } from '../services/ui'
import { campusOf, campuses, isCampus, spotsForCampus } from '../domain/campuses'
import { boards, isBoard } from '../domain/community'
import { explain, readMedia, getSnapshot } from '../services/api'
import { findVisit } from '../storage/visits'
import { preparePhoto } from '../services/images'
import { api, field, signIn, postDetail } from '../services/community'
import { useCommunity } from '../stores/community'
import { useWander } from '../stores/wander'
import { getDraft, saveDraft, removeDraft } from '../storage/drafts'
import DraftImage from '../components/DraftImage.vue'
import SpotArt from '../components/SpotArt.vue'
const route = useRoute(),
  router = useRouter(),
  store = useWander(),
  feed = useCommunity()
const back = useBack(() => '/explore')
const draft = ref(emptyDraft()),
  busy = ref(false),
  loading = ref(true),
  failed = ref(''),
  warning = ref(''),
  offline = ref(false)
const name = ref(''),
  tags = ref(''),
  preview = ref(false),
  mode = ref('none'),
  note = ref(''),
  sending = ref(''),
  original = ref(''),
  finished = ref(false)
const topics = computed(() => normalizeTopics(tags.value))
const resumeId = field(route.query.draft),
  visitId = field(route.query.visit)
const cardId = field(route.query.card)
const places = computed(() => spotsForCampus(store.spots, draft.value.campus))
const illustration = computed(
  () => store.lookup[draft.value.spot || (draft.value.campus === 'LIHU' ? 'SZU-LH-01' : 'SZU-YH-01')],
)
const suggestion = computed(
  () =>
    ({
      DAILY: '',
      HELP: '说说遇到了什么问题、希望得到哪方面的帮助。',
      LOST: '建议写明物品、时间和大致地点。请遮挡学号、证件和联系方式。',
      BUDDY: '写下活动、时间和集合区域，感兴趣的同学可以在评论区留言。请勿公开手机号和宿舍门牌。',
      FOOD: '',
      PHOTO: '',
    })[draft.value.category],
)
function chooseCampus(event: Event) {
  const input = event.target as HTMLSelectElement
  const value = isCampus(input.value) ? input.value : ''
  if (draft.value.spot && campusOf(draft.value.spot) !== value) {
    if (!confirm('更换校区将清除关联地点，继续吗？')) {
      input.value = draft.value.campus
      return
    }
    changeMode('none')
  }
  draft.value.campus = value
}
function pickSpot(event: Event) {
  const code = (event.target as HTMLSelectElement).value
  draft.value.spot = code
  if (code) draft.value.campus = campusOf(code)
}
const loginLink = ref<HTMLAnchorElement>()
const snapshot = computed(() =>
  JSON.stringify([
    draft.value.category,
    draft.value.campus,
    draft.value.title,
    draft.value.content,
    tags.value,
    draft.value.location,
    draft.value.spot,
    draft.value.photos.map((x) => x.id),
  ]),
)
guardForm(
  () => !loading.value && !finished.value && !failed.value && snapshot.value !== original.value,
  () => busy.value,
)
async function start() {
  loading.value = true
  failed.value = ''
  offline.value = false
  try {
    await feed.identify().catch(() => {
      offline.value = true
    })
    name.value = feed.viewer.nickname
    if (resumeId && validKey(resumeId)) {
      const recovered = await getDraft(resumeId, feed.viewer.profile)
      draft.value = recovered
      if (!recovered.scope && feed.viewer.profile) await saveDraft(recovered, feed.viewer.profile)
      note.value = '已恢复本机草稿，修改后记得再次保存。'
    } else if (route.name === 'edit-post') {
      const { post } = await postDetail(field(route.params.id))
      if (!post.mine) throw new Error('只有作者可以编辑这条动态。')
      const { id, title, content, topics, location, spot, revision, updated } = post
      draft.value = {
        id,
        category: post.category,
        campus: post.campus,
        title,
        content,
        topics,
        location,
        spot,
        revision,
        updated,
        editing: true,
        photos: post.photos.map((id) => ({ id })),
      }
    } else if (cardId) {
      const card = (await getSnapshot()).cards.find((c) => c.id === cardId)
      const image = card && (await readMedia(card.image))
      if (!image) throw new Error('在这台设备上找不到明信片。')
      draft.value.photos = [{ id: crypto.randomUUID(), blob: image.blob }]
      note.value = '只带入了明信片成图。请检查图中的日期、路线、寄语与照片，确认后再公开。'
    } else if (visitId) {
      const visit = await findVisit(visitId)
      if (!visit) throw new Error('这条足迹不在当前浏览器中。')
      draft.value.content = visit.note || ''
      draft.value.spot = visit.code
      note.value = '已复制这条足迹。公开前可移除照片或地点，原手账保持私密。'
      if (visit.photo) {
        const photo = await readMedia(visit.photo)
        if (photo) draft.value.photos = [{ id: crypto.randomUUID(), blob: photo.blob }]
        else warning.value = '原照片不可用，已复制文字。'
      }
    } else {
      if (isCampus(route.query.campus)) draft.value.campus = route.query.campus
      if (isBoard(route.query.category)) draft.value.category = route.query.category
      draft.value.spot = field(route.query.spot)
      draft.value.topics = normalizeTopics(field(route.query.topic))
    }
    if (draft.value.spot) draft.value.campus = campusOf(draft.value.spot)
    mode.value = draft.value.spot ? 'spot' : draft.value.location ? 'custom' : 'none'
    tags.value = draft.value.topics.join(' ')
    original.value = snapshot.value
  } catch (e) {
    failed.value = explain(e)
  } finally {
    loading.value = false
  }
}
function changeMode(value: string) {
  mode.value = value
  draft.value.spot = ''
  draft.value.location = ''
}
async function choose(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (busy.value || !files.length) return
  warning.value = ''
  const free = maxPictures - draft.value.photos.length
  if (files.length > free) warning.value = '最多添加 9 张照片，超出的部分未添加。'
  busy.value = true
  try {
    for (const file of files.slice(0, free)) {
      const { id, blob } = await preparePhoto(file)
      if (blob.size > maxPhotoBytes) throw new Error('图片压缩后仍大于 3 MiB，请换一张较小的图片。')
      draft.value.photos.push({ id, blob })
    }
  } catch (e) {
    warning.value = explain(e)
  } finally {
    busy.value = false
  }
}
function move(index: number, to: number) {
  const list = draft.value.photos
  list.splice(to, 0, ...list.splice(index, 1))
}
function togglePreview() {
  preview.value = !preview.value
  window.scrollTo(0, 0)
}
async function save(login = false) {
  if (busy.value) return
  busy.value = true
  warning.value = ''
  try {
    draft.value.topics = topics.value
    await saveDraft(draft.value, feed.viewer.profile)
    original.value = snapshot.value
    note.value = '已保存到「我的 · 草稿」，仅在本机可见。'
    store.notice('草稿已保存到本机')
    if (login) {
      busy.value = false
      await nextTick()
      loginLink.value?.click()
    }
  } catch (e) {
    warning.value = explain(e)
  } finally {
    busy.value = false
  }
}
async function reconnect() {
  try {
    await feed.identify()
    name.value = feed.viewer.nickname
    offline.value = false
    warning.value = ''
  } catch (e) {
    warning.value = explain(e)
  }
}
async function publish() {
  if (busy.value || finished.value) return
  const d = draft.value
  d.topics = topics.value
  warning.value = validatePost(d)
  if (warning.value) return
  if (!preview.value) {
    togglePreview()
    return
  }
  busy.value = true
  try {
    const account = feed.viewer.profile
    const current = await feed.identify()
    if (!current.signedIn || current.profile !== account)
      throw new Error('登录状态已改变，请核对账户后重新发布。')
    if (!current.nickname) await feed.setNickname(name.value)
    const { id, title, content, topics, location, spot, revision, photos } = d
    for (const [index, photo] of photos.entries()) {
      if (!photo.blob) continue
      sending.value = '上传图片 ' + (index + 1) + ' / ' + photos.length
      await api('media/' + photo.id, 'PUT', photo.blob)
    }
    sending.value = '正在保存…'
    await api(d.editing ? 'posts/' + id : 'posts', d.editing ? 'PUT' : 'POST', {
      id,
      title,
      content,
      topics,
      location,
      category: d.category,
      campus: d.campus,
      spot,
      revision,
      photos: photos.map((p) => p.id),
    })
    finished.value = true
    const cleared = await removeDraft(id).then(
      () => true,
      () => false,
    )
    store.notice((d.editing ? '公开修改已保存' : '动态已公开') + (cleared ? '' : '，本机草稿未清除'))
    feed.invalidate()
    busy.value = false
    await router.replace('/post/' + id)
  } catch (e) {
    warning.value = explain(e)
  } finally {
    busy.value = false
    sending.value = ''
  }
}
start()
</script>
<template>
  <section class="community composer">
    <button class="link" @click="back"><ChevronLeft />返回</button>
    <header class="community-head">
      <h1 class="brush">{{ preview ? '发布预览' : draft.editing ? '编辑动态' : '发动态' }}</h1>
      <button v-if="!loading && !failed" class="small-btn" :disabled="busy" @click="save()">
        存草稿
      </button>
    </header>
    <p v-if="loading" class="muted">正在展开信纸…</p>
    <p v-else-if="failed" class="error" role="alert">
      {{ failed }} <button class="link" @click="start">重试</button>
    </p>
    <template v-else>
      <p v-if="note" class="edit-note">{{ note }}</p>
      <div class="split-page">
        <fieldset class="paper write-sheet" :disabled="busy" v-show="!preview">
          <div class="edit-filters">
            <label
              >板块<select v-model="draft.category" aria-label="发布板块" :disabled="draft.editing">
                <option v-for="(name, k) in boards" :key="k" :value="k">{{ name }}</option>
              </select></label
            >
            <label
              >校区<select aria-label="发布校区" :value="draft.campus" @change="chooseCampus">
                <option value="">全校通用</option>
                <option v-for="(name, k) in campuses" :key="k" :value="k">{{ name }}</option>
              </select></label
            >
          </div>
          <p class="edit-note suggestion" v-if="suggestion">{{ suggestion }}</p>
          <input
            v-model="draft.title"
            class="title-field"
            aria-label="标题"
            maxlength="100"
            placeholder="标题（选填）"
          />
          <textarea
            v-model="draft.content"
            aria-label="动态正文"
            rows="5"
            placeholder="今天有什么想分享的？"
            maxlength="2000"
          ></textarea>
          <small class="count">{{ textLength(draft.content) }} / 2000</small>
          <div class="photo-board">
            <div v-for="(photo, i) in draft.photos" :key="photo.id" class="attachment">
              <DraftImage :photo="photo" /><span v-if="!i">封面</span>
              <button
                class="icon remove-pic"
                :aria-label="'移除第 ' + (i + 1) + ' 张'"
                @click="draft.photos.splice(i, 1)"
              >
                <X />
              </button>
              <div v-if="draft.photos.length > 1" class="photo-moves">
                <button v-if="i" :aria-label="'第 ' + (i + 1) + ' 张前移'" @click="move(i, i - 1)">
                  <ArrowLeft /></button
                ><button v-if="i" @click="move(i, 0)">设封面</button
                ><button
                  v-if="i < draft.photos.length - 1"
                  :aria-label="'第 ' + (i + 1) + ' 张后移'"
                  @click="move(i, i + 1)"
                >
                  <ArrowRight />
                </button>
              </div>
            </div>
            <label class="add-pic" v-if="draft.photos.length < maxPictures"
              ><ImagePlus />加照片 {{ draft.photos.length }}/9<input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                aria-label="添加照片"
                @change="choose"
            /></label>
          </div>
          <small>最多 9 张，单张不超过 10 MiB · JPEG、PNG、WebP</small>
          <label class="options-line"
            ><Hash />话题<input v-model="tags" aria-label="话题" placeholder="选填，空格分隔，最多 5 个"
          /></label>
          <div class="options-line">
            <MapPin />地点<select
              :value="mode"
              aria-label="地点方式"
              @change="changeMode(($event.target as HTMLSelectElement).value)"
            >
              <option value="none">不添加地点</option>
              <option value="spot">校园地点</option>
              <option value="custom">手写地点</option>
            </select>
            <button
              v-if="mode !== 'none'"
              class="icon"
              aria-label="清除地点"
              @click="changeMode('none')"
            >
              <X />
            </button>
          </div>
          <select
            v-if="mode === 'spot'"
            class="place-field"
            :value="draft.spot"
            @change="pickSpot"
            aria-label="关联校园地点"
          >
            <option value="">请选择校园地点</option>
            <option v-for="s in places" :key="s.code" :value="s.code">{{ s.name }}</option>
            <option v-if="draft.spot && !store.lookup[draft.spot]" :value="draft.spot">
              {{ draft.spot }}
            </option>
          </select>
          <input
            v-if="mode === 'custom'"
            class="place-field"
            v-model="draft.location"
            aria-label="手写地点"
            placeholder="写一个地点，例如南门咖啡店"
            maxlength="60"
          />
        </fieldset>
        <article v-if="preview" class="paper post-body preview-body">
          <p class="byline">
            <span class="initial">{{ Array.from(feed.viewer.nickname || name)[0] || '我' }}</span
            >{{ feed.viewer.nickname || name || '我的昵称' }}
          </p>
          <div class="post-meta">
            <span>{{ boards[draft.category] }}</span
            ><span>{{ draft.campus ? campuses[draft.campus] + '校区' : '全校通用' }}</span>
          </div>
          <div v-if="draft.photos.length" class="proof-photos">
            <DraftImage v-for="photo in draft.photos" :key="photo.id" :photo="photo" />
          </div>
          <h2 v-if="draft.title">{{ draft.title }}</h2>
          <p class="prose">{{ draft.content }}</p>
          <p v-if="!draft.content.trim() && !draft.photos.length" class="muted">
            写点内容或加一张照片就能发布。
          </p>
          <div class="post-meta">
            <span v-for="t in topics" :key="t">#{{ t }}</span
            ><span v-if="draft.spot || draft.location"
              ><MapPin />{{ store.lookup[draft.spot]?.name || draft.location || draft.spot }}</span
            >
          </div>
        </article>
        <aside class="paper send-box">
          <SpotArt v-if="!preview && illustration" :spot="illustration" />
          <h2><Globe2 />公开范围</h2>
          <p v-if="preview && suggestion" class="edit-note">{{ suggestion }}</p>
          <p class="muted">任何人都能看到你发布的图文和昵称。请检查照片和地点，避免透露个人信息。</p>
          <div v-if="offline">
            <p class="error">暂时无法确认登录状态。</p>
            <button class="link" @click="reconnect">重新连接</button>
          </div>
          <label v-else-if="feed.viewer.signedIn && !feed.viewer.nickname" class="nickname"
            >公开昵称<input
              v-model="name"
              aria-label="公开昵称"
              :disabled="busy"
              placeholder="首次发布前设置"
              maxlength="16"
          /></label>
          <p v-else-if="!feed.viewer.signedIn" class="login-note">
            用 ChatGPT 登录后发布。登录前会先保存本机草稿。
          </p>
          <p class="error" role="alert" v-if="warning">{{ warning }}</p>
          <button v-if="!preview" class="primary" :disabled="busy" @click="togglePreview">
            <Eye />预览动态
          </button>
          <template v-else>
            <button class="secondary" :disabled="busy" @click="togglePreview">
              <PenLine />继续编辑
            </button>
            <button
              v-if="feed.viewer.signedIn && !offline"
              class="primary"
              :disabled="busy"
              @click="publish"
            >
              {{ sending || (draft.editing ? '保存公开修改' : '公开发布') }}
            </button>
            <button v-else-if="!offline" class="primary" :disabled="busy" @click="save(true)">
              登录后发布
            </button>
          </template>
          <a ref="loginLink" hidden :href="signIn('/post/new?draft=' + draft.id)" target="_top"
            >登录并找回草稿</a
          >
        </aside>
      </div></template
    >
  </section>
</template>

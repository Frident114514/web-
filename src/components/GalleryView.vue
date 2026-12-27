<script setup lang="ts">
import { ref } from 'vue'
import { ChevronLeft, ChevronRight, X, Expand } from 'lucide-vue-next'
import { pictureUrl } from '../domain/community'
const props = defineProps<{ photos: string[] }>()
const index = ref(0),
  dialog = ref<HTMLDialogElement>()
function step(n: number) {
  index.value = (index.value + n + props.photos.length) % props.photos.length
}
let x = 0,
  y = 0
function begin(e: TouchEvent) {
  x = e.touches[0].clientX
  y = e.touches[0].clientY
}
function end(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - x
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - y))
    step(dx < 0 ? 1 : -1)
}
</script>
<template>
  <div
    class="gallery"
    @keydown.left.prevent="step(-1)"
    @keydown.right.prevent="step(1)"
    @touchstart.passive="begin"
    @touchend.passive="end"
  >
    <button class="gallery-main" aria-label="查看大图" @click="dialog?.showModal()">
      <img
        :key="photos[index]"
        :src="pictureUrl(photos[index])"
        :alt="'动态配图 ' + (index + 1)"
      /><Expand />
    </button>
    <div class="gallery-nav" v-if="photos.length > 1">
      <button class="icon" aria-label="上一张" @click="step(-1)"><ChevronLeft /></button>
      <div>
        <button
          v-for="(photo, i) in photos"
          :key="photo"
          :aria-label="'查看第 ' + (i + 1) + ' 张'"
          :aria-pressed="index === i"
          @click="index = i"
        >
          <img :src="pictureUrl(photo)" alt="" />
        </button>
      </div>
      <button class="icon" aria-label="下一张" @click="step(1)"><ChevronRight /></button>
    </div>
    <dialog ref="dialog" class="zoomed" aria-label="大图浏览" @click.self="dialog?.close()">
      <button class="icon close-zoom" aria-label="关闭大图" @click="dialog?.close()"><X /></button>
      <button v-if="photos.length > 1" class="icon" aria-label="上一张" @click="step(-1)">
        <ChevronLeft />
      </button>
      <img v-if="dialog" :src="pictureUrl(photos[index])" :alt="'动态配图 ' + (index + 1)" />
      <button v-if="photos.length > 1" class="icon" aria-label="下一张" @click="step(1)">
        <ChevronRight /></button
      ><span aria-live="polite">{{ index + 1 }} / {{ photos.length }}</span>
    </dialog>
  </div>
</template>

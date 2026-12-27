import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import * as api from '../services/api'
import {
  openTrip,
  resolveProgress,
  type Trip,
  type Snapshot,
  type Media,
  type Visit,
  type Card,
} from '../domain/trips'
import { campusOf, isCampus, spotsForCampus, type Campus } from '../domain/campuses'
import type { Spot } from '../domain/spots'
export const useWander = defineStore('wander', () => {
  const spots = shallowRef<Spot[]>([])
  const campus = ref<Campus>('YUEHAI')
  try {
    const last = localStorage.getItem('wander-map-campus')
    if (isCampus(last)) campus.value = last
  } catch {
    /* Browsing without local preferences is supported. */
  }
  function switchCampus(next: Campus) {
    campus.value = next
    try {
      localStorage.setItem('wander-map-campus', next)
    } catch {
      /* optional */
    }
  }
  const campusSpots = computed(() => spotsForCampus(spots.value, campus.value))
  const stampCount = (area: Campus | '') =>
    data.value.stamps.filter((s) => !area || campusOf(s.code) === area).length
  const data = shallowRef<Snapshot>({ visits: [], stamps: [], trips: [], cards: [] })
  const lookup = computed(() =>
    spots.value.reduce<Record<string, Spot>>((index, s) => {
      index[s.code] = s
      return index
    }, Object.create(null)),
  )
  const current = computed(() => data.value.trips.find(openTrip))
  const progress = computed(() =>
    current.value ? resolveProgress(current.value, data.value.visits) : undefined,
  )
  const stampFor = (code: string) => data.value.stamps.find((s) => s.code === code)
  const ready = ref(false),
    loading = ref(false),
    busy = ref(false),
    error = ref(''),
    message = ref(''),
    newStamp = ref('')
  let timer: number
  function notice(text: string, stamp = '') {
    window.clearTimeout(timer)
    message.value = text
    newStamp.value = stamp
    timer = window.setTimeout(() => {
      message.value = ''
      newStamp.value = ''
    }, 2400)
  }
  async function hydrate() {
    if (loading.value) return
    loading.value = true
    error.value = ''
    try {
      spots.value = await api.loadSpots()
      data.value = await api.getSnapshot()
      ready.value = true
    } catch (e) {
      error.value = spots.value.length
        ? '无法打开本地手账，请允许网站存储后重试。'
        : e instanceof Error && e.message.includes('地点')
          ? e.message
          : '地点加载失败，请检查网络后重试。'
    } finally {
      loading.value = false
    }
  }
  async function write<T>(save: () => Promise<T>) {
    if (busy.value) throw new Error('上一笔还在保存，请稍候。')
    busy.value = true
    try {
      const result = await save()
      data.value = await api.getSnapshot()
      return result
    } finally {
      busy.value = false
    }
  }
  const saveTrip = (trip: Trip) => write(() => api.saveTrip(trip))
  const archiveCard = (card: Card, media: Media) => write(() => api.archiveCard(card, media))
  async function submitVisit(visit: Visit, photo?: Media) {
    const had = stampFor(visit.code)
    const saved = await write(() => api.recordVisit(visit, photo))
    const earned =
      !had && stampFor(saved.code)?.visitId === saved.id ? lookup.value[saved.code].stamp : ''
    notice(earned ? '足迹已保存，获得「' + earned + '」邮戳' : '足迹已保存', earned)
    return saved
  }
  return {
    spots,
    campus,
    campusSpots,
    switchCampus,
    stampCount,
    lookup,
    data,
    current,
    progress,
    stampFor,
    ready,
    loading,
    busy,
    error,
    hydrate,
    notice,
    message,
    newStamp,
    saveTrip,
    submitVisit,
    archiveCard,
  }
})

// Community fields adapted from Moment-Sync ed63115 PostEditor and CreatePostRequest.
import { campusOf, isCampus, type Campus } from './campuses'
export const boards = {
  DAILY: '校园日常',
  HELP: '求助问答',
  LOST: '失物招领',
  BUDDY: '找搭子',
  FOOD: '美食推荐',
  PHOTO: '摄影风景',
} as const
export type Board = keyof typeof boards
export type PostState = 'OPEN' | 'CLOSED' | 'NONE'
export const isBoard = (v: unknown): v is Board => typeof v === 'string' && Object.hasOwn(boards, v)
export const categoryLabel = (v: Board) => boards[v]
const labels: Partial<Record<Board, [string, string]>> = {
  HELP: ['待解决', '已解决'],
  LOST: ['寻找中', '已找回'],
  BUDDY: ['招募中', '已结束'],
}
export const initialState = (v: Board): PostState => (labels[v] ? 'OPEN' : 'NONE')
export const stateLabel = (v: Board, status: PostState) =>
  status === 'NONE' ? '' : labels[v]?.[status === 'OPEN' ? 0 : 1] || ''
export const maxPictures = 9
export const maxPhotoBytes = 3 * 1024 * 1024
export const maxTopics = 5
export const textLength = (s: string) => Array.from(s).length
export const validKey = (x: unknown): x is string =>
  typeof x === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x)
export interface PostFields {
  category: Board
  campus: Campus | ''
  title: string
  content: string
  topics: string[]
  spot: string
  location: string
}
export interface Post extends PostFields {
  state: PostState
  publicId: string | null
  id: string
  photos: string[]
  author: string
  mine: boolean
  created: number
  updated: number
  revision: number
  likes: number
  liked: boolean
  saved: boolean
  comments: number
}
export interface Notification {
  id: string
  post: string
  author: string
  content: string
  title: string
  created: number
  unread: boolean
  isReply: boolean
}
export interface Reply {
  parentId: string | null
  parentAuthor: string | null
  id: string
  author: string
  mine: boolean
  content: string
  created: number
}
export interface Viewer {
  signedIn: boolean
  nickname: string
  profile: string
  publicId?: string | null
  username?: string
}
export interface DraftPhoto {
  id: string
  blob?: Blob
}
export interface Draft extends PostFields {
  id: string
  photos: DraftPhoto[]
  editing: boolean
  revision: number
  updated: number
}
export function normalizeTopics(text: string) {
  return Array.from(new Set(text.split(/[\s#,，、]+/u).filter(Boolean)))
}
export function validatePost(input: PostFields & { photos: unknown[] }) {
  if (!input.content.trim() && !input.photos.length) return '写点内容或加一张照片就能发布。'
  if (textLength(input.title) > 100 || textLength(input.content) > 2000)
    return '标题最多 100 字，正文最多 2000 字。'
  if (input.photos.length > maxPictures) return '最多添加 9 张照片。'
  if (
    input.topics.length > maxTopics ||
    input.topics.some((t) => !t.trim() || textLength(t) > 20 || /[\s#,，、]/u.test(t))
  )
    return '最多 5 个话题，每个话题不超过 20 个字。'
  if (!isBoard(input.category)) return '请选择有效板块。'
  if (input.campus !== '' && !isCampus(input.campus)) return '请选择有效校区。'
  if (input.campus && input.spot && campusOf(input.spot) !== input.campus) return '校区和地点不一致。'
  if (input.spot && !campusOf(input.spot)) return '所选地点已失效，请清除或重新选择。'
  if (input.spot && input.location.trim()) return '请保留一个地点。'
  if (textLength(input.location) > 60) return '地点最多 60 个字。'
  return ''
}
// Illustrated examples reference public campus art by directory code. User
// uploads continue to require a server-checked UUID and an owner.
export function pictureUrl(id: string) {
  const campus = campusOf(id)
  if (campus) return '/scenery/' + campus.toLowerCase() + '/' + id.slice(-2) + '.webp'
  return '/api/community/media/' + id
}
export const emptyDraft = (): Draft => ({
  id: crypto.randomUUID(),
  category: 'DAILY',
  campus: '',
  title: '',
  content: '',
  topics: [],
  location: '',
  spot: '',
  photos: [],
  editing: false,
  revision: 0,
  updated: Date.now(),
})

import { validRoute } from './campuses'
import type { Spot } from './spots'
export type TripStatus = 'draft' | 'active' | 'completed' | 'ended'
export interface Trip {
  id: string
  title: string
  codes: string[]
  status: TripStatus
  revision: number
  startedAt?: number
  endedAt?: number
}
export interface Visit {
  id: string
  code: string
  time: number
  note: string
  mood: string
  photo?: string
  tripId?: string
  index?: number
}
export interface Stamp {
  code: string
  visitId: string
  time: number
}
export interface Media {
  id: string
  blob: Blob
  width: number
  height: number
}
export interface Card {
  id: string
  source: 'visit' | 'trip'
  sourceId: string
  time: number
  title: string
  greeting: string
  stops: Pick<Spot, 'code' | 'name' | 'stamp' | 'x' | 'y'>[]
  image: string
}
export interface Snapshot {
  visits: Visit[]
  trips: Trip[]
  stamps: Stamp[]
  cards: Card[]
}
export const openTrip = (trip: Trip) => trip.status === 'draft' || trip.status === 'active'
export function addStop(codes: string[], code: string) {
  return codes.includes(code) ? codes : [...codes, code]
}
export function removeStop(codes: string[], code: string) {
  return codes.filter((c) => c !== code)
}
export function moveStop(codes: string[], from: number, to: number) {
  if (from === to || ![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < codes.length))
    return codes
  const next = [...codes]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}
export function startTrip(draft: Trip): Trip {
  if (draft.status !== 'draft' || draft.codes.length < 2 || !validRoute(draft.codes))
    throw new Error('至少选择两个不同的地点才能出发。')
  return { ...draft, status: 'active', startedAt: Date.now() }
}
export function resolveProgress(trip: Trip, visits: Visit[]) {
  const ordered = trip.codes.map((code, i) =>
    visits.find((v) => v.tripId === trip.id && v.index === i && v.code === code),
  )
  const first = ordered.findIndex((v) => !v)
  const count = first === -1 ? ordered.length : first
  return { count, ordered, current: trip.codes[count], next: trip.codes[count + 1] }
}

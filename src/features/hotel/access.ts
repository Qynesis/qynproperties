import { useEffect, useState } from 'react'
import { useSession } from '../session/session'

/** Features and data each hotel can use. The hotel superadmin turns them on or off per hotel. */
export const featureGroups = [
  { group: 'Reports', items: [
    ['reports.kpis', 'KPI overview & trends', 'Occupancy, ADR, RevPAR, revenue with period comparison'],
    ['reports.revenue', 'Revenue & rate analysis', 'Daily revenue, room-type performance, day-of-week patterns'],
    ['reports.channels', 'Channels & segments', 'Booking source mix, segments, cancellations by channel'],
    ['reports.pace', 'Booking pace & forecast', 'On-the-books vs forecast for the next 30 nights'],
    ['reports.guests', 'Guest insights', 'Lead time, length of stay, guest origin, repeat guests'],
    ['reports.operations', 'Operations & labour', 'Housekeeping load, staff hours, cost per occupied room'],
  ] },
  { group: 'Bookings', items: [
    ['bookings.board', 'Occupancy board', 'Live room-by-room board with day-by-day playback'],
    ['bookings.hover', 'Room details on hover', 'Guest, dates, rate and balance in a pop-up'],
    ['bookings.quick', 'Quick actions on the board', 'Check in, check out, mark clean, block from the board'],
    ['bookings.finder', 'Availability finder', 'Search open rooms by dates and guests'],
  ] },
  { group: 'Staff', items: [
    ['staff.timeline', 'Shift timeline', 'Visual day roster with now marker'],
    ['staff.coverage', 'Coverage vs targets', 'Hourly staffing by department against minimums'],
    ['staff.cost', 'Labour cost', 'Hours and cost per department'],
  ] },
  { group: 'Data visibility', items: [
    ['data.revenue', 'Revenue figures for managers', 'When off, managers see occupancy but not money'],
    ['data.contacts', 'Guest phone numbers', 'When off, phone numbers are masked'],
    ['data.export', 'CSV exports', 'Allow managers to download report data'],
  ] },
] as const
export type FeatureKey = typeof featureGroups[number]['items'][number][0]
const allKeys = featureGroups.flatMap((g) => g.items.map((i) => i[0])) as FeatureKey[]
const storageKey = (hotelId: string) => 'qynesis:hotel-features:' + hotelId
const EVENT = 'qynesis-hotel-features'

export function readFeatures(hotelId: string): Record<FeatureKey, boolean> {
  let saved: Partial<Record<FeatureKey, boolean>> = {}
  try { saved = JSON.parse(localStorage.getItem(storageKey(hotelId)) ?? '{}') } catch { saved = {} }
  return Object.fromEntries(allKeys.map((k) => [k, saved[k] ?? true])) as Record<FeatureKey, boolean>
}
export function writeFeatures(hotelId: string, next: Record<FeatureKey, boolean>) {
  localStorage.setItem(storageKey(hotelId), JSON.stringify(next))
  window.dispatchEvent(new CustomEvent(EVENT, { detail: hotelId }))
}

export const isSuperadmin = (account: { id: string; role: string }) => account.id.startsWith('hotel-admin:') || account.role === 'Hotel Superadmin'

/** `on(key)` — superadmins always see everything; managers see what is enabled for their hotel. */
export function useHotelAccess(hotelId?: string) {
  const { account } = useSession()
  const id = hotelId ?? account.workspace?.id ?? ''
  const [features, setFeatures] = useState(() => readFeatures(id))
  useEffect(() => {
    setFeatures(readFeatures(id))
    const refresh = () => setFeatures(readFeatures(id))
    window.addEventListener(EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => { window.removeEventListener(EVENT, refresh); window.removeEventListener('storage', refresh) }
  }, [id])
  const superadmin = isSuperadmin(account)
  return {
    superadmin, features,
    on: (key: FeatureKey) => superadmin || features[key],
    set: (key: FeatureKey, value: boolean) => { const next = { ...readFeatures(id), [key]: value }; writeFeatures(id, next); setFeatures(next) },
    setAll: (value: boolean) => { const next = Object.fromEntries(allKeys.map((k) => [k, value])) as Record<FeatureKey, boolean>; writeFeatures(id, next); setFeatures(next) },
  }
}

export const maskPhone = (phone: string) => phone.replace(/\d(?=(?:\D*\d){3})/g, '•')

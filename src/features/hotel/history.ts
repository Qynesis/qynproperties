/* Booking ledger + hotel analytics (occupancy, ADR, RevPAR, pace, channels, guests).
   Real stays from the desk are used as-is. For the demo, older nights are filled with a
   deterministic sample history so the reports have enough data to be meaningful. */
import { dayAfter, nights, type Desk, type Stay } from './stays'

export type Booking = {
  id: string; guest: string; room: string; type: string; start: string; end: string; booked: string; rate: number
  channel: string; segment: string; origin: string; status: 'Stayed' | 'In house' | 'Upcoming' | 'Cancelled' | 'No-show'; sample: boolean; repeat: boolean
}
export const channels = ['Direct', 'Booking.com', 'Expedia', 'Walk-in', 'Corporate', 'Agent'] as const
export const segments = ['Leisure', 'Business', 'Group', 'Long stay'] as const
const origins = ['Bangladesh', 'India', 'UAE', 'United Kingdom', 'United States', 'Saudi Arabia', 'Germany', 'Malaysia']
const first = ['Ayesha', 'Rahim', 'Sara', 'John', 'Mina', 'Omar', 'Lena', 'Karim', 'Priya', 'David', 'Fatima', 'Hasan', 'Emma', 'Ali', 'Nadia', 'Leo']
const last = ['Khan', 'Rahman', 'Smith', 'Chowdhury', 'Ahmed', 'Patel', 'Müller', 'Hossain', 'Brown', 'Islam', 'Lee', 'Haque']

function rng(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000 }
}
const pick = <T,>(r: () => number, list: readonly T[], weights?: number[]) => {
  if (!weights) return list[Math.floor(r() * list.length)]!
  const total = weights.reduce((a, b) => a + b, 0); let x = r() * total
  for (let i = 0; i < list.length; i += 1) { x -= weights[i]!; if (x <= 0) return list[i]! }
  return list[list.length - 1]!
}
const weekday = (day: string) => new Date(day + 'T00:00:00Z').getUTCDay()

export function bookingLedger(desk: Desk, today: string, seed: string, historyDays = 120): Booking[] {
  const r = rng(seed)
  const real: Booking[] = desk.stays.map((s, i) => ({
    id: s.id, guest: s.guest, room: s.room, type: desk.rooms.find((x) => x.number === s.room)?.type ?? 'Room', start: s.start, end: s.end,
    booked: dayAfter(s.start, -(3 + (i * 5) % 20)), rate: s.rate, channel: s.source && channels.includes(s.source as typeof channels[number]) ? s.source : pick(r, channels, [34, 26, 14, 8, 12, 6]),
    segment: s.guests >= 3 ? 'Group' : nights(s) >= 5 ? 'Long stay' : pick(r, segments, [55, 35, 5, 5]), origin: pick(r, origins, [40, 12, 10, 8, 8, 8, 7, 7]),
    status: s.status === 'Reserved' ? 'Upcoming' : s.status === 'In house' ? 'In house' : s.status === 'Checked out' ? 'Stayed' : 'Cancelled', sample: false, repeat: i % 4 === 0,
  }))
  const firstReal = desk.stays.reduce((min, s) => (s.start < min ? s.start : min), today)
  const cutoff = dayAfter(firstReal, -1)
  const startDay = dayAfter(today, -historyDays)
  const sample: Booking[] = []
  for (const room of desk.rooms) {
    if (room.state === 'Blocked') continue
    let day = startDay
    while (day < cutoff) {
      const wd = weekday(day)
      const season = 0.62 + 0.18 * Math.sin((Date.parse(day) / 86400000) / 9)
      const demand = season + (wd === 4 || wd === 5 ? 0.16 : wd === 6 ? 0.1 : wd === 0 ? -0.08 : 0)
      if (r() < demand) {
        const los = Math.min(pick(r, [1, 2, 3, 4, 5, 7], [30, 30, 18, 10, 7, 5]), Math.max(1, (Date.parse(cutoff) - Date.parse(day)) / 86400000))
        const end = dayAfter(day, los)
        const channel = pick(r, channels, [32, 27, 15, 7, 13, 6])
        const cancelled = r() < (channel === 'Booking.com' || channel === 'Expedia' ? 0.14 : 0.06)
        const premium = wd === 4 || wd === 5 ? 1.12 : 1
        const discount = channel === 'Corporate' ? 0.88 : channel === 'Agent' ? 0.9 : 1
        const lead = channel === 'Walk-in' ? 0 : Math.round(pick(r, [1, 3, 7, 14, 30, 60], [14, 18, 22, 22, 16, 8]) * (0.6 + r() * 0.8))
        sample.push({
          id: `S-${room.number}-${day}`, guest: `${pick(r, first)} ${pick(r, last)}`, room: room.number, type: room.type, start: day, end, booked: dayAfter(day, -lead),
          rate: Math.round(room.rate * premium * discount * (0.92 + r() * 0.16)), channel, segment: los >= 5 ? 'Long stay' : channel === 'Corporate' ? 'Business' : room.capacity >= 4 && r() < 0.5 ? 'Group' : pick(r, segments, [60, 32, 4, 4]),
          origin: pick(r, origins, [42, 12, 10, 8, 7, 8, 6, 7]), status: cancelled ? 'Cancelled' : r() < 0.02 ? 'No-show' : 'Stayed', sample: true, repeat: r() < 0.18,
        })
        day = cancelled ? dayAfter(day, 1) : end
      } else day = dayAfter(day, 1)
    }
  }
  return [...sample, ...real]
}

export type DayStat = { date: string; supply: number; sold: number; revenue: number; occ: number; adr: number; revpar: number; arrivals: number; departures: number }
const sold = (b: Booking) => b.status !== 'Cancelled' && b.status !== 'No-show'

export function dailyStats(ledger: Booking[], supply: number, from: string, days: number): DayStat[] {
  return Array.from({ length: days }, (_, i) => {
    const date = dayAfter(from, i)
    const covering = ledger.filter((b) => sold(b) && b.start <= date && date < b.end)
    const revenue = covering.reduce((a, b) => a + b.rate, 0)
    return { date, supply, sold: covering.length, revenue, occ: supply ? covering.length / supply : 0, adr: covering.length ? revenue / covering.length : 0, revpar: supply ? revenue / supply : 0,
      arrivals: ledger.filter((b) => sold(b) && b.start === date).length, departures: ledger.filter((b) => sold(b) && b.end === date).length }
  })
}
export function totals(stats: DayStat[]) {
  const roomNights = stats.reduce((a, d) => a + d.sold, 0), supply = stats.reduce((a, d) => a + d.supply, 0), revenue = stats.reduce((a, d) => a + d.revenue, 0)
  return { roomNights, supply, revenue, occ: supply ? roomNights / supply : 0, adr: roomNights ? revenue / roomNights : 0, revpar: supply ? revenue / supply : 0 }
}
export function inRange(ledger: Booking[], from: string, to: string) { return ledger.filter((b) => b.start < to && b.end > from) }
export function groupBy<T extends string>(list: Booking[], key: (b: Booking) => T) {
  const map = new Map<T, { count: number; nights: number; revenue: number; cancelled: number }>()
  for (const b of list) {
    const k = key(b); const cur = map.get(k) ?? { count: 0, nights: 0, revenue: 0, cancelled: 0 }
    const n = Math.max(1, (Date.parse(b.end) - Date.parse(b.start)) / 86400000)
    cur.count += 1; if (sold(b)) { cur.nights += n; cur.revenue += n * b.rate } else cur.cancelled += 1
    map.set(k, cur)
  }
  return [...map.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue || b.count - a.count)
}
export const leadTime = (b: Booking) => Math.max(0, (Date.parse(b.start) - Date.parse(b.booked)) / 86400000)
export const stayLength = (b: Booking) => Math.max(1, (Date.parse(b.end) - Date.parse(b.start)) / 86400000)
export function bucket(values: number[], edges: number[], labels: string[]) {
  return labels.map((label, i) => ({ label, count: values.filter((v) => v >= edges[i]! && (i === edges.length - 1 || v < edges[i + 1]!)).length }))
}
/** Forecast for future nights: same-weekday average occupancy over the last 8 weeks, never below what is already on the books. */
export function forecast(history: DayStat[], future: DayStat[]) {
  return future.map((d) => {
    const wd = weekday(d.date)
    const same = history.filter((h) => weekday(h.date) === wd).slice(-8)
    const avg = same.length ? same.reduce((a, h) => a + h.occ, 0) / same.length : 0
    const adr = same.length ? same.reduce((a, h) => a + h.adr, 0) / same.length : d.adr
    const occ = Math.max(d.occ, avg)
    return { ...d, forecastOcc: occ, forecastRevenue: Math.round(occ * d.supply * (adr || d.adr)) }
  })
}
export type StayLike = Pick<Stay, 'start' | 'end'>

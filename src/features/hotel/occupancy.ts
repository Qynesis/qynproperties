import { roomBoard, type RoomRow } from './roomBoard'
import type { Desk } from './stays'

export const roomStates = ['Available', 'Occupied', 'Arrivals', 'Cleaning', 'Blocked'] as const
export type RoomState = typeof roomStates[number]
export const stateLabel: Record<RoomState, string> = { Available: 'Available', Occupied: 'Occupied', Arrivals: 'Arriving today', Cleaning: 'Cleaning', Blocked: 'Blocked' }

/** Live room counts, using the same rules as the Rooms page so the numbers always match. */
export function roomCounts(desk: Desk, today: string) {
  const rows: RoomRow[] = roomBoard(desk, today)
  const by = Object.fromEntries(roomStates.map((s) => [s, 0])) as Record<RoomState, number>
  for (const r of rows) by[r.status]++
  const sellable = rows.length - by.Blocked
  return { rows, by, total: rows.length, sellable, free: by.Available, occupancy: sellable ? Math.round(100 * by.Occupied / sellable) : 0 }
}

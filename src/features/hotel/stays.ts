import type { HotelClass } from './classes'
export type Room = {
  floor?: string
  number: string
  type: string
  capacity: number
  rate: number
  state: 'Ready' | 'Cleaning' | 'Blocked'
}

export type Stay = {
  id: string
  room: string
  confirmed?: boolean
  arrivalTime?: string
  departureTime?: string
  source?: string
  notes?: string
  guest: string
  phone: string
  guests: number
  start: string
  end: string
  rate: number
  status: 'Reserved' | 'In house' | 'Checked out' | 'Cancelled'
}

export type Desk = { tier?: HotelClass; tasks?: string[]; rooms: Room[]; stays: Stay[] }

export const localDate = (zone: string, now = new Date()) =>
  now.toLocaleDateString('sv-SE', { timeZone: zone })

export const nights = (stay: Pick<Stay,'start'|'end'>) =>
  (Date.parse(stay.end) - Date.parse(stay.start)) / 86400000

export const active = (s: Stay) => s.status === 'Reserved' || s.status === 'In house'

export function available(desk: Desk, room: Room, start: string, end: string, guests: number) {
  return room.state !== 'Blocked' && room.capacity >= guests && !desk.stays.some(s =>
    s.room === room.number && active(s) && s.start < end && start < s.end)
}

export function reserve(desk: Desk, stay: Stay, today: string): Desk {
  if (!stay.guest.trim() || !stay.phone.trim()) throw Error('Enter the guest name and phone.')
  if (stay.start < today || !(nights(stay) >= 1)) throw Error('Choose a future checkout after arrival.')
  if (!Number.isInteger(stay.guests) || stay.guests < 1) throw Error('Enter the number of guests.')
  const room = desk.rooms.find(r => r.number === stay.room)
  if (!room || !available(desk, room, stay.start, stay.end, stay.guests)) throw Error('Select an available room.')
  return { ...desk, stays: [{ ...stay, rate: room.rate, status: 'Reserved' as const }, ...desk.stays] }
}

export function changeRoom(desk: Desk, room: Room): Desk {
  if (!room.number || !room.type || !(room.rate > 0) || !Number.isInteger(room.capacity) || room.capacity < 1) throw Error('Check the room details.')
  const existing = desk.rooms.find(r => r.number === room.number)
  if (!existing) return { ...desk, rooms: [...desk.rooms,room] }
  if (desk.stays.some(s => s.room === room.number && (s.status === 'In house' || (active(s) && room.state === 'Blocked'))))
    throw Error('An active stay prevents this room change.')
  return { ...desk, rooms: desk.rooms.map(r => r === existing ? room : r) }
}

export function transition(desk: Desk, id: string, status: Stay['status'], today: string): Desk {
  const stay = desk.stays.find(s => s.id === id)
  if (!stay || !active(stay)) throw Error('This stay is closed.')
  const room = desk.rooms.find(r => r.number === stay.room)
  if (!room) throw Error('Unknown room.')
  if (stay.status === 'In house' ? status !== 'Checked out' : status !== 'Cancelled' && status !== 'In house')
    throw Error('Invalid booking change.')
  if (status === 'In house') {
    if (today < stay.start || today >= stay.end) throw Error('Check in during the reserved dates.')
    if (room.state !== 'Ready' || desk.stays.some(s => s.room === room.number && s.status === 'In house'))
      throw Error('Complete checkout and cleaning first.')
  }
  const next = { ...desk, stays: desk.stays.map(s => s === stay ? { ...s, status } : s) }
  return status === 'Checked out' ? changeRoom(next, { ...room, state: 'Cleaning' }) : next
}

export function dayAfter(day: string, offset = 1) {
  return new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0,10)
}

export function amend(desk: Desk, replacement: Stay, today: string): Desk {
  const original = desk.stays.find(s => s.id === replacement.id)
  if (original?.status !== 'Reserved') throw Error('Only upcoming reservations can be edited.')
  const next = reserve({ ...desk, stays: desk.stays.filter(s => s !== original) }, replacement, today)
  if (original.room === replacement.room) next.stays[0]!.rate = original.rate
  return next
}

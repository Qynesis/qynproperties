import { active, type Desk, type Room, type Stay } from './stays'

export const categories = ['All rooms','Available','Occupied','Arrivals','Cleaning','Blocked'] as const
export type Category = typeof categories[number]
export type RoomRow = {
  room: Room
  status: Exclude<Category,'All rooms'>
  current?: Stay
  reservations: Stay[]
  floor: string
}

export function roomBoard(desk: Desk, today: string): RoomRow[] {
  const schedule = new Map<string,Stay[]>()
  for (const stay of desk.stays) {
    if (!active(stay)) continue
    if (!schedule.has(stay.room)) schedule.set(stay.room,[])
    schedule.get(stay.room)!.push(stay)
  }
  return desk.rooms.map(room=>{
    const stays = schedule.get(room.number) ?? []
    const current = stays.find(s=>s.status==='In house')
    const reservations = stays.filter(s=>s.status==='Reserved' && s.end>today).sort((a,b)=>a.start.localeCompare(b.start))
    const status = current ? 'Occupied' : room.state!=='Ready' ? room.state :
      reservations[0] && reservations[0].start<=today ? 'Arrivals' : 'Available'
    return { room, current, reservations, status, floor:room.floor || 'Unassigned' }
  })
}

export function editRoom(desk:Desk, updated:Room):Desk {
  const existing = desk.rooms.find(r=>r.number===updated.number)
  if (!existing || !updated.type.trim() || !Number.isInteger(updated.capacity) || updated.capacity<1 ||
    !Number.isFinite(updated.rate) || updated.rate<=0) throw Error('Check room type, capacity and rate.')
  if (desk.stays.some(s=>s.room===updated.number && active(s) && s.guests>updated.capacity))
    throw Error('Capacity is below the guest count of an existing stay.')
  return {...desk,rooms:desk.rooms.map(r=>r===existing ? {...updated,state:r.state} : r)}
}

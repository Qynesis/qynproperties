import type { Workspace } from '../session/workspaces'
import { sampleDesk } from './demo'
import { changeRoom, dayAfter, reserve, transition, type Desk } from './stays'

export const scenarios = ['Regular day', 'Weekend rush', 'Cleaning delay'] as const
export type Scenario = typeof scenarios[number]

export function performanceFor(desk: Desk) {
  const occupied = desk.stays.filter(s => s.status === 'In house')
  const supply = desk.rooms.filter(r => r.state !== 'Blocked').length
  const revenue = occupied.reduce((sum,s)=>sum+Math.round(s.rate*100),0) / 100
  return {
    occupancy: supply ? Math.round(100*occupied.length/supply) : 0,
    adr: occupied.length ? revenue/occupied.length : 0,
    revpar: supply ? revenue/supply : 0,
    revenue,
  }
}

// Each frame is a new inventory snapshot. Playback never reads or writes workspace storage.
export function buildShift(profile: Workspace, today: string, scenario: Scenario) {
  let desk = sampleDesk(profile,today)
  const frames = [{ time:'08:00', message:'Morning handover · 2 arrivals due', room:'', desk }]
  function record(time:string, room:string, message:string) {
    frames.push({time,room,message,desk})
  }
  function clean(time:string, room:string) {
    desk = changeRoom(desk,{ ...desk.rooms.find(r=>r.number===room)!, state:'Ready' })
    record(time,room,'Housekeeping released room '+room)
  }
  function checkIn(time:string,room:string) {
    const stay = desk.stays.find(s=>s.room===room && s.status==='Reserved' && s.start===today)!
    desk = transition(desk,stay.id,'In house',today)
    record(time,room,stay.guest+' checked in · '+room)
  }
  function book(time:string,room:string,guest:string) {
    desk = reserve(desk,{ id:'practice-'+room,room,guest,start:today,end:dayAfter(today,2),
      guests:2,phone:'Practice',rate:0,status:'Reserved' },today)
    record(time,room,guest+' reserved room '+room)
  }
  book('08:45','103','Kai Chen')
  clean('09:20','104')
  const departure = desk.stays.find(s=>s.status==='In house' && s.end===today)!
  desk = transition(desk,departure.id,'Checked out',today)
  record('10:30','101','Maya Chen checked out · cleaning requested')
  book('11:15','101','Alex Santos')
  if (scenario !== 'Cleaning delay') clean('12:00','101')
  checkIn('13:15','102')
  checkIn('14:00','202')
  if (scenario === 'Cleaning delay') {
    record('14:20','101','Alex is waiting for room 101 to be cleaned')
    clean('15:10','101')
  }
  checkIn('15:20','101')
  checkIn('16:00','103')
  if (scenario === 'Weekend rush') {
    book('16:20','104','Zain Noor')
    book('16:30','203','Rose Iqbal')
    book('16:50','204','Rosa Lopez')
    checkIn('17:10','104')
    checkIn('17:30','203')
    checkIn('17:45','204')
  }
  record('18:00','','Evening handover · all expected guests checked in')
  return frames
}

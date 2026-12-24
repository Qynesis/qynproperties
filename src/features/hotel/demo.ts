import { blank, blankLine, type Bill } from '../billing/ledger'
import { countries, hotelDemos, type Workspace } from '../session/workspaces'
import { localDate, nights, type Desk, type Room, type Stay } from './stays'

const rates = { BD: 6400, UAE: 480, SA: 420, US: 185 }

export function sampleDesk(profile: Workspace, today: string): Desk {
  const rate = rates[profile.country]
  const date = (offset: number) => new Date(Date.parse(today) + offset * 86400000).toISOString().slice(0,10)
  const rooms: Room[] = ['101','102','103','104','201','202','203','204','301','302','303','304'].map((number,i) => ({
    number, floor: number[0]!,
    type: i < 4 ? 'Classic queen' : i < 8 ? 'Deluxe king' : 'Family suite',
    capacity: i < 8 ? 2 : 4,
    rate: i < 4 ? rate : i < 8 ? Math.round(rate * 1.4) : rate * 2,
    state: i === 3 ? 'Cleaning' : i === 11 ? 'Blocked' : 'Ready',
  }))
  function stay(index: number, guest: string, start: number, end: number, status: Stay['status'], guests = 2): Stay {
    const room = rooms[index]!
    return { id: profile.country + '-' + room.number + '-' + date(start), room: room.number,
      guest, guests, arrivalTime: index % 2 ? '14:00' : '16:00', departureTime:index % 2 ? '10:00' : '11:00',
      confirmed:index===5, phone: countries[profile.country].phone + ' 000 000 ' + room.number,
      start: date(start), end: date(end), rate: room.rate, status }
  }
  return { rooms, stays: [
    stay(0,'Maya Chen',-3,0,'In house'),
    stay(4,'Zara Ali',-1,2,'In house',1),
    stay(8,'Arif Hassan',-2,3,'In house',4),
    stay(1,'Sofia Martin',0,2,'Reserved'),
    stay(5,'Noor Ahmed',0,4,'Reserved',1),
    stay(9,'James Brooks',2,6,'Reserved',3),
    stay(3,'Sara Khan',-2,0,'Checked out'),
    stay(6,'Daniel Lee',-5,-2,'Checked out',1),
    stay(7,'Amina Roy',-4,-1,'Checked out'),
    stay(2,'Rayan Malik',1,3,'Cancelled'),
  ] }
}

// Keep a common date for the front desk and billing even if opened on different days.
export function demoDesk(scope: string) {
  const profile = hotelDemos.find(p => p.id === scope)
  if (!profile) return
  const key = 'qynesis:hotel-demo-start:' + scope
  const saved = localStorage.getItem(key)
  const today = saved || localDate(profile.zone)
  if (!saved) localStorage.setItem(key,today)
  return { profile, desk: sampleDesk(profile,today) }
}

export function demoBills(scope: string): Bill[] {
  const demo = demoDesk(scope)
  if (!demo) return []
  const { profile, desk } = demo
  return desk.stays.filter(s => s.status === 'Checked out').slice(1).map((stay,i) => {
    const bill = blank(profile.country)
    const amount = stay.rate * nights(stay)
    return { ...bill, version: 1, issued: true, id: stay.id, number: 'HOTEL-' + stay.id,
      contract: stay.id, seller: profile.organization, sellerAddress: countries[profile.country].name,
      client: stay.guest, clientAddress: 'Sample guest address', phone: stay.phone,
      property: 'Room ' + stay.room, issue: stay.end, supply: stay.start, due: stay.end,
      treatment: 'Exempt', events: ['Sample hotel statement and receipt · illustrative amounts only'],
      lines: [{ ...blankLine(), description: 'Room ' + stay.room + ' · ' + stay.start + ' – ' + stay.end,
        qty: nights(stay), price: stay.rate }],
      receipts: [{ id: 'RC-' + stay.id, date: stay.end, amount: i ? stay.rate : amount, method: 'Card', ref: 'DEMO-' + stay.room }],
    }
  })
}

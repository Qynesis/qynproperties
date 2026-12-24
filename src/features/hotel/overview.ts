import { demoDesk } from './demo'
import { dayAfter, type Desk, type Stay } from './stays'

export function readDesk(scope:string):Desk {
  const saved = localStorage.getItem('qynesis:hotel:'+scope)
  return saved ? JSON.parse(saved) : demoDesk(scope)?.desk ?? { rooms:[], stays:[] }
}

export function eventsFor(desk:Desk, day:string) {
  const events: { stay:Stay; time:string; kind:'Arrival'|'Departure' }[] = []
  for (const stay of desk.stays) {
    if (stay.start===day) events.push({stay,kind:'Arrival',time:stay.arrivalTime || '14:00'})
    if (stay.end===day && stay.status!=='Cancelled') events.push({stay,kind:'Departure',time:stay.departureTime || '11:00'})
  }
  return events.sort((a,b)=>a.time.localeCompare(b.time))
}

export function outlook(desk:Desk,start:string) {
  return Array.from({length:7},(_,i)=>{
    const date=dayAfter(start,i)
    const booked=desk.stays.filter(s=>(s.status==='In house'||s.status==='Reserved')&&s.start<=date&&date<s.end)
    return {date,count:booked.length,revenue:booked.reduce((sum,s)=>sum+Math.round(s.rate*100),0)/100}
  })
}

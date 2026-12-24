import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { active, dayAfter, type Desk, type Stay } from './stays'

type Props = {
  desk: Desk
  today: string
  book: (room: string, date: string) => void
  inspect: (stay: Stay) => void
}
const label = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })

export function Planner({ desk, today, book, inspect }: Props) {
  const [first, setFirst] = useState(today)
  const [type, setType] = useState('')
  const days = Array.from({ length: 7 }, (_, i) => dayAfter(first,i))
  const rooms = desk.rooms.filter(room => !type || room.type === type)
  const visible = desk.stays.filter(s => active(s) && s.end > first && s.start <= days[6]!)
  return <section className="ds-card hotel-plan">
    <div className="plan-bar">
      <h2>Room calendar</h2>
      <select className="ds-input" aria-label="Room category" value={type} onChange={e=>setType(e.target.value)}>
        <option value="">All types</option>
        {[...new Set(desk.rooms.map(r=>r.type))].map(t=><option key={t}>{t}</option>)}
      </select>
      <div className="plan-nav">
        <button aria-label="Previous week" disabled={first===today} onClick={()=>setFirst(dayAfter(first,-7))}><ChevronLeft size={17}/></button>
        <button onClick={()=>setFirst(today)}>Today</button>
        <button aria-label="Next week" onClick={()=>setFirst(dayAfter(first,7))}><ChevronRight size={17}/></button>
      </div>
    </div>
    <div className="plan-key"><span>In house</span><span>Reserved</span><span>Blocked</span> Select an open night to book</div>
    <div className="plan-scroll" tabIndex={0} aria-label="Seven-night availability">
      <div className="plan-line plan-head">
        <b>{label(first,{month:'short',year:'numeric'})}</b>
        {days.map(day=><div key={day} data-today={day===today}>{label(day,{weekday:'short'})} <strong>{label(day,{month:'short',day:'numeric'})}</strong></div>)}
      </div>
      {rooms.map(room=>{
        const stays = visible.filter(s=>s.room===room.number)
        const blocked = room.state==='Blocked'
        return <div key={room.number} className="plan-line">
          <b>{room.number}<small>{room.state==='Ready'?room.type:room.state}</small></b>
          {days.map((day,i)=>{
            if (stays.some(s=>s.start<=day && day<s.end)) return null
            return <button className="plan-night" key={day} disabled={blocked}
              style={{gridColumn:i+2}} aria-label={(blocked?'Blocked':'Book')+' room '+room.number+' on '+day}
              onClick={()=>book(room.number,day)}><Plus size={14}/></button>
          })}
          {stays.map(s=>{
            const from = s.start < first ? 0 : days.indexOf(s.start)
            const until = s.end > days[6]! ? 7 : days.indexOf(s.end)
            return <button className="plan-stay" data-in={s.status==='In house'} key={s.id+first}
              style={{gridColumn:(from+2)+' / '+(until+2)}} onClick={()=>inspect(s)}
              title={s.guest+' · '+s.status+' · '+s.start+' → '+s.end}>{s.guest}</button>
          })}
        </div>
      })}
    </div>
  </section>
}

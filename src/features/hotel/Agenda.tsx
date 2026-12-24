import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { eventsFor } from './overview'
import { dayAfter, type Desk, type Stay } from './stays'

type Props = {
  desk:Desk;today:string;view:(s:Stay)=>void;confirmStay:(id:string)=>void
  book:(date:string)=>void
}
export function Agenda({desk,today,view,confirmStay,book}:Props){
  const [first,move]=useState(today)
  const columns=Array.from({length:5},(_,i)=>{
    const date=dayAfter(first,i)
    return {date,events:eventsFor(desk,date)}
  })
  const hours=[...new Set(columns.flatMap(c=>c.events.map(e=>e.time.slice(0,2))))].sort()
  const label=(day:string,options:Intl.DateTimeFormatOptions)=>new Date(day).toLocaleDateString('en-US',{...options,timeZone:'UTC'})
  return <section className="hs-box hs-agenda">
    <div className="plan-bar"><h2>{label(first,{month:'long',year:'numeric'})}</h2>
      <input className="ds-input" type="date" aria-label="Schedule date" value={first} onChange={e=>{if(e.target.value)move(e.target.value)}}/>
      <div className="plan-nav">
        <button aria-label="Previous five days" onClick={()=>move(dayAfter(first,-5))}><ChevronLeft size={17}/></button>
        <button onClick={()=>move(today)}>Today</button>
        <button aria-label="Next five days" onClick={()=>move(dayAfter(first,5))}><ChevronRight size={17}/></button>
      </div>
    </div>
    <div className="hs-scroll">
      <div className="hs-week">
        <b>Time</b>
        {columns.map(c=><button className="hs-day" key={c.date} disabled={c.date<today} data-today={c.date===today} onClick={()=>book(c.date)}>
          {label(c.date,{weekday:'short',month:'short',day:'numeric'})} {c.date>=today && '+'}</button>)}
        {hours.map(hour=><div className="hs-hour" key={hour}><time>{hour}:00</time>
          {columns.map(c=><div key={c.date} className="hs-cell">
            {c.events.filter(e=>e.time.startsWith(hour)).map(({stay:s,kind,time})=>{
              const pending=kind==='Arrival'&&s.status==='Reserved'&&!s.confirmed && s.end>today
              const status=s.status==='Cancelled'?'Cancelled':kind==='Departure'?s.status==='Checked out'?'Checked out':'Departure':s.status==='Reserved'?s.end<=today?'Missed':'Confirmed':s.status
              return <article key={s.id}>
                <button className="hs-info" onClick={()=>view(s)}>
                  <b>{s.guest}</b><small>{time} · {kind}</small>
                  <small>Room {s.room} · {s.guests} guest{s.guests===1?'':'s'}</small>
                </button>
                {pending?<button className="hs-confirm" onClick={()=>confirmStay(s.id)}>Confirm</button>:<span data-label={status}>{status}</span>}
              </article>
            })}
          </div>)}
        </div>)}
      </div>
    </div>
    {!hours.length&&<p>No arrivals or departures. Select a date above to start a reservation.</p>}
  </section>
}

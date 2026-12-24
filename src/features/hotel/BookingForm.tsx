import { useState } from 'react'
import { available, dayAfter, nights, type Desk, type Room, type Stay } from './stays'

type Props = { initial?: Stay; date?: string; number?: string; desk: Desk; today: string; phone: string; money: (amount: number) => string; save: (stay: Stay) => void }

export function BookingForm({desk,today,phone,money,save,initial,date,number}: Props) {
  const [start,setStart] = useState(initial?.start ?? date ?? today)
  const [end,setEnd] = useState(initial?.end ?? dayAfter(start))
  const [guests,setGuests] = useState(initial?.guests ?? 1)
  const [choice,select] = useState(initial?.room ?? number ?? '')
  const inventory = initial ? { ...desk, stays: desk.stays.filter(s=>s.id!==initial.id) } : desk
  const rooms = end > start ? desk.rooms.filter(r => available(inventory,r,start,end,guests)) : []
  const room = rooms.find(r => r.number === choice) ?? rooms[0]
  const rate = room && initial?.room===room.number ? initial.rate : room?.rate ?? 0
  const count = nights({start,end})
  return <form className="stay-form" onSubmit={event => {
    event.preventDefault()
    if (!room) return
    const form = new FormData(event.currentTarget)
    save({ arrivalTime:String(form.get('arrivalTime')), departureTime:String(form.get('departureTime')),
      id: initial?.id ?? crypto.randomUUID(), source:String(form.get('source')), notes:String(form.get('notes')).trim(), room: room.number, start,end,guests, rate: room.rate, status:'Reserved',
      guest: String(form.get('guest')).trim(), phone: String(form.get('phone')).trim() })
  }}>
    <label>Arrival<input type="date" required min={today} value={start} onChange={e=>{
      const next=e.target.value
      setStart(next)
      if(next && next>=end) setEnd(dayAfter(next))
    }}/></label>
    <label>Departure<input type="date" required min={start?dayAfter(start):today} value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <label>Arrival time<input type="time" name="arrivalTime" required defaultValue={initial?.arrivalTime ?? '14:00'}/></label>
    <label>Departure time<input type="time" name="departureTime" required defaultValue={initial?.departureTime ?? '11:00'}/></label>
    <label>Guests<input type="number" required min={1} max={100} value={guests || ''} onChange={e=>setGuests(+e.target.value)}/></label>
    <label>Available room<select required value={room?.number || ''} onChange={e=>select(e.target.value)}>
      {rooms.map(r=><option key={r.number} value={r.number}>{r.number} · {r.type}</option>)}
    </select></label>
    <label>Guest name<input name="guest" defaultValue={initial?.guest} required maxLength={90}/></label>
    <label>Phone<input name="phone" defaultValue={initial?.phone} required type="tel" placeholder={phone} maxLength={24}/></label>
    <label>Booking source<select name="source" defaultValue={initial?.source ?? 'Direct'}>
      {['Direct','Walk-in','Phone','Online agency','Corporate'].map(source=><option key={source}>{source}</option>)}
    </select></label>
    <label>Guest requests<input name="notes" maxLength={240} defaultValue={initial?.notes} placeholder="Late arrival, cot…"/></label>
    <div key={room?.number+':'+count} className="stay-quote" role="status">{room ? <>
      <span>{count} night{count===1?'':'s'} × {money(rate)} · Before tax</span>
      <strong>{money(Math.round(rate*100)*count/100)}</strong>
    </> : end <= start ? 'Departure must follow arrival.' : 'No room available. Try different dates or fewer guests.'}</div>
    <button className="ds-btn dark" disabled={!room}>{initial?'Save changes':'Confirm booking'}</button>
  </form>
}

export function RoomForm({currency,save,initial}:{currency:string;save:(room:Room)=>void;initial?:Room}) {
  return <form className="stay-form" onSubmit={e=>{
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    save({ floor:String(data.get('floor')).trim(), number:String(data.get('number')).trim().toUpperCase(), type:String(data.get('type')).trim(),
      capacity:Number(data.get('capacity')), rate:Number(data.get('rate')), state:'Ready' })
  }}>
    <label>Room number<input name="number" readOnly={!!initial} defaultValue={initial?.number} maxLength={14} placeholder="101" required/></label>
    <label>Room type<input name="type" defaultValue={initial?.type} maxLength={40} placeholder="Deluxe king" required/></label>
    <label>Guest capacity<input name="capacity" type="number" min={1} max={100} defaultValue={initial?.capacity ?? 2} required/></label>
    <label>Nightly rate ({currency})<input name="rate" defaultValue={initial?.rate} type="number" min={0.01} max={9999999} step=".01" required/></label>
    <label>Floor<input name="floor" maxLength={25} defaultValue={initial?.floor} placeholder="1"/></label>
    {initial && <small>Existing stays keep their booked rate.</small>}
    <button className="ds-btn dark">Save room</button>
  </form>
}

import { Agenda } from './Agenda'
import { Rooms } from './Rooms'
import { Planner } from './Planner'
import { OccupancyBoard } from './OccupancyBoard'
import { AccessButton } from './AccessPanel'
import { readDesk } from './overview'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PlayCircle, BedDouble, CalendarPlus, LogIn, LogOut, Plus, Sparkles } from 'lucide-react'
import type { Screen } from '../../app/navigation'
import { Dialog } from '../../shared/ui/Dialog'
import { useSession } from '../session/session'
import { countries } from '../session/workspaces'
import { Header, useUI } from '../design/kit'
import { blank, blankLine } from '../billing/ledger'
import { persist, readBills } from '../billing/repository'
import { BookingForm, RoomForm } from './BookingForm'
import { amend, active, changeRoom, localDate, nights, reserve, transition, type Desk, type Stay } from './stays'
import './hotel.css'

export default function Hotel({screen}: {screen: Screen}) {
  const workspace = useSession().account.workspace!
  const country = countries[workspace.country]
  const today = localDate(workspace.zone)
  const key = 'qynesis:hotel:' + workspace.id
  const [desk,setDesk] = useState(()=>readDesk(workspace.id))
  const [invoiced,setInvoiced] = useState(new Set<string>())
  useEffect(() => {
    if (screen.key !== 'bookings') return
    let current = true
    readBills(workspace.id).then(bills => {
      if (current) setInvoiced(new Set(bills.map(b => b.contract)))
    }).catch(() => { if (current) report('Could not load invoice references.') })
    return () => { current = false }
  },[screen.key,workspace.id])
  const [params,change] = useSearchParams()
  const [agenda,setAgenda] = useState(screen.key==='bookings')
  const [board,setBoard] = useState(screen.key==='bookings')
  const tabParam = params.get('tab')
  useEffect(()=>{
    if (tabParam==='Occupancy board') setBoard(true)
    else if (tabParam==='Guest schedule') { setBoard(false); setAgenda(true) }
    else if (tabParam==='Room calendar') { setBoard(false); setAgenda(false) }
  },[tabParam])
  const [query,search] = useState('')
  const [filter,setFilter] = useState(params.has('pending')?'Pending':'')
  const [error,report] = useState('')
  const ui = useUI()
  const navigate = useNavigate()
  const money = (amount:number) => country.currency + ' ' + amount.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  const rooms = screen.key === 'rooms'
  const front = screen.key === 'front-desk'
  const addingRoom = params.has('room') || !desk.rooms.length
  const editing = desk.stays.find(s=>s.id===params.get('edit') && s.status==='Reserved')
  const selected = desk.stays.find(s=>s.id===params.get('view'))
  const open = params.has('new') || params.has('room') || !!editing
  const close = () => { report(''); change({}, {replace:true}) }
  const setView = (calendar: boolean) => {
    const next = new URLSearchParams(params)
    if (calendar) next.delete('list')
    else next.set('list','1')
    change(next,{replace:true})
  }
  function commit(update: (current: Desk) => Desk) {
    try {
      const current = readDesk(workspace.id)
      if (JSON.stringify(current) !== JSON.stringify(desk)) {
        setDesk(current)
        throw Error('Room data changed. Review the latest availability and try again.')
      }
      const next = update(current)
      localStorage.setItem(key,JSON.stringify(next))
      setDesk(next)
      if (editing) ui.toast('Reservation updated')
      else if (params.has('new')) ui.toast('Room ' + next.stays[0]!.room + ' reserved for ' + next.stays[0]!.guest)
      else if (params.has('room')) ui.toast('Room added')
      close()
      return true
    } catch (e) { report(e instanceof Error ? e.message : 'Could not save changes.'); return false }
  }
  function confirmStay(id:string){
    if(commit(d=>({...d,stays:d.stays.map(s=>s.id===id && s.status==='Reserved'?{...s,confirmed:true}:s)}))) ui.toast('Reservation confirmed')
  }
  async function invoice(stay: Stay) {
    const bill = blank(workspace.country)
    Object.assign(bill,{ id: stay.id, number:'STAY-'+stay.id.slice(0,8).toUpperCase(), contract:stay.id,
      client:stay.guest, phone:stay.phone, seller:workspace.organization, property:'Room '+stay.room,
      issue:today, supply:stay.start, due:stay.end,
      lines:[{ ...blankLine(),description:'Room '+stay.room+' · '+stay.start+' – '+stay.end, qty:nights(stay), price:stay.rate }] })
    try {
      await persist(bill,false,workspace.id)
      navigate('/invoices')
    } catch { report('Could not create draft. Check the invoice register for '+bill.number+' before retrying.') }
  }
  const occupied = desk.stays.filter(s=>s.status==='In house')
  const arrivals = desk.stays.filter(s=>s.status==='Reserved' && s.start===today)
  const departing = occupied.filter(s=>s.end<=today)
  const cleaning = desk.rooms.filter(r=>r.state==='Cleaning')
  const matches = (s:string) => s.toLowerCase().includes(query.trim().toLowerCase())
  const stays = desk.stays.filter(s=>(front ? active(s) && (s.start<=today || s.status==='In house') : !filter || filter===s.status || (filter==='Pending' && s.status==='Reserved' && !s.confirmed && s.end>today))
    && matches([s.guest,s.phone,s.room,s.id].join(' '))).sort((a,b)=>a.start.localeCompare(b.start))
  const add = () => change(rooms || !desk.rooms.length ? {room:'1'} : {new:'1'})
  return <div className="ds-page stay">
    <Header eyebrow={workspace.organization+' · '+country.name} title={screen.title} description={today+' · '+workspace.zone+' · '+country.currency}
      actions={<><AccessButton hotelId={workspace.id} hotelName={workspace.organization}/><button className="ds-btn" onClick={()=>navigate('/hotel/simulation')}><PlayCircle size={17}/>Simulate shift</button>
        <button className="ds-btn dark" onClick={add}>{rooms || !desk.rooms.length ? <><Plus size={16}/>Add room</> : <><CalendarPlus size={16}/>New booking</>}</button></>}/>
    {front && <div className="stay-stats">
      {[[BedDouble,'Occupied',occupied.length+' / '+desk.rooms.length],[LogIn,'Arrivals',arrivals.length],[LogOut,'Due out',departing.length],[Sparkles,'Cleaning',cleaning.length]].map(([Icon,label,value])=>{
        const Symbol = Icon as typeof BedDouble
        return <article className="ds-card" key={String(label)}><Symbol size={19}/><span>{String(label)}</span><b>{String(value)}</b></article>
      })}
    </div>}
    {!open && error && <p role="alert">{error}</p>}
    {rooms && <Rooms desk={desk} today={today} tier={desk.tier ?? workspace.tier ?? 'Standard'} currency={country.currency}
      money={money} commit={commit} book={number=>change({new:'1',number,date:today})} inspect={id=>change({view:id})}/>}
    {!rooms && (!desk.rooms.length ? <section className="ds-card stay-empty">
      <BedDouble size={36}/><h2>Add your first room</h2><p>Set a nightly rate and guest capacity to start taking reservations.</p>
      <button className="ds-btn" onClick={add}>Set up a room</button>
    </section> : <>
      {!front && <div className="hs-tabs">
        <button aria-pressed={board} onClick={()=>{change({});setFilter('');setBoard(true)}}>Occupancy board</button>
        <button aria-pressed={!board && agenda} onClick={()=>{change({});setFilter('');setBoard(false);setAgenda(true)}}>Guest schedule</button>
        <button aria-pressed={!board && !agenda} onClick={()=>{change({});setFilter('');setBoard(false);setAgenda(false)}}>Room calendar</button>
      </div>}
      {params.has('pending') ? null : board && !front ? <OccupancyBoard desk={desk} today={today} hotelId={workspace.id} currency={country.currency} commit={commit} book={(number,date)=>change({new:'1',number,date})} inspect={id=>change({view:id})}/> : agenda && !front ? <Agenda desk={desk} today={today} view={s=>change({view:s.id})} confirmStay={confirmStay} book={date=>change({new:'1',date})}/> :
      !params.has('list') && <Planner desk={desk} today={today}
        book={(number,date)=>change({new:'1',number,date})}
        inspect={stay=>change({view:stay.id})}/>}
      <div className="stay-tools">
        {(!agenda || front) && <button className="ds-btn" onClick={()=>setView(params.has('list'))}>{params.has('list')?'Show calendar':'Hide calendar'}</button>}
        <input className="ds-input" type="search" aria-label="Search" placeholder="Guest, phone or room" value={query} onChange={e=>search(e.target.value)}/>
        {!front && !rooms && <select className="ds-input" aria-label="Booking status" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">All statuses</option>{['Pending','Reserved','In house','Checked out','Cancelled'].map(s=><option key={s}>{s}</option>)}
        </select>}
        {front && <button className="ds-btn" onClick={()=>navigate('/hotel/bookings')}>All bookings →</button>}
      </div>
      <section className="ds-card stay-list">
        <h2>{front?'Today at the desk':'Reservations'} · {stays.length}</h2>
        {!stays.length && <p>{front?'No arrivals or active stays to show.':'No matching bookings.'}</p>}
        {stays.map(s=>{
          const act = (status:Stay['status'])=>commit(d=>transition(d,s.id,status,localDate(workspace.zone)))
          return <article key={s.id}>
            <div><button className="stay-guest" onClick={()=>change({view:s.id})}>{s.guest}</button><small>Room {s.room} · {s.guests} guest{s.guests === 1 ? '' : 's'} · {s.phone}</small></div>
            <div>{s.start} → {s.end}<small>{nights(s)} night{nights(s) === 1 ? '' : 's'} · {money(nights(s)*s.rate)} before tax</small></div>
            <span>{s.status==='Reserved' && s.confirmed?'Confirmed':s.status}</span>
            <div className="stay-actions">
              {s.status==='Reserved' && <>
                {!s.confirmed && s.end>today && <button className="ds-btn" onClick={()=>confirmStay(s.id)}>Confirm</button>}
                <button className="ds-btn" onClick={()=>change({edit:s.id})}>Edit</button>
                <button className="ds-btn" onClick={()=>{if(confirm('Cancel this reservation?'))act('Cancelled')}}>Cancel</button>
                <button className="ds-btn dark" disabled={today<s.start || today>=s.end} onClick={()=>act('In house')}>Check in</button>
              </>}
              {s.status==='In house' && <button className="ds-btn dark" onClick={()=>act('Checked out')}>Check out</button>}
              {s.status==='Checked out' && invoiced.has(s.id) && <button className="ds-btn" onClick={()=>navigate('/invoices')}>View invoices</button>}
              {s.status==='Checked out' && !invoiced.has(s.id) && <button className="ds-btn" onClick={()=>invoice(s)}>Draft invoice</button>}
            </div>
          </article>
        })}
      </section>
    </>)}
    {selected && <Dialog title={selected.guest} onClose={close}>
      <div className="stay-detail">
        <strong>Room {selected.room} · {selected.status}</strong>
        <p>{selected.start} → {selected.end} · {selected.guests} guest{selected.guests===1?'':'s'}</p>
        <p>Arrival {selected.arrivalTime || '14:00'} · Departure {selected.departureTime || '11:00'}</p>
        {selected.status==='Reserved' && (selected.confirmed ? <b>Confirmed</b> : selected.end>today && <button className="ds-btn" onClick={()=>confirmStay(selected.id)}>Confirm reservation</button>)}
        <p>{selected.phone} · {selected.source || 'Direct'}</p>
        <p>{selected.notes || 'No guest requests'}</p>
        <div className="stay-quote">{nights(selected)} × {money(selected.rate)} <b>{money(nights(selected)*selected.rate)} before tax</b></div>
        {selected.status==='Reserved' && <button className="ds-btn dark" onClick={()=>change({edit:selected.id})}>Edit reservation</button>}
      </div>
    </Dialog>}
    {open && <Dialog title={addingRoom?'Add room':editing?'Edit reservation':'New booking'} onClose={close}>
      {error && <p role="alert">{error}</p>}
      {addingRoom ? <RoomForm currency={country.currency} save={room=>commit(d=>{
        if (d.rooms.some(r=>r.number===room.number)) throw Error('Room already exists.')
        return changeRoom(d,room)
      })}/> : <BookingForm initial={editing} number={params.get('number') ?? undefined} date={params.get('date') ?? undefined} desk={desk} today={today} phone={country.phone} money={money} save={stay=>commit(d=>(editing ? amend : reserve)(d,stay,localDate(workspace.zone)))}/>}
    </Dialog>}
  </div>
}

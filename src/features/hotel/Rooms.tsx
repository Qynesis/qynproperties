import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BedDouble, CalendarPlus, Images, CheckCircle2, ChevronRight, CircleSlash, DoorOpen, Download, LayoutGrid, List, LogIn, MoreHorizontal, Search, Sparkles, Star, Users, Wrench } from 'lucide-react'
import { Dialog } from '../../shared/ui/Dialog'
import { downloadCsv } from '../../shared/lib/download'
import { useUI } from '../design/kit'
import { RoomForm } from './BookingForm'
import { hotelClasses, serviceTasks, type HotelClass } from './classes'
import { categories, editRoom, roomBoard, type Category, type RoomRow } from './roomBoard'
import { active, changeRoom, transition, type Desk } from './stays'
import { useSession } from '../session/session'
import { camerasFor, RoomMediaModal } from './RoomMedia'
import './rooms.css'

const icons = [BedDouble,DoorOpen,Users,LogIn,Sparkles,CircleSlash]
type Props = {
  desk: Desk
  today: string
  tier: HotelClass
  currency: string
  money: (value:number)=>string
  commit: (update:(d:Desk)=>Desk)=>boolean
  book: (number:string)=>void
  inspect: (id:string)=>void
}
const date = (s:string) => new Date(s).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})

export function Rooms({desk,today,tier,currency,money,commit,book,inspect}:Props) {
  const ui = useUI()
  const rows = roomBoard(desk,today)
  const [params] = useSearchParams()
  const wanted = categories.find(c=>c===params.get('status'))
  const [filter,choose] = useState<Category>(wanted ?? 'All rooms')
  useEffect(()=>{ if (wanted) choose(wanted) },[wanted])
  const ws = useSession().account.workspace?.id ?? ''
  const [media,showMedia] = useState('')
  const [floor,setFloor] = useState('')
  const [type,setType] = useState('')
  const [query,search] = useState('')
  const [list,toggle] = useState(false)
  const [panel,setPanel] = useState<'info'|'profile'|'edit'|'clean'|'checkin'|'checkout'|'release'>()
  const [number,select] = useState('')
  const [message,report] = useState('')
  const [level,setLevel] = useState(tier)
  const [tasks,setTasks] = useState('')
  const selected = rows.find(r=>r.room.number===number)
  const room = selected?.room
  const checklist = desk.tasks ?? serviceTasks(tier)
  const floors = [...new Set(rows.map(row=>row.floor))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
  const types = [...new Set(rows.map(row=>row.room.type))]
  const matches = rows.filter(r=>(!type || type===r.room.type) && (!floor || r.floor===floor) &&
    [r.room.number,r.room.type,r.current?.guest,...r.reservations.map(s=>s.guest)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const shown = matches.filter(r=>filter==='All rooms'||r.status===filter)
  function open(next:typeof panel,row?:RoomRow) {
    report('')
    select(row?.room.number ?? '')
    setPanel(next)
  }
  function save(update:(d:Desk)=>Desk,notice:string) {
    if (commit(update)) {
      open(undefined)
      ui.toast(notice)
    } else report('Unable to save. Close this window and review the room status.')
  }
  function exportRooms(){
    downloadCsv('room-status-'+today,[
      ['Room','Floor','Type','Capacity','Nightly rate', 'Currency','Status','Next arrival','Departure'],
      ...shown.map(r=>[r.room.number,r.floor,r.room.type,String(r.room.capacity),String(r.room.rate),currency,r.status,r.reservations[0]?.start??'',r.current?.end??''])
    ])
  }
  function action(row:RoomRow) {
    if (row.current) return row.current.end<=today ? open('checkout',row) : inspect(row.current.id)
    if (row.status==='Available') return book(row.room.number)
    if (row.status==='Cleaning') return open('clean',row)
    if (row.status==='Blocked') return open('release',row)
    open('checkin',row)
  }
  const titles = {info:'Room '+number, profile:'Hotel service profile',edit:'Edit room '+number,clean:'Housekeeping · '+number,
    checkin:'Check in · '+number, checkout:'Check out · '+number,release:'Release room '+number}
  return <section className="room-board">
    <div className="rb-summary">
      {categories.map((category,i)=>{
        const Icon = icons[i]!
        return <button key={category} data-status={category} aria-pressed={filter===category} onClick={()=>choose(category)}>
          <Icon size={18}/><span>{category}</span><b>{category==='All rooms'?matches.length:matches.filter(r=>r.status===category).length}</b>
        </button>
      })}
    </div>
    <div className="rb-tools">
      <label><Search size={17}/><input type="search" aria-label="Find a room or guest" placeholder="Room, type or guest" value={query} onChange={e=>search(e.target.value)}/></label>
      <select aria-label="Floor" value={floor} onChange={e=>setFloor(e.target.value)}>
        <option value="">All floors</option>{floors.map(f=><option key={f} value={f}>{f==='Unassigned'?f:'Floor '+f}</option>)}
      </select>
      <select aria-label="Room type" value={type} onChange={e=>setType(e.target.value)}>
        <option value="">All room types</option>{types.map(t=><option key={t}>{t}</option>)}
      </select>
      <button className="rb-tier" onClick={()=>{setLevel(tier);setTasks(checklist.join('\n'));open('profile')}}><Star size={16} fill="currentColor"/>{tier} hotel<ChevronRight size={14}/></button>
      <div className="rb-mode">
        <button aria-label="Card view" aria-pressed={!list} onClick={()=>toggle(false)}><LayoutGrid size={17}/></button>
        <button aria-label="List view" aria-pressed={list} onClick={()=>toggle(true)}><List size={18}/></button>
      </div>
      <button aria-label="Export filtered rooms" title="Export filtered rooms" disabled={!shown.length} onClick={exportRooms}><Download size={17}/></button>
    </div>
    <div className="rb-caption"><strong>{shown.length} of {rows.length} rooms</strong>
      {(query||floor||type||filter!=='All rooms') && <button onClick={()=>{choose('All rooms');search('');setFloor('');setType('')}}>Clear filters</button>}
    </div>
    {!shown.length && <div className="ds-card stay-empty">No matching rooms. Change or clear your filters.</div>}
    <div className="rb-grid" data-list={list}>
      {shown.map(row=>{
        const r=row.room
        const next=row.reservations[0]
        const guest=row.current ?? next
        const label = row.current ? (row.current.end<=today?'Check out':'View stay') : row.status==='Available'?'Book room':
          row.status==='Cleaning'?'Inspect room':row.status==='Blocked'?'Release room':'Check in'
        return <article className="ds-card rb-card" key={r.number} data-status={row.status}>
          <div className="rb-name">
            <button onClick={()=>open('info',row)}>Room {r.number}</button>
            <span>{row.status==='Arrivals'?'Arrival':row.status}</span>
          </div>
          <div className="rb-spec"><BedDouble size={16}/>{r.type}<Users size={15}/>{r.capacity}</div>
          <div className="rb-event">
            <b>{row.current?.guest ?? (row.status==='Cleaning'?'Housekeeping':row.status==='Blocked'?'Out of service':next?.guest ?? 'No upcoming stays')}</b>
            <span>{row.current ? (row.current.end<today?'Overdue · ':row.current.end===today?'Due out today · ':'Departure · ')+date(row.current.end) :
              next ? (next.start<=today?'Arrival due · ':'Next arrival · ')+date(next.start) : r.state==='Ready'?'Open tonight':r.state==='Cleaning'?'Inspection pending':'Bookings paused'}</span>
          </div>
          <div className="rb-rate">{money(guest && (row.current || row.status==='Arrivals')?guest.rate:r.rate)} <span>/ night</span></div>
          <div className="rb-actions">
            <button onClick={()=>action(row)}>{label==='Book room'?<CalendarPlus size={15}/>:<ChevronRight size={15}/>}{label}</button>
            <button title="Room details and actions" aria-label={'Manage room '+r.number} onClick={()=>open('info',row)}><MoreHorizontal size={18}/></button>
          </div>
        </article>
      })}
    </div>
    {panel && <Dialog title={titles[panel]} onClose={()=>open(undefined)}>
      <div className="rb-dialog">
        {message && <div role="alert">{message}</div>}
        {panel==='profile' && <>
          <label>Hotel class<select value={level} onChange={e=>{
            const value=e.target.value as HotelClass
            setLevel(value);setTasks(serviceTasks(value).join('\n'))
          }}>{hotelClasses.map(t=><option key={t}>{t}</option>)}</select></label>
          <span>Internal service levels only. Selecting a class loads an editable housekeeping checklist. Room prices stay unchanged.</span>
          <label>Inspection tasks · one per line<textarea rows={8} maxLength={900} value={tasks} onChange={e=>setTasks(e.target.value)}/></label>
          <button className="ds-btn dark" disabled={!tasks.trim()} onClick={()=>save(d=>({...d,tier:level,tasks:[...new Set(tasks.split('\n').map(t=>t.trim()).filter(Boolean))]}),'Service profile saved')}>Save profile</button>
        </>}
        {selected && room && <>
          {panel==='info' && <>
            <b>{room.type} · {selected.status} · {selected.floor==='Unassigned'?'No floor assigned':'Floor '+selected.floor}</b>
            <span>Capacity {room.capacity} · Base rate {money(room.rate)} / night</span>
            {[selected.current,...selected.reservations].map(s=>s && <button className="rb-detail" key={s.id} onClick={()=>{open(undefined);inspect(s.id)}}>
              {s.guest} · {s.status} · {date(s.start)} – {date(s.end)} <ChevronRight size={16}/></button>)}
            <button className="ds-btn" onClick={()=>{const n=number;open(undefined);showMedia(n)}}><Images size={16}/>Photos, video & camera</button>
            <button className="ds-btn" onClick={()=>open('edit',selected)}>Edit room and rate</button>
            <button className="ds-btn" onClick={()=>{open(undefined);ui.open({type:'workOrder',where:'Room '+number})}}><Wrench size={16}/>Maintenance</button>
            {!selected.current && room.state==='Ready' && <>
              <button className="ds-btn" onClick={()=>save(d=>changeRoom(d,{...room,state:'Cleaning'}),'Sent to housekeeping')}>Send to cleaning</button>
              {desk.stays.some(s=>active(s)&&s.room===number)?<span>Resolve reservations before blocking this room.</span>:
                <button className="ds-btn" onClick={()=>save(d=>changeRoom(d,{...room,state:'Blocked'}),'Room blocked')}>Block room</button>}
            </>}
          </>}
          {panel==='edit' && <RoomForm currency={currency} initial={room} save={updated=>{
            try {editRoom(desk,updated)} catch(e){report(String(e));return}
            save(d=>editRoom(d,updated),'Room updated')
          }}/>}
          {panel==='clean' && <form onSubmit={e=>{e.preventDefault();save(d=>changeRoom(d,{...room,state:'Ready'}),'Room ready')}}>
            <b>{tier} · Inspection checklist</b>
            {checklist.map(task=><label key={task}><input type="checkbox" required/>{task}</label>)}
            <button className="ds-btn dark"><CheckCircle2 size={16}/>Mark ready</button>
          </form>}
          {panel==='release' && <><span>Confirm the room is ready to accept bookings.</span>
            <button className="ds-btn dark" onClick={()=>save(d=>changeRoom(d,{...room,state:'Ready'}),'Room released')}>Mark ready</button></>}
          {(panel==='checkin'||panel==='checkout') && [selected.current ?? selected.reservations[0]].map(s=>s && <div className="rb-dialog" key={s.id}>
            <strong>{s.guest} · {s.guests} guest{s.guests===1?'':'s'}</strong>
            <span>{s.start} → {s.end} · {money(s.rate)} / night</span>
            {s.notes && <span>{s.notes}</span>}
            <button className="ds-btn dark" onClick={()=>save(d=>transition(d,s.id,panel==='checkin'?'In house':'Checked out',today),panel==='checkin'?'Guest checked in':'Checked out · Cleaning requested')}>
              {panel==='checkin'?'Confirm check-in':'Confirm checkout'}</button>
          </div>)}
        </>}
      </div>
    </Dialog>}
    {media && rows.some(r=>r.room.number===media) && <RoomMediaModal ws={ws} row={rows.find(r=>r.room.number===media)!} cams={camerasFor(rows)} date={today} money={money} onClose={()=>showMedia('')}/>}
  </section>
}

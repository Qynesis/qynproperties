import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Camera, Images, Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Header, Segmented } from '../design/kit'
import { useSession } from '../session/session'
import { countries } from '../session/workspaces'
import { localDate } from './stays'
import { buildShift, performanceFor, scenarios, type Scenario } from './shift'
import { roomCounts } from './occupancy'
import { CameraWall, camerasFor, RoomCountBar, RoomMediaModal } from './RoomMedia'
import type { RoomRow } from './roomBoard'
import './simulation.css'

const views = ['Rooms', 'Cameras'] as const
const drawn = { Available:'Ready', Occupied:'Occupied', Arrivals:'Reserved', Cleaning:'Cleaning', Blocked:'Blocked' } as const
const shown = { Available:'Available', Occupied:'Occupied', Arrivals:'Arriving', Cleaning:'Cleaning', Blocked:'Blocked' } as const

function Suite({state}:{state:string}) {
  return <svg viewBox="0 0 120 65" aria-hidden="true">
    <path fill="#ffffff18" d="M0 0h120v50H0z"/>
    <path fill="#0002" d="M0 50h120v15H0z"/>
    <path fill="#25384c" d="M12 8h29v29H12z"/>
    <path fill="currentColor" d="M14 10h11v12H14zm13 0h12v12H27zM14 24h11v11H14zm13 0h12v11H27z"/>
    <path fill="#263346" d="M58 29q0-5 5-5h38q5 0 5 5v23H58z"/>
    <rect fill="#fffcf4" x="62" y="30" width="18" height="10" rx="3"/>
    <rect fill="#fffcf4" x="84" y="30" width="18" height="10" rx="3"/>
    <path fill="#e1e8ed" d="M57 39h50l5 11H52z"/>
    <path fill="currentColor" d="M54 45h56l2 5H52z"/>
    <rect fill="#304858" x="52" y="50" width="60" height="6" rx="2"/>
    <path stroke="#28394c" strokeWidth="3" d="M47 31v19"/>
    <path fill={state==='Occupied'?'#ffe099':'#c3c9d1'} d="M42 25h10l3 9H39z"/>
    {state==='Cleaning' && <path className="sim-sweep" stroke="#fff" strokeWidth="3" d="M22 30l-6 24m-8 0h18"/>}
    {state==='Occupied' && <g className="sim-guest" fill="#f8deae"><circle cx="27" cy="33" r="5"/><path d="M20 52V42q7-7 14 0v10z"/></g>}
    {state==='Reserved' && <path className="sim-guest" fill="#a5caff" d="M19 40h16v16H19zm5-6h6v6h-2v-4h-2v4h-2z"/>}
    {state==='Blocked' && <path stroke="#fff9" strokeWidth="3" d="M15 16l22 22m-22 0l22-22"/>}
  </svg>
}

export default function Simulation() {
  const profile = useSession().account.workspace!
  const today = localDate(profile.zone)
  const [scenario,choose] = useState<Scenario>('Regular day')
  const [step,seek] = useState(0)
  const [playing,play] = useState(false)
  const [speed,setSpeed] = useState(1)
  const frames = useMemo(()=>buildShift(profile,today,scenario),[profile,today,scenario])
  const last = frames.length-1
  const frame = frames[step]!
  const { desk } = frame
  const metrics = performanceFor(desk)
  const counts = roomCounts(desk,today)
  const cams = useMemo(()=>camerasFor(counts.rows),[counts.rows])
  const [view,setView] = useState<typeof views[number]>('Rooms')
  const [open,setOpen] = useState<{number:string,tab?:'Photos'|'Video tour'|'Camera'}>()
  const opened = open && counts.rows.find(r=>r.room.number===open.number)
  const money = (value:number)=> countries[profile.country].currency+' '+value.toLocaleString('en-US',{maximumFractionDigits:2})
  useEffect(()=>{
    if (!playing) return
    if (step===last) { play(false); return }
    const timer = setTimeout(()=>seek(step+1),2000/speed)
    return ()=>clearTimeout(timer)
  },[playing,step,speed,last])
  function jump(i:number){ play(false); seek(i) }
  return <div className="ds-page sim-hotel">
    <Header eyebrow="Practice mode" title="Hotel shift simulation" description="Practice with 12 sample rooms. Click a room for its photos, video tour and corridor camera. Your reservations and invoices stay unchanged."
      actions={<Link to="/hotel/front-desk" className="ds-btn"><ArrowLeft size={16}/> Front desk</Link>}/>
    <div className="sim-controls">
      {scenarios.map(s=><button key={s} className="ds-btn" aria-pressed={s===scenario} onClick={()=>{jump(0);choose(s)}}>{s}</button>)}
    </div>
    <div className="sim-board">
      <div className="sim-view" data-evening={frame.time>='16:00'}>
        <div className="sim-time"><strong>{frame.time}</strong><span>{scenario} · {today}</span>
          <span className="sim-view-pick"><Segmented items={views} value={view} onChange={v=>setView(v as typeof view)} label="Simulation view"/></span></div>
        {view==='Rooms' ? <div className="sim-building">
          {[...counts.rows].sort((a,b)=>b.room.number[0]!.localeCompare(a.room.number[0]!)||a.room.number.localeCompare(b.room.number,'en',{numeric:true})).map((row:RoomRow)=>{
            const r = row.room
            return <button type="button" className="sim-suite" data-state={drawn[row.status]} data-focus={frame.room===r.number} key={r.number}
              aria-label={`Room ${r.number}, ${shown[row.status]}. Open photos, video and camera`} onClick={()=>setOpen({number:r.number})}>
              <Suite state={drawn[row.status]}/><div><b>{r.number}</b><span>{shown[row.status]}</span></div>
              <span className="sim-suite-tools" aria-hidden="true"><Images size={13}/><Camera size={13}/></span>
            </button>
          })}
        </div> : <CameraWall cams={cams} date={today} time={frame.time} room={frame.room||undefined} message={frame.message}/>}
        <p className="sim-message" key={step}>{frame.message}</p>
      </div>
      <div className="sim-stats">
        <h2>Tonight’s rooms</h2>
        <strong key={metrics.occupancy}>{metrics.occupancy}%</strong>
        <div className="sim-meter"><div style={{width:metrics.occupancy+'%'}}/></div>
        <small>Occupancy · {counts.by.Occupied} of {counts.sellable} sellable rooms</small>
        <div className="sim-free"><b>{counts.free}</b> available now<span>·</span><b>{counts.by.Occupied}</b> occupied</div>
        <RoomCountBar by={counts.by} total={counts.total}/>
        <dl>
          <dt>Room revenue</dt><dd>{money(metrics.revenue)}</dd>
          <dt>Average daily rate</dt><dd>{money(metrics.adr)}</dd>
          <dt>Revenue per available room</dt><dd>{money(metrics.revpar)}</dd>
        </dl>
        <small>Estimate from checked-in guests at current nightly rates, before tax.</small>
      </div>
    </div>
    <section className="ds-card sim-player">
      <div className="sim-controls">
        <button className="ds-btn dark" onClick={()=>{if(step===last)seek(0);play(!playing)}}>{playing?<Pause size={16}/>:<Play size={16}/>}{playing?'Pause':step===last?'Replay':'Play shift'}</button>
        <button className="ds-btn" disabled={step===last} onClick={()=>jump(step+1)}><SkipForward size={16}/>Next</button>
        <button className="ds-btn" aria-label="Reset shift" onClick={()=>jump(0)}><RotateCcw size={16}/></button>
        <select aria-label="Playback speed" className="ds-input" value={speed} onChange={e=>setSpeed(+e.target.value)}>
          {[0.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        <span>Event {step+1} of {last+1}</span>
      </div>
      <input type="range" aria-label="Shift event" min={0} max={last} value={step} onChange={e=>jump(+e.target.value)}/>
    </section>
    {opened && <RoomMediaModal ws={profile.id} row={opened} cams={cams} date={today} time={frame.time} money={money} initial={open?.tab} onClose={()=>setOpen(undefined)}/>}
  </div>
}

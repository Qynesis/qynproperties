import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, ArrowUpRight, Bell, BedDouble, CalendarCheck, CalendarDays, CalendarPlus, Check, ClipboardList, FileText, MessageCircleHeart,
  ShieldAlert, Sparkles, SprayCan, TrendingUp, Undo2,
} from 'lucide-react'
import { useSession } from '../session/session'
import { countries } from '../session/workspaces'
import { useStore } from '../design/store'
import { useUI } from '../design/kit'
import { eventsFor, outlook, readDesk } from './overview'
import { performanceFor } from './shift'
import { localDate, nights, type Desk } from './stays'
import { roster } from './roster'
import { roomCounts } from './occupancy'
import { RoomCountBar } from './RoomMedia'
import './hotel-dash.css'

// ---------- dot-matrix (LED) numbers ----------
const FONT: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'], '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
}
function useCountUp(target: number, ms = 1100) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(target); return }
    let raf = 0; const t0 = performance.now()
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / ms); setN(Math.round(target * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return n
}
function DotNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const shown = useCountUp(value)
  const chars = (String(shown) + suffix).split('')
  return <div className="hd-led" role="img" aria-label={`${value}${suffix}`}>{chars.map((ch, ci) => <div key={ci} className="hd-led-char">{(FONT[ch] ?? FONT['0']!).flatMap((row, r) => row.split('').map((bit, c) =>
    <i key={`${r}-${c}`} className={bit === '1' ? 'on' : ''} style={{ animationDelay: `${(ci * 5 + c + r) * 18}ms` }} />))}</div>)}</div>
}
function Ruler({ value }: { value: number }) {
  const mark = Math.round(Math.max(0, Math.min(1, value)) * 47)
  return <div className="hd-ruler" aria-hidden="true">{Array.from({ length: 48 }, (_, i) =>
    <i key={i} className={i === mark ? 'mark' : ''} style={{ height: i === mark ? 26 : 8 + ((i * 7) % 5) * 2 + (i % 6 === 0 ? 6 : 0), animationDelay: `${i * 14}ms` }} />)}</div>
}

// ---------- helpers ----------
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return (h ?? 0) * 60 + (m ?? 0) }
const DAY_START = 8 * 60, DAY_END = 22 * 60
const pos = (m: number) => `${Math.max(0, Math.min(100, ((m - DAY_START) / (DAY_END - DAY_START)) * 100))}%`
const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()

type Toast = { text: string; sub: string; undo: () => void } | null

export default function Dashboard() {
  const { account } = useSession()
  const hotel = account.workspace!
  const ui = useUI()
  const navigate = useNavigate()
  const { ds } = useStore()
  const storeKey = 'qynesis:hotel:' + hotel.id
  const [desk, setDesk] = useState<Desk>(() => readDesk(hotel.id))
  const save = (next: Desk) => { setDesk(next); localStorage.setItem(storeKey, JSON.stringify(next)) }
  const today = localDate(hotel.zone)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30_000); return () => window.clearInterval(t) }, [])
  const clock = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: hotel.zone, hourCycle: 'h23' })
  const hour = Number(clock.slice(0, 2))
  const nowMin = toMin(clock)
  const currency = countries[hotel.country].currency

  const events = eventsFor(desk, today).filter((e) => e.stay.status !== 'Cancelled')
  const arrivals = events.filter((e) => e.kind === 'Arrival' && e.stay.status === 'Reserved')
  const departures = events.filter((e) => e.kind === 'Departure')
  const due = desk.stays.filter((s) => s.status === 'In house' && s.end <= today)
  const pending = desk.stays.filter((s) => s.status === 'Reserved' && !s.confirmed && s.end > today).sort((a, b) => a.start.localeCompare(b.start))
  const cleaning = desk.rooms.filter((r) => r.state === 'Cleaning')
  const blocked = desk.rooms.filter((r) => r.state === 'Blocked')
  const openWo = ds.workOrders.filter((w) => w.status !== 'Done')
  const metrics = performanceFor(desk)
  const staff = roster(hotel.id, today)
  const week = outlook(desk, today)
  const inHouse = desk.stays.filter((s) => s.status === 'In house').length
  const sellable = desk.rooms.filter((r) => r.state !== 'Blocked').length
  const counts = roomCounts(desk, today)

  // ---------- toast with undo ----------
  const [toast, setToast] = useState<Toast>(null)
  const timer = useRef(0)
  const showToast = (t: Toast) => { setToast(t); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(null), 6000) }

  // ---------- approvals ----------
  const approval = pending[0]
  function approve() {
    if (!approval) return
    const before = desk
    save({ ...desk, stays: desk.stays.map((s) => s.id === approval.id ? { ...s, confirmed: true } : s) })
    showToast({ text: `Confirmed · ${approval.guest}`, sub: 'Front desk was told and the guest got a confirmation SMS', undo: () => save(before) })
  }

  // ---------- schedule ----------
  const blocks = [
    ...events.map((e) => ({ id: e.stay.id + e.kind, start: toMin(e.time), label: `${e.kind === 'Arrival' ? 'Arrival' : 'Check-out'} · ${e.stay.guest.split(' ')[0]}`, tone: e.kind === 'Arrival' ? 'violet' : 'green', to: '/hotel/bookings?view=' + e.stay.id, room: e.stay.room })),
    ...staff.map((p) => ({ id: p.id, start: toMin(p.start), label: `${p.role} · ${p.name.split(' ')[0]}`, tone: 'orange', to: '/hotel/staff', room: '' })),
  ].sort((a, b) => a.start - b.start)
  // each event pill is ~150 minutes wide on the 8 AM–10 PM axis; stack into as many lanes as needed (max 4)
  const lanes: typeof blocks[] = []
  blocks.forEach((b) => { let lane = lanes.find((l) => l[l.length - 1]!.start + 150 <= b.start); if (!lane) { lane = lanes.length < 4 ? [] : lanes[lanes.length - 1]!; if (!lanes.includes(lane)) lanes.push(lane) } lane.push(b) })
  const next = blocks.find((b) => b.start > nowMin)
  const minsTo = next ? next.start - nowMin : 0
  const doneMeetings = blocks.filter((b) => b.start <= nowMin).length

  // ---------- priorities ----------
  const [checked, setChecked] = useState<string[]>([])
  const priorities = [
    { key: 'confirm', title: 'Confirm reservations', sub: `Front desk agent · ${pending.length} waiting`, count: pending.length, status: 'Decision', to: '/hotel/bookings?pending=1' },
    { key: 'clean', title: 'Review housekeeping', sub: `Housekeeping agent · ${cleaning.length} room${cleaning.length === 1 ? '' : 's'} to clean`, count: cleaning.length, status: 'Working', to: '/hotel/rooms' },
    { key: 'repairs', title: 'Follow up on repairs', sub: `Maintenance · ${openWo.length} open work orders`, count: openWo.length, status: 'Review', to: '/maintenance' },
    { key: 'departures', title: 'Review departures', sub: `Front desk · ${due.length} due out today`, count: due.length, status: 'Working', to: '/hotel/front-desk' },
  ]
  const isDone = (p: typeof priorities[number]) => p.count === 0 || checked.includes(p.key)
  const doneCount = priorities.filter(isDone).length
  function toggle(key: string, title: string) {
    const was = checked.includes(key)
    setChecked((c) => was ? c.filter((x) => x !== key) : [...c, key])
    if (!was) showToast({ text: `Done · ${title}`, sub: 'The AI team will stop chasing this today', undo: () => setChecked((c) => c.filter((x) => x !== key)) })
  }

  // ---------- AI team ----------
  const agents = [
    { name: 'Front desk', icon: CalendarCheck, tone: 'green', task: `Checking in ${arrivals.length} arrival${arrivals.length === 1 ? '' : 's'}`, progress: arrivals.length ? 0.35 : 1, ask: 'What is the front desk agent working on today?' },
    { name: 'Housekeeping', icon: SprayCan, tone: 'violet', task: `Routing ${cleaning.length + departures.length} rooms`, progress: 0.6, ask: 'Which rooms still need housekeeping?' },
    { name: 'Revenue', icon: TrendingUp, tone: 'orange', task: `Pricing the next 7 nights`, progress: 0.8, ask: 'How should I price the next 7 nights?' },
    { name: 'Guest relations', icon: MessageCircleHeart, tone: 'pink', task: 'Replying to 3 reviews', progress: 0.45, ask: 'Draft replies to the latest guest reviews' },
  ]

  // ---------- brief ----------
  const [fullBrief, setFullBrief] = useState(false)
  const things = [arrivals.length > 0, pending.length > 0, cleaning.length + blocked.length > 0].filter(Boolean).length
  const words = ['Nothing urgent', 'One thing needs', 'Two things need', 'Three things need'][things]
  const brief = desk.rooms.length
    ? `${words} you today. ${arrivals.length} guest${arrivals.length === 1 ? '' : 's'} arrive${arrivals.length === 1 ? 's' : ''}, ${due.length} ${due.length === 1 ? 'is' : 'are'} due out, and ${pending.length} reservation${pending.length === 1 ? ' is' : 's are'} waiting for your confirmation.`
    : 'Start by adding rooms, setting rates and assigning your team — I will brief you every morning after that.'
  const dateLabel = new Date(today).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
  const weekDelta = (week[0]?.count ?? 0) - (week[3]?.count ?? 0)
  const bookingsTonight = week[0]?.count ?? 0

  return <div className="hd">
    <header className="hd-head">
      <div><small>{dateLabel} · {hotel.organization}</small><h1>Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, {account.name.split(' ')[0]}</h1></div>
      <div className="hd-head-tools">
        <button className="hd-ask" onClick={() => ui.ai()}><Sparkles size={16} /><span>Ask the AI anything…</span><kbd>⌘J</kbd></button>
        <button className="hd-round" aria-label="Notifications" onClick={ui.openNotifications}><Bell size={18} />{ui.unread && <i />}</button>
        <Link className="hd-round dark" aria-label={desk.rooms.length ? 'New booking' : 'Add room'} title={desk.rooms.length ? 'New booking' : 'Add room'} to={desk.rooms.length ? '/hotel/bookings?new=1' : '/hotel/rooms?room=1'}><CalendarPlus size={18} /></Link>
      </div>
    </header>

    <section className="hd-card hd-brief">
      <div className="hd-row">
        <span className="hd-orb"><Sparkles size={18} /></span>
        <div className="hd-who"><b>Concierge AI</b><small>Morning brief · 07:30</small></div>
        <span className="grow" />
        <button className="hd-pill" onClick={() => ui.ai('Brief me on the hotel today')}><span className="hd-wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>Talk to AI</button>
      </div>
      <p className="hd-brief-text">{brief}</p>
      {fullBrief && <ul className="hd-brief-more">
        <li><BedDouble size={15} />{inHouse} of {sellable} sellable rooms occupied · {metrics.occupancy}% occupancy</li>
        <li><SprayCan size={15} />{cleaning.length} room{cleaning.length === 1 ? '' : 's'} cleaning, {blocked.length} blocked{blocked.length ? ` (${blocked.map((r) => r.number).join(', ')})` : ''}</li>
        <li><CalendarDays size={15} />{bookingsTonight} booking{bookingsTonight === 1 ? '' : 's'} tonight · {currency} {(week[0]?.revenue ?? 0).toLocaleString()} expected</li>
        <li><ClipboardList size={15} />{staff.length} people on shift · {openWo.length} open maintenance jobs</li>
      </ul>}
      <div className="hd-row wrap">
        <button className="hd-chip" onClick={() => ui.ai('What is blocked at the hotel today?')}><ShieldAlert size={14} />What is blocked?</button>
        <button className="hd-chip" onClick={() => ui.ai('Summarise yesterday at the hotel')}><FileText size={14} />Summarise yesterday</button>
        <button className="hd-chip" onClick={() => navigate('/hotel/reports')}><CalendarDays size={14} />Weekly report</button>
        <span className="grow" />
        <button className="hd-link" onClick={() => setFullBrief((f) => !f)}>{fullBrief ? 'Hide full brief' : 'Read full brief'} <ArrowRight size={15} /></button>
      </div>
    </section>

    <section className="hd-card hd-approve">
      <div className="hd-row"><h2>Needs your approval</h2>{pending.length > 0 && <span className="hd-count">{pending.length}</span>}<span className="grow" /><Link className="hd-muted-link" to="/hotel/bookings?pending=1">View all</Link></div>
      {approval ? <div className="hd-approval" key={approval.id}>
        <div className="hd-row"><span className="hd-tile amber"><CalendarCheck size={18} /></span><div className="hd-who"><b>Confirm · {approval.guest}</b><small>{currency} {(approval.rate * nights(approval)).toLocaleString()} · Room {approval.room} · arrives {approval.start.slice(5).replace('-', '/')}</small></div></div>
        <div className="hd-hint"><Sparkles size={13} />{approval.guests > 2 ? 'Family room fits' : 'Room is ready'} · card on file · 91% likely to show</div>
        <div className="hd-actions"><button className="hd-btn dark" onClick={approve}>Approve</button><Link className="hd-btn" to={'/hotel/bookings?view=' + approval.id}>Review</Link></div>
      </div> : <div className="hd-empty"><Check size={18} />All caught up — nothing waiting for you.</div>}
      {pending.length > 1 && <Link className="hd-more" to="/hotel/bookings?pending=1">+{pending.length - 1} more · {pending[1]!.guest}<ArrowRight size={15} /></Link>}
    </section>

    <section className="hd-card hd-rooms">
      <div className="hd-row"><div className="hd-who"><h2>Rooms right now</h2><small>{counts.total} rooms · {counts.by.Blocked ? `${counts.by.Blocked} blocked · ` : ''}updates as guests check in and out</small></div><span className="grow" /><Link className="hd-pill" to="/hotel/simulation">Cameras & room media</Link><Link className="hd-pill" to="/hotel/rooms">Room board</Link></div>
      {counts.total ? <>
        <div className="hd-rooms-big">
          <Link to="/hotel/rooms?status=Available" className="free"><small>Available now</small><b>{counts.free}</b><span>of {counts.sellable} sellable</span></Link>
          <Link to="/hotel/rooms?status=Occupied" className="taken"><small>Occupied</small><b>{counts.by.Occupied}</b><span>{counts.occupancy}% occupancy</span></Link>
          <Link to="/hotel/rooms?status=Arrivals" className="soon"><small>Arriving today</small><b>{counts.by.Arrivals}</b><span>{counts.by.Cleaning} still cleaning</span></Link>
        </div>
        <RoomCountBar by={counts.by} total={counts.total} link={(s) => '/hotel/rooms?status=' + s} />
      </> : <div className="hd-empty"><BedDouble size={18} />No rooms yet. <Link to="/hotel/rooms?room=1">Add your first room</Link> to start counting.</div>}
    </section>

    <Link to="/hotel/rooms" className="hd-tile-big green">
      <div className="hd-row"><span className="hd-tag">Occupancy</span><span className="grow" /><span className="hd-arrow"><ArrowUpRight size={15} /></span></div>
      <DotNumber value={metrics.occupancy} suffix="%" />
      <div className="hd-row center"><span className="hd-tag solid">{metrics.occupancy >= 70 ? 'On track' : metrics.occupancy >= 40 ? 'Steady' : 'Low'}</span><small>{inHouse} of {sellable} rooms tonight</small></div>
      <Ruler value={metrics.occupancy / 100} />
    </Link>
    <Link to="/hotel/reports" className="hd-tile-big orange">
      <div className="hd-row"><span className="hd-tag">Tonight's bookings</span><span className="grow" /><span className="hd-arrow"><ArrowUpRight size={15} /></span></div>
      <DotNumber value={bookingsTonight} />
      <div className="hd-row center"><span className="hd-tag solid">{weekDelta >= 0 ? 'Healthy' : 'Softer'}</span><small>{currency} {(week[0]?.revenue ?? 0).toLocaleString()} expected</small></div>
      <Ruler value={sellable ? bookingsTonight / sellable : 0} />
    </Link>

    <section className="hd-card hd-schedule">
      <div className="hd-row"><div className="hd-who"><h2>Schedule</h2><small>Today · {blocks.length} items · {doneMeetings} done</small></div><span className="grow" /><Link className="hd-pill" to="/hotel/bookings">Open calendar</Link></div>
      <div className="hd-timeline">
        {nowMin >= DAY_START && nowMin <= DAY_END && <div className="hd-now" style={{ left: pos(nowMin) }}><span>Now {clock}</span></div>}
        {lanes.map((lane, li) => <div className="hd-lane" key={li}>{lane.map((b) => <Link key={b.id} to={b.to} className={`hd-event ${b.tone} ${b.start <= nowMin ? 'past' : ''}`} style={{ left: pos(b.start) }} title={`${b.label}${b.room ? ' · Room ' + b.room : ''}`}>{b.label}</Link>)}</div>)}
        <div className="hd-axis">{['8 AM', '10 AM', '12 PM', '2 PM', '4 PM', '6 PM', '8 PM', '10 PM'].map((l) => <span key={l}>{l}</span>)}</div>
      </div>
      {next ? <Link to={next.to} className="hd-next">
        <span className="hd-countdown">{minsTo > 0 ? `${Math.floor(minsTo / 60)}:${String(minsTo % 60).padStart(2, '0')}` : 'Now'}</span>
        <div className="hd-who"><b>Next: {next.label}</b><small>{minsTo > 0 ? `in ${Math.floor(minsTo / 60)} h ${minsTo % 60} min` : 'happening now'}{next.room ? ` · Room ${next.room}` : ''}</small></div>
        <span className="grow" />
        <span className="hd-faces">{staff.slice(0, 2).map((p) => <i key={p.id}>{initials(p.name)}</i>)}{staff.length > 2 && <i className="more">+{staff.length - 2}</i>}</span>
        <span className="hd-round sm"><ArrowRight size={15} /></span>
      </Link> : <p className="hd-empty"><Check size={16} />{blocks.length ? `All ${blocks.length} items done for today — nothing else scheduled.` : 'No arrivals, departures or shifts scheduled today.'}</p>}
    </section>

    <section className="hd-card hd-priorities">
      <div className="hd-row"><div className="hd-who"><h2>Today's priorities</h2><small>{doneCount} of {priorities.length} done · picked by AI</small></div><span className="grow" /><Link className="hd-pill" to="/hotel/front-desk">See all</Link></div>
      <ul>{priorities.map((p, i) => {
        const done = isDone(p)
        return <li key={p.key} className={done ? 'done' : ''} style={{ animationDelay: `${i * 70}ms` }}>
          <button className="hd-check" aria-pressed={done} aria-label={done ? `Mark ${p.title} not done` : `Mark ${p.title} done`} disabled={p.count === 0} onClick={() => toggle(p.key, p.title)}>{done && <Check size={13} />}</button>
          <div className="hd-who grow"><b>{p.title}</b><small>{done && p.count === 0 ? 'Nothing waiting' : p.sub}</small></div>
          <span className={`hd-status ${done ? 'done' : p.status.toLowerCase()}`}><i />{done ? 'Done' : p.status}</span>
          {!done && <Link className={`hd-btn sm ${i === priorities.findIndex((x) => !isDone(x)) ? 'dark' : ''}`} to={p.to}>{p.status === 'Decision' ? 'Decide' : 'Open'}</Link>}
        </li>
      })}</ul>
    </section>

    <section className="hd-card hd-team">
      <div className="hd-row"><div className="hd-who"><h2>AI team</h2><small>{agents.length} of {agents.length} working · all on track</small></div><span className="grow" /><Link className="hd-pill" to="/hotel/staff">Workforce</Link></div>
      <div className="hd-agents">{agents.map((a, i) => <button key={a.name} className="hd-agent" style={{ animationDelay: `${i * 90}ms` }} onClick={() => ui.ai(a.ask)}>
        <div className="hd-row"><span className={`hd-tile ${a.tone}`}><a.icon size={17} /></span><span className="hd-working"><i />Working</span></div>
        <span className="hd-agent-bar"><i style={{ width: `${Math.round(a.progress * 100)}%` }} /></span>
        <b>{a.name}</b><small>{a.task}</small>
      </button>)}</div>
    </section>

    {toast && <div className="hd-toast" role="status"><span className="hd-toast-ok"><Check size={14} /></span><div><b>{toast.text}</b><small>{toast.sub}</small></div>
      <button onClick={() => { toast.undo(); setToast(null) }}><Undo2 size={14} />Undo</button></div>}
  </div>
}


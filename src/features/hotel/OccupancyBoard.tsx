import { useEffect, useMemo, useState } from 'react'
import { BedDouble, CalendarPlus, Eye, LogIn, LogOut, Pause, Play, Search, ShieldOff, Sparkles, Users } from 'lucide-react'
import { active, available, changeRoom, dayAfter, nights, transition, type Desk, type Room, type Stay } from './stays'
import { maskPhone, useHotelAccess } from './access'
import { Locked } from './AccessPanel'
import './hotel-pro.css'

type Status = 'In house' | 'Arriving' | 'Departing' | 'Reserved' | 'Vacant' | 'Cleaning' | 'Blocked'
const tone: Record<Status, string> = { 'In house': 'occ', Arriving: 'arr', Departing: 'dep', Reserved: 'res', Vacant: 'vac', Cleaning: 'cln', Blocked: 'blk' }
const pretty = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

function statusOn(room: Room, desk: Desk, date: string, today: string): { status: Status; stay?: Stay; next?: Stay } {
  const stays = desk.stays.filter((s) => s.room === room.number && s.status !== 'Cancelled')
  const covering = stays.find((s) => s.start <= date && date < s.end && (s.status !== 'Checked out' || date < today))
  const leaving = stays.find((s) => s.end === date && s.status !== 'Checked out')
  const next = stays.filter((s) => active(s) && s.start > date).sort((a, b) => a.start.localeCompare(b.start))[0]
  if (room.state === 'Blocked') return { status: 'Blocked', next }
  if (covering) return { status: covering.start === date && covering.status === 'Reserved' ? 'Arriving' : covering.status === 'In house' || date <= today ? 'In house' : 'Reserved', stay: covering, next }
  if (leaving) return { status: 'Departing', stay: leaving, next }
  if (date === today && room.state === 'Cleaning') return { status: 'Cleaning', next }
  return { status: 'Vacant', next }
}

export function OccupancyBoard({ desk, today, hotelId, currency, commit, book, inspect }: {
  desk: Desk; today: string; hotelId: string; currency: string; commit: (update: (d: Desk) => Desk) => boolean; book: (room: string, date: string) => void; inspect: (id: string) => void
}) {
  const access = useHotelAccess(hotelId)
  const [date, setDate] = useState(today)
  const [playing, setPlaying] = useState(false)
  const [find, setFind] = useState({ start: today, end: dayAfter(today, 1), guests: 2, on: false })
  const [filter, setFilter] = useState<Status | 'All'>('All')
  useEffect(() => {
    if (!playing) return
    const t = window.setInterval(() => setDate((d) => { const next = dayAfter(d, 1); if (next > dayAfter(today, 13)) { setPlaying(false); return today } return next }), 750)
    return () => window.clearInterval(t)
  }, [playing, today])
  const rows = useMemo(() => desk.rooms.map((room) => ({ room, ...statusOn(room, desk, date, today) })), [desk, date, today])
  const floors = [...new Set(desk.rooms.map((r) => r.floor ?? r.number[0]!))].sort()
  const count = (s: Status) => rows.filter((r) => r.status === s).length
  const sellable = desk.rooms.filter((r) => r.state !== 'Blocked').length
  const occupied = rows.filter((r) => ['In house', 'Arriving', 'Reserved'].includes(r.status)).length
  const occ = sellable ? occupied / sellable : 0
  const freeFor = (room: Room) => find.on && find.end > find.start && available(desk, room, find.start, find.end, find.guests)
  const matches = find.on ? desk.rooms.filter(freeFor).length : 0
  const money = (n: number) => access.on('data.revenue') ? `${currency} ${Math.round(n).toLocaleString('en-US')}` : '—'
  if (!access.on('bookings.board')) return <Locked label="The occupancy board" />

  const act = (update: (d: Desk) => Desk) => commit(update)
  return <section className="ob ds-card">
    <header className="ob-head">
      <div><h2>Occupancy board</h2><small>{pretty(date)}{date === today ? ' · today' : ' · simulated'} · {occupied} of {sellable} rooms sold</small></div>
      <div className="ob-ring" style={{ ['--p' as string]: Math.round(occ * 100) }}><span>{Math.round(occ * 100)}%</span></div>
      <div className="ob-play">
        <button className="ds-icon-btn soft" aria-label={playing ? 'Pause playback' : 'Play the next 14 days'} onClick={() => setPlaying((p) => !p)}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
        <input type="range" min={0} max={13} value={Math.round((Date.parse(date) - Date.parse(today)) / 86400000)} onChange={(e) => { setPlaying(false); setDate(dayAfter(today, Number(e.target.value))) }} aria-label="Day" style={{ ['--v' as string]: `${(Math.round((Date.parse(date) - Date.parse(today)) / 86400000) / 13) * 100}%` }} />
        <button className="ds-btn sm" disabled={date === today} onClick={() => { setPlaying(false); setDate(today) }}>Today</button>
      </div>
    </header>
    <div className="ob-legend">{(['All', 'In house', 'Arriving', 'Departing', 'Reserved', 'Vacant', 'Cleaning', 'Blocked'] as const).map((s) =>
      <button key={s} className={`ob-chip ${s === 'All' ? '' : tone[s]} ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}><i />{s}{s !== 'All' && <b>{count(s)}</b>}</button>)}</div>
    {access.on('bookings.finder') && <form className="ob-find" onSubmit={(e) => { e.preventDefault(); setFind((f) => ({ ...f, on: true })) }}>
      <Search size={16} /><b>Find a room</b>
      <label>Check-in<input className="ds-input sm" type="date" min={today} value={find.start} onChange={(e) => setFind({ ...find, start: e.target.value, on: false })} /></label>
      <label>Check-out<input className="ds-input sm" type="date" min={dayAfter(find.start, 1)} value={find.end} onChange={(e) => setFind({ ...find, end: e.target.value, on: false })} /></label>
      <label>Guests<input className="ds-input sm" type="number" min={1} max={8} value={find.guests} onChange={(e) => setFind({ ...find, guests: Number(e.target.value) || 1, on: false })} /></label>
      <button className="ds-btn sm dark">Search</button>
      {find.on && <span className="ob-found">{matches ? `${matches} room${matches === 1 ? '' : 's'} free · highlighted below` : 'No rooms free for those dates'}<button type="button" className="ds-link" onClick={() => setFind({ ...find, on: false })}>Clear</button></span>}
    </form>}
    <div className="ob-floors">{floors.map((floor) => <div className="ob-floor" key={floor}>
      <span className="ob-floor-label">Floor {floor}</span>
      <div className="ob-rooms">{rows.filter((r) => (r.room.floor ?? r.room.number[0]) === floor).map(({ room, status, stay, next }, i) => {
        const hidden = filter !== 'All' && filter !== status
        const match = freeFor(room)
        const canIn = stay && stay.status === 'Reserved' && date === today && stay.start <= today && room.state === 'Ready'
        const canOut = stay && stay.status === 'In house' && date === today
        return <div key={room.number} tabIndex={0} className={`ob-room ${tone[status]} ${hidden ? 'dim' : ''} ${find.on ? (match ? 'match' : 'nomatch') : ''}`} style={{ animationDelay: `${i * 35}ms` }}
          aria-label={`Room ${room.number}, ${status}${stay ? ', ' + stay.guest : ''}`}>
          <div className="ob-room-top"><b>{room.number}</b><span>{status}</span></div>
          <small className="ob-room-guest">{stay ? stay.guest : status === 'Vacant' ? room.type : status === 'Cleaning' ? 'Housekeeping' : status === 'Blocked' ? 'Out of service' : ''}</small>
          {stay && <span className="ob-bar"><i style={{ width: `${Math.min(100, ((Date.parse(date) - Date.parse(stay.start)) / 86400000 + 1) / nights(stay) * 100)}%` }} /></span>}
          {access.on('bookings.hover') && <div className="ob-pop" role="tooltip">
            <div className="ob-pop-head"><span className={`ob-dot ${tone[status]}`} /><b>Room {room.number}</b><small>{room.type} · up to {room.capacity}</small></div>
            {stay ? <dl>
              <div><dt>Guest</dt><dd>{stay.guest}</dd></div>
              <div><dt>Stay</dt><dd>{pretty(stay.start)} → {pretty(stay.end)} · {nights(stay)} night{nights(stay) === 1 ? '' : 's'}</dd></div>
              <div><dt>Guests</dt><dd><Users size={12} /> {stay.guests}</dd></div>
              <div><dt>Rate</dt><dd>{money(stay.rate)} / night · {money(stay.rate * nights(stay))} total</dd></div>
              <div><dt>Phone</dt><dd>{access.on('data.contacts') ? stay.phone : maskPhone(stay.phone)}</dd></div>
              <div><dt>Status</dt><dd>{stay.status === 'Reserved' ? (stay.confirmed ? 'Confirmed' : 'Pending confirmation') : stay.status}</dd></div>
              {stay.notes && <div><dt>Notes</dt><dd>{stay.notes}</dd></div>}
            </dl> : <dl><div><dt>Tonight</dt><dd>{status === 'Vacant' ? `Open · ${money(room.rate)} / night` : status}</dd></div>{next && <div><dt>Next arrival</dt><dd>{next.guest} · {pretty(next.start)}</dd></div>}</dl>}
            {access.on('bookings.quick') && <div className="ob-pop-actions">
              {canIn && <button className="ds-btn sm dark" onClick={() => act((d) => transition(d, stay!.id, 'In house', today))}><LogIn size={13} />Check in</button>}
              {canOut && <button className="ds-btn sm dark" onClick={() => act((d) => transition(d, stay!.id, 'Checked out', today))}><LogOut size={13} />Check out</button>}
              {status === 'Cleaning' && <button className="ds-btn sm dark" onClick={() => act((d) => changeRoom(d, { ...room, state: 'Ready' }))}><Sparkles size={13} />Mark clean</button>}
              {(status === 'Vacant' || match) && <button className="ds-btn sm dark" onClick={() => book(room.number, find.on ? find.start : date)}><CalendarPlus size={13} />Book</button>}
              {stay && <button className="ds-btn sm" onClick={() => inspect(stay.id)}><Eye size={13} />Details</button>}
              {status === 'Vacant' && room.state === 'Ready' && <button className="ds-btn sm" onClick={() => act((d) => changeRoom(d, { ...room, state: 'Blocked' }))}><ShieldOff size={13} />Block</button>}
              {status === 'Blocked' && <button className="ds-btn sm" onClick={() => act((d) => changeRoom(d, { ...room, state: 'Ready' }))}><BedDouble size={13} />Release</button>}
            </div>}
          </div>}
        </div>
      })}</div>
    </div>)}</div>
  </section>
}

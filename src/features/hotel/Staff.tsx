import './hotel.css'
import './hotel-pro.css'
import { useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, Download, Moon, Sun, Sunrise, Sunset, Trash2, UsersRound } from 'lucide-react'
import { useSession } from '../session/session'
import { countries } from '../session/workspaces'
import { downloadCsv } from '../../shared/lib/download'
import { Header, useUI } from '../design/kit'
import { dayAfter, localDate } from './stays'
import { roster, rosterKey, type Assignment } from './roster'
import { useHotelAccess } from './access'
import { AccessButton, Locked } from './AccessPanel'
import { StaffAdmin } from './StaffAdmin'

const departments = ['Reception', 'Housekeeping', 'Maintenance', 'Food & beverage', 'Security', 'Management'] as const
const deptColor: Record<string, string> = { Reception: '#2f7cf6', Housekeeping: '#8b5cf6', Maintenance: '#f97316', 'Food & beverage': '#e64980', Security: '#14b8a6', Management: '#64748b' }
/** Minimum people per department by hour (hotel operating standard; editable later). */
const targets: Record<string, (h: number) => number> = {
  Reception: () => 1, Housekeeping: (h) => (h >= 8 && h < 16 ? 1 : 0), Security: (h) => (h >= 22 || h < 7 ? 1 : 0), Maintenance: (h) => (h >= 9 && h < 18 ? 1 : 0),
}
const templates = [['Morning', '07:00', '15:00', Sunrise], ['Day', '09:00', '17:00', Sun], ['Evening', '15:00', '23:00', Sunset], ['Night', '23:00', '07:00', Moon]] as const
const rates: Record<string, number> = { BD: 180, UAE: 38, SA: 34, US: 24 }
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return (h ?? 0) * 60 + (m ?? 0) }
const span = (a: Assignment) => { const s = mins(a.start); let e = mins(a.end); if (e <= s) e += 1440; return [s, e] as const }
const hoursOf = (a: Assignment) => { const [s, e] = span(a); return (e - s) / 60 }
const onAt = (a: Assignment, hour: number) => { const [s, e] = span(a); const m = hour * 60 + 30; return (m >= s && m < e) || (m + 1440 >= s && m + 1440 < e) }
const pretty = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function Staff() {
  const hotel = useSession().account.workspace!
  const ui = useUI()
  const access = useHotelAccess(hotel.id)
  const today = localDate(hotel.zone)
  const [view, setView] = useState('Day')
  const [day, setDay] = useState(today)
  const [rows, setRows] = useState(() => roster(hotel.id, today))
  const [error, report] = useState('')
  const [times, setTimes] = useState<[string, string]>(['07:00', '15:00'])
  const [dept, setDept] = useState<string>('Reception')
  const currency = countries[hotel.country].currency
  const rate = rates[hotel.country] ?? 25
  const showCost = access.on('staff.cost') && access.on('data.revenue')
  const nowMin = day === today ? mins(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: hotel.zone, hourCycle: 'h23' })) : -1

  function go(next: string) { setDay(next); setRows(roster(hotel.id, next)); report('') }
  function save(next: Assignment[], date = day) {
    try { localStorage.setItem(rosterKey(hotel.id, date), JSON.stringify(next)); if (date === day) setRows(next); report(''); return true }
    catch { report('Could not save shifts. Check browser storage.'); return false }
  }
  const hours = rows.reduce((a, r) => a + hoursOf(r), 0)
  const coverage = Array.from({ length: 24 }, (_, h) => ({ h, by: departments.map((d) => rows.filter((r) => r.role === d && onAt(r, h)).length) }))
  const gaps = Object.entries(targets).flatMap(([dept, need]) => {
    const missing = Array.from({ length: 24 }, (_, h) => h).filter((h) => rows.filter((r) => r.role === dept && onAt(r, h)).length < need(h))
    if (!missing.length) return []
    const runs: [number, number][] = []
    missing.forEach((h) => { const last = runs[runs.length - 1]; if (last && last[1] === h - 1) last[1] = h; else runs.push([h, h]) })
    return runs.map(([a, b]) => ({ dept, text: `${String(a).padStart(2, '0')}:00–${String((b + 1) % 24).padStart(2, '0')}:00` }))
  })
  const week = Array.from({ length: 7 }, (_, i) => { const d = dayAfter(day, i - ((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7)); return { date: d, list: roster(hotel.id, d) } })

  return <div className="ds-page hp">
    <Header eyebrow={`${hotel.organization} · ${hotel.zone}`} title="Staff & shifts" description="Who works when, coverage against minimum staffing, and what each day costs"
      tabs={['Day', 'Week', 'Team & access']} tab={view} onTab={setView}
      actions={<><AccessButton hotelId={hotel.id} hotelName={hotel.organization} />
        <button className="ds-btn" onClick={() => { const prev = roster(hotel.id, dayAfter(day, -1)); if (!prev.length) { ui.toast('No shifts on the previous day'); return } if (save(prev.map((p) => ({ ...p, id: crypto.randomUUID() })))) ui.toast(`Copied ${prev.length} shifts from ${pretty(dayAfter(day, -1))}`) }}><Copy size={16} />Copy previous day</button>
        {access.on('data.export') && <button className="ds-btn" onClick={() => downloadCsv(`shifts-${day}`, [['Name', 'Department', 'Start', 'End', 'Hours'], ...rows.map((r) => [r.name, r.role, r.start, r.end, hoursOf(r).toFixed(1)])])}><Download size={16} />Export</button>}</>} />

    {view === 'Team & access' && <StaffAdmin hotelId={hotel.id} hotelName={hotel.organization} domain={hotel.organization.toLowerCase().replace(/[^a-z]+/g, '') + '.example'} />}
    {view !== 'Team & access' && <>
    <div className="hp-bar">
      <div className="hp-daynav"><button className="ds-icon-btn soft" aria-label="Previous day" onClick={() => go(dayAfter(day, -1))}><ChevronLeft size={17} /></button>
        <input type="date" className="ds-input sm" aria-label="Shift date" value={day} onChange={(e) => e.target.value && go(e.target.value)} />
        <button className="ds-icon-btn soft" aria-label="Next day" onClick={() => go(dayAfter(day, 1))}><ChevronRight size={17} /></button>
        {day !== today && <button className="ds-btn sm" onClick={() => go(today)}>Today</button>}<b>{pretty(day)}</b></div>
    </div>

    <div className="hp-kpis four">
      <article className="hp-kpi"><span>On shift</span><b>{new Set(rows.map((r) => r.name)).size} people</b><small>{rows.length} shifts · {departments.filter((d) => rows.some((r) => r.role === d)).length} departments</small></article>
      <article className="hp-kpi"><span>Scheduled hours</span><b>{hours.toFixed(1)} h</b><small>{rows.length ? (hours / rows.length).toFixed(1) : 0} h average shift</small></article>
      <article className="hp-kpi"><span>Labour cost</span><b>{showCost ? `${currency} ${Math.round(hours * rate).toLocaleString()}` : '—'}</b><small>{showCost ? `${currency} ${rate}/h blended rate` : 'Hidden by superadmin'}</small></article>
      <article className={`hp-kpi ${gaps.length ? 'warn' : 'ok'}`}><span>Coverage gaps</span><b>{gaps.length}</b><small>{gaps.length ? `${gaps[0]!.dept} ${gaps[0]!.text}` : 'Every department covered'}</small></article>
    </div>

    {view === 'Day' && <>
      {access.on('staff.timeline') ? <section className="hp-card wide"><header><h2>Shift timeline</h2><small>Hover a shift for details · overnight shifts continue past midnight</small></header>
        <div className="hs2-timeline">
          <div className="hs2-hours">{Array.from({ length: 13 }, (_, i) => <span key={i} style={{ left: `${(i * 2 / 24) * 100}%` }}>{String(i * 2).padStart(2, '0')}:00</span>)}</div>
          {nowMin >= 0 && <div className="hs2-now" style={{ left: `calc(170px + (100% - 170px) * ${nowMin / 1440})` }}><span>Now</span></div>}
          {rows.map((r, i) => { const [s, e] = span(r); const end = Math.min(e, 1440); return <div className="hs2-row" key={r.id} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="hs2-who"><b>{r.name}</b><small style={{ color: deptColor[r.role] }}>{r.role}</small></div>
            <div className="hs2-lane">
              <div className="hs2-bar" tabIndex={0} style={{ left: `${(s / 1440) * 100}%`, width: `${((end - s) / 1440) * 100}%`, ['--c' as string]: deptColor[r.role] ?? '#64748b' }}>
                <span>{r.start} – {r.end}{e > 1440 ? ' →' : ''}</span>
                <div className="hs2-pop" role="tooltip"><b>{r.name}</b><small>{r.role}</small><span>{r.start} – {r.end}{e > 1440 ? ' (next day)' : ''}</span><span>{hoursOf(r).toFixed(1)} hours{showCost ? ` · ${currency} ${Math.round(hoursOf(r) * rate).toLocaleString()}` : ''}</span>
                  <span className="hs2-pop-actions"><button type="button" onClick={() => { if (save([...rows, { ...r, id: crypto.randomUUID() }].sort((a, b) => a.start.localeCompare(b.start)), dayAfter(day, 1))) ui.toast(`Repeated for ${pretty(dayAfter(day, 1))}`) }}><Copy size={13} />Repeat tomorrow</button>
                    <button type="button" className="danger" onClick={() => { if (confirm(`Remove ${r.name}'s shift?`) && save(rows.filter((x) => x.id !== r.id))) ui.toast('Shift removed') }}><Trash2 size={13} />Remove</button></span></div>
              </div>
              {e > 1440 && <span className="hs2-bar ghost" style={{ left: 0, width: `${((e - 1440) / 1440) * 100}%`, ['--c' as string]: deptColor[r.role] ?? '#64748b' }} />}
            </div></div> })}
          {!rows.length && <p className="hp-empty"><UsersRound size={18} />No shifts yet — add one below or copy the previous day.</p>}
        </div></section> : <Locked label="Shift timeline" />}

      {access.on('staff.coverage') && <section className="hp-card wide"><header><h2>Hourly coverage</h2><small>Stacked by department · dashes show the minimum staffing target</small></header>
        <div className="hs2-cov">{coverage.map((c) => { const total = c.by.reduce((a, b) => a + b, 0); const need = Object.values(targets).reduce((a, f) => a + f(c.h), 0); return <div key={c.h} className={`hs2-cov-col ${total < need ? 'short' : ''}`} title={`${String(c.h).padStart(2, '0')}:00 · ${total} on shift · target ${need}`}>
          <div className="hs2-cov-stack">{c.by.map((n, i) => n > 0 && <i key={i} style={{ height: `${n * 18}px`, background: deptColor[departments[i]!] }} />)}<span className="hs2-target" style={{ bottom: `${need * 18}px` }} /></div><small>{c.h % 3 === 0 ? String(c.h).padStart(2, '0') : ''}</small></div> })}</div>
        <div className="hs2-legend">{departments.map((d) => <span key={d}><i style={{ background: deptColor[d] }} />{d}</span>)}</div>
        {gaps.length > 0 && <ul className="hs2-gaps">{gaps.map((g) => <li key={g.dept + g.text}><AlertTriangle size={15} /><b>{g.dept}</b> has nobody {g.text}<button className="ds-btn sm" onClick={() => { setTimes([g.text.split('–')[0]!, g.text.split('–')[1]!]); setDept(g.dept); document.querySelector<HTMLInputElement>('.hs2-form input[name=name]')?.focus() }}>Fill gap</button></li>)}</ul>}
      </section>}

      <form className="hp-card hs2-form" onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const field = (k: string) => String(data.get(k)).trim()
        const name = field('name'), [start, end] = times, role = dept
        if (!name || start === end) return report('Enter a name and different start and end times.')
        const next = { id: crypto.randomUUID(), name, start, end, role }
        const [ns, ne] = span(next)
        if (rows.some((r) => r.name.toLowerCase() === name.toLowerCase() && (() => { const [rs, re] = span(r); return ns < re && ne > rs })())) return report('This person already has an overlapping shift.')
        if (save([...rows, next].sort((a, b) => a.start.localeCompare(b.start)))) { e.currentTarget.reset(); ui.toast(`${name} added · ${start}–${end}`) }
      }}>
        <header><h2>Assign a shift</h2><div className="hs2-templates">{templates.map(([label, s, en, Icon]) => <button type="button" key={label} className={times[0] === s && times[1] === en ? 'on' : ''} onClick={() => setTimes([s, en])}><Icon size={15} />{label}<small>{s}–{en}</small></button>)}</div></header>
        <div className="hs2-fields">
          <label>Name<input className="ds-input" required name="name" maxLength={70} placeholder="e.g. Ari Khan" list="hs2-people" /></label>
          <datalist id="hs2-people">{[...new Set(week.flatMap((w) => w.list.map((r) => r.name)))].map((n) => <option key={n} value={n} />)}</datalist>
          <label>Department<select className="ds-input" name="role" value={dept} onChange={(e) => setDept(e.target.value)}>{departments.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>Start<input className="ds-input" type="time" required value={times[0]} onChange={(e) => setTimes([e.target.value, times[1]])} /></label>
          <label>End<input className="ds-input" type="time" required value={times[1]} onChange={(e) => setTimes([times[0], e.target.value])} /></label>
          <button className="ds-btn dark">Assign shift</button>
        </div>
        {mins(times[1]) <= mins(times[0]) && <small className="hp-muted">Overnight shift — ends the next morning.</small>}
        {error && <p role="alert" className="form-error">{error}</p>}
      </form>
    </>}

    {view === 'Week' && <section className="hp-card wide"><header><h2>Week overview</h2><small>Click a day to open it</small></header>
      <div className="hs2-week">{week.map((w, i) => { const h = w.list.reduce((a, r) => a + hoursOf(r), 0); return <button key={w.date} className={`hs2-day ${w.date === day ? 'sel' : ''} ${w.date === today ? 'today' : ''}`} style={{ animationDelay: `${i * 50}ms` }} onClick={() => { go(w.date); setView('Day') }}>
        <b>{pretty(w.date)}</b><span>{w.list.length} shifts · {h.toFixed(0)} h</span>
        <div className="hs2-mini">{w.list.map((r) => { const [s, e] = span(r); return <i key={r.id} style={{ left: `${(s / 1440) * 100}%`, width: `${((Math.min(e, 1440) - s) / 1440) * 100}%`, background: deptColor[r.role] }} title={`${r.name} · ${r.start}–${r.end}`} /> })}</div>
        <div className="hs2-dots">{departments.map((d) => { const n = w.list.filter((r) => r.role === d).length; return n ? <span key={d} style={{ color: deptColor[d] }}>{n} {d.split(' ')[0]}</span> : null })}</div>
        {showCost && <small>{currency} {Math.round(h * rate).toLocaleString()}</small>}
      </button> })}</div></section>}
    </>}
  </div>
}

import { Features } from "../../../app/Features"
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Bell, CalendarPlus, Check, CreditCard, ReceiptText, Store, Wrench, ChevronLeft, ChevronRight, Download, Plus, RotateCcw, RotateCw, Sparkles } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import * as D from '../data'
import { Avatar, Header, KpiRow, Panel, Pill, Segmented, taka, useUI } from '../kit'
import { useStore } from '../store'
import { IsoTwin } from '../IsoTwin'
import { plazaFloorsIso, plazaUnits, simpleModel } from '../twinModel'
import { downloadCsv } from '../../../shared/lib/download'
import { accounts, allows, initials } from '../../session/accounts'
import { useSession } from '../../session/session'
import { AiChat } from '../ai/AiChat'
import { screens } from '../../../app/navigation'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}
function firstName(name: string) { return name.split(' ')[0] ?? name }

// =====================================================================
// Dashboard
// =====================================================================
export function Dashboard() {
  const ui = useUI()
  const navigate = useNavigate()
  const { account } = useSession()
  const { ds } = useStore()
  const [space, setSpace] = useState('All spaces')
  const [building, setBuilding] = useState<keyof typeof D.liveBuildings>('Market plaza')
  const [rotation, setRotation] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const kpis = D.spaceKpis[space] ?? D.dashboardKpis
  const units = useMemo(() => plazaUnits(), [])
  const model = useMemo(() => building === 'Market plaza' ? plazaFloorsIso(units, { labels: false }) : building === 'Residential tower' ? simpleModel(7, 5, 3, 4) : simpleModel(11, 4, 4, 4), [building, units])
  const info = D.liveBuildings[building]
  const pickedUnit = units.find((u) => u.id === picked)
  const unpaidRows = D.unpaid.slice(0, 5)

  return <div className="ds-page has-mobile">
    <MobileDashboard />
    <Header eyebrow="Overview" title={`${greeting()}, ${firstName(account.name)}`} description={`${D.company.today} · ${D.company.name} · 4 business spaces`}
      tabs={['All spaces', 'Housing', 'Markets', 'Offices']} tab={space} onTab={setSpace}
      actions={<button className="ds-btn" onClick={() => { downloadCsv('rahman-properties-dashboard', [['Metric', 'Value', 'Note'], ...kpis.map((k) => [k.label, k.value, k.note])]); ui.toast('Report downloaded') }}><Download size={16} />Share report</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'newLease' })}><Plus size={16} />New lease</button>} />
    <div className="d-only ds-stack wide">
    <KpiRow items={kpis} />
    <div className="ds-grid ds-grid-dash">
      <Panel title="Live buildings" aside={<Segmented items={Object.keys(D.liveBuildings)} value={building} onChange={(b) => { setBuilding(b as typeof building); setPicked(null) }} label="Building" />}>
        <div className="ds-live">
          <div className="ds-iso-box">
            <div className="ds-legend floating"><span><i className="sw occupied" />Occupied</span><span><i className="sw vacant" />Vacant</span><span><i className="sw unpaid" />Not paid</span></div>
            <IsoTwin key={building} floors={model} gap={34} rotation={rotation} selected={picked ?? undefined} onSelect={(id) => setPicked(id)} labels={false} />
            <div className="ds-iso-tools"><button className="ds-icon-btn white" aria-label="Rotate left" onClick={() => setRotation((r) => r - 1)}><RotateCcw size={16} /></button><button className="ds-icon-btn white" aria-label="Rotate right" onClick={() => setRotation((r) => r + 1)}><RotateCw size={16} /></button></div>
          </div>
          <div className="ds-live-side">
            <p className="ds-muted">{info.title}</p>
            <div className="ds-mini-stats">{info.stats.map(([label, value, tone]) => <div key={label}><small>{label}</small><strong className={tone ? `text-${tone}` : ''}>{value}</strong></div>)}</div>
            <div className="ds-hint">{pickedUnit ? <><b>{pickedUnit.shop} · {pickedUnit.tenant}</b><br />{pickedUnit.status === 'vacant' ? 'Vacant · ready to list' : pickedUnit.unpaid ? <span className="text-red">Owes {taka(pickedUnit.balance)} · last paid {pickedUnit.lastPayment}</span> : <>Rent {taka(pickedUnit.rent)} · paid {pickedUnit.lastPayment}</>}</>
              : picked ? <>Unit {picked.split('-').slice(-2).join('')} · details are in the full twin.</> : 'Click any unit in the model to see who rents it and what they owe.'}</div>
            <div className="ds-row-btns"><Link className="ds-btn dark" to="/building-twin">Open full twin</Link><Link className="ds-btn" to="/twin-builder">Edit layout</Link></div>
          </div>
        </div>
      </Panel>
      <Panel title="Not paid · oldest first" aside={<Link className="ds-link" to="/invoices">All 23</Link>}>
        <ul className="ds-list">{unpaidRows.map((row) => {
          const done = ds.reminded.includes(row.tenant)
          return <li key={row.tenant} className="ds-list-row">
            <Avatar initials={row.initials} /><div className="grow"><b>{row.tenant}</b><small>{row.unit} · {row.days} days</small></div>
            <strong className="num">{taka(row.amount)}</strong>
            <button className={`ds-btn sm ${done ? 'done' : ''}`} disabled={done} onClick={() => ui.open({ type: 'reminders', tenants: [row.tenant], total: row.amount, place: row.unit.split(' ')[0] === 'Tower' ? 'Lakeview' : 'Central Plaza' })}>{done ? <><Check size={14} />Sent</> : 'Remind'}</button>
          </li>
        })}</ul>
      </Panel>
    </div>
    <div className="ds-grid ds-grid-3">
      <Panel title="Billed vs collected" aside={<span className="ds-legend"><span><i className="sw billed" />billed</span><span><i className="sw dark" />collected</span></span>}>
        <div className="ds-bars">{D.billedCollected.map((m, i) => <div className="ds-bar-col" key={m.month} title={`${m.month}: billed ৳${m.billed}L · collected ৳${m.collected}L`}>
          <div className="ds-bar-pair"><i className="billed" style={{ height: `${(m.billed / 60) * 100}%`, animationDelay: `${i * 60}ms` }} /><i className="collected" style={{ height: `${(m.collected / 60) * 100}%`, animationDelay: `${i * 60 + 30}ms` }} /></div>
          <small>{m.month}</small></div>)}</div>
      </Panel>
      <Panel title="Leases ending · 90 days">
        <ul className="ds-list tight">{D.leasesEnding.map((l) => <li key={l.unit} className="ds-list-row"><span className="grow"><b>{l.unit}</b> · {l.tenant}</span><Pill tone={l.tone}>{l.date}</Pill></li>)}</ul>
        <button className="ds-link small" onClick={() => navigate('/leases')}>Open leases <ArrowRight size={13} /></button>
      </Panel>
      <Panel title="Today">
        <ul className="ds-agenda">{D.today.map((t) => <li key={t.time}><b>{t.time}</b> {t.title}<small>{t.where}</small></li>)}</ul>
      </Panel>
    </div>
  </div>
  </div>
}

// ---------- Mobile dashboard (phones) ----------
function MobileDashboard() {
  const ui = useUI()
  const navigate = useNavigate()
  const { ds } = useStore()
  const [day, setDay] = useState(12)
  const [done, setDone] = useState<string[]>(['10:00'])
  const days = [9, 10, 11, 12, 13, 14, 15].map((d) => ({ d, w: ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'][d - 9]! }))
  const unpaid = ds.invoices.filter((i) => !i.credit && i.paid < i.total)
  const owed = unpaid.reduce((a, i) => a + i.total - i.paid, 0)
  const urgent = ds.workOrders.filter((w) => w.status !== 'Done' && (w.priority === 'Urgent' || w.priority === 'High'))
  const dayEvents = ds.events.filter((e) => e.day === day)
  const tasks = day === 12 ? D.today.map((t) => ({ key: t.time, title: `${t.time} ${t.title}`, sub: t.where })) : dayEvents.map((e) => ({ key: e.title, title: e.title, sub: 'From the calendar' }))
  const next = D.today.find((t) => !done.includes(t.time)) ?? D.today[D.today.length - 1]!
  const k = D.dashboardKpis
  return <section className="m-dash" aria-label="Today">
    <div className="m-days">{days.map(({ d, w }) => <button key={d} className={day === d ? 'on' : ''} onClick={() => setDay(d)}><small>{w}</small><b>{d}</b>{ds.events.some((e) => e.day === d) && <i />}</button>)}</div>
    <article className="m-hero">
      <div className="m-hero-top"><div><small>Up next · {done.length} of {D.today.length} done</small><b>{next.time} {next.title}</b><span>{next.where}</span></div>
        <div className="m-ring" style={{ ['--p' as string]: (done.length / D.today.length) * 100 }}><span>{done.length}/{D.today.length}</span></div></div>
      <div className="m-slots">{D.today.map((t) => <button key={t.time} className={done.includes(t.time) ? 'done' : t.time === next.time ? 'next' : ''} onClick={() => setDone((x) => x.includes(t.time) ? x.filter((y) => y !== t.time) : [...x, t.time])}><b>{t.time}</b><small>{done.includes(t.time) ? 'Done' : t.time === next.time ? 'Next' : 'Later'}</small></button>)}</div>
      <button className="m-hero-btn" onClick={() => { setDone((x) => [...new Set([...x, next.time])]); ui.toast(`${next.title} marked done`) }}><Check size={15} />Done</button>
    </article>
    <div className="m-quick">{[
      { label: 'Work order', icon: Wrench, run: () => ui.open({ type: 'workOrder' }) },
      { label: 'Remind', icon: Bell, run: () => ui.open({ type: 'reminders', tenants: [...new Set(unpaid.map((i) => i.tenant))], total: owed, place: 'all unpaid' }) },
      { label: 'Payment', icon: CreditCard, run: () => ui.open({ type: 'recordPayment', tenant: unpaid[0]?.tenant ?? 'Nusrat Jahan' }) },
      { label: 'Viewing', icon: CalendarPlus, run: () => ui.open({ type: 'bookViewing' }) },
    ].map((q) => <button key={q.label} onClick={q.run}><span><q.icon size={20} /></span>{q.label}</button>)}</div>
    <article className="m-promo">
      <div><b>{new Set(unpaid.map((i) => i.tenant)).size} tenants haven't paid</b><span>{taka(owed)} overdue · remind them in one tap</span>
        <button onClick={() => ui.open({ type: 'reminders', tenants: [...new Set(unpaid.map((i) => i.tenant))], total: owed, place: 'all unpaid' })}>Remind all</button></div>
      <div className="m-promo-art" aria-hidden="true"><span className="a1"><Store size={30} /></span><span className="a2"><Bell size={20} /></span><span className="a3">৳</span></div>
    </article>
    <div className="m-section"><h2>Needs attention</h2><button className="ds-link" onClick={() => navigate('/maintenance')}>See all</button></div>
    <div className="m-cards">{[...urgent.map((w) => ({ id: w.id, icon: Wrench, tone: w.priority === 'Urgent' ? 'red' : 'amber', title: w.title, sub: `${w.where} · ${w.who}`, meta: w.priority, run: () => navigate('/maintenance') })),
      ...unpaid.slice(0, 3).map((i) => ({ id: i.id, icon: ReceiptText, tone: 'blue', title: i.tenant, sub: i.space, meta: taka(i.total - i.paid), run: () => ui.open({ type: 'reminders', tenants: [i.tenant], total: i.total - i.paid, place: i.space }) }))]
      .map((c) => <article key={c.id} className="m-card"><span className={`m-card-icon tile-${c.tone}`}><c.icon size={22} /></span><b>{c.title}</b><small>{c.sub}</small>
        <div className="m-card-foot"><strong>{c.meta}</strong><button aria-label={`Open ${c.title}`} onClick={c.run}><ArrowRight size={16} /></button></div></article>)}</div>
    <div className="m-section"><h2>{day === 12 ? "Today's tasks" : `${days.find((x) => x.d === day)?.w} ${day} Dec`}</h2><button className="ds-link" onClick={() => ui.open({ type: 'workOrder' })}>Add new</button></div>
    <ul className="m-tasks">{tasks.map((t) => <li key={t.key}><button className={done.includes(t.key) ? 'on' : ''} onClick={() => setDone((x) => x.includes(t.key) ? x.filter((y) => y !== t.key) : [...x, t.key])}><span className="m-check">{done.includes(t.key) && <Check size={14} />}</span><span className="grow"><b>{t.title}</b><small>{t.sub}</small></span></button></li>)}
      {!tasks.length && <li className="ds-muted m-empty">Nothing scheduled.</li>}</ul>
    <div className="m-stats">{k.slice(0, 4).map((x) => <div key={x.label}><small>{x.label}</small><b>{x.value}</b><span className={`text-${x.tone}`}>{x.note}</span></div>)}</div>
    <button className="m-ask" onClick={() => ui.ai()}><span className="m-ask-icon"><Sparkles size={18} /></span><span className="grow"><b>Ask the AI copilot</b><small>Answers from your data · can fill forms for you</small></span><span className="m-ask-btn">Chat</span></button>
  </section>
}

// =====================================================================
// AI copilot
// =====================================================================
export function Copilot() {
  const ui = useUI()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState('Chat')
  const [autos, setAutos] = useState([true, true, false])
  const [pending, setPending] = useState<string | undefined>(() => params.get('q') ?? undefined)
  useEffect(() => { if (params.get('q')) setParams({}, { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const risk = <Panel title="Late payment risk · next month" aside={<span className="ds-tag">AI</span>}>
    <ul className="ds-list">{D.riskList.map((r) => <li key={r.name} className="ds-list-row"><div className="grow"><span className="ds-inline"><Avatar initials={r.initials} /><b>{r.name}</b></span><small>{r.reason}</small></div><b className={r.risk > 70 ? 'text-red' : r.risk > 50 ? 'text-amber' : ''}>{r.risk}%</b></li>)}</ul>
  </Panel>
  const forecast = <Panel title="Occupancy forecast">
    <div className="ds-forecast">{D.occupancyForecast.map((f, i) => <div key={f.month}><small>{f.value}%</small><i className={f.predicted ? 'pred' : ''} style={{ height: `${(f.value - 80) * 7}%`, animationDelay: `${i * 70}ms` }} /><span>{f.month}</span></div>)}</div>
    <p className="ds-muted small">Grey = predicted · based on leases ending, bookings and demand</p>
  </Panel>
  const suggestions = <Panel title="Rent suggestions" flush>
    <table className="ds-table"><thead><tr><th>Unit</th><th className="r">Now</th><th className="r">AI suggests</th><th>Why</th></tr></thead>
      <tbody>{D.rentSuggestions.map((r) => <tr key={r.unit}><td>{r.unit}</td><td className="r">{r.now}</td><td className={`r strong text-${r.up ? 'green' : 'red'}`}>{r.ai}</td><td>{r.why}</td></tr>)}</tbody></table>
  </Panel>
  const repairs = <Panel title="Predicted repairs">
    <ul className="ds-list">{D.predictedRepairs.map((r) => <li key={r.asset} className="ds-list-row"><div className="grow"><b className="ds-inline"><span className={`ds-dot-icon text-${r.tone}`}>⚒</span>{r.asset}</b>{r.detail && <small>{r.detail}</small>}</div><Pill tone={r.tone}>{r.status}</Pill></li>)}</ul>
  </Panel>

  return <div className="ds-page">
    <Header eyebrow="Overview" title="AI copilot" description="Ask questions in plain words, get answers from your own data — and act on them in one click"
      tabs={['Chat', 'Predictions', 'Automations']} tab={tab} onTab={setTab} badge={<Pill tone="green">Only sees Rahman Properties data</Pill>} />
    {tab === 'Chat' && <AiChat variant="page" context="copilot" prompt={pending} onPromptUsed={() => setPending(undefined)} />}
    {tab === 'Predictions' && <div className="ds-grid ds-grid-2">{risk}{forecast}{suggestions}{repairs}</div>}
    {tab === 'Automations' && <Panel title="AI automations">
      <ul className="ds-list">{[['Auto-remind high-risk tenants', 'Tenants with over 60% late-payment risk get a friendly nudge 5 days early'], ['Draft renewal offers', '60 days before a lease ends, draft an offer priced from comparable units'], ['Suggest rent changes weekly', 'Every Monday, compare each vacant unit against nearby listings']].map(([t, d], i) =>
        <li key={t} className="ds-list-row"><div className="grow"><b>{t}</b><small>{d}</small></div><button role="switch" aria-checked={autos[i]} aria-label={t} className={`ds-toggle ${autos[i] ? 'on' : ''}`} onClick={() => { setAutos((a) => a.map((v, j) => j === i ? !v : v)); ui.toast(`${t} ${autos[i] ? 'paused' : 'turned on'}`) }}><i /></button></li>)}</ul>
    </Panel>}
  </div>
}

// =====================================================================
// Calendar
// =====================================================================
const catTone: Record<string, string> = { viewing: 'neutral', rent: 'blue', due: 'red', maint: 'neutral', finance: 'green', amber: 'amber' }
const catFilter = (cat: string) => cat === 'amber' ? 'due' : cat
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function Calendar() {
  const ui = useUI()
  const { ds } = useStore()
  const [view, setView] = useState('Month')
  const [cats, setCats] = useState<string[]>(D.calendarCats.map(([key]) => key))
  const [selected, setSelected] = useState(12)
  const events = ds.events.filter((e) => cats.includes(catFilter(e.cat)))
  const cells = [29, 30, ...Array.from({ length: 31 }, (_, i) => i + 1), 1, 2]
  const dayEvents = (day: number) => events.filter((e) => e.day === day)
  const week = Array.from({ length: 7 }, (_, i) => selected - new Date(2026, 11, selected).getDay() + i)

  return <div className="ds-page">
    <Header eyebrow="Overview" title="December 2026" description="Viewings, rent dates, lease expiries, inspections and maintenance in one calendar"
      tabs={['Day', 'Week', 'Month', 'Year']} tab={view} onTab={setView}
      actions={<><button className="ds-btn" onClick={() => { setSelected(12); setView('Month') }}>Today</button><button className="ds-btn dark" onClick={() => ui.open({ type: 'bookViewing' })}><Plus size={16} />New viewing</button></>} />
    <Panel>
      <div className="ds-chips left">{D.calendarCats.map(([key, label]) => <button key={key} className={`ds-chip cat-${catTone[key]} ${cats.includes(key) ? 'on' : 'off'}`} aria-pressed={cats.includes(key)} onClick={() => setCats((c) => c.includes(key) ? c.filter((x) => x !== key) : [...c, key])}>{label}</button>)}</div>
      {view === 'Month' && <div className="ds-cal">
        {weekdays.map((d) => <div key={d} className="ds-cal-h">{d}</div>)}
        {cells.map((day, i) => {
          const outside = i < 2 || i > 32
          return <div key={i} className={`ds-cal-cell ${outside ? 'out' : ''} ${!outside && day === selected ? 'sel' : ''}`} onClick={() => !outside && setSelected(day)}>
            <span className={`ds-cal-day ${!outside && day === 12 ? 'today' : ''}`}>{day}</span>
            {!outside && dayEvents(day).map((e, j) => <button key={j} className={`ds-event cat-${catTone[e.cat]}`} title={e.title} onClick={(ev) => { ev.stopPropagation(); setSelected(day); setView('Day') }}>{e.title}</button>)}
          </div>
        })}
      </div>}
      {view === 'Week' && <div className="ds-week">{week.map((day) => <div key={day} className={`ds-week-col ${day === 12 ? 'today' : ''}`}><div className="ds-cal-h">{weekdays[new Date(2026, 11, day).getDay()]} {day < 1 ? 30 + day : day > 31 ? day - 31 : day}</div>
        {dayEvents(day).map((e, j) => <div key={j} className={`ds-event cat-${catTone[e.cat]}`}>{e.title}</div>)}{!dayEvents(day).length && <small className="ds-muted">Free</small>}</div>)}</div>}
      {view === 'Day' && <div className="ds-dayview">
        <div className="ds-day-nav"><button className="ds-icon-btn" aria-label="Previous day" disabled={selected <= 1} onClick={() => setSelected((d) => d - 1)}><ChevronLeft size={18} /></button><h2>{weekdays[new Date(2026, 11, selected).getDay()]}, {selected} December</h2><button className="ds-icon-btn" aria-label="Next day" disabled={selected >= 31} onClick={() => setSelected((d) => d + 1)}><ChevronRight size={18} /></button></div>
        <ul className="ds-agenda big">{dayEvents(selected).map((e, j) => <li key={j}><Pill tone={catTone[e.cat] as D.Tone}>{D.calendarCats.find(([k]) => k === catFilter(e.cat))?.[1]}</Pill> {e.title}</li>)}</ul>
        {!dayEvents(selected).length && <p className="ds-muted">Nothing scheduled. <button className="ds-link" onClick={() => ui.open({ type: 'bookViewing' })}>Book a viewing</button></p>}
      </div>}
      {view === 'Year' && <div className="ds-year">{['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => {
        const count = i === 11 ? events.length : [18, 16, 21, 17, 19, 22, 20, 23, 19, 21, 24][i]!
        return <button key={m} className={`ds-year-m ${i === 11 ? 'now' : ''}`} onClick={() => i === 11 && setView('Month')}><b>{m} 2026</b><span>{count} events</span><Bar value={(count / 25) * 100} /></button>
      })}</div>}
    </Panel>
  </div>
}
function Bar({ value }: { value: number }) { return <span className="ds-bar"><i className="fill-dark" style={{ width: `${value}%` }} /></span> }

// =====================================================================
// AI home (launcher)
// =====================================================================
const briefings: Record<string, { label: string; value: string; note: string; action: string; to: string }[]> = {
  default: [
    { label: 'Not paid', value: '৳7.8L', note: '19 tenants · 6 in one plaza', action: 'Ask why', to: '/copilot?q=' + encodeURIComponent("Which shops in Central Plaza haven't paid?") },
    { label: 'Vacant units', value: '31', note: '9 with viewings this week', action: 'Show me', to: '/properties' },
    { label: 'Waiting for approval', value: '4', note: '৳1,84,500 in expenses', action: 'Review', to: '/deposits' },
  ],
  finance: [
    { label: 'Not paid', value: '৳7.8L', note: '23 invoices · 19 tenants', action: 'Open invoices', to: '/invoices' },
    { label: 'Bank lines to match', value: '2', note: '38 of 40 matched', action: 'Reconcile', to: '/accounting' },
    { label: 'Owner payouts', value: '৳11.3L', note: 'Ready for Mizanur Rahman', action: 'Review', to: '/owners' },
  ],
  leasing: [
    { label: 'New leads', value: '12', note: '+12 vs November', action: 'Open pipeline', to: '/crm' },
    { label: 'Viewings this week', value: '14', note: '6 today and tomorrow', action: 'Calendar', to: '/calendar' },
    { label: 'Leases ending', value: '4', note: 'Next 90 days', action: 'Review', to: '/leases' },
  ],
  operations: [
    { label: 'Open work orders', value: '14', note: '3 urgent', action: 'Open', to: '/maintenance' },
    { label: 'Below reorder', value: '2 items', note: 'Auto-draft request ready', action: 'Procurement', to: '/procurement' },
    { label: 'Predicted repairs', value: '2', note: 'Lift 2 in ~3 weeks', action: 'Ask AI', to: '/copilot?q=' + encodeURIComponent('Why did maintenance costs rise?') },
  ],
}

export function Home() {
  const { account, switchAccount } = useSession()
  const navigate = useNavigate()
  const ui = useUI()
  const [q, setQ] = useState('')
  const [showApps, setShowApps] = useState(true)
  const roles = accounts.filter((a) => a.area === 'workspace')
  const kind = account.access.includes('*') ? 'default' : account.access.includes('finance') ? 'finance' : account.access.includes('leasing') ? 'leasing' : 'operations'
  const apps = screens.filter((s) => s.area === 'workspace' && !s.nested && allows(account, s.area, s.key, s.group))
  const ask = (text: string) => navigate('/copilot?q=' + encodeURIComponent(text))
  if (account.area !== 'workspace') return <div className="ds-home"><div className="recovery"><p>The AI home is for workspace roles.</p><Link className="ds-btn dark" to={account.home}>Go to my workspace</Link></div></div>
  return <div className="ds-home">
    <header className="ds-home-bar">
      <div className="ds-home-brand"><b>QYNESIS</b><span>{D.company.name} · isolated workspace</span></div>
      <Features />
      <div className="ds-home-tools"><label>View as <select className="ds-input sm" value={account.id} onChange={(e) => { switchAccount(e.target.value); ui.toast('Viewing as ' + (accounts.find((a) => a.id === e.target.value)?.role ?? '')) }}>{roles.map((r) => <option key={r.id} value={r.id}>{r.role}</option>)}</select></label>
        <button className="ds-icon-btn ds-bell" aria-label="Notifications" onClick={ui.openNotifications}><Bell size={18} />{ui.unread && <i />}</button><Link to="/demo" className="ds-avatar ds-avatar-md" title={account.name}>{initials(account.name)}</Link></div>
    </header>
    <main className="ds-home-main page-enter">
      <h1>{greeting()}, {firstName(account.name)}</h1>
      <p className="ds-home-sub">Rent is due in 3 days. 6 shops in Central Market Plaza haven't paid, and 2 viewings are booked for today.</p>
      <form className="ds-ask big" onSubmit={(e) => { e.preventDefault(); if (q.trim()) ask(q) }}><Sparkles size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask anything about your buildings, tenants or money..." aria-label="Ask anything" /><button className="ds-btn dark">Ask</button></form>
      <div className="ds-chips center">{["Who hasn't paid this month?", 'What is vacant right now?', 'How is collection going?', 'Leases ending soon'].map((c) => <button key={c} className="ds-chip outline" onClick={() => ask(c)}>{c}</button>)}</div>
      <div className="ds-home-label">Your briefing · {account.role}</div>
      <div className="ds-kpis" style={{ ['--cols' as string]: 3 }}>{briefings[kind]!.map((b) => <article key={b.label} className="ds-card ds-kpi"><span className="ds-kpi-label">{b.label}</span><strong className="ds-kpi-value">{b.value}</strong><span className="ds-kpi-note">{b.note}</span><button className="ds-btn sm soft" onClick={() => navigate(b.to)}>{b.action}</button></article>)}</div>
      <div className="ds-home-label row">All apps <button className="ds-link" onClick={() => setShowApps((s) => !s)}>{showApps ? 'Hide' : 'Show'}</button></div>
      {showApps && <div className="ds-apps">{apps.map(({ key, path, title, icon: Icon }) => <Link key={key} to={path} className="ds-app"><span><Icon size={22} strokeWidth={1.6} /></span>{title}</Link>)}</div>}
    </main>
  </div>
}


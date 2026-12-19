import { useState, type DragEvent, type FormEvent } from 'react'
import {
  BadgeCheck, Briefcase, CalendarClock, CircleCheck, ClipboardList, Clock, Download, FileText, Gauge, Hammer, Inbox, Package, Plus, Receipt,
  ShieldCheck, Sparkles, UserCheck, UserPlus, Users, Wallet, Wrench, Zap,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import * as D from '../data'
import { Avatar, Chevrons, Header, Kpi, Modal, Panel, Pill, Summary, taka, useUI } from '../kit'
import { nextWorkOrderId, useStore } from '../store'
import { ProcessMap, type Stage } from '../ProcessMap'
import { downloadCsv } from '../../../shared/lib/download'

const TODAY = 12
const dayNum = (d: string) => Number(d.split(' ')[0]) || 99
const prioTone: Record<string, D.Tone> = { Urgent: 'red', High: 'amber', Normal: 'neutral', Low: 'neutral' }
const woColor: Record<string, D.StageColor> = { New: 'blue', Assigned: 'violet', 'In progress': 'amber', 'Waiting parts': 'orange', 'Quality check': 'teal', Done: 'green' }
const woIcon: Record<string, typeof Inbox> = { New: Inbox, Assigned: UserCheck, 'In progress': Wrench, 'Waiting parts': Package, 'Quality check': BadgeCheck, Done: CircleCheck }
const woHint: Record<string, string> = { New: 'Tenant, staff & AI requests', Assigned: 'Auto-routed by category', 'In progress': 'Technician on site', 'Waiting parts': 'PO or vendor pending', 'Quality check': 'Photo proof + tenant sign-off', Done: 'Costed & closed' }
const woAvg: Record<string, string> = { New: '2 h', Assigned: '4 h', 'In progress': '1.2 d', 'Waiting parts': '3 d', 'Quality check': '6 h', Done: '—' }

export function maintenanceStages(orders: D.WorkOrder[]): Stage[] {
  return D.woStatuses.map((st) => ({ key: st, label: st, count: orders.filter((o) => o.status === st).length, color: woColor[st]!, icon: woIcon[st], hint: woHint[st], avg: woAvg[st], final: st === 'Done' }))
}
const slaLate = (o: D.WorkOrder) => o.status !== 'Done' && dayNum(o.due) < TODAY
const slaToday = (o: D.WorkOrder) => o.status !== 'Done' && dayNum(o.due) === TODAY

// =====================================================================
// Maintenance
// =====================================================================
export function Maintenance() {
  const ui = useUI()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('Board')
  const [stage, setStage] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [over, setOver] = useState<string | null>(null)
  const orders = ds.workOrders
  const shown = stage ? orders.filter((o) => o.status === stage) : orders
  const open = orders.filter((o) => o.status !== 'Done')
  const withinSla = Math.round(((open.length - open.filter(slaLate).length) / Math.max(1, open.length)) * 100)
  const cost = orders.reduce((s, o) => s + o.cost + o.parts.reduce((a, p) => a + p.cost, 0), 0)
  const move = (id: string, status: string) => update((d) => { const w = d.workOrders.find((x) => x.id === id); if (w && w.status !== status) { w.status = status; w.notes.push(`Moved to ${status} · 12 Dec`) } })

  const map = <Panel title="Work order lifecycle" aside={<><Pill tone="blue">Intake</Pill><Pill tone="amber">Doing</Pill><Pill tone="green">Closed</Pill></>}>
    <ProcessMap stages={maintenanceStages(orders)} active={stage} onSelect={setStage} unit="work orders"
      loops={[{ from: 'Waiting parts', to: 'In progress', label: 'parts arrive', color: 'orange' }, { from: 'Quality check', to: 'In progress', label: 'failed check · rework', color: 'red' }]} />
  </Panel>

  const card = (o: D.WorkOrder) => {
    const done = o.checklist.filter((c) => c.done).length
    return <article key={o.id} className={`ds-card ds-wo prio-${o.priority.toLowerCase()}`} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', o.id)} onClick={() => setOpenId(o.id)}>
      <div className="ds-inline"><small className="mono ds-muted">{o.id}</small><span className="grow" />{slaLate(o) ? <Pill tone="red">Overdue</Pill> : slaToday(o) ? <Pill tone="amber">Due today</Pill> : <Pill tone={prioTone[o.priority]}>{o.priority}</Pill>}</div>
      <b>{o.title}</b><small>{o.where}</small>
      <div className="ds-wo-meta"><span className="ds-cat" style={{ ['--c' as string]: D.processColors[woColor[o.status]!] }}>{o.category}</span><span className="grow" /><Avatar initials={o.who.split(/\s+/).map((p) => p[0]).join('').slice(0, 2)} /></div>
      {o.checklist.length > 0 && <div className="ds-wo-progress"><span className="ds-bar slim wide"><i className="fill-green" style={{ width: `${(done / o.checklist.length) * 100}%` }} /></span><small>{done}/{o.checklist.length}</small></div>}
    </article>
  }

  return <div className="ds-page">
    <Header eyebrow="Operations" title="Maintenance" description="Requests from tenants, inspections and AI predictions — routed, tracked against SLA and costed"
      tabs={['Board', 'List', 'Process map', 'Preventive', 'Assets']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => ui.ai('Show urgent work orders and who is on them')}><Sparkles size={16} />Ask AI</button>}
      below={<button className="ds-btn dark" onClick={() => setCreating(true)}><Plus size={16} />New work order</button>} />
    <div className="ds-kpis" style={{ ['--cols' as string]: 4 }}>
      <Kpi label="Open work orders" value={String(open.length)} note={`${open.filter((o) => o.priority === 'Urgent').length} urgent`} tone="red" />
      <Kpi label="Within SLA" value={`${withinSla}%`} note={`${open.filter(slaLate).length} overdue · ${open.filter(slaToday).length} due today`} tone={withinSla > 85 ? 'green' : 'amber'} />
      <Kpi label="Avg time to fix" value="1.8 days" note="−0.4 vs November" tone="green" />
      <Kpi label="Cost · December" value={taka(cost)} note="labour + parts + vendors" />
    </div>
    {(tab === 'Board' || tab === 'List') && map}
    {tab === 'Board' && <div className="ds-kanban six">{D.woStatuses.filter((st) => !stage || st === stage).map((st) => <div key={st} className={`ds-col ${over === st ? 'over' : ''}`} style={{ ['--c' as string]: D.processColors[woColor[st]!] }}
      onDragOver={(e: DragEvent) => { e.preventDefault(); setOver(st) }} onDragLeave={() => setOver(null)} onDrop={(e: DragEvent) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); if (id) { move(id, st); ui.toast(`${id} → ${st}`) } }}>
      <div className="ds-col-h colored"><i className="dot" style={{ background: D.processColors[woColor[st]!] }} />{st}<span>{orders.filter((o) => o.status === st).length}</span></div>
      {orders.filter((o) => o.status === st).map(card)}
    </div>)}</div>}
    {tab === 'List' && <Panel flush><div className="ds-table-wrap"><table className="ds-table"><thead><tr><th>Work order</th><th>Issue</th><th>Where</th><th>Category</th><th>Assigned to</th><th>Priority</th><th>Due</th><th>Stage</th><th className="r">Cost</th></tr></thead>
      <tbody>{shown.map((o) => <tr key={o.id} className="clickable" onClick={() => setOpenId(o.id)}><td className="mono">{o.id}</td><td>{o.title}</td><td>{o.where}</td><td>{o.category}</td><td>{o.who}</td><td><Pill tone={prioTone[o.priority]}>{o.priority}</Pill></td><td className={`nw ${slaLate(o) ? 'text-red' : ''}`}>{o.due}</td>
        <td><span className="ds-stage" style={{ ['--c' as string]: D.processColors[woColor[o.status]!] }}>{o.status}</span></td><td className="r">{taka(o.cost + o.parts.reduce((a, p) => a + p.cost, 0))}</td></tr>)}</tbody></table></div></Panel>}
    {tab === 'Process map' && <>{map}<div className="ds-grid ds-grid-2">
      <Panel title="Stage metrics" flush><table className="ds-table"><thead><tr><th>Stage</th><th className="r">Now</th><th className="r">Avg time</th><th className="r">SLA breaches</th></tr></thead>
        <tbody>{D.woStatuses.map((st) => <tr key={st}><td><span className="ds-stage" style={{ ['--c' as string]: D.processColors[woColor[st]!] }}>{st}</span></td><td className="r">{orders.filter((o) => o.status === st).length}</td><td className="r">{woAvg[st]}</td><td className="r">{orders.filter((o) => o.status === st && slaLate(o)).length || '—'}</td></tr>)}</tbody></table></Panel>
      <Panel title="Auto-routing rules"><p className="ds-muted">New requests are assigned by category the moment they arrive — from the tenant portal, staff, inspections, AI predictions or the AI chat.</p>
        <ul className="ds-list">{Object.entries(D.categoryOwner).map(([cat, who]) => <li key={cat} className="ds-list-row"><span className="ds-cat" style={{ ['--c' as string]: '#8b5cf6' }}>{cat}</span><span className="grow" />→ <b>{who}</b></li>)}</ul></Panel>
    </div></>}
    {tab === 'Preventive' && <Panel title="Preventive maintenance schedule" aside={<Pill tone="blue">Auto-creates work orders 5 days before due</Pill>} flush>
      <table className="ds-table"><thead><tr><th>Asset</th><th>Where</th><th>Interval</th><th>Last service</th><th>Next due</th><th>Vendor</th><th /></tr></thead>
        <tbody>{[...ds.assets].sort((a, b) => dayNum(a.next) - dayNum(b.next)).map((a) => { const has = ds.workOrders.some((w) => w.title.includes(a.name) && w.status !== 'Done'); return <tr key={a.id}><td><b>{a.name}</b></td><td>{a.where}</td><td>{a.interval}</td><td>{a.last}</td><td className={a.next.endsWith('Dec') ? 'text-amber strong' : ''}>{a.next}</td><td>{a.vendor}</td>
          <td className="r">{has ? <Pill tone="green">Work order open</Pill> : <button className="ds-btn sm" onClick={() => { update((d) => { d.workOrders.unshift({ id: nextWorkOrderId(d), title: `Preventive service · ${a.name}`, where: a.where, who: a.vendor, priority: 'Normal', status: 'Assigned', category: a.type === 'Lift' ? 'Lift' : a.type === 'Generator' ? 'Generator' : 'General', created: '12 Dec', due: a.next, cost: 0, source: 'Preventive plan', checklist: [{ text: 'Service per checklist', done: false }, { text: 'Log readings', done: false }], parts: [], notes: [] }) }); ui.toast(`Preventive work order created for ${a.name}`) }}>Create work order</button>}</td></tr> })}</tbody></table></Panel>}
    {tab === 'Assets' && <div className="ds-assets">{ds.assets.map((a) => <article key={a.id} className="ds-card ds-asset">
      <div className="ds-ring" style={{ ['--p' as string]: a.health, ['--c' as string]: a.health < 60 ? '#e5484d' : a.health < 80 ? '#e3a008' : '#22a559' }}><span>{a.health}%</span></div>
      <div><b>{a.name}</b><small>{a.where} · {a.type}</small></div>
      <Summary rows={[['Last service', a.last], ['Next due', a.next], ['Vendor', a.vendor]]} />
      <button className="ds-btn sm" onClick={() => ui.ai(`Create a work order to inspect ${a.name} at ${a.where}, assign ${a.vendor}`)}><Sparkles size={14} />Plan with AI</button>
    </article>)}</div>}
    {openId && <WorkOrderModal id={openId} close={() => setOpenId(null)} />}
    {creating && <NewWorkOrder close={() => setCreating(false)} onCreated={(id) => { setCreating(false); setOpenId(id) }} />}
  </div>
}

function NewWorkOrder({ close, onCreated }: { close: () => void; onCreated: (id: string) => void }) {
  const { update } = useStore()
  const ui = useUI()
  const [category, setCategory] = useState('Plumbing')
  const [who, setWho] = useState(D.categoryOwner.Plumbing!)
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    let id = ''
    update((d) => { id = nextWorkOrderId(d); d.workOrders.unshift({ id, title: String(f.get('title')), where: String(f.get('where')), who, priority: String(f.get('priority')) as D.WorkOrder['priority'], status: 'Assigned', category, created: '12 Dec', due: String(f.get('due')), cost: 0, source: 'Staff', checklist: [{ text: 'Inspect and diagnose', done: false }, { text: 'Fix', done: false }, { text: 'Tenant sign-off', done: false }], parts: [], notes: [] }) })
    ui.toast(`${id} created · assigned to ${who}`); onCreated(id)
  }
  return <Modal title="New work order" icon={<Wrench size={20} />} tone="amber" context="Maintenance · request → assign → fix → check → close" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" form="new-wo">Create work order</button></>}>
    <form id="new-wo" className="ds-form grid2" onSubmit={submit}>
      <label className="ds-label full">What needs fixing?<input className="ds-input" name="title" required autoFocus placeholder="e.g. Water leaking from bathroom ceiling" /></label>
      <label className="ds-label">Where<input className="ds-input" name="where" required placeholder="e.g. Lakeview B · 7D" /></label>
      <label className="ds-label">Category<select className="ds-input" value={category} onChange={(e) => { setCategory(e.target.value); setWho(D.categoryOwner[e.target.value] ?? 'Rafiq Khan') }}>{D.woCategories.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="ds-label">Assign to <small className="text-blue">auto-routed</small><select className="ds-input" value={who} onChange={(e) => setWho(e.target.value)}>{D.vendorsAndStaff.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="ds-label">Priority<select className="ds-input" name="priority" defaultValue="Normal">{['Urgent', 'High', 'Normal', 'Low'].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="ds-label">Due<select className="ds-input" name="due" defaultValue="14 Dec">{['12 Dec', '13 Dec', '14 Dec', '16 Dec', '20 Dec'].map((c) => <option key={c}>{c}</option>)}</select></label>
    </form>
  </Modal>
}

function WorkOrderModal({ id, close }: { id: string; close: () => void }) {
  const { ds, update } = useStore()
  const ui = useUI()
  const [note, setNote] = useState('')
  const [part, setPart] = useState(D.stock[0]!.item)
  const [qty, setQty] = useState('1')
  const [item, setItem] = useState('')
  const o = ds.workOrders.find((w) => w.id === id)
  if (!o) return null
  const edit = (change: (w: D.WorkOrder) => void) => update((d) => { const w = d.workOrders.find((x) => x.id === id); if (w) change(w) })
  const idx = D.woStatuses.indexOf(o.status)
  const partsCost = o.parts.reduce((a, p) => a + p.cost, 0)
  const next = D.woStatuses[idx + 1]
  return <Modal wide title={`${o.id} · ${o.title}`} icon={<Wrench size={20} />} tone={o.priority === 'Urgent' ? 'red' : 'amber'} context={`Maintenance · ${o.status}`} onClose={close}
    footer={<><button className="ds-btn" onClick={() => edit((w) => { w.status = 'Waiting parts'; w.notes.push('Parked: waiting for parts / vendor') })} disabled={o.status === 'Done'}>Waiting parts</button>
      {next ? <button className="ds-btn dark" onClick={() => { edit((w) => { w.status = next; w.notes.push(`Moved to ${next} · 12 Dec`); if (next === 'Done') w.checklist.forEach((c) => { c.done = true }) }); ui.toast(`${o.id} → ${next}`) }}>{next === 'Done' ? 'Close & cost' : `Move to ${next}`}</button> : <Pill tone="green">Closed · {taka(o.cost + partsCost)}</Pill>}</>}>
    <div className="ds-chev-click">{D.woStatuses.map((st, i) => <button key={st} className={i === idx ? 'active' : i < idx ? 'done' : ''} style={{ ['--c' as string]: D.processColors[woColor[st]!] }} onClick={() => edit((w) => { w.status = st })}>{st}</button>)}</div>
    <div className="ds-form grid3">
      <label className="ds-label">Assigned to<select className="ds-input" value={o.who} onChange={(e) => edit((w) => { w.who = e.target.value; w.notes.push(`Reassigned to ${e.target.value}`) })}>{D.vendorsAndStaff.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="ds-label">Priority<select className="ds-input" value={o.priority} onChange={(e) => edit((w) => { w.priority = e.target.value as D.WorkOrder['priority'] })}>{['Urgent', 'High', 'Normal', 'Low'].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="ds-label">Labour / vendor cost (৳)<input className="ds-input" inputMode="numeric" value={o.cost || ''} placeholder="0" onChange={(e) => edit((w) => { w.cost = Number(e.target.value.replace(/\D/g, '')) || 0 })} /></label>
    </div>
    <Summary rows={[['Where', o.where], ['Category', o.category], ['Source', o.source], ['Created · due', <span className={slaLate(o) ? 'text-red' : ''}>{o.created} · due {o.due}{slaLate(o) ? ' · SLA breached' : ''}</span>]]} />
    <div className="ds-grid ds-grid-2">
      <div className="ds-stack tight"><h3 className="ds-sub">Checklist</h3>
        <ul className="ds-checklist">{o.checklist.map((c, i) => <li key={i}><label className="ds-check"><input type="checkbox" checked={c.done} onChange={() => edit((w) => { w.checklist[i]!.done = !w.checklist[i]!.done })} /><span className={c.done ? 'struck' : ''}>{c.text}</span></label></li>)}</ul>
        <form className="ds-inline-form" onSubmit={(e) => { e.preventDefault(); if (item.trim()) { edit((w) => { w.checklist.push({ text: item.trim(), done: false }) }); setItem('') } }}><input className="ds-input sm grow" placeholder="Add a step" value={item} onChange={(e) => setItem(e.target.value)} /><button className="ds-btn sm">Add</button></form>
      </div>
      <div className="ds-stack tight"><h3 className="ds-sub">Parts used · {taka(partsCost)}</h3>
        <ul className="ds-list tight">{o.parts.map((p, i) => <li key={i} className="ds-list-row"><span className="grow">{p.item} × {p.qty}</span><b>{taka(p.cost)}</b></li>)}{!o.parts.length && <li className="ds-muted">No parts issued yet.</li>}</ul>
        <form className="ds-inline-form" onSubmit={(e) => { e.preventDefault(); const s = D.stock.find((x) => x.item === part)!; const q = Number(qty) || 1; edit((w) => { w.parts.push({ item: part, qty: q, cost: Math.round((s.value / Math.max(1, s.onHand)) * q) }) }); ui.toast(`${q} × ${part} issued from ${s.store}`) }}>
          <select className="ds-input sm grow" value={part} onChange={(e) => setPart(e.target.value)}>{D.stock.map((s) => <option key={s.item}>{s.item}</option>)}</select><input className="ds-input sm qty" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity" /><button className="ds-btn sm">Issue</button></form>
      </div>
    </div>
    <h3 className="ds-sub">Activity</h3>
    <ul className="ds-timeline">{[...o.notes].reverse().map((n, i) => <li key={i}><i className={i === 0 ? 'dark' : ''} />{n}</li>)}<li><i />Created from {o.source.toLowerCase()} · {o.created}</li></ul>
    <form className="ds-inline-form" onSubmit={(e) => { e.preventDefault(); if (note.trim()) { edit((w) => { w.notes.push(note.trim()) }); setNote('') } }}><input className="ds-input sm grow" placeholder="Add a note for the team or tenant" value={note} onChange={(e) => setNote(e.target.value)} /><button className="ds-btn sm">Post</button></form>
  </Modal>
}

// =====================================================================
// HR & payroll
// =====================================================================
const hrColor: Record<string, D.StageColor> = { Requisition: 'blue', Applied: 'violet', Screening: 'violet', Interview: 'amber', Offer: 'orange', Onboarding: 'teal', Active: 'green', Payroll: 'pink' }
export function hrStages(ds: ReturnType<typeof useStore>['ds']): Stage[] {
  const c = (st: string) => ds.candidates.filter((x) => x.stage === st).length
  return [
    { key: 'Requisition', label: 'Requisition', count: 2, color: 'blue', icon: ClipboardList, hint: 'Approved open roles', avg: '2 d' },
    { key: 'Applied', label: 'Applied', count: c('Applied') + c('Screening'), color: 'violet', icon: Inbox, hint: 'CVs & screening calls', avg: '3 d' },
    { key: 'Interview', label: 'Interview', count: c('Interview'), color: 'amber', icon: Users, hint: 'Panel + practical test', avg: '5 d' },
    { key: 'Offer', label: 'Offer', count: c('Offer'), color: 'orange', icon: FileText, hint: 'Offer letter & e-sign', avg: '2 d' },
    { key: 'Onboarding', label: 'Onboarding', count: ds.employees.filter((e) => e.status === 'Onboarding').length, color: 'teal', icon: UserPlus, hint: 'Docs, bank, login, induction', avg: '4 d' },
    { key: 'Active', label: 'Active staff', count: ds.employees.filter((e) => e.status !== 'Onboarding').length + 56, color: 'green', icon: UserCheck, hint: 'Attendance, leave, shifts', final: true },
    { key: 'Payroll', label: 'Payroll', count: 64, color: 'pink', icon: Wallet, hint: 'Runs on 22 Dec', final: true },
  ]
}
const payLine = (e: D.Employee) => { const allow = Math.round(e.salary * 0.16); const ded = Math.round(e.salary * 0.13) + (e.status === 'On leave' ? 0 : 0); return { allow, ded, net: e.salary + allow - ded } }

export function Hr() {
  const ui = useUI()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('Employees')
  const [stage, setStage] = useState<string | null>(null)
  const [dept, setDept] = useState('All')
  const [profile, setProfile] = useState<string | null>(null)
  const [step, setStep] = useState(2)
  const [roster, setRoster] = useState<Record<string, string>>({})
  const people = ds.employees.filter((e) => (dept === 'All' || e.dept === dept) && (stage !== 'Onboarding' || e.status === 'Onboarding'))
  const present = ds.employees.filter((e) => e.today.startsWith('In') || e.today.startsWith('On site')).length
  const late = ds.employees.filter((e) => e.tone === 'amber' && e.today.startsWith('In')).length
  const decide = (id: string, ok: boolean) => { const r = ds.leave.find((l) => l.id === id); update((d) => { d.leave = d.leave.filter((x) => x.id !== id); const e = d.employees.find((x) => x.name === r?.name); if (e && ok) { e.leave = Math.max(0, e.leave - (r?.days ?? 0)); e.status = 'On leave'; e.today = 'On leave'; e.tone = 'amber' } }); ui.toast(`${r?.name} · ${r?.type.toLowerCase()} ${ok ? 'approved' : 'declined'}`) }
  const pick = (key: string | null) => { setStage(key); if (key && ['Applied', 'Interview', 'Offer', 'Requisition'].includes(key)) setTab('Recruitment'); else if (key === 'Payroll') setTab('Payroll'); else if (key) setTab('Employees') }
  const moveCand = (id: string, st: string) => update((d) => { const c = d.candidates.find((x) => x.id === id); if (c) c.stage = st })
  function hire(c: D.Candidate) {
    update((d) => {
      d.candidates = d.candidates.filter((x) => x.id !== c.id)
      d.employees.push({ id: 'e' + Date.now(), name: c.name, initials: c.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2), role: c.role, dept: c.role.includes('Technician') ? 'Maintenance' : c.role.includes('Security') ? 'Security' : c.role.includes('Accounts') ? 'Finance' : 'Leasing & sales', where: 'Head office', today: 'Starts Monday', tone: 'blue', leave: 18, salary: 35000, phone: '—', joined: 'Dec 2026', shift: 'Day', status: 'Onboarding', onboarding: D.onboardingTemplate.map((text, i) => ({ text, done: i === 0 })) })
    })
    ui.toast(`${c.name} hired · onboarding checklist created`)
  }
  const map = <Panel title="Hire-to-pay process" aside={<><Pill tone="violet" >Recruit</Pill><Pill tone="green">Employ</Pill><Pill tone="pink">Pay</Pill></>}>
    <ProcessMap stages={hrStages(ds)} active={stage} onSelect={pick} unit="people" loops={[{ from: 'Interview', to: 'Applied', label: 'not a fit · kept in talent pool', color: 'red' }, { from: 'Active', to: 'Payroll', label: 'attendance & leave feed payroll', color: 'pink' }]} />
  </Panel>
  const leaveCard = <Panel title="Leave requests" aside={<button className="ds-btn sm" onClick={() => ui.open({ type: 'form', title: 'Request leave', fields: ['Employee', 'Type (Annual / Sick / Casual)', 'Dates', 'Days'], submit: 'Submit request', done: 'Leave request submitted', onSubmit: (v) => update((d) => { const n = v.Employee ?? ''; d.leave.push({ id: 'LV-' + Date.now(), name: n, initials: n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), type: v['Type (Annual / Sick / Casual)'] || 'Annual leave', dates: v.Dates ?? '', days: Number(v.Days) || 1 }) }) })}><Plus size={14} />Request</button>}>
    {ds.leave.length ? <ul className="ds-list">{ds.leave.map((l) => <li key={l.id} className="ds-list-row"><div className="grow"><span className="ds-inline"><Avatar initials={l.initials} /><b>{l.name}</b></span><small>{l.type} · {l.dates} · {l.days} day{l.days > 1 ? 's' : ''}</small></div><button className="ds-btn sm" onClick={() => decide(l.id, false)}>Decline</button><button className="ds-btn sm dark" onClick={() => decide(l.id, true)}>Approve</button></li>)}</ul> : <p className="ds-muted">No requests waiting.</p>}
  </Panel>

  return <div className="ds-page">
    <Header eyebrow="People" title="HR & payroll" description="Recruitment, onboarding, attendance, leave, shifts and monthly payroll — one connected process"
      tabs={['Employees', 'Process map', 'Recruitment', 'Attendance', 'Leave', 'Shifts', 'Payroll']} tab={tab} onTab={(t) => { setTab(t); setStage(null) }}
      actions={<button className="ds-btn" onClick={() => ui.ai("Who is on leave or late today?")}><Sparkles size={16} />Ask AI</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New employee', fields: ['Full name', 'Role', 'Department', 'Monthly salary (৳)'], submit: 'Add & start onboarding', done: 'Employee added · onboarding started', onSubmit: (v) => update((d) => { const n = v['Full name'] ?? ''; d.employees.push({ id: 'e' + Date.now(), name: n, initials: n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), role: v.Role ?? '', dept: v.Department || 'Head office', where: 'Head office', today: 'Starts Monday', tone: 'blue', leave: 18, salary: Number(v['Monthly salary (৳)']?.replace(/\D/g, '')) || 30000, phone: '—', joined: 'Dec 2026', shift: 'Day', status: 'Onboarding', onboarding: D.onboardingTemplate.map((text) => ({ text, done: false })) }) }) })}><Plus size={16} />New employee</button>} />
    <div className="ds-kpis" style={{ ['--cols' as string]: 4 }}>
      <Kpi label="Employees" value={String(ds.employees.length + 56)} note={`5 departments · ${ds.employees.filter((e) => e.status === 'Onboarding').length} onboarding`} />
      <Kpi label="Present today" value={String(present + 49)} note={`${Math.round(((present + 49) / (ds.employees.length + 56)) * 100)}% · ${late} late`} tone="green" />
      <Kpi label="On leave" value={String(ds.employees.filter((e) => e.status === 'On leave').length + 3)} note={`${ds.leave.length} requests waiting`} tone="amber" />
      <Kpi label="December payroll" value="৳9.4L" note={step >= 4 ? 'Approved · pays 22 Dec' : 'Runs on 22 Dec'} />
    </div>
    {(tab === 'Employees' || tab === 'Process map') && map}
    {tab === 'Employees' && <><div className="ds-chips left">{['All', ...D.departments].map((d) => <button key={d} className={`ds-filter ${dept === d ? 'on' : ''}`} onClick={() => setDept(d)}>{d}</button>)}</div>
      <div className="ds-grid ds-grid-hr"><Panel title={stage === 'Onboarding' ? 'Onboarding' : 'Team'} flush><div className="ds-table-wrap"><table className="ds-table"><thead><tr><th>Employee</th><th>Role</th><th>Department</th><th>Today</th><th className="r">Leave left</th></tr></thead>
        <tbody>{people.map((t) => <tr key={t.id} className="clickable" onClick={() => setProfile(t.id)}><td><span className="ds-inline"><Avatar initials={t.initials} /><b>{t.name}</b>{t.status === 'Onboarding' && <Pill tone="teal">Onboarding</Pill>}</span></td><td>{t.role}</td><td>{t.dept}</td><td><Pill tone={t.tone}>{t.today}</Pill></td><td className="r">{t.leave} days</td></tr>)}</tbody></table></div></Panel>
        {leaveCard}</div></>}
    {tab === 'Process map' && <div className="ds-grid ds-grid-2"><Panel title="What each stage does"><ul className="ds-list">{hrStages(ds).map((s) => <li key={s.key} className="ds-list-row"><span className="ds-stage" style={{ ['--c' as string]: D.processColors[s.color] }}>{s.label}</span><span className="grow ds-muted">{s.hint}</span><b>{s.count}</b></li>)}</ul></Panel>
      <Panel title="Automations in this process"><ul className="ds-list">{[['Offer accepted', 'Creates the employee and an onboarding checklist'], ['Onboarding complete', 'Activates workspace login with the right role'], ['Leave approved', 'Updates balance, roster and payroll deductions'], ['Late check-in × 3', 'Notifies the manager'], ['22nd of the month', 'Computes payroll and sends for approval']].map(([a, b]) => <li key={a} className="ds-list-row"><Zap size={16} className="text-amber" /><div className="grow"><b>{a}</b><small>{b}</small></div></li>)}</ul></Panel></div>}
    {tab === 'Recruitment' && <div className="ds-kanban five">{D.hireStages.map((st) => <div key={st} className="ds-col" style={{ ['--c' as string]: D.processColors[hrColor[st] ?? 'green'] }}>
      <div className="ds-col-h colored"><i className="dot" style={{ background: D.processColors[hrColor[st] ?? 'green'] }} />{st}<span>{ds.candidates.filter((c) => c.stage === st).length}</span></div>
      {ds.candidates.filter((c) => c.stage === st).map((c) => { const i = D.hireStages.indexOf(st); return <article key={c.id} className="ds-card ds-lead"><b>{c.name}</b><small>{c.role}</small>
        <div className="ds-lead-tags"><Pill>{c.source}</Pill><Pill tone={c.score >= 80 ? 'green' : c.score >= 70 ? 'amber' : 'neutral'}>Score {c.score}</Pill></div>
        <div className="ds-row-btns">{st === 'Offer' ? <button className="ds-btn sm dark" onClick={() => hire(c)}>Hire</button> : <button className="ds-btn sm" onClick={() => { moveCand(c.id, D.hireStages[i + 1]!); ui.toast(`${c.name} → ${D.hireStages[i + 1]}`) }}>Move to {D.hireStages[i + 1]}</button>}
          <button className="ds-btn sm ghost-red" onClick={() => { update((d) => { d.candidates = d.candidates.filter((x) => x.id !== c.id) }); ui.toast(`${c.name} kept in talent pool`) }}>Reject</button></div></article> })}
      {st === 'Applied' && <button className="ds-btn sm soft" onClick={() => ui.open({ type: 'form', title: 'Add candidate', fields: ['Name', 'Role', 'Source'], submit: 'Add', done: 'Candidate added', onSubmit: (v) => update((d) => { d.candidates.push({ id: 'c' + Date.now(), name: v.Name ?? '', role: v.Role ?? '', stage: 'Applied', source: v.Source || 'Walk-in', score: 60 + Math.floor(Math.random() * 30) }) }) })}><Plus size={14} />Add candidate</button>}
      {st === 'Hired' && <small className="ds-muted">Hired people move to Employees → Onboarding.</small>}
    </div>)}</div>}
    {tab === 'Attendance' && <Panel title="Attendance · Saturday 12 December" flush><table className="ds-table"><thead><tr><th>Employee</th><th>Shift</th><th>Status</th><th /></tr></thead>
      <tbody>{ds.employees.map((t) => <tr key={t.id}><td><span className="ds-inline"><Avatar initials={t.initials} /><b>{t.name}</b></span></td><td>{t.shift === 'Night' ? '22:00 – 06:00' : '09:00 – 18:00'}</td><td><Pill tone={t.tone}>{t.today}{t.tone === 'amber' && t.today.startsWith('In') ? ' · late' : ''}</Pill></td>
        <td className="r">{t.today.startsWith('In') ? <button className="ds-btn sm" onClick={() => { update((d) => { const e = d.employees.find((x) => x.id === t.id); if (e) { e.today = `Out · 18:0${Math.floor(Math.random() * 9)}`; e.tone = 'neutral' } }); ui.toast(`${t.name} checked out`) }}>Check out</button>
          : t.status !== 'On leave' && !t.today.startsWith('On site') && <button className="ds-btn sm dark" onClick={() => { update((d) => { const e = d.employees.find((x) => x.id === t.id); if (e) { e.today = 'In · 15:30'; e.tone = 'amber' } }); ui.toast(`${t.name} checked in (late)`) }}>Check in</button>}</td></tr>)}</tbody></table></Panel>}
    {tab === 'Leave' && <div className="ds-grid ds-grid-2">{leaveCard}<Panel title="Leave balances" flush><table className="ds-table"><thead><tr><th>Employee</th><th className="r">Days left</th><th style={{ width: '40%' }}>Used of 18</th></tr></thead><tbody>{ds.employees.map((e) => <tr key={e.id}><td>{e.name}</td><td className="r">{e.leave}</td><td><span className="ds-bar"><i className={e.leave < 5 ? 'fill-amber' : 'fill-dark'} style={{ width: `${((18 - e.leave) / 18) * 100}%` }} /></span></td></tr>)}</tbody></table></Panel></div>}
    {tab === 'Shifts' && <Panel title="Weekly roster · 12–18 Dec" aside={<small className="ds-muted">Click a cell to cycle Day → Night → Off</small>} flush><div className="ds-table-wrap"><table className="ds-table ds-roster"><thead><tr><th>Employee</th>{D.shiftWeek.map((d) => <th key={d} className="c">{d}</th>)}</tr></thead>
      <tbody>{ds.employees.map((e) => <tr key={e.id}><td><b>{e.name}</b><small className="block ds-muted">{e.role}</small></td>{D.shiftWeek.map((d, i) => { const k = `${e.id}-${d}`; const def = e.status === 'On leave' ? 'Leave' : i === 6 ? 'Off' : e.shift; const v = roster[k] ?? def; return <td key={d} className="c"><button className={`ds-shift s-${v.toLowerCase()}`} onClick={() => setRoster((r) => ({ ...r, [k]: v === 'Day' ? 'Night' : v === 'Night' ? 'Off' : 'Day' }))}>{v}</button></td> })}</tr>)}</tbody></table></div></Panel>}
    {tab === 'Payroll' && <div className="ds-grid ds-grid-hr">
      <Panel title="Payroll lines · December" aside={<button className="ds-btn sm" onClick={() => { downloadCsv('payslips-december-2026', [['Employee', 'Gross', 'Allowances', 'Deductions', 'Net'], ...ds.employees.map((e) => { const p = payLine(e); return [e.name, String(e.salary), String(p.allow), String(p.ded), String(p.net)] })]); ui.toast('Payslips downloaded') }}><Download size={14} />Payslips</button>} flush>
        <table className="ds-table"><thead><tr><th>Employee</th><th className="r">Gross</th><th className="r">Allowances</th><th className="r">Deductions</th><th className="r">Net</th></tr></thead><tbody>{ds.employees.map((e) => { const p = payLine(e); return <tr key={e.id}><td>{e.name}</td><td className="r">{taka(e.salary)}</td><td className="r">{taka(p.allow)}</td><td className="r text-red">– {taka(p.ded).replace('– ', '')}</td><td className="r strong">{taka(p.net)}</td></tr> })}</tbody></table></Panel>
      <section className="ds-card ds-panel"><h2>Payroll run · December 2026</h2><Chevrons steps={D.payrollSteps} active={step} />
        <dl className="ds-pnl"><div><dt>Employees in run</dt><dd>{ds.employees.length + 56}</dd></div><div><dt>Gross salary</dt><dd>৳ 9,12,000</dd></div><div><dt>Allowances</dt><dd>৳ 1,46,000</dd></div><div><dt>Deductions</dt><dd className="text-red">– ৳ 1,18,000</dd></div><div className="total"><dt>Net pay</dt><dd>৳ 9,40,000</dd></div></dl>
        <button className="ds-btn dark" disabled={step > 4} onClick={() => { setStep((s) => s + 1); ui.toast(['', '', 'Sent to finance director', 'Payroll approved', '৳ 9,40,000 paid · posted to accounting'][step] ?? 'Done') }}>{step === 2 ? 'Send for approval' : step === 3 ? 'Approve' : step === 4 ? 'Pay & post' : 'Paid & posted'}</button>
        <p className="ds-muted small">On approval the totals post to accounting. Statutory rules are set per country before go-live.</p></section>
    </div>}
    {profile && <EmployeeModal id={profile} close={() => setProfile(null)} />}
  </div>
}

function EmployeeModal({ id, close }: { id: string; close: () => void }) {
  const { ds, update } = useStore()
  const ui = useUI()
  const e = ds.employees.find((x) => x.id === id)
  if (!e) return null
  const edit = (change: (x: D.Employee) => void) => update((d) => { const x = d.employees.find((y) => y.id === id); if (x) change(x) })
  const p = payLine(e)
  const ob = e.onboarding ?? []
  const wo = ds.workOrders.filter((w) => w.who === e.name && w.status !== 'Done')
  return <Modal wide title={e.name} icon={<Briefcase size={20} />} tone={e.status === 'Onboarding' ? 'blue' : 'neutral'} context={`People · ${e.dept}`} onClose={close}
    footer={e.status === 'Onboarding' ? <button className="ds-btn dark" disabled={ob.some((o) => !o.done)} onClick={() => { edit((x) => { x.status = 'Active'; x.today = 'In · 9:00'; x.tone = 'green' }); ui.toast(`${e.name} is now active · login enabled`); close() }}>Complete onboarding</button> : <button className="ds-btn" onClick={close}>Close</button>}>
    <div className="ds-profile"><Avatar initials={e.initials} size="lg" /><div className="grow"><h2 className="big">{e.name}</h2><p className="ds-muted">{e.role} · {e.where} · joined {e.joined}</p><div className="ds-inline wrap"><Pill tone={e.status === 'Onboarding' ? 'blue' : e.status === 'On leave' ? 'amber' : 'green'}>{e.status}</Pill><Pill tone={e.tone}>{e.today}</Pill><Pill>{e.shift} shift</Pill></div></div></div>
    <div className="ds-form grid3">
      <label className="ds-label">Role<input className="ds-input" value={e.role} onChange={(ev) => edit((x) => { x.role = ev.target.value })} /></label>
      <label className="ds-label">Department<select className="ds-input" value={e.dept} onChange={(ev) => edit((x) => { x.dept = ev.target.value })}>{D.departments.map((d) => <option key={d}>{d}</option>)}</select></label>
      <label className="ds-label">Monthly salary (৳)<input className="ds-input" inputMode="numeric" value={e.salary} onChange={(ev) => edit((x) => { x.salary = Number(ev.target.value.replace(/\D/g, '')) || 0 })} /></label>
    </div>
    <Summary rows={[['Phone', e.phone], ['Leave left', `${e.leave} days`], ['December net pay', taka(p.net)], ['Open work orders', wo.length ? wo.map((w) => w.id).join(', ') : '—']]} />
    {e.status === 'Onboarding' && <><h3 className="ds-sub">Onboarding checklist · {ob.filter((o) => o.done).length}/{ob.length}</h3><span className="ds-bar"><i className="fill-green" style={{ width: `${(ob.filter((o) => o.done).length / Math.max(1, ob.length)) * 100}%` }} /></span>
      <ul className="ds-checklist">{ob.map((o, i) => <li key={i}><label className="ds-check"><input type="checkbox" checked={o.done} onChange={() => edit((x) => { if (x.onboarding) x.onboarding[i]!.done = !x.onboarding[i]!.done })} /><span className={o.done ? 'struck' : ''}>{o.text}</span></label></li>)}</ul></>}
  </Modal>
}

// =====================================================================
// Process maps (all processes)
// =====================================================================
export function ProcessMaps() {
  const { ds } = useStore()
  const navigate = useNavigate()
  const leadStage = (s: string) => ds.leads.filter((l) => l.stage === s).length + ({ 'New leads': 9, Contacted: 6, 'Viewing booked': 4, Booking: 2, Leased: 8 } as Record<string, number>)[s]!
  const unpaid = ds.invoices.filter((i) => !i.credit && i.paid < i.total)
  const exp = (s: string) => ds.expenses.filter((e) => e.status === s).length
  const processes: { title: string; owner: string; text: string; to: string; icon: typeof Hammer; stages: Stage[] }[] = [
    { title: 'Lead → lease', owner: 'Leasing', text: 'From first enquiry to a signed lease and first invoice.', to: '/crm', icon: Users, stages: [
      { key: 'a', label: 'New leads', count: leadStage('New leads'), color: 'blue' }, { key: 'b', label: 'Contacted', count: leadStage('Contacted'), color: 'violet' }, { key: 'c', label: 'Viewing', count: leadStage('Viewing booked'), color: 'amber' },
      { key: 'd', label: 'Booking · KYC', count: leadStage('Booking'), color: 'orange' }, { key: 'e', label: 'Escrow & e-sign', count: 1, color: 'teal' }, { key: 'f', label: 'Leased', count: leadStage('Leased'), color: 'green', final: true }] },
    { title: 'Rent → cash', owner: 'Finance', text: 'Invoices from lease schedules, reminders, payments and bank matching.', to: '/invoices', icon: Receipt, stages: [
      { key: 'a', label: 'Billed', count: 612, color: 'blue' }, { key: 'b', label: 'Unpaid', count: unpaid.length + 15, color: 'red' }, { key: 'c', label: 'Reminded', count: ds.reminded.length + 6, color: 'amber' },
      { key: 'd', label: 'Partial', count: ds.invoices.filter((i) => i.status === 'Partial').length, color: 'orange' }, { key: 'e', label: 'Paid', count: 589 - unpaid.length, color: 'teal' }, { key: 'f', label: 'Reconciled', count: 38, color: 'green', final: true }] },
    { title: 'Maintenance', owner: 'Operations', text: 'Requests routed by category, fixed, checked and costed.', to: '/maintenance', icon: Hammer, stages: maintenanceStages(ds.workOrders) },
    { title: 'Procure → pay', owner: 'Operations', text: 'Purchase request to vendor bill with approval limits.', to: '/procurement', icon: Package, stages: [
      { key: 'a', label: 'Request', count: 1, color: 'blue' }, { key: 'b', label: 'Quotes', count: 1, color: 'violet' }, { key: 'c', label: 'Approval', count: 1, color: 'amber' }, { key: 'd', label: 'Ordered', count: 1, color: 'orange' }, { key: 'e', label: 'Received', count: 1, color: 'teal' }, { key: 'f', label: 'Billed', count: 1, color: 'green', final: true }] },
    { title: 'Expense approval', owner: 'Finance', text: 'Submit → branch manager → finance director → post → pay.', to: '/deposits', icon: ShieldCheck, stages: [
      { key: 'a', label: 'To approve', count: exp('To approve'), color: 'amber' }, { key: 'b', label: 'Approved', count: exp('Approved'), color: 'violet' }, { key: 'c', label: 'Posted', count: exp('Posted'), color: 'teal' }, { key: 'd', label: 'Paid', count: exp('Paid'), color: 'green', final: true }] },
    { title: 'Hire → pay', owner: 'People', text: 'Recruitment, onboarding, attendance and payroll.', to: '/hr', icon: Briefcase, stages: hrStages(ds) },
    { title: 'Move-out → refund', owner: 'Leasing', text: 'Notice, inspection, deductions, tenant consent and refund.', to: '/deposits', icon: CalendarClock, stages: [
      { key: 'a', label: 'Notice', count: 2, color: 'blue' }, { key: 'b', label: 'Inspection', count: 1, color: 'violet' }, { key: 'c', label: 'Settlement', count: 1, color: 'amber' }, { key: 'd', label: 'Consent', count: 0, color: 'orange' }, { key: 'e', label: 'Refunded', count: 1, color: 'green', final: true }] },
  ]
  return <div className="ds-page">
    <Header eyebrow="Admin" title="Process maps" description="Every business process end to end, with live counts — colours show intake, work in progress, waiting and done" />
    <div className="pm-legend">{([['blue', 'Intake'], ['violet', 'Planning / review'], ['amber', 'In progress'], ['orange', 'Waiting on someone'], ['red', 'At risk'], ['teal', 'Checking'], ['green', 'Done'], ['pink', 'Payout']] as const).map(([c, l]) => <span key={c}><i style={{ background: D.processColors[c] }} />{l}</span>)}</div>
    {processes.map((p) => { const Icon = p.icon; return <Panel key={p.title} title={<span className="ds-inline"><span className="pm-title-icon"><Icon size={18} /></span>{p.title}</span>} aside={<><Pill>{p.owner}</Pill><button className="ds-btn sm" onClick={() => navigate(p.to)}>Open module</button></>}>
      <p className="ds-muted">{p.text}</p><ProcessMap stages={p.stages} compact /></Panel> })}
    <Panel title="How to read the map"><ul className="ds-list">{[[Gauge, 'The coloured bar on top shows where all items are right now.'], [Clock, 'Bottleneck flags mark the open stage holding the most items.'], [ClipboardList, 'In Maintenance and HR, click a stage to filter the work below.']].map(([I, t], i) => { const Ico = I as typeof Gauge; return <li key={i} className="ds-list-row"><Ico size={16} />{t as string}</li> })}</ul></Panel>
  </div>
}

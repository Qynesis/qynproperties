import { useMemo, useState, type DragEvent } from 'react'
import { Building2, CalendarDays, ChevronDown, ChevronRight, Download, FileText, Filter, Home, MapPin, MessageSquare, Plus, Store, Warehouse } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import * as D from '../data'
import { Avatar, Choice, Header, KpiRow, Panel, Pill, Segmented, taka, useUI } from '../kit'
import { useStore } from '../store'
import { downloadCsv } from '../../../shared/lib/download'
import { downloadText } from '../flows'

const kindIcon = { tower: Building2, market: Store, office: Building2, home: Home, warehouse: Warehouse }

// =====================================================================
// Properties & units
// =====================================================================
export function Properties() {
  const ui = useUI()
  const { ds } = useStore()
  const navigate = useNavigate()
  const [view, setView] = useState('Tree')
  const [open, setOpen] = useState<string[]>(['Lakeview Residence', 'Tower B'])
  const [property, setProperty] = useState('Lakeview Residence')
  const [floor, setFloor] = useState('Floor 7')
  const [unitId, setUnitId] = useState('7C')
  const [extra, setExtra] = useState<{ name: string; meta: string }[]>([])
  const units = (D.floorUnits[floor] ?? []).filter((u) => !ds.archived.includes(u.id))
  const unit = units.find((u) => u.id === unitId) ?? units[0]
  const toggle = (key: string) => setOpen((o) => o.includes(key) ? o.filter((x) => x !== key) : [...o, key])
  const allUnits = Object.entries(D.floorUnits).flatMap(([f, list]) => list.filter((u) => !ds.archived.includes(u.id)).map((u) => ({ ...u, floor: f })))
  const isLakeview = property === 'Lakeview Residence'
  const p = D.portfolio.find((x) => x.name === property)

  const detail = isLakeview && unit ? <section className="ds-card ds-panel">
    <header className="ds-panel-head"><h2>Lakeview Residence · Tower B · {floor}</h2><div className="ds-panel-aside"><Pill tone="blue">Unit {unit.id} selected</Pill><button className="ds-btn" onClick={() => ui.open({ type: 'archive', unit: unit.id })}>Archive</button></div></header>
    <div className="ds-unit-tiles">{units.map((u) => <button key={u.id} className={`ds-unit-tile tile-${u.tone} ${u.id === unit.id ? 'sel' : ''}`} onClick={() => setUnitId(u.id)}><b>{u.id}</b><span>{u.status}</span><small>{u.sub}</small></button>)}</div>
    <dl className="ds-fields" key={unit.id}>
      {([['Unit number', unit.id], ['Unit type', D.unitDetail.type], ['Size', D.unitDetail.size], ['Bedrooms / baths', D.unitDetail.beds], ['Parking', D.unitDetail.parking], ['Status', <Pill tone={unit.tone === 'neutral' ? 'neutral' : unit.tone}>{unit.status}</Pill>],
        ['Rental price', D.unitDetail.rent], ['Sale price', D.unitDetail.sale], ['Security deposit', D.unitDetail.deposit], ['Service charge', D.unitDetail.service]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <div className="full"><dt>Facilities</dt><dd>{D.unitDetail.facilities}</dd></div>
      <div className="full"><dt>Published on website</dt><dd>{unit.status === 'Available' ? <><Pill tone="blue">Rent & sale</Pill> · {D.unitDetail.views}</> : <span className="ds-muted">Not listed · {unit.status.toLowerCase()}</span>}</dd></div>
    </dl>
    {unit.status === 'Available' && <div className="ds-row-btns"><button className="ds-btn dark" onClick={() => ui.open({ type: 'bookViewing', unit: unit.id })}>Book viewing</button><button className="ds-btn" onClick={() => navigate('/copilot?q=' + encodeURIComponent(`What should I charge for the vacant flat ${unit.id}?`))}>Ask AI for a price</button></div>}
  </section> : <section className="ds-card ds-panel"><header className="ds-panel-head"><h2>{property}</h2>{p && <Pill tone={p.tone}>{p.type}</Pill>}</header>
    <p className="ds-muted">{p?.meta ?? 'New property · add buildings and floors in the twin builder.'}</p>
    <div className="ds-mini-stats">{[['Units', p?.kind === 'market' ? '168' : p?.kind === 'office' ? '46' : p?.kind === 'home' ? '24' : '6'], ['Occupied', p?.kind === 'market' ? '149' : '92%'], ['Vacant', p?.kind === 'market' ? '11' : '3'], ['Not paid', p?.kind === 'market' ? '8' : '1']].map(([k, v]) => <div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
    <div className="ds-row-btns">{p?.kind === 'market' && <Link className="ds-btn dark" to="/floor-plans">Open floor plans</Link>}<Link className="ds-btn" to="/building-twin">Open twin</Link><Link className="ds-btn" to="/twin-builder">Edit layout</Link></div></section>

  return <div className="ds-page">
    <Header eyebrow="Property operations" title="Properties & units" description="Property → building → floor → unit, with owners, facilities and documents in one place"
      tabs={['Tree', 'Kanban', 'List', 'Map']} tab={view} onTab={setView}
      actions={<><button className="ds-btn" onClick={() => ui.toast('Imported 24 units from Green-Court-units.xlsx')}><Download size={16} />Import</button>
        <button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New property', fields: ['Property name', 'Area · address', 'Number of units'], submit: 'Create property', done: 'Property created', onSubmit: (v) => setExtra((e) => [...e, { name: v['Property name'] ?? 'New property', meta: `${v['Area · address'] ?? ''} · ${v['Number of units'] ?? 0} units` }]) })}><Plus size={16} />New property</button></>} />
    <KpiRow items={D.propertyKpis} />
    {view === 'Tree' && <div className="ds-grid ds-grid-props">
      <Panel title="Portfolio">
        <ul className="ds-tree">{D.portfolio.map((prop) => {
          const Icon = kindIcon[prop.kind as keyof typeof kindIcon]
          const expanded = open.includes(prop.name)
          return <li key={prop.name}>
            <button className={`ds-tree-prop ${property === prop.name ? 'sel' : ''}`} onClick={() => { setProperty(prop.name); if (prop.name === 'Lakeview Residence') toggle(prop.name) }}>
              <span className="grow"><b className="ds-inline"><Icon size={16} className={`text-${prop.tone === 'neutral' ? 'ink' : prop.tone}`} />{prop.name}</b><small>{prop.meta}</small></span><Pill tone={prop.tone}>{prop.type}</Pill></button>
            {prop.name === 'Lakeview Residence' && expanded && <ul>
              {['Tower A', 'Tower B'].map((t) => <li key={t}><button className="ds-tree-node" onClick={() => toggle(t)}>{open.includes(t) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}<span className="grow">{t}</span><small>48 units</small></button>
                {t === 'Tower B' && open.includes(t) && <ul>{Object.keys(D.floorUnits).map((f) => <li key={f}><button className={`ds-tree-node leaf ${floor === f && isLakeview ? 'sel' : ''}`} onClick={() => { setProperty('Lakeview Residence'); setFloor(f); setUnitId(D.floorUnits[f]![2]!.id) }}><span className="grow">{f}</span><small className={floor === f && isLakeview ? 'text-blue' : ''}>{floor === f && isLakeview ? '4 units' : '4'}</small></button></li>)}</ul>}
              </li>)}</ul>}
          </li>
        })}
          {extra.map((e) => <li key={e.name}><button className={`ds-tree-prop ${property === e.name ? 'sel' : ''}`} onClick={() => setProperty(e.name)}><span className="grow"><b>{e.name}</b><small>{e.meta}</small></span><Pill>New</Pill></button></li>)}</ul>
      </Panel>
      {detail}
    </div>}
    {view === 'Kanban' && <div className="ds-kanban four">{['Available', 'Reserved', 'Occupied', 'Maintenance'].map((st) => <div className="ds-col" key={st}><div className="ds-col-h">{st}<span>{allUnits.filter((u) => u.status === st).length}</span></div>
      {allUnits.filter((u) => u.status === st).map((u) => <button key={u.id} className="ds-card ds-mini-card" onClick={() => { setFloor(u.floor); setUnitId(u.id); setProperty('Lakeview Residence'); setView('Tree') }}><b>Lakeview B · {u.id}</b><small>{u.sub}</small></button>)}</div>)}</div>}
    {view === 'List' && <Panel flush><table className="ds-table"><thead><tr><th>Unit</th><th>Floor</th><th>Type</th><th>Status</th><th>Occupant / note</th><th className="r">Rent</th></tr></thead>
      <tbody>{allUnits.map((u) => <tr key={u.id} className="clickable" onClick={() => { setFloor(u.floor); setUnitId(u.id); setProperty('Lakeview Residence'); setView('Tree') }}><td><b>{u.id}</b></td><td>{u.floor}</td><td>3-bed apartment</td><td><Pill tone={u.tone}>{u.status}</Pill></td><td>{u.sub}</td><td className="r">৳ 85,000</td></tr>)}</tbody></table></Panel>}
    {view === 'Map' && <section className="ds-card ds-map">{D.portfolio.map((prop, i) => <button key={prop.name} className="ds-pin" style={{ left: `${[34, 22, 58, 46, 76][i]}%`, top: `${[30, 52, 26, 62, 18][i]}%` }} onClick={() => { setProperty(prop.name); setView('Tree') }}><MapPin size={22} /><span>{prop.name}<small>{prop.meta}</small></span></button>)}<span className="ds-map-label">Dhaka · 5 properties</span></section>}
    {view === 'Tree' && isLakeview && <>
      <Panel title="Owners" aside={<Link className="ds-link" to="/owners">Statements</Link>}>
        <div className="ds-share-bar">{D.unitOwners.map((o, i) => <i key={o.name} className={`seg-${i}`} style={{ width: `${o.share}%` }} title={`${o.name} ${o.share}%`} />)}</div>
        <ul className="ds-list">{D.unitOwners.map((o) => <li key={o.name} className="ds-list-row"><Avatar initials={o.initials} /><span className="grow">{o.name}</span><b>{o.share}%</b></li>)}</ul>
      </Panel>
      <Panel title="Documents" aside={<Link className="ds-link" to="/messages">All</Link>}>
        <ul className="ds-list">{D.propertyDocs.map((d) => <li key={d.name} className="ds-list-row"><FileText size={16} className={d.tone === 'amber' ? 'text-amber' : d.tone === 'green' ? 'text-red' : ''} /><button className="ds-link plain grow" onClick={() => { downloadText(d.name.replace('.pdf', '.txt'), `${d.name}\nLakeview Residence · demo document`); ui.toast(`Downloading ${d.name}`) }}>{d.name}</button>{d.tone === 'neutral' ? <small className="ds-muted">{d.status}</small> : <Pill tone={d.tone}>{d.status}</Pill>}</li>)}</ul>
      </Panel>
    </>}
  </div>
}

// =====================================================================
// CRM pipeline
// =====================================================================
const sourceTone: Record<string, D.Tone> = { Website: 'blue', Agent: 'amber' }

export function Crm() {
  const ui = useUI()
  const navigate = useNavigate()
  const { ds, update } = useStore()
  const [view, setView] = useState('Kanban')
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [source, setSource] = useState('All sources')
  const leads = ds.leads.filter((l) => source === 'All sources' || l.source === source)
  const initialCount = (stage: string) => D.leads.filter((l) => l.stage === stage).length
  const total = (stage: string) => (D.stageTotals[stage] ?? 0) - initialCount(stage) + ds.leads.filter((l) => l.stage === stage).length
  function move(id: string, stage: string) {
    const lead = ds.leads.find((l) => l.id === id)
    if (!lead || lead.stage === stage) return
    update((d) => { const l = d.leads.find((x) => x.id === id); if (l) l.stage = stage })
    ui.toast(`${lead.name} moved to ${stage}`)
    if (stage === 'Viewing booked') ui.open({ type: 'bookViewing', unit: lead.need, who: lead.name })
  }
  const nextStage = (stage: string) => D.stages[D.stages.findIndex(([s]) => s === stage) + 1]?.[0]

  return <div className="ds-page">
    <Header eyebrow="Leasing" title="CRM pipeline" description="Leads from the website, walk-ins and agents — drag a card to move it to the next stage"
      tabs={['Kanban', 'List', 'Calendar', 'Pivot']} tab={view} onTab={setView}
      actions={<><button className={`ds-btn ${showFilters ? 'on' : ''}`} onClick={() => setShowFilters((s) => !s)}><Filter size={16} />Saved filters</button><button className="ds-btn" onClick={() => ui.open({ type: 'bookViewing' })}><CalendarDays size={16} />Book viewing</button></>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New lead', fields: ['Name', 'Looking for', 'Budget'], submit: 'Add lead', done: 'Lead added to New leads', onSubmit: (v) => update((d) => { d.leads.unshift({ id: 'L' + Date.now(), name: v.Name ?? 'New lead', need: v['Looking for'] ?? '', source: 'Walk-in', budget: v.Budget ?? '', staff: 'FH', note: 'Just now', stage: 'New leads' }) }) })}><Plus size={16} />New lead</button>} />
    {showFilters && <Choice items={['All sources', 'Website', 'Walk-in', 'Agent', 'Referral', 'Facebook']} value={source} onChange={setSource} />}
    <KpiRow items={D.crmKpis} />
    {view === 'Kanban' && <div className="ds-kanban pipeline">{D.stages.map(([stage, tone]) => <div key={stage} className={`ds-col ${over === stage ? 'over' : ''}`}
      onDragOver={(e: DragEvent) => { e.preventDefault(); setOver(stage) }} onDragLeave={() => setOver(null)}
      onDrop={(e: DragEvent) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, stage) }}>
      <div className="ds-col-h"><i className={`dot dot-${tone}`} />{stage}<span>{total(stage)}</span></div>
      {leads.filter((l) => l.stage === stage).map((l) => <article key={l.id} className={`ds-card ds-lead ${dragging === l.id ? 'dragging' : ''}`} draggable
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', l.id); setDragging(l.id) }} onDragEnd={() => setDragging(null)}>
        <b>{l.name}</b><small>{l.need}</small>
        <div className="ds-lead-tags"><Pill tone={sourceTone[l.source] ?? 'neutral'}>{l.source}</Pill><Pill>{l.budget}</Pill></div>
        <div className="ds-lead-foot"><Avatar initials={l.staff} /><span className="grow">{l.note}</span>
          {nextStage(stage) && <button className="ds-icon-btn tiny" aria-label={`Move ${l.name} to ${nextStage(stage)}`} title={`Move to ${nextStage(stage)}`} onClick={() => move(l.id, nextStage(stage)!)}><ChevronRight size={15} /></button>}
          <button className="ds-icon-btn tiny" aria-label={`Message ${l.name}`} onClick={() => navigate('/messages')}><MessageSquare size={14} /></button></div>
      </article>)}
    </div>)}</div>}
    {view === 'List' && <Panel flush><table className="ds-table"><thead><tr><th>Lead</th><th>Looking for</th><th>Source</th><th>Budget</th><th>Stage</th><th>Next step</th></tr></thead>
      <tbody>{leads.map((l) => <tr key={l.id}><td><b>{l.name}</b></td><td>{l.need}</td><td><Pill tone={sourceTone[l.source] ?? 'neutral'}>{l.source}</Pill></td><td>{l.budget}</td><td><select className="ds-input sm" value={l.stage} onChange={(e) => move(l.id, e.target.value)} aria-label={`Stage for ${l.name}`}>{D.stages.map(([s]) => <option key={s}>{s}</option>)}</select></td><td>{l.note}</td></tr>)}</tbody></table></Panel>}
    {view === 'Calendar' && <Panel title="Viewings this week"><ul className="ds-agenda big">{D.viewings.map((v) => <li key={v.when}><b>{v.when}</b> · {v.who} → {v.unit}<small>{v.staff}</small></li>)}{ds.events.filter((e) => e.cat === 'viewing' && !D.calEvents.includes(e)).map((e, i) => <li key={i}><b>{e.day} Dec</b> · {e.title}<small>Booked from the CRM</small></li>)}</ul></Panel>}
    {view === 'Pivot' && <Panel title="Leads by source and stage" flush><table className="ds-table"><thead><tr><th>Source</th>{D.stages.map(([s]) => <th key={s} className="r">{s}</th>)}<th className="r">Total</th></tr></thead>
      <tbody>{['Website', 'Walk-in', 'Agent', 'Referral', 'Facebook'].map((src) => { const row = D.stages.map(([s]) => ds.leads.filter((l) => l.source === src && l.stage === s).length); return <tr key={src}><td><b>{src}</b></td>{row.map((n, i) => <td key={i} className="r">{n || '—'}</td>)}<td className="r"><b>{row.reduce((a, b) => a + b, 0)}</b></td></tr> })}</tbody></table></Panel>}
    <div className="ds-grid ds-grid-2">
      <Panel title="Upcoming viewings"><ul className="ds-list">{D.viewings.map((v) => <li key={v.when} className="ds-list-row"><div className="grow"><b>{v.when}</b> · {v.who} → {v.unit}<small>{v.staff}</small></div><Avatar initials={v.initials} /></li>)}</ul></Panel>
      <Panel title="Active bookings" flush><table className="ds-table"><thead><tr><th>Booking</th><th>Unit</th><th className="r">Paid</th><th>Expires</th><th>Status</th></tr></thead>
        <tbody>{D.bookings.map((b) => <tr key={b.id}><td>{b.id}</td><td>{b.unit}</td><td className="r">{taka(b.paid)}</td><td>{b.expires}</td><td><Pill tone={b.tone} onClick={b.status === 'Convert' ? () => ui.open({ type: 'secureDeal' }) : b.status === 'Held' ? () => ui.toast(`${b.id} held until ${b.expires} · tenant reminded to sign`) : undefined}>{b.status}</Pill></td></tr>)}</tbody></table></Panel>
    </div>
  </div>
}

// =====================================================================
// Leases
// =====================================================================
const leaseTone = (s: string): D.Tone => s === 'Active' ? 'green' : s === 'Ended' ? 'neutral' : s === 'Ending' || s === 'Expiring' ? 'red' : s === 'Draft' ? 'blue' : 'amber'
export function Leases() {
  const ui = useUI()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('All')
  const list = ds.leases.filter((l) => tab === 'All' || (tab === 'Active' && l.status === 'Active') || (tab === 'Ending' && ['Ending', 'Expiring', 'Renewal offered'].includes(l.status)) || (tab === 'Drafts' && ['Draft', 'Pending approval'].includes(l.status)))
  return <div className="ds-page">
    <Header eyebrow="Leasing" title="Leases" description="Every agreement with its rent schedule, deposit, renewal date and signatures" tabs={['All', 'Active', 'Ending', 'Drafts']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => { downloadCsv('leases', [['Lease', 'Tenant', 'Unit', 'Rent', 'Start', 'End', 'Status'], ...ds.leases.map((l) => [l.id, l.tenant, l.unit, String(l.rent), l.start, l.end, l.status])]); ui.toast('Leases exported') }}><Download size={16} />Export</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'newLease' })}><Plus size={16} />New lease</button>} />
    <KpiRow items={[{ label: 'Active leases', value: '598', note: '612 units invoiced', tone: 'neutral' }, { label: 'Monthly rent roll', value: '৳56.0L', note: '+2.4% vs last year', tone: 'green' }, { label: 'Ending · 90 days', value: '4', note: '1 renewal offered', tone: 'amber' }, { label: 'Renewal rate', value: '81%', note: 'Last 12 months', tone: 'neutral' }]} />
    <Panel flush><table className="ds-table"><thead><tr><th>Lease</th><th>Tenant</th><th>Unit</th><th className="r">Rent</th><th>Term</th><th className="r">Deposit</th><th>Status</th><th /></tr></thead>
      <tbody>{list.map((l) => <tr key={l.id}><td><b>{l.id}</b></td><td>{l.tenant}</td><td>{l.unit}</td><td className="r">{taka(l.rent)}</td><td>{l.start} – {l.end}</td><td className="r">{taka(l.deposit)}</td><td><Pill tone={leaseTone(l.status)}>{l.status}</Pill></td>
        <td className="r">{l.status === 'Pending approval' ? <button className="ds-btn sm" onClick={() => { update((d) => { const x = d.leases.find((y) => y.id === l.id); if (x) x.status = 'Active'; d.approvals = d.approvals.filter((a) => !a.title.includes(l.id)) }); ui.toast(`${l.id} approved`) }}>Approve</button>
          : l.status === 'Draft' ? <button className="ds-btn sm" onClick={() => { update((d) => { const x = d.leases.find((y) => y.id === l.id); if (x) x.status = 'Sent to sign' }); ui.toast(`${l.id} sent to ${l.tenant} for e-signature`) }}>Send to sign</button>
            : ['Active', 'Ending', 'Expiring', 'Renewal offered'].includes(l.status) ? <button className="ds-btn sm ghost-red" onClick={() => ui.open({ type: 'endLease', id: l.id })}>End lease</button> : null}</td></tr>)}
        {!list.length && <tr><td colSpan={8} className="ds-empty">No leases in this view.</td></tr>}</tbody></table></Panel>
  </div>
}

// =====================================================================
// Tenants
// =====================================================================
export function Tenants() {
  const ui = useUI()
  const navigate = useNavigate()
  const { ds, update } = useStore()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState('List')
  const [onlyBalance, setOnlyBalance] = useState(false)
  const [tab, setTab] = useState('Statement')
  const list = ds.tenants.filter((t) => !onlyBalance || t.balance > 0)
  const tenant = ds.tenants.find((t) => t.id === params.get('id')) ?? ds.tenants[0]!
  const select = (id: string) => { setParams({ id }, { replace: true }); setTab('Statement') }
  const rows = useMemo(() => { let bal = 0; return tenant.statement.map((r) => { if (!r.deposit) bal += (r.debit ?? 0) - (r.credit ?? 0); return { ...r, bal: r.deposit ? null : bal } }) }, [tenant])
  const newTenant = () => ui.open({ type: 'form', title: 'New tenant', fields: ['Full name', 'Unit', 'Phone'], submit: 'Create tenant', done: 'Tenant created · portal invite sent', onSubmit: (v) => update((d) => {
    const name = v['Full name'] ?? 'New tenant'
    d.tenants.push({ id: 't' + Date.now(), name, initials: name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), unit: v.Unit ?? '', kind: 'Individual · tenant since Dec 2026 · portal invite sent', since: 'Dec 2026', balance: 0, requests: 0, phone: v.Phone ?? '', email: '—', idDoc: 'Waiting for KYC', employer: '—', emergency: '—', occupants: '—', statement: [] })
  }) })
  const row = (t: D.Tenant) => <li key={t.id}><button className={`ds-tenant-row ${t.id === tenant.id ? 'sel' : ''}`} onClick={() => select(t.id)}><Avatar initials={t.initials} /><span className="grow"><b>{t.name}</b><small>{t.unit}</small></span><b className={t.balance ? 'text-red' : 'text-green'}>{taka(t.balance)}</b></button></li>

  return <div className="ds-page">
    <Header eyebrow="Leasing" title="Tenants" description="Profiles, leases, statements, complaints and portal access" tabs={['List', 'Kanban', 'Cards']} tab={view} onTab={setView}
      actions={<button className="ds-btn dark" onClick={newTenant}><Plus size={16} />New tenant</button>} />
    {view === 'Kanban' && <div className="ds-kanban two">{[['Has balance', ds.tenants.filter((t) => t.balance > 0)], ['Paid up', ds.tenants.filter((t) => !t.balance)]].map(([label, items]) => <div className="ds-col" key={label as string}><div className="ds-col-h">{label as string}<span>{(items as D.Tenant[]).length}</span></div>
      {(items as D.Tenant[]).map((t) => <button key={t.id} className="ds-card ds-mini-card" onClick={() => { select(t.id); setView('List') }}><b>{t.name}</b><small>{t.unit} · {taka(t.balance)}</small></button>)}</div>)}</div>}
    {view === 'Cards' && <div className="ds-cards">{ds.tenants.map((t) => <button key={t.id} className="ds-card ds-tenant-card" onClick={() => { select(t.id); setView('List') }}><Avatar initials={t.initials} size="lg" /><b>{t.name}</b><small>{t.unit}</small><Pill tone={t.balance ? 'red' : 'green'}>{t.balance ? `Owes ${taka(t.balance)}` : 'Paid up'}</Pill></button>)}</div>}
    {view === 'List' && <div className="ds-grid ds-grid-tenants">
      <Panel title={`${582 + ds.tenants.length} tenants`} aside={<Pill tone={onlyBalance ? 'red' : 'neutral'} onClick={() => setOnlyBalance((b) => !b)}>Has balance</Pill>}>
        <ul className="ds-tenant-list">{list.map(row)}</ul>
      </Panel>
      <div className="ds-stack" key={tenant.id}>
        <section className="ds-card ds-panel">
          <div className="ds-profile"><Avatar initials={tenant.initials} size="lg" /><div className="grow"><h2 className="big">{tenant.name}</h2><p className="ds-muted">{tenant.kind}</p>
            <div className="ds-inline wrap"><Pill tone="green">Active</Pill><Pill tone={tenant.balance ? 'red' : 'green'}>Balance {taka(tenant.balance)}</Pill>{tenant.requests > 0 && <Pill tone="amber">{tenant.requests} open request</Pill>}</div></div>
            <div className="ds-row-btns"><button className="ds-btn" onClick={() => navigate('/messages')}>Message</button><button className="ds-btn" onClick={() => { downloadCsv(`statement-${tenant.name.replace(/\s+/g, '-').toLowerCase()}`, [['Date', 'Reference', 'Debit', 'Credit', 'Balance'], ...rows.map((r) => [r.date, r.ref, r.debit ? String(r.debit) : '', r.credit ? String(r.credit) : '', r.bal === null ? '' : String(r.bal)])]); ui.toast('Statement downloaded') }}><Download size={16} />Statement PDF</button></div></div>
          <button className="ds-btn dark self-start" onClick={() => ui.open({ type: 'recordPayment', tenant: tenant.name })}>Record payment</button>
          <dl className="ds-fields">{([['Phone', tenant.phone], ['Email', tenant.email], ['ID document', tenant.idDoc], ['Employer', tenant.employer]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            <div className="full"><dt>Emergency contact</dt><dd>{tenant.emergency}</dd></div><div className="full"><dt>Occupants</dt><dd>{tenant.occupants}</dd></div></dl>
        </section>
        <Panel title="Account statement" aside={<Segmented items={['Statement', 'Leases', 'Requests', 'Documents']} value={tab} onChange={setTab} />} flush>
          {tab === 'Statement' && <table className="ds-table"><thead><tr><th>Date</th><th>Reference</th><th className="r">Debit</th><th className="r">Credit</th><th className="r">Balance</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}><td>{r.date}</td><td>{r.ref}</td><td className="r">{r.debit ? taka(r.debit) : ''}</td><td className="r">{r.credit ? taka(r.credit) : ''}</td><td className="r">{r.bal === null ? '—' : taka(r.bal)}</td></tr>)}
              {!rows.length && <tr><td colSpan={5} className="ds-empty">No transactions yet.</td></tr>}</tbody>
            <tfoot><tr><td colSpan={4}><b>Balance due</b></td><td className="r"><b>{taka(tenant.balance)}</b></td></tr></tfoot></table>}
          {tab === 'Leases' && <ul className="ds-list pad">{ds.leases.filter((l) => l.tenant === tenant.name).map((l) => <li key={l.id} className="ds-list-row"><div className="grow"><b>{l.id} · {l.unit}</b><small>{l.start} – {l.end} · {taka(l.rent)} / month</small></div><Pill tone={leaseTone(l.status)}>{l.status}</Pill></li>)}
            {!ds.leases.some((l) => l.tenant === tenant.name) && <li className="ds-muted">Lease for {tenant.unit} · on file since {tenant.since}</li>}</ul>}
          {tab === 'Requests' && <ul className="ds-list pad">{tenant.requests ? <li className="ds-list-row"><div className="grow"><b>Water leak in bathroom</b><small>WO-321 · assigned to Rafiq K. · 12 Dec</small></div><Pill tone="amber">In progress</Pill></li> : <li className="ds-muted">No open requests.</li>}</ul>}
          {tab === 'Documents' && <ul className="ds-list pad">{['Signed lease.pdf', 'NID (verified).pdf', 'Move-in inspection.pdf'].map((doc) => <li key={doc} className="ds-list-row"><FileText size={16} /><span className="grow">{doc}</span><button className="ds-link" onClick={() => { downloadText(doc.replace('.pdf', '.txt'), `${doc} · ${tenant.name}`); ui.toast(`Downloading ${doc}`) }}>Download</button></li>)}</ul>}
        </Panel>
      </div>
    </div>}
  </div>
}

// =====================================================================
// Owner statements
// =====================================================================
export function Owners() {
  const ui = useUI()
  const navigate = useNavigate()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('Statement')
  const [ownerId, setOwnerId] = useState('o1')
  const owner = D.owners.find((o) => o.id === ownerId)!
  const lines = owner.id === 'o4' ? D.plazaOwnerLines : D.ownerLines
  const share = (n: number) => Math.round((n * owner.share) / 100)
  const net = lines.reduce((s, l) => s + l.total, 0)
  const payouts = ds.payouts.filter((p) => p.owner === ownerId)
  const sourceLink = (src: string) => src.includes('lines') ? '/invoices' : src.includes('WO') ? '/maintenance' : src.includes('bill') ? '/deposits' : null
  return <div className="ds-page">
    <Header eyebrow="Leasing" title="Owner statements" description="Income and expenses split by each owner's share, with every line traceable to its source" tabs={['Statement', 'Payouts', 'Allocation rules']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => ui.toast(`December statement emailed to ${owner.name}`)}><MessageSquare size={16} />Email statement</button>}
      below={<button className="ds-btn dark" onClick={() => {
        if (payouts.some((p) => p.period === 'December')) { ui.toast(`December payout for ${owner.name} already exists`); return }
        update((d) => { d.payouts.unshift({ id: 'PO-OWN-' + String(92 + d.payouts.length).padStart(4, '0'), owner: ownerId, period: 'December', amount: share(net), status: 'Ready' }) }); ui.toast(`Payout of ${taka(share(net))} created for ${owner.name}`)
      }}>Create payout</button>} />
    {tab === 'Allocation rules' ? <Panel title="Ownership shares" flush><table className="ds-table"><thead><tr><th>Owner</th><th>Property</th><th>Share</th><th>Split</th></tr></thead>
      <tbody>{D.owners.map((o) => <tr key={o.id}><td><span className="ds-inline"><Avatar initials={o.initials} /><b>{o.name}</b></span></td><td>{o.property}</td><td>{o.share}%</td><td style={{ width: '30%' }}><span className="ds-bar"><i className="fill-dark" style={{ width: `${o.share}%` }} /></span></td></tr>)}</tbody></table></Panel>
      : <div className="ds-grid ds-grid-owners">
        <Panel title="Owners"><ul className="ds-tenant-list">{D.owners.map((o) => <li key={o.id}><button className={`ds-tenant-row ${o.id === ownerId ? 'sel' : ''}`} onClick={() => setOwnerId(o.id)}><Avatar initials={o.initials} /><span className="grow"><b>{o.name}</b><small>{o.meta}</small></span><b>{o.total}</b></button></li>)}</ul></Panel>
        <div className="ds-stack" key={ownerId}>
          {tab === 'Statement' && <Panel title={`${owner.name} · ${owner.property.split(' (')[0]} · December 2026`} aside={<Pill tone="green">Reconciled to ledger</Pill>} flush>
            <div className="ds-share-bar pad"><i className="seg-0" style={{ width: `${owner.share}%` }} /><i className="seg-2" style={{ width: `${100 - owner.share}%` }} /></div>
            <table className="ds-table"><thead><tr><th>Line</th><th className="r">Property total</th><th className="r">Share {owner.share}%</th><th>Source</th></tr></thead>
              <tbody>{lines.map((l) => <tr key={l.line}><td>{l.line}</td><td className="r">{taka(l.total)}</td><td className="r">{taka(share(l.total))}</td><td>{sourceLink(l.source) ? <button className="ds-link" onClick={() => navigate(sourceLink(l.source)!)}>{l.source}</button> : l.source}</td></tr>)}</tbody>
              <tfoot><tr><td><b>Net payable to owner</b></td><td className="r"><b>{taka(net)}</b></td><td className="r"><b>{taka(share(net))}</b></td><td /></tr></tfoot></table>
          </Panel>}
          <Panel title="Payouts" aside={<button className="ds-btn" onClick={() => { downloadCsv('owner-payouts-bank-file', [['Payout', 'Owner', 'Period', 'Amount', 'Status'], ...payouts.map((p) => [p.id, owner.name, p.period, String(p.amount), p.status])]); ui.toast('Bank file downloaded') }}><Download size={16} />Bank file (CSV)</button>} flush>
            <table className="ds-table"><thead><tr><th>Payout</th><th>Period</th><th className="r">Amount</th><th>Status</th><th /></tr></thead>
              <tbody>{payouts.map((p) => <tr key={p.id}><td>{p.id}</td><td>{p.period}</td><td className="r">{taka(p.amount)}</td><td><Pill tone={p.status === 'Ready' ? 'blue' : 'green'}>{p.status}</Pill></td>
                <td className="r">{p.status === 'Ready' && <button className="ds-btn sm" onClick={() => { update((d) => { const x = d.payouts.find((y) => y.id === p.id); if (x) x.status = 'Paid · 12 Dec' }); ui.toast(`${taka(p.amount)} paid to ${owner.name}`) }}>Pay now</button>}</td></tr>)}
                {!payouts.length && <tr><td colSpan={5} className="ds-empty">No payouts yet — use “Create payout”.</td></tr>}</tbody></table>
          </Panel>
        </div>
      </div>}
  </div>
}

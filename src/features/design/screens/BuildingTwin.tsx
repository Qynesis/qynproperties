import { useMemo, useState } from 'react'
import {
  AlertTriangle, Bath, BedDouble, Bell, Building2, CalendarCheck, Check, ClipboardCheck, Droplets, Gauge, Pencil, Plus, RotateCcw, RotateCw, Ruler,
  Search, Sparkles, Trash2, Users, Wrench, X, Zap,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Header, Modal, Pill, Segmented, Summary, taka, useUI } from '../kit'
import { IsoTwin } from '../IsoTwin'
import { ZoomStage } from '../ZoomStage'
import {
  applyOverrides, conditionColor, conditions, detailsFor, flatFeatures, floorNames, months, plazaFloorsIso, plazaUnits, readOverrides, roomsTemplate, roomTypes,
  shopFeatures, writeOverrides, type Condition, type Layer, type PlazaUnit, type Room, type RoomType, type UnitDetails, type UnitOverride,
} from '../twinModel'
import '../twin.css'

const statusLabel = (u: PlazaUnit) => u.status === 'vacant' ? 'Vacant' : u.status === 'reserved' ? 'Reserved' : u.status === 'maintenance' ? 'Maintenance' : u.unpaid ? 'Not paid' : 'Occupied · paid'
const statusTone = (u: PlazaUnit) => u.status === 'vacant' ? 'green' : u.unpaid ? 'red' : u.status === 'reserved' ? 'amber' : u.status === 'maintenance' ? 'blue' : 'neutral'
const condTone: Record<Condition, 'green' | 'neutral' | 'amber' | 'red'> = { Excellent: 'green', Good: 'neutral', Fair: 'amber', 'Needs repair': 'red' }
const condScore: Record<Condition, number> = { Excellent: 95, Good: 78, Fair: 55, 'Needs repair': 28 }
const roomIcon = (t: RoomType) => t === 'Bedroom' ? BedDouble : t === 'Bathroom' || t === 'Washroom' ? Bath : Ruler

// =====================================================================
// Building twin
// =====================================================================
export function BuildingTwin() {
  const ui = useUI()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [view, setView] = useState('3D twin')
  const [tower, setTower] = useState(false)
  const [layer, setLayer] = useState<Layer>('Occupancy')
  const [onlyUnpaid, setOnlyUnpaid] = useState(params.get('unpaid') === '1')
  const [explode, setExplode] = useState(true)
  const [rotation, setRotation] = useState(0)
  const [floor, setFloor] = useState<number | null>(null)
  const [month, setMonth] = useState(5)
  const [selectedId, setSelectedId] = useState('1-B2')
  const [query, setQuery] = useState('')
  const [overrides, setOverrides] = useState(readOverrides)
  const [editing, setEditing] = useState(false)
  const seed = tower ? 1 : 0
  const units = useMemo(() => applyOverrides(plazaUnits(month, seed), overrides), [month, seed, overrides])
  const details = useMemo(() => Object.fromEntries(units.map((u) => [u.id, detailsFor(u, seed, overrides)])), [units, seed, overrides])
  const condMap = useMemo(() => Object.fromEntries(units.map((u) => [u.id, details[u.id]!.condition])), [units, details])
  const names = floorNames(seed)
  const q = query.trim().toLowerCase()
  const matches = (u: PlazaUnit) => !q || [u.shop, u.code, u.tenant, u.trade].join(' ').toLowerCase().includes(q)
  const scope = floor === null ? units : units.filter((u) => u.floor === floor)
  const model = useMemo(() => plazaFloorsIso(units, { layer, onlyUnpaid, floor, conditions: condMap, highlight: q ? matches : undefined }), [units, layer, onlyUnpaid, floor, condMap, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const selected = units.find((u) => u.id === selectedId) ?? units.find((u) => u.status === 'occupied')!
  const sd = details[selected.id]!
  const count = (pred: (u: PlazaUnit) => boolean) => scope.filter(pred).length
  const occupied = count((u) => u.status === 'occupied'); const vacant = count((u) => u.status === 'vacant')
  const unpaid = count((u) => u.unpaid); const reserved = count((u) => u.status === 'reserved')
  const billed = scope.filter((u) => u.status === 'occupied').reduce((s, u) => s + u.rent, 0)
  const collected = billed - scope.reduce((s, u) => s + u.balance, 0)
  const pct = billed ? Math.round((collected / billed) * 100) : 0
  const area = scope.reduce((s, u) => s + details[u.id]!.area, 0)
  const roomsTotal = scope.reduce((s, u) => s + details[u.id]!.rooms.length, 0)
  const repairs = scope.filter((u) => details[u.id]!.condition === 'Needs repair').length
  const buildingName = tower ? 'Lakeview Residence · Tower B' : 'Central Market Plaza'
  const unitWord = tower ? 'flat' : 'shop'
  const unpaidUnits = units.filter((u) => u.unpaid)

  function saveOverride(id: string, change: UnitOverride | null, message: string) {
    const next = { ...overrides }
    if (change) next[id] = { ...next[id], ...change }; else delete next[id]
    setOverrides(next); writeOverrides(next); ui.toast(message)
  }
  function pick(u: PlazaUnit) { setSelectedId(u.id) }
  function find(e: React.FormEvent) {
    e.preventDefault()
    const hit = units.find(matches)
    if (hit) { setSelectedId(hit.id); setFloor(hit.floor); setView('3D twin') } else ui.toast('No unit matches “' + query + '”')
  }

  return <div className="ds-page">
    <Header eyebrow="Overview · Building twin" title={`${buildingName} — live simulation`} description={`Every ${unitWord} on every floor, live: rooms, size, condition, who rents it and who hasn't paid`}
      tabs={['3D twin', 'Units', 'Condition']} tab={view} onTab={setView}
      actions={<><button className="ds-btn" disabled={!unpaidUnits.length} onClick={() => ui.open({ type: 'reminders', tenants: unpaidUnits.map((u) => u.tenant), total: unpaidUnits.reduce((s, u) => s + u.balance, 0), place: tower ? 'Lakeview' : 'Central Plaza' })}><Bell size={16} />Remind all unpaid</button>
        <button className="ds-btn dark" onClick={() => { setTower((t) => !t); setFloor(null); setSelectedId(tower ? '1-B2' : '7-C2') }}><Building2 size={16} />Switch to {tower ? 'Central Market Plaza' : 'Lakeview tower'}</button></>} />
    <div className="tw-kpis">
      {[['Units', scope.length, Building2, ''], ['Rooms', roomsTotal, BedDouble, ''], ['Lettable area', area.toLocaleString('en-IN') + ' sq ft', Ruler, ''], ['Occupancy', Math.round((occupied / Math.max(1, scope.length)) * 100) + '%', Users, 'good'], ['Need repair', repairs, Wrench, repairs ? 'bad' : 'good']].map(([l, v, Icon, tone]) => {
        const I = Icon as typeof Ruler
        return <div key={l as string} className={`tw-kpi ${tone}`}><I size={16} /><span>{l as string}</span><b>{v as string}</b></div>
      })}
    </div>
    <div className="ds-grid ds-grid-twin">
      {view === '3D twin' && <section className="ds-card ds-twin-card">
        <div className="ds-twin-toolbar">
          <Segmented items={['Occupancy', 'Rent status', 'Lease expiry', 'AI footfall', 'Condition']} value={layer} onChange={(v) => setLayer(v as Layer)} label="Layer" />
          <label className="ds-check"><input type="checkbox" checked={onlyUnpaid} onChange={(e) => setOnlyUnpaid(e.target.checked)} /> Show only unpaid</label>
        </div>
        <div className="ds-twin-toolbar second">
          <form className="tw-search" onSubmit={find}><Search size={15} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Find ${unitWord}, tenant or trade`} aria-label="Find unit" />{query && <button type="button" aria-label="Clear" onClick={() => setQuery('')}><X size={14} /></button>}</form>
          <button className={`ds-btn soft ${explode ? 'on' : ''}`} aria-pressed={explode} disabled={floor !== null} onClick={() => setExplode((e) => !e)}>{explode ? 'Stack floors' : 'Explode floors'}</button>
          <span className="grow" />
          <button className="ds-icon-btn soft" aria-label="Rotate left" onClick={() => setRotation((r) => r - 1)}><RotateCcw size={17} /></button>
          <button className="ds-icon-btn soft" aria-label="Rotate right" onClick={() => setRotation((r) => r + 1)}><RotateCw size={17} /></button></div>
        <div className="ds-twin-body">
          <nav className="ds-floors" aria-label="Floors">
            <div className="ds-nav-h">Floors</div>
            <button className={floor === null ? 'active' : ''} onClick={() => setFloor(null)}><b>Whole {tower ? 'tower' : 'mall'}</b></button>
            {names.map((name, fi) => {
              const fu = units.filter((u) => u.floor === fi)
              return <button key={name} className={floor === fi ? 'active' : ''} onClick={() => setFloor(fi)}>
                <span><b>{name}</b><small>{fu.filter((u) => u.status === 'occupied').length} of {fu.length} let · {fu.reduce((s, u) => s + details[u.id]!.rooms.length, 0)} rooms</small></span><span className="text-red">{fu.filter((u) => u.unpaid).length} unpaid</span></button>
            })}
          </nav>
          <div className="ds-twin-stage">
            <ZoomStage className="tw-zoom" resetKey={`${floor}-${rotation}-${explode}`} focus={selected.id}>
              <IsoTwin key={`${seed}-${floor}`} floors={model} gap={floor === null ? (explode ? 74 : 26) : 0} rotation={rotation} selected={selected.id} onSelect={setSelectedId} />
            </ZoomStage>
            <div className="ds-legend">{layer === 'Occupancy' ? <><span><i className="sw occupied" />Occupied · paid</span><span><i className="sw vacant" />Vacant</span><span><i className="sw reserved" />Reserved</span><span><i className="sw unpaid" />Not paid</span><span><i className="sw maint" />Maintenance</span></>
              : layer === 'Rent status' ? <><span><i className="sw paidg" />Paid</span><span><i className="sw unpaid" />Not paid</span><span><i className="sw soon" />Booking</span></>
                : layer === 'Lease expiry' ? <><span><i className="sw unpaid" />≤ 2 months</span><span><i className="sw amber" />≤ 6 months</span><span><i className="sw occupied" />Later</span></>
                  : layer === 'Condition' ? conditions.map((c) => <span key={c}><i className="sw" style={{ background: conditionColor[c] }} />{c}</span>)
                    : <><span><i className="sw foot1" />Low</span><span><i className="sw foot2" />Medium</span><span><i className="sw foot3" />High footfall</span></>}</div>
          </div>
        </div>
        <div className="ds-timetravel">
          <span className="ds-caps">Time travel</span>
          <input type="range" min={0} max={5} value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Month" style={{ ['--p' as string]: `${(month / 5) * 100}%` }} />
          <b>{months[month]}</b><small className="ds-muted">Replays occupancy & payments month by month</small>
        </div>
      </section>}

      {view === 'Units' && <UnitsTable units={units} details={details} names={names} selected={selected.id} pick={pick} />}
      {view === 'Condition' && <ConditionView units={units} details={details} names={names} pick={pick} workOrder={(u, issue) => ui.open({ type: 'workOrder', where: `${tower ? 'Lakeview B' : 'Plaza'} ${u.shop} · ${issue}` })}
        inspect={(u) => saveOverride(u.id, { lastInspection: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }, `Inspection recorded for ${u.shop}`)} />}

      <div className="ds-stack">
        <section className="ds-card ds-panel">
          <div className="ds-caps">{floor === null ? `Whole ${tower ? 'tower' : 'mall'}` : names[floor]} · {months[month]!.toUpperCase()}</div>
          <div className="ds-stat-tiles"><div><small>Occupied</small><b>{occupied}</b></div><div className="t-green"><small>Vacant</small><b>{vacant}</b></div><div className="t-red"><small>Not paid</small><b>{unpaid}</b></div><div className="t-amber"><small>Reserved</small><b>{reserved}</b></div></div>
          <div className="ds-progress-row"><span>Rent collected</span><b>{pct}% · {taka(collected)}</b></div>
          <span className="ds-bar"><i className="fill-green" style={{ width: `${pct}%` }} /></span>
        </section>
        <UnitCard key={selected.id} u={selected} d={sd} floorName={names[selected.floor]!} unitWord={unitWord} edited={!!overrides[selected.id]}
          edit={() => setEditing(true)}
          remind={() => ui.open({ type: 'reminders', tenants: [selected.tenant], total: selected.balance, place: selected.shop })}
          viewing={() => ui.open({ type: 'bookViewing', unit: selected.shop, who: '' })}
          lease={() => navigate('/leases')}
          workOrder={(what) => ui.open({ type: 'workOrder', where: `${tower ? 'Lakeview B' : 'Plaza'} ${selected.shop}${what ? ' · ' + what : ''}` })} />
        <section className="ds-card ds-panel">
          <h2 className="ds-inline"><Sparkles size={17} />AI insights</h2>
          <p className="ds-insight">3 shops on the 1st floor have paid late 3 months running — suggest moving them to weekly instalments.</p>
          <p className="ds-insight">{repairs} {repairs === 1 ? 'unit needs' : 'units need'} repair in this view — fixing them before the next lease renewal protects ≈ {taka(scope.filter((u) => details[u.id]!.condition === 'Needs repair').reduce((s, u) => s + u.rent, 0))}/month.</p>
          <Link className="ds-link" to={'/copilot?q=' + encodeURIComponent('Why is the Plaza behind on rent?')}>Ask the AI copilot ›</Link>
        </section>
      </div>
    </div>
    {editing && <UnitEditor u={selected} d={sd} unitWord={unitWord} close={() => setEditing(false)}
      reset={overrides[selected.id] ? () => { saveOverride(selected.id, null, `${selected.shop} reset to the original survey`); setEditing(false) } : undefined}
      save={(change) => { saveOverride(selected.id, change, `${selected.shop} updated`); setEditing(false) }} />}
  </div>
}

// ---------- unit card ----------
function UnitCard({ u, d, floorName, unitWord, edited, edit, remind, viewing, lease, workOrder }: {
  u: PlazaUnit; d: UnitDetails; floorName: string; unitWord: string; edited: boolean
  edit: () => void; remind: () => void; viewing: () => void; lease: () => void; workOrder: (what?: string) => void
}) {
  const [tab, setTab] = useState('Overview')
  const rentPerSqft = d.area ? Math.round(u.rent / d.area) : 0
  return <section className="ds-card ds-panel ds-unit-card tw-unit">
    <div className="ds-unit-head"><span className="ds-unit-code">{u.code}</span><div className="grow"><h2>{u.status === 'vacant' ? 'Vacant ' + unitWord : u.tenant.replace('Reserved for ', '')}</h2><small>{floorName} · {unitWord} {u.shop} · {u.trade}</small></div>
      <Pill tone={statusTone(u)}>{statusLabel(u)}</Pill></div>
    <div className="tw-facts">
      <span><Ruler size={14} />{d.area.toLocaleString('en-IN')} sq ft</span><span><BedDouble size={14} />{d.rooms.length} rooms</span>
      <span style={{ ['--c' as string]: conditionColor[d.condition] }} className="tw-cond"><i />{d.condition}</span>{edited && <span className="tw-edited"><Pencil size={12} />Edited</span>}
    </div>
    <div className="tw-tabs" role="tablist">{['Overview', 'Rooms', 'Condition', 'Money'].map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

    {tab === 'Overview' && <div className="tw-pane">
      <Summary rows={[['Tenant', u.tenant], ['Type', d.kind + ' · ' + u.trade], ['Floor area', `${d.area.toLocaleString('en-IN')} sq ft · ${d.ceiling} ft ceiling`], ['Rooms', d.rooms.map((r) => r.name).slice(0, 3).join(', ') + (d.rooms.length > 3 ? ` +${d.rooms.length - 3}` : '')],
        [d.kind === 'Flat' ? 'Residents' : 'Staff on site', String(d.occupants)], ['Lease', u.status === 'vacant' ? '—' : `${d.leaseStart} → ${u.leaseEnds}`], ['AI footfall', `${u.footfall > 700 ? 'High' : u.footfall > 450 ? 'Medium' : 'Low'} · ${u.footfall} visitors/day`]]} />
      {d.features.length > 0 && <div className="tw-chips">{d.features.map((f) => <span key={f}><Check size={12} />{f}</span>)}</div>}
      {d.notes && <p className="tw-note">{d.notes}</p>}
    </div>}

    {tab === 'Rooms' && <div className="tw-pane">
      <RoomMap rooms={d.rooms} />
      <ul className="tw-rooms">{d.rooms.map((r) => { const I = roomIcon(r.type); return <li key={r.id}><I size={15} /><span><b>{r.name}</b><small>{r.type} · {r.area} sq ft</small></span><span className="tw-cond" style={{ ['--c' as string]: conditionColor[r.condition] }}><i />{r.condition}</span></li> })}</ul>
      <small className="ds-muted">Rooms total {d.rooms.reduce((s, r) => s + r.area, 0)} of {d.area} sq ft · walls & circulation {Math.max(0, d.area - d.rooms.reduce((s, r) => s + r.area, 0))} sq ft</small>
    </div>}

    {tab === 'Condition' && <div className="tw-pane">
      <div className="tw-score"><div className="tw-ring" style={{ ['--p' as string]: condScore[d.condition], ['--c' as string]: conditionColor[d.condition] }}><b>{condScore[d.condition]}</b><small>/100</small></div>
        <div><Pill tone={condTone[d.condition]}>{d.condition}</Pill><small className="block ds-muted">Last inspected {d.lastInspection} · next due {d.nextInspection}</small></div></div>
      <h3 className="ds-sub">Open issues</h3>
      {d.issues.length ? <ul className="tw-issues">{d.issues.map((i) => <li key={i}><AlertTriangle size={14} /><span>{i}</span><button className="ds-btn sm" onClick={() => workOrder(i)}><Wrench size={13} />Fix</button></li>)}</ul> : <p className="ds-muted small">No open issues.</p>}
      <h3 className="ds-sub">Equipment</h3>
      <ul className="tw-assets">{d.assets.map((a) => <li key={a.name}><span><b>{a.name}</b><small>{a.age} yr old</small></span><Pill tone={a.status === 'OK' ? 'green' : a.status === 'Faulty' ? 'red' : 'amber'}>{a.status}</Pill></li>)}</ul>
      <div className="tw-meters"><span><Zap size={14} />Electric <b>{d.meters.electric.toLocaleString('en-IN')} kWh</b></span><span><Droplets size={14} />Water <b>{d.meters.water.toLocaleString('en-IN')} m³</b></span></div>
    </div>}

    {tab === 'Money' && <div className="tw-pane">
      <Summary rows={[['Monthly rent', taka(u.rent)], ['Rent per sq ft', taka(rentPerSqft)], ['Security deposit', taka(d.deposit)], ['Balance due', taka(u.balance), u.balance ? 'red' : 'green'], ['Last payment', u.status === 'vacant' ? '—' : u.lastPayment], ['Lease ends', u.status === 'vacant' ? '—' : u.leaseEnds]]} />
      {u.status !== 'vacant' && <div className="tw-history" aria-label="Last 6 months of payments">{months.map((m, i) => { const late = u.unpaid && i === 5; return <span key={m} className={late ? 'late' : ''} title={`${m} · ${late ? 'not paid' : 'paid'}`}><i style={{ height: late ? '18%' : `${70 + ((i * 13) % 30)}%` }} /><small>{m.slice(0, 3)}</small></span> })}</div>}
    </div>}

    <div className="ds-row-btns even">
      {u.unpaid ? <button className="ds-btn dark" onClick={remind}>Send reminder</button>
        : u.status === 'vacant' ? <button className="ds-btn dark" onClick={viewing}>Book viewing</button>
          : <button className="ds-btn soft" onClick={lease}>Open lease</button>}
      <button className="ds-btn soft" onClick={() => workOrder()}>Work order</button>
      <button className="ds-btn soft" onClick={edit}><Pencil size={14} />Edit unit</button>
    </div>
  </section>
}

/** A small proportional sketch of the rooms inside a unit. */
function RoomMap({ rooms }: { rooms: Room[] }) {
  const total = rooms.reduce((s, r) => s + r.area, 0) || 1
  return <div className="tw-map" aria-hidden="true">{rooms.map((r) => <span key={r.id} style={{ flexGrow: r.area, flexBasis: `${Math.max(18, (r.area / total) * 100)}%`, ['--c' as string]: conditionColor[r.condition] }}><b>{r.name}</b><small>{r.area} ft²</small></span>)}</div>
}

// ---------- units table ----------
function UnitsTable({ units, details, names, selected, pick }: { units: PlazaUnit[]; details: Record<string, UnitDetails>; names: string[]; selected: string; pick: (u: PlazaUnit) => void }) {
  const [fl, setFl] = useState('All floors'), [st, setSt] = useState('Any status'), [cond, setCond] = useState('Any condition'), [sort, setSort] = useState('Unit')
  const rows = units.filter((u) => (fl === 'All floors' || names[u.floor] === fl) && (st === 'Any status' || statusLabel(u) === st) && (cond === 'Any condition' || details[u.id]!.condition === cond))
    .sort((a, b) => sort === 'Rent' ? b.rent - a.rent : sort === 'Area' ? details[b.id]!.area - details[a.id]!.area : sort === 'Condition' ? condScore[details[a.id]!.condition] - condScore[details[b.id]!.condition] : a.floor - b.floor || a.code.localeCompare(b.code))
  return <section className="ds-card tw-table-card">
    <div className="tw-filters">
      <select className="ds-input" value={fl} onChange={(e) => setFl(e.target.value)} aria-label="Floor">{['All floors', ...names].map((x) => <option key={x}>{x}</option>)}</select>
      <select className="ds-input" value={st} onChange={(e) => setSt(e.target.value)} aria-label="Status">{['Any status', 'Occupied · paid', 'Not paid', 'Vacant', 'Reserved', 'Maintenance'].map((x) => <option key={x}>{x}</option>)}</select>
      <select className="ds-input" value={cond} onChange={(e) => setCond(e.target.value)} aria-label="Condition">{['Any condition', ...conditions].map((x) => <option key={x}>{x}</option>)}</select>
      <select className="ds-input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">{['Unit', 'Rent', 'Area', 'Condition'].map((x) => <option key={x} value={x}>Sort: {x}</option>)}</select>
      <span className="ds-muted small">{rows.length} units · {rows.reduce((s, u) => s + details[u.id]!.rooms.length, 0)} rooms · {rows.reduce((s, u) => s + details[u.id]!.area, 0).toLocaleString('en-IN')} sq ft</span>
    </div>
    <div className="tw-table-wrap"><table className="ds-table"><thead><tr><th>Unit</th><th>Floor</th><th>Tenant</th><th className="r">Area</th><th className="r">Rooms</th><th>Condition</th><th className="r">Rent</th><th>Status</th></tr></thead>
      <tbody>{rows.map((u) => { const d = details[u.id]!; return <tr key={u.id} className={`clickable ${u.id === selected ? 'sel' : ''}`} onClick={() => pick(u)}>
        <td><b>{u.shop}</b></td><td>{names[u.floor]}</td><td>{u.tenant}<small className="block ds-muted">{u.trade}</small></td><td className="r">{d.area.toLocaleString('en-IN')}</td><td className="r">{d.rooms.length}</td>
        <td><span className="tw-cond" style={{ ['--c' as string]: conditionColor[d.condition] }}><i />{d.condition}</span>{d.issues.length > 0 && <small className="block text-red">{d.issues.length} issue{d.issues.length > 1 ? 's' : ''}</small>}</td>
        <td className="r">{taka(u.rent)}</td><td><Pill tone={statusTone(u)}>{statusLabel(u)}</Pill></td></tr> })}</tbody></table></div>
  </section>
}

// ---------- condition survey ----------
function ConditionView({ units, details, names, pick, workOrder, inspect }: { units: PlazaUnit[]; details: Record<string, UnitDetails>; names: string[]; pick: (u: PlazaUnit) => void; workOrder: (u: PlazaUnit, issue: string) => void; inspect: (u: PlazaUnit) => void }) {
  const by = (c: Condition) => units.filter((u) => details[u.id]!.condition === c)
  const avg = Math.round(units.reduce((s, u) => s + condScore[details[u.id]!.condition], 0) / Math.max(1, units.length))
  const attention = units.filter((u) => details[u.id]!.issues.length || details[u.id]!.assets.some((a) => a.status === 'Faulty')).sort((a, b) => condScore[details[a.id]!.condition] - condScore[details[b.id]!.condition])
  return <section className="ds-card tw-table-card">
    <div className="tw-cond-head">
      <div className="tw-ring big" style={{ ['--p' as string]: avg, ['--c' as string]: avg > 80 ? '#1f9d48' : avg > 60 ? '#e3a008' : '#d93a3a' }}><b>{avg}</b><small>building score</small></div>
      <div className="tw-cond-bars">{conditions.map((c) => <div key={c}><span><i style={{ background: conditionColor[c] }} />{c}</span><span className="ds-bar"><i style={{ width: `${(by(c).length / units.length) * 100}%`, background: conditionColor[c] }} /></span><b>{by(c).length}</b></div>)}</div>
    </div>
    <h3 className="ds-sub"><ClipboardCheck size={16} /> Needs attention · {attention.length}</h3>
    <div className="tw-attn">{attention.map((u) => { const d = details[u.id]!; return <article key={u.id} style={{ ['--c' as string]: conditionColor[d.condition] }}>
      <header><button className="ds-link" onClick={() => pick(u)}><b>{u.shop}</b></button><small>{names[u.floor]} · {u.tenant}</small><span className="tw-cond"><i />{d.condition}</span></header>
      <ul>{d.issues.map((i) => <li key={i}><AlertTriangle size={13} />{i}<button className="ds-btn sm" onClick={() => workOrder(u, i)}>Work order</button></li>)}
        {d.assets.filter((a) => a.status === 'Faulty').map((a) => <li key={a.name}><Gauge size={13} />{a.name} faulty · {a.age} yrs<button className="ds-btn sm" onClick={() => workOrder(u, a.name + ' replacement')}>Replace</button></li>)}</ul>
      <footer><small>Last inspected {d.lastInspection}</small><button className="ds-btn sm soft" onClick={() => inspect(u)}><CalendarCheck size={13} />Record inspection</button></footer>
    </article> })}</div>
  </section>
}

// ---------- unit editor ----------
function UnitEditor({ u, d, unitWord, close, save, reset }: { u: PlazaUnit; d: UnitDetails; unitWord: string; close: () => void; save: (o: UnitOverride) => void; reset?: () => void }) {
  const [status, setStatus] = useState(u.status)
  const [tenant, setTenant] = useState(u.status === 'vacant' ? '' : u.tenant.replace('Reserved for ', ''))
  const [rent, setRent] = useState(u.rent)
  const [areaV, setArea] = useState(d.area)
  const [condition, setCondition] = useState<Condition>(d.condition)
  const [rooms, setRooms] = useState<Room[]>(d.rooms)
  const [features, setFeatures] = useState(d.features)
  const [issues, setIssues] = useState(d.issues)
  const [issue, setIssue] = useState('')
  const [notes, setNotes] = useState(d.notes)
  const [error, setError] = useState('')
  const pool = d.kind === 'Flat' ? flatFeatures : shopFeatures
  const roomArea = rooms.reduce((s, r) => s + r.area, 0)
  const setRoom = (id: string, change: Partial<Room>) => setRooms((rs) => rs.map((r) => r.id === id ? { ...r, ...change } : r))
  function submit() {
    if (status !== 'vacant' && !tenant.trim()) return setError(`Enter who rents this ${unitWord}, or mark it vacant.`)
    if (!rooms.length) return setError('Add at least one room.')
    if (rooms.some((r) => !r.name.trim() || r.area <= 0)) return setError('Every room needs a name and an area.')
    if (roomArea > areaV) return setError(`Rooms add up to ${roomArea} sq ft — more than the ${areaV} sq ft unit. Increase the floor area or shrink a room.`)
    save({ status, tenant: status === 'reserved' ? `Reserved for ${tenant.trim()}` : tenant.trim() || undefined, rent, area: areaV, condition, rooms, features, issues, notes })
  }
  return <Modal wide title={`Edit ${unitWord} ${u.shop}`} icon={<Pencil size={20} />} tone="blue" context="Building twin · unit details" onClose={close}
    footer={<>{reset && <button className="ds-btn" onClick={reset}><RotateCcw size={14} />Reset to survey</button>}<span className="grow" /><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" onClick={submit}>Save changes</button></>}>
    <div className="tw-edit">
      <fieldset><legend>Letting</legend>
        <div className="tw-seg">{(['occupied', 'reserved', 'vacant', 'maintenance'] as const).map((s) => <button key={s} type="button" className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s[0]!.toUpperCase() + s.slice(1)}</button>)}</div>
        <div className="tw-grid3">
          <label className="ds-label">{status === 'reserved' ? 'Reserved for' : 'Tenant'}<input className="ds-input" value={tenant} disabled={status === 'vacant'} onChange={(e) => { setTenant(e.target.value); setError('') }} placeholder={status === 'vacant' ? 'Nobody — vacant' : 'Tenant name'} /></label>
          <label className="ds-label">Monthly rent (৳)<input className="ds-input" type="number" min={0} step={500} value={rent} onChange={(e) => setRent(Number(e.target.value))} /></label>
          <label className="ds-label">Floor area (sq ft)<input className="ds-input" type="number" min={10} value={areaV} onChange={(e) => { setArea(Number(e.target.value)); setError('') }} /></label>
        </div>
      </fieldset>
      <fieldset><legend>Rooms <small>{rooms.length} rooms · {roomArea} of {areaV} sq ft</small></legend>
        <div className="tw-bar"><i style={{ width: `${Math.min(100, (roomArea / Math.max(1, areaV)) * 100)}%` }} className={roomArea > areaV ? 'over' : ''} /></div>
        <div className="tw-room-rows">{rooms.map((r) => <div key={r.id} className="tw-room-row">
          <input className="ds-input" value={r.name} onChange={(e) => setRoom(r.id, { name: e.target.value })} aria-label="Room name" />
          <select className="ds-input" value={r.type} onChange={(e) => setRoom(r.id, { type: e.target.value as RoomType })} aria-label="Room type">{roomTypes.map((t) => <option key={t}>{t}</option>)}</select>
          <label className="tw-unit-input"><input className="ds-input" type="number" min={1} value={r.area} onChange={(e) => setRoom(r.id, { area: Number(e.target.value) })} aria-label={`${r.name} area`} /><span>ft²</span></label>
          <select className="ds-input" value={r.condition} onChange={(e) => setRoom(r.id, { condition: e.target.value as Condition })} aria-label="Room condition">{conditions.map((c) => <option key={c}>{c}</option>)}</select>
          <button type="button" className="ds-icon-btn soft" aria-label={`Remove ${r.name}`} onClick={() => setRooms((rs) => rs.filter((x) => x.id !== r.id))}><Trash2 size={14} /></button>
        </div>)}</div>
        <div className="tw-row-actions">
          <button type="button" className="ds-btn sm" onClick={() => setRooms((rs) => [...rs, { id: `${u.id}-n${Date.now()}`, name: `Room ${rs.length + 1}`, type: d.kind === 'Flat' ? 'Bedroom' : 'Storage', area: 60, condition: 'Good' }])}><Plus size={14} />Add room</button>
          <span className="ds-muted small">Start from a layout:</span>
          {(['Shop', 'Office', 'Flat'] as const).map((k) => <button key={k} type="button" className="ds-chip" onClick={() => setRooms(roomsTemplate(k, areaV, `${u.id}-${k}${Date.now()}`))}>{k}</button>)}
        </div>
      </fieldset>
      <fieldset><legend>Condition</legend>
        <div className="tw-seg">{conditions.map((c) => <button key={c} type="button" className={condition === c ? 'on' : ''} style={{ ['--c' as string]: conditionColor[c] }} onClick={() => setCondition(c)}><i />{c}</button>)}</div>
        <div className="tw-issue-list">{issues.map((i) => <span key={i}>{i}<button type="button" aria-label={`Resolve ${i}`} onClick={() => setIssues((x) => x.filter((y) => y !== i))}><X size={12} /></button></span>)}</div>
        <form className="tw-row-actions" onSubmit={(e) => { e.preventDefault(); if (issue.trim()) { setIssues((x) => [...x, issue.trim()]); setIssue('') } }}>
          <input className="ds-input" value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="Log an issue, e.g. Leaking tap" aria-label="New issue" /><button className="ds-btn sm"><Plus size={14} />Log issue</button></form>
      </fieldset>
      <fieldset><legend>Features</legend>
        <div className="tw-toggles">{pool.map((f) => <button key={f} type="button" aria-pressed={features.includes(f)} className={features.includes(f) ? 'on' : ''} onClick={() => setFeatures((x) => x.includes(f) ? x.filter((y) => y !== f) : [...x, f])}>{features.includes(f) && <Check size={12} />}{f}</button>)}</div>
      </fieldset>
      <label className="ds-label">Notes<textarea className="ds-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the next person should know" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>
}

import { useMemo, useState } from 'react'
import { Bell, Building2, Minus, Plus, RotateCcw, RotateCw, Sparkles, Upload } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import * as D from '../data'
import { Header, Panel, Pill, Segmented, Summary, taka, useUI } from '../kit'
import { IsoTwin, twinColors, type IsoFloor } from '../IsoTwin'
import { floorNames, months, plazaFloorsIso, plazaUnits, type Layer, type PlazaUnit } from '../twinModel'

// =====================================================================
// Building twin
// =====================================================================
export function BuildingTwin() {
  const ui = useUI()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [tower, setTower] = useState(false)
  const [layer, setLayer] = useState<Layer>('Occupancy')
  const [onlyUnpaid, setOnlyUnpaid] = useState(params.get('unpaid') === '1')
  const [explode, setExplode] = useState(true)
  const [rotation, setRotation] = useState(0)
  const [floor, setFloor] = useState<number | null>(null)
  const [month, setMonth] = useState(5)
  const [selectedId, setSelectedId] = useState(tower ? '' : '1-B2')
  const seed = tower ? 1 : 0
  const units = useMemo(() => plazaUnits(month, seed), [month, seed])
  const names = floorNames(seed)
  const scope = floor === null ? units : units.filter((u) => u.floor === floor)
  const model = useMemo(() => plazaFloorsIso(units, { layer, onlyUnpaid, floor }), [units, layer, onlyUnpaid, floor])
  const selected = units.find((u) => u.id === selectedId) ?? units.find((u) => u.status === 'occupied')!
  const count = (pred: (u: PlazaUnit) => boolean) => scope.filter(pred).length
  const occupied = count((u) => u.status === 'occupied'); const vacant = count((u) => u.status === 'vacant')
  const unpaid = count((u) => u.unpaid); const reserved = count((u) => u.status === 'reserved')
  const billed = scope.filter((u) => u.status === 'occupied').reduce((s, u) => s + u.rent, 0)
  const collected = billed - scope.reduce((s, u) => s + u.balance, 0)
  const pct = billed ? Math.round((collected / billed) * 100) : 0
  const buildingName = tower ? 'Lakeview Residence · Tower B' : 'Central Market Plaza'
  const unpaidUnits = units.filter((u) => u.unpaid)

  return <div className="ds-page">
    <Header eyebrow="Overview · Building twin" title={`${buildingName} — live simulation`} description={`Every ${tower ? 'flat' : 'shop'} on every floor, live: who rents it, what's empty, and who hasn't paid`}
      actions={<><button className="ds-btn" disabled={!unpaidUnits.length} onClick={() => ui.open({ type: 'reminders', tenants: unpaidUnits.map((u) => u.tenant), total: unpaidUnits.reduce((s, u) => s + u.balance, 0), place: tower ? 'Lakeview' : 'Central Plaza' })}><Bell size={16} />Remind all unpaid</button>
        <button className="ds-btn dark" onClick={() => { setTower((t) => !t); setFloor(null); setSelectedId(tower ? '1-B2' : '7-C2') }}><Building2 size={16} />Switch to {tower ? 'Central Market Plaza' : 'Lakeview tower'}</button></>} />
    <div className="ds-grid ds-grid-twin">
      <section className="ds-card ds-twin-card">
        <div className="ds-twin-toolbar">
          <Segmented items={['Occupancy', 'Rent status', 'Lease expiry', 'AI footfall']} value={layer} onChange={(v) => setLayer(v as Layer)} label="Layer" />
          <label className="ds-check"><input type="checkbox" checked={onlyUnpaid} onChange={(e) => setOnlyUnpaid(e.target.checked)} /> Show only unpaid</label>
        </div>
        <div className="ds-twin-toolbar second"><button className={`ds-btn soft ${explode ? 'on' : ''}`} aria-pressed={explode} disabled={floor !== null} onClick={() => setExplode((e) => !e)}>{explode ? 'Stack floors' : 'Explode floors'}</button>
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
                <span><b>{name}</b><small>{fu.filter((u) => u.status === 'occupied').length} of {fu.length} let</small></span><span className="text-red">{fu.filter((u) => u.unpaid).length} unpaid</span></button>
            })}
          </nav>
          <div className="ds-twin-stage">
            <IsoTwin key={`${seed}-${floor}`} floors={model} gap={floor === null ? (explode ? 74 : 26) : 0} rotation={rotation} selected={selected.id} onSelect={setSelectedId} />
            <div className="ds-legend">{layer === 'Occupancy' ? <><span><i className="sw occupied" />Occupied · paid</span><span><i className="sw vacant" />Vacant</span><span><i className="sw reserved" />Reserved</span><span><i className="sw unpaid" />Not paid</span><span><i className="sw maint" />Maintenance</span></>
              : layer === 'Rent status' ? <><span><i className="sw paidg" />Paid</span><span><i className="sw unpaid" />Not paid</span><span><i className="sw soon" />Booking</span></>
                : layer === 'Lease expiry' ? <><span><i className="sw unpaid" />≤ 2 months</span><span><i className="sw amber" />≤ 6 months</span><span><i className="sw occupied" />Later</span></>
                  : <><span><i className="sw foot1" />Low</span><span><i className="sw foot2" />Medium</span><span><i className="sw foot3" />High footfall</span></>}</div>
          </div>
        </div>
        <div className="ds-timetravel">
          <span className="ds-caps">Time travel</span>
          <input type="range" min={0} max={5} value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Month" style={{ ['--p' as string]: `${(month / 5) * 100}%` }} />
          <b>{months[month]}</b><small className="ds-muted">Replays occupancy & payments month by month</small>
        </div>
      </section>
      <div className="ds-stack">
        <section className="ds-card ds-panel">
          <div className="ds-caps">{floor === null ? `Whole ${tower ? 'tower' : 'mall'}` : names[floor]} · {months[month]!.replace('2026', '2026').toUpperCase()}</div>
          <div className="ds-stat-tiles"><div><small>Occupied</small><b>{occupied}</b></div><div className="t-green"><small>Vacant</small><b>{vacant}</b></div><div className="t-red"><small>Not paid</small><b>{unpaid}</b></div><div className="t-amber"><small>Reserved</small><b>{reserved}</b></div></div>
          <div className="ds-progress-row"><span>Rent collected</span><b>{pct}% · {taka(collected)}</b></div>
          <span className="ds-bar"><i className="fill-green" style={{ width: `${pct}%` }} /></span>
        </section>
        <section className="ds-card ds-panel ds-unit-card" key={selected.id}>
          <div className="ds-unit-head"><span className="ds-unit-code">{selected.code}</span><div className="grow"><h2>{selected.status === 'vacant' ? 'Vacant unit' : selected.tenant.replace('Reserved for ', '')}</h2><small>{names[selected.floor]} · {tower ? 'flat' : 'shop'} {selected.shop} · {selected.trade}</small></div>
            <Pill tone={selected.status === 'vacant' ? 'green' : selected.unpaid ? 'red' : selected.status === 'reserved' ? 'amber' : 'neutral'}>{selected.status === 'vacant' ? 'Vacant' : selected.status === 'reserved' ? 'Reserved' : selected.status === 'maintenance' ? 'Maintenance' : selected.unpaid ? 'Not paid' : 'Occupied · paid'}</Pill></div>
          <Summary rows={[['Tenant', selected.tenant], ['Monthly rent', taka(selected.rent)], ['Balance due', taka(selected.balance), selected.balance ? 'red' : 'green'], ['Last payment', selected.status === 'vacant' ? '—' : selected.lastPayment], ['Lease ends', selected.status === 'vacant' ? '—' : selected.leaseEnds], ['AI footfall', `${selected.footfall > 700 ? 'High' : selected.footfall > 450 ? 'Medium' : 'Low'} · ${selected.footfall} visitors/day`]]} />
          <div className="ds-row-btns even">
            {selected.unpaid ? <button className="ds-btn dark" onClick={() => ui.open({ type: 'reminders', tenants: [selected.tenant], total: selected.balance, place: selected.shop })}>Send reminder</button>
              : selected.status === 'vacant' ? <button className="ds-btn dark" onClick={() => ui.open({ type: 'bookViewing', unit: selected.shop, who: '' })}>Book viewing</button>
                : <button className="ds-btn soft" onClick={() => navigate('/leases')}>Open lease</button>}
            <button className="ds-btn soft" onClick={() => ui.open({ type: 'form', title: `Work order · ${selected.shop}`, fields: ['What needs fixing?', 'Assign to'], submit: 'Create work order', done: `Work order created for ${selected.shop}` })}>Work order</button>
          </div>
        </section>
        <section className="ds-card ds-panel">
          <h2 className="ds-inline"><Sparkles size={17} />AI insights</h2>
          <p className="ds-insight">3 shops on the 1st floor have paid late 3 months running — suggest moving them to weekly instalments.</p>
          <p className="ds-insight">Vacant corner units near the escalator get 2.1× the footfall of others: list them ৳4,000 higher.</p>
          <Link className="ds-link" to={'/copilot?q=' + encodeURIComponent('Why is the Plaza behind on rent?')}>Ask the AI copilot ›</Link>
        </section>
      </div>
    </div>
  </div>
}

// =====================================================================
// Floor plans (stall grid)
// =====================================================================
type Stall = { kind?: "Room" | "Unit"; parent?: string; links?: string[]; held?: boolean; id: string; status: D.StallStatus; tenant: string; trade: string; rent: number; balance: number; ends: string; size: number }
type DisplayStatus = D.StallStatus | "On hold"
const displayStatus = (s: Stall): DisplayStatus => s.held ? "On hold" : s.status
const stallClass: Record<DisplayStatus, string> = { "On hold": "res", Occupied: 'occ', Vacant: 'vac', Reserved: 'res', 'Rent overdue': 'due', Maintenance: 'mnt' }
const stallTone: Record<DisplayStatus, D.Tone> = { "On hold": "amber", Occupied: 'neutral', Vacant: 'green', Reserved: 'amber', 'Rent overdue': 'red', Maintenance: 'blue' }

function buildStalls(floor: number): Stall[] {
  const list: Stall[] = []
  D.stallRows.forEach(([row, from, to]) => { for (let n = from; n <= to; n += 1) {
    const id = row + String(n).padStart(2, '0')
    const status = D.stallStatus(id, floor)
    const [name, trade] = D.shopNames[(n * 3 + row.charCodeAt(0) + floor * 5) % D.shopNames.length]!
    const rent = 18000 + ((n * 7 + row.charCodeAt(0)) % 10) * 1500
    list.push(id === 'B07' && floor === 0
      ? { id, status, tenant: 'Reserved for Karim Telecom', trade: 'Mobile & accessories', rent: 26000, balance: 0, ends: 'Mar 2027', size: 120 }
      : { id, status, tenant: status === 'Vacant' ? '—' : status === 'Reserved' ? `Reserved for ${name}` : name, trade: status === 'Vacant' ? 'Available' : trade, rent, balance: status === 'Rent overdue' ? rent : 0, ends: ['Jan 2027', 'Mar 2027', 'Jun 2027', 'Dec 2027'][n % 4]!, size: 100 + (n % 4) * 20 })
  } })
  return list
}

type PlanFloor = { name: string; spaces: Stall[] }
const planKey = 'qynesis.central-plaza.floors.v1'

function loadPlan(): PlanFloor[] {
  try {
    const saved = JSON.parse(localStorage.getItem(planKey) ?? 'null')
    if (Array.isArray(saved) && saved.length && saved.every(f => typeof f?.name === 'string' && Array.isArray(f.spaces))) return saved
  } catch { /* Storage may be unavailable. */ }
  return ['Ground', '1st floor', '2nd floor'].map((name, i) => ({ name, spaces: buildStalls(i) }))
}

export function FloorPlans() {
  const ui = useUI()
  const navigate = useNavigate()
  const [view, setView] = useState('Floor plan')
  const [floor, setFloor] = useState(0)
  const [floors, setFloors] = useState(loadPlan)
  const [adding, setAdding] = useState<'Floor' | 'Room' | 'Unit' | null>(null)
  const current = floors[floor]!
  const stalls = current.spaces
  const [selectedId, setSelectedId] = useState('B07')
  const selected = stalls.find(s => s.id === selectedId) ?? stalls[0]
  const rooms = stalls.filter(s => s.kind === 'Room')
  const units = stalls.filter(s => s.kind !== 'Room')
  function save(next: PlanFloor[]) {
    setFloors(next)
    try { localStorage.setItem(planKey, JSON.stringify(next)) }
    catch { ui.toast('Storage unavailable. Changes will be lost on reload.') }
  }
  function update(spaces: Stall[]) {
    save(floors.map((f, i) => i === floor ? { ...f, spaces } : f))
  }
  function choose(index: number, id = '') {
    setFloor(index)
    setSelectedId(id)
    setAdding(null)
    setView('Floor plan')
  }
  function connect(a: string, b: string, attach: boolean) {
    update(stalls.map(s => {
      if (s.id !== a && s.id !== b) return s
      const other = s.id === a ? b : a
      const links = (s.links ?? []).filter(id => id !== other)
      return { ...s, links: attach ? [...links, other] : links }
    }))
  }
  function remove(space: Stall) {
    if (!window.confirm('Delete ' + space.id + ' and remove its connections?')) return
    update(stalls.filter(s => s !== space).map(s => ({ ...s, links: s.links?.filter(id => id !== space.id) })))
    setSelectedId('')
    setAdding(null)
  }
  const counts = (Object.keys(stallClass) as DisplayStatus[]).map((st) => [st, stalls.filter((s) => displayStatus(s) === st).length] as const)
  const patch = (id: string, change: Partial<Stall>) => update(stalls.map(s => s.id === id ? { ...s, ...change } : s))
  const row = (letter: string, from: number) => stalls.filter((s) => !s.kind && s.id[0] === letter && Number(s.id.slice(1)) >= from && Number(s.id.slice(1)) < from + 14)
  const cell = (s: Stall) => <button key={s.id} className={`ds-stall ${s.held ? 'res' : stallClass[s.status]} ${s.id === selected?.id ? 'sel' : ''}`} onClick={() => setSelectedId(s.id)} title={`${s.id} · ${displayStatus(s)}`}>{s.id}{s.held && ' •'}</button>

  return <div className="ds-page">
    <Header eyebrow="Markets & shops › Central Market Plaza" title="Central Market Plaza" description={`Mirpur Road · ${floors.length} floors · ${units.length} units and ${rooms.length} rooms on ${current.name} · Saved in this browser`}
      tabs={['Floor plan', 'List', 'Kanban', 'Calendar']} tab={view} onTab={setView} />
    <section className="ds-card plan-controls">
      <div className="plan-actions">
        <select className="ds-input" aria-label="Floor" value={floor} onChange={e => choose(Number(e.target.value))}>
          {floors.map((f, i) => <option key={f.name} value={i}>{f.name}</option>)}
        </select>
        {(['Floor', 'Unit', 'Room'] as const).map(kind => <button key={kind} className="ds-btn soft" onClick={() => setAdding(kind)}><Plus size={15}/>Add {kind.toLowerCase()}</button>)}
        {!stalls.length && floors.length > 1 && <button className="ds-btn" onClick={() => {
          if (window.confirm('Delete empty floor ' + current.name + '?')) {
            save(floors.filter((_, i) => i !== floor))
            choose(Math.max(0, floor - 1))
          }
        }}>Delete floor</button>}
      </div>
      {adding && <form className="plan-actions" key={adding} onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const id = String(data.get('name')).trim()
        const names = adding === 'Floor' ? floors.map(f => f.name) : stalls.map(s => s.id)
        if (!id || names.some(name => name.toLowerCase() === id.toLowerCase())) {
          ui.toast('Enter a unique name.')
          return
        }
        if (adding === 'Floor') {
          save([...floors, { name: id, spaces: [] }])
          choose(floors.length)
        } else {
          update([...stalls, { id, kind: adding, parent: String(data.get('parent') || '') || undefined,
            status: 'Vacant', tenant: '—', trade: 'Available', balance: 0, ends: '—',
            size: Number(data.get('size')), rent: Number(data.get('rent')) }])
          choose(floor, id)
        }
      }}>
        <label>{adding} name<input autoFocus className="ds-input" name="name" required maxLength={32}/></label>
        {adding !== 'Floor' && <>
          <label>Area (sq ft)<input className="ds-input" name="size" type="number" min="1" required/></label>
          <label>Monthly rent (৳)<input className="ds-input" name="rent" type="number" min="0" defaultValue="0" required/></label>
        </>}
        {adding === 'Room' && <label>Unit<select className="ds-input" name="parent" defaultValue={selected?.kind === 'Room' ? selected.parent : selected?.id}>
          <option value="">Standalone</option>{units.map(u => <option key={u.id}>{u.id}</option>)}
        </select></label>}
        <button className="ds-btn dark">Save {adding.toLowerCase()}</button>
        <button type="button" className="ds-btn" onClick={() => setAdding(null)}>Cancel</button>
      </form>}
    </section>
    <div className="ds-grid ds-grid-plan">
      <div className="ds-stack">
        <div className="ds-plan-bar"><div className="ds-legend big">{counts.map(([st, n]) => <span key={st}><i className={`sw st-${stallClass[st]}`} />{st} · {n}</span>)}</div>
        </div>
        {view === 'Floor plan' && <section className="ds-card ds-plan" key={floor}>
          {!stalls.length && <p>Add a unit or room to start planning this floor.</p>}
          <div className="plan-spaces">{stalls.filter(s => s.kind).map(s =>
            <button key={s.id} aria-pressed={s.id === selected?.id} onClick={() => setSelectedId(s.id)}>
              <small>{s.kind}{s.parent && ' · ' + s.parent}</small>
              <strong>{s.id}</strong>
              <small>{s.held ? 'On hold' : s.status} · {s.size} sq ft</small>
              {!!s.links?.length && <small>Connected to {s.links.join(', ')}</small>}
            </button>)}</div>
          {stalls.some(s => !s.kind) && <>
          <div className="ds-stall-row">{row('A', 1).map(cell)}</div>
          <div className="ds-walkway">Walkway</div>
          <div className="ds-stall-row">{row('B', 1).map(cell)}</div>
          <div className="ds-stall-row">{row('B', 15).map(cell)}</div>
          <div className="ds-walkway split"><span>◂ Main entrance</span><span>Walkway</span><span>Lifts · stairs ▸</span></div>
          <div className="ds-stall-row">{row('C', 1).map(cell)}</div>
          </>}
        </section>}
        {view === 'List' && <Panel flush><table className="ds-table"><thead><tr><th>Space</th><th>Tenant</th><th>Trade</th><th className="r">Rent</th><th className="r">Balance</th><th>Status</th></tr></thead>
          <tbody>{stalls.map((s) => <tr key={s.id} className={`clickable ${s.id === selected?.id ? 'sel' : ''}`} onClick={() => setSelectedId(s.id)}><td><b>{s.id}{s.held && " · On hold"}</b></td><td>{s.tenant}</td><td>{s.trade}</td><td className="r">{taka(s.rent)}</td><td className={`r ${s.balance ? 'text-red' : ''}`}>{taka(s.balance)}</td><td><Pill tone={stallTone[displayStatus(s)]}>{displayStatus(s)}</Pill></td></tr>)}</tbody></table></Panel>}
        {view === 'Kanban' && <div className="ds-kanban five" style={{ gridTemplateColumns: "repeat(6, minmax(145px, 1fr))", overflowX: "auto" }}>{(Object.keys(stallClass) as DisplayStatus[]).map((st) => <div className="ds-col" key={st}><div className="ds-col-h"><i className={`sw st-${stallClass[st]}`} />{st}<span>{stalls.filter((s) => displayStatus(s) === st).length}</span></div>
          {stalls.filter((s) => displayStatus(s) === st).map((s) => <button key={s.id} className="ds-card ds-mini-card" onClick={() => setSelectedId(s.id)}><b>{s.id}{s.held && " · On hold"}</b><small>{s.tenant}</small></button>)}</div>)}</div>}
        {view === 'Calendar' && <Panel title="Lease ends by month">{['Jan 2027', 'Mar 2027', 'Jun 2027', 'Dec 2027'].map((m) => <div key={m} className="ds-month-group"><b>{m}</b><div className="ds-chips left">{stalls.filter((s) => s.ends === m && s.status !== 'Vacant').map((s) => <button key={s.id} className="ds-chip" onClick={() => setSelectedId(s.id)}>{s.id} · {s.tenant}</button>)}</div></div>)}</Panel>}
      </div>
      {selected && <aside className="ds-card ds-panel ds-stall-panel" key={floor + ":" + selected.id}>
        <div className="ds-unit-head"><span className="ds-unit-code">{selected.id.slice(0, 4)}</span><div className="grow"><h2>{selected.kind ?? 'Stall'} {selected.id}</h2><small>{current.name} · {selected.size} sq ft</small></div><Pill tone={stallTone[displayStatus(selected)]}>{displayStatus(selected)}</Pill></div>
        <Summary rows={[['Tenant', selected.tenant], ['Trade', selected.trade], ['Monthly rent', taka(selected.rent)], ['Balance due', taka(selected.balance), selected.balance ? 'red' : 'green'], ['Lease ends', selected.status === 'Vacant' ? '—' : selected.ends]]} />
        <div className="plan-details">
          {selected.kind === 'Room' ? <>
            <label>Belongs to<select className="ds-input" value={selected.parent ?? ''} onChange={e => patch(selected.id, { parent: e.target.value || undefined })}>
              <option value="">Standalone</option>{units.map(u => <option key={u.id}>{u.id}</option>)}
            </select></label>
            <label>Attach room<select className="ds-input" value="" onChange={e => connect(selected.id, e.target.value, true)}>
              <option value="" disabled>Choose another room</option>
              {rooms.filter(r => r !== selected && !selected.links?.includes(r.id)).map(r => <option key={r.id}>{r.id}</option>)}
            </select></label>
            {selected.links?.map(id => <div className="plan-actions" key={id}>
              <button className="ds-link" onClick={() => setSelectedId(id)}>{id}</button>
              <button className="ds-btn sm" onClick={() => connect(selected.id, id, false)}>Detach</button>
            </div>)}
          </> : <>
            <button className="ds-btn soft" onClick={() => setAdding('Room')}>Add room to this unit</button>
            {rooms.filter(r => r.parent === selected.id).map(r => <button className="ds-link" key={r.id} onClick={() => setSelectedId(r.id)}>Room · {r.id}</button>)}
          </>}
          {selected.status === 'Vacant' && <>
            <button className="ds-btn" onClick={() => patch(selected.id, { held: !selected.held })}>{selected.held ? 'Release hold' : 'Place on hold'}</button>
            {rooms.some(r => r.parent === selected.id) ? <small>Move or detach rooms before deleting this unit.</small> :
              <button className="ds-btn text-red" onClick={() => remove(selected)}>Delete {selected.kind?.toLowerCase() ?? 'stall'}</button>}
          </>}
        </div>
        {!selected.kind && !selected.held && <>
        <div className="ds-row-btns grid2">
          <button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: `Record payment · Stall ${selected.id}`, fields: ['Amount received (৳)', 'Reference'], submit: 'Post payment', done: `Payment recorded for stall ${selected.id}`, onSubmit: () => patch(selected.id, { balance: 0, status: selected.status === 'Rent overdue' ? 'Occupied' : selected.status }) })}>Record payment</button>
          <button className="ds-btn soft" disabled={selected.status === 'Vacant'} onClick={() => ui.open({ type: 'reminders', tenants: [selected.tenant.replace('Reserved for ', '')], total: selected.balance || selected.rent, place: `Stall ${selected.id}` })}>Send reminder</button>
          <button className="ds-btn soft" onClick={() => navigate('/leases')}>Open lease</button>
          <button className="ds-btn soft" onClick={() => ui.open({ type: 'form', title: `Work order · Stall ${selected.id}`, fields: ['What needs fixing?', 'Assign to'], submit: 'Create work order', done: `Work order created · stall ${selected.id} set to maintenance`, onSubmit: () => patch(selected.id, { status: 'Maintenance' }) })}>Work order</button>
        </div>
        <h3 className="ds-sub">Activity</h3>
        <ul className="ds-timeline">{selected.balance ? <><li><i className="red" />Reminder sent by SMS<small>Yesterday, 09:00</small></li><li><i />December invoice overdue<small>5 Dec</small></li></>
          : selected.status === 'Vacant' ? <><li><i className="green" />Listed on the website<small>3 Dec</small></li><li><i />Previous tenant moved out<small>30 Nov</small></li></>
            : <><li><i className="dark" />December rent paid in full<small>Today, 11:20</small></li><li><i />Invoice generated from lease schedule<small>2 Dec</small></li></>}</ul>
        </>}
      </aside>}
    </div>
  </div>
}

// =====================================================================
// Twin builder
// =====================================================================
export function TwinBuilder() {
  const ui = useUI()
  const [building, setBuilding] = useState('Central Market Plaza')
  const [floors, setFloors] = useState(4)
  const [rows, setRows] = useState(4)
  const [cols, setCols] = useState(6)
  const [voids, setVoids] = useState<string[]>(['1-2', '1-3', '2-2', '2-3'])
  const [version, setVersion] = useState(4)
  const [tool, setTool] = useState('Units')
  const model: IsoFloor[] = useMemo(() => Array.from({ length: floors }, (_, f) => ({
    name: String(f), cells: Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => voids.includes(`${r}-${c}`)
      ? { id: `${f}-${r}-${c}`, color: 'none', void: true }
      : { id: `${f}-${r}-${c}`, label: `${String.fromCharCode(65 + r)}${c + 1}`, color: f === floors - 1 ? '#dfe9fb' : twinColors.occupied, title: `Floor ${f + 1} · ${String.fromCharCode(65 + r)}${c + 1}` })),
  })), [floors, rows, cols, voids])
  const units = floors * (rows * cols - voids.filter((v) => Number(v.split('-')[0]) < rows && Number(v.split('-')[1]) < cols).length)
  const stepper = (label: string, value: number, set: (n: number) => void, min: number, max: number) => <div className="ds-stepper"><span>{label}</span><button className="ds-icon-btn soft" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => set(value - 1)}><Minus size={15} /></button><b>{value}</b><button className="ds-icon-btn soft" aria-label={`More ${label}`} disabled={value >= max} onClick={() => set(value + 1)}><Plus size={15} /></button></div>
  return <div className="ds-page">
    <Header eyebrow="Property" title="Twin builder" description="Draw floors and units once — the twin, floor plans and website stay in sync" tabs={['Units', 'Walkways']} tab={tool} onTab={setTool}
      actions={<button className="ds-btn" onClick={() => ui.toast('Floor plan imported from Central-Plaza-v4.dwg')}><Upload size={16} />Import DWG</button>}
      below={<button className="ds-btn dark" onClick={() => { setVersion((v) => v + 1); ui.toast(`${building} v${version + 1} published · ${units} units`) }}>Publish v{version + 1}</button>} />
    <div className="ds-grid ds-grid-builder">
      <Panel title="Layout">
        <label className="ds-label">Building<select className="ds-input" value={building} onChange={(e) => setBuilding(e.target.value)}>{D.portfolio.map((p) => <option key={p.name}>{p.name}</option>)}</select></label>
        {stepper('Floors', floors, setFloors, 1, 8)}{stepper('Rows', rows, setRows, 2, 6)}{stepper('Units per row', cols, setCols, 2, 8)}
        <p className="ds-muted small">{tool === 'Walkways' ? 'Click units in the model to turn them into walkways or voids, and click again to restore.' : 'Switch to Walkways to carve corridors and atriums.'}</p>
        <Summary rows={[['Rentable units', String(units)], ['Voids & walkways per floor', String(voids.length)], ['Published version', `v${version}`]]} />
      </Panel>
      <section className="ds-card ds-twin-stage builder">
        <IsoTwin floors={model} gap={52} onSelect={tool === 'Walkways' ? (id) => { const key = id.split('-').slice(1).join('-'); setVoids((v) => v.includes(key) ? v.filter((x) => x !== key) : [...v, key]) } : undefined} />
        {tool === 'Walkways' && <div className="ds-legend"><span><i className="sw occupied" />Unit</span><span><i className="sw maint" />Walkway — click to toggle</span></div>}
      </section>
    </div>
  </div>
}

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import * as D from '../data'
import { Header, Panel, Pill, Summary, taka, useUI } from '../kit'

export { BuildingTwin } from './BuildingTwin'
export { TwinBuilder } from './TwinBuilder'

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
          <button className="ds-btn soft" onClick={() => ui.open({ type: 'workOrder', where: `Plaza stall ${selected.id}`, onCreated: () => patch(selected.id, { status: 'Maintenance' }) })}>Work order</button>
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


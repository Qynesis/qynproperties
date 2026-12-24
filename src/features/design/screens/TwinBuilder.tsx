import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowUpDown, Building, CheckCircle2, Copy, Eraser, Footprints, History, Layers, MousePointer2, Paintbrush, Plus, Redo2, RotateCcw, RotateCw,
  Trash2, Undo2, Upload, XCircle,
} from 'lucide-react'
import * as D from '../data'
import { Header, Pill, taka, useUI } from '../kit'
import { IsoTwin, type IsoFloor } from '../IsoTwin'
import '../twin.css'

// ---------- model ----------
const unitTypes = ['Shop', 'Flat', 'Office', 'Storage', 'Food court'] as const
type UnitType = typeof unitTypes[number]
type Kind = 'unit' | 'walkway' | 'core' | 'void'
type Cell = { kind: Kind; type: UnitType; name: string; area: number; rooms: number; rent: number }
type Floor = { name: string; cells: Record<string, Cell> }
type Plan = { building: string; rows: number; cols: number; defaultType: UnitType; floors: Floor[] }
type Version = { v: number; at: string; note: string; units: number; area: number; plan: Plan }
type Saved = { plan: Plan; published: Version[] }
type Tool = 'Select' | 'Unit' | 'Walkway' | 'Lift & stairs' | 'Empty'

const typeDefaults: Record<UnitType, { area: number; rooms: number; rent: number; color: string }> = {
  Shop: { area: 140, rooms: 4, rent: 22000, color: '#dbe7fd' }, Flat: { area: 1350, rooms: 8, rent: 80000, color: '#d9f2e1' },
  Office: { area: 900, rooms: 4, rent: 60000, color: '#e9e1fc' }, Storage: { area: 60, rooms: 1, rent: 6000, color: '#f3e9d6' },
  'Food court': { area: 220, rooms: 2, rent: 30000, color: '#fde2d4' },
}
const kindColor = { walkway: '#f3f3f5', core: '#1d1d1f' }
const key = (r: number, c: number) => `${r}-${c}`
const code = (r: number, c: number) => `${String.fromCharCode(65 + r)}${c + 1}`
const unitCell = (type: UnitType, r: number, c: number): Cell => ({ kind: 'unit', type, name: code(r, c), ...typeDefaults[type] })
const blank = (kind: Kind, r: number, c: number, type: UnitType): Cell => ({ ...unitCell(type, r, c), kind })

function cellOf(plan: Plan, f: number, r: number, c: number): Cell {
  return plan.floors[f]?.cells[key(r, c)] ?? unitCell(plan.defaultType, r, c)
}
function floorName(i: number, type: UnitType) { return type === 'Flat' || type === 'Office' ? `Floor ${i + 1}` : i === 0 ? 'Ground' : `${i === 1 ? '1st' : i === 2 ? '2nd' : i === 3 ? '3rd' : i + 'th'} floor` }

const templates: Record<string, () => Plan> = {
  'Shopping mall': () => build('Central Market Plaza', 4, 4, 6, 'Shop', (r, c) => (r === 1 || r === 2) && (c === 2 || c === 3) ? 'walkway' : r === 0 && c === 0 ? 'core' : 'unit'),
  'Residential tower': () => build('Lakeview Residence', 8, 3, 3, 'Flat', (r, c) => r === 1 && c === 1 ? 'core' : 'unit'),
  'Office block': () => build('Gulshan Office Park', 6, 3, 5, 'Office', (r, c) => r === 1 && c === 2 ? 'core' : r === 1 ? 'walkway' : 'unit'),
}
function build(building: string, floors: number, rows: number, cols: number, type: UnitType, kind: (r: number, c: number) => Kind): Plan {
  return {
    building, rows, cols, defaultType: type,
    floors: Array.from({ length: floors }, (_, f) => ({
      name: floorName(f, type),
      cells: Object.fromEntries(Array.from({ length: rows * cols }, (_, i) => { const r = Math.floor(i / cols), c = i % cols; return [key(r, c), blank(kind(r, c), r, c, type)] })),
    })),
  }
}

function stats(plan: Plan) {
  const units: Cell[] = []; let walk = 0, cores = 0
  plan.floors.forEach((_, f) => { for (let r = 0; r < plan.rows; r++) for (let c = 0; c < plan.cols; c++) { const x = cellOf(plan, f, r, c); if (x.kind === 'unit') units.push(x); else if (x.kind === 'walkway') walk++; else if (x.kind === 'core') cores++ } })
  const byType = Object.fromEntries(unitTypes.map((t) => [t, units.filter((u) => u.type === t).length])) as Record<UnitType, number>
  return { units: units.length, area: units.reduce((s, u) => s + u.area, 0), rent: units.reduce((s, u) => s + u.rent, 0), rooms: units.reduce((s, u) => s + u.rooms, 0), walk, cores, byType }
}

type Check = { level: 'error' | 'warn' | 'ok'; text: string }
function validate(plan: Plan): Check[] {
  const out: Check[] = []
  plan.floors.forEach((fl, f) => {
    const cells: [number, number, Cell][] = []
    for (let r = 0; r < plan.rows; r++) for (let c = 0; c < plan.cols; c++) cells.push([r, c, cellOf(plan, f, r, c)])
    const units = cells.filter(([, , x]) => x.kind === 'unit')
    if (!units.length) out.push({ level: 'error', text: `${fl.name} has no rentable units` })
    if (!cells.some(([, , x]) => x.kind === 'core')) out.push({ level: 'warn', text: `${fl.name} has no lift or stairs` })
    const names = units.map(([, , x]) => x.name.trim().toLowerCase())
    const dup = names.filter((n, i) => names.indexOf(n) !== i)
    if (dup.length) out.push({ level: 'error', text: `${fl.name}: duplicate unit names (${[...new Set(dup)].join(', ').toUpperCase()})` })
    const bad = units.filter(([, , x]) => !x.name.trim() || x.area <= 0)
    if (bad.length) out.push({ level: 'error', text: `${fl.name}: ${bad.length} unit(s) without a name or area` })
    const noAccess = units.filter(([r, c]) => {
      if (r === 0 || c === 0 || r === plan.rows - 1 || c === plan.cols - 1) return false
      return ![[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([a, b]) => { const k = cellOf(plan, f, a!, b!).kind; return k === 'walkway' || k === 'core' })
    })
    if (noAccess.length) out.push({ level: 'warn', text: `${fl.name}: ${noAccess.map(([r, c]) => code(r, c)).join(', ')} can't be reached — no walkway, lift or outside wall next to it` })
  })
  if (!out.length) out.push({ level: 'ok', text: 'Every floor has units, access and unique names' })
  return out
}

function diff(a: Plan | undefined, b: Plan) {
  if (!a) return { added: stats(b).units, removed: 0, changed: 0 }
  let added = 0, removed = 0, changed = 0
  const floors = Math.max(a.floors.length, b.floors.length), rows = Math.max(a.rows, b.rows), cols = Math.max(a.cols, b.cols)
  for (let f = 0; f < floors; f++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const inA = f < a.floors.length && r < a.rows && c < a.cols, inB = f < b.floors.length && r < b.rows && c < b.cols
    const x = inA ? cellOf(a, f, r, c) : null, y = inB ? cellOf(b, f, r, c) : null
    const ux = x?.kind === 'unit', uy = y?.kind === 'unit'
    if (!ux && uy) added++; else if (ux && !uy) removed++; else if (ux && uy && JSON.stringify(x) !== JSON.stringify(y)) changed++
  }
  return { added, removed, changed }
}

const storeKey = 'qynesis:twin-builder:v2'
function load(): Saved {
  try { const s = JSON.parse(localStorage.getItem(storeKey) ?? 'null'); if (s?.plan?.floors?.length) return s } catch { /* ignore */ }
  const plan = templates['Shopping mall']!()
  return { plan, published: [{ v: 4, at: '2 Dec 2026', note: 'Imported from Central-Plaza-v4.dwg', units: stats(plan).units, area: stats(plan).area, plan }] }
}

// =====================================================================
// Twin builder
// =====================================================================
export function TwinBuilder() {
  const ui = useUI()
  const [saved] = useState(load)
  const [plan, setPlan] = useState(saved.plan)
  const [published, setPublished] = useState(saved.published)
  const [past, setPast] = useState<Plan[]>([])
  const [future, setFuture] = useState<Plan[]>([])
  const [mode, setMode] = useState('Draw')
  const [tool, setTool] = useState<Tool>('Select')
  const [paint, setPaint] = useState<UnitType>(plan.defaultType)
  const [scope, setScope] = useState<number | 'all'>('all')
  const [sel, setSel] = useState<{ f: number; r: number; c: number } | null>({ f: 0, r: 0, c: 1 })
  const [rotation, setRotation] = useState(0)
  const [note, setNote] = useState('')
  const [savedAt, setSavedAt] = useState<string>('')

  useEffect(() => {
    try { localStorage.setItem(storeKey, JSON.stringify({ plan, published })); setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) } catch { /* storage unavailable */ }
  }, [plan, published])

  function commit(next: Plan) { setPast((p) => [...p.slice(-49), plan]); setFuture([]); setPlan(next) }
  function undo() { const prev = past[past.length - 1]; if (!prev) return; setPast((p) => p.slice(0, -1)); setFuture((f) => [plan, ...f]); setPlan(prev) }
  function redo() { const next = future[0]; if (!next) return; setFuture((f) => f.slice(1)); setPast((p) => [...p, plan]); setPlan(next) }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input,textarea,select')) return
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } else if (e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  })

  const setCells = (targets: number[], r: number, c: number, fn: (x: Cell) => Cell) => commit({ ...plan, floors: plan.floors.map((fl, f) => targets.includes(f) ? { ...fl, cells: { ...fl.cells, [key(r, c)]: fn(cellOf(plan, f, r, c)) } } : fl) })
  function click(id: string) {
    const [f, r, c] = id.split('-').map(Number) as [number, number, number]
    const targets = scope === 'all' ? plan.floors.map((_, i) => i) : [f]
    if (tool === 'Select') { setSel({ f, r, c }); return }
    const kind: Kind = tool === 'Unit' ? 'unit' : tool === 'Walkway' ? 'walkway' : tool === 'Lift & stairs' ? 'core' : 'void'
    setCells(targets, r, c, (x) => kind === 'unit' ? (x.kind === 'unit' && x.type === paint ? x : { ...unitCell(paint, r, c), name: x.name || code(r, c) }) : { ...x, kind })
    setSel({ f, r, c })
  }
  function resize(change: Partial<Pick<Plan, 'rows' | 'cols'>> & { floors?: number }) {
    let next = { ...plan, ...('rows' in change ? { rows: change.rows! } : {}), ...('cols' in change ? { cols: change.cols! } : {}) }
    if (change.floors !== undefined) {
      const n = change.floors
      next = { ...next, floors: n > plan.floors.length ? [...plan.floors, { name: floorName(plan.floors.length, plan.defaultType), cells: { ...plan.floors[plan.floors.length - 1]!.cells } }] : plan.floors.slice(0, n) }
      if (typeof scope === 'number' && scope >= n) setScope('all')
    }
    commit(next)
  }
  function applyTemplate(name: string) {
    if (!confirm(`Replace the current layout with the ${name} template? You can undo this.`)) return
    const t = templates[name]!()
    commit(t); setPaint(t.defaultType); setScope('all'); setSel(null); ui.toast(`${name} template loaded`)
  }

  const model: IsoFloor[] = useMemo(() => {
    const floors = scope === 'all' ? plan.floors.map((_, i) => i) : [scope]
    return floors.map((f) => ({
      name: plan.floors[f]!.name,
      cells: Array.from({ length: plan.rows }, (_, r) => Array.from({ length: plan.cols }, (_, c) => {
        const x = cellOf(plan, f, r, c), id = `${f}-${r}-${c}`
        if (x.kind === 'void') return { id, color: 'none', void: true }
        if (x.kind === 'walkway') return { id, color: kindColor.walkway, outline: true, label: '·', title: `${plan.floors[f]!.name} · walkway ${code(r, c)}` }
        if (x.kind === 'core') return { id, color: kindColor.core, label: 'Lift', title: `${plan.floors[f]!.name} · lift & stairs` }
        return { id, color: typeDefaults[x.type].color, label: x.name.slice(0, 5), title: `${plan.floors[f]!.name} · ${x.type} ${x.name} · ${x.area} sq ft` }
      })),
    }))
  }, [plan, scope])

  const s = stats(plan)
  const checks = validate(plan)
  const errors = checks.filter((c) => c.level === 'error').length
  const last = published[0]
  const changes = diff(last?.plan, plan)
  const selCell = sel && sel.f < plan.floors.length && sel.r < plan.rows && sel.c < plan.cols ? cellOf(plan, sel.f, sel.r, sel.c) : null
  const editSel = (change: Partial<Cell>, allFloors = false) => sel && setCells(allFloors ? plan.floors.map((_, i) => i) : [sel.f], sel.r, sel.c, (x) => ({ ...x, ...change }))
  const stepper = (label: string, value: number, set: (n: number) => void, min: number, max: number) => <div className="ds-stepper"><span>{label}</span><button className="ds-icon-btn soft" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => set(value - 1)}>−</button><b>{value}</b><button className="ds-icon-btn soft" aria-label={`More ${label}`} disabled={value >= max} onClick={() => set(value + 1)}>+</button></div>
  const tools: [Tool, typeof Paintbrush, string][] = [['Select', MousePointer2, 'Click a unit to edit its details'], ['Unit', Paintbrush, 'Paint units of the chosen type'], ['Walkway', Footprints, 'Corridors & atriums'], ['Lift & stairs', ArrowUpDown, 'Vertical access'], ['Empty', Eraser, 'Remove — leaves an open void']]

  function publish() {
    if (errors) { ui.toast('Fix the errors before publishing'); setMode('Publish'); return }
    const v = (last?.v ?? 0) + 1
    setPublished([{ v, at: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), note: note.trim() || `${changes.added} added · ${changes.removed} removed · ${changes.changed} changed`, units: s.units, area: s.area, plan }, ...published].slice(0, 12))
    setNote(''); ui.toast(`${plan.building} v${v} published · ${s.units} units — twin, floor plans and website updated`)
  }

  return <div className="ds-page">
    <Header eyebrow="Property" title="Twin builder" description="Draw floors and units once — the building twin, floor plans and website stay in sync"
      tabs={['Draw', 'Floors', 'Publish']} tab={mode} onTab={setMode}
      actions={<><button className="ds-icon-btn soft" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!past.length} onClick={undo}><Undo2 size={17} /></button>
        <button className="ds-icon-btn soft" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!future.length} onClick={redo}><Redo2 size={17} /></button>
        <button className="ds-btn" onClick={() => ui.toast('Floor plan imported from Central-Plaza-v4.dwg')}><Upload size={16} />Import DWG</button>
        <button className="ds-btn dark" onClick={publish}>Publish v{(last?.v ?? 0) + 1}</button></>} />

    <ol className="tb-steps">{[['Shape', 'Floors, rows and columns'], ['Draw', 'Paint units, walkways, lifts'], ['Describe', 'Name, size, rooms, rent'], ['Publish', errors ? `${errors} issue${errors > 1 ? 's' : ''} to fix` : 'Ready to go live']].map(([t, d], i) => <li key={t} className={i === 3 && errors ? 'warn' : ''}><b>{i + 1}</b><span><strong>{t}</strong><small>{d}</small></span></li>)}</ol>

    {mode === 'Draw' && <div className="tb-grid">
      <section className="ds-card ds-panel tb-side">
        <h2>Layout</h2>
        <label className="ds-label">Building<select className="ds-input" value={plan.building} onChange={(e) => commit({ ...plan, building: e.target.value })}>{[...new Set([plan.building, ...D.portfolio.map((p) => p.name)])].map((n) => <option key={n}>{n}</option>)}</select></label>
        <div className="tb-templates"><small className="ds-muted">Start from a template</small>{Object.keys(templates).map((t) => <button key={t} className="ds-chip" onClick={() => applyTemplate(t)}><Building size={13} />{t}</button>)}</div>
        {stepper('Floors', plan.floors.length, (n) => resize({ floors: n }), 1, 12)}{stepper('Rows', plan.rows, (n) => resize({ rows: n }), 1, 8)}{stepper('Units per row', plan.cols, (n) => resize({ cols: n }), 1, 10)}
        <label className="ds-label">Edit on<select className="ds-input" value={String(scope)} onChange={(e) => setScope(e.target.value === 'all' ? 'all' : Number(e.target.value))}><option value="all">All floors at once</option>{plan.floors.map((f, i) => <option key={i} value={i}>{f.name} only</option>)}</select></label>
        <div className="tb-stats">
          <div><small>Rentable units</small><b>{s.units}</b></div><div><small>Rooms</small><b>{s.rooms}</b></div>
          <div><small>Area</small><b>{s.area.toLocaleString('en-IN')}<em> sq ft</em></b></div><div><small>Rent potential</small><b>{taka(s.rent)}</b></div>
        </div>
        <div className="tb-types">{unitTypes.filter((t) => s.byType[t]).map((t) => <span key={t}><i style={{ background: typeDefaults[t].color }} />{t} · {s.byType[t]}</span>)}<span><i style={{ background: kindColor.walkway, boxShadow: 'inset 0 0 0 1px #ccc' }} />Walkway · {s.walk}</span><span><i style={{ background: kindColor.core }} />Lift · {s.cores}</span></div>
        <small className="ds-muted">Draft saved in this browser{savedAt && ` · ${savedAt}`}</small>
      </section>

      <section className="ds-card tb-stage">
        <div className="tb-tools" role="toolbar" aria-label="Drawing tools">{tools.map(([t, I, hint]) => <button key={t} title={hint} aria-pressed={tool === t} className={tool === t ? 'on' : ''} onClick={() => setTool(t)}><I size={16} />{t}</button>)}
</div>
        {tool === 'Unit' && <div className="tb-paint">{unitTypes.map((t) => <button key={t} aria-pressed={paint === t} className={paint === t ? 'on' : ''} onClick={() => setPaint(t)}><i style={{ background: typeDefaults[t].color }} />{t}</button>)}</div>}
        <div className="tb-hintrow"><p className="tb-hint">{tools.find(([t]) => t === tool)![2]}{tool !== 'Select' && ` — applies to ${scope === 'all' ? 'every floor' : plan.floors[scope]!.name}`}. Ctrl+Z undoes.</p>
          <button className="ds-icon-btn soft" aria-label="Rotate left" onClick={() => setRotation((r) => r - 1)}><RotateCcw size={16} /></button><button className="ds-icon-btn soft" aria-label="Rotate right" onClick={() => setRotation((r) => r + 1)}><RotateCw size={16} /></button></div>
        <div className="tb-canvas"><IsoTwin key={`${scope}-${plan.rows}-${plan.cols}`} floors={model} gap={scope === 'all' ? Math.max(30, 62 - plan.floors.length * 4) : 0} rotation={rotation} onSelect={click} selected={sel ? `${sel.f}-${sel.r}-${sel.c}` : undefined} /></div>
      </section>

      <section className="ds-card ds-panel tb-side">
        {selCell && sel ? <>
          <div className="tb-sel-head"><span className="ds-unit-code" style={{ background: selCell.kind === 'unit' ? typeDefaults[selCell.type].color : selCell.kind === 'core' ? '#1d1d1f' : '#f3f3f5', color: selCell.kind === 'core' ? '#fff' : undefined }}>{code(sel.r, sel.c)}</span>
            <div><h2>{selCell.kind === 'unit' ? `${selCell.type} ${selCell.name}` : selCell.kind === 'walkway' ? 'Walkway' : selCell.kind === 'core' ? 'Lift & stairs' : 'Empty void'}</h2><small className="ds-muted">{plan.floors[sel.f]!.name} · row {String.fromCharCode(65 + sel.r)}, position {sel.c + 1}</small></div></div>
          <div className="tw-seg small">{(['unit', 'walkway', 'core', 'void'] as const).map((k) => <button key={k} className={selCell.kind === k ? 'on' : ''} onClick={() => editSel({ kind: k })}>{k === 'unit' ? 'Unit' : k === 'walkway' ? 'Walkway' : k === 'core' ? 'Lift' : 'Empty'}</button>)}</div>
          {selCell.kind === 'unit' && <div className="tb-fields">
            <label className="ds-label">Name<input className="ds-input" value={selCell.name} maxLength={12} onChange={(e) => editSel({ name: e.target.value })} /></label>
            <label className="ds-label">Type<select className="ds-input" value={selCell.type} onChange={(e) => { const t = e.target.value as UnitType; editSel({ type: t, area: typeDefaults[t].area, rooms: typeDefaults[t].rooms, rent: typeDefaults[t].rent }) }}>{unitTypes.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="ds-label">Area (sq ft)<input className="ds-input" type="number" min={1} value={selCell.area} onChange={(e) => editSel({ area: Number(e.target.value) })} /></label>
            <label className="ds-label">Rooms<input className="ds-input" type="number" min={1} max={20} value={selCell.rooms} onChange={(e) => editSel({ rooms: Number(e.target.value) })} /></label>
            <label className="ds-label full">Asking rent (৳ / month)<input className="ds-input" type="number" min={0} step={500} value={selCell.rent} onChange={(e) => editSel({ rent: Number(e.target.value) })} /></label>
          </div>}
          {plan.floors.length > 1 && <button className="ds-btn soft" onClick={() => { editSel(selCell, true); ui.toast(`${code(sel.r, sel.c)} copied to all ${plan.floors.length} floors`) }}><Copy size={14} />Same on every floor</button>}
        </> : <div className="tb-empty"><MousePointer2 size={22} /><b>Nothing selected</b><small>Choose the Select tool and click a unit in the model to name it, set its size, rooms and rent.</small></div>}
      </section>
    </div>}

    {mode === 'Floors' && <section className="ds-card tb-floors">
      <header><h2><Layers size={18} /> Floors · {plan.floors.length}</h2><button className="ds-btn dark sm" onClick={() => resize({ floors: plan.floors.length + 1 })}><Plus size={14} />Add floor on top</button></header>
      <ul>{plan.floors.map((fl, f) => { const units = Array.from({ length: plan.rows * plan.cols }, (_, i) => cellOf(plan, f, Math.floor(i / plan.cols), i % plan.cols)).filter((x) => x.kind === 'unit'); return <li key={f}>
        <span className="tb-level">{f + 1}</span>
        <input className="ds-input" value={fl.name} aria-label={`Name of floor ${f + 1}`} onChange={(e) => commit({ ...plan, floors: plan.floors.map((x, i) => i === f ? { ...x, name: e.target.value } : x) })} />
        <span className="ds-muted small">{units.length} units · {units.reduce((s, u) => s + u.area, 0).toLocaleString('en-IN')} sq ft</span>
        <button className="ds-btn sm" onClick={() => { setScope(f); setMode('Draw') }}>Edit</button>
        <button className="ds-btn sm" title="Copy this floor's layout to every other floor" onClick={() => { commit({ ...plan, floors: plan.floors.map((x) => ({ ...x, cells: { ...fl.cells } })) }); ui.toast(`${fl.name} layout copied to all floors`) }}><Copy size={13} />Copy to all</button>
        <button className="ds-icon-btn soft" aria-label={`Delete ${fl.name}`} disabled={plan.floors.length === 1} onClick={() => { if (confirm(`Delete ${fl.name}? You can undo this.`)) { commit({ ...plan, floors: plan.floors.filter((_, i) => i !== f) }); setScope('all') } }}><Trash2 size={14} /></button>
      </li> }).reverse()}</ul>
    </section>}

    {mode === 'Publish' && <div className="tb-pub">
      <section className="ds-card ds-panel">
        <h2>Before you publish</h2>
        <ul className="tb-checks">{checks.map((c, i) => <li key={i} className={c.level}>{c.level === 'error' ? <XCircle size={16} /> : c.level === 'warn' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}<span>{c.text}</span></li>)}</ul>
        <h3 className="ds-sub">Changes since v{last?.v ?? 0}</h3>
        <div className="tb-diff"><span className="add">+{changes.added}<small>units added</small></span><span className="rem">−{changes.removed}<small>removed</small></span><span>{changes.changed}<small>changed</small></span></div>
        <label className="ds-label">What changed?<input className="ds-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Split B2 into two kiosks" /></label>
        <button className="ds-btn dark" disabled={!!errors} onClick={publish}>Publish v{(last?.v ?? 0) + 1}</button>
        {errors > 0 && <small className="text-red">{errors} error{errors > 1 ? 's' : ''} must be fixed first. Warnings are fine.</small>}
      </section>
      <section className="ds-card ds-panel">
        <h2><History size={17} /> Version history</h2>
        <ul className="tb-versions">{published.map((v, i) => <li key={v.v}><b>v{v.v}</b><span><strong>{v.note}</strong><small>{v.at} · {v.units} units · {v.area.toLocaleString('en-IN')} sq ft</small></span>
          {i === 0 ? <Pill tone="green">Live</Pill> : <button className="ds-btn sm" onClick={() => { commit(v.plan); ui.toast(`Draft restored from v${v.v} — publish to make it live`) }}>Restore</button>}</li>)}</ul>
      </section>
    </div>}
  </div>
}

import { useState } from 'react'
import { ArrowRight, Box, Layers, RotateCw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Screen } from '../../app/navigation'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge, PageHeading } from '../../shared/ui/Primitives'
import { buildings } from '../dashboard/portfolio'
import { allows } from '../session/accounts'
import { useSession } from '../session/session'
import { BuildingCanvas } from './BuildingCanvas'
import { useSectionSnapshot } from '../copilot/sectionContext'

const layers = ['occupancy', 'rent', 'lease'] as const
const cellKinds = ['Unit', 'Corridor', 'Lift', 'Open'] as const
type CellKind = typeof cellKinds[number]
type Grid = Record<string, CellKind>

function validGrid(value: unknown): value is Grid {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((kind) => cellKinds.includes(kind))
}

function TwinBuilder({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const [grid, setGrid] = useState(() => readLocal('twin-draft', {}, validGrid))
  const [floor, setFloor] = useState(1)
  const [kind, setKind] = useState<CellKind>('Unit')
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState('')
  const editedCells = Object.keys(grid).filter((cell) => cell.startsWith(floor + '-')).length
  useSectionSnapshot(screen.key, 'Greenfield Business Park · Floor ' + floor + ' · ' + editedCells + ' of 24 cells configured in the current draft · Selected cell type: ' + kind)
  return <div className="feature-page page-enter">
    <PageHeading title={screen.title} description="Configure a sample floor layout for Greenfield Business Park." actions={account.canEdit && <><button className="button secondary" onClick={() => { writeLocal('twin-draft', grid); setNotice('Draft saved.') }}>Save draft</button><button className="button primary" onClick={() => setConfirm(true)}>Publish layout</button></>} />
    {notice && <p className="inline-notice" role="status">{notice}</p>}
    <div className="feature-grid"><section className="card feature-card"><div className="card-heading"><div><h2>Floor layout</h2><p>Select a cell type, then choose a cell.</p></div><select value={floor} onChange={(event) => setFloor(Number(event.target.value))} aria-label="Edit floor">{Array.from({ length: 8 }, (_, index) => <option key={index} value={index + 1}>Floor {index + 1}</option>)}</select></div>
      <div className="related-links">{cellKinds.map((cell) => <button key={cell} disabled={!account.canEdit} aria-pressed={cell === kind} className={'button ' + (cell === kind ? 'primary' : 'secondary')} onClick={() => setKind(cell)}>{cell}</button>)}</div><div className="unit-grid">{Array.from({ length: 24 }, (_, index) => {
        const id = floor + '-' + index
        const type = grid[id] ?? 'Open'
        return <button className="unit-cell" disabled={!account.canEdit} data-status={type === 'Open' ? 'Vacant' : type === 'Unit' ? 'Occupied' : 'Reserved'} key={id} aria-label={'Cell ' + (index + 1) + ', ' + type} onClick={() => { setGrid({ ...grid, [id]: kind }); setNotice('') }}>{type}</button>
      })}</div></section><section className="card feature-card"><h2>Building preview</h2><div className="twin-scene large-scene"><BuildingCanvas activeFloor={floor} /></div></section></div>
    {confirm && <Dialog title="Publish the building layout?" onClose={() => setConfirm(false)}><p className="muted">The floor plans screen will use this saved layout.</p><div className="dialog-actions"><button className="button secondary" onClick={() => setConfirm(false)}>Cancel</button><button className="button primary" onClick={() => { writeLocal('twin-draft', grid); writeLocal('twin-published', grid); setConfirm(false); setNotice('Building layout published.') }}>Publish layout</button></div></Dialog>}
  </div>
}

function BuildingExplorer({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const [params, setParams] = useSearchParams()
  const building = buildings.find((item) => item.id === params.get('building')) ?? buildings[0]
  const [floor, setFloor] = useState<number>(building.floors)
  const [rotation, setRotation] = useState(0)
  const [layer, setLayer] = useState<(typeof layers)[number]>('occupancy')
  const [unit, setUnit] = useState<{ label: string; status: string } | null>(null)
  const published = screen.key === 'floor-plans' && building.id === 'greenfield' ? readLocal('twin-published', {}, validGrid) : {}
  const cells = Array.from({ length: Object.keys(published).length ? 24 : 12 }, (_, index) => {
    const label = 'Unit ' + floor + String(index + 1).padStart(2, '0')
    const status = published[floor + '-' + index] ?? (layer === 'rent' ? index % 7 === 0 ? 'Overdue' : 'Paid' : layer === 'lease' ? index % 6 === 0 ? 'Expiring' : 'Active' : index % 5 === 0 ? 'Vacant' : index % 8 === 0 ? 'Reserved' : 'Occupied')
    return { label, status }
  })
  const counts = [...new Set(cells.map((cell) => cell.status))].map((status) => status + ' ' + cells.filter((cell) => cell.status === status).length)
  useSectionSnapshot(screen.key, [building.name, 'Floor ' + floor, layer + ' layer', ...counts].join(' · '))

  return <div className="feature-page page-enter">
    <PageHeading title={screen.title} description="Explore floors, unit availability, and property status." actions={<>
      {screen.key !== 'floor-plans' && allows(account, 'workspace', 'floor-plans', 'portfolio') && <Link to={'/floor-plans?building=' + building.id} className="button secondary"><Layers size={16} /> Floor plans</Link>}
      {allows(account, 'workspace', 'simulations', 'portfolio') && <Link className="button secondary" to={'/simulations?property=' + (buildings.indexOf(building) + 1)}>Simulate this property <ArrowRight size={16} /></Link>}
      {allows(account, 'workspace', 'twin-builder', 'portfolio') && <Link className="button primary" to="/twin-builder"><Box size={16} /> Twin builder</Link>}
    </>} />
    <div className="feature-grid"><section className="card feature-card"><div className="card-heading"><div><h2>{building.name}</h2><p>{building.location} · {building.type}</p></div><button className="icon-button outline" aria-label="Rotate building" onClick={() => setRotation(rotation + 1)}><RotateCw size={18} /></button></div>
      <div className="related-links"><select aria-label="Select building" value={building.id} onChange={(event) => { const next = buildings.find((item) => item.id === event.target.value) ?? buildings[0]; setParams({ building: next.id }); setFloor(next.floors); setRotation(0) }}>{buildings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><select value={layer} onChange={(event) => setLayer(event.target.value as typeof layer)} aria-label="Status layer">{layers.map((item) => <option key={item} value={item}>{item === 'rent' ? 'Rent status' : item === 'lease' ? 'Lease expiry' : 'Occupancy'}</option>)}</select></div>
      <div className="twin-scene large-scene"><BuildingCanvas floors={building.floors} activeFloor={floor} rotation={rotation} layer={layer} /></div>
    </section><section className="card feature-card"><div className="card-heading"><div><h2>Floor {floor}</h2><p>Select a unit to see its status.</p></div><select value={floor} onChange={(event) => setFloor(Number(event.target.value))} aria-label="Select floor">{Array.from({ length: building.floors }, (_, index) => <option key={index} value={index + 1}>Floor {index + 1}</option>)}</select></div>
      <div className="unit-grid">{cells.map(({ label, status }) => {
        return <button className="unit-cell" key={label} data-status={status} onClick={() => setUnit({ label, status })}>{label}<small>{status}</small></button>
      })}</div>
    </section></div>
    {unit && <Dialog title={unit.label} onClose={() => setUnit(null)}><p className="muted">{building.name} · Floor {floor}</p><Badge tone={['Vacant', 'Paid', 'Active'].includes(unit.status) ? 'success' : unit.status === 'Overdue' ? 'danger' : 'neutral'}>{unit.status}</Badge><div className="dialog-actions"><Link to="/properties" className="text-link">View properties <ArrowRight size={15} /></Link></div></Dialog>}
  </div>
}

export default function Twin({ screen }: { screen: Screen }) {
  return screen.key === 'twin-builder' ? <TwinBuilder screen={screen} /> : <BuildingExplorer screen={screen} />
}

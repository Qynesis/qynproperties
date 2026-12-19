import { useState, type FormEvent } from 'react'
import { ArrowDownToLine, ArrowRight, Building2, Calculator, Landmark, TrendingUp } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { downloadCsv } from '../../shared/lib/download'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { Dialog } from '../../shared/ui/Dialog'
import { EmptyState, PageHeading } from '../../shared/ui/Primitives'
import { useSectionSnapshot } from '../copilot/sectionContext'
import { BuildingCanvas } from '../digital-twin/BuildingCanvas'
import { loadProperties } from '../properties/propertyData'
import { formatAmount } from '../records/recordData'
import { useSession } from '../session/session'
import { baselineCollection, baselineCostShare, projection, validAssumptions, type Assumptions } from './scenario'
import { ScenarioChart } from './ScenarioChart'
import './simulations.css'

type Property = ReturnType<typeof loadProperties>[number]
type SavedScenario = { id: string; property: string; name: string; assumptions: Assumptions }
const presets = [
  { label: 'Baseline', occupancy: 0, rentChange: 0, collection: baselineCollection, costChange: 0 },
  { label: 'Improved leasing', occupancy: 8, rentChange: 5, collection: 98, costChange: 3 },
  { label: 'Collection pressure', occupancy: -10, rentChange: -5, collection: 82, costChange: 12 },
]
const controls = [
  { key: 'occupancy', label: 'Target occupancy', min: 0, max: 100 },
  { key: 'rentChange', label: 'Rent change', min: -20, max: 30 },
  { key: 'collection', label: 'Collection rate', min: 50, max: 100 },
  { key: 'costChange', label: 'Operating cost change', min: -20, max: 50 },
] as const

function validSaved(data: unknown): data is SavedScenario[] {
  return Array.isArray(data) && data.every((row) => row && ['id', 'property', 'name'].every((key) => typeof row[key] === 'string') && validAssumptions(row.assumptions))
}

function Scenario({ property }: { property: Property }) {
  const { account } = useSession()
  const storageKey = 'scenarios:' + account.id
  const baselineOccupancy = property.units ? (property.occupied ?? 0) / property.units * 100 : 0
  const [assumptions, setAssumptions] = useState<Assumptions>({ occupancy: baselineOccupancy, rentChange: 0, collection: baselineCollection, costChange: 0, months: 6 })
  const [selected, setSelected] = useState(1)
  const [saved, setSaved] = useState(() => readLocal(storageKey, [], validSaved))
  const [saveOpen, setSaveOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const ready = property.units > 0 && !!property.occupied && !!property.rent
  const data = projection(property.units, property.occupied ?? 0, property.rent ?? 0, assumptions)
  const current = data[Math.min(selected, assumptions.months) - 1]!
  const difference = data.reduce((sum, row) => sum + row.net - row.base, 0)
  const amount = (value: number) => formatAmount(value, property.currency)
  useSectionSnapshot('simulations', ready ? [property.name, 'Month ' + current.month + ' of ' + assumptions.months, current.occupiedUnits + ' occupied units', amount(current.collections) + ' collected', amount(current.net) + ' net cash', amount(difference) + ' cumulative difference from baseline'].join(' · ') : 'This property needs occupied units and a monthly rent collection amount before a scenario can run.')

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    if (!name) return
    const updated = [{ id: crypto.randomUUID(), property: property.id, name, assumptions }, ...saved]
    setSaved(updated)
    writeLocal(storageKey, updated)
    setSaveOpen(false)
    setNotice('Scenario saved.')
  }

  if (!ready) return <section className="card"><EmptyState title="Add a baseline for this property" description="Enter the occupied units and monthly rent collected in the property record to run a simulation." /><div className="simulation-empty-actions"><Link to="/properties" className="button primary">View properties <ArrowRight size={15} /></Link></div></section>

  return <>
    <div className="simulation-toolbar">
      <div className="related-links" aria-label="Scenario presets">{presets.map((preset) => <button key={preset.label} className="button secondary" onClick={() => setAssumptions({ ...assumptions, occupancy: Math.min(100, Math.max(0, baselineOccupancy + preset.occupancy)), rentChange: preset.rentChange, collection: preset.collection, costChange: preset.costChange })}>{preset.label}</button>)}</div>
      <div className="related-links">
        {saved.some((row) => row.property === property.id) && <select aria-label="Load saved scenario" value="" onChange={(event) => { const scenario = saved.find((row) => row.id === event.target.value); if (scenario) { setAssumptions(scenario.assumptions); setNotice(scenario.name + ' loaded.') } }}><option value="">Load scenario</option>{saved.filter((row) => row.property === property.id).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>}
        <button className="button primary" onClick={() => setSaveOpen(true)}>Save scenario</button>
      </div>
    </div>
    {notice && <p className="inline-notice" role="status">{notice}</p>}
    <div className="simulation-grid">
      <section className="card feature-card simulation-chart-card">
        <div className="card-heading"><div><h2>Projected net cash</h2><p>{property.name} · {property.currency} per month</p></div><span className="icon-tile mint"><TrendingUp size={18} /></span></div>
        <div className="simulation-legend"><span><i /> Scenario</span><span><i /> Baseline</span></div>
        <ScenarioChart points={data} currency={property.currency} selected={current.month} />
        <label className="simulation-month">Inspect month <select value={current.month} onChange={(event) => setSelected(Number(event.target.value))}>{data.map((row) => <option key={row.month} value={row.month}>Month {row.month}</option>)}</select></label>
        <div className="simulation-metrics">
          <div><span>Collected rent</span><strong>{amount(current.collections)}</strong></div><div><span>Operating costs</span><strong>{amount(current.costs)}</strong></div><div><span>Net cash</span><strong>{amount(current.net)}</strong></div><div><span>{assumptions.months}-month difference</span><strong>{amount(difference)}</strong></div>
        </div>
      </section>
      <section className="card feature-card scenario-controls"><div className="card-heading"><div><h2>Assumptions</h2><p>Change inputs to update the projection.</p></div><span className="icon-tile blue"><Calculator size={18} /></span></div>
        <label>Forecast horizon<select value={assumptions.months} onChange={(event) => setAssumptions({ ...assumptions, months: Number(event.target.value) })}>{[3, 6, 12].map((month) => <option key={month} value={month}>{month} months</option>)}</select></label>
        {controls.map(({ key, label, min, max }) => <label className="scenario-range" key={key}><span>{label}<output>{Number(assumptions[key].toFixed(1))}%</output></span><input type="range" min={min} max={max} step="any" value={assumptions[key]} onChange={(event) => setAssumptions({ ...assumptions, [key]: Number(event.target.value) })} /></label>)}
      </section>
      <section className="card feature-card"><div className="card-heading"><div><h2>Occupancy at month {current.month}</h2><p>{current.occupiedUnits} occupied · {property.units - current.occupiedUnits} vacant</p></div><span className="icon-tile sand"><Building2 size={18} /></span></div>
        <div className="twin-scene"><BuildingCanvas floors={Math.min(property.floors, 30)} vacancyRatio={1 - current.occupiedUnits / property.units} /></div>
        <progress className="simulation-occupancy" value={current.occupiedUnits} max={property.units} aria-label="Projected occupied units" />
        <p className="muted">Light green windows illustrate projected vacancy.</p>
        {property.seed && <Link className="text-link" to={'/digital-twin?building=' + property.seed.id}>Inspect building and floors <ArrowRight size={15} /></Link>}
      </section>
      <section className="card feature-card"><div className="card-heading"><div><h2>Model inputs</h2><p>Based on the current property record.</p></div><span className="icon-tile mint"><Landmark size={18} /></span></div>
        <dl className="simulation-facts"><dt>Baseline occupancy</dt><dd>{baselineOccupancy.toFixed(1)}%</dd><dt>Monthly rent collected</dt><dd>{amount(property.rent ?? 0)}</dd><dt>Baseline collection rate</dt><dd>{baselineCollection}% assumed</dd><dt>Baseline operating cost</dt><dd>{Math.round(baselineCostShare * 100)}% of collected rent assumed</dd></dl>
        <p className="muted">Occupancy, rent, and operating cost changes are phased in over the forecast. The chosen collection rate applies from month one. Net cash is collected rent minus operating costs.</p>
      </section>
    </div>
    <section className="card feature-card">
      <div className="card-heading"><div><h2>Monthly projection</h2><p>Compare each month against the fixed baseline.</p></div><button className="button secondary" onClick={() => downloadCsv('qynesis-scenario-' + property.id, [['Month', 'Occupied units', 'Collections', 'Operating costs', 'Net cash', 'Baseline net cash'], ...data.map((row) => [String(row.month), String(row.occupiedUnits), amount(row.collections), amount(row.costs), amount(row.net), amount(row.base)])])}><ArrowDownToLine size={15} /> Export CSV</button></div>
      <div className="table-scroll"><table><thead><tr><th>Month</th><th>Occupied units</th><th>Collections</th><th>Operating costs</th><th>Net cash</th><th>Baseline</th></tr></thead><tbody>{data.map((row) => <tr key={row.month}><th scope="row">Month {row.month}</th><td>{row.occupiedUnits}</td><td>{amount(row.collections)}</td><td>{amount(row.costs)}</td><td>{amount(row.net)}</td><td>{amount(row.base)}</td></tr>)}</tbody></table></div>
    </section>
    {saveOpen && <Dialog title="Save scenario" onClose={() => setSaveOpen(false)}><form className="stack-form" onSubmit={save}><label>Scenario name<input name="name" required maxLength={60} /></label><button className="button primary">Save scenario</button></form></Dialog>}
  </>
}

export default function Simulations() {
  const properties = loadProperties().filter((property) => property.units > 0)
  const [params, setParams] = useSearchParams()
  const property = properties.find((item) => item.id === params.get('property')) ?? properties[0]
  return <div className="feature-page page-enter">
    <PageHeading title="Property simulations" description="Visualize how leasing, rent, collections, and operating costs affect cash flow." actions={property && <select aria-label="Select simulation property" value={property.id} onChange={(event) => setParams({ property: event.target.value })}>{properties.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>} />
    {property ? <Scenario key={property.id} property={property} /> : <EmptyState title="No properties to simulate" description="Add a property with a unit count to create a simulation." />}
  </div>
}

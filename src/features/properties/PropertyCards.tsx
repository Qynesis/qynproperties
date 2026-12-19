import { useState } from 'react'
import { ArrowRight, BarChart3, Building2, Layers, MapPin, Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge } from '../../shared/ui/Primitives'
import { formatAmount } from '../records/recordData'
import { statusTone, type DemoRecord } from '../records/recordCatalog'
import { BuildingCanvas } from '../digital-twin/BuildingCanvas'
import { allows, type Account } from '../session/accounts'
import { propertyProfile } from './propertyData'
import './properties.css'

function PropertyVisual({ property }: { property: ReturnType<typeof propertyProfile> }) {
  return <div className="property-visual">
    {property.photo >= 0 ? <img decoding="async" loading="lazy" alt="" className={'property-photo property-photo-' + property.photo} src="/portfolio-properties.webp" />
      : <BuildingCanvas floors={Math.min(property.floors, 30)} />}
  </div>
}

export function PropertyCards({ rows, account, onEdit }: {
  rows: DemoRecord[]; account: Account; onEdit: (row: DemoRecord) => void
}) {
  const [selected, setSelected] = useState<DemoRecord | null>(null)
  const active = selected && propertyProfile(selected)
  const maySimulate = allows(account, 'workspace', 'simulations', 'portfolio')
  const mayExplore = allows(account, 'workspace', 'twin', 'portfolio')
  return <>
    <div className="property-grid">
      {rows.map((row) => {
        const property = propertyProfile(row)
        const occupancy = property.occupied !== null && property.units ? property.occupied / property.units * 100 : null
        return <article className="card property-card" key={row.id}>
          <div className="property-image"><PropertyVisual property={property} /><Badge tone={statusTone(row.status)}>{row.status}</Badge></div>
          <div className="property-body">
            <span className="property-type">{property.type}</span><h2>{property.name}</h2>
            <p className="property-location"><MapPin size={15} /> {property.location}</p>
            <div className="property-kpis"><div><span>Units</span><strong>{property.units || '—'}</strong></div><div><span>Occupancy</span><strong>{occupancy === null ? '—' : occupancy.toFixed(1) + '%'}</strong></div></div>
            {occupancy !== null && <progress max={100} value={occupancy} aria-label={property.name + ' occupancy'} />}
            <div className="property-actions"><button className="button primary" aria-label={'View ' + property.name} onClick={() => setSelected(row)}>View property <ArrowRight size={15} /></button>
              {maySimulate && property.units > 0 && <Link className="button secondary" to={'/simulations?property=' + encodeURIComponent(property.id)}><BarChart3 size={15} /> Simulate</Link>}
            </div>
          </div>
        </article>
      })}
    </div>
    {selected && active && <Dialog title={active.name} wide onClose={() => setSelected(null)}>
      <PropertyVisual property={active} />
      <p className="property-location"><MapPin size={16} /> {active.address || active.location}</p>
      <div className="property-facts">
        <div><span>Asset class</span><strong>{active.type}</strong></div><div><span>Property code</span><strong>{active.code || '—'}</strong></div>
        <div><span>Units occupied</span><strong>{active.occupied ?? '—'} / {active.units || '—'}</strong></div><div><span>Floors</span><strong>{active.floors}</strong></div>
        <div><span>Managing owner</span><strong>{active.owner || '—'}</strong></div><div><span>Monthly rent collected</span><strong>{active.rent ? formatAmount(active.rent, active.currency) : '—'}</strong></div>
      </div>
      {active.notes && <p>{active.notes}</p>}
      <div className="property-actions">
        {mayExplore && active.seed && <Link className="button secondary" to={'/digital-twin?building=' + active.seed.id}><Building2 size={15} /> Digital twin</Link>}
        {mayExplore && active.seed && <Link className="button secondary" to={'/floor-plans?building=' + active.seed.id}><Layers size={15} /> Floor plans</Link>}
        {account.canEdit && <button className="button primary" onClick={() => { setSelected(null); onEdit(selected) }}><Pencil size={15} /> Edit property</button>}
      </div>
    </Dialog>}
  </>
}

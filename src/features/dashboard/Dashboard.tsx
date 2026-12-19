import { useState } from 'react'
import { ArrowDownRight, ArrowDownToLine, ArrowRight, ArrowUpRight, Box, Building2, CalendarDays, ChevronDown, CircleDollarSign, Expand, FileText, RotateCw, Sparkles, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { downloadCsv } from '../../shared/lib/download'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge, PageHeading } from '../../shared/ui/Primitives'
import { BuildingCanvas } from '../digital-twin/BuildingCanvas'
import { useSectionSnapshot } from '../copilot/sectionContext'
import { useSession } from '../session/session'
import { RevenueChart } from './RevenueChart'
import { activities, buildings, portfolioMetrics, type Period } from './portfolio'
import './dashboard.css'

export default function Dashboard() {
  const { account } = useSession()
  const [period, setPeriod] = useState<Period>('Dec 2026')
  const [buildingId, setBuildingId] = useState<string>(buildings[0].id)
  const [scope, setScope] = useState('all')
  const [rotation, setRotation] = useState(0)
  const [activity, setActivity] = useState<(typeof activities)[number] | null>(null)
  const building = buildings.find((item) => item.id === buildingId) ?? buildings[0]
  const scoped = buildings.find((item) => item.id === scope)
  const totals = portfolioMetrics[period]
  const factor = scoped ? scoped.rent / portfolioMetrics['Dec 2026'].rent : 1
  const rent = totals.rent * factor
  const units = scoped?.units ?? totals.units
  const occupied = scoped ? Math.round(scoped.occupied * totals.occupied / portfolioMetrics['Dec 2026'].occupied) : totals.occupied
  const occupancy = scoped ? occupied / units * 100 : totals.occupancy
  const metrics = [
    { label: 'Rent collected', value: '৳' + (rent / 1e6).toFixed(2) + 'M', change: '12.8%', note: 'vs. previous month', icon: CircleDollarSign, tone: 'mint' },
    { label: 'Occupancy rate', value: occupancy.toFixed(1) + '%', change: '2.1%', note: 'vs. previous month', icon: Building2, tone: 'blue' },
    { label: 'Total units', value: String(units), note: occupied + ' occupied · ' + (units - occupied) + ' vacant', icon: Box, tone: 'violet' },
    { label: 'Open work orders', value: String(scoped ? Math.round(totals.work * scoped.units / totals.units) : totals.work), change: '4 fewer', note: 'vs. previous month', icon: Wrench, tone: 'sand', down: true },
  ]
  useSectionSnapshot('dashboard', [scoped?.name ?? 'All properties', period, ...metrics.map(({ label, value }) => label + ' ' + value)].join(' · '))

  function exportReport() {
    downloadCsv('qynesis-portfolio-' + period.toLowerCase().replace(' ', '-'), [['Metric', 'Value', 'Period', 'Property'], ...metrics.map((metric) => [metric.label, metric.value, period, scoped?.name ?? 'All properties'])])
  }

  return <div className="dashboard page-enter">
    <PageHeading title="Portfolio overview" description="Track your properties, collections, and operations in one place." actions={<>
      <label className="select-control"><CalendarDays size={16} /><select aria-label="Reporting period" value={period} onChange={(event) => setPeriod(event.target.value as Period)}>{Object.keys(portfolioMetrics).map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
      <button className="button primary" onClick={exportReport}><ArrowDownToLine size={16} /> Export report</button>
    </>} />
    <section className="dashboard-hero" aria-label="Workspace briefing">
      <div className="hero-art"><BuildingCanvas view="wireframe" /></div>
      <div className="hero-glow" />
      <div className="hero-content"><span className="hero-label"><Sparkles size={13} /> YOUR WORKSPACE BRIEFING</span><h2>Welcome back, {account.name.split(' ')[0]}.</h2><p>Your portfolio is {occupancy.toFixed(1)}% occupied. See what needs your attention today.</p><Link to="/home" className="button hero-button">Open AI workspace <ArrowRight size={16} /></Link></div>
    </section>
    <section className="portfolio-section" aria-labelledby="portfolio-title">
      <div className="section-heading"><h2 id="portfolio-title">Portfolio snapshot</h2><label className="select-control scope-select"><Building2 size={15} /><select aria-label="Filter by property" value={scope} onChange={(event) => { setScope(event.target.value); if (event.target.value !== 'all') setBuildingId(event.target.value) }}><option value="all">All properties</option>{buildings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown size={14} /></label></div>
      <div className="metric-grid">{metrics.map(({ label, value, change, note, icon: Icon, tone, down }) => <article className="card metric-card" key={label}><div className="metric-top"><span className={'icon-tile ' + tone}><Icon size={17} strokeWidth={1.8} /></span><h3>{label}</h3></div><strong className="metric-value">{value}</strong><div className="metric-foot">{change && period === 'Dec 2026' && !scoped && <span className="metric-change">{down ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{change}</span>}<span>{change && (period !== 'Dec 2026' || scoped) ? period : note}</span></div></article>)}</div>
    </section>
    <div className="dashboard-grid">
      <section className="card twin-card" aria-labelledby="twin-title">
        <div className="card-heading"><div><h2 id="twin-title">Digital twin</h2><p>Explore occupancy across your buildings.</p></div><Link to={'/digital-twin?building=' + buildingId} className="icon-button outline" aria-label="Open full digital twin"><Expand size={17} /></Link></div>
        <div className="twin-tabs" aria-label="Building type">{buildings.map((item) => <button key={item.id} className={buildingId === item.id ? 'active' : ''} aria-pressed={buildingId === item.id} onClick={() => { setBuildingId(item.id); setRotation(0) }}>{item.type}</button>)}</div>
        <div className="twin-scene"><BuildingCanvas floors={building.floors} rotation={rotation} /><div className="twin-scene-caption"><span className="status-dot" /> Occupancy view</div><button className="icon-button twin-rotate" aria-label="Rotate building" onClick={() => setRotation(rotation + 1)}><RotateCw size={16} /></button></div>
        <div className="twin-footer"><div><strong>{building.name}</strong><small>{building.location} · {building.floors} floors</small></div><Link className="text-link" to={'/digital-twin?building=' + buildingId}>Explore <ArrowRight size={15} /></Link></div>
      </section>
      <section className="card revenue-card" aria-labelledby="revenue-title">
        <div className="card-heading"><div><h2 id="revenue-title">Rent collections</h2><p>Actual collections against your monthly target.</p></div><Link to="/reports" className="icon-button outline" aria-label="Open collections reports"><ArrowUpRight size={18} /></Link></div>
        <div className="revenue-total"><strong>{'৳' + (rent / 1e6).toFixed(2) + 'M'}</strong>{period === 'Dec 2026' && !scoped && <Badge tone="success"><ArrowUpRight size={13} /> 12.8%</Badge>}<span>{period}</span></div>
        <RevenueChart period={period} factor={factor} />
        <div className="chart-legend"><span><i /> Collected rent</span><span><i /> Target</span></div>
      </section>
    </div>
    <section className="card activity-card"><div className="card-heading"><div><h2>Recent activity</h2><p>Updates across your property workspace.</p></div><Link to="/messages" className="text-link">Activity inbox <ArrowRight size={15} /></Link></div>
      {activities.map((item) => { const Icon = item.type === 'payment' ? CircleDollarSign : item.type === 'maintenance' ? Wrench : FileText; return <button key={item.title} className="activity-row" onClick={() => setActivity(item)}><span className={'icon-tile ' + (item.type === 'payment' ? 'mint' : item.type === 'maintenance' ? 'sand' : 'blue')}><Icon size={17} /></span><span><strong>{item.title}</strong><small>{item.detail}</small></span><time>{item.time}</time><Badge tone={item.status === 'Completed' ? 'success' : 'neutral'}>{item.status}</Badge><ArrowUpRight size={15} /></button> })}
    </section>
    {activity && <Dialog title={activity.title} onClose={() => setActivity(null)}><p className="muted">{activity.detail} · {activity.time}</p><p>{activity.note}</p><Badge tone={activity.status === 'Completed' ? 'success' : 'neutral'}>{activity.status}</Badge></Dialog>}
  </div>
}

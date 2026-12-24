import { ClientInvoices } from '../billing/ClientInvoices'
import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Building2, CalendarDays, CircleDollarSign, Download, Wrench } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { Screen } from '../../app/navigation'
import { downloadCsv } from '../../shared/lib/download'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { Badge, PageHeading } from '../../shared/ui/Primitives'
import { useSession } from '../session/session'

type Repair = { id: string; title: string; description: string; date: string }
const sampleRepairs = [{ id: 'REQ-101', title: 'Check bathroom exhaust fan', description: 'The fan has been noisy since the last inspection.', date: '12 Dec 2026' }]
const payouts = [['November 2026', 'Greenfield Business Park', '৳186,400'], ['October 2026', 'Greenfield Business Park', '৳174,200']]

export default function Portal({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const key = 'repairs:' + account.id
  const [repairs] = useState(() => readLocal(key, sampleRepairs, (data): data is Repair[] =>
    Array.isArray(data) && data.every((row) => row && ['id', 'title', 'description', 'date'].every((field) => typeof row[field] === 'string'))))
  const [error, setError] = useState('')

  function submitRepair(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') ?? '').trim()
    const description = String(data.get('description') ?? '').trim()
    if (!title || !description) { setError('Enter a title and a description.'); return }
    const id = 'REQ-' + crypto.randomUUID().slice(0, 6).toUpperCase()
    const date = new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium' }).format(new Date())
    writeLocal(key, [{ id, title, description, date }, ...repairs])
    navigate('/portal/tenant', { state: { repairSent: true } })
  }

  if (screen.key === 'tenant-request') return <div className="feature-page page-enter">
    <PageHeading title="Request a repair" description="Send your property team a maintenance request for Unit B-504." actions={<Link to="/portal/tenant" className="button secondary"><ArrowLeft size={16} /> Tenant portal</Link>} />
    <form className="card feature-card stack-form narrow" onSubmit={submitRepair}><label>What needs repair?<input required name="title" maxLength={80} placeholder="Example: Bathroom exhaust fan" /></label><label>Details<textarea required name="description" rows={5} maxLength={500} placeholder="Describe the issue and where it is happening." /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button primary">Submit request <ArrowRight size={16} /></button></form>
  </div>

  const owner = screen.key === 'owner-portal'
  return <div className="feature-page page-enter">
    <PageHeading title={'Welcome, ' + account.name.split(' ')[0]} description={owner ? 'Review your property investment and recent payouts.' : 'View your tenancy, rent, and repair requests.'} actions={owner
      ? <button className="button secondary" onClick={() => downloadCsv('qynesis-owner-statement', [['Period', 'Property', 'Payout'], ...payouts])}><Download size={16} /> Download statement</button>
      : <Link className="button primary" to="/portal/tenant/repair"><Wrench size={17} /> Request repair</Link>} />
    {location.state?.repairSent && <p className="inline-notice" role="status">Repair request added.</p>}
    <ClientInvoices/>
    <div className="feature-grid">
      <section className="card feature-card"><span className="icon-tile mint"><Building2 size={19} /></span><h2>{owner ? 'Greenfield Business Park' : 'Dhanmondi Residences'}</h2><p className="muted">{owner ? 'Gulshan, Dhaka · 60% ownership share' : 'Unit B-504 · Dhanmondi, Dhaka'}</p><Badge tone="success">{owner ? 'Active investment' : 'Active lease'}</Badge></section>
      <section className="card feature-card"><span className="icon-tile sand">{owner ? <CircleDollarSign size={19} /> : <CalendarDays size={19} />}</span><h2>{owner ? '৳186,400 last payout' : '৳48,000 next rent'}</h2><p className="muted">{owner ? 'Paid on 30 November 2026' : 'Due on 1 January 2027'}</p><Badge tone="success">{owner ? 'Paid' : 'December rent paid'}</Badge></section>
    </div>
    <section className="card feature-card"><h2>{owner ? 'Payout history' : 'Repair requests'}</h2>{owner ? payouts.map(([date, subject, value]) => <div key={date} className="switch-row"><span><strong>{date}</strong><small>{subject}</small></span><strong>{value}</strong></div>) : repairs.map((item) => <div className="switch-row" key={item.id}><span><strong>{item.title}</strong><small>{item.id} · {item.date}</small><small>{item.description}</small></span><Badge tone="warning">Open</Badge></div>)}</section>
  </div>
}

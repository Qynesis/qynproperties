import { hotelClasses } from '../hotel/classes'
import { useState, type FormEvent } from 'react'
import { ArrowRight, Building2, CheckCircle2, Hotel } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { readPlatformSettings } from '../platform/platformSettings'
import { useSession } from './session'
import { countries, register, type Country, type Workspace } from './workspaces'
import './signup.css'

const services = [
  { id: 'property', icon: Building2, name: 'Property management', detail: 'Properties, leases, tenants and rent' },
  { id: 'hotel', icon: Hotel, name: 'Hotel management', detail: 'Room bookings, front desk and housekeeping' },
] as const

export default function Signup() {
  const { switchAccount } = useSession()
  const navigate = useNavigate()
  const [service, choose] = useState<Workspace['service']>()
  const [country, select] = useState<Country>('BD')
  const [error, report] = useState('')
  const region = countries[country]
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!service) return report('Choose a service to continue.')
    if (!readPlatformSettings().signups) return report('Organization signups are paused.')
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    const id = 'erp-' + crypto.randomUUID()
    if (!field('name') || !field('organization')) return report('Enter your name and organization.')
    try {
      register({ id, service, tier: service==='hotel' ? hotelClasses.find(t=>t===field('tier')) : undefined, country, zone: field('zone'), name: field('name'), organization: field('organization'), email: field('email').toLowerCase() })
      const account = switchAccount(id)
      if (account) navigate(account.home, { replace: true })
      else report('Allow browser storage to continue.')
    } catch (e) {
      report(e instanceof Error ? e.message : 'Could not save workspace.')
    }
  }
  return <main className="erp-start">
    <form onSubmit={submit}>
      <header><Link to="/marketplace">Qynesis</Link><Link to="/demo">Open accounts →</Link></header>
      <h1>Create your workspace</h1>
      <p>Choose your ERP service. Both include billing and maintenance.</p>
      <div className="erp-pair">{services.map(({ id, icon: Icon, name, detail }) =>
        <button key={id} type="button" onClick={() => { choose(id); report('') }} aria-pressed={service === id}>
          <Icon size={25}/>{service === id && <CheckCircle2 size={19}/>}<strong>{name}</strong><span>{detail}</span>
        </button>)}</div>
      <div className="erp-pair">
        <label>Organization<input name="organization" autoComplete="organization" maxLength={65} required/></label>
        <label>Country<select value={country} onChange={e => select(e.target.value as Country)}>
          {Object.entries(countries).map(([id,c]) => <option key={id} value={id}>{c.name} · {c.currency}</option>)}
        </select></label>
        <label>Your name<input name="name" autoComplete="name" maxLength={60} required/></label>
        <label>Work email<input type="email" name="email" autoComplete="email" maxLength={120} required/></label>
      </div>
      {service==='hotel' && <label style={{marginBottom:16}}>Hotel class · internal service profile
        <select name="tier">{hotelClasses.map(t=><option key={t}>{t}</option>)}</select>
      </label>}
      <label>Local time zone<select name="zone" key={country}>{region.zones.map(z => <option key={z}>{z}</option>)}</select></label>
      <p>Local demo · Use sample details. Reopen this workspace through Accounts on this browser.</p>
      {error && <p role="alert">{error}</p>}
      <button className="erp-submit">Create workspace <ArrowRight size={18}/></button>
    </form>
  </main>
}

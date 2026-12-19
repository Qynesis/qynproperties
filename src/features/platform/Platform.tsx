import { useState, type FormEvent } from 'react'
import { Activity, ArrowRight, Building2, CircleDollarSign, Settings, ShieldCheck, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Screen } from '../../app/navigation'
import { writeLocal } from '../../shared/lib/storage'
import { Badge, PageHeading } from '../../shared/ui/Primitives'
import Records from '../records/Records'
import { allows, initials } from '../session/accounts'
import { useSession } from '../session/session'

import { controls, readPlatformSettings } from './platformSettings'

function OwnerProfile() {
  const { account, switchAccount } = useSession()
  const [draft, setDraft] = useState(readPlatformSettings)
  const [saved, setSaved] = useState(readPlatformSettings)
  const [notice, setNotice] = useState('')

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.name.trim()) return
    const next = { ...draft, name: draft.name.trim(), email: draft.email.trim(), updated: new Date().toISOString() }
    writeLocal('platform-owner', next)
    switchAccount(account.id)
    setDraft(next)
    setSaved(next)
    setNotice('App owner settings saved.')
  }

  return <div className="page-enter feature-page">
    <PageHeading title="App owner profile" description="Manage your platform identity and control what is enabled across the demo." actions={<Link to="/platform" className="button secondary">Platform overview <ArrowRight size={16} /></Link>} />
    <form className="owner-layout" onSubmit={save}>
      <section className="card feature-card"><div className="owner-identity"><span className="avatar avatar-large">{initials(saved.name)}</span><div><h2>{saved.name}</h2><Badge tone="success"><ShieldCheck size={14} /> App Owner</Badge></div></div>
        <div className="stack-form"><label>Display name<input required value={draft.name} maxLength={64} onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setNotice('') }} /></label><label>Contact email<input required type="email" value={draft.email} onChange={(event) => { setDraft({ ...draft, email: event.target.value }); setNotice('') }} /></label></div>
      </section>
      <section className="card feature-card"><div className="card-heading"><div><h2>Platform controls</h2><p>Changes apply to demo accounts in this browser.</p></div><span className="icon-tile mint"><Settings size={17} /></span></div>
        {controls.map(({ key, title, description }) => <label className="switch-row" key={key}><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" role="switch" aria-label={title} checked={draft[key]} onChange={(event) => { setDraft({ ...draft, [key]: event.target.checked }); setNotice('') }} /></label>)}
        <div className="owner-save"><button className="button primary" type="submit">Save changes</button>{notice && <span className="muted" role="status">{notice}</span>}</div>
        {saved.updated && <p className="muted">Last saved {new Intl.DateTimeFormat('en-BD', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(saved.updated))}</p>}
      </section>
    </form>
  </div>
}

function PlatformOverview() {
  const { account } = useSession()
  const stats = [[Building2, 'Organizations', '3'], [UsersRound, 'Active users', '186'], [CircleDollarSign, 'Monthly recurring revenue', '৳104K'], [Activity, 'Platform uptime', '99.98%']] as const
  return <div className="page-enter feature-page">
    <PageHeading title="Platform overview" description="Monitor the health and subscriptions of the Qynesis demo platform." actions={account.id === 'app-owner' && <Link className="button primary" to="/platform/owner">App owner profile <ArrowRight size={16} /></Link>} />
    <div className="metric-grid">{stats.map(([Icon, label, value]) => <article className="card metric-card" key={label}><div className="metric-top"><span className="icon-tile mint"><Icon size={18} /></span><h3>{label}</h3></div><strong className="metric-value">{value}</strong></article>)}</div>
    <div className="feature-grid"><section className="card feature-card"><h2>Service health</h2>{['Workspace', 'Marketplace', 'Billing'].map((name) => <div className="switch-row" key={name}><strong>{name}</strong><Badge tone={name === 'Marketplace' && !readPlatformSettings().publicListings ? 'warning' : 'success'}>{name === 'Marketplace' && !readPlatformSettings().publicListings ? 'Paused' : 'Operational'}</Badge></div>)}</section>
    <section className="card feature-card"><h2>Platform management</h2><div className="dialog-list">{[['organizations', 'Organizations'], ['plans', 'Plans & Billing'], ['access', 'Staff & Access']].filter(([key]) => allows(account, 'platform', key!, 'platform')).map(([key, title]) => <Link key={key} className="dialog-row" to={'/platform/' + key}>{title}<ArrowRight size={16} /></Link>)}</div></section></div>
  </div>
}

export default function Platform({ screen }: { screen: Screen }) {
  if (screen.key === 'app-owner') return <OwnerProfile />
  if (screen.key === 'platform-overview') return <PlatformOverview />
  return <Records screen={screen} />
}

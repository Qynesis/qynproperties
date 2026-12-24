import { useSession } from '../../session/session'
import { allows } from '../../session/accounts'
import { useState } from 'react'
import { Check, Download, Lock, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import * as D from '../data'
import { Avatar, Header, KpiRow, Panel, Pill, Toggle, useUI } from '../kit'
import { downloadCsv } from '../../../shared/lib/download'

export function PlatformOverview() {
  const {account}=useSession()
  return <div className="ds-page">
    <Header eyebrow="Platform" title="Overview" description="Health, revenue and usage across every customer workspace"
      actions={allows(account,'platform','erp-solutions','platform') && <Link className="ds-btn dark" to="/platform/erp">ERP solutions →</Link>} />
    <KpiRow items={[{ label: 'Organizations', value: '48', note: '6 trials · 5 private', tone: 'neutral' }, { label: 'Monthly revenue', value: '৳8.4L', note: '+11% vs November', tone: 'green' }, { label: 'At risk', value: '3', note: '1 suspended · 2 near limit', tone: 'amber' }, { label: 'Uptime · 30 days', value: '99.98%', note: 'All regions', tone: 'green' }]} />
    <div className="ds-grid ds-grid-2">
      <Panel title="Needs attention"><ul className="ds-list">{D.orgs.filter((o) => o.tone === 'amber' || o.tone === 'red' || o.tone === 'blue').map((o) => <li key={o.id} className="ds-list-row"><div className="grow"><b>{o.name}</b><small>{o.plan} · {o.users} users · {o.credits} AI credits</small></div><Pill tone={o.tone}>{o.status}</Pill></li>)}</ul><Link className="ds-link" to="/platform/organizations">All organizations</Link></Panel>
      <Panel title="Service health"><ul className="ds-list">{([['Workspace API', 'Operational'], ['AI copilot', 'Operational'], ['Payments & escrow', 'Operational'], ['SMS & WhatsApp', 'Degraded · 2% retries'], ['Twin rendering', 'Operational']] as const).map(([s, st]) => <li key={s} className="ds-list-row"><span className="grow">{s}</span><Pill tone={st.startsWith('Op') ? 'green' : 'amber'}>{st}</Pill></li>)}</ul></Panel>
    </div>
  </div>
}

export function Organizations() {
  const ui = useUI()
  const [tab, setTab] = useState('All 48')
  const [orgs, setOrgs] = useState(D.orgs)
  const [selected, setSelected] = useState('rahman')
  const [modules, setModules] = useState<Record<string, Record<string, boolean>>>({})
  const org = orgs.find((o) => o.id === selected) ?? orgs[0]!
  const mods = modules[org.id] ?? Object.fromEntries(D.modules.map(([m, on]) => [m, org.id === 'rahman' ? on : org.plan !== 'Starter' || ['Housing', 'Markets & shops', 'Offices'].includes(m)]))
  const list = orgs.filter((o) => tab === 'All 48' || (tab === 'Trials 6' && o.status === 'Trial') || (tab === 'At risk 3' && ['amber', 'red'].includes(o.tone)) || (tab === 'Private 5' && o.plan === 'Private'))
  const patch = (change: Partial<typeof org>) => setOrgs((os) => os.map((o) => o.id === org.id ? { ...o, ...change } : o))
  return <div className="ds-page">
    <Header eyebrow="Platform" title="Organizations" description="Customer workspaces: plan, modules, limits, domain and region — each fully isolated" tabs={['All 48', 'Trials 6', 'At risk 3', 'Private 5']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => { downloadCsv('organizations', [['Organization', 'Plan', 'Users', 'Units', 'Status'], ...orgs.map((o) => [o.name, o.plan, o.users, o.units, o.status])]); ui.toast('Organizations exported') }}><Download size={16} />Export</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New organization', fields: ['Organization name', 'Subdomain', 'Admin email'], submit: 'Create workspace', done: 'Workspace created · 14-day trial started', onSubmit: (v) => setOrgs((o) => [...o, { id: 'n' + Date.now(), name: v['Organization name'] ?? '', plan: 'Starter', users: '1', units: '0', storage: 1, credits: '1k left', status: 'Trial', tone: 'blue', domain: `${v.Subdomain}.qynesis.app`, since: 'Dec 2026' }]) })}><Plus size={16} />New organization</button>} />
    <div className="ds-grid ds-grid-orgs">
      <Panel flush><div className="ds-table-wrap"><table className="ds-table"><thead><tr><th>Organization</th><th>Plan</th><th className="r">Users</th><th className="r">Units</th><th>Storage</th><th className="r">AI credits</th><th>Status</th></tr></thead>
        <tbody>{list.map((o) => <tr key={o.id} className={`clickable ${o.id === org.id ? 'sel' : ''}`} onClick={() => setSelected(o.id)}><td><b>{o.name}</b></td><td>{o.plan}</td><td className="r">{o.users}</td><td className="r">{o.units}</td><td>{o.storage < 0 ? <small className="ds-muted">Self-hosted</small> : <span className="ds-bar slim"><i className={o.storage > 85 ? 'fill-amber' : 'fill-dark'} style={{ width: `${o.storage}%` }} /></span>}</td><td className="r">{o.credits}</td><td><Pill tone={o.tone}>{o.status}</Pill></td></tr>)}</tbody></table></div></Panel>
      <section className="ds-card ds-panel" key={org.id}>
        <div className="ds-profile"><Avatar initials={org.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2)} size="lg" /><div className="grow"><h2>{org.name}</h2><small className="ds-muted">{org.domain} · Region Asia South · since {org.since}</small></div><Pill>{org.plan}</Pill></div>
        <div className="ds-caps">Modules</div>
        <ul className="ds-list tight">{D.modules.map(([m]) => <li key={m} className="ds-list-row"><span className="grow">{m}</span><Toggle checked={!!mods[m]} label={m} onChange={(on) => { setModules((all) => ({ ...all, [org.id]: { ...mods, [m]: on } })); ui.toast(`${m} ${on ? 'enabled' : 'disabled'} for ${org.name}`) }} /></li>)}</ul>
        <div className="ds-caps">Limits</div>
        <dl className="ds-fields">{D.orgLimits.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="ds-row-btns wrap">
          <button className="ds-btn" onClick={() => { const next = org.plan === 'Starter' ? 'Growth' : org.plan === 'Growth' ? 'Enterprise' : 'Growth'; patch({ plan: next }); ui.toast(`${org.name} moved to ${next}`) }}>Change plan</button>
          <button className="ds-btn" onClick={() => { patch(org.status === 'Trial' ? {} : {}); ui.toast(`Trial for ${org.name} extended by 14 days`) }}>Extend trial</button>
          <button className="ds-btn" onClick={() => ui.toast(`Export of ${org.name} queued · the customer admin will receive the link`)}><Download size={16} />Export data</button>
          <button className="ds-btn" onClick={() => ui.open({ type: 'supportAccess', org: org.name })}><Lock size={16} />Request support access</button>
          <button className="ds-btn soft-red" onClick={() => { const suspended = org.status.startsWith('Suspended'); patch(suspended ? { status: 'Active', tone: 'green' } : { status: 'Suspended', tone: 'red' }); ui.toast(`${org.name} ${suspended ? 'reactivated' : 'suspended'}`) }}>{org.status.startsWith('Suspended') ? 'Reactivate' : 'Suspend'}</button>
        </div>
      </section>
    </div>
    <div className="ds-footnote"><Lock size={16} />Platform staff manage accounts, plans and health. Customer business data (tenants, leases, money) is never visible here without the customer's time-limited approval.</div>
  </div>
}

export function Plans() {
  const ui = useUI()
  const [tab, setTab] = useState('Plans')
  const [invoices, setInvoices] = useState(D.subInvoices)
  const [licences, setLicences] = useState(D.licences)
  const mark = (v: string | boolean) => v === true ? <Check size={16} /> : v === false ? <Minus size={16} className="ds-muted" /> : v
  const features = <Panel title="Plan features" aside={<button className="ds-btn" onClick={() => ui.toast('Plan editor opens in the next release · changes apply on renewal')}>Edit plans</button>} flush>
    <table className="ds-table ds-plan-table"><thead><tr><th>Feature</th>{['Starter', 'Growth', 'Enterprise', 'Private'].map((p) => <th key={p}>{p}</th>)}</tr></thead>
      <tbody>{D.planFeatures.map(([f, ...v]) => <tr key={f}><td>{f}</td>{v.map((x, i) => <td key={i}>{mark(x)}</td>)}</tr>)}</tbody></table></Panel>
  const addons = <Panel title="Add-ons"><ul className="ds-list">{D.addOns.map(([n, who, price]) => <li key={n} className="ds-list-row"><div className="grow"><b>{n}</b><small>{who}</small></div><span>{price}</span></li>)}</ul></Panel>
  const subs = <Panel title="Subscription invoices" flush><table className="ds-table"><thead><tr><th>Invoice</th><th>Organization</th><th className="r">Amount</th><th>Status</th></tr></thead>
    <tbody>{invoices.map((i) => <tr key={i.id}><td>{i.id}</td><td>{i.org}</td><td className="r">{i.amount}</td><td><Pill tone={i.tone} onClick={i.tone === 'red' ? () => { setInvoices((l) => l.map((x) => x.id === i.id ? { ...x, status: 'Retrying', tone: 'amber' } : x)); ui.toast(`Payment retry scheduled for ${i.org}`) } : undefined}>{i.status}</Pill></td></tr>)}</tbody></table></Panel>
  const lic = <Panel title="Private licences" aside={<button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'Issue licence', fields: ['Customer', 'Expires'], submit: 'Issue', done: 'Licence key issued', onSubmit: (v) => setLicences((l) => [...l, { id: 'QYN-PRV-••••-' + Math.random().toString(16).slice(2, 6).toUpperCase(), customer: v.Customer ?? '', expires: v.Expires ?? '', check: 'Not yet', tone: 'neutral' }]) })}>Issue licence</button>} flush>
    <table className="ds-table"><thead><tr><th>Licence</th><th>Customer</th><th>Expires</th><th>Last check-in</th></tr></thead><tbody>{licences.map((l) => <tr key={l.id}><td className="mono">{l.id}</td><td>{l.customer}</td><td>{l.expires}</td><td><Pill tone={l.tone}>{l.check}</Pill></td></tr>)}</tbody></table></Panel>
  return <div className="ds-page">
    <Header eyebrow="Platform" title="Plans & billing" description="What each plan includes, add-ons, subscription invoices and private licences" tabs={['Plans', 'Add-ons', 'Invoices', 'Licences']} tab={tab} onTab={setTab}
      actions={<><button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'New coupon', fields: ['Code', 'Discount %'], submit: 'Create coupon', done: 'Coupon created' })}>Coupons</button><button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New plan', fields: ['Plan name', 'Monthly price (৳)', 'Users · units'], submit: 'Create plan', done: 'Plan created as draft' })}><Plus size={16} />New plan</button></>} />
    {tab === 'Plans' && <><div className="ds-grid ds-grid-plans">{features}{addons}</div><div className="ds-grid ds-grid-2">{subs}{lic}</div></>}
    {tab === 'Add-ons' && addons}{tab === 'Invoices' && subs}{tab === 'Licences' && lic}
  </div>
}

export function StaffAccess() {
  const ui = useUI()
  const [tab, setTab] = useState('People')
  const [staff, setStaff] = useState(D.staff)
  const [rolledBack, setRolledBack] = useState(false)
  const people = <Panel title="Platform staff" flush><table className="ds-table"><thead><tr><th>Person</th><th>Platform role</th><th>Sign-in</th><th>Last active</th></tr></thead>
    <tbody>{staff.map((s) => <tr key={s.name}><td><span className="ds-inline"><Avatar initials={s.initials} /><b>{s.name}</b></span></td><td>{s.role}</td><td><Pill tone={s.tone} onClick={s.tone === 'red' ? () => { setStaff((l) => l.map((x) => x.name === s.name ? { ...x, signin: 'MFA reminder sent', tone: 'amber' } : x)); ui.toast(`MFA reminder sent to ${s.name}`) } : undefined}>{s.signin}</Pill></td><td>{s.last}</td></tr>)}</tbody></table></Panel>
  const support = <Panel title="Support access requests" aside={<Pill>Time-limited</Pill>}><ul className="ds-list">{D.supportRequests.map((r) => <li key={r.detail} className="ds-list-row"><div className="grow"><b>{r.org}</b> · {r.who}<small>{r.detail}</small></div><Pill tone={r.tone}>{r.status}</Pill></li>)}</ul>
    <button className="ds-btn self-start" onClick={() => ui.open({ type: 'supportAccess', org: 'Rahman Properties Ltd' })}><Lock size={16} />New request</button></Panel>
  const roles = <Panel title="Platform roles" flush><table className="ds-table"><thead><tr><th>Platform role</th><th>Orgs & plans</th><th>Billing</th><th>Health & releases</th><th>Customer data</th></tr></thead>
    <tbody>{D.roleMatrix.map(([r, ...v]) => <tr key={r}><td>{r}</td>{v.map((x, i) => <td key={i}>{x === '—' ? <span className="ds-muted">—</span> : <Pill tone={x === 'Full' ? 'neutral' : x === 'View' ? 'blue' : 'amber'}>{x}</Pill>}</td>)}</tr>)}</tbody></table></Panel>
  const audit = <Panel title="Audit log" flush><table className="ds-table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th></tr></thead><tbody>{D.auditLog.map((a) => <tr key={a.join()}>{a.map((c, i) => <td key={i}>{c}</td>)}</tr>)}{rolledBack && <tr><td>Now</td><td>Arif R.</td><td>Rolled back v4.12 → v4.11</td><td>All regions</td></tr>}</tbody></table></Panel>
  const releases = <Panel title="Releases" aside={<button className="ds-btn" disabled={rolledBack} onClick={() => { setRolledBack(true); ui.toast('v4.12 rollout stopped · everyone back on v4.11') }}>{rolledBack ? 'Rolled back' : 'Roll back'}</button>} flush>
    <table className="ds-table"><thead><tr><th>Version</th><th>What's new</th><th className="r">Rollout</th><th>Status</th></tr></thead><tbody>{D.releases.map((r) => <tr key={r.version}><td>{r.version}</td><td>{r.what}</td><td className="r">{r.version === 'v4.12' && rolledBack ? '0%' : r.rollout}</td><td><Pill tone={r.version === 'v4.12' && rolledBack ? 'neutral' : r.tone}>{r.version === 'v4.12' && rolledBack ? 'Rolled back' : r.status}</Pill></td></tr>)}</tbody></table></Panel>
  return <div className="ds-page">
    <Header eyebrow="Platform" title="Staff & access" description="Who on the QYNESIS team can do what — and every time anyone touches a customer workspace" tabs={['People', 'Roles', 'Support access', 'Audit', 'Releases']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => { downloadCsv('platform-audit-log', [['When', 'Who', 'Action', 'Target'], ...D.auditLog.map((a) => [...a])]); ui.toast('Audit log exported') }}><Download size={16} />Audit export</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'Invite staff', fields: ['Name', 'Email', 'Platform role'], submit: 'Send invite', done: 'Invite sent · security key or MFA required on first sign-in', onSubmit: (v) => setStaff((s) => [...s, { name: v.Name ?? '', initials: (v.Name ?? '').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), role: v['Platform role'] ?? '', signin: 'Invited', tone: 'blue', last: '—' }]) })}><Plus size={16} />Invite staff</button>} />
    {tab === 'People' && <><div className="ds-grid ds-grid-staff">{people}{support}</div><div className="ds-grid ds-grid-staff2">{roles}{audit}</div>{releases}</>}
    {tab === 'Roles' && roles}{tab === 'Support access' && support}{tab === 'Audit' && audit}{tab === 'Releases' && releases}
  </div>
}

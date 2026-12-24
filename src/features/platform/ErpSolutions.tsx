import { useEffect, useMemo, useState } from 'react'
import {
  Activity as ActivityIcon, AlertTriangle, ArrowUpRight, Ban, Building2, CheckCircle2, Download, Globe2, Hotel, Lock, Pause, Play, Plus, RotateCcw, Search,
  Settings2, ShieldAlert, Trash2, UserX, Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Header, Modal, Toggle, useUI } from '../design/kit'
import { useSession } from '../session/session'
import { countries } from '../session/workspaces'
import { readBills } from '../billing/repository'
import type { Bill } from '../billing/ledger'
import { mutate } from '../hotel/staffAccounts'
import {
  canControl, logActivity, modules, onControlChange, planPrice, plans, removeControl, statuses, updateControl, type Activity, type Control, type ErpStatus, type ModuleId, type Plan,
} from './erpControl'
import { ErpMarketplace } from './ErpMarketplace'
import { purgeChannel } from '../marketplace/channel'
import { activity, currencyOf, domainOf, entries, metrics, users, when, type DirUser, type Entry } from './directory'
import '../hotel/hotel-pro.css'
import './erp.css'

const tone: Record<ErpStatus, string> = { Active: 'good', Restricted: 'warn', 'On hold': 'bad', Deleted: 'dead' }
const kindLabel: Record<Activity['kind'], string> = { control: 'Platform', user: 'Users', 'sign-in': 'Sign-in', billing: 'Billing', staff: 'Staff', booking: 'Bookings', marketplace: 'Marketplace', system: 'System' }
const money = (cur: string, cents: number) => cur + ' ' + (cents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })

export default function ErpSolutions() {
  const { account, switchAccount } = useSession()
  const navigate = useNavigate()
  const ui = useUI()
  const owner = canControl(account)
  const [tick, setTick] = useState(0)
  useEffect(() => onControlChange(() => setTick((n) => n + 1)), [])
  const list = useMemo(() => entries(), [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const people = useMemo(() => users(list), [list])
  const feed = useMemo(() => activity(list, people), [list, people])
  const [bills, setBills] = useState<Record<string, Bill[]>>({})
  useEffect(() => {
    let live = true
    Promise.all(list.map(async (e) => [e.ws.id, await readBills(e.builtIn && e.ws.service === 'property' ? undefined : e.ws.id).catch(() => [])] as const))
      .then((pairs) => { if (live) setBills(Object.fromEntries(pairs)) })
    return () => { live = false }
  }, [list])
  const [tab, setTab] = useState('Accounts')
  const [query, setQuery] = useState('')
  const [service, setService] = useState('All services')
  const [status, setStatus] = useState<'All' | ErpStatus>('All')
  const [country, setCountry] = useState('All countries')
  const [managing, setManaging] = useState<string | null>(null)
  const [startTab, setStartTab] = useState('Business')
  const [error, setError] = useState('')

  const q = query.trim().toLowerCase()
  const match = (e: Entry) => (service === 'All services' || (service === 'Property' ? e.ws.service === 'property' : e.ws.service === 'hotel')) && (country === 'All countries' || countries[e.ws.country].name === country)
    && (!q || [e.ws.organization, e.ws.name, e.ws.email, countries[e.ws.country].name, currencyOf(e.ws)].join(' ').toLowerCase().includes(q))
  const shown = list.filter((e) => match(e) && (status === 'All' ? e.control.status !== 'Deleted' : e.control.status === status))
  const count = (s: ErpStatus) => list.filter((e) => e.control.status === s).length
  const lastActive = (id: string) => feed.find((a) => a.workspace === id)?.at
  const mrr = list.filter((e) => e.control.status === 'Active' || e.control.status === 'Restricted').reduce((s, e) => s + planPrice[e.control.plan], 0)
  const current = list.find((e) => e.ws.id === managing)

  function enter(e: Entry) {
    const next = switchAccount('manage:' + account.id + ':' + e.ws.id)
    if (next) { logActivity({ workspace: e.ws.id, actor: account.name, action: 'Opened the workspace with platform support access', kind: 'control' }); navigate(e.home) }
    else setError('This workspace is unavailable. Refresh the directory to check the latest list.')
  }
  function act(id: string, action: string, change: (c: Control) => Control, kind?: Activity['kind']) {
    try { updateControl(id, account, action, change, kind); ui.toast(action); return true } catch (err) { ui.toast(err instanceof Error ? err.message : 'Not allowed'); return false }
  }

  return <div className="ds-page">
    <Header eyebrow="Platform · app owner" title="ERP solutions" description="Every property and hotel workspace on Qynesis: business details, users, marketplace sales and activity. Restrict, hold or delete accounts."
      tabs={['Accounts', 'Users', 'Marketplace', 'Activity']} tab={tab} onTab={setTab}
      actions={<Link className="ds-btn dark" to="/signup"><Plus size={16} />Create workspace</Link>} />
    {!owner && <div className="erp-note"><Lock size={16} /><span><b>View only.</b> Only the app owner and platform super admin can restrict, hold or delete workspaces.</span></div>}
    {error && <p role="alert" className="form-error">{error}</p>}

    <div className="erp-kpis">
      <article><Building2 size={16} /><span>Workspaces</span><b>{list.length - count('Deleted')}</b><small>{list.filter((e) => e.ws.service === 'property').length} property · {list.filter((e) => e.ws.service === 'hotel').length} hotel</small></article>
      <article className="good"><CheckCircle2 size={16} /><span>Active</span><b>{count('Active')}</b><small>{count('Restricted')} restricted</small></article>
      <article className={count('On hold') ? 'bad' : ''}><Pause size={16} /><span>On hold</span><b>{count('On hold')}</b><small>{count('Deleted')} deleted · restorable</small></article>
      <article><Users size={16} /><span>Users</span><b>{people.length}</b><small>{people.filter((u) => u.status === 'Suspended').length} suspended</small></article>
      <article><Globe2 size={16} /><span>Countries</span><b>{new Set(list.map((e) => e.ws.country)).size}</b><small>{[...new Set(list.map((e) => currencyOf(e.ws)))].join(' · ')}</small></article>
      <article className="dark"><ActivityIcon size={16} /><span>Plan revenue</span><b>${mrr.toLocaleString()}</b><small>per month · demo pricing</small></article>
    </div>

    <div className="erp-toolbar">
      <label className="erp-find"><Search size={17} /><input type="search" aria-label="Search ERP workspaces" placeholder={tab === 'Users' ? 'Search people, email, role or workspace' : 'Search by workspace, owner, email or country'} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      <select className="ds-input" aria-label="Service" value={service} onChange={(e) => setService(e.target.value)}>{['All services', 'Property', 'Hotel'].map((s) => <option key={s}>{s}</option>)}</select>
      <select className="ds-input" aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)}>{['All countries', ...new Set(list.map((e) => countries[e.ws.country].name))].map((s) => <option key={s}>{s}</option>)}</select>
    </div>

    {tab === 'Accounts' && <>
      <div className="erp-status">{(['All', ...statuses] as const).map((s) => <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s}<small>{s === 'All' ? list.length - count('Deleted') : count(s)}</small></button>)}</div>
      <div className="erp-grid">{shown.map((e) => {
        const m = metrics(e, bills[e.ws.id]), cur = currencyOf(e.ws), team = people.filter((u) => u.workspace === e.ws.id), Icon = e.ws.service === 'hotel' ? Hotel : Building2
        return <article key={e.ws.id} className={`erp-acct ${tone[e.control.status]}`}>
          <header><span className={`erp-ico ${e.ws.service}`}><Icon size={19} /></span><div><b>{e.ws.organization}</b><small>{e.ws.service === 'hotel' ? 'Hotel management' : 'Property management'} · {countries[e.ws.country].name} · {cur}</small></div>
            <span className={`erp-pill ${tone[e.control.status]}`}>{e.control.status}</span></header>
          {e.control.status !== 'Active' && e.control.reason && <p className="erp-reason"><AlertTriangle size={13} />{e.control.reason}</p>}
          <dl>
            <div><dt>Owner</dt><dd>{e.owner.name}<small>{e.owner.email}</small></dd></div>
            <div><dt>Plan</dt><dd>{e.control.plan}<small>${planPrice[e.control.plan]}/mo</small></dd></div>
            <div><dt>{m.unitLabel}</dt><dd>{m.units || '—'}<small>{m.occupancy ? m.occupancy + '% occupied' : m.customerLabel + ' ' + (m.customers || '—')}</small></dd></div>
            <div><dt>Users</dt><dd>{team.length}<small>{team.filter((u) => u.status === 'Suspended').length} suspended</small></dd></div>
            <div><dt>Invoices</dt><dd>{m.invoices}<small>{m.outstanding ? money(cur, m.outstanding) + ' open' : 'nothing open'}</small></dd></div>
            <div><dt>Last activity</dt><dd>{when(lastActive(e.ws.id))}<small>since {new Date(e.created).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</small></dd></div>
          </dl>
          {(e.control.readOnly || e.control.blocked.length > 0) && <div className="erp-tags">{e.control.readOnly && <span><Lock size={12} />Read-only</span>}{e.control.blocked.map((b) => <span key={b}><Ban size={12} />{modules.find((x) => x.id === b)?.label.split(',')[0]}</span>)}</div>}
          <footer>
            <button className="ds-btn sm" onClick={() => { setStartTab('Business'); setManaging(e.ws.id) }}><Settings2 size={14} />Manage</button>
            {e.control.status !== 'Deleted' && <button className="ds-btn sm soft" onClick={() => enter(e)}><ArrowUpRight size={14} />Open</button>}
            {owner && e.control.status === 'Active' && <button className="ds-btn sm soft" onClick={() => { setStartTab('Controls'); setManaging(e.ws.id) }}><Pause size={14} />Hold</button>}
            {owner && (e.control.status === 'On hold' || e.control.status === 'Restricted') && <button className="ds-btn sm soft" onClick={() => act(e.ws.id, `Reactivated ${e.ws.organization}`, (c) => ({ ...c, status: 'Active', reason: '', readOnly: false, blocked: [] }))}><Play size={14} />Reactivate</button>}
            {owner && e.control.status === 'Deleted' && <button className="ds-btn sm soft" onClick={() => act(e.ws.id, `Restored ${e.ws.organization}`, (c) => ({ ...c, status: 'Active', reason: '' }))}><RotateCcw size={14} />Restore</button>}
          </footer>
        </article>
      })}{!shown.length && <p className="ds-muted">No workspaces match.</p>}</div>
    </>}

    {tab === 'Users' && <UsersTable people={people.filter((u) => { const e = list.find((x) => x.ws.id === u.workspace)!; return match(e) && (!q || [u.name, u.email, u.role, u.org].join(' ').toLowerCase().includes(q) || [e.ws.organization].join(' ').toLowerCase().includes(q)) })}
      owner={owner} list={list} account={account} act={act} />}
    {tab === 'Marketplace' && <ErpMarketplace list={list.filter(match)} owner={owner} account={account} />}
    {tab === 'Activity' && <ActivityFeed feed={feed.filter((a) => { const e = list.find((x) => x.ws.id === a.workspace); return !e || match(e) || (!!q && [a.actor, a.action].join(' ').toLowerCase().includes(q)) })} list={list} />}

    {current && <ManageModal key={current.ws.id + startTab} start={startTab} e={current} owner={owner} people={people.filter((u) => u.workspace === current.ws.id)} feed={feed.filter((a) => a.workspace === current.ws.id)}
      bills={bills[current.ws.id]} close={() => setManaging(null)} act={act} enter={() => enter(current)} account={account}
      purge={() => {
        const ws = current.ws
        try {
          const saved = JSON.parse(localStorage.getItem('qynesis:workspaces') ?? '[]') as { id: string }[]
          localStorage.setItem('qynesis:workspaces', JSON.stringify(saved.filter((w) => w.id !== ws.id)))
          Object.keys(localStorage).filter((k) => k.includes(ws.id) && k !== 'qynesis:erp-control').forEach((k) => localStorage.removeItem(k))
          indexedDB.deleteDatabase('qynesis-billing-' + ws.id)
          removeControl(ws.id)
          purgeChannel(ws.id)
          logActivity({ workspace: ws.id, actor: account.name, action: `Permanently deleted ${ws.organization} and all its data`, kind: 'control' })
          setManaging(null); setTick((n) => n + 1); ui.toast(`${ws.organization} permanently deleted`)
        } catch { ui.toast('Could not delete — browser storage unavailable') }
      }} />}
  </div>
}

// ---------- users across all ERPs ----------
function UsersTable({ people, owner, list, account, act }: { people: DirUser[]; owner: boolean; list: Entry[]; account: ReturnType<typeof useSession>['account']; act: (id: string, action: string, change: (c: Control) => Control, kind?: Activity['kind']) => boolean }) {
  const [st, setSt] = useState('All')
  const rows = people.filter((u) => st === 'All' || u.status === st)
  return <section className="ds-card erp-table-card">
    <div className="erp-status">{['All', 'Active', 'Invited', 'Suspended'].map((s) => <button key={s} className={st === s ? 'on' : ''} onClick={() => setSt(s)}>{s}<small>{s === 'All' ? people.length : people.filter((u) => u.status === s).length}</small></button>)}
      <button className="erp-export" onClick={() => exportCsv('erp-users', [['Name', 'Email', 'Role', 'Workspace', 'Service', 'Country', 'Status', 'Last active'], ...rows.map((u) => [u.name, u.email, u.role, u.org, u.service, countries[u.country as keyof typeof countries].name, u.status, u.lastActive ?? ''])])}><Download size={14} />Export</button></div>
    <div className="erp-table"><table><thead><tr><th>Person</th><th>Role</th><th>Workspace</th><th>Country</th><th>Status</th><th>Last active</th>{owner && <th />}</tr></thead>
      <tbody>{rows.map((u) => {
        const e = list.find((x) => x.ws.id === u.workspace)!
        const suspended = !!e.control.users[u.key]
        return <tr key={u.key}>
          <td><span className="erp-person"><i>{u.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</i><span><b>{u.name}</b><small>{u.email}</small></span></span></td>
          <td>{u.role}<small className="block">{u.source === 'staff' ? 'Staff account' : u.source === 'owner' ? 'Owner' : 'Team'}</small></td>
          <td>{u.org}<small className="block">{u.service === 'hotel' ? 'Hotel' : 'Property'} · {e.control.status}</small></td>
          <td>{countries[u.country as keyof typeof countries].name}</td>
          <td><span className={`erp-pill ${u.status === 'Active' ? 'good' : u.status === 'Suspended' ? 'bad' : 'warn'}`}>{u.status}</span></td>
          <td className="nw">{when(u.lastActive)}</td>
          {owner && <td className="r">{suspended
            ? <button className="ds-btn sm" onClick={() => { if (act(u.workspace, `Restored user ${u.name}`, (c) => { const users = { ...c.users }; delete users[u.key]; return { ...c, users } }, 'user')) syncStaff(u, account, false) }}><RotateCcw size={13} />Restore</button>
            : <button className="ds-btn sm ghost-red" onClick={() => { const reason = prompt(`Why suspend ${u.name}?`); if (reason?.trim() && act(u.workspace, `Suspended user ${u.name} · ${reason.trim()}`, (c) => ({ ...c, users: { ...c.users, [u.key]: { status: 'Suspended', reason: reason.trim(), at: new Date().toISOString() } } }), 'user')) syncStaff(u, account, true) }}><UserX size={13} />Suspend</button>}</td>}
        </tr>
      })}{!rows.length && <tr><td colSpan={7} className="ds-muted">No users match.</td></tr>}</tbody></table></div>
  </section>
}
/** Hotel staff accounts also get blocked at their own sign-in. */
function syncStaff(u: DirUser, account: { name: string }, suspend: boolean) {
  if (u.source !== 'staff') return
  const staffId = u.key.slice(u.workspace.length + 1)
  try { mutate(u.workspace, { name: account.name + ' (platform)', superadmin: true }, suspend ? 'Suspended by platform' : 'Reactivated by platform', u.name, (l) => l.map((s) => s.id === staffId ? { ...s, status: suspend ? 'Suspended' : 'Active' } : s)) } catch { /* ignore */ }
}

// ---------- activity ----------
function ActivityFeed({ feed, list }: { feed: Activity[]; list: Entry[] }) {
  const [kind, setKind] = useState<'All' | Activity['kind']>('All')
  const [ws, setWs] = useState('')
  const rows = feed.filter((a) => (kind === 'All' || a.kind === kind) && (!ws || a.workspace === ws))
  const org = (id: string) => list.find((e) => e.ws.id === id)?.ws.organization ?? 'Deleted workspace'
  return <section className="ds-card erp-table-card">
    <div className="erp-status">{(['All', 'control', 'user', 'sign-in', 'billing', 'staff', 'booking', 'marketplace', 'system'] as const).map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'All' ? 'All' : kindLabel[k]}<small>{k === 'All' ? feed.length : feed.filter((a) => a.kind === k).length}</small></button>)}
      <select className="ds-input sm" aria-label="Workspace" value={ws} onChange={(e) => setWs(e.target.value)}><option value="">All workspaces</option>{list.map((e) => <option key={e.ws.id} value={e.ws.id}>{e.ws.organization}</option>)}</select>
      <button className="erp-export" onClick={() => exportCsv('erp-activity', [['Time', 'Workspace', 'Who', 'What', 'Type', 'Source'], ...rows.map((a) => [a.at, org(a.workspace), a.actor, a.action, kindLabel[a.kind], a.sample ? 'Sample' : 'Recorded'])])}><Download size={14} />Export</button></div>
    <ol className="erp-feed">{rows.slice(0, 150).map((a, i) => <li key={i} className={a.kind}>
      <i /><div><b>{a.actor}</b> <span>{a.action}</span><small>{org(a.workspace)} · {kindLabel[a.kind]}{a.sample && ' · sample'}</small></div><time title={new Date(a.at).toLocaleString()}>{when(a.at)}</time></li>)}
      {!rows.length && <li className="ds-muted">No activity matches.</li>}</ol>
  </section>
}

// ---------- manage one workspace ----------
function ManageModal({ e, start, owner, people, feed, bills, close, act, enter, purge, account }: {
  e: Entry; start: string; owner: boolean; people: DirUser[]; feed: Activity[]; bills?: Bill[]; close: () => void; account: { name: string }
  act: (id: string, action: string, change: (c: Control) => Control, kind?: Activity['kind']) => boolean; enter: () => void; purge: () => void
}) {
  const [tab, setTab] = useState(start)
  const [next, setNext] = useState<ErpStatus>(e.control.status)
  const [reason, setReason] = useState(e.control.reason)
  const [readOnly, setReadOnly] = useState(e.control.readOnly)
  const [blocked, setBlocked] = useState<ModuleId[]>(e.control.blocked)
  const [plan, setPlan] = useState<Plan>(e.control.plan)
  const [notes, setNotes] = useState(e.control.notes)
  const [confirmName, setConfirmName] = useState('')
  const [err, setErr] = useState('')
  const m = metrics(e, bills), cur = currencyOf(e.ws), c = countries[e.ws.country]
  const relevant = modules.filter((x) => e.ws.service === 'hotel' ? x.id.startsWith('hotel') || x.id === 'finance' || x.id === 'operations' : !x.id.startsWith('hotel'))
  function saveControls() {
    if (next !== 'Active' && !reason.trim()) return setErr(`Give a reason for marking the workspace ${next.toLowerCase()} — its users will see it.`)
    if (next === 'Restricted' && !readOnly && !blocked.length) return setErr('A restricted workspace needs read-only mode or at least one module turned off.')
    const changed = [next !== e.control.status && `status ${e.control.status} → ${next}`, readOnly !== e.control.readOnly && (readOnly ? 'read-only on' : 'read-only off'), blocked.join() !== e.control.blocked.join() && `${blocked.length} module${blocked.length === 1 ? "" : "s"} off`, plan !== e.control.plan && `plan ${plan}`, notes !== e.control.notes && 'notes'].filter(Boolean).join(', ')
    if (!changed) return setErr('Nothing changed.')
    if (act(e.ws.id, `${e.ws.organization}: ${changed}${reason.trim() && next !== 'Active' ? ' · ' + reason.trim() : ''}`, (x) => ({ ...x, status: next, reason: next === 'Active' ? '' : reason.trim(), readOnly: next === 'Active' ? readOnly : readOnly, blocked, plan, notes }))) setErr('')
  }
  return <Modal wide title={e.ws.organization} icon={e.ws.service === 'hotel' ? <Hotel size={20} /> : <Building2 size={20} />} tone="violet" context={`${e.ws.service === 'hotel' ? 'Hotel' : 'Property'} workspace · ${e.control.status}`} onClose={close}
    footer={<><button className="ds-btn" onClick={enter} disabled={e.control.status === 'Deleted'}><ArrowUpRight size={15} />Open workspace</button><span className="grow" /><button className="ds-btn dark" onClick={close}>Done</button></>}>
    <div className="sa-tabs">{['Business', 'Controls', `Users · ${people.length}`, 'Activity', 'Danger zone'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

    {tab === 'Business' && <div className="erp-biz">
      <dl className="erp-facts">
        {[['Organization', e.ws.organization], ['Service', e.ws.service === 'hotel' ? 'Hotel management' : 'Property management'], ['Owner', `${e.owner.name} · ${e.owner.email}`], ['Country', `${c.name} · ${c.phone}`],
          ['Currency', cur], ['Time zone', e.ws.zone], ['Workspace ID', e.ws.id.length > 22 ? e.ws.id.slice(0, 22) + '…' : e.ws.id], ['Customer since', new Date(e.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })],
          ['Plan', `${e.control.plan} · $${planPrice[e.control.plan]}/month`], ['Domain', domainOf(e.ws)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <div className="erp-mini">
        <div><small>{m.unitLabel}</small><b>{m.units || '—'}</b></div><div><small>Occupancy</small><b>{m.occupancy ? m.occupancy + '%' : '—'}</b></div>
        <div><small>{m.customerLabel}</small><b>{m.customers || '—'}</b></div><div><small>Users</small><b>{people.length}</b></div>
        <div><small>Invoices</small><b>{m.invoices}</b></div><div><small>Billed</small><b>{money(cur, m.billed)}</b></div><div><small>Outstanding</small><b>{money(cur, m.outstanding)}</b></div><div><small>Activity · 14 d</small><b>{feed.filter((a) => Date.now() - Date.parse(a.at) < 14 * 86400000).length}</b></div>
      </div>
      {e.control.notes && <p className="erp-reason"><Settings2 size={13} />{e.control.notes}</p>}
    </div>}

    {tab === 'Controls' && <div className="erp-controls">
      {!owner && <div className="erp-note"><Lock size={16} /><span>View only — ask the app owner to change these.</span></div>}
      <fieldset disabled={!owner}>
        <legend>Account status</legend>
        <div className="erp-choice">{statuses.map((s) => <button type="button" key={s} className={`${next === s ? 'on' : ''} ${tone[s]}`} onClick={() => { setNext(s); setErr('') }}>
          {s === 'Active' ? <CheckCircle2 size={16} /> : s === 'Restricted' ? <ShieldAlert size={16} /> : s === 'On hold' ? <Pause size={16} /> : <Trash2 size={16} />}<b>{s}</b>
          <small>{s === 'Active' ? 'Full access' : s === 'Restricted' ? 'Limited: read-only or modules off' : s === 'On hold' ? 'Nobody in the workspace can sign in' : 'Hidden & locked · restorable'}</small></button>)}</div>
        {next !== 'Active' && <label className="ds-label">Reason (shown to the workspace's users)<input className="ds-input" value={reason} maxLength={160} onChange={(ev) => { setReason(ev.target.value); setErr('') }} placeholder={next === 'On hold' ? 'e.g. Subscription payment overdue since 1 Dec' : next === 'Deleted' ? 'e.g. Customer asked to close the account' : 'e.g. Under review for a billing dispute'} /></label>}
      </fieldset>
      <fieldset disabled={!owner}>
        <legend>Restrictions</legend>
        <label className="hp-access-row"><span><b>Read-only</b><small>Users can see their data but can't create, edit or delete anything</small></span><Toggle checked={readOnly} label="Read-only" onChange={setReadOnly} /></label>
        <div className="erp-mods">{relevant.map((x) => <label key={x.id} className={blocked.includes(x.id) ? 'off' : ''}><input type="checkbox" checked={!blocked.includes(x.id)} onChange={() => setBlocked((b) => b.includes(x.id) ? b.filter((y) => y !== x.id) : [...b, x.id])} /><span>{x.label}</span><small>{blocked.includes(x.id) ? 'Turned off' : 'On'}</small></label>)}</div>
      </fieldset>
      <fieldset disabled={!owner}>
        <legend>Plan & notes</legend>
        <div className="erp-plans">{plans.map((p) => <button type="button" key={p} className={plan === p ? 'on' : ''} onClick={() => setPlan(p)}><b>{p}</b><small>${planPrice[p]}/mo</small></button>)}</div>
        <label className="ds-label">Internal notes (platform staff only)<textarea className="ds-input" rows={2} value={notes} onChange={(ev) => setNotes(ev.target.value)} /></label>
      </fieldset>
      {err && <p className="form-error" role="alert">{err}</p>}
      {owner && <button className="ds-btn dark erp-save" onClick={saveControls}>Save controls</button>}
    </div>}

    {tab.startsWith('Users') && <div className="erp-users">{people.map((u) => <div key={u.key} className="erp-urow"><span className="erp-person"><i>{u.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</i><span><b>{u.name}</b><small>{u.role} · {u.email}</small></span></span>
      <span className={`erp-pill ${u.status === 'Active' ? 'good' : u.status === 'Suspended' ? 'bad' : 'warn'}`}>{u.status}</span><small>{when(u.lastActive)}</small>
      {owner && (e.control.users[u.key]
        ? <button className="ds-btn sm" onClick={() => { if (act(e.ws.id, `Restored user ${u.name}`, (x) => { const users = { ...x.users }; delete users[u.key]; return { ...x, users } }, 'user')) syncStaff(u, account, false) }}>Restore</button>
        : <button className="ds-btn sm ghost-red" onClick={() => { const r = prompt(`Why suspend ${u.name}?`); if (r?.trim() && act(e.ws.id, `Suspended user ${u.name} · ${r.trim()}`, (x) => ({ ...x, users: { ...x.users, [u.key]: { status: 'Suspended', reason: r.trim(), at: new Date().toISOString() } } }), 'user')) syncStaff(u, account, true) }}>Suspend</button>)}
    </div>)}</div>}

    {tab === 'Activity' && <ol className="erp-feed">{feed.slice(0, 60).map((a, i) => <li key={i} className={a.kind}><i /><div><b>{a.actor}</b> <span>{a.action}</span><small>{kindLabel[a.kind]}{a.sample && ' · sample'}</small></div><time>{when(a.at)}</time></li>)}{!feed.length && <li className="ds-muted">No activity yet.</li>}</ol>}

    {tab === 'Danger zone' && <div className="erp-controls">
      <div className="erp-danger"><b>Delete workspace</b><small>Moves it to Deleted: hidden from the directory, every user locked out, data kept for 30 days and restorable.</small>
        <button className="ds-btn ghost-red" disabled={!owner || e.control.status === 'Deleted'} onClick={() => { const r = prompt('Reason for deleting ' + e.ws.organization); if (r?.trim()) act(e.ws.id, `Deleted ${e.ws.organization} · ${r.trim()}`, (x) => ({ ...x, status: 'Deleted', reason: r.trim() })) }}><Trash2 size={14} />Delete (restorable)</button></div>
      <div className="erp-danger"><b>Permanently erase</b><small>{e.builtIn ? 'Built-in demo workspaces cannot be erased — delete or hold them instead.' : 'Removes the workspace, its invoices, bookings, staff and settings from this browser. This cannot be undone. Type the organization name to confirm.'}</small>
        {!e.builtIn && <div className="sa-pw-input"><input value={confirmName} placeholder={e.ws.organization} onChange={(ev) => setConfirmName(ev.target.value)} aria-label="Type the organization name to confirm" />
          <button type="button" className="danger" disabled={!owner || confirmName !== e.ws.organization || e.control.status !== 'Deleted'} onClick={purge}><Trash2 size={14} />Erase</button></div>}
        {!e.builtIn && e.control.status !== 'Deleted' && <small>Delete the workspace first, then erase it.</small>}</div>
    </div>}
  </Modal>
}

function exportCsv(name: string, rows: string[][]) {
  const body = rows.map((r) => r.map((c) => /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(',')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = `${name}-${new Date().toLocaleDateString('sv-SE')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

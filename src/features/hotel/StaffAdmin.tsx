import { useMemo, useState, type FormEvent } from 'react'
import {
  AtSign, BadgeCheck, Check, Copy, CopyPlus, Eye, EyeOff, History, KeyRound, Lock, LogIn, LogOut, Pencil, Phone, Plus, RefreshCw, Search, ShieldCheck, ShieldOff, Trash2, Unlock,
  UserCog, UserPlus, Users, X,
} from 'lucide-react'
import { useSession } from '../session/session'
import { Modal, Toggle, useUI } from '../design/kit'
import { useHotelAccess } from './access'
import {
  changeOwnPassword, generatePassword, hashPassword, identifierTaken, kinds, LOCK_AT, modules, mutate, mutateRoles, normPhone, normUser, passwordIssues, phoneIssue,
  readAudit, readRoles, readStaff, roleColors, signIn, strength, suggestUsername, usernameIssue, verifyPassword,
  type Kind, type Level, type Permissions, type Role, type SignInResult, type StaffAccount,
} from './staffAccounts'

const departments = ['Reception', 'Housekeeping', 'Maintenance', 'Food & beverage', 'Security', 'Management', 'Finance']
const ago = (iso?: string) => { if (!iso) return 'Never'; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago` }
const daysLeft = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86400000)
const initials = (n: string) => n.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase()
const emptyPerms = () => Object.fromEntries(modules.map((m) => [m, 'None'])) as Permissions
const permSummary = (p: Permissions) => ({ edit: modules.filter((m) => p[m] === 'Edit').length, view: modules.filter((m) => p[m] === 'View').length })

function pwState(a: StaffAccount) {
  if (!a.password) return { tone: 'bad', text: a.status === 'Invited' ? 'Invite pending' : 'Not set' }
  if (a.password.mustChange) return { tone: 'warn', text: 'Must change at sign-in' }
  const d = daysLeft(a.password.expiresAt)
  return d <= 0 ? { tone: 'bad', text: 'Expired' } : d <= 14 ? { tone: 'warn', text: `Expires in ${d} d` } : { tone: 'good', text: `Set · ${d} d left` }
}

// =====================================================================
export function StaffAdmin({ hotelId, hotelName, domain }: { hotelId: string; hotelName: string; domain: string }) {
  const { account } = useSession()
  const { superadmin } = useHotelAccess(hotelId)
  const ui = useUI()
  const [section, setSection] = useState('People')
  const [list, setList] = useState(() => readStaff(hotelId, domain))
  const [roles, setRoles] = useState(() => readRoles(hotelId))
  const [audit, setAudit] = useState(() => readAudit(hotelId))
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [roleEdit, setRoleEdit] = useState<Role | 'new' | null>(null)
  const [query, setQuery] = useState(''), [roleFilter, setRoleFilter] = useState('All roles'), [statusFilter, setStatusFilter] = useState('All')
  const actor = { name: account.name, superadmin }
  const refresh = () => { setList(readStaff(hotelId, domain)); setRoles(readRoles(hotelId)); setAudit(readAudit(hotelId)) }
  function change(action: string, target: string, fn: (l: StaffAccount[]) => StaffAccount[]) {
    try { mutate(hotelId, actor, action, target, fn); refresh(); return true }
    catch (e) { ui.toast(e instanceof Error ? e.message : 'Not allowed'); return false }
  }
  function changeRoles(action: string, target: string, fn: (r: Role[]) => Role[], sync?: { from: string; to: Role }) {
    try { mutateRoles(hotelId, actor, action, target, fn, sync); refresh(); return true }
    catch (e) { ui.toast(e instanceof Error ? e.message : 'Not allowed'); return false }
  }
  const locked = (a: StaffAccount) => a.failedAttempts >= LOCK_AT
  const q = query.trim().toLowerCase()
  const shown = list.filter((a) => (!q || [a.name, a.username, a.phone, a.email, a.employeeId].join(' ').toLowerCase().includes(q) || (normPhone(q).length >= 4 && normPhone(a.phone).includes(normPhone(q))))
    && (roleFilter === 'All roles' || a.role === roleFilter)
    && (statusFilter === 'All' || (statusFilter === 'Locked' ? locked(a) : statusFilter === 'No password' ? !a.password : a.status === statusFilter)))
  const stats = [
    ['People', list.length, ''], ['Active', list.filter((a) => a.status === 'Active').length, 'good'], ['Roles', roles.length, ''],
    ['Need a password', list.filter((a) => !a.password || a.password.mustChange).length, 'warn'], ['Locked / suspended', list.filter((a) => locked(a) || a.status === 'Suspended').length, 'bad'],
  ] as const
  const roleOf = (name: string) => roles.find((r) => r.name === name)

  return <div className="sa">
    {!superadmin && <div className="sa-lock"><Lock size={18} /><div><b>Only the hotel superadmin can manage staff, roles and passwords</b><small>You can see who has access. Changes are made by the superadmin.</small></div></div>}
    <div className="hp-kpis five">{stats.map(([l, v, t]) => <article key={l} className={`hp-kpi ${t}`}><span>{l}</span><b>{v}</b></article>)}</div>
    <div className="sa-subnav">{['People', 'Roles', 'Sign-in check', 'Audit log'].filter((s) => superadmin || s === 'People' || s === 'Roles').map((s) =>
      <button key={s} className={section === s ? 'on' : ''} onClick={() => setSection(s)}>{s === 'People' ? <Users size={15} /> : s === 'Roles' ? <BadgeCheck size={15} /> : s === 'Sign-in check' ? <LogIn size={15} /> : <History size={15} />}{s}</button>)}</div>

    {section === 'People' && <section className="hp-card wide">
      <header><h2>Staff & employees · {hotelName}</h2>{superadmin && <button className="ds-btn dark sm" onClick={() => setAdding(true)}><UserPlus size={15} />Add staff</button>}</header>
      <div className="sa-filters">
        <label className="sa-search"><Search size={15} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, username, mobile or employee ID" aria-label="Search staff" /></label>
        <select className="ds-input sm" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Role">{['All roles', ...roles.map((r) => r.name)].map((r) => <option key={r}>{r}</option>)}</select>
        <select className="ds-input sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status">{['All', 'Active', 'Invited', 'Suspended', 'Locked', 'No password'].map((r) => <option key={r}>{r}</option>)}</select>
      </div>
      <div className="hp-table-wrap"><table className="hp-table sa-table"><thead><tr><th>Person</th><th>Sign-in</th><th>Role</th><th>Type</th><th>Status</th>{superadmin && <th>Password</th>}<th>2-step</th><th>Last sign-in</th>{superadmin && <th />}</tr></thead>
        <tbody>{shown.map((a) => { const pw = pwState(a); const r = roleOf(a.role); return <tr key={a.id}>
          <td><span className="sa-person"><i style={{ background: r?.color ? `linear-gradient(135deg, ${r.color}55, ${r.color})` : undefined }}>{initials(a.name)}</i><span><b>{a.name}</b><small>{a.employeeId} · {a.jobTitle}</small></span></span></td>
          <td><span className="sa-ids"><span><AtSign size={12} />{a.username}</span><span><Phone size={12} />{a.phone}</span></span></td>
          <td><span className="sa-role" style={{ ['--c' as string]: r?.color ?? '#64748b' }}>{a.role}</span>{a.custom && <small className="block hp-muted">customised</small>}</td>
          <td>{a.kind}<small className="block hp-muted">{a.department}</small></td>
          <td><span className={`hp-pill ${a.status === 'Active' && !locked(a) ? 'good' : a.status === 'Invited' ? '' : 'bad'}`}>{locked(a) ? 'Locked' : a.status}</span></td>
          {superadmin && <td><span className={`hp-pill ${pw.tone}`}>{pw.text}</span></td>}
          <td>{a.mfa ? <span className="hp-pill good"><ShieldCheck size={12} />On</span> : <span className="hp-pill">Off</span>}</td>
          <td>{ago(a.lastLogin)}</td>
          {superadmin && <td className="r"><button className="ds-btn sm" onClick={() => setEditing(a.id)}><UserCog size={14} />Manage</button></td>}
        </tr> })}
          {!shown.length && <tr><td colSpan={9} className="hp-muted">No one matches these filters.</td></tr>}</tbody></table></div>
    </section>}

    {section === 'Roles' && <section className="hp-card wide">
      <header><h2>Roles & permissions</h2>{superadmin && <button className="ds-btn dark sm" onClick={() => setRoleEdit('new')}><Plus size={15} />Create role</button>}</header>
      <div className="sa-roles">{roles.map((r, i) => { const n = list.filter((a) => a.role === r.name).length; const s = permSummary(r.permissions); return <article key={r.id} className="sa-role-card" style={{ ['--c' as string]: r.color, animationDelay: `${i * 40}ms` }}>
        <div className="sa-role-top"><i /><b>{r.name}</b>{r.system ? <span className="hp-pill">Built-in</span> : <span className="hp-pill good">Custom</span>}</div>
        <p>{r.description || 'No description'}</p>
        <div className="sa-perm-chips">{modules.filter((m) => r.permissions[m] !== 'None').map((m) => <span key={m} className={r.permissions[m] === 'Edit' ? 'edit' : 'view'}>{m}</span>)}{!s.edit && !s.view && <span>No access</span>}</div>
        <footer><span className="hp-muted"><Users size={13} /> {n} {n === 1 ? 'person' : 'people'} · {s.edit} edit · {s.view} view</span>
          {superadmin && <span className="sa-role-actions">
            <button className="ds-icon-btn soft" aria-label={`Edit ${r.name}`} onClick={() => setRoleEdit(r)}><Pencil size={14} /></button>
            <button className="ds-icon-btn soft" aria-label={`Duplicate ${r.name}`} onClick={() => setRoleEdit({ ...r, id: '', name: `${r.name} (copy)`, system: false })}><CopyPlus size={14} /></button>
            <button className="ds-icon-btn soft" aria-label={`Delete ${r.name}`} disabled={r.system || n > 0} title={r.system ? 'Built-in roles cannot be deleted' : n ? 'Move people to another role first' : 'Delete role'}
              onClick={() => { if (confirm(`Delete the role “${r.name}”?`) && changeRoles('Deleted role', r.name, (rs) => rs.filter((x) => x.id !== r.id))) ui.toast(`Role ${r.name} deleted`) }}><Trash2 size={14} /></button></span>}</footer>
      </article> })}</div>
    </section>}

    {section === 'Sign-in check' && superadmin && <SignInCheck hotelId={hotelId} hotelName={hotelName} after={refresh} />}

    {section === 'Audit log' && superadmin && <section className="hp-card wide"><header><h2><History size={17} /> Audit log</h2><small>Every change and sign-in attempt is recorded</small></header>
      {audit.length ? <ul className="sa-audit">{audit.slice(0, 60).map((e, i) => <li key={i}><time>{new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time><b>{e.by}</b><span>{e.action}</span><em>{e.target}</em></li>)}</ul>
        : <p className="hp-muted">No changes yet.</p>}</section>}

    {adding && <AddStaff list={list} roles={roles} domain={domain} close={() => setAdding(false)} onSave={async (draft, pw, again) => {
      const password = pw ? await hashPassword(pw.value, pw.mustChange) : undefined
      const id = `${hotelId}-u${Date.now()}`
      const ok = change(password ? 'Created account with password' : 'Invited by SMS', `${draft.name} (@${draft.username})`, (l) => [...l, { ...draft, id, password, status: password ? 'Active' : 'Invited', mfa: draft.role.toLowerCase().includes('manager'), failedAttempts: 0, createdAt: new Date().toISOString() }])
      if (ok) { ui.toast(`${draft.name} added · signs in as @${draft.username} or ${draft.phone}`); if (!again) setAdding(false) }
      return ok
    }} />}
    {editing && list.find((a) => a.id === editing) && <ManageStaff account={list.find((a) => a.id === editing)!} list={list} roles={roles} close={() => setEditing(null)} change={change} />}
    {roleEdit && <RoleEditor role={roleEdit === 'new' ? null : roleEdit} roles={roles} members={roleEdit === 'new' ? 0 : list.filter((a) => a.role === roleEdit.name).length} close={() => setRoleEdit(null)}
      save={(role, applyToMembers) => {
        const existing = roles.find((r) => r.id === role.id)
        const ok = existing ? changeRoles('Updated role', role.name, (rs) => rs.map((r) => r.id === role.id ? role : r), applyToMembers ? { from: existing.name, to: role } : undefined)
          : changeRoles('Created role', role.name, (rs) => [...rs, { ...role, id: 'role-' + Date.now(), system: false, createdAt: new Date().toISOString() }])
        if (ok) { ui.toast(`Role ${role.name} ${existing ? 'updated' : 'created'}`); setRoleEdit(null) }
      }} />}
  </div>
}

// ---------- password input ----------
function PasswordField({ value, onChange, name, username = '' }: { value: string; onChange: (v: string) => void; name: string; username?: string }) {
  const [show, setShow] = useState(false)
  const issues = passwordIssues(value, name, username)
  const s = strength(value)
  return <div className="sa-pw">
    <div className="sa-pw-input"><KeyRound size={16} /><input type={show ? 'text' : 'password'} value={value} autoComplete="new-password" placeholder="Set an individual password" onChange={(e) => onChange(e.target.value)} aria-label="New password" />
      <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((x) => !x)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      <button type="button" onClick={() => { onChange(generatePassword()); setShow(true) }}><RefreshCw size={14} />Generate</button>
      {value && <button type="button" aria-label="Copy password" onClick={() => navigator.clipboard?.writeText(value)}><Copy size={14} /></button>}</div>
    <div className="sa-meter" data-s={value ? s : -1}><i /><i /><i /><i /><span>{!value ? 'No password yet' : ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'][s]}</span></div>
    {value && <ul className="sa-rules">{['at least 12 characters', 'a lowercase letter', 'an uppercase letter', 'a number', 'a symbol', 'not the person’s name', 'no common words'].map((r) => <li key={r} className={issues.includes(r) ? '' : 'ok'}>{issues.includes(r) ? <X size={12} /> : <Check size={12} />}{r}</li>)}</ul>}
  </div>
}

// ---------- add staff ----------
type Draft = Omit<StaffAccount, 'id' | 'status' | 'mfa' | 'failedAttempts' | 'createdAt' | 'password'>
function AddStaff({ list, roles, domain, close, onSave }: { list: StaffAccount[]; roles: Role[]; domain: string; close: () => void; onSave: (d: Draft, pw: { value: string; mustChange: boolean } | null, again: boolean) => Promise<boolean> }) {
  const blank = { name: '', kind: 'Employee' as Kind, jobTitle: '', department: 'Reception', startDate: new Date().toISOString().slice(0, 10), managerId: '', role: roles[1]?.name ?? roles[0]!.name, username: '', phone: '+880 ', email: '' }
  const [f, setF] = useState(blank)
  const [userTouched, setUserTouched] = useState(false)
  const [mode, setMode] = useState<'password' | 'invite'>('password'), [pw, setPw] = useState(''), [mustChange, setMustChange] = useState(true)
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const set = (k: keyof typeof blank, v: string) => { setF((x) => ({ ...x, [k]: v, ...(k === 'name' && !userTouched ? { username: suggestUsername(v, list) } : {}) })); setError('') }
  const role = roles.find((r) => r.name === f.role)
  const uIssue = usernameIssue(normUser(f.username)), pIssue = phoneIssue(f.phone)
  const taken = identifierTaken(list, { username: f.username, phone: f.phone, email: f.email })
  const uErr = uIssue || (taken.startsWith('Username') ? taken : ''), pErr = taken.startsWith('This mobile') ? taken : pIssue
  const nextId = `EMP-${String(1001 + list.length)}`
  async function submit(e: FormEvent, again = false) {
    e.preventDefault()
    if (!f.name.trim()) return setError('Enter the person’s full name.')
    if (uIssue || pIssue) return setError(uIssue || pIssue)
    if (taken) return setError(taken)
    if (mode === 'password' && passwordIssues(pw, f.name, f.username).length) return setError('The password does not meet the policy yet.')
    setBusy(true)
    const ok = await onSave({ name: f.name.trim(), kind: f.kind, jobTitle: f.jobTitle.trim() || f.role, department: f.department, startDate: f.startDate, managerId: f.managerId || undefined, role: f.role,
      username: normUser(f.username), phone: f.phone.trim(), email: f.email.trim() || '', employeeId: nextId, permissions: { ...role!.permissions } }, mode === 'password' ? { value: pw, mustChange } : null, again)
    setBusy(false)
    if (ok && again) { setF({ ...blank, role: f.role, department: f.department, kind: f.kind }); setPw(''); setUserTouched(false) }
  }
  return <Modal wide title="Add staff member" icon={<UserPlus size={20} />} tone="violet" context="Hotel superadmin · staff administration" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn" disabled={busy} onClick={(e) => submit(e, true)}>Save & add another</button><button className="ds-btn dark" form="sa-add" disabled={busy}>{busy ? 'Saving…' : mode === 'password' ? 'Create account' : 'Send SMS invite'}</button></>}>
    <form id="sa-add" className="sa-add" onSubmit={(e) => submit(e)}>
      <fieldset><legend><Users size={15} />Person <small>{nextId}</small></legend>
        <div className="ds-form grid2">
          <label className="ds-label">Full name<input className="ds-input" autoFocus value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Sadia Akter" /></label>
          <div className="ds-label">Type<div className="sa-mode">{kinds.map((k) => <button type="button" key={k} className={f.kind === k ? 'on' : ''} onClick={() => set('kind', k)}>{k}</button>)}</div></div>
          <label className="ds-label">Job title<input className="ds-input" value={f.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} placeholder="e.g. Room attendant" /></label>
          <label className="ds-label">Department<select className="ds-input" value={f.department} onChange={(e) => set('department', e.target.value)}>{departments.map((d) => <option key={d}>{d}</option>)}</select></label>
          <label className="ds-label">Start date<input className="ds-input" type="date" value={f.startDate} onChange={(e) => set('startDate', e.target.value)} /></label>
          <label className="ds-label">Reports to<select className="ds-input" value={f.managerId} onChange={(e) => set('managerId', e.target.value)}><option value="">—</option>{list.filter((a) => a.status !== 'Suspended').map((a) => <option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}</select></label>
        </div></fieldset>
      <fieldset><legend><LogIn size={15} />Sign-in details <small>they can sign in with either</small></legend>
        <div className="ds-form grid2">
          <label className="ds-label">Username<div className="sa-pw-input"><AtSign size={15} /><input value={f.username} onChange={(e) => { setUserTouched(true); set('username', e.target.value.toLowerCase()) }} placeholder="sadia.akter" aria-label="Username" /></div>
            {f.username && <small className={uErr ? 'sa-err' : 'sa-ok'}>{uErr || <><Check size={12} />@{normUser(f.username)} is available</>}</small>}</label>
          <label className="ds-label">Mobile number<div className="sa-pw-input"><Phone size={15} /><input value={f.phone} inputMode="tel" onChange={(e) => set('phone', e.target.value)} placeholder="+880 17xx xxx xxx" aria-label="Mobile number" /></div>
            {normPhone(f.phone).length > 3 && <small className={pErr ? 'sa-err' : 'sa-ok'}>{pErr || <><Check size={12} />Can sign in with this number</>}</small>}</label>
          <label className="ds-label full">Email (optional)<input className="ds-input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} placeholder={`${f.username || 'name'}@${domain}`} /></label>
        </div></fieldset>
      <fieldset><legend><BadgeCheck size={15} />Role</legend>
        <div className="sa-role-pick">{roles.map((r) => <button type="button" key={r.id} className={f.role === r.name ? 'on' : ''} style={{ ['--c' as string]: r.color }} onClick={() => set('role', r.name)}><i />{r.name}</button>)}</div>
        {role && <div className="sa-perm-chips">{modules.map((m) => <span key={m} className={role.permissions[m] === 'Edit' ? 'edit' : role.permissions[m] === 'View' ? 'view' : 'none'}>{m} · {role.permissions[m]}</span>)}</div>}
      </fieldset>
      <fieldset><legend><KeyRound size={15} />Password</legend>
        <div className="sa-mode"><button type="button" className={mode === 'password' ? 'on' : ''} onClick={() => setMode('password')}>Set password now</button><button type="button" className={mode === 'invite' ? 'on' : ''} onClick={() => setMode('invite')}>Send SMS invite</button></div>
        {mode === 'password' ? <><PasswordField value={pw} onChange={setPw} name={f.name} username={f.username} />
          <label className="ds-check"><input type="checkbox" checked={mustChange} onChange={(e) => setMustChange(e.target.checked)} /> Must change it at first sign-in</label>
          <small className="hp-muted">Share it in person. It is stored only as a salted hash and cannot be shown again.</small></>
          : <small className="hp-muted">They get a one-time link by SMS to {f.phone || 'their mobile'} and set their own password.</small>}
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  </Modal>
}

// ---------- role editor ----------
function RoleEditor({ role, roles, members, close, save }: { role: Role | null; roles: Role[]; members: number; close: () => void; save: (r: Role, applyToMembers: boolean) => void }) {
  const [r, setR] = useState<Role>(role ?? { id: '', name: '', description: '', color: roleColors[roles.length % roleColors.length]!, permissions: emptyPerms(), system: false, createdAt: '' })
  const [apply, setApply] = useState(true)
  const [error, setError] = useState('')
  const isNew = !role || !role.id
  const setAll = (level: Level) => setR((x) => ({ ...x, permissions: Object.fromEntries(modules.map((m) => [m, level])) as Permissions }))
  function submit(e: FormEvent) {
    e.preventDefault()
    const name = r.name.trim()
    if (name.length < 2) return setError('Give the role a name.')
    if (roles.some((x) => x.id !== r.id && x.name.toLowerCase() === name.toLowerCase())) return setError('A role with this name already exists.')
    if (!modules.some((m) => r.permissions[m] !== 'None')) return setError('Give the role access to at least one area.')
    save({ ...r, name }, apply)
  }
  return <Modal wide title={isNew ? 'Create role' : `Edit role · ${role!.name}`} icon={<BadgeCheck size={20} />} tone="violet" context="Hotel superadmin · roles & permissions" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" form="sa-role">{isNew ? 'Create role' : 'Save role'}</button></>}>
    <form id="sa-role" className="sa-section" onSubmit={submit}>
      <div className="ds-form grid2">
        <label className="ds-label">Role name<input className="ds-input" autoFocus value={r.name} disabled={!!role?.system} onChange={(e) => { setR({ ...r, name: e.target.value }); setError('') }} placeholder="e.g. Shift supervisor" /></label>
        <div className="ds-label">Colour<div className="sa-swatches">{roleColors.map((c) => <button type="button" key={c} aria-label={`Colour ${c}`} className={r.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setR({ ...r, color: c })} />)}</div></div>
        <label className="ds-label full">Description<input className="ds-input" value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} placeholder="What this role is for" /></label>
      </div>
      <div className="sa-matrix-head"><b>Permissions</b><span className="hp-muted">Set every area to</span>{(['None', 'View', 'Edit'] as Level[]).map((l) => <button type="button" key={l} className="ds-chip" onClick={() => setAll(l)}>{l}</button>)}</div>
      <table className="hp-table sa-matrix"><thead><tr><th>Area</th><th>None</th><th>View</th><th>Edit</th></tr></thead>
        <tbody>{modules.map((m) => <tr key={m}><td><b>{m}</b></td>{(['None', 'View', 'Edit'] as Level[]).map((l) => <td key={l}><button type="button" className={`sa-radio ${r.permissions[m] === l ? 'on ' + l.toLowerCase() : ''}`} aria-pressed={r.permissions[m] === l} aria-label={`${m}: ${l}`} onClick={() => setR((x) => ({ ...x, permissions: { ...x.permissions, [m]: l } }))} /></td>)}</tr>)}</tbody></table>
      {!isNew && members > 0 && <label className="ds-check"><input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} /> Apply these permissions to the {members} {members === 1 ? 'person' : 'people'} in this role (customised people keep theirs)</label>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  </Modal>
}

// ---------- sign-in check ----------
function SignInCheck({ hotelId, hotelName, after }: { hotelId: string; hotelName: string; after: () => void }) {
  const [id, setId] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SignInResult | null>(null)
  const [next, setNext] = useState(''), [changed, setChanged] = useState(false), [error, setError] = useState('')
  const message = useMemo(() => {
    if (!result || result.ok) return ''
    return { unknown: 'No account with that username or mobile number.', wrong: `Wrong password · ${result.attemptsLeft} attempt${result.attemptsLeft === 1 ? '' : 's'} left before the account locks.`, locked: 'Account locked after too many failed attempts. The superadmin must unlock it.', suspended: 'This account is suspended.', invited: 'Invite not accepted yet — no password set.', 'no-password': 'No password has been set for this account.' }[result.reason]
  }, [result])
  async function go(e: FormEvent) { e.preventDefault(); setBusy(true); setChanged(false); setResult(await signIn(hotelId, id, pw)); setBusy(false); after() }
  return <div className="sa-signin-wrap">
    <section className="hp-card sa-signin">
      <div className="sa-signin-head"><span><LogIn size={20} /></span><div><b>Staff sign-in</b><small>{hotelName}</small></div></div>
      {result?.ok ? <div className="sa-section">
        <div className="sa-welcome"><i>{initials(result.account.name)}</i><div><b>Welcome, {result.account.name.split(' ')[0]}</b><small>@{result.account.username} · {result.account.role}</small></div></div>
        {(result.mustChange || result.expired) && !changed ? <form className="sa-section" onSubmit={async (e) => { e.preventDefault(); try { await changeOwnPassword(hotelId, result.account.id, next); setChanged(true); setNext(''); after() } catch (err) { setError(err instanceof Error ? err.message : 'Could not change password') } }}>
          <div className="sa-lock warn"><KeyRound size={16} /><div><b>{result.expired ? 'Your password has expired' : 'Set your own password'}</b><small>The superadmin gave you a temporary password.</small></div></div>
          <PasswordField value={next} onChange={(v) => { setNext(v); setError('') }} name={result.account.name} username={result.account.username} />
          {error && <p className="form-error">{error}</p>}
          <button className="ds-btn dark" disabled={!next}>Save new password</button></form>
          : <><p className="hp-muted">{changed ? 'Password updated. ' : ''}This person can open:</p>
            <div className="sa-perm-chips">{modules.filter((m) => result.account.permissions[m] !== 'None').map((m) => <span key={m} className={result.account.permissions[m] === 'Edit' ? 'edit' : 'view'}>{m} · {result.account.permissions[m]}</span>)}</div></>}
        <button className="ds-btn" onClick={() => { setResult(null); setPw(''); setNext(''); setError(''); setChanged(false) }}><LogOut size={15} />Sign out</button>
      </div> : <form className="sa-section" onSubmit={go}>
        <label className="ds-label">Username or mobile number<div className="sa-pw-input"><AtSign size={15} /><input value={id} onChange={(e) => setId(e.target.value)} placeholder="ari.khan or +880 171 100 310" autoComplete="username" aria-label="Username or mobile number" /></div></label>
        <label className="ds-label">Password<div className="sa-pw-input"><KeyRound size={15} /><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" aria-label="Password" /></div></label>
        {message && <p className="form-error" role="alert">{message}</p>}
        <button className="ds-btn dark" disabled={busy || !id || !pw}>{busy ? 'Checking…' : 'Sign in'}</button>
      </form>}
    </section>
    <section className="hp-card"><header><h2>How staff sign in</h2></header>
      <ul className="sa-howto"><li><AtSign size={15} /><span>With their <b>username</b> or <b>mobile number</b> (any format — +880, spaces or dashes are fine) and the password the superadmin set.</span></li>
        <li><KeyRound size={15} /><span>Temporary passwords must be replaced at first sign-in; expired passwords too.</span></li>
        <li><Lock size={15} /><span>After {LOCK_AT} wrong passwords the account locks until the superadmin unlocks it.</span></li>
        <li><History size={15} /><span>Every attempt — successful or not — is written to the audit log.</span></li></ul>
      <small className="hp-muted">Demo: credentials are checked in this browser. A live system verifies them on the server.</small></section>
  </div>
}

// ---------- manage one person ----------
function ManageStaff({ account: a, list, roles, close, change }: { account: StaffAccount; list: StaffAccount[]; roles: Role[]; close: () => void; change: (action: string, target: string, fn: (l: StaffAccount[]) => StaffAccount[]) => boolean }) {
  const ui = useUI()
  const [section, setSection] = useState('Password')
  const [pw, setPw] = useState(''), [mustChange, setMustChange] = useState(true), [expiry, setExpiry] = useState(90), [busy, setBusy] = useState(false)
  const [test, setTest] = useState(''), [testResult, setTestResult] = useState<null | boolean>(null), [confirmName, setConfirmName] = useState('')
  const [ids, setIds] = useState({ username: a.username, phone: a.phone, email: a.email }), [idError, setIdError] = useState('')
  const edit = (action: string, fn: (x: StaffAccount) => StaffAccount) => change(action, a.name, (l) => l.map((x) => x.id === a.id ? fn(x) : x))
  const role = roles.find((r) => r.name === a.role)
  async function savePassword() {
    if (passwordIssues(pw, a.name, a.username).length) return ui.toast('The password does not meet the policy yet.')
    setBusy(true)
    const password = await hashPassword(pw, mustChange, expiry)
    if (edit(a.password ? 'Reset password' : 'Set password', (x) => ({ ...x, password, status: x.status === 'Invited' ? 'Active' : x.status, failedAttempts: 0 }))) { ui.toast(`Password ${a.password ? 'reset' : 'set'} for ${a.name}${mustChange ? ' · must change at next sign-in' : ''}`); setPw('') }
    setBusy(false)
  }
  function saveIds() {
    const u = normUser(ids.username)
    const issue = usernameIssue(u) || phoneIssue(ids.phone) || identifierTaken(list, ids, a.id)
    if (issue) return setIdError(issue)
    if (edit('Changed sign-in details', (x) => ({ ...x, username: u, phone: ids.phone.trim(), email: ids.email.trim() }))) { ui.toast('Sign-in details updated'); setIdError('') }
  }
  return <Modal wide title={a.name} icon={<UserCog size={20} />} tone="violet" context={`Staff administration · ${a.role} · @${a.username}`} onClose={close} footer={<button className="ds-btn dark" onClick={close}>Done</button>}>
    <div className="sa-tabs">{['Password', 'Sign-in', 'Role & permissions', 'Profile', 'Security'].map((s) => <button key={s} className={section === s ? 'on' : ''} onClick={() => setSection(s)}>{s}</button>)}</div>
    {section === 'Password' && <div className="sa-section">
      <p className="hp-muted">Current: <b>{pwState(a).text}</b>{a.password && <> · set {new Date(a.password.setAt).toLocaleDateString('en-GB')} · PBKDF2-SHA-256, {a.password.iterations.toLocaleString()} rounds</>}</p>
      <PasswordField value={pw} onChange={setPw} name={a.name} username={a.username} />
      <div className="sa-opts"><label className="ds-check"><input type="checkbox" checked={mustChange} onChange={(e) => setMustChange(e.target.checked)} /> Require a new password at next sign-in</label>
        <label>Expires after <select className="ds-input sm" value={expiry} onChange={(e) => setExpiry(Number(e.target.value))}>{[30, 60, 90, 180].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label></div>
      <button className="ds-btn dark" disabled={busy || !pw} onClick={savePassword}><KeyRound size={15} />{busy ? 'Saving…' : a.password ? 'Reset password' : 'Set password'}</button>
      {a.password && <div className="sa-verify"><b>Check a password</b><small>Confirms what the person is typing without ever revealing the stored one.</small>
        <div className="sa-pw-input"><input type="password" value={test} placeholder="Type to verify" onChange={(e) => { setTest(e.target.value); setTestResult(null) }} aria-label="Password to verify" /><button type="button" onClick={async () => setTestResult(await verifyPassword(a, test))}>Verify</button></div>
        {testResult !== null && <span className={`hp-pill ${testResult ? 'good' : 'bad'}`}>{testResult ? 'Matches' : 'Does not match'}</span>}</div>}
    </div>}
    {section === 'Sign-in' && <div className="sa-section">
      <p className="hp-muted">{a.name} can sign in with any of these. Each must be unique in this hotel.</p>
      <div className="ds-form grid2">
        <label className="ds-label">Username<div className="sa-pw-input"><AtSign size={15} /><input value={ids.username} onChange={(e) => { setIds({ ...ids, username: e.target.value.toLowerCase() }); setIdError('') }} aria-label="Username" /></div></label>
        <label className="ds-label">Mobile number<div className="sa-pw-input"><Phone size={15} /><input value={ids.phone} inputMode="tel" onChange={(e) => { setIds({ ...ids, phone: e.target.value }); setIdError('') }} aria-label="Mobile number" /></div></label>
        <label className="ds-label full">Email (optional)<input className="ds-input" type="email" value={ids.email} onChange={(e) => { setIds({ ...ids, email: e.target.value }); setIdError('') }} /></label>
      </div>
      {idError && <p className="form-error" role="alert">{idError}</p>}
      <button className="ds-btn dark" onClick={saveIds} disabled={ids.username === a.username && ids.phone === a.phone && ids.email === a.email}>Save sign-in details</button>
    </div>}
    {section === 'Role & permissions' && <div className="sa-section">
      <div className="sa-role-pick">{roles.map((r) => <button type="button" key={r.id} className={a.role === r.name ? 'on' : ''} style={{ ['--c' as string]: r.color }} onClick={() => edit(`Assigned role ${r.name}`, (x) => ({ ...x, role: r.name, permissions: { ...r.permissions }, custom: false }))}><i />{r.name}</button>)}</div>
      <div className="sa-matrix-head"><b>Permissions for {a.name.split(' ')[0]}</b>{a.custom ? <><span className="hp-pill warn">Customised</span>{role && <button className="ds-chip" onClick={() => edit('Reset permissions to role', (x) => ({ ...x, permissions: { ...role.permissions }, custom: false }))}>Reset to {role.name}</button>}</> : <span className="hp-muted">Matches the {a.role} role</span>}</div>
      <table className="hp-table sa-matrix"><thead><tr><th>Area</th><th>None</th><th>View</th><th>Edit</th></tr></thead>
        <tbody>{modules.map((m) => <tr key={m}><td><b>{m}</b></td>{(['None', 'View', 'Edit'] as Level[]).map((l) => <td key={l}><button className={`sa-radio ${a.permissions[m] === l ? 'on ' + l.toLowerCase() : ''}`} aria-pressed={a.permissions[m] === l} aria-label={`${m}: ${l}`} onClick={() => edit(`Set ${m} to ${l}`, (x) => ({ ...x, permissions: { ...x.permissions, [m]: l }, custom: true }))} /></td>)}</tr>)}</tbody></table>
    </div>}
    {section === 'Profile' && <div className="ds-form grid2 sa-section">
      <label className="ds-label">Full name<input className="ds-input" defaultValue={a.name} onBlur={(e) => e.target.value.trim() && e.target.value !== a.name && edit('Renamed', (x) => ({ ...x, name: e.target.value.trim() }))} /></label>
      <label className="ds-label">Type<select className="ds-input" value={a.kind} onChange={(e) => edit(`Type set to ${e.target.value}`, (x) => ({ ...x, kind: e.target.value as Kind }))}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label className="ds-label">Job title<input className="ds-input" defaultValue={a.jobTitle} onBlur={(e) => e.target.value !== a.jobTitle && edit('Changed job title', (x) => ({ ...x, jobTitle: e.target.value }))} /></label>
      <label className="ds-label">Department<select className="ds-input" value={a.department} onChange={(e) => edit(`Moved to ${e.target.value}`, (x) => ({ ...x, department: e.target.value }))}>{departments.map((d) => <option key={d}>{d}</option>)}</select></label>
      <label className="ds-label">Employee ID<input className="ds-input" value={a.employeeId} readOnly /></label>
      <label className="ds-label">Start date<input className="ds-input" type="date" defaultValue={a.startDate} onBlur={(e) => e.target.value !== a.startDate && edit('Changed start date', (x) => ({ ...x, startDate: e.target.value }))} /></label>
      <label className="ds-label full">Reports to<select className="ds-input" value={a.managerId ?? ''} onChange={(e) => edit('Changed manager', (x) => ({ ...x, managerId: e.target.value || undefined }))}><option value="">—</option>{list.filter((x) => x.id !== a.id).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.role}</option>)}</select></label>
    </div>}
    {section === 'Security' && <div className="sa-section">
      <label className="hp-access-row"><span><b>2-step verification</b><small>Require a one-time code by SMS to {a.phone} at every sign-in</small></span><Toggle checked={a.mfa} label="2-step verification" onChange={(v) => edit(v ? 'Required 2-step verification' : 'Removed 2-step verification', (x) => ({ ...x, mfa: v }))} /></label>
      <div className="hp-access-row"><span><b>Failed sign-in attempts: {a.failedAttempts}</b><small>{a.failedAttempts >= LOCK_AT ? 'Account is locked' : `Locks after ${LOCK_AT} attempts`}</small></span><button className="ds-btn sm" disabled={!a.failedAttempts} onClick={() => edit('Unlocked account', (x) => ({ ...x, failedAttempts: 0 }))}><Unlock size={14} />Unlock</button></div>
      <div className="hp-access-row"><span><b>Active sessions</b><small>Last sign-in {ago(a.lastLogin)}</small></span><button className="ds-btn sm" onClick={() => edit('Signed out of all devices', (x) => ({ ...x }))}><LogOut size={14} />Sign out everywhere</button></div>
      <div className="hp-access-row"><span><b>{a.status === 'Suspended' ? 'Account suspended' : 'Suspend account'}</b><small>Blocks sign-in but keeps their history and shifts</small></span>
        <button className={`ds-btn sm ${a.status === 'Suspended' ? '' : 'ghost-red'}`} onClick={() => edit(a.status === 'Suspended' ? 'Reactivated account' : 'Suspended account', (x) => ({ ...x, status: x.status === 'Suspended' ? 'Active' : 'Suspended' }))}>{a.status === 'Suspended' ? <><ShieldCheck size={14} />Reactivate</> : <><ShieldOff size={14} />Suspend</>}</button></div>
      <div className="sa-danger"><b>Offboard {a.name}</b><small>Deletes the account, its sign-in details and password. Type their name to confirm.</small>
        <div className="sa-pw-input"><input value={confirmName} placeholder={a.name} onChange={(e) => setConfirmName(e.target.value)} aria-label="Type the name to confirm" />
          <button type="button" className="danger" disabled={confirmName !== a.name} onClick={() => { if (change('Offboarded account', a.name, (l) => l.filter((x) => x.id !== a.id))) { ui.toast(`${a.name} offboarded`); close() } }}><Trash2 size={14} />Offboard</button></div></div>
    </div>}
  </Modal>
}

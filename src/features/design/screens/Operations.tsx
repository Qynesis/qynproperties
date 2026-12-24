import { useRef, useState, type FormEvent } from 'react'
import { Bell, CalendarDays, Check, Cloud, Download, FileText, Lock, Plus, Receipt, ShieldCheck, Star, Upload, User, UsersRound, Zap } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import * as D from '../data'
import { Avatar, Bar, Chevrons, Header, KpiRow, Panel, Pill, Toggle, taka, useUI } from '../kit'
import { useStore } from '../store'
import { downloadText } from '../../../shared/lib/download'
import { accounts } from '../../session/accounts'

// =====================================================================
// Procurement & stock
// =====================================================================
const poStage: Record<string, number> = { Received: 4, 'Waiting approval': 2, Ordered: 3, '3 quotes in': 1, Billed: 5, Approved: 3 }
export function Procurement() {
  const ui = useUI()
  const { update } = useStore()
  const [tab, setTab] = useState('Orders')
  const [pos, setPos] = useState(D.purchaseOrders)
  const [stock, setStock] = useState(D.stock)
  const [selected, setSelected] = useState('PO-1041')
  const po = pos.find((p) => p.id === selected) ?? pos[0]!
  const low = stock.filter((s) => s.onHand < s.reorder)
  const waiting = pos.find((p) => p.status === 'Waiting approval')
  function approve(id: string) {
    setPos((list) => list.map((p) => p.id === id ? { ...p, status: 'Ordered', tone: 'blue' } : p))
    update((d) => { d.approvals = d.approvals.filter((a) => !a.title.startsWith(id)); const e = d.expenses.find((x) => x.id === 'EX-4'); if (e && id === 'PO-1042') e.status = 'Approved' })
    setSelected(id); ui.toast(`${id} approved and sent to the vendor`)
  }
  const poTable = <Panel title="Purchase orders & requests" flush><table className="ds-table"><thead><tr><th>Number</th><th>Vendor</th><th>For</th><th className="r">Total</th><th>Status</th></tr></thead>
    <tbody>{pos.map((p) => <tr key={p.id} className={`clickable ${p.id === selected ? 'sel' : ''}`} onClick={() => setSelected(p.id)}><td>{p.id}</td><td>{p.vendor}</td><td>{p.for}</td><td className="r">{taka(p.total)}</td><td><Pill tone={p.tone}>{p.status}</Pill></td></tr>)}</tbody></table></Panel>
  const vendorCard = <Panel title="Vendors"><ul className="ds-list">{D.vendors.map((v) => <li key={v.name} className="ds-list-row"><div className="grow"><span className="ds-inline"><Avatar initials={v.initials} /><b>{v.name}</b></span><small>{v.meta}</small></div><span className="ds-inline"><Star size={13} className="fill-star" />{v.rating}</span></li>)}</ul></Panel>
  const stockCard = <Panel title="Stock levels" aside={<>{low.length > 0 && <Pill tone="red">{low.length} below reorder</Pill>}<button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'Issue stock to a work order', fields: ['Item', 'Quantity', 'Work order'], submit: 'Issue', done: 'Stock issued to work order', onSubmit: (v) => setStock((s) => s.map((x) => x.item.toLowerCase().startsWith((v.Item ?? '').toLowerCase().slice(0, 4)) ? { ...x, onHand: Math.max(0, x.onHand - (Number(v.Quantity) || 0)) } : x)) })}>Issue to work order</button></>} flush>
    <table className="ds-table"><thead><tr><th>Item</th><th>Store</th><th className="r">On hand</th><th className="r">Reorder at</th><th className="r">Value</th></tr></thead>
      <tbody>{stock.map((s) => <tr key={s.item}><td>{s.item}</td><td>{s.store}</td><td className={`r ${s.onHand < s.reorder ? 'text-red strong' : ''}`}>{s.onHand}</td><td className="r">{s.reorder}</td><td className="r">{taka(s.value)}</td></tr>)}</tbody></table>
    {low.length > 0 && <div className="ds-panel-foot"><span className="ds-muted">Auto-draft request ready for {low.map((l) => l.item).join(' and ')}.</span><button className="ds-btn sm" onClick={() => { setPos((p) => [{ id: 'PR-' + (220 + p.length), vendor: '—', for: `Restock · ${low.map((l) => l.item).join(', ')}`, total: 18400, status: '3 quotes in', tone: 'neutral' }, ...p]); setStock((s) => s.map((x) => x.onHand < x.reorder ? { ...x, onHand: x.reorder } : x)); ui.toast('Purchase request raised · stock reserved on arrival') }}>Raise request</button></div>}
  </Panel>
  return <div className="ds-page">
    <Header eyebrow="Operations" title="Procurement & stock" description="Purchase request → quotation → approval → order → goods receipt → vendor bill" tabs={['Orders', 'Vendors', 'Stock', 'Moves']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'New purchase request', fields: ['Item', 'Quantity', 'Needed for'], submit: 'Submit request', done: 'Purchase request submitted for quotes', onSubmit: (v) => setPos((p) => [{ id: 'PR-' + (220 + p.length), vendor: '—', for: `${v.Item} ×${v.Quantity}`, total: 0, status: '3 quotes in', tone: 'neutral' }, ...p]) })}><Plus size={16} />New request</button>}
      below={<>{waiting && <button className="ds-btn" onClick={() => approve(waiting.id)}><Check size={16} />Approve {waiting.id}</button>}
        <button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New purchase order', fields: ['Vendor', 'For', 'Total (৳)'], submit: 'Create order', done: 'Purchase order created', onSubmit: (v) => { const total = Number(v['Total (৳)']?.replace(/[^\d]/g, '')) || 0; setPos((p) => [{ id: 'PO-' + (1044 + p.length), vendor: v.Vendor ?? '', for: v.For ?? '', total, status: total > 20000 ? 'Waiting approval' : 'Ordered', tone: total > 20000 ? 'amber' : 'blue' }, ...p]) } })}><Plus size={16} />New purchase order</button></>} />
    <Chevrons steps={D.procurementSteps} active={poStage[po.status] ?? 0} />
    <KpiRow items={D.procurementKpis.map((k) => k.label === 'Waiting approval' ? { ...k, value: String(pos.filter((p) => p.status === 'Waiting approval').length + 1) } : k.label === 'Below reorder level' ? { ...k, value: `${low.length} items`, note: low.length ? 'Auto-draft request ready' : 'All items stocked', tone: low.length ? 'red' : 'green' } : k)} />
    {tab === 'Orders' && <><div className="ds-grid ds-grid-proc">{poTable}{vendorCard}</div>{stockCard}</>}
    {tab === 'Vendors' && vendorCard}
    {tab === 'Stock' && stockCard}
    {tab === 'Moves' && <Panel title="Stock moves" flush><table className="ds-table"><thead><tr><th>Date</th><th>Item</th><th>Move</th><th className="r">Qty</th><th>Reference</th></tr></thead>
      <tbody>{[['12 Dec', 'PVC pipe ¾″ (m)', 'Issued', '−8', 'WO-318'], ['11 Dec', 'LED bulb 12W', 'Issued', '−24', 'WO-325'], ['9 Dec', 'Gen. oil filter', 'Received', '+6', 'PO-1041'], ['5 Dec', 'Wall paint white (L)', 'Received', '+60', 'PO-1036'], ['2 Dec', 'Door lock set', 'Issued', '−2', 'WO-310']].map((r) => <tr key={r.join()}>{r.map((c, i) => <td key={i} className={i === 3 ? 'r' : ''}>{c}</td>)}</tr>)}</tbody></table></Panel>}
  </div>
}

// =====================================================================
// Messages & documents
// =====================================================================
const channelTone: Record<string, D.Tone> = { WhatsApp: 'green', Email: 'blue', SMS: 'neutral', Portal: 'neutral' }
export function Messages() {
  const ui = useUI()
  const navigate = useNavigate()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('Inbox')
  const [active, setActive] = useState(ds.threads[0]?.id ?? '')
  const [draft, setDraft] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const thread = ds.threads.find((t) => t.id === active) ?? ds.threads[0]!
  function send(e: FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    update((d) => { const t = d.threads.find((x) => x.id === thread.id); if (t) { t.messages.push({ from: 'me', text: draft.trim() }); t.preview = draft.trim(); t.time = 'Now' } })
    ui.toast(`Sent to ${thread.name} via ${thread.channel}`); setDraft('')
  }
  const docs = <div className="ds-grid ds-grid-docs">
    <Panel title="Documents"><div className="ds-folders">{D.docFolders.map(([name, count, tone]) => <button key={name} className="ds-folder" onClick={() => ui.toast(`${name} · ${count}`)}><FileText size={24} className={tone ? `text-${tone}` : ''} /><b>{name}</b><small>{count}</small></button>)}</div></Panel>
    <Panel title="Expiring soon"><ul className="ds-list">{D.expiring.map((x) => <li key={x.name} className="ds-list-row"><FileText size={16} className="text-amber" /><span className="grow">{x.name}</span><Pill tone={x.tone}>{x.days}</Pill></li>)}</ul></Panel>
  </div>
  return <div className="ds-page">
    <Header eyebrow="People" title="Messages & documents" description="Portal messages, email, SMS and WhatsApp in one inbox; documents with permissions, versions and expiry reminders" tabs={['Inbox', 'Documents', 'Templates', 'Logs']} tab={tab} onTab={setTab}
      actions={<><input ref={fileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ui.toast(`${f.name} uploaded to Documents`); e.target.value = '' }} /><button className="ds-btn" onClick={() => fileRef.current?.click()}><Upload size={16} />Upload</button>
        <button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New message', fields: ['To', 'Message'], submit: 'Send', done: 'Message sent', onSubmit: (v) => update((d) => { const id = 'm' + Date.now(); d.threads.unshift({ id, name: v.To ?? '', initials: (v.To ?? '?').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), channel: 'Portal', time: 'Now', preview: v.Message ?? '', context: 'New conversation', messages: [{ from: 'me', text: v.Message ?? '' }] }) }) })}><Plus size={16} />New message</button></>} />
    {tab === 'Inbox' && <><div className="ds-grid ds-grid-inbox">
      <Panel title="Inbox"><ul className="ds-inbox">{ds.threads.map((t) => <li key={t.id}><button className={t.id === thread.id ? 'sel' : ''} onClick={() => setActive(t.id)}><Avatar initials={t.initials} /><span className="grow"><span className="ds-inline"><b>{t.name}</b><Pill tone={channelTone[t.channel]}>{t.channel}</Pill></span><small>{t.preview}</small></span><time>{t.time}</time></button></li>)}</ul></Panel>
      <section className="ds-card ds-panel ds-thread" key={thread.id}>
        <header className="ds-panel-head"><h2>{thread.name} · {thread.context}</h2>{ds.tenants.some((x) => x.name === thread.name) && <button className="ds-link" onClick={() => navigate(`/tenants?id=${ds.tenants.find((x) => x.name === thread.name)!.id}`)}>Open tenant</button>}</header>
        <div className="ds-msgs">{thread.messages.map((m, i) => m.from === 'me' ? <div key={i} className="ds-bubble me">{m.text}</div> : <div key={i} className="ds-ai-row"><Avatar initials={thread.initials} /><div className="ds-bubble them">{m.text}</div></div>)}</div>
        <div className="ds-chips left">{D.messageTemplates.map(([name, text]) => <button key={name} className="ds-chip" onClick={() => setDraft(text)}>Template: {name}</button>)}</div>
        <form className="ds-ask" onSubmit={send}><input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Reply via portal, SMS or email..." aria-label="Reply" /><button className="ds-btn dark" disabled={!draft.trim()}>Send</button></form>
      </section>
    </div>{docs}</>}
    {tab === 'Documents' && docs}
    {tab === 'Templates' && <Panel title="Message templates"><ul className="ds-list">{D.messageTemplates.map(([name, text]) => <li key={name} className="ds-list-row"><div className="grow"><b className="cap">{name}</b><small>{text}</small></div><button className="ds-btn sm" onClick={() => { setDraft(text); setTab('Inbox') }}>Use</button></li>)}</ul></Panel>}
    {tab === 'Logs' && <Panel title="Delivery log" flush><table className="ds-table"><thead><tr><th>Time</th><th>To</th><th>Channel</th><th>Status</th></tr></thead><tbody>{[['10:14', 'Nusrat Jahan', 'Portal', 'Read'], ['09:40', 'Karim Telecom', 'WhatsApp', 'Delivered'], ['08:00', '23 tenants', 'SMS', '23 delivered'], ['Yest.', 'Delta Consulting', 'Email', 'Opened']].map((r) => <tr key={r.join()}>{r.map((c, i) => <td key={i}>{i === 3 ? <Pill tone="green">{c}</Pill> : c}</td>)}</tr>)}</tbody></table></Panel>}
  </div>
}

// =====================================================================
// Automation & approvals
// =====================================================================
const ruleIcon = { receipt: Receipt, bell: Bell, zap: Zap, file: FileText, check: Check, user: User, calendar: CalendarDays }
export function Automation() {
  const ui = useUI()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('Rules')
  const active = ds.rules.filter((r) => r.on).length
  function decide(id: string, ok: boolean) {
    const a = ds.approvals.find((x) => x.id === id)
    if (!a) return
    update((d) => {
      d.approvals = d.approvals.filter((x) => x.id !== id)
      if (a.expense) { const e = d.expenses.find((x) => x.id === a.expense); if (e) e.status = ok ? 'Approved' : 'Rejected' }
      if (a.title.includes('LS-0322')) { const l = d.leases.find((x) => x.id === 'LS-0322'); if (l) l.status = ok ? 'Active' : 'Draft' }
      d.runs.unshift({ job: `Approval · ${a.title.split(' · ')[0]}`, started: '12 Dec 15:45', result: ok ? 'Approved by Farhan H.' : 'Rejected by Farhan H.', status: ok ? 'Done' : 'Rejected', tone: ok ? 'green' : 'red' })
    })
    ui.toast(`${a.title.split(' · ')[0]} ${ok ? 'approved' : 'rejected'}`)
  }
  const rules = <Panel title="Rules" aside={<Pill tone="green">{active} active</Pill>}>
    <ul className="ds-rules">{ds.rules.map((r) => { const Icon = ruleIcon[r.icon as keyof typeof ruleIcon]; return <li key={r.id}><span className={`ds-rule-icon c-${r.on ? r.color : 'grey'}`}><Icon size={18} /></span><div className="grow"><b>{r.title}</b><small>{r.text}</small></div>
      <Toggle checked={r.on} label={r.title} onChange={(on) => { update((d) => { const x = d.rules.find((y) => y.id === r.id); if (x) x.on = on }); ui.toast(`${r.title} ${on ? 'turned on' : 'paused'}`) }} /></li> })}</ul>
  </Panel>
  const approvals = <Panel title="Waiting for you" aside={<span className="ds-count">{ds.approvals.length}</span>}>
    {ds.approvals.length ? <ul className="ds-list">{ds.approvals.map((a) => <li key={a.id} className="ds-list-row"><div className="grow"><span className="ds-inline"><Avatar initials={a.initials} /><b>{a.title}</b></span><small>{a.detail}</small></div><button className="ds-btn" onClick={() => decide(a.id, false)}>Reject</button><button className="ds-btn dark" onClick={() => a.expense ? ui.open({ type: 'approveExpense', id: a.expense }) : decide(a.id, true)}>Approve</button></li>)}</ul> : <p className="ds-muted">Nothing waiting — you're all caught up.</p>}
  </Panel>
  const runs = <Panel title="Recent runs" aside={<small className="ds-muted">Every job is idempotent</small>} flush>
    <table className="ds-table"><thead><tr><th>Job</th><th>Started</th><th>Result</th><th>Status</th></tr></thead><tbody>{ds.runs.map((r, i) => <tr key={i}><td>{r.job}</td><td>{r.started}</td><td>{r.result}</td><td><Pill tone={r.tone}>{r.status}</Pill></td></tr>)}</tbody></table></Panel>
  return <div className="ds-page">
    <Header eyebrow="Admin" title="Automation & approvals" description="Scheduled jobs, reminders and approval chains — built from simple when → then rules" tabs={['Rules', 'Approvals', 'Scheduled jobs']} tab={tab} onTab={setTab}
      actions={<><button className="ds-btn" onClick={() => setTab('Scheduled jobs')}>Run history</button><button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New rule', fields: ['Name', 'When…', 'Then…'], submit: 'Create rule', done: 'Rule created and turned on', onSubmit: (v) => update((d) => { d.rules.push({ id: 'r' + Date.now(), title: v.Name ?? 'New rule', text: `${v['When…']} → ${v['Then…']}`, icon: 'zap', color: 'dark', on: true }) }) })}><Plus size={16} />New rule</button></>} />
    {tab === 'Rules' && <><div className="ds-grid ds-grid-auto">{rules}{approvals}</div>{runs}</>}
    {tab === 'Approvals' && approvals}
    {tab === 'Scheduled jobs' && runs}
  </div>
}

// =====================================================================
// Trust & security
// =====================================================================
const secIcon = { lock: Lock, cloud: Cloud, shield: ShieldCheck, file: FileText, users: UsersRound }
export function Trust() {
  const ui = useUI()
  const { ds } = useStore()
  const [tab, setTab] = useState('Overview')
  const [sessions, setSessions] = useState(2)
  const next = ds.kyc.find((k) => k.action === 'Review' || k.action === 'Check deed')
  const kycCard = <Panel title="Identity checks (KYC)" aside={<small className="ds-muted">NID · selfie liveness · title deeds</small>} flush>
    <table className="ds-table"><thead><tr><th>Person</th><th>Role</th><th>AI face match</th><th>Documents</th><th>Action</th></tr></thead>
      <tbody>{ds.kyc.map((k) => <tr key={k.id}><td><span className="ds-inline"><Avatar initials={k.initials} /><b>{k.name}</b></span></td><td>{k.role}</td><td>{k.match}%</td><td><Pill tone={k.docsTone}>{k.docs}</Pill></td>
        <td>{k.action === 'Review' || k.action === 'Check deed' ? <button className="ds-btn sm" onClick={() => ui.open({ type: 'reviewId', id: k.id })}>{k.action}</button>
          : <Pill tone={k.action === 'Blocked' || k.action === 'Rejected' ? 'red' : k.action === 'New photo asked' ? 'amber' : 'green'}>{k.action}</Pill>}</td></tr>)}</tbody></table></Panel>
  const fraud = <Panel title="AI fraud alerts" aside={<Pill tone="red">4 new</Pill>}><ul className="ds-list">{D.fraudAlerts.map((f) => <li key={f.title} className="ds-list-row"><div className="grow"><b className="ds-inline"><ShieldCheck size={16} className={`text-${f.tone}`} />{f.title}</b><small>{f.detail}</small></div><Pill tone={f.tone} onClick={() => ui.toast(`${f.title}: ${f.status.toLowerCase()} — logged for review`)}>{f.status}</Pill></li>)}</ul></Panel>
  const escrow = <Panel title="Escrow — money held until handover" aside={<button className="ds-link" onClick={() => ui.open({ type: 'secureDeal' })}>See the tenant's view</button>} flush>
    <table className="ds-table"><thead><tr><th>Deal</th><th>Between</th><th className="r">Held</th><th>Status</th></tr></thead><tbody>{ds.escrow.map((e) => <tr key={e.id}><td>{e.id}</td><td>{e.between}</td><td className="r">{taka(e.held)}</td><td><Pill tone={e.tone}>{e.status}</Pill></td></tr>)}</tbody></table></Panel>
  const security = <Panel title="Platform & account security">
    <div className="ds-progress-row"><span>Staff using 2-step login (MFA)</span><b>92%</b></div><Bar value={92} />
    <div className="ds-progress-row"><span>Tenants & owners verified</span><b>88%</b></div><Bar value={88} />
    <ul className="ds-list">{D.securityItems.map((s) => { const Icon = secIcon[s.icon as keyof typeof secIcon]; return <li key={s.label} className="ds-list-row"><Icon size={16} className="text-green" /><span className="grow">{s.label}</span>
      {s.icon === 'users' ? <Pill tone={sessions ? 'amber' : 'green'} onClick={sessions ? () => { setSessions(0); ui.toast('2 unknown devices signed out') } : undefined}>{sessions ? '41 · 2 unknown devices' : '39 · all known'}</Pill> : <Pill tone={s.tone}>{s.value}</Pill>}</li> })}</ul>
  </Panel>
  return <div className="ds-page">
    <Header eyebrow="Admin" title="Trust & security" description="Identity checks, fraud detection, escrow and account security — so tenants, buyers and owners can trust every deal" tabs={['Overview', 'Identity (KYC)', 'Fraud', 'Escrow', 'Access']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => { downloadText('security-report-december-2026.txt', 'QYNESIS security report · Rahman Properties · December 2026\nMFA: 92% of staff\nVerified people: 1,204 (88%)\nFraud blocked (30 days): 19 · ৳14.6L protected\nEncryption: AES-256 at rest, TLS 1.3 in transit\nKeys rotated 4 days ago · backups restore-tested Monday'); ui.toast('Security report downloaded') }}><Download size={16} />Security report</button>}
      below={<><button className="ds-btn" onClick={() => ui.toast('Unknown sign-in: Mahmud S. from a new device in Singapore — blocked, MFA challenge sent')}><Lock size={16} />Unknown sign-in</button>
        <button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'Send a scam warning', fields: ['Message to all tenants'], submit: 'Send warning', done: 'Scam warning sent to 588 tenants by SMS and portal' })}><ShieldCheck size={16} />Scam warning</button>
        <button className="ds-btn dark" disabled={!next} onClick={() => next && ui.open({ type: 'reviewId', id: next.id })}>{next ? 'Review next ID' : 'All IDs reviewed'}</button></>} />
    <KpiRow items={D.trustKpis.map((k) => k.label === 'Waiting for review' ? { ...k, value: String(5 + ds.kyc.filter((x) => x.action === 'Review' || x.action === 'Check deed').length) } : k)} />
    {tab === 'Overview' && <><div className="ds-grid ds-grid-trust">{kycCard}{fraud}</div><div className="ds-grid ds-grid-trust">{escrow}{security}</div></>}
    {tab === 'Identity (KYC)' && kycCard}
    {tab === 'Fraud' && fraud}
    {tab === 'Escrow' && escrow}
    {tab === 'Access' && security}
  </div>
}

// =====================================================================
// Settings & roles
// =====================================================================
const areas = ['overview', 'property', 'leasing', 'finance', 'operations', 'people', 'admin']
export function SettingsRoles() {
  const ui = useUI()
  const { reset } = useStore()
  const [tab, setTab] = useState('Workspace')
  const [integrations, setIntegrations] = useState({ 'SMS gateway': true, 'WhatsApp Business': true, 'bKash & Nagad payments': true, 'City Bank feed': true, 'Email (SMTP)': true, 'Google Calendar': false })
  const roles = accounts.filter((a) => a.area === 'workspace')
  return <div className="ds-page">
    <Header eyebrow="Admin" title="Settings & roles" description="Company profile, who can see what, and the services your workspace connects to" tabs={['Workspace', 'Roles', 'Integrations']} tab={tab} onTab={setTab} />
    {tab === 'Workspace' && <div className="ds-grid ds-grid-2">
      <Panel title="Company"><form className="ds-form grid2" onSubmit={(e) => { e.preventDefault(); ui.toast('Workspace settings saved') }}>
        {[['Company name', 'Rahman Properties Ltd'], ['Workspace address', 'rahman.qynesis.app'], ['Currency', 'BDT (৳) · lakh / crore'], ['Languages', 'English, বাংলা'], ['Time zone', 'Asia/Dhaka'], ['Fiscal year', 'July – June']].map(([l, v]) => <label key={l} className="ds-label">{l}<input className="ds-input" defaultValue={v} /></label>)}
        <button className="ds-btn dark self-start">Save</button></form></Panel>
      <Panel title="Demo data"><p className="ds-muted">Payments, reminders, approvals and other changes you make are saved in this browser. Reset to start the demo fresh.</p>
        <button className="ds-btn red self-start" onClick={() => { reset(); ui.toast('Demo data reset') }}>Reset demo data</button></Panel>
    </div>}
    {tab === 'Roles' && <Panel title="Roles and access" flush><div className="ds-table-wrap"><table className="ds-table"><thead><tr><th>Role</th>{areas.map((a) => <th key={a} className="c cap">{a}</th>)}<th>Can edit</th></tr></thead>
      <tbody>{roles.map((r) => <tr key={r.id}><td><b>{r.role}</b><small className="block ds-muted">{r.name}</small></td>{areas.map((a) => <td key={a} className="c">{r.access.includes('*') || r.access.includes(a) ? <Check size={16} className="text-green" /> : r.access.some((k) => ['properties', 'calendar', 'maintenance', 'procurement', 'tenants', 'owners', 'copilot'].includes(k) && a === ({ properties: 'property', calendar: 'overview', maintenance: 'operations', procurement: 'operations', tenants: 'leasing', owners: 'leasing', copilot: 'overview' } as Record<string, string>)[k]) ? <span className="ds-muted">Part</span> : <span className="ds-muted">—</span>}</td>)}<td>{r.canEdit ? 'Yes' : 'View only'}</td></tr>)}</tbody></table></div></Panel>}
    {tab === 'Integrations' && <Panel title="Integrations"><ul className="ds-list">{Object.entries(integrations).map(([name, on]) => <li key={name} className="ds-list-row"><span className="grow"><b>{name}</b><small>{on ? 'Connected' : 'Not connected'}</small></span><Toggle checked={on} label={name} onChange={(v) => { setIntegrations((i) => ({ ...i, [name]: v })); ui.toast(`${name} ${v ? 'connected' : 'disconnected'}`) }} /></li>)}</ul></Panel>}
  </div>
}

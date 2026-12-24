import { Billing } from './Billing'
import { useSession } from '../session/session'
import { Fragment, useState } from 'react'
import { Plus, X, Zap } from 'lucide-react'
import * as D from '../design/data'
import { Header, KpiRow, Panel, Pill, taka, useUI } from '../design/kit'
import { applyPayment, useStore } from '../design/store'
import { downloadCsv } from '../../shared/lib/download'

const statusTone = (i: D.Invoice): D.Tone => i.credit ? 'neutral' : i.status === 'Paid' ? 'green' : i.status === 'Partial' ? 'amber' : i.status === 'Sent' ? 'blue' : 'red'
const statusLabel = (i: D.Invoice) => i.status === 'Overdue' ? `Overdue ${i.overdueDays ?? 0}d` : i.status
const novInvoices: D.Invoice[] = [
  { id: 'INV-2026-1072', tenant: 'Nusrat Jahan', space: 'Housing · Lakeview 7C', due: '5 Nov', total: 91500, paid: 91500, status: 'Paid' },
  { id: 'INV-2026-1069', tenant: 'Karim Telecom', space: 'Market · Plaza G-14', due: '5 Nov', total: 38000, paid: 38000, status: 'Paid' },
]

// =====================================================================
// Invoices & payments
// =====================================================================
export function Invoices() {
  const { account } = useSession()
  const ui = useUI()
  const { ds, update } = useStore()
  const [view, setView] = useState('Register')
  const [creation,setCreation]=useState(0)
  const canLeave=()=>!document.querySelector('.billing[data-dirty=true]')||confirm('Discard unsaved invoice changes?')
  const [status, setStatus] = useState<'all' | 'unpaid' | 'paid'>('all')
  const [space, setSpace] = useState('all')
  const [period, setPeriod] = useState(true)
  const [group, setGroup] = useState(false)
  const [selected, setSelected] = useState<string[]>(['INV-2026-1184', 'INV-2026-1183', 'INV-2026-1182'])
  const [payTenant, setPayTenant] = useState('Nusrat Jahan')
  const [method, setMethod] = useState('Bank transfer')
  const [amount, setAmount] = useState('100000')
  const [alloc, setAlloc] = useState({ invoice: true, fee: true, advance: true })

  let rows = [...ds.invoices, ...(period ? [] : novInvoices)]
  if (status !== 'all') rows = rows.filter((i) => status === 'paid' ? i.status === 'Paid' : !i.credit && i.paid < i.total)
  if (space !== 'all') rows = rows.filter((i) => i.space.startsWith(space))
  if (group) rows = [...rows].sort((a, b) => a.tenant.localeCompare(b.tenant))
  const selectedRows = ds.invoices.filter((i) => selected.includes(i.id))
  const allChecked = rows.length > 0 && rows.every((r) => selected.includes(r.id))

  const open = ds.invoices.filter((i) => i.tenant === payTenant && !i.credit && i.paid < i.total)
  const due = open.reduce((s, i) => s + i.total - i.paid, 0)
  const fee = Math.round(due * 0.02)
  const received = Number(amount.replace(/[^\d]/g, '')) || 0
  const toInvoice = alloc.invoice ? Math.min(received, due) : 0
  const toFee = alloc.fee ? Math.min(fee, received - toInvoice) : 0
  const toAdvance = alloc.advance ? Math.max(0, received - toInvoice - toFee) : 0
  const unallocated = received - toInvoice - toFee - toAdvance
  const tenantsWithOpen = [...new Set(ds.invoices.filter((i) => !i.credit && i.paid < i.total).map((i) => i.tenant))]

  function post() {
    if (!received || unallocated !== 0) return
    let ref = ''
    update((d) => { if (toInvoice) ref = applyPayment(d, payTenant, toInvoice, method) })
    ui.toast(`${taka(received)} posted for ${payTenant}${toAdvance ? ` · ${taka(toAdvance)} held as advance` : ''}${ref ? ` · ${ref}` : ''}`)
    const next = tenantsWithOpen.find((t) => t !== payTenant)
    if (next) setPayTenant(next)
  }

  const chip = (label: string, active: boolean, onClick: () => void, removable = false) => <button className={`ds-filter ${active ? 'on' : ''}`} onClick={onClick}>{label}{removable && active && <X size={13} />}</button>
  if (account.workspace) return <div className="ds-page">
    <Header eyebrow={account.workspace.organization} title="Invoices & payments" description="Invoice register, documents and receipts"
      actions={<button className="ds-btn dark" onClick={()=>{if(canLeave())setCreation(n=>n+1)}}><Plus size={16}/>New invoice</button>} />
    <Billing key={creation} create={creation>0}/>
  </div>
  return <div className="ds-page">
    <Header eyebrow="Finance" title="Invoices & payments" description="Recurring rent invoices from lease schedules, payments, receipts, credit notes and refunds" tabs={['Register', 'Rent ledger', 'Kanban', 'Pivot', 'Graph']} tab={view} onTab={v=>{if(v!==view&&canLeave()){setCreation(0);setView(v)}}}
      actions={<><button className="ds-btn" onClick={() => { update((d) => { d.runs.unshift({ job: 'Rent billing · Dec (manual)', started: '12 Dec 15:40', result: '0 created · 612 already exist', status: 'Safe skip', tone: 'blue' }) }); ui.toast('Rent billing ran · 612 December invoices already exist, 0 duplicates') }}><Zap size={16} />Run rent billing</button>
        <button className="ds-btn dark" onClick={()=>{if(canLeave()){setView('Register');setCreation(n=>n+1)}}}><Plus size={16}/>New invoice</button></>} />
    {view==='Register'?<Billing key={creation} create={creation>0}/>:<KpiRow items={D.invoiceKpis} />}
    {view === 'Rent ledger' && <div className="ds-grid ds-grid-invoices">
      <section className="ds-card ds-panel">
        <div className="ds-filters">
          {chip(`Status: ${status}`, status !== 'all', () => setStatus((s) => s === 'all' ? 'unpaid' : s === 'unpaid' ? 'paid' : 'all'), true)}
          {chip(`Space: ${space === 'all' ? 'all' : space.toLowerCase()}`, space !== 'all', () => setSpace((s) => s === 'all' ? 'Housing' : s === 'Housing' ? 'Market' : s === 'Market' ? 'Office' : 'all'), true)}
          {chip('Period: Dec 2026', period, () => setPeriod((p) => !p), true)}
          {chip('Group by: tenant', group, () => setGroup((g) => !g))}
          <button className="ds-link" onClick={() => ui.toast('Filter saved as “Unpaid December”')}>Save filter</button>
        </div>
        {selected.length > 0 && <div className="ds-selbar"><b>{selected.length} selected</b><span className="grow" />
          <button onClick={() => { const unpaidSel = selectedRows.filter((i) => !i.credit && i.paid < i.total); if (!unpaidSel.length) { ui.toast('All selected invoices are paid'); return } ui.open({ type: 'reminders', tenants: [...new Set(unpaidSel.map((i) => i.tenant))], total: unpaidSel.reduce((s, i) => s + i.total - i.paid, 0), place: 'selected invoices' }) }}>Send reminder (SMS + email)</button>
          <button onClick={() => window.print()}>Print</button>
          <button onClick={() => { downloadCsv('invoices-selected', [['Invoice', 'Tenant', 'Space', 'Due', 'Total', 'Paid', 'Status'], ...selectedRows.map((i) => [i.id, i.tenant, i.space, i.due, String(i.total), String(i.paid), i.status])]); ui.toast('Exported to Excel (CSV)') }}>Export Excel</button></div>}
        <div className="ds-table-wrap"><table className="ds-table">
          <thead><tr><th className="chk"><input type="checkbox" aria-label="Select all" checked={allChecked} onChange={() => setSelected(allChecked ? [] : rows.map((r) => r.id))} /></th><th>Invoice</th><th>Tenant</th><th>Space · unit</th><th>Due</th><th className="r">Total</th><th>Status</th></tr></thead>
          <tbody>{rows.map((i, idx) => <Fragment key={i.id}>
            {group && (idx === 0 || rows[idx - 1]!.tenant !== i.tenant) && <tr key={i.id + '-g'} className="ds-group-row"><td colSpan={7}>{i.tenant}</td></tr>}
            <tr key={i.id} className={`clickable ${selected.includes(i.id) ? 'checked' : ''}`} onClick={() => { if (!i.credit && i.paid < i.total) { setPayTenant(i.tenant); setAmount(String(i.total - i.paid)) } }}>
              <td className="chk" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${i.id}`} checked={selected.includes(i.id)} onChange={() => setSelected((s) => s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id])} /></td>
              <td className="mono">{i.id}</td><td>{i.tenant}</td><td>{i.space}</td><td className="nw">{i.due}</td><td className="r">{taka(i.total)}</td><td><Pill tone={statusTone(i)}>{statusLabel(i)}</Pill></td></tr></Fragment>)}
            {!rows.length && <tr><td colSpan={7} className="ds-empty">No invoices match these filters.</td></tr>}</tbody>
          <tfoot><tr><td /><td colSpan={4}><b>Selected {selected.length}</b></td><td className="r"><b>{taka(selectedRows.reduce((s, i) => s + i.total, 0))}</b></td><td /></tr></tfoot>
        </table></div>
      </section>
      <section className="ds-card ds-panel ds-register">
        <header className="ds-panel-head"><h2>Register payment</h2><Pill tone="blue">Full · partial · advance</Pill></header>
        <div className="ds-fields compact">
          <label><span>Tenant</span><select className="ds-bare" value={payTenant} onChange={(e) => { setPayTenant(e.target.value); const o = ds.invoices.filter((i) => i.tenant === e.target.value && i.paid < i.total); setAmount(String(o.reduce((s, i) => s + i.total - i.paid, 0))) }}>{[...new Set([payTenant, ...tenantsWithOpen])].map((t) => <option key={t}>{t}</option>)}</select></label>
          <label><span>Method</span><select className="ds-bare" value={method} onChange={(e) => setMethod(e.target.value)}>{['Bank transfer', 'Mobile wallet', 'Cash', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></label>
          <label><span>Amount received</span><input className="ds-bare big" inputMode="numeric" value={received ? taka(received) : ''} placeholder="৳ 0" onChange={(e) => setAmount(e.target.value)} /></label>
          <label><span>Date · ref</span><input className="ds-bare" defaultValue="12 Dec · CITY-88213" /></label>
        </div>
        <h3 className="ds-sub">Allocate to open items</h3>
        {due === 0 ? <p className="ds-muted">{payTenant} has no open invoices — the full amount will be held as advance credit.</p> : null}
        <ul className="ds-alloc">
          {due > 0 && <li><label><input type="checkbox" checked={alloc.invoice} onChange={(e) => setAlloc({ ...alloc, invoice: e.target.checked })} /><span><b>{open.map((i) => i.id.replace('INV-2026-', 'INV-')).join(', ')} · December</b><small>{toInvoice >= due ? 'Clears the balance — full' : 'Partial payment'}</small></span></label><b>{taka(toInvoice)}</b></li>}
          {due > 0 && <li><label><input type="checkbox" checked={alloc.fee} onChange={(e) => setAlloc({ ...alloc, fee: e.target.checked })} /><span><b>Late fee · December</b><small>2% after grace</small></span></label><b>{taka(toFee)}</b></li>}
          <li><label><input type="checkbox" checked={alloc.advance} onChange={(e) => setAlloc({ ...alloc, advance: e.target.checked })} /><span><b>Advance → credit</b><small>Held for January rent</small></span></label><b>{taka(toAdvance)}</b></li>
        </ul>
        <div className="ds-progress-row big"><span>Unallocated</span><b className={unallocated ? 'text-red' : 'text-green'}>{taka(unallocated)}</b></div>
        <div className="ds-row-btns"><button className="ds-btn" onClick={() => { setAmount('100000'); setAlloc({ invoice: true, fee: true, advance: true }) }}>Cancel</button><button className="ds-btn dark" disabled={!received || unallocated !== 0} onClick={post}>Post payment & receipt</button></div>
        <p className="ds-muted small">This demo ledger updates tenant balances in BDT. Use Register for invoice documents and shareable receipts.</p>
      </section>
    </div>}
    {view === 'Kanban' && <div className="ds-kanban four">{['Sent', 'Partial', 'Overdue', 'Paid'].map((st) => <div className="ds-col" key={st}><div className="ds-col-h">{st}<span>{ds.invoices.filter((i) => i.status === st).length}</span></div>
      {ds.invoices.filter((i) => i.status === st).map((i) => <div key={i.id} className="ds-card ds-mini-card"><b>{i.tenant}</b><small>{i.id} · {taka(i.total - i.paid)} due</small></div>)}</div>)}</div>}
    {view === 'Pivot' && <Panel title="Open balance by space and status" flush><table className="ds-table"><thead><tr><th>Space</th>{['Sent', 'Partial', 'Overdue', 'Paid'].map((s) => <th key={s} className="r">{s}</th>)}</tr></thead>
      <tbody>{['Housing', 'Market', 'Office'].map((sp) => <tr key={sp}><td><b>{sp}</b></td>{['Sent', 'Partial', 'Overdue', 'Paid'].map((st) => <td key={st} className="r">{taka(ds.invoices.filter((i) => i.space.startsWith(sp) && i.status === st).reduce((s, i) => s + (st === 'Paid' ? i.paid : i.total - i.paid), 0))}</td>)}</tr>)}</tbody></table></Panel>}
    {view === 'Graph' && <Panel title="Billed vs collected · ৳ lakh"><div className="ds-bars tall">{D.billedCollected.map((m, i) => <div className="ds-bar-col" key={m.month}><div className="ds-bar-pair"><i className="billed" style={{ height: `${(m.billed / 60) * 100}%`, animationDelay: `${i * 60}ms` }}><em>{m.billed}</em></i><i className="collected" style={{ height: `${(m.collected / 60) * 100}%`, animationDelay: `${i * 60}ms` }}><em>{m.collected}</em></i></div><small>{m.month}</small></div>)}</div></Panel>}
  </div>
}

import { useMemo, useState } from 'react'
import { Check, CircleCheck, Download, Lock, Plus, Search, Star, Unlock, X } from 'lucide-react'
import * as D from '../data'
import { Header, KpiRow, Panel, Pill, Segmented, Summary, taka, useUI } from '../kit'
import { useStore } from '../store'
import { downloadCsv } from '../../../shared/lib/download'

// =====================================================================
// Accounting
// =====================================================================
type Journal = { id: string; memo: string; date: string; amount: number; status: string }
export function Accounting() {
  const ui = useUI()
  const [tab, setTab] = useState('Overview')
  const [locked, setLocked] = useState(false)
  const [reversed, setReversed] = useState(false)
  const [period, setPeriod] = useState('Month')
  const [lines, setLines] = useState(D.bankLines)
  const [suggestFor, setSuggestFor] = useState<string | null>(null)
  const [journals, setJournals] = useState<Journal[]>([
    { id: 'JE-2026-04417', memo: 'Payment PAY-2601 · Nusrat Jahan', date: '12 Dec', amount: 100000, status: 'Posted' },
    { id: 'JE-2026-04416', memo: 'Payment PAY-2598 · Karim Telecom', date: '11 Dec', amount: 38000, status: 'Posted' },
    { id: 'JE-2026-04409', memo: 'Security guards — Dec · SecureOne', date: '10 Dec', amount: 240000, status: 'Posted' },
    { id: 'JE-2026-04388', memo: 'Rent billing · December (612 invoices)', date: '1 Dec', amount: 5600000, status: 'Posted' },
  ])
  const mult = period === 'Month' ? 1 : period === 'Quarter' ? 2.96 : 11.62
  const noi = D.pnl.reduce((s, [, v]) => s + v, 0) * mult
  const matched = 36 + lines.filter((l) => l.status === 'matched').length

  function reverse() {
    if (reversed) return
    setReversed(true)
    setJournals((j) => [{ id: 'JE-2026-' + (4418 + j.length), memo: 'Reversal of JE-2026-04417', date: locked ? '1 Jan' : '12 Dec', amount: -100000, status: 'Posted' }, ...j])
    ui.toast(locked ? 'December is locked — reversal posted on 1 Jan' : 'JE-2026-04417 reversed with a balancing entry')
  }
  function matchLine(ref: string, match: string) {
    setLines((ls) => ls.map((l) => l.ref === ref ? { ...l, status: 'matched', match } : l)); setSuggestFor(null)
    ui.toast(`${ref} matched to ${match}`)
  }
  const journalCard = <section className="ds-card ds-panel">
    <header className="ds-panel-head"><h2>JE-2026-04417 · Payment PAY-2601</h2><button className="ds-btn" disabled={reversed} onClick={reverse}>{reversed ? 'Reversed' : 'Reverse'}</button></header>
    <div className="ds-inline wrap"><Pill tone={reversed ? 'neutral' : 'green'}>{reversed ? 'Reversed' : 'Posted · locked'}</Pill><Pill tone="green">Balanced</Pill><Pill>Bank journal · 12 Dec 2026</Pill></div>
    <table className="ds-table inner"><thead><tr><th>Account</th><th>Partner</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
      <tbody>{D.journalLines.map((l) => <tr key={l.account}><td>{l.account}</td><td>{l.partner}</td><td className="r">{l.debit ? taka(l.debit) : ''}</td><td className="r">{l.credit ? taka(l.credit) : ''}</td></tr>)}</tbody>
      <tfoot><tr><td><b>Total</b></td><td /><td className="r"><b>৳ 1,00,000</b></td><td className="r"><b>৳ 1,00,000</b></td></tr></tfoot></table>
  </section>
  const pnlCard = <section className="ds-card ds-panel">
    <header className="ds-panel-head"><h2>Profit & loss · {period === 'Month' ? 'December' : period === 'Quarter' ? 'Q4' : '2026'}</h2><Segmented items={['Month', 'Quarter', 'Year']} value={period} onChange={setPeriod} /></header>
    <dl className="ds-pnl">{D.pnl.map(([label, v]) => <div key={label}><dt>{label}</dt><dd className={v < 0 ? 'text-red' : ''}>{taka(v * mult)}</dd></div>)}<div className="total"><dt>Net operating income</dt><dd className="text-green">{taka(noi)}</dd></div></dl>
  </section>
  const tbCard = <Panel title="Trial balance (extract)" aside={<button className="ds-link" onClick={() => setTab('Statements')}>Full report</button>} flush>
    <table className="ds-table"><thead><tr><th>Code</th><th>Account</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
      <tbody>{D.trialBalance.map((t) => <tr key={t.code}><td>{t.code}</td><td>{t.account}</td><td className="r">{t.debit ? taka(t.debit) : ''}</td><td className="r">{t.credit ? taka(t.credit) : ''}</td></tr>)}</tbody></table></Panel>
  const recCard = <Panel title="Bank reconciliation · City Bank" aside={<Pill tone={matched === 40 ? 'green' : 'blue'}>{matched} of 40 matched</Pill>}>
    <ul className="ds-list">{lines.map((l) => <li key={l.ref} className="ds-list-row"><div className="grow"><b className="ds-inline">{l.status === 'matched' ? <Check size={15} className="text-green" /> : <Search size={15} className={l.status === 'suggest' ? 'text-amber' : 'text-red'} />}{l.ref} · {taka(l.amount)}</b><small>{l.meta}</small>
      {suggestFor === l.ref && <div className="ds-suggest"><button className="ds-chip" onClick={() => matchLine(l.ref, 'BILL City Paints PO-1042')}>City Paints bill · PO-1042 · ৳ 21,800</button><button className="ds-chip" onClick={() => matchLine(l.ref, 'EX-4 Corridor repaint')}>Expense EX-4 · Corridor repaint</button></div>}</div>
      {l.status === 'matched' ? <Pill tone="green">Matched {l.match}</Pill> : l.status === 'suggest' ? <Pill tone="amber" onClick={() => setSuggestFor(suggestFor === l.ref ? null : l.ref)}>2 suggestions</Pill>
        : <Pill tone="red" onClick={() => { const id = 'JE-2026-' + (4418 + journals.length); setJournals((j) => [{ id, memo: `Bank charge · ${l.ref}`, date: '10 Dec', amount: l.amount, status: 'Posted' }, ...j]); matchLine(l.ref, id) }}>No match · create entry</Pill>}</li>)}</ul>
  </Panel>

  return <div className="ds-page">
    <Header eyebrow="Finance" title="Accounting" description="Double-entry books: journals, ledger, trial balance, statements and bank reconciliation" tabs={['Overview', 'Journals', 'Ledger', 'Reconcile', 'Statements']} tab={tab} onTab={setTab}
      actions={<button className={`ds-btn ${locked ? 'on' : ''}`} onClick={() => { setLocked((l) => !l); ui.toast(locked ? 'December reopened for posting' : 'December locked — no more postings in this period') }}>{locked ? <><Unlock size={16} />Unlock period</> : <><Lock size={16} />Lock period</>}</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New journal entry', fields: ['Memo', 'Debit account', 'Credit account', 'Amount (৳)'], submit: 'Post entry', done: 'Journal entry posted · balanced', onSubmit: (v) => setJournals((j) => [{ id: 'JE-2026-' + (4418 + j.length), memo: `${v.Memo} · ${v['Debit account']} / ${v['Credit account']}`, date: locked ? '1 Jan' : '12 Dec', amount: Number(v['Amount (৳)']?.replace(/[^\d]/g, '')) || 0, status: 'Posted' }, ...j]) })}><Plus size={16} />New journal entry</button>} />
    <KpiRow items={D.accountingKpis} />
    {tab === 'Overview' && <><div className="ds-grid ds-grid-acc">{journalCard}{pnlCard}</div><div className="ds-grid ds-grid-acc2">{tbCard}{recCard}</div></>}
    {tab === 'Journals' && <Panel title="Journal entries" flush><table className="ds-table"><thead><tr><th>Entry</th><th>Memo</th><th>Date</th><th className="r">Amount</th><th>Status</th></tr></thead>
      <tbody>{journals.map((j) => <tr key={j.id}><td className="mono">{j.id}</td><td>{j.memo}</td><td>{j.date}</td><td className="r">{taka(j.amount)}</td><td><Pill tone={j.id === 'JE-2026-04417' && reversed ? 'neutral' : 'green'}>{j.id === 'JE-2026-04417' && reversed ? 'Reversed' : j.status}</Pill></td></tr>)}</tbody></table></Panel>}
    {tab === 'Ledger' && tbCard}
    {tab === 'Reconcile' && recCard}
    {tab === 'Statements' && <div className="ds-grid ds-grid-2">{pnlCard}<Panel title="Balance sheet · 12 Dec 2026"><dl className="ds-pnl"><div><dt>Cash & bank</dt><dd>৳ 2,14,60,000</dd></div><div><dt>Accounts receivable</dt><dd>৳ 7,80,000</dd></div><div className="total"><dt>Total assets</dt><dd>৳ 2,22,40,000</dd></div><div><dt>Security deposits held</dt><dd className="text-red">৳ 98,40,000</dd></div><div><dt>Tenant advances</dt><dd className="text-red">৳ 3,10,000</dd></div><div><dt>Accounts payable</dt><dd className="text-red">৳ 4,12,600</dd></div><div className="total"><dt>Equity</dt><dd className="text-green">৳ 1,16,77,400</dd></div></dl></Panel></div>}
  </div>
}

// =====================================================================
// Deposits & expenses
// =====================================================================
const expTone = (s: string): D.Tone => s === 'To approve' ? 'amber' : s === 'Approved' ? 'blue' : s === 'Posted' ? 'green' : s === 'Rejected' ? 'red' : 'neutral'
export function Deposits() {
  const ui = useUI()
  const { ds, update } = useStore()
  const [tab, setTab] = useState('Deposits')
  const [settle, setSettle] = useState<'draft' | 'sent' | 'paid'>('draft')
  const [deposits, setDeposits] = useState(D.depositLedger)
  const pending = ds.expenses.filter((e) => e.status === 'To approve')
  const waiting = 2 + pending.length
  const expenseTable = <Panel title="Expenses" aside={pending.length > 0 && <button className="ds-btn dark" onClick={() => { update((d) => { d.expenses.forEach((e) => { if (e.status === 'To approve') e.status = 'Approved' }); d.approvals = d.approvals.filter((a) => !a.expense) }); ui.toast(`${pending.length} expenses approved · ${taka(pending.reduce((s, e) => s + e.amount, 0))}`) }}>Approve {pending.length}</button>} flush>
    <table className="ds-table"><thead><tr><th>Expense</th><th>Charged to</th><th>Vendor</th><th className="r">Amount</th><th>Status</th></tr></thead>
      <tbody>{ds.expenses.map((e) => <tr key={e.id} className={e.status === 'To approve' ? 'clickable' : ''} onClick={() => e.status === 'To approve' && ui.open({ type: 'approveExpense', id: e.id })}><td>{e.name}</td><td>{e.to}</td><td>{e.vendor}</td><td className="r">{taka(e.amount)}</td><td><Pill tone={expTone(e.status)}>{e.status}</Pill></td></tr>)}</tbody></table></Panel>
  return <div className="ds-page">
    <Header eyebrow="Finance" title="Deposits & expenses" description="Deposits are tracked as liabilities with an unchangeable history; expenses go submit → approve → post → pay" tabs={['Deposits', 'Settlements', 'Expenses', 'Cost centres']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'Record deposit', fields: ['Lease', 'Tenant', 'Amount (৳)'], submit: 'Record deposit', done: 'Deposit recorded as a liability', onSubmit: (v) => setDeposits((d) => [...d, { lease: v.Lease ?? '', tenant: v.Tenant ?? '', received: Number(v['Amount (৳)']?.replace(/[^\d]/g, '')) || 0, deducted: 0 }]) })}>Record deposit</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'form', title: 'New expense', fields: ['Expense', 'Charged to', 'Vendor', 'Amount (৳)'], submit: 'Submit for approval', done: 'Expense submitted for approval', onSubmit: (v) => update((d) => { const id = 'EX-' + Date.now(); d.expenses.unshift({ id, name: v.Expense ?? '', to: v['Charged to'] ?? '', vendor: v.Vendor ?? '', amount: Number(v['Amount (৳)']?.replace(/[^\d]/g, '')) || 0, status: 'To approve', requester: 'Farhan H.', step: 1 }); d.approvals.push({ id: 'a' + id, title: `${v.Expense} · ${taka(Number(v['Amount (৳)']?.replace(/[^\d]/g, '')) || 0)}`, detail: 'Step 1 of 2 · Farhan H.', initials: 'FH', expense: id }) }) })}><Plus size={16} />New expense</button>} />
    <KpiRow items={D.depositKpis.map((k) => k.label === 'Waiting approval' ? { ...k, value: String(waiting), note: taka(pending.reduce((s, e) => s + e.amount, 0) + 66700).replace('৳ ', '৳') } : k)} />
    {tab === 'Deposits' && <div className="ds-grid ds-grid-deposits">
      <div className="ds-stack">
        <Panel title="Deposit ledger" aside={<small className="ds-muted">Read-only · changes by approved entries only</small>} flush>
          <table className="ds-table"><thead><tr><th>Lease</th><th>Tenant</th><th className="r">Received</th><th className="r">Deducted</th><th className="r">Held</th></tr></thead>
            <tbody>{deposits.map((d) => <tr key={d.lease}><td>{d.lease}</td><td>{d.tenant}</td><td className="r">{taka(d.received)}</td><td className="r">{taka(d.deducted)}</td><td className="r">{settle === 'paid' && d.lease === 'LS-0204' ? taka(0) : taka(d.received - d.deducted)}</td></tr>)}</tbody></table></Panel>
        {expenseTable}
      </div>
      <Settlement settle={settle} setSettle={setSettle} />
    </div>}
    {tab === 'Settlements' && <div className="ds-grid ds-grid-2"><Settlement settle={settle} setSettle={setSettle} /><Panel title="Move-outs this month"><ul className="ds-list">{[['Rahat Islam', 'Lakeview A 3D · 15 Dec', settle === 'paid' ? 'Refunded' : 'Settlement', '৳ 78,700'], ['S. Sultana', 'Green Court 3B · 5 Jan', 'Inspection booked', '৳ 80,000'], ['Mim Cosmetics', 'Plaza 2-A1 · 31 Dec', 'Notice given', '৳ 3,700']].map(([n, w, s, a]) => <li key={n} className="ds-list-row"><div className="grow"><b>{n}</b><small>{w}</small></div><b>{a}</b><Pill tone={s === 'Refunded' ? 'green' : 'amber'}>{s}</Pill></li>)}</ul></Panel></div>}
    {tab === 'Expenses' && expenseTable}
    {tab === 'Cost centres' && <Panel title="Budget by cost centre · December" flush><table className="ds-table"><thead><tr><th>Cost centre</th><th className="r">Spent</th><th className="r">Budget</th><th style={{ width: '30%' }}>Used</th></tr></thead>
      <tbody>{[['Lakeview Residence', 412000, 500000], ['Central Market Plaza', 286000, 320000], ['Gulshan Business Tower', 148000, 220000], ['Green Court', 72000, 90000], ['Head office', 42000, 70000]].map(([n, s, b]) => <tr key={n as string}><td>{n}</td><td className="r">{taka(s as number)}</td><td className="r">{taka(b as number)}</td><td><span className="ds-bar"><i className={(s as number) / (b as number) > 0.85 ? 'fill-amber' : 'fill-dark'} style={{ width: `${((s as number) / (b as number)) * 100}%` }} /></span></td></tr>)}</tbody></table></Panel>}
  </div>
}

function Settlement({ settle, setSettle }: { settle: 'draft' | 'sent' | 'paid'; setSettle: (s: 'draft' | 'sent' | 'paid') => void }) {
  const ui = useUI()
  const deductions = D.settlement.reduce((s, [, v]) => s + v, 0)
  return <section className="ds-card ds-panel">
    <header className="ds-panel-head"><h2>Move-out settlement</h2><Pill>Rahat Islam</Pill></header>
    <dl className="ds-fields">{([['Lease', 'LS-0204 · Lakeview A 3D'], ['Move-out', '15 Dec 2026']] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <div><dt>Inspection</dt><dd><button className="ds-link" onClick={() => ui.toast('INS-0077: bathroom tiles ×2, access card, wall marks (no charge), gas meter read')}>INS-0077 · 4 items</button></dd></div><div><dt>Final rent</dt><dd>Paid to 15 Dec (pro-rated)</dd></div></dl>
    <Summary rows={[['Deposit held', <b>৳ 84,000</b>], ...D.settlement.map(([label, v]) => [label, '– ' + taka(v).replace('– ', ''), 'red'] as const), [<b>Refund payable</b>, <b>{taka(84000 - deductions)}</b>, 'green']]} />
    {settle === 'paid' ? <div className="ds-done"><CircleCheck size={18} />Refund of ৳ 78,700 paid · deposit closed</div> : <div className="ds-stack tight">
      <button className="ds-btn" disabled={settle === 'sent'} onClick={() => { setSettle('sent'); ui.toast('Settlement sent to Rahat Islam for consent') }}>{settle === 'sent' ? <><Check size={15} />Sent — waiting for consent</> : 'Send to tenant for consent'}</button>
      <button className="ds-btn dark" onClick={() => { setSettle('paid'); ui.toast('Refund of ৳ 78,700 paid to Rahat Islam') }}>Approve & pay refund</button></div>}
  </section>
}

// =====================================================================
// Reports
// =====================================================================
export function Reports() {
  const ui = useUI()
  const [view, setView] = useState('Pivot')
  const [report, setReport] = useState('Rent collection')
  const [measure, setMeasure] = useState<'collected' | 'billed'>('collected')
  const [branch, setBranch] = useState('all')
  const [half, setHalf] = useState(true)
  const [favs, setFavs] = useState<string[]>(D.reportLibrary.filter(([, t]) => t === '★').map(([n]) => n))
  const [schedules, setSchedules] = useState(D.schedules)
  const factor = (measure === 'billed' ? 1.14 : 1) * (branch === 'all' ? 1 : branch === 'Gulshan' ? 0.62 : 0.38)
  const monthIdx = half ? [0, 1, 2, 3, 4, 5] : [3, 4, 5]
  const data = useMemo(() => D.reportRows.map((r) => ({ space: r.space, values: monthIdx.map((i) => +(r.values[i]! * factor).toFixed(1)) })), [factor, half]) // eslint-disable-line react-hooks/exhaustive-deps
  const totals = monthIdx.map((_, j) => +data.reduce((s, r) => s + r.values[j]!, 0).toFixed(1))
  const max = Math.max(...data.flatMap((r) => r.values))
  const months = monthIdx.map((i) => D.reportMonths[i]!)
  const exportCsv = () => { downloadCsv(`${report.toLowerCase().replace(/\W+/g, '-')}-${measure}`, [['Space', ...months], ...data.map((r) => [r.space, ...r.values.map(String)]), ['Total', ...totals.map(String)]]); ui.toast('Excel export downloaded') }
  const chip = (label: string, on: boolean, onClick: () => void, x = false) => <button className={`ds-filter ${on ? 'on' : ''}`} onClick={onClick}>{label}{x && on && <X size={13} />}</button>

  return <div className="ds-page">
    <Header eyebrow="Finance" title="Reports" description="Filter by date, company, branch, property, building, unit, owner or tenant — permissions apply to every export" tabs={['Pivot', 'Graph', 'List']} tab={view} onTab={setView}
      actions={<><button className="ds-btn" onClick={exportCsv}><Download size={16} />Export Excel</button><button className="ds-btn" onClick={() => window.print()}><Download size={16} />Export PDF</button></>}
      below={<button className="ds-btn dark" onClick={() => ui.toast(`“${report}” saved as a dashboard tile`)}>Save as dashboard</button>} />
    <div className="ds-filters">
      {chip(`Measure: ${measure} (৳ lakh)`, true, () => setMeasure((m) => m === 'collected' ? 'billed' : 'collected'))}
      {chip('Rows: space', false, () => ui.toast('Rows: space · other groupings come with the full report builder'))}
      {chip('Columns: month', false, () => ui.toast('Columns: month'))}
      {chip(`Branch: ${branch}`, branch !== 'all', () => setBranch((b) => b === 'all' ? 'Gulshan' : b === 'Gulshan' ? 'Mirpur' : 'all'), true)}
      {chip(half ? 'Jul–Dec 2026' : 'Oct–Dec 2026', true, () => setHalf((h) => !h), true)}
    </div>
    <div className="ds-grid ds-grid-reports">
      <Panel title="Report library"><ul className="ds-library">{D.reportLibrary.map(([name, tag]) => <li key={name}><button className={report === name ? 'sel' : ''} onClick={() => setReport(name)}><span className="grow">{name}</span>{tag && tag !== '★' && <small>{tag}</small>}</button>
        <button className={`ds-star ${favs.includes(name) ? 'on' : ''}`} aria-label={`Favourite ${name}`} onClick={() => setFavs((f) => f.includes(name) ? f.filter((x) => x !== name) : [...f, name])}><Star size={14} /></button></li>)}</ul></Panel>
      <div className="ds-stack">
        <Panel title={`${report === 'Rent collection' ? 'Rent ' + measure : report} by space · ৳ lakh`} flush>
          {view === 'Pivot' && <div className="ds-table-wrap"><table className="ds-table ds-heat"><thead><tr><th>Space ↓ / Month →</th>{months.map((m) => <th key={m} className="r">{m}</th>)}</tr></thead>
            <tbody>{data.map((r) => <tr key={r.space}><td><b>{r.space}</b></td>{r.values.map((v, i) => <td key={i} className="r"><span className="ds-heat-cell" style={{ ['--a' as string]: (0.18 + (v / max) * 0.82).toFixed(2), color: v / max > 0.5 ? '#fff' : '#0b3d8c' }}>{v.toFixed(1)}</span></td>)}</tr>)}</tbody>
            <tfoot><tr><td><b>Total</b></td>{totals.map((t, i) => <td key={i} className="r"><b>{t.toFixed(1)}</b></td>)}</tr></tfoot></table></div>}
          {view === 'Graph' && <div className="ds-stackbars">{months.map((m, j) => <div key={m} className="ds-bar-col"><div className="ds-stackbar">{data.map((r, k) => <i key={r.space} className={`seg-${k}`} style={{ height: `${(r.values[j]! / (Math.max(...totals) * 1.05)) * 100}%` }} title={`${r.space}: ${r.values[j]}`} />)}</div><small>{m}</small><b>{totals[j]}</b></div>)}
            <div className="ds-legend">{data.map((r, k) => <span key={r.space}><i className={`sw seg-${k}`} />{r.space}</span>)}</div></div>}
          {view === 'List' && <table className="ds-table"><thead><tr><th>Month</th><th>Space</th><th className="r">৳ lakh</th></tr></thead><tbody>{months.flatMap((m, j) => data.map((r) => <tr key={m + r.space}><td>{m}</td><td>{r.space}</td><td className="r">{r.values[j]!.toFixed(1)}</td></tr>))}</tbody></table>}
        </Panel>
        <Panel title="Scheduled delivery" aside={<button className="ds-btn" onClick={() => ui.open({ type: 'form', title: 'Schedule a report', fields: ['Report', 'Send to', 'When'], submit: 'Schedule', done: 'Report scheduled', onSubmit: (v) => setSchedules((s) => [...s, { report: v.Report ?? report, to: v['Send to'] ?? '', when: v.When ?? '', format: 'PDF' }]) })}><Plus size={16} />Schedule</button>} flush>
          <table className="ds-table"><thead><tr><th>Report</th><th>To</th><th>When</th><th>Format</th></tr></thead><tbody>{schedules.map((s, i) => <tr key={i}><td>{s.report}</td><td>{s.to}</td><td>{s.when}</td><td>{s.format}</td></tr>)}</tbody></table>
        </Panel>
      </div>
    </div>
  </div>
}

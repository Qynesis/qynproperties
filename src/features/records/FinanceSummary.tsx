import { Download } from 'lucide-react'
import { downloadCsv } from '../../shared/lib/download'
import { formatAmount, invoiceBalance, loadRecords, minorUnits, rowCurrency, rowStatus } from './recordData'
import type { DemoRecord } from './recordCatalog'

export function FinanceSummary({ moduleKey, rows }: { moduleKey: string; rows: DemoRecord[] }) {
  const invoices = moduleKey === 'invoicing' ? rows : moduleKey === 'reports' ? loadRecords('invoicing') : []
  const lines = moduleKey === 'accounting' ? rows : moduleKey === 'reports' ? loadRecords('accounting') : []
  const balances = new Map<string, { current: number; overdue: number; unappliedCount: number; posted: number }>()
  function get(currency: string) {
    const existing = balances.get(currency)
    if (existing) return existing
    const empty = { current: 0, overdue: 0, unappliedCount: 0, posted: 0 }
    balances.set(currency, empty)
    return empty
  }
  for (const row of invoices) {
    if (!['Due', 'Overdue', 'Partially paid'].includes(row.status)) continue
    const result = get(rowCurrency(row))
    const amount = invoiceBalance(row)
    if (amount === null) result.unappliedCount++
    else if (rowStatus('invoicing', row) === 'Overdue') result.overdue += amount
    else result.current += amount
  }
  for (const row of lines) {
    if (['Posted', 'Reconciled'].includes(row.status)) get(rowCurrency(row)).posted += minorUnits(row.value) ?? 0
  }
  const amounts = [...balances].map(([currency, result]) => [currency, formatAmount(result.current, currency), formatAmount(result.overdue, currency), formatAmount(result.posted, currency), String(result.unappliedCount)])
  const headings = ['Currency', 'Current receivables', 'Overdue receivables', 'Posted journal debits', 'Invoices missing amount']
  return <section className="card feature-card finance-summary">
    <div className="card-heading"><div><h2>{moduleKey === 'accounting' ? 'Posting summary' : 'Receivables and ledger summary'}</h2><p>Totals are calculated from saved demo records, grouped by currency.</p></div>
      <button type="button" className="button secondary" onClick={() => downloadCsv('qynesis-finance-summary', [headings, ...amounts])}><Download size={15} /> Export summary</button></div>
    {amounts.length ? <div className="finance-summary-grid">{amounts.map(([currency, current, overdue, posted, missing]) => <div className="finance-currency" key={currency}>
      <strong>{currency}</strong>
      {moduleKey !== 'accounting' && <dl><div><dt>Current receivables</dt><dd>{current}</dd></div><div><dt>Overdue receivables</dt><dd>{overdue}</dd></div></dl>}
      {moduleKey !== 'invoicing' && <dl><div><dt>Posted journal debits</dt><dd>{posted}</dd></div></dl>}
      {missing !== '0' && <small>{missing} invoice(s) need an amount correction.</small>}
    </div>)}</div> : <p className="muted">No amounts to summarize yet.</p>}
  </section>
}

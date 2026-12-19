import { invoiceBalance, loadRecords, minorUnits, rowCurrency, rowStatus } from '../records/recordData'
import { loadProperties } from '../properties/propertyData'

export const reportTypes = [
  { id: 'invoicing', label: 'Receivables aging', description: 'Open invoices grouped by days past due.' },
  { id: 'vendor-bills', label: 'Vendor payables', description: 'Unpaid supplier bills and their approval state.' },
  { id: 'bank-reconciliation', label: 'Bank reconciliation', description: 'Statement items grouped by their match status.' },
  { id: 'properties', label: 'Portfolio occupancy', description: 'Current occupied and vacant units by property.' },
] as const

export type ReportType = (typeof reportTypes)[number]['id']
export type ReportLine = { id: string; label: string; party: string; property: string; state: string; bucket: string; currency: string; amount: number | null; date: string }

function aging(dueDate: string, today: string) {
  const elapsed = (Date.parse(today) - Date.parse(dueDate)) / 86_400_000
  if (!Number.isFinite(elapsed)) return 'No due date'
  if (elapsed <= 0) return 'Current'
  if (elapsed <= 30) return '1–30 days'
  if (elapsed <= 60) return '31–60 days'
  if (elapsed <= 90) return '61–90 days'
  return '90+ days'
}

export function loadReport(type: Exclude<ReportType, 'properties'>, today: string): ReportLine[] {
  return loadRecords(type).filter((row) => {
    if (type === 'invoicing') return ['Due', 'Overdue', 'Partially paid'].includes(row.status)
    if (type === 'vendor-bills') return row.status !== 'Paid' && row.status !== 'Draft'
    return true
  }).map((row) => {
    const date = row.fields?.[type === 'bank-reconciliation' ? 'statementDate' : 'dueDate'] ?? ''
    const state = rowStatus(type, row, today)
    return {
      id: row.id, label: row.name, party: row.detail, property: row.fields?.property || '', state,
      bucket: type === 'invoicing' ? aging(date, today) : state,
      currency: rowCurrency(row), amount: type === 'invoicing' ? invoiceBalance(row) : minorUnits(row.value), date,
    }
  })
}

export function portfolioReport() {
  return loadProperties().filter((property) => property.units > 0)
}

export function groupAmounts(rows: ReportLine[]) {
  const groups = new Map<string, { total: number; buckets: Map<string, number>; unknown: number }>()
  for (const row of rows) {
    const group = groups.get(row.currency) ?? { total: 0, buckets: new Map<string, number>(), unknown: 0 }
    if (row.amount === null) group.unknown++
    else {
      group.total += row.amount
      group.buckets.set(row.bucket, (group.buckets.get(row.bucket) ?? 0) + row.amount)
    }
    groups.set(row.currency, group)
  }
  return [...groups]
}

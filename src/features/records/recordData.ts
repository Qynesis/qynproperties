import { readLocal } from '../../shared/lib/storage'
import { recordCatalog, type DemoRecord } from './recordCatalog'
import { workflows } from './workspaceCatalog'

const seedFields: Record<string, Record<string, string>[]> = {
  properties: [{ code: 'GFP', assetClass: 'Commercial', market: 'Bangladesh' }, { code: 'DHR', assetClass: 'Residential', market: 'Bangladesh' }, { code: 'NXM', assetClass: 'Retail', market: 'Bangladesh' }],
  lease: [
    { property: 'Greenfield Business Park', tenant: 'Studio North', unit: 'B-203', startDate: '2027-01-01', endDate: '2027-12-31', currency: 'BDT', cadence: 'Monthly', market: 'Bangladesh' },
    { property: 'Dhanmondi Residences', tenant: 'Nadia Rahman', unit: 'A-402', startDate: '2026-07-01', endDate: '2027-06-30', currency: 'BDT', cadence: 'Monthly', market: 'Bangladesh' },
  ],
  invoicing: [
    { currency: 'BDT', issueDate: '2026-12-01', dueDate: '2026-12-08', charge: 'Rent', net: '85000', property: 'Greenfield Business Park' },
    { currency: 'BDT', issueDate: '2026-12-01', dueDate: '2026-12-08', charge: 'Rent', net: '42000', property: 'Dhanmondi Residences' },
    { currency: 'BDT', issueDate: '2026-12-01', dueDate: '2026-12-08', charge: 'Rent', net: '48000', property: 'Dhanmondi Residences' },
    { currency: 'BDT', issueDate: '2026-12-15', dueDate: '2026-12-30', charge: 'Rent', net: '56000', property: 'Nexus Shopping Mall' },
  ],
  accounting: [{ currency: 'BDT', postingDate: '2026-12-15' }, { currency: 'BDT', postingDate: '2026-12-11', reference: 'BRS-251' }, { currency: 'BDT', postingDate: '2026-12-15' }],
  'vendor-bills': [{ currency: 'BDT', billDate: '2026-12-08', dueDate: '2026-12-28', account: '6100 · Property expenses' }, { currency: 'BDT', billDate: '2026-12-05', dueDate: '2026-12-22' }],
  'bank-reconciliation': [{ currency: 'BDT', statementDate: '2026-12-11', direction: 'Withdrawal' }, { currency: 'AED', statementDate: '2026-12-14', direction: 'Deposit' }],
  cheques: [{ currency: 'AED', bank: 'Demo Dubai Bank', dueDate: '2027-01-05' }, { currency: 'AED', bank: 'Demo Dubai Bank', dueDate: '2026-12-15', depositDate: '2026-12-15' }],
  maintenance: [{ priority: 'High', category: 'HVAC', dueDate: '2026-12-18' }, { priority: 'High', category: 'Lift', dueDate: '2026-12-19' }, { priority: 'Routine', category: 'Electrical', dueDate: '2026-12-21' }],
  deposits: [{ kind: 'Tenant security deposit', currency: 'BDT' }, { kind: 'Property expense', currency: 'BDT' }],
}

function validRecords(value: unknown): value is DemoRecord[] {
  return Array.isArray(value) && value.every((row) => row && ['id', 'name', 'detail', 'value', 'status'].every((key) => typeof row[key] === 'string'))
}

export function loadRecords(key: string) {
  const config = recordCatalog[key]
  if (!config) return []
  const seeds = config.rows.map((row, index) => {
    const fields = seedFields[key]?.[index]
    return fields ? { ...row, fields } : row
  })
  return readLocal('records:' + key, seeds, validRecords).map((row) => {
    const seed = seeds.find((entry) => entry.id === row.id && entry.name === row.name && entry.value === row.value)
    return !row.fields && seed?.fields ? { ...row, fields: seed.fields } : row
  })
}

export function workflowStatuses(key: string) {
  const flow = workflows[key]
  return [...new Set([
    ...recordCatalog[key]!.statuses,
    ...(flow ? [flow.initial, ...Object.values(flow.moves).flat().map((item) => item.to)] : []),
    ...(key === 'invoicing' ? ['Partially paid'] : []),
  ])]
}

export function minorUnits(value: string) {
  const normalized = value.trim().replace(/^(?:৳|\$|AED|BDT|USD)\s*/, '')
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(normalized)) return null
  const units = Math.round(Number(normalized.replaceAll(',', '')) * 100)
  return Number.isSafeInteger(units) && units <= 99_999_999_999 ? units : null
}

export function rowCurrency(row: DemoRecord) {
  return row.fields?.currency || (/^AED\b/.test(row.value) ? 'AED' : /^(USD\b|\$)/.test(row.value) ? 'USD' : 'BDT')
}

export function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'code', minimumFractionDigits: 2 }).format(amount / 100)
}

export function invoiceTotal(row: DemoRecord) {
  const net = row.fields?.net
  if (!net) return minorUnits(row.value)
  const amount = minorUnits(net)
  const rate = Number(row.fields?.tax || '0')
  return amount === null || !Number.isFinite(rate) ? null : amount + Math.round(amount * rate / 100)
}

export function invoiceBalance(row: DemoRecord) {
  const amount = invoiceTotal(row)
  if (amount === null) return null
  if (['Paid', 'Void'].includes(row.status)) return 0
  return Math.max(0, amount - (row.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0))
}

export function rowStatus(key: string, row: DemoRecord, today = new Date().toLocaleDateString('sv-SE')) {
  if (key === 'invoicing' && ['Due', 'Partially paid'].includes(row.status) && row.fields?.dueDate && row.fields.dueDate < today) return 'Overdue'
  return row.status
}

export function journalTotals(lines: NonNullable<DemoRecord['lines']>) {
  let debit = 0
  let credit = 0
  let valid = lines.length >= 2
  for (const line of lines) {
    const dr = minorUnits(line.debit || '0')
    const cr = minorUnits(line.credit || '0')
    if (!line.account.trim() || dr === null || cr === null || (dr > 0) === (cr > 0)) valid = false
    debit += dr ?? 0
    credit += cr ?? 0
  }
  return { debit, credit, balanced: valid && debit > 0 && debit === credit }
}

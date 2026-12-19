import { invoiceTotal, journalTotals, loadRecords, minorUnits, rowCurrency } from './recordData'
import type { DemoRecord } from './recordCatalog'
import { workflows } from './workspaceCatalog'

const monetary = ['vendor-bills', 'bank-reconciliation', 'cheques', 'deposits', 'procurement', 'lease', 'leasing']

export function validateRecord(key: string, record: DemoRecord, rows: DemoRecord[], transition: boolean) {
  const data = record.fields ?? {}
  const flow = workflows[key]!
  if (key === 'properties') {
    const units = Number(record.value)
    const occupied = Number(data.occupied || '0')
    const floors = Number(data.floors || '1')
    if (!Number.isSafeInteger(units) || units <= 0) return 'Enter a positive whole number of units.'
    if (!Number.isSafeInteger(occupied) || occupied < 0 || occupied > units) return 'Occupied units must be a whole number within the property’s unit count.'
    if (!Number.isSafeInteger(floors) || floors < 1 || floors > 150) return 'Enter a whole number between 1 and 150 floors.'
    if (data.monthlyRent && minorUnits(data.monthlyRent) === null) return 'Enter a valid monthly rent amount.'
  }
  if (flow.dates) {
    const [start, end] = flow.dates
    if (data[start] && data[end] && data[start] > data[end]) return 'The end date or time must be on or after the start.'
  }
  if (monetary.includes(key) && minorUnits(record.value) === null) return 'Enter a valid nonnegative amount with up to two decimal places.'
  if (key === 'lease' && data.market === 'Dubai' && data.registration === 'Registered' && !data.ejari) return 'Enter the Ejari reference before marking the lease registered.'
  if (key === 'lease' && record.status === 'Signed' && data.property && data.unit && data.startDate && data.endDate) {
    const conflicts = rows.some((row) => {
      const other = row.fields
      return row.id !== record.id && row.status === 'Signed' && !!other && other.property === data.property &&
        other.unit?.toLowerCase() === data.unit!.toLowerCase() && other.startDate && other.endDate &&
        data.startDate! <= other.endDate && data.endDate! >= other.startDate
    })
    if (conflicts) return 'A signed agreement already overlaps this property and unit for the selected dates.'
  }
  if (!transition) return ''
  if (key === 'accounting' && ['Pending approval', 'Posted'].includes(record.status) && !journalTotals(record.lines ?? []).balanced) {
    return 'Add at least two valid journal lines and balance total debits and credits.'
  }
  if (key === 'invoicing' && record.status === 'Due' && (invoiceTotal(record) ?? 0) <= 0) return 'Enter a positive invoice total before issuing.'
  if (key === 'maintenance' && record.status === 'Assigned' && /^(unassigned|—)$/i.test(record.value)) return 'Select or enter an assignee before assigning the work order.'
  if (key === 'owners' && (!/^\d+(?:\.\d{1,2})?%?$/.test(record.value) || Number.parseFloat(record.value) <= 0 || Number.parseFloat(record.value) > 100)) return 'Enter an ownership share greater than zero and at most 100%.'
  if (key === 'bank-reconciliation' && ['Matched', 'Reconciled'].includes(record.status)) {
    const journal = loadRecords('accounting').find((entry) => entry.name === data.journal && ['Posted', 'Reconciled'].includes(entry.status))
    const amount = minorUnits(record.value)
    if (!journal || amount === null || amount <= 0 || rowCurrency(journal) !== rowCurrency(record) || minorUnits(journal.value) !== amount) {
      return 'Select a posted journal with the same currency and amount.'
    }
    if (rows.some((row) => row.id !== record.id && row.fields?.journal === data.journal && ['Matched', 'Reconciled'].includes(row.status))) {
      return 'This journal is already matched to another statement transaction.'
    }
  }
  if (key === 'cheques' && record.status === 'Deposited' && data.depositDate! < data.dueDate!) return 'The deposit date cannot be earlier than the cheque date.'
  if (key === 'deposits' && record.status === 'Released' && (minorUnits(data.deductions || '0') ?? 0) > (minorUnits(record.value) ?? 0)) return 'Settlement deductions cannot exceed the original amount.'
  return ''
}

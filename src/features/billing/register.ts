import { blank, blankLine, markets, status, today, totals, uid, type Bill, type Line, type Market } from './ledger'

// ---------- dates ----------
export const DAY = 86400000
export const toDate = (iso: string) => new Date(iso + 'T00:00:00')
export const addDays = (iso: string, n: number) => new Date(toDate(iso).getTime() + n * DAY).toLocaleDateString('sv-SE')
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY)
export const nice = (iso: string) => iso ? toDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

// ---------- money ----------
export const money = (m: Market, cents: number) => markets[m].currency + ' ' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const short = (m: Market, cents: number) => {
  const v = cents / 100
  return markets[m].currency + ' ' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(1) + 'k' : v.toLocaleString('en-US', { maximumFractionDigits: 0 }))
}

// ---------- aging ----------
export const buckets = ['Current', '1–30 days', '31–60 days', '61–90 days', '90+ days'] as const
export type Bucket = typeof buckets[number]
export function overdueDays(b: Bill) { return b.issued && !b.voided && totals(b).due > 0 ? Math.max(0, daysBetween(b.due, today())) : 0 }
export function bucketOf(b: Bill): Bucket {
  const d = overdueDays(b)
  return d === 0 ? 'Current' : d <= 30 ? '1–30 days' : d <= 60 ? '31–60 days' : d <= 90 ? '61–90 days' : '90+ days'
}
export const open = (b: Bill) => b.issued && !b.voided && totals(b).due > 0

export function kpis(list: Bill[]) {
  const live = list.filter((b) => !b.voided)
  const outstanding = live.filter(open).reduce((s, b) => s + totals(b).due, 0)
  const overdue = live.filter((b) => status(b) === 'Overdue')
  const since = addDays(today(), -30)
  const collected = live.reduce((s, b) => s + b.receipts.filter((r) => r.date >= since).reduce((n, r) => n + Math.round(r.amount * 100), 0), 0)
  const billed = live.filter((b) => b.issued).reduce((s, b) => s + totals(b).total, 0)
  const paid = live.filter((b) => b.issued).reduce((s, b) => s + totals(b).paid, 0)
  const settled = live.filter((b) => b.issued && totals(b).due <= 0 && b.receipts.length)
  const dso = settled.length ? Math.round(settled.reduce((s, b) => s + Math.max(0, daysBetween(b.issue, b.receipts.map((r) => r.date).sort().slice(-1)[0]!)), 0) / settled.length) : 0
  return {
    outstanding, overdue: overdue.reduce((s, b) => s + totals(b).due, 0), overdueCount: overdue.length, collected,
    drafts: list.filter((b) => !b.issued && !b.voided).length, rate: billed ? Math.round((paid / billed) * 100) : 0, dso,
    dueSoon: live.filter((b) => open(b) && b.due >= today() && b.due <= addDays(today(), 7)).length,
  }
}
export function aging(list: Bill[]) {
  return buckets.map((k) => ({ k, cents: list.filter((b) => open(b) && bucketOf(b) === k).reduce((s, b) => s + totals(b).due, 0), count: list.filter((b) => open(b) && bucketOf(b) === k).length }))
}

// ---------- clients ----------
export function clients(list: Bill[]) {
  const map = new Map<string, Bill[]>()
  list.filter((b) => !b.voided && b.client.trim()).forEach((b) => map.set(b.client.trim(), [...(map.get(b.client.trim()) ?? []), b]))
  return [...map].map(([name, bills]) => ({
    name, bills, market: bills[0]!.market,
    billed: bills.filter((b) => b.issued).reduce((s, b) => s + totals(b).total, 0),
    paid: bills.reduce((s, b) => s + totals(b).paid, 0),
    balance: bills.filter(open).reduce((s, b) => s + totals(b).due, 0),
    overdue: bills.filter((b) => status(b) === 'Overdue').length,
    oldest: Math.max(0, ...bills.map(overdueDays)),
    email: bills.find((b) => b.email)?.email ?? '', phone: bills.find((b) => b.phone)?.phone ?? '',
  })).sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name))
}

// ---------- numbering ----------
export function nextNumber(list: Bill[], prefix = 'INV-' + new Date().getFullYear() + '-') {
  const used = new Set(list.map((b) => b.number))
  const seq = Math.max(0, ...list.map((b) => b.number.startsWith(prefix) ? Number(b.number.slice(prefix.length)) || 0 : 0)) + 1
  let n = seq
  while (used.has(prefix + String(n).padStart(4, '0'))) n++
  return prefix + String(n).padStart(4, '0')
}

// ---------- tax defaults ----------
export const taxDefault: Record<Market, { treatment: string; rate: number }> = {
  US: { treatment: 'Out of scope', rate: 0 }, UAE: { treatment: 'Taxable', rate: 5 }, SA: { treatment: 'Taxable', rate: 15 },
  BD: { treatment: 'Taxable', rate: 15 }, QA: { treatment: 'No VAT', rate: 0 },
}

// ---------- templates ----------
export type Template = { name: string; hint: string; days: number; terms: string; lines: (m: Market) => Line[] }
const base: Record<Market, number> = { US: 2400, UAE: 8500, SA: 6200, BD: 48000, QA: 7400 }
const line = (m: Market, description: string, price: number, qty = 1): Line => ({ ...blankLine(), description, qty, price, tax: taxDefault[m].rate })
export const templates: Template[] = [
  { name: 'Monthly rent', hint: 'Rent + service charge', days: 5, terms: 'Due within 5 days. Late fee of 2% after the grace period.', lines: (m) => [line(m, 'Monthly rent · ' + monthName(), base[m]), line(m, 'Service charge', Math.round(base[m] * 0.08))] },
  { name: 'Utilities', hint: 'Electricity, water, gas', days: 10, terms: 'Due within 10 days. Meter readings attached.', lines: (m) => [line(m, 'Electricity · meter reading', Math.round(base[m] * 0.06)), line(m, 'Water', Math.round(base[m] * 0.02)), line(m, 'Gas', Math.round(base[m] * 0.015))] },
  { name: 'Security deposit', hint: 'Refundable deposit', days: 3, terms: 'Refundable at the end of the lease, less any agreed deductions.', lines: (m) => [{ ...line(m, 'Security deposit · refundable', base[m] * 2), tax: 0 }] },
  { name: 'Maintenance', hint: 'Repair recharge', days: 14, terms: 'Due within 14 days. Work order photos attached.', lines: (m) => [line(m, 'Labour · technician visit', Math.round(base[m] * 0.04), 2), line(m, 'Parts & materials', Math.round(base[m] * 0.05))] },
  { name: 'Late fee', hint: '2% of the overdue rent', days: 3, terms: 'Charged under the late payment clause of the lease.', lines: (m) => [line(m, 'Late payment fee · 2%', Math.round(base[m] * 0.02))] },
]
function monthName(offset = 0) { const d = new Date(); d.setMonth(d.getMonth() + offset); return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }

export function fromTemplate(b: Bill, t: Template): Bill {
  const tax = taxDefault[b.market]
  return { ...b, treatment: tax.treatment, terms: t.terms, due: addDays(b.issue, t.days), lines: t.lines(b.market).map((l) => ({ ...l, tax: tax.treatment === 'Taxable' ? l.tax : 0 })) }
}

// ---------- sample data ----------
const tenants = [
  ['Marina Studio LLC', 'Unit 18B', 'accounts@marinastudio.example'], ['Olaya Trading Co.', 'Retail 12', 'finance@olaya.example'], ['Pearl Design', 'Office 4.02', 'hello@pearldesign.example'],
  ['Nusrat Jahan', 'Flat 7C', 'nusrat@example.com'], ['Karim Telecom', 'Shop G-14', 'karim@telecom.example'], ['Blue Fern Café', 'Kiosk K-3', 'owner@bluefern.example'],
  ['Atlas Logistics', 'Warehouse W2', 'ap@atlas.example'], ['Dr. Sana Clinic', 'Suite 210', 'admin@sanaclinic.example'],
] as const
/** Realistic sample invoices across the last four months: paid, part-paid, overdue, open and drafts. */
export function sampleBills(m: Market, seller: string, existing: Bill[]): Bill[] {
  const out: Bill[] = []
  const tax = taxDefault[m]
  const plan: [number, number, 'paid' | 'partial' | 'overdue' | 'open' | 'draft'][] = [
    [0, -110, 'paid'], [1, -105, 'paid'], [2, -98, 'paid'], [3, -80, 'paid'], [4, -75, 'overdue'], [5, -64, 'paid'], [6, -50, 'partial'], [0, -40, 'paid'],
    [7, -35, 'overdue'], [1, -28, 'paid'], [3, -20, 'partial'], [2, -12, 'overdue'], [4, -6, 'open'], [5, -3, 'open'], [6, -1, 'open'], [7, 0, 'draft'],
  ]
  plan.forEach(([ti, offset, kind], i) => {
    const [client, unit, email] = tenants[ti]!
    const issue = addDays(today(), offset)
    const tpl = templates[i % 5 === 4 ? 1 : 0]!
    const b0 = { ...blank(m), seller, sellerAddress: markets[m].name, sellerTax: 'SAMPLE-' + m + '-01', client, clientAddress: markets[m].name, email, phone: '', property: unit, contract: 'LEASE-' + (101 + ti), issue, supply: issue }
    const filled = fromTemplate(b0, tpl)
    const number = nextNumber([...existing, ...out])
    const b: Bill = { ...filled, id: uid(), number, version: 0, issued: kind !== 'draft', treatment: tax.treatment, events: ['Sample invoice · illustrative amounts only'] }
    const total = totals(b).total / 100
    const paidOn = addDays(b.due, kind === 'paid' ? (i % 3) - 1 : 2)
    if (kind === 'paid') b.receipts = [{ id: 'RC-' + uid().slice(0, 8).toUpperCase(), date: paidOn <= today() ? paidOn : today(), amount: total, method: ['Bank transfer', 'Card', 'Mobile wallet'][i % 3]!, ref: 'TRX-' + (88000 + i) }]
    if (kind === 'partial') b.receipts = [{ id: 'RC-' + uid().slice(0, 8).toUpperCase(), date: addDays(b.due, -1), amount: Math.round(total * 0.5 * 100) / 100, method: 'Bank transfer', ref: 'TRX-' + (88000 + i) }]
    out.push(b)
  })
  return out
}

// ---------- CSV ----------
export function csv(list: Bill[]) {
  const head = ['Number', 'Status', 'Client', 'Property', 'Contract', 'Issue', 'Due', 'Days overdue', 'Currency', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance']
  const rows = list.map((b) => { const t = totals(b); return [b.number, status(b), b.client, b.property, b.contract, b.issue, b.due, String(overdueDays(b)), markets[b.market].currency, ...[t.subtotal, t.discount, t.tax, t.total, t.paid, t.due].map((c) => (c / 100).toFixed(2))] })
  return [head, ...rows].map((r) => r.map((c) => /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(',')).join('\n')
}
export function clientStatement(name: string, bills: Bill[]) {
  const m = bills[0]?.market ?? 'UAE'
  const lines = bills.filter((b) => b.issued && !b.voided).sort((a, b) => a.issue.localeCompare(b.issue)).map((b) => { const t = totals(b); return `${b.issue}  ${b.number.padEnd(16)} ${b.property.padEnd(14)} total ${money(m, t.total).padStart(18)}  paid ${money(m, t.paid).padStart(18)}  balance ${money(m, t.due).padStart(18)}  ${status(b)}` })
  const bal = bills.filter(open).reduce((s, b) => s + totals(b).due, 0)
  return ['STATEMENT OF ACCOUNT · DEMO ONLY', name, 'Generated ' + nice(today()), '', ...lines, '', 'Balance due ' + money(m, bal)].join('\n')
}

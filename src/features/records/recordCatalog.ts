import { buildings, money } from '../dashboard/portfolio'

export type HistoryEntry = { label: string; actor: string; at: string }
export type Payment = { amount: number; date: string; method: string; reference: string }
export type JournalLine = { account: string; debit: string; credit: string }
export type DemoRecord = {
  id: string; name: string; detail: string; value: string; status: string
  fields?: Record<string, string>
  history?: HistoryEntry[]
  payments?: Payment[]
  lines?: JournalLine[]
}
export type RecordModule = {
  description: string; entity: string; headings: readonly [string, string, string]; statuses: readonly string[];
  rows: DemoRecord[]; related?: readonly string[]; readOnly?: boolean
}

function module(description: string, entity: string, headings: RecordModule['headings'], statuses: string[], seeds: readonly (readonly [string, string, string, string])[], related?: string[], readOnly = false): RecordModule {
  return { description, entity, headings, statuses, rows: seeds.map(([name, detail, value, status], index) => ({ id: String(index + 1), name, detail, value, status })), related, readOnly }
}

export const recordCatalog: Record<string, RecordModule> = {
  properties: module('Manage your buildings, units, and portfolio inventory.', 'property', ['Property', 'Location', 'Units'], ['Active', 'Draft', 'Archived'], buildings.map((building) => [building.name, building.location, String(building.units), 'Active']), ['twin', 'floor-plans', 'twin-builder', 'owners']),
  leasing: module('Track enquiries, viewings, bookings, and renewals.', 'leasing record', ['Prospect', 'Unit', 'Monthly rent'], ['New', 'Viewing', 'Application', 'Signed'], [
    ['Studio North', 'Greenfield · B-203', '৳85,000', 'Application'], ['Nadia Rahman', 'Dhanmondi · A-402', '৳42,000', 'Signed'], ['Frame Collective', 'Nexus · L2-18', '৳56,000', 'Viewing'],
  ], ['lease', 'calendar', 'tenants']),
  lease: module('Review lease terms, dates, and signing status.', 'lease', ['Agreement', 'Term', 'Monthly rent'], ['Draft', 'Awaiting signature', 'Signed', 'Ended'], [
    ['LSE-1024 · Studio North', 'Jan–Dec 2027', '৳85,000', 'Awaiting signature'], ['LSE-1021 · Nadia Rahman', 'Jul 2026–Jun 2027', '৳42,000', 'Signed'],
  ], ['leasing']),
  tenants: module('Review tenant profiles and occupancy records.', 'tenant', ['Tenant', 'Unit', 'Balance'], ['Active', 'Pending', 'Former'], [
    ['Tariq Siddiqui', 'Dhanmondi · B-504', '৳0', 'Active'], ['Nadia Rahman', 'Dhanmondi · A-402', '৳0', 'Active'], ['Studio North', 'Greenfield · B-203', '৳85,000', 'Active'],
  ], ['invoicing', 'leasing']),
  owners: module('Review property ownership and distributions.', 'property owner', ['Owner', 'Property', 'Ownership share'], ['Active', 'Pending', 'Archived'], [
    ['Mahmud Rahman', 'Greenfield Business Park', '60%', 'Active'], ['Amina Hossain', 'Greenfield Business Park', '40%', 'Active'], ['Nexus Holdings', 'Nexus Shopping Mall', '100%', 'Active'],
  ]),
  invoicing: module('Track rent invoices, balances, and payment status.', 'invoice', ['Invoice', 'Tenant', 'Amount'], ['Draft', 'Due', 'Overdue', 'Paid'], [
    ['INV-1048', 'Studio North', '৳85,000', 'Overdue'], ['INV-1051', 'Nadia Rahman', '৳42,000', 'Paid'], ['INV-1052', 'Tariq Siddiqui', '৳48,000', 'Paid'], ['INV-1060', 'Frame Collective', '৳56,000', 'Due'],
  ], ['accounting', 'cheques', 'deposits', 'reports']),
  accounting: module('Review journal entries and reconciliation status.', 'journal entry', ['Entry', 'Account', 'Amount'], ['Draft', 'Posted', 'Reconciled'], [
    ['December rent receipts', '4100 · Rental income', money(4240000), 'Posted'], ['Generator servicing', '6100 · Property expenses', '৳26,500', 'Reconciled'], ['Bank fee', '6500 · Bank charges', '৳1,200', 'Draft'],
  ], ['invoicing', 'vendor-bills', 'bank-reconciliation', 'reports']),
  'vendor-bills': module('Capture supplier bills, approve payables, and record payment references.', 'vendor bill', ['Bill reference', 'Vendor', 'Amount'], ['Draft', 'Pending approval', 'Approved', 'Paid'], [
    ['BILL-221', 'Metro Elevators', '৳42,500', 'Pending approval'], ['BILL-222', 'Dhaka Electricals', '৳18,400', 'Approved'],
  ], ['procurement', 'accounting', 'bank-reconciliation']),
  'bank-reconciliation': module('Match statement transactions to posted journals and confirm reconciliation.', 'bank transaction', ['Statement item', 'Bank account', 'Amount'], ['Unmatched', 'Matched', 'Reconciled'], [
    ['BANK-421', 'Operating account', '৳26,500', 'Unmatched'], ['BANK-435', 'Dubai operating account', 'AED 4,800', 'Unmatched'],
  ], ['accounting', 'invoicing', 'vendor-bills']),
  cheques: module('Track post-dated rent cheques from receipt through deposit, clearance, or return.', 'cheque', ['Cheque number', 'Payer', 'Amount'], ['Received', 'Deposited', 'Cleared', 'Returned'], [
    ['PDC-1302', 'Marina Studio', 'AED 18,000', 'Received'], ['PDC-1299', 'Al Noor Trading', 'AED 12,500', 'Deposited'],
  ], ['invoicing', 'lease', 'bank-reconciliation']),
  deposits: module('Follow tenant deposits and property expenses.', 'ledger item', ['Ledger item', 'Reference', 'Amount'], ['Held', 'Pending approval', 'Approved', 'Released'], [
    ['Security deposit', 'Tariq Siddiqui · B-504', '৳96,000', 'Held'], ['Lift servicing', 'Greenfield · PO-224', '৳42,500', 'Pending approval'],
  ], ['invoicing']),
  reports: module('Browse and export sample portfolio reports.', 'report', ['Report', 'Period', 'Prepared by'], ['Ready', 'Scheduled'], [
    ['Rent collections', 'December 2026', 'Finance', 'Ready'], ['Occupancy summary', 'December 2026', 'Portfolio', 'Ready'], ['Owner distributions', 'November 2026', 'Finance', 'Ready'],
  ], ['invoicing', 'accounting'], true),
  maintenance: module('Triage work orders and follow property repairs.', 'work order', ['Work order', 'Property / unit', 'Assignee'], ['Open', 'Assigned', 'In progress', 'Completed'], [
    ['WO-102 · HVAC cooling issue', 'Greenfield · Level 4', 'Unassigned', 'Open'], ['WO-098 · Lift inspection', 'Nexus · Lift 2', 'Rafiq Hasan', 'In progress'], ['WO-093 · Replace hallway light', 'Dhanmondi · Level 5', 'Rafiq Hasan', 'Assigned'],
  ], ['procurement', 'calendar']),
  procurement: module('Review purchasing, vendors, and stock requests.', 'purchase order', ['Order', 'Vendor', 'Amount'], ['Draft', 'Pending approval', 'Approved', 'Received'], [
    ['PO-224 · Lift service kit', 'Metro Elevators', '৳42,500', 'Pending approval'], ['PO-218 · LED fixtures', 'Dhaka Electricals', '৳18,400', 'Received'],
  ], ['maintenance']),
  hr: module('Maintain the team directory and payroll records.', 'team member', ['Team member', 'Department', 'Designation'], ['Active', 'On leave', 'Inactive'], [
    ['Rafiq Hasan', 'Facilities', 'Technician', 'Active'], ['Ayesha Sultana', 'People', 'HR Manager', 'Active'], ['Farzana Noor', 'Operations', 'Procurement Officer', 'On leave'],
  ], ['messages']),
  messages: module('Follow leasing and operations conversations and documents.', 'item', ['Subject', 'From / folder', 'Updated'], ['Unread', 'Open', 'Resolved'], [
    ['December move-in confirmation', 'Nadia Rahman', '15 Dec 2026', 'Unread'], ['Revised commercial lease', 'Leasing documents', '14 Dec 2026', 'Open'], ['Q4 inspection summary', 'Maintenance documents', '12 Dec 2026', 'Resolved'],
  ]),
  automation: module('Inspect rules, approvals, and recurring jobs.', 'automation rule', ['Rule', 'Trigger', 'Last run'], ['Enabled', 'Paused', 'Draft'], [
    ['Rent reminder', 'Three days before due date', '12 Dec 2026', 'Enabled'], ['Lease expiration notice', 'Thirty days before expiry', '15 Dec 2026', 'Enabled'], ['Expense escalation', 'Over ৳50,000', '—', 'Draft'],
  ], ['settings']),
  trust: module('Review sample identity, escrow, and security cases.', 'trust case', ['Case', 'Type', 'Assigned to'], ['Pending review', 'Verified', 'Escalated', 'Resolved'], [
    ['TR-821 · Commercial applicant', 'Identity review', 'Trust team', 'Pending review'], ['TR-818 · Payment channel report', 'Fraud alert', 'Trust team', 'Resolved'],
  ], ['settings']),
  settings: module('Manage example workspace memberships and team roles.', 'team membership', ['Name', 'Email', 'Role'], ['Active', 'Invited', 'Disabled'], [
    ['Sarah Ahmed', 'company-admin@demo.qynesis.test', 'Company Admin', 'Active'], ['Rehan Karim', 'accountant@demo.qynesis.test', 'Accountant', 'Active'], ['Maya Rahman', 'leasing-manager@demo.qynesis.test', 'Leasing Manager', 'Active'],
  ], ['automation', 'trust']),
  calendar: module('Review upcoming viewings, inspections, and lease events.', 'event', ['Event', 'Date & time', 'Location'], ['Scheduled', 'Confirmed', 'Completed', 'Cancelled'], [
    ['Commercial suite viewing', '17 Dec 2026 · 11:00 AM', 'Greenfield', 'Confirmed'], ['Lift safety inspection', '19 Dec 2026 · 10:30 AM', 'Nexus', 'Scheduled'], ['Lease renewal review', '28 Dec 2026 · 2:00 PM', 'Greenfield', 'Scheduled'],
  ], ['leasing', 'maintenance']),
  organizations: module('Manage customer organizations and their demo subscription status.', 'organization', ['Organization', 'Plan', 'Units'], ['Active', 'Trial', 'Suspended'], [
    ['Greenfield Group', 'Growth', '248', 'Active'], ['Eastline Estates', 'Enterprise', '1,340', 'Active'], ['Bayview Residential', 'Starter', '48', 'Trial'],
  ], ['plans', 'access']),
  plans: module('Manage sample subscriptions, limits, and pricing.', 'plan', ['Plan', 'Unit limit', 'Monthly rate'], ['Active', 'Draft', 'Retired'], [
    ['Starter', '50', '৳8,000', 'Active'], ['Growth', '300', '৳24,000', 'Active'], ['Enterprise', 'Custom', 'Contact sales', 'Active'],
  ], ['organizations']),
  access: module('Review platform staff accounts and their access status.', 'staff account', ['Staff member', 'Email', 'Platform role'], ['Active', 'Invited', 'Disabled'], [
    ['Samira Haque', 'super-admin@demo.qynesis.test', 'Super Admin', 'Active'], ['Jamal Hossain', 'support-lead@demo.qynesis.test', 'Support Lead', 'Active'], ['Dina Alam', 'engineer@demo.qynesis.test', 'Engineer', 'Active'],
  ]),
}

export function statusTone(status: string) {
  if (['Active', 'Paid', 'Completed', 'Approved', 'Ready', 'Signed', 'Verified', 'Confirmed', 'Enabled'].includes(status)) return 'success'
  if (['Overdue', 'Suspended', 'Escalated'].includes(status)) return 'danger'
  if (['Open', 'Pending approval', 'Pending review', 'Due', 'Assigned', 'Trial', 'Unread'].includes(status)) return 'warning'
  return 'neutral'
}

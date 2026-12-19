export type Field = {
  key: string
  label: string
  type?: 'date' | 'email' | 'number' | 'money' | 'textarea' | 'select' | 'tel' | 'time'
  choices?: readonly string[]
  required?: boolean
  min?: number
  max?: number
  source?: string
}

type Step = { label: string; to: string; requires?: string[]; approval?: boolean }
export type Workflow = {
  initial: string
  fields: Field[]
  attention: string[]
  prompts: string[]
  moves: Record<string, Step[]>
  dates?: [string, string]
}

const field = (key: string, label: string, type: Field['type'] = undefined, required = false): Field => ({ key, label, type, required })
const pick = (key: string, label: string, ...choices: string[]): Field => ({ key, label, type: 'select', choices })
const link = (key: string, label: string, source: string): Field => ({ key, label, source })
const property = link('property', 'Property', 'properties')
const currency = pick('currency', 'Currency', 'BDT', 'USD', 'AED')
const dueDate = field('dueDate', 'Due date', 'date')
const notes = field('notes', 'Notes', 'textarea')
const approval = (label: string, to: string, ...requires: string[]): Step => ({ label, to, requires, approval: true })
const step = (label: string, to: string, ...requires: string[]): Step => ({ label, to, requires })

export const workflows: Record<string, Workflow> = {
  properties: {
    initial: 'Draft', attention: ['Draft'], prompts: ['Which properties are in draft?', 'Summarize the portfolio inventory'],
    fields: [field('code', 'Property code'), pick('market', 'Market', 'Bangladesh', 'United States', 'Dubai'), pick('assetClass', 'Asset class', 'Residential', 'Commercial', 'Retail', 'Mixed-use'), link('owner', 'Managing owner', 'owners'), field('address', 'Street address'), field('parcel', 'Parcel / title reference'), field('area', 'Gross area (sq ft)', 'number'), field('floors', 'Floors', 'number'), field('occupied', 'Occupied units', 'number'), currency, field('monthlyRent', 'Monthly rent collected', 'money'), field('handover', 'Handover date', 'date'), notes],
    moves: { Draft: [step('Activate property', 'Active', 'code', 'assetClass')], Active: [approval('Archive property', 'Archived')], Archived: [approval('Restore to draft', 'Draft')] },
  },
  leasing: {
    initial: 'New', attention: ['New', 'Viewing', 'Application'], prompts: ['Which applications need follow-up?', 'Show the leasing pipeline'],
    fields: [property, field('email', 'Prospect email', 'email'), field('phone', 'Phone', 'tel'), pick('source', 'Lead source', 'Website', 'Referral', 'Broker', 'Walk-in'), field('viewing', 'Viewing date', 'date'), field('moveIn', 'Target move-in', 'date'), currency, field('agent', 'Leasing agent'), notes],
    moves: { New: [step('Schedule viewing', 'Viewing', 'viewing')], Viewing: [step('Start application', 'Application', 'email')], Application: [approval('Mark as signed', 'Signed', 'moveIn')] },
  },
  lease: {
    initial: 'Draft', attention: ['Draft', 'Awaiting signature'], prompts: ['Which leases are awaiting signature?', 'What is missing from draft leases?'],
    fields: [property, link('tenant', 'Tenant', 'tenants'), field('unit', 'Unit code'), field('startDate', 'Lease start', 'date'), field('endDate', 'Lease end', 'date'), currency, field('deposit', 'Security deposit', 'money'), pick('cadence', 'Payment schedule', 'Monthly', 'Quarterly', 'Annual', 'Post-dated cheques'), field('noticeDays', 'Renewal notice (days)', 'number'), pick('market', 'Market', 'Bangladesh', 'United States', 'Dubai'), field('ejari', 'Ejari reference'), pick('registration', 'Ejari tracking', 'Pending', 'Registered'), notes],
    dates: ['startDate', 'endDate'],
    moves: { Draft: [step('Prepare for signature', 'Awaiting signature', 'property', 'tenant', 'unit', 'startDate', 'endDate', 'currency', 'cadence')], 'Awaiting signature': [approval('Record signed agreement', 'Signed', 'property', 'tenant', 'unit', 'startDate', 'endDate', 'currency', 'cadence'), step('Return to draft', 'Draft')], Signed: [approval('End agreement', 'Ended')] },
  },
  tenants: {
    initial: 'Pending', attention: ['Pending'], prompts: ['Which tenants are pending?', 'Show tenant onboarding gaps'],
    fields: [property, field('email', 'Email', 'email'), field('phone', 'Phone', 'tel'), pick('tenantType', 'Tenant type', 'Individual', 'Company'), field('moveIn', 'Move-in date', 'date'), field('leaseRef', 'Lease reference'), field('emergencyContact', 'Emergency contact'), pick('contact', 'Preferred contact', 'Email', 'Phone', 'Portal'), notes],
    moves: { Pending: [step('Complete onboarding', 'Active', 'property', 'email', 'moveIn')], Active: [step('Record move-out', 'Former')] },
  },
  owners: {
    initial: 'Pending', attention: ['Pending'], prompts: ['Which owners need onboarding?', 'Summarize ownership records'],
    fields: [field('email', 'Statement email', 'email'), field('phone', 'Phone', 'tel'), pick('entity', 'Owner entity', 'Individual', 'Company', 'Trust'), currency, field('feeRate', 'Management fee (%)', 'number'), pick('payout', 'Payout schedule', 'Monthly', 'Quarterly', 'Manual'), field('reserve', 'Minimum reserve', 'money'), field('agreementDate', 'Agreement signed', 'date'), notes],
    moves: { Pending: [step('Activate owner', 'Active', 'email', 'payout')], Active: [approval('Archive owner', 'Archived')] },
  },
  invoicing: {
    initial: 'Draft', attention: ['Overdue', 'Partially paid', 'Due'], prompts: ['What is the outstanding balance?', 'Which invoices are overdue?', 'What needs attention?'],
    fields: [property, link('leaseRef', 'Lease', 'lease'), currency, field('issueDate', 'Invoice date', 'date'), dueDate, pick('charge', 'Charge type', 'Rent', 'Service charge', 'Utility', 'Other'), field('period', 'Billing period'), field('net', 'Net amount', 'money'), { ...field('tax', 'Tax rate (%)', 'number'), max: 100 }, field('trn', 'Tax registration reference'), notes],
    dates: ['issueDate', 'dueDate'],
    moves: { Draft: [step('Issue invoice', 'Due', 'currency', 'issueDate', 'dueDate', 'charge', 'net'), approval('Void draft', 'Void')], Due: [approval('Void unpaid invoice', 'Void')], Overdue: [approval('Void unpaid invoice', 'Void')] },
  },
  accounting: {
    initial: 'Draft', attention: ['Draft', 'Pending approval', 'Posted'], prompts: ['Which journals are pending approval?', 'Summarize posted journals', 'What needs reconciliation?'],
    fields: [property, currency, field('postingDate', 'Posting date', 'date'), field('reference', 'External reference'), field('entity', 'Legal entity'), field('costCenter', 'Cost center'), notes],
    moves: { Draft: [step('Submit for approval', 'Pending approval', 'currency', 'postingDate')], 'Pending approval': [approval('Post journal', 'Posted', 'currency', 'postingDate'), approval('Return to draft', 'Draft')], Posted: [approval('Mark reconciled', 'Reconciled', 'reference')] },
  },
  'vendor-bills': {
    initial: 'Draft', attention: ['Pending approval', 'Approved'], prompts: ['Which bills are pending approval?', 'Show unpaid vendor bills'],
    fields: [property, currency, field('billDate', 'Bill date', 'date'), dueDate, link('purchaseOrder', 'Purchase order', 'procurement'), field('account', 'Expense account'), field('paymentRef', 'Payment reference'), notes],
    dates: ['billDate', 'dueDate'],
    moves: { Draft: [step('Submit bill', 'Pending approval', 'currency', 'billDate', 'dueDate', 'account')], 'Pending approval': [approval('Approve bill', 'Approved'), approval('Return to draft', 'Draft')], Approved: [approval('Record payment', 'Paid', 'paymentRef')] },
  },
  'bank-reconciliation': {
    initial: 'Unmatched', attention: ['Unmatched', 'Matched'], prompts: ['Which bank items are unmatched?', 'What needs reconciliation?'],
    fields: [property, currency, field('statementDate', 'Statement date', 'date'), pick('direction', 'Direction', 'Deposit', 'Withdrawal'), link('journal', 'Journal entry', 'accounting'), field('reference', 'Bank reference'), notes],
    moves: { Unmatched: [step('Match journal', 'Matched', 'journal', 'currency', 'statementDate', 'direction')], Matched: [approval('Reconcile transaction', 'Reconciled', 'reference'), step('Remove match', 'Unmatched')] },
  },
  cheques: {
    initial: 'Received', attention: ['Received', 'Deposited', 'Returned'], prompts: ['Which cheques were returned?', 'What cheques still need depositing?'],
    fields: [property, currency, link('leaseRef', 'Lease', 'lease'), field('bank', 'Drawn-on bank'), dueDate, field('depositDate', 'Deposit date', 'date'), field('clearingRef', 'Clearing reference'), field('returnReason', 'Return reason'), notes],
    moves: { Received: [step('Record deposit', 'Deposited', 'bank', 'dueDate', 'depositDate', 'currency')], Deposited: [approval('Record clearance', 'Cleared', 'clearingRef'), approval('Record return', 'Returned', 'returnReason')], Returned: [step('Reopen for deposit', 'Received')] },
  },
  deposits: {
    initial: 'Pending approval', attention: ['Pending approval', 'Held'], prompts: ['Which expenses need approval?', 'Which deposits are held?'],
    fields: [property, link('tenant', 'Tenant', 'tenants'), pick('kind', 'Item type', 'Tenant security deposit', 'Property expense'), currency, field('receivedDate', 'Received date', 'date'), field('receipt', 'Receipt reference'), field('deductions', 'Settlement deductions', 'money'), field('settlement', 'Settlement reference'), notes],
    moves: { 'Pending approval': [approval('Approve expense', 'Approved', 'receipt'), approval('Accept deposit into holding', 'Held', 'receipt')], Held: [approval('Release deposit', 'Released', 'settlement')], Approved: [approval('Record settlement', 'Released', 'settlement')] },
  },
  reports: { initial: 'Ready', attention: ['Scheduled'], prompts: ['Which reports are scheduled?', 'Summarize the reporting library'], fields: [], moves: {} },
  maintenance: {
    initial: 'Open', attention: ['Open', 'Assigned', 'In progress'], prompts: ['Which work orders are urgent?', 'Who has assigned work orders?', 'What needs attention?'],
    fields: [property, link('tenant', 'Reported by', 'tenants'), pick('priority', 'Priority', 'Routine', 'High', 'Emergency'), pick('category', 'Trade', 'HVAC', 'Electrical', 'Plumbing', 'Lift', 'General'), dueDate, pick('entry', 'Permission to enter', 'Pending', 'Granted', 'Escort required'), field('estimate', 'Estimated cost', 'money'), field('actual', 'Actual cost', 'money'), field('completion', 'Completion notes', 'textarea'), notes],
    moves: { Open: [step('Assign work order', 'Assigned', 'priority', 'dueDate')], Assigned: [step('Start work', 'In progress')], 'In progress': [step('Complete work', 'Completed', 'completion')], Completed: [step('Reopen work order', 'Open')] },
  },
  procurement: {
    initial: 'Draft', attention: ['Pending approval', 'Approved'], prompts: ['Which purchase orders need approval?', 'Which orders are awaiting delivery?'],
    fields: [property, currency, field('requestedBy', 'Requested by'), field('quote', 'Quote reference'), field('deliveryDate', 'Expected delivery', 'date'), field('costCenter', 'Cost center'), field('goods', 'Items and quantities', 'textarea'), field('receipt', 'Goods receipt reference'), notes],
    moves: { Draft: [step('Submit purchase order', 'Pending approval', 'currency', 'requestedBy', 'goods')], 'Pending approval': [approval('Approve order', 'Approved', 'quote'), approval('Return to draft', 'Draft')], Approved: [step('Record receipt', 'Received', 'receipt')] },
  },
  hr: {
    initial: 'Pending', attention: ['Pending', 'On leave'], prompts: ['Which team members are on leave?', 'Summarize staffing by status'],
    fields: [field('employeeId', 'Employee ID'), field('email', 'Work email', 'email'), field('startDate', 'Start date', 'date'), field('manager', 'Reporting manager'), pick('employment', 'Employment type', 'Full-time', 'Part-time', 'Contract'), pick('cycle', 'Pay cycle', 'Monthly', 'Biweekly', 'Weekly'), field('leaveUntil', 'Leave ends', 'date'), notes],
    moves: { Pending: [step('Complete onboarding', 'Active', 'employeeId', 'email', 'startDate')], Active: [step('Record leave', 'On leave', 'leaveUntil'), approval('Deactivate staff record', 'Inactive')], 'On leave': [step('Record return', 'Active')] },
  },
  messages: {
    initial: 'Open', attention: ['Unread', 'Open'], prompts: ['Which messages are unread?', 'What is still open?'],
    fields: [property, pick('channel', 'Channel', 'Internal note', 'Email', 'Portal', 'Document'), field('recipient', 'Recipient / team'), field('reference', 'Document or conversation reference'), pick('priority', 'Priority', 'Routine', 'High'), field('body', 'Message or document summary', 'textarea'), dueDate],
    moves: { Unread: [step('Mark opened', 'Open')], Open: [step('Resolve thread', 'Resolved')], Resolved: [step('Reopen thread', 'Open')] },
  },
  automation: {
    initial: 'Draft', attention: ['Draft', 'Paused'], prompts: ['Which rules are paused?', 'Which rules are enabled?'],
    fields: [property, field('owner', 'Rule owner'), pick('channel', 'Action channel', 'Internal task', 'Email', 'Portal'), field('target', 'Recipient or team'), field('condition', 'Condition / threshold'), field('schedule', 'Schedule and time zone'), notes],
    moves: { Draft: [approval('Enable rule', 'Enabled', 'owner', 'channel', 'target')], Enabled: [step('Pause rule', 'Paused')], Paused: [approval('Resume rule', 'Enabled', 'owner', 'channel', 'target')] },
  },
  trust: {
    initial: 'Pending review', attention: ['Pending review', 'Escalated'], prompts: ['Which cases are escalated?', 'Which cases need review?'],
    fields: [property, field('reference', 'Evidence reference'), pick('priority', 'Priority', 'Routine', 'High', 'Critical'), dueDate, field('reviewer', 'Reviewer'), field('decision', 'Decision notes', 'textarea')],
    moves: { 'Pending review': [approval('Record verified review', 'Verified', 'reviewer', 'reference', 'decision'), step('Escalate case', 'Escalated', 'decision')], Escalated: [approval('Resolve case', 'Resolved', 'reviewer', 'decision')], Verified: [approval('Close case', 'Resolved')] },
  },
  settings: {
    initial: 'Invited', attention: ['Invited'], prompts: ['Which invitations are pending?', 'Show membership statuses'],
    fields: [field('branch', 'Branch'), property, field('manager', 'Approving manager'), pick('access', 'Access scope', 'Company', 'Branch', 'Property'), field('expires', 'Access review date', 'date'), field('reason', 'Access justification', 'textarea')],
    moves: { Invited: [approval('Activate membership', 'Active', 'manager', 'access', 'reason')], Active: [approval('Disable membership', 'Disabled', 'reason')], Disabled: [approval('Reopen invitation', 'Invited')] },
  },
  calendar: {
    initial: 'Scheduled', attention: ['Scheduled'], prompts: ['Which events need confirmation?', 'List upcoming events'],
    fields: [property, pick('kind', 'Event type', 'Viewing', 'Inspection', 'Renewal', 'Handover', 'Other'), field('date', 'Event date', 'date'), field('start', 'Start time', 'time'), field('end', 'End time', 'time'), field('assignee', 'Organizer'), field('attendees', 'Attendees'), notes],
    dates: ['start', 'end'],
    moves: { Scheduled: [step('Confirm event', 'Confirmed', 'date', 'start', 'assignee'), step('Cancel event', 'Cancelled')], Confirmed: [step('Complete event', 'Completed'), step('Cancel event', 'Cancelled')] },
  },
}

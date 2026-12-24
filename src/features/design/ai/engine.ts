/* Local, context-aware assistant: intent detection, field extraction ("function calling") and data answers. */
import * as D from '../data'
import { applyPayment, nextWorkOrderId, type DesignState } from '../store'
import { screens } from '../../../app/navigation'

export type Field = { key: string; label: string; value: string; options?: string[] }
export type ActionKind = 'create_work_order' | 'update_work_order' | 'record_payment' | 'send_reminder' | 'approve_leave' | 'request_leave' | 'add_employee' | 'new_lease' | 'book_viewing' | 'new_lead' | 'approve_expense'
export type Block =
  | { t: 'text'; md: string }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'action'; kind: ActionKind; title: string; fields: Field[]; status: 'pending' | 'done' | 'cancelled'; result?: string }
  | { t: 'chips'; items: string[] }
  | { t: 'link'; label: string; to: string }
export type Memory = { wo?: string; tenants?: string[]; employee?: string }
export type Ctx = { ds: DesignState; page: string; pageTitle: string; user: string; memory: Memory }
export type Reply = { blocks: Block[]; memory: Memory }
type Update = (change: (draft: DesignState) => void) => void

const money = (n: number) => '৳ ' + Math.round(n).toLocaleString('en-IN')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ')

// ---------- entity extraction ----------
const weekdays: Record<string, string> = { today: '12 Dec', tonight: '12 Dec', tomorrow: '13 Dec', sunday: '13 Dec', monday: '14 Dec', tuesday: '15 Dec', wednesday: '16 Dec', thursday: '17 Dec', friday: '18 Dec', saturday: '19 Dec', 'next week': '19 Dec' }
export function findDay(s: string) {
  const l = s.toLowerCase()
  for (const [k, v] of Object.entries(weekdays)) if (l.includes(k)) return v
  const m = l.match(/\b(\d{1,2})\s*(?:st|nd|rd|th)?\s*dec/)
  return m ? `${m[1]} Dec` : ''
}
export function findTime(s: string) {
  const m = s.toLowerCase().match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) ?? s.match(/\b(\d{1,2}):(\d{2})\b/)
  if (!m) return ''
  let h = Number(m[1]); const min = m[2] ?? '00'
  if (m[3] === 'pm' && h < 12) h += 12
  if (m[3] === 'am' && h === 12) h = 0
  return `${String(h).padStart(2, '0')}:${min}`
}
export function findAmount(s: string) {
  const m = s.toLowerCase().replace(/,/g, '').match(/(?:৳|tk|bdt|taka)?\s*(\d+(?:\.\d+)?)\s*(k|l|lakh|lac|cr|crore)?\b/g)
  if (!m) return 0
  for (const raw of m) {
    const g = raw.match(/(\d+(?:\.\d+)?)\s*(k|l|lakh|lac|cr|crore)?/)
    if (!g) continue
    let n = Number(g[1])
    const unit = g[2]
    if (unit === 'k') n *= 1000; else if (unit && ['l', 'lakh', 'lac'].includes(unit)) n *= 100000; else if (unit && unit.startsWith('cr')) n *= 10000000
    if (n >= 500) return Math.round(n)
  }
  return 0
}
export function findUnit(s: string) {
  const l = s.toLowerCase()
  const plaza = l.match(/\b([g123])-?([a-d])(\d{1,2})\b/)
  if (plaza) return `Plaza ${plaza[1]!.toUpperCase()}-${plaza[2]!.toUpperCase()}${plaza[3]}`
  const g = l.match(/\bg-?(\d{1,2})\b/)
  if (g) return `Plaza G-${g[1]}`
  const stall = l.match(/\b([abc])(\d{2})\b/)
  if (stall) return `Plaza stall ${stall[1]!.toUpperCase()}${stall[2]}`
  const flat = l.match(/\b(?:flat|unit|apt|apartment)?\s*(\d{1,2})([a-d])\b/)
  if (flat) { const u = flat[1] + flat[2]!.toUpperCase(); return ['3A', '3B', '5B'].includes(u) ? `Green Court ${u}` : u === '3D' ? `Lakeview A · ${u}` : `Lakeview B · ${u}` }
  if (/lakeview a\b/.test(l)) return 'Lakeview A'
  if (/lakeview/.test(l)) return 'Lakeview B'
  if (/plaza|market/.test(l)) return 'Central Plaza'
  if (/green court/.test(l)) return 'Green Court'
  if (/gulshan|business tower|office tower/.test(l)) return 'Gulshan Business Tower'
  if (/tongi|warehouse/.test(l)) return 'Tongi Warehouse Park'
  return ''
}
function tenantNames(ds: DesignState) {
  return [...new Set([...ds.tenants.map((t) => t.name), ...ds.invoices.map((i) => i.tenant), ...D.unpaid.map((u) => u.tenant), ...ds.leases.map((l) => l.tenant)])]
}
function matchName(s: string, names: string[]) {
  const l = ' ' + words(s) + ' '
  return names.filter((n) => {
    const nl = n.toLowerCase()
    if (l.includes(' ' + nl + ' ') || l.includes(nl)) return true
    const first = nl.split(/\s+/)[0]!
    return first.length > 3 && l.includes(' ' + first + ' ')
  })
}
export const findTenants = (s: string, ds: DesignState) => matchName(s, tenantNames(ds))
const peopleNames = (ds: DesignState) => [...new Set([...ds.employees.map((e) => e.name), ...D.vendorsAndStaff])]
export const findPerson = (s: string, ds: DesignState) => matchName(s, peopleNames(ds))[0] ?? ''

function category(s: string) {
  const l = s.toLowerCase()
  if (/leak|pipe|water|tap|drain|plumb|toilet|sink|flush|clog/.test(l)) return 'Plumbing'
  if (/light|power|electric|socket|switch|fan|\bac\b|air ?con|bulb|wiring|breaker/.test(l)) return 'Electrical'
  if (/lift|elevator/.test(l)) return 'Lift'
  if (/generator|genset/.test(l)) return 'Generator'
  if (/paint|wall|crack|plaster|damp/.test(l)) return 'Painting'
  if (/pest|cockroach|rat|termite|mosquito|insect/.test(l)) return 'Pest control'
  if (/door|lock|key|shutter|window|gate/.test(l)) return 'Doors & locks'
  if (/clean|garbage|trash|waste/.test(l)) return 'Cleaning'
  return 'General'
}
function priority(s: string) {
  const l = s.toLowerCase()
  if (/urgent|asap|emergency|immediately|right now|critical|flood/.test(l)) return 'Urgent'
  if (/\bhigh\b|soon|important/.test(l)) return 'High'
  if (/\blow\b|whenever|no rush/.test(l)) return 'Low'
  return 'Normal'
}
function issueTitle(s: string) {
  let t = s.replace(/\b(please|pls|can you|could you|kindly|create|open|raise|log|add|make)\b/gi, ' ')
    .replace(/\b(a|an|the)?\s*(new\s*)?(work ?order|wo|ticket|job)\b\s*(for|to|about)?/gi, ' ')
    .replace(/\b(assign(ed)?|give)\s+(it\s+)?to\s+[\w.]+(\s+[\w.]+)?/gi, ' ')
    .replace(/\b(urgent(ly)?|asap|emergency|high priority|low priority|priority)\b/gi, ' ')
    .replace(/\b(in|at|on)\s+(flat|unit|shop|stall)?\s*\d{1,2}[a-d]\b/gi, ' ').replace(/\b(in|at)\s+(lakeview( [ab])?|plaza|green court|gulshan[\w ]*)\b/gi, ' ')
    .replace(/\b(by|due|before)?\s*(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, ' ')
    .replace(/\b(assign(ed)?|give it|for)\s+(it\s+)?(to\s+)?(rafiq|kamrul|jamal|powergen|lift amc|city paints|cleanco|bengal)[\w.]*(\s+[\w.]+)?/gi, ' ')
    .replace(/\s+/g, ' ').replace(/(\s*,\s*)+/g, ', ').replace(/^(the|my|our)\s+/i, '').replace(/^[\s,.-]+|[\s,.-]+$/g, '')
  if (t.length < 4) t = category(s) + ' issue'
  return cap(t.length > 70 ? t.slice(0, 70) + '…' : t)
}
function personName(s: string, after: RegExp) {
  const m = s.match(after)
  if (!m) return ''
  return m[1]!.trim().split(/\s+/).slice(0, 3).filter((w) => /^[A-Z]/.test(w)).join(' ')
}
const deptOf = (role: string) => /tech|electric|plumb|maint|hvac/i.test(role) ? 'Maintenance' : /guard|secur/i.test(role) ? 'Security' : /account|finance/i.test(role) ? 'Finance' : /leas|sales|agent/i.test(role) ? 'Leasing & sales' : 'Head office'

// ---------- page context ----------
export const pageLabel: Record<string, string> = {
  copilot: 'Whole workspace', dashboard: 'Dashboard', maintenance: 'Maintenance', hr: 'HR & payroll', invoices: 'Invoices & payments', crm: 'CRM & leads', tenants: 'Tenants',
  properties: 'Properties', twin: 'Building twin', calendar: 'Calendar', deposits: 'Deposits & expenses', accounting: 'Accounting', procurement: 'Procurement', leases: 'Leases',
  automation: 'Automation', trust: 'Trust & security', owners: 'Owners', reports: 'Reports', 'process-maps': 'Process maps', home: 'Workspace',
}
export function suggestions(page: string): string[] {
  const map: Record<string, string[]> = {
    maintenance: ['Fix the leaking tap in 7C, urgent, assign Rafiq', 'Which work orders are overdue?', 'Where is the maintenance bottleneck?', 'What is Rafiq working on?'],
    hr: ['Who is on leave or late today?', 'Approve Mahmud\'s leave', 'Hire Sadia Akter as a technician', 'Summarise December payroll'],
    invoices: ["Who hasn't paid this month?", 'Record a payment of 46,500 from Nusrat Jahan', 'Remind all unpaid tenants', 'How is collection going?'],
    crm: ['Add a new lead: Rima Das, 2-bed in Banani, 60k', 'Book a viewing of 7C for Farzana on Monday at 4pm', 'How many leads this month?', 'Which bookings expire soon?'],
    tenants: ["Who hasn't paid this month?", 'Record a payment of 26,000 from Ayesha Fashion House', 'Summarise Nusrat Jahan', 'Remind Karim Telecom'],
    deposits: ['Approve the Lift AMC expense', 'What is waiting for approval?', 'Summarise this page', 'How much is held in deposits?'],
    dashboard: ['Summarise my day', "Who hasn't paid this month?", 'What is vacant right now?', 'Which work orders are urgent?'],
  }
  return map[page] ?? ["Who hasn't paid this month?", 'Create a work order: lift 2 at Lakeview A is stuck, urgent', 'Who is on leave today?', 'Summarise this page']
}

// ---------- action cards ----------
const action = (kind: ActionKind, title: string, fields: Field[]): Block => ({ t: 'action', kind, title, fields, status: 'pending' })
const f = (key: string, label: string, value: string, options?: string[]): Field => ({ key, label, value, options })

function workOrderCard(s: string, ctx: Ctx): Block {
  const cat = category(s)
  const who = findPerson(s, ctx.ds) || D.categoryOwner[cat] || 'Rafiq Khan'
  return action('create_work_order', 'Create work order', [
    f('title', 'Issue', issueTitle(s)), f('where', 'Location', findUnit(s) || 'Lakeview B · 7D'), f('category', 'Category', cat, D.woCategories),
    f('priority', 'Priority', priority(s), ['Urgent', 'High', 'Normal', 'Low']), f('who', 'Assign to', who, D.vendorsAndStaff), f('due', 'Due', findDay(s) || (priority(s) === 'Urgent' ? '12 Dec' : '14 Dec'), ['12 Dec', '13 Dec', '14 Dec', '15 Dec', '16 Dec', '18 Dec', '20 Dec']),
  ])
}

// ---------- main entry ----------
export function respond(input: string, ctx: Ctx): Reply {
  const s = input.trim()
  const l = s.toLowerCase()
  const { ds } = ctx
  const memory: Memory = { ...ctx.memory }
  const out = (blocks: Block[]): Reply => ({ blocks, memory })
  const isQuestion = /^(show|list|which|what|who|how|when|where|is|are|do|does|any|tell|summar|give me)\b/.test(l) || l.endsWith('?')

  // ----- follow-ups using memory -----
  const wo = memory.wo ? ds.workOrders.find((w) => w.id === memory.wo) : undefined
  const refersToIt = /\b(it|that|this one|the job|the work order)\b/.test(l)
  if (wo && (refersToIt || /^(assign|make|mark|set|change)\b/.test(l)) && /\b(assign|give|urgent|high|low|normal|done|complete|close|progress|waiting|priority)\b/.test(l) && !/\bwork ?order (for|to)\b/.test(l)) {
    const who = findPerson(s, ds)
    const status = /done|complete|close/.test(l) ? 'Done' : /progress/.test(l) ? 'In progress' : /waiting|parts/.test(l) ? 'Waiting parts' : ''
    const prio = /urgent/.test(l) ? 'Urgent' : /\bhigh\b/.test(l) ? 'High' : /\blow\b/.test(l) ? 'Low' : /normal/.test(l) ? 'Normal' : ''
    return out([{ t: 'text', md: `Updating **${wo.id}** · ${wo.title}. Check the change and confirm:` }, action('update_work_order', `Update ${wo.id}`, [
      f('id', 'Work order', wo.id), f('who', 'Assign to', who || wo.who, D.vendorsAndStaff), f('priority', 'Priority', prio || wo.priority, ['Urgent', 'High', 'Normal', 'Low']), f('status', 'Stage', status || wo.status, D.woStatuses)])])
  }
  if (memory.tenants?.length && /\b(remind|chase|nudge)\b.*\b(them|those|all of them|everyone|these)\b/.test(l)) {
    const total = ds.invoices.filter((i) => memory.tenants!.includes(i.tenant) && i.paid < i.total).reduce((a, i) => a + i.total - i.paid, 0)
    return out([{ t: 'text', md: `I'll remind the **${memory.tenants.length} tenants** from my last answer.` }, action('send_reminder', 'Send rent reminders', [f('tenants', 'Tenants', memory.tenants.join(', ')), f('channels', 'Send by', 'SMS + WhatsApp + Portal', ['SMS + WhatsApp + Portal', 'SMS only', 'Email only', 'WhatsApp only']), f('total', 'Total overdue', money(total || 192000))])])
  }

  // ----- actions -----
  if (/\b(approve|decline|reject)\b.*\bleave\b|\bleave\b.*\b(approve|decline|reject)\b/.test(l)) {
    const name = matchName(s, ds.leave.map((r) => r.name))[0]
    const req = ds.leave.find((r) => r.name === name) ?? ds.leave[0]
    if (!req) return out([{ t: 'text', md: 'There are **no leave requests** waiting right now.' }])
    return out([action('approve_leave', 'Leave decision', [f('request', 'Request', `${req.name} · ${req.type} · ${req.dates}`, ds.leave.map((r) => `${r.name} · ${r.type} · ${r.dates}`)), f('decision', 'Decision', /decline|reject/.test(l) ? 'Decline' : 'Approve', ['Approve', 'Decline'])])])
  }
  if (/\b(request|apply for|book|log)\b.*\b(leave|day off)\b|\b(sick|annual|casual) leave for\b/.test(l)) {
    const who = findPerson(s, ds) || ds.employees[0]!.name
    return out([action('request_leave', 'Leave request', [f('employee', 'Employee', who, ds.employees.map((e) => e.name)), f('type', 'Type', /sick/.test(l) ? 'Sick leave' : /casual/.test(l) ? 'Casual leave' : 'Annual leave', ['Annual leave', 'Sick leave', 'Casual leave']), f('dates', 'Dates', findDay(s) || '14 Dec'), f('days', 'Days', (l.match(/(\d+)\s*days?/)?.[1]) ?? '1')])])
  }
  if (/\b(hire|onboard|add (an |a new )?(employee|staff)|new (employee|staff member))\b/.test(l) && !isQuestion) {
    const name = personName(s, /(?:[Hh]ire|[Oo]nboard|[Ee]mployee|[Ss]taff(?: member)?)[:\s]+([A-Z][\w.]*(?:\s+[A-Z][\w.]*){0,2})/) || 'New employee'
    const role = (s.match(/\bas (?:an? )?([\w\s()-]+?)(?:\s+(?:in|at|for|on|with|from)\b|[,.]|$)/i)?.[1] ?? 'Technician').trim()
    return out([action('add_employee', 'Add employee & start onboarding', [f('name', 'Full name', name), f('role', 'Role', cap(role)), f('dept', 'Department', deptOf(role), D.departments), f('salary', 'Monthly salary (৳)', String(findAmount(s) || 35000))])])
  }
  if (/\bapprove\b.*\b(expense|amc|po-?\d+|repaint|electricity|bill)\b/.test(l)) {
    const pending = ds.expenses.filter((e) => e.status === 'To approve')
    if (!pending.length) return out([{ t: 'text', md: 'Nothing is waiting for expense approval. 🎉' }])
    const pick = pending.find((e) => l.includes(e.name.toLowerCase().split(' ')[0]!)) ?? (/1042|repaint/.test(l) ? pending.find((e) => e.name.includes('repaint')) : undefined) ?? pending[0]!
    return out([action('approve_expense', 'Approve expense', [f('expense', 'Expense', `${pick.name} · ${money(pick.amount)}`, pending.map((e) => `${e.name} · ${money(e.amount)}`)), f('comment', 'Comment', '')])])
  }
  if (/\b(remind|reminder|chase|nudge)\b/.test(l) && !/\bremind me\b/.test(l)) {
    const unpaidTenants = [...new Set(ds.invoices.filter((i) => !i.credit && i.paid < i.total).map((i) => i.tenant))]
    const named = findTenants(s, ds)
    const list = named.length ? named : /\ball|every|unpaid|overdue|plaza/.test(l) ? unpaidTenants : unpaidTenants.slice(0, 3)
    const total = ds.invoices.filter((i) => list.includes(i.tenant) && i.paid < i.total).reduce((a, i) => a + i.total - i.paid, 0)
    memory.tenants = list
    return out([action('send_reminder', 'Send rent reminders', [f('tenants', 'Tenants', list.join(', ')), f('channels', 'Send by', /whatsapp/.test(l) ? 'WhatsApp only' : /email/.test(l) ? 'Email only' : 'SMS + WhatsApp + Portal', ['SMS + WhatsApp + Portal', 'SMS only', 'Email only', 'WhatsApp only']), f('total', 'Total overdue', money(total))])])
  }
  if (/\b(record|log|post|received|got)\b.*\b(payment|paid|৳|tk|\d)/.test(l) || /\bpayment of\b|\bpaid me\b|\bhas paid\b/.test(l)) {
    const tenant = findTenants(s, ds)[0] ?? ''
    const owed = ds.tenants.find((t) => t.name === tenant)?.balance ?? 0
    return out([action('record_payment', 'Record payment', [f('tenant', 'Tenant', tenant || ds.tenants[0]!.name, tenantNames(ds)), f('amount', 'Amount (৳)', String(findAmount(s) || owed || '')), f('method', 'Method', /bkash|nagad|wallet|mobile/.test(l) ? 'Mobile wallet' : /cash/.test(l) ? 'Cash' : /cheque|check/.test(l) ? 'Cheque' : 'Bank transfer', ['Bank transfer', 'Mobile wallet', 'Cash', 'Cheque'])])])
  }
  if (/\b(new|create|draft|start)\b.*\blease\b|\blease (for|to)\b/.test(l) && !isQuestion) {
    const tenant = personName(s, /lease (?:for|to)\s+([A-Z][\w.]*(?:\s+[A-Z][\w.]*){0,2})/) || findTenants(s, ds)[0] || ''
    return out([action('new_lease', 'Draft lease', [f('tenant', 'Tenant', tenant), f('unit', 'Unit', findUnit(s) || 'Lakeview B · 7C'), f('rent', 'Monthly rent (৳)', String(findAmount(s) || 85000)), f('start', 'Start', /feb/.test(l) ? 'Feb 2027' : /mar/.test(l) ? 'Mar 2027' : 'Jan 2027', ['Jan 2027', 'Feb 2027', 'Mar 2027'])])])
  }
  if (/\b(book|schedule|arrange|set up)\b.*\b(viewing|visit|tour|showing)\b/.test(l)) {
    const name = personName(s, /\bfor\s+([A-Z][\w.]*(?:\s+[A-Z][\w.]*)?)/) || findTenants(s, ds)[0] || ''
    return out([action('book_viewing', 'Book viewing', [f('name', 'Visitor', name), f('unit', 'Unit', findUnit(s) || '7C'), f('day', 'Day', findDay(s) || '14 Dec', ['13 Dec', '14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec']), f('time', 'Time', findTime(s) || '12:30'), f('mode', 'Type', /video|online/.test(l) ? 'Live video' : 'In person', ['In person', 'Live video'])])])
  }
  if (/\b(new|add|log|create)\b.*\blead\b/.test(l)) {
    const name = personName(s, /lead[:\s]+(?:for\s+)?([A-Z][\w.]*(?:\s+[A-Z][\w.]*){0,2})/) || ''
    const need = s.match(/\b(\d-bed[^,.]*|studio[^,.]*|shop[^,.]*|office[^,.]*|warehouse[^,.]*)/i)?.[1] ?? ''
    return out([action('new_lead', 'Add lead', [f('name', 'Name', name), f('need', 'Looking for', cap(need.trim())), f('budget', 'Budget', findAmount(s) ? '≤ ' + money(findAmount(s)) : ''), f('source', 'Source', /facebook/.test(l) ? 'Facebook' : /agent/.test(l) ? 'Agent' : /website/.test(l) ? 'Website' : /referr/.test(l) ? 'Referral' : 'Walk-in', ['Website', 'Walk-in', 'Agent', 'Referral', 'Facebook'])])])
  }
  const woTrigger = /\b(work ?order|fix|repair|broken|leak(ing|s)?|not working|isn'?t working|clogged|blocked|stuck|replace|jammed|no water|no power|flickering)\b/.test(l)
  if (woTrigger && !/^(which|show|list|how many|what is|what are|where)\b/.test(l)) {
    const card = workOrderCard(s, ctx)
    return out([{ t: 'text', md: 'I filled in the work order from your message — fields are routed automatically by category. Edit anything, then confirm:' }, card])
  }

  // ----- navigation -----
  const nav = l.match(/^(?:open|go to|take me to|show me the)\s+(.+?)(?:\s+page)?$/)
  if (nav) {
    const target = screens.find((sc) => !sc.path.includes(':') && sc.title.toLowerCase().includes(nav[1]!.trim()))
    if (target) return out([{ t: 'text', md: `Opening **${target.title}**.` }, { t: 'link', label: `Go to ${target.title}`, to: target.path }])
  }

  // ----- data answers -----
  if (/^(hi|hello|hey|salam|assalam|good (morning|afternoon|evening))\b/.test(l)) return out([{ t: 'text', md: `Hi ${ctx.user.split(' ')[0]} 👋 I can see **${ctx.pageTitle}** and the rest of Rahman Properties. Ask a question, or tell me what to do — like *"fix the leaking tap in 7C, urgent"* — and I'll fill in the form for you.` }, { t: 'chips', items: suggestions(ctx.page) }])
  if (/\b(help|what can you do|capabilit)/.test(l)) return out([{ t: 'text', md: '**I can answer** questions about rent, units, tenants, work orders, staff and approvals — using live workspace data.\n\n**I can do things** by filling in the form from your sentence:\n- Create or update work orders (auto-routed by category)\n- Record payments and send rent reminders\n- Approve leave and expenses, request leave, hire staff\n- Draft leases, add leads and book viewings\n\nTry follow-ups like *"make it urgent"* or *"remind them"* — I remember what we were talking about.' }, { t: 'chips', items: suggestions(ctx.page) }])

  if (/\bwhat (is|are) (\w+) (doing|working on)|(\w+)'s (jobs|work orders)/.test(l) || (findPerson(s, ds) && /working|doing|jobs|workload|busy/.test(l))) {
    const who = findPerson(s, ds)
    const list = ds.workOrders.filter((w) => w.who === who && w.status !== 'Done')
    memory.employee = who
    return out([{ t: 'text', md: list.length ? `**${who}** has **${list.length} open work order${list.length > 1 ? 's' : ''}**:` : `**${who}** has no open work orders right now.` }, ...(list.length ? [woTable(list)] : []), { t: 'chips', items: ['Assign WO-324 to ' + who.split(' ')[0], 'Which work orders are overdue?'] }])
  }
  if (/\b(work ?orders?|maintenance|repairs?|urgent|overdue jobs|technician|sla)\b/.test(l) || (ctx.page === 'maintenance' && /\b(urgent|overdue|open|late|stuck|important)\b/.test(l))) {
    let list = ds.workOrders.filter((w) => w.status !== 'Done')
    if (/urgent/.test(l)) list = list.filter((w) => w.priority === 'Urgent' || w.priority === 'High')
    if (/overdue|late|sla|breach/.test(l)) list = list.filter((w) => Number(w.due.split(' ')[0]) < 12)
    if (/bottleneck|stuck|process/.test(l)) return out([processAnswer(ds)])
    if (list[0]) memory.wo = list[0].id
    return out([{ t: 'text', md: list.length ? `There ${list.length === 1 ? 'is' : 'are'} **${list.length} ${/urgent/.test(l) ? 'urgent ' : /overdue|late/.test(l) ? 'overdue ' : 'open '}work order${list.length === 1 ? '' : 's'}**${list[0] ? ` — the top one is **${list[0].id}** (${list[0].title}).` : '.'}` : 'No work orders match that. 👍' }, ...(list.length ? [woTable(list)] : []), { t: 'chips', items: list[0] ? [`Make ${list[0].id} urgent`, 'Where is the bottleneck?', 'Fix the lift at Lakeview A, urgent'] : suggestions('maintenance') }])
  }
  if (/\b(bottleneck|stuck|process|workflow|pipeline)\b/.test(l)) return out([processAnswer(ds, ctx.page)])
  if (/\b(on leave|leave|absent|late|attendance|present|who'?s in|sick)\b/.test(l)) {
    const away = ds.employees.filter((e) => e.status === 'On leave' || e.tone === 'red')
    const late = ds.employees.filter((e) => e.tone === 'amber' && e.today.startsWith('In'))
    return out([{ t: 'text', md: `**Today:** ${ds.employees.filter((e) => e.today.startsWith('In') || e.today.startsWith('On site')).length + 49} present of ${ds.employees.length + 56}.\n- On leave / off sick: ${away.map((e) => `**${e.name}** (${e.today})`).join(', ') || 'nobody'}\n- Late: ${late.map((e) => `**${e.name}** (${e.today})`).join(', ') || 'nobody'}\n- Leave requests waiting: **${ds.leave.length}**${ds.leave.length ? ' — ' + ds.leave.map((r) => `${r.name} (${r.type.toLowerCase()}, ${r.dates})`).join(', ') : ''}` }, { t: 'chips', items: ds.leave.length ? ds.leave.map((r) => `Approve ${r.name.split(' ')[0]}'s leave`) : ['Summarise December payroll'] }])
  }
  if (/\b(payroll|salar|payslip)\b/.test(l)) return out([{ t: 'text', md: `**December payroll** runs on 22 Dec for **${ds.employees.length + 56} employees**.\n- Gross salary: **৳ 9,12,000**\n- Allowances: ৳ 1,46,000 · Deductions: ৳ 1,18,000\n- **Net pay: ৳ 9,40,000** — currently at the *Review* stage, waiting to be sent for approval.` }, { t: 'link', label: 'Open payroll', to: '/hr' }])
  if (/\b(candidate|hiring|recruit|interview|applicant)\b/.test(l)) {
    const by = D.hireStages.map((st) => `${st}: **${ds.candidates.filter((c) => c.stage === st).length}**`).join(' · ')
    return out([{ t: 'text', md: `**Recruitment pipeline** — ${by}.` }, { t: 'table', head: ['Candidate', 'Role', 'Stage', 'Score'], rows: ds.candidates.map((c) => [c.name, c.role, c.stage, String(c.score)]) }])
  }
  if (/\b(unpaid|ha(?:s|ve)n'?t paid|didn'?t pay|not paid|overdue|arrears|owe|owes|behind|outstanding|due)\b/.test(l)) {
    const list = ds.invoices.filter((i) => !i.credit && i.paid < i.total)
    memory.tenants = [...new Set(list.map((i) => i.tenant))]
    const total = list.reduce((a, i) => a + i.total - i.paid, 0)
    return out([{ t: 'text', md: `**${memory.tenants.length} tenants** still owe **${money(total)}** on ${list.length} open invoices. Oldest first:` }, { t: 'table', head: ['Tenant', 'Invoice', 'Space', 'Owed', 'Status'], rows: [...list].sort((a, b) => (b.overdueDays ?? 0) - (a.overdueDays ?? 0)).map((i) => [i.tenant, i.id.replace('INV-2026-', 'INV-'), i.space, money(i.total - i.paid), i.status === 'Overdue' ? `Overdue ${i.overdueDays}d` : i.status]) }, { t: 'chips', items: ['Remind them', `Record a payment from ${memory.tenants[0] ?? 'Nusrat Jahan'}`, 'How is collection going?'] }])
  }
  if (/\b(vacant|empty|available|unlet)\b/.test(l)) return out([{ t: 'text', md: '**31 units are vacant** (92% occupancy):\n- **Central Market Plaza** — 11 stalls, mostly upper floors; corner units get 2.1× footfall\n- **Lakeview Residence** — 9 flats; **7C** has a live-video viewing today at 12:30 (৳ 85,000)\n- **Gulshan Business Tower** — 4 suites; 5th floor empty 4 months, AI suggests ৳ 1.95L\n- Others — 7 units at Green Court and Tongi' }, { t: 'chips', items: ['Book a viewing of 7C for Farzana Akter on Monday at 4pm', 'What should I charge for 7C?'] }])
  if (/\b(charge|price|rent for)\b/.test(l)) return out([{ t: 'text', md: 'Similar 3-bed flats within 1 km of Gulshan Lake let for **৳ 78,000–92,000**. 7C has a lake view and is on a high floor, so **৳ 85,000** is right. Expect it to let in about **12 days**; at ৳ 92,000 it would take about 30 days.' }])
  if (/\b(lease.*end|ending|expir|renewal)/.test(l)) return out([{ t: 'table', head: ['Unit', 'Tenant', 'Ends'], rows: D.leasesEnding.map((x) => [x.unit, x.tenant, x.date]) }, { t: 'text', md: '**3B · S. Sultana** ends first (5 Jan). Delta Consulting (৳ 2.4L/month) ends 28 Feb — worth sending renewal terms now.' }])
  if (/\b(collect|collection|cash|revenue|income)\b/.test(l)) return out([{ t: 'text', md: `**Collection is at 86%** — ৳ 48.2L of ৳ 56.0L billed for December. ${ds.invoices.filter((i) => i.status === 'Paid').length} invoices in view are fully paid; ${money(ds.invoices.filter((i) => !i.credit && i.paid < i.total).reduce((a, i) => a + i.total - i.paid, 0))} is still open.` }, { t: 'chips', items: ["Who hasn't paid this month?", 'Remind all unpaid tenants'] }])
  if (/\b(approv|pending|waiting for me|to do|todo|inbox)\b/.test(l)) return out([{ t: 'text', md: `**Waiting for you:**\n${[...ds.approvals.map((a) => `- ${a.title} — *${a.detail}*`), ...ds.leave.map((r) => `- Leave: ${r.name} · ${r.type.toLowerCase()} · ${r.dates}`)].join('\n') || '- Nothing — all clear 🎉'}` }, { t: 'chips', items: ['Approve the Lift AMC expense', ...ds.leave.slice(0, 1).map((r) => `Approve ${r.name.split(' ')[0]}'s leave`)] }])
  if (/\b(deposit|escrow)\b/.test(l)) return out([{ t: 'text', md: '**৳ 98.4L** is held in tenant deposits across 598 leases (a liability, not income). ৳ 11.0L sits in escrow for 12 active deals; QD-0397 (S. Electronics → Plaza) is in dispute, day 2.' }])
  if (/\b(summar|this page|overview|what'?s (here|important|happening)|what should i do|brief|my day|today)\b/.test(l)) return out(pageSummary(ctx))

  const tenant = findTenants(s, ds)[0]
  if (tenant) {
    const t = ds.tenants.find((x) => x.name === tenant)
    const inv = ds.invoices.filter((i) => i.tenant === tenant)
    return out([{ t: 'text', md: `**${tenant}**${t ? ` · ${t.unit}` : ''}\n- Balance: **${money(t?.balance ?? inv.reduce((a, i) => a + i.total - i.paid, 0))}**\n- Invoices: ${inv.map((i) => `${i.id.replace('INV-2026-', 'INV-')} (${i.status})`).join(', ') || 'none'}${t ? `\n- Phone ${t.phone} · ${t.idDoc}` : ''}` }, { t: 'chips', items: [`Record a payment from ${tenant}`, `Remind ${tenant}`] }])
  }
  return out([{ t: 'text', md: `I couldn't match that to your data yet. I'm looking at **${ctx.pageTitle}** — here are things I can do right now:` }, { t: 'chips', items: suggestions(ctx.page) }])
}

function woTable(list: D.WorkOrder[]): Block {
  return { t: 'table', head: ['Work order', 'Issue', 'Where', 'Assigned', 'Priority', 'Stage', 'Due'], rows: list.map((w) => [w.id, w.title, w.where, w.who, w.priority, w.status, w.due]) }
}
function processAnswer(ds: DesignState, page = 'maintenance'): Block {
  if (page === 'hr') return { t: 'text', md: `**Hire-to-pay:** ${D.hireStages.map((st) => `${st} ${ds.candidates.filter((c) => c.stage === st).length}`).join(' → ')} → Onboarding ${ds.employees.filter((e) => e.status === 'Onboarding').length} → Payroll.\nMost candidates are waiting at **Interview** — scheduling panels this week would unblock the pipeline.` }
  const counts = D.woStatuses.map((st) => [st, ds.workOrders.filter((w) => w.status === st).length] as const)
  const open = counts.filter(([st]) => st !== 'Done')
  const neck = open.reduce((a, b) => (b[1] > a[1] ? b : a))
  return { t: 'text', md: `**Maintenance flow:** ${counts.map(([st, n]) => `${st} **${n}**`).join(' → ')}.\nThe bottleneck is **${neck[0]}** (${neck[1]} work orders). ${neck[0] === 'Waiting parts' ? 'Approving PO-1042 would release the corridor repaint.' : neck[0] === 'Assigned' ? 'Rafiq has two urgent jobs — consider moving one to Kamrul or a vendor.' : 'Push these to the next stage from the Maintenance board.'}` }
}
function pageSummary(ctx: Ctx): Block[] {
  const { ds, page } = ctx
  const open = ds.workOrders.filter((w) => w.status !== 'Done')
  const unpaid = ds.invoices.filter((i) => !i.credit && i.paid < i.total)
  const owed = unpaid.reduce((a, i) => a + i.total - i.paid, 0)
  const by: Record<string, string> = {
    maintenance: `**Maintenance right now:** ${open.length} open work orders, ${open.filter((w) => w.priority === 'Urgent').length} urgent, ${open.filter((w) => Number(w.due.split(' ')[0]) < 12).length} past due.\n- Most urgent: **${open.find((w) => w.priority === 'Urgent')?.id ?? '—'}** · ${open.find((w) => w.priority === 'Urgent')?.title ?? ''}\n- Lift 2 at Lakeview A has an AI-predicted failure in ~3 weeks (WO-324 is still *New*)`,
    hr: `**People today:** ${ds.employees.length + 56} employees, ${ds.leave.length} leave requests waiting, ${ds.candidates.length} candidates in the pipeline, ${ds.employees.filter((e) => e.status === 'Onboarding').length} onboarding.\n- Payroll (৳ 9.4L) is at *Review* — send it for approval before 22 Dec`,
    invoices: `**Billing:** ৳ 56.0L billed, ৳ 48.2L collected (86%). ${unpaid.length} open invoices worth **${money(owed)}** — oldest is Shapla Electronics at 37 days.`,
    crm: `**Pipeline:** ${ds.leads.length} active leads in view, 14 viewings this week, lead → lease 23%. Delta Consulting's booking BK-0412 expires 18 Dec.`,
    deposits: `**Deposits & expenses:** ৳ 98.4L held, ৳ 1.62L refunds due. ${ds.expenses.filter((e) => e.status === 'To approve').length} expenses waiting for approval.`,
  }
  const text = by[page] ?? `**Your day — ${D.company.today}:**\n- ${money(owed)} unpaid across ${unpaid.length} invoices\n- ${open.length} open work orders (${open.filter((w) => w.priority === 'Urgent').length} urgent)\n- ${ds.leave.length} leave request${ds.leave.length === 1 ? '' : 's'} and ${ds.approvals.length} approvals waiting\n- Today: move-out inspection 10:00, viewing 7C 12:30, lift service 15:00`
  return [{ t: 'text', md: text }, { t: 'chips', items: suggestions(page) }]
}

// ---------- execution ----------
export function execute(kind: ActionKind, fields: Field[], update: Update): { result: string; memory?: Memory; to?: string } {
  const v = Object.fromEntries(fields.map((x) => [x.key, x.value.trim()])) as Record<string, string>
  const num = (x: string | undefined) => Number((x ?? '').replace(/[^\d.]/g, '')) || 0
  switch (kind) {
    case 'create_work_order': {
      let id = ''
      update((d) => { id = nextWorkOrderId(d); d.workOrders.unshift({ id, title: v.title || 'New issue', where: v.where || '—', who: v.who || 'Rafiq Khan', priority: (v.priority || 'Normal') as D.WorkOrder['priority'], status: 'Assigned', category: v.category || 'General', created: '12 Dec', due: v.due || '14 Dec', cost: 0, source: 'AI chat', checklist: [{ text: 'Inspect and diagnose', done: false }, { text: 'Fix', done: false }, { text: 'Tenant sign-off', done: false }], parts: [], notes: ['Created from the AI chat'] }) })
      return { result: `Created **${id}** — ${v.title} at ${v.where}. Assigned to **${v.who}** (${v.priority}), due ${v.due}. The tenant has been notified.`, memory: { wo: id }, to: '/maintenance' }
    }
    case 'update_work_order':
      update((d) => { const w = d.workOrders.find((x) => x.id === v.id); if (w) { w.who = v.who || w.who; w.priority = (v.priority || w.priority) as D.WorkOrder['priority']; w.status = v.status || w.status; w.notes.push('Updated from the AI chat') } })
      return { result: `**${v.id}** updated — ${v.status}, ${v.priority}, assigned to ${v.who}.`, memory: { wo: v.id }, to: '/maintenance' }
    case 'record_payment': {
      const amount = num(v.amount)
      if (!amount) return { result: 'Enter an amount first.' }
      let ref = ''
      update((d) => { ref = applyPayment(d, v.tenant!, amount, v.method || 'Bank transfer') })
      return { result: `Recorded **${money(amount)}** from ${v.tenant} by ${(v.method ?? '').toLowerCase()} · receipt ${ref} emailed.`, to: '/invoices' }
    }
    case 'send_reminder': {
      const list = (v.tenants ?? '').split(',').map((x) => x.trim()).filter(Boolean)
      update((d) => { d.reminded = [...new Set([...d.reminded, ...list])]; d.runs.unshift({ job: 'Reminders · AI chat', started: '12 Dec 16:05', result: `${list.length} × ${v.channels}`, status: 'Done', tone: 'green' }) })
      return { result: `Sent **${list.length} reminder${list.length === 1 ? '' : 's'}** by ${v.channels} (${v.total} overdue).`, memory: { tenants: list } }
    }
    case 'approve_leave': {
      const name = (v.request ?? '').split(' · ')[0]!
      const ok = v.decision !== 'Decline'
      update((d) => { const r = d.leave.find((x) => x.name === name); d.leave = d.leave.filter((x) => x.name !== name); const e = d.employees.find((x) => x.name === name); if (e && ok && r) { e.leave = Math.max(0, e.leave - r.days); e.status = 'On leave'; e.today = 'On leave'; e.tone = 'amber' } })
      return { result: `${name}'s leave **${ok ? 'approved' : 'declined'}** — balance, roster and payroll updated.`, memory: { employee: name }, to: '/hr' }
    }
    case 'request_leave':
      update((d) => { const n = v.employee ?? ''; d.leave.push({ id: 'LV-' + Date.now(), name: n, initials: n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), type: v.type || 'Annual leave', dates: v.dates || '', days: num(v.days) || 1 }) })
      return { result: `Leave request logged for **${v.employee}** (${v.type}, ${v.dates}). It's waiting in HR → Leave.`, to: '/hr' }
    case 'add_employee':
      update((d) => { const n = v.name || 'New employee'; d.employees.push({ id: 'e' + Date.now(), name: n, initials: n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), role: v.role || '', dept: v.dept || 'Head office', where: 'Head office', today: 'Starts Monday', tone: 'blue', leave: 18, salary: num(v.salary) || 35000, phone: '—', joined: 'Dec 2026', shift: 'Day', status: 'Onboarding', onboarding: D.onboardingTemplate.map((text) => ({ text, done: false })) }) })
      return { result: `**${v.name}** added as ${v.role} (${v.dept}) — onboarding checklist started.`, memory: { employee: v.name }, to: '/hr' }
    case 'new_lease':
      update((d) => { d.leases.unshift({ id: 'LS-' + String(330 + d.leases.length).padStart(4, '0'), tenant: v.tenant || 'New tenant', unit: v.unit || '', rent: num(v.rent), start: v.start || 'Jan 2027', end: 'Dec 2027', status: 'Draft', deposit: num(v.rent) * 2 }) })
      return { result: `Draft lease created for **${v.tenant}** · ${v.unit} at ${money(num(v.rent))}/month from ${v.start}. Deposit set to 2 months.`, to: '/leases' }
    case 'book_viewing':
      update((d) => { d.events.push({ day: Number((v.day ?? '14').split(' ')[0]) || 14, title: `${v.time} Viewing ${v.unit}`, cat: 'viewing' }) })
      return { result: `Viewing booked — **${v.name || 'visitor'}** at ${v.unit}, ${v.day} ${v.time} (${(v.mode ?? '').toLowerCase()}). Confirmation code sent by SMS.`, to: '/calendar' }
    case 'new_lead':
      update((d) => { d.leads.unshift({ id: 'L' + Date.now(), name: v.name || 'New lead', need: v.need || '', source: v.source || 'Walk-in', budget: v.budget || '', staff: 'FH', note: 'Just now · AI chat', stage: 'New leads' }) })
      return { result: `Lead **${v.name}** added to *New leads* (${v.source}).`, to: '/crm' }
    case 'approve_expense': {
      const name = (v.expense ?? '').split(' · ')[0]!
      update((d) => { const e = d.expenses.find((x) => x.name === name); if (e) e.status = 'Approved'; d.approvals = d.approvals.filter((a) => !a.expense || a.expense !== e?.id) })
      return { result: `**${name}** approved${v.comment ? ` — "${v.comment}"` : ''}. It will post to accounting tonight.`, to: '/deposits' }
    }
  }
}

/** Live detection used by the work-order form as the user types. */
export function detectWorkOrder(text: string, ds: DesignState) {
  const cat = category(text)
  return { category: cat, priority: priority(text), title: issueTitle(text), where: findUnit(text), due: findDay(text), who: findPerson(text, ds), confident: cat !== 'General' }
}

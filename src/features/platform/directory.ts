import { company, tenants } from '../design/data'
import { accounts, defaultAccount } from '../session/accounts'
import { countries, hotelAdmin, hotelDemos, workspaces, type Workspace } from '../session/workspaces'
import { readDesk } from '../hotel/overview'
import { readAudit, readStaff } from '../hotel/staffAccounts'
import { totals, type Bill } from '../billing/ledger'
import { controlOf, readActivity, type Activity, type Control } from './erpControl'

export type Entry = { ws: Workspace; builtIn: boolean; control: Control; home: string; created: string; owner: { name: string; email: string } }
export type DirUser = { key: string; name: string; email: string; role: string; workspace: string; org: string; country: string; service: Workspace['service']; status: 'Active' | 'Invited' | 'Suspended'; lastActive?: string; source: 'owner' | 'team' | 'staff' }

const companyWs: Workspace = { id: defaultAccount.id, name: defaultAccount.name, email: defaultAccount.email, organization: company.name, service: 'property', country: 'BD', zone: 'Asia/Dhaka' }

function rand(...parts: number[]) { let h = 2166136261; for (const p of parts) { h ^= p + 0x9e3779b9; h = Math.imul(h, 16777619) >>> 0 } return (h % 10000) / 10000 }
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

export function entries(): Entry[] {
  const list: [Workspace, boolean][] = [[companyWs, true], ...hotelDemos.map((w) => [w, true] as [Workspace, boolean]), ...workspaces().map((w) => [w, false] as [Workspace, boolean])]
  return list.map(([ws, builtIn]) => ({
    ws, builtIn, control: controlOf(ws.id), home: ws.service === 'hotel' ? '/hotel' : '/dashboard',
    created: builtIn ? ['2025-03-14', '2025-06-02', '2025-08-21', '2025-11-09', '2026-01-17'][hash(ws.id) % 5]! : firstSeen(ws.id),
    owner: { name: ws.name, email: ws.email },
  }))
}
function firstSeen(id: string) {
  const key = 'qynesis:erp-first-seen'
  try {
    const map = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string>
    if (!map[id]) { map[id] = new Date().toLocaleDateString('sv-SE'); localStorage.setItem(key, JSON.stringify(map)) }
    return map[id]!
  } catch { return new Date().toLocaleDateString('sv-SE') }
}
export const domainOf = (ws: Workspace) => ws.organization.toLowerCase().replace(/[^a-z]+/g, '') + '.example'

// ---------- users across every ERP ----------
export function users(list: Entry[]): DirUser[] {
  const out: DirUser[] = []
  for (const { ws, control } of list) {
    const base = { workspace: ws.id, org: ws.organization, country: ws.country, service: ws.service }
    const held = (key: string) => control.users[key] ? 'Suspended' as const : undefined
    if (ws.id === companyWs.id) {
      accounts.filter((a) => a.area === 'workspace').forEach((a, i) => out.push({ ...base, key: a.id, name: a.name, email: a.email, role: a.role, status: held(a.id) ?? 'Active', source: i ? 'team' : 'owner', lastActive: ago(hash(a.id) % 4000) }))
    } else if (ws.service === 'hotel') {
      out.push({ ...base, key: ws.id + ':manager', name: ws.name, email: ws.email, role: 'Hotel manager · owner', status: held(ws.id + ':manager') ?? 'Active', source: 'owner', lastActive: ago(hash(ws.id) % 900) })
      const admin = hotelAdmin(ws)
      out.push({ ...base, key: admin.id, name: admin.name, email: admin.email, role: admin.role, status: held(admin.id) ?? 'Active', source: 'team', lastActive: ago(hash(admin.id) % 1800) })
      try {
        readStaff(ws.id, domainOf(ws)).forEach((s) => out.push({ ...base, key: ws.id + ':' + s.id, name: s.name, email: s.email || '@' + s.username, role: s.role, status: held(ws.id + ':' + s.id) ?? (s.status === 'Suspended' ? 'Suspended' : s.status === 'Invited' ? 'Invited' : 'Active'), source: 'staff', lastActive: s.lastLogin }))
      } catch { /* staff unavailable */ }
    } else {
      out.push({ ...base, key: ws.id + ':owner', name: ws.name, email: ws.email, role: 'Workspace owner', status: held(ws.id + ':owner') ?? 'Active', source: 'owner', lastActive: ago(30) })
    }
  }
  return out
}
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()

// ---------- business details ----------
export type Metrics = { units: number; unitLabel: string; occupancy: number; customers: number; customerLabel: string; invoices: number; outstanding: number; billed: number; mrr: number }
export function metrics(e: Entry, bills: Bill[] | undefined): Metrics {
  const { ws } = e
  const inv = bills ?? []
  const billed = inv.filter((b) => b.issued && !b.voided).reduce((s, b) => s + totals(b).total, 0)
  const outstanding = inv.filter((b) => b.issued && !b.voided).reduce((s, b) => s + Math.max(0, totals(b).due), 0)
  if (ws.service === 'hotel') {
    let rooms = 0, stays = 0, occupied = 0
    try { const d = readDesk(ws.id); rooms = d.rooms.length; stays = d.stays.length; occupied = d.stays.filter((s) => s.status === 'In house').length } catch { /* none */ }
    return { units: rooms, unitLabel: 'rooms', occupancy: rooms ? Math.round((occupied / rooms) * 100) : 0, customers: stays, customerLabel: 'stays', invoices: inv.length, outstanding, billed, mrr: 0 }
  }
  if (ws.id === companyWs.id) return { units: 612, unitLabel: 'units', occupancy: 94, customers: tenants.length * 40, customerLabel: 'tenants', invoices: inv.length, outstanding, billed, mrr: 0 }
  return { units: 0, unitLabel: 'units', occupancy: 0, customers: 0, customerLabel: 'tenants', invoices: inv.length, outstanding, billed, mrr: 0 }
}
export const currencyOf = (ws: Workspace) => countries[ws.country].currency

// ---------- activity ----------
const sampleActions: [Activity['kind'], string][] = [
  ['sign-in', 'Signed in'], ['billing', 'Issued an invoice'], ['billing', 'Recorded a payment'], ['booking', 'Created a booking'], ['staff', 'Updated a shift'],
  ['system', 'Nightly backup completed'], ['sign-in', 'Signed in from a new device'], ['billing', 'Sent payment reminders'], ['system', 'Exported a report'], ['staff', 'Changed a role permission'],
]
/** Real activity (platform controls, hotel staff audit) plus clearly-labelled sample history for each workspace. */
export function activity(list: Entry[], people: DirUser[]): Activity[] {
  const real = readActivity()
  const audits: Activity[] = []
  for (const { ws } of list) if (ws.service === 'hotel') {
    try { readAudit(ws.id).slice(0, 40).forEach((a) => audits.push({ at: a.at, workspace: ws.id, actor: a.by, action: `${a.action} · ${a.target}`, kind: a.action.toLowerCase().includes('sign') ? 'sign-in' : 'staff' })) } catch { /* none */ }
  }
  const sample: Activity[] = []
  for (const { ws } of list) {
    const team = people.filter((u) => u.workspace === ws.id)
    const n = 6 + (hash(ws.id) % 6)
    for (let i = 0; i < n; i++) {
      const r = rand(hash(ws.id), i)
      const [kind, action] = sampleActions[Math.floor(r * sampleActions.length)]!
      if (kind === 'booking' && ws.service !== 'hotel') continue
      const who = kind === 'system' ? 'System' : team[Math.floor(rand(hash(ws.id), i, 7) * Math.max(1, team.length))]?.name ?? ws.name
      sample.push({ at: ago(Math.round(20 + rand(hash(ws.id), i, 3) * 14 * 1440)), workspace: ws.id, actor: who, action, kind, sample: true })
    }
  }
  return [...real, ...audits, ...sample].sort((a, b) => b.at.localeCompare(a.at))
}
export function when(iso?: string) {
  if (!iso) return 'Never'
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000)
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 43200 ? `${Math.round(m / 1440)} d ago` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

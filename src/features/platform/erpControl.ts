import type { Account } from '../session/accounts'

/** Platform-level control over every ERP workspace: status, restrictions, plan and user holds. Demo: stored in this browser. */
export const statuses = ['Active', 'Restricted', 'On hold', 'Deleted'] as const
export type ErpStatus = typeof statuses[number]
export const plans = ['Trial', 'Starter', 'Growth', 'Enterprise'] as const
export type Plan = typeof plans[number]
export const planPrice: Record<Plan, number> = { Trial: 0, Starter: 49, Growth: 149, Enterprise: 499 }

export const modules = [
  { id: 'property', label: 'Properties, twin & floor plans', groups: ['property'], keys: [] as string[] },
  { id: 'leasing', label: 'Leasing, tenants & owners', groups: ['leasing'], keys: [] },
  { id: 'finance', label: 'Invoices, payments & accounting', groups: ['finance'], keys: ['invoices'] },
  { id: 'operations', label: 'Maintenance & procurement', groups: ['operations'], keys: ['maintenance'] },
  { id: 'people', label: 'HR, payroll & messages', groups: ['people'], keys: [] },
  { id: 'ai', label: 'AI copilot & automation', groups: [], keys: ['copilot', 'home', 'automation'] },
  { id: 'hotel-desk', label: 'Hotel front desk, bookings & rooms', groups: [], keys: ['front-desk', 'bookings', 'rooms'] },
  { id: 'hotel-staff', label: 'Hotel staff & shifts', groups: [], keys: ['hotel-staff'] },
  { id: 'hotel-reports', label: 'Hotel reports & simulation', groups: [], keys: ['hotel-reports', 'hotel-simulation'] },
  { id: 'marketplace', label: 'Marketplace CRM & listings', groups: [], keys: ['channel', 'hotel-channel'] },
] as const
export type ModuleId = typeof modules[number]['id']

export type Control = {
  status: ErpStatus; reason: string; at: string; by: string
  readOnly: boolean; blocked: ModuleId[]; plan: Plan; notes: string
  users: Record<string, { status: 'Suspended'; reason: string; at: string }>
}
export type Activity = { at: string; workspace: string; actor: string; action: string; kind: 'control' | 'user' | 'sign-in' | 'billing' | 'staff' | 'booking' | 'marketplace' | 'system'; sample?: boolean }

const KEY = 'qynesis:erp-control'
const LOG = 'qynesis:erp-activity'
const EVENT = 'qynesis:erp-control-change'

export const defaultControl = (): Control => ({ status: 'Active', reason: '', at: '', by: '', readOnly: false, blocked: [], plan: 'Growth', notes: '', users: {} })

export function readControls(): Record<string, Control> {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} }
}
export function controlOf(id: string): Control { return { ...defaultControl(), ...readControls()[id] } }
export function readActivity(): Activity[] {
  try { const v = JSON.parse(localStorage.getItem(LOG) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
export function logActivity(entry: Omit<Activity, 'at'>) {
  try { localStorage.setItem(LOG, JSON.stringify([{ ...entry, at: new Date().toISOString() }, ...readActivity()].slice(0, 500))) } catch { /* storage unavailable */ }
}

/** Only the app owner and platform super admin may change workspace controls. */
export const canControl = (a: Account) => a.area === 'platform' && (a.id === 'app-owner' || a.id === 'super-admin')

export function updateControl(id: string, actor: Account, action: string, change: (c: Control) => Control, kind: Activity['kind'] = 'control') {
  if (!canControl(actor)) throw Error('Only the app owner or platform super admin can change workspace controls.')
  const all = readControls()
  all[id] = { ...change({ ...defaultControl(), ...all[id] }), at: new Date().toISOString(), by: actor.name }
  localStorage.setItem(KEY, JSON.stringify(all))
  logActivity({ workspace: id, actor: actor.name, action, kind })
  window.dispatchEvent(new Event(EVENT))
}
export function removeControl(id: string) {
  const all = readControls(); delete all[id]; localStorage.setItem(KEY, JSON.stringify(all))
}
export const onControlChange = (fn: () => void) => { window.addEventListener(EVENT, fn); window.addEventListener('storage', fn); return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', fn) } }

// ---------- enforcement ----------
/** Which workspace an account belongs to (company demo roles share the Rahman Properties workspace). */
export function workspaceIdOf(a: Account): string | undefined {
  if (a.area !== 'workspace') return
  if (a.id.startsWith('manage:')) return a.id.split(':')[2]
  if (a.id.startsWith('hotel-admin:')) return a.id.slice('hotel-admin:'.length)
  return a.workspace?.id ?? 'company-admin'
}
/** Applies read-only mode to a signed-in account. Platform staff who are managing a workspace keep full rights. */
export function enforce(a: Account): Account {
  const id = workspaceIdOf(a)
  if (!id || a.managedBy) return a
  const c = controlOf(id)
  return c.readOnly ? { ...a, canEdit: false } : a
}
export function screenBlocked(a: Account, key: string, group: string) {
  const id = workspaceIdOf(a)
  if (!id) return false
  const c = controlOf(id)
  return modules.some((m) => c.blocked.includes(m.id) && ((m.groups as readonly string[]).includes(group) || (m.keys as readonly string[]).includes(key)))
}
/** A message when the whole workspace is unavailable to its own users. */
export function holdOf(a: Account): { status: ErpStatus; reason: string; by: string } | null {
  const id = workspaceIdOf(a)
  if (!id) return null
  const c = controlOf(id)
  return c.status === 'On hold' || c.status === 'Deleted' ? { status: c.status, reason: c.reason, by: c.by } : null
}

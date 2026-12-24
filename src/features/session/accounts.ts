import type { Workspace } from './workspaces'

export type Area = 'workspace' | 'platform' | 'portal' | 'public'
export type Account = {
  managedBy?: string
  workspace?: Workspace
  id: string
  name: string
  role: string
  area: Area
  home: string
  access: readonly string[]
  canEdit: boolean
  email: string
}

function account(id: string, name: string, role: string, area: Area, home: string, access: string[], canEdit = true): Account {
  return { id, name, role, area, home, access, canEdit, email: `${id}@demo.qynesis.test` }
}

export const accounts = [
  account('company-admin', 'Farhan Hossain', 'Company Admin', 'workspace', '/dashboard', ['*']),
  account('branch-admin', 'Imran Chowdhury', 'Branch Admin', 'workspace', '/properties', ['overview', 'property', 'leasing', 'operations', 'people']),
  account('property-manager', 'Nusrat Khan', 'Property Manager', 'workspace', '/properties', ['overview', 'property', 'leasing', 'operations', 'people']),
  account('accountant', 'Rehan Karim', 'Accountant', 'workspace', '/invoices', ['finance', 'owners', 'tenants', 'calendar', 'copilot']),
  account('leasing-manager', 'Maya Rahman', 'Leasing Manager', 'workspace', '/crm', ['overview', 'property', 'leasing']),
  account('sales-executive', 'Tanvir Ali', 'Sales Executive', 'workspace', '/crm', ['properties', 'leasing', 'calendar']),
  account('maintenance-manager', 'Sadia Islam', 'Maintenance Manager', 'workspace', '/maintenance', ['property', 'operations', 'calendar']),
  account('technician', 'Rafiq Hasan', 'Technician', 'workspace', '/maintenance', ['maintenance'], false),
  account('procurement-officer', 'Farzana Noor', 'Procurement Officer', 'workspace', '/procurement', ['procurement', 'maintenance']),
  account('hr-manager', 'Ayesha Sultana', 'HR Manager', 'workspace', '/hr', ['people']),
  account('app-owner', 'Alex Morgan', 'App Owner', 'platform', '/platform/owner', ['*']),
  account('super-admin', 'Arif Rahman', 'Super Admin', 'platform', '/platform', ['platform-overview', 'erp-solutions', 'organizations', 'plans', 'access']),
  account('support-lead', 'Jamal Hossain', 'Support Lead', 'platform', '/platform/organizations', ['platform-overview', 'erp-solutions', 'organizations', 'access']),
  account('platform-billing', 'Anika Zaman', 'Billing', 'platform', '/platform/plans', ['platform-overview', 'plans']),
  account('security-analyst', 'Nabil Reza', 'Security Analyst', 'platform', '/platform/access', ['platform-overview', 'access'], false),
  account('engineer', 'Dina Alam', 'Engineer (read-only)', 'platform', '/platform', ['platform-overview', 'organizations', 'access'], false),
  account('owner', 'Mahmud Rahman', 'Property Owner', 'portal', '/portal/owner', ['owner-portal'], false),
  account('tenant', 'Tariq Siddiqui', 'Tenant', 'portal', '/portal/tenant', ['tenant-portal']),
  account('visitor', 'Public Visitor', 'Public Visitor', 'public', '/marketplace', [], false),
] as const

export const demoPassword = 'QynesisDemo!'
export const defaultAccount = accounts[0]!
export const areaLabels: Record<Area, string> = { workspace: 'Company workspace', platform: 'Platform console', portal: 'Self-service portals', public: 'Marketplace' }

export function findAccount(id: string) {
  return accounts.find((entry) => entry.id === id)
}

export function allows(account: Account, area: Area, key: string, group: string) {
  if (key === 'hotel-admin') return account.workspace?.service === 'hotel' && account.access.includes(key)
  if (area === 'workspace') {
    const hotel = account.workspace?.service === 'hotel'
    if (group === 'hospitality' && !hotel) return false
    if (hotel && !account.access.includes(group) && !account.access.includes(key)) return false
  }
  return area === 'public' || (account.area === area && (key === 'chat' && area === 'workspace' || account.access.includes('*') || account.access.includes(key) || account.access.includes(group)))
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

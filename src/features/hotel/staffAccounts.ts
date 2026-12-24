/* Hotel staff accounts, roles, permissions and credentials.
   Only a hotel superadmin may change accounts or roles (enforced in every mutator below).
   Passwords are never stored: only a salted PBKDF2-SHA-256 hash. This is a browser demo store —
   production must keep credentials and sign-in checks on the server. */

export const modules = ['Dashboard', 'Front desk', 'Bookings', 'Rooms', 'Staff', 'Reports', 'Payments', 'Maintenance'] as const
export type Module = typeof modules[number]
export type Level = 'None' | 'View' | 'Edit'
export type Permissions = Record<Module, Level>
export const kinds = ['Employee', 'Staff worker', 'Contractor'] as const
export type Kind = typeof kinds[number]
export const roleColors = ['#2f7cf6', '#22a559', '#8b5cf6', '#f97316', '#e64980', '#14b8a6', '#e3a008', '#64748b']

const p = (levels: Partial<Permissions>): Permissions => Object.fromEntries(modules.map((m) => [m, levels[m] ?? 'None'])) as Permissions
export const rolePresets: Record<string, Permissions> = {
  'Front office manager': p({ Dashboard: 'Edit', 'Front desk': 'Edit', Bookings: 'Edit', Rooms: 'Edit', Staff: 'View', Reports: 'View', Payments: 'View', Maintenance: 'Edit' }),
  Receptionist: p({ Dashboard: 'View', 'Front desk': 'Edit', Bookings: 'Edit', Rooms: 'View', Payments: 'View' }),
  'Night auditor': p({ Dashboard: 'View', 'Front desk': 'View', Bookings: 'View', Reports: 'View', Payments: 'Edit' }),
  Housekeeping: p({ Rooms: 'Edit', Maintenance: 'View' }),
  Maintenance: p({ Rooms: 'View', Maintenance: 'Edit' }),
  Accountant: p({ Dashboard: 'View', Reports: 'Edit', Payments: 'Edit', Bookings: 'View' }),
  'Revenue manager': p({ Dashboard: 'View', Bookings: 'View', Reports: 'Edit', Rooms: 'View' }),
}
const presetText: Record<string, string> = {
  'Front office manager': 'Runs the front office and its team', Receptionist: 'Check-ins, bookings and guest requests', 'Night auditor': 'Overnight desk and day-end payments',
  Housekeeping: 'Room status and cleaning', Maintenance: 'Repairs and work orders', Accountant: 'Payments, invoices and reports', 'Revenue manager': 'Rates, forecasts and reports',
}

export type Role = { id: string; name: string; description: string; color: string; permissions: Permissions; system: boolean; createdAt: string }
export type StaffAccount = {
  id: string; name: string; username: string; phone: string; email: string; employeeId: string; kind: Kind; jobTitle: string; startDate: string; managerId?: string
  role: string; department: string; permissions: Permissions; custom?: boolean; status: 'Active' | 'Suspended' | 'Invited'
  password?: { salt: string; hash: string; iterations: number; setAt: string; expiresAt: string; mustChange: boolean }
  mfa: boolean; failedAttempts: number; lastLogin?: string; createdAt: string
}
export type AuditEntry = { at: string; by: string; action: string; target: string }
export type Actor = { name: string; superadmin: boolean }

const key = (hotelId: string) => 'qynesis:hotel-staff:' + hotelId
const rolesKey = (hotelId: string) => 'qynesis:hotel-roles:' + hotelId
const auditKey = (hotelId: string) => 'qynesis:hotel-staff-audit:' + hotelId
const now = () => new Date().toISOString()

// ---------- identifiers ----------
export const normUser = (s: string) => s.trim().toLowerCase()
export const normPhone = (s: string) => s.replace(/\D/g, '').slice(-10)
export const usernameIssue = (u: string) => !u ? 'Choose a username' : !/^[a-z0-9._-]{3,24}$/.test(u) ? '3–24 characters: letters, numbers, dot, dash or underscore' : ''
export const phoneIssue = (s: string) => !s ? 'Enter a mobile number' : normPhone(s).length < 8 ? 'Enter a full mobile number' : ''
export function suggestUsername(name: string, list: StaffAccount[]) {
  const parts = name.trim().toLowerCase().normalize('NFKD').replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean)
  const base = parts.length > 1 ? `${parts[0]}.${parts[parts.length - 1]}` : parts[0] ?? 'staff'
  let candidate = base, n = 2
  while (list.some((a) => a.username === candidate)) candidate = `${base}${n++}`
  return candidate.slice(0, 24)
}
/** Returns a message if the username, mobile or email is already used by someone else. */
export function identifierTaken(list: StaffAccount[], ids: { username?: string; phone?: string; email?: string }, exceptId?: string) {
  const others = list.filter((a) => a.id !== exceptId)
  if (ids.username && others.some((a) => a.username === normUser(ids.username!))) return `Username “${normUser(ids.username)}” is already taken`
  if (ids.phone && normPhone(ids.phone) && others.some((a) => normPhone(a.phone) === normPhone(ids.phone!))) return 'This mobile number is already registered'
  if (ids.email && others.some((a) => a.email && a.email.toLowerCase() === ids.email!.trim().toLowerCase())) return 'This email is already registered'
  return ''
}

// ---------- seed + migration ----------
function seedRoles(): Role[] {
  return Object.entries(rolePresets).map(([name, permissions], i) => ({ id: 'role-' + name.toLowerCase().replace(/\W+/g, '-'), name, description: presetText[name] ?? '', color: roleColors[i % roleColors.length]!, permissions: { ...permissions }, system: true, createdAt: '2026-11-01' }))
}
function seed(hotelId: string, domain: string): StaffAccount[] {
  const people: [string, string, string, Kind][] = [['Ari Khan', 'Receptionist', 'Reception', 'Employee'], ['Lina Roy', 'Housekeeping', 'Housekeeping', 'Staff worker'], ['Noah Ali', 'Maintenance', 'Maintenance', 'Staff worker'], ['Mia Lee', 'Receptionist', 'Reception', 'Employee'], ['Rafi Chowdhury', 'Front office manager', 'Management', 'Employee'], ['Tasnim Akter', 'Accountant', 'Finance', 'Employee']]
  return people.map(([name, role, department, kind], i) => normalize({
    id: `${hotelId}-u${i + 1}`, name, role, department, kind, email: `${name.toLowerCase().split(' ')[0]}@${domain}`, phone: `+880 171 100 ${String(310 + i * 37)}`,
    permissions: { ...rolePresets[role]! }, status: i === 5 ? 'Invited' : 'Active', mfa: i === 4, failedAttempts: i === 1 ? 4 : 0,
    lastLogin: i === 5 ? undefined : new Date(Date.now() - (i + 1) * 5_400_000).toISOString(), createdAt: '2026-11-0' + (i + 1),
  }, i, []))
}
function normalize(a: Partial<StaffAccount> & { id: string; name: string }, i: number, list: StaffAccount[]): StaffAccount {
  const phone = a.phone && !a.phone.includes('•') ? a.phone : `+880 171 100 ${String(310 + i * 37)}`
  return {
    username: a.username ?? suggestUsername(a.name, list), phone, email: a.email ?? '', employeeId: a.employeeId ?? `EMP-${String(1001 + i)}`, kind: a.kind ?? 'Employee',
    jobTitle: a.jobTitle ?? a.role ?? 'Staff', startDate: a.startDate ?? (a.createdAt ?? '2026-11-01').slice(0, 10), role: a.role ?? 'Receptionist', department: a.department ?? 'Reception',
    permissions: a.permissions ?? { ...rolePresets.Receptionist! }, status: a.status ?? 'Active', mfa: a.mfa ?? false, failedAttempts: a.failedAttempts ?? 0, createdAt: a.createdAt ?? now(),
    ...a,
  } as StaffAccount
}
export function readStaff(hotelId: string, domain = 'hotel.example'): StaffAccount[] {
  try {
    const saved = localStorage.getItem(key(hotelId))
    if (saved) { const raw = JSON.parse(saved) as StaffAccount[]; const out: StaffAccount[] = []; raw.forEach((a, i) => out.push(normalize(a, i, out))); return out }
  } catch { /* fall through */ }
  return seed(hotelId, domain)
}
export function readRoles(hotelId: string): Role[] {
  try { const saved = localStorage.getItem(rolesKey(hotelId)); if (saved) return JSON.parse(saved) } catch { /* fall through */ }
  return seedRoles()
}
export function readAudit(hotelId: string): AuditEntry[] {
  try { return JSON.parse(localStorage.getItem(auditKey(hotelId)) ?? '[]') } catch { return [] }
}
function log(hotelId: string, by: string, action: string, target: string) {
  const audit = [{ at: now(), by, action, target }, ...readAudit(hotelId)].slice(0, 300)
  localStorage.setItem(auditKey(hotelId), JSON.stringify(audit))
}

/** Account mutations: refuses non-superadmins and records an audit entry. */
export function mutate(hotelId: string, actor: Actor, action: string, target: string, change: (list: StaffAccount[]) => StaffAccount[]) {
  if (!actor.superadmin) throw Error('Only the hotel superadmin can change staff accounts.')
  const next = change(readStaff(hotelId))
  localStorage.setItem(key(hotelId), JSON.stringify(next))
  log(hotelId, actor.name, action, target)
  return next
}
/** Role mutations: superadmin only; optionally pushes new permissions to every member who has not been customised. */
export function mutateRoles(hotelId: string, actor: Actor, action: string, target: string, change: (roles: Role[]) => Role[], sync?: { from: string; to: Role }) {
  if (!actor.superadmin) throw Error('Only the hotel superadmin can manage roles.')
  const next = change(readRoles(hotelId))
  localStorage.setItem(rolesKey(hotelId), JSON.stringify(next))
  if (sync) {
    const staff = readStaff(hotelId).map((a) => a.role === sync.from ? { ...a, role: sync.to.name, permissions: a.custom ? a.permissions : { ...sync.to.permissions } } : a)
    localStorage.setItem(key(hotelId), JSON.stringify(staff))
  }
  log(hotelId, actor.name, action, target)
  return next
}

// ---------- password policy & hashing ----------
export function passwordIssues(pw: string, name = '', username = '') {
  const issues: string[] = []
  if (pw.length < 12) issues.push('at least 12 characters')
  if (!/[a-z]/.test(pw)) issues.push('a lowercase letter')
  if (!/[A-Z]/.test(pw)) issues.push('an uppercase letter')
  if (!/\d/.test(pw)) issues.push('a number')
  if (!/[^A-Za-z0-9]/.test(pw)) issues.push('a symbol')
  const first = name.split(' ')[0]?.toLowerCase()
  if ((first && first.length > 2 && pw.toLowerCase().includes(first)) || (username.length > 2 && pw.toLowerCase().includes(username.toLowerCase()))) issues.push('not the person’s name')
  if (/(password|qwerty|123456|hotel)/i.test(pw)) issues.push('no common words')
  return issues
}
export function strength(pw: string) {
  let s = 0
  if (pw.length >= 12) s += 1; if (pw.length >= 16) s += 1
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s += 1; if (/\d/.test(pw)) s += 1; if (/[^A-Za-z0-9]/.test(pw)) s += 1
  return Math.min(4, s)
}
export function generatePassword(length = 16) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%^&*-_=+?']
  const all = sets.join('')
  const rand = (n: number) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]! % n }
  const chars = sets.map((s) => s[rand(s.length)]!)
  while (chars.length < length) chars.push(all[rand(all.length)]!)
  for (let i = chars.length - 1; i > 0; i -= 1) { const j = rand(i + 1); [chars[i], chars[j]] = [chars[j]!, chars[i]!] }
  return chars.join('')
}
const hex = (buf: ArrayBuffer | Uint8Array) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const unhex = (s: string) => new Uint8Array(s.match(/../g)!.map((h) => parseInt(h, 16)))
async function derive(pw: string, salt: Uint8Array, iterations: number) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, material, 256))
}
export async function hashPassword(pw: string, mustChange: boolean, days = 90) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iterations = 120_000
  return { salt: hex(salt), hash: await derive(pw, salt, iterations), iterations, setAt: now(), expiresAt: new Date(Date.now() + days * 86400000).toISOString(), mustChange }
}
export async function verifyPassword(account: StaffAccount, pw: string) {
  if (!account.password) return false
  const candidate = await derive(pw, unhex(account.password.salt), account.password.iterations)
  let diff = candidate.length ^ account.password.hash.length
  for (let i = 0; i < candidate.length; i += 1) diff |= candidate.charCodeAt(i) ^ (account.password.hash.charCodeAt(i) || 0)
  return diff === 0
}

// ---------- staff sign-in ----------
export const LOCK_AT = 5
export type SignInResult =
  | { ok: true; account: StaffAccount; mustChange: boolean; expired: boolean }
  | { ok: false; reason: 'unknown' | 'wrong' | 'locked' | 'suspended' | 'invited' | 'no-password'; attemptsLeft?: number }
export function findByIdentifier(list: StaffAccount[], identifier: string) {
  const id = identifier.trim()
  if (!id) return undefined
  return list.find((a) => a.username === normUser(id)) ?? list.find((a) => a.email && a.email.toLowerCase() === id.toLowerCase()) ?? (normPhone(id).length >= 8 ? list.find((a) => normPhone(a.phone) === normPhone(id)) : undefined)
}
/** Staff sign in with username, mobile number or email + password. Failed attempts are counted and lock the account. */
export async function signIn(hotelId: string, identifier: string, password: string): Promise<SignInResult> {
  const list = readStaff(hotelId)
  const account = findByIdentifier(list, identifier)
  if (!account) return { ok: false, reason: 'unknown' }
  if (account.status === 'Suspended') { log(hotelId, account.name, 'Sign-in blocked · suspended', account.username); return { ok: false, reason: 'suspended' } }
  if (account.failedAttempts >= LOCK_AT) { log(hotelId, account.name, 'Sign-in blocked · locked', account.username); return { ok: false, reason: 'locked' } }
  if (!account.password) return { ok: false, reason: account.status === 'Invited' ? 'invited' : 'no-password' }
  const good = await verifyPassword(account, password)
  const store = (change: (a: StaffAccount) => StaffAccount) => localStorage.setItem(key(hotelId), JSON.stringify(list.map((a) => a.id === account.id ? change(a) : a)))
  if (!good) {
    const attempts = account.failedAttempts + 1
    store((a) => ({ ...a, failedAttempts: attempts }))
    log(hotelId, account.name, attempts >= LOCK_AT ? 'Account locked after failed sign-ins' : `Failed sign-in (${attempts}/${LOCK_AT})`, account.username)
    return attempts >= LOCK_AT ? { ok: false, reason: 'locked' } : { ok: false, reason: 'wrong', attemptsLeft: LOCK_AT - attempts }
  }
  const signedIn = { ...account, failedAttempts: 0, lastLogin: now() }
  store(() => signedIn)
  log(hotelId, account.name, 'Signed in', account.username)
  return { ok: true, account: signedIn, mustChange: account.password.mustChange, expired: Date.parse(account.password.expiresAt) < Date.now() }
}
/** The staff member replaces a temporary or expired password after signing in. */
export async function changeOwnPassword(hotelId: string, accountId: string, next: string) {
  const list = readStaff(hotelId)
  const account = list.find((a) => a.id === accountId)
  if (!account) throw Error('Account not found')
  if (passwordIssues(next, account.name, account.username).length) throw Error('The new password does not meet the policy')
  if (await verifyPassword(account, next)) throw Error('Choose a password different from the current one')
  const password = await hashPassword(next, false)
  localStorage.setItem(key(hotelId), JSON.stringify(list.map((a) => a.id === accountId ? { ...a, password } : a)))
  log(hotelId, account.name, 'Changed own password', account.username)
}

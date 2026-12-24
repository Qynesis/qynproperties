import { plazaFloors, shopNames } from './data'
import { twinColors, type IsoFloor } from './IsoTwin'

export type PlazaUnit = {
  id: string; floor: number; code: string; shop: string; status: 'occupied' | 'vacant' | 'reserved' | 'maintenance'; unpaid: boolean
  tenant: string; trade: string; rent: number; balance: number; lastPayment: string; leaseEnds: string; expiryMonths: number; footfall: number
}
export const ROWS = ['A', 'B', 'C', 'D']
export const COLS = 6
const VOIDS = new Set(['B3', 'B4', 'C3', 'C4'])
const PREFIX = ['G', '1', '2', '3']
const TOWER_PREFIX = ['5', '6', '7', '8']
export const months = ['Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026', 'Dec 2026']
const ends = ['Jan 2027', 'Feb 2027', 'Mar 2027', 'Jun 2027', 'Sep 2027', 'Dec 2027', 'Mar 2028']

function rand(...parts: number[]) {
  let h = 2166136261
  for (const p of parts) { h ^= p + 0x9e3779b9; h = Math.imul(h, 16777619) >>> 0 }
  return (h % 10000) / 10000
}

export const towerFloors = ['Floor 5', 'Floor 6', 'Floor 7', 'Floor 8']
const residents = ['R. Chowdhury', 'Nusrat Jahan', 'M. Hossain', 'T. Akhter', 'F. Kabir', 'S. Ahmed', 'N. Islam', 'P. Das', 'Rubina Chowdhury', 'A. Karim', 'L. Begum', 'J. Sarkar', 'K. Roy', 'H. Mia', 'D. Paul', 'S. Haque', 'B. Uddin', 'R. Akter', 'Z. Hasan', 'M. Sultana']
export function floorNames(seed = 0) { return seed ? towerFloors : plazaFloors }

export function plazaUnits(monthIndex = 5, seed = 0): PlazaUnit[] {
  const units: PlazaUnit[] = []
  floorNames(seed).forEach((_, fi) => ROWS.forEach((row, ri) => {
    for (let c = 1; c <= COLS; c += 1) {
      const code = row + c
      if (VOIDS.has(code)) continue
      const idx = units.length
      const drift = 5 - monthIndex
      const v = rand(fi + seed * 50, ri, c, drift > 2 ? drift : 0)
      const pay = rand(fi + seed * 50, ri, c, 99, drift)
      let status: PlazaUnit['status'] = v < 0.13 ? 'vacant' : v < 0.19 ? 'reserved' : v < 0.215 ? 'maintenance' : 'occupied'
      let unpaid = status === 'occupied' && pay < 0.17
      const [tenant, trade] = seed ? [residents[(idx * 7 + fi) % residents.length]!, '3-bed apartment'] : shopNames[(idx * 7 + fi) % shopNames.length]!
      let name = tenant
      let rent = seed ? 72000 + Math.floor(rand(fi, ri, c, 3) * 20) * 1000 : 18000 + Math.floor(rand(fi, ri, c, 3) * 24) * 1000
      if (!seed && fi === 1 && code === 'B2') { status = 'occupied'; unpaid = false; name = 'Karim Telecom'; rent = 22000 }
      const expiryMonths = 1 + Math.floor(rand(fi, ri, c, 5) * 18)
      const corner = (c === 1 || c === COLS) && (ri === 0 || ri === ROWS.length - 1)
      units.push({
        id: `${(seed ? TOWER_PREFIX : PREFIX)[fi]}-${code}`, floor: fi, code, shop: `${(seed ? TOWER_PREFIX : PREFIX)[fi]}-${code}`, status, unpaid,
        tenant: status === 'vacant' ? '—' : status === 'reserved' ? `Reserved for ${name}` : name,
        trade: status === 'vacant' ? 'Available to let' : (!seed && fi === 1 && code === 'B2') ? 'Mobile phones' : trade!,
        rent, balance: unpaid ? rent : 0, lastPayment: unpaid ? '5 Nov 2026' : `${1 + Math.floor(pay * 9)} Dec 2026`,
        leaseEnds: (!seed && fi === 1 && code === 'B2') ? 'Jan 2027' : ends[expiryMonths % ends.length]!, expiryMonths,
        footfall: Math.round((300 + rand(fi, ri, c, 8) * 600) * (corner ? 1.6 : 1)),
      })
    }
  }))
  return units
}

export type Layer = 'Occupancy' | 'Rent status' | 'Lease expiry' | 'AI footfall' | 'Condition'
export const conditionColor: Record<Condition, string> = { Excellent: '#1f9d48', Good: '#bfe5c9', Fair: '#f5c86a', 'Needs repair': '#d93a3a' }
export function unitColor(u: PlazaUnit, layer: Layer, onlyUnpaid: boolean, condition?: Condition) {
  if (onlyUnpaid && !u.unpaid) return twinColors.dim
  if (layer === 'Condition') return conditionColor[condition ?? 'Good']
  if (layer === 'Occupancy') return u.status === 'vacant' ? twinColors.vacant : u.status === 'reserved' ? twinColors.reserved : u.status === 'maintenance' ? twinColors.maintenance : u.unpaid ? twinColors.unpaid : twinColors.occupied
  if (u.status === 'vacant') return twinColors.dim
  if (layer === 'Rent status') return u.unpaid ? twinColors.unpaid : u.status === 'reserved' ? twinColors.soon : '#bfe5c9'
  if (layer === 'Lease expiry') return u.expiryMonths <= 2 ? twinColors.unpaid : u.expiryMonths <= 6 ? twinColors.amber : twinColors.occupied
  const t = Math.min(1, (u.footfall - 300) / 700)
  return `rgb(${Math.round(232 - t * 200)}, ${Math.round(240 - t * 128)}, ${Math.round(253 - t * 26)})`
}

export function plazaFloorsIso(units: PlazaUnit[], opts: { layer?: Layer; onlyUnpaid?: boolean; floor?: number | null; labels?: boolean; conditions?: Record<string, Condition>; highlight?: (u: PlazaUnit) => boolean } = {}): IsoFloor[] {
  const floors = opts.floor === null || opts.floor === undefined ? [0, 1, 2, 3] : [opts.floor]
  return floors.map((fi) => ({
    name: String(fi),
    cells: ROWS.map((row) => Array.from({ length: COLS }, (_, i) => {
      const code = row + (i + 1)
      if (VOIDS.has(code)) return { id: `${fi}-${code}-void`, color: 'none', void: true }
      const u = units.find((x) => x.floor === fi && x.code === code)!
      return { id: u.id, label: opts.labels === false ? undefined : code, color: opts.highlight && !opts.highlight(u) ? twinColors.dim : unitColor(u, opts.layer ?? 'Occupancy', !!opts.onlyUnpaid, opts.conditions?.[u.id]), outline: u.status === 'maintenance', title: `${u.shop} · ${u.tenant}` }
    })),
  }))
}

/** Simple coloured model for other buildings (dashboard preview). */
export function simpleModel(seed: number, floors: number, rows: number, cols: number): IsoFloor[] {
  return Array.from({ length: floors }, (_, f) => ({
    name: `Floor ${f + 1}`,
    cells: Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => {
      const v = rand(seed, f, r, c)
      return { id: `${seed}-${f}-${r}-${c}`, color: v < 0.1 ? twinColors.vacant : v < 0.16 ? twinColors.unpaid : twinColors.occupied, title: `Floor ${f + 1} · unit ${String.fromCharCode(65 + r)}${c + 1}` }
    })),
  }))
}

// =====================================================================
// Unit details — rooms, size, condition, assets and meters for every unit
// =====================================================================
export const conditions = ['Excellent', 'Good', 'Fair', 'Needs repair'] as const
export type Condition = typeof conditions[number]
export const roomTypes = ['Sales floor', 'Storage', 'Counter', 'Washroom', 'Office', 'Living room', 'Bedroom', 'Kitchen', 'Bathroom', 'Balcony', 'Utility'] as const
export type RoomType = typeof roomTypes[number]
export type Room = { id: string; name: string; type: RoomType; area: number; condition: Condition }
export type Asset = { name: string; age: number; status: 'OK' | 'Service due' | 'Faulty' }
export type UnitDetails = {
  kind: 'Shop' | 'Flat'; area: number; ceiling: number; rooms: Room[]; condition: Condition; lastInspection: string; nextInspection: string
  features: string[]; issues: string[]; assets: Asset[]; meters: { electric: number; water: number }; deposit: number; leaseStart: string
  occupants: number; notes: string
}
export type UnitOverride = Partial<UnitDetails> & { status?: PlazaUnit['status']; tenant?: string; rent?: number }

export const shopFeatures = ['Shutter', 'Glass frontage', 'Corner unit', 'AC', 'Gas line', '3-phase power', 'Signage', 'CCTV', 'Fire sprinkler', 'Water line']
export const flatFeatures = ['Lift access', 'Parking', 'Gas line', 'Generator backup', 'AC', 'Balcony', 'Furnished', 'CCTV', 'Intercom', 'Water line']
const issuePool = ['Ceiling damp patch', 'Shutter motor noisy', 'Cracked floor tile', 'AC not cooling', 'Leaking tap', 'Loose wiring at DB', 'Door lock sticking', 'Paint peeling', 'Drain blocked', 'Window seal broken']
const inspDates = ['12 Aug 2026', '3 Sep 2026', '21 Sep 2026', '8 Oct 2026', '30 Oct 2026', '14 Nov 2026', '2 Dec 2026']
const nextDates = ['Jan 2027', 'Feb 2027', 'Mar 2027', 'Apr 2027', 'May 2027']
const starts = ['Jan 2024', 'Jul 2024', 'Mar 2025', 'Jun 2025', 'Jan 2026', 'Apr 2026']

export function roomsTemplate(kind: 'Shop' | 'Flat' | 'Office', area: number, seedId = 'x'): Room[] {
  const plan: [string, RoomType, number][] = kind === 'Shop'
    ? [['Sales floor', 'Sales floor', 0.62], ['Storage', 'Storage', 0.2], ['Counter', 'Counter', 0.1], ['Washroom', 'Washroom', 0.08]]
    : kind === 'Office' ? [['Open office', 'Office', 0.6], ['Meeting room', 'Office', 0.2], ['Pantry', 'Kitchen', 0.1], ['Washroom', 'Washroom', 0.1]]
      : [['Living room', 'Living room', 0.26], ['Bedroom 1', 'Bedroom', 0.17], ['Bedroom 2', 'Bedroom', 0.14], ['Bedroom 3', 'Bedroom', 0.12], ['Kitchen', 'Kitchen', 0.1], ['Bathroom 1', 'Bathroom', 0.07], ['Bathroom 2', 'Bathroom', 0.06], ['Balcony', 'Balcony', 0.08]]
  return plan.map(([name, type, share], i) => ({ id: `${seedId}-r${i}`, name, type, area: Math.round(area * share), condition: 'Good' as Condition }))
}

export function unitDetails(u: PlazaUnit, seed = 0): UnitDetails {
  const k = u.floor * 100 + u.code.charCodeAt(0) * 7 + Number(u.code.slice(1))
  const r = (n: number) => rand(k, seed, n)
  const kind = seed ? 'Flat' : 'Shop'
  const area = seed ? 1350 + Math.round(r(1) * 10) * 50 : 110 + Math.round(r(1) * 14) * 10
  const score = r(2)
  const condition: Condition = u.status === 'maintenance' ? 'Needs repair' : score < 0.18 ? 'Fair' : score < 0.24 ? 'Needs repair' : score < 0.62 ? 'Good' : 'Excellent'
  const rooms = roomsTemplate(kind, area, u.id).map((room, i) => ({ ...room, condition: (condition === 'Needs repair' && i === 1 ? 'Needs repair' : condition === 'Fair' && i % 2 ? 'Fair' : r(10 + i) > 0.85 ? 'Fair' : condition === 'Excellent' ? 'Excellent' : 'Good') as Condition }))
  const pool = seed ? flatFeatures : shopFeatures
  const features = pool.filter((_, i) => r(20 + i) > 0.45)
  const issueCount = condition === 'Needs repair' ? 2 : condition === 'Fair' ? 1 : 0
  const issues = Array.from({ length: issueCount }, (_, i) => issuePool[Math.floor(r(40 + i) * issuePool.length)]!).filter((x, i, a) => a.indexOf(x) === i)
  const assets: Asset[] = (seed ? ['Split AC', 'Water heater', 'Exhaust fan', 'Smoke detector'] : ['Split AC', 'Shutter motor', 'DB panel', 'Smoke detector']).map((name, i) => {
    const age = 1 + Math.floor(r(60 + i) * 9)
    return { name, age, status: r(70 + i) > 0.96 || (condition === 'Needs repair' && i === 0) ? 'Faulty' : age > 6 ? 'Service due' : 'OK' }
  })
  return {
    kind, area, ceiling: seed ? 10 : 12, rooms, condition,
    lastInspection: inspDates[Math.floor(r(3) * inspDates.length)]!, nextInspection: nextDates[Math.floor(r(4) * nextDates.length)]!,
    features, issues, assets, meters: { electric: 10000 + Math.round(r(5) * 40000), water: 200 + Math.round(r(6) * 900) },
    deposit: u.rent * (seed ? 2 : 3), leaseStart: u.status === 'vacant' ? '—' : starts[Math.floor(r(7) * starts.length)]!,
    occupants: u.status === 'vacant' ? 0 : seed ? 2 + Math.floor(r(8) * 4) : 1 + Math.floor(r(8) * 3), notes: '',
  }
}

const overrideKey = 'qynesis:twin-units:v1'
export function readOverrides(): Record<string, UnitOverride> {
  try { return JSON.parse(localStorage.getItem(overrideKey) ?? '{}') ?? {} } catch { return {} }
}
export function writeOverrides(next: Record<string, UnitOverride>) {
  try { localStorage.setItem(overrideKey, JSON.stringify(next)) } catch { /* storage unavailable */ }
}
/** Applies saved edits (status, tenant, rent) on top of the simulated units. */
export function applyOverrides(units: PlazaUnit[], o: Record<string, UnitOverride>): PlazaUnit[] {
  return units.map((u) => {
    const x = o[u.id]
    if (!x || (x.status === undefined && x.tenant === undefined && x.rent === undefined)) return u
    const status = x.status ?? u.status
    const rent = x.rent ?? u.rent
    const unpaid = status === 'occupied' && u.unpaid
    return { ...u, status, rent, unpaid, balance: unpaid ? rent : 0, tenant: status === 'vacant' ? '—' : x.tenant ?? (u.tenant === '—' ? 'New tenant' : u.tenant), trade: status === 'vacant' ? 'Available to let' : u.trade === 'Available to let' ? 'Let' : u.trade }
  })
}
export function detailsFor(u: PlazaUnit, seed: number, o: Record<string, UnitOverride>): UnitDetails {
  const base = unitDetails(u, seed)
  const x = o[u.id]
  if (!x) return base
  const { status: _s, tenant: _t, rent: _r, ...rest } = x
  return { ...base, ...rest }
}

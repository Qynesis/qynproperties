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

export type Layer = 'Occupancy' | 'Rent status' | 'Lease expiry' | 'AI footfall'
export function unitColor(u: PlazaUnit, layer: Layer, onlyUnpaid: boolean) {
  if (onlyUnpaid && !u.unpaid) return twinColors.dim
  if (layer === 'Occupancy') return u.status === 'vacant' ? twinColors.vacant : u.status === 'reserved' ? twinColors.reserved : u.status === 'maintenance' ? twinColors.maintenance : u.unpaid ? twinColors.unpaid : twinColors.occupied
  if (u.status === 'vacant') return twinColors.dim
  if (layer === 'Rent status') return u.unpaid ? twinColors.unpaid : u.status === 'reserved' ? twinColors.soon : '#bfe5c9'
  if (layer === 'Lease expiry') return u.expiryMonths <= 2 ? twinColors.unpaid : u.expiryMonths <= 6 ? twinColors.amber : twinColors.occupied
  const t = Math.min(1, (u.footfall - 300) / 700)
  return `rgb(${Math.round(232 - t * 200)}, ${Math.round(240 - t * 128)}, ${Math.round(253 - t * 26)})`
}

export function plazaFloorsIso(units: PlazaUnit[], opts: { layer?: Layer; onlyUnpaid?: boolean; floor?: number | null; labels?: boolean } = {}): IsoFloor[] {
  const floors = opts.floor === null || opts.floor === undefined ? [0, 1, 2, 3] : [opts.floor]
  return floors.map((fi) => ({
    name: String(fi),
    cells: ROWS.map((row) => Array.from({ length: COLS }, (_, i) => {
      const code = row + (i + 1)
      if (VOIDS.has(code)) return { id: `${fi}-${code}-void`, color: 'none', void: true }
      const u = units.find((x) => x.floor === fi && x.code === code)!
      return { id: u.id, label: opts.labels === false ? undefined : code, color: unitColor(u, opts.layer ?? 'Occupancy', !!opts.onlyUnpaid), outline: u.status === 'maintenance', title: `${u.shop} · ${u.tenant}` }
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

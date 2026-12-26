/**
 * Marketplace channel: listings that hotel and property ERP workspaces publish to the public
 * Qynesis marketplace, and the orders (bookings, rental applications, lease requests, offers and
 * viewings) that customers place on them. Every order keeps a reference back to its source —
 * channel → workspace → building/hotel → room type or unit → assigned room.
 *
 * Demo storage: one localStorage document, shared by the marketplace, the workspace CRM and the
 * platform console.
 */
import type { Listing } from './catalog'
import { countries, hotelDemos, workspaces, type Country, type Workspace } from '../session/workspaces'
import { readDesk } from '../hotel/overview'
import { available, localDate, nights, reserve, type Room, type Stay } from '../hotel/stays'
import { controlOf, logActivity } from '../platform/erpControl'
import { plazaUnits, unitDetails } from '../design/twinModel'

export type Intent = 'Stay' | 'Rent' | 'Lease' | 'Sale'
export type ListingStatus = 'Draft' | 'Live' | 'Paused' | 'Archived'
export type Source = {
  kind: 'room-type' | 'room' | 'unit'
  /** Room type name, room number or unit id in the ERP. */
  ref: string
  building: string
  floor?: string
  /** Room numbers this listing sells (hotels). */
  rooms?: string[]
}
export type ChannelListing = {
  id: string; ws: string; title: string; type: string; intent: Intent
  price: number; size: number; bedrooms: number; capacity: number; minTerm: number
  location: string; summary: string; amenities: string[]; photos: string[]; source: Source
  status: ListingStatus; created: string; updated: string; views: number; instant: boolean
  takenDown?: { reason: string; by: string; at: string }
}
export const orderStatuses = ['New', 'Contacted', 'Confirmed', 'Converted', 'Declined', 'Cancelled'] as const
export type OrderStatus = typeof orderStatuses[number]
export type OrderKind = 'Booking' | 'Rental application' | 'Lease request' | 'Purchase offer' | 'Viewing'
export type Converted = { kind: 'stay' | 'lead' | 'viewing' | 'invoice'; ref: string; label: string }
export type Order = {
  id: string; ref: string; ws: string; listing: string; kind: OrderKind; status: OrderStatus
  customer: { name: string; phone: string; email: string; note: string }
  start: string; end?: string; guests?: number; term?: number; amount: number; currency: string
  /** Where the order came from. Copied at order time so it survives listing edits. */
  source: { channel: string; listingTitle: string; org: string; building: string; item: string; device: string; campaign: string }
  assigned?: string
  converted: Converted[]
  history: { at: string; who: string; status: OrderStatus | 'Note'; note: string }[]
  created: string; sample?: boolean
}
export type Connection = {
  connected: boolean; autoConfirm: boolean; responseHours: number; notify: string
  suspended?: { reason: string; by: string; at: string }
}
type Store = { listings: ChannelListing[]; orders: Order[]; connections: Record<string, Connection>; seeded: string[]; seq: number }

const KEY = 'qynesis:marketplace-channel'
const EVENT = 'qynesis:channel-change'
export const channelName = 'Qynesis marketplace'

// ---------- workspaces ----------
const company: Workspace = { id: 'company-admin', organization: 'Rahman Properties', service: 'property', country: 'BD', zone: 'Asia/Dhaka', name: 'Farhan Hossain', email: 'company-admin@demo.qynesis.test' }
export function channelWorkspaces(): Workspace[] { return [company, ...hotelDemos, ...workspaces()] }
export const workspaceOf = (id: string) => channelWorkspaces().find((w) => w.id === id)
export const currencyOf = (ws: string) => countries[workspaceOf(ws)?.country ?? 'BD'].currency
/** The marketplace names its markets differently from the ERP. */
const marketName: Record<Country, string> = { BD: 'Bangladesh', UAE: 'UAE', SA: 'Saudi Arabia', US: 'United States' }
const cityOf: Record<Country, string> = { BD: 'Gulshan, Dhaka', UAE: 'Deira, Dubai', SA: 'Al Olaya, Riyadh', US: 'Midtown, New York' }

// ---------- store ----------
function empty(): Store { return { listings: [], orders: [], connections: {}, seeded: [], seq: 0 } }
function load(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && Array.isArray(v.listings) && Array.isArray(v.orders) ? { ...empty(), ...v } : empty()
  } catch { return empty() }
}
function save(s: Store) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { throw Error('Browser storage is full. Remove some listing photos and try again.') }
  window.dispatchEvent(new Event(EVENT))
}
function read(): Store {
  const s = load()
  const missing = [company, ...hotelDemos].filter((w) => !s.seeded.includes(w.id))
  if (!missing.length) return s
  for (const w of missing) seed(s, w)
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* demo still works in memory */ }
  return s
}
/**
 * Read-only snapshot for getters. Parsing the whole store on every call made lists slow (every
 * listing card asked several times), so the parsed copy is reused until the stored text changes.
 * Writers always use read(), which parses a fresh copy, so the snapshot is never mutated.
 */
let snapshot: { raw: string | null; store: Store } | null = null
function view(): Store {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { /* storage blocked */ }
  if (snapshot && raw !== null && snapshot.raw === raw) return snapshot.store
  const store = read()
  try { raw = localStorage.getItem(KEY) } catch { /* storage blocked */ }
  snapshot = { raw, store }
  return store
}
export function onChannelChange(fn: () => void) {
  window.addEventListener(EVENT, fn); window.addEventListener('storage', fn)
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', fn) }
}
const now = () => new Date().toISOString()
const uid = () => Math.random().toString(36).slice(2, 10)
function nextRef(s: Store) { s.seq += 1; return `MK-${new Date().getFullYear()}-${String(s.seq).padStart(4, '0')}` }

// ---------- reads ----------
export function listingsOf(ws?: string) { return view().listings.filter((l) => !ws || l.ws === ws) }
export function ordersOf(ws?: string) { return view().orders.filter((o) => !ws || o.ws === ws).sort((a, b) => b.created.localeCompare(a.created)) }
export function listingById(id: string) { return view().listings.find((l) => l.id === id) }
export function connectionOf(ws: string): Connection {
  return { connected: true, autoConfirm: false, responseHours: 4, notify: workspaceOf(ws)?.email ?? '', ...view().connections[ws] }
}
/** Why a workspace's listings are not reaching the public marketplace, if they aren't. */
export function blockedReason(ws: string): string | null {
  const c = connectionOf(ws)
  if (c.suspended) return `Suspended by the platform: ${c.suspended.reason}`
  if (!c.connected) return 'This workspace disconnected from the marketplace.'
  const ctl = controlOf(ws)
  if (ctl.status === 'On hold' || ctl.status === 'Deleted') return `Workspace ${ctl.status.toLowerCase()} by the platform${ctl.reason ? ': ' + ctl.reason : ''}`
  if ((ctl.blocked as readonly string[]).includes('marketplace')) return 'The marketplace module is turned off for this workspace.'
  return null
}
export const isPublic = (l: ChannelListing) => l.status === 'Live' && !l.takenDown && !blockedReason(l.ws)

// ---------- public marketplace ----------
export type ChannelMeta = { ws: string; org: string; listing: string; service: Workspace['service']; instant: boolean }
export type MarketItem = Listing & { channel?: ChannelMeta }
const suffix: Record<Intent, string> = { Stay: ' / night', Rent: ' / month', Lease: ' / year', Sale: '' }
export const priceLabel = (l: Pick<ChannelListing, 'ws' | 'price' | 'intent'>) => currencyOf(l.ws) + ' ' + l.price.toLocaleString('en-US') + suffix[l.intent]
export function groupOf(type: string, intent: Intent) {
  const home = type === 'Flat' || type === 'House'
  return type === 'Hotel' ? 'Hotels & resorts' : intent === 'Lease' ? 'Long-term leases' : home ? (intent === 'Sale' ? 'Flats & houses for sale' : 'Homes for rent')
    : (type === 'Shop' ? 'Shops' : type === 'Office' ? 'Offices' : 'Land') + ' for ' + intent.toLowerCase()
}
export function asMarketItem(l: ChannelListing): MarketItem {
  const w = workspaceOf(l.ws)!
  return {
    id: 'ch-' + l.id, country: marketName[w.country], unit: l.title, type: l.type, intent: l.intent, amount: l.price,
    size: l.size.toLocaleString('en-US') + ' sq ft', photo: l.photos[0] ?? '/region-4.webp', photos: l.photos.length ? l.photos : ['/region-4.webp'],
    building: { name: l.source.building, location: l.location, floors: 0 }, summary: l.summary, bedrooms: l.bedrooms, videos: [],
    provider: 'erp', group: groupOf(l.type, l.intent), price: priceLabel(l), amenities: l.amenities,
    channel: { ws: l.ws, org: w.organization, listing: l.id, service: w.service, instant: l.instant },
  }
}
export function publicListings(): MarketItem[] {
  try { return view().listings.filter(isPublic).map(asMarketItem) } catch { return [] }
}
/** For the marketplace date search: does a hotel listing still have a free room? */
export function openFor(item: MarketItem, start: string, end: string) {
  const l = item.channel && listingById(item.channel.listing)
  return !l || l.intent !== 'Stay' || freeRooms(l, start, end).length > 0
}
export function countView(listingId: string) {
  const s = load(); const l = s.listings.find((x) => x.id === listingId)
  if (!l) return
  l.views += 1
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
}

// ---------- hotel rooms ----------
export function roomsFor(l: ChannelListing): Room[] {
  const desk = readDesk(l.ws)
  if (l.source.kind === 'room') return desk.rooms.filter((r) => r.number === l.source.ref)
  if (l.source.rooms?.length) return desk.rooms.filter((r) => l.source.rooms!.includes(r.number))
  return desk.rooms.filter((r) => r.type === l.source.ref)
}
export function freeRooms(l: ChannelListing, start: string, end: string, guests = 1) {
  if (!start || !end || end <= start) return []
  const desk = readDesk(l.ws)
  return roomsFor(l).filter((r) => available(desk, r, start, end, guests))
}
/** Room types available to publish, with how many rooms and the lowest rate. */
export function roomTypes(ws: string) {
  const map = new Map<string, Room[]>()
  for (const r of readDesk(ws).rooms) map.set(r.type, [...(map.get(r.type) ?? []), r])
  return [...map].map(([type, rooms]) => ({ type, rooms, rate: Math.min(...rooms.map((r) => r.rate)), capacity: Math.max(...rooms.map((r) => r.capacity)) }))
}

// ---------- property units (from the building twin) ----------
export type UnitOption = { id: string; building: string; floor: string; kind: 'Shop' | 'Flat'; status: string; rent: number; area: number; rooms: number; bedrooms: number; tenant: string }
export function propertyUnits(): UnitOption[] {
  const out: UnitOption[] = []
  for (const seed of [0, 1]) for (const u of plazaUnits(5, seed)) {
    const d = unitDetails(u, seed)
    out.push({ id: u.id, building: seed ? 'Lakeview Residence · Tower B' : 'Central Market Plaza', floor: (seed ? ['Floor 5', 'Floor 6', 'Floor 7', 'Floor 8'] : ['Ground', '1st floor', '2nd floor', '3rd floor'])[u.floor]!,
      kind: d.kind, status: u.status, rent: u.rent, area: d.area, rooms: d.rooms.length, bedrooms: d.rooms.filter((r) => r.type === 'Bedroom').length, tenant: u.tenant })
  }
  return out
}

// ---------- writes: listings ----------
function guardWorkspace(ws: string) {
  const ctl = controlOf(ws)
  if (ctl.status === 'On hold' || ctl.status === 'Deleted') throw Error('This workspace is on hold. Listings cannot be changed.')
  if (connectionOf(ws).suspended) throw Error('The platform suspended this workspace from the marketplace.')
}
export function saveListing(l: ChannelListing, actor: string) {
  guardWorkspace(l.ws)
  if (!l.title.trim()) throw Error('Give the listing a title.')
  if (!(l.price > 0)) throw Error('Enter a price above zero.')
  if (l.status === 'Live' && !l.photos.length) throw Error('Add at least one photo before publishing.')
  if (l.status === 'Live' && l.summary.trim().length < 20) throw Error('Write a description of at least 20 characters before publishing.')
  const s = read()
  const i = s.listings.findIndex((x) => x.id === l.id)
  const was = s.listings[i]
  const next = { ...l, updated: now() }
  if (i >= 0) s.listings[i] = next; else s.listings.unshift(next)
  save(s)
  const verb = !was ? (l.status === 'Live' ? 'Published' : 'Drafted') : was.status !== l.status ? ({ Live: 'Published', Paused: 'Paused', Draft: 'Unpublished', Archived: 'Archived' } as const)[l.status] : 'Updated'
  logActivity({ workspace: l.ws, actor, action: `${verb} marketplace listing “${l.title}”`, kind: 'marketplace' })
  return next
}
export function deleteListing(id: string, actor: string) {
  const s = read(); const l = s.listings.find((x) => x.id === id)
  if (!l) return
  if (s.orders.some((o) => o.listing === id && ['New', 'Contacted', 'Confirmed'].includes(o.status))) throw Error('This listing has open orders. Archive it instead, or close the orders first.')
  s.listings = s.listings.filter((x) => x.id !== id)
  save(s)
  logActivity({ workspace: l.ws, actor, action: `Deleted marketplace listing “${l.title}”`, kind: 'marketplace' })
}
export function newListing(ws: string): ChannelListing {
  return { id: uid(), ws, title: '', type: 'Flat', intent: 'Rent', price: 0, size: 0, bedrooms: 0, capacity: 2, minTerm: 1, location: cityOf[workspaceOf(ws)?.country ?? 'BD'],
    summary: '', amenities: [], photos: [], source: { kind: 'unit', ref: '', building: '' }, status: 'Draft', created: now(), updated: now(), views: 0, instant: false }
}

// ---------- writes: connection & platform moderation ----------
export function setConnection(ws: string, change: Partial<Connection>, actor: string, action?: string) {
  const s = read()
  s.connections[ws] = { ...connectionOf(ws), ...change }
  save(s)
  if (action) logActivity({ workspace: ws, actor, action, kind: 'marketplace' })
}
export function takeDown(id: string, reason: string | null, actor: string) {
  const s = read(); const l = s.listings.find((x) => x.id === id)
  if (!l) return
  if (reason) l.takenDown = { reason, by: actor, at: now() }; else delete l.takenDown
  save(s)
  logActivity({ workspace: l.ws, actor, action: reason ? `Took down listing “${l.title}” · ${reason}` : `Restored listing “${l.title}”`, kind: 'control' })
}
export function purgeChannel(ws: string) {
  const s = load()
  s.listings = s.listings.filter((l) => l.ws !== ws); s.orders = s.orders.filter((o) => o.ws !== ws); delete s.connections[ws]
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
}

// ---------- writes: orders ----------
const kindFor: Record<Intent, OrderKind> = { Stay: 'Booking', Rent: 'Rental application', Lease: 'Lease request', Sale: 'Purchase offer' }
export type OrderInput = { listing: string; viewing: boolean; start: string; end?: string; guests?: number; term?: number; offer?: number; name: string; phone: string; email: string; note: string; campaign?: string }
export function quote(l: ChannelListing, i: Pick<OrderInput, 'viewing' | 'start' | 'end' | 'term' | 'offer'>) {
  if (i.viewing) return 0
  if (l.intent === 'Stay') return i.end && i.start ? l.price * Math.max(0, nights({ start: i.start, end: i.end })) : 0
  if (l.intent === 'Sale') return i.offer && i.offer > 0 ? i.offer : l.price
  return l.price * Math.max(1, i.term ?? 1)
}
/** A customer places an order from the public marketplace. */
export function placeOrder(i: OrderInput): Order {
  const s = read()
  const l = s.listings.find((x) => x.id === i.listing)
  if (!l || !isPublic(l)) throw Error('This listing is no longer available.')
  const w = workspaceOf(l.ws)!
  if (!i.name.trim()) throw Error('Enter your name.')
  if (!/^\+?[\d\s-]{7,}$/.test(i.phone.trim())) throw Error('Enter a phone number we can reach you on.')
  if (i.email && !/^\S+@\S+\.\S+$/.test(i.email)) throw Error('Check the email address.')
  const today = localDate(w.zone)
  if (!i.start || i.start < today) throw Error('Choose a date from today onwards.')
  const stay = l.intent === 'Stay' && !i.viewing
  if (stay) {
    if (!i.end || i.end <= i.start) throw Error('Choose a check-out after check-in.')
    if (!freeRooms(l, i.start, i.end, i.guests ?? 1).length) throw Error('No rooms of this type are free for these dates. Try other dates.')
  }
  const ref = nextRef(s)
  const order: Order = {
    id: uid(), ref, ws: l.ws, listing: l.id, kind: i.viewing ? 'Viewing' : kindFor[l.intent], status: 'New',
    customer: { name: i.name.trim(), phone: i.phone.trim(), email: i.email.trim(), note: i.note.trim() },
    start: i.start, end: stay ? i.end : undefined, guests: stay ? i.guests ?? 1 : undefined, term: !i.viewing && (l.intent === 'Rent' || l.intent === 'Lease') ? i.term ?? l.minTerm : undefined,
    amount: quote(l, i), currency: currencyOf(l.ws),
    source: { channel: channelName, listingTitle: l.title, org: w.organization, building: l.source.building, item: sourceLabel(l), device: /Mobi/.test(navigator.userAgent) ? 'Mobile web' : 'Desktop web', campaign: i.campaign || 'Organic search' },
    converted: [], history: [{ at: now(), who: i.name.trim(), status: 'New', note: 'Placed on the marketplace' }], created: now(),
  }
  s.orders.unshift(order)
  save(s)
  logActivity({ workspace: l.ws, actor: order.customer.name, action: `New marketplace ${order.kind.toLowerCase()} ${ref} · ${l.title}`, kind: 'marketplace' })
  // Instant booking: confirm straight into the hotel's front desk when a room is free.
  if (stay && l.instant && connectionOf(l.ws).autoConfirm) {
    const room = freeRooms(l, order.start, order.end!, order.guests)[0]
    if (room) try { return convertToStay(order.id, room.number, 'Instant booking') } catch { /* leave it for staff */ }
  }
  return order
}
export function sourceLabel(l: ChannelListing) {
  return l.source.kind === 'room-type' ? `${l.source.ref} · ${l.source.rooms?.length ?? 0} rooms` : l.source.kind === 'room' ? `Room ${l.source.ref}` : `Unit ${l.source.ref}${l.source.floor ? ' · ' + l.source.floor : ''}`
}
function mutateOrder(id: string, change: (o: Order) => void) {
  const s = read(); const o = s.orders.find((x) => x.id === id)
  if (!o) throw Error('Order not found.')
  guardWorkspace(o.ws)
  change(o)
  save(s)
  return o
}
const open = (o: Order) => o.status === 'New' || o.status === 'Contacted' || o.status === 'Confirmed'
export function moveOrder(id: string, status: OrderStatus, who: string, note = '') {
  const o = mutateOrder(id, (o) => {
    if (!open(o) && status !== o.status) throw Error(`This order is already ${o.status.toLowerCase()}.`)
    if ((status === 'Declined' || status === 'Cancelled') && !note.trim()) throw Error('Give a reason so the customer knows why.')
    o.status = status
    o.history.push({ at: now(), who, status, note })
  })
  logActivity({ workspace: o.ws, actor: who, action: `${status} marketplace order ${o.ref}${note ? ' · ' + note : ''}`, kind: 'marketplace' })
  return o
}
export function noteOrder(id: string, who: string, note: string) {
  if (!note.trim()) throw Error('Write a note first.')
  return mutateOrder(id, (o) => { o.history.push({ at: now(), who, status: 'Note', note: note.trim() }) })
}
export function linkOrder(id: string, who: string, link: Converted, status: OrderStatus = 'Converted') {
  const o = mutateOrder(id, (o) => {
    o.converted.push(link)
    if (open(o)) o.status = status
    o.history.push({ at: now(), who, status, note: link.label })
  })
  logActivity({ workspace: o.ws, actor: who, action: `Order ${o.ref} → ${link.label}`, kind: 'marketplace' })
  return o
}
/** Turns a hotel booking order into a front-desk reservation in a specific room. */
export function convertToStay(id: string, room: string, who: string) {
  const o = ordersOf().find((x) => x.id === id)
  if (!o || !o.end) throw Error('Only booking orders with dates can be reserved.')
  const w = workspaceOf(o.ws)!
  const desk = readDesk(o.ws)
  const stay: Stay = { id: o.ref, room, guest: o.customer.name, phone: o.customer.phone, guests: o.guests ?? 1, start: o.start, end: o.end, rate: 0, status: 'Reserved', confirmed: true,
    source: `${channelName} · ${o.ref}`, notes: [`Listing: ${o.source.listingTitle}`, o.customer.email && `Email: ${o.customer.email}`, o.customer.note].filter(Boolean).join(' · ') }
  const next = reserve(desk, stay, localDate(w.zone))
  localStorage.setItem('qynesis:hotel:' + o.ws, JSON.stringify(next))
  mutateOrder(id, (x) => { x.assigned = room })
  return linkOrder(id, who, { kind: 'stay', ref: o.ref, label: `Reserved room ${room} at the front desk` })
}

// ---------- reporting ----------
export function stats(orders: Order[]) {
  const won = orders.filter((o) => o.status === 'Converted' || o.status === 'Confirmed')
  const closed = orders.filter((o) => !open(o))
  const responded = orders.map((o) => { const first = o.history[1]; return first ? (Date.parse(first.at) - Date.parse(o.created)) / 3600000 : null }).filter((h): h is number => h !== null && h >= 0)
  return {
    total: orders.length, fresh: orders.filter((o) => o.status === 'New').length, open: orders.filter(open).length, won: won.length,
    value: won.reduce((n, o) => n + o.amount, 0), pipeline: orders.filter(open).reduce((n, o) => n + o.amount, 0),
    conversion: closed.length ? Math.round((orders.filter((o) => o.status === 'Converted').length / closed.length) * 100) : 0,
    response: responded.length ? responded.reduce((a, b) => a + b, 0) / responded.length : 0,
  }
}

// ---------- sample data ----------
const people: Record<Country, string[]> = {
  BD: ['Tahmina Akter', 'Rashed Karim', 'Sumaiya Islam', 'Imtiaz Ahmed', 'Nabila Haque', 'Fahim Chowdhury'],
  UAE: ['Hamad Al Nuaimi', 'Priya Menon', 'Yousef Haddad', 'Elena Petrova', 'Aisha Rahman', 'Marco Rossi'],
  SA: ['Faisal Al Harbi', 'Reem Al Qahtani', 'Khalid Saeed', 'Lina Haddad', 'Ahmed Zaki', 'Sara Al Mutairi'],
  US: ['Emily Carter', 'Jordan Lee', 'Priya Shah', 'Michael Brown', 'Ana Gomez', 'Chris Walker'],
}
const campaigns = ['Organic search', 'Instagram ad', 'Google Hotel Ads', 'Newsletter', 'Referral link', 'Direct link']
function rnd(seed: string, n: number) { let h = 7; for (const c of seed + n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000 }
const day = (base: string, offset: number) => new Date(Date.parse(base) + offset * 86400000).toISOString().slice(0, 10)
const ago = (hours: number) => new Date(Date.now() - hours * 3600000).toISOString()

function seed(s: Store, w: Workspace) {
  s.seeded.push(w.id)
  const made: ChannelListing[] = []
  const today = localDate(w.zone)
  if (w.service === 'hotel') {
    const sizes: Record<string, number> = { 'Classic queen': 280, 'Deluxe king': 360, 'Family suite': 520 }
    const pics: Record<string, string[]> = { 'Classic queen': ['/region-5.webp', '/region-4.webp'], 'Deluxe king': ['/region-3.webp', '/region-5.webp'], 'Family suite': ['/region-4.webp', '/region-3.webp', '/region-6.webp'] }
    roomTypes(w.id).forEach((t, i) => made.push({
      id: `${w.id}-${t.type.toLowerCase().replace(/\s+/g, '-')}`, ws: w.id, title: `${w.organization} · ${t.type}`, type: 'Hotel', intent: 'Stay', price: t.rate,
      size: sizes[t.type] ?? 320, bedrooms: 1, capacity: t.capacity, minTerm: 1, location: cityOf[w.country],
      summary: t.type === 'Family suite' ? 'A two-room suite for up to four guests with a sofa bed, breakfast for the family and late checkout on request.' : t.type === 'Deluxe king' ? 'A spacious king room with a city view, work desk, rain shower and breakfast included.' : 'A calm queen room with blackout curtains, fast Wi-Fi and breakfast included.',
      amenities: ['Breakfast', 'Wi-Fi', 'Air conditioning', '24-hour reception'], photos: pics[t.type] ?? ['/region-4.webp'],
      source: { kind: 'room-type', ref: t.type, building: w.organization, rooms: t.rooms.map((r) => r.number) },
      status: w.id === 'hotel-us' && i === 2 ? 'Draft' : 'Live', created: ago(24 * (40 - i * 7)), updated: ago(24 * (3 + i)), views: Math.round(120 + rnd(w.id, i) * 900), instant: i === 0,
    }))
  } else {
    const units = propertyUnits()
    const pick = (kind: 'Shop' | 'Flat', n: number) => units.filter((u) => u.kind === kind && (u.status === 'vacant' || u.status === 'reserved')).slice(0, n)
    const flats = pick('Flat', 3), shops = pick('Shop', 2)
    flats.forEach((u, i) => made.push({
      id: `rp-${u.id}`, ws: w.id, title: `Lakeview ${u.bedrooms || 3}-bed flat · ${u.id}`, type: 'Flat', intent: i === 2 ? 'Lease' : 'Rent', price: i === 2 ? u.rent * 11 : u.rent,
      size: u.area, bedrooms: u.bedrooms || 3, capacity: 5, minTerm: i === 2 ? 2 : 12, location: 'Dhanmondi, Dhaka',
      summary: 'A bright family flat on ' + u.floor.toLowerCase() + ' with lift access, generator backup, a balcony and one parking space.',
      amenities: ['Parking', 'Fitted kitchen', 'Air conditioning'], photos: ['/region-7.webp', '/region-6.webp'],
      source: { kind: 'unit', ref: u.id, building: u.building, floor: u.floor }, status: 'Live', created: ago(24 * (30 - i * 6)), updated: ago(24 * (2 + i)), views: Math.round(200 + rnd(w.id, i) * 700), instant: false,
    }))
    shops.forEach((u, i) => made.push({
      id: `rp-${u.id}`, ws: w.id, title: `Central Market Plaza shop ${u.id}`, type: 'Shop', intent: 'Rent', price: u.rent, size: u.area, bedrooms: 0, capacity: 0, minTerm: 12, location: 'Banani, Dhaka',
      summary: 'A ' + u.area + ' sq ft shop on the ' + u.floor.toLowerCase() + ' of a busy market with a shutter, glass frontage and 3-phase power.',
      amenities: ['Parking', 'Security', 'Power supply'], photos: ['/region-8.webp', '/estate-3.webp'],
      source: { kind: 'unit', ref: u.id, building: u.building, floor: u.floor }, status: i === 1 ? 'Paused' : 'Live', created: ago(24 * (22 - i * 5)), updated: ago(24 * (4 + i)), views: Math.round(90 + rnd(w.id, 9 + i) * 400), instant: false,
    }))
  }
  s.listings.push(...made)
  // Orders: a believable mix of states, each with its source reference.
  const names = people[w.country]
  const plan: [OrderStatus, number][] = [['New', 3], ['New', 20], ['Contacted', 30], ['Confirmed', 50], ['Converted', 90], ['Declined', 120], ['Cancelled', 160]]
  made.filter((l) => l.status !== 'Draft').forEach((l, li) => plan.slice(0, li === 0 ? 7 : 3).forEach(([status, hours], k) => {
    const n = li * 7 + k
    const viewing = l.intent !== 'Stay' && k === 2
    const start = day(today, 2 + ((n * 3) % 20))
    const end = l.intent === 'Stay' ? day(start, 1 + (n % 4)) : undefined
    const created = ago(hours + li * 5)
    const who = names[n % names.length]!
    const i: Pick<OrderInput, 'viewing' | 'start' | 'end' | 'term' | 'offer'> = { viewing, start, end, term: l.intent === 'Rent' ? 12 : l.intent === 'Lease' ? 2 : undefined }
    const history: Order['history'] = [{ at: created, who, status: 'New', note: 'Placed on the marketplace' }]
    const staff = w.service === 'hotel' ? 'Front desk' : 'Maya Rahman'
    if (status !== 'New') history.push({ at: ago(hours - 1.5), who: staff, status: status === 'Cancelled' ? 'Cancelled' : 'Contacted', note: status === 'Cancelled' ? 'Customer changed travel plans' : 'Called the customer and confirmed the details' })
    if (status === 'Confirmed' || status === 'Converted') history.push({ at: ago(hours - 4), who: staff, status: 'Confirmed', note: l.intent === 'Stay' ? 'Room held · deposit link sent' : 'Documents received' })
    if (status === 'Declined') history.push({ at: ago(hours - 3), who: staff, status: 'Declined', note: 'Unit already promised to another applicant' })
    const converted: Converted[] = status === 'Converted' ? [{ kind: l.intent === 'Stay' ? 'stay' : 'lead', ref: 'sample', label: l.intent === 'Stay' ? `Reserved room ${l.source.rooms?.[0] ?? ''} at the front desk` : 'Added to the leasing pipeline' }] : []
    if (status === 'Converted') history.push({ at: ago(hours - 6), who: staff, status: 'Converted', note: converted[0]!.label })
    s.orders.push({
      id: uid(), ref: nextRef(s), ws: w.id, listing: l.id, kind: viewing ? 'Viewing' : kindFor[l.intent], status,
      customer: { name: who, phone: countries[w.country].phone + ' 5' + String(100000 + n * 7919).slice(0, 6), email: who.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com', note: k === 0 ? (l.intent === 'Stay' ? 'Arriving late, around 11 pm.' : 'Can we see it this weekend?') : '' },
      start, end, guests: l.intent === 'Stay' ? 1 + (n % Math.max(1, l.capacity)) : undefined, term: i.term, amount: quote(l, i), currency: countries[w.country].currency,
      source: { channel: channelName, listingTitle: l.title, org: w.organization, building: l.source.building, item: sourceLabel(l), device: n % 3 ? 'Mobile web' : 'Desktop web', campaign: campaigns[n % campaigns.length]! },
      assigned: status === 'Converted' && l.intent === 'Stay' ? l.source.rooms?.[0] : undefined,
      converted, history, created, sample: true,
    })
  }))
  s.connections[w.id] = { connected: true, autoConfirm: w.id === 'hotel-uae', responseHours: w.service === 'hotel' ? 2 : 6, notify: w.email }
}

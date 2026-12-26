import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpRight, BedDouble, Building2, CalendarPlus, Check, CheckCircle2, Clock, Copy, Download, Eye, ImagePlus, KanbanSquare, Link2, List, Mail, MapPin,
  MessageCircle, Pause, Pencil, Phone, Play, Plus, ReceiptText, Search, Send, Star, Store, Trash2, Users, X, Zap,
} from 'lucide-react'
import type { Screen } from '../../../app/navigation'
import { Header, Modal, Toggle, useUI } from '../../design/kit'
import { useStore } from '../../design/store'
import { useSession } from '../../session/session'
import { workspaceIdOf } from '../../platform/erpControl'
import { blank } from '../../billing/ledger'
import { persist } from '../../billing/repository'
import { nights } from '../../hotel/stays'
import {
  blockedReason, connectionOf, convertToStay, deleteListing, freeRooms, isPublic, linkOrder, listingsOf, moveOrder, newListing, noteOrder, onChannelChange, ordersOf,
  orderStatuses, priceLabel, propertyUnits, roomTypes, roomsFor, saveListing, setConnection, sourceLabel, stats, workspaceOf,
  type ChannelListing, type Intent, type ListingStatus, type Order, type OrderStatus,
} from '../channel'
import './crm.css'

const tabs = ['Orders', 'Listings', 'Publish', 'Customers', 'Performance', 'Connection'] as const
const tone: Record<OrderStatus | ListingStatus, string> = { New: 'blue', Contacted: 'violet', Confirmed: 'amber', Converted: 'green', Declined: 'red', Cancelled: 'grey', Draft: 'grey', Live: 'green', Paused: 'amber', Archived: 'grey' }
const board: OrderStatus[] = ['New', 'Contacted', 'Confirmed', 'Converted']
const amenityPool = ['Breakfast', 'Wi-Fi', 'Air conditioning', '24-hour reception', 'Parking', 'Fitted kitchen', 'Balcony', 'Lift access', 'Generator backup', 'Security', 'Power supply', 'Pool', 'Gym', 'Road access']
const stock = ['/region-3.webp', '/region-4.webp', '/region-5.webp', '/region-6.webp', '/region-7.webp', '/region-8.webp', '/region-0.webp', '/region-1.webp', '/region-2.webp', '/estate-0.webp', '/estate-1.webp', '/estate-3.webp', '/estate-4.webp']

export function ago(iso: string) {
  const m = Math.max(0, (Date.now() - Date.parse(iso)) / 60000)
  return m < 1 ? 'just now' : m < 60 ? `${Math.round(m)} min ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`
}
const fmtDate = (d?: string) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
const cash = (cur: string, n: number) => cur + ' ' + Math.round(n).toLocaleString('en-US')
/** Short money for KPI tiles: BDT 8.9M, AED 42.5K. */
const trim = (v: string) => v.replace(/\.0$/, '')
const short = (cur: string, n: number) => cur + ' ' + (n >= 1e6 ? trim((n / 1e6).toFixed(n >= 1e7 ? 0 : 1)) + 'M' : n >= 1e4 ? trim((n / 1e3).toFixed(n >= 1e5 ? 0 : 1)) + 'K' : Math.round(n).toLocaleString('en-US'))
export const Tag = ({ s }: { s: OrderStatus | ListingStatus }) => <span className={`mc-tag ${tone[s]}`}>{s}</span>
function when(o: Order) {
  if (o.end) return `${fmtDate(o.start)} → ${fmtDate(o.end)} · ${nights({ start: o.start, end: o.end })} night${nights({ start: o.start, end: o.end }) === 1 ? '' : 's'}${o.guests ? ` · ${o.guests} guest${o.guests > 1 ? 's' : ''}` : ''}`
  if (o.kind === 'Viewing') return `Viewing on ${fmtDate(o.start)}`
  if (o.term) return `From ${fmtDate(o.start)} · ${o.term} ${o.kind === 'Lease request' ? 'year' : 'month'}${o.term > 1 ? 's' : ''}`
  return `Target ${fmtDate(o.start)}`
}

export default function ChannelCrm({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const ws = workspaceIdOf(account) ?? 'company-admin'
  const w = workspaceOf(ws)
  const hotel = w?.service === 'hotel' || screen.key === 'hotel-channel'
  const ui = useUI()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<string>(() => tabs.find((t) => t === params.get('tab')) ?? 'Orders')
  const [tick, setTick] = useState(0)
  useEffect(() => onChannelChange(() => setTick((n) => n + 1)), [])
  const listings = useMemo(() => listingsOf(ws), [ws, tick])
  const orders = useMemo(() => ordersOf(ws), [ws, tick])
  const conn = useMemo(() => connectionOf(ws), [ws, tick])
  const blocked = blockedReason(ws)
  const editable = account.canEdit && !conn.suspended
  const [draft, setDraft] = useState<ChannelListing | null>(null)
  const [openId, setOpenId] = useState<string | null>(params.get('order'))
  const opened = orders.find((o) => o.id === openId || o.ref === openId)
  const s = stats(orders)
  const cur = orderCurrency(ws)
  const live = listings.filter(isPublic)
  const views = listings.reduce((n, l) => n + l.views, 0)
  const lateReplies = orders.filter((o) => o.status === 'New' && Date.now() - Date.parse(o.created) > conn.responseHours * 3600000).length
  const who = account.name

  // Unsaved listing edits: ask before throwing them away.
  const dirty = useRef(false)
  const leaveOk = () => !dirty.current || confirm('You have unsaved listing changes. Discard them?')
  function edit(l: ChannelListing | null) { if (tab === 'Publish' && !leaveOk()) return; dirty.current = false; setDraft(l ? structuredClone(l) : null); setTab('Publish') }
  function run(fn: () => unknown, done?: string) {
    try { fn(); if (done) ui.toast(done); setTick((n) => n + 1); return true } catch (e) { ui.toast(e instanceof Error ? e.message : 'Something went wrong'); return false }
  }

  return <div className="ds-page mc">
    <Header eyebrow={hotel ? 'Hotel · online distribution' : 'Leasing · online distribution'} title="Marketplace CRM"
      description={hotel ? 'Publish room types to the Qynesis marketplace, then confirm bookings straight into the front desk. Every order shows which listing, room type and room it came from.'
        : 'Publish units to the Qynesis marketplace for rent, lease or sale, then process applications, offers and viewings. Every order shows which building and unit it came from.'}
      tabs={tabs} tab={tab} onTab={(t) => { if (tab === 'Publish' && t !== 'Publish' && !leaveOk()) return; if (t !== 'Publish') dirty.current = false; setTab(t); if (t !== 'Publish') setDraft(null); const next = new URLSearchParams(params); next.set('tab', t); next.delete('order'); setParams(next, { replace: true }) }}
      actions={<><Link className="ds-btn" to={hotel ? '/marketplace?intent=Stay' : '/marketplace'} target="_blank"><ArrowUpRight size={16} />Marketplace</Link>
        {editable && <button className="ds-btn dark" onClick={() => edit(null)}><Plus size={16} />{hotel ? 'Publish room type' : 'Publish unit'}</button>}</>} />

    {blocked && <div className="mc-banner bad"><AlertTriangle size={17} /><span><b>Your listings are hidden from the marketplace.</b> {blocked}</span></div>}
    {!account.canEdit && <div className="mc-banner"><Eye size={17} /><span><b>View only.</b> Your role or the workspace's plan does not allow changes here.</span></div>}

    <div className="mc-kpis">
      <article className={s.fresh ? 'hot' : ''}><span>New orders</span><b>{s.fresh}</b><small>{lateReplies ? <em>{lateReplies} past the {conn.responseHours}h reply target</em> : 'all answered on time'}</small></article>
      <article><span>Open pipeline</span><b title={cash(cur, s.pipeline)}>{short(cur, s.pipeline)}</b><small>{s.open} orders in progress</small></article>
      <article><span>Won</span><b title={cash(cur, s.value)}>{short(cur, s.value)}</b><small>{s.won} confirmed or converted</small></article>
      <article><span>Conversion</span><b>{s.conversion}%</b><small>of closed orders</small></article>
      <article><span>First reply</span><b>{s.response ? (s.response < 1 ? Math.round(s.response * 60) + ' min' : s.response.toFixed(1) + ' h') : '—'}</b><small>target {conn.responseHours} h</small></article>
      <article className="dark"><span>Live listings</span><b>{live.length}<i>/{listings.length}</i></b><small>{views.toLocaleString()} views</small></article>
    </div>

    {tab === 'Orders' && <Orders orders={orders} listings={listings} hotel={hotel} late={conn.responseHours} open={(o) => setOpenId(o.id)} initial={params.get('status') ?? ''} />}
    {tab === 'Listings' && <Listings listings={listings} orders={orders} hotel={hotel} editable={editable} edit={edit} run={run} who={who} />}
    {tab === 'Publish' && <Publish key={draft?.id ?? 'new'} ws={ws} hotel={hotel} initial={draft} editable={editable} who={who} onDirty={(v) => { dirty.current = v }}
      done={(l) => { setDraft(null); setTab('Listings'); ui.toast(l.status === 'Live' ? `“${l.title}” is live on the marketplace` : `“${l.title}” saved as a draft`); setTick((n) => n + 1) }} />}
    {tab === 'Customers' && <Customers orders={orders} open={(o) => setOpenId(o.id)} />}
    {tab === 'Performance' && <Performance orders={orders} listings={listings} cur={cur} />}
    {tab === 'Connection' && <ConnectionView ws={ws} hotel={hotel} editable={editable} who={who} listings={listings} run={run} />}

    {opened && <OrderModal key={opened.id + opened.history.length} order={opened} listing={listings.find((l) => l.id === opened.listing)} hotel={hotel} editable={editable} who={who} ws={ws}
      close={() => { setOpenId(null); if (params.has('order')) { const n = new URLSearchParams(params); n.delete('order'); setParams(n, { replace: true }) } }} run={run} />}
  </div>
}

// =====================================================================
// Orders
// =====================================================================
function Orders({ orders, listings, hotel, late, open, initial }: { orders: Order[]; listings: ChannelListing[]; hotel: boolean; late: number; open: (o: Order) => void; initial: string }) {
  const [status, setStatus] = useState<string>(orderStatuses.includes(initial as OrderStatus) ? initial : 'All')
  const [view, setView] = useState<'Board' | 'List'>(initial ? 'List' : 'Board')
  const [q, setQ] = useState('')
  const [listing, setListing] = useState('')
  const [kind, setKind] = useState('')
  const kinds = [...new Set(orders.map((o) => o.kind))]
  const text = q.trim().toLowerCase()
  const rows = orders.filter((o) => (!listing || o.listing === listing) && (!kind || o.kind === kind)
    && (!text || [o.ref, o.customer.name, o.customer.phone, o.customer.email, o.source.listingTitle, o.source.item, o.assigned ?? '', o.source.campaign].join(' ').toLowerCase().includes(text)))
  const shown = rows.filter((o) => status === 'All' || o.status === status)
  const overdue = (o: Order) => o.status === 'New' && Date.now() - Date.parse(o.created) > late * 3600000
  return <>
    <div className="mc-toolbar">
      <label className="mc-find"><Search size={16} /><input type="search" aria-label="Search orders" placeholder="Search reference, customer, phone, listing or room" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <select className="ds-input" aria-label="Listing" value={listing} onChange={(e) => setListing(e.target.value)}><option value="">All listings</option>{listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
      <select className="ds-input" aria-label="Order type" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">All order types</option>{kinds.map((k) => <option key={k}>{k}</option>)}</select>
      <div className="mc-switch" role="group" aria-label="Layout">
        <button aria-pressed={view === 'Board'} onClick={() => setView('Board')}><KanbanSquare size={15} />Board</button>
        <button aria-pressed={view === 'List'} onClick={() => setView('List')}><List size={15} />List</button>
      </div>
    </div>
    <div className="mc-chips">{['All', ...orderStatuses].map((st) => <button key={st} className={status === st ? 'on' : ''} onClick={() => { setStatus(st); if (st === 'Declined' || st === 'Cancelled') setView('List') }}>{st}<small>{st === 'All' ? rows.length : rows.filter((o) => o.status === st).length}</small></button>)}</div>
    {view === 'Board' ? <div className="mc-board">{board.filter((b) => status === 'All' || status === b).map((col) => {
      const items = shown.filter((o) => o.status === col)
      return <section key={col} className="mc-col"><header><i className={`dot ${tone[col]}`} />{col}<span>{items.length}</span></header>
        {items.map((o) => <button key={o.id} className={`mc-order ${overdue(o) ? 'late' : ''}`} onClick={() => open(o)}>
          <div className="mc-order-top"><b>{o.ref}</b><span className="mc-kind">{o.kind}</span>{o.sample && <span className="mc-sample">sample</span>}</div>
          <strong>{o.customer.name}</strong>
          <small className="mc-src"><Store size={12} />{o.source.listingTitle}</small>
          <small className="mc-src"><MapPin size={12} />{o.source.item}{o.assigned ? ` → Room ${o.assigned}` : ''}</small>
          <small>{when(o)}</small>
          <div className="mc-order-foot"><b>{o.amount ? cash(o.currency, o.amount) : 'No charge'}</b><span>{overdue(o) ? <em><Clock size={12} />reply overdue</em> : ago(o.created)}</span></div>
        </button>)}
        {!items.length && <p className="mc-empty">Nothing here</p>}
      </section>
    })}</div> : <div className="mc-table"><table>
      <thead><tr><th>Reference</th><th>Customer</th><th>Request</th><th>Source · where it came from</th><th className="r">Amount</th><th>Status</th><th>Received</th></tr></thead>
      <tbody>{shown.map((o) => <tr key={o.id} onClick={() => open(o)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') open(o) }}>
        <td><b>{o.ref}</b>{o.sample && <span className="mc-sample">sample</span>}</td>
        <td><b>{o.customer.name}</b><small>{o.customer.phone}</small></td>
        <td>{o.kind}<small>{when(o)}</small></td>
        <td><span className="mc-chain">{o.source.channel} <i>›</i> {o.source.building} <i>›</i> {o.source.item}{o.assigned && <> <i>›</i> <b>Room {o.assigned}</b></>}</span><small>{o.source.listingTitle} · {o.source.campaign} · {o.source.device}</small></td>
        <td className="r">{o.amount ? cash(o.currency, o.amount) : '—'}</td>
        <td><Tag s={o.status} />{overdue(o) && <small className="mc-late">reply overdue</small>}</td>
        <td>{ago(o.created)}</td>
      </tr>)}</tbody></table>
      {!shown.length && <p className="mc-empty">{orders.length ? 'No orders match these filters.' : hotel ? 'No bookings yet. Publish a room type and share the link.' : 'No orders yet. Publish a unit to start receiving applications.'}</p>}
    </div>}
  </>
}

// =====================================================================
// One order: details, source reference and processing
// =====================================================================
function OrderModal({ order: o, listing, hotel, editable, who, ws, close, run }: {
  order: Order; listing?: ChannelListing; hotel: boolean; editable: boolean; who: string; ws: string; close: () => void; run: (fn: () => unknown, done?: string) => boolean
}) {
  const { update } = useStore()
  const navigate = useNavigate()
  const ui = useUI()
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const [closing, setClosing] = useState<'Declined' | 'Cancelled' | null>(null)
  const active = o.status === 'New' || o.status === 'Contacted' || o.status === 'Confirmed'
  const free = useMemo(() => listing && o.end && active && o.kind === 'Booking' ? freeRooms(listing, o.start, o.end, o.guests ?? 1) : [], [listing, o, active])
  const [room, setRoom] = useState(free[0]?.number ?? '')
  const all = listing ? roomsFor(listing) : []
  const w = workspaceOf(o.ws)
  const digits = o.customer.phone.replace(/\D/g, '')
  const intro = `Hello ${o.customer.name.split(' ')[0]}, this is ${o.source.org} about your ${o.kind.toLowerCase()} ${o.ref} for ${o.source.listingTitle} (${when(o)}).`
  const has = (k: string) => o.converted.some((c) => c.kind === k)
  const viewing = o.kind === 'Viewing'

  async function invoice() {
    if (!w) return
    const bill = blank(w.country)
    const first = o.kind === 'Booking' ? 'Room stay' : o.kind === 'Purchase offer' ? 'Booking deposit (10%)' : 'Security deposit and first payment'
    const amount = o.kind === 'Purchase offer' ? Math.round(o.amount * 0.1) : o.kind === 'Booking' ? o.amount : Math.round(o.amount / Math.max(1, o.term ?? 1)) * 2
    const scope = w.service === 'property' && ws === 'company-admin' ? undefined : ws
    try {
      await persist({ ...bill, seller: w.organization, client: o.customer.name, phone: o.customer.phone, email: o.customer.email, property: `${o.source.building} · ${o.source.item}${o.assigned ? ' · Room ' + o.assigned : ''}`,
        contract: o.ref, lines: [{ description: `${first} · ${o.source.listingTitle} · ${when(o)}`, qty: 1, price: amount, discount: 0, tax: 0 }],
        events: [`Draft created from marketplace order ${o.ref} (${o.source.channel} · ${o.source.campaign})`] }, false, scope)
      run(() => linkOrder(o.id, who, { kind: 'invoice', ref: o.ref, label: `Draft invoice for ${cash(o.currency, amount)} created` }, o.status === 'New' ? 'Contacted' : o.status), 'Draft invoice created in Invoices')
    } catch (e) { ui.toast(e instanceof Error ? e.message : 'Could not create the invoice') }
  }
  function toPipeline() {
    run(() => {
      update((d) => { d.leads.unshift({ id: 'MK' + Date.now(), name: o.customer.name, need: `${o.source.listingTitle} · ${o.source.item}`, source: 'Marketplace', budget: cash(o.currency, o.amount), staff: who.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(), note: `${o.ref} · ${o.kind}`, stage: viewing ? 'Viewing booked' : 'Booking' }) })
      linkOrder(o.id, who, { kind: 'lead', ref: o.ref, label: viewing ? 'Added to the CRM pipeline as a viewing' : 'Added to the leasing pipeline' })
    }, 'Added to CRM & leads')
  }
  function scheduleViewing() {
    run(() => {
      update((d) => { d.events.push({ day: new Date(o.start + 'T00:00:00').getDate(), title: `Viewing · ${o.customer.name} · ${o.source.item}`, cat: 'viewing' }) })
      linkOrder(o.id, who, { kind: 'viewing', ref: o.ref, label: `Viewing booked in the calendar for ${fmtDate(o.start)}` }, 'Confirmed')
    }, 'Viewing added to the calendar')
  }

  return <Modal wide title={<span className="mc-mtitle">{o.ref}<Tag s={o.status} />{o.sample && <span className="mc-sample">sample</span>}</span>} icon={hotel ? <BedDouble size={18} /> : <Building2 size={18} />}
    context={`${o.kind} · received ${new Date(o.created).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`} onClose={close}>
    <div className="mc-detail">
      <div className="mc-detail-main">
        <section className="mc-block"><h3>Customer</h3>
          <p className="mc-person"><b>{o.customer.name}</b><span>{o.customer.phone}{o.customer.email && ' · ' + o.customer.email}</span></p>
          {o.customer.note && <blockquote>“{o.customer.note}”</blockquote>}
          <div className="mc-contact">
            <a className="ds-btn sm" href={`tel:${o.customer.phone.replace(/\s/g, '')}`}><Phone size={14} />Call</a>
            <a className="ds-btn sm" href={`https://wa.me/${digits}?text=${encodeURIComponent(intro)}`} target="_blank" rel="noreferrer"><MessageCircle size={14} />WhatsApp</a>
            {o.customer.email && <a className="ds-btn sm" href={`mailto:${o.customer.email}?subject=${encodeURIComponent(o.ref + ' · ' + o.source.listingTitle)}&body=${encodeURIComponent(intro + '\n\n')}`}><Mail size={14} />Email</a>}
            <button className="ds-btn sm" onClick={() => { void navigator.clipboard?.writeText(intro); ui.toast('Message copied') }}><Copy size={14} />Copy message</button>
          </div>
        </section>
        <section className="mc-block"><h3>Request</h3>
          <dl className="mc-facts">
            <div><dt>Type</dt><dd>{o.kind}</dd></div>
            <div><dt>Dates</dt><dd>{when(o)}</dd></div>
            <div><dt>Amount</dt><dd>{o.amount ? cash(o.currency, o.amount) : 'No charge'}</dd></div>
            {listing && <div><dt>Listed price</dt><dd>{priceLabel(listing)}</dd></div>}
          </dl>
        </section>
        <section className="mc-block mc-ref"><h3><Link2 size={15} />Source reference</h3>
          <ol className="mc-path">
            <li><small>Channel</small><b>{o.source.channel}</b></li>
            <li><small>{hotel ? 'Hotel' : 'Company'}</small><b>{o.source.org}</b></li>
            {o.source.building !== o.source.org && <li><small>{hotel ? 'Property' : 'Building'}</small><b>{o.source.building}</b></li>}
            <li><small>{hotel ? 'Room type' : 'Unit'}</small><b>{o.source.item}</b></li>
            {hotel && <li className={o.assigned ? '' : 'todo'}><small>Room</small><b>{o.assigned ? 'Room ' + o.assigned : 'Not assigned yet'}</b></li>}
          </ol>
          <dl className="mc-facts small">
            <div><dt>Listing</dt><dd>{listing && isPublic(listing) ? <Link to={'/marketplace/listing/ch-' + listing.id} target="_blank">{o.source.listingTitle} <ArrowUpRight size={12} /></Link> : o.source.listingTitle}</dd></div>
            <div><dt>Campaign</dt><dd>{o.source.campaign}</dd></div>
            <div><dt>Device</dt><dd>{o.source.device}</dd></div>
          </dl>
          {o.converted.length > 0 && <ul className="mc-links">{o.converted.map((c, i) => <li key={i}><CheckCircle2 size={14} />{c.label}
            {c.kind === 'stay' && c.ref !== 'sample' && <button className="mc-link" onClick={() => navigate('/hotel/bookings?view=' + encodeURIComponent(c.ref))}>Open booking</button>}
            {c.kind === 'invoice' && <button className="mc-link" onClick={() => navigate('/invoices')}>Open invoices</button>}
            {c.kind === 'lead' && <button className="mc-link" onClick={() => navigate('/crm')}>Open pipeline</button>}
            {c.kind === 'viewing' && <button className="mc-link" onClick={() => navigate('/calendar')}>Open calendar</button>}</li>)}</ul>}
        </section>
      </div>

      <aside className="mc-detail-side">
        {editable && active && <section className="mc-block mc-actions"><h3>Process this order</h3>
          {o.status === 'New' && <button className="ds-btn" onClick={() => run(() => moveOrder(o.id, 'Contacted', who, note || 'Contacted the customer'), 'Marked as contacted')}><Phone size={15} />Mark as contacted</button>}
          {o.kind === 'Booking' && <>
            <label className="mc-field">Assign a room<select className="ds-input" value={room} onChange={(e) => setRoom(e.target.value)}>
              {free.map((r) => <option key={r.number} value={r.number}>Room {r.number} · floor {r.floor ?? '—'} · sleeps {r.capacity}{r.state !== 'Ready' ? ' · ' + r.state.toLowerCase() : ''}</option>)}
              {!free.length && <option value="">No free room for these dates</option>}
            </select><small>{free.length} of {all.length} {o.source.item.split(' · ')[0]} rooms free for {when(o).split(' · ')[0]}</small></label>
            <button className="ds-btn dark" disabled={!room} onClick={() => run(() => convertToStay(o.id, room, who), `Room ${room} reserved for ${o.customer.name}`)}><CheckCircle2 size={15} />Confirm & reserve room</button>
          </>}
          {o.kind !== 'Booking' && o.status !== 'Confirmed' && !viewing && <button className="ds-btn" onClick={() => run(() => moveOrder(o.id, 'Confirmed', who, note || 'Accepted · documents and deposit requested'), 'Order confirmed')}><Check size={15} />Accept & confirm</button>}
          {viewing && !has('viewing') && <button className="ds-btn dark" onClick={scheduleViewing}><CalendarPlus size={15} />Book viewing in calendar</button>}
          {!hotel && !has('lead') && <button className={`ds-btn ${viewing ? '' : 'dark'}`} onClick={toPipeline}><Users size={15} />{viewing ? 'Add to CRM pipeline' : 'Convert to lease / sale lead'}</button>}
          {!viewing && !has('invoice') && <button className="ds-btn" onClick={() => void invoice()}><ReceiptText size={15} />{o.kind === 'Booking' ? 'Create invoice' : 'Create deposit invoice'}</button>}
          {!closing ? <div className="mc-row">
            <button className="ds-btn sm soft" onClick={() => setClosing('Declined')}><X size={14} />Decline</button>
            <button className="ds-btn sm soft" onClick={() => setClosing('Cancelled')}>Cancel order</button>
          </div> : <div className="mc-close">
            <label className="mc-field">{closing === 'Declined' ? 'Why are you declining?' : 'Why is it cancelled?'}<input className="ds-input" autoFocus value={reason} placeholder={closing === 'Declined' ? 'e.g. Already let to another applicant' : 'e.g. Customer changed plans'} onChange={(e) => setReason(e.target.value)} /></label>
            <div className="mc-row"><button className="ds-btn sm dark" onClick={() => { if (run(() => moveOrder(o.id, closing, who, reason), `Order ${closing.toLowerCase()}`)) setClosing(null) }}>{closing === 'Declined' ? 'Decline order' : 'Cancel order'}</button><button className="ds-btn sm" onClick={() => setClosing(null)}>Back</button></div>
          </div>}
        </section>}
        {!active && <section className="mc-block"><p className="mc-done">{o.status === 'Converted' ? <><CheckCircle2 size={16} />Processed. Nothing else to do.</> : <><X size={16} />{o.status}. {o.history.at(-1)?.note}</>}</p>
          {editable && o.status === 'Converted' && !viewing && !has('invoice') && <button className="ds-btn" onClick={() => void invoice()}><ReceiptText size={15} />Create invoice</button>}</section>}
        <section className="mc-block"><h3>Timeline</h3>
          <ol className="mc-timeline">{[...o.history].reverse().map((h, i) => <li key={i} className={'tl-' + (h.status === 'Note' ? 'note' : tone[h.status])}><i /><div><b>{h.status === 'Note' ? 'Note' : h.status}</b> · {h.who}<small>{new Date(h.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</small>{h.note && <p>{h.note}</p>}</div></li>)}</ol>
          {editable && <div className="mc-row"><input className="ds-input" aria-label="Add a note" placeholder="Add an internal note" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && note.trim() && run(() => noteOrder(o.id, who, note), 'Note added')) setNote('') }} />
            <button className="ds-btn sm" disabled={!note.trim()} onClick={() => { if (run(() => noteOrder(o.id, who, note), 'Note added')) setNote('') }}><Send size={14} /></button></div>}
        </section>
      </aside>
    </div>
  </Modal>
}

// =====================================================================
// Listings
// =====================================================================
function Listings({ listings, orders, hotel, editable, edit, run, who }: { listings: ChannelListing[]; orders: Order[]; hotel: boolean; editable: boolean; edit: (l: ChannelListing | null) => void; run: (fn: () => unknown, done?: string) => boolean; who: string }) {
  const [filter, setFilter] = useState('All')
  const statuses = ['All', 'Live', 'Paused', 'Draft', 'Archived']
  const shown = listings.filter((l) => filter === 'All' ? l.status !== 'Archived' : l.status === filter)
  const today = new Date().toISOString().slice(0, 10), tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const set = (l: ChannelListing, status: ListingStatus) => run(() => saveListing({ ...l, status }, who), `${l.title} · ${status === 'Live' ? 'published' : status.toLowerCase()}`)
  return <>
    <div className="mc-chips">{statuses.map((st) => <button key={st} className={filter === st ? 'on' : ''} onClick={() => setFilter(st)}>{st}<small>{st === 'All' ? listings.filter((l) => l.status !== 'Archived').length : listings.filter((l) => l.status === st).length}</small></button>)}</div>
    <div className="mc-listings">
      {shown.map((l) => {
        const mine = orders.filter((o) => o.listing === l.id)
        const won = mine.filter((o) => o.status === 'Converted' || o.status === 'Confirmed').length
        const free = hotel ? freeRooms(l, today, tomorrow).length : 0
        return <article key={l.id} className={`mc-listing ${l.takenDown ? 'down' : ''}`}>
          <div className="mc-photo"><img src={l.photos[0] ?? '/region-4.webp'} alt="" /><Tag s={l.status} />{l.photos.length > 1 && <small>{l.photos.length} photos</small>}</div>
          <div className="mc-listing-body">
            <b>{l.title}</b>
            <span className="mc-price">{priceLabel(l)}</span>
            <small className="mc-src">{hotel ? <BedDouble size={13} /> : <Building2 size={13} />}{sourceLabel(l)} · {l.source.building}</small>
            {hotel && <small className="mc-src"><Zap size={13} />{free} free tonight{l.instant ? ' · instant booking' : ''}</small>}
            {l.takenDown && <p className="mc-down"><AlertTriangle size={13} />Taken down by the platform: {l.takenDown.reason}</p>}
            <dl><div><dt>Views</dt><dd>{l.views.toLocaleString()}</dd></div><div><dt>Orders</dt><dd>{mine.length}</dd></div><div><dt>Won</dt><dd>{won}</dd></div><div><dt>View → order</dt><dd>{l.views ? ((mine.length / l.views) * 100).toFixed(1) : 0}%</dd></div></dl>
          </div>
          <footer>
            {editable && <button className="ds-btn sm" onClick={() => edit(l)}><Pencil size={14} />Edit</button>}
            {editable && l.status !== 'Live' && l.status !== 'Archived' && <button className="ds-btn sm" onClick={() => set(l, 'Live')}><Play size={14} />Publish</button>}
            {editable && l.status === 'Live' && <button className="ds-btn sm" onClick={() => set(l, 'Paused')}><Pause size={14} />Pause</button>}
            {isPublic(l) && <Link className="ds-btn sm soft" to={'/marketplace/listing/ch-' + l.id} target="_blank"><Eye size={14} />View</Link>}
            {editable && <button className="ds-btn sm soft" onClick={() => edit({ ...structuredClone(l), id: Math.random().toString(36).slice(2, 10), title: l.title + ' (copy)', status: 'Draft', views: 0, created: new Date().toISOString() })}><Copy size={14} />Duplicate</button>}
            {editable && l.status !== 'Archived' && <button className="ds-btn sm soft" onClick={() => set(l, 'Archived')}>Archive</button>}
            {editable && l.status === 'Archived' && <button className="ds-btn sm soft" onClick={() => { if (confirm(`Delete “${l.title}” permanently?`)) run(() => deleteListing(l.id, who), 'Listing deleted') }}><Trash2 size={14} />Delete</button>}
          </footer>
        </article>
      })}
      {editable && filter !== 'Archived' && <button className="mc-add" onClick={() => edit(null)}><ImagePlus size={24} /><b>{hotel ? 'Publish a room type' : 'Publish a unit'}</b><small>Pick it from your {hotel ? 'rooms' : 'building twin'}, add photos and go live.</small></button>}
    </div>
    {!shown.length && !editable && <p className="mc-empty">No listings here.</p>}
  </>
}

// =====================================================================
// Publish / edit a listing
// =====================================================================
async function shrink(file: File) {
  if (!file.type.startsWith('image/')) throw Error(`${file.name} is not an image.`)
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(Error(`Could not read ${file.name}.`)); i.src = url })
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height))
    const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.72)
  } finally { URL.revokeObjectURL(url) }
}

function Publish({ ws, hotel, initial, editable, who, done, onDirty }: { ws: string; hotel: boolean; initial: ChannelListing | null; editable: boolean; who: string; done: (l: ChannelListing) => void; onDirty: (dirty: boolean) => void }) {
  const ui = useUI()
  const [l, setL] = useState<ChannelListing>(() => initial ?? { ...newListing(ws), ...(hotel ? { type: 'Hotel', intent: 'Stay' as Intent, amenities: ['Breakfast', 'Wi-Fi', 'Air conditioning', '24-hour reception'] } : {}) })
  const [error, setError] = useState('')
  const [onlyFree, setOnlyFree] = useState(true)
  const [building, setBuilding] = useState('All buildings')
  const types = useMemo(() => hotel ? roomTypes(ws) : [], [hotel, ws])
  const units = useMemo(() => hotel ? [] : propertyUnits(), [hotel])
  const taken = new Set(listingsOf(ws).filter((x) => x.id !== l.id && x.status !== 'Archived').map((x) => x.source.ref))
  const [changed, setChanged] = useState(false)
  const set = (patch: Partial<ChannelListing>) => { setError(''); setChanged(true); onDirty(true); setL((x) => ({ ...x, ...patch })) }
  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])
  const existing = !!initial && listingsOf(ws).some((x) => x.id === initial.id)

  function pickType(t: typeof types[number]) {
    set({ source: { kind: 'room-type', ref: t.type, building: workspaceOf(ws)?.organization ?? '', rooms: t.rooms.map((r) => r.number) }, title: l.title || `${workspaceOf(ws)?.organization} · ${t.type}`, price: l.price || t.rate, capacity: t.capacity, bedrooms: 1, type: 'Hotel', intent: 'Stay',
      size: l.size || (t.type.includes('suite') ? 520 : t.type.includes('king') ? 360 : 280) })
  }
  function pickUnit(u: ReturnType<typeof propertyUnits>[number]) {
    const flat = u.kind === 'Flat'
    set({ source: { kind: 'unit', ref: u.id, building: u.building, floor: u.floor }, type: flat ? 'Flat' : 'Shop', intent: l.intent === 'Stay' ? 'Rent' : l.intent,
      title: l.title || (flat ? `Lakeview ${u.bedrooms || 3}-bed flat · ${u.id}` : `Central Market Plaza shop ${u.id}`), price: l.price || u.rent, size: u.area, bedrooms: u.bedrooms, capacity: flat ? 5 : 0, minTerm: 12,
      location: flat ? 'Dhanmondi, Dhaka' : 'Banani, Dhaka', amenities: l.amenities.length ? l.amenities : flat ? ['Parking', 'Fitted kitchen', 'Air conditioning', 'Lift access'] : ['Parking', 'Security', 'Power supply'],
      summary: l.summary || (flat ? `A ${u.area.toLocaleString()} sq ft family flat on ${u.floor.toLowerCase()} with ${u.rooms} rooms, lift access and generator backup.` : `A ${u.area.toLocaleString()} sq ft shop on the ${u.floor.toLowerCase()} with a shutter and 3-phase power.`) })
  }
  async function upload(files: FileList | null) {
    if (!files) return
    try {
      const room = 6 - l.photos.length
      if (room <= 0) throw Error('Up to 6 photos per listing.')
      const next = await Promise.all([...files].slice(0, room).map(shrink))
      set({ photos: [...l.photos, ...next] })
      if (files.length > room) ui.toast(`Added ${room} — up to 6 photos per listing`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add the photo') }
  }
  function submit(status: ListingStatus) {
    try {
      if (!l.source.ref) throw Error(hotel ? 'Pick the room type this listing sells.' : 'Pick the unit this listing is for.')
      const saved = saveListing({ ...l, status }, who)
      setChanged(false); onDirty(false)
      done(saved)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save') }
  }
  const checks: [string, boolean][] = [[hotel ? 'Linked to a room type' : 'Linked to a unit', !!l.source.ref], ['Title', !!l.title.trim()], ['Price above zero', l.price > 0], ['At least one photo', l.photos.length > 0], ['Description (20+ characters)', l.summary.trim().length >= 20]]
  const ready = checks.every(([, ok]) => ok)
  const buildings = ['All buildings', ...new Set(units.map((u) => u.building))]

  if (!editable) return <p className="mc-empty">You can't publish listings with your current access.</p>
  return <div className="mc-publish">
    <div className="mc-steps">
      <section className="mc-block"><h3><span className="mc-n">1</span>{hotel ? 'Which rooms are you selling?' : 'Which unit are you listing?'}</h3>
        {hotel ? <div className="mc-pick">{types.map((t) => <button key={t.type} className={l.source.ref === t.type ? 'on' : ''} disabled={taken.has(t.type)} onClick={() => pickType(t)}>
          <b>{t.type}</b><small>{t.rooms.length} rooms · {t.rooms.map((r) => r.number).join(', ')}</small><small>from {cash(orderCurrency(ws), t.rate)} · sleeps {t.capacity}</small>{taken.has(t.type) && <em>already listed</em>}</button>)}
          {!types.length && <p className="mc-empty">Add rooms on the Rooms page first.</p>}</div>
          : <>
            <div className="mc-row wrap"><select className="ds-input" aria-label="Building" value={building} onChange={(e) => setBuilding(e.target.value)}>{buildings.map((b) => <option key={b}>{b}</option>)}</select>
              <span className="mc-toggle"><Toggle checked={onlyFree} onChange={setOnlyFree} label="Only vacant or reserved units" />Vacant or reserved only</span></div>
            <div className="mc-pick units">{units.filter((u) => (building === 'All buildings' || u.building === building) && (!onlyFree || u.status === 'vacant' || u.status === 'reserved')).map((u) => <button key={u.id} className={l.source.ref === u.id ? 'on' : ''} disabled={taken.has(u.id)} onClick={() => pickUnit(u)}>
              <b>{u.id}</b><small>{u.kind} · {u.area.toLocaleString()} sq ft · {u.rooms} rooms</small><small className={`st ${u.status}`}>{u.status}{u.status !== 'vacant' ? ' · ' + u.tenant.replace('Reserved for ', '') : ''}</small>{taken.has(u.id) && <em>already listed</em>}</button>)}</div>
          </>}
      </section>

      <section className="mc-block"><h3><span className="mc-n">2</span>Details buyers and guests will see</h3>
        <div className="mc-form">
          <label className="wide">Title<input className="ds-input" value={l.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} /></label>
          {!hotel && <label>Property type<select className="ds-input" value={l.type} onChange={(e) => set({ type: e.target.value })}>{['Flat', 'House', 'Shop', 'Office', 'Land'].map((t) => <option key={t}>{t}</option>)}</select></label>}
          {!hotel && <label>Offer it for<select className="ds-input" value={l.intent} onChange={(e) => set({ intent: e.target.value as Intent, minTerm: e.target.value === 'Lease' ? 2 : 12 })}><option value="Rent">Rent</option><option value="Lease">Long lease</option><option value="Sale">Sale</option></select></label>}
          <label>Price ({orderCurrency(ws)}{{ Stay: ' per night', Rent: ' per month', Lease: ' per year', Sale: '' }[l.intent]})<input className="ds-input" type="number" min={0} value={l.price || ''} onChange={(e) => set({ price: Number(e.target.value) })} /></label>
          <label>Size (sq ft)<input className="ds-input" type="number" min={0} value={l.size || ''} onChange={(e) => set({ size: Number(e.target.value) })} /></label>
          {hotel ? <label>Sleeps<input className="ds-input" type="number" min={1} max={10} value={l.capacity} onChange={(e) => set({ capacity: Number(e.target.value) })} /></label>
            : <label>Bedrooms<input className="ds-input" type="number" min={0} max={12} value={l.bedrooms} onChange={(e) => set({ bedrooms: Number(e.target.value) })} /></label>}
          {(l.intent === 'Rent' || l.intent === 'Lease') && <label>Minimum term ({l.intent === 'Lease' ? 'years' : 'months'})<input className="ds-input" type="number" min={1} value={l.minTerm} onChange={(e) => set({ minTerm: Math.max(1, Number(e.target.value)) })} /></label>}
          <label className="wide">Area shown on the map<input className="ds-input" value={l.location} onChange={(e) => set({ location: e.target.value })} /></label>
          <label className="wide">Description<textarea className="ds-input" rows={3} maxLength={600} value={l.summary} onChange={(e) => set({ summary: e.target.value })} placeholder="What makes it a good place to stay or live?" /><small>{l.summary.length}/600</small></label>
          <fieldset className="wide"><legend>Amenities</legend><div className="mc-amen">{amenityPool.map((a) => <label key={a} className={l.amenities.includes(a) ? 'on' : ''}><input type="checkbox" checked={l.amenities.includes(a)} onChange={() => set({ amenities: l.amenities.includes(a) ? l.amenities.filter((x) => x !== a) : [...l.amenities, a] })} />{a}</label>)}</div></fieldset>
          {hotel && <div className="wide"><span className="mc-toggle"><Toggle checked={l.instant} onChange={(v) => set({ instant: v })} label="Instant booking" /><span><b>Instant booking</b> — reserve a free room at the front desk automatically. Needs auto-confirm turned on under Connection.</span></span></div>}
        </div>
      </section>

      <section className="mc-block"><h3><span className="mc-n">3</span>Photos</h3>
        <div className="mc-photos">
          {l.photos.map((p, i) => <figure key={i} className={i === 0 ? 'cover' : ''}><img src={p} alt={`Photo ${i + 1}`} />{i === 0 ? <span>Cover</span> : <button title="Make cover" onClick={() => set({ photos: [p, ...l.photos.filter((_, j) => j !== i)] })}><Star size={13} /></button>}
            <button className="rm" title="Remove photo" aria-label={`Remove photo ${i + 1}`} onClick={() => set({ photos: l.photos.filter((_, j) => j !== i) })}><X size={13} /></button></figure>)}
          {l.photos.length < 6 && <label className="mc-upload"><ImagePlus size={22} /><b>Upload photos</b><small>JPG or PNG · resized for the web</small><input type="file" accept="image/*" multiple onChange={(e) => { void upload(e.target.files); e.target.value = '' }} /></label>}
        </div>
        <details className="mc-stock"><summary>Or pick sample photos</summary><div>{stock.map((p) => <button key={p} aria-pressed={l.photos.includes(p)} disabled={!l.photos.includes(p) && l.photos.length >= 6} onClick={() => set({ photos: l.photos.includes(p) ? l.photos.filter((x) => x !== p) : [...l.photos, p] })}><img src={p} alt="" /></button>)}</div></details>
      </section>
    </div>

    <aside className="mc-preview">
      <small className="mc-cap">Marketplace preview</small>
      <article className="mc-card">
        <div className="mc-photo"><img src={l.photos[0] ?? '/region-4.webp'} alt="" /><span>{l.intent === 'Stay' ? 'Hotel stay' : 'For ' + l.intent.toLowerCase()}</span></div>
        <b>{l.title || 'Your listing title'}</b>
        <small><MapPin size={13} />{l.location}</small>
        <small>{l.type} · {(l.size || 0).toLocaleString()} sq ft{l.bedrooms > 0 && l.type !== 'Hotel' ? ` · ${l.bedrooms} BR` : ''}{hotel ? ` · sleeps ${l.capacity}` : ''}</small>
        <strong>{l.price ? priceLabel(l) : '—'}</strong>
      </article>
      <ul className="mc-checks">{checks.map(([t, ok]) => <li key={t} className={ok ? 'ok' : ''}>{ok ? <CheckCircle2 size={15} /> : <i />}{t}</li>)}</ul>
      {l.source.ref && <p className="mc-src"><Link2 size={13} />Orders will reference <b>{sourceLabel(l)}</b> in {l.source.building || 'your workspace'}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="ds-btn dark" disabled={!ready} onClick={() => submit('Live')}><Store size={16} />{existing && initial?.status === 'Live' ? 'Save & keep live' : 'Publish to marketplace'}</button>
      <button className="ds-btn" onClick={() => submit(existing ? (initial?.status === 'Live' ? 'Paused' : initial?.status ?? 'Draft') : 'Draft')}>{existing && initial?.status === 'Live' ? 'Save & pause' : 'Save draft'}</button>
    </aside>
  </div>
}
const orderCurrency = (ws: string) => ({ BD: 'BDT', UAE: 'AED', SA: 'SAR', US: 'USD' } as const)[workspaceOf(ws)?.country ?? 'BD']

// =====================================================================
// Customers
// =====================================================================
function Customers({ orders, open }: { orders: Order[]; open: (o: Order) => void }) {
  const [q, setQ] = useState('')
  const people = useMemo(() => {
    const map = new Map<string, Order[]>()
    for (const o of orders) { const k = (o.customer.email || o.customer.phone).toLowerCase(); map.set(k, [...(map.get(k) ?? []), o]) }
    return [...map.values()].map((list) => ({ c: list[0]!.customer, list, won: list.filter((o) => o.status === 'Converted' || o.status === 'Confirmed'), last: list[0]! }))
      .sort((a, b) => b.last.created.localeCompare(a.last.created))
  }, [orders])
  const text = q.trim().toLowerCase()
  const shown = people.filter((p) => !text || [p.c.name, p.c.email, p.c.phone].join(' ').toLowerCase().includes(text))
  function exportCsv() {
    const rows = [['Name', 'Phone', 'Email', 'Orders', 'Won', 'Value won', 'Last order', 'Last listing', 'Campaign'], ...people.map((p) => [p.c.name, p.c.phone, p.c.email, String(p.list.length), String(p.won.length), String(p.won.reduce((n, o) => n + o.amount, 0)), p.last.created.slice(0, 10), p.last.source.listingTitle, p.last.source.campaign])]
    const blob = new Blob([rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'marketplace-customers.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return <>
    <div className="mc-toolbar two"><label className="mc-find"><Search size={16} /><input type="search" aria-label="Search customers" placeholder="Search name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <button className="ds-btn" onClick={exportCsv}><Download size={15} />Export CSV</button></div>
    <div className="mc-table"><table><thead><tr><th>Customer</th><th>Contact</th><th className="r">Orders</th><th className="r">Won</th><th className="r">Value won</th><th>Latest</th><th>Came from</th></tr></thead>
      <tbody>{shown.map((p) => <tr key={p.c.phone + p.c.email} onClick={() => open(p.last)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') open(p.last) }}>
        <td><b>{p.c.name}</b>{p.list.length > 1 && <span className="mc-kind">repeat</span>}</td><td>{p.c.phone}<small>{p.c.email}</small></td>
        <td className="r">{p.list.length}</td><td className="r">{p.won.length}</td><td className="r">{p.won.length ? cash(p.last.currency, p.won.reduce((n, o) => n + o.amount, 0)) : '—'}</td>
        <td>{p.last.ref} <Tag s={p.last.status} /><small>{p.last.source.listingTitle}</small></td><td>{p.last.source.campaign}<small>{p.last.source.device}</small></td></tr>)}</tbody></table>
      {!shown.length && <p className="mc-empty">No customers yet.</p>}</div>
  </>
}

// =====================================================================
// Performance
// =====================================================================
function Bars({ title, rows }: { title: string; rows: [string, number, string?][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n))
  return <section className="mc-block"><h3>{title}</h3><ul className="mc-bars">{rows.map(([k, n, note]) => <li key={k}><span>{k}</span><i><b style={{ width: `${(n / max) * 100}%` }} /></i><em>{note ?? n}</em></li>)}</ul></section>
}
function Performance({ orders, listings, cur }: { orders: Order[]; listings: ChannelListing[]; cur: string }) {
  const count = (key: (o: Order) => string) => { const m = new Map<string, number>(); orders.forEach((o) => m.set(key(o), (m.get(key(o)) ?? 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]) }
  const funnel: [string, number][] = [['Views', listings.reduce((n, l) => n + l.views, 0)], ['Orders', orders.length], ['Contacted+', orders.filter((o) => o.status !== 'New' && o.status !== 'Cancelled').length], ['Confirmed+', orders.filter((o) => o.status === 'Confirmed' || o.status === 'Converted').length], ['Converted', orders.filter((o) => o.status === 'Converted').length]]
  return <div className="mc-perf">
    <section className="mc-block wide"><h3>Funnel</h3><div className="mc-funnel">{funnel.map(([k, n], i) => <div key={k}><b>{n.toLocaleString()}</b><span>{k}</span>{i > 0 && <small>{funnel[i - 1]![1] ? Math.round((n / funnel[i - 1]![1]) * 100) : 0}% of previous</small>}</div>)}</div></section>
    <section className="mc-block wide"><h3>By listing</h3><div className="mc-table flat"><table><thead><tr><th>Listing</th><th>Source in ERP</th><th className="r">Views</th><th className="r">Orders</th><th className="r">View → order</th><th className="r">Converted</th><th className="r">Revenue won</th></tr></thead>
      <tbody>{listings.map((l) => { const m = orders.filter((o) => o.listing === l.id); const won = m.filter((o) => o.status === 'Converted' || o.status === 'Confirmed'); return <tr key={l.id}><td><b>{l.title}</b> <Tag s={l.status} /></td><td>{sourceLabel(l)}<small>{l.source.building}</small></td><td className="r">{l.views.toLocaleString()}</td><td className="r">{m.length}</td><td className="r">{l.views ? ((m.length / l.views) * 100).toFixed(1) : 0}%</td><td className="r">{m.filter((o) => o.status === 'Converted').length}</td><td className="r">{won.length ? cash(cur, won.reduce((n, o) => n + o.amount, 0)) : '—'}</td></tr> })}</tbody></table></div></section>
    <Bars title="Where orders come from" rows={count((o) => o.source.campaign)} />
    <Bars title="Order types" rows={count((o) => o.kind)} />
    <Bars title="Devices" rows={count((o) => o.source.device)} />
    <Bars title="Outcome" rows={orderStatuses.map((st) => [st, orders.filter((o) => o.status === st).length] as [string, number])} />
  </div>
}

// =====================================================================
// Connection to the marketplace
// =====================================================================
function ConnectionView({ ws, hotel, editable, who, listings, run }: { ws: string; hotel: boolean; editable: boolean; who: string; listings: ChannelListing[]; run: (fn: () => unknown, done?: string) => boolean }) {
  const c = connectionOf(ws)
  const w = workspaceOf(ws)
  const ui = useUI()
  const live = listings.filter(isPublic)
  const [notify, setNotify] = useState(c.notify)
  const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="mc-setting"><span>{label}</span><div>{children}</div></div>
  return <div className="mc-conn">
    <section className={`mc-block mc-status ${c.suspended ? 'bad' : c.connected ? 'good' : ''}`}>
      <span className="mc-dot" />
      <div><b>{c.suspended ? 'Suspended by the platform' : c.connected ? 'Connected to the Qynesis marketplace' : 'Disconnected'}</b>
        <small>{c.suspended ? `${c.suspended.reason} · by ${c.suspended.by} · contact Qynesis support` : `${w?.organization} · ${live.length} live listing${live.length === 1 ? '' : 's'} · orders arrive here in real time`}</small></div>
      {editable && !c.suspended && <button className="ds-btn" onClick={() => { if (c.connected && !confirm('Disconnect? All your listings will be hidden from the marketplace until you reconnect.')) return; run(() => setConnection(ws, { connected: !c.connected }, who, c.connected ? 'Disconnected from the marketplace' : 'Connected to the marketplace'), c.connected ? 'Disconnected — listings hidden' : 'Connected — live listings are visible') }}>{c.connected ? 'Disconnect' : 'Connect'}</button>}
    </section>
    <section className="mc-block"><h3>How orders flow</h3>
      <ol className="mc-flow">
        <li><Store size={16} /><b>Publish</b><small>{hotel ? 'Room types from your Rooms page' : 'Units from your building twin'}</small></li>
        <li><Users size={16} /><b>Customer orders</b><small>{hotel ? 'Booking with dates & guests' : 'Application, offer or viewing'}</small></li>
        <li><Link2 size={16} /><b>Arrives here</b><small>With its listing, {hotel ? 'room type' : 'unit'} and campaign</small></li>
        <li><CheckCircle2 size={16} /><b>Process</b><small>{hotel ? 'Reserve a room at the front desk' : 'Pipeline, calendar or deposit invoice'}</small></li>
      </ol>
    </section>
    <section className="mc-block"><h3>Settings</h3>
      <Row label="Reply target"><select className="ds-input" disabled={!editable} value={c.responseHours} onChange={(e) => run(() => setConnection(ws, { responseHours: Number(e.target.value) }, who), 'Reply target saved')}>{[1, 2, 4, 6, 12, 24].map((h) => <option key={h} value={h}>Within {h} hour{h > 1 ? 's' : ''}</option>)}</select></Row>
      {hotel && <Row label="Auto-confirm instant bookings"><span className="mc-toggle"><Toggle checked={c.autoConfirm} onChange={(v) => { if (editable) run(() => setConnection(ws, { autoConfirm: v }, who, v ? 'Turned on marketplace auto-confirm' : 'Turned off marketplace auto-confirm'), v ? 'Instant bookings will go straight to the front desk' : 'Bookings will wait for staff') }} label="Auto-confirm instant bookings" /><small>Free rooms are reserved straight away for listings with instant booking</small></span></Row>}
      <Row label="New-order alerts to"><div className="mc-row"><input className="ds-input" type="email" disabled={!editable} value={notify} onChange={(e) => setNotify(e.target.value)} /><button className="ds-btn sm" disabled={!editable || notify === c.notify} onClick={() => run(() => setConnection(ws, { notify }, who), 'Alert email saved')}>Save</button></div></Row>
    </section>
    <section className="mc-block"><h3>Share your listings</h3>
      <ul className="mc-share">{live.map((l) => { const url = location.origin + '/marketplace/listing/ch-' + l.id; return <li key={l.id}><span><b>{l.title}</b><small>{url}</small></span><button className="ds-btn sm" onClick={() => { void navigator.clipboard?.writeText(url + '?utm=direct'); ui.toast('Link copied') }}><Copy size={14} />Copy</button></li> })}
        {!live.length && <li className="mc-empty">No live listings to share yet.</li>}</ul>
    </section>
  </div>
}

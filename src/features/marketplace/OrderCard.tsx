import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BadgeCheck, CheckCircle2, Zap } from 'lucide-react'
import { dateAfter } from './availability'
import { connectionOf, countView, currencyOf, freeRooms, listingById, ordersOf, placeOrder, quote, workspaceOf, type MarketItem, type Order } from './channel'
import { localDate } from '../hotel/stays'
import './requests/requests.css'
import './order.css'

const MINE = 'qynesis:mkt-mine'
const mine = (): string[] => { try { const v = JSON.parse(localStorage.getItem(MINE) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }

/** Order form for listings that come straight from a hotel or property ERP on Qynesis. */
export function OrderCard({ item }: { item: MarketItem }) {
  const meta = item.channel!
  const l = listingById(meta.listing)
  const w = workspaceOf(meta.ws)
  const [params] = useSearchParams()
  const today = localDate(w?.zone ?? 'Asia/Dhaka')
  const arrival = params.get('in') ?? ''
  const first = arrival >= today ? arrival : today
  const [start, setStart] = useState(first)
  const [end, setEnd] = useState(params.get('out') || dateAfter(first))
  const [guests, setGuests] = useState(1)
  const [term, setTerm] = useState(l?.minTerm ?? 1)
  const [offer, setOffer] = useState(0)
  const [viewing, setViewing] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '', note: '' })
  const [error, setError] = useState('')
  const [placed, setPlaced] = useState<Order>()
  const [history, setHistory] = useState(mine)
  useEffect(() => {
    const k = 'qynesis:viewed:' + meta.listing
    if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); countView(meta.listing) }
  }, [meta.listing])
  const stay = l?.intent === 'Stay'
  const free = useMemo(() => l && stay && end > start ? freeRooms(l, start, end, guests).length : 0, [l, stay, start, end, guests])
  const yours = useMemo(() => { const all = ordersOf(meta.ws); return history.map((id) => all.find((o) => o.id === id)).filter((o): o is Order => !!o && o.listing === meta.listing) }, [history, meta, placed]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!l || !w) return <div className="rq-card"><b>This listing is no longer available.</b></div>
  const cur = currencyOf(l.ws)
  const total = quote(l, { viewing, start, end, term, offer })
  const unit = stay ? 'night' : l.intent === 'Lease' ? 'year' : 'month'
  const count = stay ? Math.max(0, (Date.parse(end) - Date.parse(start)) / 86400000) : term
  const caption = viewing ? 'Request viewing' : stay ? (l.instant && connectionOf(l.ws).autoConfirm ? 'Book instantly' : 'Request to book') : l.intent === 'Sale' ? 'Send offer' : l.intent === 'Lease' ? 'Request lease' : 'Apply to rent'

  function submit() {
    setError('')
    try {
      const o = placeOrder({ listing: l!.id, viewing, start, end, guests, term, offer, ...form, campaign: params.get('utm') ?? undefined })
      const ids = [o.id, ...mine()].slice(0, 30)
      localStorage.setItem(MINE, JSON.stringify(ids))
      setHistory(ids); setPlaced(o)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not send your request.') }
  }

  if (placed) return <div className="rq-card mk-done">
    <CheckCircle2 size={30} />
    <b>{placed.status === 'Converted' ? 'Booked — room ' + placed.assigned + ' is yours' : 'Request sent to ' + w.organization}</b>
    <small>Reference <strong>{placed.ref}</strong> · {placed.kind}{placed.amount ? ' · ' + cur + ' ' + placed.amount.toLocaleString('en-US') : ''}</small>
    <small>{placed.status === 'Converted' ? 'Your reservation is confirmed at the front desk. You will pay at the hotel.' : `They usually reply within ${connectionOf(l.ws).responseHours} hours by phone${placed.customer.email ? ' or email' : ''}. Nothing is charged now.`}</small>
    <button onClick={() => { setPlaced(undefined); setForm({ ...form, note: '' }) }}>Make another request</button>
  </div>

  return <div className="rq-card">
    <p className="mk-direct"><BadgeCheck size={16} /><span>Direct from <b>{w.organization}</b> · managed on Qynesis ERP</span></p>
    {!stay && <div className="rq-line"><button aria-pressed={!viewing} onClick={() => setViewing(false)}>{l.intent === 'Sale' ? 'Buy' : l.intent}</button><button aria-pressed={viewing} onClick={() => setViewing(true)}>Book viewing</button></div>}
    <div className="rq-price"><strong>{viewing ? item.price : cur + ' ' + total.toLocaleString('en-US')}</strong>{!viewing && l.intent !== 'Sale' && count > 0 && ` for ${count} ${unit}${count === 1 ? '' : 's'}`}</div>
    <div className="rq-dates">
      <label>{viewing ? 'Viewing date' : stay ? 'Check-in' : l.intent === 'Sale' ? 'Target date' : 'Move-in'}<input type="date" min={today} value={start} onChange={(e) => { setStart(e.target.value); if (e.target.value && end <= e.target.value) setEnd(dateAfter(e.target.value)) }} /></label>
      {stay && <><label>Check-out<input type="date" min={start ? dateAfter(start) : today} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <label>Guests<select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>{Array.from({ length: Math.max(1, l.capacity) }, (_, i) => <option key={i} value={i + 1}>{i + 1} guest{i ? 's' : ''}</option>)}</select></label></>}
      {!stay && !viewing && l.intent !== 'Sale' && <label>{l.intent === 'Lease' ? 'Years' : 'Months'}<select value={term} onChange={(e) => setTerm(Number(e.target.value))}>{Array.from({ length: l.intent === 'Lease' ? 10 : 36 }, (_, i) => i + 1).filter((n) => n >= l.minTerm).map((n) => <option key={n}>{n}</option>)}</select></label>}
      {l.intent === 'Sale' && !viewing && <label>Your offer ({cur})<input type="number" min={0} placeholder={String(l.price)} value={offer || ''} onChange={(e) => setOffer(Number(e.target.value))} /></label>}
    </div>
    {stay && <small className={free ? 'mk-free' : 'mk-full'}>{end <= start ? 'Choose a check-out after check-in.' : free ? <>{l.instant && <Zap size={13} />}{free} room{free === 1 ? '' : 's'} left for these dates</> : 'Sold out for these dates — try other dates.'}</small>}
    <div className="rq-form mk-contact">
      <label>Full name<input autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label>Phone<input type="tel" autoComplete="tel" placeholder={'e.g. ' + ({ BD: '+880 17', UAE: '+971 50', SA: '+966 55', US: '+1 212' } as const)[w.country] + ' …'} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
      <label>Email (optional)<input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
      <label>Message (optional)<input maxLength={300} placeholder={stay ? 'Arrival time, special requests…' : 'When can you view? Any questions?'} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
    </div>
    <button className="rq-main" disabled={stay && !viewing && !free} onClick={submit}>{caption}</button>
    <small>{w.organization} confirms every request. You won’t be charged now. Demo — use fictional details.</small>
    {error && <p role="alert" className="mk-error">{error}</p>}
    {yours.length > 0 && <div className="mk-mine"><b>Your requests here</b>{yours.map((o) => <span key={o.id}>{o.ref} · {o.kind} · <em className={o.status.toLowerCase()}>{o.status === 'Converted' ? (o.assigned ? 'Booked · room ' + o.assigned : 'Accepted') : o.status}</em></span>)}</div>}
  </div>
}

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowUpRight, Ban, Building2, Download, Hotel, Link2, RotateCcw, ShieldAlert, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Modal, useUI } from '../design/kit'
import type { Account } from '../session/accounts'
import { countries } from '../session/workspaces'
import {
  blockedReason, connectionOf, isPublic, listingsOf, onChannelChange, ordersOf, priceLabel, setConnection, sourceLabel, stats, takeDown, type Order,
} from '../marketplace/channel'
import { Tag, ago } from '../marketplace/crm/ChannelCrm'
import type { Entry } from './directory'
import '../marketplace/crm/crm.css'

const cash = (cur: string, n: number) => cur + ' ' + Math.round(n).toLocaleString('en-US')

/** App-owner view of the marketplace connection of every ERP workspace. */
export function ErpMarketplace({ list, owner, account }: { list: Entry[]; owner: boolean; account: Account }) {
  const ui = useUI()
  const [tick, setTick] = useState(0)
  useEffect(() => onChannelChange(() => setTick((n) => n + 1)), [])
  const rows = useMemo(() => list.filter((e) => e.control.status !== 'Deleted').map((e) => {
    const listings = listingsOf(e.ws.id), orders = ordersOf(e.ws.id)
    return { e, listings, orders, conn: connectionOf(e.ws.id), blocked: blockedReason(e.ws.id), s: stats(orders), cur: countries[e.ws.country].currency }
  }), [list, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<string | null>(null)
  const current = rows.find((r) => r.e.ws.id === open)
  const all = rows.flatMap((r) => r.orders)
  const total = stats(all)
  const month = all.filter((o) => Date.now() - Date.parse(o.created) < 30 * 86400000)

  function suspend(id: string, org: string, on: boolean) {
    if (!owner) return
    const reason = on ? prompt(`Why suspend ${org} from the marketplace? The workspace will see this.`)?.trim() : ''
    if (on && !reason) { ui.toast('A reason is required to suspend'); return }
    setConnection(id, { suspended: on ? { reason: reason!, by: account.name, at: new Date().toISOString() } : undefined }, account.name,
      on ? `Suspended ${org} from the marketplace · ${reason}` : `Restored ${org} on the marketplace`)
    ui.toast(on ? `${org} suspended — listings hidden` : `${org} restored on the marketplace`)
  }
  function exportCsv() {
    const lines = [['Reference', 'Received', 'Workspace', 'Type', 'Customer', 'Channel', 'Building / hotel', 'Room type / unit', 'Room', 'Listing', 'Campaign', 'Amount', 'Currency', 'Status'],
      ...all.map((o) => [o.ref, o.created, o.source.org, o.kind, o.customer.name, o.source.channel, o.source.building, o.source.item, o.assigned ?? '', o.source.listingTitle, o.source.campaign, String(o.amount), o.currency, o.status])]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([lines.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' }))
    a.download = 'marketplace-orders.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }

  return <>
    <div className="mc-kpis">
      <article><span>Connected ERPs</span><b>{rows.filter((r) => !r.blocked).length}<i>/{rows.length}</i></b><small>{rows.filter((r) => r.conn.suspended).length} suspended by the platform</small></article>
      <article><span>Live listings</span><b>{rows.reduce((n, r) => n + r.listings.filter(isPublic).length, 0)}</b><small>{rows.reduce((n, r) => n + r.listings.length, 0)} in total · {rows.reduce((n, r) => n + r.listings.filter((l) => l.takenDown).length, 0)} taken down</small></article>
      <article className={total.fresh ? 'hot' : ''}><span>Waiting for reply</span><b>{total.fresh}</b><small>new orders across all ERPs</small></article>
      <article><span>Orders · 30 days</span><b>{month.length}</b><small>{all.length} all time</small></article>
      <article><span>Conversion</span><b>{total.conversion}%</b><small>of closed orders</small></article>
      <article className="dark"><span>Hotels · property</span><b>{rows.filter((r) => r.e.ws.service === 'hotel').length}<i> · {rows.filter((r) => r.e.ws.service === 'property').length}</i></b><small>selling on the marketplace</small></article>
    </div>

    <div className="mc-table"><table>
      <thead><tr><th>Workspace</th><th>Marketplace</th><th className="r">Listings</th><th className="r">Orders</th><th className="r">New</th><th className="r">Won</th><th className="r">Conversion</th><th>Last order</th><th /></tr></thead>
      <tbody>{rows.map(({ e, listings, orders, conn, blocked, s, cur }) => {
        const Icon = e.ws.service === 'hotel' ? Hotel : Building2
        return <tr key={e.ws.id} onClick={() => setOpen(e.ws.id)} tabIndex={0} onKeyDown={(k) => { if (k.key === 'Enter') setOpen(e.ws.id) }}>
          <td><b><Icon size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{e.ws.organization}</b><small>{e.ws.service === 'hotel' ? 'Hotel' : 'Property'} · {countries[e.ws.country].name}</small></td>
          <td>{conn.suspended ? <span className="mc-tag red">Suspended</span> : blocked ? <span className="mc-tag amber">Hidden</span> : <span className="mc-tag green">Connected</span>}<small>{conn.suspended?.reason ?? blocked ?? `${conn.autoConfirm ? 'Auto-confirm on · ' : ''}reply in ${conn.responseHours}h`}</small></td>
          <td className="r">{listings.filter(isPublic).length}<small>of {listings.length}</small></td>
          <td className="r">{orders.length}</td>
          <td className="r">{s.fresh ? <b>{s.fresh}</b> : '—'}</td>
          <td className="r">{s.won ? cash(cur, s.value) : '—'}</td>
          <td className="r">{s.conversion}%</td>
          <td>{orders[0] ? ago(orders[0].created) : '—'}<small>{orders[0]?.ref}</small></td>
          <td className="r" onClick={(k) => k.stopPropagation()}>{owner && (conn.suspended
            ? <button className="ds-btn sm soft" onClick={() => suspend(e.ws.id, e.ws.organization, false)}><RotateCcw size={13} />Restore</button>
            : <button className="ds-btn sm soft" onClick={() => suspend(e.ws.id, e.ws.organization, true)}><Ban size={13} />Suspend</button>)}</td>
        </tr>
      })}</tbody></table>
      {!rows.length && <p className="mc-empty">No workspaces match.</p>}
    </div>

    <section className="mc-block" style={{ marginTop: 14 }}>
      <h3><Link2 size={15} />Latest orders across every ERP<button className="ds-btn sm" style={{ marginLeft: 'auto' }} onClick={exportCsv}><Download size={14} />Export all</button></h3>
      <OrderRows orders={all.sort((a, b) => b.created.localeCompare(a.created)).slice(0, 12)} showOrg />
    </section>

    {current && <Modal wide title={current.e.ws.organization} icon={<Store size={18} />} context={`Marketplace · ${current.e.ws.service === 'hotel' ? 'Hotel' : 'Property'} · ${countries[current.e.ws.country].name}`} onClose={() => setOpen(null)}>
      {current.blocked && <div className="mc-banner bad"><AlertTriangle size={16} /><span>{current.blocked}</span></div>}
      <div className="mc-listings">{current.listings.map((l) => <article key={l.id} className={`mc-listing ${l.takenDown ? 'down' : ''}`}>
        <div className="mc-photo"><img src={l.photos[0] ?? '/region-4.webp'} alt="" /><Tag s={l.status} /></div>
        <div className="mc-listing-body"><b>{l.title}</b><span className="mc-price">{priceLabel(l)}</span><small className="mc-src"><Link2 size={13} />{sourceLabel(l)} · {l.source.building}</small>
          {l.takenDown && <p className="mc-down"><ShieldAlert size={13} />Taken down: {l.takenDown.reason}</p>}
          <dl><div><dt>Views</dt><dd>{l.views}</dd></div><div><dt>Orders</dt><dd>{current.orders.filter((o) => o.listing === l.id).length}</dd></div><div><dt>Photos</dt><dd>{l.photos.length}</dd></div><div><dt>Updated</dt><dd>{ago(l.updated)}</dd></div></dl></div>
        <footer>{isPublic(l) && <Link className="ds-btn sm soft" to={'/marketplace/listing/ch-' + l.id} target="_blank"><ArrowUpRight size={13} />View</Link>}
          {owner && (l.takenDown ? <button className="ds-btn sm" onClick={() => { takeDown(l.id, null, account.name); ui.toast('Listing restored') }}><RotateCcw size={13} />Restore listing</button>
            : <button className="ds-btn sm" onClick={() => { const r = prompt(`Why take down “${l.title}”? The workspace will see this.`)?.trim(); if (!r) { ui.toast('A reason is required'); return } takeDown(l.id, r, account.name); ui.toast('Listing taken down') }}><Ban size={13} />Take down</button>)}</footer>
      </article>)}{!current.listings.length && <p className="mc-empty">No listings yet.</p>}</div>
      <section className="mc-block" style={{ marginTop: 14 }}><h3>Orders and where they came from</h3><OrderRows orders={current.orders} /></section>
    </Modal>}
  </>
}

function OrderRows({ orders, showOrg }: { orders: Order[]; showOrg?: boolean }) {
  return <div className="mc-table flat"><table>
    <thead><tr><th>Reference</th>{showOrg && <th>Workspace</th>}<th>Customer</th><th>Source reference</th><th className="r">Amount</th><th>Status</th><th>Received</th></tr></thead>
    <tbody>{orders.map((o) => <tr key={o.id} style={{ cursor: 'default' }}>
      <td><b>{o.ref}</b>{o.sample && <span className="mc-sample">sample</span>}<small>{o.kind}</small></td>
      {showOrg && <td>{o.source.org}</td>}
      <td>{o.customer.name}<small>{o.customer.phone}</small></td>
      <td><span className="mc-chain">{o.source.channel} <i>›</i> {o.source.building} <i>›</i> {o.source.item}{o.assigned && <> <i>›</i> <b>Room {o.assigned}</b></>}</span><small>{o.source.listingTitle} · {o.source.campaign}</small></td>
      <td className="r">{o.amount ? cash(o.currency, o.amount) : '—'}</td>
      <td><Tag s={o.status} /></td>
      <td>{ago(o.created)}</td>
    </tr>)}</tbody></table>{!orders.length && <p className="mc-empty">No orders yet.</p>}</div>
}

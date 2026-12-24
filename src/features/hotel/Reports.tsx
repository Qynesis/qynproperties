import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Download, Info } from 'lucide-react'
import { useSession } from '../session/session'
import { countries } from '../session/workspaces'
import { downloadCsv } from '../../shared/lib/download'
import { Header, Segmented } from '../design/kit'
import { dayAfter, localDate } from './stays'
import { readDesk } from './overview'
import { roster } from './roster'
import { useHotelAccess, type FeatureKey } from './access'
import { AccessButton, Locked } from './AccessPanel'
import { bookingLedger, bucket, dailyStats, forecast, groupBy, inRange, leadTime, stayLength, totals, type Booking } from './history'
import { BarList, ComboChart, Donut, Heatmap, Histogram, Spark } from './charts'
import './hotel-pro.css'

const tabs: [string, FeatureKey][] = [['Overview', 'reports.kpis'], ['Revenue', 'reports.revenue'], ['Occupancy', 'reports.revenue'], ['Channels', 'reports.channels'], ['Pace & forecast', 'reports.pace'], ['Guests', 'reports.guests'], ['Operations', 'reports.operations']]
const ranges = { 'Last 7 days': 7, 'Last 30 days': 30, 'Last 90 days': 90 } as const
const OTA = ['Booking.com', 'Expedia']
const labourRate: Record<string, number> = { BD: 180, UAE: 38, SA: 34, US: 24 }

export default function Reports() {
  const hotel = useSession().account.workspace!
  const access = useHotelAccess(hotel.id)
  const currency = countries[hotel.country].currency
  const desk = useMemo(() => readDesk(hotel.id), [hotel.id])
  const today = localDate(hotel.zone)
  const ledger = useMemo(() => bookingLedger(desk, today, hotel.id), [desk, today, hotel.id])
  const supply = desk.rooms.filter((r) => r.state !== 'Blocked').length
  const visibleTabs = tabs.filter(([, key]) => access.on(key))
  const [tab, setTab] = useState(visibleTabs[0]?.[0] ?? 'Overview')
  const current = visibleTabs.some(([n]) => n === tab) ? tab : visibleTabs[0]?.[0] ?? ''
  const [range, setRange] = useState<keyof typeof ranges>('Last 30 days')
  const days = ranges[range]
  const from = dayAfter(today, -days)
  const stats = useMemo(() => dailyStats(ledger, supply, from, days), [ledger, supply, from, days])
  const prev = useMemo(() => dailyStats(ledger, supply, dayAfter(from, -days), days), [ledger, supply, from, days])
  const t = totals(stats), p = totals(prev)
  const period = inRange(ledger, from, today)
  const prevPeriod = inRange(ledger, dayAfter(from, -days), from)
  const showMoney = access.on('data.revenue')
  const canExport = access.on('data.export')
  const money = (n: number) => showMoney ? `${currency} ${Math.round(n).toLocaleString('en-US')}` : '—'
  const compact = (n: number) => showMoney ? `${currency} ${n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n)}` : '—'
  const pct = (n: number) => `${Math.round(n * 1000) / 10}%`
  const cancelRate = (list: Booking[]) => list.length ? list.filter((b) => b.status === 'Cancelled').length / list.length : 0
  const avg = (list: number[]) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0
  const sold = period.filter((b) => b.status !== 'Cancelled' && b.status !== 'No-show')
  const prevSold = prevPeriod.filter((b) => b.status !== 'Cancelled' && b.status !== 'No-show')

  const kpis = [
    { label: 'Occupancy', value: pct(t.occ), now: t.occ, before: p.occ, spark: stats.map((d) => d.occ), money: false },
    { label: 'ADR', value: money(t.adr), now: t.adr, before: p.adr, spark: stats.map((d) => d.adr), money: true, hint: 'Average daily rate · revenue ÷ room nights sold' },
    { label: 'RevPAR', value: money(t.revpar), now: t.revpar, before: p.revpar, spark: stats.map((d) => d.revpar), money: true, hint: 'Revenue per available room' },
    { label: 'Room revenue', value: compact(t.revenue), now: t.revenue, before: p.revenue, spark: stats.map((d) => d.revenue), money: true },
    { label: 'Room nights sold', value: t.roomNights.toLocaleString(), now: t.roomNights, before: p.roomNights, spark: stats.map((d) => d.sold), money: false },
    { label: 'Avg length of stay', value: `${avg(sold.map(stayLength)).toFixed(1)} nights`, now: avg(sold.map(stayLength)), before: avg(prevSold.map(stayLength)), spark: [], money: false },
    { label: 'Cancellation rate', value: pct(cancelRate(period)), now: cancelRate(period), before: cancelRate(prevPeriod), spark: [], money: false, inverse: true },
    { label: 'Avg booking lead time', value: `${Math.round(avg(sold.map(leadTime)))} days`, now: avg(sold.map(leadTime)), before: avg(prevSold.map(leadTime)), spark: [], money: false },
  ]
  const byChannel = groupBy(period, (b) => b.channel)
  const bySegment = groupBy(period, (b) => b.segment)
  const byType = groupBy(period, (b) => b.type)
  const typeSupply = (type: string) => desk.rooms.filter((r) => r.type === type && r.state !== 'Blocked').length * days

  // pace & forecast (next 30 nights): only real reservations are "on the books"; forecast uses same-weekday history
  const future = useMemo(() => forecast(dailyStats(ledger, supply, dayAfter(today, -56), 56), dailyStats(ledger.filter((b) => !b.sample), supply, today, 30)), [ledger, supply, today])
  const pickup = ledger.filter((b) => !b.sample && b.booked >= dayAfter(today, -7))

  const staff = roster(hotel.id, today)
  const hours = staff.reduce((a, s) => { const [sh, sm] = s.start.split(':').map(Number); const [eh, em] = s.end.split(':').map(Number); let h = ((eh! * 60 + em!) - (sh! * 60 + sm!)) / 60; if (h <= 0) h += 24; return a + h }, 0)
  const occToday = stats[stats.length - 1]?.sold || desk.stays.filter((s) => s.status === 'In house').length || 1
  const labour = hours * (labourRate[hotel.country] ?? 25)

  function exportTab() {
    const rows: string[][] = current === 'Channels' ? [['Channel', 'Bookings', 'Room nights', 'Revenue', 'Cancelled'], ...byChannel.map((c) => [c.name, String(c.count), String(c.nights), String(Math.round(c.revenue)), String(c.cancelled)])]
      : current === 'Pace & forecast' ? [['Date', 'On the books', 'Forecast occupancy', 'Forecast revenue'], ...future.map((d) => [d.date, String(d.sold), pct(d.forecastOcc), String(d.forecastRevenue)])]
        : [['Date', 'Rooms available', 'Rooms sold', 'Occupancy', `ADR (${currency})`, `RevPAR (${currency})`, `Revenue (${currency})`], ...stats.map((d) => [d.date, String(d.supply), String(d.sold), pct(d.occ), d.adr.toFixed(0), d.revpar.toFixed(0), d.revenue.toFixed(0)])]
    downloadCsv(`${hotel.organization.toLowerCase().replace(/\W+/g, '-')}-${current.toLowerCase().replace(/\W+/g, '-')}-${range.toLowerCase().replace(/\W+/g, '-')}`, rows)
  }

  const delta = (now: number, before: number, inverse = false) => {
    if (!before) return null
    const d = (now - before) / before
    const good = inverse ? d <= 0 : d >= 0
    return <span className={`hp-delta ${good ? 'good' : 'bad'}`}>{d >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(d * 100).toFixed(1)}%</span>
  }

  return <div className="ds-page hp">
    <Header eyebrow={`${hotel.organization} · ${countries[hotel.country].name}`} title="Reports & analytics" description="Revenue, occupancy, channels, pace and guests — industry-standard hotel KPIs with period comparison"
      tabs={visibleTabs.map(([name]) => name)} tab={current} onTab={setTab}
      actions={<><AccessButton hotelId={hotel.id} hotelName={hotel.organization} />{canExport && <button className="ds-btn dark" onClick={exportTab}><Download size={16} />Export CSV</button>}</>} />
    <div className="hp-bar">
      {tab !== 'Pace & forecast' && <Segmented items={Object.keys(ranges)} value={range} onChange={(v) => setRange(v as keyof typeof ranges)} label="Date range" />}
      <span className="hp-note"><Info size={14} />Compared with the previous {current === 'Pace & forecast' ? 'period' : `${days} days`} · {supply} sellable rooms · older nights include sample history for the demo{!showMoney && ' · revenue hidden by superadmin'}</span>
    </div>
    {!visibleTabs.length && <Locked label="Reporting" />}

    {current === 'Overview' && access.on('reports.kpis') && <>
      <div className="hp-kpis">{kpis.map((k, i) => <article key={k.label} className="hp-kpi" style={{ animationDelay: `${i * 50}ms` }} title={k.hint}>
        <span>{k.label}</span><b>{k.money && !showMoney ? '—' : k.value}</b>
        <div className="hp-kpi-foot">{!(k.money && !showMoney) && delta(k.now, k.before, k.inverse)}<small>vs previous</small>{k.spark.length > 1 && !(k.money && !showMoney) && <Spark values={k.spark} color={i % 2 ? '#22a559' : '#2f7cf6'} />}</div>
      </article>)}</div>
      <section className="hp-card wide"><header><h2>Revenue & occupancy</h2><small>{range}</small></header>
        <ComboChart data={stats} bar={(i) => showMoney ? stats[i]!.revenue : stats[i]!.sold} line={(i) => stats[i]!.occ} barLabel={showMoney ? 'Room revenue' : 'Rooms sold'} lineLabel="Occupancy" format={showMoney ? money : (n) => `${n} rooms`} /></section>
      <div className="hp-grid2">
        <section className="hp-card"><header><h2>Revenue by channel</h2></header><Donut items={byChannel.map((c) => ({ name: c.name, value: showMoney ? c.revenue : c.nights }))} center={showMoney ? compact(t.revenue) : `${t.roomNights}`} sub={showMoney ? 'revenue' : 'room nights'} /></section>
        <section className="hp-card"><header><h2>Room type performance</h2><small>RevPAR</small></header><BarList items={byType.map((r) => ({ name: r.name, value: typeSupply(r.name) ? r.revenue / typeSupply(r.name) : 0, note: `${r.nights} nights · ${pct(typeSupply(r.name) ? r.nights / typeSupply(r.name) : 0)} occupancy` }))} format={money} /></section>
      </div>
    </>}

    {current === 'Revenue' && <>
      <section className="hp-card wide"><header><h2>ADR and RevPAR by day</h2><small>{range}</small></header>
        <ComboChart data={stats} bar={(i) => stats[i]!.adr} line={(i) => (stats[i]!.adr ? stats[i]!.revpar / stats[i]!.adr : 0)} barLabel="ADR" lineLabel="RevPAR as % of ADR (= occupancy)" format={money} /></section>
      <section className="hp-card"><header><h2>Room types</h2></header><div className="hp-table-wrap"><table className="hp-table"><thead><tr><th>Room type</th><th>Rooms</th><th>Nights sold</th><th>Occupancy</th><th>ADR</th><th>RevPAR</th><th>Revenue</th></tr></thead>
        <tbody>{byType.map((r) => { const s = typeSupply(r.name); return <tr key={r.name}><td><b>{r.name}</b></td><td>{desk.rooms.filter((x) => x.type === r.name).length}</td><td>{r.nights}</td><td><span className="hp-mini"><i style={{ width: pct(s ? r.nights / s : 0) }} /></span>{pct(s ? r.nights / s : 0)}</td><td>{money(r.nights ? r.revenue / r.nights : 0)}</td><td>{money(s ? r.revenue / s : 0)}</td><td><b>{money(r.revenue)}</b></td></tr> })}</tbody></table></div></section>
      <div className="hp-grid2">
        <section className="hp-card"><header><h2>ADR by day of week</h2></header><BarList items={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => { const list = stats.filter((s) => (new Date(s.date + 'T00:00:00Z').getUTCDay() + 6) % 7 === i); return { name: d, value: avg(list.map((s) => s.adr)), note: `${pct(avg(list.map((s) => s.occ)))} avg occupancy` } })} format={money} color="#2f7cf6" /></section>
        <section className="hp-card"><header><h2>Top bookings by value</h2></header><ul className="hp-rank">{[...sold].sort((a, b) => b.rate * stayLength(b) - a.rate * stayLength(a)).slice(0, 6).map((b, i) => <li key={b.id}><i>{i + 1}</i><span><b>{b.guest}</b><small>Room {b.room} · {b.start} · {stayLength(b)} nights · {b.channel}</small></span><b>{money(b.rate * stayLength(b))}</b></li>)}</ul></section>
      </div>
    </>}

    {current === 'Occupancy' && <>
      <section className="hp-card wide"><header><h2>Occupancy heatmap</h2><small>Last 90 days by weekday</small></header><Heatmap days={dailyStats(ledger, supply, dayAfter(today, -90), 90)} /></section>
      <div className="hp-grid2">
        <section className="hp-card"><header><h2>Arrivals per day</h2><small>{range}</small></header><ComboChart data={stats} bar={(i) => stats[i]!.arrivals} line={(i) => stats[i]!.occ} barLabel="Arrivals" lineLabel="Occupancy" format={(n) => `${n}`} /></section>
        <section className="hp-card"><header><h2>Occupancy by room type</h2></header><BarList items={byType.map((r) => ({ name: r.name, value: typeSupply(r.name) ? r.nights / typeSupply(r.name) : 0 }))} format={pct} color="#22a559" /></section>
      </div>
    </>}

    {current === 'Channels' && <>
      <div className="hp-grid2">
        <section className="hp-card"><header><h2>Channel mix</h2><small>by {showMoney ? 'revenue' : 'room nights'}</small></header><Donut items={byChannel.map((c) => ({ name: c.name, value: showMoney ? c.revenue : c.nights }))} center={`${byChannel.length}`} sub="channels" /></section>
        <section className="hp-card"><header><h2>Market segments</h2></header><Donut items={bySegment.map((c) => ({ name: c.name, value: c.nights }))} center={`${t.roomNights}`} sub="room nights" /></section>
      </div>
      <section className="hp-card"><header><h2>Channel performance</h2><small>OTA commission estimated at 15%</small></header><div className="hp-table-wrap"><table className="hp-table"><thead><tr><th>Channel</th><th>Bookings</th><th>Nights</th><th>ADR</th><th>Revenue</th><th>Commission</th><th>Net revenue</th><th>Cancelled</th></tr></thead>
        <tbody>{byChannel.map((c) => { const fee = OTA.includes(c.name) ? c.revenue * 0.15 : c.name === 'Agent' ? c.revenue * 0.08 : 0; return <tr key={c.name}><td><b>{c.name}</b></td><td>{c.count}</td><td>{c.nights}</td><td>{money(c.nights ? c.revenue / c.nights : 0)}</td><td>{money(c.revenue)}</td><td className="neg">{fee ? money(fee) : '—'}</td><td><b>{money(c.revenue - fee)}</b></td><td><span className={`hp-pill ${c.cancelled / c.count > 0.1 ? 'bad' : ''}`}>{pct(c.count ? c.cancelled / c.count : 0)}</span></td></tr> })}</tbody></table></div></section>
    </>}

    {current === 'Pace & forecast' && <>
      <div className="hp-kpis three">
        {[['On the books · next 30 nights', `${future.reduce((a, d) => a + d.sold, 0)} room nights`, `${pct(future.reduce((a, d) => a + d.occ, 0) / future.length)} average occupancy`],
          ['Forecast · next 30 nights', `${pct(future.reduce((a, d) => a + d.forecastOcc, 0) / future.length)} occupancy`, `${compact(future.reduce((a, d) => a + d.forecastRevenue, 0))} forecast revenue`],
          ['Pickup · last 7 days', `${pickup.length} new booking${pickup.length === 1 ? '' : 's'}`, `${pickup.reduce((a, b) => a + stayLength(b), 0)} room nights added`]].map(([l, v, s], i) =>
          <article key={l} className="hp-kpi" style={{ animationDelay: `${i * 60}ms` }}><span>{l}</span><b>{v}</b><small>{s}</small></article>)}
      </div>
      <section className="hp-card wide"><header><h2>Booking pace vs forecast</h2><small>Solid = on the books · light = forecast from the same weekday over the last 8 weeks</small></header>
        <ComboChart data={future} bar={(i) => future[i]!.sold} extra={(i) => Math.round(future[i]!.forecastOcc * supply)} line={(i) => future[i]!.forecastOcc} barLabel="Rooms on the books" lineLabel="Forecast occupancy" format={(n) => `${n} rooms`} /></section>
      <section className="hp-card"><header><h2>Next 7 nights</h2></header><div className="hp-table-wrap"><table className="hp-table"><thead><tr><th>Night</th><th>On the books</th><th>Available</th><th>Forecast</th><th>Forecast revenue</th><th>Advice</th></tr></thead>
        <tbody>{future.slice(0, 7).map((d) => <tr key={d.date}><td><b>{d.date}</b></td><td>{d.sold} / {d.supply}</td><td>{d.supply - d.sold}</td><td>{pct(d.forecastOcc)}</td><td>{money(d.forecastRevenue)}</td><td><span className={`hp-pill ${d.forecastOcc > 0.85 ? 'good' : d.forecastOcc < 0.5 ? 'bad' : ''}`}>{d.forecastOcc > 0.85 ? 'Raise rate' : d.forecastOcc < 0.5 ? 'Promote / discount' : 'Hold rate'}</span></td></tr>)}</tbody></table></div></section>
    </>}

    {current === 'Guests' && <>
      <div className="hp-kpis three">
        {[['Guests in period', `${sold.length}`, `${pct(sold.length ? sold.filter((b) => b.repeat).length / sold.length : 0)} repeat guests`], ['Average lead time', `${Math.round(avg(sold.map(leadTime)))} days`, `${pct(sold.length ? sold.filter((b) => leadTime(b) <= 1).length / sold.length : 0)} book within 24 h`], ['Average stay', `${avg(sold.map(stayLength)).toFixed(1)} nights`, `${pct(sold.length ? sold.filter((b) => stayLength(b) >= 5).length / sold.length : 0)} stay 5+ nights`]].map(([l, v, s], i) =>
          <article key={l} className="hp-kpi" style={{ animationDelay: `${i * 60}ms` }}><span>{l}</span><b>{v}</b><small>{s}</small></article>)}
      </div>
      <div className="hp-grid2">
        <section className="hp-card"><header><h2>Booking lead time</h2></header><Histogram items={bucket(sold.map(leadTime), [0, 1, 4, 8, 15, 31], ['Same day', '1–3 d', '4–7 d', '8–14 d', '15–30 d', '30+ d'])} /></section>
        <section className="hp-card"><header><h2>Length of stay</h2></header><Histogram items={bucket(sold.map(stayLength), [1, 2, 3, 4, 5, 7], ['1 night', '2', '3', '4', '5–6', '7+'])} color="#22a559" /></section>
        <section className="hp-card"><header><h2>Guest origin</h2></header><BarList items={groupBy(sold, (b) => b.origin).slice(0, 8).map((o) => ({ name: o.name, value: o.count }))} format={(n) => `${n} guests`} /></section>
        <section className="hp-card"><header><h2>Repeat & loyal guests</h2></header><ul className="hp-rank">{[...sold].filter((b) => b.repeat).slice(-6).reverse().map((b, i) => <li key={b.id}><i>{i + 1}</i><span><b>{b.guest}</b><small>{b.origin} · {b.channel} · last stay {b.start}</small></span><span className="hp-pill good">Repeat</span></li>)}</ul></section>
      </div>
    </>}

    {current === 'Operations' && <>
      <div className="hp-kpis three">
        {[['Staff hours today', `${hours.toFixed(1)} h`, `${staff.length} people on shift`], ['Labour cost today', money(labour), `${currency} ${labourRate[hotel.country] ?? 25}/h blended rate`], ['Cost per occupied room', money(labour / occToday), `${occToday} occupied room${occToday === 1 ? '' : 's'}`]].map(([l, v, s], i) =>
          <article key={l} className="hp-kpi" style={{ animationDelay: `${i * 60}ms` }}><span>{l}</span><b>{v}</b><small>{s}</small></article>)}
      </div>
      <div className="hp-grid2">
        <section className="hp-card"><header><h2>Housekeeping load · next 14 days</h2><small>Departures = rooms to turn</small></header><Histogram items={dailyStats(ledger.filter((b) => !b.sample), supply, today, 14).map((d) => ({ label: d.date.slice(8), count: d.departures }))} color="#f97316" /></section>
        <section className="hp-card"><header><h2>Staff hours by department</h2></header><BarList items={Object.entries(staff.reduce<Record<string, number>>((a, s) => { const [sh, sm] = s.start.split(':').map(Number); const [eh, em] = s.end.split(':').map(Number); let h = ((eh! * 60 + em!) - (sh! * 60 + sm!)) / 60; if (h <= 0) h += 24; a[s.role] = (a[s.role] ?? 0) + h; return a }, {})).map(([name, value]) => ({ name, value }))} format={(n) => `${n.toFixed(1)} h`} /></section>
      </div>
    </>}
  </div>
}

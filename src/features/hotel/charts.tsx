import { useState, type ReactNode } from 'react'

export const palette = ['#2f7cf6', '#22a559', '#f97316', '#8b5cf6', '#e64980', '#14b8a6', '#e3a008', '#64748b']
const fmtDay = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export function Spark({ values, color = '#2f7cf6' }: { values: number[]; color?: string }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1), min = Math.min(...values, 0)
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - ((v - min) / (max - min || 1)) * 26 - 2}`).join(' ')
  return <svg className="hp-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
}

/** Bars (e.g. revenue) with a line (e.g. occupancy %) on a second axis. Hover any day for the tooltip. */
export function ComboChart({ data, bar, line, barLabel, lineLabel, format, extra }: {
  data: { date: string }[]; bar: (i: number) => number; line: (i: number) => number; barLabel: string; lineLabel: string; format: (n: number) => string; extra?: (i: number) => number | undefined
}) {
  const [hover, setHover] = useState<number | null>(null)
  const n = data.length
  const max = Math.max(...data.map((_, i) => Math.max(bar(i), extra?.(i) ?? 0)), 1)
  const W = 100, H = 60, bw = W / n
  const linePts = data.map((_, i) => `${i * bw + bw / 2},${H - line(i) * H}`).join(' ')
  const h = hover
  return <div className="hp-combo">
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
      {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} className="hp-grid" />)}
      {data.map((_, i) => <rect key={i} className={`hp-col ${h === i ? 'on' : ''}`} x={i * bw + bw * 0.14} width={bw * 0.72} y={H - (bar(i) / max) * H} height={(bar(i) / max) * H} style={{ animationDelay: `${i * (600 / n)}ms` }} />)}
      {extra && data.map((_, i) => { const v = extra(i); return v === undefined ? null : <rect key={'f' + i} className="hp-col ghost" x={i * bw + bw * 0.14} width={bw * 0.72} y={H - (v / max) * H} height={(v / max) * H} /> })}
      <polyline className="hp-line" points={linePts} vectorEffect="non-scaling-stroke" />
      {data.map((_, i) => <rect key={'h' + i} x={i * bw} width={bw} y="0" height={H} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />)}
    </svg>
    <div className="hp-axis"><span>{fmtDay(data[0]!.date)}</span><span>{fmtDay(data[Math.floor(n / 2)]!.date)}</span><span>{fmtDay(data[n - 1]!.date)}</span></div>
    <div className="hp-legend"><span><i className="sq" />{barLabel}</span>{extra && <span><i className="sq ghost" />Forecast</span>}<span><i className="ln" />{lineLabel}</span></div>
    {h !== null && <div className="hp-tip" style={{ left: `${Math.min(86, Math.max(14, ((h + 0.5) / n) * 100))}%` }}><b>{fmtDay(data[h]!.date)}</b><span>{barLabel}: {format(bar(h))}</span>{extra?.(h) !== undefined && <span>Forecast: {format(extra(h)!)}</span>}<span>{lineLabel}: {Math.round(line(h) * 100)}%</span></div>}
  </div>
}

export function Donut({ items, center, sub }: { items: { name: string; value: number }[]; center: ReactNode; sub?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const total = items.reduce((a, b) => a + b.value, 0) || 1
  let acc = 0
  return <div className="hp-donut-wrap">
    <svg viewBox="0 0 42 42" className="hp-donut" role="img" aria-label={items.map((i) => `${i.name} ${Math.round((i.value / total) * 100)}%`).join(', ')}>
      <circle cx="21" cy="21" r="15.9" className="hp-donut-bg" />
      {items.map((it, i) => { const pct = (it.value / total) * 100; const el = <circle key={it.name} cx="21" cy="21" r="15.9" fill="none" stroke={palette[i % palette.length]} strokeWidth={hover === i ? 6.5 : 5}
        strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={25 - acc} className="hp-donut-seg" style={{ animationDelay: `${i * 90}ms` }} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />; acc += pct; return el })}
      <text x="21" y="20.5" className="hp-donut-c">{hover !== null ? `${Math.round((items[hover]!.value / total) * 100)}%` : center}</text>
      <text x="21" y="26" className="hp-donut-s">{hover !== null ? items[hover]!.name : sub}</text>
    </svg>
    <ul className="hp-keys">{items.map((it, i) => <li key={it.name} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className={hover === i ? 'on' : ''}><i style={{ background: palette[i % palette.length] }} />{it.name}<b>{Math.round((it.value / total) * 100)}%</b></li>)}</ul>
  </div>
}

export function BarList({ items, format, color }: { items: { name: string; value: number; note?: string }[]; format: (n: number) => string; color?: string }) {
  const max = Math.max(...items.map((i) => i.value), 1)
  return <ul className="hp-barlist">{items.map((it, i) => <li key={it.name}><div className="hp-barlist-top"><span>{it.name}</span><b>{format(it.value)}</b></div>
    <span className="hp-track"><i style={{ width: `${(it.value / max) * 100}%`, background: color ?? palette[i % palette.length], animationDelay: `${i * 70}ms` }} /></span>{it.note && <small>{it.note}</small>}</li>)}</ul>
}

/** Weeks × weekdays occupancy heatmap. */
export function Heatmap({ days }: { days: { date: string; occ: number }[] }) {
  const weeks: { date: string; occ: number }[][] = []
  days.forEach((d) => { const wd = (new Date(d.date + 'T00:00:00Z').getUTCDay() + 6) % 7; if (!weeks.length || wd === 0) weeks.push([]); weeks[weeks.length - 1]![wd] = d })
  return <div className="hp-heat">
    <div className="hp-heat-row head"><span />{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
    {weeks.map((w, wi) => <div className="hp-heat-row" key={wi}><span>{w.find(Boolean) ? fmtDay(w.find(Boolean)!.date) : ''}</span>
      {Array.from({ length: 7 }, (_, i) => { const d = w[i]; return <i key={i} title={d ? `${fmtDay(d.date)} · ${Math.round(d.occ * 100)}%` : ''} style={{ ['--a' as string]: d ? (0.08 + d.occ * 0.92).toFixed(2) : 0, animationDelay: `${(wi * 7 + i) * 8}ms` }} /> })}</div>)}
    <div className="hp-heat-scale"><span>0%</span><i /><span>100%</span></div>
  </div>
}

export function Histogram({ items, color = '#8b5cf6' }: { items: { label: string; count: number }[]; color?: string }) {
  const max = Math.max(...items.map((i) => i.count), 1), total = items.reduce((a, b) => a + b.count, 0) || 1
  return <div className="hp-hist">{items.map((it, i) => <div key={it.label} title={`${it.label}: ${it.count}`}><small>{Math.round((it.count / total) * 100)}%</small><i style={{ height: `${(it.count / max) * 100}%`, background: color, animationDelay: `${i * 60}ms` }} /><span>{it.label}</span></div>)}</div>
}

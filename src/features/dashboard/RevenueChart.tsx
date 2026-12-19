import { useId, useState } from 'react'
import { type Period } from './portfolio'

const months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const series = {
  'Dec 2026': [2.36, 2.94, 2.76, 3.48, 3.76, 4.24],
  'Nov 2026': [2.15, 2.36, 2.94, 2.76, 3.48, 3.76],
  'Oct 2026': [1.92, 2.15, 2.36, 2.94, 2.76, 3.48],
}
const goal = [1.68, 1.91, 2.07, 2.54, 2.51, 2.94, 3.17, 3.42]
const periodOffset = { 'Dec 2026': 2, 'Nov 2026': 1, 'Oct 2026': 0 }
const x = (index: number) => 56 + index * 68
const y = (value: number) => 170 - value * 30

function curve(values: number[]) {
  return values.map((value, index) => {
    if (!index) return 'M ' + x(index) + ' ' + y(value)
    const middle = x(index) - 34
    return 'C ' + middle + ' ' + y(values[index - 1]!) + ', ' + middle + ' ' + y(value) + ', ' + x(index) + ' ' + y(value)
  }).join(' ')
}

export function RevenueChart({ period, factor }: { period: Period; factor: number }) {
  const gradient = useId()
  const [hovered, setHovered] = useState<number | null>(null)
  const values = series[period].map((value) => value * factor)
  const selected = hovered ?? values.length - 1
  const offset = periodOffset[period]
  const monthLabels = months.slice(offset, offset + values.length)
  const targets = goal.slice(offset, offset + values.length).map((value) => value * factor)
  const actual = curve(values)

  return <div className="chart-host">
    <svg viewBox="0 0 420 202" role="group" aria-label="Six-month revenue chart in Bangladeshi taka">
      <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#c3c5cc" stopOpacity=".68" /><stop offset="1" stopColor="#ebebed" stopOpacity=".19" /></linearGradient></defs>
      {[0, 1, 2, 3, 4, 5].map((tick) => <g key={tick}><text x="0" y={y(tick) + 4}>{tick ? '৳' + tick + 'M' : '৳0'}</text><path d={'M 47 ' + y(tick) + ' H 410'} stroke="#eaebec" strokeDasharray={tick ? '3 4' : undefined} /></g>)}
      <path d={actual + ' L ' + x(5) + ' 170 H ' + x(0) + ' Z'} fill={'url(#' + gradient + ')'} />
      <path d={curve(targets)} stroke="#a4a4a6" fill="none" strokeWidth="1.5" strokeDasharray="5 5" />
      <path d={actual} stroke="#1d1d1f" strokeWidth="2.6" fill="none" />
      <path d={'M ' + x(selected) + ' ' + y(values[selected]!) + ' V 170'} stroke="#898b92" strokeDasharray="3 4" />
      <circle cx={x(selected)} cy={y(values[selected]!)} r="4.8" fill="#1d1d1f" stroke="white" strokeWidth="2" />
      {monthLabels.map((month, index) => <g key={month}><text x={x(index)} y="192" textAnchor="middle">{month}</text><rect x={x(index) - 18} y="18" width="36" height="155" fill="transparent" tabIndex={0} role="button" aria-pressed={selected === index} aria-label={month + ', ৳' + values[index]!.toFixed(2) + ' million'} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(index)} onBlur={() => setHovered(null)} onClick={() => setHovered(index)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setHovered(index) } }} /></g>)}
      {hovered !== null && <g pointerEvents="none"><rect x={Math.min(x(selected) - 25, 358)} y={y(values[selected]!) - 25} width="52" height="19" rx="5" fill="#1d1d1f" /><text className="chart-tooltip" x={Math.min(x(selected) + 1, 384)} y={y(values[selected]!) - 12} textAnchor="middle">{'৳' + values[selected]!.toFixed(2) + 'M'}</text></g>}
    </svg>
  </div>
}


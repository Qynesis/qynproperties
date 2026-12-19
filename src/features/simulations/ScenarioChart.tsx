import { useId } from 'react'
import { formatAmount } from '../records/recordData'
import type { projection } from './scenario'

type Point = ReturnType<typeof projection>[number]

export function ScenarioChart({ points, currency, selected }: { points: Point[]; currency: string; selected: number }) {
  const gradient = useId()
  const values = points.flatMap(({ base, net }) => [base, net])
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const targetStep = (high - low) / 5 || 1
  const magnitude = 10 ** Math.floor(Math.log10(targetStep))
  const step = magnitude * ([1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= targetStep) ?? 10)
  const lower = Math.floor(low / step) * step
  const upper = Math.max(lower + step, Math.ceil(high / step) * step)
  const left = 104
  const right = 680
  const top = 26
  const bottom = 208
  const x = (index: number) => left + (right - left) * index / (points.length - 1)
  const y = (value: number) => bottom - (bottom - top) * (value - lower) / (upper - lower)
  const path = (series: 'base' | 'net') => points.map((point, index) => (index ? 'L' : 'M') + x(index) + ' ' + y(point[series])).join(' ')
  const current = points[selected - 1]!
  const ticks = Array.from({ length: Math.round((upper - lower) / step) + 1 }, (_, index) => lower + index * step)
  return <svg className="scenario-chart" viewBox="0 0 704 245" role="img" aria-label={'Projected net cash versus baseline in ' + currency + '. Month ' + selected + ': ' + formatAmount(current.net, currency)}>
    <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#bec0c6" stopOpacity=".58" /><stop offset="1" stopColor="#e6e6e8" stopOpacity=".22" /></linearGradient></defs>
    {ticks.map((amount, index) => <g key={index}><line x1={left} x2={right} y1={y(amount)} y2={y(amount)} stroke="#e4e5e6" strokeDasharray="4 4" /><text x={left - 9} y={y(amount) + 4} textAnchor="end">{new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(amount / 100)}</text></g>)}
    <line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke="#d0d0d2" />
    <path d={path('net') + ' L' + right + ' ' + y(0) + ' L' + left + ' ' + y(0) + ' Z'} fill={'url(#' + gradient + ')'} />
    <path d={path('base')} fill="none" stroke="#808183" strokeWidth="2.5" strokeDasharray="7 6" />
    <path d={path('net')} fill="none" stroke="#1d1d1f" strokeWidth="3.5" strokeLinejoin="round" />
    <line x1={x(selected - 1)} x2={x(selected - 1)} y1={top} y2={bottom} stroke="#bfc0c3" />
    <circle cx={x(selected - 1)} cy={y(current.net)} r="6" fill="#1d1d1f" stroke="#fff" strokeWidth="2" />
    {points.map((point, index) => (points.length <= 6 || index % 2 === 0 || index === points.length - 1) && <text key={point.month} x={x(index)} y="232" textAnchor="middle">M{point.month}</text>)}
  </svg>
}

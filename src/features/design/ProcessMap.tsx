import type { LucideIcon } from 'lucide-react'
import { ArrowRight, CornerDownLeft, TriangleAlert } from 'lucide-react'
import { processColors, type StageColor } from './data'

export type Stage = { key: string; label: string; count: number; color: StageColor; hint?: string; avg?: string; icon?: LucideIcon; final?: boolean }
export type Loop = { from: string; to: string; label: string; color?: StageColor }

/** Colour-coded, left-to-right process map with live counts and loop-backs. */
export function ProcessMap({ stages, active, onSelect, loops = [], compact = false, unit = 'items' }: {
  stages: Stage[]; active?: string | null; onSelect?: (key: string | null) => void; loops?: Loop[]; compact?: boolean; unit?: string
}) {
  const total = stages.reduce((s, st) => s + st.count, 0) || 1
  const open = stages.filter((s) => !s.final)
  const bottleneck = open.length ? open.reduce((a, b) => (b.count > a.count ? b : a)) : null
  const label = (key: string) => stages.find((s) => s.key === key)?.label ?? key
  return <div className={`pm ${compact ? 'compact' : ''}`}>
    <div className="pm-share" aria-hidden="true">{stages.map((s) => s.count > 0 && <i key={s.key} style={{ width: `${(s.count / total) * 100}%`, background: processColors[s.color] }} title={`${s.label}: ${s.count}`} />)}</div>
    <ol className="pm-track">
      {stages.map((s, i) => {
        const Icon = s.icon
        const isActive = active === s.key
        const isNeck = bottleneck?.key === s.key && s.count > 1
        return <li key={s.key} className="pm-step" style={{ ['--c' as string]: processColors[s.color], animationDelay: `${i * 70}ms` }}>
          <button type="button" className={`pm-node ${isActive ? 'active' : ''} ${active && !isActive ? 'dim' : ''}`} aria-pressed={isActive} onClick={() => onSelect?.(isActive ? null : s.key)} disabled={!onSelect}>
            <span className="pm-head">{Icon && <span className="pm-icon"><Icon size={15} /></span>}<span className="pm-step-no">{i + 1}</span>{isNeck && <span className="pm-neck" title="Most items are waiting here"><TriangleAlert size={12} />Bottleneck</span>}</span>
            <strong className="pm-count">{s.count}</strong>
            <span className="pm-label">{s.label}</span>
            {!compact && s.hint && <small className="pm-hint">{s.hint}</small>}
            {!compact && s.avg && <small className="pm-avg">avg {s.avg}</small>}
          </button>
          {i < stages.length - 1 && <span className="pm-arrow" style={{ ['--c2' as string]: processColors[stages[i + 1]!.color] }}><i /><ArrowRight size={14} /></span>}
        </li>
      })}
    </ol>
    {loops.length > 0 && <div className="pm-loops">{loops.map((l) => <span key={l.label} className="pm-loop" style={{ ['--c' as string]: processColors[l.color ?? 'orange'] }}><CornerDownLeft size={13} />{label(l.from)} → {label(l.to)} · {l.label}</span>)}</div>}
    {onSelect && <p className="pm-help">{active ? <>Showing only <b>{label(active)}</b> {unit}. <button type="button" className="ds-link" onClick={() => onSelect(null)}>Show all</button></> : `Click a stage to filter the ${unit} below.`}</p>}
  </div>
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Crosshair, Maximize, Minus, Move, Plus } from 'lucide-react'
import './zoom.css'

const MIN = 0.5, MAX = 10
type View = { s: number; x: number; y: number }
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))

/**
 * Pan & zoom wrapper for the building models.
 * Mouse wheel / trackpad pinch / touch pinch zoom toward the pointer, drag moves, double-click zooms in,
 * keyboard: + − 0 and arrow keys when the stage is focused. Clicks still reach the units unless the user dragged.
 */
export function ZoomStage({ children, resetKey, focus, className = '', minHeight }: {
  children: ReactNode; resetKey?: string; focus?: string; className?: string; minHeight?: number
}) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [v, setV] = useState<View>({ s: 1, x: 0, y: 0 })
  const view = useRef(v); view.current = v
  const drag = useRef<{ id: number; x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null)
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; s: number } | null>(null)
  const swallow = useRef(false)
  const [panning, setPanning] = useState(false)

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const el = box.current; if (!el) return
    const r = el.getBoundingClientRect()
    const px = cx ?? r.width / 2, py = cy ?? r.height / 2
    setV(({ s, x, y }) => {
      const s2 = clamp(s * factor, MIN, MAX)
      const k = s2 / s
      return { s: s2, x: px - (px - x) * k, y: py - (py - y) * k }
    })
  }, [])
  const fit = useCallback(() => setV({ s: 1, x: 0, y: 0 }), [])
  useLayoutEffect(fit, [resetKey, fit])

  /** Centre the element with data-cell=focus and zoom so it reads clearly. */
  const toFocus = useCallback(() => {
    const el = box.current, target = focus && inner.current?.querySelector(`[data-cell="${CSS.escape(focus)}"]`)
    if (!el || !target) return false
    const b = el.getBoundingClientRect(), t = (target as Element).getBoundingClientRect()
    const { s, x, y } = view.current
    // target rect in unscaled content coordinates
    const ux = (t.left - b.left - x) / s, uy = (t.top - b.top - y) / s, uw = t.width / s, uh = t.height / s
    const s2 = clamp(Math.min(b.width / uw, b.height / uh) * 0.32, 1.5, MAX)
    setV({ s: s2, x: b.width / 2 - (ux + uw / 2) * s2, y: b.height / 2 - (uy + uh / 2) * s2 })
    return true
  }, [focus])

  // wheel must be non-passive to stop the page from scrolling while zooming
  useEffect(() => {
    const el = box.current; if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomAt(Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  function down(e: React.PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.zs-ctl')) return
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.current.size === 2) {
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.current.s }
      drag.current = null
      return
    }
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: view.current.x, vy: view.current.y, moved: false }
  }
  function move(e: React.PointerEvent) {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && touches.current.size === 2) {
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }]
      const r = box.current!.getBoundingClientRect()
      const target = clamp(pinch.current.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d, MIN, MAX)
      zoomAt(target / view.current.s, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top)
      swallow.current = true
      return
    }
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 5) return
    if (!d.moved) { d.moved = true; setPanning(true); box.current?.setPointerCapture(e.pointerId) }
    setV((p) => ({ ...p, x: d.vx + dx, y: d.vy + dy }))
  }
  function up(e: React.PointerEvent) {
    touches.current.delete(e.pointerId)
    if (touches.current.size < 2) pinch.current = null
    if (drag.current?.id === e.pointerId) { if (drag.current.moved) swallow.current = true; drag.current = null; setPanning(false) }
  }
  function key(e: React.KeyboardEvent) {
    if (e.target !== e.currentTarget) return
    const step = 60
    const map: Record<string, () => void> = {
      '+': () => zoomAt(1.25), '=': () => zoomAt(1.25), '-': () => zoomAt(0.8), '0': fit,
      ArrowLeft: () => setV((p) => ({ ...p, x: p.x + step })), ArrowRight: () => setV((p) => ({ ...p, x: p.x - step })),
      ArrowUp: () => setV((p) => ({ ...p, y: p.y + step })), ArrowDown: () => setV((p) => ({ ...p, y: p.y - step })),
    }
    const fn = map[e.key]; if (fn) { e.preventDefault(); fn() }
  }

  const pct = Math.round(v.s * 100)
  return <div ref={box} className={`zs ${panning ? 'panning' : ''} ${className}`} style={minHeight ? { minHeight } : undefined}
    tabIndex={0} aria-label="Model view. Scroll or pinch to zoom, drag to move, plus and minus keys zoom, 0 resets."
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    onClickCapture={(e) => { if (swallow.current) { e.stopPropagation(); e.preventDefault(); swallow.current = false } }}
    onDoubleClick={(e) => { if ((e.target as HTMLElement).closest('.zs-ctl')) return; const r = box.current!.getBoundingClientRect(); zoomAt(2, e.clientX - r.left, e.clientY - r.top) }}
    onKeyDown={key}>
    <div ref={inner} className="zs-inner" style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s})` }}>{children}</div>
    <div className="zs-ctl" role="toolbar" aria-label="Zoom">
      <button type="button" aria-label="Zoom out" title="Zoom out (−)" disabled={v.s <= MIN} onClick={() => zoomAt(1 / 1.4)}><Minus size={15} /></button>
      <button type="button" className="zs-pct" title="Reset to fit (0)" aria-label={`Zoom ${pct}%. Reset to fit`} onClick={fit}>{pct}%</button>
      <button type="button" aria-label="Zoom in" title="Zoom in (+)" disabled={v.s >= MAX} onClick={() => zoomAt(1.4)}><Plus size={15} /></button>
      <span className="zs-sep" />
      <button type="button" aria-label="Fit to view" title="Fit to view" onClick={fit}><Maximize size={14} /></button>
      {focus !== undefined && <button type="button" aria-label="Zoom to selected unit" title="Zoom to selected unit" disabled={!focus} onClick={() => toFocus()}><Crosshair size={15} /></button>}
    </div>
    {v.s === 1 && v.x === 0 && v.y === 0 && <div className="zs-tip" aria-hidden="true"><Move size={12} />Scroll to zoom · drag to move · double-click to zoom in</div>}
  </div>
}

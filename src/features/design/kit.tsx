import { Features } from "../../app/Features"
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { Tone } from './data'

// ---------- formatting ----------
export function taka(n: number) {
  const body = '৳ ' + Math.abs(Math.round(n)).toLocaleString('en-IN')
  return n < 0 ? '– ' + body : body
}

// ---------- shell / UI context ----------
export type Flow =
  | { type: 'reminders'; tenants: string[]; total: number; place: string }
  | { type: 'secureDeal' }
  | { type: 'bookViewing'; unit?: string; who?: string }
  | { type: 'reviewId'; id: string }
  | { type: 'approveExpense'; id: string }
  | { type: 'endLease'; id: string }
  | { type: 'archive'; unit: string }
  | { type: 'supportAccess'; org: string }
  | { type: 'recordPayment'; tenant: string }
  | { type: 'newLease'; id?: string; renew?: boolean }
  | { type: 'workOrder'; where?: string; title?: string; onCreated?: (id: string) => void }
  | { type: 'form'; title: string; fields: string[]; submit: string; done: string; onSubmit?: (values: Record<string, string>) => void }

export type UI = {
  toast: (message: string) => void
  open: (flow: Flow) => void
  openSearch: () => void
  openNotifications: () => void
  openMenu: () => void
  unread: boolean
  ai: (prompt?: string) => void
  closeAi: () => void
  theme: 'light' | 'dark'
  toggleTheme: () => void
}
export const UIContext = createContext<UI | null>(null)
export function useUI() {
  const ui = useContext(UIContext)
  if (!ui) throw new Error('UIContext is missing')
  return ui
}

// ---------- primitives ----------
export function Pill({ tone = 'neutral', children, onClick }: { tone?: Tone; children: ReactNode; onClick?: () => void }) {
  return onClick ? <button type="button" className={`ds-pill pill-${tone} clickable`} onClick={onClick}>{children}</button> : <span className={`ds-pill pill-${tone}`}>{children}</span>
}

export function Avatar({ initials, size = 'sm' }: { initials: string; size?: 'sm' | 'md' | 'lg' }) {
  return <span className={`ds-avatar ds-avatar-${size}`} aria-hidden="true">{initials}</span>
}

export function Kpi({ label, value, note, tone = 'neutral', valueTone }: { label: string; value: ReactNode; note?: ReactNode; tone?: Tone; valueTone?: Tone }) {
  return <article className="ds-card ds-kpi"><span className="ds-kpi-label">{label}</span><strong className={`ds-kpi-value text-${valueTone ?? 'ink'}`}>{value}</strong>{note && <span className={`ds-kpi-note text-${tone}`}>{note}</span>}</article>
}

export function KpiRow({ items }: { items: readonly { label: string; value: string; note?: string; tone?: Tone }[] }) {
  return <div className="ds-kpis" style={{ ['--cols' as string]: items.length }}>{items.map((item) => <Kpi key={item.label} {...item} />)}</div>
}

export function Panel({ title, aside, children, className = '', flush = false }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={`ds-card ds-panel ${flush ? 'flush' : ''} ${className}`}>
    {(title || aside) && <header className="ds-panel-head"><h2>{title}</h2>{aside && <div className="ds-panel-aside">{aside}</div>}</header>}
    {children}
  </section>
}

export function Bar({ value, tone = 'dark' }: { value: number; tone?: Tone }) {
  return <span className="ds-bar"><i className={`fill-${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></span>
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`ds-toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}><i /></button>
}

export function Segmented({ items, value, onChange, label = 'View' }: { items: readonly string[]; value: string; onChange: (next: string) => void; label?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null)
  useLayoutEffect(() => {
    function measure() {
      const active = ref.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
      if (active) setThumb({ left: active.offsetLeft, width: active.offsetWidth })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [value, items])
  return <div className="ds-seg" ref={ref} role="group" aria-label={label}>
    {thumb && <span className="ds-seg-thumb" style={{ transform: `translateX(${thumb.left - 3}px)`, width: thumb.width }} />}
    {items.map((item) => <button type="button" key={item} aria-pressed={item === value} onClick={() => onChange(item)}>{item}</button>)}
  </div>
}

export function Chevrons({ steps, active }: { steps: readonly string[]; active: number }) {
  return <ol className="ds-chevrons">{steps.map((step, index) => <li key={step} className={index === active ? 'active' : index < active ? 'done' : ''}>{index < active && <Check size={13} />}{step}</li>)}</ol>
}

// ---------- page tabs (shared with the section sidebar) ----------
export type PageTabs = { tabs: readonly string[]; tab: string; pick: (next: string) => void } | null
/** The shell listens here so its section sidebar can show — and switch — the current page's views. */
export const PageTabsContext = createContext<(tabs: PageTabs) => void>(() => {})

function usePageTabs(tabs: readonly string[] | undefined, tab: string | undefined, onTab: ((next: string) => void) | undefined) {
  const publish = useContext(PageTabsContext)
  const [params] = useSearchParams()
  const wanted = params.get('tab')
  const latest = useRef(onTab)
  latest.current = onTab
  const list = tabs?.join('\u0000') ?? ''
  // Deep link: /page?tab=Name opens that view.
  useEffect(() => { if (wanted && tabs?.includes(wanted) && wanted !== tab) latest.current?.(wanted) }, [wanted]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tabs && tab && onTab) publish({ tabs, tab, pick: (next) => latest.current?.(next) })
  }, [list, tab, publish]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => publish(null), [publish])
}

// ---------- page header ----------
export function Header({ eyebrow, title, description, tabs, tab, onTab, actions, below, badge }: {
  eyebrow: string; title: ReactNode; description?: ReactNode; tabs?: readonly string[]; tab?: string; onTab?: (next: string) => void
  actions?: ReactNode; below?: ReactNode; badge?: ReactNode
}) {
  usePageTabs(tabs, tab, onTab)
  return <header className="ds-head">
    <div className="ds-head-text">
      <span className="ds-eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    <div className="ds-head-tools">
      <Features />
      {tabs && tab && onTab && <Segmented items={tabs} value={tab} onChange={onTab} />}
      {badge}
      {actions}
    </div>
    {below && <div className="ds-head-below">{below}</div>}
  </header>
}

// ---------- modal ----------
export function Modal({ title, icon, tone = 'neutral', context, onClose, footer, children, center = false, wide = false }: {
  title: ReactNode; icon?: ReactNode; tone?: Tone; context?: string; onClose: () => void; footer?: ReactNode; children?: ReactNode; center?: boolean; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className={`ds-modal ${wide ? 'wide' : ''}`} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    {context && <div className="ds-modal-context">{context}</div>}
    <div className="ds-modal-card">
      {center ? <div className="ds-modal-center">{icon && <span className={`ds-modal-icon xl tile-${tone}`}>{icon}</span>}<h2 id={titleId}>{title}</h2></div>
        : <header className="ds-modal-head">{icon && <span className={`ds-modal-icon tile-${tone}`}>{icon}</span>}<h2 id={titleId}>{title}</h2><button type="button" className="ds-close" aria-label="Close" onClick={onClose}><X size={18} /></button></header>}
      <div className="ds-modal-body">{children}</div>
      {footer && <footer className="ds-modal-foot">{footer}</footer>}
    </div>
  </dialog>
}

export function Summary({ rows }: { rows: readonly (readonly [ReactNode, ReactNode, Tone?])[] }) {
  return <dl className="ds-summary">{rows.map(([label, value, tone], index) => <div key={index}><dt>{label}</dt><dd className={tone ? `text-${tone}` : ''}>{value}</dd></div>)}</dl>
}

export function Note({ tone = 'green', icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return <div className={`ds-note note-${tone}`}>{icon}<span>{children}</span></div>
}

export function Choice({ items, value, onChange, multi }: { items: readonly string[]; value: string | string[]; onChange: (next: string) => void; multi?: boolean }) {
  const active = (item: string) => multi ? (value as string[]).includes(item) : value === item
  return <div className="ds-choices">{items.map((item) => <button type="button" key={item} aria-pressed={active(item)} className={active(item) ? 'on' : ''} onClick={() => onChange(item)}>{item}{multi && active(item) && <Check size={15} />}</button>)}</div>
}

// ---------- toast ----------
export function Toasts({ items }: { items: { id: number; message: string }[] }) {
  return <div className="ds-toasts" role="status" aria-live="polite">{items.map((item) => <div className="ds-toast" key={item.id}><Check size={15} />{item.message}</div>)}</div>
}

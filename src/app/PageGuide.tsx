import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, CircleHelp, Lightbulb, WifiOff, X } from 'lucide-react'
import type { PageTabs } from '../features/design/kit'
import { useUI } from '../features/design/kit'
import type { Screen } from './navigation'
import { guides } from './guides'

const SEEN = 'qynesis:guide-seen'
const NOTES = 'qynesis:guide-notes'
const RECENT = 'qynesis:recent:'
const RECENT_EVENT = 'qynesis:recent-change'
export type Recent = { key: string; path: string; title: string }

function readJson<T>(key: string, fallback: T): T {
  try { const v = JSON.parse(localStorage.getItem(key) ?? 'null'); return v ?? fallback } catch { return fallback }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked: notes still work for this visit */ }
}
export function readRecent(accountId: string): Recent[] {
  const v = readJson<unknown>(RECENT + accountId, [])
  return Array.isArray(v) ? v.filter((r): r is Recent => !!r && typeof r.key === 'string' && typeof r.path === 'string' && typeof r.title === 'string') : []
}
export function onRecentChange(fn: () => void) { window.addEventListener(RECENT_EVENT, fn); return () => window.removeEventListener(RECENT_EVENT, fn) }

/**
 * The bar above every page: a breadcrumb (section › page › view), a one-line note about the page and
 * an expandable guide with steps, what each view shows and where to go next. Press ? to toggle it.
 */
export function PageGuide({ current, section: sectionTitle, area, home, tabs, available, accountId }: {
  current: Screen; section: string; area: string; home: string; tabs: PageTabs; available: Screen[]; accountId: string
}) {
  // “Marketplace › Marketplace” reads badly: fall back to the wider area name.
  const section = sectionTitle === current.title ? area : sectionTitle
  const g = guides[current.key]
  const [open, setOpen] = useState(false)
  const [notes, setNotes] = useState(() => readJson<boolean>(NOTES, true) !== false)
  const [seen, setSeen] = useState<string[]>(() => { const v = readJson<unknown>(SEEN, []); return Array.isArray(v) ? v : [] })
  const tab = tabs?.tab

  // Remember recently visited pages for the sidebar.
  useEffect(() => {
    const list = [{ key: current.key, path: current.path, title: current.title }, ...readRecent(accountId).filter((r) => r.key !== current.key)].slice(0, 6)
    writeJson(RECENT + accountId, list)
    window.dispatchEvent(new Event(RECENT_EVENT))
  }, [current.key, current.path, current.title, accountId])
  useEffect(() => { setOpen(false) }, [current.key])
  // Keyboard: ? opens or closes the guide (ignored while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.key !== '?' || e.metaKey || e.ctrlKey || t?.closest('input, textarea, select, [contenteditable=true], dialog')) return
      e.preventDefault(); toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function toggle() {
    setOpen((o) => !o)
    if (!seen.includes(current.key)) { const next = [...seen, current.key]; setSeen(next); writeJson(SEEN, next) }
  }
  function setNotesOn(v: boolean) { setNotes(v); writeJson(NOTES, v); if (!v) setOpen(false) }

  const byKey = (k: string) => available.find((s) => s.key === k)
  const next = (g?.next ?? []).map((n) => ({ ...n, screen: byKey(n.key) })).filter((n) => n.screen && n.screen.key !== current.key)
  const hasGuide = !!g && !!(g.steps?.length || g.views || next.length || g.tip)

  return <div className={`pg ${open ? 'open' : ''}`}>
    <div className="pg-row">
      <nav className="pg-crumbs" aria-label="You are here">
        {home !== current.path ? <Link to={home}>{section}</Link> : <span>{section}</span>}
        <ChevronRight size={13} aria-hidden />
        {tab ? <button type="button" onClick={() => tabs?.pick(tabs.tabs[0]!)} title={`Back to ${tabs?.tabs[0]}`}>{current.title}</button> : <b aria-current="page">{current.title}</b>}
        {tab && <><ChevronRight size={13} aria-hidden /><b aria-current="page">{tab}</b></>}
      </nav>
      {notes && g && <p className="pg-sum">{g.summary}{tab && g.views?.[tab] && <span className="pg-view"><b>{tab}:</b> {g.views[tab]}</span>}</p>}
      {hasGuide && <button type="button" className="pg-help" aria-expanded={open} onClick={toggle} title="Press ? to toggle">
        <CircleHelp size={15} />{open ? 'Hide guide' : 'How it works'}{!seen.includes(current.key) && !open && <i className="pg-new" aria-label="not opened yet" />}
      </button>}
    </div>
    {open && g && <div className="pg-panel" role="region" aria-label={`${current.title} guide`}>
      {!notes && <p className="pg-lead">{g.summary}</p>}
      <div className="pg-cols">
        {g.steps && <section><h4>How to use this page</h4><ol>{g.steps.map((s) => <li key={s}>{s}</li>)}</ol></section>}
        {g.views && <section><h4>Views on this page</h4><ul className="pg-views">{Object.entries(g.views).map(([v, d]) => {
          const can = tabs?.tabs.includes(v)
          return <li key={v} className={tab === v ? 'on' : ''}>{can ? <button type="button" onClick={() => tabs!.pick(v)}><b>{v}</b></button> : <b>{v}</b>}<span>{d}</span></li>
        })}</ul></section>}
        {next.length > 0 && <section><h4>Go next</h4><div className="pg-next">{next.map((n) => <Link key={n.key + (n.query ?? '')} to={n.screen!.path + (n.query ?? '')}><span><b>{n.label}</b><small>{n.screen!.title}</small></span><ArrowRight size={15} /></Link>)}</div></section>}
      </div>
      {g.tip && <p className="pg-tip"><Lightbulb size={15} />{g.tip}</p>}
      <footer><small>Press <kbd>?</kbd> to open or close this guide · <kbd>⌘K</kbd> to search</small>
        <button type="button" onClick={() => setNotesOn(!notes)}>{notes ? 'Hide page notes' : 'Show page notes'}</button>
        <button type="button" className="pg-x" aria-label="Close guide" onClick={() => setOpen(false)}><X size={15} /></button></footer>
    </div>}
  </div>
}

/** Offline banner, and a toast for background failures nobody caught (instead of silent errors). */
export function AppHealth() {
  const ui = useUI()
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const up = () => { setOnline(true); ui.toast('Back online') }
    const down = () => setOnline(false)
    let last = '', at = 0
    const report = (message: string) => {
      if (/ResizeObserver|AbortError|cancel/i.test(message)) return
      const now = Date.now()
      if (message === last && now - at < 8000) return
      last = message; at = now
      ui.toast(/QuotaExceeded|storage is full|quota/i.test(message) ? 'Browser storage is full. Remove large photos or old drafts and try again.'
        : /Failed to fetch|NetworkError|Load failed/i.test(message) ? 'Could not reach the server. Check your connection and try again.'
        : 'Something went wrong: ' + message.slice(0, 120))
    }
    const rejected = (e: PromiseRejectionEvent) => report(e.reason instanceof Error ? e.reason.message : String(e.reason ?? 'unknown error'))
    window.addEventListener('online', up); window.addEventListener('offline', down); window.addEventListener('unhandledrejection', rejected)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); window.removeEventListener('unhandledrejection', rejected) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return online ? null : <div className="pg-offline" role="status"><WifiOff size={16} /><span><b>You are offline.</b> You can keep working; changes are saved in this browser. Server features such as the AI and invoice review will retry when you are back online.</span></div>
}

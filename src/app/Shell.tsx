import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeftRight, BarChart3, Bell, Box, Briefcase, CalendarDays, CalendarPlus, FilePlus2, Filter, Hammer, House, LayoutGrid, Menu, Moon, Plus,
  ReceiptText, Search, Sparkles, Sun, UserPlus, Wrench, X,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { allows, initials } from '../features/session/accounts'
import { useSession } from '../features/session/session'
import { MenuBus } from '../features/design/Providers'
import { useUI } from '../features/design/kit'
import { company, notifications } from '../features/design/data'
import { useStore } from '../features/design/store'
import { execute, respond } from '../features/design/ai/engine'
import { SectionContext } from '../features/copilot/sectionContext'
import { navGroups, screens } from './navigation'

const noop = () => {}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, close])
  return ref
}

function Dropdown({ label, button, children, align = 'right' }: { label: string; button: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const ref = useOutside(open, close)
  return <div className="tn-dd" ref={ref}>{button(open, () => setOpen((o) => !o))}{open && <div className={`tn-menu ${align}`} role="menu" aria-label={label}>{children(close)}</div>}</div>
}

export function Shell() {
  const { account, switchAccount } = useSession()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const ui = useUI()
  const { ds, update } = useStore()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => { MenuBus.open = () => setMenuOpen(true) }, [])
  useEffect(() => { setMenuOpen(false) }, [pathname])
  const can = (key: string) => { const s = screens.find((x) => x.key === key); return !!s && s.area === account.area && allows(account, s.area, s.key, s.group) }
  const available = screens.filter((s) => s.area === account.area && allows(account, s.area, s.key, s.group))
  const platform = account.area === 'platform'

  const openWo = ds.workOrders.filter((w) => w.status !== 'Done').length
  const overdue = ds.invoices.filter((i) => i.status === 'Overdue').length
  const newLeads = ds.leads.filter((l) => l.stage === 'New leads').length
  const primary: { key: string; to: string; label: string; icon: typeof LayoutGrid; badge?: number }[] = platform
    ? [{ key: 'platform-overview', to: '/platform', label: 'Overview', icon: LayoutGrid }, { key: 'organizations', to: '/platform/organizations', label: 'Organizations', icon: House }, { key: 'plans', to: '/platform/plans', label: 'Plans', icon: ReceiptText }, { key: 'access', to: '/platform/access', label: 'Staff', icon: Briefcase }]
    : account.area === 'portal' ? available.filter((s) => !s.nested).map((s) => ({ key: s.key, to: s.path, label: s.title, icon: s.icon }))
      : [
        { key: 'dashboard', to: '/dashboard', label: 'Dashboard', icon: LayoutGrid }, { key: 'twin', to: '/building-twin', label: 'Twin', icon: Box },
        { key: 'calendar', to: '/calendar', label: 'Calendar', icon: CalendarDays }, { key: 'maintenance', to: '/maintenance', label: 'Maintenance', icon: Hammer, badge: openWo },
        { key: 'crm', to: '/crm', label: 'Leads', icon: Filter, badge: newLeads }, { key: 'invoices', to: '/invoices', label: 'Invoices', icon: ReceiptText, badge: overdue },
        { key: 'hr', to: '/hr', label: 'Team', icon: Briefcase }, { key: 'reports', to: '/reports', label: 'Reports', icon: BarChart3 }, { key: 'copilot', to: '/copilot', label: 'AI', icon: Sparkles },
      ].filter((i) => can(i.key))

  function quickWorkOrder(values: Record<string, string>) {
    const text = `${values['What needs fixing?'] ?? ''} in ${values.Where ?? ''}`
    const card = respond(text, { ds, page: 'maintenance', pageTitle: 'Maintenance', user: account.name, memory: {} }).blocks.find((b) => b.t === 'action')
    if (card && card.t === 'action') { const r = execute(card.kind, card.fields.map((f) => f.key === 'where' && values.Where ? { ...f, value: values.Where } : f), update); ui.toast(r.result.replace(/\*\*/g, '')) }
  }
  const newItems = [
    { label: 'Work order', hint: 'Auto-routed by category', icon: Wrench, run: () => ui.open({ type: 'form', title: 'New work order', fields: ['What needs fixing?', 'Where'], submit: 'Create & assign', done: 'Work order created', onSubmit: quickWorkOrder }), ok: can('maintenance') },
    { label: 'Lease', hint: 'Draft → e-sign', icon: FilePlus2, run: () => ui.open({ type: 'newLease' }), ok: can('leases') },
    { label: 'Viewing', hint: 'Live video or in person', icon: CalendarPlus, run: () => ui.open({ type: 'bookViewing' }), ok: can('crm') || can('calendar') },
    { label: 'Invoice', hint: 'One-off charge', icon: ReceiptText, run: () => navigate('/invoices'), ok: can('invoices') },
    { label: 'Employee', hint: 'Starts onboarding', icon: UserPlus, run: () => navigate('/hr'), ok: can('hr') },
    { label: 'Ask AI to do it', hint: 'Type it in plain words', icon: Sparkles, run: () => ui.ai(), ok: account.area === 'workspace' },
  ].filter((i) => i.ok)
  const count = ds.notificationsRead ? 0 : notifications.length

  return <div className="ds-shell top">
    <a className="skip-link" href="#main-content">Skip to content</a>
    {menuOpen && <button className="ds-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <aside className={`ds-side drawer ${menuOpen ? 'open' : ''}`} aria-label="All pages">
      <button className="ds-icon-btn ds-side-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={18} /></button>
      <div className="ds-org"><span className="ds-avatar ds-avatar-md">{platform ? 'Q' : company.initials}</span><span><strong>{platform ? 'QYNESIS Platform' : company.name}</strong><small>{platform ? 'Super admin · Production' : company.tagline}</small></span></div>
      <nav className="ds-nav">{navGroups.map((section) => {
        const links = available.filter((s) => !s.nested && section.groups.includes(s.group))
        return links.length > 0 && <div className="ds-nav-section" key={section.title}><div className="ds-nav-h">{section.title}</div>
          {links.map(({ key, path, title, icon: Icon }) => <NavLink end key={key} to={path} className="ds-nav-link"><Icon size={18} strokeWidth={1.7} /><span>{title}</span></NavLink>)}</div>
      })}</nav>
    </aside>

    <header className="tn">
      <button className="tn-burger" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
      <Link to={account.area === 'workspace' ? '/home' : account.home} className="tn-logo" title={platform ? 'QYNESIS Platform' : company.name}>{platform ? 'Q' : company.initials}</Link>
      <nav className="tn-pill" aria-label="Main navigation">
        {primary.map(({ key, to, label, icon: Icon, badge }) => <NavLink key={key} to={to} end={to === '/platform'} className="tn-item"><Icon size={17} strokeWidth={1.8} /><span className="tn-label">{label}</span>{!!badge && <i className="tn-badge">{badge}</i>}</NavLink>)}
        {platform && <button className="tn-item" onClick={() => { switchAccount('company-admin'); navigate('/dashboard') }}><House size={17} /><span className="tn-label">Demo workspace</span></button>}
      </nav>
      <span className="grow" />
      <button className="tn-search" onClick={ui.openSearch}><Search size={17} /><span>Search...</span><kbd>⌘K</kbd></button>
      <button className="tn-round" aria-label={ui.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={ui.toggleTheme}>{ui.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
      <button className="tn-round dark" aria-label={count ? `Notifications, ${count} unread` : 'Notifications'} onClick={ui.openNotifications}><Bell size={18} />{count > 0 && <i className="tn-count">{count}</i>}</button>
      <Dropdown label="Account" button={(open, toggle) => <button className="tn-round dark tn-avatar" aria-expanded={open} aria-label="Account menu" onClick={toggle}>{initials(account.name)}<i className="tn-online" /></button>}>
        {(close) => <>
          <div className="tn-me"><b>{account.name}</b><small>{account.role} · {platform ? 'QYNESIS' : company.name}</small></div>
          {account.area === 'workspace' && <button className="tn-mi" onClick={() => { close(); navigate('/home') }}><House size={16} />AI home</button>}
          <button className="tn-mi" onClick={() => { close(); ui.toggleTheme() }}>{ui.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}{ui.theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          <button className="tn-mi" onClick={() => { close(); navigate('/demo') }}><ArrowLeftRight size={16} />Switch account</button>
        </>}
      </Dropdown>
      {newItems.length > 0 && <Dropdown label="Create new" button={(open, toggle) => <button className="tn-new" aria-expanded={open} onClick={toggle}><Plus size={18} /><span>New</span></button>}>
        {(close) => newItems.map((i) => <button key={i.label} className="tn-mi" onClick={() => { close(); i.run() }}><span className="tn-mi-icon"><i.icon size={16} /></span><span><b>{i.label}</b><small>{i.hint}</small></span></button>)}
      </Dropdown>}
    </header>
    <main className="ds-main" id="main-content" tabIndex={-1}><SectionContext.Provider value={noop}><Outlet /></SectionContext.Provider></main>
  </div>
}

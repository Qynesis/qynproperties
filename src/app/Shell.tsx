import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeftRight, BarChart3, Bell, Box, Briefcase, CalendarDays, CalendarPlus, FilePlus2, Filter, Hammer, House, LayoutGrid, Menu, Moon, Plus,
  ReceiptText, Search, Sparkles, Sun, UserPlus, Wrench, X,
} from 'lucide-react'
import { Link, matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import '../features/hotel/workspace.css'
import { allows, initials } from '../features/session/accounts'
import { useSession } from '../features/session/session'
import { MenuBus } from '../features/design/Providers'
import { PageTabsContext, useUI, type PageTabs } from '../features/design/kit'
import { company, notifications } from '../features/design/data'
import { useStore } from '../features/design/store'
import { SectionContext } from '../features/copilot/sectionContext'
import { navGroups, screens } from './navigation'
import { resolveSection, SubNav } from './SubNav'
import { AppHealth, PageGuide } from './PageGuide'
import { controlOf, holdOf, onControlChange, screenBlocked, workspaceIdOf } from '../features/platform/erpControl'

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
  const { ds } = useStore()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => { MenuBus.open = () => setMenuOpen(true) }, [])
  useEffect(() => { setMenuOpen(false) }, [pathname])
  const can = (key: string) => { const s = screens.find((x) => x.key === key); return !!s && s.area === account.area && allows(account, s.area, s.key, s.group) && !screenBlocked(account, s.key, s.group) }
  const [, setControlTick] = useState(0)
  useEffect(() => onControlChange(() => setControlTick((n) => n + 1)), [])
  const available = screens.filter((s) => s.area === account.area && allows(account, s.area, s.key, s.group) && !screenBlocked(account, s.key, s.group))
  const hold = holdOf(account)
  const wsId = workspaceIdOf(account)
  const wsControl = wsId ? controlOf(wsId) : null
  const platform = account.area === 'platform'
  const workspace = account.workspace
  const hotel = workspace?.service === 'hotel'
  const organization = workspace?.organization ?? company.name

  const openWo = ds.workOrders.filter((w) => w.status !== 'Done').length
  const overdue = ds.invoices.filter((i) => i.status === 'Overdue').length
  const newLeads = ds.leads.filter((l) => l.stage === 'New leads').length
  const primary: { key: string; to: string; label: string; icon: typeof LayoutGrid; badge?: number }[] = platform
    ? available.filter(s=>!s.nested).map(s=>({
        key:s.key, to:s.path, icon:s.icon, label:s.key==='access'?'Staff':s.key==='plans'?'Plans':s.title,
      }))
    : hotel || account.area === 'portal' ? available.filter(s=>!s.nested).map(s=>({
        key:s.key, to:s.path, icon:s.icon, label:s.key==='invoices'?'Payments':s.title,
      }))
      : [
        { key: 'dashboard', to: '/dashboard', label: 'Dashboard', icon: LayoutGrid }, { key: 'twin', to: '/building-twin', label: 'Twin', icon: Box },
        { key: 'calendar', to: '/calendar', label: 'Calendar', icon: CalendarDays }, { key: 'maintenance', to: '/maintenance', label: 'Maintenance', icon: Hammer, badge: openWo },
        { key: 'crm', to: '/crm', label: 'Leads', icon: Filter, badge: newLeads }, { key: 'invoices', to: '/invoices', label: 'Invoices', icon: ReceiptText, badge: overdue },
        { key: 'hr', to: '/hr', label: 'Team', icon: Briefcase }, { key: 'reports', to: '/reports', label: 'Reports', icon: BarChart3 }, { key: 'copilot', to: '/copilot', label: 'AI', icon: Sparkles },
      ].filter((i) => can(i.key))

  const newItems = [
    { label: 'Booking', hint: 'Reserve a room', icon: CalendarPlus, run: () => navigate('/hotel/bookings?new=1'), ok: hotel },
    { label: 'Work order', hint: 'Auto-routed by category', icon: Wrench, run: () => ui.open({ type: 'workOrder' }), ok: can('maintenance') },
    { label: 'Lease', hint: 'Draft → e-sign', icon: FilePlus2, run: () => ui.open({ type: 'newLease' }), ok: can('leases') },
    { label: 'Viewing', hint: 'Live video or in person', icon: CalendarPlus, run: () => ui.open({ type: 'bookViewing' }), ok: can('crm') || can('calendar') },
    { label: 'Invoice', hint: 'One-off charge', icon: ReceiptText, run: () => navigate('/invoices'), ok: can('invoices') },
    { label: 'Employee', hint: 'Starts onboarding', icon: UserPlus, run: () => navigate('/hr'), ok: can('hr') },
    { label: 'Ask AI to do it', hint: 'Type it in plain words', icon: Sparkles, run: () => ui.ai(), ok: !hotel && account.area === 'workspace' },
  ].filter((i) => i.ok)
  const count = ds.notificationsRead ? 0 : notifications.length
  const [sheet, setSheet] = useState(false)
  const content = useRef<HTMLElement>(null)
  useEffect(() => {
    setSheet(false)
    content.current?.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    if (!sheet) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [sheet])
  // ---- section sidebar: follows the top-bar item that is open
  const [pageTabs, setPageTabs] = useState<PageTabs>(null)
  const [collapsed, setCollapsedState] = useState(() => localStorage.getItem('qynesis:subnav') === 'mini')
  const setCollapsed = (v: boolean) => { setCollapsedState(v); localStorage.setItem('qynesis:subnav', v ? 'mini' : 'open') }
  const current = available.find((s) => matchPath({ path: s.path, end: true }, pathname))
  const [lastTop, setLastTop] = useState<string>()
  const directTop = primary.find((i) => matchPath({ path: i.to, end: true }, pathname))
  useEffect(() => { if (directTop) setLastTop(directTop.key) }, [directTop?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const top = directTop ?? primary.find((i) => i.key === lastTop)
  const section = resolveSection(top, current, available)
  const sectionTop = primary.find((i) => i.key === section?.key) ?? top
  const badges = Object.fromEntries(primary.map((i) => [i.key, i.badge]))
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  type Shortcut = { key: string; to?: string; label: string; icon: typeof House; badge?: number; run?: () => void }
  const home = can('dashboard') ? '/dashboard' : platform && can('platform-overview') ? '/platform' : account.home
  const tabs: Shortcut[] = [{ key: 'home', to: home, label: 'Home', icon: House }]
  const secondary = primary.find(item => item.to !== home && can(item.key))
  if (hotel) {
    tabs.push({ key: 'bookings', to: '/hotel/bookings', label: 'Bookings', icon: CalendarDays })
  } else if (can('maintenance') && home !== '/maintenance') {
    tabs.push({ key: 'tasks', to: '/maintenance', label: 'Tasks', icon: Wrench, badge: openWo })
  } else if (can('crm') && home !== '/crm') {
    tabs.push({ key: 'crm', to: '/crm', label: 'Leads', icon: Filter, badge: newLeads })
  } else if (platform && can('organizations') && home !== '/platform/organizations') {
    tabs.push({ key: 'organizations', to: '/platform/organizations', label: 'Orgs', icon: Box })
  } else if (secondary && secondary.key !== 'copilot' && secondary.key !== 'plans') {
    tabs.push(secondary)
  } else {
    tabs.push({ key: 'search', label: 'Search', icon: Search, run: ui.openSearch })
  }
  if (can('erp-solutions')) tabs.push({key:'erp-solutions',to:'/platform/erp',label:'ERP',icon:LayoutGrid})
  if (newItems.length) tabs.push({ key: 'new', label: 'New', icon: Plus })
  if (hotel) {
    tabs.push({ key: 'rooms', to: '/hotel/rooms', label: 'Rooms', icon: House })
  } else if (platform && can('plans') && home !== '/platform/plans') {
    tabs.push({ key: 'plans', to: '/platform/plans', label: 'Plans', icon: ReceiptText })
  } else if (account.area === 'workspace') {
    tabs.push({ key: 'ai', label: 'Ask AI', icon: Sparkles, run: () => ui.ai() })
  } else {
    tabs.push({ key: 'alerts', label: 'Alerts', icon: Bell, badge: count, run: ui.openNotifications })
  }
  tabs.push({ key: 'menu', label: 'Menu', icon: Menu, run: () => setMenuOpen(true) })
  const inMenu = !tabs.some(tab => tab.to === pathname)

  return <div className={hotel ? 'ds-shell top hotel-workspace' : 'ds-shell top'}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    {menuOpen && <button className="ds-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <aside className={`ds-side drawer ${menuOpen ? 'open' : ''}`} aria-label="All pages">
      <button className="ds-icon-btn ds-side-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={18} /></button>
      <div className="ds-org"><span className="ds-avatar ds-avatar-md">{platform ? 'Q' : workspace ? initials(organization) : company.initials}</span><span><strong>{platform ? 'QYNESIS Platform' : organization}</strong><small>{platform ? 'Super admin · Production' : workspace ? account.role + ' · ' + workspace.country : company.tagline}</small></span></div>
      <nav className="ds-nav">{navGroups.map((section) => {
        const links = available.filter((s) => !s.nested && section.groups.includes(s.group))
        return links.length > 0 && <div className="ds-nav-section" key={section.title}><div className="ds-nav-h">{section.title}</div>
          {links.map(({ key, path, title, icon: Icon }) => <NavLink end key={key} to={path} className="ds-nav-link"><Icon size={18} strokeWidth={1.7} /><span>{title}</span></NavLink>)}</div>
      })}</nav>
    </aside>

    <header className="tn">
      <button className="tn-burger" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
      <Link to={can('home') ? '/home' : account.home} className="tn-logo" title={platform ? 'QYNESIS Platform' : organization}>{platform ? 'Q' : workspace ? initials(organization) : company.initials}</Link>
      <nav className="tn-pill" aria-label="Main navigation">
        {primary.map(({ key, to, label, icon: Icon, badge }) => <NavLink key={key} title={label} aria-label={label} to={to} end={to === '/platform' || to === '/hotel'} className="tn-item"><Icon size={17} strokeWidth={1.8} /><span className="tn-label">{label}</span>{!!badge && <i className="tn-badge">{badge}</i>}</NavLink>)}
        {account.id === 'app-owner' && <Link to="/invest" className="tn-item"><BarChart3 size={17}/><span className="tn-label">Investor oversight</span></Link>}
      </nav>
      <span className="grow" />
      {!hotel && <button className="tn-search" onClick={ui.openSearch}><Search size={17} /><span>Search...</span><kbd>⌘K</kbd></button>}
      <button className="tn-round" aria-label={ui.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={ui.toggleTheme}>{ui.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
      {!hotel && <button className="tn-round dark" aria-label={count ? `Notifications, ${count} unread` : 'Notifications'} onClick={ui.openNotifications}><Bell size={18} />{count > 0 && <i className="tn-count">{count}</i>}</button>}
      <Dropdown label="Account" button={(open, toggle) => <button className="tn-round dark tn-avatar" aria-expanded={open} aria-label="Account menu" onClick={toggle}>{initials(account.name)}<i className="tn-online" /></button>}>
        {(close) => <>
          <div className="tn-me"><b>{account.name}</b><small>{account.role} · {platform ? 'QYNESIS' : organization}</small></div>
          {can('home') && <button className="tn-mi" onClick={() => { close(); navigate('/home') }}><House size={16} />AI home</button>}
          <Link className="tn-mi" to="/signup"><Plus size={16}/>Create ERP workspace</Link>
          <button className="tn-mi" onClick={() => { close(); ui.toggleTheme() }}>{ui.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}{ui.theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          <button className="tn-mi" onClick={() => { close(); navigate('/demo') }}><ArrowLeftRight size={16} />Switch account</button>
        </>}
      </Dropdown>
      {newItems.length > 0 && <Dropdown label="Create new" button={(open, toggle) => <button className="tn-new" aria-expanded={open} onClick={toggle}><Plus size={18} /><span>New</span></button>}>
        {(close) => newItems.map((i) => <button key={i.label} className="tn-mi" onClick={() => { close(); i.run() }}><span className="tn-mi-icon"><i.icon size={16} /></span><span><b>{i.label}</b><small>{i.hint}</small></span></button>)}
      </Dropdown>}
    </header>
    <header className="tn-m">
      <div className="tn-m-row">
        <Link to="/demo" className="tn-m-avatar" aria-label={`Switch account, signed in as ${account.name}`}>{initials(account.name)}</Link>
        <div className="tn-m-hello"><small>{hotel?account.role:hello}</small><b>{hotel?organization:'Hi, '+account.name.split(' ')[0]}</b></div>
        <button className="tn-m-icon" aria-label={ui.theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={ui.toggleTheme}>{ui.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
        {!hotel && <button className="tn-m-icon" aria-label={count ? `Notifications, ${count} unread` : 'Notifications'} onClick={ui.openNotifications}><Bell size={18} />{count > 0 && <i className="tn-m-dot" />}</button>}
      </div>
      {!hotel && <button className="tn-m-search" onClick={ui.openSearch}><Search size={17} /><span>Search tenants, units, invoices…</span><Sparkles size={16} /></button>}
    </header>
    {account.managedBy && <div className="erp-return">
      <button className="ds-btn" onClick={()=>{
        if (account.managedBy && switchAccount(account.managedBy)) navigate('/platform/erp')
      }}><ArrowLeftRight size={16}/> ERP solutions</button>
      <span>{account.role} · {organization}</span>
    </div>}
    <main ref={content} className={`ds-main ${section ? 'has-sub' : ''} ${section && collapsed ? 'mini' : ''}`} id="main-content" tabIndex={-1}>
      {section && <SubNav section={section} current={current} icon={sectionTop?.icon ?? current?.icon ?? LayoutGrid} tabs={pageTabs} badges={badges} create={newItems} collapsed={collapsed} setCollapsed={setCollapsed} />}
      <div className="sn-content">
        <AppHealth />
        {account.managedBy && wsControl && wsControl.status !== 'Active' && <div className={`erp-banner ${wsControl.status === 'Restricted' ? 'warn' : 'bad'}`}><b>{wsControl.status}</b><span>{wsControl.reason || 'Set by the platform'} · its own users {wsControl.status === 'Restricted' ? 'have limited access' : 'cannot sign in'}. You are viewing as platform staff.</span></div>}
        {!account.managedBy && wsControl?.readOnly && !hold && <div className="erp-banner warn"><b>Read-only</b><span>The platform has made this workspace read-only{wsControl.reason ? ` · ${wsControl.reason}` : ''}. You can view but not change data.</span></div>}
        {hold && !account.managedBy
          ? <div className="erp-hold"><span className="erp-hold-ico">{hold.status === 'Deleted' ? '×' : '❚❚'}</span><h1>{hold.status === 'Deleted' ? 'This workspace has been deleted' : 'This workspace is on hold'}</h1>
            <p>{hold.reason || 'The Qynesis platform team has paused access to this workspace.'}</p><p className="ds-muted">Your data is kept safe{hold.status === 'Deleted' ? ' for 30 days' : ''}. Contact Qynesis support to restore access.</p>
            <button className="ds-btn dark" onClick={() => navigate('/demo')}>Switch account</button></div>
          : <>{current && <PageGuide current={current} tabs={pageTabs} available={available} accountId={account.id}
              area={navGroups.find((g) => g.groups.includes(current.group))?.title ?? current.group}
              section={section?.title ?? navGroups.find((g) => g.groups.includes(current.group))?.title ?? current.group} home={section?.pages[0]?.path ?? account.home} />}
            <PageTabsContext.Provider value={setPageTabs}><SectionContext.Provider value={noop}><Outlet /></SectionContext.Provider></PageTabsContext.Provider></>}
      </div>
    </main>
    <nav className="tabbar" aria-label="Quick navigation">
      {tabs.map(({ key, label, to, icon: Icon, badge, run }) => {
        if (key === 'new') return <button key={key} className="tab-new" aria-label="Create new" aria-haspopup="dialog" aria-expanded={sheet} onClick={() => setSheet(true)}><Plus size={26} strokeWidth={2.4} /></button>
        const body = <><Icon size={21} strokeWidth={1.9} aria-hidden="true"/><span>{label}</span>
          {!!badge && <i aria-label={String(badge)}>{badge > 99 ? '99+' : badge}</i>}</>
        return to
          ? <NavLink key={key} to={to} end className="tab">{body}</NavLink>
          : <button key={key} className={key === 'menu' && (inMenu || menuOpen) ? 'tab active' : 'tab'} onClick={run} aria-expanded={key === 'menu' ? menuOpen : undefined}>{body}</button>
      })}
    </nav>
    {sheet && <><button className="m-sheet-scrim" aria-label="Close" onClick={() => setSheet(false)} /><div className="m-sheet" role="dialog" aria-label="Create new">
      <span className="m-grab" /><h2>Create new</h2>
      <div className="m-sheet-grid">{newItems.map((i) => <button key={i.label} onClick={() => { setSheet(false); i.run() }}><span><i.icon size={20} /></span><b>{i.label}</b><small>{i.hint}</small></button>)}</div>
    </div></>}
  </div>
}

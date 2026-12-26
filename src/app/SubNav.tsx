import { useEffect, useState } from 'react'
import { ChevronDown, ChevronsLeft, ChevronsRight, History, Layers3, Link2, Plus, type LucideIcon } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import type { PageTabs } from '../features/design/kit'
import type { Screen } from './navigation'
import { useSession } from '../features/session/session'
import { guides } from './guides'
import { onRecentChange, readRecent } from './PageGuide'
import './subnav.css'

/** Which pages belong under each top-bar item. The first page is the section's home. */
const sections: Record<string, { title: string; pages: string[]; create?: string[]; links?: { label: string; to: string }[] }> = {
  // property workspace
  dashboard: { title: 'Overview', pages: ['dashboard', 'calendar', 'properties', 'simulations', 'process-maps'], create: ['Ask AI to do it', 'Work order'] },
  twin: { title: 'Buildings', pages: ['twin', 'twin-builder', 'floor-plans', 'properties', 'simulations'], create: ['Work order', 'Viewing'],
    links: [{ label: 'Unpaid units only', to: '/building-twin?unpaid=1' }, { label: 'Unit list', to: '/building-twin?tab=Units' }, { label: 'Condition survey', to: '/building-twin?tab=Condition' }] },
  calendar: { title: 'Schedule', pages: ['calendar', 'maintenance', 'crm', 'leases'], create: ['Viewing', 'Work order'] },
  maintenance: { title: 'Operations', pages: ['maintenance', 'procurement', 'process-maps', 'automation', 'calendar'], create: ['Work order'] },
  crm: { title: 'Leasing', pages: ['crm', 'channel', 'leases', 'tenants', 'owners', 'properties'], create: ['Viewing', 'Lease'],
    links: [{ label: 'New marketplace orders', to: '/marketplace-crm?tab=Orders&status=New' }, { label: 'Publish a unit', to: '/marketplace-crm?tab=Publish' }, { label: 'Open public marketplace', to: '/marketplace' }] },
  channel: { title: 'Marketplace', pages: ['channel', 'crm', 'leases', 'properties', 'twin'],
    links: [{ label: 'New orders', to: '/marketplace-crm?tab=Orders&status=New' }, { label: 'Publish a unit', to: '/marketplace-crm?tab=Publish' }, { label: 'Open public marketplace', to: '/marketplace' }] },
  invoices: { title: 'Finance', pages: ['invoices', 'accounting', 'deposits', 'reports', 'owners'], create: ['Invoice'] },
  hr: { title: 'People', pages: ['hr', 'messages', 'chat', 'settings', 'trust'], create: ['Employee'] },
  reports: { title: 'Insights', pages: ['reports', 'accounting', 'simulations', 'process-maps'] },
  copilot: { title: 'AI', pages: ['copilot', 'automation', 'process-maps'], create: ['Ask AI to do it'] },
  // hotel workspace
  'hotel-admin': { title: 'Portfolio', pages: ['hotel-admin', 'hotel', 'hotel-reports'] },
  hotel: { title: 'Today', pages: ['hotel', 'front-desk', 'bookings', 'hotel-channel', 'hotel-simulation'], create: ['Booking'] },
  'front-desk': { title: 'Front office', pages: ['front-desk', 'bookings', 'hotel-channel', 'rooms'], create: ['Booking'] },
  bookings: { title: 'Reservations', pages: ['bookings', 'hotel-channel', 'front-desk', 'rooms', 'hotel-simulation'], create: ['Booking'] },
  'hotel-channel': { title: 'Marketplace', pages: ['hotel-channel', 'bookings', 'front-desk', 'rooms', 'hotel-reports'], create: ['Booking'],
    links: [{ label: 'New orders', to: '/hotel/marketplace?tab=Orders&status=New' }, { label: 'Publish a room type', to: '/hotel/marketplace?tab=Publish' }, { label: 'Open public marketplace', to: '/marketplace?intent=Stay' }] },
  rooms: { title: 'Rooms', pages: ['rooms', 'bookings', 'maintenance'], create: ['Work order'] },
  'hotel-staff': { title: 'Team', pages: ['hotel-staff', 'hotel-reports'] },
  'hotel-reports': { title: 'Insights', pages: ['hotel-reports', 'invoices', 'hotel-simulation'] },
  'hotel-simulation': { title: 'Planning', pages: ['hotel-simulation', 'bookings', 'hotel-reports'] },
}

/** Views each page offers, so the sidebar can jump straight into them (they open with ?tab=). */
const views: Record<string, readonly string[]> = {
  'erp-solutions': ['Accounts', 'Users', 'Marketplace', 'Activity'],
  channel: ['Orders', 'Listings', 'Publish', 'Customers', 'Performance', 'Connection'], 'hotel-channel': ['Orders', 'Listings', 'Publish', 'Customers', 'Performance', 'Connection'],
  dashboard: ['All spaces', 'Housing', 'Markets', 'Offices'], calendar: ['Day', 'Week', 'Month', 'Year'], copilot: ['Chat', 'Predictions', 'Automations'],
  twin: ['3D twin', 'Units', 'Condition'], 'twin-builder': ['Draw', 'Floors', 'Publish'], 'floor-plans': ['Floor plan', 'List', 'Kanban', 'Calendar'],
  properties: ['Tree', 'Kanban', 'List', 'Map'], crm: ['Kanban', 'List', 'Calendar', 'Pivot'], leases: ['All', 'Active', 'Ending', 'Drafts'],
  tenants: ['List', 'Kanban', 'Cards'], owners: ['Statement', 'Payouts', 'Allocation rules'],
  invoices: ['Register', 'Rent ledger', 'Kanban', 'Pivot', 'Graph'], accounting: ['Overview', 'Journals', 'Ledger', 'Reconcile', 'Statements'],
  deposits: ['Deposits', 'Settlements', 'Expenses', 'Cost centres'], reports: ['Pivot', 'Graph', 'List'],
  maintenance: ['Board', 'List', 'Process map', 'Preventive', 'Assets'], procurement: ['Orders', 'Vendors', 'Stock', 'Moves'],
  hr: ['Employees', 'Process map', 'Recruitment', 'Attendance', 'Leave', 'Shifts', 'Payroll'], messages: ['Inbox', 'Documents', 'Templates', 'Logs'],
  automation: ['Rules', 'Approvals', 'Scheduled jobs'], trust: ['Overview', 'Identity (KYC)', 'Fraud', 'Escrow', 'Access'], settings: ['Workspace', 'Roles', 'Integrations'],
  plans: ['Plans', 'Add-ons', 'Invoices', 'Licences'], access: ['People', 'Roles', 'Support access', 'Audit', 'Releases'],
  bookings: ['Occupancy board', 'Guest schedule', 'Room calendar'], 'hotel-staff': ['Day', 'Week', 'Team & access'],
  'hotel-reports': ['Overview', 'Revenue', 'Occupancy', 'Channels', 'Pace & forecast', 'Guests', 'Operations'],
}

/** Pages that switch views from ?tab= without publishing header tabs. */
const urlTabs = new Set(['bookings'])

export type TopItem = { key: string; to: string; label: string; icon: LucideIcon; badge?: number }
export type CreateItem = { label: string; hint: string; icon: LucideIcon; run: () => void }

export function resolveSection(top: TopItem | undefined, current: Screen | undefined, available: Screen[]) {
  const byKey = (k: string) => available.find((s) => s.key === k)
  let key = top && sections[top.key]?.pages.includes(current?.key ?? '') ? top.key : undefined
  key ??= current && sections[current.key] ? current.key : undefined
  key ??= current ? Object.keys(sections).find((k) => sections[k]!.pages.includes(current.key)) : undefined
  if (key) {
    const s = sections[key]!
    const pages = s.pages.map(byKey).filter((x): x is Screen => !!x)
    if (pages.length) return { key, title: s.title, pages, create: s.create ?? [], links: s.links ?? [] }
  }
  if (!current) return null
  const pages = available.filter((s) => !s.nested && s.group === current.group)
  return pages.length ? { key: current.key, title: current.group.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), pages, create: [], links: [] } : null
}

export function SubNav({ section, current, icon: Icon, tabs, badges, create, collapsed, setCollapsed }: {
  section: NonNullable<ReturnType<typeof resolveSection>>; current?: Screen; icon: LucideIcon; tabs: PageTabs
  badges: Record<string, number | undefined>; create: CreateItem[]; collapsed: boolean; setCollapsed: (v: boolean) => void
}) {
  const navigate = useNavigate()
  const { account } = useSession()
  const [recent, setRecent] = useState(() => readRecent(account.id))
  useEffect(() => { setRecent(readRecent(account.id)); return onRecentChange(() => setRecent(readRecent(account.id))) }, [account.id])
  // Recently visited pages from other sections, so users can jump back without hunting.
  const recentShown = recent.filter((r) => r.key !== current?.key && !section.pages.some((p) => p.key === r.key)).slice(0, 4)
  const [open, setOpen] = useState<string[]>([])
  const actions = create.filter((c) => section.create.includes(c.label))
  const toggle = (k: string) => setOpen((o) => o.includes(k) ? o.filter((x) => x !== k) : [...o, k])
  return <aside className={`sn ${collapsed ? 'mini' : ''}`} aria-label={`${section.title} navigation`}>
    <div className="sn-head">
      <span className="sn-ico"><Icon size={18} /></span>
      <div className="sn-title"><small>Section</small><b>{section.title}</b></div>
      <button className="sn-collapse" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}</button>
    </div>
    <div className="sn-h">Pages</div>
    <nav className="sn-pages">{section.pages.map((page, i) => {
      const here = page.key === current?.key
      const live = here && tabs ? tabs : null
      // On the open page, only list the views it really offers (pages without header tabs read ?tab= themselves).
      const list = live?.tabs ?? (here && !urlTabs.has(page.key) ? [] : views[page.key] ?? [])
      const expanded = here || open.includes(page.key)
      const PageIcon = page.icon
      const badge = badges[page.key]
      return <div key={page.key} className={`sn-page ${here ? 'here' : ''}`} style={{ animationDelay: `${i * 35}ms` }}>
        <div className="sn-row">
          <NavLink to={page.path} end className="sn-link" title={guides[page.key] ? `${page.title} — ${guides[page.key]!.summary}` : page.title}><PageIcon size={17} strokeWidth={1.8} /><span>{page.title}</span>{!!badge && <i className="sn-badge">{badge}</i>}</NavLink>
          {!here && list.length > 0 && <button className={`sn-more ${expanded ? 'open' : ''}`} aria-label={`${expanded ? 'Hide' : 'Show'} ${page.title} views`} aria-expanded={expanded} onClick={() => toggle(page.key)}><ChevronDown size={15} /></button>}
        </div>
        {expanded && list.length > 0 && <div className="sn-views" role="list">{list.map((v) => {
          const active = live ? live.tab === v : false
          return <button key={v} role="listitem" className={active ? 'on' : ''} aria-current={active ? 'true' : undefined}
            onClick={() => { if (live) live.pick(v); navigate(`${page.path}?tab=${encodeURIComponent(v)}`, { replace: here }) }}>{v}</button>
        })}</div>}
      </div>
    })}</nav>
    {recentShown.length > 0 && <><div className="sn-h">Recent</div>
      <div className="sn-links">{recentShown.map((r) => <Link key={r.key} to={r.path} className="sn-link small" title={guides[r.key]?.summary ?? r.title}><History size={15} /><span>{r.title}</span></Link>)}</div></>}
    {section.links.length > 0 && <><div className="sn-h">Shortcuts</div>
      <div className="sn-links">{section.links.map((l) => <Link key={l.to} to={l.to} className="sn-link small" title={l.label}><Link2 size={15} /><span>{l.label}</span></Link>)}</div></>}
    {actions.length > 0 && <><div className="sn-h">Create</div>
      <div className="sn-create">{actions.map((a) => <button key={a.label} className="sn-link small" title={a.hint} onClick={a.run}><Plus size={15} /><span>{a.label}</span></button>)}</div></>}
    <div className="sn-foot"><Layers3 size={14} /><span>{section.pages.length} pages in {section.title}</span></div>
  </aside>
}

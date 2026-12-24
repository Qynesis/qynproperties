import {
  PlayCircle, BedDouble, Hotel, BookOpen, Banknote, Box, Briefcase, Building2, CalendarDays, ChartLine, ChartNoAxesColumn, ClipboardList, CreditCard, FileChartColumn,
  FileText, Filter, Hammer, House, LayoutGrid, Lock, MessageSquare, MessagesSquare, PanelTop, ReceiptText, Settings, ShieldCheck,
  ShoppingCart, Sparkles, Store, TrendingUp, UserRound, UsersRound, Workflow, Zap, type LucideIcon,
} from 'lucide-react'
import type { Area } from '../features/session/accounts'

export type Screen = {
  key: string; path: string; title: string; group: string; area: Area; icon: LucideIcon; nested?: boolean
}

function screen<Key extends string>(key: Key, path: string, title: string, group: string, icon: LucideIcon, area: Area = 'workspace', nested = false): Screen & { key: Key } {
  return { key, path, title, group, area, icon, nested }
}

export const screens = [
  screen('hotel-admin', '/hotel/admin', 'All hotels', 'hospitality', Hotel),
  screen('hotel', '/hotel', 'Dashboard', 'hospitality', LayoutGrid),
  screen('front-desk', '/hotel/front-desk', 'Front desk', 'hospitality', ClipboardList),
  screen('bookings', '/hotel/bookings', 'Bookings', 'hospitality', BookOpen),
  screen('rooms', '/hotel/rooms', 'Rooms', 'hospitality', BedDouble),
  screen('hotel-staff', '/hotel/staff', 'Staff', 'hospitality', UsersRound),
  screen('hotel-reports', '/hotel/reports', 'Reports', 'hospitality', ChartLine),
  screen('hotel-simulation', '/hotel/simulation', 'Simulation', 'hospitality', PlayCircle),
  screen('hotel-channel', '/hotel/marketplace', 'Marketplace', 'hospitality', Store, 'workspace', true),
  screen('dashboard', '/dashboard', 'Dashboard', 'overview', LayoutGrid),
  screen('twin', '/building-twin', 'Building twin', 'overview', Box),
  screen('copilot', '/copilot', 'AI copilot', 'overview', Sparkles),
  screen('calendar', '/calendar', 'Calendar', 'overview', CalendarDays),
  screen('home', '/home', 'AI home', 'overview', House, 'workspace', true),
  screen('properties', '/properties', 'Properties & units', 'property', Building2),
  screen('twin-builder', '/twin-builder', 'Twin builder', 'property', Box),
  screen('floor-plans', '/floor-plans', 'Floor plans', 'property', PanelTop),
  screen('crm', '/crm', 'CRM & leads', 'leasing', Filter),
  screen('channel', '/marketplace-crm', 'Marketplace CRM', 'leasing', Store),
  screen('leases', '/leases', 'Leases', 'leasing', FileText),
  screen('tenants', '/tenants', 'Tenants', 'leasing', UsersRound),
  screen('owners', '/owners', 'Owners', 'leasing', UserRound),
  screen('invoices', '/invoices', 'Invoices & payments', 'finance', ReceiptText),
  screen('accounting', '/accounting', 'Accounting', 'finance', ChartNoAxesColumn),
  screen('deposits', '/deposits', 'Deposits & expenses', 'finance', Lock),
  screen('reports', '/reports', 'Reports', 'finance', ChartLine),
  screen('maintenance', '/maintenance', 'Maintenance', 'operations', Hammer),
  screen('procurement', '/procurement', 'Procurement & stock', 'operations', ShoppingCart),
  screen('hr', '/hr', 'HR & payroll', 'people', Briefcase),
  screen('messages', '/messages', 'Messages & docs', 'people', MessageSquare),
  screen('chat', '/chat', 'Team chat', 'people', MessagesSquare, 'workspace', true),
  screen('automation', '/automation', 'Automation', 'admin', Zap),
  screen('trust', '/trust', 'Trust & security', 'admin', ShieldCheck),
  screen('settings', '/settings', 'Settings & roles', 'admin', Settings),
  screen('process-maps', '/process-maps', 'Process maps', 'admin', Workflow),
  screen('simulations', '/simulations', 'Simulations', 'property', TrendingUp, 'workspace', true),
  screen('platform-overview', '/platform', 'Overview', 'platform', LayoutGrid, 'platform'),
  screen('erp-solutions', '/platform/erp', 'ERP solutions', 'platform', Building2, 'platform'),
  screen('organizations', '/platform/organizations', 'Organizations', 'platform', Building2, 'platform'),
  screen('plans', '/platform/plans', 'Plans & billing', 'platform', CreditCard, 'platform'),
  screen('access', '/platform/access', 'Staff & access', 'platform', ShieldCheck, 'platform'),
  screen('app-owner', '/platform/owner', 'App owner profile', 'platform', UserRound, 'platform', true),
  screen('owner-portal', '/portal/owner', 'Owner portal', 'portal', Banknote, 'portal'),
  screen('tenant-portal', '/portal/tenant', 'Tenant portal', 'portal', House, 'portal'),
  screen('tenant-request', '/portal/tenant/repair', 'Request repair', 'tenant-portal', ClipboardList, 'portal', true),
  screen('marketplace', '/marketplace', 'Marketplace', 'public', House, 'public'),
  screen('listing', '/marketplace/listing/:id', 'Listing', 'public', Building2, 'public', true),
  screen('tour', '/marketplace/listing/:id/tour', 'Virtual Tour', 'public', Box, 'public', true),
  screen('deal', '/marketplace/listing/:id/deal', 'Secure Deal', 'public', FileChartColumn, 'public', true),
]

export type ScreenKey = typeof screens[number]['key']

export const navGroups = [
  { title: 'Hotel', groups: ['hospitality'] },
  { title: 'Overview', groups: ['overview'] },
  { title: 'Property', groups: ['property'] },
  { title: 'Leasing', groups: ['leasing'] },
  { title: 'Finance', groups: ['finance'] },
  { title: 'Operations', groups: ['operations'] },
  { title: 'People', groups: ['people'] },
  { title: 'Admin', groups: ['admin'] },
  { title: 'Platform', groups: ['platform'] },
  { title: 'Portal', groups: ['portal'] },
]

import { lazy, type ComponentType } from 'react'
import type { Screen, ScreenKey } from './navigation'

type Page = ComponentType<{ screen: Screen }>

function pick<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(async () => ({ default: (await load())[name] }))
}

const hotel = lazy(() => import('../features/hotel/Hotel'))
const marketplace = lazy(() => import('../features/marketplace/Marketplace'))
const portal = lazy(() => import('../features/portals/Portal'))
const overview = () => import('../features/design/screens/Overview')
const twin = () => import('../features/design/screens/TwinScreens')
const leasing = () => import('../features/design/screens/Leasing')
const finance = () => import('../features/design/screens/Finance')
const ops = () => import('../features/design/screens/Operations')
const platform = () => import('../features/design/screens/PlatformScreens')
const people = () => import('../features/design/screens/OpsPeople')

export const pages = {
  'hotel-simulation': lazy(() => import('../features/hotel/Simulation')),
  'hotel-admin': lazy(() => import('../features/hotel/Portfolio')),
  'hotel-reports': lazy(() => import('../features/hotel/Reports')),
  'hotel-staff': lazy(() => import('../features/hotel/Staff')),
  hotel: lazy(() => import('../features/hotel/Dashboard')),
  'front-desk': hotel, bookings: hotel, rooms: hotel,
  dashboard: pick(overview, 'Dashboard'), copilot: pick(overview, 'Copilot'), calendar: pick(overview, 'Calendar'), home: pick(overview, 'Home'),
  twin: pick(twin, 'BuildingTwin'), 'floor-plans': pick(twin, 'FloorPlans'), 'twin-builder': pick(twin, 'TwinBuilder'),
  properties: pick(leasing, 'Properties'), crm: pick(leasing, 'Crm'), leases: pick(() => import('../features/leasing/Leases'), 'Leases'), tenants: pick(leasing, 'Tenants'), owners: pick(leasing, 'Owners'),
  invoices: pick(() => import('../features/billing/Invoices'), 'Invoices'), accounting: pick(finance, 'Accounting'), deposits: pick(finance, 'Deposits'), reports: pick(finance, 'Reports'),
  maintenance: pick(people, 'Maintenance'), procurement: pick(ops, 'Procurement'), hr: pick(people, 'Hr'), messages: pick(ops, 'Messages'), 'process-maps': pick(people, 'ProcessMaps'),
  automation: pick(ops, 'Automation'), trust: pick(ops, 'Trust'), settings: pick(ops, 'SettingsRoles'),
  channel: lazy(() => import('../features/marketplace/crm/ChannelCrm')), 'hotel-channel': lazy(() => import('../features/marketplace/crm/ChannelCrm')),
  'erp-solutions': lazy(() => import('../features/platform/ErpSolutions')),
  'platform-overview': pick(platform, 'PlatformOverview'), organizations: pick(platform, 'Organizations'), plans: pick(platform, 'Plans'), access: pick(platform, 'StaffAccess'),
  chat: lazy(() => import('../features/messaging/TeamChat')),
  simulations: lazy(() => import('../features/simulations/Simulations')),
  'app-owner': lazy(() => import('../features/platform/Platform')),
  'owner-portal': portal,
  'tenant-portal': portal,
  'tenant-request': portal,
  marketplace,
  listing: marketplace,
  tour: marketplace,
  deal: marketplace,
} satisfies Record<ScreenKey, Page>


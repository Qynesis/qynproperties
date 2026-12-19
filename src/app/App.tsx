import { Component, lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { allows } from '../features/session/accounts'
import { SessionProvider, useSession } from '../features/session/session'
import { DesignProviders } from '../features/design/Providers'
import { EmptyState, Loading } from '../shared/ui/Primitives'
import { screens, type Screen } from './navigation'
import { Shell } from './Shell'

const Platform = lazy(() => import('../features/platform/Platform'))
const Portal = lazy(() => import('../features/portals/Portal'))
const Marketplace = lazy(() => import('../features/marketplace/Marketplace'))
const DemoLogin = lazy(() => import('../features/session/DemoLogin'))
const Simulations = lazy(() => import('../features/simulations/Simulations'))
const TeamChat = lazy(() => import('../features/messaging/TeamChat'))

type Mod = Record<string, ComponentType>
const pick = (loader: () => Promise<unknown>, name: string): LazyExoticComponent<ComponentType> =>
  lazy(() => loader().then((mod) => ({ default: (mod as Mod)[name]! })))
const overview = () => import('../features/design/screens/Overview')
const twin = () => import('../features/design/screens/TwinScreens')
const leasing = () => import('../features/design/screens/Leasing')
const finance = () => import('../features/design/screens/Finance')
const ops = () => import('../features/design/screens/Operations')
const platform = () => import('../features/design/screens/PlatformScreens')
const people = () => import('../features/design/screens/OpsPeople')

const designScreens: Record<string, LazyExoticComponent<ComponentType>> = {
  dashboard: pick(overview, 'Dashboard'), copilot: pick(overview, 'Copilot'), calendar: pick(overview, 'Calendar'), home: pick(overview, 'Home'),
  twin: pick(twin, 'BuildingTwin'), 'floor-plans': pick(twin, 'FloorPlans'), 'twin-builder': pick(twin, 'TwinBuilder'),
  properties: pick(leasing, 'Properties'), crm: pick(leasing, 'Crm'), leases: pick(leasing, 'Leases'), tenants: pick(leasing, 'Tenants'), owners: pick(leasing, 'Owners'),
  invoices: pick(finance, 'Invoices'), accounting: pick(finance, 'Accounting'), deposits: pick(finance, 'Deposits'), reports: pick(finance, 'Reports'),
  maintenance: pick(people, 'Maintenance'), procurement: pick(ops, 'Procurement'), hr: pick(people, 'Hr'), messages: pick(ops, 'Messages'), 'process-maps': pick(people, 'ProcessMaps'),
  automation: pick(ops, 'Automation'), trust: pick(ops, 'Trust'), settings: pick(ops, 'SettingsRoles'),
  'platform-overview': pick(platform, 'PlatformOverview'), organizations: pick(platform, 'Organizations'), plans: pick(platform, 'Plans'), access: pick(platform, 'StaffAccess'),
}

class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <div className="recovery"><EmptyState title="This page could not load" description="Refresh the workspace and try again." /><button className="ds-btn dark" onClick={() => window.location.reload()}>Refresh page</button></div>
    return this.props.children
  }
}

function ScreenContent({ screen }: { screen: Screen }) {
  const { account } = useSession()
  if (!allows(account, screen.area, screen.key, screen.group)) {
    return <div className="recovery"><EmptyState title="Access restricted" description={`${account.role} does not have access to ${screen.title}.`} /><Link className="ds-btn dark" to={account.home}>Go to my workspace</Link></div>
  }
  const Design = designScreens[screen.key]
  if (Design) return <Design />
  if (screen.area === 'platform') return <Platform screen={screen} />
  if (screen.area === 'portal') return <Portal screen={screen} />
  if (screen.area === 'public') return <Marketplace screen={screen} />
  if (screen.key === 'chat') return <TeamChat />
  if (screen.key === 'simulations') return <Simulations />
  return <EmptyState title={screen.title} description="This screen is not available in the demo." />
}

function AppRoutes() {
  const { account } = useSession()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const standalone = (s: Screen) => s.area === 'public' || s.key === 'home'

  return <Routes>
    <Route index element={<Navigate replace to="/marketplace" />} />
    <Route path="/demo" element={<LazyScreen key={pathname}><DemoLogin /></LazyScreen>} />
    <Route element={<Shell />}>
      {screens.filter((s) => !standalone(s)).map((s) => <Route key={s.key} path={s.path} element={<LazyScreen key={pathname}><ScreenContent screen={s} /></LazyScreen>} />)}
      <Route path="*" element={<div className="recovery"><EmptyState title="Page not found" description="This page may have moved or the address may be incorrect." /><Link to={account.home} className="ds-btn dark">Go to my workspace</Link></div>} />
    </Route>
    {screens.filter(standalone).map((s) => <Route key={s.key} path={s.path} element={<LazyScreen key={pathname}><ScreenContent screen={s} /></LazyScreen>} />)}
  </Routes>
}

function LazyScreen({ children }: { children: ReactNode }) {
  return <ScreenBoundary><Suspense fallback={<Loading />}>{children}</Suspense></ScreenBoundary>
}

export function App() {
  return <SessionProvider><DesignProviders><AppRoutes /></DesignProviders></SessionProvider>
}

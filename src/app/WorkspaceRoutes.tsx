import { lazy, useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { allows } from '../features/session/accounts'
import { SessionProvider, useSession } from '../features/session/session'
import { DesignProviders } from '../features/design/Providers'
import { EmptyState } from '../shared/ui/Primitives'
import { screens, type Screen } from './navigation'
import { pages } from './screens'
import { screenBlocked } from '../features/platform/erpControl'
import { LazyScreen } from './LazyScreen'
import { Shell } from './Shell'

const Signup = lazy(() => import('../features/session/Signup'))
const DemoLogin = lazy(() => import('../features/session/DemoLogin'))

function ScreenContent({ screen }: { screen: typeof screens[number] }) {
  const { account } = useSession()
  if (!allows(account, screen.area, screen.key, screen.group)) {
    return <div className="recovery"><EmptyState title="Access restricted" description={`${account.role} does not have access to ${screen.title}.`} /><Link className="ds-btn dark" to={account.home}>Go to my workspace</Link></div>
  }
  if (screenBlocked(account, screen.key, screen.group)) {
    return <div className="recovery"><EmptyState title="Turned off by the platform" description={`${screen.title} is not available on this workspace's plan or has been restricted by the app owner. Contact Qynesis support to turn it back on.`} /><Link className="ds-btn dark" to={account.home}>Go to my workspace</Link></div>
  }
  const Page = pages[screen.key]
  return <Page screen={screen} />
}

function AppRoutes() {
  const { account } = useSession()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const standalone = (s: Screen) => s.area === 'public' || s.key === 'home'

  return <Routes>
    <Route index element={<Navigate replace to="/marketplace" />} />
    <Route path="/signup" element={<LazyScreen><Signup /></LazyScreen>} />
    <Route path="/demo" element={<LazyScreen key={pathname}><DemoLogin /></LazyScreen>} />
    <Route element={<Shell />}>
      {screens.filter((s) => !standalone(s)).map((s) => <Route key={s.key} path={s.path} element={<LazyScreen key={pathname}><ScreenContent screen={s} /></LazyScreen>} />)}
      <Route path="*" element={<div className="recovery"><EmptyState title="Page not found" description="This page may have moved or the address may be incorrect." /><Link to={account.home} className="ds-btn dark">Go to my workspace</Link></div>} />
    </Route>
    {screens.filter(standalone).map((s) => <Route key={s.key} path={s.path} element={<LazyScreen key={pathname}><ScreenContent screen={s} /></LazyScreen>} />)}
  </Routes>
}

export default function WorkspaceRoutes() {
  return <SessionProvider><DesignProviders><AppRoutes /></DesignProviders></SessionProvider>
}

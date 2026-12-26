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

/** Pages this account can open — offered when a page is unavailable, so users always have a way forward. */
function Elsewhere({ account, except }: { account: ReturnType<typeof useSession>['account']; except: string }) {
  const open = screens.filter((s) => !s.nested && s.key !== except && s.area === account.area && allows(account, s.area, s.key, s.group) && !screenBlocked(account, s.key, s.group)).slice(0, 8)
  return open.length ? <div className="recovery-links"><small>Pages you can open</small><div>{open.map((s) => <Link key={s.key} to={s.path}><s.icon size={15} />{s.title}</Link>)}</div></div> : null
}

function ScreenContent({ screen }: { screen: typeof screens[number] }) {
  const { account } = useSession()
  if (!allows(account, screen.area, screen.key, screen.group)) {
    return <div className="recovery"><EmptyState title="Access restricted" description={`Your role (${account.role}) does not include ${screen.title}. Ask your company admin to add it to your role, or open one of your pages below.`} /><Link className="ds-btn dark" to={account.home}>Go to my workspace</Link><Elsewhere account={account} except={screen.key} /></div>
  }
  if (screenBlocked(account, screen.key, screen.group)) {
    return <div className="recovery"><EmptyState title="Turned off by the platform" description={`${screen.title} is not available on this workspace's plan or has been restricted by the app owner. Contact Qynesis support to turn it back on.`} /><Link className="ds-btn dark" to={account.home}>Go to my workspace</Link><Elsewhere account={account} except={screen.key} /></div>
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

import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { LazyScreen } from './LazyScreen'

const Requests = lazy(() => import('../features/marketplace/requests/Requests'))
const Investments = lazy(() => import('../features/investments/Investments'))
const WorkspaceRoutes = lazy(() => import('./WorkspaceRoutes'))

export function App() {
  return <LazyScreen>
    <Routes>
      <Route path="/requests" element={<Requests />} />
      <Route path="/invest" element={<Investments />} />
      <Route path="/*" element={<WorkspaceRoutes />} />
    </Routes>
  </LazyScreen>
}

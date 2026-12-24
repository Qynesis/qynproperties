import { Component, Suspense, type ReactNode } from 'react'
import { EmptyState, Loading } from '../shared/ui/Primitives'

class ScreenBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <div className="recovery"><EmptyState title="This page could not load" description="Refresh the workspace and try again." /><button className="ds-btn dark" onClick={() => window.location.reload()}>Refresh page</button></div>
    return this.props.children
  }
}

export function LazyScreen({ children }: { children: ReactNode }) {
  return <ScreenBoundary><Suspense fallback={<Loading />}>{children}</Suspense></ScreenBoundary>
}


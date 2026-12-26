import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react'
import { EmptyState, Loading } from '../shared/ui/Primitives'

/** A newer build replaced the page's code while the tab was open. */
const staleBuild = (e: Error) => /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|error loading dynamically/i.test(e.message)

class ScreenBoundary extends Component<{ children: ReactNode }, { error: Error | null; details: boolean }> {
  state = { error: null as Error | null, details: false }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Screen failed:', error, info.componentStack) }
  render() {
    const { error, details } = this.state
    if (!error) return this.props.children
    const stale = staleBuild(error)
    return <div className="recovery" role="alert">
      <EmptyState title={stale ? 'A new version is available' : 'This page could not load'}
        description={stale ? 'Qynesis was updated while this tab was open. Reload to get the latest version. Your saved data is safe.'
          : 'Something on this page went wrong. Your saved data is safe. Try again, or go back to your workspace home.'} />
      <div className="recovery-actions">
        {stale ? <button className="ds-btn dark" onClick={() => window.location.reload()}>Reload</button>
          : <button className="ds-btn dark" onClick={() => this.setState({ error: null, details: false })}>Try again</button>}
        <a className="ds-btn" href="/">Go home</a>
        {!stale && <button className="ds-btn soft" onClick={() => this.setState({ details: !details })}>{details ? 'Hide details' : 'Show details'}</button>}
      </div>
      {details && <pre className="recovery-details">{error.message}</pre>}
    </div>
  }
}

export function LazyScreen({ children }: { children: ReactNode }) {
  return <ScreenBoundary><Suspense fallback={<Loading />}>{children}</Suspense></ScreenBoundary>
}

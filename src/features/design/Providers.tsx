import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { matchPath, useLocation } from 'react-router-dom'
import { Toasts, UIContext, type Flow, type UI } from './kit'
import { DesignStore, useStore } from './store'
import { screens } from '../../app/navigation'
import { useSession } from '../session/session'
import { readLocal, writeLocal } from '../../shared/lib/storage'

const AiChat = lazy(() => import('./ai/AiChat').then(m => ({ default: m.AiChat })))
const FlowHost = lazy(() => import('./flows').then(m => ({ default: m.FlowHost })))
const CommandPalette = lazy(() => import('./flows').then(m => ({ default: m.CommandPalette })))
const Notifications = lazy(() => import('./flows').then(m => ({ default: m.Notifications })))

function UIProvider({ children, onMenu }: { children: ReactNode; onMenu: () => void }) {
  const { ds } = useStore()
  const { account } = useSession()
  const { pathname } = useLocation()
  const [flow, setFlow] = useState<Flow | null>(null)
  const [overlay, setOverlay] = useState<'search' | 'notifications' | null>(null)
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([])
  const [aiOpen, setAiOpen] = useState(false)
  const [aiPrompt, setAiPrompt] = useState<string | undefined>()
  const [theme, setTheme] = useState<'light' | 'dark'>(() => readLocal('theme', 'light', (v): v is 'light' | 'dark' => v === 'light' || v === 'dark'))
  const counter = useRef(0)
  const hotel = account.workspace?.service === 'hotel'
  const page = screens.find((s) => matchPath(s.path, pathname))?.key ?? 'dashboard'
  useEffect(() => { document.documentElement.dataset.theme = theme; writeLocal('theme', theme) }, [theme])
  const toast = useCallback((message: string) => {
    const id = ++counter.current
    setToasts((list) => [...list.slice(-2), { id, message }])
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200)
  }, [])
  const ui = useMemo<UI>(() => ({
    toast, open: (next) => { setOverlay(null); setFlow(next) }, openSearch: () => setOverlay('search'),
    openNotifications: () => setOverlay('notifications'), openMenu: onMenu, unread: !ds.notificationsRead,
    ai: (prompt) => { setOverlay(null); setAiPrompt(prompt); setAiOpen(true) }, closeAi: () => setAiOpen(false),
    theme, toggleTheme: () => setTheme((t) => t === 'light' ? 'dark' : 'light'),
  }), [toast, onMenu, ds.notificationsRead, theme])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (hotel || pathname === '/signup') return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setFlow(null); setOverlay('search') }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') { event.preventDefault(); setAiOpen((o) => !o) }
      if (event.key === 'Escape') setAiOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hotel, pathname])
  const showFab = !hotel && pathname !== '/signup' && !pathname.startsWith('/marketplace') && account.area === 'workspace' && page !== 'copilot' && !pathname.startsWith('/demo')

  return <UIContext.Provider value={ui}>
    {children}
    {showFab && !aiOpen && <button className="ai-fab" onClick={() => ui.ai()} aria-label="Ask AI (⌘J)"><Sparkles size={18} /><span>Ask AI</span><kbd>⌘J</kbd></button>}
    <Suspense fallback={<div role="status" className="ds-toast">Loading…</div>}>
    {aiOpen && <><button className="ai-scrim" aria-label="Close assistant" onClick={() => setAiOpen(false)} /><aside className="ai-drawer" aria-label="AI assistant">
      <AiChat variant="drawer" context={page} prompt={aiPrompt} onPromptUsed={() => setAiPrompt(undefined)} /></aside></>}
    {overlay === 'search' && <CommandPalette close={() => setOverlay(null)} />}
    {overlay === 'notifications' && <Notifications close={() => setOverlay(null)} />}
    {flow && <FlowHost key={JSON.stringify(flow)} flow={flow} close={() => setFlow(null)} />}
    </Suspense>
    <Toasts items={toasts} />
  </UIContext.Provider>
}

export const MenuBus = { open: () => {} }

export function DesignProviders({ children }: { children: ReactNode }) {
  const onMenu = useCallback(() => MenuBus.open(), [])
  const { account: { workspace } } = useSession()
  return <DesignStore key={workspace?.id} scope={workspace?.id} hotel={workspace?.service === 'hotel'}><UIProvider onMenu={onMenu}>{children}</UIProvider></DesignStore>
}

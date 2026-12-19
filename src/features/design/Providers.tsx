import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { matchPath, useLocation } from 'react-router-dom'
import { CommandPalette, FlowHost, Notifications } from './flows'
import { Toasts, UIContext, type Flow, type UI } from './kit'
import { DesignStore, useStore } from './store'
import { AiChat } from './ai/AiChat'
import { screens } from '../../app/navigation'
import { useSession } from '../session/session'
import { readLocal, writeLocal } from '../../shared/lib/storage'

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
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setFlow(null); setOverlay('search') }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') { event.preventDefault(); setAiOpen((o) => !o) }
      if (event.key === 'Escape') setAiOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const showFab = account.area === 'workspace' && page !== 'copilot' && !pathname.startsWith('/demo')

  return <UIContext.Provider value={ui}>
    {children}
    {showFab && !aiOpen && <button className="ai-fab" onClick={() => ui.ai()} aria-label="Ask AI (⌘J)"><Sparkles size={18} /><span>Ask AI</span><kbd>⌘J</kbd></button>}
    {aiOpen && <><button className="ai-scrim" aria-label="Close assistant" onClick={() => setAiOpen(false)} /><aside className="ai-drawer" aria-label="AI assistant">
      <AiChat variant="drawer" context={page} prompt={aiPrompt} onPromptUsed={() => setAiPrompt(undefined)} /></aside></>}
    {overlay === 'search' && <CommandPalette close={() => setOverlay(null)} />}
    {overlay === 'notifications' && <Notifications close={() => setOverlay(null)} />}
    {flow && <FlowHost key={JSON.stringify(flow)} flow={flow} close={() => setFlow(null)} />}
    <Toasts items={toasts} />
  </UIContext.Provider>
}

export const MenuBus = { open: () => {} }

export function DesignProviders({ children }: { children: ReactNode }) {
  const onMenu = useCallback(() => MenuBus.open(), [])
  return <DesignStore><UIProvider onMenu={onMenu}>{children}</UIProvider></DesignStore>
}

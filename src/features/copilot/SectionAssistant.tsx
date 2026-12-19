import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, FileText, RotateCcw, Sparkles } from 'lucide-react'
import type { Screen } from '../../app/navigation'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { EmptyState } from '../../shared/ui/Primitives'
import { workspaceRequest } from '../messaging/chatHttp'
import { readPlatformSettings } from '../platform/platformSettings'
import { workflows } from '../records/workspaceCatalog'
import { allows, type Account } from '../session/accounts'
import { useSession } from '../session/session'
import { analyzeContext, type Analysis } from './contextAnalysis'
import type { SectionDetails } from './sectionContext'
import './assistant.css'

type Turn = { question: string; analysis: Analysis; generated?: string }

function validTurns(value: unknown): value is Turn[] {
  return Array.isArray(value) && value.every((turn) => turn && typeof turn.question === 'string' && typeof turn.analysis?.summary === 'string' &&
    ['items', 'sources', 'recordIds'].every((key) => Array.isArray(turn.analysis[key]) && turn.analysis[key].every((item: unknown) => typeof item === 'string')))
}

type Props = { screen: Screen; snapshot?: string; details?: SectionDetails }

function AssistantChat({ screen, snapshot = '', details, account }: Props & { account: Account }) {
  const storageKey = ['analysis', account.id, screen.key, details?.contextKey ?? 'section'].join(':')
  const [turns, setTurns] = useState(() => readLocal(storageKey, [], validTurns))
  const [query, setQuery] = useState('')
  const [connected, setConnected] = useState(false)
  const [useModel, setUseModel] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [notice, setNotice] = useState('')
  const inFlight = useRef<AbortController | null>(null)
  const transcript = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const loader = new AbortController()
    workspaceRequest<{ connected: boolean }>(account.id, '/api/assistant', { signal: loader.signal }).then((response) => setConnected(response.connected)).catch(() => {})
    return () => { loader.abort(); inFlight.current?.abort() }
  }, [account.id])

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [turns, waiting])

  function persist(next: Turn[]) {
    const bounded = next.slice(-18)
    setTurns(bounded)
    writeLocal(storageKey, bounded)
  }

  async function ask(text: string) {
    const question = text.trim()
    if (!question || inFlight.current) return
    const last = turns.at(-1)
    const analysis = analyzeContext(screen, account, question, snapshot, details, last && { question: last.question, recordIds: last.analysis.recordIds })
    const updated = [...turns, { question, analysis }]
    setQuery('')
    setNotice('')
    persist(updated)
    if (!useModel || !connected) return
    const controller = new AbortController()
    inFlight.current = controller
    setWaiting(true)
    try {
      const context = [screen.title, snapshot, analysis.summary, ...analysis.items, ...analysis.sources].filter(Boolean).join('\n').slice(0, 6500)
      const history = turns.slice(-3).map((turn) => 'Question: ' + turn.question + '\nAnswer: ' + (turn.generated ?? turn.analysis.summary)).join('\n').slice(-1600)
      const response = await workspaceRequest<{ answer: string }>(account.id, '/api/assistant', {
        method: 'POST', signal: controller.signal, body: JSON.stringify({ question, context, history }),
      })
      if (!controller.signal.aborted) persist([...turns, { question, analysis, generated: response.answer }])
    } catch (error) {
      if (!controller.signal.aborted) setNotice(error instanceof Error ? error.message : 'The local answer is shown.')
    } finally {
      if (!controller.signal.aborted) {
        inFlight.current = null
        setWaiting(false)
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(query)
  }

  const prompts = [...(workflows[screen.key]?.prompts ?? ['Summarize this view'])]
  if (details?.conversation) prompts.splice(0, prompts.length, 'Summarize recent messages', 'Find action items')
  else if (workflows[screen.key] && screen.key !== 'reports') prompts.push('Analyze priorities and next steps')
  if (snapshot && screen.key === 'messages') prompts.unshift('Summarize my messaging outbox')
  if (snapshot && screen.key === 'reports') prompts.unshift('Summarize the current report')

  return <section className="section-assistant" aria-label={screen.title + ' assistant'}>
    <div className="assistant-context"><span className="icon-tile mint"><Sparkles size={18} /></span>
      <div><strong>{screen.title}</strong><p>{snapshot || 'Uses records available to your workspace role.'}</p></div>
      {turns.length > 0 && <button className="button secondary assistant-reset" type="button" disabled={waiting} onClick={() => { persist([]); setNotice('') }}><RotateCcw size={15} /> New chat</button>}
    </div>
    <div className="assistant-prompts">{prompts.map((prompt) => <button key={prompt} className="button secondary" type="button" disabled={waiting} onClick={() => void ask(prompt)}>{prompt}</button>)}</div>
    {turns.length > 0 && <div className="assistant-transcript" ref={transcript} role="log" aria-label="Analysis conversation">
      {turns.map(({ question, analysis, generated }, index) => <article className="assistant-turn" key={index}>
        <div className="assistant-question">{question}</div>
        <div className="ai-answer">
          <span className="assistant-mode">{generated ? 'Connected model' : 'Local analysis'}</span>
          <p>{generated ?? analysis.summary}</p>
          {!generated && !!analysis.items.length && <ul>{analysis.items.map((item, position) => <li key={position}>{item}</li>)}</ul>}
          {!!analysis.sources.length && <details><summary><FileText size={14} /> Context references ({analysis.sources.length})</summary><ul>{analysis.sources.map((source, position) => <li key={position}>{source}</li>)}</ul></details>}
        </div>
      </article>)}
    </div>}
    {waiting && <p role="status" className="muted">Connected model is analyzing this view…</p>}
    {notice && <p className="form-error" role="status">{notice}</p>}
    {connected && <label className="assistant-model"><input type="checkbox" checked={useModel} disabled={waiting} onChange={(event) => setUseModel(event.target.checked)} /> Send this view and recent turns to the connected OpenAI model</label>}
    <form className="ask-form" onSubmit={submit}>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={turns.length ? 'Ask a follow-up…' : 'Ask about ' + screen.title.toLowerCase() + '…'} aria-label="Ask about this section" maxLength={1500} required />
      <button className="button primary" disabled={waiting || !query.trim()} aria-label="Ask question"><ArrowUp size={18} /></button>
    </form>
  </section>
}

export default function SectionAssistant(props: Props) {
  const { account } = useSession()
  const { screen, details } = props
  if (!allows(account, screen.area, screen.key, screen.group)) return null
  if (!readPlatformSettings().workspaceAi) return <EmptyState title="Workspace AI is paused" description="The App Owner has paused the workspace assistant." />
  return <AssistantChat key={[account.id, screen.key, details?.contextKey].join(':')} {...props} account={account} />
}

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, Check, Copy, MessageSquarePlus, PanelLeft, RotateCcw, Sparkles, Square, Trash2, X, Zap } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { readLocal, writeLocal } from '../../../shared/lib/storage'
import { useSession } from '../../session/session'
import { useStore } from '../store'
import { useUI } from '../kit'
import { execute, pageLabel, respond, suggestions, type Block, type Memory } from './engine'

type Msg = { id: string; role: 'user' | 'assistant'; text?: string; blocks?: Block[] }
type Thread = { id: string; title: string; updated: number; messages: Msg[]; memory: Memory }
const uid = () => Math.random().toString(36).slice(2, 10)

function seedThreads(): Thread[] {
  return [{
    id: 'seed', title: "Shops in Central Plaza that haven't paid", updated: Date.now() - 3600_000, memory: { tenants: ['Shapla Electronics', 'Karim Telecom', 'Nabil Shoes', 'Mim Cosmetics'] },
    messages: [
      { id: 's1', role: 'user', text: "Which shops in Central Plaza haven't paid December rent?" },
      { id: 's2', role: 'assistant', blocks: [{ t: 'text', md: "**6 shops haven't paid** — ৳ 1,92,000 in total. 2 are on the 1st floor near the escalator. Here are the most urgent:" },
        { t: 'table', head: ['Shop', 'Tenant', 'Owed', 'Late', 'Risk'], rows: [['1-B2', 'Shapla Electronics', '৳ 34,000', '37 d', 'High'], ['G-A4', 'Karim Telecom', '৳ 38,000', '7 d', 'Low'], ['1-C5', 'Nabil Shoes', '৳ 26,000', '21 d', 'Medium'], ['2-A1', 'Mim Cosmetics', '৳ 30,000', '12 d', 'Medium']] },
        { t: 'chips', items: ['Remind them', 'Show urgent work orders', 'What should I charge for the vacant flat 7C?'] }] },
      { id: 's3', role: 'user', text: 'What should I charge for the vacant flat 7C?' },
      { id: 's4', role: 'assistant', blocks: [{ t: 'text', md: 'Similar 3-bed flats within 1 km of Gulshan Lake let for **৳ 78,000–92,000**. 7C has a lake view and is on a high floor, so **৳ 85,000** is right. Expect it to let in about **12 days**; at ৳ 92,000 it would take about 30 days.' }] },
    ],
  }]
}
const isThreads = (v: unknown): v is Thread[] => Array.isArray(v) && v.every((t) => t && typeof t.id === 'string' && Array.isArray(t.messages))

// ---------- tiny markdown ----------
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, i) => part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b>
    : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part.startsWith('*') && part.length > 2 ? <em key={i}>{part.slice(1, -1)}</em> : <Fragment key={i}>{part}</Fragment>)
}
function Markdown({ md }: { md: string }) {
  const lines = md.split('\n')
  const out: ReactNode[] = []
  let list: string[] = []
  const flush = () => { if (list.length) { out.push(<ul key={out.length}>{list.map((x, i) => <li key={i}>{inline(x)}</li>)}</ul>); list = [] } }
  lines.forEach((line) => { if (line.startsWith('- ')) list.push(line.slice(2)); else { flush(); if (line.trim()) out.push(<p key={out.length}>{inline(line)}</p>) } })
  flush()
  return <div className="ai-md">{out}</div>
}
const blockLen = (b: Block) => b.t === 'text' ? b.md.length : 40

export function AiChat({ context, variant, prompt, onPromptUsed }: { context: string; variant: 'page' | 'drawer'; prompt?: string; onPromptUsed?: () => void }) {
  const { account } = useSession()
  const { ds, update } = useStore()
  const ui = useUI()
  const navigate = useNavigate()
  const key = 'ai-chats:' + account.id
  const [threads, setThreads] = useState<Thread[]>(() => readLocal(key, seedThreads(), isThreads))
  const [activeId, setActiveId] = useState<string>(() => variant === 'page' ? (threads[0]?.id ?? '') : '')
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState<{ id: string; shown: number; total: number } | null>(null)
  const [autoRun, setAutoRun] = useState(() => readLocal('ai-autorun', false, (v): v is boolean => typeof v === 'boolean'))
  const [sidebar, setSidebar] = useState(true)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const active = threads.find((t) => t.id === activeId)
  const title = pageLabel[context] ?? 'Workspace'

  useEffect(() => { writeLocal(key, threads.slice(0, 30)) }, [threads, key])
  useEffect(() => { writeLocal('ai-autorun', autoRun) }, [autoRun])
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }) }, [active?.messages.length, streaming?.shown])
  useEffect(() => {
    if (!streaming) return
    const t = window.setInterval(() => setStreaming((s) => s && s.shown < s.total ? { ...s, shown: s.shown + 5 } : null), 16)
    return () => window.clearInterval(t)
  }, [streaming?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (prompt) { send(prompt); onPromptUsed?.() } }, [prompt]) // eslint-disable-line react-hooks/exhaustive-deps

  function patchThread(id: string, change: (t: Thread) => Thread) { setThreads((list) => list.map((t) => t.id === id ? change(t) : t)) }

  function send(text: string, threadId = activeId) {
    const q = text.trim()
    if (!q || streaming) return
    let thread = threads.find((t) => t.id === threadId)
    if (!thread) { thread = { id: uid(), title: q.length > 42 ? q.slice(0, 42) + '…' : q, updated: Date.now(), messages: [], memory: {} }; setThreads((l) => [thread!, ...l]); setActiveId(thread.id) }
    const reply = respond(q, { ds, page: context, pageTitle: title, user: account.name, memory: thread.memory })
    let blocks = reply.blocks
    let memory = reply.memory
    if (autoRun) blocks = blocks.map((b) => {
      if (b.t !== 'action') return b
      const r = execute(b.kind, b.fields, update)
      memory = { ...memory, ...r.memory }
      return { ...b, status: 'done' as const, result: r.result }
    })
    const user: Msg = { id: uid(), role: 'user', text: q }
    const bot: Msg = { id: uid(), role: 'assistant', blocks }
    const tid = thread.id
    setThreads((list) => list.map((t) => t.id === tid ? { ...t, updated: Date.now(), memory, messages: [...t.messages, user, bot] } : t).sort((a, b) => b.updated - a.updated))
    setStreaming({ id: bot.id, shown: 0, total: blocks.reduce((a, b) => a + blockLen(b), 0) })
    setInput('')
  }

  function runAction(msgId: string, index: number, confirm: boolean) {
    if (!active) return
    const msg = active.messages.find((m) => m.id === msgId)
    const block = msg?.blocks?.[index]
    if (!block || block.t !== 'action') return
    const r = confirm ? execute(block.kind, block.fields, update) : null
    patchThread(active.id, (t) => ({ ...t, memory: { ...t.memory, ...r?.memory }, messages: t.messages.map((m) => m.id !== msgId ? m : { ...m, blocks: m.blocks!.map((b, i) => i === index && b.t === 'action' ? { ...b, status: confirm ? 'done' : 'cancelled', result: r?.result } : b) }) }))
    if (r) ui.toast(r.result.replace(/\*\*/g, '').slice(0, 90))
  }
  function editField(msgId: string, index: number, fieldKey: string, value: string) {
    if (!active) return
    patchThread(active.id, (t) => ({ ...t, messages: t.messages.map((m) => m.id !== msgId ? m : { ...m, blocks: m.blocks!.map((b, i) => i === index && b.t === 'action' ? { ...b, fields: b.fields.map((f) => f.key === fieldKey ? { ...f, value } : f) } : b) }) }))
  }
  function regenerate(msgId: string) {
    if (!active) return
    const idx = active.messages.findIndex((m) => m.id === msgId)
    const q = active.messages[idx - 1]?.text
    if (!q) return
    patchThread(active.id, (t) => ({ ...t, messages: t.messages.slice(0, idx - 1) }))
    window.setTimeout(() => send(q, active.id), 0)
  }
  const groups = useMemo(() => {
    const day = 86400_000
    const now = Date.now()
    return [['Today', threads.filter((t) => now - t.updated < day)], ['Earlier', threads.filter((t) => now - t.updated >= day)]] as const
  }, [threads])

  function renderBlocks(msg: Msg) {
    const blocks = msg.blocks ?? []
    let budget = streaming?.id === msg.id ? streaming.shown : Infinity
    const out: ReactNode[] = []
    for (let i = 0; i < blocks.length; i += 1) {
      const b = blocks[i]!
      if (budget <= 0) break
      if (b.t === 'text') { out.push(<Markdown key={i} md={budget < b.md.length ? b.md.slice(0, budget) + ' ▍' : b.md} />); budget -= b.md.length; continue }
      budget -= 40
      if (b.t === 'table') out.push(<div key={i} className="ai-table-wrap"><table className="ds-table inner"><thead><tr>{b.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div>)
      if (b.t === 'chips') out.push(<div key={i} className="ai-chips">{b.items.map((c) => <button key={c} className="ds-chip" onClick={() => send(c)}>{c}</button>)}</div>)
      if (b.t === 'link') out.push(<Link key={i} className="ds-btn sm" to={b.to}>{b.label}</Link>)
      if (b.t === 'action') out.push(<div key={i} className={`ai-action ${b.status}`}>
        <div className="ai-action-head"><span className="ai-fn"><Zap size={14} />{b.kind.replace(/_/g, ' ')}</span><b>{b.title}</b>{b.status === 'pending' && <small>Auto-filled from your message</small>}</div>
        <div className="ai-fields">{b.fields.map((f) => <label key={f.key}><span>{f.label}</span>{b.status !== 'pending' ? <b>{f.value || '—'}</b>
          : f.options ? <select value={f.value} onChange={(e) => editField(msg.id, i, f.key, e.target.value)}>{[...new Set([f.value, ...f.options])].filter(Boolean).map((o) => <option key={o}>{o}</option>)}</select>
            : <input value={f.value} placeholder={f.label} onChange={(e) => editField(msg.id, i, f.key, e.target.value)} />}</label>)}</div>
        {b.status === 'pending' ? <div className="ai-action-foot"><button className="ds-btn sm" onClick={() => runAction(msg.id, i, false)}>Cancel</button><button className="ds-btn sm dark" onClick={() => runAction(msg.id, i, true)}><Check size={14} />Confirm & run</button></div>
          : b.status === 'done' ? <div className="ai-result"><Check size={15} /><Markdown md={b.result ?? 'Done'} /></div> : <div className="ai-result muted">Cancelled — nothing was changed.</div>}
      </div>)
    }
    return out
  }

  const empty = !active || active.messages.length === 0
  return <div className={`ai-chat ${variant} ${sidebar ? '' : 'no-side'}`}>
    {variant === 'page' && sidebar && <aside className="ai-side">
      <button className="ai-new" onClick={() => { setActiveId(''); inputRef.current?.focus() }}><MessageSquarePlus size={17} />New chat</button>
      {groups.map(([label, list]) => list.length > 0 && <div key={label}><div className="ai-side-h">{label}</div>
        {list.map((t) => <div key={t.id} className={`ai-thread ${t.id === activeId ? 'sel' : ''}`}><button onClick={() => setActiveId(t.id)}>{t.title}</button>
          <button className="ai-del" aria-label={`Delete ${t.title}`} onClick={() => { setThreads((l) => l.filter((x) => x.id !== t.id)); if (t.id === activeId) setActiveId('') }}><Trash2 size={14} /></button></div>)}</div>)}
    </aside>}
    <section className="ai-main">
      <header className="ai-top">
        {variant === 'page' && <button className="ds-icon-btn" aria-label="Toggle chat history" onClick={() => setSidebar((s) => !s)}><PanelLeft size={18} /></button>}
        {variant === 'drawer' && <select className="ai-history" value={activeId} onChange={(e) => setActiveId(e.target.value)} aria-label="Chat history"><option value="">New chat</option>{threads.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>}
        <span className="ai-context" title="The assistant uses this page as context"><Sparkles size={13} />Context: {title}</span>
        <span className="grow" />
        <label className="ai-auto" title="Run actions immediately instead of asking to confirm"><input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />Auto-run actions</label>
        {variant === 'drawer' && <button className="ds-icon-btn" aria-label="New chat" onClick={() => setActiveId('')}><MessageSquarePlus size={17} /></button>}
        {variant === 'drawer' && <button className="ds-icon-btn" aria-label="Close assistant" onClick={() => ui.closeAi()}><X size={18} /></button>}
      </header>
      <div className="ai-log" ref={logRef}>
        {empty ? <div className="ai-empty"><span className="ai-orb"><Sparkles size={26} /></span><h2>What can I help with?</h2><p>I see <b>{title}</b> and your whole workspace. Ask a question, or tell me what to do and I'll fill in the form.</p>
          <div className="ai-cards">{suggestions(context).map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div></div>
          : <div className="ai-msgs">{active!.messages.map((m) => m.role === 'user'
            ? <div key={m.id} className="ai-user"><div>{m.text}</div></div>
            : <div key={m.id} className="ai-bot"><span className="ai-avatar"><Sparkles size={15} /></span><div className="ai-body">{renderBlocks(m)}
              {streaming?.id !== m.id && <div className="ai-tools"><button aria-label="Copy answer" onClick={() => { navigator.clipboard?.writeText((m.blocks ?? []).map((b) => b.t === 'text' ? b.md.replace(/\*/g, '') : b.t === 'table' ? b.rows.map((r) => r.join('\t')).join('\n') : '').join('\n')); ui.toast('Copied') }}><Copy size={14} /></button>
                <button aria-label="Regenerate" onClick={() => regenerate(m.id)}><RotateCcw size={14} /></button></div>}</div></div>)}</div>}
      </div>
      <form className="ai-composer" onSubmit={(e) => { e.preventDefault(); send(input) }}>
        <textarea ref={inputRef} rows={1} value={input} placeholder={`Message the AI about ${title.toLowerCase()}… e.g. "fix the leaking tap in 7C, urgent"`} aria-label="Message the AI assistant"
          onChange={(e) => { setInput(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(180, e.target.scrollHeight) + 'px' }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }} />
        {streaming ? <button type="button" className="ai-send stop" aria-label="Stop" onClick={() => setStreaming(null)}><Square size={14} /></button>
          : <button className="ai-send" aria-label="Send" disabled={!input.trim()}><ArrowUp size={18} /></button>}
      </form>
      <p className="ai-foot">Answers use Rahman Properties data only. Actions always show the filled-in fields first{autoRun ? ' — auto-run is on' : ''}. <button className="ds-link" onClick={() => navigate('/process-maps')}>See process maps</button></p>
    </section>
  </div>
}

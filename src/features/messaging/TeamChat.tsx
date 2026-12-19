import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Globe2, Hash, Lock, MessageCircle, Plus, Reply, Search, Send, UserRound, UsersRound, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, EmptyState, PageHeading } from '../../shared/ui/Primitives'
import { Dialog } from '../../shared/ui/Dialog'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { useSectionSnapshot, type SectionDetails } from '../copilot/sectionContext'
import { allows, initials } from '../session/accounts'
import { useSession } from '../session/session'
import { chatRequest, useChatPoll } from './chatHttp'
import type { ChatChannel, ChatDirectory, ChatMessage, ChatPerson, MessagePage } from './chatTypes'
import './teamChat.css'

const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function mergePage(current: MessagePage | null, next: MessagePage): MessagePage {
  if (!current) return next
  const merged = new Map(current.messages.map((message) => [message.id, message]))
  next.messages.forEach((message) => merged.set(message.id, message))
  if (merged.size === current.messages.length && (current.hasOlder || !next.hasOlder)) return current
  return { messages: [...merged.values()].sort((a, b) => a.sequence - b.sequence), hasOlder: current.hasOlder || next.hasOlder }
}

function ChannelDialog({ mode, people, account, onClose, onCreated }: {
  mode: 'room' | 'direct'; people: ChatPerson[]; account: string; onClose: () => void; onCreated: (channel: ChatChannel) => void
}) {
  const [visibility, setVisibility] = useState('workspace')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const body = mode === 'direct'
      ? { kind: mode, recipient: form.get('recipient') }
      : { kind: mode, name: form.get('name'), description: form.get('description'), visibility, members: form.getAll('members') }
    setSaving(true)
    setError('')
    try {
      onCreated(await chatRequest<ChatChannel>(account, '/channels', { method: 'POST', body: JSON.stringify(body) }))
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not create the conversation.')
    } finally {
      setSaving(false)
    }
  }

  return <Dialog title={mode === 'room' ? 'Create a room' : 'New direct message'} onClose={onClose} dismissOnBackdrop={false} wide>
    <form className="stack-form" onSubmit={submit}>
      {mode === 'direct' ? <label>Workspace member<select required name="recipient" defaultValue=""><option value="" disabled>Select a person</option>{people.map((person) => <option value={person.id} key={person.id}>{person.name} · {person.role}</option>)}</select></label> : <>
        <label>Room name<input required name="name" maxLength={64} placeholder="Example: Greenfield property team" /></label>
        <label>Description<textarea name="description" maxLength={180} rows={2} /></label>
        <label>Room access<select value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="workspace">Any workspace member can join</option><option value="invite">Invite-only</option></select></label>
        <fieldset className="chat-member-picker"><legend>Initial members</legend>{people.map((person) => <label key={person.id}><input name="members" type="checkbox" value={person.id} /> {person.name}</label>)}</fieldset>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Opening…' : mode === 'room' ? 'Create room' : 'Open conversation'}</button></div>
    </form>
  </Dialog>
}

function Conversation({ channel, actor, draft, onDraft, onActivity, onSeen, onContext }: {
  channel: ChatChannel; actor: string; draft: string; onDraft: (value: string) => void; onActivity: () => void; onSeen: (sequence: number) => void
  onContext: (id: string, entries: NonNullable<SectionDetails['conversation']>) => void
}) {
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [older, setOlder] = useState(false)
  const [historyComplete, setHistoryComplete] = useState(false)
  const [reply, setReply] = useState<ChatMessage | null>(null)
  const [query, setQuery] = useState('')
  const attempt = useRef<{ body: string; replyTo: string | null; id: string } | null>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const path = '/channels/' + channel.id + '/messages'
  const { data, setData, error: pollError } = useChatPoll<MessagePage>(actor, path, revision, mergePage)
  const messages = data?.messages ?? []
  const last = messages.at(-1)?.sequence ?? 0
  const displayed = query.trim() ? messages.filter((message) => (message.sender.name + ' ' + message.body).toLowerCase().includes(query.trim().toLowerCase())) : messages

  useEffect(() => {
    onContext(channel.id, (data?.messages ?? []).slice(-16).map((message) => ({ sender: message.sender.name, body: message.body, sentAt: message.sentAt })))
  }, [channel.id, data, onContext])

  useEffect(() => {
    if (follow.current && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight
    if (last && !document.hidden) onSeen(last)
  }, [last, onSeen])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    const replyTo = reply?.id ?? null
    if (!body || pending) return
    if (attempt.current?.body !== body || attempt.current.replyTo !== replyTo) attempt.current = { id: crypto.randomUUID(), body, replyTo }
    setPending(true)
    setError('')
    try {
      const message = await chatRequest<ChatMessage>(actor, path, { method: 'POST', body: JSON.stringify({ body, replyTo, clientId: attempt.current.id }) })
      follow.current = true
      setData((previous) => mergePage(previous, { messages: [message], hasOlder: false }))
      onDraft('')
      setReply(null)
      attempt.current = null
      setRevision((value) => value + 1)
      onActivity()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Message could not be sent. Try again.')
    } finally {
      setPending(false)
    }
  }

  async function loadOlder() {
    if (!messages[0] || older) return
    setOlder(true)
    setError('')
    follow.current = false
    try {
      const page = await chatRequest<MessagePage>(actor, path + '?before=' + messages[0].sequence)
      setData((previous) => mergePage(previous, page))
      setHistoryComplete(!page.hasOlder)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not load earlier messages.')
    } finally {
      setOlder(false)
    }
  }

  return <>
    <div className="chat-thread-tools"><label className="input-with-icon"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search loaded messages" placeholder="Search loaded messages" /></label></div>
    <div className="chat-thread" ref={viewport} onScroll={(event) => {
      const target = event.currentTarget
      follow.current = target.scrollHeight - target.scrollTop - target.clientHeight < 80
    }}>
      {data?.hasOlder && !historyComplete && <button className="button secondary chat-older" disabled={older} onClick={() => void loadOlder()}>{older ? 'Loading…' : 'Load older messages'}</button>}
      {pollError && <p className="form-error" role="status">{pollError} Retrying automatically.</p>}
      {!data && !pollError && <p className="muted" role="status">Loading conversation…</p>}
      {data && displayed.length === 0 && <EmptyState title={query ? 'No matching messages' : 'Start the conversation'} description={query ? 'Try another word or load older messages.' : 'Messages will appear here for conversation members.'} />}
      <ol className="chat-messages" aria-label="Conversation messages" aria-live="polite">
        {displayed.map((message) => {
          const own = message.sender.id === actor
          return <li key={message.id} className={own ? 'own-message' : undefined}>
            <span className="avatar" aria-hidden="true">{initials(message.sender.name)}</span>
            <div className="chat-bubble"><div className="chat-sender"><strong>{own ? 'You' : message.sender.name}</strong><time dateTime={message.sentAt}>{time.format(new Date(message.sentAt))}</time></div>
              {message.reply && <blockquote><strong>{message.reply.sender}</strong><span>{message.reply.body}</span></blockquote>}
              <p>{message.body}</p>
            </div>
            <button className="icon-button chat-reply" aria-label={'Reply to ' + message.sender.name} title="Reply" onClick={() => { setReply(message); viewport.current?.parentElement?.querySelector('textarea')?.focus() }}><Reply size={16} /></button>
          </li>
        })}
      </ol>
    </div>
    <form className="chat-compose" onSubmit={send}>
      {reply && <div className="chat-reply-preview"><div><strong>Replying to {reply.sender.name}</strong><p>{reply.body}</p></div><button className="icon-button" type="button" aria-label="Cancel reply" onClick={() => setReply(null)}><X size={16} /></button></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div><textarea required rows={2} maxLength={4000} aria-label="Write a message" placeholder={'Message ' + channel.name} value={draft} disabled={pending} onChange={(event) => onDraft(event.target.value)} /><button className="button primary" disabled={pending || !draft.trim()}><Send size={16} /> {pending ? 'Sending…' : 'Send'}</button></div>
    </form>
  </>
}

function TeamChatWorkspace({ actor, showMessaging }: { actor: string; showMessaging: boolean }) {
  const readKey = 'chat-seen:' + actor
  const [seen, setSeen] = useState(() => readLocal<Record<string, number>>(readKey, {}, (value): value is Record<string, number> =>
    !!value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((item) => typeof item === 'number')))
  const [activeId, setActiveId] = useState('global')
  const [view, setView] = useState(false)
  const [mode, setMode] = useState<'room' | 'direct' | null>(null)
  const [revision, setRevision] = useState(0)
  const [filter, setFilter] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [joinError, setJoinError] = useState('')
  const [joining, setJoining] = useState(false)
  const [context, setContext] = useState<{ id: string; entries: NonNullable<SectionDetails['conversation']> }>({ id: '', entries: [] })
  const updateContext = useCallback((id: string, entries: NonNullable<SectionDetails['conversation']>) => setContext({ id, entries }), [])
  const { data, setData, error } = useChatPoll<ChatDirectory>(actor, '', revision)
  const active = data?.channels.find((channel) => channel.id === activeId)
  const channels = data?.channels.filter((channel) => channel.name.toLowerCase().includes(filter.trim().toLowerCase())) ?? []
  useSectionSnapshot('chat', active ? 'Team Chat · ' + active.name + ' · ' + active.kind + ' conversation. ' + (active.joined ? 'You have access.' : 'Join this room to participate.') : 'Team Chat · Select a conversation.',
    active?.joined ? { contextKey: active.id, conversation: context.id === active.id ? context.entries : [] } : undefined)

  function open(channel: ChatChannel) {
    setActiveId(channel.id)
    setView(true)
    setJoinError('')
  }

  function upsert(channel: ChatChannel) {
    setData((current) => current && ({ ...current, channels: [...current.channels.filter((item) => item.id !== channel.id), channel] }))
    setRevision((value) => value + 1)
    open(channel)
  }

  async function join(channel: ChatChannel) {
    setJoining(true)
    setJoinError('')
    try {
      upsert(await chatRequest<ChatChannel>(actor, '/channels/' + channel.id + '/join', { method: 'POST' }))
    } catch (problem) {
      setJoinError(problem instanceof Error ? problem.message : 'Could not join the room.')
    } finally {
      setJoining(false)
    }
  }

  function markSeen(sequence: number) {
    if (!active || (seen[active.id] ?? 0) >= sequence || (!view && window.matchMedia('(max-width: 700px)').matches)) return
    const next = { ...seen, [active.id]: sequence }
    setSeen(next)
    writeLocal(readKey, next)
  }

  return <div className="feature-page page-enter">
    <PageHeading title="Team chat" description="Send messages to the workspace, a room, or one teammate." actions={showMessaging && <Link to="/messages" className="button secondary">Messaging & files</Link>} />
    {error && <p className="form-error" role="alert">{error} Retrying automatically.</p>}
    <div className={'card team-chat' + (view ? ' chat-mobile-open' : '')}>
      <aside className="chat-sidebar" aria-label="Conversations">
        <div className="chat-create"><button className="button secondary" disabled={!data} onClick={() => setMode('room')}><Plus size={15} /> Room</button><button className="button secondary" disabled={!data} onClick={() => setMode('direct')}><MessageCircle size={15} /> Direct message</button></div>
        <label className="input-with-icon"><Search size={16} /><input value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Find a conversation" placeholder="Find a conversation" /></label>
        {(['global', 'room', 'direct'] as const).map((kind) => <div className="chat-channel-group" key={kind}><h2>{kind === 'global' ? 'Workspace' : kind === 'room' ? 'Rooms' : 'Direct messages'}</h2>
          {channels.filter((channel) => channel.kind === kind).map((channel) => {
            const Icon = kind === 'global' ? Globe2 : kind === 'direct' ? UserRound : channel.visibility === 'invite' ? Lock : Hash
            const unread = channel.lastSequence > (seen[channel.id] ?? 0)
            return <button type="button" key={channel.id} className="chat-channel" aria-current={activeId === channel.id ? 'true' : undefined} onClick={() => open(channel)}><Icon size={16} /><span>{channel.name}</span>{unread ? <i aria-label="Unread messages" /> : !channel.joined && <small>Join</small>}</button>
          })}
        </div>)}
      </aside>
      <section className="chat-conversation" aria-label="Active conversation">
        {active ? <>
          <header><button className="icon-button chat-back" aria-label="Back to conversations" onClick={() => setView(false)}><ArrowLeft size={18} /></button>
            <div><h2>{active.name}</h2><p>{active.description || (active.visibility === 'invite' ? 'Invite-only room' : 'Workspace room')}</p></div>
            {active.kind === 'room' && active.joined && <Badge><UsersRound size={14} /> {active.members.length}</Badge>}
          </header>
          {active.joined ? <Conversation key={active.id} channel={active} actor={actor} draft={drafts[active.id] ?? ''} onDraft={(value) => setDrafts((all) => ({ ...all, [active.id]: value }))} onActivity={() => setRevision((value) => value + 1)} onSeen={markSeen} onContext={updateContext} />
            : <div className="chat-join"><EmptyState title="Join this room" description="Join to read room history and send messages." /><button className="button primary" disabled={joining} onClick={() => void join(active)}>{joining ? 'Joining…' : 'Join room'}</button>{joinError && <p className="form-error" role="alert">{joinError}</p>}</div>}
        </> : <EmptyState title={data ? 'Select a conversation' : 'Connecting to team chat'} description="Choose a global, room, or direct conversation from the list." />}
      </section>
    </div>
    {mode && data && <ChannelDialog mode={mode} people={data.people.filter((person) => person.id !== actor)} account={actor} onClose={() => setMode(null)} onCreated={(channel) => { upsert(channel); setMode(null) }} />}
  </div>
}

export default function TeamChat() {
  const { account } = useSession()
  return <TeamChatWorkspace key={account.id} actor={account.id} showMessaging={allows(account, 'workspace', 'messages', 'people')} />
}

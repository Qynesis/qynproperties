import { useEffect, useState } from 'react'
import { ArrowUpRight, FileText, MessageCircle, Plus, Smartphone } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type { Screen } from '../../app/navigation'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge, EmptyState, PageHeading } from '../../shared/ui/Primitives'
import { useSectionSnapshot } from '../copilot/sectionContext'
import { loadRecords } from '../records/recordData'
import Records from '../records/Records'
import { useSession } from '../session/session'
import { allows } from '../session/accounts'
import './messaging.css'

type Channel = 'WhatsApp' | 'SMS'
type Message = { id: string; recipient: string; phone: string; body: string; channel: Channel; opened: boolean; updatedAt: string }
const templates = [
  { label: 'Rent reminder', body: 'Hello {name}, this is a reminder to review your upcoming rent payment in your tenant portal. Please contact the property team if you have any questions.' },
  { label: 'Viewing confirmation', body: 'Hello {name}, we are confirming your upcoming property viewing. Please reply if you need to reschedule.' },
  { label: 'Maintenance update', body: 'Hello {name}, we have an update on your maintenance request. Please contact the property team to confirm access.' },
  { label: 'Lease renewal', body: 'Hello {name}, your lease renewal is approaching. Please contact the property team to review your options.' },
]

function validMessages(data: unknown): data is Message[] {
  return Array.isArray(data) && data.every((row) => row && ['id', 'recipient', 'phone', 'body', 'updatedAt'].every((field) => typeof row[field] === 'string') &&
    ['WhatsApp', 'SMS'].includes(row.channel) && typeof row.opened === 'boolean')
}

function internationalNumber(value: string) {
  const normalized = value.trim().replace(/[\s().-]/g, '').replace(/^00/, '+')
  return /^\+[1-9]\d{6,14}$/.test(normalized) ? normalized : null
}

export default function Communications({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const storageKey = 'message-outbox:' + account.id
  const { state, pathname, search } = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const showingRecords = params.get('view') === 'files'
  const [messages, setMessages] = useState(() => readLocal(storageKey, [], validMessages))
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState<Message | null>(() => {
    if (!account.canEdit || typeof state?.recipient !== 'string' || typeof state?.invoice !== 'string') return null
    const tenant = allows(account, 'workspace', 'tenants', 'leasing') ? loadRecords('tenants').find((row) => row.name === state.recipient) : undefined
    return {
      id: crypto.randomUUID(), recipient: state.recipient, phone: tenant?.fields?.phone ?? '',
      body: 'Hello ' + state.recipient + ', please review the open balance on invoice ' + state.invoice + ' in your tenant portal. Contact the property team if you have any questions.',
      channel: 'WhatsApp', opened: false, updatedAt: '',
    }
  })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (typeof state?.invoice === 'string') navigate(pathname + search, { replace: true, state: null })
  }, [navigate, pathname, search, state])
  const contacts = allows(account, 'workspace', 'tenants', 'leasing') ? loadRecords('tenants') : []
  const drafts = messages.filter((item) => !item.opened).length
  const visible = messages.filter((message) => filter === 'all' || message.channel === filter)
  useSectionSnapshot(screen.key, showingRecords ? 'Internal messages and files' : 'My external messaging outbox · ' + drafts + ' saved drafts · ' + (messages.length - drafts) + ' composer handoffs.')

  function compose(channel: Channel) {
    setError('')
    setEditing({ id: crypto.randomUUID(), recipient: '', phone: '', body: '', channel, opened: false, updatedAt: '' })
  }

  function edit(next: Message) {
    setEditing({ ...next, opened: false })
    setError('')
  }

  function save(opened: boolean) {
    if (!editing || !account.canEdit) return
    const phone = internationalNumber(editing.phone)
    if (!editing.body.trim() || (!editing.recipient.trim() && !phone)) {
      setError('Enter a recipient or an international phone number and a message.')
      return
    }
    if (opened && !phone) return
    const message = { ...editing, recipient: editing.recipient.trim(), phone: phone ?? editing.phone.trim(), body: editing.body.trim(), opened, updatedAt: new Date().toISOString() }
    const updated = [message, ...messages.filter((item) => item.id !== message.id)]
    setMessages(updated)
    writeLocal(storageKey, updated)
    setNotice(opened ? 'Composer handoff logged. Review and send the message in your messaging app.' : 'Draft saved.')
    setEditing(null)
  }

  const phone = editing && internationalNumber(editing.phone)
  const body = editing?.body.trim() ?? ''
  const href = account.canEdit && editing && phone && body
    ? editing.channel === 'WhatsApp'
      ? 'https://wa.me/' + phone.slice(1) + '?' + new URLSearchParams({ text: body }).toString().replaceAll('+', '%20')
      : 'sms:' + phone + '?' + new URLSearchParams({ body }).toString().replaceAll('+', '%20')
    : ''

  return <div className="feature-page page-enter">
    <div className="related-links" aria-label="Communications views">
      <Link className="button secondary" to="/chat"><MessageCircle size={16} /> Team chat</Link>
      <button className={'button ' + (!showingRecords ? 'primary' : 'secondary')} aria-pressed={!showingRecords} onClick={() => setParams({})}><MessageCircle size={16} /> Messaging outbox</button>
      <button className={'button ' + (showingRecords ? 'primary' : 'secondary')} aria-pressed={showingRecords} onClick={() => setParams({ view: 'files' })}><FileText size={16} /> Internal messages & files</button>
    </div>
    {showingRecords ? <Records screen={screen} /> : <>
      <PageHeading title="Messaging center" description="Prepare tenant communications and open them in WhatsApp or mobile SMS." actions={account.canEdit && <>
        <button className="button secondary" onClick={() => compose('SMS')}><Smartphone size={16} /> New SMS</button>
        <button className="button primary" onClick={() => compose('WhatsApp')}><Plus size={16} /> New WhatsApp message</button>
      </>} />
      {notice && <p className="inline-notice" role="status">{notice}</p>}
      <div className="feature-grid">
        <section className="card feature-card channel-overview"><span className="icon-tile mint"><MessageCircle size={19} /></span><div><h2>WhatsApp</h2><p className="muted">Open a chat with the message filled in.</p></div></section>
        <section className="card feature-card channel-overview"><span className="icon-tile blue"><Smartphone size={19} /></span><div><h2>Mobile SMS</h2><p className="muted">Open a text draft in your device’s messaging app.</p></div></section>
      </div>
      <section className="card feature-card"><div className="card-heading"><div><h2>My outbox</h2><p>{drafts} drafts · {messages.length - drafts} composer handoffs</p></div><select aria-label="Filter by channel" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All channels</option><option>WhatsApp</option><option>SMS</option></select></div>
        {visible.length ? <ul className="outbox-list">{visible.map((message) => <li key={message.id}>
          <div><strong>{message.recipient || message.phone}</strong><small>{message.channel} · {new Date(message.updatedAt).toLocaleString()}</small><p>{message.body}</p></div>
          <Badge tone={message.opened ? 'success' : 'neutral'}>{message.opened ? 'Handoff logged' : 'Draft'}</Badge>
          {account.canEdit && <button className="button secondary" onClick={() => edit(message.opened ? { ...message, id: crypto.randomUUID() } : message)}>{message.opened ? 'Use again' : 'Edit draft'}</button>}
        </li>)}</ul> : <EmptyState title="No messages in this view" description="Choose a channel to compose a message and save your first draft." />}
      </section>
    </>}
    {editing && <Dialog title={'Compose ' + editing.channel} onClose={() => setEditing(null)} wide dismissOnBackdrop={false}>
      <form className="stack-form message-form" onSubmit={(event) => { event.preventDefault(); save(false) }}>
        <div className="message-fields">
          <label>Channel<select value={editing.channel} onChange={(event) => edit({ ...editing, channel: event.target.value as Channel })}><option>WhatsApp</option><option>SMS</option></select></label>
          {!!contacts.length && <label>Fill from tenant<select defaultValue="" onChange={(event) => { const tenant = contacts.find((item) => item.id === event.target.value); if (tenant) edit({ ...editing, recipient: tenant.name, phone: tenant.fields?.phone ?? '' }) }}><option value="">Choose a tenant</option>{contacts.map((tenant) => <option value={tenant.id} key={tenant.id}>{tenant.name}</option>)}</select></label>}
          <label>Recipient name<input value={editing.recipient} maxLength={100} onChange={(event) => edit({ ...editing, recipient: event.target.value })} /></label>
          <label>Mobile number<input value={editing.phone} type="tel" maxLength={26} placeholder="+880 …" onChange={(event) => edit({ ...editing, phone: event.target.value })} /></label>
        </div>
        <label>Use a template<select value="" onChange={(event) => { const template = templates.find((item) => item.label === event.target.value); if (template) edit({ ...editing, body: template.body.replace('{name}', editing.recipient.trim() || 'there') }) }}><option value="">Choose a template</option>{templates.map(({ label }) => <option key={label}>{label}</option>)}</select></label>
        <label>Message<textarea required rows={5} maxLength={1000} value={editing.body} onChange={(event) => edit({ ...editing, body: event.target.value })} /></label>
        <p className="muted">{editing.body.length} / 1000 characters. Enter a number with country code to open the composer.</p>
        {editing.phone && !phone && <p className="form-error">Use an international mobile number with its country code.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions"><button className="button secondary" type="submit">Save draft</button>
          {href ? <a className="button primary" href={href} target={editing.channel === 'WhatsApp' ? '_blank' : undefined} rel={editing.channel === 'WhatsApp' ? 'noopener noreferrer' : undefined} onClick={() => save(true)}>Open {editing.channel} <ArrowUpRight size={15} /></a>
            : <button className="button primary" type="button" disabled>Open {editing.channel} <ArrowUpRight size={15} /></button>}
        </div>
      </form>
    </Dialog>}
  </div>
}

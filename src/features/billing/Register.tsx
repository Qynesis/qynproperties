import { useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowDownUp, Bell, CalendarClock, CheckCircle2, Copy, CreditCard, Database, Download, FilePlus2, FileText, Mail, MessageCircle, Plus,
  Search, Timer, TrendingUp, Users, Wallet, X,
} from 'lucide-react'
import { Modal } from '../design/kit'
import { markets, status, today, totals, uid, type Bill, type Market } from './ledger'
import { download } from './invoiceActions'
import { aging, bucketOf, daysBetween, clients, clientStatement, csv, kpis, money, nice, open, overdueDays, short, templates, type Bucket, type Template } from './register'
import './register.css'

const statuses = ['All', 'Draft', 'Issued', 'Partial', 'Overdue', 'Paid', 'Void'] as const
const tone: Record<string, string> = { Draft: 'muted', Issued: 'blue', Partial: 'amber', Overdue: 'red', Paid: 'green', Void: 'muted' }
type Sort = 'number' | 'client' | 'issue' | 'due' | 'total' | 'balance'

export function Register({ rows, home, canEdit, openBill, startNew, apply, seed }: {
  rows: Bill[]; home: Market; canEdit: boolean
  openBill: (b: Bill) => void; startNew: (t?: Template, from?: Bill) => void
  apply: (b: Bill, event: string) => Promise<boolean>; seed: () => Promise<void>
}) {
  const present = useMemo(() => [...new Set(rows.map((b) => b.market))], [rows])
  const [marketState, setMarket] = useState<Market | ''>('')
  const market: Market = marketState && present.includes(marketState) ? marketState : present.includes(home) ? home : present[0] ?? home
  const [st, setSt] = useState<typeof statuses[number]>('All')
  const [bucket, setBucket] = useState<Bucket | ''>('')
  const [query, setQuery] = useState('')
  const [client, setClient] = useState('')
  const [from, setFrom] = useState(''), [to, setTo] = useState('')
  const [view, setView] = useState<'Invoices' | 'Clients'>('Invoices')
  const [sort, setSort] = useState<{ by: Sort; dir: 1 | -1 }>({ by: 'issue', dir: -1 })
  const [picked, setPicked] = useState<string[]>([])
  const [paying, setPaying] = useState<Bill | null>(null)
  const [reminding, setReminding] = useState<Bill | null>(null)
  const [busy, setBusy] = useState(false)

  const inMarket = rows.filter((b) => b.market === market)
  const k = kpis(inMarket)
  const ages = aging(inMarket)
  const ageTotal = ages.reduce((s, a) => s + a.cents, 0)
  const q = query.trim().toLowerCase()
  const filtered = inMarket.filter((b) => (st === 'All' || status(b) === st) && (!bucket || (open(b) && bucketOf(b) === bucket)) && (!client || b.client === client)
    && (!from || b.issue >= from) && (!to || b.issue <= to) && (!q || [b.number, b.client, b.property, b.contract, b.email].join(' ').toLowerCase().includes(q)))
  const val = (b: Bill): string | number => sort.by === 'total' ? totals(b).total : sort.by === 'balance' ? (open(b) ? totals(b).due : 0) : sort.by === 'client' ? b.client.toLowerCase() : b[sort.by]
  const list = [...filtered].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir })
  const counts = Object.fromEntries(statuses.map((s) => [s, s === 'All' ? inMarket.length : inMarket.filter((b) => status(b) === s).length]))
  const sel = list.filter((b) => picked.includes(b.id))
  const allPicked = list.length > 0 && list.every((b) => picked.includes(b.id))
  const people = clients(inMarket)
  const filtersOn = st !== 'All' || bucket || client || from || to || q

  const head = (label: string, by: Sort, right = false) => <th className={right ? 'r' : ''}><button className={`rg-sort ${sort.by === by ? 'on' : ''}`} onClick={() => setSort((s) => ({ by, dir: s.by === by ? (-s.dir as 1 | -1) : by === 'client' || by === 'number' ? 1 : -1 }))}>{label}<ArrowDownUp size={12} /></button></th>
  function clear() { setSt('All'); setBucket(''); setClient(''); setFrom(''); setTo(''); setQuery('') }
  async function bulkRemind() {
    const targets = sel.filter(open)
    if (!targets.length) return
    setBusy(true)
    for (const b of targets) await apply(b, 'Payment reminder logged · ' + money(b.market, totals(b).due) + ' due')
    setBusy(false); setPicked([])
  }

  if (!rows.length) return <div className="rg-empty">
    <span className="rg-empty-ico"><FileText size={28} /></span>
    <h3>No invoices yet</h3>
    <p>Create your first invoice from a template. Each one gets the next number, tax settings for {markets[home].name} and payment terms. Or load sample invoices to try the reports.</p>
    <div className="rg-templates">{templates.map((t) => <button key={t.name} disabled={!canEdit} onClick={() => startNew(t)}><FilePlus2 size={17} /><b>{t.name}</b><small>{t.hint}</small></button>)}</div>
    <div className="rg-empty-actions"><button className="rg-btn dark" disabled={!canEdit} onClick={() => startNew()}><Plus size={16} />Blank invoice</button>
      <button className="rg-btn" disabled={!canEdit || busy} onClick={async () => { setBusy(true); await seed(); setBusy(false) }}><Database size={16} />{busy ? 'Loading…' : 'Load 16 sample invoices'}</button></div>
  </div>

  return <div className="rg">
    {present.length > 1 && <div className="rg-markets" role="tablist" aria-label="Currency">{present.map((m) => <button key={m} role="tab" aria-selected={m === market} className={m === market ? 'on' : ''} onClick={() => { setMarket(m); setPicked([]); setClient('') }}>{markets[m].name}<small>{markets[m].currency} · {rows.filter((b) => b.market === m).length}</small></button>)}</div>}

    <div className="rg-kpis">
      <article className="dark"><Wallet size={17} /><span>Outstanding</span><b>{short(market, k.outstanding)}</b><small>{inMarket.filter(open).length} open invoices</small></article>
      <article className={k.overdueCount ? 'bad' : ''}><AlertTriangle size={17} /><span>Overdue</span><b>{short(market, k.overdue)}</b><small>{k.overdueCount} invoice{k.overdueCount === 1 ? '' : 's'}</small></article>
      <article className="good"><CheckCircle2 size={17} /><span>Collected · 30 days</span><b>{short(market, k.collected)}</b><small>{k.rate}% of everything billed</small></article>
      <article><Timer size={17} /><span>Avg days to pay</span><b>{k.dso || '—'}</b><small>from issue to final payment</small></article>
      <article><CalendarClock size={17} /><span>Due in 7 days</span><b>{k.dueSoon}</b><small>{k.drafts} draft{k.drafts === 1 ? '' : 's'} not issued</small></article>
    </div>

    <section className="rg-aging">
      <header><h3><TrendingUp size={16} />Receivables aging</h3><small>{money(market, ageTotal)} open · click a bucket to filter</small></header>
      <div className="rg-agebar">{ages.map((a, i) => a.cents > 0 && <i key={a.k} className={`b${i}`} style={{ flexGrow: a.cents }} title={`${a.k}: ${money(market, a.cents)}`} />)}{!ageTotal && <i className="none" style={{ flexGrow: 1 }} />}</div>
      <div className="rg-agelegend">{ages.map((a, i) => <button key={a.k} className={bucket === a.k ? 'on' : ''} onClick={() => setBucket(bucket === a.k ? '' : a.k)}><i className={`b${i}`} /><span>{a.k}</span><b>{short(market, a.cents)}</b><small>{a.count}</small></button>)}</div>
    </section>

    <div className="rg-bar">
      <div className="rg-views">{(['Invoices', 'Clients'] as const).map((v) => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v === 'Invoices' ? <FileText size={15} /> : <Users size={15} />}{v}<small>{v === 'Invoices' ? inMarket.length : people.length}</small></button>)}</div>
      <label className="rg-search"><Search size={15} /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Number, client, unit, lease…" aria-label="Search invoices" /></label>
      <button className="rg-btn" onClick={() => download(`invoices-${market}-${today()}.csv`, csv(view === 'Invoices' ? list : inMarket))}><Download size={15} />Export CSV</button>
    </div>

    {view === 'Invoices' && <>
      <div className="rg-status">{statuses.map((s) => <button key={s} className={`${st === s ? 'on' : ''} ${tone[s] ?? ''}`} onClick={() => setSt(s)}>{s}<small>{counts[s]}</small></button>)}</div>
      <div className="rg-filters">
        <label>Client<select value={client} onChange={(e) => setClient(e.target.value)}><option value="">All clients</option>{people.map((c) => <option key={c.name}>{c.name}</option>)}</select></label>
        <label>Issued from<input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>to<input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
        {filtersOn && <button className="rg-clear" onClick={clear}><X size={14} />Clear filters</button>}
        <span className="rg-count">{list.length} of {inMarket.length} · {money(market, list.reduce((s, b) => s + totals(b).total, 0))} billed</span>
      </div>

      {sel.length > 0 && <div className="rg-selbar"><b>{sel.length} selected</b><span>{money(market, sel.filter(open).reduce((s, b) => s + totals(b).due, 0))} open</span><span className="grow" />
        <button disabled={busy || !canEdit || !sel.some(open)} onClick={bulkRemind}><Bell size={14} />Log reminders</button>
        <button onClick={() => download(`invoices-selected-${today()}.csv`, csv(sel))}><Download size={14} />Export</button>
        <button onClick={() => setPicked([])}><X size={14} />Clear</button></div>}

      <div className="rg-table"><table>
        <thead><tr><th className="chk"><input type="checkbox" aria-label="Select all" checked={allPicked} onChange={() => setPicked(allPicked ? [] : list.map((b) => b.id))} /></th>
          {head('Invoice', 'number')}{head('Client', 'client')}{head('Issued', 'issue')}{head('Due', 'due')}{head('Total', 'total', true)}{head('Balance', 'balance', true)}<th>Status</th><th /></tr></thead>
        <tbody>{list.map((b) => {
          const t = totals(b), s = status(b), od = overdueDays(b)
          return <tr key={b.id} className={picked.includes(b.id) ? 'picked' : ''} onClick={() => openBill(b)}>
            <td className="chk" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${b.number}`} checked={picked.includes(b.id)} onChange={() => setPicked((p) => p.includes(b.id) ? p.filter((x) => x !== b.id) : [...p, b.id])} /></td>
            <td><b className="mono">{b.number || 'Untitled draft'}</b><small>{b.property || '—'}{b.contract && ' · ' + b.contract}</small></td>
            <td>{b.client || <em>No client</em>}<small>{b.docs.length} docs · {b.receipts.length} receipts</small></td>
            <td className="nw">{nice(b.issue)}</td>
            <td className="nw">{nice(b.due)}{od > 0 ? <small className="red">{od} days late</small> : open(b) ? <small>{daysBetween(today(), b.due) === 0 ? 'due today' : `in ${daysBetween(today(), b.due)} days`}</small> : null}</td>
            <td className="r nw">{money(b.market, t.total)}</td>
            <td className="r nw"><b>{open(b) ? money(b.market, t.due) : '—'}</b>{t.paid > 0 && t.due > 0 && <span className="rg-mini"><i style={{ width: `${(t.paid / t.total) * 100}%` }} /></span>}</td>
            <td><span className={`rg-pill ${tone[s]}`}>{s}</span></td>
            <td className="rg-acts" onClick={(e) => e.stopPropagation()}>
              {open(b) && canEdit && <button title="Record payment" aria-label={`Record payment for ${b.number}`} onClick={() => setPaying(b)}><CreditCard size={15} /></button>}
              {open(b) && <button title="Send reminder" aria-label={`Remind ${b.client}`} onClick={() => setReminding(b)}><Bell size={15} /></button>}
              {canEdit && <button title="Duplicate as new draft" aria-label={`Duplicate ${b.number}`} onClick={() => startNew(undefined, b)}><Copy size={15} /></button>}
            </td>
          </tr>
        })}
          {!list.length && <tr><td colSpan={9} className="rg-none">No invoices match these filters. <button onClick={clear}>Clear filters</button></td></tr>}</tbody>
        {list.length > 0 && <tfoot><tr><td /><td colSpan={4}><b>{list.length} invoices</b></td><td className="r"><b>{money(market, list.reduce((s, b) => s + totals(b).total, 0))}</b></td><td className="r"><b>{money(market, list.filter(open).reduce((s, b) => s + totals(b).due, 0))}</b></td><td colSpan={2} /></tr></tfoot>}
      </table></div>
    </>}

    {view === 'Clients' && <div className="rg-clients">{people.map((c) => <article key={c.name} className={c.overdue ? 'late' : ''}>
      <header><span className="rg-av">{c.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span><div><b>{c.name}</b><small>{c.bills.length} invoices{c.email && ' · ' + c.email}</small></div>
        {c.overdue > 0 ? <span className="rg-pill red">{c.overdue} overdue · {c.oldest}d</span> : c.balance ? <span className="rg-pill blue">Open</span> : <span className="rg-pill green">Settled</span>}</header>
      <dl><div><dt>Billed</dt><dd>{short(c.market, c.billed)}</dd></div><div><dt>Paid</dt><dd>{short(c.market, c.paid)}</dd></div><div><dt>Balance</dt><dd className={c.balance ? 'red' : ''}>{short(c.market, c.balance)}</dd></div></dl>
      <span className="rg-mini wide"><i style={{ width: `${c.billed ? (c.paid / c.billed) * 100 : 0}%` }} /></span>
      <footer><button onClick={() => { setClient(c.name); setView('Invoices') }}><FileText size={14} />Invoices</button>
        <button onClick={() => download(`statement-${c.name.replace(/\W+/g, '-')}.txt`, clientStatement(c.name, c.bills))}><Download size={14} />Statement</button>
        {canEdit && <button onClick={() => startNew(undefined, c.bills[0])}><Plus size={14} />Invoice</button>}</footer>
    </article>)}</div>}

    {paying && <PaymentModal bill={paying} close={() => setPaying(null)} post={async (b, ev) => { if (await apply(b, ev)) setPaying(null) }} />}
    {reminding && <ReminderModal bill={reminding} close={() => setReminding(null)} log={async (ev) => { if (await apply(reminding, ev)) setReminding(null) }} />}
  </div>
}

// ---------- record a payment ----------
function PaymentModal({ bill: b, close, post }: { bill: Bill; close: () => void; post: (b: Bill, event: string) => Promise<void> }) {
  const due = totals(b).due
  const [amount, setAmount] = useState(String(due / 100))
  const [date, setDate] = useState(today())
  const [method, setMethod] = useState('Bank transfer')
  const [ref, setRef] = useState('')
  const [error, setError] = useState('')
  const cents = Math.round(Number(amount) * 100)
  function submit() {
    if (!(cents > 0) || cents > due) return setError(`Enter an amount between 0.01 and ${(due / 100).toFixed(2)}.`)
    if (!ref.trim() || b.receipts.some((r) => r.ref.toLowerCase() === ref.trim().toLowerCase())) return setError('Enter a unique bank, card or cash reference.')
    if (date > today()) return setError('Payment date cannot be in the future.')
    const receipt = { id: 'RC-' + uid().slice(0, 8).toUpperCase(), amount: cents / 100, ref: ref.trim(), date, method }
    void post({ ...b, receipts: [receipt, ...b.receipts] }, `Recorded ${receipt.id} · ${money(b.market, cents)} · ${method}`)
  }
  return <Modal title={`Record payment · ${b.number}`} icon={<CreditCard size={20} />} tone="green" context={b.client} onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" onClick={submit}>Post payment & receipt</button></>}>
    <div className="rg-pay">
      <div className="rg-pay-sum"><span>Balance due<b>{money(b.market, due)}</b></span><span>After this payment<b className={due - cents > 0 ? '' : 'green'}>{money(b.market, Math.max(0, due - (cents || 0)))}</b></span></div>
      <div className="rg-quick">{[1, 0.5, 0.25].map((p) => <button key={p} type="button" onClick={() => setAmount(String(Math.round(due * p) / 100))}>{p === 1 ? 'Full' : p * 100 + '%'}</button>)}</div>
      <label className="ds-label">Amount ({markets[b.market].currency})<input className="ds-input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} /></label>
      <div className="rg-two">
        <label className="ds-label">Date<input className="ds-input" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="ds-label">Method<select className="ds-input" value={method} onChange={(e) => setMethod(e.target.value)}>{['Bank transfer', 'Card', 'Cash', 'Cheque', 'Mobile wallet'].map((m) => <option key={m}>{m}</option>)}</select></label>
      </div>
      <label className="ds-label">Reference<input className="ds-input" value={ref} maxLength={100} onChange={(e) => { setRef(e.target.value); setError('') }} placeholder="e.g. TRX-88213 or cheque number" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  </Modal>
}

// ---------- reminder ----------
function ReminderModal({ bill: b, close, log }: { bill: Bill; close: () => void; log: (event: string) => Promise<void> }) {
  const t = totals(b), od = overdueDays(b)
  const [text, setText] = useState(`Dear ${b.client || 'customer'},\n\nThis is a friendly reminder that invoice ${b.number} for ${b.property} has a balance of ${money(b.market, t.due)}${od ? `, which was due on ${nice(b.due)} (${od} days ago)` : `, due on ${nice(b.due)}`}.\n\nPlease arrange payment at your earliest convenience. If you have already paid, kindly share the reference so we can match it.\n\nThank you,\n${b.seller}`)
  const phone = b.phone.replace(/\D/g, '')
  const email = /^[^\s?&#@]+@[^\s?&#@]+\.[^\s?&#@]+$/.test(b.email)
  const subject = `Payment reminder · ${b.number}`
  return <Modal wide title={`Remind ${b.client || 'client'}`} icon={<Bell size={20} />} tone="amber" context={`${b.number} · ${money(b.market, t.due)} due${od ? ` · ${od} days late` : ''}`} onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" onClick={() => void log('Payment reminder logged')}>Log reminder only</button></>}>
    <div className="rg-pay">
      <label className="ds-label">Message<textarea className="ds-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <div className="rg-quick">
        {email ? <a className="ds-btn" href={'mailto:' + b.email.split('@').map(encodeURIComponent).join('@') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text)} onClick={() => void log('Reminder email drafted · ' + b.email)}><Mail size={15} />Email draft</a> : <small>Add a client email on the invoice to draft an email.</small>}
        {phone.length >= 8 && phone.length <= 15 ? <a className="ds-btn" target="_blank" rel="noreferrer" href={'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)} onClick={() => void log('Reminder WhatsApp drafted')}><MessageCircle size={15} />WhatsApp draft</a> : <small>Add a phone number with country code for WhatsApp.</small>}
      </div>
      <small className="ds-muted">Drafts open in your email or WhatsApp app. You confirm and send them yourself. Every reminder is added to the invoice history.</small>
    </div>
  </Modal>
}

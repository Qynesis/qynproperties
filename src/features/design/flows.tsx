import { leaseDate, leaseMoney } from '../leasing/leaseTerms'
import { today } from '../billing/ledger'
import { downloadText } from '../../shared/lib/download'
import { lazy, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Bell, Box, CalendarDays, Check, CornerDownLeft, CreditCard, FileText, Lock, Plus, ReceiptText, Search, ShieldCheck, Sparkles, Wrench } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { notifications, unitOwners } from './data'
import { Choice, Modal, Note, Pill, Summary, taka, type Flow, useUI } from './kit'
import { applyPayment, useStore } from './store'
import { screens } from '../../app/navigation'
import { allows } from '../session/accounts'
import { useSession } from '../session/session'

const LeaseFlow = lazy(() => import('../leasing/LeaseFlow').then(m => ({ default: m.LeaseFlow })))
const WorkOrderFlow = lazy(() => import('../maintenance/WorkOrderFlow').then(m => ({ default: m.WorkOrderFlow })))

const dayMap: Record<string, number> = { 'Sat 13': 13, 'Sun 14': 14, 'Mon 15': 15, 'Tue 16': 16 }

export function FlowHost({ flow, close }: { flow: Flow; close: () => void }) {
  switch (flow.type) {
    case 'reminders': return <Reminders flow={flow} close={close} />
    case 'secureDeal': return <SecureDeal close={close} />
    case 'bookViewing': return <BookViewing flow={flow} close={close} />
    case 'reviewId': return <ReviewId id={flow.id} close={close} />
    case 'approveExpense': return <ApproveExpense id={flow.id} close={close} />
    case 'endLease': return <EndLease id={flow.id} close={close} />
    case 'archive': return <Archive unit={flow.unit} close={close} />
    case 'supportAccess': return <SupportAccess org={flow.org} close={close} />
    case 'recordPayment': return <RecordPayment tenant={flow.tenant} close={close} />
    case 'newLease': return <LeaseFlow key={flow.id} id={flow.id} renew={flow.renew} close={close} />
    case 'workOrder': return <WorkOrderFlow where={flow.where} title={flow.title} onCreated={flow.onCreated} close={close} />
    case 'form': return <FormFlow flow={flow} close={close} />
  }
}

// ---------- Send rent reminders ----------
function Reminders({ flow, close }: { flow: Extract<Flow, { type: 'reminders' }>; close: () => void }) {
  const { update } = useStore()
  const ui = useUI()
  const [channels, setChannels] = useState(['SMS', 'WhatsApp', 'Portal'])
  const [when, setWhen] = useState('Now')
  const [message, setMessage] = useState('Dear {tenant}, your rent of {amount} for {month} is overdue. Pay securely in your QYNESIS portal to avoid a late fee.')
  const count = flow.tenants.length
  function send() {
    update((draft) => {
      draft.reminded = [...new Set([...draft.reminded, ...flow.tenants])]
      draft.runs.unshift({ job: `Reminders · ${flow.place}`, started: when === 'Now' ? '12 Dec 15:24' : '13 Dec 09:00', result: `${count} × ${channels.join(' + ')}`, status: when === 'Now' ? 'Done' : 'Queued', tone: when === 'Now' ? 'green' : 'neutral' })
    })
    ui.toast(when === 'Now' ? `${count} reminder${count === 1 ? '' : 's'} sent by ${channels.join(', ')}` : `${count} reminders scheduled for ${when}`)
    close()
  }
  return <Modal title="Send rent reminders" icon={<Bell size={20} />} tone="red" context="Finance · overdue → reminder → payment" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" disabled={!channels.length || !message.trim()} onClick={send}>Send {count} reminder{count === 1 ? '' : 's'}</button></>}>
    <Summary rows={[['Recipients', `${count} tenant${count === 1 ? '' : 's'} · ${flow.place}`], ['Total overdue', <strong>{taka(flow.total)}</strong>, 'red']]} />
    <label className="ds-label">Send by</label>
    <Choice multi items={['SMS', 'WhatsApp', 'Portal', 'Email']} value={channels} onChange={(c) => setChannels((list) => list.includes(c) ? list.filter((x) => x !== c) : [...list, c])} />
    <label className="ds-label" htmlFor="reminder-msg">Message · template "Rent overdue"</label>
    <textarea id="reminder-msg" className="ds-input" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
    <label className="ds-label">When</label>
    <Choice items={['Now', 'Tomorrow 9:00', 'Custom']} value={when} onChange={setWhen} />
  </Modal>
}

// ---------- Secure deal (tenant view) ----------
function SecureDeal({ close }: { close: () => void }) {
  const [step, setStep] = useState<'kyc' | 'pay' | 'receipt' | 'sign' | 'otp' | 'done'>('kyc')
  const [selfie, setSelfie] = useState(false)
  const [method, setMethod] = useState('Mobile wallet')
  const [paying, setPaying] = useState(false)
  const [signed, setSigned] = useState(false)
  const [agree, setAgree] = useState(true)
  const [code, setCode] = useState('')
  const { update } = useStore()
  const ui = useUI()
  useEffect(() => { const t = window.setTimeout(() => setSelfie(true), 1800); return () => window.clearTimeout(t) }, [])

  if (step === 'kyc') return <Modal title="Verify your identity" icon={<ShieldCheck size={20} />} context="Secure deal · step 1 of 6 — KYC" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Do it later</button><button className="ds-btn dark" disabled={!selfie} onClick={() => setStep('pay')}>Continue</button></>}>
    <div className="ds-uploads">
      <div className="ds-upload">NID front <b className="text-green"><Check size={14} /> Uploaded</b></div>
      <div className="ds-upload">NID back <b className="text-green"><Check size={14} /> Uploaded</b></div>
      <div className="ds-upload solid">{selfie ? <><span className="ds-ok"><Check size={20} /></span>Selfie matched</> : <><span className="ds-spinner" />Live selfie...</>}</div>
    </div>
    <ul className="ds-checks">
      <li><Check size={17} className="text-green" />Name on NID matches your profile<Pill tone="green">98%</Pill></li>
      <li><Check size={17} className="text-green" />Phone confirmed by code<Pill tone="green">Done</Pill></li>
      <li>{selfie ? <Check size={17} className="text-green" /> : <Search size={17} />}Checking it's a real, live person<Pill tone={selfie ? 'green' : 'blue'}>{selfie ? 'Passed' : 'In progress'}</Pill></li>
    </ul>
    <Note icon={<ShieldCheck size={16} />}>Your ID images are encrypted and only seen by the verification service — owners just see a 'Verified' badge.</Note>
  </Modal>

  if (step === 'pay') return <Modal title="Pay into escrow" icon={<Lock size={20} />} context="Secure deal · step 4 of 6 — payment" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" disabled={paying} onClick={() => { setPaying(true); window.setTimeout(() => { setPaying(false); setStep('receipt') }, 1100) }}>{paying ? <><span className="ds-spinner sm" />Processing…</> : 'Pay ৳ 2,41,500'}</button></>}>
    <Summary rows={[['First month rent + service', '৳ 91,500'], ['Security deposit', '৳ 1,70,000'], ['Booking already paid', '– ৳ 20,000', 'green'], [<strong>Pay now</strong>, <strong>৳ 2,41,500</strong>]]} />
    <label className="ds-label">Pay with</label>
    <Choice items={['Mobile wallet', 'Card', 'Bank transfer']} value={method} onChange={setMethod} />
    <Note icon={<ShieldCheck size={16} />}>Money goes to the QYNESIS Trust account and is only released to the owner after you confirm move-in. If something's wrong, you can raise a dispute and it stays held.</Note>
  </Modal>

  if (step === 'receipt') return <Modal center title="Payment received" icon={<Check size={30} />} tone="green" context="Secure deal · confirmation & receipt" onClose={close}
    footer={<><button className="ds-btn" onClick={() => { downloadText('RCPT-2026-08812.txt', `QYNESIS receipt RCPT-2026-08812\nAmount: ৳ 2,41,500\nPaid with: ${method}\nDate: 12 Dec 2026, 15:20\nHeld in escrow until move-in.`); ui.toast('Receipt downloaded') }}>Download receipt</button><button className="ds-btn dark" onClick={() => setStep('sign')}>Continue to signing</button></>}>
    <div className="ds-big-amount">৳ 2,41,500</div>
    <p className="ds-center-muted">Held safely in escrow until you move in</p>
    <Summary rows={[['Receipt', 'RCPT-2026-08812'], ['Paid with', method === 'Mobile wallet' ? 'Mobile wallet ••• 412' : method], ['Date', '12 Dec 2026, 15:20'], ['Next step', 'Sign the lease']]} />
  </Modal>

  if (step === 'sign') return <Modal title="Sign your lease" icon={<FileText size={20} />} context="Secure deal · step 5 of 6 — e-signature" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" disabled={!signed || !agree} onClick={() => setStep('otp')}>Sign with one-time code</button></>}>
    <Summary rows={[['Document', 'Lease LS-2026-0418 · 12 pages'], ['Parties', `Nusrat Jahan · Lakeview owners (${unitOwners.length})`], ['Fingerprint', '7f3a...c91e'], ['Owner signed', <span><Check size={14} /> 12 Dec, 11:02</span>, 'green']]} />
    <SignaturePad onChange={setSigned} />
    <label className="ds-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read all 12 pages and agree to sign electronically.</label>
  </Modal>

  if (step === 'otp') return <Modal title="Enter your one-time code" icon={<Lock size={20} />} context="Secure deal · step 5 of 6 — e-signature" onClose={close}
    footer={<><button className="ds-btn" onClick={() => setStep('sign')}>Back</button><button className="ds-btn dark" disabled={code.length !== 6} onClick={() => {
      update((d) => { const deal = d.escrow.find((e) => e.id === 'QD-0418'); if (deal) { deal.status = 'Signed · waiting for move-in' } })
      setStep('done')
    }}>Confirm signature</button></>}>
    <p className="ds-muted">We sent a 6-digit code to +880 17•• ••• 412. (Demo: any 6 digits work.)</p>
    <input className="ds-input ds-otp" inputMode="numeric" autoFocus maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="One-time code" />
  </Modal>

  return <Modal center title="Lease signed" icon={<Check size={30} />} tone="green" context="Secure deal · step 6 of 6 — done" onClose={close}
    footer={<button className="ds-btn dark" onClick={close}>Done</button>}>
    <p className="ds-center-muted">Your money stays in escrow until you confirm move-in. The signed lease is in your portal and the owners have been notified.</p>
  </Modal>
}

function SignaturePad({ onChange }: { onChange: (signed: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  useEffect(() => { // demo signature so the flow can be completed quickly
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = '#1d1d1f'
    ctx.beginPath(); ctx.moveTo(40, 120)
    ctx.bezierCurveTo(60, 70, 100, 110, 130, 100); ctx.bezierCurveTo(170, 40, 200, 40, 230, 120); ctx.bezierCurveTo(260, 160, 320, 90, 360, 50); ctx.bezierCurveTo(390, 30, 420, 90, 440, 95)
    ctx.stroke(); onChange(true)
  }, [onChange])
  function point(e: ReactPointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return [(e.clientX - rect.left) * (e.currentTarget.width / rect.width), (e.clientY - rect.top) * (e.currentTarget.height / rect.height)] as const
  }
  return <div className="ds-sign">
    <canvas ref={ref} width={1000} height={170} aria-label="Draw your signature"
      onPointerDown={(e) => { drawing.current = true; const ctx = e.currentTarget.getContext('2d'); const [x, y] = point(e); ctx?.beginPath(); ctx?.moveTo(x, y); e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={(e) => { if (!drawing.current) return; const ctx = e.currentTarget.getContext('2d'); const [x, y] = point(e); ctx?.lineTo(x, y); ctx?.stroke(); onChange(true) }}
      onPointerUp={() => { drawing.current = false }} />
    <div className="ds-sign-foot">Draw your signature · <button type="button" className="ds-link" onClick={() => { const c = ref.current; c?.getContext('2d')?.clearRect(0, 0, c.width, c.height); onChange(false) }}>Clear</button></div>
  </div>
}

// ---------- Book a viewing ----------
function BookViewing({ flow, close }: { flow: Extract<Flow, { type: 'bookViewing' }>; close: () => void }) {
  const { update } = useStore()
  const ui = useUI()
  const [mode, setMode] = useState('Live video')
  const [day, setDay] = useState('Sun 14')
  const [time, setTime] = useState('12:30')
  const [name, setName] = useState(flow.who ?? 'Nusrat Jahan')
  const [phone, setPhone] = useState('+880 17•• ••• 412')
  const unit = flow.unit ?? '7C'
  function book(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !phone.trim()) return
    update((d) => { d.events.push({ day: dayMap[day] ?? 14, title: `${time} Viewing ${unit}`, cat: 'viewing' }) })
    ui.toast(`Viewing booked · ${day} ${time} · code sent to ${name}`)
    close()
  }
  return <Modal title="Book a viewing" icon={<CalendarDays size={20} />} context="Public site · Rent or buy · step 1 — viewing" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" form="book-viewing">Send code & book</button></>}>
    <form id="book-viewing" className="ds-form" onSubmit={book}>
      <Choice items={['Live video', 'In person']} value={mode} onChange={setMode} />
      <label className="ds-label">Pick a day</label><Choice items={Object.keys(dayMap)} value={day} onChange={setDay} />
      <label className="ds-label">Pick a time</label><Choice items={['10:00', '12:30', '16:00', '18:30']} value={time} onChange={setTime} />
      <label className="ds-label">Your name<input className="ds-input" required value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="ds-label">Mobile number<input className="ds-input" required value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <Note icon={<ShieldCheck size={16} />}>We'll text a code to confirm. Your number stays hidden from the owner until the viewing is confirmed.</Note>
    </form>
  </Modal>
}

// ---------- Review identity ----------
function ReviewId({ id, close }: { id: string; close: () => void }) {
  const { ds, update } = useStore()
  const ui = useUI()
  const person = ds.kyc.find((k) => k.id === id)
  if (!person) return null
  function decide(action: string, message: string) {
    update((d) => { const k = d.kyc.find((x) => x.id === id); if (k) { k.action = action; if (action === 'Approved') k.docsTone = 'neutral' } })
    ui.toast(message); close()
  }
  const blurry = person.match < 80
  return <Modal title={`Review identity · ${person.name}`} icon={<ShieldCheck size={20} />} tone="amber" context="Trust · KYC review queue" onClose={close}
    footer={<><button className="ds-btn" onClick={() => decide('Rejected', `${person.name} rejected`)}>Reject</button><button className="ds-btn" onClick={() => decide('New photo asked', `Asked ${person.name} for a new photo`)}>Ask for new photo</button><button className="ds-btn green" onClick={() => decide('Approved', `${person.name} verified`)}>Approve</button></>}>
    <div className="ds-uploads two"><div className="ds-upload id-art"><IdArt /><span>NID photo</span></div><div className="ds-upload id-art"><FaceArt blur={blurry} /><span>Live selfie</span></div></div>
    <Summary rows={[['AI face match', <Pill tone={blurry ? 'amber' : 'green'}>{person.match}%{blurry ? ' · photo blurry' : ''}</Pill>], ['Name on NID', <>{person.name.replaceAll('"', '')} <Check size={14} /></>], ['Date of birth', <>1994 <Check size={14} /></>], ['Liveness', <Pill tone="green">Passed</Pill>], ['Watch lists', <Pill tone="green">Clear</Pill>]]} />
  </Modal>
}
function IdArt() { return <svg viewBox="0 0 120 76" className="id-svg"><rect x="2" y="2" width="116" height="72" rx="8" fill="#eef1f6" /><rect x="10" y="14" width="30" height="38" rx="4" fill="#d3d8e2" /><circle cx="25" cy="28" r="7" fill="#b8bfcc" /><rect x="48" y="16" width="56" height="6" rx="3" fill="#cdd3de" /><rect x="48" y="28" width="40" height="5" rx="2.5" fill="#dde1e8" /><rect x="48" y="38" width="48" height="5" rx="2.5" fill="#dde1e8" /><rect x="10" y="60" width="96" height="5" rx="2.5" fill="#e3e6ec" /></svg> }
function FaceArt({ blur }: { blur: boolean }) { return <svg viewBox="0 0 80 80" className="id-svg" style={{ filter: blur ? 'blur(1.6px)' : undefined }}><circle cx="40" cy="40" r="38" fill="#eef1f6" /><circle cx="40" cy="32" r="13" fill="#c9cfda" /><path d="M16 70c4-14 14-20 24-20s20 6 24 20" fill="#c9cfda" /></svg> }

// ---------- Approve expense ----------
function ApproveExpense({ id, close }: { id: string; close: () => void }) {
  const { ds, update } = useStore()
  const ui = useUI()
  const [comment, setComment] = useState('')
  const expense = ds.expenses.find((e) => e.id === id)
  if (!expense) return null
  function decide(status: string, message: string) {
    update((d) => {
      const e = d.expenses.find((x) => x.id === id)
      if (e) e.status = status
      d.approvals = d.approvals.filter((a) => a.expense !== id)
      d.runs.unshift({ job: `Approval · ${expense!.name}`, started: '12 Dec 15:30', result: status + (comment ? ' · ' + comment : ''), status: status === 'Approved' ? 'Done' : status, tone: status === 'Approved' ? 'green' : 'amber' })
    })
    ui.toast(message); close()
  }
  return <Modal title="Approve expense" icon={<Check size={20} />} tone="amber" context="Finance · expense → approval chain → posting" onClose={close}
    footer={<><button className="ds-btn" onClick={() => decide('Rejected', `${expense.name} rejected`)}>Reject</button><button className="ds-btn" onClick={() => decide('Changes asked', `Asked ${expense.requester} for changes`)}>Ask for changes</button><button className="ds-btn green" onClick={() => decide('Approved', `${expense.name} approved · ${taka(expense.amount)}`)}>Approve</button></>}>
    <Summary rows={[['Expense', expense.name], ['Amount', <strong>{taka(expense.amount)}</strong>], ['Charged to', expense.to.replace('Lakeview', 'Lakeview Residence')], ['Vendor', `${expense.vendor} · ★ 4.2`], ['Budget left', '৳ 2,40,000 of ৳ 6,00,000']]} />
    <label className="ds-label">Approval chain</label>
    <ol className="ds-chevrons"><li className="done">Submitted · {expense.requester}</li><li className="done">Branch manager <Check size={14} /></li><li className="active">Finance director</li></ol>
    <div className="ds-attachment">Vendor bill.pdf · 2 pages · scanned <Check size={14} /></div>
    <label className="ds-label">Comment<input className="ds-input" placeholder="Optional" value={comment} onChange={(e) => setComment(e.target.value)} /></label>
  </Modal>
}

// ---------- End lease ----------
function EndLease({ id, close }: { id: string; close: () => void }) {
  const { ds, update } = useStore()
  const ui = useUI()
  const lease = ds.leases.find((l) => l.id === id)
  const [reason, setReason] = useState('Tenant relocating')
  const [confirm, setConfirm] = useState('')
  const [moveOut, setMoveOut] = useState(today())
  const [notice, setNotice] = useState(today())
  const [cost, setCost] = useState('0')
  if (!lease) return null
  const unitCode = lease.unit.split(' ').pop() ?? lease.unit
  const phrase = ('END ' + unitCode).toUpperCase()
  const held = lease.terms?.depositPaid ?? lease.deposit
  const deductions = Number(cost)
  const valid = !!moveOut && !!notice && notice<=moveOut && moveOut<=today() && deductions>=0 && deductions<=held && Number.isInteger(Math.round(deductions*10000)/100)
  const beforeStart = moveOut < leaseDate(lease.start)
  return <Modal title="End lease" icon={<FileText size={20}/>} tone="red" context="Leasing · settlement review" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Keep lease</button><button className="ds-btn red" disabled={!valid||confirm.trim().toUpperCase()!==phrase} onClick={()=>{
      update(d=>{
        const record=d.leases.find(x=>x.id===id)
        if(!record)return
        record.status='Ended'
        record.terms?.events.unshift([moveOut,beforeStart?'Cancelled before start':'Ended',reason,'Notice '+notice,'Deductions '+leaseMoney(record,deductions),'Refund due '+leaseMoney(record,held-deductions)].join(' · '))
      })
      ui.toast(lease.id+' ended · review existing invoices separately')
      close()
    }}>End lease</button></>}>
    <Summary rows={[['Lease',lease.id+' · '+lease.tenant+' · '+lease.unit],['Original end',lease.end]]}/>
    <label className="ds-label">Reason<select className="ds-input" value={reason} onChange={e=>setReason(e.target.value)}>{['Tenant relocating','Business closed','Breach of lease','Mutual agreement','Term complete'].map(r=><option key={r}>{r}</option>)}</select></label>
    <label className="ds-label">Notice given<input className="ds-input" type="date" max={moveOut} value={notice} onChange={e=>setNotice(e.target.value)}/></label>
    <label className="ds-label">Move-out or cancellation date<input className="ds-input" type="date" max={today()} value={moveOut} onChange={e=>setMoveOut(e.target.value)}/></label>
    <label className="ds-label">Inspection deductions<input className="ds-input" type="number" min="0" max={held} step=".01" value={cost} onChange={e=>setCost(e.target.value)}/></label>
    <Summary rows={[['Deposit received',leaseMoney(lease,held)],['Refund due',leaseMoney(lease,held-deductions)]]}/>
    <Note tone="red" icon={<Bell size={16}/>}>{beforeStart?'This cancels the lease before its start date. ':''}Existing invoice drafts and issued invoices remain in the register. No funds are transferred.</Note>
    <label className="ds-label">Type <b>{phrase}</b> to confirm<input className="ds-input" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
  </Modal>
}

// ---------- Archive ----------
function Archive({ unit, close }: { unit: string; close: () => void }) {
  const { update } = useStore()
  const ui = useUI()
  return <Modal center title={`Archive unit ${unit}?`} icon={<Box size={30} />} tone="amber" context="Properties · archive (never delete history)" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn red" onClick={() => { update((d) => { d.archived.push(unit) }); ui.toast(`Unit ${unit} archived`); close() }}>Archive</button></>}>
    <p className="ds-center-muted">{unit} will be hidden from lists, the twin and the website. Its leases, invoices and payments stay in the records and reports.</p>
    <Summary rows={[['Open invoices', <>0 <Check size={14} /></>], ['Active lease', <>None <Check size={14} /></>], ['Deposit', <>Settled <Check size={14} /></>]]} />
  </Modal>
}

// ---------- Support access ----------
function SupportAccess({ org, close }: { org: string; close: () => void }) {
  const ui = useUI()
  const [scope, setScope] = useState('Read-only · invoices & payments only')
  const [hours, setHours] = useState('2 hours')
  const [reason, setReason] = useState('Check why INV-1184 shows ৳ 46,500 after a ৳ 45,000 payment')
  return <Modal title="Request access to a customer workspace" icon={<Lock size={20} />} tone="amber" context="Super admin · support access (break-glass)" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" disabled={!reason.trim()} onClick={() => { ui.toast(`Request sent to ${org} admin · ${hours}, ${scope.split(' · ')[0]!.toLowerCase()}`); close() }}>Send request</button></>}>
    <Summary rows={[['Organization', org], ['Ticket', '#4471 · invoice shows wrong balance']]} />
    <label className="ds-label">What you need<select className="ds-input" value={scope} onChange={(e) => setScope(e.target.value)}>{['Read-only · invoices & payments only', 'Read-only · whole workspace', 'Read & write · twin and floor plans'].map((s) => <option key={s}>{s}</option>)}</select></label>
    <label className="ds-label">For how long<select className="ds-input" value={hours} onChange={(e) => setHours(e.target.value)}>{['30 minutes', '2 hours', '8 hours'].map((s) => <option key={s}>{s}</option>)}</select></label>
    <label className="ds-label">Reason (shown to the customer)<input className="ds-input" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
    <Note tone="amber" icon={<ShieldCheck size={16} />}>The customer's admin must approve. Everything you open is recorded in both audit logs, and access ends automatically.</Note>
  </Modal>
}

// ---------- Record payment ----------
function RecordPayment({ tenant, close }: { tenant: string; close: () => void }) {
  const { ds, update } = useStore()
  const ui = useUI()
  const t = ds.tenants.find((x) => x.name === tenant)
  const [amount, setAmount] = useState(String(t?.balance || ''))
  const [method, setMethod] = useState('Bank transfer')
  const value = Number(amount.replace(/[^\d]/g, ''))
  return <Modal title={`Record payment · ${tenant}`} icon={<CreditCard size={20} />} tone="green" context="Finance · payment → receipt → ledger" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" disabled={!value} onClick={() => {
      let ref = ''
      update((d) => { ref = applyPayment(d, tenant, value, method) })
      ui.toast(`${taka(value)} recorded · receipt ${ref || 'sent'}`); close()
    }}>Post payment & receipt</button></>}>
    <Summary rows={[['Tenant', tenant], ['Balance due', taka(t?.balance ?? 0), (t?.balance ?? 0) > 0 ? 'red' : 'green']]} />
    <label className="ds-label">Amount received (৳)<input className="ds-input" inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
    <label className="ds-label">Method</label>
    <Choice items={['Bank transfer', 'Mobile wallet', 'Cash', 'Cheque']} value={method} onChange={setMethod} />
    <p className="ds-muted small">Posting creates a balanced journal entry and emails a receipt. Posted payments can only be reversed, not edited.</p>
  </Modal>
}

function FormFlow({ flow, close }: { flow: Extract<Flow, { type: 'form' }>; close: () => void }) {
  const ui = useUI()
  const [error, setError] = useState('')
  const kind = (field: string) => /phone|mobile/i.test(field) ? 'tel' : /email/i.test(field) ? 'email' : /date/i.test(field) ? 'date' : 'text'
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v).trim()]))
    // Required fields must contain more than spaces; phone numbers need enough digits.
    const empty = flow.fields.find((f) => !values[f])
    if (empty) { setError(`Enter ${empty.toLowerCase()}.`); (e.currentTarget.elements.namedItem(empty) as HTMLInputElement | null)?.focus(); return }
    const phone = flow.fields.find((f) => kind(f) === 'tel' && (values[f] ?? '').replace(/\D/g, '').length < 7)
    if (phone) { setError(`Check the ${phone.toLowerCase()} — it needs at least 7 digits.`); return }
    try { flow.onSubmit?.(values); ui.toast(flow.done); close() }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save. Try again.') }
  }
  return <Modal title={flow.title} icon={<Plus size={20} />} onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" form="generic-form">{flow.submit}</button></>}>
    <form id="generic-form" className="ds-form" noValidate onSubmit={submit} onInput={() => error && setError('')}>{flow.fields.map((field, i) => <label key={field} className="ds-label">{field}<input className="ds-input" name={field} type={kind(field)} required autoFocus={i === 0} aria-invalid={!!error && error.includes(field.toLowerCase())} /></label>)}
      {error && <p className="form-error" role="alert">{error}</p>}</form>
  </Modal>
}

// ---------- Command palette ----------
export function CommandPalette({ close }: { close: () => void }) {
  const navigate = useNavigate()
  const ui = useUI()
  const { ds } = useStore()
  const { account } = useSession()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (text: string) => !q || q.split(/\s+/).every((word) => text.toLowerCase().includes(word))
    const records: { group: string; label: string; meta?: string; hint?: string; icon: typeof Box; run: () => void }[] = []
    const unpaidPlaza = ds.invoices.filter((i) => i.space.includes('Plaza') && i.paid < i.total && !i.credit)
    if (match('central market plaza unpaid shops twin')) records.push({ group: 'Records', label: 'Central Market Plaza', meta: '6 unpaid shops', hint: 'Open in twin', icon: Box, run: () => navigate('/building-twin?unpaid=1') })
    ds.invoices.filter((i) => match(`${i.id} ${i.tenant} ${i.space} invoice ${i.status} ${i.paid < i.total ? 'unpaid' : ''}`)).slice(0, 4).forEach((i) => records.push({ group: 'Records', label: i.id, meta: `${i.tenant} · ${taka(i.total)}`, icon: ReceiptText, run: () => navigate('/invoices') }))
    ds.tenants.filter((t) => match(`${t.name} ${t.unit} tenant`)).slice(0, 3).forEach((t) => records.push({ group: 'Records', label: t.name, meta: t.unit, icon: FileText, run: () => navigate(`/tenants?id=${t.id}`) }))
    screens.filter((s) => !s.nested && s.area === account.area && allows(account, s.area, s.key, s.group) && match(s.title)).slice(0, 5).forEach((s) => records.push({ group: 'Go to', label: s.title, icon: s.icon, run: () => navigate(s.path) }))
    const actions = [
      { group: 'Actions', label: 'Remind all unpaid tenants in Central Market Plaza', hint: '⌘R', icon: Bell, run: () => ui.open({ type: 'reminders', tenants: [...new Set(unpaidPlaza.map((i) => i.tenant))].concat(['Nabil Shoes', 'Mim Cosmetics', 'Rupa Jewellers']).slice(0, 6), total: 192000, place: 'Central Plaza' }) },
      { group: 'Actions', label: `Ask AI: "${query.trim() || 'why is the Plaza behind on rent?'}"`, icon: Sparkles, run: () => navigate('/copilot?q=' + encodeURIComponent(query.trim() || 'why is the Plaza behind on rent?')) },
      { group: 'Actions', label: 'New lease', hint: '⌘L', icon: Plus, run: () => ui.open({ type: 'newLease' }) },
    ].filter((a) => !q || match(a.label) || a.label.startsWith('Ask AI'))
    return [...records, ...actions]
  }, [query, ds, navigate, ui, account])
  useEffect(() => setCursor(0), [query])
  function run(index: number) { const item = items[index]; if (item) { close(); item.run() } }
  let lastGroup = ''
  return <Modal title="Search or run a command" icon={<Search size={20} />} context="Everywhere · press ⌘K" onClose={close} footer={<span className="ds-muted small">↑↓ to move · ↵ to open · esc to close</span>}>
    <label className="ds-search-input"><Search size={18} /><input autoFocus value={query} placeholder="unpaid plaza" aria-label="Search" onChange={(e) => setQuery(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(items.length - 1, c + 1)) }
        if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)) }
        if (e.key === 'Enter') { e.preventDefault(); run(cursor) }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'r') { e.preventDefault(); run(items.findIndex((i) => i.hint === '⌘R')) }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); run(items.findIndex((i) => i.hint === '⌘L')) }
      }} /></label>
    <div className="ds-cmd-list" role="listbox">{items.map((item, index) => {
      const head = item.group !== lastGroup ? <div className="ds-cmd-group">{item.group}</div> : null
      lastGroup = item.group
      const Icon = item.icon
      return <div key={index}>{head}<button type="button" role="option" aria-selected={index === cursor} className={`ds-cmd ${index === cursor ? 'active' : ''}`} onMouseEnter={() => setCursor(index)} onClick={() => run(index)}>
        <Icon size={18} /><span><b>{item.label}</b>{'meta' in item && item.meta ? ` · ${item.meta}` : ''}</span>{item.hint && <small>{item.hint}{item.hint === 'Open in twin' && <CornerDownLeft size={12} />}</small>}</button></div>
    })}{!items.length && <p className="ds-muted">Nothing found.</p>}</div>
  </Modal>
}

// ---------- Notifications ----------
const notifIcons = { card: CreditCard, wrench: Wrench, file: FileText, shield: ShieldCheck, box: Box }
const notifTone = { card: 'green', wrench: 'amber', file: 'dark', shield: 'red', box: 'dark' }
export function Notifications({ close }: { close: () => void }) {
  const { ds, update } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('All')
  const list = notifications.filter((n) => filter === 'All' || n.cat === filter)
  return <Modal title="Notifications" icon={<Bell size={20} />} context="Everywhere · bell icon" onClose={close}
    footer={<><button className="ds-btn" onClick={() => { close(); navigate('/settings') }}>Settings</button><button className="ds-btn dark" disabled={ds.notificationsRead} onClick={() => { update((d) => { d.notificationsRead = true }); close() }}>Mark all as read</button></>}>
    <Choice items={['All', 'Payments', 'Leases', 'Maintenance', 'Security']} value={filter} onChange={setFilter} />
    <ul className="ds-notifs">{list.map((n) => { const Icon = notifIcons[n.icon as keyof typeof notifIcons]; return <li key={n.title} className={ds.notificationsRead ? 'read' : ''}>
      <Icon size={18} className={`text-${notifTone[n.icon as keyof typeof notifTone]}`} /><div><p><b>{n.title}</b>{n.text && ` · ${n.text}`}</p><small>{n.sub}</small></div><time>{n.time}</time></li> })}
      {!list.length && <li className="ds-muted">No notifications in this category.</li>}</ul>
  </Modal>
}

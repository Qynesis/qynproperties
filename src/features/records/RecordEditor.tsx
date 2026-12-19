import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Check, History, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge } from '../../shared/ui/Primitives'
import { loadRecords, formatAmount, invoiceBalance, invoiceTotal, journalTotals, minorUnits, rowCurrency, rowStatus } from './recordData'
import { statusTone, type DemoRecord, type JournalLine, type RecordModule } from './recordCatalog'
import { validateRecord } from './workflowValidation'
import { workflows, type Field } from './workspaceCatalog'
import { allows, type Account } from '../session/accounts'
import { screens } from '../../app/navigation'

const blankLine: JournalLine = { account: '', debit: '', credit: '' }
const financeApproval = new Set(['accounting', 'bank-reconciliation', 'vendor-bills', 'invoicing', 'cheques', 'deposits'])

function FieldInput({ field, value, locked, onChange, account }: {
  field: Field; value: string; locked: boolean; onChange: (value: string) => void; account: Account
}) {
  const source = screens.find((item) => item.key === field.source)
  const choices = source && allows(account, source.area, source.key, source.group)
    ? [...new Set(loadRecords(source.key).filter((row) => field.key !== 'journal' || ['Posted', 'Reconciled'].includes(row.status)).map((row) => row.name))]
    : []
  const shared = { name: field.key, value, required: field.required, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(event.target.value) }
  const listId = 'options-' + field.key
  return <label className={field.type === 'textarea' ? 'full-field' : undefined}>
    {field.label}
    {field.type === 'textarea' ? <textarea {...shared} readOnly={locked} rows={3} maxLength={1000} />
      : field.type === 'select' ? <select {...shared} disabled={locked}><option value="">Select {field.label.toLowerCase()}</option>{field.choices?.map((choice) => <option key={choice}>{choice}</option>)}</select>
      : <input {...shared} readOnly={locked} type={field.type === 'money' ? 'number' : field.type ?? 'text'}
          step={field.type === 'money' || field.type === 'number' ? '0.01' : undefined}
          min={field.type === 'money' || field.type === 'number' ? field.min ?? 0 : undefined} max={field.max}
          list={choices.length ? listId : undefined} maxLength={160} />}
    {choices.length > 0 && <datalist id={listId}>{choices.map((choice) => <option value={choice} key={choice} />)}</datalist>}
  </label>
}

export function RecordEditor({ moduleKey, config, current, rows, account, canEdit, onClose, onSave }: {
  moduleKey: string; config: RecordModule; current: DemoRecord | null; rows: DemoRecord[]; account: Account
  canEdit: boolean; onClose: () => void; onSave: (record: DemoRecord, notice: string) => void
}) {
  const flow = workflows[moduleKey]!
  const initialStatus = current?.status ?? flow.initial
  const [fields, setFields] = useState(current?.fields ?? {})
  const [name, setName] = useState(current?.name ?? '')
  const [detail, setDetail] = useState(current?.detail ?? '')
  const [value, setValue] = useState(current?.value ?? '')
  const [lines, setLines] = useState(current?.lines ?? [{ ...blankLine }, { ...blankLine }])
  const [tab, setTab] = useState<'details' | 'history'>('details')
  const [pending, setPending] = useState<(typeof flow.moves)[string][number] | null>(null)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [error, setError] = useState('')
  const [closePending, setClosePending] = useState(false)
  const keepEditing = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (closePending) keepEditing.current?.focus()
  }, [closePending])
  const isInvoice = moduleKey === 'invoicing'
  const isJournal = moduleKey === 'accounting'
  const state = current ? rowStatus(moduleKey, current) : initialStatus
  const locked = !canEdit ||
    (isInvoice && initialStatus !== 'Draft') ||
    (isJournal && ['Pending approval', 'Posted', 'Reconciled'].includes(initialStatus)) ||
    (moduleKey === 'lease' && ['Signed', 'Ended'].includes(initialStatus)) ||
    (moduleKey === 'vendor-bills' && ['Pending approval', 'Approved', 'Paid'].includes(initialStatus)) ||
    (moduleKey === 'bank-reconciliation' && ['Matched', 'Reconciled'].includes(initialStatus))
  const editableLockedFields = isJournal || moduleKey === 'bank-reconciliation' ? ['reference', 'notes'] : isInvoice ? ['notes'] : moduleKey === 'lease' ? ['ejari', 'registration', 'notes'] : ['paymentRef', 'notes']
  const mayApprove = account.id === 'company-admin' || (financeApproval.has(moduleKey) && account.id === 'accountant' && ['bank-reconciliation', 'invoicing', 'cheques'].includes(moduleKey))
  const actions = (flow.moves[state] ?? []).filter((item) => (!item.approval || mayApprove) && !(item.to === 'Void' && current?.payments?.length) &&
    !(moduleKey === 'deposits' && (item.to === 'Held' && fields.kind === 'Property expense' || item.to === 'Approved' && fields.kind === 'Tenant security deposit')))
  const totals = journalTotals(lines)
  const draft = { id: current?.id ?? '', name: name.trim(), detail: detail.trim(), value: value.trim(), status: initialStatus, fields, lines: isJournal ? lines : current?.lines, payments: current?.payments }
  const invoice = isInvoice ? invoiceTotal(draft) : null
  const balance = isInvoice ? invoiceBalance(draft) : null
  const canPay = canEdit && !!current && isInvoice && ['Due', 'Overdue', 'Partially paid'].includes(state) && balance !== null && balance > 0
  const canRemind = canPay && allows(account, 'workspace', 'messages', 'people')
  const currency = rowCurrency(draft)
  const statementAmount = moduleKey === 'bank-reconciliation' ? minorUnits(draft.value) : null
  const matchCandidates = statementAmount !== null && statementAmount > 0 && initialStatus === 'Unmatched' && canEdit
    ? loadRecords('accounting').filter((entry) =>
      ['Posted', 'Reconciled'].includes(entry.status) && rowCurrency(entry) === currency && minorUnits(entry.value) === statementAmount &&
      !rows.some((row) => row.id !== current?.id && ['Matched', 'Reconciled'].includes(row.status) && row.fields?.journal === entry.name))
      .slice(0, 5)
    : []
  const dirty = name !== (current?.name ?? '') || detail !== (current?.detail ?? '') || value !== (current?.value ?? '') ||
    (fields !== current?.fields && Object.keys(fields).length > 0) ||
    (isJournal && (current?.lines ? lines !== current.lines : lines.some((line) => line.account || line.debit || line.credit)))

  function requestClose() {
    if (canEdit && (dirty || paymentOpen)) setClosePending(true)
    else onClose()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit) return
    const intent = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')
    const nextStep = intent === 'transition' ? pending : null
    const data = new FormData(event.currentTarget)
    const record: DemoRecord = { ...draft, id: current?.id ?? crypto.randomUUID(), status: nextStep?.to ?? initialStatus }
    if (!record.name || !record.detail || (!isInvoice && !isJournal && !record.value)) return setError('Complete the record’s primary fields.')
    if (['invoicing', 'vendor-bills', 'cheques', 'accounting'].includes(moduleKey) && rows.some((item) => item.id !== record.id && item.name.toLowerCase() === record.name.toLowerCase())) return setError('A record with this name or reference already exists.')
    if (nextStep) {
      if (!current || !actions.includes(nextStep)) return
      const missing = flow.fields.filter((field) => nextStep.requires?.includes(field.key) && !fields[field.key]?.trim())
      if (missing.length) return setError('Complete these fields first: ' + missing.map((field) => field.label).join(', ') + '.')
    }
    if (isInvoice && invoice !== null) record.value = formatAmount(invoice, currency)
    if (isJournal && (!current || !locked)) record.value = formatAmount(totals.debit, currency)
    const validation = validateRecord(moduleKey, record, rows, !!nextStep)
    if (validation) return setError(validation)
    let action = nextStep?.label ?? (current ? 'Updated details' : 'Created record')
    if (intent === 'payment') {
      if (!canPay || balance === null) return
      const amount = minorUnits(String(data.get('paymentAmount') ?? ''))
      const reference = String(data.get('paymentReference') ?? '').trim()
      const method = String(data.get('paymentMethod') ?? '')
      const date = String(data.get('paymentDate') ?? '')
      if (amount === null || amount <= 0 || amount > balance || !reference || !date || !method) return setError('Enter a positive payment within the outstanding balance, with a date, method, and reference.')
      if (current?.payments?.some((item) => item.reference.toLowerCase() === reference.toLowerCase())) return setError('This payment reference is already recorded on the invoice.')
      record.payments = [...(current?.payments ?? []), { amount, date, method, reference }]
      record.status = amount === balance ? 'Paid' : 'Partially paid'
      action = 'Recorded payment of ' + formatAmount(amount, currency)
    }
    record.history = [...(current?.history ?? []), { label: action, actor: account.name, at: new Date().toISOString() }]
    onSave(record, action + '.')
  }

  return <Dialog title={current ? current.name : 'Add ' + config.entity} onClose={requestClose} wide dismissOnBackdrop={false}>
    {closePending && <div className="transition-confirm" role="status"><p>Discard your unsaved changes?</p><button ref={keepEditing} type="button" className="button secondary" onClick={() => setClosePending(false)}>Keep editing</button><button type="button" className="button primary" onClick={onClose}>Discard changes</button></div>}
    <div className="record-dialog-tabs" aria-label="Record information">
      <button type="button" aria-pressed={tab === 'details'} onClick={() => setTab('details')}>Details & workflow</button>
      <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')}><History size={15} /> Activity {current?.history?.length || ''}</button>
      <Badge tone={statusTone(state)}>{state}</Badge>
    </div>
    {tab === 'history' ? <section className="record-history"><h3>Activity history</h3>
      {current?.history?.length ? <ol>{[...current.history].reverse().map((entry, index) => <li key={index}><strong>{entry.label}</strong><span>{entry.actor} · {new Date(entry.at).toLocaleString()}</span></li>)}</ol> : <p className="muted">No activity recorded yet.</p>}
    </section> : <form className="record-form" onSubmit={submit}>
      <fieldset><legend>Record details</legend><div className="record-fields">
        <label>{config.headings[0]}<input autoFocus name="name" required value={name} onChange={(event) => setName(event.target.value)} readOnly={locked} maxLength={100} /></label>
        <label>{config.headings[1]}<input name="detail" required value={detail} onChange={(event) => setDetail(event.target.value)} readOnly={locked} maxLength={140} /></label>
        {!isInvoice && !isJournal && <label>{config.headings[2]}<input name="value" required value={value} onChange={(event) => setValue(event.target.value)} readOnly={locked} maxLength={100} /></label>}
        {(isInvoice || isJournal) && <label>{isInvoice ? 'Invoice total' : 'Journal total'}<output>{isInvoice ? invoice === null ? '—' : formatAmount(invoice, currency) : locked && current ? current.value : formatAmount(totals.debit, currency)}</output></label>}
      </div></fieldset>
      {!!flow.fields.length && <fieldset><legend>{config.entity[0]?.toUpperCase() + config.entity.slice(1)} information</legend><div className="record-fields">
        {flow.fields.filter((field) => !['ejari', 'registration'].includes(field.key) || fields.market === 'Dubai' || !!fields[field.key]).map((field) =>
          <FieldInput key={field.key} field={field} value={fields[field.key] ?? ''} account={account} locked={locked && (!canEdit || !editableLockedFields.includes(field.key))}
            onChange={(next) => setFields((previous) => ({ ...previous, [field.key]: next }))} />)}
      </div></fieldset>}
      {moduleKey === 'bank-reconciliation' && initialStatus === 'Unmatched' && canEdit && <fieldset className="finance-suggestions">
        <legend>Suggested journal matches</legend>
        <p className="muted">{matchCandidates.length ? 'Compare the amount and reference before selecting a posted journal.' : 'Enter the statement amount and currency to look for an available posted journal.'}</p>
        {matchCandidates.map((entry) => <button className="button secondary" type="button" key={entry.id} aria-pressed={fields.journal === entry.name} onClick={() => setFields({ ...fields, journal: entry.name })}>
          {fields.journal === entry.name && <Check size={15} />}{entry.name} · {formatAmount(statementAmount!, currency)}{entry.fields?.reference && ' · ' + entry.fields.reference}
        </button>)}
      </fieldset>}
      {isJournal && (!locked || current?.lines?.length) && <fieldset className="journal-lines"><legend>Journal lines</legend>
        {lines.map((line, index) => <div className="journal-line" key={index}>
          {(['account', 'debit', 'credit'] as const).map((key) => <label key={key}>{key[0]!.toUpperCase() + key.slice(1)}<input aria-label={key + ' line ' + (index + 1)} value={line[key]} readOnly={locked} type={key === 'account' ? 'text' : 'number'} min={0} step="0.01" maxLength={100}
            onChange={(event) => setLines(lines.map((item, row) => row === index ? { ...item, [key]: event.target.value } : item))} /></label>)}
          {!locked && <button type="button" className="icon-button outline" aria-label={'Remove line ' + (index + 1)} disabled={lines.length <= 2} onClick={() => setLines(lines.filter((_, row) => row !== index))}><Trash2 size={15} /></button>}
        </div>)}
        {!locked && <button className="button secondary" type="button" onClick={() => setLines([...lines, { ...blankLine }])} disabled={lines.length >= 30}><Plus size={15} /> Add line</button>}
        <p>Debits {formatAmount(totals.debit, currency)} · Credits {formatAmount(totals.credit, currency)} · {totals.balanced ? 'Balanced' : 'Unbalanced'}</p>
      </fieldset>}
      {isInvoice && current && <fieldset><legend>Payment allocation</legend>
        <p>Outstanding balance <strong>{balance === null ? '—' : formatAmount(balance, currency)}</strong></p>
        {current.payments?.map((payment) => <p key={payment.reference}>{payment.date} · {payment.method} · {payment.reference} · {formatAmount(payment.amount, currency)}</p>)}
        {canPay && (paymentOpen ? <div className="record-fields payment-fields">
          <label>Payment amount<input type="number" min=".01" step=".01" name="paymentAmount" /></label><label>Payment date<input type="date" name="paymentDate" defaultValue={new Date().toLocaleDateString('sv-SE')} /></label>
          <label>Payment method<select name="paymentMethod"><option>Bank transfer</option><option>Card</option><option>Cash</option><option>Cheque</option></select></label>
          <label>Payment reference<input name="paymentReference" maxLength={100} /></label>
          <button type="submit" value="payment" className="button primary">Confirm payment</button><button type="button" className="button secondary" onClick={() => setPaymentOpen(false)}>Cancel payment</button>
        </div> : <div className="related-links"><button className="button secondary" type="button" onClick={() => { setPending(null); setError(''); setPaymentOpen(true) }}><Plus size={15} /> Record payment</button>
          {canRemind && <Link className="button secondary" to="/messages" state={{ recipient: current.detail, invoice: current.name }}>Draft rent reminder <ArrowRight size={15} /></Link>}
        </div>)}
      </fieldset>}
      {canEdit && current && actions.length > 0 && <fieldset><legend>Workflow actions</legend>
        <div className="related-links">{actions.map((item) => <button key={item.label} type="button" className="button secondary" onClick={() => { setError(''); setPaymentOpen(false); setPending(item) }}>{item.label} <ArrowRight size={14} /></button>)}</div>
        {pending && <div className="transition-confirm"><p>Move this record to <strong>{pending.to}</strong> and save the current details?</p><button type="button" className="button secondary" onClick={() => setPending(null)}>Keep current status</button><button type="submit" value="transition" className="button primary"><Check size={15} /> Confirm action</button></div>}
      </fieldset>}
      <div className="record-dialog-footer">
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions"><button type="button" className="button secondary" onClick={requestClose}>{canEdit ? 'Cancel' : 'Close'}</button>{canEdit && <button className="button primary" type="submit" value="save">Save details</button>}</div>
      </div>
    </form>}
  </Dialog>
}

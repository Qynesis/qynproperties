import { useState, type FormEvent } from 'react'
import { ArrowDownToLine, ArrowRight, ChevronsUpDown, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { screens, type Screen } from '../../app/navigation'
import { downloadCsv } from '../../shared/lib/download'
import { writeLocal } from '../../shared/lib/storage'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge, EmptyState, PageHeading } from '../../shared/ui/Primitives'
import { allows } from '../session/accounts'
import { useSession } from '../session/session'
import { readPlatformSettings } from '../platform/platformSettings'
import { recordCatalog, statusTone, type DemoRecord } from './recordCatalog'
import { loadRecords, rowStatus, workflowStatuses } from './recordData'
import { workflows } from './workspaceCatalog'
import { RecordEditor } from './RecordEditor'
import { FinanceSummary } from './FinanceSummary'
import { FinanceWorkflow } from '../finance/FinanceWorkflow'
import { PropertyCards } from '../properties/PropertyCards'
import { useSectionSnapshot } from '../copilot/sectionContext'
import './records.css'

export default function Records({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const config = recordCatalog[screen.key]!
  const storageKey = 'records:' + screen.key
  const [rows, setRows] = useState(() => loadRecords(screen.key))
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [sort, setSort] = useState<'asc' | 'desc' | null>(null)
  const [editing, setEditing] = useState<DemoRecord | 'new' | null>(null)
  const [notice, setNotice] = useState('')
  const [property, setProperty] = useState('')
  const [propertyView, setPropertyView] = useState('cards')
  const workflow = workflows[screen.key]
  const statuses = workflowStatuses(screen.key)
  const canEdit = account.canEdit && !config.readOnly
  const canAdd = canEdit && (screen.key !== 'organizations' || readPlatformSettings().signups)
  const scoped = account.id === 'technician' && screen.key === 'maintenance' ? rows.filter((row) => row.value === account.name) : rows
  const properties = [...new Set(scoped.flatMap((row) => row.fields?.property ? [row.fields.property] : []))].sort()
  const matchesStatus = (row: DemoRecord, filter: string) => rowStatus(screen.key, row) === filter || (filter === 'Partially paid' && row.status === filter)
  const filtered = scoped.filter((row) => (status === 'all' || matchesStatus(row, status)) &&
    (!property || row.fields?.property === property) &&
    [row.name, row.detail, row.value, rowStatus(screen.key, row), ...Object.values(row.fields ?? {})].some((value) => value.toLowerCase().includes(query.trim().toLowerCase())))
  if (sort) filtered.sort((a, b) => a.name.localeCompare(b.name) * (sort === 'asc' ? 1 : -1))
  const related = screens.filter((item) => config.related?.includes(item.key) && allows(account, item.area, item.key, item.group))
  const current = editing === 'new' ? null : editing
  const showingCards = screen.key === 'properties' && propertyView === 'cards'
  const filterLabels = [status !== 'all' ? status : '', property, query.trim() && 'Search: ' + query.trim()].filter(Boolean)
  useSectionSnapshot(screen.key, screen.title + ' · ' + filtered.length + ' visible records' + (filterLabels.length ? ' · ' + filterLabels.join(' · ') : ''),
    filterLabels.length ? { recordIds: filtered.map((row) => row.id) } : undefined)

  function saveRecord(record: DemoRecord, message: string) {
    if (!canEdit || (editing === 'new' && !canAdd)) return
    const updated = current ? rows.map((row) => row.id === current.id ? record : row) : [...rows, record]
    setRows(updated)
    writeLocal(storageKey, updated)
    setEditing(null)
    setNotice(message)
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit || (editing === 'new' && !canAdd)) return
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') ?? '').trim()
    const detail = String(data.get('detail') ?? '').trim()
    const value = String(data.get('value') ?? '').trim()
    const nextStatus = String(data.get('status') ?? '')
    if (!name || !detail || !value) {
      setNotice('Fill in all record fields.')
      return
    }
    if (!config.statuses.includes(nextStatus)) return
    const record = { id: current?.id ?? crypto.randomUUID(), name, detail, value, status: nextStatus }
    saveRecord(record, current ? 'Record updated.' : 'Record added.')
  }

  function exportRecords() {
    const fields = workflow?.fields ?? []
    downloadCsv('qynesis-' + screen.key, [
      [...config.headings, 'Status', ...fields.map((field) => field.label)],
      ...filtered.map((row) => [row.name, row.detail, row.value, rowStatus(screen.key, row), ...fields.map((field) => row.fields?.[field.key] ?? '')]),
    ])
  }

  return <div className="page-enter feature-page">
    <PageHeading title={screen.title} description={config.description} actions={<>
      <button className="button secondary" onClick={exportRecords}><ArrowDownToLine size={16} /> Export CSV</button>
      {canAdd && <button className="button primary" onClick={() => { setNotice(''); setEditing('new') }}><Plus size={17} /> Add {config.entity}</button>}
    </>} />
    {screen.key === 'properties' && <div className="related-links" aria-label="Property view">
      {['cards', 'table'].map((view) => <button key={view} className={'button ' + (propertyView === view ? 'primary' : 'secondary')} aria-pressed={propertyView === view} onClick={() => setPropertyView(view)}>{view === 'cards' ? 'Property cards' : 'Table view'}</button>)}
    </div>}
    {related.length > 0 && <nav className="related-links" aria-label="Related screens">{related.map(({ key, path, title, icon: Icon }) => <Link className="button secondary" key={key} to={path}><Icon size={16} /> {title} <ArrowRight size={14} /></Link>)}</nav>}
    {notice && editing === null && <p className="inline-notice" role="status">{notice}</p>}
    {['accounting', 'bank-reconciliation'].includes(screen.key) && <FinanceWorkflow rows={scoped} moduleKey={screen.key} />}
    {['accounting', 'invoicing', 'reports'].includes(screen.key) && <FinanceSummary moduleKey={screen.key} rows={scoped} />}
    {!!workflow?.attention.length && <div className="workflow-filters" aria-label="Workflow queue">
      {['all', ...workflow.attention].map((item) => <button className="queue-filter" key={item} aria-pressed={status === item} onClick={() => setStatus(item)}>
        <span>{item === 'all' ? 'All records' : item}</span><strong>{item === 'all' ? scoped.length : scoped.filter((row) => matchesStatus(row, item)).length}</strong>
      </button>)}
    </div>}
    <section className={'card records-card' + (showingCards ? ' portfolio-card-list' : '')} aria-label={screen.title + ' records'}>
      <div className="record-toolbar"><label className="input-with-icon"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={'Search ' + screen.title.toLowerCase() + '…'} aria-label="Search records" /></label>
        {!!properties.length && <select aria-label="Filter by property" value={property} onChange={(event) => setProperty(event.target.value)}><option value="">All properties</option>{properties.map((item) => <option key={item}>{item}</option>)}</select>}
        <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></div>
      {filtered.length ? showingCards ? <PropertyCards rows={filtered} account={account} onEdit={(row) => { setNotice(''); setEditing(row) }} /> : <>
        <div className="table-scroll desktop-records"><table><thead><tr><th aria-sort={sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : 'none'}><button className="table-sort" onClick={() => setSort(sort === 'asc' ? 'desc' : 'asc')}>{config.headings[0]} <ChevronsUpDown size={14} /></button></th><th>{config.headings[1]}</th><th>{config.headings[2]}</th><th>Status</th><th><span className="sr-only">View record</span></th></tr></thead><tbody>
          {filtered.map((row) => { const state = rowStatus(screen.key, row); return <tr key={row.id}><th scope="row">{row.name}</th><td>{row.detail}</td><td>{row.value}</td><td><Badge tone={statusTone(state)}>{state}</Badge></td><td><button className="icon-button" aria-label={'View ' + row.name} onClick={() => { setNotice(''); setEditing(row) }}><ArrowRight size={16} /></button></td></tr> })}
        </tbody></table></div>
        <ul className="mobile-records">{filtered.map((row) => { const state = rowStatus(screen.key, row); return <li key={row.id}><button aria-label={'View ' + row.name} onClick={() => { setNotice(''); setEditing(row) }}><span><strong>{row.name}</strong><small>{row.detail} · {row.value}</small></span><Badge tone={statusTone(state)}>{state}</Badge><ArrowRight size={15} /></button></li> })}</ul>
      </> : <EmptyState title="No matching records" description="Try a different search or status filter." />}
      <div className="table-caption">{filtered.length} of {scoped.length} records</div>
    </section>
    {editing && workflow && <RecordEditor moduleKey={screen.key} config={config} current={current} rows={rows} account={account} canEdit={canEdit} onClose={() => setEditing(null)} onSave={saveRecord} />}
    {editing && !workflow && <Dialog title={current ? current.name : 'Add ' + config.entity} onClose={() => setEditing(null)}>
      {canEdit ? <form className="stack-form" onSubmit={save}>
        <label>{config.headings[0]}<input autoFocus required name="name" defaultValue={current?.name} maxLength={100} /></label>
        <label>{config.headings[1]}<input required name="detail" defaultValue={current?.detail} maxLength={140} /></label>
        <label>{config.headings[2]}<input required name="value" defaultValue={current?.value} maxLength={100} /></label>
        <label>Status<select name="status" defaultValue={current?.status ?? config.statuses[0]}>{config.statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
        {notice && <p className="form-error" role="alert">{notice}</p>}
        <div className="dialog-actions"><button className="button secondary" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="button primary" type="submit">Save record</button></div>
      </form> : current && <dl className="detail-list"><dt>{config.headings[1]}</dt><dd>{current.detail}</dd><dt>{config.headings[2]}</dt><dd>{current.value}</dd><dt>Status</dt><dd><Badge tone={statusTone(current.status)}>{current.status}</Badge></dd></dl>}
    </Dialog>}
  </div>
}

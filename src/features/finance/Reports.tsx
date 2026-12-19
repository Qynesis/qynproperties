import { useState } from 'react'
import { ArrowDownToLine, ArrowRight, BarChart3 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { screens, type Screen } from '../../app/navigation'
import { downloadCsv } from '../../shared/lib/download'
import { Badge, EmptyState, PageHeading } from '../../shared/ui/Primitives'
import { useSectionSnapshot } from '../copilot/sectionContext'
import { formatAmount } from '../records/recordData'
import { statusTone } from '../records/recordCatalog'
import Records from '../records/Records'
import { allows } from '../session/accounts'
import { useSession } from '../session/session'
import { groupAmounts, loadReport, portfolioReport, reportTypes, type ReportType } from './reportModel'
import './finance.css'

export default function Reports({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const [params, setParams] = useSearchParams()
  const library = params.get('view') === 'library'
  const available = reportTypes.filter((report) => screens.some((item) => item.key === report.id && allows(account, item.area, item.key, item.group)))
  const [selected, setSelected] = useState<ReportType>(available[0]?.id ?? 'invoicing')
  const [currency, setCurrency] = useState('')
  const [property, setProperty] = useState('')
  const [state, setState] = useState('')
  const report = available.find((item) => item.id === selected)
  const today = new Date().toLocaleDateString('sv-SE')
  const rows = report && report.id !== 'properties' ? loadReport(report.id, today) : []
  const portfolio = report?.id === 'properties' ? portfolioReport() : []
  const properties = [...new Set([...portfolio.map((item) => item.name), ...rows.map((row) => row.property).filter(Boolean)])].sort()
  const filtered = rows.filter((row) => (!currency || row.currency === currency) && (!property || row.property === property) && (!state || row.bucket === state))
  const portfolioRows = portfolio.filter((item) => !property || item.name === property)
  const totals = groupAmounts(filtered)
  const source = screens.find((item) => item.key === selected)
  useSectionSnapshot('reports', library ? 'Report library' : (report?.label ?? 'Reports') + ' · ' + (filtered.length || portfolioRows.length) + ' visible records · ' + totals.map(([code, group]) => formatAmount(group.total, code)).join(' · '))

  function exportReport() {
    if (report?.id === 'properties') {
      downloadCsv('qynesis-occupancy', [['Property', 'Units', 'Occupied', 'Vacant', 'Occupancy'], ...portfolioRows.map((item) => [item.name, String(item.units), String(item.occupied ?? ''), item.occupied === null ? '' : String(item.units - item.occupied), item.occupied === null ? '' : (item.occupied / item.units * 100).toFixed(1) + '%'])])
    } else {
      downloadCsv('qynesis-' + selected + '-' + today, [['Reference', 'Party / account', 'Property', 'Status', 'Group', 'Date', 'Currency', 'Amount'], ...filtered.map((row) => [row.label, row.party, row.property, row.state, row.bucket, row.date, row.currency, row.amount === null ? '' : (row.amount / 100).toFixed(2)])])
    }
  }

  return <div className="feature-page page-enter">
    <div className="related-links" aria-label="Reporting views"><button className={'button ' + (!library ? 'primary' : 'secondary')} aria-pressed={!library} onClick={() => setParams({})}>Report builder</button><button className={'button ' + (library ? 'primary' : 'secondary')} aria-pressed={library} onClick={() => setParams({ view: 'library' })}>Report library</button></div>
    {library ? <Records screen={screen} /> : <>
      <PageHeading title="Reports" description="Preview reports from saved records, narrow the data, and export the visible rows." actions={<button type="button" className="button primary" disabled={!filtered.length && !portfolioRows.length} onClick={exportReport}><ArrowDownToLine size={16} /> Export report CSV</button>} />
      <section className="card feature-card">
        <div className="report-filters">
          <label>Report<select value={selected} onChange={(event) => { setSelected(event.target.value as ReportType); setCurrency(''); setProperty(''); setState('') }}>{available.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label>Property<select value={property} onChange={(event) => setProperty(event.target.value)}><option value="">All properties</option>{properties.map((item) => <option key={item}>{item}</option>)}</select></label>
          {selected !== 'properties' && <>
            <label>Currency<select value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="">All currencies</option>{[...new Set(rows.map((row) => row.currency))].sort().map((code) => <option key={code}>{code}</option>)}</select></label>
            <label>Group<select value={state} onChange={(event) => setState(event.target.value)}><option value="">All groups</option>{[...new Set(rows.map((row) => row.bucket))].map((bucket) => <option key={bucket}>{bucket}</option>)}</select></label>
          </>}
        </div>
      </section>
      <section className="card feature-card">
        <div className="card-heading"><div><h2>{report?.label ?? 'Report preview'}</h2><p>{report?.description} {filtered.length + portfolioRows.length} records as of {today}.</p></div><span className="icon-tile mint"><BarChart3 size={17} /></span></div>
        {totals.length > 0 && <div className="report-summary">{totals.map(([code, group]) => <article key={code} className="report-total">
          <span>{code} total</span><strong>{formatAmount(group.total, code)}</strong>
          {[...group.buckets].map(([bucket, value]) => <div className="report-bar" key={bucket}><span>{bucket}</span><span>{formatAmount(value, code)}</span><progress aria-label={code + ' ' + bucket} value={value} max={group.total || 1} /></div>)}
          {group.unknown > 0 && <small>{group.unknown} records have no usable amount.</small>}
        </article>)}</div>}
        {portfolioRows.length > 0 && <div className="report-summary">{portfolioRows.map((item) => <article className="report-total" key={item.id}><span>{item.name}</span>
          <strong>{item.occupied === null ? '—' : (item.occupied / item.units * 100).toFixed(1) + '%'}</strong>
          {item.occupied !== null && <div className="report-bar"><span>Occupied units</span><span>{item.occupied} / {item.units}</span><progress aria-label={item.name + ' occupied units'} value={item.occupied} max={item.units} /></div>}
        </article>)}</div>}
        {filtered.length > 0 && <div className="table-scroll"><table><thead><tr><th>Reference</th><th>Party / account</th><th>Property</th><th>{selected === 'bank-reconciliation' ? 'Statement date' : 'Due date'}</th><th>Group</th><th>Amount</th></tr></thead><tbody>
          {filtered.map((row) => <tr key={row.id}><th scope="row">{row.label}</th><td>{row.party}</td><td>{row.property || '—'}</td><td>{row.date || '—'}</td><td><Badge tone={statusTone(row.state)}>{row.bucket}</Badge></td><td>{row.amount === null ? '—' : formatAmount(row.amount, row.currency)}</td></tr>)}
        </tbody></table></div>}
        {!filtered.length && !portfolioRows.length && <EmptyState title="No matching records" description="Try a different property, currency, or report group." />}
        {source && <Link className="text-link" to={source.path}>Open {source.title} <ArrowRight size={15} /></Link>}
      </section>
    </>}
  </div>
}

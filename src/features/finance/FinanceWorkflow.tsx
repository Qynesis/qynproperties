import { CheckCircle2, Landmark } from 'lucide-react'
import type { DemoRecord } from '../records/recordCatalog'
import './finance.css'

const bankSteps = [
  { status: 'Unmatched', title: 'Review statement item', description: 'Check the amount, currency, direction, and bank reference.' },
  { status: 'Matched', title: 'Match to a journal', description: 'Select an available posted entry with the same amount and currency.' },
  { status: 'Reconciled', title: 'Confirm reconciliation', description: 'Verify the statement evidence and confirm the match.' },
]
const journalSteps = [
  { status: 'Draft', title: 'Enter a balanced journal', description: 'Add ledger accounts and make total debits equal total credits.' },
  { status: 'Pending approval', title: 'Submit for review', description: 'Review the posting date, property, and source reference.' },
  { status: 'Posted', title: 'Post and reconcile', description: 'Company Admin posts approved journals. Bank matching checks statement activity.' },
]

export function FinanceWorkflow({ moduleKey, rows }: { moduleKey: string; rows: DemoRecord[] }) {
  const bank = moduleKey === 'bank-reconciliation'
  const steps = bank ? bankSteps : journalSteps
  const reconciled = rows.filter((row) => row.status === 'Reconciled').length
  return <section className="card feature-card">
    <div className="card-heading"><div><h2>{bank ? 'Reconciliation workflow' : 'How a journal moves through the ledger'}</h2>
      <p>{bank ? reconciled + ' of ' + rows.length + ' statement items reconciled.' : 'Posted journal debits show ledger activity. Use receivables reports to review unpaid rent.'}</p></div>
      <span className="icon-tile mint">{bank ? <CheckCircle2 size={18} /> : <Landmark size={18} />}</span></div>
    {bank && rows.length > 0 && <progress aria-label="Reconciliation completion" value={reconciled} max={rows.length} />}
    <div className="finance-workflow">{steps.map(({ status, title, description }, index) =>
      <div className="finance-step" key={status}><span>{index + 1}</span><strong>{title}</strong><p>{description}</p></div>)}</div>
  </section>
}

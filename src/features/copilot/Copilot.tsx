import { useState } from 'react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { screens, type Screen } from '../../app/navigation'
import { PageHeading } from '../../shared/ui/Primitives'
import { workflows } from '../records/workspaceCatalog'
import { allows } from '../session/accounts'
import { useSession } from '../session/session'
import SectionAssistant from './SectionAssistant'

export default function Copilot({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const apps = screens.filter((item) => item.area === 'workspace' && allows(account, item.area, item.key, item.group))
  const dataSections = apps.filter((item) => workflows[item.key])
  const [selection, setSelection] = useState(dataSections[0]?.key ?? '')
  const selected = dataSections.find((item) => item.key === selection)
  return <div className="feature-page page-enter">
    <PageHeading title={screen.title} description="Ask about current records, workflow queues, and open balances." actions={screen.key === 'ai-home' && <Link className="button secondary" to="/copilot"><Sparkles size={16} /> Open Copilot</Link>} />
    {selected && <section className="card feature-card">
      <label className="assistant-module">Section<select value={selection} onChange={(event) => setSelection(event.target.value)}>{dataSections.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}</select></label>
      <SectionAssistant key={selection} screen={selected} />
      <Link className="text-link" to={selected.path}>Open {selected.title} <ArrowRight size={15} /></Link>
    </section>}
    {screen.key === 'ai-home' && <section><h2>Workspace apps</h2><div className="app-grid">{apps.filter((item) => !item.nested && item.key !== 'ai-home').map(({ key, path, title, icon: Icon }) => <Link className="card app-link" key={key} to={path}><span className="icon-tile mint"><Icon size={17} /></span><strong>{title}</strong><ArrowRight size={15} /></Link>)}</div></section>}
  </div>
}

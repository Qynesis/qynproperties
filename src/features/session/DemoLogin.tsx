import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, KeyRound, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Brand } from '../../shared/ui/Primitives'
import { accounts, areaLabels, demoPassword, initials, type Area } from './accounts'
import { useSession } from './session'

export default function DemoLogin() {
  const { account, switchAccount } = useSession()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const filtered = accounts.filter((item) => `${item.role} ${item.name} ${item.email}`.toLowerCase().includes(query.trim().toLowerCase()))

  function enter(id: string) {
    const next = switchAccount(id)
    if (next) navigate(next.home, { replace: true })
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const match = accounts.find((item) => item.email === email.trim().toLowerCase())
    if (match && password === demoPassword) enter(match.id)
    else setError('Use one of the demo emails below and the shared demo password.')
  }

  return <main className="demo-page">
    <header className="standalone-header"><Brand /><Link className="button secondary" to={account.home}><ArrowLeft size={16} /> Back to workspace</Link></header>
    <div className="demo-intro"><h1>Explore Qynesis by role</h1><p>Choose a demo account to see its workspace, records, and permissions.</p></div>
    <div className="demo-grid">
      <div className="demo-roles">
        <label className="input-with-icon"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search demo accounts" aria-label="Search demo accounts" /></label>
        {(Object.keys(areaLabels) as Area[]).map((area) => {
          const entries = filtered.filter((item) => item.area === area)
          return entries.length > 0 && <section key={area}><h2>{areaLabels[area]}</h2><div className="account-grid">{entries.map((item) => <button type="button" className="account-card" key={item.id} onClick={() => enter(item.id)}><span className="avatar">{initials(item.name)}</span><span><strong>{item.role}</strong><small>{item.area === 'public' ? 'Browse as a guest' : item.email}</small></span><ArrowUpRight size={17} /></button>)}</div></section>
        })}
        {filtered.length === 0 && <p className="muted">No accounts match your search.</p>}
      </div>
      <form className="card demo-form" onSubmit={signIn}>
        <span className="icon-tile mint"><KeyRound size={20} /></span><h2>Demo sign-in</h2><p className="muted">Use any listed email with <code>{demoPassword}</code>.</p>
        <label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="username" required /></label>
        <label>Password<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button primary" type="submit">Sign in <ArrowRight size={16} /></button>
      </form>
    </div>
  </main>
}

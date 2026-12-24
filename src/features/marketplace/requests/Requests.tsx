import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { listings } from '../catalog'
import { useBoard } from './useBoard'
import { Access } from './Access'
import { TicketView } from './TicketView'
import './requests.css'

export default function Requests(){
  const control=useBoard()
  const {board,run,busy,error}=control
  const [params]=useSearchParams()
  const [filter,setFilter]=useState('')
  const provider=board?.role==='recipient'
  const rows=board?.requests.filter(r=>!filter||(r.viewing?'Viewing':listings.find(i=>i.id===r.listing)?.intent)===filter)||[]
  return <main className="rq-page">
    <nav className="rq-line"><Link to="/marketplace"><ArrowLeft size={15}/> Marketplace</Link><button onClick={()=>run({action:'view'})}><RefreshCw size={15}/>Refresh</button>{board?.role&&<button onClick={()=>run({action:'logout'})}>Sign out</button>}</nav>
    <h1>{provider?'Provider inbox':'My requests'}</h1><p>{board?.name && board.name+' · '}Demo only. No payments or legal signatures. Use sample files only.</p>
    {error&&<p role="alert">{error}</p>}
    {board&&!board.role&&<section className="rq-box"><Access control={control}/></section>}
    {board?.role&&<fieldset disabled={busy}>
      {provider&&<details className="rq-box"><summary>Manage my listings · {board.managed.length}</summary>{board.managed.map(id=>{
        const paused=board.paused.includes(id)
        return <p className="rq-line" key={id}>{listings.find(i=>i.id===id)?.unit}<button onClick={()=>run({action:'toggle',listing:id,pause:!paused})}>{paused?'Resume':'Pause'}</button></p>
      })}</details>}
      <div className="rq-line">{['','Stay','Rent','Lease','Sale','Viewing'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{k||'All'}</button>)}</div>
      {!rows.length&&<p>No requests in this category.</p>}
      {rows.sort((a,b)=>Number(b.id===params.get('case'))-Number(a.id===params.get('case'))).map(r=><TicketView key={r.id} ticket={r} control={control}/>)}
    </fieldset>}
  </main>
}

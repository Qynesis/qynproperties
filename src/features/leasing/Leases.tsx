import { leaseMoney, leaseDate, shiftDays } from './leaseTerms'
import { markets, today } from '../billing/ledger'
import { useState } from 'react'
import { Download, Plus } from 'lucide-react'
import { Header, KpiRow, Panel, Pill, useUI } from '../design/kit'
import { useStore } from '../design/store'
import { downloadCsv } from '../../shared/lib/download'
import { leaseTone } from './leaseTone'

// =====================================================================
// Leases
// =====================================================================
export function Leases() {
  const ui = useUI()
  const { ds } = useStore()
  const [tab, setTab] = useState('All')
  const day=today()
  const horizon=shiftDays(day,90)
  const [query,setQuery]=useState('')
  const [market,setMarket]=useState('')
  const base=ds.leases.filter(l=>(!market||(l.terms?.market||'BD')===market)&&
    [l.tenant,l.id,l.unit,l.terms?.property,l.terms?.landlord].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const active=base.filter(l=>['Active','Ending','Expiring','Renewal offered'].includes(l.status)&&leaseDate(l.start)<=day&&leaseDate(l.end,true)>=day)
  const ending=active.filter(l=>leaseDate(l.end,true)<=horizon)
  const drafts=base.filter(l=>['Draft','Pending approval','Awaiting signature','Sent to sign'].includes(l.status))
  const list=tab==='Active'?active:tab==='Ending'?ending:tab==='Drafts'?drafts:base
  const roll=new Map<string,number>()
  for(const lease of active){
    const code=markets[lease.terms?.market||'BD'].currency
    roll.set(code,(roll.get(code)||0)+Math.round(lease.rent*100))
  }
  return <div className="ds-page">
    <Header eyebrow="Leasing" title="Leases" description="Every agreement with its rent schedule, deposit, renewal date and signatures" tabs={['All', 'Active', 'Ending', 'Drafts']} tab={tab} onTab={setTab}
      actions={<button className="ds-btn" onClick={() => { downloadCsv('leases', [['Lease', 'Tenant', 'Unit', 'Monthly rent', 'Start', 'End', 'Status', 'Currency', 'Deposit', 'Landlord', 'Property', 'Cycle (months)'], ...list.map((l) => [l.id, l.tenant, l.unit, String(l.rent), l.start, l.end, l.status, markets[l.terms?.market||'BD'].currency, String(l.deposit), l.terms?.landlord||'', l.terms?.property||'', String(l.terms?.cycle||1)])]); ui.toast('Leases exported') }}><Download size={16} />Export</button>}
      below={<button className="ds-btn dark" onClick={() => ui.open({ type: 'newLease' })}><Plus size={16} />New lease</button>} />
    <div className="lease-filter">
      <input className="ds-input" aria-label="Search leases" placeholder="Tenant, lease, landlord or unit" type="search" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select className="ds-input" aria-label="Lease market" value={market} onChange={e=>setMarket(e.target.value)}>
        <option value="">All markets</option>{Object.entries(markets).map(([k,m])=><option key={k} value={k}>{m.name}</option>)}
      </select>
    </div>
    <KpiRow items={[
      {label:'Active now',value:String(active.length),note:base.length+' matching agreements',tone:'neutral'},
      {label:'Ending · 90 days',value:String(ending.length),note:'Through '+horizon,tone:'amber'},
      {label:'Drafts & review',value:String(drafts.length),note:drafts.filter(l=>l.status==='Pending approval').length+' pending approval',tone:'blue'},
      {label:'Upcoming',value:String(base.filter(l=>l.status==='Active'&&leaseDate(l.start)>day).length),note:'Signed, not started',tone:'green'}
    ]}/>
    {roll.size>0&&<div className="lease-actions"><b>Monthly base rent</b>{Array.from(roll,([code,cents])=><Pill key={code} tone="green">{code} {(cents/100).toLocaleString('en-US')}</Pill>)}</div>}
    <Panel flush><table className="ds-table"><thead><tr><th>Lease</th><th>Tenant</th><th>Unit</th><th className="r">Rent</th><th>Term</th><th className="r">Deposit</th><th>Status</th><th /></tr></thead>
      <tbody>{list.map((l) => <tr key={l.id}><td><button className="ds-link" onClick={()=>ui.open({type:'newLease',id:l.id})}>{l.id}</button></td><td>{l.tenant}</td><td>{l.unit}</td><td className="r">{leaseMoney(l,l.rent)}</td><td>{l.start} – {l.end}</td><td className="r">{leaseMoney(l,l.deposit)}</td><td><Pill tone={leaseTone(l.status)}>{l.status}</Pill></td>
        <td className="r"><div className="lease-actions">
          <button className="ds-btn sm" onClick={()=>ui.open({type:'newLease',id:l.id})}>{l.status==='Draft'?'Edit':'Review'}</button>
          {['Active','Ending','Expiring','Renewal offered'].includes(l.status)&&<>
            <button className="ds-btn sm" onClick={()=>ui.open({type:'newLease',id:l.id,renew:true})}>Renew</button>
            <button className="ds-btn sm ghost-red" onClick={()=>ui.open({type:'endLease',id:l.id})}>End lease</button>
          </>}
        </div></td></tr>)}
        {!list.length && <tr><td colSpan={8} className="ds-empty">No leases in this view.</td></tr>}</tbody></table></Panel>
  </div>
}

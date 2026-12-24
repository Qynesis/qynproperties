import { useEffect, useRef, useState } from 'react'
import { FileText } from 'lucide-react'
import { Modal, useUI } from '../design/kit'
import { useStore } from '../design/store'
import { useSession } from '../session/session'
import { allows } from '../session/accounts'
import { blank, blankLine, markets, today, type Market } from '../billing/ledger'
import { persist, readBills } from '../billing/repository'
import { conflict, draft, leaseMoney, schedule, shiftDays, shiftMonths, type Agreement, type Terms } from './leaseTerms'
import { downloadCsv } from '../../shared/lib/download'
import './lease.css'

const steps=['Parties','Property','Payments','Review']
const cycles=['Monthly','Quarterly','Half-yearly','Yearly']
const numeric=(v:number)=>Number.isFinite(v)&&v>=0&&v<=999999999&&Math.abs(Math.round(v*100)-v*100)<0.0001

export function LeaseFlow({id,renew,close}:{id?:string;renew?:boolean;close:()=>void}){
  const {ds,update}=useStore()
  const {account}=useSession()
  const ui=useUI()
  const source=ds.leases.find(x=>x.id===id)
  const [l,set]=useState<Agreement>(()=>{
    const original=draft(source)
    if (!source && account.workspace) {
      original.terms.market = account.workspace.country
      original.terms.landlord = account.workspace.organization
    }
    if(!renew)return original
    const start=shiftDays(original.end,1)
    return {...original,id:draft().id,status:'Draft',start,end:shiftDays(shiftMonths(start,12),-1),
      terms:{...original.terms,previous:original.id,signed:'',agreement:'',registration:'',depositPaid:0,events:[]}}
  })
  const [step,go]=useState(l.status==='Draft'?0:3)
  const [dirty,mark]=useState(false)
  const [message,warn]=useState('')
  const [reference,sign]=useState('')
  const [signedDate,date]=useState(today())
  const [billed,bills]=useState<string[]>([])
  const [busy,lock]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const t=l.terms
  const editable=l.status==='Draft'&&account.canEdit
  const currency=markets[t.market].currency
  const periods=schedule(l)
  const total=periods.reduce((s,p)=>s+p.rent+p.fees,0)
  const money=(n:number)=>leaseMoney(l,n)
  const clash=conflict(l,ds.leases)
  const canBill=allows(account,'workspace','invoices','finance')&&account.canEdit&&l.status==='Active'&&!!source?.terms
  useEffect(()=>{root.current?.closest('.ds-modal-body')?.scrollTo(0,0)},[step])
  useEffect(()=>{
    if(canBill)readBills(account.workspace?.id).then(rows=>bills(rows.map(b=>b.number))).catch(()=>warn('Cannot read the invoice register.'))
  },[canBill])
  function change(p:Partial<Agreement>){set({...l,...p});mark(true);warn('')}
  function terms(p:Partial<Terms>){change({terms:{...t,...p}})}
  function leave(){if(!dirty||confirm('Discard unsaved lease changes?'))close()}
  function text(name:keyof Terms,label:string,type='text'){
    return <label>{label}<input name={name} type={type} maxLength={180} value={String(t[name])} onChange={e=>terms({[name]:e.target.value})}/></label>
  }
  function pick(name:keyof Terms,label:string,options:string[]){
    return <label>{label}<select name={name} value={String(t[name])} onChange={e=>terms({[name]:e.target.value})}>{options.map(v=><option key={v}>{v}</option>)}</select></label>
  }
  function amount(name:'rent'|'deposit'|'notice'|'service'|'depositPaid'|'escalation'|'dueDays',label:string){
    const value=name==='rent'||name==='deposit'?l[name]:t[name]
    return <label>{label}<input type="number" name={name} min="0" step="any" value={value||''} placeholder="0" onChange={e=>{
      const n=Number(e.target.value)
      if(name==='rent'||name==='deposit')change({[name]:n})
      else terms({[name]:n})
    }}/></label>
  }
  const problems=[
    !l.tenant.trim()?'Enter a tenant name.':t.email&&!/^\S+@\S+\.\S+$/.test(t.email)?'Check the tenant email.':'',
    !l.unit.trim()?'Enter a unit.':!periods.length?'Choose valid dates for a term of up to 30 years.':clash?'Unit already reserved by '+clash.id+' during this term.':'',
    ![l.rent,l.deposit,t.service,t.depositPaid,t.escalation].every(numeric)||!Number.isSafeInteger(total)?'Enter valid amounts with up to two decimals.':
      t.depositPaid>l.deposit?'Deposit received exceeds the agreed deposit.':t.escalation>100?'Use a yearly increase between 0 and 100%.':
      ![t.notice,t.dueDays].every(n=>Number.isInteger(n)&&n>=0&&n<=365)?'Enter whole days from 0 to 365.':''
  ]
  const ready=[t.landlord,t.landlordAddress,t.addressTenant,t.property,t.address,t.proof].every(s=>s.trim())&&!!(t.phone.trim()||t.email.trim())&&(t.party==='Individual'||!!t.representative.trim())
  function save(status:string){
    const invalid=l.status!=='Draft'&&status==='Draft'?-1:problems.findIndex(Boolean)
    if(invalid!==-1){
      go(invalid);warn(problems[invalid]!);return
    }
    if(status!=='Draft'&&!l.rent){go(2);warn('Enter a positive monthly rent before review.');return}
    if(status!=='Draft'&&!ready){warn('Complete the starred party and property fields and provide a tenant phone or email before review.');return}
    if(status==='Active'&&(!reference.trim()||!signedDate||signedDate>today())){warn('Record the signed document reference and signing date.');return}
    const event=new Date().toLocaleString()+' · '+account.name+' · '+status
    const next={...l,tenant:l.tenant.trim(),unit:l.unit.trim(),status,terms:{...t,events:[event,...t.events]}}
    if(status==='Active'){next.terms.agreement=reference.trim();next.terms.signed=signedDate}
    update(d=>{
      if(id&&!renew)d.approvals=d.approvals.filter(a=>!a.title.includes(l.id))
      const index=d.leases.findIndex(x=>x.id===l.id)
      if(index<0)d.leases.unshift(next)
      else d.leases[index]=next
    })
    ui.toast(l.id+' · '+status)
    close()
  }
  async function bill(i:number){
    const row=periods[i]!
    const number=l.id+'-'+String(i+1).padStart(3,'0')
    lock(true)
    try{
      const b=blank(t.market)
      Object.assign(b,{number,seller:t.landlord,sellerAddress:t.landlordAddress,client:l.tenant,email:t.email,phone:t.phone,clientAddress:t.addressTenant,
        property:t.property+' · '+l.unit,contract:l.id,issue:row.start,supply:row.start,due:row.due,terms:t.method,events:['Created from '+l.id]})
      b.lines=[{...blankLine(),description:'Rent · '+row.start+' to '+row.end,price:row.rent/100}]
      if(row.fees)b.lines.push({...blankLine(),description:'Service charges',price:row.fees/100})
      await persist(b,false,account.workspace?.id)
      bills(old=>[...old,number])
      ui.toast(number+' saved in invoice register')
    }catch(e){warn(String(e))}finally{lock(false)}
  }
  return <Modal wide title={renew?'Renew lease':id?l.id:'New lease'} icon={<FileText size={22}/>} onClose={leave}
    footer={<>
      {message&&<small role="alert">{message}</small>}
      <button className="ds-btn" onClick={()=>{if(step){go(step-1);warn('')}else leave()}}>{step?'Back':'Close'}</button>
      {editable&&<button className="ds-btn" onClick={()=>save('Draft')}>Save draft</button>}
      {step<3?<button className="ds-btn dark" onClick={()=>{if(editable&&problems[step])warn(problems[step]!);else{warn('');go(step+1)}}}>Next</button>:
        editable?<button className="ds-btn dark" onClick={()=>save('Pending approval')}>Submit for review</button>:
        account.canEdit&&l.status==='Pending approval'?<button className="ds-btn dark" onClick={()=>save('Awaiting signature')}>Approve</button>:
        account.canEdit&&l.status==='Awaiting signature'?<button className="ds-btn dark" onClick={()=>save('Active')}>Record signing</button>:null}
    </>}>
    <div className="lease-flow" ref={root}>
      <nav aria-label="Lease steps">{steps.map((s,i)=><button key={s} aria-current={step===i?'step':undefined} onClick={()=>{go(i);warn('')}}>{s}</button>)}</nav>
      <small>{l.status} · {l.id} {t.previous&&' · Renewal of '+t.previous} · Demo only. Use sample references, never private IDs.</small>
      <fieldset disabled={!editable}>
        {step===0&&<>
          <h3>Tenant</h3>
          <label>Existing tenant<select defaultValue="" onChange={e=>{
            const a=ds.tenants.find(x=>x.id===e.target.value)
            if(a)change({tenant:a.name,unit:a.unit,terms:{...t,email:a.email,phone:a.phone}})
          }}><option value="">Choose or enter below</option>{ds.tenants.map(a=><option key={a.id} value={a.id}>{a.name} · {a.unit}</option>)}</select></label>
          {pick('party','Tenant type',['Individual','Company'])}
          <label>Legal name *<input name="tenant" value={l.tenant} maxLength={120} onChange={e=>change({tenant:e.target.value})}/></label>
          {text('addressTenant','Billing address *')}
          {text('phone','Phone','tel')}{text('email','Email','email')}
          {text('proof','Identity / trade licence reference *')}
          {text('representative',t.party==='Company'?'Authorised signatory *':'Co-tenant / guarantor')}
          <h3>Landlord</h3>
          {text('landlord','Legal name *')}{text('landlordAddress','Address *')}{text('contact','Contact / agent')}
          <small>Save a draft with a tenant, unit and dates. Complete starred fields and one tenant contact for review.</small>
        </>}
        {step===1&&<>
          <h3>Premises</h3>
          <label>Market<select value={t.market} onChange={e=>{
            if(!l.rent||confirm('Change currency without converting amounts?'))terms({market:e.target.value as Market})
          }}>{Object.entries(markets).map(([k,m])=><option key={k} value={k}>{m.name} · {m.currency}</option>)}</select></label>
          {pick('kind','Lease type',['Residential','Office','Retail','Warehouse','Industrial','Land','Mixed use'])}
          {text('property','Building / project *')}
          <label>Unit / plot *<input name="unit" value={l.unit} maxLength={120} onChange={e=>change({unit:e.target.value})}/></label>
          {text('address','Site address *')}{text('area','Area with unit')}{text('use','Permitted use')}{text('registration','Registration reference')}
          <h3>Term & renewal</h3>
          <label>Start *<input type="date" name="start" max="9969-12-31" value={l.start} onChange={e=>change({start:e.target.value})}/></label>
          <label>End inclusive *<input type="date" name="end" min={l.start} value={l.end} onChange={e=>change({end:e.target.value})}/></label>
          {editable&&<div className="lease-actions">{[6,12,24,36].map(n=><button className="ds-btn sm" disabled={!l.start} key={n} onClick={()=>change({end:shiftDays(shiftMonths(l.start,n),-1)})}>{n} months</button>)}</div>}
          {pick('renewal','Renewal terms',['By agreement','Automatic renewal','Fixed end'])}{amount('notice','Notice period · days')}
          {clash&&!message&&<small role="alert">{problems[1]}</small>}
        </>}
        {step===2&&<>
          <h3>Rent & charges · {currency}</h3>
          {amount('rent','Monthly rent *')}{amount('service','Monthly service charge')}
          <label>Billing cycle<select value={t.cycle} onChange={e=>terms({cycle:Number(e.target.value)})}>{[1,3,6,12].map((v,i)=><option key={v} value={v}>{cycles[i]}</option>)}</select></label>
          {amount('dueDays','Due days after cycle starts')}{amount('escalation','Annual rent increase %')}{pick('method','Payment method',['Bank transfer','Cash','Mobile wallet','Cheque','Post-dated cheques','Card'])}
          <h3>Security deposit · {currency}</h3>
          {amount('deposit','Deposit agreed')}{amount('depositPaid','Deposit received')}
          {editable&&<div className="lease-actions">{[1,2,3].map(n=><button className="ds-btn sm" key={n} onClick={()=>change({deposit:Math.round(l.rent*n*100)/100})}>{n}× rent</button>)}</div>}
          {text('utilities','Utilities responsibility')}{text('maintenance','Maintenance responsibility')}
          <label className="lease-full">Additional clauses<textarea rows={3} maxLength={1500} value={t.clauses} onChange={e=>terms({clauses:e.target.value})}/></label>
        </>}
      </fieldset>
      {step===3&&<>
        <h3>{l.tenant||'Tenant pending'} · {l.unit||'Unit pending'}</h3>
        <p>{t.landlord} · {t.property} · {t.kind}</p>
        <p>{l.start} – {l.end} · {t.renewal} {l.end&&t.notice>=0&&t.notice<=365&&' · Notice date '+shiftDays(l.end,-t.notice)}</p>
        <div className="lease-summary">
          <div>Scheduled charges<b>{money(total/100)}</b></div>
          <div>Deposit balance<b>{money(l.deposit-t.depositPaid)}</b></div>
          <div>First payment + balance<b>{money(((periods[0]?.rent||0)+(periods[0]?.fees||0))/100+l.deposit-t.depositPaid)}</b></div>
        </div>
        <small>Before tax. Monthly periods follow the start date. The last partial month is prorated by days. Annual increases apply to rent only. Deposits are separate.</small>
        {problems.filter(Boolean).map(v=><small role="alert" key={v}>{v}</small>)}
        {editable&&!ready&&<small>Complete the starred fields and one tenant contact for review, or save a draft.</small>}
        {l.status==='Awaiting signature'&&<div className="lease-sign">
          <label>Signed agreement reference<input value={reference} maxLength={120} onChange={e=>sign(e.target.value)}/></label>
          <label>Signed on<input type="date" max={today()} value={signedDate} onChange={e=>date(e.target.value)}/></label>
          <small>Record an agreement signed outside the app. This does not send or sign a document.</small>
        </div>}
        {t.signed&&<p>Signed {t.signed} · {t.agreement}</p>}
        <div className="lease-actions">
          <button className="ds-btn sm" onClick={()=>downloadCsv(l.id+'-schedule',[['Start','End','Due','Rent','Fees','Currency'],...periods.map(p=>[p.start,p.end,p.due,String(p.rent/100),String(p.fees/100),currency])])}>Export schedule</button>
          {account.canEdit&&['Pending approval','Awaiting signature','Sent to sign'].includes(l.status)&&<button className="ds-btn sm" onClick={()=>save('Draft')}>Return to draft</button>}
        </div>
        <details open><summary>{periods.length} installments</summary>
          {periods.map((p,i)=><div className="lease-period" key={p.start}>
            <div><b>Due {p.due}</b><small>{p.start} – {p.end}</small></div><b>{money((p.rent+p.fees)/100)}</b>
            {canBill&&<button className="ds-btn sm" disabled={busy||billed.includes(l.id+'-'+String(i+1).padStart(3,'0'))} onClick={()=>bill(i)}>{billed.includes(l.id+'-'+String(i+1).padStart(3,'0'))?'Draft created':'Create invoice draft'}</button>}
          </div>)}
        </details>
        {!source?.terms&&source&&!renew&&<small>Legacy record · schedule estimated from saved rent and dates. Missing terms use defaults.</small>}
        {t.events.length>0&&<details><summary>Activity history</summary>{t.events.map((v,i)=><p key={i}>{v}</p>)}</details>}
      </>}
    </div>
  </Modal>
}

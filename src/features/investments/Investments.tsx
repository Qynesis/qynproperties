import { portalRequest as send, sessionKey } from '../../shared/lib/portalApi'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, ArrowLeft, ShieldCheck, RefreshCw, FileDown } from 'lucide-react'
import './investments.css'

type Project={id:string;name:string;city:string;recipient:string;photo:string;currency:string;price:number;area:number;remaining:number;open:boolean}
type Profile={role:'owner'|'investor'|'recipient';email:string;name:string;city?:string;project?:string}
type Case={id:string;project:string;area:number;total:number;status:string;plan:string;progress:number;contact?:Profile;flags:string[];held:boolean;history:{at:number;text:string}[];docs:{id:string;kind:string}[]}
type Data={projects:Project[];profile?:Profile;stages:string[];plans:Record<string,number[]>;requests:Case[];token?:string}
type Payload=Record<string,unknown>
const money=(p:Project,n:number)=>p.currency+' '+n.toLocaleString('en-US')
function fields(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget))
}
function readPdf(file:FormDataEntryValue|undefined){
  return new Promise<string>((resolve,reject)=>{
    if(!(file instanceof File)||file.size>1048576)return reject(new Error('Use sample PDFs up to 1 MB.'))
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result).split(',')[1]!)
    reader.onerror=()=>reject(new Error('Could not read file.'))
    reader.readAsDataURL(file)
  })
}
function Schedule({data,project,total,plan,progress=0}:{data:Data;project:Project;total:number;plan:string;progress?:number}){
  let balance=total
  return <ol className="iv-schedule">{data.plans[plan]?.map((percent,i)=>{
    const amount=i===data.stages.length-1?balance:Math.round(total*percent/100)
    balance-=amount
    return <li key={i} className={progress>i?'done':''}><span>{progress>i?'✓ ':''}{data.stages[i]} · {percent}%</span><b>{money(project,amount)}</b></li>
  })}</ol>
}

export default function Investments(){
  const [params,setParams]=useSearchParams()
  const [data,setData]=useState<Data>()
  const [signup,setSignup]=useState(false)
  const [area,setArea]=useState(100)
  const [plan,setPlan]=useState('standard')
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [heldOnly,setHeldOnly]=useState(false)
  async function act(input:Payload,message=''){
    setBusy(true)
    setNotice('')
    try{
      const response=await send(input)
      if(input.action==='download'){
        const a=document.createElement('a')
        a.href=URL.createObjectURL(await response.blob())
        a.download=String(input.kind)+'.pdf'
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),30000)
        return
      }
      const next:Data=await response.json()
      if(next.token)sessionStorage.setItem(sessionKey,next.token)
      if(!next.profile)sessionStorage.removeItem(sessionKey)
      setData(next)
      setNotice(message)
      if(input.action==='apply')setParams({})
      if(input.action==='logout')setHeldOnly(false)
    }catch(e){setNotice(e instanceof Error?e.message:'Unable to save changes.')}
    finally{setBusy(false)}
  }
  useEffect(()=>{void act({action:'view'})},[])
  const user=data?.profile
  const investor=user?.role==='investor'
  const owner=user?.role==='owner'
  const selected=data?.projects.find(p=>p.id===(user&&!investor?user.project:params.get('project')))
  const total=selected?Math.round(area*selected.price/selected.area):0
  async function apply(e:FormEvent<HTMLFormElement>,request?:Case){
    const f=fields(e)
    try{
      const [Identity,Funding]=await Promise.all([readPdf(f.Identity),readPdf(f.Funding)])
      if(request)await act({action:'correct',id:request.id,version:request.history.length,Identity,Funding},'Replacement documents sent.')
      else await act({action:'apply',project:selected?.id,area,plan,Identity,Funding},'Sent to '+selected?.recipient+'. Track the request below.')
    }catch(e){setNotice(String(e))}
  }
  return <main className="iv">
    <nav><Link to="/marketplace"><ArrowLeft size={16}/> Marketplace</Link>
      <button aria-label="Refresh" onClick={()=>act({action:'view'})}><RefreshCw size={16}/></button>
      {user && <button onClick={()=>act({action:'logout'})}>Sign out</button>}</nav>
    <div className="iv-hero">
      <span><ShieldCheck size={18}/> QYNESIS · INVESTMENTS</span>
      <h1>{owner?'Investment oversight':user&&!investor?user.name:'Invest by area'}</h1>
      <p>{owner?'Track allocations, check alerts and resolve holds.':user&&!investor?'Review applications and confirm project milestones.':'Choose a flat, compare schedules and send a request directly to the project team.'}</p>
    </div>
    <p className="iv-note">Demo only · Use fictional details and sample PDFs. No payments, legal ownership or identity verification.</p>
    {notice && <div className="iv-notice" role="status">{notice}<button onClick={()=>setNotice('')}>Dismiss</button></div>}
    {!data && <p>{busy?'Loading opportunities…':'Start the local portal server and refresh.'}</p>}
    {data && <fieldset disabled={busy}>
      {!user && <section className="iv-box">
        <h2>{signup?'Create investor profile':'Investor & reviewer sign-in'}</h2>
        <form className="iv-row" onSubmit={e=>act({...fields(e),action:signup?'signup':'login'})}>
          {signup && <><label>Name<input name="name" required maxLength={100}/></label><label>City<input name="city" required maxLength={100}/></label></>}
          <label>Email<input name="email" type="email" required/></label>
          <label>Password<input name="password" type="password" placeholder="10+ characters" minLength={10} maxLength={128} required/></label>
          <button className="primary">{signup?'Create profile':'Sign in'}</button>
        </form>
        <button onClick={()=>setSignup(!signup)}>{signup?'Already registered? Sign in':'New investor? Create a profile'}</button>
      </section>}
      {investor && <details className="iv-box"><summary>{user.name} · Investor profile</summary>
        <p>{user.email} · Changes apply to future requests.</p>
        <form className="iv-row" onSubmit={e=>act({...fields(e),action:'profile'},'Profile updated.')}>
          <label>Name<input name="name" defaultValue={user.name} required/></label>
          <label>City<input name="city" defaultValue={user.city} required/></label><button>Save profile</button>
        </form>
      </details>}
      {(!user||investor) && <>
        <h2>Flat opportunities</h2>
        <div className="iv-grid">{data.projects.map(p=><article className="iv-box" key={p.id}>
          <img src={p.photo} alt={p.name}/><small>{p.city} · {p.recipient}</small><h3>{p.name}</h3>
          <p>{money(p,p.price)} · {p.area} sq ft</p>
          <progress max={p.area} value={p.area-p.remaining}/><p>{p.remaining} sq ft available</p>
          <button className={selected===p?'primary':''} disabled={!p.open||!p.remaining} onClick={()=>{setParams({project:p.id});setArea(Math.min(100,p.remaining))}}>
            {!p.open?'Intake paused':!p.remaining?'Fully allocated':selected===p?'Selected':'Compare plans'} <ArrowUpRight size={15}/></button>
        </article>)}</div>
        {selected && selected.open && selected.remaining>0 && <section className="iv-box">
          <h2>{selected.name} · {money(selected,total)}</h2>
          <p>Proportional estimate based on the full listing price, rounded to the nearest currency unit.</p>
          <div className="iv-row">
            <label>Area in sq ft<input type="number" min={1} max={selected.remaining} value={area||''} onChange={e=>setArea(Math.min(selected.remaining,Math.max(0,Math.floor(Number(e.target.value)))))}/></label>
            <button onClick={()=>setArea(selected.remaining)}>All available area</button>
            <label>Schedule<select value={plan} onChange={e=>setPlan(e.target.value)}><option value="standard">Standard · 30% at handover</option><option value="deferred">Deferred · 50% at handover</option></select></label>
          </div>
          <Schedule data={data} project={selected} total={total} plan={plan}/>
          {investor?<form key={selected.id} onSubmit={e=>apply(e)}>
            <p>Only {selected.recipient} and you can access these files. The app owner tracks status and alerts. Sample PDFs only, up to 1 MB each.</p>
            <div className="iv-row">{['Identity','Funding'].map(kind=><label key={kind}>{kind} evidence<input type="file" name={kind} accept=".pdf" required/></label>)}
            <button disabled={!area} className="primary">Send to {selected.recipient}</button></div>
          </form>:<p>Sign in above to submit your request.</p>}
        </section>}
      </>}
      {user && !investor && <div className="iv-grid">{data.projects.filter(p=>owner||p===selected).map(p=><section className="iv-box" key={p.id}>
        <h3>{p.name}</h3><p>{p.recipient} · {p.open?'Open':'Paused'}</p>
        <progress max={p.area} value={p.area-p.remaining}/><p>{p.area-p.remaining} of {p.area} sq ft allocated</p>
        {!owner && <button onClick={()=>act({action:'intake',open:!p.open})}>{p.open?'Pause intake':'Resume intake'}</button>}
      </section>)}</div>}
      {user && <><div className="iv-row"><h2>{investor?'My requests':'Request register'} · {data.requests.length}</h2>
        <button onClick={()=>setHeldOnly(!heldOnly)}>{heldOnly?'Show all':'On hold · '+data.requests.filter(r=>r.held).length}</button></div>
        {!data.requests.length && <p>No requests yet.</p>}
        {data.requests.filter(r=>!heldOnly||r.held).map(r=>{
          const project=data.projects.find(p=>p.id===r.project)!
          const returned=r.status==='Corrections requested'
          const active=['Submitted','Approved'].includes(r.status)||returned
          const pending=r.status==='Submitted'
          const action=(name:string,extra:Payload={})=>act({...extra,id:r.id,action:name,version:r.history.length},'Request updated.')
          return <section className="iv-box" key={r.id}>
            <small>#{r.id.slice(0,8)} · {project.recipient} · {r.status} {r.held?'· On hold':''}</small>
            <h3>{project.name} · {r.area} sq ft · {money(project,r.total)}</h3>
            {r.contact && <p>{r.contact.name} · {r.contact.city} · {r.contact.email}</p>}
            {!!r.flags.length && <p className="iv-alert">Review signals · {r.flags.join(' · ')}</p>}
            <div className="iv-row">{r.docs.map(d=>owner?<span key={d.id}>{d.kind} submitted</span>:<button key={d.id} onClick={()=>action('download',{document:d.id,kind:d.kind})}><FileDown size={16}/>{d.kind} PDF</button>)}</div>
            <Schedule data={data} project={project} total={r.total} plan={r.plan} progress={r.progress}/>
            <details><summary>Activity · {r.history.length}</summary>{r.history.map(h=><p key={h.at}>{new Date(h.at).toLocaleString()} · {h.text}</p>)}</details>
            {investor && returned && !r.held && <form className="iv-row" onSubmit={e=>apply(e,r)}>
              {['Identity','Funding'].map(kind=><label key={kind}>{kind} replacement PDF<input name={kind} type="file" accept=".pdf" required/></label>)}
              <button className="primary">Resubmit paperwork</button>
            </form>}
            {investor && (pending||returned) && <button onClick={()=>action('withdraw')}>Withdraw request</button>}
            {!investor && active && (owner||!returned) && <form className="iv-row" key={r.history.length} onSubmit={e=>{
              const form=fields(e)
              const button=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
              if(button)action(button.value,{note:form.note,reviewed:form.reviewed==='on'})
            }}>
              <label>Decision note visible to all parties<input name="note" required maxLength={350} placeholder="Reason or evidence reference"/></label>
              {owner?<button value={r.held?'release':'hold'}>{r.held?'Clear hold':'Place on hold'}</button>:<>
                {pending && !r.held && <label><input name="reviewed" type="checkbox"/> Both documents reviewed</label>}
                {!r.held && <><button className="primary" value={pending?'approve':'advance'}>{pending?'Approve area':'Confirm '+data.stages[r.progress]}</button><button value="flag">Flag for review</button></>}
                {pending && !r.held && <button value="return">Request corrections</button>}
                {pending && <button value="decline">Decline</button>}
              </>}
            </form>}
          </section>
        })}
      </>}
    </fieldset>}
  </main>
}

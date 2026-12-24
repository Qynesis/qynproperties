import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { money, providers, type Listing } from '../catalog'
import { dateAfter, localToday } from '../availability'
import { useBoard } from './useBoard'
import { Access } from './Access'
import { Helper } from './Helper'
import './requests.css'

export function RequestCard({item}:{item:Listing}){
  const control=useBoard()
  const {board,run,error,busy}=control
  const [params]=useSearchParams()
  const navigate=useNavigate()
  const today=localToday(item.country)
  const arrival=params.get('in')||''
  const initial=arrival>=today&&Number.isFinite(Date.parse(arrival))?arrival:today
  const [start,setStart]=useState(initial)
  const [end,setEnd]=useState(params.get('out')||dateAfter(initial))
  const [term,setTerm]=useState(1)
  const [guests,setGuests]=useState(1)
  const [access,setAccess]=useState(false)
  const [viewing,setViewing]=useState(false)
  const hotel=item.intent==='Stay'
  const sale=item.intent==='Sale'
  const lease=item.intent==='Lease'
  const count=hotel?(Date.parse(end)-Date.parse(start))/86400000:sale?1:term
  const paused=board?.paused.includes(item.id)
  const caption=viewing?'Request viewing':hotel?'Reserve':sale?'Start purchase':lease?'Request lease':'Apply to rent'
  return <div className="rq-card">
    {!hotel&&<div className="rq-line"><button aria-pressed={!viewing} onClick={()=>setViewing(false)}>{sale?'Buy':item.intent}</button><button aria-pressed={viewing} onClick={()=>setViewing(true)}>Book viewing</button></div>}
    <div className="rq-price"><strong>{viewing?item.price:money(item.country,item.amount*(count>0?count:1))}</strong> {!viewing&&count>0&&!sale&&' for '+count+' '+(hotel?'night':lease?'year':'month')+(count===1?'':'s')}</div>
    <div className="rq-dates">
      <label>{viewing?'Viewing date':hotel?'Check-in':sale?'Target purchase':'Start date'}<input type="date" min={today} value={start} onChange={e=>{setStart(e.target.value);if(e.target.value&&end<=e.target.value)setEnd(dateAfter(e.target.value))}}/></label>
      {hotel&&<><label>Check-out<input type="date" min={start?dateAfter(start):today} value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <label>Guests<select value={guests} onChange={e=>setGuests(Number(e.target.value))}><option value="1">1 guest</option><option value="2">2 guests</option></select></label></>}
      {!hotel&&!sale&&!viewing&&<label>{lease?'Years':'Months'}<select value={term} onChange={e=>setTerm(Number(e.target.value))}>{Array.from({length:lease?10:36},(_,i)=><option key={i}>{i+1}</option>)}</select></label>}
    </div>
    <small>Provider · {providers[item.provider]}{!sale && !viewing && ' · '+item.price}</small>
    {board&&!hotel&&!viewing&&<small>Next step after submitting · {board.requirements[item.intent]?.join(' and ')} PDFs</small>}
    {paused?<b>Provider paused new requests</b>:board&&!board.role?<>{access?<Access control={control}/>:<><button className="rq-main" onClick={()=>setAccess(true)}>{caption}</button><small>Sign in to continue. You won’t be charged.</small></>}</>:board?.role==='investor'?<>
      <button className="rq-main" disabled={busy||!start||(!viewing&&!(count>0))} onClick={async()=>{
        const next=await run({action:'submit',listing:item.id,start,end,term,guests,viewing})
        if(next)navigate('/requests?case='+next.requests[0]?.id)
      }}>{caption}</button>
      <small>Provider confirmation required. You won’t be charged.</small>
    </>:board&&<small>Sign in with an applicant profile to submit a request.</small>}
    {error&&<p role="alert">{error}</p>}
    <Helper item={item} signed={!!board?.role}/>
    <Link to="/requests">Requests & provider inbox →</Link>
  </div>
}

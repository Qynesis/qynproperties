import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, UsersRound } from 'lucide-react'
import { AccessPanel } from './AccessPanel'
import { readFeatures } from './access'
import { readStaff } from './staffAccounts'
import { useSession } from '../session/session'
import { countries, hotelAdmin, hotelPortfolio } from '../session/workspaces'
import { readDesk, outlook } from './overview'
import { performanceFor } from './shift'
import { localDate } from './stays'

export default function Portfolio(){
  const {switchAccount}=useSession()
  const navigate=useNavigate()
  const [access,setAccess]=useState<{id:string;name:string}|null>(null)
  return <div className="ds-page">
    <div className="hs-head"><div><small>Hotel superadmin</small><h1>All hotels</h1></div>
      <button className="ds-btn dark" onClick={()=>navigate('/signup')}>Create workspace</button>
    </div>
    <div className="hs-portfolio">{hotelPortfolio().map(h=>{
      const desk=readDesk(h.id)
      const date=localDate(h.zone)
      const forecast=outlook(desk,date)[0]!
      return <section key={h.id} className="hs-box">
        <h2>{h.organization}</h2><small>{h.name} · {countries[h.country].name}</small>
        <div className="hs-line"><b>{desk.rooms.length} rooms</b>{performanceFor(desk).occupancy}% occupied</div>
        <div className="hs-line"><b>Tonight · {forecast.count} booked</b>{countries[h.country].currency} {forecast.revenue.toLocaleString()}</div>
        <div className="hs-line"><b>Cleaning</b>{desk.rooms.filter(r=>r.state==='Cleaning').length}</div>
        <div className="hs-line"><b>Features on</b>{Object.values(readFeatures(h.id)).filter(Boolean).length} / {Object.keys(readFeatures(h.id)).length}</div>
        <div className="hs-line"><b>Staff accounts</b>{readStaff(h.id).length} · {readStaff(h.id).filter(a=>!a.password).length} without password</div>
        <div className="hp-portfolio-actions">
          <button className="ds-btn" onClick={()=>setAccess({id:h.id,name:h.organization})}><ShieldCheck size={15}/>Feature access</button>
          <button className="ds-btn" onClick={()=>{if(switchAccount(hotelAdmin(h).id))navigate('/hotel/staff')}}><UsersRound size={15}/>Team & access</button>
          <button className="ds-btn dark" onClick={()=>{if(switchAccount(hotelAdmin(h).id))navigate('/hotel')}}>Manage hotel →</button>
        </div>
      </section>
    })}</div>
    {access && <AccessPanel hotelId={access.id} hotelName={access.name} close={()=>setAccess(null)}/>}
  </div>
}

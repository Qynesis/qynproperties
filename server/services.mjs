import { randomUUID } from 'node:crypto'
import { connectedModel, askConnectedModel } from './contextAi.mjs'

const closed=['Declined','Cancelled','Completed']
const active=r=>!closed.includes(r.status)
const canRead=(u,r)=>u && (u.id===r.applicant || (u.role==='recipient'&&u.project===r.provider))
const requirements={Stay:[],Rent:['Identity','Income'],Sale:['Identity','Funding'],Lease:['Identity','Lease proposal']}
function check(value,message='Request unavailable.'){
  if(!value)throw Object.assign(new Error(message),{status:400})
}
function day(s){
  return typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
}
function pdf(kind,data){
  check(typeof data==='string'&&data.length<1400000,'Attach a sample PDF for '+kind+'.')
  const bytes=Buffer.from(data,'base64')
  check(bytes.length<=1048576&&bytes.subarray(0,5).toString()==='%PDF-'&&bytes.includes('%%EOF'),'Use sample PDFs up to 1 MB each.')
  return {id:randomUUID(),kind,data}
}
function busy(db,item,start,end,id){
  return db.services.some(r=>!r.viewing&&r.id!==id&&r.listing===item.id&&['Confirmed','Agreement ready','Accepted','Completed'].includes(r.status)&&
    (item.intent==='Sale'||(r.start<end&&start<r.end)))
}
function log(r,status,role,note=''){
  r.status=status
  r.history.push({status,role,note,at:Date.now()})
}
function dates(item,b){
  const zone=item.country==='UAE'?'Asia/Dubai':item.country==='Bangladesh'?'Asia/Dhaka':'Asia/Riyadh'
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:zone})
  check(day(b.start)&&b.start>=today,'Choose a current or future date.')
  if(b.viewing===true&&item.intent!=='Stay')return {start:b.start,total:0,viewing:true}
  if(item.intent==='Sale')return {start:b.start,total:item.amount}
  if(item.intent==='Stay'){
    check([1,2].includes(b.guests)&&day(b.end)&&b.end>b.start,'Check your dates and guest count.')
    return {start:b.start,end:b.end,guests:b.guests,total:item.amount*((Date.parse(b.end)-Date.parse(b.start))/86400000)}
  }
  const years=item.intent==='Lease'
  check(Number.isInteger(b.term)&&b.term>=1&&b.term<=(years?10:36),'Choose a valid term.')
  const end=new Date(b.start)
  const date=end.getUTCDate()
  end.setUTCDate(1)
  end.setUTCMonth(end.getUTCMonth()+b.term*(years?12:1))
  end.setUTCDate(Math.min(date,new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate()))
  return {start:b.start,end:end.toISOString().slice(0,10),term:b.term,total:item.amount*b.term}
}

export function serviceView(db,u,items){
  return {
    role:u?.role,name:u?.name,requirements,
    managed:items.filter(i=>u?.role==='recipient'&&u.project===i.provider).map(i=>i.id),
    paused:db.servicePaused||[],
    requests:(db.services||[]).filter(r=>canRead(u,r)).map(({docs,...r})=>({...r,docs:docs.map(({id,kind})=>({id,kind}))}))
  }
}
export function serviceAction(db,u,b,items){
  db.services??=[]
  db.servicePaused??=[]
  if(b.action==='availability'){
    check(day(b.start)&&day(b.end)&&b.end>b.start)
    return {blocked:items.filter(i=>i.intent==='Stay'&&(db.servicePaused.includes(i.id)||busy(db,i,b.start,b.end))).map(i=>i.id)}
  }
  check(u,'Please sign in first.')
  if(b.action==='submit'||b.action==='toggle'){
    const item=items.find(i=>i.id===b.listing)
    check(item)
    if(b.action==='toggle'){
      check(u.role==='recipient'&&item.provider===u.project)
      db.servicePaused=db.servicePaused.filter(id=>id!==item.id)
      if(b.pause)db.servicePaused.push(item.id)
      return
    }
    check(u.role==='investor'&&!db.servicePaused.includes(item.id),'This listing is not accepting requests.')
    const details=dates(item,b)
    check(details.viewing||!busy(db,item,details.start,details.end),'Already reserved. Choose another period or listing.')
    check(!db.services.some(r=>r.applicant===u.id&&r.listing===item.id&&active(r)&&!!details.viewing===!!r.viewing&&(details.viewing||item.intent==='Sale'||(details.start<r.end&&r.start<details.end))),'You already have an open request for this period.')
    const r={id:randomUUID(),applicant:u.id,contact:u.name+' · '+u.email,listing:item.id,provider:item.provider,...details,history:[],docs:[]}
    log(r,'Submitted','Applicant')
    db.services.unshift(r)
    return
  }
  const r=db.services.find(r=>r.id===b.id)
  check(r&&canRead(u,r))
  if(b.action==='file'){
    const doc=r.docs.find(d=>d.id===b.document)
    check(doc)
    return Buffer.from(doc.data,'base64')
  }
  const item=items.find(i=>i.id===r.listing)
  check(item&&active(r)&&r.history.length===b.version,'Refresh to get the latest status.')
  const applicant=r.applicant===u.id
  const review=['Submitted','Documents ready'].includes(r.status)
  const stay=item.intent==='Stay'||r.viewing
  const note=typeof b.note==='string'?b.note.trim().slice(0,400):''
  if(applicant){
    if(b.action==='cancel'&&r.status!=='Accepted')log(r,'Cancelled','Applicant')
    else if(b.action==='upload'&&!stay&&['Submitted','Corrections requested'].includes(r.status)){
      r.docs=requirements[item.intent].map(k=>pdf(k,b.files?.[k]))
      log(r,'Documents ready','Applicant')
    }else if(b.action==='accept'&&r.status==='Agreement ready')log(r,'Accepted','Applicant')
    else check(false)
  }else{
    if(b.action==='decline'&&review&&note)log(r,'Declined','Provider',note)
    else if(b.action==='return'&&r.status==='Documents ready'&&note)log(r,'Corrections requested','Provider',note)
    else if(b.action==='approve'&&(stay?r.status==='Submitted':r.status==='Documents ready')){
      check(r.viewing||!busy(db,item,r.start,r.end,r.id),'This period or sale is already allocated.')
      if(!stay)r.docs.push(pdf('Agreement',b.agreement))
      log(r,stay?'Confirmed':'Agreement ready','Provider',note)
    }else if(b.action==='complete'&&['Accepted','Confirmed'].includes(r.status))log(r,'Completed','Provider',note)
    else check(false,'Add a reason for corrections or rejection, or refresh the request.')
  }
}
export async function assist(db,u,b,items){
  const item=items.find(i=>i.id===b.listing)
  const r=db.services?.find(r=>r.id===b.id&&canRead(u,r)&&r.listing===b.listing)
  check(item&&typeof b.question==='string'&&b.question.trim()&&b.question.length<=500)
  const docs=r?.viewing?[]:requirements[item.intent]
  const procedure=r?.viewing?'Your viewing date goes to the provider for confirmation.':docs.length?'Submit the request, then attach '+docs.join(' and ')+' as separate sample PDFs (1 MB each). The provider checks them and sends a draft agreement. Review it before accepting. The provider then records completion.':'Select dates and one or two guests. Reserve sends a request to the hotel. Check Requests for confirmation.'
  const context={listing:item.unit,price:item.price,amenities:item.amenities,procedure,status:r?.status,total:r?.total,role:u?.role,limits:'Demo only. No payment or legal signature. No legal advice. Only the applicant and the assigned provider can access the case. Use Requests to track or cancel.'}
  if(connectedModel()&&u&&b.useAI===true){
    try{return {answer:await askConnectedModel({model:connectedModel(),context,question:b.question,history:[]}),mode:'AI'}}catch{/* Use the local checklist when offline. */}
  }
  const q=b.question.toLowerCase()
  const answer=/price|cost|fee|total|payment/.test(q)?item.price+'. '+(r?'Request total in listing currency is '+r.total+'. ':'')+'No payments are collected.':
    /amenit|offer|wifi/.test(q)?item.amenities.join(', '):
    /cancel|withdraw/.test(q)?'Open Requests and choose Cancel on your active request. Accepted agreements and completed cases cannot be cancelled here.':
    /status|next|review/.test(q)&&r? r.status+' · '+({
      Submitted:docs.length?'Upload your documents in Requests.':'Wait for the provider to confirm.',
      'Corrections requested':'Read the provider note and resubmit both files.',
      'Documents ready':'The provider reviews your files and uploads a draft agreement.',
      'Agreement ready':'Download the agreement and review it before accepting.',
      Accepted:'The provider can now record completion.',Confirmed:'The provider confirmed your dates.'
    }[r.status]||'No further action is pending.'):procedure
  return {answer,mode:'Checklist'}
}

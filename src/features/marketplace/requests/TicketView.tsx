import { type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { FileDown } from 'lucide-react'
import { listings, money, providers } from '../catalog'
import { type Ticket, type Payload } from './api'
import { type Control } from './useBoard'
import { Helper } from './Helper'

async function read(file:FormDataEntryValue|null){
  if(!(file instanceof File)||!file.size||file.size>1048576)throw new Error('Choose a sample PDF up to 1 MB.')
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result).split(',')[1]!)
    reader.onerror=()=>reject(new Error('File unreadable'))
    reader.readAsDataURL(file)
  })
}
export function TicketView({ticket:r,control}:{ticket:Ticket;control:Control}){
  const item=listings.find(i=>i.id===r.listing)!
  const board=control.board!
  const provider=board.role==='recipient'
  const simple=item.intent==='Stay'||r.viewing
  const review=['Submitted','Documents ready'].includes(r.status)
  const active=!['Declined','Completed','Cancelled'].includes(r.status)
  const docs=board.requirements[item.intent]||[]
  const act=(action:string,extra:Payload={})=>control.run({...extra,id:r.id,version:r.history.length,action})
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const action=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value
    if(!action)return
    const data=new FormData(e.currentTarget)
    try{
      const files:Record<string,string>={}
      if(action==='upload')for(const kind of docs)files[kind]=await read(data.get(kind))
      const agreement=action==='approve'&&!simple?await read(data.get('agreement')):undefined
      await act(action,{note:data.get('note'),agreement,files})
    }catch(e){control.setError(String(e))}
  }
  return <article className="rq-box">
    <div className="rq-head"><img src={item.photo} alt=""/><div><small>#{r.id.slice(0,8)} · {r.viewing?'Viewing':item.intent} · {r.status}</small>
      <h2><Link to={'/marketplace/listing/'+item.id}>{item.unit}</Link></h2>
      {r.start} {r.end&&'→ '+r.end} {r.guests&&' · Guests '+r.guests} {!r.viewing&&' · '+money(item.country,r.total)}</div></div>
    <p>{provider?r.contact:providers[item.provider]}</p>
    <ol>{r.history.map((h,i)=><li key={i}>{h.role} · {h.status} · {new Date(h.at).toLocaleString()} {h.note&&'— '+h.note}</li>)}</ol>
    <div className="rq-line">{r.docs.map(d=><button key={d.id} onClick={()=>act('file',{document:d.id,kind:d.kind})}><FileDown size={15}/>{d.kind}</button>)}</div>
    {active&&<form className="rq-form" key={r.status} onSubmit={submit}>
      {provider?<>
        {review&&<>
          <label>Decision note<input name="note" placeholder="Required for corrections or rejection" maxLength={400}/></label>
          {r.status==='Documents ready'&&<label>Draft agreement · sample PDF up to 1 MB<input type="file" name="agreement" accept=".pdf"/></label>}
          <div className="rq-line">
            {(simple||r.status==='Documents ready')&&<button className="rq-main" value="approve">{simple?'Confirm':'Send agreement'}</button>}
            {r.status==='Documents ready'&&<button value="return">Request corrections</button>}
            <button value="decline">Decline</button>
          </div>
        </>}
        {['Confirmed','Accepted'].includes(r.status)&&<button value="complete">Mark completed</button>}
        {!simple&&['Submitted','Corrections requested'].includes(r.status)&&<small>Waiting for applicant paperwork.</small>}
      </>:<>
        {!simple&&['Submitted','Corrections requested'].includes(r.status)&&<>
          <b>Submit paperwork</b><small>Fictional PDFs only · 1 MB per file</small>
          {docs.map(k=><label key={k}>{k}<input type="file" name={k} accept=".pdf" required/></label>)}
          <button value="upload" className="rq-main">Send documents</button>
        </>}
        {r.status==='Agreement ready'&&<><label><input type="checkbox" required/> I reviewed the draft agreement</label><button className="rq-main" value="accept">Accept demo agreement</button></>}
        {r.status!=='Accepted'&&<button type="button" onClick={()=>{if(confirm('Cancel this request?'))void act('cancel')}}>Cancel request</button>}
      </>}
    </form>}
    <Helper item={item} ticket={r} signed/>
  </article>
}

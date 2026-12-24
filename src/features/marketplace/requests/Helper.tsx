import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Dialog } from '../../../shared/ui/Dialog'
import { type Listing } from '../catalog'
import { service, type Ticket } from './api'

export function Helper({item,ticket,signed}:{item:Listing;ticket?:Ticket;signed:boolean}){
  const [open,setOpen]=useState(false)
  const [useAI,setAI]=useState(false)
  const [busy,setBusy]=useState(false)
  const [log,setLog]=useState<{q:string;a:string}[]>([])
  async function ask(question:string){
    if(!question.trim()||busy)return
    setBusy(true)
    try{
      const reply=await (await service({action:'help',listing:item.id,id:ticket?.id,question,useAI})).json()
      setLog(old=>[{q:question,a:reply.mode+' · '+reply.answer},...old])
    }catch{setLog(old=>[{q:question,a:'Unable to answer right now. Please try again later.'},...old])}
    finally{setBusy(false)}
  }
  return <><button type="button" className="rq-help" onClick={()=>setOpen(true)}><Sparkles size={16}/> Ask about this process</button>
    {open&&<Dialog title="Application assistant" onClose={()=>setOpen(false)}>
      <form className="rq-form" onSubmit={e=>{e.preventDefault();const input=e.currentTarget.elements.namedItem('question') as HTMLInputElement;void ask(input.value);input.value=''}}>
        <strong>{item.unit} · {ticket?.status||item.intent}</strong>
        <small>Checklist help is available without AI. Avoid personal details. Files are never sent to the model.</small>
        {signed&&<label><input type="checkbox" checked={useAI} onChange={e=>setAI(e.target.checked)}/> Use connected AI when configured. Sends question, listing and status.</label>}
        <div className="rq-line">{['What documents do I need?','What happens next?','Total cost?','How to cancel?'].map(q=><button key={q} type="button" onClick={()=>ask(q)}>{q}</button>)}</div>
        <input name="question" maxLength={500} aria-label="Question" placeholder="Ask about your application…" required/>
        <button className="rq-main" disabled={busy}>{busy?'Checking…':'Ask'}</button>
        <div aria-live="polite">{log.map(({q,a},i)=><section key={i}><b>{q}</b><p>{a}</p></section>)}</div>
      </form>
    </Dialog>}
  </>
}

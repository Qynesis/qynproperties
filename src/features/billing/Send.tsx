import { useState } from 'react'
import { Download } from 'lucide-react'
import { accounts } from '../session/accounts'
import { statement, type Bill } from './ledger'
import { download, type Save } from './invoiceActions'

export function Send({bill:b,save}:{bill:Bill;save:Save}){
  const [choice,setChoice]=useState('')
  const doc=b.docs.find(d=>d.id===choice)
  const receipt=b.receipts.find(r=>r.id===choice)
  const title=doc?doc.kind+' · '+doc.ref:receipt?'Receipt '+receipt.id:'Invoice '+b.number
  const body=doc?title+' · '+b.number+' · '+doc.name:statement(b,receipt)
  const filename=doc?.name||title+'.txt'
  const recipient=accounts.find(a=>a.area==='portal' && a.id===b.portal && a.name===b.client)
  const phone=b.phone.replace(/\D/g,'')
  const email=/^[^\s?&#@]+@[^\s?&#@]+\.[^\s?&#@]+$/.test(b.email)
  const [note,setNote]=useState('')
  const blocked=!!doc&&!doc.review.startsWith('Approved')
  async function share(){
    try{
      const blob=doc?await (await fetch(doc.data)).blob():new Blob([body],{type:'text/plain'})
      const files=[new File([blob],filename,{type:blob.type})]
      if(!navigator.canShare?.({files})){setNote('File sharing unavailable. Download the file and attach it in your chosen app.');return}
      await navigator.share({title,files})
    }catch{setNote('Sharing did not finish.')}
  }
  return <>
    <label>Choose document<select value={choice} onChange={e=>{setChoice(e.target.value);setNote('')}}>
      <option value="">Invoice · {b.number}</option>
      {b.receipts.map(r=><option value={r.id} key={r.id}>Receipt · {r.id}</option>)}
      {b.docs.filter(d=>d.data).map(d=><option value={d.id} key={d.id}>{d.kind} · {d.name}</option>)}
    </select></label>
    <pre className="bill-print">{body}</pre>
    <div className="bill-row">
      <button onClick={()=>download(filename,body,doc?.data)}><Download size={16}/>Download</button>
      {!doc&&<button onClick={()=>window.print()}>Print / Save PDF</button>}
    </div>
    {!b.issued||b.voided||blocked?<p>Issue the invoice and approve the selected document before sharing. Voided invoices cannot be sent.</p>:<>
      <h3>Send to {b.client}</h3>
      <p>Email and WhatsApp open a draft. Confirm the recipient and attach downloaded files yourself, or use device sharing.</p>
      <div className="bill-row">
        {email&&<a href={'mailto:'+b.email.split('@').map(encodeURIComponent).join('@')+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(body)}>Email draft</a>}
        {phone.length>=8&&phone.length<=15&&<a href={'https://wa.me/'+phone+'?text='+encodeURIComponent(body)} target="_blank" rel="noreferrer">WhatsApp draft</a>}
        <button onClick={share}>Share file</button>
      </div>
      {(!email||phone.length<8||phone.length>15)&&<small>Direct drafts require a valid email or international phone number on the invoice.</small>}
      {recipient?<button className="bill-primary" onClick={async()=>{
        if(!confirm('Deliver '+title+' to '+recipient.name+' in this browser?'))return
        const message={to:recipient.id,body,title,at:new Date().toLocaleString(),filename,file:doc?.id}
        if(await save({...b,messages:[message,...b.messages]},'In-app delivery · '+recipient.name+' · '+title))setNote('Delivered to '+recipient.name+' in the local portal.')
      }}>Send in app · {recipient.name}</button>:<small>In-app delivery requires a linked demo client. Select Tariq Siddiqui or Mahmud Rahman when creating the invoice.</small>}
      {note&&<p role="status">{note}</p>}
    </>}
  </>
}

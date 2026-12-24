import { useEffect, useState } from 'react'
import { useSession } from '../session/session'
import { type Message } from './ledger'
import { readBills } from './repository'
import { download } from './invoiceActions'
import './billing.css'

export function ClientInvoices(){
  const {account}=useSession()
  const [messages,setMessages]=useState<Message[]>([])
  useEffect(()=>{
    readBills().then(rows=>setMessages(rows.flatMap(b=>b.messages.filter(m=>m.to===account.id).map(m=>({...m,file:b.docs.find(d=>d.id===m.file)?.data}))))).catch(()=>setMessages([]))
  },[account.id])
  return <section className="billing bill-box"><h2>Invoice inbox</h2>
    {!messages.length&&<p>No documents shared on this device.</p>}
    {messages.map((m,i)=><details className="bill-sub" key={i}><summary>{m.title} · {m.at}</summary><pre>{m.body}</pre>
      <button onClick={()=>download(m.filename||'invoice.txt',m.body,m.file)}>Download</button></details>)}
  </section>
}

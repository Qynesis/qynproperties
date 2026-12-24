import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, FileText, Eye } from 'lucide-react'
import { useSession } from '../session/session'
import { blank, status, today, totals, uid, type Bill, type Market } from './ledger'
import { persist, readBills } from './repository'
import { type Save } from './invoiceActions'
import { Editor } from './Editor'
import { Documents } from './Documents'
import { Receipts } from './Receipts'
import { Send } from './Send'
import { Preview } from './Preview'
import { Register } from './Register'
import { addDays, daysBetween, fromTemplate, money, nextNumber, sampleBills, templates, type Template } from './register'
import './billing.css'

const tabs=['Invoice','Preview','Documents','Receipts','Send','History']

export function Billing({create}:{create:boolean}){
  const {account}=useSession()
  const [rows,setRows]=useState<Bill[]>([])
  const workspace = account.workspace
  const [b,setBill]=useState<Bill|undefined>(()=>create?{...blank(workspace?.country),seller:workspace?.organization ?? ''}:undefined)
  const [tab,setTab]=useState('Invoice')
  const [hint,setHint]=useState('')
  const [pending,setPending]=useState(false)
  const [dirty,setDirty]=useState(create)
  const heading=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(b)heading.current?.scrollIntoView({block:'start'})
  },[b?.id,tab])
  useEffect(()=>{
    if(!dirty)return
    function warn(event:BeforeUnloadEvent){event.preventDefault();event.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  useEffect(()=>{readBills(workspace?.id).then(setRows).catch(()=>setHint('Browser storage unavailable.'))},[workspace?.id])
  const home=(workspace?.country ?? 'UAE') as Market
  // New drafts get the next free invoice number once the register has loaded.
  useEffect(()=>{ if(b&&b.version===0&&!b.number) setBill(x=>x&&!x.number?{...x,number:nextNumber(rows)}:x) },[rows,b?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  function startNew(t?:Template,from?:Bill){
    if(dirty&&!confirm('Discard unsaved edits?'))return
    let next:Bill={...blank(from?.market ?? home),seller:workspace?.organization ?? from?.seller ?? ''}
    if(from){
      const term=Math.max(0,daysBetween(from.issue,from.due))
      next={...next,seller:from.seller,sellerAddress:from.sellerAddress,sellerTax:from.sellerTax,client:from.client,clientAddress:from.clientAddress,clientTax:from.clientTax,email:from.email,phone:from.phone,
        property:from.property,contract:from.contract,terms:from.terms,treatment:from.treatment,due:addDays(today(),term),lines:from.lines.map(l=>({...l}))}
    }
    if(t)next=fromTemplate(next,t)
    next.number=nextNumber(rows)
    setBill(next);setDirty(true);setTab('Invoice');setHint(from?'Copied from '+from.number+' · review and save':t?t.name+' template · review and save':'')
  }
  async function apply(next:Bill,event:string){
    if(!account.canEdit){setHint('Your role can view invoices but not change them.');return false}
    try{
      await persist({...next,events:[new Date().toLocaleString()+' · '+account.name+' · '+event,...next.events]},false,workspace?.id)
      setRows(await readBills(workspace?.id));setHint(event);return true
    }catch(e){setHint(String(e));return false}
  }
  async function seed(){
    const list=sampleBills(home,workspace?.organization ?? 'Qynesis Sample Estates',rows)
    try{ for(const x of list) await persist(x,false,workspace?.id); setRows(await readBills(workspace?.id)); setHint(list.length+' sample invoices added · illustrative amounts only') }
    catch(e){setHint(String(e))}
  }
  function select(next?:Bill){
    if(dirty&&!confirm('Discard unsaved edits?'))return
    setDirty(false);setBill(next);setTab('Invoice');setHint('')
  }
  const save:Save=async(next,event,target=tab)=>{
    const number=next.number.trim().toUpperCase()
    if(!/^[A-Z0-9][A-Z0-9._/-]{0,59}$/.test(number)){setHint('Use a letter or digit first, then letters, digits, dots, slashes, dashes or underscores.');return false}
    if(!number){setHint('Enter an invoice number to save.');return false}
    if(!account.canEdit||pending)return false
    if(next.lines.some(l=>[l.price,l.tax,l.qty,l.discount].some(n=>!Number.isFinite(n)||n<0||n>999999999||Math.abs(n*100-Math.round(n*100))>0.0001))){
      setHint('Use nonnegative values with up to two decimals.');return false
    }
    const record={...next,number,events:[new Date().toLocaleString()+' · '+account.name+' · '+event,...next.events]}
    try{
      setPending(true)
      await persist(record,false,workspace?.id)
      setRows(await readBills(workspace?.id))
      setBill({...record,version:record.version+1});setDirty(false);setTab(target);setHint(event)
      return true
    }catch(e){setHint(String(e));return false}finally{setPending(false)}
  }
  async function remove(){
    if(!b||!account.canEdit||b.issued||!confirm('Delete this draft and its documents?'))return
    try{await persist(b,true,workspace?.id);setRows(await readBills(workspace?.id));setDirty(false);setBill(undefined);setHint('Draft removed.')}catch(e){setHint(String(e))}
  }
  return <section ref={heading} className="billing bill-box" data-editing={!!b} data-dirty={dirty}>
    <div className="bill-row">
      {b?<><button onClick={()=>select()}><ArrowLeft size={16}/>Back</button><h2>{b.number||'New invoice'}</h2><span className="bill-badge">{status(b)}</span><span className="bill-headsum">{money(b.market,totals(b).total)}{b.issued&&!b.voided&&<> · balance <b>{money(b.market,Math.max(0,totals(b).due))}</b></>}</span></>:<h2>Invoice register</h2>}
      <small>Demo · Stored in this browser · Sample data only</small>
    </div>
    {hint&&<div className="bill-hint" role="status">{hint}<button onClick={()=>setHint('')}>Dismiss</button></div>}
    {!b?<Register rows={rows} home={home} canEdit={account.canEdit} openBill={select} startNew={startNew} apply={apply} seed={seed}/>
:<fieldset disabled={pending}>
      <div className="bill-row bill-tabs">{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{if(dirty&&t!==tab&&!['Invoice','Preview'].includes(t)){setHint('Save the draft to continue.');return}setTab(t);setHint('')}}>{t==='Documents'&&<FileText size={15}/>}{t==='Preview'&&<Eye size={15}/>}{t}</button>)}</div>
      {tab==='Invoice'&&b.version===0&&!b.issued&&<div className="bill-tpl"><small>Start from a template</small>{templates.map(t=><button key={t.name} type="button" onClick={()=>{setDirty(true);setBill(fromTemplate(b,t));setHint(t.name+' template applied · review the amounts')}}>{t.name}</button>)}</div>}
      {tab==='Invoice'&&<Editor bill={b} change={next=>{
        setDirty(true);setHint('')
        setBill({...next,docs:next.docs.map(d=>({...d,review:'Pending',ai:''}))})
      }} save={save}/>}
      {tab==='Preview'&&<Preview bill={b}/>}
      {tab==='Documents'&&<Documents bill={b} save={save}/>}
      {tab==='Receipts'&&<Receipts bill={b} save={save}/>}
      {tab==='Send'&&<Send bill={b} save={save}/>}
      {tab==='History'&&<ol>{b.events.map((event,i)=><li key={i}>{event}</li>)}</ol>}
      {tab==='Invoice'&&b.version>0&&<div className="bill-row">
        {!b.issued?<button onClick={remove}>Delete draft</button>:!b.voided&&!b.receipts.length&&!b.messages.length&&<button onClick={()=>{const reason=prompt('Reason for voiding this unshared demo invoice');if(reason?.trim())void save({...b,voided:true},'Voided · '+reason)}}>Void invoice</button>}
        {b.issued&&<button onClick={()=>{select({...b,id:uid(),number:'',version:0,issued:false,voided:false,official:'',receipts:[],messages:[],docs:[],events:[]});setDirty(true)}}>Copy to new draft</button>}
      </div>}
    </fieldset>}
  </section>
}

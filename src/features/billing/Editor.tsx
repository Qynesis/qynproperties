import { useSession } from '../session/session'
import { Plus, Trash2, ArrowUpRight } from 'lucide-react'
import { accounts } from '../session/accounts'
import { blankLine, checks, markets, regions, type Bill, type Market } from './ledger'
import { type Save } from './invoiceActions'
import { Summary } from './Summary'

const moneyFields=['qty','price','discount','tax'] as const

export function Editor({bill:b,change,save}:{bill:Bill;change:(b:Bill)=>void;save:Save}){
  const { account } = useSession()
  const region=markets[b.market]
  const input=(name:keyof Bill,label:string,type='text',required=false)=><label>{label}{required?' *':''}
    <input type={type} required={required} maxLength={200} value={String(b[name])} onChange={e=>change({...b,portal:name==='client'?'':b.portal,[name]:name==='number'?e.target.value.toUpperCase():e.target.value})}/></label>
  function line(index:number,field:string,value:string|number){
    change({...b,lines:b.lines.map((l,i)=>i===index?{...l,[field]:value}:l)})
  }
  const errors=checks(b)
  return <>
    <details className="bill-guide"><summary><b>{region.name} · Review before issue</b></summary><p>{region.review}</p>
      <a target="_blank" rel="noreferrer" href={region.guide}>{region.agency} guidance <ArrowUpRight size={14}/></a>
      <small>Demo only. No tax filing, government clearance or legal certification.</small></details>
    <fieldset disabled={b.issued}>
      <h3>Invoice details</h3>
      <div className="bill-grid">
        <label>Market & currency<select value={b.market} onChange={e=>{
          const market=e.target.value as Market
          if(b.lines.some(l=>l.price)&&!confirm('Change currency? Numeric prices stay unchanged. Review the prices and tax settings.'))return
          change({...b,market,treatment:market==='QA'?'No VAT':'',sellerTax:'',clientTax:'',official:'',lines:b.lines.map(l=>({...l,tax:0}))})
        }}>{regions.map(m=><option key={m} value={m}>{markets[m].name} · {markets[m].currency}</option>)}</select></label>
        {input('number','Invoice number','text',true)}{input('property','Property / unit','text',true)}
        {input('issue','Issue date','date',true)}{input('supply','Supply date','date',true)}{input('due','Due date','date',true)}
        {input('contract','Contract / booking reference')}{input('official','Authority / e-invoice reference')}{input('terms','Payment terms')}
      </div>
      <h3>Supplier & client</h3>
      <div className="bill-grid">
        {input('seller','Supplier legal name','text',true)}{input('sellerAddress','Supplier address','text',true)}{input('sellerTax','Supplier '+region.id)}
        {input('client','Client name','text',true)}{input('clientAddress','Client address','text',true)}{input('clientTax','Client '+region.id)}
        {!account.workspace && <label>Link demo portal<select value={b.portal||''} onChange={e=>{
          const client=accounts.find(a=>a.area==='portal'&&a.id===e.target.value)
          change({...b,portal:client?.id,client:client?.name||b.client,email:client?.email||b.email})
        }}><option value="">No portal</option>{accounts.filter(a=>a.area==='portal').map(a=><option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}</select></label>}
        {input('email','Client email','email')}{input('phone','WhatsApp with country code','tel')}
        <label>Tax treatment *<select disabled={b.market==='QA'} value={b.treatment} onChange={e=>change({...b,treatment:e.target.value,lines:b.lines.map(l=>({...l,tax:0}))})}>
          <option value="">Select treatment</option>{['Taxable','Zero-rated','Exempt','Out of scope','No VAT'].map(t=><option key={t}>{t}</option>)}</select></label>
      </div>
      <h3>Line items · {region.currency}</h3>
      <small>Editing a draft resets prior document reviews. Enter unit prices before tax and a discount amount per line. Check the rate for each supply.</small>
      {b.lines.map((l,i)=><div className="bill-line" key={i}>
        <label>Description<input required maxLength={180} value={l.description} onChange={e=>line(i,'description',e.target.value)}/></label>
        {moneyFields.map((key,k)=><label key={key}>{['Quantity','Unit price','Discount','Tax %'][k]}<input type="number" inputMode="decimal" step="0.01" min={key==='qty'?0.01:0} max={key==='tax'?100:999999999} disabled={key==='tax'&&b.treatment!=='Taxable'} value={l[key]||''} placeholder="0" onChange={e=>line(i,key,Number(e.target.value))}/></label>)}
        {!b.issued&&<button type="button" aria-label={'Remove line '+(i+1)} disabled={b.lines.length===1} onClick={()=>change({...b,lines:b.lines.filter((_,n)=>n!==i)})}><Trash2 size={16}/></button>}
      </div>)}
      {!b.issued&&<button onClick={()=>change({...b,lines:[...b.lines,blankLine()]})}><Plus size={15}/>Add item</button>}
    </fieldset>
    <Summary bill={b}/>
    {!b.issued&&<>
      {errors.length>0&&<ul className="bill-warn">{errors.map(e=><li key={e}>{e}</li>)}</ul>}
      <div className="bill-row">
        <button onClick={()=>save(b,'Saved draft')}>Save draft</button>
        <button onClick={()=>save(b,'Saved for document review','Documents')}>Save & add documents</button>
        <button className="bill-primary" disabled={!!errors.length} onClick={()=>{if(confirm('Issue this demo invoice? Invoice details will be locked.'))void save({...b,issued:true},'Issued demo invoice','Send')}}>Issue invoice</button>
      </div>
    </>}
  </>
}

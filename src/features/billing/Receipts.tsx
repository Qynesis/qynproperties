import { useState } from 'react'
import { fmt, statement, today, totals, uid, type Bill } from './ledger'
import { download, form, text, type Save } from './invoiceActions'
import { Summary } from './Summary'

export function Receipts({bill:b,save}:{bill:Bill;save:Save}){
  const due=totals(b).due
  const [error,setError]=useState('')
  return <>
    <Summary bill={b}/>
    {!b.issued?<p>Issue the invoice to record a receipt.</p>:due>0&&!b.voided&&<form key={due} className="bill-grid" onSubmit={e=>{
      const data=form(e)
      const ref=text(data,'ref')
      const amount=Number(data.get('amount'))
      if(!ref||b.receipts.some(r=>r.ref.toLowerCase()===ref.toLowerCase())||amount<=0||Math.round(amount*100)>due){setError('Check the amount and enter a unique payment reference.');return}
      const receipt={id:'RC-'+uid().slice(0,8).toUpperCase(),amount,ref,date:text(data,'date'),method:text(data,'method')}
      setError('')
      void save({...b,receipts:[receipt,...b.receipts]},'Recorded '+receipt.id+' · '+fmt(b,Math.round(amount*100)))
    }}>
      <label>Amount received<input name="amount" type="number" step=".01" min=".01" max={due/100} required defaultValue={due/100}/></label>
      <label>Payment date<input name="date" type="date" required max={today()} defaultValue={today()}/></label>
      <label>Method<select name="method">{['Bank transfer','Cash','Cheque','Mobile wallet','Card'].map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Bank / cash reference<input name="ref" required maxLength={100}/></label>
      <button className="bill-primary">Post payment & receipt</button>
    </form>}
    {error&&<p role="alert">{error}</p>}
    {b.receipts.map(r=><div key={r.id} className="bill-sub"><b>{r.id} · {fmt(b,Math.round(r.amount*100))}</b><p>{r.method} · {r.date} · {r.ref}</p><button onClick={()=>download(r.id+'.txt',statement(b,r))}>Download receipt</button></div>)}
  </>
}

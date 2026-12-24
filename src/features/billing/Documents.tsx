import { useState, type FormEvent } from 'react'
import { statement, uid, type Bill, type Evidence } from './ledger'
import { download, form, text, type Save } from './invoiceActions'

const pdfTypes=['application/pdf','image/jpeg','image/png']

export function Documents({bill:b,save}:{bill:Bill;save:Save}){
  const [error,setError]=useState('')
  const [working,setWorking]=useState(false)
  async function attach(e:FormEvent<HTMLFormElement>){
    const f=e.currentTarget
    const data=form(e)
    const file=data.get('file')
    if(!text(data,'ref')){setError('Enter a reference.');return}
    if(file instanceof File&&!file.name){
      const doc={id:uid(),name:'Manual reference',kind:text(data,'kind'),ref:text(data,'ref'),data:'',review:'Pending',ai:''}
      if(await save({...b,docs:[doc,...b.docs]},'Added reference '+doc.ref)){f.reset();setError('')}
      return
    }
    if(!(file instanceof File)||!pdfTypes.includes(file.type)||!file.size||file.size>2097152){setError('Choose a PDF, JPEG or PNG up to 2 MB.');return}
    setWorking(true)
    const reader=new FileReader()
    reader.onerror=()=>{setWorking(false);setError('Cannot read file.')}
    reader.onload=async()=>{
      const doc={id:uid(),name:file.name,kind:text(data,'kind'),ref:text(data,'ref'),data:String(reader.result),review:'Pending',ai:''}
      if(await save({...b,docs:[doc,...b.docs]},'Attached '+doc.name)){f.reset();setError('')}
      setWorking(false)
    }
    reader.readAsDataURL(file)
  }
  async function ai(d:Evidence){
    if(!confirm('Send this sample file, its reference and invoice details to the configured OpenAI model? Do not use confidential documents.'))return
    setWorking(true);setError('')
    try{
      const res=await fetch('/api/invoice-review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:d.data,reference:d.kind+' '+d.ref+'\n'+statement(b)})})
      const result=await res.json()
      if(!res.ok)throw new Error(result.error)
      await patch(d,{ai:result.text},'AI comparison recorded')
    }catch(e){setError(String(e))}
    finally{setWorking(false)}
  }
  function patch(d:Evidence,values:Partial<Evidence>,event:string){
    return save({...b,docs:b.docs.map(x=>x.id===d.id?{...x,...values}:x)},event+' · '+d.name)
  }
  return <fieldset disabled={working||b.voided}>
    <h3>Document register</h3>
    <p>Use sample files only. AI compares references and highlights discrepancies. A reviewer records the decision.</p>
    <form className="bill-grid" onSubmit={attach}>
      <label>Document type<select name="kind">{['Lease','Purchase order','Tax invoice','Payment proof','Registration','Other'].map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Reference<input name="ref" required maxLength={100}/></label>
      <label>Optional file · up to 2 MB<input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg"/></label>
      <button className="bill-primary">Add document or reference</button>
    </form>
    {working&&<p role="status">Processing document…</p>}
    {error&&<p role="alert">{error}</p>}
    {b.docs.map(d=><section className="bill-sub" key={d.id}>
      <b>{d.kind} · {d.ref}</b><p>{d.name} · {d.review}</p>
      <div className="bill-row">
        {d.data&&<button onClick={()=>download(d.name,'',d.data)}>Download</button>}
        {d.data&&<button onClick={()=>ai(d)}>Compare with AI</button>}
        {!b.issued&&<button onClick={()=>{if(confirm('Remove this file?'))void save({...b,docs:b.docs.filter(x=>x.id!==d.id)},'Removed '+d.name)}}>Remove</button>}
      </div>
      {d.ai&&<pre>AI reference review · advisory only{'\n'}{d.ai}</pre>}
      <form className="bill-row" onSubmit={e=>{
        const data=form(e)
        setError('')
        if(!text(data,'reason')){setError('Enter a review reason.');return}
        const review=text(data,'decision')+' · '+text(data,'reason')
        void patch(d,{review},review)
      }}>
        <label>Manual decision<select name="decision"><option>Approved</option><option>Needs correction</option></select></label>
        <label>Evidence checked / reason<input required name="reason" maxLength={200} pattern=".*\S.*"/></label>
        <button>Record review</button>
      </form>
    </section>)}
  </fieldset>
}

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serviceAction,serviceView,assist} from './services.mjs'
const customer={role:'investor',id:'a',name:'Applicant'}
const host={role:'recipient',project:'one',id:'h'}
const outsider={role:'recipient',project:'two',id:'x'}
const pdf=Buffer.from('%PDF-1.7 mock %%EOF').toString('base64')
for(const intent of ['Stay','Rent','Lease','Sale']){
  test(intent+' routing, review and completion',async()=>{
    const db={}
    const items=[{id:'unit',provider:'one',country:'UAE',intent,amount:100}]
    const submit={action:'submit',listing:'unit',start:'2099-02-01',end:'2099-02-03',term:2,guests:1,provider:'two'}
    serviceAction(db,customer,submit,items)
    const r=db.services[0]
    const act=(who,action,extra={})=>serviceAction(db,who,{id:r.id,version:r.history.length,action,...extra},items)
    assert.equal(serviceView(db,outsider,items).requests.length,0)
    assert.equal(serviceView(db,host,items).requests.length,1)
    assert.throws(()=>act(outsider,'approve'))
    assert.throws(()=>act(customer,'approve'))
    assert.throws(()=>serviceAction(db,customer,submit,items))
    const reply=await assist(db,customer,{listing:'unit',id:r.id,question:'What next?'},items)
    assert.equal(reply.mode,'Checklist')
    if(intent!=='Stay'){
      assert.throws(()=>act(host,'approve',{agreement:pdf}))
      const files={Identity:pdf,Income:pdf,Funding:pdf,'Lease proposal':pdf}
      act(customer,'upload',{files})
      assert.throws(()=>act(outsider,'file',{document:r.docs[0].id}))
      act(host,'return',{note:'Please replace.'})
      act(customer,'upload',{files})
      act(host,'approve',{agreement:pdf})
      assert.equal(r.status,'Agreement ready')
      act(customer,'accept')
    }else act(host,'approve')
    assert.throws(()=>serviceAction(db,{...customer,id:'b'},submit,items))
    act(host,'complete')
    assert.equal(r.status,'Completed')
    assert.throws(()=>act(customer,'cancel'))
  })
}

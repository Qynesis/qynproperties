import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {api,setup} from './investments.mjs'

test('isolated investor workflows and holds',async t=>{
  process.env.INVEST_DATA=mkdtempSync(join(tmpdir(),'invest-test-'))
  const accounts=setup()
  const server=createServer(api())
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  async function call(token,action,args={},status=200){
    const res=await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action,...args})})
    assert.equal(res.status,status,action)
    return action==='download' && status===200 ? res.text() : res.json()
  }
  const [first,other,,owner]=await Promise.all(accounts.map(async a=>(await call('','login',a)).token))
  const [alice,bob]=await Promise.all(['alice','bob'].map(async name=>(await call('','signup',{name,email:name+'@example.test',city:'Dhaka',password:'testing-password'})).token))
  const pdf=s=>Buffer.from('%PDF-1.7 '+s+' %%EOF').toString('base64')
  const offer={project:'canopy',area:1500,plan:'standard',Identity:pdf('id'),Funding:pdf('bank')}
  await call(first,'intake',{open:false})
  await call(alice,'apply',offer,400)
  await call(first,'intake',{open:true})
  const [r]=(await call(alice,'apply',offer)).requests
  const req={id:r.id,version:1,note:'test',reviewed:true}
  await call(alice,'apply',offer,400)
  for(const actor of [alice,bob,other,owner])await call(actor,'approve',req,400)
  for(const actor of [other,bob])assert.equal((await call(actor,'view')).requests.length,0)
  const audit=(await call(owner,'view')).requests[0]
  assert.equal(audit.contact,undefined)
  assert.equal(audit.docs[0].data,undefined)
  const doc={...req,document:r.docs[0].id}
  for(const actor of [other,bob,owner])await call(actor,'download',doc,400)
  assert.match(await call(first,'download',doc),/PDF/)
  await call(first,'return',req)
  await call(alice,'correct',{...offer,...req,version:2})
  await call(first,'approve',{...req,version:3,reviewed:false},400)
  const second=(await call(bob,'apply',offer)).requests[0]
  assert.equal(second.held,true)
  await call(first,'approve',{...req,id:second.id},400)
  await call(owner,'release',{...req,id:second.id})
  await call(first,'approve',{...req,version:3})
  await call(first,'approve',{...req,id:second.id,version:2},400)
  await call(owner,'hold',{...req,version:4})
  await call(first,'advance',{...req,version:5},400)
  await call(owner,'release',{...req,version:5})
  for(let version=6;version<=9;version++)await call(first,'advance',{...req,version})
  assert.equal((await call(alice,'view')).requests[0].status,'Complete')
  await call(first,'advance',{...req,version:10},400)
  await call(alice,'logout')
  assert.equal((await call(alice,'view')).requests.length,0)
})

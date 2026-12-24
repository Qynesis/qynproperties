import { demoBills } from '../hotel/demo'
import { blank, blankLine, today, type Market, type Bill } from './ledger'

function seed(){
  return (['UAE','SA','BD','QA'] as Market[]).map((m,i)=>{
    const b=blank(m)
    Object.assign(b,{version:1,portal:i===2?'tenant':undefined,number:'DEMO-'+m+'-001',seller:'Qynesis Sample Estates',sellerAddress:['Dubai Marina','Riyadh','Dhaka','Doha'][i],sellerTax:'SAMPLE-'+m,client:i===2?'Tariq Siddiqui':['Marina Studio','Olaya Trading','','Pearl Design'][i],clientAddress:['Dubai','Riyadh','Dhaka','Doha'][i],property:['Marina 18B','Retail 12','Dhanmondi B-504','West Bay 12'][i],contract:'LEASE-00'+(i+1),treatment:i===3?'No VAT':'',events:['Illustrative data · review tax treatment'],lines:[{...blankLine(),description:'Monthly rent',price:[8500,5200,48000,6400][i]}]})
    if(i===3){
      b.issued=true
      b.receipts.push({id:'RC-DEMO-01',date:today(),amount:1200,method:'Bank transfer',ref:'DEMO-001'})
    }
    return b
  })
}
const connections = new Map<string, Promise<IDBDatabase>>()
function open(scope = ''){
  const cached = connections.get(scope)
  if (cached) return cached
  const connection = new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open(scope ? 'qynesis-billing-' + scope : 'qynesis-billing',1)
    req.onupgradeneeded=()=>{
      const store=req.result.createObjectStore('bills',{keyPath:'id'})
      store.createIndex('number','number',{unique:true})
      const initial = scope ? demoBills(scope) : seed()
      initial.forEach(b=>store.add(b))
    }
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>{ connections.delete(scope); reject(req.error) }
  })
  connections.set(scope,connection)
  return connection
}
export async function readBills(scope?: string):Promise<Bill[]>{
  const db=await open(scope)
  return new Promise((resolve,reject)=>{
    const req=db.transaction('bills').objectStore('bills').getAll()
    req.onsuccess=()=>resolve(req.result.sort((a:Bill,b:Bill)=>b.issue.localeCompare(a.issue)||a.number.localeCompare(b.number)))
    req.onerror=()=>reject(req.error)
  })
}
export async function persist(b:Bill,remove=false,scope?:string){
  const db=await open(scope)
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('bills','readwrite')
    const store=tx.objectStore('bills')
    const req=store.get(b.id)
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(new Error(tx.error?.name==='ConstraintError'?'Invoice number already exists.':'Could not save. Refresh to check changes or available browser storage.'))
    req.onsuccess=()=>{
      if((req.result?.version??0)!==b.version||(!req.result&&remove)){tx.abort();return}
      if(remove)store.delete(b.id)
      else store.put({...b,version:b.version+1})
    }
  })
}

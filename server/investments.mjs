import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const offers = [
  {id:'canopy',name:'Canopy Court penthouse',city:'Dhaka',currency:'BDT',area:2400,price:34000000,recipient:'Canopy Homes',photo:'/estate-0.webp'},
  {id:'creek',name:'Creekside apartment',city:'Dubai',currency:'AED',area:1240,price:1850000,recipient:'Creek Properties',photo:'/region-7.webp'},
  {id:'olaya',name:'Olaya Heights',city:'Riyadh',currency:'SAR',area:1600,price:980000,recipient:'Olaya Homes',photo:'/region-2.webp'},
]
const stages=['Reservation','Contract','Construction review','Handover']
const plans={standard:[10,20,40,30],deferred:[10,15,25,50]}
const directory=()=>process.env.INVEST_DATA || join(homedir(),'.qynesis-investments')
const file=()=>join(directory(),'records.json')
function load(){
  return existsSync(file()) ? JSON.parse(readFileSync(file(),'utf8')) : {users:[],requests:[],paused:[]}
}
function save(db){
  mkdirSync(directory(),{recursive:true,mode:0o700})
  const tmp=file()+'.tmp'
  writeFileSync(tmp,JSON.stringify(db),{mode:0o600})
  renameSync(tmp,file())
}
function user(email,password,name,role,project){
  const salt=randomUUID()
  return {id:randomUUID(),email,name,role,project,salt,hash:scryptSync(password,salt,64).toString('hex')}
}
export function setup(){
  const db=load()
  const credentials=[]
  for(const p of [...offers,{id:'owner',recipient:'App owner'}]){
    const email=p.id+'@invest.test'
    const password=randomBytes(18).toString('base64url')
    const old=db.users.find(u=>u.email===email)
    const entry=user(email,password,p.recipient,p.id==='owner'?'owner':'recipient',p.id)
    if(old) Object.assign(old,entry,{id:old.id})
    else db.users.push(entry)
    credentials.push({email,password})
  }
  save(db)
  return credentials
}
function check(test,message='Action unavailable'){
  if(!test)throw Object.assign(new Error(message),{status:400})
}
function field(value,max=100){
  check(typeof value==='string' && value.trim() && value.length<=max,'Check the required fields.')
  return value.trim()
}
function remaining(db,p){
  return p.area-db.requests.filter(r=>r.project===p.id && ['Approved','Complete'].includes(r.status)).reduce((sum,r)=>sum+r.area,0)
}
const closed=r=>['Declined','Withdrawn','Complete'].includes(r.status)
const visible=(r,u)=>u.role==='owner'||r.investor===u.id||r.project===u.project
function view(db,u){
  const projects=offers.map(p=>({...p,remaining:remaining(db,p),open:!db.paused.includes(p.id)}))
  return {projects,plans,stages,profile:u&&{name:u.name,email:u.email,role:u.role,project:u.project,city:u.city},
    requests:u?db.requests.filter(r=>visible(r,u)).map(r=>{
      const {docs,contact,...rest}=r
      return {...rest,contact:u.role==='owner'?undefined:contact,docs:docs.map(d=>({kind:d.kind,id:d.id}))}
    }):[]}
}
function paperwork(db,u,b){
    const flags=[]
    const docs=['Identity','Funding'].map(kind=>{
      const data=field(b[kind],1400000)
      const bytes=Buffer.from(data,'base64')
      check(bytes.length<=1048576 && bytes.subarray(0,5).toString()==='%PDF-' && bytes.includes('%%EOF'),'Use sample PDFs up to 1 MB each.')
      const hash=createHash('sha256').update(bytes).digest('hex')
      if(db.requests.some(r=>r.investor!==u.id && r.docs.some(d=>d.hash===hash)))flags.push(kind+' file reused across accounts')
      return {kind,hash,data,id:randomUUID()}
    })
    if(docs[0].hash===docs[1].hash)flags.push('Identical files for both requirements')
    const previous=db.requests.filter(r=>r.investor===u.id && Date.now()-r.created<3600000)
    if(previous.length>=2 && b.action==='apply')flags.push('Three or more submissions within one hour')
    return {docs,flags}
}
function processCase(db,u,b){
  if(b.action==='profile'){
    check(u.role==='investor')
    u.name=field(b.name)
    u.city=field(b.city)
    return
  }
  if(b.action==='intake'){
    check(u.role==='recipient')
    db.paused=db.paused.filter(id=>id!==u.project)
    if(!b.open)db.paused.push(u.project)
    return
  }
  if(b.action==='apply'){
    const p=offers.find(o=>o.id===b.project)
    check(u.role==='investor' && p && !db.paused.includes(p.id),'This opportunity is unavailable.')
    check(Number.isInteger(b.area)&&b.area>0&&b.area<=remaining(db,p)&&Object.hasOwn(plans,b.plan),'Check the area and plan.')
    check(!db.requests.some(r=>r.investor===u.id && r.project===p.id && !closed(r)),'You already have an open request here.')
    const {docs,flags}=paperwork(db,u,b)
    db.requests.unshift({id:randomUUID(),created:Date.now(),investor:u.id,project:p.id,area:b.area,plan:b.plan,
      total:Math.round(p.price*b.area/p.area),contact:{name:u.name,email:u.email,city:u.city},docs,flags,held:!!flags.length,
      status:'Submitted',progress:0,history:[{at:Date.now(),text:'Investor submitted the request'}]})
    return
  }
  const r=db.requests.find(item=>item.id===b.id)
  check(r&&visible(r,u)&&!closed(r),'Request unavailable.')
  check(b.version===r.history.length,'Request changed. Refresh before continuing.')
  const note=()=>field(b.note,350)
  let text
  if(u.role==='owner'){
    check(b.action==='hold' || b.action==='release')
    check(r.held===(b.action==='release'))
    r.held=!r.held
    text=(r.held?'Review hold · ':'Hold cleared · ')+note()
  }else if(u.role==='investor'){
    check(['Submitted','Corrections requested'].includes(r.status))
    if(b.action==='correct'){
      check(r.status==='Corrections requested'&&!r.held)
      const {docs,flags}=paperwork(db,u,b)
      r.docs=docs
      r.flags.push(...flags)
      r.held=!!flags.length
      r.status='Submitted'
      text='Replacement documents submitted'
    }else{
      check(b.action==='withdraw')
      text=r.status='Withdrawn'
      r.held=false
    }
  }else{
    check(u.role==='recipient')
    if(b.action==='flag'){
      check(!r.held)
      r.held=true
      r.flags.push(note())
      text='Escalated to app owner · '+note()
    }else if(b.action==='decline'){
      check(r.status==='Submitted')
      r.held=false
      r.status='Declined'
      text='Declined · '+note()
    }else{
      check(!r.held,'Owner review required.')
      if(b.action==='return'){
        check(r.status==='Submitted')
        r.status='Corrections requested'
        text=r.status+' · '+note()
      }else if(b.action==='approve'){
        const p=offers.find(o=>o.id===r.project)
        check(r.status==='Submitted' && remaining(db,p)>=r.area,'Insufficient area or request already processed.')
        check(b.reviewed===true,'Review both documents first.')
        r.status='Approved'
        text='Documents reviewed and allocation approved · '+note()
      }else{
        check(b.action==='advance' && r.status==='Approved')
        text=stages[r.progress]+' confirmed · '+note()
        if(++r.progress===stages.length)r.status='Complete'
      }
    }
  }
  r.history.push({at:Date.now(),text:u.role+' · '+text})
}

import { assist, serviceAction, serviceView } from './services.mjs'
export function api(items=[]){
  const sessions=new Map()
  const attempts=new Map()
  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    try{
      check(req.method==='POST' && req.headers['content-type']==='application/json')
      check(!req.headers.origin||new URL(req.headers.origin).host===req.headers.host)
      let body=''
      req.setEncoding('utf8')
      for await(const chunk of req){body+=chunk;check(body.length<2900000,'Files too large.')}
      const b=JSON.parse(body)
      const db=load()
      const token=req.headers.authorization?.slice(7)
      const session=sessions.get(token)
      let u=session?.expires>Date.now()?db.users.find(a=>a.id===session.id&&a.salt===session.salt):undefined
      if(b.service===true && !['login','signup','logout'].includes(b.action)){
        if(b.action==='help'){
          const ip='help'+req.socket.remoteAddress
          const recent=(attempts.get(ip)||[]).filter(t=>Date.now()-t<60000)
          check(recent.length<20,'Please wait before asking again.')
          attempts.set(ip,[...recent,Date.now()])
          return res.end(JSON.stringify(await assist(db,u,b,items)))
        }
        if(b.action!=='view'){
          const result=serviceAction(db,u,b,items)
          if(Buffer.isBuffer(result)){
            res.setHeader('Content-Type','application/octet-stream')
            res.setHeader('Content-Disposition','attachment; filename="sample.pdf"')
            return res.end(result)
          }
          if(result)return res.end(JSON.stringify(result))
          save(db)
        }
        return res.end(JSON.stringify(serviceView(db,u,items)))
      }
      let newToken
      if(b.action==='login'||b.action==='signup'){
        const ip=req.socket.remoteAddress
        const recent=(attempts.get(ip)||[]).filter(t=>Date.now()-t<60000)
        check(recent.length<20,'Wait one minute to sign in.')
        attempts.set(ip,[...recent,Date.now()])
        const email=field(b.email,150).toLowerCase()
        check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&typeof b.password==='string'&&b.password.length>=10&&b.password.length<=128,'Use an email and 10–128 character password.')
        u=db.users.find(a=>a.email===email)
        if(b.action==='signup'){
          check(!u&&!email.endsWith('@invest.test'),'Email unavailable.')
          u=user(email,b.password,field(b.name),'investor')
          u.city=field(b.city)
          db.users.push(u)
          save(db)
        }else check(u&&timingSafeEqual(Buffer.from(u.hash,'hex'),scryptSync(b.password,u.salt,64)),'Invalid credentials.')
        newToken=randomBytes(32).toString('hex')
        sessions.set(newToken,{id:u.id,salt:u.salt,expires:Date.now()+4*3600000})
      }else if(b.action==='logout'){
        sessions.delete(token)
        u=undefined
      }else if(b.action!=='view'){
        check(u,'Sign in again.')
        if(b.action==='download'){
          const r=db.requests.find(item=>item.id===b.id)
          check(r&&visible(r,u)&&u.role!=='owner')
          const doc=r.docs.find(d=>d.id===b.document)
          check(doc)
          res.setHeader('Content-Type','application/octet-stream')
          res.setHeader('Content-Disposition','attachment; filename="sample.pdf"')
          return res.end(Buffer.from(doc.data,'base64'))
        }
        processCase(db,u,b)
        save(db)
      }
      res.end(JSON.stringify({...(b.service?serviceView(db,u,items):view(db,u)),token:newToken}))
    }catch(e){
      res.statusCode=e.status||500
      res.end(JSON.stringify({error:e.status?e.message:'Investor portal unavailable.'}))
    }
  }
}
export function investmentPortal(items){
  const mount=server=>{server.middlewares.use('/api/investments',api(items))}
  return {name:'investment-portal',configureServer:mount,configurePreviewServer:mount}
}

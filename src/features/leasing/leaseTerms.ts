import type { Lease } from '../design/data'
import { markets, type Market } from '../billing/ledger'

export type Terms = {
  market:Market; kind:string; property:string; address:string; area:string; use:string
  landlord:string; landlordAddress:string; contact:string; email:string; phone:string; addressTenant:string
  party:string; representative:string; registration:string; proof:string; agreement:string; signed:string
  cycle:number; escalation:number; service:number; dueDays:number; method:string; depositPaid:number
  renewal:string; notice:number; maintenance:string; utilities:string; clauses:string
  previous:string; events:string[]
}
export type Agreement=Lease & {terms:Terms}
const day=86400000
const iso=(n:number)=>new Date(n).toISOString().slice(0,10)
export const shiftDays=(value:string,n:number)=>iso(Date.parse(value)+n*day)
export function shiftMonths(value:string,n:number){
  const start=new Date(value)
  const year=start.getUTCFullYear(), month=start.getUTCMonth()+n
  const lastDay=new Date(Date.UTC(year,month+1,0)).getUTCDate()
  return iso(Date.UTC(year,month,Math.min(lastDay,start.getUTCDate())))
}
export function leaseDate(value:string,end=false){
  if(/^\d{4}-\d\d-\d\d$/.test(value))return value
  const date=Date.parse(value+' UTC')
  if(!Number.isFinite(date))return ''
  return end&&/^[A-Za-z]{3} \d{4}$/.test(value)?shiftDays(shiftMonths(iso(date),1),-1):iso(date)
}
export function draft(original?:Lease):Agreement {
  const start=leaseDate(original?.start||'')||new Date().toLocaleDateString('sv-SE')
  return {
    id:original?.id||'LS-'+crypto.randomUUID().slice(0,8).toUpperCase(),tenant:original?.tenant||'',unit:original?.unit||'',
    start,end:leaseDate(original?.end||'',true)||shiftDays(shiftMonths(start,12),-1),
    rent:original?.rent||0,deposit:original?.deposit||0,status:original?.status||'Draft',
    terms:original?.terms||{
      market:'BD',kind:'Residential',property:'',address:'',area:'',use:'',landlord:'',landlordAddress:'',contact:'',
      email:'',phone:'',addressTenant:'',party:'Individual',representative:'',registration:'',proof:'',agreement:'',signed:'',
      cycle:1,escalation:0,service:0,dueDays:0,method:'Bank transfer',depositPaid:0,renewal:'By agreement',notice:60,
      maintenance:'',utilities:'',clauses:'',previous:'',events:[]
    }
  }
}
export function leaseMoney(l:Lease,amount:number){
  return markets[l.terms?.market||'BD'].currency+' '+amount.toLocaleString('en-US',{maximumFractionDigits:2})
}
export function conflict(l:Agreement,all:Lease[]){
  const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+/g,' ')
  return all.find(other=>other.id!==l.id && other.status!=='Ended' && norm(other.unit)===norm(l.unit) &&
    (!other.terms?.property||!l.terms.property||norm(l.terms.property)===norm(other.terms.property)) &&
    leaseDate(other.start)<=l.end && leaseDate(other.end,true)>=l.start)
}
export function schedule(l:Agreement){
  const {cycle,dueDays,escalation,service}=l.terms
  const periods:{start:string;end:string;due:string;rent:number;fees:number}[]=[]
  if(!l.start||!l.end||l.end<l.start||l.end>=shiftMonths(l.start,360))return periods
  for(let i=0;i<360;i++){
    const start=shiftMonths(l.start,i)
    if(start>l.end)break
    const next=shiftMonths(l.start,i+1)
    const end=l.end<next?l.end:shiftDays(next,-1)
    const fraction=(Date.parse(end)-Date.parse(start)+day)/(Date.parse(next)-Date.parse(start))
    if(i%cycle===0)periods.push({start,end,due:shiftDays(start,dueDays),rent:0,fees:0})
    const row=periods[periods.length-1]!
    row.end=end
    row.rent+=Math.round(Math.round(l.rent*100*(1+escalation/100)**Math.floor(i/12))*fraction)
    row.fees+=Math.round(service*100*fraction)
  }
  return periods
}

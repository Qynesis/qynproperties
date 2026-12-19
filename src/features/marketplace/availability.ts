export type Stay = {id:string; start:string; end:string; guests:number; total:number}
export function readStays(key:string):Stay[] {
  try {
    const data=JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(data)?data:[]
  } catch {return []}
}
export function dateAfter(date:string){
  return new Date(Date.parse(date)+86400000).toISOString().slice(0,10)
}

export function localToday(country:string){
  return new Date().toLocaleDateString('sv-SE',{timeZone:country==='UAE'?'Asia/Dubai':country==='Bangladesh'?'Asia/Dhaka':'Asia/Riyadh'})
}
export function available(id:string,start:string,end:string){
  return !readStays('qynesis.stays.'+id).some(s=>s.start<end && s.end>start)
}

export function dateAfter(date:string){
  return new Date(Date.parse(date)+86400000).toISOString().slice(0,10)
}

export function localToday(country:string){
  return new Date().toLocaleDateString('sv-SE',{timeZone:country==='UAE'?'Asia/Dubai':country==='Bangladesh'?'Asia/Dhaka':'Asia/Riyadh'})
}

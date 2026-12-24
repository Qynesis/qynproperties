import { hotelDemos } from '../session/workspaces'
export type Assignment = {id:string;name:string;role:string;start:string;end:string}
export const rosterKey=(id:string,date:string)=>'qynesis:shifts:'+id+':'+date
export function roster(id:string,date:string):Assignment[]{
  const stored=localStorage.getItem(rosterKey(id,date))
  if(stored) return JSON.parse(stored)
  if(!hotelDemos.some(h=>h.id===id)) return []
  return [
    {id:'a',name:'Ari Khan',role:'Reception',start:'07:00',end:'15:00'},
    {id:'b',name:'Lina Roy',role:'Housekeeping',start:'08:00',end:'16:00'},
    {id:'c',name:'Noah Ali',role:'Maintenance',start:'12:00',end:'20:00'},
    {id:'d',name:'Mia Lee',role:'Reception',start:'15:00',end:'23:00'},
  ]
}

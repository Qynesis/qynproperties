import { type FormEvent } from 'react'
import { type Bill } from './ledger'

export function download(name:string,body:string,file?:string){
  const link=document.createElement('a')
  link.href=file||URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}))
  link.download=name
  link.click()
  if(!file)setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
export function form(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  return new FormData(e.currentTarget)
}
export function text(data:FormData,key:string){return String(data.get(key)||'').trim()}
export type Save=(next:Bill,event:string,tab?:string)=>Promise<boolean>

import { useEffect, useState } from 'react'
import { service, type Board, type Payload } from './api'
import { sessionKey } from '../../../shared/lib/portalApi'

export function useBoard(){
  const [board,setBoard]=useState<Board>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function run(body:Payload){
    setBusy(true);setError('')
    try{
      const response=await service(body)
      if(body.action==='file'){
        const link=document.createElement('a')
        link.href=URL.createObjectURL(await response.blob())
        link.download=String(body.kind)+'.pdf'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),15000)
        return
      }
      const data:Board=await response.json()
      if(data.token)sessionStorage.setItem(sessionKey,data.token)
      if(!data.role)sessionStorage.removeItem(sessionKey)
      setBoard(data)
      return data
    }catch(e){setError(e instanceof Error?e.message:'Unable to reach the request service.')}
    finally{setBusy(false)}
  }
  useEffect(()=>{void run({action:'view'})},[])
  return {board,error,busy,run,setError}
}
export type Control=ReturnType<typeof useBoard>

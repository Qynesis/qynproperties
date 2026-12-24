import { useState } from 'react'
import { type Control } from './useBoard'

export function Access({control}:{control:Control}){
  const [signup,setSignup]=useState(false)
  return <form className="rq-form" onSubmit={e=>{
    e.preventDefault()
    void control.run({...Object.fromEntries(new FormData(e.currentTarget)),action:signup?'signup':'login'})
  }}>
    <h3>{signup?'Create applicant profile':'Sign in to Requests'}</h3>
    <small>Use your investor or provider sign-in. ERP accounts are separate. Use fictional data only.</small>
    {signup&&<><label>Name<input name="name" required/></label><label>City<input name="city" required/></label></>}
    <label>Email<input name="email" type="email" required/></label>
    <label>Password<input type="password" name="password" minLength={10} placeholder="10 or more characters" required/></label>
    <button className="rq-main" disabled={control.busy}>{signup?'Create profile':'Sign in'}</button>
    <button type="button" onClick={()=>setSignup(!signup)}>{signup?'Already registered? Sign in':'Create applicant profile'}</button>
  </form>
}

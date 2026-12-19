import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Play, MapPin, CalendarDays } from 'lucide-react'
import { money, type Listing } from './catalog'

import { localToday, readStays, dateAfter, type Stay } from './availability'
function Reservation({item}:{item:Listing}){
  const key='qynesis.stays.'+item.id
  const today=localToday(item.country)
  const [params]=useSearchParams()
  const arrival=params.get('in') || ''
  const departure=params.get('out') || ''
  const initial=arrival>=today && Number.isFinite(Date.parse(arrival)) ? arrival : today
  const [start,setStart]=useState(initial)
  const [end,setEnd]=useState(departure>initial && Number.isFinite(Date.parse(departure)) ? departure : dateAfter(initial))
  const [guests,setGuests]=useState(2)
  const [stays,setStays]=useState(()=>readStays(key))
  const [notice,setNotice]=useState('')
  const nights=(Date.parse(end)-Date.parse(start))/86400000
  const valid=start>=today && nights>0
  const total=item.amount*nights
  const overlaps=(s:Stay)=>s.start<end && s.end>start
  function save(next:Stay[],message:string){
    try {
      localStorage.setItem(key,JSON.stringify(next))
      setStays(next)
      setNotice(message)
    } catch {setNotice('Browser storage unavailable. Reservation changes could not be saved.')}
  }
  return <>
    <form className="stay-form" onSubmit={e=>{
      e.preventDefault()
      const current=readStays(key)
      if(!valid||current.some(overlaps)){setStays(current);setNotice('Choose other dates.');return}
      save([...current,{id:Date.now().toString(36).toUpperCase(),start,end,guests,total}],'Demo reservation confirmed.')
    }}>
      <label>Check-in<input required type="date" min={today} value={start} onChange={e=>{
        const date=e.target.value
        setStart(date)
        if(date && end<=date)setEnd(dateAfter(date))
        setNotice('')
      }}/></label>
      <label>Check-out<input required type="date" min={start?dateAfter(start):today} value={end} onChange={e=>{setEnd(e.target.value);setNotice('')}}/></label>
      <label>One room<select value={guests} onChange={e=>setGuests(Number(e.target.value))}><option value="1">1 guest</option><option value="2">2 guests</option></select></label>
      {valid && <strong>{nights} {nights===1?'night':'nights'} · {money(item.country,total)} total</strong>}
      <button className="button primary" disabled={!valid||stays.some(overlaps)}>{valid && stays.some(overlaps)?'Already reserved for these dates':'Reserve demo room'}</button>
      <small>No payment. This demo saves reservations on this device only.</small>
    </form>
    <div role="status">{notice}</div>
    {stays.map(s=><section key={s.id} className="stay-record">
      <b>Reservation #{s.id}</b>
      <p>{s.start} → {s.end}</p><p>{s.guests} guest(s) · {money(item.country,s.total)}</p>
      <button className="button secondary" onClick={()=>{
        if(window.confirm('Cancel reservation #'+s.id+'?')) save(readStays(key).filter(x=>x.id!==s.id),'Reservation cancelled.')
      }}>Cancel reservation</button>
    </section>)}
  </>
}

export function Details({item,onBook,booked}:{item:Listing;onBook:()=>void;booked:boolean}){
  const [media,setMedia]=useState(0)
  const video=item.videos[media-item.photos.length]
  const hotel=item.type==='Hotel'
  const base='/marketplace/listing/'+item.id
  return <div className="listing-view">
    <div>
      <div className="listing-media">
        {video?<video key={video.src} controls playsInline autoPlay muted aria-label={video.title} src={video.src}/>:
          <img src={item.photos[media]} alt={item.unit+' · photo '+(media+1)}/>}
      </div>
      <div className="listing-thumbs">
        {item.photos.map((url,i)=><button key={url} aria-pressed={media===i} onClick={()=>setMedia(i)}><img src={url} alt={'Photo '+(i+1)}/></button>)}
        {item.videos.map((v,i)=><button key={v.src} aria-pressed={video===v} onClick={()=>setMedia(item.photos.length+i)}><Play size={16}/>{v.title}</button>)}
      </div>
      <small>Illustrative photos and sample media</small>
      <h2>About this {item.type.toLowerCase()}</h2>
      <p>{item.summary}</p>
      <p>{item.size} {item.bedrooms>0 && ' · '+item.bedrooms+' bedroom'+(item.bedrooms>1?'s':'')} {hotel && ' · Up to 2 guests'}</p>
      <h2>Features</h2>
      <div className="listing-amenities">{item.amenities.map(a=><span key={a}><Check size={16}/>{a}</span>)}</div>
      {hotel && <p>Check-in from 3 pm · Check-out by 11 am local time</p>}
    </div>
    <aside>
      <small>{hotel?'Hotel stay':item.type+' for '+item.intent.toLowerCase()}</small>
      <h2>{item.price}</h2>
      <p><MapPin size={15}/> {item.building.location} · {item.country}</p>
      {hotel?<Reservation item={item}/>:<>
        <button className="button primary" onClick={onBook}><CalendarDays size={17}/> Book viewing</button>
        {booked && <p role="status">Viewing requested in the demo.</p>}
        {item.building.floors>0 && <Link className="button secondary" to={base+'/tour'}>Virtual tour preview</Link>}
        {item.intent==='Rent' && <Link className="button secondary" to={base+'/deal'}>Preview secure deal</Link>}
      </>}
    </aside>
  </div>
}

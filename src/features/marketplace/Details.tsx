import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Play, MapPin, Wifi, Coffee, Car, Wind, CookingPot, ConciergeBell } from 'lucide-react'
import { type Listing } from './catalog'

import { RequestCard } from './requests/RequestCard'
import { OrderCard } from './OrderCard'
import type { MarketItem } from './channel'
const icons:Record<string,typeof Check>={'Wi-Fi':Wifi,Breakfast:Coffee,Parking:Car,'Air conditioning':Wind,'Fitted kitchen':CookingPot,'24-hour reception':ConciergeBell}
export function Details({item}:{item:Listing}){
  const [media,setMedia]=useState(0)
  const video=item.videos[media-item.photos.length]
  const hotel=item.type==='Hotel'
  const base='/marketplace/listing/'+item.id
  return <div className="listing-view">
    <div className="listing-gallery">
      <div className="listing-media">
        {video?<video key={video.src} controls playsInline autoPlay muted aria-label={video.title} src={video.src}/>:
          <img src={item.photos[media]} alt={item.unit+' · photo '+(media+1)}/>}
      </div>
      <div className="listing-thumbs">
        {item.photos.map((url,i)=><button key={url} aria-pressed={media===i} onClick={()=>setMedia(i)}><img src={url} alt={'Photo '+(i+1)}/></button>)}
        {item.videos.map((v,i)=><button key={v.src} aria-pressed={video===v} onClick={()=>setMedia(item.photos.length+i)}><Play size={16}/>{v.title}</button>)}
      </div>
      <small>Illustrative photos and sample media</small>
    </div>
    <div className="listing-description">
      <h2>About this {item.type.toLowerCase()}</h2>
      <p>{item.summary}</p>
      <p>{item.size} {item.bedrooms>0 && ' · '+item.bedrooms+' bedroom'+(item.bedrooms>1?'s':'')} {hotel && ' · Up to 2 guests'}</p>
      <h2>What this place offers</h2>
      <div className="listing-amenities">{item.amenities.map(a=>{const Icon=icons[a]||Check;return <span key={a}><Icon size={21}/>{a}</span>})}</div>
      {hotel && <p>Check-in from 3 pm · Check-out by 11 am local time</p>}
    </div>
    <aside>
      <small>{hotel?'Hotel stay':item.type+' for '+item.intent.toLowerCase()}</small>
      {(item as MarketItem).channel?<OrderCard item={item}/>:<RequestCard item={item}/>}
      {item.type==='Flat' && item.intent==='Sale' && <Link className="button secondary" to={'/invest?project='+item.id}>Explore investment plans</Link>}
      <p><MapPin size={15}/> {item.building.location} · {item.country}</p>
      {!hotel&&item.building.floors>0&&<Link className="button secondary" to={base+'/tour'}>Virtual tour preview</Link>}
    </aside>
  </div>
}

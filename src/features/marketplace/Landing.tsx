import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, Download, Heart, Images, MapPin, Search, Building2, Trees, Store, LayoutGrid, BriefcaseBusiness, House, Hotel, SlidersHorizontal } from 'lucide-react'
import { listings, currencies, groups, type Listing } from './catalog'
import { openFor, publicListings, type MarketItem } from './channel'
import { Dialog } from '../../shared/ui/Dialog'
import { Features } from '../../app/Features'
import { service } from './requests/api'
import { dateAfter, localToday } from './availability'
import './landing.css'
import './order.css'

const categories = [['All properties',LayoutGrid],['Flat',Building2],['House',House],['Hotel',Hotel],['Land',Trees],['Shop',Store],['Office',BriefcaseBusiness]] as const

function Poster({item, close}:{item:Listing; close:()=>void}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [contact,setContact] = useState('')
  const [ready,setReady] = useState(false)
  useEffect(()=>{
    const photo = new Image()
    photo.onload = ()=>{
      const ctx = canvas.current?.getContext('2d')
      if (!ctx) return
      ctx.fillStyle='#123e34'
      ctx.fillRect(0,0,1080,1350)
      const scale = Math.max(1080/photo.width,720/photo.height)
      ctx.drawImage(photo,(1080-photo.width*scale)/2,360-photo.height*scale/2,photo.width*scale,photo.height*scale)
      function line(text:string,y:number,font:string,color='#fff'){
        if (!ctx) return
        ctx.font=font
        ctx.fillStyle=color
        ctx.fillText(text,65,y,950)
      }
      line((item.intent==='Stay'?'Hotel stay':item.type+' for '+item.intent).toUpperCase(),812,'bold 36px sans-serif','#dcfc96')
      line(item.unit,930,'80px Georgia')
      line(item.building.location+'   /   '+item.size,1010,'40px sans-serif')
      line(item.price,1130,'bold 68px sans-serif','#dcfc96')
      line(contact || 'Qynesis Properties',1240,'40px sans-serif')
      line('QYNESIS    /    SAMPLE LISTING',1310,'24px sans-serif')
      setReady(true)
    }
    photo.src=item.photo
    return ()=>{photo.onload=null}
  },[item,contact])
  function download(){
    const a=document.createElement('a')
    a.href=canvas.current!.toDataURL('image/png')
    a.download=item.id+'-poster.png'
    a.click()
  }
  return <Dialog title="Marketing poster" onClose={close}><div className="stack-form">
    <canvas className="estate-poster" ref={canvas} width="1080" height="1350" aria-label={item.unit+' poster'}/>
    <label>Contact line (optional)<input maxLength={54} placeholder="Agent name and phone number" value={contact} onChange={e=>{setReady(false);setContact(e.target.value)}}/></label>
    <button className="button primary" disabled={!ready} onClick={download}><Download size={17}/> Download PNG · 1080 × 1350</button>
  </div></Dialog>
}

export function Landing({workspace}:{workspace:string}){
  const [params,setParams]=useSearchParams()
  const [poster,setPoster]=useState<Listing>()
  const results=useRef<HTMLElement>(null)
  const [saved,setSaved]=useState<string[]>(()=>{
    try {const ids=JSON.parse(localStorage.getItem('qynesis.favorites') || '[]');return Array.isArray(ids)?ids:[]} catch{return []}
  })
  function favorite(id:string){
    const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id]
    setSaved(next)
    try {localStorage.setItem('qynesis.favorites',JSON.stringify(next))} catch { /* Keep session favorites. */ }
  }
  const type=params.get('type') || 'All properties'
  const intent=params.get('intent') || ''
  const query=params.get('q') || ''
  const country=params.get('country') || ''
  const arrival=params.get('in') || ''
  const departure=params.get('out') || ''
  const datesSelected=intent==='Stay' && !!(arrival || departure)
  const validDates=departure>arrival && Number.isFinite(Date.parse(arrival)) && Number.isFinite(Date.parse(departure))
  const beds=Number(params.get('beds'))
  const amenity=params.get('amenity') || ''
  const currency=currencies[country]
  const budget=Boolean(currency && intent)
  const [expanded,setExpanded]=useState(['beds','amenity','min','max','sort','video'].some(key=>params.has(key)))
  const favorites=params.has('saved')
  function filter(key:string,value:string){
    const next=new URLSearchParams(params)
    if(key==='country'||key==='intent') {
      for(const field of ['min','max','sort']) next.delete(field)
    }
    if (key==='type' && intent==='Stay' && value!=='Hotel') next.delete('intent')
    if (key==='type' && value==='Hotel' && intent!=='Stay') {
      next.set('intent','Stay')
      for(const field of ['min','max','sort']) next.delete(field)
    }
    if (key==='intent' && (value==='Stay'||type==='Hotel')) next.delete('type')
    if(key==='in' && value && departure<=value) next.set('out',dateAfter(value))
    if (key==='intent' && value!=='Stay' || key==='type' && value!=='Hotel') {
      next.delete('in')
      next.delete('out')
    }
    if(value) next.set(key,value)
    else next.delete(key)
    setParams(next,{replace:true})
  }
  function browse(){
    results.current?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  const [blocked,setBlocked]=useState<string[]>([])
  useEffect(()=>{
    let live=true
    if(datesSelected&&validDates)service({action:'availability',start:arrival,end:departure}).then(r=>r.json()).then(d=>{if(live)setBlocked(d.blocked)}).catch(()=>{if(live)setBlocked([])})
    return ()=>{live=false}
  },[datesSelected,validDates,arrival,departure])
  // Listings published by hotel and property ERPs on Qynesis appear next to the sample catalogue.
  const all:MarketItem[]=[...listings,...publicListings()]
  const matches=all.filter(l=>(!datesSelected || (validDates && arrival>=localToday(l.country) && !blocked.includes(l.id) && openFor(l,arrival,departure))) &&
    (!country||l.country===country) && (!beds || l.bedrooms>=beds) &&
    (!params.has('video')||l.videos.length>0) && (!amenity||l.amenities.includes(amenity)) &&
    (!budget || (l.amount>=Number(params.get('min')) && (!params.get('max')||l.amount<=Number(params.get('max'))))) &&
    (!favorites || saved.includes(l.id)) && (type==='All properties'||type===l.type) && (!intent||intent===l.intent) &&
    query.trim().toLowerCase().split(/\s+/).every(word=>[l.unit,l.building.name,l.building.location,l.type,l.intent,l.country].join(' ').toLowerCase().includes(word)))
  if(budget && params.get('sort')) matches.sort((a,b)=>(a.amount-b.amount)*(params.get('sort')==='high'?-1:1))
  return <main className="estate">
    <header>
      <Link className="estate-logo" to="/marketplace"><House size={25} strokeWidth={2.4}/>Qynesis</Link>
      <Features/>
      <Link className="rq-entry" to="/requests">Requests</Link>
      <Link className="invest-entry" to="/invest">Invest <ArrowUpRight size={15}/></Link>
      <button className="estate-saved" aria-pressed={favorites} onClick={()=>{filter('saved',favorites?'':'1');browse()}}><Heart size={18} fill={favorites?'currentColor':'none'}/> Saved ({saved.length})</button>
      <Link className="estate-work" to={workspace}>{workspace==='/demo'?'Accounts':'Workspace'}<ArrowUpRight size={17}/></Link>
    </header>
    <div className="erp-invite">Manage a hotel or property? <Link to="/signup">Sign up for ERP <ArrowUpRight size={14}/></Link></div>
    <section className="estate-hero" style={{['--scene' as string]:country==='UAE'?'url(/region-0.webp)':country==='Saudi Arabia'?'url(/region-2.webp)':'url(/estate-0.webp)'}}>
      <div className="estate-kicker">Bangladesh · UAE · Saudi Arabia</div>
      <h1>Find your place<br/><em>{country ? 'in '+(country==='UAE'?'the UAE':country)+'.' : 'or your next stay.'}</em></h1>
      <p>Explore homes, land, shops and hotels across three markets.</p>
      <form onSubmit={e=>{e.preventDefault();browse()}}>
        <label><span>Market</span><select value={country} onChange={e=>filter('country',e.target.value)}><option value="">All countries</option>{Object.keys(currencies).map(c=><option key={c}>{c}</option>)}</select></label>
        <label><span>Location</span><input type="search" placeholder="City or area" value={query} onChange={e=>filter('q',e.target.value)}/></label>
        <label><span>Looking to</span><select value={intent} onChange={e=>filter('intent',e.target.value)}><option value="">Any deal</option><option value="Sale">Buy</option><option>Rent</option><option>Lease</option><option value="Stay">Hotel stay</option></select></label>
        <label><span>Property type</span><select value={type} onChange={e=>filter('type',e.target.value)}>{categories.map(([name])=><option key={name}>{name}</option>)}</select></label>
        <button><Search size={19}/> Search</button>
      </form>
    </section>
    <section className="estate-results" ref={results}>
      <div className="estate-heading"><h2>{favorites?'Saved properties':'Explore properties'}</h2><small aria-live="polite">{matches.length} sample {matches.length===1?'listing':'listings'}</small></div>
      <div className="market-modes">{['','Rent','Sale','Lease','Stay'].map(mode=><button key={mode} aria-pressed={intent===mode} onClick={()=>filter('intent',mode)}>{mode==='Stay'?'Hotels':mode==='Sale'?'Buy':mode||'Discover'}</button>)}</div>
      <div className="estate-tabs">{categories.map(([name,Icon])=><button key={name} aria-pressed={type===name} onClick={()=>filter('type',name)}><Icon size={17}/>{name}</button>)}
      <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><SlidersHorizontal size={16}/>Filters</button>
      {!!params.size && <button onClick={()=>setParams({})}>Clear filters</button>}</div>
      {intent==='Stay' && <div className="market-filters stay-search">
        <label>Check-in<input type="date" min={localToday(country||'Saudi Arabia')} value={arrival} onChange={e=>filter('in',e.target.value)}/></label>
        <label>Check-out<input type="date" min={arrival && Number.isFinite(Date.parse(arrival)) ? dateAfter(arrival) : localToday(country||'Saudi Arabia')} value={departure} onChange={e=>filter('out',e.target.value)}/></label>
        <small>{datesSelected && !validDates?'Select a check-out after check-in.':'One room · Up to two guests · Provider confirmation required'}</small>
      </div>}
      {expanded && <div className="market-filters">
        <label>Bedrooms<select value={beds} onChange={e=>filter('beds',e.target.value)}><option value="0">Any</option>{[1,2,3,4].map(n=><option key={n} value={n}>{n}+</option>)}</select></label>
        <label>Amenity<select value={amenity} onChange={e=>filter('amenity',e.target.value)}><option value="">All amenities</option>{Array.from(new Set(all.flatMap(l=>l.amenities))).map(a=><option key={a}>{a}</option>)}</select></label>
        <label><input type="checkbox" checked={params.has('video')} onChange={e=>filter('video',e.target.checked?'1':'')}/> Video available</label>
        {budget ? <>
          {['min','max'].map(key=><label key={key}>{key==='min'?'Min':'Max'} {currency} {intent==='Stay'?'/ night':intent==='Lease'?'/ year':intent==='Rent'?'/ month':''}<input type="number" min="0" value={params.get(key)||''} placeholder="Any" onChange={e=>filter(key,e.target.value)}/></label>)}
          <label>Price within section<select value={params.get('sort')||''} onChange={e=>filter('sort',e.target.value)}><option value="">Featured</option><option value="low">Lowest first</option><option value="high">Highest first</option></select></label>
        </> : <small>Select a market and deal to filter by local price.</small>}
      </div>}
      {groups.map(group=>{
        const items=matches.filter(l=>l.group===group)
        if (!items.length) return null
        return <section className="market-group" key={group}><h3>{group} <small>{items.length}</small></h3>
      <div className="estate-grid">{items.map(item=>{
        const liked=saved.includes(item.id)
        return <article key={item.id}>
          <Link state={{back:'/marketplace?'+params.toString()}} to={'/marketplace/listing/'+item.id+(datesSelected && validDates?'?in='+arrival+'&out='+departure:'')}>
            <div className="estate-photo"><img src={item.photo} alt={item.unit} loading="lazy"/><span>{item.intent==='Stay'?'Hotel stay':'For '+item.intent.toLowerCase()}</span>{item.channel&&<em className="estate-direct">Direct · {item.channel.org}</em>}{!!item.videos.length && <small>▶ Video</small>}</div>
            <h3>{item.unit}</h3><p><MapPin size={15}/>{item.building.location} · {item.country}</p>
            <p>{item.type} · {item.size}{item.bedrooms>0 && ' · '+item.bedrooms+' BR'}</p>
          </Link>
          <button className="estate-like" aria-label={'Save '+item.unit} aria-pressed={liked} onClick={()=>favorite(item.id)}><Heart size={18} fill={liked?'currentColor':'none'}/></button>
          <div className="estate-price"><strong>{item.price}</strong><button onClick={()=>setPoster(item)}><Images size={16}/>Poster</button></div>
        </article>
      })}</div></section>})}
      {!matches.length && <p>{datesSelected?'No rooms available for these dates and filters. Try a different stay.':favorites && !saved.length?'Tap the heart on a listing to save it here.':'No matches. Try another area or clear the filters.'}</p>}
    </section>
    <footer>Qynesis Properties · Demo marketplace with illustrative photos and sample prices.</footer>
    {poster && <Poster item={poster} close={()=>setPoster(undefined)}/>}
  </main>
}

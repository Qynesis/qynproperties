import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, RotateCw } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import type { Screen } from '../../app/navigation'
import { Dialog } from '../../shared/ui/Dialog'
import { Badge, Brand, EmptyState, PageHeading } from '../../shared/ui/Primitives'
import { Landing } from './Landing'
import { listings } from './catalog'
import { Details } from './Details'
import { BuildingCanvas } from '../digital-twin/BuildingCanvas'
import { readPlatformSettings } from '../platform/platformSettings'
import { useSession } from '../session/session'

const dealSteps = [
  ['Identity review', 'A sample applicant identity has been added for review.'],
  ['Property report', 'Review the sample property report, including the unit information and tenancy details.'],
  ['Lease terms', 'Review the sample monthly rent, lease duration, and refundable deposit.'],
  ['Escrow preview', 'See how the sample deposit would be held until handover.'],
  ['Signature preview', 'Review the sample signature step.'],
  ['Move-in & release', 'Review the handover checklist and sample deposit release.'],
]

export default function Marketplace({ screen }: { screen: Screen }) {
  const { account } = useSession()
  const back=useLocation().state?.back
  const { id } = useParams()
  const [rotation, setRotation] = useState(0)
  const [booking, setBooking] = useState(false)
  const [booked, setBooked] = useState(false)
  const [step, setStep] = useState(0)
  const listing = listings.find((item) => item.id === id)
  const enabled = readPlatformSettings().publicListings
  const basePath = '/marketplace/listing/' + id

  function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBooking(false)
    setBooked(true)
  }

  if (enabled && screen.key === "marketplace") return <Landing workspace={account.area === "public" ? "/demo" : account.home} />

  return <main className="market-page">
    <header className="standalone-header"><Link to="/marketplace"><Brand /></Link><Link className="button secondary" to={account.area === 'public' ? '/demo' : account.home}>{account.area === 'public' ? 'Demo accounts' : 'Go to workspace'} <ArrowRight size={16} /></Link></header>
    {!enabled ? <EmptyState title="Marketplace is paused" description="The App Owner has paused public listings for this demo." /> : !listing ? <EmptyState title="Listing unavailable" description="Return to the marketplace to see available demo properties." /> : <div className="feature-page">
      <Link className="text-link" to={back || "/marketplace"}><ArrowLeft size={15} /> Back to listings</Link>
      <PageHeading title={screen.key === 'listing' ? listing.unit : screen.title} description={listing.building.location + ' · ' + listing.country} />
      {screen.key === 'listing' ? <Details item={listing} booked={booked} onBook={()=>{setBooking(true);setBooked(false)}}/> : screen.key === 'deal' ? <section className="card feature-card narrow"><Badge tone="success">Demo transaction</Badge>{step < dealSteps.length ? <><p className="muted">Step {step + 1} of {dealSteps.length}</p><h2>{dealSteps[step]?.[0]}</h2><p>{dealSteps[step]?.[1]}</p><div className="related-links"><button className="button secondary" disabled={!step} onClick={() => setStep(step - 1)}>Previous</button><button className="button primary" onClick={() => setStep(step + 1)}>{step === dealSteps.length - 1 ? 'Complete preview' : 'Continue'} <ArrowRight size={16} /></button></div></> : <><h2>Deal preview complete</h2><Link className="text-link" to={basePath}>Back to unit <ArrowRight size={16} /></Link></>}</section> :
        <div className="feature-grid"><section className="card feature-card">{screen.key !== "tour" || !listing.building.floors ? <img className="estate-detail" src={listing.photo} alt={listing.unit}/> : <div className="twin-scene large-scene"><BuildingCanvas floors={listing.building.floors} rotation={rotation} /></div>}{screen.key === 'tour' && <button className="button secondary" onClick={() => setRotation(rotation + 1)}><RotateCw size={16} /> Rotate building preview</button>}</section>
          <section className="card feature-card"><Badge tone="success">For {listing.intent.toLowerCase()}</Badge><h2>{listing.price}</h2><p>{listing.summary}</p><p className="text-link"><MapPin size={16} /> {listing.building.location} · {listing.size}</p><div className="related-links">{screen.key !== 'tour' && listing.building.floors > 0 && <Link className="button secondary" to={basePath + '/tour'}>Virtual tour preview</Link>}<button className="button primary" onClick={() => { setBooking(true); setBooked(false) }}><CalendarDays size={16} /> Book viewing</button>{listing.intent === 'Rent' && <Link className="button secondary" to={basePath + '/deal'}>Preview secure deal <ArrowRight size={15} /></Link>}</div>{booked && <p className="inline-notice" role="status">Viewing request submitted in the demo.</p>}</section></div>}
    </div>}
    {booking && <Dialog title="Book a demo viewing" onClose={() => setBooking(false)}><form className="stack-form" onSubmit={book}><label>Your name<input autoFocus required maxLength={80} /></label><label>Preferred date<input type="date" min={new Date().toLocaleDateString('sv-SE')} required /></label><button className="button primary">Request viewing</button></form></Dialog>}
  </main>
}

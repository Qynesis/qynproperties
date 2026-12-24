import { useState } from 'react'
import { ArrowLeft, ArrowRight, MapPin, RotateCw } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import type { Screen } from '../../app/navigation'
import { RequestCard } from './requests/RequestCard'
import { Badge, Brand, EmptyState } from '../../shared/ui/Primitives'
import { Landing } from './Landing'
import { listings } from './catalog'
import { Details } from './Details'
import { OrderCard } from './OrderCard'
import { publicListings, type MarketItem } from './channel'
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
  const [step, setStep] = useState(0)
  const listing: MarketItem | undefined = listings.find((item) => item.id === id) ?? (id?.startsWith('ch-') ? publicListings().find((item) => item.id === id) : undefined)
  const enabled = readPlatformSettings().publicListings
  const basePath = '/marketplace/listing/' + id

  if (enabled && screen.key === "marketplace") return <Landing workspace={account.area === "public" ? "/demo" : account.home} />

  return <main className="market-page">
    <header className="standalone-header"><Link to="/marketplace"><Brand /></Link><Link to="/requests">Requests</Link><Link className="button secondary" to={account.area === 'public' ? '/demo' : account.home}>{account.area === 'public' ? 'Demo accounts' : 'Go to workspace'} <ArrowRight size={16} /></Link></header>
    {!enabled ? <EmptyState title="Marketplace is paused" description="The App Owner has paused public listings for this demo." /> : !listing ? <EmptyState title="Listing unavailable" description="Return to the marketplace to see available demo properties." /> : <div className="feature-page">
      <Link className="text-link" to={back || "/marketplace"}><ArrowLeft size={15} /> Back to listings</Link>
      <div className="market-title"><h1>{screen.key === 'listing' ? listing.unit : screen.title}</h1><p><MapPin size={15}/> {listing.building.location} · {listing.country}</p></div>
      {screen.key === 'listing' ? <Details item={listing}/> : screen.key === 'deal' ? <section className="card feature-card narrow"><Badge tone="success">Demo transaction</Badge>{step < dealSteps.length ? <><p className="muted">Step {step + 1} of {dealSteps.length}</p><h2>{dealSteps[step]?.[0]}</h2><p>{dealSteps[step]?.[1]}</p><div className="related-links"><button className="button secondary" disabled={!step} onClick={() => setStep(step - 1)}>Previous</button><button className="button primary" onClick={() => setStep(step + 1)}>{step === dealSteps.length - 1 ? 'Complete preview' : 'Continue'} <ArrowRight size={16} /></button></div></> : <><h2>Deal preview complete</h2><Link className="text-link" to={basePath}>Back to unit <ArrowRight size={16} /></Link></>}</section> :
        <div className="feature-grid"><section className="card feature-card">{screen.key !== "tour" || !listing.building.floors ? <img className="estate-detail" src={listing.photo} alt={listing.unit}/> : <div className="twin-scene large-scene"><BuildingCanvas floors={listing.building.floors} rotation={rotation} /></div>}{screen.key === 'tour' && <button className="button secondary" onClick={() => setRotation(rotation + 1)}><RotateCw size={16} /> Rotate building preview</button>}</section>
          <section className="card feature-card"><Badge tone="success">For {listing.intent.toLowerCase()}</Badge><h2>{listing.price}</h2><p>{listing.summary}</p><p className="text-link"><MapPin size={16} /> {listing.building.location} · {listing.size}</p><div className="related-links">{screen.key !== 'tour' && listing.building.floors > 0 && <Link className="button secondary" to={basePath + '/tour'}>Virtual tour preview</Link>}</div>{listing.channel ? <OrderCard item={listing}/> : <RequestCard item={listing}/>}</section></div>}
    </div>}
  </main>
}

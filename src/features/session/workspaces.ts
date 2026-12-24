import type { HotelClass } from '../hotel/classes'
import { readLocal } from '../../shared/lib/storage'
import { accounts, type Account } from './accounts'

export const countries = {
  US: { name: 'United States', currency: 'USD', phone: '+1', zones: ['America/New_York','America/Chicago','America/Denver','America/Phoenix','America/Los_Angeles','America/Anchorage','Pacific/Honolulu'] },
  UAE: { name: 'United Arab Emirates', currency: 'AED', phone: '+971', zones: ['Asia/Dubai'] },
  SA: { name: 'Saudi Arabia', currency: 'SAR', phone: '+966', zones: ['Asia/Riyadh'] },
  BD: { name: 'Bangladesh', currency: 'BDT', phone: '+880', zones: ['Asia/Dhaka'] },
}
export type Country = keyof typeof countries
export type Workspace = {
  tier?: HotelClass
  id: string
  organization: string
  service: 'hotel' | 'property'
  country: Country
  zone: string
  name: string
  email: string
}

export function workspaceAccount(profile: Workspace): Account {
  const hotel = profile.service === 'hotel'
  return {
    ...profile, workspace: profile, area: 'workspace', canEdit: true,
    role: hotel ? 'Hotel manager' : 'Property manager',
    home: hotel ? '/hotel' : '/dashboard',
    access: hotel ? ['hospitality','maintenance','invoices'] : ['*'],
  }
}

export function workspaces() {
  return readLocal('workspaces', [], (v): v is Workspace[] => Array.isArray(v) && v.every(p =>
    p && typeof p.id === 'string' && p.id.startsWith('erp-') &&
    ['property','hotel'].includes(p.service) && Object.hasOwn(countries,p.country) &&
    countries[p.country as Country].zones.includes(p.zone) &&
    [p.name,p.email,p.organization].every(s => typeof s === 'string' && s.trim())))
}

export function register(profile: Workspace) {
  const saved = workspaces()
  if (profile.email === hotelAdminEmail || [...accounts,...hotelDemos,...saved].some(a => a.email === profile.email)) throw Error('Email already registered. Open Accounts to continue.')
  localStorage.setItem('qynesis:workspaces', JSON.stringify([...saved,profile]))
}

function demoHotel(country: Country, organization: string, name: string): Workspace {
  const id = 'hotel-' + country.toLowerCase()
  return { id, organization, service: 'hotel', country, zone: countries[country].zones[0]!,
    name, email: id + '@demo.qynesis.test' }
}

export const hotelDemos = [
  demoHotel('BD','Dhaka Garden Hotel','Nadia Rahman'),
  demoHotel('UAE','Dubai Creek House','Layla Mansour'),
  demoHotel('SA','Riyadh Palm Suites','Omar Saleh'),
  demoHotel('US','Hudson House NYC','Jamie Miller'),
]

export const hotelPortfolio = () => [...hotelDemos, ...workspaces().filter(w=>w.service==='hotel')]
export const hotelAdminEmail = 'hotel-admin@demo.qynesis.test'
export function hotelAdmin(profile = hotelDemos[0]!): Account {
  return {...workspaceAccount(profile), id:'hotel-admin:'+profile.id, name:'Samira Khan',
    role:'Hotel Superadmin', email:hotelAdminEmail, home:'/hotel/admin',
    access:['hospitality','maintenance','invoices','hotel-admin']}
}

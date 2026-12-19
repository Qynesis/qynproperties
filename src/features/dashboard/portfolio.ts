export const buildings = [
  { id: 'greenfield', name: 'Greenfield Business Park', location: 'Gulshan, Dhaka', type: 'Commercial', units: 96, occupied: 85, rent: 1840000, floors: 8 },
  { id: 'dhanmondi', name: 'Dhanmondi Residences', location: 'Dhanmondi, Dhaka', type: 'Residential', units: 84, occupied: 80, rent: 1220000, floors: 7 },
  { id: 'nexus', name: 'Nexus Shopping Mall', location: 'Banani, Dhaka', type: 'Retail', units: 68, occupied: 64, rent: 1180000, floors: 5 },
] as const

export type Building = (typeof buildings)[number]
export const money = (amount: number) => '৳' + new Intl.NumberFormat('en-BD').format(amount)

export const activities = [
  { title: 'Rent payment received', detail: 'Nadia Rahman · Unit A-402', time: 'Today, 10:42 AM', status: 'Completed', type: 'payment', note: 'December rent of ৳42,000 was posted to the Unit A-402 invoice.' },
  { title: 'Maintenance request submitted', detail: 'Greenfield Business Park · Level 4', time: 'Today, 9:18 AM', status: 'Open', type: 'maintenance', note: 'The tenant reported reduced cooling on Level 4. The facilities team is reviewing the request.' },
  { title: 'Lease renewal due', detail: 'Studio North · Suite B-203', time: 'Yesterday, 4:30 PM', status: 'Upcoming', type: 'lease', note: 'Studio North is due to renew its commercial lease on 28 December 2026.' },
] as const

export const portfolioMetrics = {
  'Dec 2026': { rent: 4240000, occupancy: 92.3, units: 248, occupied: 229, work: 14 },
  'Nov 2026': { rent: 3760000, occupancy: 90.2, units: 248, occupied: 224, work: 18 },
  'Oct 2026': { rent: 3480000, occupancy: 89.1, units: 248, occupied: 221, work: 17 },
} as const

export type Period = keyof typeof portfolioMetrics

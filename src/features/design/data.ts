// Dummy data for the Rahman Properties demo workspace (taken from the design package).
export type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'dark' | 'violet' | 'teal' | 'pink'

export const company = { name: 'Rahman Properties', initials: 'RP', tagline: 'Workspace · isolated tenant', user: 'Farhan', today: 'Saturday, 12 December' }

// ---------- Dashboard ----------
export const dashboardKpis = [
  { label: 'Occupancy', value: '92%', note: '+1.2 pts this month', tone: 'green' as Tone },
  { label: 'Collected · Dec', value: '৳48.2L', note: '86% of ৳56.0L billed', tone: 'neutral' as Tone },
  { label: 'Not paid', value: '৳7.8L', note: '23 invoices · 19 tenants', tone: 'red' as Tone },
  { label: 'Vacant units', value: '31', note: '14 viewings booked', tone: 'neutral' as Tone },
  { label: 'Open work orders', value: '14', note: '3 urgent', tone: 'neutral' as Tone },
]
export const spaceKpis: Record<string, typeof dashboardKpis> = {
  Housing: [
    { label: 'Occupancy', value: '95%', note: '+0.8 pts this month', tone: 'green' }, { label: 'Collected · Dec', value: '৳21.6L', note: '88% of ৳24.5L billed', tone: 'neutral' },
    { label: 'Not paid', value: '৳2.9L', note: '8 invoices · 7 tenants', tone: 'red' }, { label: 'Vacant units', value: '9', note: '6 viewings booked', tone: 'neutral' }, { label: 'Open work orders', value: '6', note: '1 urgent', tone: 'neutral' }],
  Markets: [
    { label: 'Occupancy', value: '89%', note: '+2.1 pts this month', tone: 'green' }, { label: 'Collected · Dec', value: '৳14.9L', note: '83% of ৳18.0L billed', tone: 'neutral' },
    { label: 'Not paid', value: '৳3.6L', note: '12 invoices · 9 tenants', tone: 'red' }, { label: 'Vacant units', value: '11', note: '5 viewings booked', tone: 'neutral' }, { label: 'Open work orders', value: '5', note: '2 urgent', tone: 'neutral' }],
  Offices: [
    { label: 'Occupancy', value: '91%', note: '−0.4 pts this month', tone: 'red' }, { label: 'Collected · Dec', value: '৳11.7L', note: '87% of ৳13.5L billed', tone: 'neutral' },
    { label: 'Not paid', value: '৳1.3L', note: '3 invoices · 3 tenants', tone: 'red' }, { label: 'Vacant units', value: '11', note: '3 viewings booked', tone: 'neutral' }, { label: 'Open work orders', value: '3', note: '0 urgent', tone: 'neutral' }],
}

export type Unpaid = { tenant: string; initials: string; unit: string; days: number; amount: number }
export const unpaid: Unpaid[] = [
  { tenant: 'Shapla Electronics', initials: 'SE', unit: 'Plaza 1-B2', days: 37, amount: 34000 },
  { tenant: 'Nabil Shoes', initials: 'NS', unit: 'Plaza 1-C5', days: 21, amount: 26000 },
  { tenant: 'Mim Cosmetics', initials: 'MC', unit: 'Plaza 2-A1', days: 12, amount: 30000 },
  { tenant: 'Nusrat Jahan', initials: 'NJ', unit: 'Tower 7C', days: 7, amount: 46500 },
  { tenant: 'Karim Telecom', initials: 'KT', unit: 'Plaza G-A4', days: 7, amount: 38000 },
  { tenant: 'Rupa Jewellers', initials: 'RJ', unit: 'Plaza G-A2', days: 5, amount: 28000 },
]
export const billedCollected = [
  { month: 'Jul', billed: 52.4, collected: 47.1 }, { month: 'Aug', billed: 53.6, collected: 48.0 }, { month: 'Sep', billed: 54.2, collected: 49.6 },
  { month: 'Oct', billed: 54.9, collected: 47.2 }, { month: 'Nov', billed: 55.6, collected: 50.1 }, { month: 'Dec', billed: 56.0, collected: 48.2 },
]
export const leasesEnding = [
  { unit: '7A', tenant: 'R. Chowdhury', date: '31 Mar', tone: 'neutral' as Tone },
  { unit: 'G-A2', tenant: 'Rupa Jewellers', date: '15 Jan', tone: 'amber' as Tone },
  { unit: '8th fl', tenant: 'Delta Consulting', date: '28 Feb', tone: 'neutral' as Tone },
  { unit: '3B', tenant: 'S. Sultana', date: '5 Jan', tone: 'red' as Tone },
]
export const today = [
  { time: '10:00', title: 'Move-out inspection', where: 'Lakeview A 3D' },
  { time: '12:30', title: 'Viewing · 7C', where: 'Nusrat J. · live video' },
  { time: '15:00', title: 'Lift service', where: 'Lakeview A' },
  { time: '17:00', title: 'Owner call', where: 'M. Rahman · statement' },
]
export const liveBuildings = {
  'Market plaza': { title: 'Central Market Plaza · 80 shops', stats: [['Let', '89%', ''], ['Vacant', '9', 'green'], ['Not paid', '8', 'red'], ['Floors', '4', '']] },
  'Residential tower': { title: 'Lakeview Residence · 96 flats', stats: [['Let', '95%', ''], ['Vacant', '5', 'green'], ['Not paid', '4', 'red'], ['Floors', '12', '']] },
  'Office tower': { title: 'Gulshan Business Tower · 46 suites', stats: [['Let', '91%', ''], ['Vacant', '4', 'green'], ['Not paid', '2', 'red'], ['Floors', '10', '']] },
} as const

// ---------- AI copilot ----------
export const riskList = [
  { name: 'Shapla Electronics', initials: 'SE', reason: 'Paid late 3 months in a row', risk: 82 },
  { name: 'Nabil Shoes', initials: 'NS', reason: 'Sales down after renovation nearby', risk: 61 },
  { name: 'Imran Kabir', initials: 'IK', reason: 'New job · salary date changed', risk: 34 },
]
export const occupancyForecast = [
  { month: 'Oct', value: 91, predicted: false }, { month: 'Nov', value: 92, predicted: false }, { month: 'Dec', value: 92, predicted: false },
  { month: 'Jan', value: 93, predicted: true }, { month: 'Feb', value: 95, predicted: true }, { month: 'Mar', value: 96, predicted: true },
]
export const unpaidShops = [
  { shop: '1-B2', tenant: 'Shapla Electronics', owed: 34000, late: 37, risk: 'High' },
  { shop: 'G-A4', tenant: 'Karim Telecom', owed: 38000, late: 7, risk: 'Low' },
  { shop: '1-C5', tenant: 'Nabil Shoes', owed: 26000, late: 21, risk: 'Medium' },
  { shop: '2-A1', tenant: 'Mim Cosmetics', owed: 30000, late: 12, risk: 'Medium' },
  { shop: 'G-A2', tenant: 'Rupa Jewellers', owed: 28000, late: 5, risk: 'Low' },
  { shop: 'B-07', tenant: 'Ayesha Fashion House', owed: 36000, late: 9, risk: 'Medium' },
]
export const rentSuggestions = [
  { unit: 'Plaza G-A1 (corner)', now: '৳42,000', ai: '৳46,000', up: true, why: '2.1× footfall' },
  { unit: 'Tower 12F', now: '৳52,000', ai: '৳55,000', up: true, why: 'Lake view' },
  { unit: 'Office 5th fl', now: '৳2.2L', ai: '৳1.95L', up: false, why: 'Empty 4 months' },
]
export const predictedRepairs = [
  { asset: 'Lift 2 · Lakeview A', detail: 'Door motor current rising since Nov', status: 'Likely in 3 weeks', tone: 'red' as Tone },
  { asset: 'Generator 1 · Plaza', detail: 'Runs 30% more this month', status: 'Service at 240 h', tone: 'amber' as Tone },
  { asset: 'Water pump · Green Court', detail: '', status: 'Healthy', tone: 'green' as Tone },
]
export const copilotChips = ['Which leases end next month?', 'Draft renewal offers', 'Why did maintenance costs rise?', 'Owner payout summary']

// ---------- Building twin ----------
export const plazaFloors = ['Ground', '1st floor', '2nd floor', '3rd floor']
export const shopNames: [string, string][] = [
  ['Karim Telecom', 'Mobile phones'], ['Shapla Electronics', 'Electronics'], ['Nabil Shoes', 'Footwear'], ['Mim Cosmetics', 'Cosmetics'], ['Rupa Jewellers', 'Jewellery'],
  ['Ayesha Fashion House', 'Clothing'], ['Bismillah Traders', 'Household goods'], ['Dhaka Optics', 'Eyewear'], ['Green Leaf Tea', 'Café'], ['Sonar Bangla Books', 'Books'],
  ['Hasan Watch Co.', 'Watches'], ['Rahima Tailors', 'Tailoring'], ['City Pharma', 'Pharmacy'], ['Mobile Point', 'Mobile phones'], ['Star Bags', 'Bags'],
  ['Prime Sports', 'Sportswear'], ['Kids Corner', 'Toys'], ['Lamia Saree', 'Sarees'], ['Tech Hub', 'Computers'], ['Fresh Juice Bar', 'Café'],
]

// ---------- Floor plans (Central Market Plaza, ground floor stalls) ----------
export type StallStatus = 'Occupied' | 'Vacant' | 'Reserved' | 'Rent overdue' | 'Maintenance'
const stallTone: Record<string, StallStatus> = {
  A01: 'Vacant', A06: 'Vacant', A11: 'Vacant', B10: 'Vacant', B15: 'Vacant', B20: 'Vacant', C05: 'Vacant', C10: 'Vacant',
  A07: 'Rent overdue', A13: 'Rent overdue', B16: 'Rent overdue', B22: 'Rent overdue', C11: 'Rent overdue',
  B07: 'Reserved', C02: 'Reserved', A10: 'Maintenance', B19: 'Maintenance', C14: 'Maintenance',
}
export function stallStatus(id: string, floor: number): StallStatus {
  if (floor === 0) return stallTone[id] ?? 'Occupied'
  const n = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * (floor + 3)
  return n % 13 === 0 ? 'Vacant' : n % 17 === 0 ? 'Rent overdue' : n % 29 === 0 ? 'Reserved' : n % 31 === 0 ? 'Maintenance' : 'Occupied'
}
export const stallRows = [['A', 1, 14], ['B', 1, 14], ['B', 15, 28], ['C', 1, 14]] as const

// ---------- Properties & units ----------
export const propertyKpis = [
  { label: 'Properties', value: '5', note: '3 types · 2 branches', tone: 'neutral' as Tone },
  { label: 'Rentable units', value: '542', note: 'incl. stalls, suites, bays', tone: 'neutral' as Tone },
  { label: 'Occupied', value: '497', note: '92% occupancy', tone: 'green' as Tone },
  { label: 'Vacant · listed', value: '31', note: '14 booked for viewing', tone: 'blue' as Tone },
  { label: 'Portfolio value', value: '৳412 Cr', note: 'Last valued Jun 2026', tone: 'neutral' as Tone },
]
export const portfolio = [
  { name: 'Lakeview Residence', meta: 'Gulshan 2 · 2 buildings', type: 'Residential', tone: 'blue' as Tone, kind: 'tower' },
  { name: 'Central Market Plaza', meta: 'Mirpur Road · 168 stalls', type: 'Market', tone: 'amber' as Tone, kind: 'market' },
  { name: 'Gulshan Business Tower', meta: '46 suites', type: 'Commercial', tone: 'neutral' as Tone, kind: 'office' },
  { name: 'Green Court', meta: 'Dhanmondi · 24 flats', type: 'Residential', tone: 'blue' as Tone, kind: 'home' },
  { name: 'Tongi Warehouse Park', meta: '6 bays', type: 'Industrial', tone: 'neutral' as Tone, kind: 'warehouse' },
]
export type UnitCard = { id: string; status: string; sub: string; tone: Tone }
export const floorUnits: Record<string, UnitCard[]> = {
  'Floor 6': [{ id: '6A', status: 'Occupied', sub: 'M. Hossain', tone: 'neutral' }, { id: '6B', status: 'Occupied', sub: 'T. Akhter', tone: 'neutral' }, { id: '6C', status: 'Available', sub: 'Listed · rent', tone: 'green' }, { id: '6D', status: 'Occupied', sub: 'F. Kabir', tone: 'neutral' }],
  'Floor 7': [{ id: '7A', status: 'Occupied', sub: 'R. Chowdhury', tone: 'neutral' }, { id: '7B', status: 'Reserved', sub: 'Booking until 20 Dec', tone: 'amber' }, { id: '7C', status: 'Available', sub: 'Listed · rent & sale', tone: 'green' }, { id: '7D', status: 'Maintenance', sub: 'WO-318 plumbing', tone: 'neutral' }],
  'Floor 8': [{ id: '8A', status: 'Occupied', sub: 'S. Ahmed', tone: 'neutral' }, { id: '8B', status: 'Occupied', sub: 'N. Islam', tone: 'neutral' }, { id: '8C', status: 'Occupied', sub: 'P. Das', tone: 'neutral' }, { id: '8D', status: 'Reserved', sub: 'Booking until 28 Dec', tone: 'amber' }],
}
export const unitDetail = {
  type: '3-bed apartment', size: '1,850 sq ft', beds: '3 / 3', parking: '1 covered bay (P-22)', rent: '৳85,000 / month', sale: '৳2.6 crore',
  deposit: "2 months' rent", service: '৳6,500 / month', facilities: 'Generator · lift · gas · rooftop garden', views: '214 views this week',
}
export const unitOwners = [
  { name: 'Mizanur Rahman', initials: 'MR', share: 60 }, { name: 'Sabrina Rahman', initials: 'SR', share: 25 }, { name: 'Ahsan Holdings Ltd', initials: 'AH', share: 15 },
]
export const propertyDocs = [
  { name: 'Title deed & mutation.pdf', status: 'Verified', tone: 'green' as Tone },
  { name: 'Building approval (RAJUK).pdf', status: 'v2', tone: 'neutral' as Tone },
  { name: 'Fire licence 2026.pdf', status: 'Expires in 24 days', tone: 'amber' as Tone },
]

// ---------- CRM ----------
export type Lead = { id: string; name: string; need: string; source: string; budget: string; staff: string; note: string; stage: string }
export const stages = [['New leads', 'neutral'], ['Contacted', 'dark'], ['Viewing booked', 'dark'], ['Booking', 'amber'], ['Leased', 'green']] as const
export const stageTotals: Record<string, number> = { 'New leads': 12, Contacted: 8, 'Viewing booked': 6, Booking: 4, Leased: 9 }
export const leads: Lead[] = [
  { id: 'L1', name: 'Farzana Akter', need: '3-bed · Gulshan / Banani', source: 'Website', budget: '≤ ৳90k', staff: 'SH', note: '2h ago', stage: 'New leads' },
  { id: 'L2', name: 'Rakib Hossain', need: 'Shop · ground floor', source: 'Facebook', budget: '≤ ৳40k', staff: 'NB', note: 'Today', stage: 'New leads' },
  { id: 'L3', name: 'Meghna Traders', need: 'Warehouse bay', source: 'Agent', budget: '≤ ৳1.5L', staff: 'SH', note: 'Yesterday', stage: 'New leads' },
  { id: 'L4', name: 'Imran Kabir', need: '2-bed · Dhanmondi', source: 'Referral', budget: '≤ ৳45k', staff: 'NB', note: 'Call back 3pm', stage: 'Contacted' },
  { id: 'L5', name: 'Shirin Sultana', need: 'Studio · Bashundhara', source: 'Website', budget: '≤ ৳35k', staff: 'TA', note: 'Sent brochure', stage: 'Contacted' },
  { id: 'L6', name: 'Nusrat Jahan', need: 'Lakeview B · 7C', source: 'Website', budget: '৳85k', staff: 'SH', note: 'Sat 12:30', stage: 'Viewing booked' },
  { id: 'L7', name: 'Karim Telecom', need: 'Plaza G-14', source: 'Walk-in', budget: '৳38k', staff: 'TA', note: 'Sun 11:00', stage: 'Viewing booked' },
  { id: 'L8', name: 'Delta Consulting', need: 'Tower · 8th floor', source: 'Agent', budget: '৳2.4L', staff: 'SH', note: 'Paid ৳50k · exp 18 Dec', stage: 'Booking' },
  { id: 'L9', name: 'Ayesha Fashion', need: 'Plaza 1-03', source: 'Walk-in', budget: '৳52k', staff: 'NB', note: 'Paid ৳20k', stage: 'Booking' },
  { id: 'L10', name: 'Tanvir Ahmed', need: 'Green Court 3A', source: 'Referral', budget: '৳42k', staff: 'TA', note: 'Signed 1 Dec', stage: 'Leased' },
]
export const crmKpis = [
  { label: 'Leads · December', value: '39', note: '+12 vs November', tone: 'green' as Tone },
  { label: 'Viewings this week', value: '14', note: '6 today and tomorrow', tone: 'neutral' as Tone },
  { label: 'Lead → lease', value: '23%', note: 'Last 90 days', tone: 'neutral' as Tone },
  { label: 'Avg days to lease', value: '11', note: 'Housing 9 · Shops 15', tone: 'neutral' as Tone },
]
export const viewings = [
  { when: 'Sat 12:30', who: 'Nusrat Jahan', unit: 'Lakeview B 7C', staff: 'Staff: Shakil H. · confirmed by SMS', initials: 'SH' },
  { when: 'Sun 11:00', who: 'Karim Telecom', unit: 'Plaza G-14', staff: 'Staff: Tania A. · awaiting confirmation', initials: 'TA' },
  { when: 'Sun 16:00', who: 'Imran Kabir', unit: 'Green Court 5B', staff: 'Staff: Nabil B.', initials: 'NB' },
]
export const bookings = [
  { id: 'BK-0412', unit: 'Tower · 8th floor', paid: 50000, expires: '18 Dec', status: 'Held', tone: 'amber' as Tone },
  { id: 'BK-0411', unit: 'Plaza 1-03', paid: 20000, expires: '15 Dec', status: 'Convert', tone: 'blue' as Tone },
  { id: 'BK-0407', unit: 'Lakeview A 3D', paid: 20000, expires: '—', status: 'Refunded', tone: 'neutral' as Tone },
]

// ---------- Leases ----------
export type Lease = { terms?: import('../leasing/leaseTerms').Terms; id: string; tenant: string; unit: string; rent: number; start: string; end: string; status: string; deposit: number }
export const leaseList: Lease[] = [
  { id: 'LS-0318', tenant: 'Nusrat Jahan', unit: 'Lakeview B 7C', rent: 91500, start: 'Oct 2026', end: 'Sep 2027', status: 'Active', deposit: 170000 },
  { id: 'LS-0322', tenant: 'Shakil Traders', unit: 'Plaza G-08', rent: 30000, start: 'Dec 2026', end: 'Nov 2027', status: 'Pending approval', deposit: 60000 },
  { id: 'LS-0291', tenant: 'Karim Telecom', unit: 'Plaza G-14', rent: 38000, start: 'Feb 2026', end: 'Jan 2027', status: 'Active', deposit: 76000 },
  { id: 'LS-0204', tenant: 'Rahat Islam', unit: 'Lakeview A 3D', rent: 42000, start: 'Jan 2025', end: '15 Dec 2026', status: 'Ending', deposit: 84000 },
  { id: 'LS-0188', tenant: 'Delta Consulting', unit: 'Tower · 8th floor', rent: 240000, start: 'Mar 2025', end: 'Feb 2027', status: 'Active', deposit: 480000 },
  { id: 'LS-0176', tenant: 'Rubina Chowdhury', unit: 'Lakeview B 7A', rent: 91500, start: 'Apr 2024', end: 'Mar 2027', status: 'Active', deposit: 170000 },
  { id: 'LS-0161', tenant: 'Rupa Jewellers', unit: 'Plaza G-A2', rent: 28000, start: 'Jan 2024', end: '15 Jan 2027', status: 'Renewal offered', deposit: 56000 },
  { id: 'LS-0150', tenant: 'S. Sultana', unit: 'Green Court 3B', rent: 40000, start: 'Jan 2025', end: '5 Jan 2027', status: 'Expiring', deposit: 80000 },
]

// ---------- Tenants ----------
export type StatementRow = { date: string; ref: string; debit?: number; credit?: number; deposit?: boolean }
export type Tenant = {
  id: string; name: string; initials: string; unit: string; kind: string; since: string; balance: number; requests: number
  phone: string; email: string; idDoc: string; employer: string; emergency: string; occupants: string; statement: StatementRow[]
}
function std(rent: number, paidDec: number): StatementRow[] {
  const rows: StatementRow[] = [{ date: '1 Oct', ref: 'Security deposit received', credit: rent * 2, deposit: true }]
  ;[['Oct', 'INV-0964', '4 Oct', 'PAY-2210 · bank transfer'], ['Nov', 'INV-1072', '5 Nov', 'PAY-2391 · mobile wallet']].forEach(([m, inv, d, pay]) => {
    rows.push({ date: '1 ' + m, ref: `${inv} · ${m} rent + service`, debit: rent }, { date: d!, ref: pay!, credit: rent })
  })
  rows.push({ date: '1 Dec', ref: 'INV-1184 · Dec rent + service', debit: rent })
  if (paidDec) rows.push({ date: '10 Dec', ref: 'PAY-2577 · bank transfer', credit: paidDec })
  return rows
}
export const tenants: Tenant[] = [
  { id: 't1', name: 'Nusrat Jahan', initials: 'NJ', unit: 'Lakeview B · 7C', kind: 'Individual · tenant since Oct 2026 · portal access on', since: 'Oct 2026', balance: 46500, requests: 1, phone: '+880 17•• ••• 412', email: 'nusrat.j@example.com', idDoc: 'NID ending 7719 · verified', employer: 'Private bank, Gulshan', emergency: 'Rafiq Jahan (father) · +880 18•• ••• 220', occupants: '3 adults · 1 child', statement: std(91500, 45000) },
  { id: 't2', name: 'Karim Telecom', initials: 'KT', unit: 'Plaza G-14 · company', kind: 'Company · tenant since Feb 2026 · portal access on', since: 'Feb 2026', balance: 76000, requests: 0, phone: '+880 19•• ••• 870', email: 'accounts@karimtelecom.example', idDoc: 'Trade licence 2026 · expires in 9 days', employer: '—', emergency: 'Abdul Karim (owner) · +880 17•• ••• 115', occupants: '4 staff', statement: [...std(38000, 0), { date: '5 Nov', ref: 'INV-1088 · late fee + Nov balance', debit: 38000 }] },
  { id: 't3', name: 'Tanvir Ahmed', initials: 'TA', unit: 'Green Court 3A', kind: 'Individual · tenant since Dec 2026 · portal access on', since: 'Dec 2026', balance: 0, requests: 0, phone: '+880 16•• ••• 309', email: 'tanvir.a@example.com', idDoc: 'NID ending 2281 · verified', employer: 'Telecom operator, Banani', emergency: 'Lubna Ahmed (spouse) · +880 17•• ••• 644', occupants: '2 adults', statement: std(42000, 42000) },
  { id: 't4', name: 'Delta Consulting', initials: 'DC', unit: 'Tower · 8th fl · company', kind: 'Company · tenant since Mar 2025 · portal access on', since: 'Mar 2025', balance: 0, requests: 0, phone: '+880 2 •••• 4410', email: 'finance@delta.example', idDoc: 'Incorporation certificate · verified', employer: '—', emergency: 'Office manager · +880 18•• ••• 901', occupants: '38 staff', statement: std(240000, 240000) },
  { id: 't5', name: 'Rubina Chowdhury', initials: 'RC', unit: 'Lakeview B · 7A', kind: 'Individual · tenant since Apr 2024 · portal access on', since: 'Apr 2024', balance: 0, requests: 0, phone: '+880 17•• ••• 553', email: 'rubina.c@example.com', idDoc: 'NID ending 0912 · verified', employer: 'University lecturer', emergency: 'Kamal Chowdhury (brother) · +880 19•• ••• 330', occupants: '2 adults · 2 children', statement: std(91500, 91500) },
  { id: 't6', name: 'Ayesha Fashion House', initials: 'AF', unit: 'Plaza 1-03 · company', kind: 'Company · tenant since Dec 2026 · portal access on', since: 'Dec 2026', balance: 26000, requests: 1, phone: '+880 18•• ••• 778', email: 'ayesha.fashion@example.com', idDoc: 'Trade licence · verified', employer: '—', emergency: 'Ayesha Siddiqa (owner) · +880 17•• ••• 662', occupants: '3 staff', statement: std(52000, 26000) },
]

// ---------- Calendar ----------
export type CalEvent = { day: number; title: string; cat: 'viewing' | 'rent' | 'due' | 'maint' | 'finance' | 'amber' }
export const calendarCats = [['viewing', 'Viewings'], ['rent', 'Rent & billing'], ['due', 'Due & expiries'], ['maint', 'Maintenance & inspections'], ['finance', 'Finance & HR']] as const
export const calEvents: CalEvent[] = [
  { day: 1, title: 'Rent run · 612 invoices', cat: 'rent' }, { day: 5, title: 'Rent due', cat: 'due' }, { day: 10, title: 'Grace ends · late fees', cat: 'amber' },
  { day: 12, title: '12:30 Viewing 7C', cat: 'viewing' }, { day: 12, title: 'Fire drill Plaza', cat: 'maint' }, { day: 13, title: '11:00 Viewing G-14', cat: 'viewing' },
  { day: 14, title: 'Move-out inspection 3D', cat: 'maint' }, { day: 15, title: 'Owner statements', cat: 'finance' }, { day: 18, title: 'Booking BK-0412 expires', cat: 'amber' },
  { day: 20, title: 'Generator service', cat: 'maint' }, { day: 22, title: 'Payroll run', cat: 'finance' }, { day: 24, title: 'Lease ends · 5 units', cat: 'due' },
  { day: 28, title: 'Lift AMC visit', cat: 'maint' }, { day: 31, title: 'Year-end close', cat: 'rent' },
]

// ---------- Invoices ----------
export type Invoice = { id: string; tenant: string; space: string; due: string; total: number; paid: number; status: string; credit?: boolean; overdueDays?: number }
export const invoices: Invoice[] = [
  { id: 'INV-2026-1184', tenant: 'Nusrat Jahan', space: 'Housing · Lakeview 7C', due: '5 Dec', total: 91500, paid: 45000, status: 'Partial' },
  { id: 'INV-2026-1183', tenant: 'Karim Telecom', space: 'Market · Plaza G-14', due: '5 Dec', total: 38000, paid: 0, status: 'Overdue', overdueDays: 7 },
  { id: 'INV-2026-1182', tenant: 'Ayesha Fashion House', space: 'Market · Plaza 1-03', due: '5 Dec', total: 52000, paid: 26000, status: 'Partial' },
  { id: 'INV-2026-1181', tenant: 'Tanvir Ahmed', space: 'Housing · Green Court 3A', due: '1 Dec', total: 42000, paid: 42000, status: 'Paid' },
  { id: 'INV-2026-1180', tenant: 'Delta Consulting', space: 'Office · 8th floor', due: '1 Dec', total: 240000, paid: 0, status: 'Sent' },
  { id: 'INV-2026-1179', tenant: 'Rubina Chowdhury', space: 'Housing · Lakeview 7A', due: '1 Dec', total: 91500, paid: 91500, status: 'Paid' },
  { id: 'CN-2026-0042', tenant: 'Karim Telecom', space: 'Credit note · shutter downtime', due: '—', total: -4000, paid: 0, status: 'Posted', credit: true },
  { id: 'INV-2026-1176', tenant: 'Shapla Electronics', space: 'Market · Plaza B-07', due: '5 Nov', total: 34000, paid: 0, status: 'Overdue', overdueDays: 37 },
]
export const invoiceKpis = [
  { label: 'Billed · December', value: '৳56.0L', note: '612 invoices from 598 leases', tone: 'neutral' as Tone },
  { label: 'Collected', value: '৳48.2L', note: '86% · on track', tone: 'green' as Tone },
  { label: 'Overdue', value: '৳7.8L', note: '23 invoices', tone: 'red' as Tone },
  { label: 'Advance & credits', value: '৳3.1L', note: '41 tenants paid ahead', tone: 'blue' as Tone },
]

// ---------- Accounting ----------
export const accountingKpis = [
  { label: 'Cash & bank', value: '৳2.15 Cr', note: '4 accounts', tone: 'neutral' as Tone },
  { label: 'Receivables', value: '৳7.8L', note: '23 open invoices', tone: 'amber' as Tone },
  { label: 'Payables', value: '৳4.1L', note: '9 vendor bills', tone: 'neutral' as Tone },
  { label: 'Deposits held', value: '৳98.4L', note: 'Liability · not income', tone: 'blue' as Tone },
]
export const journalLines = [
  { account: '1120 Bank — City Bank current', partner: 'Nusrat Jahan', debit: 100000 },
  { account: '1210 Accounts receivable — rent', partner: 'Nusrat Jahan', credit: 46500 },
  { account: '4310 Late fee income', partner: 'Nusrat Jahan', credit: 930 },
  { account: '2150 Tenant advances (liability)', partner: 'Nusrat Jahan', credit: 52570 },
]
export const pnl = [
  ['Rental income', 5280000], ['Service charges', 642000], ['Other income · late fees, parking', 118500],
  ['Maintenance & repairs', -218400], ['Utilities · common areas', -305000], ['Staff & payroll', -940000], ['Management fee to owners', -190000],
] as const
export const trialBalance = [
  { code: '1120', account: 'Bank accounts', debit: 21460000 }, { code: '1210', account: 'Accounts receivable', debit: 780000 },
  { code: '2110', account: 'Security deposits held', credit: 9840000 }, { code: '2150', account: 'Tenant advances', credit: 310000 },
  { code: '2210', account: 'Accounts payable', credit: 412600 }, { code: '4100', account: 'Rental income (YTD)', credit: 61240000 },
]
export type BankLine = { ref: string; amount: number; meta: string; status: 'matched' | 'suggest' | 'none'; match?: string }
export const bankLines: BankLine[] = [
  { ref: 'CITY-88213', amount: 100000, meta: '12 Dec · bank statement line', status: 'matched', match: 'PAY-2601' },
  { ref: 'CITY-88207', amount: 38000, meta: '11 Dec', status: 'matched', match: 'PAY-2598' },
  { ref: 'CITY-88199', amount: 21800, meta: '11 Dec · probably City Paints bill', status: 'suggest' },
  { ref: 'CITY-88190', amount: 7250, meta: '10 Dec · create entry', status: 'none' },
]

// ---------- Deposits & expenses ----------
export const depositKpis = [
  { label: 'Deposits held', value: '৳98.4L', note: '598 leases', tone: 'blue' as Tone },
  { label: 'Refunds due', value: '৳1,62,400', note: '3 move-outs this month', tone: 'amber' as Tone },
  { label: 'Expenses · December', value: '৳9.6L', note: 'of ৳12L budget', tone: 'neutral' as Tone },
  { label: 'Waiting approval', value: '4', note: '৳1,84,500', tone: 'amber' as Tone },
]
export const depositLedger = [
  { lease: 'LS-0318', tenant: 'Nusrat Jahan', received: 170000, deducted: 0 },
  { lease: 'LS-0291', tenant: 'Karim Telecom', received: 76000, deducted: 0 },
  { lease: 'LS-0204', tenant: 'Rahat Islam (moving out)', received: 84000, deducted: 5300 },
  { lease: 'LS-0188', tenant: 'Delta Consulting', received: 480000, deducted: 0 },
]
export type Expense = { id: string; name: string; to: string; vendor: string; amount: number; status: string; requester: string; step: number }
export const expenses: Expense[] = [
  { id: 'EX-1', name: 'Lift AMC — Q4', to: 'Lakeview · both towers', vendor: 'Lift AMC Co.', amount: 96000, status: 'To approve', requester: 'Mahmud S.', step: 2 },
  { id: 'EX-2', name: 'Common-area electricity', to: 'Central Plaza', vendor: 'DESCO', amount: 142000, status: 'Approved', requester: 'Tania A.', step: 3 },
  { id: 'EX-3', name: 'Security guards — Dec', to: 'All properties', vendor: 'SecureOne', amount: 240000, status: 'Posted', requester: 'Jamal B.', step: 3 },
  { id: 'EX-4', name: 'Corridor repaint', to: 'Green Court · Fl 2', vendor: 'City Paints', amount: 21800, status: 'To approve', requester: 'Rafiq K.', step: 1 },
  { id: 'EX-5', name: 'Pest control', to: 'Lakeview B · 7D', vendor: 'CleanCo', amount: 3500, status: 'Paid', requester: 'Rafiq K.', step: 3 },
]
export const settlement = [['Bathroom tiles ×2 · photos attached', 4500], ['Access card replacement', 800], ['Unpaid utility (gas, Dec)', 0]] as const

// ---------- Owners ----------
export const owners = [
  { id: 'o1', name: 'Mizanur Rahman', initials: 'MR', meta: '3 properties · 60% Lakeview', share: 60, property: 'Lakeview Residence', total: '৳11.3L' },
  { id: 'o2', name: 'Sabrina Rahman', initials: 'SR', meta: '1 property · 25%', share: 25, property: 'Lakeview Residence', total: '৳4.7L' },
  { id: 'o3', name: 'Ahsan Holdings Ltd', initials: 'AH', meta: '2 properties', share: 15, property: 'Lakeview Residence', total: '৳6.1L' },
  { id: 'o4', name: 'Kamal Uddin', initials: 'KU', meta: 'Central Plaza · 40 stalls', share: 100, property: 'Central Market Plaza (40 stalls)', total: '৳5.2L' },
]
export const ownerLines = [
  { line: 'Rent collected · Lakeview (96 units)', total: 2160000, source: '212 lines' },
  { line: 'Service charges', total: 288000, source: '96 lines' },
  { line: 'Maintenance (allocated)', total: -112000, source: '9 WOs' },
  { line: 'Utilities & security', total: -280000, source: '6 bills' },
  { line: 'Management fee (8% of rent)', total: -172800, source: 'Contract' },
]
export const plazaOwnerLines = [
  { line: 'Rent collected · 40 stalls', total: 640000, source: '118 lines' },
  { line: 'Service charges', total: 48000, source: '40 lines' },
  { line: 'Maintenance (allocated)', total: -36000, source: '4 WOs' },
  { line: 'Utilities & security', total: -82000, source: '3 bills' },
  { line: 'Management fee (8% of rent)', total: -51200, source: 'Contract' },
]
export type Payout = { id: string; owner: string; period: string; amount: number; status: string }
export const payouts: Payout[] = [
  { id: 'PO-OWN-0091', owner: 'o1', period: 'December', amount: 1129920, status: 'Ready' },
  { id: 'PO-OWN-0078', owner: 'o1', period: 'November', amount: 1096400, status: 'Paid · 3 Dec' },
  { id: 'PO-OWN-0066', owner: 'o1', period: 'October', amount: 1088150, status: 'Paid · 4 Nov' },
]

// ---------- Reports ----------
export const reportLibrary = [
  ['Portfolio summary', '★'], ['Occupancy & vacancy', ''], ['Rent collection', '★'], ['Arrears ageing', 'Weekly'], ['Lease expiry', ''], ['Tenant ledger', ''],
  ['Owner statements', 'Monthly'], ['Maintenance cost', ''], ['Vendor & procurement', ''], ['Profit & loss', 'Monthly'], ['Balance sheet', ''], ['Cash flow', ''],
] as const
export const reportMonths = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const reportRows = [
  { space: 'Housing', values: [21.0, 21.4, 21.9, 21.2, 22.1, 21.6] },
  { space: 'Markets & shops', values: [14.2, 15.0, 15.8, 15.1, 15.9, 14.9] },
  { space: 'Offices', values: [11.0, 11.2, 11.1, 11.0, 11.8, 11.7] },
  { space: 'Parking & storage', values: [1.3, 1.3, 1.4, 1.4, 1.4, 1.5] },
]
export const schedules = [
  { report: 'Rent collection', to: 'Directors', when: 'Mon 9:00', format: 'PDF' },
  { report: 'Owner statements', to: '31 owners (own data only)', when: '15th monthly', format: 'PDF' },
  { report: 'Arrears ageing', to: 'Accounts team', when: 'Daily 8:00', format: 'Excel' },
]

// ---------- Maintenance ----------
export type WorkOrder = {
  id: string; title: string; where: string; who: string; priority: 'Urgent' | 'High' | 'Normal' | 'Low'; status: string; category: string
  created: string; due: string; cost: number; source: string; checklist: { text: string; done: boolean }[]; parts: { item: string; qty: number; cost: number }[]; notes: string[]
}
export const woStatuses = ['New', 'Assigned', 'In progress', 'Waiting parts', 'Quality check', 'Done']
export const woCategories = ['Plumbing', 'Electrical', 'Lift', 'Generator', 'Painting', 'Pest control', 'Doors & locks', 'Cleaning', 'General']
const ck = (...items: string[]) => items.map((text, i) => ({ text, done: i === 0 }))
export const workOrders: WorkOrder[] = [
  { id: 'WO-318', title: 'Plumbing leak under kitchen sink', where: 'Lakeview B · 7D', who: 'Rafiq Khan', priority: 'Urgent', status: 'In progress', category: 'Plumbing', created: '10 Dec', due: '12 Dec', cost: 6200, source: 'Tenant', checklist: ck('Isolate water supply', 'Replace pipe fittings', 'Pressure test', 'Tenant sign-off'), parts: [{ item: 'PVC pipe ¾″ (m)', qty: 8, cost: 1600 }], notes: ['Tenant reported water under the sink.'] },
  { id: 'WO-321', title: 'Water leak in bathroom ceiling', where: 'Lakeview B · 7D', who: 'Rafiq Khan', priority: 'Urgent', status: 'Assigned', category: 'Plumbing', created: '12 Dec', due: '13 Dec', cost: 0, source: 'Tenant', checklist: ck('Inspect ceiling', 'Find source (8D?)', 'Repair', 'Repaint patch'), parts: [], notes: [] },
  { id: 'WO-319', title: 'Shutter motor not lifting', where: 'Plaza G-14', who: 'PowerGen Services', priority: 'High', status: 'Done', category: 'Doors & locks', created: '8 Dec', due: '9 Dec', cost: 4000, source: 'Tenant', checklist: ck('Diagnose motor', 'Replace capacitor', 'Test 10 cycles').map((c) => ({ ...c, done: true })), parts: [], notes: ['Credit note CN-0042 issued for downtime.'] },
  { id: 'WO-322', title: 'Generator filter change (240 h)', where: 'Central Plaza', who: 'PowerGen Services', priority: 'Normal', status: 'Assigned', category: 'Generator', created: '11 Dec', due: '20 Dec', cost: 0, source: 'AI prediction', checklist: ck('Shut down safely', 'Replace oil filter', 'Replace air filter', 'Log run hours'), parts: [], notes: [] },
  { id: 'WO-323', title: 'Corridor repaint', where: 'Green Court · Fl 2', who: 'City Paints', priority: 'Normal', status: 'Waiting parts', category: 'Painting', created: '6 Dec', due: '18 Dec', cost: 21800, source: 'Inspection', checklist: ck('Approve quote (PO-1042)', 'Prep walls', 'Two coats', 'Clean up'), parts: [], notes: ['Waiting for PO-1042 approval.'] },
  { id: 'WO-324', title: 'Lift 2 door motor check', where: 'Lakeview A', who: 'Lift AMC Co.', priority: 'High', status: 'New', category: 'Lift', created: '12 Dec', due: '15 Dec', cost: 0, source: 'AI prediction', checklist: ck('Read motor current log', 'Inspect door operator', 'Replace if > 6 A'), parts: [], notes: ['AI: current rising since Nov, likely failure in ~3 weeks.'] },
  { id: 'WO-325', title: 'LED replacement · stairwell', where: 'Gulshan Business Tower', who: 'Kamrul Hasan', priority: 'Normal', status: 'Quality check', category: 'Electrical', created: '9 Dec', due: '12 Dec', cost: 2880, source: 'Staff', checklist: ck('Replace 24 bulbs', 'Test timers', 'Photo proof').map((c, i) => ({ ...c, done: i < 2 })), parts: [{ item: 'LED bulb 12W', qty: 24, cost: 2880 }], notes: [] },
  { id: 'WO-326', title: 'Pest control', where: 'Lakeview B · 7D', who: 'CleanCo', priority: 'Low', status: 'Done', category: 'Pest control', created: '4 Dec', due: '6 Dec', cost: 3500, source: 'Tenant', checklist: ck('Spray treatment', 'Follow-up visit').map((c) => ({ ...c, done: true })), parts: [], notes: [] },
]
export const vendorsAndStaff = ['Rafiq Khan', 'Kamrul Hasan', 'Jamal Bhuiyan', 'PowerGen Services', 'Lift AMC Co.', 'City Paints', 'CleanCo', 'Bengal Hardware']
export const categoryOwner: Record<string, string> = { Plumbing: 'Rafiq Khan', Electrical: 'Kamrul Hasan', Lift: 'Lift AMC Co.', Generator: 'PowerGen Services', Painting: 'City Paints', 'Pest control': 'CleanCo', 'Doors & locks': 'Bengal Hardware', Cleaning: 'CleanCo', General: 'Rafiq Khan' }
export type Asset = { id: string; name: string; where: string; type: string; health: number; last: string; next: string; vendor: string; interval: string }
export const assets: Asset[] = [
  { id: 'AS-01', name: 'Lift 2', where: 'Lakeview A', type: 'Lift', health: 54, last: '12 Oct', next: '15 Dec', vendor: 'Lift AMC Co.', interval: 'Monthly' },
  { id: 'AS-02', name: 'Lift 1', where: 'Lakeview A', type: 'Lift', health: 88, last: '12 Nov', next: '12 Jan', vendor: 'Lift AMC Co.', interval: 'Monthly' },
  { id: 'AS-03', name: 'Generator 1', where: 'Central Plaza', type: 'Generator', health: 67, last: '2 Nov', next: '20 Dec', vendor: 'PowerGen Services', interval: '240 run-hours' },
  { id: 'AS-04', name: 'Water pump', where: 'Green Court', type: 'Pump', health: 93, last: '20 Nov', next: '20 Feb', vendor: 'Bengal Hardware', interval: 'Quarterly' },
  { id: 'AS-05', name: 'Fire alarm panel', where: 'Gulshan Business Tower', type: 'Fire safety', health: 81, last: '1 Sep', next: '1 Mar', vendor: 'SecureOne', interval: '6 months' },
  { id: 'AS-06', name: 'Rooftop water tank', where: 'Lakeview B', type: 'Plumbing', health: 72, last: '15 Jul', next: '15 Jan', vendor: 'CleanCo', interval: '6 months' },
]

// ---------- Procurement ----------
export const procurementKpis = [
  { label: 'Open orders', value: '7', note: '৳1,24,600', tone: 'neutral' as Tone },
  { label: 'Waiting approval', value: '2', note: 'Over ৳20,000 needs manager', tone: 'amber' as Tone },
  { label: 'Below reorder level', value: '2 items', note: 'Auto-draft request ready', tone: 'red' as Tone },
  { label: 'Stock value', value: '৳3,82,000', note: '2 warehouses', tone: 'neutral' as Tone },
]
export const purchaseOrders = [
  { id: 'PO-1043', vendor: 'Bengal Hardware', for: 'WO-318 pipe fittings', total: 6200, status: 'Received', tone: 'green' as Tone },
  { id: 'PO-1042', vendor: 'City Paints Ltd', for: 'Corridor repaint', total: 21800, status: 'Waiting approval', tone: 'amber' as Tone },
  { id: 'PO-1041', vendor: 'PowerGen Services', for: 'Generator filters ×6', total: 14400, status: 'Ordered', tone: 'blue' as Tone },
  { id: 'PR-0219', vendor: '—', for: 'LED bulbs ×200', total: 30000, status: '3 quotes in', tone: 'neutral' as Tone },
  { id: 'PO-1038', vendor: 'CleanCo', for: 'Monthly supplies', total: 18750, status: 'Billed', tone: 'neutral' as Tone },
]
export const vendors = [
  { name: 'Bengal Hardware', initials: 'BH', meta: 'Plumbing & hardware · payable ৳6,200', rating: 4.8 },
  { name: 'City Paints Ltd', initials: 'CP', meta: 'Paint & finishing', rating: 4.5 },
  { name: 'PowerGen Services', initials: 'PG', meta: 'Generator AMC · payable ৳14,400', rating: 4.7 },
  { name: 'Lift AMC Co.', initials: 'LA', meta: 'Lift maintenance contract', rating: 4.2 },
]
export const stock = [
  { item: 'PVC pipe ¾″ (m)', store: 'Gulshan store', onHand: 42, reorder: 50, value: 8400 },
  { item: 'LED bulb 12W', store: 'Gulshan store', onHand: 16, reorder: 40, value: 2880 },
  { item: 'Wall paint white (L)', store: 'Mirpur store', onHand: 120, reorder: 60, value: 54000 },
  { item: 'Gen. oil filter', store: 'Mirpur store', onHand: 9, reorder: 6, value: 10800 },
  { item: 'Door lock set', store: 'Gulshan store', onHand: 11, reorder: 5, value: 16500 },
]
export const procurementSteps = ['Purchase request', 'Quotations', 'Approval', 'Purchase order', 'Goods receipt', 'Vendor bill']

// ---------- HR & payroll ----------
export type Employee = { id: string; name: string; initials: string; role: string; dept: string; where: string; today: string; tone: Tone; leave: number; salary: number; phone: string; joined: string; shift: string; status: 'Active' | 'Onboarding' | 'On leave'; onboarding?: { text: string; done: boolean }[] }
export const departments = ['Leasing & sales', 'Finance', 'Maintenance', 'Security', 'Head office']
export const employees: Employee[] = [
  { id: 'e1', name: 'Shakil Hossain', initials: 'SH', role: 'Leasing manager', dept: 'Leasing & sales', where: 'Gulshan branch', today: 'In · 9:02', tone: 'green', leave: 12, salary: 85000, phone: '+880 17•• ••• 201', joined: 'Mar 2023', shift: 'Day', status: 'Active' },
  { id: 'e2', name: 'Tania Akter', initials: 'TA', role: 'Sales executive', dept: 'Leasing & sales', where: 'Central Plaza', today: 'In · 9:15', tone: 'amber', leave: 9, salary: 42000, phone: '+880 18•• ••• 330', joined: 'Jan 2025', shift: 'Day', status: 'Active' },
  { id: 'e3', name: 'Rafiq Khan', initials: 'RK', role: 'Technician', dept: 'Maintenance', where: 'Lakeview', today: 'On site · WO-318', tone: 'blue', leave: 6, salary: 38000, phone: '+880 19•• ••• 118', joined: 'Jun 2022', shift: 'Day', status: 'Active' },
  { id: 'e4', name: 'Mahmud Sarker', initials: 'MS', role: 'Accountant', dept: 'Finance', where: 'Head office', today: 'On leave', tone: 'amber', leave: 3, salary: 72000, phone: '+880 17•• ••• 455', joined: 'Aug 2021', shift: 'Day', status: 'On leave' },
  { id: 'e5', name: 'Jamal Bhuiyan', initials: 'JB', role: 'Security supervisor', dept: 'Security', where: 'Night shift', today: 'Shift 22:00', tone: 'neutral', leave: 14, salary: 36000, phone: '+880 16•• ••• 902', joined: 'Feb 2020', shift: 'Night', status: 'Active' },
  { id: 'e6', name: 'Kamrul Hasan', initials: 'KH', role: 'Electrician', dept: 'Maintenance', where: 'Gulshan Business Tower', today: 'In · 8:55', tone: 'green', leave: 10, salary: 34000, phone: '+880 18•• ••• 774', joined: 'Oct 2023', shift: 'Day', status: 'Active' },
  { id: 'e7', name: 'Nabil Biswas', initials: 'NB', role: 'Leasing officer', dept: 'Leasing & sales', where: 'Green Court', today: 'Sick', tone: 'red', leave: 7, salary: 40000, phone: '+880 17•• ••• 640', joined: 'Apr 2024', shift: 'Day', status: 'Active' },
  { id: 'e8', name: 'Sumaiya Rahman', initials: 'SR', role: 'HR executive', dept: 'Head office', where: 'Head office', today: 'In · 9:00', tone: 'green', leave: 11, salary: 48000, phone: '+880 19•• ••• 015', joined: 'Jul 2024', shift: 'Day', status: 'Active' },
]
export type LeaveRequest = { id: string; name: string; initials: string; type: string; dates: string; days: number }
export const leaveRequests: LeaveRequest[] = [
  { id: 'LV-1', name: 'Mahmud Sarker', initials: 'MS', type: 'Annual leave', dates: '14–18 Dec', days: 5 },
  { id: 'LV-2', name: 'Nabil Biswas', initials: 'NB', type: 'Sick leave', dates: '12 Dec', days: 1 },
]
export type Candidate = { id: string; name: string; role: string; stage: string; source: string; score: number }
export const hireStages = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired']
export const candidates: Candidate[] = [
  { id: 'c1', name: 'Arifa Sultana', role: 'Accounts assistant', stage: 'Applied', source: 'BDJobs', score: 72 },
  { id: 'c2', name: 'Mehedi Hasan', role: 'Technician (HVAC)', stage: 'Applied', source: 'Referral', score: 64 },
  { id: 'c3', name: 'Tasnim Ara', role: 'Leasing officer', stage: 'Screening', source: 'LinkedIn', score: 81 },
  { id: 'c4', name: 'Rubel Mia', role: 'Security guard', stage: 'Interview', source: 'Walk-in', score: 70 },
  { id: 'c5', name: 'Farhana Yasmin', role: 'Accounts assistant', stage: 'Interview', source: 'BDJobs', score: 86 },
  { id: 'c6', name: 'Sajid Karim', role: 'Technician (HVAC)', stage: 'Offer', source: 'LinkedIn', score: 88 },
]
export const payrollSteps = ['Draft', 'Compute', 'Review', 'Approve', 'Pay & post']
export const onboardingTemplate = ['Contract signed', 'NID & documents collected', 'Bank account added for payroll', 'Workspace login & role', 'Uniform / ID card', 'Safety induction']
export const shiftWeek = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']

// ---------- Messages ----------
export type Thread = { id: string; name: string; initials: string; channel: string; time: string; preview: string; context: string; messages: { from: 'them' | 'me'; text: string }[] }
export const threads: Thread[] = [
  { id: 'm1', name: 'Nusrat Jahan', initials: 'NJ', channel: 'Portal', time: '10:14', preview: 'Will pay the rest on the 15th, thanks!', context: 'Lakeview B 7C', messages: [{ from: 'them', text: 'Hi, I paid ৳ 45,000 today. Will pay the rest on the 15th, thanks!' }, { from: 'me', text: 'Thank you, received. Your receipt is in the portal. Balance due: ৳ 46,500.' }] },
  { id: 'm2', name: 'Karim Telecom', initials: 'KT', channel: 'WhatsApp', time: '09:40', preview: 'Shutter fixed, thank you', context: 'Plaza G-14', messages: [{ from: 'me', text: 'Our technician has repaired the shutter motor at G-14.' }, { from: 'them', text: 'Shutter fixed, thank you' }] },
  { id: 'm3', name: '23 tenants', initials: 'AL', channel: 'SMS', time: '08:00', preview: 'Reminder: December rent is now overdue...', context: 'Bulk reminder', messages: [{ from: 'me', text: 'Reminder: December rent is now overdue. Pay securely in your Qynesis portal to avoid a late fee.' }] },
  { id: 'm4', name: 'Delta Consulting', initials: 'DC', channel: 'Email', time: 'Yest.', preview: 'Re: renewal terms for 2027', context: 'Tower · 8th floor', messages: [{ from: 'me', text: 'Please find the renewal terms for 2027 attached.' }, { from: 'them', text: 'Re: renewal terms for 2027 — we would like a 3-year term. Can we meet next week?' }] },
  { id: 'm5', name: 'Lift AMC Co.', initials: 'LA', channel: 'Email', time: 'Yest.', preview: 'Visit confirmed 28 Dec', context: 'Vendor', messages: [{ from: 'them', text: 'Visit confirmed 28 Dec for Lakeview A and B lifts.' }] },
]
export const messageTemplates = [
  ['payment received', 'Thank you, we have received your payment. Your receipt is in the portal.'],
  ['rent reminder', 'Dear tenant, a friendly reminder that your rent is due. Pay securely in your portal.'],
  ['lease renewal', 'Your lease ends soon. We would love to have you stay — reply to see your renewal offer.'],
] as const
export const docFolders = [
  ['Property deeds', '38 files', ''], ['Leases', '612 files', ''], ['Tenant IDs', '590 files', ''],
  ['Payments & receipts', '4,210 files', 'green'], ['Vendor contracts', '44 files', ''], ['Inspections', '212 files', 'amber'],
] as const
export const expiring = [
  { name: 'Fire licence · Lakeview', days: '24 days', tone: 'amber' as Tone },
  { name: 'Trade licence · Karim Telecom', days: '9 days', tone: 'red' as Tone },
  { name: 'Lift AMC contract', days: '62 days', tone: 'neutral' as Tone },
]

// ---------- Automation ----------
export const rules = [
  { id: 'r1', title: 'Generate rent invoices', text: 'When: 1st of each month, 06:00 → from active lease schedules · safe to re-run, never duplicates', icon: 'receipt', color: 'green', on: true },
  { id: 'r2', title: 'Rent reminders', text: '3 days before due → portal + SMS · on due day → email · 7 days late → WhatsApp', icon: 'bell', color: 'dark', on: true },
  { id: 'r3', title: 'Late fees', text: 'When grace period ends → add 2% fee line to the open invoice', icon: 'zap', color: 'orange', on: true },
  { id: 'r4', title: 'Lease expiry alerts', text: '60 and 30 days before end → leasing manager + tenant renewal offer', icon: 'file', color: 'dark', on: true },
  { id: 'r5', title: 'Expense approval', text: 'Over ৳50,000 → branch manager → finance director', icon: 'check', color: 'dark', on: true },
  { id: 'r6', title: 'Owner statements', text: '15th monthly → generate PDF → email each owner their own statement', icon: 'user', color: 'dark', on: true },
  { id: 'r7', title: 'Booking expiry', text: 'Booking not converted in 7 days → release unit, start refund', icon: 'calendar', color: 'grey', on: false },
]
export type Approval = { id: string; title: string; detail: string; initials: string; expense?: string }
export const approvals: Approval[] = [
  { id: 'a1', title: 'Lift AMC — Q4 · ৳96,000', detail: 'Step 2 of 2 · requested by Mahmud S.', initials: 'MS', expense: 'EX-1' },
  { id: 'a2', title: 'Lease LS-0322 · rent discount 10%', detail: 'Step 1 of 1 · Shakil H.', initials: 'SH' },
  { id: 'a3', title: 'PO-1042 · ৳21,800', detail: 'Step 1 of 2 · Rafiq K.', initials: 'RK', expense: 'EX-4' },
]
export type Run = { job: string; started: string; result: string; status: string; tone: Tone }
export const runs: Run[] = [
  { job: 'Rent billing · Dec', started: '1 Dec 06:00', result: '612 created · 0 duplicates', status: 'Done', tone: 'green' },
  { job: 'Reminders · due', started: '5 Dec 09:00', result: '131 SMS · 131 email', status: 'Done', tone: 'green' },
  { job: 'Late fees', started: '10 Dec 00:05', result: '23 fees added', status: 'Done', tone: 'green' },
  { job: 'Payment callback retry', started: '12 Dec 10:03', result: 'Already processed · skipped', status: 'Safe skip', tone: 'blue' },
  { job: 'Owner statements', started: '15 Dec 07:00', result: 'Scheduled', status: 'Queued', tone: 'neutral' },
]

// ---------- Trust & security ----------
export const trustKpis = [
  { label: 'Verified people', value: '1,204', note: '88% of all users', tone: 'green' as Tone },
  { label: 'Waiting for review', value: '7', note: 'Avg 3 h to decide', tone: 'amber' as Tone },
  { label: 'Fraud blocked · 30 days', value: '19', note: '৳14.6L protected', tone: 'red' as Tone },
  { label: 'Held in escrow', value: '৳11.0L', note: '12 active deals', tone: 'blue' as Tone },
]
export type Kyc = { id: string; name: string; initials: string; role: string; match: number; docs: string; docsTone: Tone; action: string }
export const kyc: Kyc[] = [
  { id: 'k1', name: 'Farzana Akter', initials: 'FA', role: 'Tenant', match: 97, docs: 'NID + selfie', docsTone: 'neutral', action: 'Auto-approved' },
  { id: 'k2', name: 'Rakib Hossain', initials: 'RH', role: 'Tenant', match: 71, docs: 'Blurry photo', docsTone: 'amber', action: 'Review' },
  { id: 'k3', name: 'Kamal Uddin', initials: 'KU', role: 'Owner', match: 94, docs: 'Title deed', docsTone: 'neutral', action: 'Check deed' },
  { id: 'k4', name: '"M. Rahman"', initials: '??', role: 'Owner', match: 22, docs: 'Name mismatch', docsTone: 'red', action: 'Blocked' },
]
export const fraudAlerts = [
  { title: 'Same photos as another listing', detail: 'Plaza G-A3 photos match a Facebook post from Oct', status: 'Listing hidden', tone: 'red' as Tone },
  { title: 'Price 40% below the area', detail: "Typical sign of a fake 'too good' listing", status: 'Review', tone: 'amber' as Tone },
  { title: 'Asked tenant to pay outside the app', detail: 'Message auto-hidden · agent account frozen', status: 'Chat flagged', tone: 'red' as Tone },
  { title: 'Login from a new country', detail: 'Accountant account · blocked until confirmed', status: 'MFA challenged', tone: 'amber' as Tone },
]
export const escrowDeals = [
  { id: 'QD-0418', between: 'N. Jahan → Lakeview owners', held: 241500, status: 'Waiting for move-in', tone: 'blue' as Tone },
  { id: 'QD-0411', between: 'Delta Consulting → Tower', held: 720000, status: 'Released 10 Dec', tone: 'green' as Tone },
  { id: 'QD-0402', between: 'R. Islam ↔ Green Court', held: 78700, status: 'Deposit refund', tone: 'neutral' as Tone },
  { id: 'QD-0397', between: 'S. Electronics → Plaza', held: 60000, status: 'Dispute · day 2', tone: 'red' as Tone },
]
export const securityItems = [
  { label: 'Data encrypted at rest & in transit', value: 'AES-256 · TLS 1.3', tone: 'green' as Tone, icon: 'lock' },
  { label: 'Workspace isolation', value: 'Own database schema + row security', tone: 'green' as Tone, icon: 'cloud' },
  { label: 'Encryption keys rotated', value: '4 days ago', tone: 'neutral' as Tone, icon: 'shield' },
  { label: 'Backups · restore tested', value: 'Daily · Mon', tone: 'neutral' as Tone, icon: 'file' },
  { label: 'Active sessions', value: '41 · 2 unknown devices', tone: 'amber' as Tone, icon: 'users' },
]

// ---------- Notifications ----------
export const notifications = [
  { cat: 'Payments', title: 'Payment received', text: '৳ 45,000 from Nusrat Jahan', sub: 'Allocated to INV-1184 · ৳ 46,500 still due', time: '10:02', icon: 'card' },
  { cat: 'Maintenance', title: 'Urgent repair', text: 'water leak at Lakeview B 7D', sub: 'Assigned to Rafiq K. · tenant notified', time: '08:41', icon: 'wrench' },
  { cat: 'Leases', title: '6 leases end in January', text: '', sub: 'Renewal offers drafted by AI · review', time: '07:00', icon: 'file' },
  { cat: 'Security', title: 'Sign-in blocked', text: 'unknown device', sub: 'Mahmud S. · 2-step check failed', time: '03:12', icon: 'shield' },
  { cat: 'Leases', title: 'Twin updated', text: 'Central Market Plaza v4', sub: '78 units · published by Farhan H.', time: 'Yest.', icon: 'box' },
]

// ---------- Platform ----------
export const orgs = [
  { id: 'rahman', name: 'Rahman Properties Ltd', plan: 'Growth', users: '38', units: '542', storage: 62, credits: '12k left', status: 'Active', tone: 'green' as Tone, domain: 'rahman.qynesis.app', since: 'Mar 2026' },
  { id: 'skyline', name: 'Skyline Developers', plan: 'Enterprise', users: '112', units: '3,410', storage: 40, credits: '88k left', status: 'Active', tone: 'green' as Tone, domain: 'skyline.qynesis.app', since: 'Jan 2026' },
  { id: 'chattogram', name: 'Chattogram Market Corp.', plan: 'Growth', users: '21', units: '880', storage: 95, credits: '2k left', status: 'Near limit', tone: 'amber' as Tone, domain: 'ctgmarket.qynesis.app', since: 'May 2026' },
  { id: 'hasan', name: 'Hasan Family Estates', plan: 'Starter', users: '3', units: '28', storage: 5, credits: '1k left', status: 'Trial', tone: 'blue' as Tone, domain: 'hasan.qynesis.app', since: 'Dec 2026' },
  { id: 'oldtown', name: 'Old Town Bazaar Assoc.', plan: 'Starter', users: '6', units: '140', storage: 20, credits: '0', status: 'Suspended · unpaid', tone: 'red' as Tone, domain: 'oldtown.qynesis.app', since: 'Feb 2026' },
  { id: 'northern', name: 'Northern Malls Ltd', plan: 'Private', users: '—', units: '—', storage: -1, credits: '—', status: 'Licence OK', tone: 'neutral' as Tone, domain: 'malls.northern.example', since: 'Jun 2026' },
]
export const modules = [
  ['Housing', true], ['Markets & shops', true], ['Offices', true], ['Parking & storage', true], ['Building twin & builder', true], ['AI copilot', true],
  ['Escrow & secure deals', true], ['Accounting', true], ['HR & payroll', false], ['Procurement & stock', false], ['WhatsApp messaging', true], ['Public listings website', true],
] as const
export const orgLimits = [['Users', '50 (38 used)'], ['Units', '1,000 (542 used)'], ['Storage', '100 GB (62 used)'], ['AI credits / month', '20,000'], ['SMS / month', '10,000'], ['API calls / day', '50,000']] as const
export const planFeatures = [
  ['Price', '৳4,900 / mo', '৳14,900 / mo', '৳49,000 / mo', '৳9.5L / yr'],
  ['Users · units', '5 · 50', '25 · 1,000', 'Custom', 'Licensed seats'],
  ['Properties, leasing, invoicing', true, true, true, true],
  ['Tenant & owner portals', true, true, true, true],
  ['Accounting & owner statements', false, true, true, true],
  ['Building twin & builder', false, true, true, true],
  ['Escrow & secure deals', false, true, true, true],
  ['AI copilot', false, 'Add-on', true, true],
  ['Procurement, HR & payroll', false, false, true, true],
  ['SSO, API & audit export', false, false, true, true],
  ['Own server & domain', false, false, false, true],
] as const
export const addOns = [['Extra 100 units', 'Any plan', '৳1,500 / mo'], ['AI credits · 10k', 'Growth', '৳2,000'], ['SMS bundle · 5k', 'All plans', '৳1,250'], ['Extra 100 GB storage', 'All plans', '৳1,000 / mo']] as const
export const subInvoices = [
  { id: 'SUB-2026-1204', org: 'Skyline Developers', amount: '৳49,000', status: 'Paid', tone: 'green' as Tone },
  { id: 'SUB-2026-1203', org: 'Rahman Properties', amount: '৳14,900', status: 'Paid', tone: 'green' as Tone },
  { id: 'SUB-2026-1188', org: 'Old Town Bazaar', amount: '৳4,900', status: 'Failed ×3', tone: 'red' as Tone },
]
export const licences = [
  { id: 'QYN-PRV-••••-7F2A', customer: 'Northern Malls Ltd', expires: 'Mar 2027', check: '2 h ago', tone: 'green' as Tone },
  { id: 'QYN-PRV-••••-11C0', customer: 'Capital Land Holdings', expires: 'Jan 2027', check: 'Renew soon', tone: 'amber' as Tone },
  { id: 'QYN-PRV-••••-9B4D', customer: 'Delta Estates', expires: 'Aug 2027', check: '6 days ago · offline OK', tone: 'neutral' as Tone },
]
export const staff = [
  { name: 'Arif Rahman', initials: 'AR', role: 'Super admin', signin: 'Security key', tone: 'green' as Tone, last: 'Now' },
  { name: 'Sadia Karim', initials: 'SK', role: 'Support lead', signin: 'MFA app', tone: 'green' as Tone, last: '12 min ago' },
  { name: 'Tahmid Islam', initials: 'TI', role: 'Billing', signin: 'MFA app', tone: 'green' as Tone, last: 'Yesterday' },
  { name: 'Nabila Ahmed', initials: 'NA', role: 'Security analyst', signin: 'Security key', tone: 'green' as Tone, last: '2 h ago' },
  { name: 'Rafi Bhuiyan', initials: 'RB', role: 'Engineer (read-only)', signin: 'MFA overdue', tone: 'red' as Tone, last: '5 days ago' },
]
export const supportRequests = [
  { org: 'Rahman Properties', who: 'Sadia K.', detail: 'Ticket #4471 · see invoice INV-1184 · 2 h · read-only', status: 'Waiting for customer', tone: 'blue' as Tone },
  { org: 'Skyline Developers', who: 'Arif R.', detail: 'Ticket #4468 · twin import fix · read & write', status: 'Active · 47 min left', tone: 'green' as Tone },
  { org: 'Chattogram Market', who: 'Sadia K.', detail: 'Ticket #4459 · ended automatically', status: 'Expired', tone: 'neutral' as Tone },
]
export const roleMatrix = [
  ['Super admin', 'Full', 'Full', 'Full', 'With approval'], ['Support lead', 'View', 'View', 'View', 'With approval'],
  ['Billing', 'View', 'Full', '—', '—'], ['Security analyst', 'View', '—', 'View', '—'], ['Engineer (read-only)', '—', '—', 'View', '—'],
] as const
export const auditLog = [
  ['10:41', 'Arif R.', 'Changed plan Growth → Enterprise', 'Riverside Malls'], ['10:12', 'System', 'Suspended for 3 failed payments', 'Old Town Bazaar'],
  ['09:55', 'Sadia K.', 'Requested support access (2 h, read-only)', 'Rahman Properties'], ['09:02', 'Nabila A.', 'Rotated encryption keys', 'All regions'],
] as const
export const releases = [
  { version: 'v4.12', what: 'Twin builder · basements & parking', rollout: '40%', status: 'Rolling', tone: 'blue' as Tone },
  { version: 'v4.11', what: 'Escrow disputes · faster refunds', rollout: '100%', status: 'Live', tone: 'green' as Tone },
]

// ---------- Process maps ----------
export type StageColor = 'blue' | 'violet' | 'amber' | 'orange' | 'teal' | 'green' | 'red' | 'pink'
export const processColors: Record<StageColor, string> = { blue: '#2f7cf6', violet: '#8b5cf6', amber: '#e3a008', orange: '#f97316', teal: '#14b8a6', green: '#22a559', red: '#e5484d', pink: '#e64980' }

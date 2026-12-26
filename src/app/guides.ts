/**
 * Plain-language notes for every page: what it is for, how to use it, what each view shows and
 * where to go next. Shown by the page guide bar above each page and as sidebar hover hints.
 * `next` lists screen keys (optionally with a query string); links the user can't open are hidden.
 */
export type Guide = {
  summary: string
  steps?: string[]
  views?: Record<string, string>
  next?: { key: string; label: string; query?: string }[]
  tip?: string
}

export const guides: Record<string, Guide> = {
  // ---------------- property: overview ----------------
  dashboard: {
    summary: 'Your portfolio at a glance: occupancy, rent collected, unpaid invoices and open work orders.',
    steps: ['Pick a portfolio view (All spaces, Housing, Markets, Offices) to filter every number.', 'Click any card or alert to open the page behind it.', 'Use New (top right) to create a work order, lease, viewing or invoice from anywhere.'],
    views: { 'All spaces': 'Every building and unit you manage.', Housing: 'Residential buildings only.', Markets: 'Shops and market stalls.', Offices: 'Commercial office space.' },
    next: [{ key: 'invoices', label: 'Chase unpaid rent' }, { key: 'maintenance', label: 'Open work orders' }, { key: 'twin', label: 'See units in 3D' }],
    tip: 'Press ⌘K (Ctrl K) anywhere to search tenants, units and invoices.',
  },
  twin: {
    summary: 'A 3D model of each building. Every block is a unit coloured by occupancy, rent status, lease expiry or condition.',
    steps: ['Choose a colour layer (Occupancy, Rent status, Lease expiry, Condition).', 'Click a unit to see its tenant, rooms, condition and payments.', 'Use “Edit unit” in the side panel to change rooms, features or status.', 'Switch building with the button at the top right.'],
    views: { '3D twin': 'The interactive model — click a unit for details.', Units: 'Every unit as a sortable list.', Condition: 'Inspection results and repairs needed, by unit.' },
    next: [{ key: 'twin-builder', label: 'Draw or change floors' }, { key: 'channel', label: 'List a vacant unit online', query: '?tab=Publish' }, { key: 'maintenance', label: 'Raise a repair' }],
  },
  copilot: {
    summary: 'Ask questions about your portfolio in plain words, or ask the AI to do a task for you.',
    steps: ['Type a question such as “Who hasn’t paid this month?”.', 'Review the answer and the suggested actions.', 'Approve an action to let the AI carry it out.'],
    views: { Chat: 'Talk to the AI.', Predictions: 'Forecasts such as late payers and vacancies.', Automations: 'Jobs the AI runs for you on a schedule.' },
    next: [{ key: 'automation', label: 'Set up automations' }, { key: 'reports', label: 'Open reports' }],
  },
  calendar: {
    summary: 'Viewings, rent due dates, lease expiries, inspections and payroll on one calendar.',
    steps: ['Switch between Day, Week, Month and Year.', 'Filter by category with the coloured chips.', 'Click an event to open it, or a day to add one.'],
    next: [{ key: 'crm', label: 'Book a viewing' }, { key: 'leases', label: 'Leases ending soon', query: '?tab=Ending' }],
  },

  // ---------------- property: buildings ----------------
  properties: {
    summary: 'Every building, floor and unit you manage, with status, rent and tenant.',
    steps: ['Open a building to see its floors and units.', 'Change view: Tree, Kanban by status, List or Map.', 'Click a unit to edit it or start a lease.'],
    next: [{ key: 'twin', label: 'View in 3D' }, { key: 'channel', label: 'Publish a vacant unit', query: '?tab=Publish' }, { key: 'leases', label: 'Start a lease' }],
  },
  'twin-builder': {
    summary: 'Draw floors and units for the building twin, then publish the new version.',
    steps: ['Draw: place units on the grid.', 'Floors: add, copy or reorder floors.', 'Publish: check the changes and make them live for your team.'],
    next: [{ key: 'twin', label: 'See the published twin' }, { key: 'floor-plans', label: 'Floor plans' }],
  },
  'floor-plans': {
    summary: 'Flat floor plans of each level, with each unit’s status.',
    next: [{ key: 'twin', label: 'Open the 3D twin' }, { key: 'properties', label: 'Units list' }],
  },
  simulations: {
    summary: 'What-if models: change rents, occupancy or costs and see the effect on income.',
    next: [{ key: 'reports', label: 'Compare with real reports' }],
  },

  // ---------------- property: leasing ----------------
  crm: {
    summary: 'Every enquiry from the website, walk-ins, agents and the marketplace, moving from new lead to signed lease.',
    steps: ['Drag a card to the next stage, or use the › button on it.', 'Moving a lead to “Viewing booked” opens the viewing form.', 'Turn on Saved filters to show one source, such as Marketplace.'],
    views: { Kanban: 'Leads by stage — drag to move.', List: 'Table with a stage picker on each row.', Calendar: 'Viewings this week.', Pivot: 'Leads counted by source and stage.' },
    next: [{ key: 'channel', label: 'Marketplace orders' }, { key: 'leases', label: 'Draft the lease' }, { key: 'calendar', label: 'Viewing calendar' }],
  },
  channel: {
    summary: 'Publish units to the public Qynesis marketplace and process the applications, offers and viewings that come back. Each order shows the building and unit it came from.',
    steps: ['Publish: pick a vacant unit, add photos and a description, then go live.', 'Orders: open a new order, contact the customer, then accept, decline or convert it.', 'Convert: add the order to the leads pipeline, book the viewing or create a deposit invoice.'],
    views: { Orders: 'Every marketplace order — red border means the reply target was missed.', Listings: 'What is live, paused or in draft, with views and orders.', Publish: 'Create or edit a listing.', Customers: 'People who ordered, grouped, with CSV export.', Performance: 'Funnel and results per listing and campaign.', Connection: 'Connect or disconnect, reply target and share links.' },
    next: [{ key: 'crm', label: 'Leads pipeline' }, { key: 'invoices', label: 'Deposit invoices' }, { key: 'twin', label: 'Find vacant units' }],
    tip: 'Orders reach you only while the workspace is connected and not suspended by the platform.',
  },
  leases: {
    summary: 'Draft, sign and renew leases. See which are active, ending soon or still in draft.',
    steps: ['New lease: choose the unit and tenant, set rent and deposit.', 'Send for e-signature.', 'Renew or end leases from the Ending tab.'],
    views: { All: 'Every lease.', Active: 'Currently running.', Ending: 'Ending in the next 90 days — renew or plan move-out.', Drafts: 'Not yet signed.' },
    next: [{ key: 'tenants', label: 'Tenant profiles' }, { key: 'invoices', label: 'Rent invoices' }, { key: 'deposits', label: 'Deposits' }],
  },
  tenants: {
    summary: 'Tenant profiles with statements, balance, documents and portal access.',
    steps: ['Pick a tenant on the left to open their statement.', 'Use the tabs on the profile for documents, requests and contacts.', '“Has balance” shows who owes money.'],
    next: [{ key: 'invoices', label: 'Invoices' }, { key: 'messages', label: 'Message a tenant' }],
  },
  owners: {
    summary: 'Statements and payouts for property owners, and how income is split.',
    views: { Statement: 'Income and costs per owner.', Payouts: 'Money sent to owners.', 'Allocation rules': 'How rent and costs are shared.' },
    next: [{ key: 'accounting', label: 'Accounting' }, { key: 'reports', label: 'Reports' }],
  },

  // ---------------- property: finance ----------------
  invoices: {
    summary: 'Create, issue and track invoices, record payments and send reminders.',
    steps: ['New invoice (or Run rent billing) creates drafts.', 'Issue the invoice to give it a number and lock it.', 'Record a payment when money arrives; overdue ones turn red.', 'Use the market tabs (Bangladesh, UAE…) to switch tax rules and currency.'],
    views: { Register: 'All invoices with totals, ageing and filters.', 'Rent ledger': 'Rent charged and paid per unit.', Kanban: 'Invoices by status.', Pivot: 'Totals by tenant and month.', Graph: 'Billed vs collected over time.' },
    next: [{ key: 'accounting', label: 'Post to accounts' }, { key: 'tenants', label: 'Tenant balances' }, { key: 'deposits', label: 'Deposits' }],
    tip: 'Invoices are stored per market. If you can’t find one, check the other market tabs.',
  },
  accounting: {
    summary: 'Journals, ledger, bank reconciliation and financial statements.',
    views: { Overview: 'Key balances.', Journals: 'Every posting.', Ledger: 'Account by account.', Reconcile: 'Match bank lines to postings.', Statements: 'Profit & loss and balance sheet.' },
    next: [{ key: 'reports', label: 'Reports' }, { key: 'invoices', label: 'Invoices' }],
  },
  deposits: {
    summary: 'Security deposits held, settlements at move-out, and running expenses by cost centre.',
    next: [{ key: 'leases', label: 'Leases' }, { key: 'accounting', label: 'Accounting' }],
  },
  reports: {
    summary: 'Ready-made reports on income, occupancy and arrears, as pivot tables, graphs or lists.',
    next: [{ key: 'dashboard', label: 'Dashboard' }, { key: 'simulations', label: 'Try a what-if' }],
  },

  // ---------------- property: operations & people ----------------
  maintenance: {
    summary: 'Work orders from tenants and staff: assign, track and close repairs. Also preventive jobs and assets.',
    steps: ['New → Work order (top right) to raise a job; it is routed by category.', 'Drag a card across the board as work progresses.', 'Preventive: schedule recurring checks so problems are caught early.'],
    views: { Board: 'Jobs by status — drag to move.', List: 'Table of all jobs.', 'Process map': 'How a job flows from report to closure.', Preventive: 'Recurring maintenance plans.', Assets: 'Equipment, age and service status.' },
    next: [{ key: 'procurement', label: 'Order parts' }, { key: 'twin', label: 'See where problems are', query: '?tab=Condition' }],
  },
  procurement: {
    summary: 'Purchase orders, vendors and stock for maintenance and operations.',
    views: { Orders: 'Purchase orders and approvals.', Vendors: 'Suppliers and their terms.', Stock: 'What is in the store.', Moves: 'Stock in and out.' },
    next: [{ key: 'maintenance', label: 'Work orders' }, { key: 'accounting', label: 'Accounting' }],
  },
  hr: {
    summary: 'Employees, recruitment, attendance, leave, shifts and payroll.',
    views: { Employees: 'Staff directory.', 'Process map': 'Hiring and onboarding flow.', Recruitment: 'Open roles and candidates.', Attendance: 'Who is in today.', Leave: 'Requests and balances.', Shifts: 'Rota.', Payroll: 'Salaries for the month.' },
    next: [{ key: 'settings', label: 'Roles & permissions' }, { key: 'chat', label: 'Team chat' }],
  },
  messages: {
    summary: 'Messages with tenants and owners, shared documents and message templates.',
    next: [{ key: 'tenants', label: 'Tenants' }, { key: 'chat', label: 'Team chat' }],
  },
  chat: { summary: 'Chat with your team in channels and direct messages.', next: [{ key: 'messages', label: 'Tenant messages' }] },
  automation: {
    summary: 'Rules that run by themselves, approvals and scheduled jobs (for example monthly rent billing).',
    next: [{ key: 'copilot', label: 'AI copilot' }, { key: 'process-maps', label: 'Process maps' }],
  },
  trust: {
    summary: 'Identity checks (KYC), fraud alerts, escrow and who can access what.',
    next: [{ key: 'settings', label: 'Settings & roles' }],
  },
  settings: {
    summary: 'Workspace details, user roles and connected services.',
    next: [{ key: 'trust', label: 'Trust & security' }, { key: 'hr', label: 'Employees' }],
  },
  'process-maps': {
    summary: 'Step-by-step maps of how work flows: leasing, maintenance, billing and hiring.',
    next: [{ key: 'automation', label: 'Automate a step' }],
  },

  // ---------------- hotel ----------------
  'hotel-admin': {
    summary: 'All hotels in your group: occupancy, revenue and alerts per property. Open any hotel to manage it.',
    next: [{ key: 'hotel', label: 'Today at this hotel' }, { key: 'hotel-reports', label: 'Group reports' }],
  },
  hotel: {
    summary: 'Today at the hotel: rooms available vs occupied, arrivals, departures and rooms to clean.',
    steps: ['Rooms right now shows how many rooms are available, occupied, arriving, cleaning and blocked — click a number to see those rooms.', 'Check today’s arrivals and departures.', 'Open a booking to check a guest in or out.', 'Use New → Booking to reserve a room.'],
    next: [{ key: 'front-desk', label: 'Front desk' }, { key: 'hotel-channel', label: 'Online orders', query: '?tab=Orders&status=New' }, { key: 'rooms', label: 'Room status' }],
  },
  'front-desk': {
    summary: 'Check guests in and out, take walk-in bookings and see who is in house.',
    steps: ['Search for the guest or room.', 'Check in on arrival day; check out to send the room to cleaning.', 'Pending shows bookings still waiting for confirmation.'],
    next: [{ key: 'bookings', label: 'All bookings' }, { key: 'rooms', label: 'Rooms' }],
  },
  bookings: {
    summary: 'All reservations on an occupancy board, guest schedule or room calendar.',
    views: { 'Occupancy board': 'Rooms by day — spot gaps and clashes.', 'Guest schedule': 'Arrivals and departures as a list.', 'Room calendar': 'One room at a time.' },
    next: [{ key: 'hotel-channel', label: 'Marketplace bookings' }, { key: 'invoices', label: 'Guest invoices' }],
    tip: 'Bookings from the Qynesis marketplace show their order number (MK-…) as the source.',
  },
  rooms: {
    summary: 'Every room with type, rate, capacity and state (ready, cleaning or blocked).',
    steps: ['Add a room or change its rate and type.', 'Block a room for repairs so it can’t be booked.'],
    next: [{ key: 'hotel-channel', label: 'Sell room types online', query: '?tab=Publish' }, { key: 'maintenance', label: 'Repairs' }],
  },
  'hotel-channel': {
    summary: 'Sell your room types on the Qynesis marketplace and confirm the bookings into the front desk. Each order shows the listing, room type and room it came from.',
    steps: ['Publish: pick a room type, set the nightly price and photos, then go live.', 'Orders: open a new booking, pick a free room and press “Confirm & reserve room”.', 'The reservation appears in Bookings with the MK- order number.'],
    views: { Orders: 'Bookings waiting for you — red border means the reply target was missed.', Listings: 'Room types on sale, free rooms tonight, views and orders.', Publish: 'Create or edit a room-type listing.', Customers: 'Guests who booked online.', Performance: 'Funnel and results per listing and campaign.', Connection: 'Connect, reply target, auto-confirm and share links.' },
    next: [{ key: 'bookings', label: 'Bookings' }, { key: 'rooms', label: 'Rooms & rates' }, { key: 'invoices', label: 'Guest invoices' }],
    tip: 'Turn on auto-confirm under Connection and instant booking on a listing to reserve free rooms automatically.',
  },
  'hotel-staff': {
    summary: 'Shifts for your team by day or week, plus staff accounts and access.',
    views: { Day: 'Today’s shifts.', Week: 'The week’s rota.', 'Team & access': 'Create staff, roles and sign-in details (superadmin only).' },
    next: [{ key: 'hotel-reports', label: 'Reports' }],
  },
  'hotel-reports': {
    summary: 'Revenue, occupancy, channels, pace and guest reports for the hotel.',
    next: [{ key: 'hotel-simulation', label: 'Plan with a simulation' }, { key: 'hotel-channel', label: 'Marketplace results', query: '?tab=Performance' }],
  },
  'hotel-simulation': {
    summary: 'Replay a hotel shift on 12 sample rooms, with room photos, video tours and live corridor cameras.',
    steps: ['Pick a scenario and press Play shift (or Next to step through).', 'Click any room to see its photos, video tour and the corridor camera outside it.', 'Switch to Cameras to watch every floor; Follow activity jumps to where the action is.', 'The right panel keeps the live count of available, occupied, arriving, cleaning and blocked rooms.'],
    tip: 'Photos and videos you add to a room are saved for the real room too, and show from Rooms → Photos, video & camera.',
    next: [{ key: 'hotel-reports', label: 'Compare with reports' }],
  },

  // ---------------- platform ----------------
  'platform-overview': {
    summary: 'Health of the Qynesis platform: organizations, usage, revenue and incidents.',
    next: [{ key: 'erp-solutions', label: 'Manage ERP accounts' }, { key: 'plans', label: 'Plans & billing' }],
  },
  'erp-solutions': {
    summary: 'Every hotel and property workspace on Qynesis. Check business details, users, marketplace sales and activity. Restrict, put on hold or delete accounts.',
    steps: ['Accounts: Manage opens business details, controls, users and the danger zone.', 'Controls: holding or restricting needs a reason, which the workspace sees.', 'Marketplace: suspend a workspace or take down a listing.', 'Open enters a workspace with support access; it is logged.'],
    views: { Accounts: 'Every workspace with status, plan and key numbers.', Users: 'Everyone across all ERPs — suspend or restore.', Marketplace: 'Connections, listings and orders per workspace.', Activity: 'Everything that happened, with CSV export.' },
    next: [{ key: 'organizations', label: 'Organizations' }, { key: 'plans', label: 'Plans & billing' }, { key: 'access', label: 'Platform staff' }],
    tip: 'Only the App Owner and Super Admin can change accounts; other platform staff see this page read-only.',
  },
  organizations: { summary: 'Organizations on the platform with plan, users, storage and status.', next: [{ key: 'erp-solutions', label: 'ERP solutions' }] },
  plans: {
    summary: 'Subscription plans, add-ons, platform invoices and licences.',
    views: { Plans: 'Plan prices and limits.', 'Add-ons': 'Extra modules.', Invoices: 'Bills to organizations.', Licences: 'Seats in use.' },
    next: [{ key: 'erp-solutions', label: 'Change an account’s plan' }],
  },
  access: {
    summary: 'Platform staff, roles, support access, audit log and releases.',
    next: [{ key: 'erp-solutions', label: 'ERP solutions' }],
  },
  'app-owner': { summary: 'Your app-owner profile and platform-wide settings, such as pausing public listings.', next: [{ key: 'erp-solutions', label: 'ERP solutions' }] },

  // ---------------- portals ----------------
  'owner-portal': { summary: 'Your properties, income, payouts and statements as an owner.' },
  'tenant-portal': { summary: 'Your lease, rent payments and repair requests as a tenant.', next: [{ key: 'tenant-request', label: 'Request a repair' }] },
  'tenant-request': { summary: 'Tell the landlord what needs fixing. Add a photo and the best time to visit.', next: [{ key: 'tenant-portal', label: 'Back to my home' }] },
}

import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Resolve the same TypeScript imports as the app without starting a network listener.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(() => vite.close())
const load = path => vite.ssrLoadModule('/src/' + path + '.ts')
const { screens } = await load('app/navigation')
const { accounts } = await load('features/session/accounts')
const { blank, checks, totals, status } = await load('features/billing/ledger')
const { draft, conflict, schedule } = await load('features/leasing/leaseTerms')
const { listings, providers } = await load('features/marketplace/catalog')
const { allows } = await load('features/session/accounts')
const { roomBoard, editRoom } = await load('features/hotel/roomBoard')
const { hotelClasses, serviceTasks } = await load('features/hotel/classes')
const { sampleDesk } = await load('features/hotel/demo')
const { eventsFor, outlook } = await load('features/hotel/overview')
const { countries, workspaceAccount, hotelDemos, hotelAdmin } = await load('features/session/workspaces')
const { markets } = await load('features/billing/ledger')
const { scenarios, buildShift, performanceFor } = await load('features/hotel/shift')
const { amend, available, reserve, transition, changeRoom, localDate } = await load('features/hotel/stays')

test('screen paths and keys are unique and all account home routes exist', () => {
  for (const field of ['key', 'path']) {
    assert.equal(new Set(screens.map(screen => screen[field])).size, screens.length, field)
  }
  for (const account of accounts) {
    assert.ok(screens.some(screen => screen.path === account.home), account.home)
  }
})

test('every marketplace listing has one known provider and a distinct id', () => {
  assert.equal(new Set(listings.map(item => item.id)).size, listings.length)
  for (const item of listings) assert.ok(Object.hasOwn(providers, item.provider), item.id)
})

test('invoice money is rounded per line in hundredths and partial payments reduce the balance', () => {
  const bill = blank('UAE')
  bill.lines = [{ description: 'Office', qty: 2, price: 100.55, discount: 1.1, tax: 5 }]
  assert.deepEqual(totals(bill), { subtotal: 20110, discount: 110, tax: 1000, total: 21000, paid: 0, due: 21000 })
  bill.issued = true
  bill.receipts.push({ amount: 150 })
  assert.equal(status(bill), 'Partial')
  assert.equal(totals(bill).due, 6000)
  bill.receipts.push({ amount: 60 })
  assert.equal(status(bill), 'Paid')
})

test('invoice validation rejects missing customer information and inconsistent tax settings', () => {
  const bill = blank('QA')
  assert.ok(checks(bill).length)
  Object.assign(bill, {
    number: 'TEST-1', seller: 'Demo', sellerAddress: 'Doha', client: 'Example',
    clientAddress: 'Doha', property: 'Office 3',
    lines: [{ description: 'Office', qty: 1, price: 1000, discount: 0, tax: 0 }],
  })
  assert.deepEqual(checks(bill), [])
  bill.lines[0].tax = 5
  assert.ok(checks(bill).length)
})

test('month-end leases keep the original anniversary and escalate only base rent', () => {
  const lease = draft()
  Object.assign(lease, { start: '2027-01-31', end: '2029-01-30', rent: 1200 })
  Object.assign(lease.terms, { service: 100, escalation: 10 })
  const rows = schedule(lease)
  assert.equal(rows.length, 24)
  assert.equal(rows[1].start, '2027-02-28')
  assert.equal(rows[2].start, '2027-03-31')
  assert.equal(rows[12].rent, 132000)
  assert.equal(rows[12].fees, 10000)
  assert.equal(rows.reduce((sum, row) => sum + row.rent + row.fees, 0), 3264000)
})

test('overlap checks include lease end day and exclude terminated leases', () => {
  const existing = { ...draft(), start: '2027-01-01', end: '2027-12-31', unit: 'A 1', status: 'Active' }
  const next = { ...draft(), start: '2027-12-31', end: '2028-12-31', unit: 'a  1' }
  assert.equal(conflict(next, [existing]), existing)
  assert.equal(conflict(next, [{ ...existing, status: 'Ended' }]), undefined)
  assert.equal(conflict({ ...next, start: '2028-01-01' }, [existing]), undefined)
})


test('services restrict direct routes and share billing and maintenance', () => {
  const can = (service,key) => {
    const page = screens.find(s=>s.key===key)
    return allows(workspaceAccount({service}),page.area,key,page.group)
  }
  for (const service of ['hotel','property']) {
    for (const page of ['hotel','bookings','rooms','hotel-simulation']) assert.equal(can(service,page),service==='hotel')
    for (const page of ['leases','dashboard','tenants']) assert.equal(can(service,page),service==='property')
    for (const page of ['invoices','maintenance']) assert.equal(can(service,page),true)
  }
  assert.equal(allows(accounts[0],'workspace','rooms','hospitality'),false)
})

test('regional defaults match invoice currencies and use local arrival dates', () => {
  for (const [code,c] of Object.entries(countries)) assert.equal(markets[code].currency,c.currency)
  const time = new Date('2026-12-22T01:00Z')
  assert.equal(localDate('America/New_York',time),'2026-12-21')
  assert.equal(localDate('Asia/Dhaka',time),'2026-12-22')
})

const room = {number:'101',type:'Deluxe',state:'Ready',rate:200,capacity:2}
const stay = {id:'one',room:'101',start:'2026-12-21',end:'2026-12-23',guest:'Test',phone:'555',guests:2}
const full = reserve({rooms:[room],stays:[]},stay,stay.start)
test('inventory checks dates, room blocks, capacity and cancellations', () => {
  assert.throws(()=>reserve(full,stay,stay.start))
  assert.throws(()=>changeRoom(full,{...room,state:'Blocked'}))
  assert.equal(available(full,room,stay.end,'2026-12-25',2),true)
  assert.equal(available(full,room,stay.end,'2026-12-25',3),false)
  const cancelled = transition(full,stay.id,'Cancelled',stay.start)
  assert.equal(available(cancelled,room,stay.start,stay.end,1),true)
  assert.throws(()=>transition(cancelled,stay.id,'In house',stay.start))
})

test('back-to-back stays require checkout and cleaning before check-in', () => {
  const next = reserve(full,{...stay,id:'two',start:stay.end,end:'2026-12-25'},stay.start)
  assert.throws(()=>transition(next,'two','In house',stay.start))
  const occupied = transition(next,'one','In house',stay.start)
  assert.throws(()=>transition(occupied,'two','In house',stay.end))
  const cleaned = transition(occupied,'one','Checked out',stay.end)
  assert.equal(cleaned.rooms[0].state,'Cleaning')
  assert.throws(()=>transition(cleaned,'two','In house',stay.end))
  const ready = changeRoom(cleaned,room)
  assert.equal(transition(ready,'two','In house',stay.end).stays[0].status,'In house')
})

test('regional demo hotels have distinct managers, valid rooms and actionable stays', () => {
  assert.equal(new Set(hotelDemos.map(h=>h.email)).size,4)
  assert.equal(new Set(hotelDemos.map(h=>h.id)).size,4)
  assert.deepEqual(hotelDemos.map(h=>h.country).sort(),Object.keys(countries).sort())
  const day = '2027-01-01'
  for (const profile of hotelDemos) {
    assert.equal(workspaceAccount(profile).home,'/hotel')
    const desk = sampleDesk(profile,day)
    assert.equal(desk.rooms.length,12)
    assert.equal(desk.stays.length,10)
    const arrival = desk.stays.find(s=>s.status==='Reserved' && s.start===day)
    const departure = desk.stays.find(s=>s.status==='In house' && s.end===day)
    const updated = transition(transition(desk,arrival.id,'In house',day),departure.id,'Checked out',day)
    assert.equal(updated.rooms.filter(r=>r.state==='Cleaning').length,2)
    for (const s of desk.stays) {
      const room = desk.rooms.find(r=>r.number===s.room)
      assert.equal(room.rate,s.rate)
      assert.ok(room.capacity>=s.guests)
    }
  }
})

test('amendments preserve the reservation ID, reprice the assigned room and reject conflicts', () => {
  const other = {...room,number:'102',rate:325}
  const inventory = changeRoom(full,other)
  const moved = amend(inventory,{...stay,room:'102'},stay.start)
  assert.equal(moved.stays.length,1)
  assert.equal(moved.stays[0].id,stay.id)
  assert.equal(moved.stays[0].rate,325)
  const booked = reserve(moved,{...stay,id:'second'},stay.start)
  assert.throws(()=>amend(booked,stay,stay.start))
  assert.equal(booked.stays[1].room,'102')
  assert.throws(()=>amend(transition(full,stay.id,'In house',stay.start),stay,stay.start))
})

test('simulated shifts use independent snapshots and forecast occupied rooms without blocked inventory', () => {
  for (const scenario of scenarios) {
    const frames = buildShift(hotelDemos[0],'2027-01-01',scenario)
    assert.equal(performanceFor(frames[0].desk).occupancy,27)
    const last = performanceFor(frames.at(-1).desk)
    assert.equal(last.occupancy,scenario==='Weekend rush'?82:55)
    assert.equal(last.revpar,last.revenue/11)
    for (const {desk} of frames) {
      const occupied = desk.stays.filter(s=>s.status==='In house').map(s=>s.room)
      assert.equal(new Set(occupied).size,occupied.length)
      assert.ok(desk.rooms.every(r=>r.state==='Ready'||!occupied.includes(r.number)))
    }
    assert.equal(frames.some(f=>f.message.includes('waiting')),scenario==='Cleaning delay')
  }
})

test('room board separates arrivals, current guests and housekeeping from open rooms', () => {
  const desk = sampleDesk(hotelDemos[0],stay.start)
  const board = roomBoard(desk,stay.start)
  const counts = Object.fromEntries(['Occupied','Available','Arrivals','Blocked','Cleaning'].map(key=>[key,board.filter(r=>r.status===key).length]))
  assert.deepEqual(counts,{Occupied:3,Available:5,Arrivals:2,Blocked:1,Cleaning:1})
  assert.equal(board.find(r=>r.room.number==='302').reservations[0].guest,'James Brooks')
  assert.equal(board.find(r=>r.room.number==='102').status,'Arrivals')
  assert.equal(board.find(r=>r.room.number==='101').current.guest,'Maya Chen')
})

test('room updates protect existing guest capacity and booked rates',()=>{
  assert.throws(()=>editRoom(full,{...room,capacity:1}))
  const revised = editRoom(full,{...room,rate:300})
  assert.equal(revised.rooms[0].rate,300)
  assert.equal(amend(revised,stay,stay.start).stays[0].rate,200)
  assert.equal(room.rate,200)
})

test('hotel classes supply editable operational presets',()=>{
  assert.deepEqual(hotelClasses,['Standard','2-star','3-star','4-star','5-star','6-star','7-star'])
  hotelClasses.forEach((tier,i)=>assert.equal(serviceTasks(tier).length,2+i))
})

test('hotel administration stays separate from manager and property access',()=>{
  for (const h of hotelDemos) {
    const manager=workspaceAccount(h)
    const admin=hotelAdmin(h)
    assert.equal(admin.workspace.id,h.id)
    for(const key of ['hotel','front-desk','hotel-staff','hotel-reports','hotel-admin']){
      const screen=screens.find(s=>s.key===key)
      for (const a of [accounts[0],manager,admin])
        assert.equal(allows(a,screen.area,key,screen.group),a===admin || (a===manager && key!=='hotel-admin'))
    }
  }
})

test('schedule shows arrivals and departures and forecasts sellable nights',()=>{
  const today='2027-02-01'
  const desk=sampleDesk(hotelDemos[0],today)
  const events=eventsFor(desk,today)
  assert.equal(events.filter(e=>e.kind==='Arrival').length,2)
  assert.equal(events.filter(e=>e.kind==='Departure').length,2)
  assert.equal(outlook(desk,today)[0].count,4)
  assert.equal(outlook(desk,today)[6].count,0)
})

test('ERP directory is reserved for the platform super admin and app owner',()=>{
  const page=screens.find(s=>s.key==='erp-solutions')
  for(const account of [...accounts,hotelAdmin(),workspaceAccount(hotelDemos[0])]) {
    assert.equal(allows(account,page.area,page.key,page.group),['super-admin','app-owner'].includes(account.id),account.id)
  }
})

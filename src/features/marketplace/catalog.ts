import { buildings } from '../dashboard/portfolio'
const local = [
  { id:'dhanmondi', building:buildings[1], unit:'Lakeview flat · A-601', intent:'Rent', type:'Flat', bedrooms:3, amount:48000, size:'1,450 sq ft', photo:'/estate-1.webp', summary:'A three-bedroom apartment with a balcony and dedicated parking.' },
  { id:'purbachal', building:{ name:'Sector 12', location:'Purbachal, Dhaka', floors:0 }, unit:'Corner plot in Sector 12', intent:'Sale', type:'Land', amount:16500000, size:'5 katha', photo:'/estate-2.webp', summary:'A residential parcel with road frontage on two sides and space for a private garden.' },
  { id:'nexus', building:buildings[2], unit:'Nexus boutique · L2-18', intent:'Rent', type:'Shop', amount:56000, size:'620 sq ft', photo:'/estate-3.webp', summary:'A second-floor retail unit near the atrium and main escalators.' },
  { id:'canopy', building:{ name:'Canopy Court', location:'Gulshan, Dhaka', floors:7 }, unit:'Canopy Court penthouse', intent:'Sale', type:'Flat', bedrooms:4, amount:34000000, size:'2,400 sq ft', photo:'/estate-0.webp', summary:'Four bedrooms, a wraparound terrace and two parking spaces on a tree-lined street.' },
  { id:'river', building:{ name:'Meghna Gardens', location:'Sonargaon, Narayanganj', floors:0 }, unit:'Riverside orchard', intent:'Lease', type:'Land', amount:300000, size:'2 acres', photo:'/estate-5.webp', summary:'An agricultural plot with road access and a five-year lease option.' },
  { id:'greenfield', building:buildings[0], unit:'Greenfield suite B-403', intent:'Rent', type:'Office', amount:85000, size:'1,240 sq ft', photo:'/estate-4.webp', summary:'An open-plan office with flexible meeting space and natural light.' },
  { id:'arcade', building:{ name:'Maple Arcade', location:'Uttara, Dhaka', floors:4 }, unit:'Maple Arcade storefront', intent:'Sale', type:'Shop', amount:9200000, size:'510 sq ft', photo:'/estate-3.webp', summary:'Ground-floor retail space with a glass frontage and separate storage.' },
  { id:'garden', building:{ name:'Garden Road', location:'Savar, Dhaka', floors:0 }, unit:'Garden Road plot', intent:'Rent', type:'Land', amount:32000, size:'12 katha', photo:'/estate-2.webp', summary:'Open land suitable for a temporary plant nursery with roadside access.' },
]

export const currencies: Record<string,string> = { Bangladesh:'BDT', UAE:'AED', 'Saudi Arabia':'SAR' }
export const groups = ['Homes for rent','Flats & houses for sale','Hotels & resorts','Shops for sale','Shops for rent','Long-term leases','Land for sale','Land for rent','Offices for rent']
type Property = {
  id:string; country:string; unit:string; type:string; intent:string; amount:number; size:string; photo:string
  building:{name:string; location:string; floors:number}; summary:string; bedrooms?:number
  videos?:{title:string;src:string}[]
}
function property(id:string,country:string,location:string,unit:string,type:string,intent:string,amount:number,area:number,image:number,summary:string,bedrooms=0):Property {
  return {id,country,unit,type,intent,amount,bedrooms,summary,size:area.toLocaleString('en-US')+' sq ft',
    photo:'/region-'+image+'.webp',building:{name:unit,location,floors:type==='House'?2:type==='Land'?0:6}}
}
const uae='UAE', sa='Saudi Arabia', bd='Bangladesh'
const inventory:Property[]=[
  ...local.map(item=>({...item,country:bd})),
  property('marina',uae,'Dubai Marina, Dubai','Harbour View','Flat','Rent',9600,1120,0,'A furnished apartment with a marina terrace and a dedicated parking bay.',2),
  property('palm',uae,'Jumeirah, Dubai','The Palm Courtyard','House','Sale',4250000,3800,1,'A private pool, shaded terraces and a separate guest suite surround the central courtyard.',4),
  property('creek',uae,'Creek Harbour, Dubai','Creekside apartment','Flat','Sale',1850000,1240,7,'A corner residence with full-height glazing and open-plan living.',2),
  property('olaya',sa,'Al Olaya, Riyadh','Olaya Heights','Flat','Sale',980000,1600,2,'Top-floor city views, an open kitchen and two covered parking bays.',3),
  property('jeddah',sa,'Al Rawdah, Jeddah','Garden villa','House','Rent',8500,2850,1,'Family villa with a walled garden and a shaded pool.',4),
  property('riyadh',sa,'Al Yasmin, Riyadh','Yasmin Residence','Flat','Rent',5200,1450,7,'Bright living spaces, a fitted kitchen and a private balcony.',3),
  property('dhaka-house',bd,'Uttara, Dhaka','Courtyard house','House','Rent',115000,2800,7,'A detached family home with garden access and a generous dining area.',4),
  property('bay',bd,"Cox’s Bazar",'Bay Garden Resort','Hotel','Stay',8400,440,4,'Garden-view king room with breakfast and access to the resort pool.',1),
  property('dunes',uae,'Downtown Dubai','Dunes Grand Hotel','Hotel','Stay',640,510,3,'Skyline king room with breakfast, a rooftop pool and late dining.',1),
  property('safa',sa,'Al Balad, Jeddah','Safa Boutique Hotel','Hotel','Stay',430,390,5,'A deluxe double room with courtyard access and breakfast.',1),
]
for(const [country,city,shop,price,rent,lease] of [
  [uae,'Al Reem, Abu Dhabi','Reem',1450000,7600,148000],
  [sa,'Al Malqa, Riyadh','Malqa',820000,4900,94000],
] as const){
  inventory.push(
    property(shop+'-shop',country,city,shop+' retail gallery','Shop','Sale',price,940,8,'Street-facing retail space with a display window and stockroom.'),
    property(shop+'-rent',country,city,shop+' promenade shop','Shop','Rent',rent,690,8,'A compact shop with customer parking and a separate delivery entrance.'),
    property(shop+'-lease',country,city,shop+' business centre','Office','Lease',lease,1930,2,'A three-year office lease with meeting rooms and reception services.'),
  )
}

export function money(country:string,amount:number) {
  return currencies[country]+' '+amount.toLocaleString('en-US')
}
export const providers:Record<string,string>={canopy:'Canopy Homes',creek:'Creek Properties',olaya:'Olaya Homes'}
const publishers:Record<string,string>={
  dhanmondi:'canopy',purbachal:'canopy',nexus:'canopy',canopy:'canopy',river:'canopy',greenfield:'canopy',arcade:'canopy',garden:'canopy',
  'dhaka-house':'canopy',bay:'canopy',marina:'creek',palm:'creek',creek:'creek',dunes:'creek',
  'Reem-shop':'creek','Reem-rent':'creek','Reem-lease':'creek',olaya:'olaya',jeddah:'olaya',riyadh:'olaya',safa:'olaya',
  'Malqa-shop':'olaya','Malqa-rent':'olaya','Malqa-lease':'olaya'
}
export const listings=inventory.map(item=>{
  const {type,intent,country}=item
  const home=type==='Flat'||type==='House'
  const hotel=type==='Hotel'
  const group=hotel?'Hotels & resorts':intent==='Lease'?'Long-term leases':home?
    (intent==='Sale'?'Flats & houses for sale':'Homes for rent'):
    (type==='Shop'?'Shops':type==='Office'?'Offices':'Land')+' for '+intent.toLowerCase()
  const price=money(country,item.amount)+({Stay:' / night',Rent:' / month',Lease:' / year',Sale:''}[intent]??'')
  const amenities=hotel?['Breakfast','Wi-Fi','Air conditioning','24-hour reception']:
    home?['Parking','Fitted kitchen','Air conditioning']:type==='Land'?['Road access']:['Parking','Security','Power supply']
  const extra=hotel?[3,5]:home?[7,6]:[]
  const photos=[...new Set([item.photo,...extra.map(i=>'/region-'+i+'.webp')])]
  const videos=item.videos??(home||hotel?[{title:'Photo tour',src:'/'+type.toLowerCase()+'.webm'}]:[])
  return {...item,provider:publishers[item.id]!,group,price,amenities,photos,videos,bedrooms:item.bedrooms??0}
})
export type Listing=typeof listings[number]

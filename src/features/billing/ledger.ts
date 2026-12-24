export const markets = {
  US: {name:'United States',currency:'USD',id:'Tax ID',agency:'USA.gov',guide:'https://www.usa.gov/state-governments',review:'Confirm applicable sales and lodging taxes with your state and city before issuing.'},
  UAE: {name:'UAE · Dubai',currency:'AED',id:'TRN',agency:'UAE Ministry of Finance',guide:'https://mof.gov.ae/wp-content/uploads/2026/10/UAE-Electronic-Invoicing-Guidelines_En.pdf',review:'Check the supply type, VAT registration and place of supply. Confirm eInvoicing scope and phase. Where required, exchange structured invoices through an accredited service provider.'},
  SA: {name:'Saudi Arabia',currency:'SAR',id:'VAT number',agency:'ZATCA',guide:'https://zatca.gov.sa/en/e-invoicing/introduction/guidelines/documents/e-invoicing_detailed__guideline.pdf',review:'Check Arabic invoice content and standard versus simplified classification. Confirm your FATOORA phase. Use a compliant solution for required XML, QR, clearance or reporting.'},
  BD: {name:'Bangladesh',currency:'BDT',id:'BIN',agency:'National Board of Revenue',guide:'https://nbr.gov.bd/uploads/rules/Authentic_English_Text_VAT_Rules_2016.pdf',review:'Check BIN, applicable VAT treatment, fiscal-year numbering and whether a Mushak 6.3 tax invoice is required. Retain the official invoice reference.'},
  QA: {name:'Qatar',currency:'QAR',id:'TIN',agency:'General Tax Authority',guide:'https://gta.gov.qa/en/investors-guide',review:'Check the TIN, contract and current Dhareeba guidance. The GTA guide states that VAT has not been applied. VAT is disabled in this profile.'}
}
export type Market=keyof typeof markets
export const regions = Object.keys(markets) as Market[]
export type Line={description:string;qty:number;price:number;discount:number;tax:number}
export type Receipt={id:string;date:string;amount:number;method:string;ref:string}
export type Evidence={id:string;name:string;kind:string;ref:string;data:string;review:string;ai:string}
export type Message={to:string;title:string;body:string;at:string;file?:string;filename?:string}
export type Bill={
  id:string;portal?:string;version:number;market:Market;number:string;issued:boolean;voided:boolean
  seller:string;sellerAddress:string;sellerTax:string;client:string;clientAddress:string;clientTax:string;email:string;phone:string
  property:string;contract:string;issue:string;supply:string;due:string;terms:string;treatment:string;official:string
  lines:Line[];receipts:Receipt[];docs:Evidence[];messages:Message[];events:string[]
}
export const today=()=>new Date().toLocaleDateString('sv-SE')
export const blankLine=():Line=>({description:'',qty:1,price:0,discount:0,tax:0})
export const uid=()=>crypto.randomUUID()
export function blank(market:Market='UAE'):Bill{
  return {id:uid(),version:0,market,number:'',issued:false,voided:false,seller:'',sellerAddress:'',sellerTax:'',client:'',clientAddress:'',clientTax:'',email:'',phone:'',property:'',contract:'',issue:today(),supply:today(),due:today(),terms:'',treatment:market==='QA'?'No VAT':'',official:'',lines:[blankLine()],receipts:[],docs:[],messages:[],events:[]}
}
export function totals(b:Bill){
  let subtotal=0,discount=0,tax=0
  for(const l of b.lines){
    const amount=Math.round(l.qty*Math.round(l.price*100))
    const off=Math.round(l.discount*100)
    subtotal+=amount
    discount+=off
    tax+=Math.round((amount-off)*Math.round(l.tax*100)/10000)
  }
  const total=subtotal-discount+tax
  const paid=b.receipts.reduce((sum,r)=>sum+Math.round(r.amount*100),0)
  return {subtotal,discount,tax,total,paid,due:total-paid}
}
export function fmt(b:Bill,cents:number){
  return markets[b.market].currency+' '+(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
}
export function status(b:Bill){
  return b.voided?'Void':!b.issued?'Draft':!totals(b).due?'Paid':b.due<today()?'Overdue':b.receipts.length?'Partial':'Issued'
}
export function checks(b:Bill){
  const errors:string[]=[]
  if([b.number,b.seller,b.sellerAddress,b.client,b.clientAddress,b.property,b.issue,b.supply,b.due,b.treatment].some(v=>!v.trim()))errors.push('Complete the invoice number, parties, addresses, property, dates and tax treatment.')
  if(b.issue>today())errors.push('Issue date is in the future.')
  if(b.email&&!/^[^\s?&#@]+@[^\s?&#@]+\.[^\s?&#@]+$/.test(b.email))errors.push('Check the client email address.')
  if(b.due<b.issue)errors.push('Due date precedes issue date.')
  if(b.treatment==='Taxable'&&!b.sellerTax.trim())errors.push('Provide the supplier tax ID.')
  if(b.lines.some(l=>[l.price,l.tax,l.qty,l.discount].some(n=>!Number.isFinite(n)||n>999999999||Math.abs(n*100-Math.round(n*100))>0.0001)))errors.push('Use up to two decimal places.')
  if(b.lines.some(l=>!l.description.trim()||l.qty<=0||l.price<0||l.discount<0||l.discount*100>Math.round(l.qty*Math.round(l.price*100))||l.tax<0||l.tax>100||(b.treatment!=='Taxable'&&l.tax!==0)||(b.treatment==='Taxable'&&!l.tax)))errors.push('Check descriptions, quantities, discounts and rates for every line.')
  if(!Number.isSafeInteger(totals(b).total)||totals(b).total<=0)errors.push('Enter a positive invoice total.')
  if(b.docs.some(d=>!d.review.startsWith('Approved')))errors.push('Resolve each document review before issuing.')
  return errors
}
export function statement(b:Bill,r?:Receipt){
  const t=totals(b)
  const m=markets[b.market]
  return ['QYNESIS · DEMO ONLY',r?'Receipt '+r.id:status(b)+' · Invoice '+b.number,
    m.name,b.seller,b.sellerAddress,m.id+' · '+(b.sellerTax||'—'),
    'Bill to · '+b.client,b.clientAddress,'Client '+m.id+' · '+(b.clientTax||'—'),b.property+' · '+b.contract,
    ...(r?['Invoice '+b.number,r.date,r.method+' · '+r.ref,'Received '+fmt(b,Math.round(r.amount*100))]:
    ['Issued '+b.issue+' · Supply '+b.supply+' · Due '+b.due,b.treatment,b.official,
    ...b.lines.map(l=>l.description+' · '+l.qty+' × '+fmt(b,Math.round(l.price*100))+' · Discount '+fmt(b,Math.round(l.discount*100))+' · Tax '+l.tax+'%'),
    'Subtotal '+fmt(b,t.subtotal),'Discount '+fmt(b,t.discount),'Tax '+fmt(b,t.tax),'Total '+fmt(b,t.total),'Paid '+fmt(b,t.paid),'Balance '+fmt(b,t.due),b.terms])
  ].filter(Boolean).join('\n')
}

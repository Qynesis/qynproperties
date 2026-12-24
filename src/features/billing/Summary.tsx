import { fmt, totals, type Bill } from './ledger'

export function Summary({bill:b}:{bill:Bill}){
  const t=totals(b)
  return <div className="bill-totals">{(['subtotal','discount','tax','total','paid','due'] as const).map(k=>
    <div key={k}><small>{k==='tax'?'Tax':k}</small><b>{fmt(b,t[k])}</b></div>)}</div>
}

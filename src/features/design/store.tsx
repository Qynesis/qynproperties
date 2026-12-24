import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import * as data from './data'

export type DesignState = {
  invoices: data.Invoice[]; tenants: data.Tenant[]; leads: data.Lead[]; events: data.CalEvent[]; expenses: data.Expense[]
  approvals: data.Approval[]; kyc: data.Kyc[]; reminded: string[]; payouts: data.Payout[]; leases: data.Lease[]; threads: data.Thread[]
  runs: data.Run[]; rules: typeof data.rules; notificationsRead: boolean; archived: string[]; escrow: typeof data.escrowDeals
  workOrders: data.WorkOrder[]; employees: data.Employee[]; leave: data.LeaveRequest[]; candidates: data.Candidate[]; assets: data.Asset[]
}

const STORE_KEY = 'design:v2'
export function initialState(): DesignState {
  return structuredClone({
    invoices: data.invoices, tenants: data.tenants, leads: data.leads, events: data.calEvents, expenses: data.expenses,
    approvals: data.approvals, kyc: data.kyc, reminded: [], payouts: data.payouts, leases: data.leaseList, threads: data.threads,
    runs: data.runs, rules: data.rules, notificationsRead: false, archived: [], escrow: data.escrowDeals,
    workOrders: data.workOrders, employees: data.employees, leave: data.leaveRequests, candidates: data.candidates, assets: data.assets,
  })
}

function valid(value: unknown): value is DesignState {
  if (!value || typeof value !== 'object') return false
  const fresh = initialState()
  return Object.keys(fresh).every((key) => typeof (value as Record<string, unknown>)[key] === typeof fresh[key as keyof DesignState])
}

type Store = { ds: DesignState; update: (change: (draft: DesignState) => void) => void; reset: () => void }
const Context = createContext<Store | null>(null)

export function DesignStore({ children, scope, hotel }: { children: ReactNode; scope?: string; hotel: boolean }) {
  const key = scope ? STORE_KEY + ':' + scope : STORE_KEY
  const fresh = () => hotel ? { ...initialState(), workOrders: [], invoices: [], leads: [], tenants: [], leases: [] } : initialState()
  const [ds, setDs] = useState<DesignState>(() => readLocal(key, fresh(), valid))
  useEffect(() => { writeLocal(key, ds) }, [key, ds])
  const update = useCallback((change: (draft: DesignState) => void) => setDs((current) => {
    const draft = structuredClone(current)
    change(draft)
    return draft
  }), [])
  const reset = useCallback(() => setDs(fresh()), [hotel])
  return <Context.Provider value={{ ds, update, reset }}>{children}</Context.Provider>
}

export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('DesignStore is missing')
  return store
}

/** Apply a payment to a tenant: reduce balance, add a statement row, update their open invoices. */
export function applyPayment(draft: DesignState, tenantName: string, amount: number, method: string) {
  const tenant = draft.tenants.find((t) => t.name === tenantName)
  const ref = 'PAY-' + (2600 + Math.floor(Math.random() * 300))
  if (tenant) {
    tenant.balance = Math.max(0, tenant.balance - amount)
    tenant.statement.push({ date: '12 Dec', ref: `${ref} · ${method.toLowerCase()}`, credit: amount })
  }
  let left = amount
  for (const invoice of draft.invoices.filter((i) => i.tenant === tenantName && !i.credit && i.paid < i.total)) {
    const take = Math.min(left, invoice.total - invoice.paid)
    invoice.paid += take
    left -= take
    invoice.status = invoice.paid >= invoice.total ? 'Paid' : 'Partial'
    if (left <= 0) break
  }
  draft.reminded = draft.reminded.filter((name) => name !== tenantName || (tenant?.balance ?? 0) > 0)
  return ref
}

let woCounter = 330
export function nextWorkOrderId(draft: DesignState) {
  const max = Math.max(woCounter, ...draft.workOrders.map((w) => Number(w.id.replace(/\D/g, '')) || 0))
  woCounter = max + 1
  return 'WO-' + woCounter
}

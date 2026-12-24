import { createContext, useContext, useState, type ReactNode } from 'react'
import { hotelAdmin, hotelPortfolio, hotelDemos, workspaceAccount, workspaces } from './workspaces'
import { allows, defaultAccount, findAccount, type Account } from './accounts'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { readPlatformSettings } from '../platform/platformSettings'
import { enforce } from '../platform/erpControl'

const Session = createContext<{ account: Account; switchAccount: (id: string) => Account | undefined } | null>(null)

function sessionAccount(id: string): Account | undefined {
  if (id.startsWith('manage:')) {
    const [,adminId,workspaceId] = id.split(':')
    const admin = adminId && findAccount(adminId)
    if (!admin || !allows(admin,'platform','erp-solutions','platform') || !workspaceId) return
    const workspace = workspaceId === 'company-admin' ? defaultAccount :
      [...hotelDemos, ...workspaces()].find(w=>w.id===workspaceId)
    if (!workspace) return
    const target = 'service' in workspace ? workspaceAccount(workspace) : workspace
    return { ...target, id, managedBy:admin.id, role:admin.role, email:admin.email,
      name:admin.id==='app-owner' ? readPlatformSettings().name : admin.name }
  }
  if (id.startsWith('hotel-admin:')) {
    const hotel = hotelPortfolio().find(w=>w.id===id.slice('hotel-admin:'.length))
    return hotel && hotelAdmin(hotel)
  }
  const profile = hotelDemos.find(w => w.id === id) ?? (id.startsWith('erp-') && workspaces().find(w => w.id === id))
  if (profile) return workspaceAccount(profile)
  const account = findAccount(id)
  if (account?.id !== 'app-owner') return account
  const { name } = readPlatformSettings()
  return { ...account, name }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState(() => {
    const id = readLocal('account', defaultAccount.id, (value): value is string => typeof value === 'string')
    const found = sessionAccount(id)
    return found ? enforce(found) : defaultAccount
  })

  function switchAccount(id: string) {
    const found = sessionAccount(id)
    const next = found && enforce(found)
    if (next) {
      setAccount(next)
      writeLocal('account', next.id)
    }
    return next
  }

  return <Session.Provider value={{ account, switchAccount }}>{children}</Session.Provider>
}

export function useSession() {
  const session = useContext(Session)
  if (!session) throw new Error('SessionProvider is missing')
  return session
}

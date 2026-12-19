import { createContext, useContext, useState, type ReactNode } from 'react'
import { defaultAccount, findAccount, type Account } from './accounts'
import { readLocal, writeLocal } from '../../shared/lib/storage'
import { readPlatformSettings } from '../platform/platformSettings'

const Session = createContext<{ account: Account; switchAccount: (id: string) => Account | undefined } | null>(null)

function sessionAccount(id: string) {
  const account = findAccount(id)
  if (account?.id !== 'app-owner') return account
  const { name } = readPlatformSettings()
  return { ...account, name }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState(() => {
    const id = readLocal('account', defaultAccount.id, (value): value is string => typeof value === 'string')
    return sessionAccount(id) ?? defaultAccount
  })

  function switchAccount(id: string) {
    const next = sessionAccount(id)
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

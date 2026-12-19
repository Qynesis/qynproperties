import { createContext, useContext, useEffect } from 'react'

export type SectionDetails = {
  contextKey?: string
  recordIds?: string[]
  conversation?: { sender: string; body: string; sentAt: string }[]
}

export const SectionContext = createContext<(key: string, snapshot: string, details?: SectionDetails) => void>(() => {})

export function useSectionSnapshot(key: string, snapshot: string, details?: SectionDetails) {
  const publish = useContext(SectionContext)
  const serialized = details ? JSON.stringify(details) : ''
  useEffect(() => {
    publish(key, snapshot, serialized ? JSON.parse(serialized) as SectionDetails : undefined)
    return () => publish(key, '')
  }, [key, publish, snapshot, serialized])
}

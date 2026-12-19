import { Box, CircleHelp } from 'lucide-react'
import type { ReactNode } from 'react'

export function Brand() {
  return <div className="brand"><img src="/qynesis.svg" alt="" width="36" height="36" /><span>Qynesis<small>PROPERTY ERP</small></span></div>
}

export function PageHeading({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{actions && <div className="heading-actions">{actions}</div>}</div>
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><span className="empty-icon"><CircleHelp size={23} /></span><h2>{title}</h2><p>{description}</p></div>
}

export function Loading() {
  return <div className="route-loading" role="status"><Box size={22} /><span>Loading workspace…</span></div>
}

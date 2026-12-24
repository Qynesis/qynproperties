import { useId, useRef, useState } from 'react'
import { ChevronDown, Hotel } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { allows } from '../features/session/accounts'
import { useSession } from '../features/session/session'
import { navGroups, screens } from './navigation'
import './features-menu.css'

export function Features() {
  const { account } = useSession()
  const id = useId()
  const panel = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const links = screens.filter(s => !s.nested && s.area === account.area && allows(account, s.area, s.key, s.group))
  if (links.length < 2) return null

  return <div className="feature-menu" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) panel.current?.hidePopover()
  }}>
    <button type="button" className="ds-btn feature-toggle" popoverTarget={id} aria-expanded={open}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        panel.current?.style.setProperty('--menu-top', Math.min(rect.bottom + 8, window.innerHeight * 0.35) + 'px')
        panel.current?.style.setProperty('--menu-center', rect.x + rect.width / 2 + 'px')
      }}>
      Features <ChevronDown size={15} />
    </button>
    <nav id={id} ref={panel} popover="auto" aria-label="Features" className="feature-panel"
      onToggle={event => setOpen(event.currentTarget.matches(':popover-open'))}>
      <section><h2>Get started</h2><NavLink to="/signup"><Hotel size={17}/>ERP signup</NavLink></section>
      {navGroups.map(section => {
        const items = links.filter(s => section.groups.includes(s.group))
        return items.length > 0 && <section key={section.title}>
          <h2>{section.title}</h2>
          {items.map(({ key, path, title, icon: Icon }) =>
            <NavLink end key={key} to={path} onClick={() => panel.current?.hidePopover()}>
              <Icon size={17} strokeWidth={1.7} />{title}
            </NavLink>)}
        </section>
      })}
    </nav>
  </div>
}

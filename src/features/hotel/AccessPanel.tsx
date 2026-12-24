import { useState } from 'react'
import { Lock, ShieldCheck } from 'lucide-react'
import { Modal, Toggle, useUI } from '../design/kit'
import { featureGroups, useHotelAccess, type FeatureKey } from './access'

export function AccessPanel({ hotelId, hotelName, close }: { hotelId: string; hotelName: string; close: () => void }) {
  const access = useHotelAccess(hotelId)
  const ui = useUI()
  const enabled = Object.values(access.features).filter(Boolean).length
  const total = Object.keys(access.features).length
  return <Modal wide title={`Feature access · ${hotelName}`} icon={<ShieldCheck size={20} />} tone="violet" context="Hotel superadmin · control features & data per hotel" onClose={close}
    footer={<><button className="ds-btn" onClick={() => { access.setAll(true); ui.toast('All features enabled') }}>Enable all</button><button className="ds-btn" onClick={() => { access.setAll(false); ui.toast('All features turned off for managers') }}>Turn all off</button><button className="ds-btn dark" onClick={close}>Done</button></>}>
    <p className="ds-muted">Managers of this hotel see only what is switched on. Superadmins always see everything. {enabled} of {total} enabled.</p>
    <div className="hp-access">{featureGroups.map((g) => <section key={g.group}>
      <h3>{g.group}</h3>
      {g.items.map(([key, label, hint]) => <label key={key} className="hp-access-row"><span><b>{label}</b><small>{hint}</small></span>
        <Toggle checked={access.features[key as FeatureKey]} label={label} onChange={(v) => { access.set(key as FeatureKey, v); ui.toast(`${label} ${v ? 'enabled' : 'disabled'} for ${hotelName}`) }} /></label>)}
    </section>)}</div>
  </Modal>
}

/** Small header button that only superadmins see. */
export function AccessButton({ hotelId, hotelName }: { hotelId: string; hotelName: string }) {
  const { superadmin } = useHotelAccess(hotelId)
  const [open, setOpen] = useState(false)
  if (!superadmin) return null
  return <><button className="ds-btn" onClick={() => setOpen(true)}><ShieldCheck size={16} />Access</button>{open && <AccessPanel hotelId={hotelId} hotelName={hotelName} close={() => setOpen(false)} />}</>
}

export function Locked({ label }: { label: string }) {
  return <div className="hp-locked"><Lock size={18} /><b>{label} is turned off</b><small>The hotel superadmin controls this feature.</small></div>
}

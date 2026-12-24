import { useSession } from '../session/session'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowUpDown, BatteryCharging, Bug, Camera, Check, Droplets, KeyRound, Paintbrush, Sparkles, TriangleAlert, Wrench, X, Zap } from 'lucide-react'
import * as D from '../design/data'
import { Avatar, Modal, Pill, useUI } from '../design/kit'
import { nextWorkOrderId, useStore } from '../design/store'
import { detectWorkOrder } from '../design/ai/engine'

const catIcon: Record<string, typeof Wrench> = { Plumbing: Droplets, Electrical: Zap, Lift: ArrowUpDown, Generator: BatteryCharging, Painting: Paintbrush, 'Pest control': Bug, 'Doors & locks': KeyRound, Cleaning: Sparkles, General: Wrench }
const checklists: Record<string, string[]> = {
  Plumbing: ['Isolate water supply', 'Find and fix the leak', 'Pressure test', 'Tenant sign-off'], Electrical: ['Isolate circuit', 'Test & repair', 'Safety check', 'Tenant sign-off'],
  Lift: ['Take lift out of service', 'Vendor inspection', 'Test 10 cycles', 'Return to service'], Generator: ['Shut down safely', 'Service / repair', 'Load test', 'Log run hours'],
  Painting: ['Prep surface', 'Two coats', 'Clean up', 'Photo proof'], 'Pest control': ['Treatment', 'Seal entry points', 'Follow-up visit'], 'Doors & locks': ['Inspect', 'Repair or replace', 'Hand over keys'],
  Cleaning: ['Clean area', 'Dispose waste', 'Photo proof'], General: ['Inspect and diagnose', 'Fix', 'Tenant sign-off'],
}
const sla: Record<string, { due: string; text: string }> = { Urgent: { due: '12 Dec', text: 'Respond in 1 h · fix within 4 h' }, High: { due: '13 Dec', text: 'Fix within 24 h' }, Normal: { due: '15 Dec', text: 'Fix within 3 days' }, Low: { due: '20 Dec', text: 'Fix within a week' } }
const prioTone: Record<string, D.Tone> = { Urgent: 'red', High: 'amber', Normal: 'neutral', Low: 'neutral' }
const recentPlaces = ['Lakeview B · 7D', 'Lakeview B · 7C', 'Lakeview A', 'Plaza G-14', 'Plaza 1-B2', 'Green Court', 'Gulshan Business Tower']

export function WorkOrderFlow({ where = '', title = '', onCreated, close }: { where?: string; title?: string; onCreated?: (id: string) => void; close: () => void }) {
  const hotel = useSession().account.workspace?.service === 'hotel'
  const { ds, update } = useStore()
  const ui = useUI()
  const [text, setText] = useState(title)
  const [place, setPlace] = useState(where)
  const [cat, setCat] = useState<string | null>(null)       // null = follow AI
  const [prio, setPrio] = useState<string | null>(null)
  const [who, setWho] = useState<string | null>(null)
  const [due, setDue] = useState<string | null>(null)
  const [notify, setNotify] = useState(!hotel)
  const [photo, setPhoto] = useState<string | null>(null)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const ai = useMemo(() => detectWorkOrder(text, ds), [text, ds])
  const category = cat ?? ai.category
  const priority = prio ?? ai.priority
  const location = place || ai.where
  const load = (name: string) => ds.workOrders.filter((w) => w.who === name && w.status !== 'Done').length
  const owner = D.categoryOwner[category] ?? 'Rafiq Khan'
  const people = useMemo(() => {
    const fit = (n: string) => n === owner ? 0 : ds.employees.some((e) => e.name === n && e.dept === 'Maintenance') ? 1 : 2
    return [...D.vendorsAndStaff].sort((a, b) => fit(a) - fit(b) || load(a) - load(b)).slice(0, 5)
  }, [owner, ds.workOrders]) // eslint-disable-line react-hooks/exhaustive-deps
  const recommended = ai.who || people[0]!
  const assignee = who ?? recommended
  const dueDate = due ?? (ai.due || sla[priority]!.due)
  const placeKey = location.split('·').pop()?.trim().toLowerCase() ?? ''
  const duplicate = location ? ds.workOrders.find((w) => w.status !== 'Done' && w.category === category && placeKey && w.where.toLowerCase().includes(placeKey)) : undefined

  function create(e?: FormEvent) {
    e?.preventDefault()
    if (text.trim().length < 3) { setError('Describe what needs fixing.'); return }
    if (!location.trim()) { setError('Add where the problem is.'); return }
    let id = ''
    update((d) => {
      id = nextWorkOrderId(d)
      d.workOrders.unshift({ id, title: ai.title || text.trim(), where: location.trim(), who: assignee, priority: priority as D.WorkOrder['priority'], status: 'Assigned', category, created: '12 Dec', due: dueDate, cost: 0, source: 'Staff',
        checklist: checklists[category]!.map((t) => ({ text: hotel ? t.replace('Tenant', 'Supervisor') : t, done: false })), parts: [], notes: [photo ? `Photo attached: ${photo}` : '', notify ? 'Tenant notified by SMS' : ''].filter(Boolean) })
    })
    ui.toast(`${id} created · ${assignee} · due ${dueDate}${notify ? ' · tenant notified' : ''}`)
    onCreated?.(id); close()
  }
  function addToDuplicate() {
    if (!duplicate) return
    update((d) => { const w = d.workOrders.find((x) => x.id === duplicate.id); if (w) w.notes.push(`Also reported: ${text.trim() || 'same issue'}`) })
    ui.toast(`Added to ${duplicate.id} instead of creating a duplicate`); close()
  }
  const Icon = catIcon[category] ?? Wrench

  return <Modal wide title={where ? `Work order · ${where}` : 'New work order'} icon={<Icon size={20} />} tone={priority === 'Urgent' ? 'red' : 'amber'} context="Maintenance · request → assign → fix → check → close" onClose={close}
    footer={<><button className="ds-btn" onClick={close}>Cancel</button><button className="ds-btn dark" form="wo-flow"><Check size={16} />Create work order</button></>}>
    <form id="wo-flow" className="wo-flow" onSubmit={create}>
      <label className="ds-label">What needs fixing?
        <textarea className="ds-input" rows={2} autoFocus value={text} placeholder="e.g. Water leaking from the bathroom ceiling, getting worse" onChange={(e) => { setText(e.target.value); setError('') }} />
      </label>
      {text.trim().length > 3 && <div className="wo-ai"><Sparkles size={14} />Detected <b>{ai.category}</b>{ai.priority !== 'Normal' && <> · <b>{ai.priority}</b></>}{ai.where && <> · <b>{ai.where}</b></>}{ai.who && <> · <b>{ai.who}</b></>}<span className="grow" /><small>Fields below update as you type</small></div>}

      <div className="wo-section"><span className="wo-h">Category</span>
        <div className="wo-cats">{D.woCategories.map((c) => { const I = catIcon[c] ?? Wrench; return <button type="button" key={c} className={`wo-cat ${category === c ? 'on' : ''}`} aria-pressed={category === c} onClick={() => { setCat(c); setWho(null) }}>
          <I size={18} /><span>{c}</span>{c === ai.category && ai.confident && cat === null && <i className="wo-badge">AI</i>}</button> })}</div></div>

      <div className="wo-grid">
        <label className="ds-label">Where
          <input className="ds-input" value={place} placeholder={ai.where || 'Unit, shop or building'} onChange={(e) => { setPlace(e.target.value); setError('') }} list="wo-places" />
          <datalist id="wo-places">{!hotel && recentPlaces.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <div className="ds-label">Priority
          <div className="wo-prio">{(['Urgent', 'High', 'Normal', 'Low'] as const).map((p) => <button type="button" key={p} className={`p-${p.toLowerCase()} ${priority === p ? 'on' : ''}`} aria-pressed={priority === p} onClick={() => { setPrio(p); setDue(null) }}>{p}</button>)}</div>
          <small className="wo-sla">{sla[priority]!.text}</small>
        </div>
      </div>

      <div className="wo-section"><span className="wo-h">Assign to <small>sorted by skill, then workload</small></span>
        <div className="wo-people">{people.map((p) => <button type="button" key={p} className={`wo-person ${assignee === p ? 'on' : ''}`} aria-pressed={assignee === p} onClick={() => setWho(p)}>
          <Avatar initials={p.split(/\s+/).map((x) => x[0]).join('').slice(0, 2)} /><span><b>{p}</b><small>{load(p)} open job{load(p) === 1 ? '' : 's'}</small></span>{p === recommended && <i className="wo-badge">Best fit</i>}</button>)}</div></div>

      <div className="wo-grid">
        <div className="ds-label">Due
          <div className="wo-prio due">{['12 Dec', '13 Dec', '15 Dec', '20 Dec'].map((d, i) => <button type="button" key={d} className={dueDate === d ? 'on' : ''} onClick={() => setDue(d)}>{['Today', 'Tomorrow', 'This week', 'Next week'][i]}<small>{d}</small></button>)}</div>
        </div>
        <div className="ds-label">Extras
          <div className="wo-extras">
            {!hotel && <label className="ds-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Notify tenant by SMS</label>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0]?.name ?? null)} />
            {photo ? <span className="wo-photo"><Camera size={14} />{photo}<button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)}><X size={13} /></button></span>
              : <button type="button" className="ds-btn sm" onClick={() => fileRef.current?.click()}><Camera size={14} />Add photo</button>}
          </div>
        </div>
      </div>

      {duplicate && <div className="wo-dup"><TriangleAlert size={16} /><span><b>{duplicate.id}</b> is already open for {duplicate.category.toLowerCase()} at {duplicate.where} ({duplicate.status}, {duplicate.who}).</span><button type="button" className="ds-btn sm" onClick={addToDuplicate}>Add note to {duplicate.id}</button></div>}

      <div className="wo-preview"><span className="wo-h">Checklist the technician will get</span>
        <ol>{checklists[category]!.map((t) => <li key={t}>{t}</li>)}</ol>
        <div className="wo-summary"><Pill tone={prioTone[priority]}>{priority}</Pill><span>{category}</span><span>→ {assignee}</span><span>due {dueDate}</span></div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  </Modal>
}

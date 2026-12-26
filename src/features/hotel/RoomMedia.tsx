import { useEffect, useMemo, useState } from 'react'
import { BedDouble, ChevronLeft, ChevronRight, Film, ImagePlus, Link2, Maximize2, RotateCcw, ScanEye, ShieldCheck, Trash2, Upload, Users, Video } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Modal, Segmented, useUI } from '../design/kit'
import type { RoomRow } from './roomBoard'
import { roomStates, stateLabel, type RoomState } from './occupancy'
import { checkVideoLink, MAX_PHOTOS, MAX_VIDEO_MB, MEDIA_EVENT, mediaFor, resetMedia, resizePhoto, saveMedia, storeVideo, videoUrl, type MediaView } from './roomMedia'
import './media.css'

// ---------------------------------------------------------------- counts
export function RoomCountBar({ by, total, link }: { by: Record<RoomState, number>; total: number; link?: (s: RoomState) => string }) {
  return <div className="rc">
    <div className="rc-bar" role="img" aria-label={roomStates.map((s) => `${by[s]} ${stateLabel[s].toLowerCase()}`).join(', ')}>
      {roomStates.map((s) => by[s] > 0 && <i key={s} data-s={s} style={{ flexGrow: by[s] }} title={`${stateLabel[s]} · ${by[s]}`} />)}
    </div>
    <ul className="rc-list">
      {roomStates.map((s) => {
        const body = <><i data-s={s} /><span>{stateLabel[s]}</span><b>{by[s]}</b><small>{total ? Math.round(100 * by[s] / total) : 0}%</small></>
        return <li key={s}>{link ? <Link to={link(s)} title={`Show ${stateLabel[s].toLowerCase()} rooms`}>{body}</Link> : <div>{body}</div>}</li>
      })}
    </ul>
  </div>
}

// ---------------------------------------------------------------- CCTV
type Door = { number: string; status: RoomState }
export type Camera = { id: string; name: string; kind: 'lobby' | 'entrance' | 'corridor'; floor?: string; doors: Door[] }

export function camerasFor(rows: Pick<RoomRow, 'floor' | 'status' | 'room'>[]): Camera[] {
  const floors = [...new Set(rows.map((r) => r.floor))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  return [
    { id: 'lobby', name: 'Lobby & reception', kind: 'lobby', doors: [] },
    { id: 'entrance', name: 'Main entrance', kind: 'entrance', doors: [] },
    ...floors.map((f) => ({ id: 'floor-' + f, kind: 'corridor' as const, floor: f, name: f === 'Unassigned' ? 'Service corridor' : `Floor ${f} corridor`,
      doors: rows.filter((r) => r.floor === f).sort((a, b) => a.room.number.localeCompare(b.room.number, 'en', { numeric: true })).map((r) => ({ number: r.room.number, status: r.status })) })),
  ]
}

function useSeconds() {
  const [s, set] = useState(() => new Date().getSeconds())
  useEffect(() => { const t = window.setInterval(() => set(new Date().getSeconds()), 1000); return () => window.clearInterval(t) }, [])
  return String(s).padStart(2, '0')
}

const light: Record<RoomState, string> = { Available: '#6ee7b7', Occupied: '#fbbf24', Arrivals: '#93c5fd', Cleaning: '#c4b5fd', Blocked: '#9ca3af' }
const top = (x: number) => x * 30 / 62
const bot = (x: number) => 90 - x * 38 / 62
const slots = [[5, 21], [29, 41], [46, 54], [57, 60.5]] as const

function doorShape(i: number, total: number) {
  const left = i % 2 === 0
  const slot = slots[Math.floor(i / 2)]
  if (!slot || i >= total) return null
  const [a, b] = slot
  const yTop = (x: number) => top(x) + (bot(x) - top(x)) * 0.3
  const fx = (x: number) => left ? x : 160 - x
  const pts = [[a, yTop(a)], [b, yTop(b)], [b, bot(b)], [a, bot(a)]].map(([x, y]) => `${fx(x!)},${y}`).join(' ')
  const mid = (a + b) / 2
  return { pts, x: fx(mid), labelY: yTop(mid) - 2.5, floorY: bot(mid) + 1, scale: 1 - mid / 62 * 0.62, size: Math.max(3, 6.5 - mid / 12), left }
}

function Walker({ to, k }: { to: { x: number; y: number; s: number } | null; k: string }) {
  if (!to) return null
  return <g key={k} className="cc-walker" style={{ ['--tx' as string]: to.x + 'px', ['--ty' as string]: to.y + 'px', ['--s' as string]: String(to.s) }}>
    <circle cx="0" cy="-17" r="3.6" fill="#d9d9d9" />
    <path d="M-4 -12.5h8l1.5 10h-3l-.5 9h-2.2l-.3-8-.3 8h-2.2l-.5-9h-3z" fill="#bfc5c9" />
  </g>
}

function Scene({ cam, focus, k }: { cam: Camera; focus?: string; k: string }) {
  if (cam.kind === 'corridor') {
    const doors = cam.doors.slice(0, 8)
    const target = doors.findIndex((d) => d.number === focus)
    const t = target >= 0 ? doorShape(target, doors.length) : null
    return <svg viewBox="0 0 160 90" aria-hidden="true">
      <path fill="#3a4247" d="M0 0h160L98 30H62z" />
      <path fill="#2b3135" d="M0 90l62-38h36l62 38z" />
      <path fill="#4b555b" d="M0 0l62 30v22L0 90z" /><path fill="#454e54" d="M160 0L98 30v22l62 38z" />
      <path fill="#56616a" d="M62 30h36v22H62z" />
      <path fill="#2f363a" d="M73 36h14v16H73z" /><text x="80" y="34.5" fontSize="3" fill="#7dd87d" textAnchor="middle">EXIT</text>
      {[6, 15, 22, 27].map((y, i) => <ellipse key={y} cx="80" cy={y} rx={9 - i * 2} ry={1.6 - i * 0.3} fill="#eef3f0" opacity={0.85 - i * 0.12} />)}
      <path d="M80 90L80 52" stroke="#ffffff10" strokeWidth="14" />
      {doors.map((d, i) => {
        const s = doorShape(i, doors.length)
        if (!s) return null
        return <g key={d.number}>
          <polygon points={s.pts} fill={d.status === 'Blocked' ? '#3d4246' : '#6a5847'} stroke="#1d2226" strokeWidth=".6" />
          <circle cx={s.x + (s.left ? 2 : -2) * s.scale} cy={s.labelY - s.size * 0.9} r={1.1 * s.scale + 0.3} fill={light[d.status]} className={d.status === 'Occupied' ? 'cc-led' : ''} />
          <text x={s.x} y={s.labelY} fontSize={s.size} fill="#e5e7eb" textAnchor="middle" fontWeight="700">{d.number}</text>
          {d.status === 'Cleaning' && <g transform={`translate(${s.x + (s.left ? 7 : -7) * s.scale} ${s.floorY}) scale(${s.scale})`}><path fill="#a99be0" d="M-6 -11h12v9h-12z" /><circle cx="-4" cy="-1" r="1.5" fill="#222" /><circle cx="4" cy="-1" r="1.5" fill="#222" /></g>}
          {d.status === 'Blocked' && <polyline points={s.pts.split(' ').filter((_, j) => j % 2 === 0).join(' ')} stroke="#facc15" strokeWidth={1.4 * s.scale} strokeDasharray="2 1.5" fill="none" />}
        </g>
      })}
      <Walker k={k} to={t && { x: t.x + (t.left ? 9 : -9) * t.scale, y: t.floorY, s: t.scale * 1.05 }} />
    </svg>
  }
  if (cam.kind === 'lobby') return <svg viewBox="0 0 160 90" aria-hidden="true">
    <path fill="#4a4540" d="M0 0h160v52H0z" /><path fill="#2f2b28" d="M0 52h160v38H0z" />
    <path fill="#5c544c" d="M14 10h44v30H14z" /><path fill="#3b3631" d="M18 14h36v22H18z" />
    {[30, 80, 130].map((x) => <ellipse key={x} cx={x} cy="4" rx="10" ry="2" fill="#f5efe3" opacity=".7" />)}
    <path fill="#6f655a" d="M70 40h66v18H70z" /><path fill="#837768" d="M68 38h70v4H68z" />
    <circle cx="103" cy="32" r="3.5" fill="#cfcfcf" /><path fill="#9aa0a6" d="M98 36h10v3H98z" />
    <path fill="#3f6b4a" d="M146 58c-6-10-2-20 3-22 4 4 6 14-3 22z" /><path fill="#5a4b3d" d="M143 58h7v6h-7z" />
    <path fill="#262320" d="M20 66h40v8H20z" />
    <Walker k={k} to={focus ? { x: 92, y: 64, s: 0.95 } : null} />
  </svg>
  return <svg viewBox="0 0 160 90" aria-hidden="true">
    <path fill="#1f2a33" d="M0 0h160v40H0z" /><path fill="#3d4349" d="M0 40h160v50H0z" />
    <path fill="#545b62" d="M30 8h100v42H30z" /><path fill="#8fb4c9" opacity=".45" d="M62 20h36v30H62z" /><path stroke="#2b3237" d="M80 20v30" />
    <path fill="#2b3237" d="M52 14h56v5H52z" /><text x="80" y="18" fontSize="3.6" fill="#e5e7eb" textAnchor="middle" fontWeight="700">HOTEL</text>
    <g className="cc-car"><path fill="#7d8790" d="M8 70h40l-4-8H16z" /><path fill="#5f6870" d="M4 70h48v8H4z" /><circle cx="14" cy="78" r="3.5" fill="#111" /><circle cx="42" cy="78" r="3.5" fill="#111" /></g>
    <path stroke="#ffffff30" strokeDasharray="6 5" d="M0 86h160" />
    <Walker k={k} to={focus ? { x: 80, y: 52, s: 0.8 } : null} />
  </svg>
}

export function CctvFeed({ cam, date, time, focus, motion, label, onOpen, small }: {
  cam: Camera; date: string; time?: string; focus?: string; motion?: string; label?: string; onOpen?: () => void; small?: boolean
}) {
  const seconds = useSeconds()
  const clock = time ?? new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const no = String(cameraNo(cam)).padStart(2, '0')
  const body = <>
    <Scene cam={cam} focus={focus} k={(motion ?? '') + clock} />
    <span className="cc-noise" aria-hidden="true" />
    <div className="cc-hud"><span>CAM {no} · {cam.name}</span><span className="cc-rec"><i />REC</span></div>
    <div className="cc-stamp">{date} {clock}:{seconds}</div>
    {motion && <div className="cc-motion"><ScanEye size={small ? 10 : 13} />{motion}</div>}
  </>
  const name = label ?? `Camera ${no}, ${cam.name}${motion ? ', ' + motion : ''}`
  return onOpen ? <button type="button" className={`cc ${small ? 'sm' : ''}`} data-motion={!!motion} onClick={onOpen} aria-label={'Show ' + name}>{body}</button>
    : <figure className={`cc ${small ? 'sm' : ''}`} data-motion={!!motion} role="img" aria-label={name}>{body}</figure>
}
const cameraNo = (cam: Camera) => cam.kind === 'lobby' ? 1 : cam.kind === 'entrance' ? 2 : 3 + (Number.parseInt(cam.floor ?? '', 10) || 0)

/** Grid of live feeds. Follows the latest activity unless the user picks a camera. */
export function CameraWall({ cams, date, time, room, message }: { cams: Camera[]; date: string; time?: string; room?: string; message?: string }) {
  const [pick, setPick] = useState<string>()
  const [follow, setFollow] = useState(true)
  const active = cams.find((c) => c.doors.some((d) => d.number === room))
  const arrival = /checked in|reserved|waiting/i.test(message ?? '')
  const motionOf = (c: Camera) => !room ? undefined : c === active ? `Motion · Room ${room}` : c.kind === 'lobby' && arrival ? 'Guest at reception' : undefined
  const main = (follow ? (active ?? cams.find((c) => c.id === pick)) : cams.find((c) => c.id === pick)) ?? cams[0]!
  return <div className="cc-wall">
    <div className="cc-main">
      <CctvFeed cam={main} date={date} time={time} focus={motionOf(main) ? room : undefined} motion={motionOf(main)} />
    </div>
    <div className="cc-side">
      <label className="cc-follow"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />Follow activity</label>
      <div className="cc-thumbs">
        {cams.map((c) => <div key={c.id} className="cc-thumb" data-on={c.id === main.id}>
          <CctvFeed small cam={c} date={date} time={time} focus={motionOf(c) ? room : undefined} motion={motionOf(c)} onOpen={() => { setPick(c.id); setFollow(false) }} />
        </div>)}
      </div>
      <p className="cc-privacy"><ShieldCheck size={14} />Cameras cover public areas only — never inside guest rooms.</p>
    </div>
  </div>
}

// ---------------------------------------------------------------- room viewer
const tabs = ['Photos', 'Video tour', 'Camera'] as const
type Tab = typeof tabs[number]

export function useRoomMedia(ws: string, room: { number: string; type: string }) {
  const [media, set] = useState<MediaView>(() => mediaFor(ws, room))
  useEffect(() => {
    const sync = () => set(mediaFor(ws, room))
    sync()
    window.addEventListener(MEDIA_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(MEDIA_EVENT, sync); window.removeEventListener('storage', sync) }
  }, [ws, room.number, room.type])
  return media
}

function Player({ src, poster }: { src: string; poster?: string }) {
  const [url, setUrl] = useState<string>()
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true, made = ''
    setError(''); setUrl(undefined)
    videoUrl(src).then((u) => { if (!alive) { if (u.startsWith('blob:')) URL.revokeObjectURL(u); return } made = u; setUrl(u) }).catch((e: Error) => alive && setError(e.message))
    return () => { alive = false; if (made.startsWith('blob:')) URL.revokeObjectURL(made) }
  }, [src])
  if (error) return <div className="rm-empty" role="alert"><Film size={26} />{error}</div>
  if (!url) return <div className="rm-empty"><Film size={26} />Loading video…</div>
  return <video className="rm-video" src={url} poster={poster} controls playsInline preload="metadata"
    onError={() => setError('This video can’t be played. Check the link, or upload an MP4 or WebM file.')} />
}

export function RoomMediaModal({ ws, row, cams, date, time, money, editable = true, onClose, initial = 'Photos' }: {
  ws: string; row: RoomRow; cams: Camera[]; date: string; time?: string; money?: (n: number) => string; editable?: boolean; onClose: () => void; initial?: Tab
}) {
  const ui = useUI()
  const { room } = row
  const media = useRoomMedia(ws, room)
  const [tab, setTab] = useState<Tab>(initial)
  const [i, setI] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [link, setLink] = useState('')
  const photo = media.photos[Math.min(i, media.photos.length - 1)]
  const cam = useMemo(() => cams.find((c) => c.doors.some((d) => d.number === room.number)), [cams, room.number])
  const guest = row.current ?? row.reservations[0]

  useEffect(() => {
    if (tab !== 'Photos') return
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select')) return
      if (e.key === 'ArrowRight') setI((n) => (n + 1) % Math.max(1, media.photos.length))
      if (e.key === 'ArrowLeft') setI((n) => (n - 1 + media.photos.length) % Math.max(1, media.photos.length))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [tab, media.photos.length])

  function commit(next: Partial<MediaView>, note: string) {
    try {
      const { sample: _s, ...base } = media
      saveMedia(ws, room.number, { ...base, ...next })
      setError(''); ui.toast(note)
      return true
    } catch (e) { setError((e as Error).message); return false }
  }
  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    const room_ = MAX_PHOTOS - (media.sample ? 0 : media.photos.length)
    if (room_ <= 0) return setError(`Up to ${MAX_PHOTOS} photos per room. Remove one first.`)
    setBusy(true); setError('')
    try {
      const list = [...files].slice(0, room_)
      const done = await Promise.all(list.map((f) => resizePhoto(f)))
      const base = media.sample ? [] : media.photos
      if (commit({ photos: [...base, ...done] }, `${done.length} photo${done.length === 1 ? '' : 's'} added`)) setI(base.length)
      if (files.length > room_) ui.toast(`Added ${room_} — up to ${MAX_PHOTOS} photos per room`)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  async function addVideo(file: File | undefined) {
    if (!file) return
    setBusy(true); setError('')
    try { const ref = await storeVideo(ws, room.number, file); commit({ video: ref, videoName: file.name }, 'Video tour uploaded') }
    catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  function useLink() {
    try { const href = checkVideoLink(link); if (commit({ video: href, videoName: new URL(href).pathname.split('/').pop() || 'Video link' }, 'Video link saved')) setLink('') }
    catch (e) { setError((e as Error).message) }
  }

  return <Modal wide title={<>Room {room.number}<small className="rm-sub">{room.type}</small></>} icon={<BedDouble size={18} />} tone="blue" onClose={onClose}>
    <div className="rm">
      <div className="rm-facts">
        <span className="rm-state" data-s={row.status}><i />{stateLabel[row.status]}</span>
        <span><Users size={14} />Sleeps {room.capacity}</span>
        {money && <span>{money(room.rate)} / night</span>}
        <span>{row.floor === 'Unassigned' ? 'No floor' : 'Floor ' + row.floor}</span>
        {guest && <span>{row.current ? 'In house' : 'Next'}: <b>{guest.guest}</b></span>}
      </div>
      <Segmented items={tabs} value={tab} onChange={(t) => { setTab(t as Tab); setError('') }} label="Room media" />
      {error && <div className="rm-error" role="alert">{error}</div>}

      {tab === 'Photos' && <>
        {photo ? <div className="rm-stage">
          <img src={photo} alt={`Room ${room.number} photo ${i + 1} of ${media.photos.length}`} />
          {media.photos.length > 1 && <>
            <button className="rm-nav l" aria-label="Previous photo" onClick={() => setI((n) => (n - 1 + media.photos.length) % media.photos.length)}><ChevronLeft size={20} /></button>
            <button className="rm-nav r" aria-label="Next photo" onClick={() => setI((n) => (n + 1) % media.photos.length)}><ChevronRight size={20} /></button>
          </>}
          <span className="rm-count">{i + 1} / {media.photos.length}{media.sample ? ' · sample photos' : ''}</span>
          <a className="rm-full" href={photo} target="_blank" rel="noreferrer" aria-label="Open full size"><Maximize2 size={15} /></a>
        </div> : <div className="rm-empty"><ImagePlus size={26} />No photos yet. Add some so staff and guests know the room.</div>}
        <div className="rm-thumbs">
          {media.photos.map((p, n) => <div key={n} className="rm-thumb" data-on={n === i}>
            <button onClick={() => setI(n)} aria-label={`Show photo ${n + 1}`}><img src={p} alt="" /></button>
            {editable && !media.sample && <button className="rm-x" aria-label={`Remove photo ${n + 1}`} onClick={() => { if (commit({ photos: media.photos.filter((_, j) => j !== n) }, 'Photo removed')) setI(0) }}><Trash2 size={12} /></button>}
          </div>)}
        </div>
        {editable && <div className="rm-tools">
          <label className="ds-btn" aria-disabled={busy}><Upload size={15} />{busy ? 'Adding…' : media.sample ? 'Upload real photos' : 'Add photos'}
            <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { void addPhotos(e.target.files); e.target.value = '' }} /></label>
          <small>JPG or PNG · up to {MAX_PHOTOS} · resized automatically. ← → to browse.</small>
        </div>}
      </>}

      {tab === 'Video tour' && <>
        {media.video ? <Player src={media.video} poster={media.photos[0]} /> : <div className="rm-empty"><Video size={26} />No video tour yet.</div>}
        {media.video && <p className="rm-note"><Film size={14} />{media.videoName ?? 'Room tour'}{media.sample ? ' · sample until you add your own' : ''}</p>}
        {editable && <div className="rm-tools col">
          <div className="rm-row">
            <label className="ds-btn" aria-disabled={busy}><Upload size={15} />{busy ? 'Saving…' : 'Upload video'}
              <input type="file" accept="video/mp4,video/webm,video/quicktime" hidden disabled={busy} onChange={(e) => { void addVideo(e.target.files?.[0]); e.target.value = '' }} /></label>
            <small>MP4 or WebM · under {MAX_VIDEO_MB} MB · stored on this device</small>
          </div>
          <form className="rm-row" onSubmit={(e) => { e.preventDefault(); useLink() }}>
            <Link2 size={15} /><input className="ds-input" type="url" placeholder="Or paste a video link (https://…/tour.mp4)" value={link} onChange={(e) => { setLink(e.target.value); setError('') }} aria-label="Video link" />
            <button className="ds-btn" disabled={!link.trim()}>Use link</button>
          </form>
          {!media.sample && media.video && <button className="ds-btn rm-remove" onClick={() => commit({ video: undefined, videoName: undefined }, 'Video removed')}><Trash2 size={15} />Remove video</button>}
        </div>}
      </>}

      {tab === 'Camera' && (cam ? <>
        <CctvFeed cam={cam} date={date} time={time} focus={room.number} motion={row.status === 'Occupied' || row.status === 'Arrivals' ? `Room ${room.number} door` : undefined} />
        <p className="rm-note"><ShieldCheck size={14} />Corridor camera outside room {room.number}. There are no cameras inside guest rooms. Footage is kept 30 days and only managers can view it.</p>
      </> : <div className="rm-empty"><ScanEye size={26} />No camera covers this room’s corridor yet. Give the room a floor to link it.</div>)}

      {editable && !media.sample && tab !== 'Camera' && <button className="rm-reset" onClick={() => { if (window.confirm(`Remove all photos and the video for room ${room.number}?`)) { resetMedia(ws, room.number); setI(0); ui.toast('Room media cleared') } }}><RotateCcw size={13} />Clear room media</button>}
    </div>
  </Modal>
}

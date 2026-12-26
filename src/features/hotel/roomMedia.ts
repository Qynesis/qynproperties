import type { Room } from './stays'

// Photos and a video tour per room, per hotel workspace.
// Photos are resized JPEG data URLs (or sample paths) in localStorage; uploaded videos are
// blobs in IndexedDB because they are far too large for localStorage.
export type RoomMedia = { photos: string[]; video?: string; videoName?: string }
export type MediaView = RoomMedia & { sample: boolean }

const KEY = (ws: string) => 'qynesis:room-media:' + ws
export const MEDIA_EVENT = 'qynesis:room-media-change'
export const MAX_PHOTOS = 8
export const MAX_VIDEO_MB = 60
const IDB = 'idb:'

const samples: [RegExp, string[]][] = [
  [/suite|family/i, ['/region-7.webp', '/region-3.webp', '/estate-0.webp', '/region-4.webp']],
  [/king|deluxe/i, ['/region-3.webp', '/region-0.webp', '/region-5.webp']],
  [/queen|classic|twin|single|double/i, ['/region-3.webp', '/estate-0.webp', '/region-5.webp']],
]

export function sampleMedia(room: Pick<Room, 'type'>): RoomMedia {
  return { photos: samples.find(([re]) => re.test(room.type))?.[1] ?? ['/region-3.webp', '/region-5.webp'], video: '/hotel.webm', videoName: 'Sample room tour' }
}

function readAll(ws: string): Record<string, RoomMedia> {
  try { return JSON.parse(localStorage.getItem(KEY(ws)) ?? '{}') ?? {} } catch { return {} }
}
function writeAll(ws: string, all: Record<string, RoomMedia>) {
  try { localStorage.setItem(KEY(ws), JSON.stringify(all)) } catch {
    throw Error('Browser storage is full. Remove some photos and try again.')
  }
  window.dispatchEvent(new Event(MEDIA_EVENT))
}

export function mediaFor(ws: string, room: Pick<Room, 'number' | 'type'>): MediaView {
  const saved = readAll(ws)[room.number]
  return saved ? { ...saved, sample: false } : { ...sampleMedia(room), sample: true }
}

export function saveMedia(ws: string, number: string, media: RoomMedia) {
  if (media.photos.length > MAX_PHOTOS) throw Error(`Up to ${MAX_PHOTOS} photos per room.`)
  const all = readAll(ws)
  const old = all[number]
  writeAll(ws, { ...all, [number]: media })
  if (old?.video?.startsWith(IDB) && old.video !== media.video) void dropVideo(old.video)
}

export function resetMedia(ws: string, number: string) {
  const all = readAll(ws)
  const old = all[number]
  delete all[number]
  writeAll(ws, all)
  if (old?.video?.startsWith(IDB)) void dropVideo(old.video)
}

export function checkVideoLink(link: string) {
  let url: URL
  try { url = new URL(link.trim()) } catch { throw Error('Enter a full link that starts with https://') }
  if (!/^https?:$/.test(url.protocol)) throw Error('Only http and https links are supported.')
  if (/youtube\.com|youtu\.be|vimeo\.com/i.test(url.hostname)) throw Error('Use a direct video file link (.mp4 or .webm), not a YouTube or Vimeo page.')
  return url.href
}

export async function resizePhoto(file: File, max = 1400) {
  if (!file.type.startsWith('image/')) throw Error(`${file.name} is not an image.`)
  const bitmap = await createImageBitmap(file).catch(() => { throw Error(`${file.name} could not be read.`) })
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}

// ---------- IndexedDB video storage ----------
function db(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    if (!('indexedDB' in window)) return fail(Error('This browser cannot store videos. Use a video link instead.'))
    const req = indexedDB.open('qynesis-media', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('videos')
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(Error('Video storage is unavailable. Use a video link instead.'))
  })
}
async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((ok, fail) => {
    const req = run(d.transaction('videos', mode).objectStore('videos'))
    req.onsuccess = () => { ok(req.result); d.close() }
    req.onerror = () => { d.close(); fail(req.error?.name === 'QuotaExceededError' ? Error('Not enough storage for this video. Try a shorter clip or a link.') : Error('The video could not be saved.')) }
  })
}

export async function storeVideo(ws: string, number: string, file: File) {
  if (!file.type.startsWith('video/')) throw Error(`${file.name} is not a video file.`)
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw Error(`Videos must be under ${MAX_VIDEO_MB} MB. This one is ${Math.round(file.size / 1048576)} MB.`)
  const id = `${ws}/${number}/${Date.now()}`
  await tx('readwrite', (s) => s.put(file, id))
  return IDB + id
}

/** Resolves a stored video reference to something a <video> can play. Caller revokes blob: URLs. */
export async function videoUrl(ref: string) {
  if (!ref.startsWith(IDB)) return ref
  const blob = await tx<Blob | undefined>('readonly', (s) => s.get(ref.slice(IDB.length)))
  if (!blob) throw Error('This uploaded video is no longer on this device. Upload it again.')
  return URL.createObjectURL(blob)
}

async function dropVideo(ref: string) {
  try { await tx('readwrite', (s) => s.delete(ref.slice(IDB.length))) } catch { /* already gone */ }
}

import { useEffect, useRef } from 'react'

type Point = [number, number, number]
type View = 'rendered' | 'wireframe'

export function BuildingCanvas({ view = 'rendered', floors = 8, rotation = 0, activeFloor = 0, layer = 'occupancy', vacancyRatio }: {
  view?: View; floors?: number; rotation?: number; activeFloor?: number; layer?: string; vacancyRatio?: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context) return
    const ctx = context

    function paint() {
      if (!element) return
      const { width, height } = element.getBoundingClientRect()
      if (!width || !height) return
      const pixelRatio = window.devicePixelRatio || 1
      element.width = Math.round(width * pixelRatio)
      element.height = Math.round(height * pixelRatio)
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const isWire = view === 'wireframe'
      const angle = (rotation % 4) * Math.PI / 2
      const cos = Math.round(Math.cos(angle))
      const sin = Math.round(Math.sin(angle))
      const scale = isWire ? Math.min(width / 430, height / 215) : Math.min(width / 480, height / 255)
      const cx = width * (isWire ? .54 : .51)
      const cy = height * (isWire ? .78 : .77)
      const unit = Math.min(14, 108 / floors)

      function project([x, y, z]: Point): [number, number] {
        const a = x * cos - y * sin
        const b = x * sin + y * cos
        return [cx + (a - b) * .88 * scale, cy + ((a + b) * .39 - z) * scale]
      }

      function shape(points: Point[], fill: string, stroke = 'transparent', close = true) {
        ctx.beginPath()
        points.forEach((point, index) => {
          const [x, y] = project(point)
          if (index === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        if (close) ctx.closePath()
        if (fill !== 'transparent') { ctx.fillStyle = fill; ctx.fill() }
        if (stroke !== 'transparent') { ctx.strokeStyle = stroke; ctx.lineWidth = isWire ? .75 : .6; ctx.stroke() }
      }

      const line = isWire ? '#92959d37' : '#bebfc255'
      for (let i = -180; i <= 180; i += 20) {
        shape([[i, -134, 0], [i, 134, 0]], 'transparent', line, false)
        shape([[-180, i, 0], [180, i, 0]], 'transparent', line, false)
      }

      if (!isWire) {
        const [x, y] = project([0, 20, 0])
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(1, .34)
        const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 122 * scale)
        shadow.addColorStop(0, '#37383d50')
        shadow.addColorStop(1, '#37383d00')
        ctx.fillStyle = shadow
        ctx.fillRect(-125 * scale, -125 * scale, 250 * scale, 250 * scale)
        ctx.restore()
      }

      function block(x: number, y: number, w: number, d: number, levels: number, primary: boolean) {
        const corners: Point[] = [[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]]
        const sides = [[0, 1], [1, 2], [2, 3], [3, 0]].filter(([start, end]) => {
          const a = project(corners[start!]!)
          const b = project(corners[end!]!)
          return b[0] < a[0]
        })
        const at = (p: Point, z: number): Point => [p[0], p[1], z]
        for (let floor = 0; floor < levels; floor++) {
          const z = floor * unit
          const selected = primary && activeFloor === floor + 1
          const edge = isWire ? (primary ? '#b9bcc488' : '#8d8f9462') : '#4d4e52'
          sides.forEach(([start, end], side) => {
            const a = corners[start!]!
            const b = corners[end!]!
            const facade = isWire ? '#21222692' : selected ? '#4a7fd6' : side ? '#5a5c61' : '#36383d'
            shape([at(a, z), at(b, z), at(b, z + unit), at(a, z + unit)], facade, edge)
            const bays = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 13))
            const along = (t: number, h: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, h]
            for (let bay = 0; bay < bays; bay++) {
              const left = (bay + .09) / bays
              const right = (bay + .91) / bays
              const vacant = vacancyRatio === undefined
                ? (floor * 3 + bay + side) % 11 === 0
                : ((floor * 37 + bay * 59 + side * 21 + x + y + 1000) % 100) / 100 < vacancyRatio
              const overdue = (floor + bay + side * 3) % 17 === 0 && floor > 0
              const glass = isWire ? 'transparent' : selected ? '#8ab4f8' : overdue && layer !== 'occupancy' ? '#e5534b' : vacant ? '#34a853' : (floor + bay) % 3 ? '#a3a4a6' : '#87898e'
              shape([along(left, z + 2.4), along(right, z + 2.4), along(right, z + unit - 2), along(left, z + unit - 2)], glass, isWire ? '#a6a9b071' : 'transparent')
            }
            shape([at(a, z + unit), at(b, z + unit)], 'transparent', isWire ? edge : '#d2d3d5', false)
          })
        }
        const top = unit * levels
        shape(corners.map((point) => at(point, top)), isWire ? '#36383dc2' : primary ? '#a9aaae' : '#8b8c8f', isWire ? '#b7b9c0aa' : '#6c6d71')
        shape([[x + 5, y + 5, top], [x + w - 5, y + 5, top], [x + w - 5, y + d - 5, top], [x + 5, y + d - 5, top]], isWire ? 'transparent' : '#bbbcbf', isWire ? '#b0b3ba73' : '#8e8f93')
        if (primary) {
          shape([[x + 14, y + 11, top + .1], [x + w - 14, y + 11, top + .1], [x + w - 14, y + d - 11, top + .1], [x + 14, y + d - 11, top + .1]], isWire ? 'transparent' : '#85868b', isWire ? '#b8bac077' : '#d1d2d5')
          for (let j = 0; j < 5; j++) {
            const roofX = x + 21 + j * (w - 42) / 4
            shape([[roofX, y + 11, top + .2], [roofX, y + d - 11, top + .2]], 'transparent', isWire ? '#b2b4bb5c' : '#a4a5a9', false)
          }
        }
      }

      const blocks = isWire
        ? [{ x: -102, y: -64, w: 55, d: 45, levels: 5, primary: false }, { x: -26, y: -60, w: 85, d: 60, levels: floors, primary: true }, { x: 64, y: -10, w: 58, d: 53, levels: 4, primary: false }]
        : [{ x: 16, y: -69, w: 76, d: 71, levels: Math.max(2, floors - 3), primary: false }, { x: -78, y: -37, w: 103, d: 84, levels: floors, primary: true }, { x: 28, y: 4, w: 59, d: 50, levels: 3, primary: false }]
      blocks.sort((a, b) => project([a.x + a.w / 2, a.y + a.d / 2, 0])[1] - project([b.x + b.w / 2, b.y + b.d / 2, 0])[1])
      blocks.forEach(({ x, y, w, d, levels, primary }) => block(x, y, w, d, levels, primary))
    }

    const observer = new ResizeObserver(paint)
    observer.observe(element)
    paint()
    return () => observer.disconnect()
  }, [activeFloor, floors, layer, rotation, vacancyRatio, view])

  return <canvas ref={canvas} className="building-canvas" role={view === 'rendered' ? 'img' : undefined} aria-label={view === 'rendered' ? 'Isometric building model with status-colored windows' : undefined} aria-hidden={view === 'wireframe' || undefined} />
}

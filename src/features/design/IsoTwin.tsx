import { useMemo } from 'react'

export type IsoCell = { id: string; label?: string; color: string; void?: boolean; outline?: boolean; title?: string } | null
export type IsoFloor = { name: string; cells: IsoCell[][] }

const S = 40          // cell size
const PAD = 0.35      // slab padding in cells
const THICK = 9       // slab thickness in px
const COS = 0.866

function rotate(cells: IsoCell[][], turns: number): IsoCell[][] {
  let grid = cells
  for (let t = 0; t < ((turns % 4) + 4) % 4; t += 1) {
    const rows = grid.length
    const cols = grid[0]?.length ?? 0
    grid = Array.from({ length: cols }, (_, r) => Array.from({ length: rows }, (_, c) => grid[rows - 1 - c]?.[r] ?? null))
  }
  return grid
}

const project = (x: number, y: number) => [(x - y) * S * COS, (x + y) * S * 0.5] as const
const poly = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

export function IsoTwin({ floors, gap = 46, rotation = 0, selected, onSelect, labels = true, className = '' }: {
  floors: IsoFloor[]; gap?: number; rotation?: number; selected?: string; onSelect?: (id: string, floor: number) => void; labels?: boolean; className?: string
}) {
  const grids = useMemo(() => floors.map((floor) => rotate(floor.cells, rotation)), [floors, rotation])
  const rows = grids[0]?.length ?? 1
  const cols = grids[0]?.[0]?.length ?? 1
  const maxZ = (floors.length - 1) * gap
  const minX = project(-PAD, rows + PAD)[0] - 10
  const maxX = project(cols + PAD, -PAD)[0] + 10
  const minY = project(-PAD, -PAD)[1] - maxZ - 12
  const maxY = project(cols + PAD, rows + PAD)[1] + THICK + 14

  const slabTop = poly([project(-PAD, -PAD), project(cols + PAD, -PAD), project(cols + PAD, rows + PAD), project(-PAD, rows + PAD)])
  const right = poly([project(cols + PAD, -PAD), project(cols + PAD, rows + PAD), [project(cols + PAD, rows + PAD)[0], project(cols + PAD, rows + PAD)[1] + THICK], [project(cols + PAD, -PAD)[0], project(cols + PAD, -PAD)[1] + THICK]])
  const left = poly([project(cols + PAD, rows + PAD), project(-PAD, rows + PAD), [project(-PAD, rows + PAD)[0], project(-PAD, rows + PAD)[1] + THICK], [project(cols + PAD, rows + PAD)[0], project(cols + PAD, rows + PAD)[1] + THICK]])

  return <svg className={`iso-twin ${className}`} viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="img" aria-label="3D building model">
    <defs><filter id="iso-shadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#000" floodOpacity=".10" /></filter></defs>
    {grids.map((grid, fi) => <g key={fi} className="iso-floor-pos" style={{ transform: `translateY(${-fi * gap}px)` }}>
      <g className="iso-floor" style={{ animationDelay: `${fi * 90}ms` }}>
        <g filter="url(#iso-shadow)"><polygon points={slabTop} fill="#fff" /><polygon points={right} fill="#e4e4e9" /><polygon points={left} fill="#ececf0" /></g>
        {grid.map((row, r) => row.map((cell, c) => {
          if (!cell) return null
          const inset = 0.07
          const pts = poly([project(c + inset, r + inset), project(c + 1 - inset, r + inset), project(c + 1 - inset, r + 1 - inset), project(c + inset, r + 1 - inset)])
          const [cx, cy] = project(c + 0.5, r + 0.5)
          if (cell.void) return <polygon key={cell.id} data-cell={cell.id} points={pts} fill={onSelect ? '#ffffff01' : 'none'} stroke="#d6d6db" strokeDasharray="3 3" className={onSelect ? 'iso-void clickable' : undefined} onClick={onSelect ? () => onSelect(cell.id, fi) : undefined} />
          const isSelected = cell.id === selected
          return <g key={cell.id} data-cell={cell.id} className={`iso-unit ${onSelect ? 'clickable' : ''}`} onClick={onSelect ? () => onSelect(cell.id, fi) : undefined}
            role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={cell.title ?? cell.label}
            onKeyDown={onSelect ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(cell.id, fi) } } : undefined}>
            <polygon points={pts} fill={cell.color} stroke={isSelected ? '#0071e3' : cell.outline ? '#c7c7cc' : 'none'} strokeWidth={isSelected ? 3 : 1} />
            {labels && cell.label && <text transform={`matrix(${COS},0.5,${-COS},0.5,${cx},${cy})`} textAnchor="middle" dominantBaseline="central" className={['#1f9d48', '#d93a3a', '#8e8e93', '#1d1d1f', '#0071e3'].includes(cell.color) ? 'light' : ''}>{cell.label}</text>}
            {cell.title && <title>{cell.title}</title>}
          </g>
        }))}
      </g>
    </g>)}
  </svg>
}

export const twinColors = { occupied: '#e3e3e8', vacant: '#1f9d48', reserved: '#8e8e93', unpaid: '#d93a3a', maintenance: '#ffffff', amber: '#f0b429', soon: '#f6d58e', dim: '#f2f2f5' }

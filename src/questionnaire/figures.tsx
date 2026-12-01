import type { BodyKey } from './storage'

export function MeasureFigure({ measure }: { measure: BodyKey }) {
  return (
    <svg className="figure" viewBox="0 0 120 180" role="img" aria-hidden="true">
      <rect x="8" y="8" width="104" height="164" rx="12" fill="#fffdf8" stroke="#e2d9c8" />
      <Person />
      <Mark measure={measure} />
    </svg>
  )
}

function Person() {
  return (
    <g fill="none" stroke="#1b2421" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="60" cy="36" r="10" />
      <path d="M60 46 v38" />
      <path d="M60 58 h22" />
      <path d="M82 58 v28" />
      <path d="M60 84 l-12 40" />
      <path d="M60 84 l12 40" />
      <path d="M48 124 v22" />
      <path d="M72 124 v22" />
    </g>
  )
}

function Mark({ measure }: { measure: BodyKey }) {
  if (measure === 'upperLegCm') {
    return (
      <g>
        <line x1="36" y1="118" x2="78" y2="118" stroke="#c4521a" strokeWidth="2" />
        <polygon points={arrowH(36, 118, true)} fill="#c4521a" />
        <polygon points={arrowH(78, 118, false)} fill="#c4521a" />
      </g>
    )
  }
  if (measure === 'shoeEu') {
    return <path d="M64 146 h16 v12 h-20 z" fill="none" stroke="#c4521a" strokeWidth="2" />
  }
  const x = measure === 'armCm' ? 86 : 28
  const y1 = top(measure)
  const y2 = bottom(measure)
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2} stroke="#c4521a" strokeWidth="2" />
      <polygon points={arrow(x, y1, true)} fill="#c4521a" />
      <polygon points={arrow(x, y2, false)} fill="#c4521a" />
    </g>
  )
}

function top(measure: BodyKey): number {
  switch (measure) {
    case 'heightCm':
      return 22
    case 'sternumCm':
    case 'torsoCm':
      return 52
    case 'armCm':
      return 58
    case 'inseamCm':
      return 86
    case 'lowerLegCm':
      return 124
    default:
      return 22
  }
}

function bottom(measure: BodyKey): number {
  switch (measure) {
    case 'torsoCm':
      return 84
    case 'armCm':
      return 86
    case 'lowerLegCm':
    case 'heightCm':
    case 'sternumCm':
    case 'inseamCm':
      return 156
    default:
      return 156
  }
}

function arrowH(x: number, y: number, left: boolean): string {
  const base = left ? x + 7 : x - 7
  return `${x},${y} ${base},${y - 4} ${base},${y + 4}`
}

function arrow(x: number, y: number, up: boolean): string {
  const base = up ? y + 7 : y - 7
  return `${x},${y} ${x - 4},${base} ${x + 4},${base}`
}

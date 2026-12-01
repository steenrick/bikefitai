import type { ObservedPose } from '../fit/types'

export type NormPoint = { x: number; y: number; visibility?: number }

export type SidePose = {
  shoulder: NormPoint
  elbow: NormPoint
  wrist: NormPoint
  hip: NormPoint
  knee: NormPoint
  ankle: NormPoint
  foot: NormPoint
}

export const MIN_VISIBILITY = 0.35
export const MIN_CRANK_PX = 40

export function angleAt(a: NormPoint, b: NormPoint, c: NormPoint): number {
  const abx = a.x - b.x
  const aby = a.y - b.y
  const cbx = c.x - b.x
  const cby = c.y - b.y
  const dot = abx * cbx + aby * cby
  const denom = Math.hypot(abx, aby) * Math.hypot(cbx, cby)
  if (denom === 0) return 0
  const cosine = Math.min(1, Math.max(-1, dot / denom))
  return (Math.acos(cosine) * 180) / Math.PI
}

/** Rughoek ten opzichte van horizontaal. 90° is rechtop. De kijkrichting maakt niet uit. */
export function backAngleDeg(hip: NormPoint, shoulder: NormPoint): number {
  const rise = hip.y - shoulder.y
  const run = Math.abs(shoulder.x - hip.x)
  return (Math.atan2(rise, run) * 180) / Math.PI
}

function visible(point: NormPoint): boolean {
  return (point.visibility ?? 1) >= MIN_VISIBILITY
}

function jointAngle(a: NormPoint, b: NormPoint, c: NormPoint, min: number, max: number): number | null {
  if (!visible(a) || !visible(b) || !visible(c)) return null
  const angle = Math.round(angleAt(a, b, c))
  if (angle < min || angle > max) return null
  return angle
}

export function pixelDistance(
  a: NormPoint,
  b: NormPoint,
  imageWidth: number,
  imageHeight: number,
): number {
  const dx = (a.x - b.x) * imageWidth
  const dy = (a.y - b.y) * imageHeight
  return Math.hypot(dx, dy)
}

/**
 * Positief als de knie verder naar de voorkant van de fiets ligt dan het pedaal.
 * De voorkant is de kant waar de schouder ten opzichte van de heup heen leunt.
 */
export function kneeForwardMm(
  side: SidePose,
  pedal: NormPoint,
  crankMm: number,
  bottomBracket: NormPoint,
  imageWidth: number,
  imageHeight: number,
): number | null {
  const crankPx = pixelDistance(bottomBracket, pedal, imageWidth, imageHeight)
  if (crankPx < MIN_CRANK_PX || crankMm <= 0) return null
  const front = Math.sign(side.shoulder.x - side.hip.x) || 1
  const aheadPx = (side.knee.x - pedal.x) * front * imageWidth
  return Math.round((aheadPx * crankMm) / crankPx)
}

export function measurePhoto(args: {
  side: SidePose | null
  bottomBracket: NormPoint | null
  pedal: NormPoint | null
  crankMm: number
  imageWidth: number
  imageHeight: number
}): ObservedPose {
  const { side, bottomBracket, pedal, crankMm, imageWidth, imageHeight } = args
  if (!side) {
    return {
      kneeDeg: null,
      backDeg: null,
      ankleDeg: null,
      elbowDeg: null,
      kneeForwardMm: null,
      scaleReady: false,
    }
  }

  const scaleReady =
    bottomBracket != null &&
    pedal != null &&
    crankMm > 0 &&
    pixelDistance(bottomBracket, pedal, imageWidth, imageHeight) >= MIN_CRANK_PX

  const back = visible(side.hip) && visible(side.shoulder) ? Math.round(backAngleDeg(side.hip, side.shoulder)) : null
  return {
    kneeDeg: jointAngle(side.hip, side.knee, side.ankle, 60, 180),
    backDeg: back != null && back >= 15 && back <= 90 ? back : null,
    ankleDeg: jointAngle(side.knee, side.ankle, side.foot, 40, 160),
    elbowDeg: jointAngle(side.shoulder, side.elbow, side.wrist, 40, 180),
    kneeForwardMm:
      pedal && bottomBracket
        ? kneeForwardMm(side, pedal, crankMm, bottomBracket, imageWidth, imageHeight)
        : null,
    scaleReady,
  }
}

export type PoseSides = { left: SidePose; right: SidePose }

function sideScore(side: SidePose): number {
  const points = [side.shoulder, side.hip, side.knee, side.ankle, side.elbow, side.foot]
  return points.reduce((sum, point) => sum + (point.visibility ?? 0), 0) / points.length
}

export function pickSide(sides: PoseSides): SidePose {
  return sideScore(sides.left) >= sideScore(sides.right) ? sides.left : sides.right
}

export function measureBike(args: {
  saddle: NormPoint | null
  bar: NormPoint | null
  bottomBracket: NormPoint | null
  pedal: NormPoint | null
  crankMm: number
  imageWidth: number
  imageHeight: number
}): { dropMm: number | null; saddleToBarMm: number | null } {
  const { saddle, bar, bottomBracket, pedal, crankMm, imageWidth, imageHeight } = args
  if (!saddle || !bar || !bottomBracket || !pedal) return { dropMm: null, saddleToBarMm: null }
  const crankPx = pixelDistance(bottomBracket, pedal, imageWidth, imageHeight)
  if (crankPx < MIN_CRANK_PX || crankMm <= 0) return { dropMm: null, saddleToBarMm: null }
  const mmPerPx = crankMm / crankPx
  return {
    dropMm: Math.round((bar.y - saddle.y) * imageHeight * mmPerPx),
    saddleToBarMm: Math.round(Math.abs(bar.x - saddle.x) * imageWidth * mmPerPx),
  }
}

export function coachFrame(side: SidePose | null): string {
  if (!side) return 'Ga volledig in beeld, van het stuur tot het achterwiel.'
  const points = [side.shoulder, side.hip, side.knee, side.ankle, side.elbow, side.wrist, side.foot]
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  if (minX < 0.04 || maxX > 0.96 || minY < 0.04 || maxY > 0.96) {
    return 'Stap achteruit, zodat je helemaal in beeld staat.'
  }
  if (side.hip.x < 0.35 || side.hip.x > 0.65) return 'Schuif tot je heup in het midden staat.'
  if ((side.ankle.visibility ?? 1) < 0.4 || (side.foot.visibility ?? 1) < 0.4) {
    return 'Zorg dat je voet en het pedaal zichtbaar zijn.'
  }
  return 'Beeld is goed. Zet de crank naar beneden en maak de foto.'
}

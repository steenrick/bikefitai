import { describe, expect, it } from 'vitest'
import {
  angleAt,
  backAngleDeg,
  coachFrame,
  kneeForwardMm,
  measureBike,
  measurePhoto,
  pickSide,
} from './geometry'
import type { NormPoint, SidePose } from './geometry'

function point(x: number, y: number, visibility = 1): NormPoint {
  return { x, y, visibility }
}

function side(overrides: Partial<SidePose> = {}): SidePose {
  return {
    shoulder: point(0.62, 0.28),
    elbow: point(0.7, 0.4),
    wrist: point(0.76, 0.48),
    hip: point(0.48, 0.48),
    knee: point(0.56, 0.68),
    ankle: point(0.5, 0.86),
    foot: point(0.58, 0.9),
    ...overrides,
  }
}

describe('geometry', () => {
  it('meet een rechte hoek en een gestrekt gewricht', () => {
    expect(angleAt(point(0, 1), point(0, 0), point(1, 0))).toBeCloseTo(90, 5)
    expect(angleAt(point(0, 1), point(0, 0), point(0, -1))).toBeCloseTo(180, 5)
  })

  it('zet een schouder recht boven de heup op 90° en een diagonaal op 45°', () => {
    expect(backAngleDeg(point(0.4, 0.6), point(0.4, 0.2))).toBeCloseTo(90, 5)
    expect(backAngleDeg(point(0.2, 0.6), point(0.6, 0.2))).toBeCloseTo(45, 5)
  })

  it('leest de knie vóór het pedaal, ongeacht de kijkrichting', () => {
    const facingRight = side()
    const pedal = point(0.5, 0.9)
    const bracket = point(0.5, 0.7)
    const forward = kneeForwardMm(facingRight, pedal, 172.5, bracket, 1000, 800)
    expect(forward).not.toBeNull()
    expect(forward!).toBeGreaterThan(0)

    const facingLeft = side({
      shoulder: point(0.3, 0.28),
      hip: point(0.52, 0.48),
      knee: point(0.4, 0.68),
    })
    const leftForward = kneeForwardMm(facingLeft, point(0.5, 0.9), 172.5, point(0.5, 0.7), 1000, 800)
    expect(leftForward).not.toBeNull()
    expect(leftForward!).toBeGreaterThan(0)
  })

  it('leest drop en zadel-stuur van de foto via de crank als schaal', () => {
  const bike = measureBike({
    saddle: point(0.3, 0.4),
    bar: point(0.8, 0.5),
    bottomBracket: point(0.5, 0.6),
    pedal: point(0.5, 0.8),
    crankMm: 200,
    imageWidth: 1000,
    imageHeight: 1000,
  })
  expect(bike.dropMm).toBe(100)
  expect(bike.saddleToBarMm).toBe(500)
})

it('laat een onmogelijke ellebooghoek weg', () => {
  const collapsed = side({
    shoulder: point(0.5, 0.4),
    elbow: point(0.5, 0.4),
    wrist: point(0.55, 0.4),
  })
  const observed = measurePhoto({
    side: collapsed,
    bottomBracket: null,
    pedal: null,
    crankMm: 172.5,
    imageWidth: 1000,
    imageHeight: 800,
  })
  expect(observed.elbowDeg).toBeNull()
})

it('weigert een schaal als trapas en pedaal bijna op elkaar liggen', () => {
    const observed = measurePhoto({
      side: side(),
      bottomBracket: point(0.5, 0.7),
      pedal: point(0.51, 0.71),
      crankMm: 172.5,
      imageWidth: 1000,
      imageHeight: 800,
    })
    expect(observed.scaleReady).toBe(false)
    expect(observed.kneeForwardMm).toBeNull()
    expect(observed.kneeDeg).not.toBeNull()
  })

  it('kiest de zichtbaarste kant', () => {
    const chosen = pickSide({
      left: side({ shoulder: point(0.2, 0.2, 0.2), hip: point(0.2, 0.4, 0.2) }),
      right: side(),
    })
    expect(chosen.shoulder.x).toBeCloseTo(0.62)
  })

  it('coacht stap voor stap', () => {
    expect(coachFrame(null)).toContain('in beeld')
    const cramped = side({
      shoulder: point(0.02, 0.02),
      foot: point(0.99, 0.99),
    })
    expect(coachFrame(cramped)).toContain('Stap achteruit')
    const offCenter = side({ hip: point(0.2, 0.48) })
    expect(coachFrame(offCenter)).toContain('heup in het midden')
    const hiddenFoot = side({
      ankle: point(0.5, 0.86, 0.2),
      foot: point(0.58, 0.9, 0.2),
    })
    expect(coachFrame(hiddenFoot)).toContain('pedaal')
    expect(coachFrame(side())).toContain('Beeld is goed')
  })
})

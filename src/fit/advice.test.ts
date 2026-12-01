import { describe, expect, it } from 'vitest'
import { buildAdvice, describeAdvice } from './advice'
import { calculateFit } from './model'
import type { FitInput, ObservedPose } from './types'

const fit = calculateFit({
  ride: 'long',
  pace: 'sporty',
  flexibility: 'medium',
  comfortSpeed: 50,
  longIntensity: 50,
  complaint: 'none',
  backAngleDeg: null,
  body: {
    heightCm: 180,
    sternumCm: 148,
    torsoCm: 58,
    armCm: 63,
    inseamCm: 83,
    upperLegCm: 44,
    lowerLegCm: 52,
    shoeEu: 43,
  },
  bike: { crankMm: 172.5, saddleLengthMm: 275, barReachMm: 80 },
} satisfies FitInput)

function observed(overrides: Partial<ObservedPose> = {}): ObservedPose {
  return {
    kneeDeg: 145,
    backDeg: fit.backAngle.target,
    ankleDeg: 100,
    elbowDeg: 160,
    kneeForwardMm: 0,
    scaleReady: true,
    ...overrides,
  }
}

describe('buildAdvice', () => {
  it('zet een te gebogen knie boven de rughoek en begrenst de stap op 5 mm', () => {
    const advice = buildAdvice(observed({ kneeDeg: 136, backDeg: 60 }), fit)
    expect(advice).toMatchObject({ kind: 'saddle_height', direction: 'up', stepMm: 5, measuredDeg: 136 })
  })

  it('begrenst de zadelstap op 3 mm bij knieklachten', () => {
    const cautious = calculateFit({ ...fitInput(), complaint: 'knee' })
    const advice = buildAdvice(observed({ kneeDeg: 136 }), cautious)
    expect(advice).toMatchObject({ kind: 'saddle_height', stepMm: 3 })
  })

  it('zet het zadel lager als de knie te gestrekt is', () => {
    const advice = buildAdvice(observed({ kneeDeg: 156 }), fit)
    expect(advice).toMatchObject({ kind: 'saddle_height', direction: 'down', stepMm: 5 })
  })

  it('pakt de rughoek pas als de knie in de band zit', () => {
    const advice = buildAdvice(observed({ backDeg: 60 }), fit)
    expect(advice).toMatchObject({ kind: 'bar_height', direction: 'down', stepMm: 10 })
  })

  it('schuift het zadel naar achteren als de knie duidelijk voor het pedaal ligt', () => {
    const advice = buildAdvice(observed({ kneeForwardMm: 25 }), fit)
    expect(advice).toMatchObject({ kind: 'setback', direction: 'aft', stepMm: 5, kneeForwardMm: 25 })
  })

  it('verkort de stuurpen bij een te gebogen elleboog', () => {
    const advice = buildAdvice(observed({ elbowDeg: 140, kneeForwardMm: 0 }), fit)
    expect(advice).toMatchObject({ kind: 'stem', direction: 'shorter', stepMm: 10 })
  })

  it('doet niets als alles in de band zit', () => {
    expect(buildAdvice(observed(), fit)).toEqual({ kind: 'ok' })
  })

  it('geeft zonder schaal alleen een richting', () => {
    const advice = buildAdvice(observed({ kneeDeg: 136, scaleReady: false, kneeForwardMm: null }), fit)
    expect(advice).toMatchObject({ kind: 'saddle_height', direction: 'up', stepMm: null })
    const text = describeAdvice(advice, 'none')
    expect(text.title).toBe('Zet het zadel hoger')
    expect(text.detail).toContain('136°')
    expect(text.detail).toContain('140–150°')
  })

  it('noemt de millimeters als de schaal er is', () => {
    const text = describeAdvice(buildAdvice(observed({ kneeDeg: 136 }), fit), 'knee')
    expect(text.title).toBe('Zet het zadel 5 mm hoger')
    expect(text.detail).toContain('pijn')
  })

  it('zegt het als de houding niet gelezen kan worden', () => {
    expect(buildAdvice(observed({ kneeDeg: null }), fit)).toEqual({ kind: 'unreadable' })
  })
})

function fitInput(): FitInput {
  return {
    ride: 'long',
    pace: 'sporty',
    flexibility: 'medium',
    comfortSpeed: 50,
    longIntensity: 50,
    complaint: 'none',
    backAngleDeg: null,
    body: {
      heightCm: 180,
      sternumCm: 148,
      torsoCm: 58,
      armCm: 63,
      inseamCm: 83,
      upperLegCm: 44,
      lowerLegCm: 52,
      shoeEu: 43,
    },
    bike: { crankMm: 172.5, saddleLengthMm: 275, barReachMm: 80 },
  }
}

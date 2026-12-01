import { describe, expect, it } from 'vitest'
import { calculateFit, suggestBackAngle } from './model'
import type { FitInput } from './types'

function input(overrides: Partial<FitInput> = {}): FitInput {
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
    ...overrides,
  }
}

describe('calculateFit', () => {
  it('zet de referentie-rijder op de LeMond-hoogte met crank- en schoencorrectie', () => {
    const fit = calculateFit(input())
    expect(fit.saddleHeightMm).toBe(729)
    expect(fit.setbackMm).toBe(55)
    expect(fit.saddleToBarMm).toBe(552)
    expect(fit.dropMm).toBe(85)
    expect(fit.backAngle.target).toBe(51)
    expect(fit.knee).toEqual({ target: 145, min: 140, max: 150 })
  })

  it('zet het zadel 1 mm lager per extra mm crank', () => {
    const base = calculateFit(input({ bike: { crankMm: 170, saddleLengthMm: 275, barReachMm: 80 } }))
    const longer = calculateFit(input({ bike: { crankMm: 175, saddleLengthMm: 275, barReachMm: 80 } }))
    expect(base.saddleHeightMm - longer.saddleHeightMm).toBe(5)
  })

  it('zet het zadel lager bij een grotere schoen en hoger bij meer lenigheid', () => {
    const shoe42 = calculateFit(input({ body: { ...input().body, shoeEu: 42 } }))
    const shoe45 = calculateFit(input({ body: { ...input().body, shoeEu: 45 } }))
    // 3 × 1,5 mm = 4,5 mm, afgerond per zadelhoogte scheelt dat hier 4 mm.
    expect(shoe42.saddleHeightMm - shoe45.saddleHeightMm).toBe(4)
    const loose = calculateFit(input({ flexibility: 'high' }))
    const stiff = calculateFit(input({ flexibility: 'low' }))
    expect(loose.saddleHeightMm - calculateFit(input()).saddleHeightMm).toBe(3)
    expect(calculateFit(input()).saddleHeightMm - stiff.saddleHeightMm).toBe(5)
  })

  it('geeft een langer bovenbeen meer setback en een langere crank minder', () => {
    const shortFemur = calculateFit(input({ body: { ...input().body, upperLegCm: 42 } }))
    const longFemur = calculateFit(input({ body: { ...input().body, upperLegCm: 48 } }))
    expect(longFemur.setbackMm).toBeGreaterThan(shortFemur.setbackMm)
    const longCrank = calculateFit(input({ bike: { crankMm: 180, saddleLengthMm: 275, barReachMm: 80 } }))
    expect(longCrank.setbackMm).toBeLessThan(calculateFit(input()).setbackMm)
  })

  it('schuift setback met comfort en blijft binnen 0 en 120 mm', () => {
    const comfort = calculateFit(input({ comfortSpeed: 0 }))
    const speed = calculateFit(input({ comfortSpeed: 100 }))
    expect(comfort.setbackMm - speed.setbackMm).toBe(16)
    const tiny = calculateFit(input({ body: { ...input().body, upperLegCm: 20 } }))
    const huge = calculateFit(input({ body: { ...input().body, upperLegCm: 70 } }))
    expect(tiny.setbackMm).toBe(0)
    expect(huge.setbackMm).toBe(120)
  })

  it('maakt een rechtere houding korter en met minder drop', () => {
    const low = calculateFit(input({ backAngleDeg: 42 }))
    const high = calculateFit(input({ backAngleDeg: 56 }))
    expect(high.saddleToBarMm).toBeLessThan(low.saddleToBarMm)
    expect(high.dropMm).toBeLessThan(low.dropMm)
  })

  it('laat een langere romp de afstand tot het stuur groeien', () => {
    const shortTorso = calculateFit(input({ body: { ...input().body, torsoCm: 52 } }))
    const longTorso = calculateFit(input({ body: { ...input().body, torsoCm: 64 } }))
    expect(longTorso.saddleToBarMm).toBeGreaterThan(shortTorso.saddleToBarMm)
  })

  it('haalt reach van het stuur van de zadel-stuur-afstand af', () => {
    const narrow = calculateFit(input({ bike: { crankMm: 172.5, saddleLengthMm: 275, barReachMm: 70 } }))
    const deep = calculateFit(input({ bike: { crankMm: 172.5, saddleLengthMm: 275, barReachMm: 90 } }))
    expect(narrow.saddleToBarMm - deep.saddleToBarMm).toBe(20)
  })

  it('houdt de rughoek binnen de lenigheidsband', () => {
    const aggressive = suggestBackAngle({
      ride: 'flat_fast',
      pace: 'race',
      flexibility: 'high',
      comfortSpeed: 100,
      longIntensity: 100,
      complaint: 'none',
    })
    expect(aggressive.angle).toBe(38)
    expect(aggressive.min).toBe(38)
    expect(aggressive.max).toBe(52)

    const cautious = suggestBackAngle({
      ride: 'long',
      pace: 'recreational',
      flexibility: 'low',
      comfortSpeed: 0,
      longIntensity: 0,
      complaint: 'back',
    })
    expect(cautious.angle).toBe(60)
    expect(cautious.min).toBe(46)
    expect(cautious.max).toBe(60)
  })

  it('klemt een gekozen rughoek en maakt de fotoband smaller', () => {
    const fit = calculateFit(input({ backAngleDeg: 30, flexibility: 'medium' }))
    expect(fit.backAngle.target).toBe(42)
    expect(fit.backAngle.min).toBe(42)
    expect(fit.backAngle.max).toBe(45)
  })

  it('waarschuwt bij maten die niet bij elkaar passen, en wordt voorzichtiger bij kniepijn', () => {
    const odd = calculateFit(
      input({
        complaint: 'knee',
        body: { ...input().body, heightCm: 160, inseamCm: 100, upperLegCm: 30, lowerLegCm: 30 },
      }),
    )
    expect(odd.warnings).toHaveLength(2)
    expect(odd.saddleStepMm).toBe(3)
    expect(calculateFit(input()).saddleStepMm).toBe(5)
  })
})

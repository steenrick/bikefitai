import { DROP_MM_PER_BACK_DEG, KOPS_THRESHOLD_MM, SADDLE_MM_PER_KNEE_DEG } from './model'
import type { Advice, AngleTarget, Complaint, FitResult, ObservedPose } from './types'

function outside(value: number, target: AngleTarget): 'low' | 'high' | null {
  if (value < target.min) return 'low'
  if (value > target.max) return 'high'
  return null
}

function step(totalMm: number, cap: number, scaleReady: boolean): number | null {
  if (!scaleReady) return null
  const magnitude = Math.min(cap, Math.max(1, Math.round(Math.abs(totalMm))))
  return magnitude
}

/**
 * Eén eerste aanpassing. Volgorde: knie, rughoek, knie ten opzichte van het
 * pedaal, elleboog. Zonder schaal (cranklengte gedeeld door de pixelafstand
 * trapas–pedaal) blijft het bij een richting.
 */
export function buildAdvice(observed: ObservedPose, fit: FitResult): Advice {
  if (observed.kneeDeg == null || observed.backDeg == null) {
    return { kind: 'unreadable' }
  }

  const kneeSide = outside(observed.kneeDeg, fit.knee)
  if (kneeSide) {
    const degrees = Math.abs(fit.knee.target - observed.kneeDeg)
    return {
      kind: 'saddle_height',
      direction: kneeSide === 'low' ? 'up' : 'down',
      stepMm: step(degrees * SADDLE_MM_PER_KNEE_DEG, fit.saddleStepMm, observed.scaleReady),
      measuredDeg: observed.kneeDeg,
      target: fit.knee,
    }
  }

  const backSide = outside(observed.backDeg, fit.backAngle)
  if (backSide) {
    const degrees = Math.abs(fit.backAngle.target - observed.backDeg)
    return {
      kind: 'bar_height',
      direction: backSide === 'high' ? 'down' : 'up',
      stepMm: step(degrees * DROP_MM_PER_BACK_DEG, fit.barStepMm, observed.scaleReady),
      measuredDeg: observed.backDeg,
      target: fit.backAngle,
    }
  }

  if (observed.kneeForwardMm != null && Math.abs(observed.kneeForwardMm) > KOPS_THRESHOLD_MM) {
    const forward = observed.kneeForwardMm > 0
    return {
      kind: 'setback',
      direction: forward ? 'aft' : 'forward',
      stepMm: observed.scaleReady ? Math.min(fit.saddleStepMm, 5) : null,
      kneeForwardMm: observed.kneeForwardMm,
    }
  }

  if (observed.elbowDeg != null) {
    const elbowSide = outside(observed.elbowDeg, fit.elbow)
    if (elbowSide) {
      const degrees = Math.abs(fit.elbow.target - observed.elbowDeg)
      return {
        kind: 'stem',
        direction: elbowSide === 'low' ? 'shorter' : 'longer',
        stepMm: step(degrees * 5, fit.barStepMm, observed.scaleReady),
        measuredDeg: observed.elbowDeg,
        target: fit.elbow,
      }
    }
  }

  return { kind: 'ok' }
}

export function describeAdvice(advice: Advice, complaint: Complaint): { title: string; detail: string } {
  const caution =
    complaint === 'knee' || complaint === 'back'
      ? ' Je gaf klachten op. Stop als de pijn toeneemt.'
      : ''

  switch (advice.kind) {
    case 'unreadable':
      return {
        title: 'Houding niet betrouwbaar',
        detail:
          'De schouder, heup, knie of enkel is niet duidelijk genoeg. Zet de telefoon op heuphoogte, volledig van opzij, met contrast tussen je kleding en de achtergrond.',
      }
    case 'ok':
      return {
        title: 'Deze opname zit in de band',
        detail: 'Er is geen aanpassing als eerste stap. Rij er een paar keer op en meet opnieuw als er iets gaat schuren.',
      }
    case 'saddle_height': {
      const verb = advice.direction === 'up' ? 'hoger' : 'lager'
      const mm = advice.stepMm == null ? '' : ` ${advice.stepMm} mm`
      return {
        title: advice.stepMm == null ? `Zet het zadel ${verb}` : `Zet het zadel${mm} ${verb}`,
        detail: `Je knie is ${advice.measuredDeg}° in de onderste stand. De band is ${advice.target.min}–${advice.target.max}°, met ${advice.target.target}° als midden. ${
          advice.stepMm == null
            ? 'Zet de trapas en het onderste pedaal op de foto voor een advies in millimeters.'
            : `Verander nu ${advice.stepMm} mm en meet opnieuw voordat je verder draait.`
        }${caution}`,
      }
    }
    case 'bar_height': {
      const verb = advice.direction === 'down' ? 'lager' : 'hoger'
      const mm = advice.stepMm == null ? '' : ` ${advice.stepMm} mm`
      return {
        title: advice.stepMm == null ? `Zet het stuur ${verb}` : `Zet het stuur${mm} ${verb}`,
        detail: `Je rughoek is ${advice.measuredDeg}°. De band is ${advice.target.min}–${advice.target.max}°, doel ${advice.target.target}°. ${
          advice.stepMm == null
            ? 'Zonder schaal van de crank blijft het bij de richting.'
            : `Eén stap: ${advice.stepMm} mm. Meet daarna opnieuw.`
        }${caution}`,
      }
    }
    case 'setback': {
      const verb = advice.direction === 'aft' ? 'naar achteren' : 'naar voren'
      const mm = advice.stepMm == null ? '' : ` ${advice.stepMm} mm`
      return {
        title: advice.stepMm == null ? `Schuif het zadel ${verb}` : `Schuif het zadel${mm} ${verb}`,
        detail: `Je knie ligt ${Math.abs(advice.kneeForwardMm)} mm ${
          advice.kneeForwardMm > 0 ? 'vóór' : 'achter'
        } het pedaal. Dat is een richtlijn, geen wet. ${
          advice.stepMm == null ? 'Zonder schaal geen millimeters.' : `Schuif nu ${advice.stepMm} mm en kijk het een paar ritten aan.`
        }${caution}`,
      }
    }
    case 'stem': {
      const verb = advice.direction === 'shorter' ? 'korter' : 'langer'
      const mm = advice.stepMm == null ? '' : ` ${advice.stepMm} mm`
      return {
        title: advice.stepMm == null ? `Maak de stuurpen ${verb}` : `Maak de stuurpen${mm} ${verb}`,
        detail: `Je elleboog is ${advice.measuredDeg}°. De band is ${advice.target.min}–${advice.target.max}°. ${
          advice.stepMm == null
            ? 'Zonder schaal blijft het bij de richting.'
            : `Verander de stuurpen met ${advice.stepMm} mm.`
        }${caution}`,
      }
    }
  }
}

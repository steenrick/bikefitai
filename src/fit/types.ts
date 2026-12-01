export type RideType = 'flat_fast' | 'hills' | 'long' | 'mixed'
export type Pace = 'recreational' | 'sporty' | 'race'
export type Flexibility = 'high' | 'medium' | 'low'
export type Complaint = 'none' | 'knee' | 'back' | 'neck' | 'saddle' | 'hands'

export type BodyMeasurements = {
  heightCm: number
  sternumCm: number
  torsoCm: number
  armCm: number
  inseamCm: number
  upperLegCm: number
  lowerLegCm: number
  shoeEu: number
}

export type BikeMeasurements = {
  crankMm: number
  saddleLengthMm: number
  barReachMm: number
}

export type FitInput = {
  ride: RideType
  pace: Pace
  flexibility: Flexibility
  /** 0 = volledig comfort, 100 = volledig snelheid. */
  comfortSpeed: number
  /** 0 = lange ritten, 100 = intensiteit. */
  longIntensity: number
  complaint: Complaint
  /**
   * Gekozen rughoek in graden ten opzichte van horizontaal.
   * null betekent: gebruik het voorstel.
   */
  backAngleDeg: number | null
  body: BodyMeasurements
  bike: BikeMeasurements
}

export type AngleTarget = {
  target: number
  min: number
  max: number
}

export type FitResult = {
  saddleHeightMm: number
  setbackMm: number
  saddleToBarMm: number
  dropMm: number
  backAngle: AngleTarget
  knee: AngleTarget
  ankle: AngleTarget
  elbow: AngleTarget
  /** Maximale zadelstap in één keer, kleiner bij knie- of rugklachten. */
  saddleStepMm: number
  barStepMm: number
  warnings: string[]
  suggestedBackAngle: number
  backBand: { min: number; max: number }
}

export type Advice =
  | { kind: 'unreadable' }
  | { kind: 'ok' }
  | {
      kind: 'saddle_height'
      direction: 'up' | 'down'
      stepMm: number | null
      measuredDeg: number
      target: AngleTarget
    }
  | {
      kind: 'bar_height'
      direction: 'up' | 'down'
      stepMm: number | null
      measuredDeg: number
      target: AngleTarget
    }
  | {
      kind: 'setback'
      direction: 'aft' | 'forward'
      stepMm: number | null
      kneeForwardMm: number
    }
  | {
      kind: 'stem'
      direction: 'longer' | 'shorter'
      stepMm: number | null
      measuredDeg: number
      target: AngleTarget
    }

export type ObservedPose = {
  kneeDeg: number | null
  backDeg: number | null
  ankleDeg: number | null
  elbowDeg: number | null
  /** Positief: knie ligt vóór het pedaal. null als de schaal ontbreekt. */
  kneeForwardMm: number | null
  scaleReady: boolean
}

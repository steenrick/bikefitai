import type { BikeMeasurements, BodyMeasurements, Complaint, FitInput, Flexibility, Pace, RideType } from '../fit/types'

export type BodyKey = keyof BodyMeasurements
export type BikeKey = keyof BikeMeasurements

export type Draft = {
  ride: RideType | null
  pace: Pace | null
  flexibility: Flexibility | null
  comfortSpeed: number
  longIntensity: number
  complaint: Complaint | null
  backAngleDeg: number | null
  body: Record<BodyKey, string>
  bike: Record<BikeKey, string>
}

const KEY = 'bikefitai.draft.v1'

export const BODY_RANGES: Record<BodyKey, { min: number; max: number; unit: string }> = {
  heightCm: { min: 140, max: 220, unit: 'cm' },
  sternumCm: { min: 100, max: 190, unit: 'cm' },
  torsoCm: { min: 40, max: 80, unit: 'cm' },
  armCm: { min: 45, max: 90, unit: 'cm' },
  inseamCm: { min: 65, max: 105, unit: 'cm' },
  upperLegCm: { min: 35, max: 70, unit: 'cm' },
  lowerLegCm: { min: 35, max: 70, unit: 'cm' },
  shoeEu: { min: 35, max: 50, unit: 'EU' },
}

export const BIKE_RANGES: Record<BikeKey, { min: number; max: number; unit: string }> = {
  crankMm: { min: 150, max: 200, unit: 'mm' },
  saddleLengthMm: { min: 220, max: 320, unit: 'mm' },
  barReachMm: { min: 60, max: 110, unit: 'mm' },
}

export function emptyDraft(): Draft {
  return {
    ride: null,
    pace: null,
    flexibility: null,
    comfortSpeed: 50,
    longIntensity: 50,
    complaint: null,
    backAngleDeg: null,
    body: {
      heightCm: '',
      sternumCm: '',
      torsoCm: '',
      armCm: '',
      inseamCm: '',
      upperLegCm: '',
      lowerLegCm: '',
      shoeEu: '',
    },
    bike: { crankMm: '172,5', saddleLengthMm: '275', barReachMm: '80' },
  }
}

export function parseNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (!trimmed) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

export function numberError(raw: string, min: number, max: number, unit: string): string | null {
  const value = parseNumber(raw)
  if (value == null) return 'Vul een getal in.'
  if (value < min || value > max) return `Kies een waarde tussen ${min} en ${max} ${unit}.`
  return null
}

export function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyDraft()
    const parsed = JSON.parse(raw) as Partial<Draft>
    const empty = emptyDraft()
    return {
      ...empty,
      ...parsed,
      body: { ...empty.body, ...parsed.body },
      bike: { ...empty.bike, ...parsed.bike },
    }
  } catch {
    return emptyDraft()
  }
}

export function saveDraft(draft: Draft): void {
  localStorage.setItem(KEY, JSON.stringify(draft))
}

function bodyValue(draft: Draft, key: BodyKey): number | null {
  const range = BODY_RANGES[key]
  if (numberError(draft.body[key], range.min, range.max, range.unit)) return null
  return parseNumber(draft.body[key])
}

export function draftToInput(draft: Draft): FitInput | null {
  if (!draft.ride || !draft.pace || !draft.flexibility || !draft.complaint) return null
  const bodyKeys = Object.keys(BODY_RANGES) as BodyKey[]
  const bikeKeys = Object.keys(BIKE_RANGES) as BikeKey[]
  const body = {} as BodyMeasurements
  for (const key of bodyKeys) {
    const value = bodyValue(draft, key)
    if (value == null) return null
    body[key] = value
  }
  const bike = {} as BikeMeasurements
  for (const key of bikeKeys) {
    const range = BIKE_RANGES[key]
    if (numberError(draft.bike[key], range.min, range.max, range.unit)) return null
    const value = parseNumber(draft.bike[key])
    if (value == null) return null
    bike[key] = value
  }
  return {
    ride: draft.ride,
    pace: draft.pace,
    flexibility: draft.flexibility,
    comfortSpeed: draft.comfortSpeed,
    longIntensity: draft.longIntensity,
    complaint: draft.complaint,
    backAngleDeg: draft.backAngleDeg,
    body,
    bike,
  }
}

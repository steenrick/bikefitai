import type {
  AngleTarget,
  Complaint,
  FitInput,
  FitResult,
  Flexibility,
} from './types'

/**
 * Aannames, allemaal expliciet. Niets hiervan is overgenomen uit een
 * commerciële rekenmachine.
 *
 * Zadelhoogte
 * - LeMond: zadelhoogte (midden trapas tot bovenkant zadel, langs de zitbuis)
 *   = 0,883 × binnenbeen. Het binnenbeen is de boekmethode, blote voet.
 * - Die verhouding hoort bij een crank van ongeveer 170 mm. Een langere crank
 *   zet het pedaal in de onderste stand evenveel lager, dus de zadelhoogte
 *   gaat 1 mm omlaag per extra mm crank.
 * - Schoenmaat: een grotere schoen maakt de voet langer. Niet de hele
 *   extra lengte (een EU-maat is 6,67 mm) komt in de kniehoek terecht,
 *   omdat de enkel meebeweegt. We rekenen 1,5 mm zadel per EU-maat vanaf 42.
 *   Grotere schoen → iets lager zadel.
 * - Lenigheid is een eigen, kleine correctie: +3 mm als je lenig bent,
 *   −5 mm als je stug bent, zodat de knie iets zachter blijft.
 *
 * Setback (trapas tot voorkant zadel; positief = neus achter de trapas)
 * - Knie-boven-pedaal is een startpunt, geen wet.
 * - 55 mm bij een bovenbeen van 440 mm en een crank van 172,5 mm.
 * - +0,45 mm setback per mm bovenbeen boven 440.
 * - −0,5 mm setback per mm crank boven 172,5.
 * - De comfort/snelheid-schuif verschuift setback met hooguit ±8 mm.
 *   Comfort zet het zadel iets verder naar achteren.
 * - Begrensd op 0–120 mm.
 *
 * Rughoek
 * - Graden van de romp ten opzichte van horizontaal. Groter = rechterop.
 * - Start op 48° en schuift met rit, tempo, lenigheid, prioriteiten en klacht.
 * - De uitkomst blijft binnen een band die bij de lenigheid hoort.
 *
 * Afstand zadel–stuur en drop
 * - Eenvoudige zij-aanzicht-ketting, geen lichaamsmodel met gewrichten.
 * - De rompmeting (zitting tot borstbeenkuiltje) bevat ook bekkenhoogte.
 *   Het stuk schouder–heup is 0,70 × die meting.
 * - De armmeting loopt tot de vuist. Op de remkappen rekenen we met 0,90
 *   daarvan, omdat de elleboog licht gebogen is.
 * - De arm loopt 32° omlaag van schouder naar kap.
 * - Het heupgewricht zit 100 mm onder de bovenkant van het zadel.
 * - De zadelneus ligt 0,38 × de zadellengte vóór de heup.
 * - Reach van het stuur is de horizontale afstand van stuurhart tot de kap.
 *   De meetlintmaat loopt tot het midden van het stuur, dus die reach gaat
 *   van de handpositie af.
 * - Drop = hoogte zadel minus hoogte stuur. Positief: het stuur staat lager.
 *
 * Doelhoeken in de onderste pedaalstand
 * - Knie (heup–knie–enkel), binnenzijde: 145°, band 140–150°.
 *   180° is een gestrekt been. Dat komt overeen met ruwweg 30–40° buiging.
 * - Enkel (knie–enkel–teen): 100°, band 90–110°.
 * - Elleboog (schouder–elleboog–pols): 160°, band 150–170°.
 * - De rughoek op de foto mag ±3° van de gekozen hoek afwijken, en blijft
 *   binnen de lenigheidsband.
 *
 * Stappen
 * - Zadelhoogte: hooguit 5 mm per keer, 3 mm bij knie- of rugklachten.
 * - Stuurhoogte, stuurpen en setback: hooguit 10 mm, setback 3 mm bij die klachten.
 * - Ongeveer 4 mm zadelhoogte verandert de kniehoek met 1°.
 * - Ongeveer 8 mm drop verandert de rughoek met 1°.
 * - Millimeters uit een foto bestaan alleen als de cranklengte een schaal geeft.
 */

export const LEMOND = 0.883
export const REF_CRANK_MM = 170
export const REF_SHOE_EU = 42
export const MM_PER_SHOE_SIZE = 1.5
export const REF_FEMUR_MM = 440
export const REF_SETBACK_MM = 55
export const REF_CRANK_SETBACK_MM = 172.5
export const SETBACK_PER_FEMUR_MM = 0.45
export const SETBACK_PER_CRANK_MM = 0.5
export const SETBACK_PRIORITY_MM = 8
export const SPINE_FRACTION = 0.7
export const ARM_EFFECTIVE = 0.9
export const ARM_DROP_DEG = 32
export const HIP_BELOW_SADDLE_MM = 100
export const NOSE_AHEAD_OF_HIP = 0.38
export const SADDLE_MM_PER_KNEE_DEG = 4
export const DROP_MM_PER_BACK_DEG = 8
export const KOPS_THRESHOLD_MM = 15

const FLEX_MM: Record<Flexibility, number> = {
  high: 3,
  medium: 0,
  low: -5,
}

const FLEX_BAND: Record<Flexibility, { min: number; max: number }> = {
  high: { min: 38, max: 52 },
  medium: { min: 42, max: 56 },
  low: { min: 46, max: 60 },
}

const COMPLAINT_LIFT: Record<Complaint, number> = {
  none: 0,
  knee: 0,
  saddle: 1,
  hands: 2,
  neck: 4,
  back: 5,
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function roundMm(value: number): number {
  return Math.round(value)
}

export function suggestBackAngle(input: Pick<
  FitInput,
  'ride' | 'pace' | 'flexibility' | 'comfortSpeed' | 'longIntensity' | 'complaint'
>): { angle: number; min: number; max: number } {
  let angle = 48
  switch (input.ride) {
    case 'flat_fast':
      angle -= 4
      break
    case 'hills':
      angle += 1
      break
    case 'long':
      angle += 3
      break
    case 'mixed':
      angle += 4
      break
  }
  switch (input.pace) {
    case 'recreational':
      angle += 3
      break
    case 'sporty':
      break
    case 'race':
      angle -= 4
      break
  }
  switch (input.flexibility) {
    case 'high':
      angle -= 3
      break
    case 'medium':
      break
    case 'low':
      angle += 5
      break
  }

  const comfort = clamp(input.comfortSpeed, 0, 100)
  const intensity = clamp(input.longIntensity, 0, 100)
  angle += ((50 - comfort) / 50) * 4
  angle += ((50 - intensity) / 50) * 2
  angle += COMPLAINT_LIFT[input.complaint]

  const band = FLEX_BAND[input.flexibility]
  return { angle: clamp(Math.round(angle), band.min, band.max), ...band }
}

function photoBackTarget(chosen: number, flexibility: Flexibility): AngleTarget {
  const band = FLEX_BAND[flexibility]
  const target = clamp(Math.round(chosen), band.min, band.max)
  return {
    target,
    min: Math.max(band.min, target - 3),
    max: Math.min(band.max, target + 3),
  }
}

export function measurementWarnings(input: FitInput): string[] {
  const warnings: string[] = []
  const { heightCm, inseamCm, upperLegCm, lowerLegCm } = input.body
  if (heightCm > 0) {
    const ratio = inseamCm / heightCm
    if (ratio < 0.42 || ratio > 0.55) {
      warnings.push(
        'Binnenbeen en lichaamslengte passen slecht bij elkaar. Meet beide nog een keer.',
      )
    }
  }
  if (inseamCm > 0) {
    const legRatio = (upperLegCm + lowerLegCm) / inseamCm
    if (legRatio < 0.9 || legRatio > 1.35) {
      warnings.push(
        'Bovenbeen plus onderbeen wijkt sterk af van je binnenbeen. Controleer die drie maten.',
      )
    }
  }
  return warnings
}

export function calculateFit(input: FitInput): FitResult {
  const inseamMm = input.body.inseamCm * 10
  const upperMm = input.body.upperLegCm * 10
  const torsoMm = input.body.torsoCm * 10
  const armMm = input.body.armCm * 10
  const crank = input.bike.crankMm
  const shoeShift = (input.body.shoeEu - REF_SHOE_EU) * MM_PER_SHOE_SIZE

  const saddleHeightMm = roundMm(
    inseamMm * LEMOND - (crank - REF_CRANK_MM) - shoeShift + FLEX_MM[input.flexibility],
  )

  const comfort = clamp(input.comfortSpeed, 0, 100)
  const comfortShift = ((50 - comfort) / 50) * SETBACK_PRIORITY_MM
  const setbackMm = clamp(
    roundMm(
      REF_SETBACK_MM +
        SETBACK_PER_FEMUR_MM * (upperMm - REF_FEMUR_MM) -
        SETBACK_PER_CRANK_MM * (crank - REF_CRANK_SETBACK_MM) +
        comfortShift,
    ),
    0,
    120,
  )

  const suggested = suggestBackAngle(input)
  const chosen = input.backAngleDeg ?? suggested.angle
  const backAngle = photoBackTarget(chosen, input.flexibility)

  const beta = (backAngle.target * Math.PI) / 180
  const armDrop = (ARM_DROP_DEG * Math.PI) / 180
  const spine = torsoMm * SPINE_FRACTION
  const armReach = armMm * ARM_EFFECTIVE
  const saddleToBarMm = roundMm(
    spine * Math.cos(beta) +
      armReach * Math.cos(armDrop) -
      input.bike.saddleLengthMm * NOSE_AHEAD_OF_HIP -
      input.bike.barReachMm,
  )
  const dropMm = roundMm(
    HIP_BELOW_SADDLE_MM + armReach * Math.sin(armDrop) - spine * Math.sin(beta),
  )

  const cautious = input.complaint === 'knee' || input.complaint === 'back'

  return {
    saddleHeightMm,
    setbackMm,
    saddleToBarMm,
    dropMm,
    backAngle,
    knee: { target: 145, min: 140, max: 150 },
    ankle: { target: 100, min: 90, max: 110 },
    elbow: { target: 160, min: 150, max: 170 },
    saddleStepMm: cautious ? 3 : 5,
    barStepMm: 10,
    warnings: measurementWarnings(input),
    suggestedBackAngle: suggested.angle,
    backBand: { min: suggested.min, max: suggested.max },
  }
}

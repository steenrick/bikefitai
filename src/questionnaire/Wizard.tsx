import { useState } from 'react'
import { suggestBackAngle } from '../fit/model'
import type { Complaint, Flexibility, Pace, RideType } from '../fit/types'
import { formatDeg } from '../format'
import { MeasureFigure } from './figures'
import {
  BIKE_RANGES,
  BODY_RANGES,
  type BikeKey,
  type BodyKey,
  type Draft,
  numberError,
} from './storage'

const STEPS = ['ride', 'pace', 'flexibility', 'priorities', 'complaints', 'back', 'body', 'bike'] as const
type StepId = (typeof STEPS)[number]

const STEP_LABEL: Record<StepId, string> = {
  ride: 'Rit',
  pace: 'Tempo',
  flexibility: 'Lenigheid',
  priorities: 'Prioriteit',
  complaints: 'Klachten',
  back: 'Rughoek',
  body: 'Lichaam',
  bike: 'Fiets',
}

const BODY_FIELDS: { key: BodyKey; label: string; help: string }[] = [
  {
    key: 'heightCm',
    label: 'Lichaamslengte',
    help: 'Zonder schoenen, hakken tegen de muur, blik recht vooruit. Van de grond tot de kruin.',
  },
  {
    key: 'sternumCm',
    label: 'Borstbeen',
    help: 'Zelfde houding. Van de grond tot het kuiltje onderaan je hals.',
  },
  {
    key: 'torsoCm',
    label: 'Romp',
    help: 'Ga rechtop op een harde stoel zitten. Van de zitting tot dat kuiltje.',
  },
  {
    key: 'armCm',
    label: 'Arm',
    help: 'Arm ontspannen langs je lichaam. Van het schouderpunt tot het midden van je vuist.',
  },
  {
    key: 'inseamCm',
    label: 'Binnenbeen',
    help: 'Duw een boek waterpas omhoog in je kruis. Van de grond tot de bovenkant van het boek.',
  },
  {
    key: 'upperLegCm',
    label: 'Bovenbeen',
    help: 'Ga met je rug tegen de muur op een kruk zitten. Van de muur tot de voorkant van je knie.',
  },
  {
    key: 'lowerLegCm',
    label: 'Onderbeen',
    help: 'Zit op een stoel, onderbeen recht naar beneden, blote voet. Van de grond tot de bovenkant van je knie.',
  },
  {
    key: 'shoeEu',
    label: 'Schoenmaat',
    help: 'De maat van je fietsschoen, in EU.',
  },
]

const BIKE_FIELDS: { key: BikeKey; label: string; help: string }[] = [
  {
    key: 'crankMm',
    label: 'Cranklengte',
    help: 'Staat meestal op de achterkant van de crankarm. 170 tot 175 mm is gebruikelijk.',
  },
  {
    key: 'saddleLengthMm',
    label: 'Zadellengte',
    help: 'Van de neus tot de achterkant van het zadel. 275 mm is een bruikbare standaard.',
  },
  {
    key: 'barReachMm',
    label: 'Reach van het stuur',
    help: 'Horizontaal van het midden van het stuur tot de remkap. 80 mm is een gangbare compacte reach.',
  },
]

type Choice<T extends string> = { value: T; title: string; detail: string }

const RIDES: Choice<RideType>[] = [
  { value: 'flat_fast', title: 'Vlak en snel', detail: 'Tempo op asfalt, zo min mogelijk wind vangen.' },
  { value: 'hills', title: 'Heuvels', detail: 'Klimmen en dalen, met af en toe een steile rand.' },
  { value: 'long', title: 'Lange tochten', detail: 'Meerdere uren. Comfort telt hier echt mee.' },
  { value: 'mixed', title: 'Wisselend wegdek', detail: 'Asfalt, klinkers en stukken slecht weg.' },
]

const PACES: Choice<Pace>[] = [
  { value: 'recreational', title: 'Recreatief', detail: 'Je rijdt om het rijden, niet om een tijd.' },
  { value: 'sporty', title: 'Sportief', detail: 'Je traint en rijdt stevig door.' },
  { value: 'race', title: 'Wedstrijd', detail: 'Je zoekt snelheid en kunt een lage houding volhouden.' },
]

const FLEX: Choice<Flexibility>[] = [
  { value: 'high', title: 'Lenig', detail: 'Met gestrekte benen raken je handen de grond.' },
  { value: 'medium', title: 'Gemiddeld', detail: 'Je blijft minder dan een handbreedte van de grond.' },
  { value: 'low', title: 'Stug', detail: 'Je blijft duidelijk van de grond af.' },
]

const COMPLAINTS: Choice<Complaint>[] = [
  { value: 'none', title: 'Geen', detail: 'Niets dat je rit beperkt.' },
  { value: 'knee', title: 'Knie', detail: 'Pijn of irritatie rond de knie.' },
  { value: 'back', title: 'Rug', detail: 'Onderrug of middenrug tijdens of na het fietsen.' },
  { value: 'neck', title: 'Nek of schouders', detail: 'Je trekt je schouders op of kijkt moeizaam naar de weg.' },
  { value: 'saddle', title: 'Zitbotjes', detail: 'Druk of gevoeligheid op het zadel.' },
  { value: 'hands', title: 'Handen', detail: 'Tintelingen of te veel gewicht op de handen.' },
]

export function Wizard({
  draft,
  onChange,
  onDone,
}: {
  draft: Draft
  onChange: (draft: Draft) => void
  onDone: () => void
}) {
  const [step, setStep] = useState(0)
  const [bodyIndex, setBodyIndex] = useState(0)
  const id = STEPS[step]

  function patch(partial: Partial<Draft>) {
    onChange({ ...draft, ...partial })
  }

  const suggestion =
    draft.ride && draft.pace && draft.flexibility && draft.complaint
      ? suggestBackAngle({
          ride: draft.ride,
          pace: draft.pace,
          flexibility: draft.flexibility,
          comfortSpeed: draft.comfortSpeed,
          longIntensity: draft.longIntensity,
          complaint: draft.complaint,
        })
      : null

  const bodyField = BODY_FIELDS[bodyIndex]
  const bodyProblem = bodyField
    ? numberError(draft.body[bodyField.key], BODY_RANGES[bodyField.key].min, BODY_RANGES[bodyField.key].max, BODY_RANGES[bodyField.key].unit)
    : null

  function canContinue(): boolean {
    switch (id) {
      case 'ride':
        return draft.ride != null
      case 'pace':
        return draft.pace != null
      case 'flexibility':
        return draft.flexibility != null
      case 'priorities':
        return true
      case 'complaints':
        return draft.complaint != null
      case 'back':
        return suggestion != null
      case 'body':
        return bodyProblem == null
      case 'bike':
        return (Object.keys(BIKE_RANGES) as BikeKey[]).every(
          (key) => numberError(draft.bike[key], BIKE_RANGES[key].min, BIKE_RANGES[key].max, BIKE_RANGES[key].unit) == null,
        )
    }
  }

  function next() {
    if (!canContinue()) return
    if (id === 'body' && bodyIndex < BODY_FIELDS.length - 1) {
      setBodyIndex(bodyIndex + 1)
      return
    }
    if (id === 'bike') {
      onDone()
      return
    }
    setStep(step + 1)
  }

  function back() {
    if (id === 'body' && bodyIndex > 0) {
      setBodyIndex(bodyIndex - 1)
      return
    }
    setStep(Math.max(0, step - 1))
  }

  return (
    <section className="panel">
      <ol className="progress">
        {STEPS.map((item, index) => (
          <li key={item} className={index === step ? 'current' : index < step ? 'done' : ''}>
            <span>{STEP_LABEL[item]}</span>
          </li>
        ))}
      </ol>

      {id === 'ride' && (
        <ChoiceStep
          title="Voor welk soort rit zoek je de afstelling?"
          lead="Dit bepaalt hoe recht of hoe laag de houding mag zijn."
          options={RIDES}
          value={draft.ride}
          onPick={(ride) => patch({ ride })}
        />
      )}
      {id === 'pace' && (
        <ChoiceStep
          title="Hoe hard rijd je meestal?"
          lead="Alleen als context. Je hoeft geen vermogen in te vullen."
          options={PACES}
          value={draft.pace}
          onPick={(pace) => patch({ pace })}
        />
      )}
      {id === 'flexibility' && (
        <ChoiceStep
          title="Hoe lenig ben je?"
          lead="Sta recht, houd je benen gestrekt en buig voorover."
          options={FLEX}
          value={draft.flexibility}
          onPick={(flexibility) => patch({ flexibility, backAngleDeg: null })}
        />
      )}
      {id === 'priorities' && (
        <>
          <h1>Wat weegt zwaarder?</h1>
          <p className="lead">Laat de stip in het midden staan als beide kanten even belangrijk zijn.</p>
          <Priority
            left="Comfort"
            right="Snelheid"
            value={draft.comfortSpeed}
            onChange={(comfortSpeed) => patch({ comfortSpeed, backAngleDeg: null })}
          />
          <Priority
            left="Lange ritten"
            right="Intensiteit"
            value={draft.longIntensity}
            onChange={(longIntensity) => patch({ longIntensity, backAngleDeg: null })}
          />
        </>
      )}
      {id === 'complaints' && (
        <ChoiceStep
          title="Waar heb je last van?"
          lead="Kies wat het meest speelt. Dit maakt het advies voorzichtiger. Het is geen diagnose."
          options={COMPLAINTS}
          value={draft.complaint}
          onPick={(complaint) => patch({ complaint, backAngleDeg: null })}
        />
      )}
      {id === 'back' && suggestion && (
        <BackStep
          suggestion={suggestion}
          chosen={draft.backAngleDeg}
          onChange={(backAngleDeg) => patch({ backAngleDeg })}
        />
      )}
      {id === 'body' && bodyField && (
        <BodyStep
          index={bodyIndex}
          total={BODY_FIELDS.length}
          field={bodyField}
          value={draft.body[bodyField.key]}
          error={draft.body[bodyField.key] ? bodyProblem : null}
          onChange={(value) => patch({ body: { ...draft.body, [bodyField.key]: value } })}
        />
      )}
      {id === 'bike' && (
        <>
          <h1>Maten van de fiets</h1>
          <p className="lead">De standaardwaarden kloppen voor veel racefietsen. Overschrijf ze als je de jouwe kent.</p>
          {BIKE_FIELDS.map((field) => {
            const range = BIKE_RANGES[field.key]
            const error = draft.bike[field.key]
              ? numberError(draft.bike[field.key], range.min, range.max, range.unit)
              : 'Vul een getal in.'
            return (
              <label key={field.key} className="field">
                <span>{field.label}</span>
                <small>{field.help}</small>
                <span className="entry">
                  <input
                    inputMode="decimal"
                    value={draft.bike[field.key]}
                    onChange={(event) => patch({ bike: { ...draft.bike, [field.key]: event.target.value } })}
                  />
                  <em>{range.unit}</em>
                </span>
                {error && <strong className="error">{error}</strong>}
              </label>
            )
          })}
        </>
      )}

      <div className="dock">
        {step > 0 && (
          <button type="button" className="ghost" onClick={back}>
            Terug
          </button>
        )}
        <button type="button" className="primary" disabled={!canContinue()} onClick={next}>
          {id === 'bike' ? 'Bekijk de afstelling' : 'Volgende'}
        </button>
      </div>
    </section>
  )
}

function ChoiceStep<T extends string>({
  title,
  lead,
  options,
  value,
  onPick,
}: {
  title: string
  lead: string
  options: Choice<T>[]
  value: T | null
  onPick: (value: T) => void
}) {
  return (
    <>
      <h1>{title}</h1>
      <p className="lead">{lead}</p>
      <div className="choices">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={value === option.value ? 'choice selected' : 'choice'}
            aria-pressed={value === option.value}
            onClick={() => onPick(option.value)}
          >
            <strong>{option.title}</strong>
            <span>{option.detail}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function Priority({
  left,
  right,
  value,
  onChange,
}: {
  left: string
  right: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="slider">
      <span>
        <em>{left}</em>
        <em>{right}</em>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        aria-label={`${left} tegenover ${right}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function BackStep({
  suggestion,
  chosen,
  onChange,
}: {
  suggestion: { angle: number; min: number; max: number }
  chosen: number | null
  onChange: (value: number | null) => void
}) {
  const angle = chosen ?? suggestion.angle
  return (
    <>
      <h1>Welke rughoek wil je?</h1>
      <p className="lead">
        Groter is rechterop en rustiger voor rug, nek en schouders. Kleiner is lager en sneller, maar vraagt meer van je.
      </p>
      <RiderAngle angle={angle} />
      <label className="slider">
        <span>
          <em>Rechterop</em>
          <em>Lager</em>
        </span>
        <input
          type="range"
          min={suggestion.min}
          max={suggestion.max}
          value={angle}
          aria-label="Rughoek"
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </label>
      <div className="pair">
        <p>
          <span>Voorstel</span>
          <strong>{formatDeg(suggestion.angle)}</strong>
        </p>
        <p>
          <span>Gekozen</span>
          <strong>{formatDeg(angle)}</strong>
        </p>
      </div>
      <p className="quiet">
        Blijf tussen {formatDeg(suggestion.min)} en {formatDeg(suggestion.max)}. Dat is de band die bij je lenigheid hoort.
      </p>
      {chosen != null && (
        <button type="button" className="text-button" onClick={() => onChange(null)}>
          Gebruik het voorstel
        </button>
      )}
    </>
  )
}

function RiderAngle({ angle }: { angle: number }) {
  const hipX = 78
  const hipY = 118
  const length = 62
  const rad = (angle * Math.PI) / 180
  const shoulderX = hipX + Math.cos(rad) * length
  const shoulderY = hipY - Math.sin(rad) * length
  return (
    <svg className="rider" viewBox="0 0 220 160" role="img" aria-label={`Rughoek ${angle} graden`}>
      <circle cx="58" cy="126" r="22" fill="none" stroke="#1b2421" strokeWidth="3" />
      <circle cx="150" cy="126" r="22" fill="none" stroke="#1b2421" strokeWidth="3" />
      <path d="M58 126 L104 126 L150 126 L132 96 L104 110 Z" fill="none" stroke="#1b2421" strokeWidth="3" />
      <path d="M104 110 V92" stroke="#1b2421" strokeWidth="3" />
      <line x1={hipX} y1={hipY} x2={shoulderX} y2={shoulderY} stroke="#c4521a" strokeWidth="4" strokeLinecap="round" />
      <circle cx={hipX} cy={hipY} r="4" fill="#c4521a" />
      <circle cx={shoulderX} cy={shoulderY} r="4" fill="#c4521a" />
      <text x="16" y="24" fill="#4d5a55" fontSize="14">
        {formatDeg(angle)}
      </text>
    </svg>
  )
}

function BodyStep({
  index,
  total,
  field,
  value,
  error,
  onChange,
}: {
  index: number
  total: number
  field: (typeof BODY_FIELDS)[number]
  value: string
  error: string | null
  onChange: (value: string) => void
}) {
  const range = BODY_RANGES[field.key]
  return (
    <>
      <p className="kicker">
        Maat {index + 1} van {total}
      </p>
      <h1>{field.label}</h1>
      <p className="lead">Laat iemand anders meten. In je eentje wordt dit zelden nauwkeurig.</p>
      <div className="measure">
        <MeasureFigure measure={field.key} />
        <div>
          <p>{field.help}</p>
          <label className="field">
            <span>{field.label}</span>
            <span className="entry">
              <input inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} />
              <em>{range.unit}</em>
            </span>
            {error && <strong className="error">{error}</strong>}
          </label>
        </div>
      </div>
    </>
  )
}

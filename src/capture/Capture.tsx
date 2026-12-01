import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { buildAdvice, describeAdvice } from '../fit/advice'
import type { FitInput, FitResult } from '../fit/types'
import { formatDeg, formatMm } from '../format'
import { coachFrame, measureBike, measurePhoto, type NormPoint, type SidePose } from './geometry'
import { createPoseLandmarker, detectStill, sideFromResult } from './pose'

type PointKey = 'bottomBracket' | 'saddle' | 'bar' | 'pedal'
type Points = Record<PointKey, NormPoint | null>
type Phase = 'intro' | 'live' | 'place' | 'result'

const POINTS: { key: PointKey; label: string; hint: string }[] = [
  { key: 'bottomBracket', label: 'Trapas', hint: 'Het midden van de trapas, waar de crank draait.' },
  { key: 'saddle', label: 'Zadel', hint: 'De bovenkant van het zadel, waar je zit.' },
  { key: 'bar', label: 'Stuur', hint: 'Het midden van het stuur, bij de stuurpen.' },
  { key: 'pedal', label: 'Pedaal', hint: 'De as van het pedaal dat onder staat.' },
]

const EMPTY_POINTS: Points = { bottomBracket: null, saddle: null, bar: null, pedal: null }

export function Capture({ input, fit, onBack }: { input: FitInput; fit: FitResult; onBack: () => void }) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [coach, setCoach] = useState('Model en camera starten…')
  const [ready, setReady] = useState(false)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [imageSize, setImageSize] = useState({ width: 1, height: 1 })
  const [side, setSide] = useState<SidePose | null>(null)
  const [points, setPoints] = useState<Points>(EMPTY_POINTS)
  const [active, setActive] = useState<PointKey>('bottomBracket')
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)
  const freezeRef = useRef(false)

  useEffect(() => {
    if (phase !== 'live') return
    let cancelled = false
    let raf = 0
    let stream: MediaStream | null = null
    const coachSeen = { current: '' }

    async function start() {
      setError(null)
      setReady(false)
      setCoach('Model en camera starten…')
      let landmarker: PoseLandmarker
      try {
        landmarker = await createPoseLandmarker()
      } catch {
        if (!cancelled) {
          setError('Het houdingsmodel kon niet geladen worden. Controleer je internetverbinding en probeer opnieuw.')
        }
        return
      }
      if (cancelled) {
        landmarker.close()
        return
      }
      landmarkerRef.current = landmarker
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        })
      } catch (err) {
        landmarker.close()
        landmarkerRef.current = null
        if (!cancelled) setError(cameraMessage(err))
        return
      }
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop())
        landmarker.close()
        return
      }
      const video = videoRef.current
      if (!video) {
        stream.getTracks().forEach((track) => track.stop())
        landmarker.close()
        return
      }
      video.srcObject = stream
      try {
        await video.play()
      } catch (err) {
        stream.getTracks().forEach((track) => track.stop())
        landmarker.close()
        landmarkerRef.current = null
        if (!cancelled) setError(cameraMessage(err))
        return
      }
      if (cancelled) return
      setReady(true)

      const loop = () => {
        if (cancelled || freezeRef.current || !landmarkerRef.current || !videoRef.current || !canvasRef.current) {
          if (!cancelled) raf = requestAnimationFrame(loop)
          return
        }
        const videoEl = videoRef.current
        if (videoEl.readyState >= 2) {
          try {
            const result = landmarkerRef.current.detectForVideo(videoEl, performance.now())
            const seen = sideFromResult(result)
            drawSkeleton(canvasRef.current, videoEl, seen)
            const message = coachFrame(seen)
            if (message !== coachSeen.current) {
              coachSeen.current = message
              setCoach(message)
            }
          } catch {
            // De landmarker wisselt kort van videomodus naar een stil beeld.
          }
        }
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    }

    void start()
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((track) => track.stop())
      landmarkerRef.current?.close()
      landmarkerRef.current = null
      const video = videoRef.current
      if (video) video.srcObject = null
    }
  }, [phase, attempt])

  async function takePhoto() {
    const video = videoRef.current
    const landmarker = landmarkerRef.current
    if (!video || !landmarker || video.videoWidth === 0) return
    const still = document.createElement('canvas')
    still.width = video.videoWidth
    still.height = video.videoHeight
    still.getContext('2d')?.drawImage(video, 0, 0)
    let seen: SidePose | null = null
    freezeRef.current = true
    try {
      seen = await detectStill(landmarker, still)
    } catch {
      seen = null
    } finally {
      freezeRef.current = false
    }
    setImageUrl(still.toDataURL('image/jpeg', 0.85))
    setImageSize({ width: still.width, height: still.height })
    setSide(seen)
    setPoints(EMPTY_POINTS)
    setActive('bottomBracket')
    setPhase('place')
  }

  const observed =
    phase === 'result'
      ? measurePhoto({
          side,
          bottomBracket: points.bottomBracket,
          pedal: points.pedal,
          crankMm: input.bike.crankMm,
          imageWidth: imageSize.width,
          imageHeight: imageSize.height,
        })
      : null
  const advice = observed ? buildAdvice(observed, fit) : null
  const copy = advice ? describeAdvice(advice, input.complaint) : null
  const photoBike =
    phase === 'result'
      ? measureBike({
          saddle: points.saddle,
          bar: points.bar,
          bottomBracket: points.bottomBracket,
          pedal: points.pedal,
          crankMm: input.bike.crankMm,
          imageWidth: imageSize.width,
          imageHeight: imageSize.height,
        })
      : null

  return (
    <section className="panel">
      {phase === 'intro' && (
        <>
          <p className="kicker">Camera</p>
          <h1>Zij-opname</h1>
          <p className="lead">De millimeters komen uit de cranklengte die je invulde, niet uit een gok van een model.</p>
          <ul className="checklist">
            <li>Zet de fiets op een trainer of tegen een muur, op een vlakke vloer.</li>
            <li>Houd de telefoon op heuphoogte, horizontaal. Iemand anders filmt, of zet de telefoon ergens op.</li>
            <li>Hele rijder, crank en stuur in beeld. Strakke kleding, contrast met de achtergrond.</li>
            <li>Draai de crank aan de camerakant naar beneden of horizontaal.</li>
          </ul>
          <p className="quiet">Het houdingsmodel wordt eenmalig gedownload en daarna op dit toestel uitgevoerd.</p>
          <div className="dock">
            <button type="button" className="primary" onClick={() => setPhase('live')}>
              Open de camera
            </button>
            <button type="button" className="ghost" onClick={onBack}>
              Terug naar de afstelling
            </button>
          </div>
        </>
      )}

      {phase === 'live' && (
        <>
          <p className="kicker">Live</p>
          <h1>Zoek het beeld</h1>
          <p className="portrait-hint">Draai je telefoon horizontaal.</p>
          <div className="stage">
            <video ref={videoRef} playsInline muted autoPlay />
            <canvas ref={canvasRef} />
          </div>
          <p className={coach.startsWith('Beeld is goed') ? 'coach good' : 'coach'}>{error ?? coach}</p>
          <div className="dock">
            {error ? (
              <button type="button" className="primary" onClick={() => setAttempt((value) => value + 1)}>
                Probeer opnieuw
              </button>
            ) : (
              <button type="button" className="primary" disabled={!ready} onClick={() => void takePhoto()}>
                Maak de foto
              </button>
            )}
            <button type="button" className="ghost" onClick={() => setPhase('intro')}>
              Terug
            </button>
          </div>
        </>
      )}

      {phase === 'place' && imageUrl && (
        <>
          <p className="kicker">Fietspunten</p>
          <h1>Zet vier punten</h1>
          <p className="lead">{POINTS.find((point) => point.key === active)?.hint}</p>
          {!side && (
            <p className="warnings single">
              Het lichaam is niet duidelijk herkend. De punten kun je wel zetten; een hoek komt er dan niet uit.
            </p>
          )}
          <PhotoBoard
            imageUrl={imageUrl}
            side={side}
            points={points}
            active={active}
            onPlace={(point) => setPoints((current) => ({ ...current, [active]: point }))}
            onCommit={() => {
              const next = POINTS.find((item) => item.key !== active && points[item.key] == null)
              if (next) setActive(next.key)
            }}
          />
          <div className="point-row">
            {POINTS.map((point) => (
              <button
                key={point.key}
                type="button"
                className={active === point.key ? 'point selected' : 'point'}
                onClick={() => setActive(point.key)}
              >
                {point.label}
                <small>{points[point.key] ? 'gezet' : 'open'}</small>
              </button>
            ))}
          </div>
          <div className="dock">
            <button
              type="button"
              className="primary"
              disabled={POINTS.some((point) => points[point.key] == null)}
              onClick={() => setPhase('result')}
            >
              Bekijk het advies
            </button>
            <button type="button" className="ghost" onClick={() => setPhase('live')}>
              Nieuwe foto
            </button>
          </div>
        </>
      )}

      {phase === 'result' && imageUrl && advice && copy && observed && (
        <>
          <p className="kicker">Eén aanpassing</p>
          <h1>{copy.title}</h1>
          <p className="lead">{copy.detail}</p>
          <PhotoBoard imageUrl={imageUrl} side={side} points={points} active={active} />
          <div className="angle-list">
            <AngleRow label="Knie" measured={observed.kneeDeg} target={fit.knee} />
            <AngleRow label="Rughoek" measured={observed.backDeg} target={fit.backAngle} />
            <AngleRow label="Enkel" measured={observed.ankleDeg} target={fit.ankle} />
            <AngleRow label="Elleboog" measured={observed.elbowDeg} target={fit.elbow} />
          </div>
          {photoBike?.dropMm != null && photoBike.saddleToBarMm != null && (
            <div className="note">
              <h2>Afgelezen op de foto</h2>
              <p>
                Drop {formatMm(photoBike.dropMm)} (doel {formatMm(fit.dropMm)}). Afstand zadel–stuur{' '}
                {formatMm(photoBike.saddleToBarMm)} (doel {formatMm(fit.saddleToBarMm)}). Alleen betrouwbaar als de
                camera waterpas en recht van opzij stond.
              </p>
            </div>
          )}
          <div className="dock">
            <button type="button" className="primary" onClick={() => setPhase('live')}>
              Opnieuw meten
            </button>
            <button type="button" className="ghost" onClick={onBack}>
              Terug naar de afstelling
            </button>
          </div>
        </>
      )}
    </section>
  )
}

function PhotoBoard({
  imageUrl,
  side,
  points,
  active,
  onPlace,
  onCommit,
}: {
  imageUrl: string
  side: SidePose | null
  points: Points
  active: PointKey
  onPlace?: (point: NormPoint) => void
  onCommit?: () => void
}) {
  const drag = useRef(false)
  const created = useRef(false)

  function place(event: PointerEvent<SVGSVGElement>) {
    if (!onPlace) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
    onPlace({ x, y })
  }

  return (
    <div className="stage still">
      <img src={imageUrl} alt="Zij-opname van de rijder" />
      <svg
        className={onPlace ? 'overlay' : 'overlay locked'}
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        onPointerDown={(event) => {
          if (!onPlace) return
          created.current = points[active] == null
          drag.current = true
          event.currentTarget.setPointerCapture(event.pointerId)
          place(event)
        }}
        onPointerMove={(event) => {
          if (drag.current) place(event)
        }}
        onPointerUp={() => {
          drag.current = false
          if (created.current) onCommit?.()
          created.current = false
        }}
      >
        {side && <Skeleton side={side} />}
        {POINTS.map((point) => {
          const placed = points[point.key]
          if (!placed) return null
          return (
            <circle
              key={point.key}
              cx={placed.x}
              cy={placed.y}
              r={active === point.key ? 0.018 : 0.012}
              className={`dot ${point.key}`}
            />
          )
        })}
      </svg>
    </div>
  )
}

function Skeleton({ side }: { side: SidePose }) {
  const chains = [
    [side.shoulder, side.elbow, side.wrist],
    [side.shoulder, side.hip, side.knee, side.ankle, side.foot],
  ]
  return (
    <g fill="none" stroke="#c4521a" strokeWidth="0.006" strokeLinecap="round" strokeLinejoin="round">
      {chains.map((chain) => (
        <polyline key={chain[0].x} points={chain.map((point) => `${point.x},${point.y}`).join(' ')} />
      ))}
    </g>
  )
}

function AngleRow({
  label,
  measured,
  target,
}: {
  label: string
  measured: number | null
  target: { min: number; max: number; target: number }
}) {
  const inside = measured != null && measured >= target.min && measured <= target.max
  return (
    <p>
      <span>{label}</span>
      <strong className={measured == null ? '' : inside ? 'good' : 'bad'}>
        {measured == null ? '—' : formatDeg(measured)}
      </strong>
      <em>
        doel {formatDeg(target.target)}, band {formatDeg(target.min)}–{formatDeg(target.max)}
      </em>
    </p>
  )
}

function drawSkeleton(canvas: HTMLCanvasElement, video: HTMLVideoElement, side: SidePose | null) {
  const width = video.clientWidth
  const height = video.clientHeight
  if (width === 0 || height === 0) return
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  if (!side) return
  ctx.strokeStyle = '#c4521a'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  const chains = [
    [side.shoulder, side.elbow, side.wrist],
    [side.shoulder, side.hip, side.knee, side.ankle, side.foot],
  ]
  for (const chain of chains) {
    ctx.beginPath()
    chain.forEach((point, index) => {
      const x = point.x * width
      const y = point.y * height
      if (index === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
  }
}

function cameraMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'NotAllowedError') {
    return 'De camera is geblokkeerd. Sta toegang toe in de browser en probeer opnieuw.'
  }
  if (error instanceof DOMException && error.name === 'NotFoundError') {
    return 'Geen camera gevonden op dit toestel.'
  }
  return 'De camera kon niet geopend worden. Probeer opnieuw.'
}

import { FilesetResolver, PoseLandmarker, type PoseLandmarkerResult } from '@mediapipe/tasks-vision'
import { pickSide, type PoseSides, type SidePose } from './geometry'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

const LEFT = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, foot: 31 }
const RIGHT = { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, foot: 32 }

type Landmark = { x: number; y: number; visibility?: number }

export async function createPoseLandmarker(): Promise<PoseLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(WASM_URL)
  const options = {
    baseOptions: { modelAssetPath: MODEL_URL },
    runningMode: 'VIDEO' as const,
    numPoses: 1,
  }
  try {
    return await PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { ...options.baseOptions, delegate: 'GPU' },
    })
  } catch {
    return PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { ...options.baseOptions, delegate: 'CPU' },
    })
  }
}

function readSide(landmarks: Landmark[], index: typeof LEFT): SidePose {
  const at = (i: number) => {
    const landmark = landmarks[i]
    return { x: landmark?.x ?? 0, y: landmark?.y ?? 0, visibility: landmark?.visibility ?? 0 }
  }
  return {
    shoulder: at(index.shoulder),
    elbow: at(index.elbow),
    wrist: at(index.wrist),
    hip: at(index.hip),
    knee: at(index.knee),
    ankle: at(index.ankle),
    foot: at(index.foot),
  }
}

export function sideFromResult(result: PoseLandmarkerResult): SidePose | null {
  const landmarks = result.landmarks[0] as Landmark[] | undefined
  if (!landmarks || landmarks.length < 33) return null
  const sides: PoseSides = { left: readSide(landmarks, LEFT), right: readSide(landmarks, RIGHT) }
  return pickSide(sides)
}

export async function detectStill(
  landmarker: PoseLandmarker,
  source: HTMLCanvasElement,
): Promise<SidePose | null> {
  await landmarker.setOptions({ runningMode: 'IMAGE' })
  try {
    return sideFromResult(landmarker.detect(source))
  } finally {
    await landmarker.setOptions({ runningMode: 'VIDEO' })
  }
}

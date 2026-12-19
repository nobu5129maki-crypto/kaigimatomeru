import { centerSpeech, preferHeard, preparePcmForWhisper } from './hearAudio'

const RATE = 16000
const WINDOW = RATE * 30

function compact(text: string): number {
  return text.replace(/[\s。．、,]/g, '').length
}

/** 30秒未満の区間は、常に中央配置の2パス目を試す（構造上の聞き直し）。 */
export function shouldCenterRefine(pcmLength: number): boolean {
  return pcmLength > RATE * 0.45 && pcmLength < WINDOW
}

export function chooseTranscript(_pcmLength: number, first: string, second: string): string {
  const picked = preferHeard(first, second)
  if (!second.trim()) return first.trim() || picked
  const a = compact(first)
  const b = compact(second)
  const p = compact(picked)
  if (b >= a + 3 && b > p) return second.trim()
  return picked
}

export function preparedVariants(pcm: Float32Array): { primary: Float32Array; centered: Float32Array } {
  const primary = preparePcmForWhisper(pcm)
  const centered = primary.length < WINDOW ? preparePcmForWhisper(centerSpeech(primary)) : primary
  return { primary, centered }
}
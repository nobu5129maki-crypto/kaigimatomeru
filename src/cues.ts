export type TimedCue = { startMs: number; endMs: number; text: string }

export function cueFromSamples(start: number, end: number, rate: number, text: string): TimedCue {
  const safeRate = Math.max(1, rate)
  const startMs = Math.max(0, Math.round((start / safeRate) * 1000))
  const endMs = Math.max(startMs, Math.round((end / safeRate) * 1000))
  return { startMs, endMs, text: text.trim() }
}

export function transcriptLines(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

/** 時刻が無い文字起こしは、行の文字数で録音全体に割り当てる。 */
export function estimateCues(text: string, durationMs: number): TimedCue[] {
  const lines = transcriptLines(text)
  if (lines.length === 0) return []
  const duration = Math.max(0, durationMs)
  if (duration <= 0) return lines.map((line) => ({ startMs: 0, endMs: 0, text: line }))
  const weights = lines.map((line) => Math.max(1, line.replace(/\s/g, '').length))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let cursor = 0
  return lines.map((line, index) => {
    const startMs = Math.round(cursor)
    cursor += (weights[index] / total) * duration
    const endMs = index === lines.length - 1 ? duration : Math.round(cursor)
    return { startMs, endMs: Math.max(startMs, endMs), text: line }
  })
}

export function splitCueSentences(cue: TimedCue): TimedCue[] {
  const named = cue.text.match(/^([^：:\n]{1,16}[：:])\s*(.*)$/)
  const prefix = named?.[1] ?? ''
  const body = (named?.[2] ?? cue.text).trim()
  const parts = body
    .split(/(?<=[。！？!?])/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
  if (parts.length <= 1) return [{ ...cue, text: cue.text.trim() }]
  const span = Math.max(0, cue.endMs - cue.startMs)
  const weights = parts.map((part) => Math.max(1, part.replace(/\s/g, '').length))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let cursor = cue.startMs
  return parts.map((part, index) => {
    const startMs = Math.round(cursor)
    cursor += (weights[index] / total) * span
    const endMs = index === parts.length - 1 ? cue.endMs : Math.round(cursor)
    const text = prefix ? `${prefix}${part}` : part
    return { startMs, endMs: Math.max(startMs, endMs), text }
  })
}

export function expandCues(cues: TimedCue[]): TimedCue[] {
  return cues.flatMap((cue) => splitCueSentences(cue)).filter((cue) => cue.text)
}

export function cuesForPlayback(cues: TimedCue[], text: string, durationMs: number): TimedCue[] {
  const usable = expandCues(cues.filter((cue) => cue.text.trim()))
  if (usable.length > 0) return usable
  return expandCues(estimateCues(text, durationMs))
}

export function activeCueIndex(cues: TimedCue[], ms: number): number {
  if (cues.length === 0) return -1
  const at = Math.max(0, ms)
  for (let index = 0; index < cues.length; index += 1) {
    const cue = cues[index]
    const last = index === cues.length - 1
    if (at >= cue.startMs && (at < cue.endMs || last)) return index
  }
  if (at < cues[0].startMs) return 0
  return cues.length - 1
}

export function formatCueClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

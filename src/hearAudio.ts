const RATE = 16000
const WINDOW = RATE * 30
const GREETING_HEAD = /^(こんにちは|こんばんは|おはようございます)/

export function centerSpeech(pcm: Float32Array): Float32Array {
  if (pcm.length === 0 || pcm.length >= WINDOW) return pcm
  const out = new Float32Array(WINDOW)
  out.set(pcm, Math.floor((WINDOW - pcm.length) / 2))
  return out
}

export function needsSecondListen(pcm: Float32Array, text: string): boolean {
  const seconds = pcm.length / RATE
  if (seconds < 2.2 || pcm.length >= WINDOW) return false
  const compact = text.replace(/[\s。．、,]/g, '')
  if (GREETING_HEAD.test(compact) && seconds >= 2.5) return true
  return seconds >= 3 && compact.length < seconds * 1.6
}

export function preferHeard(first: string, second: string): string {
  const a = first.replace(/\s/g, '')
  const b = second.replace(/\s/g, '')
  if (!b) return first
  if (!a) return second
  const greetingOnly = /^(こんにちは|こんばんは|おはようございます)[。．]?$/
  const stripped = second.replace(/^(こんにちは|こんばんは|おはようございます)[。．\s]+/, '')
  if (greetingOnly.test(a) && stripped.replace(/\s/g, '').length > a.length) return stripped
  if (GREETING_HEAD.test(a) && !GREETING_HEAD.test(b)) {
    const aBody = a.replace(/[。．、,]/g, '')
    const bBody = b.replace(/[。．、,]/g, '')
    if (bBody.length + 2 >= aBody.length - 6) return second
  }
  if (b.replace(/[。．、,]/g, '').length >= a.replace(/[。．、,]/g, '').length + 4) return second
  return first
}

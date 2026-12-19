const RATE = 16000
const WINDOW = RATE * 30
const GREETING_HEAD = /^(こんにちは|こんばんは|おはようございます)/

function pcmEnergy(samples: Float32Array): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

/** 語の前後の無音を除き、Whisper が扱いやすい音量に整える。 */
export function trimSilence(pcm: Float32Array, rate = RATE, padMs = 100): Float32Array {
  if (pcm.length < rate * 0.25) return pcm
  const hop = Math.max(1, Math.floor(rate * 0.02))
  const floor = Math.max(0.004, pcmEnergy(pcm) * 0.12)
  let start = 0
  for (let i = 0; i < pcm.length; i += hop) {
    const slice = pcm.subarray(i, Math.min(pcm.length, i + hop))
    if (pcmEnergy(slice) >= floor) {
      start = Math.max(0, i - Math.floor((rate * padMs) / 1000))
      break
    }
  }
  let end = pcm.length
  for (let i = pcm.length - hop; i >= 0; i -= hop) {
    const slice = pcm.subarray(Math.max(0, i - hop), i)
    if (pcmEnergy(slice) >= floor) {
      end = Math.min(pcm.length, i + hop + Math.floor((rate * padMs) / 1000))
      break
    }
  }
  if (end - start < rate * 0.2) return pcm
  return pcm.slice(start, end)
}

export function normalizePcmLevel(pcm: Float32Array): Float32Array {
  let peak = 0
  for (let i = 0; i < pcm.length; i += 1) peak = Math.max(peak, Math.abs(pcm[i]))
  if (peak < 0.004 || peak >= 0.22) return pcm.slice()
  const gain = Math.min(4.5, 0.55 / peak)
  const out = new Float32Array(pcm.length)
  for (let i = 0; i < pcm.length; i += 1) {
    const value = pcm[i] * gain
    out[i] = value > 1 ? 1 : value < -1 ? -1 : value
  }
  return out
}

function removeDcOffset(pcm: Float32Array): Float32Array {
  if (pcm.length === 0) return pcm
  let sum = 0
  for (let i = 0; i < pcm.length; i += 1) sum += pcm[i]
  const mean = sum / pcm.length
  if (Math.abs(mean) < 1e-5) return pcm
  const out = new Float32Array(pcm.length)
  for (let i = 0; i < pcm.length; i += 1) out[i] = pcm[i] - mean
  return out
}

export function preparePcmForWhisper(pcm: Float32Array): Float32Array {
  const dc = removeDcOffset(pcm)
  const trimmed = trimSilence(dc)
  return normalizePcmLevel(trimmed.length > 0 ? trimmed : dc)
}

export function centerSpeech(pcm: Float32Array): Float32Array {
  if (pcm.length === 0 || pcm.length >= WINDOW) return pcm
  const out = new Float32Array(WINDOW)
  out.set(pcm, Math.floor((WINDOW - pcm.length) / 2))
  return out
}

export function needsSecondListen(pcm: Float32Array, text: string): boolean {
  const seconds = pcm.length / RATE
  if (seconds < 1.8 || pcm.length >= WINDOW) return false
  const compact = text.replace(/[\s。．、,]/g, '')
  if (!compact) return true
  if (GREETING_HEAD.test(compact) && seconds >= 2.2) return true
  const density = compact.length / seconds
  if (seconds >= 2.5 && density < 2.4) return true
  if (seconds >= 4 && density < 3.2) return true
  if (seconds >= 2 && !/[。！？!?]$/.test(text.trim()) && density < 4) return true
  return false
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

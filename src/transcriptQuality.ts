import { charCount } from './summarize'

const RADIO_HALLUCINATIONS = [
  'ご視聴ありがとうございました',
  'ご清聴ありがとうございました',
  '字幕をオンにしてください',
  'チャンネル登録',
  'おやすみなさい',
  '次の曲',
  '続いて',
  '本日はご覧いただき',
  'ありがとうございました',
]

/** 文字起こしが信頼しづらいとき理由コード。null なら特に問題なし。 */
export function unreliableTranscriptReason(text: string, durationSec: number): string | null {
  const body = text.trim()
  if (!body) return 'empty'
  const chars = charCount(body)
  const sec = Math.max(1, durationSec)
  const cps = chars / sec
  if (sec >= 90 && chars < 50) return 'short'
  if (sec >= 30 && cps < 0.35) return 'sparse'
  const compact = body.replace(/\s/g, '')
  if (compact.length >= 12 && /(.{5,})\1\1/.test(compact)) return 'repeat'
  const lower = compact.toLowerCase()
  if (RADIO_HALLUCINATIONS.some((item) => lower.includes(item.replace(/\s/g, '')))) return 'hallucination'
  const tokens = body.split(/[。！？!?、\n]/).map((part) => part.trim()).filter((part) => part.length >= 4)
  if (tokens.length >= 6) {
    const uniq = new Set(tokens)
    if (uniq.size / tokens.length < 0.45) return 'repeat'
  }
  return null
}

export function unreliableTranscriptNote(reason: string): string {
  if (reason === 'hallucination' || reason === 'repeat') {
    return '聞き取り結果が不自然です。録音を再生して内容と合うか確認し、合わなければ静かな場所でマイクに近づいて録り直してください。'
  }
  if (reason === 'short' || reason === 'sparse') {
    return '音声に比べて文字が少なすぎます。マイクの許可、音量、周囲の雑音を確認してからもう一度まとめてください。'
  }
  return '聞き取りに不安があります。音声を再生して確認してからまとめを使ってください。'
}
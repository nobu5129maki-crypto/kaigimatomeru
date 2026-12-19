import { unreliableTranscriptNote, unreliableTranscriptReason } from './transcriptQuality'

export type HearReview = {
  text: string
  durationSec: number
  reason: string | null
  note: string
  ok: boolean
}

export function reviewHeardText(text: string, durationSec: number, extraNote = ''): HearReview {
  const body = text.trim()
  const reason = unreliableTranscriptReason(body, durationSec)
  const quality = reason ? unreliableTranscriptNote(reason) : ''
  const note = [extraNote.trim(), quality].filter(Boolean).join(' ')
  return {
    text: body,
    durationSec,
    reason,
    note,
    ok: Boolean(body) && !reason,
  }
}

export function hearReviewHeadline(review: HearReview): string {
  if (!review.text) return '聞き直しでは声を文字にできませんでした。'
  if (review.ok) return '聞き直しと品質チェックが終わりました。文字を押すと、その位置から再生できます。'
  return '聞き直しは終わりましたが、品質チェックで確認が必要です。文字を押して音声と照らしてください。'
}

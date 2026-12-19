import { describe, expect, it } from 'vitest'
import { unreliableTranscriptReason } from './transcriptQuality'

describe('聞き取りの信頼度', () => {
  it('長い録音なのに文字が極端に少ない', () => {
    expect(unreliableTranscriptReason('こんにちは。', 180)).toBe('short')
  })

  it('繰り返しの定型は不自然', () => {
    expect(unreliableTranscriptReason('ご視聴ありがとうございました。ご視聴ありがとうございました。', 60)).toBe(
      'hallucination',
    )
  })

  it('会議らしい長さなら問題なし', () => {
    const text = '初回価格は980円に決定しました。田中が来週までに広告案を出します。納期は12月16日です。'
    expect(unreliableTranscriptReason(text, 45)).toBeNull()
  })
})
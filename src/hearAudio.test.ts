import { describe, expect, it } from 'vitest'
import { centerSpeech, needsSecondListen, preferHeard, preparePcmForWhisper, trimSilence } from './hearAudio'

describe('聞き直し', () => {
  it('無音を除いてから音量を整える', () => {
    const pcm = new Float32Array(16000 * 2)
    pcm.set([0, 0, 0.5, 0.5, 0.4, 0.3], 16000)
    const prepped = preparePcmForWhisper(pcm)
    expect(prepped.length).toBeLessThan(pcm.length)
    let peak = 0
    for (const v of prepped) peak = Math.max(peak, Math.abs(v))
    expect(peak).toBeGreaterThan(0.2)
    const quiet = trimSilence(new Float32Array(16000 * 3))
    expect(quiet.length).toBeGreaterThan(0)
  })

  it('短い音は30秒の中央へ置く', () => {
    const pcm = Float32Array.from([0.2, 0.4, 0.6])
    const placed = centerSpeech(pcm)
    expect(placed.length).toBe(16000 * 30)
    expect(placed[Math.floor((placed.length - pcm.length) / 2)]).toBeCloseTo(0.2)
    expect(pcm[0]).toBeCloseTo(0.2)
  })

  it('挨拶だけ、または挨拶が先頭に付いた長い発話は聞き直す', () => {
    const pcm = new Float32Array(16000 * 4)
    expect(needsSecondListen(pcm, 'こんにちは。')).toBe(true)
    expect(needsSecondListen(pcm, 'こんにちは。 本日中に議事録を共有します。')).toBe(true)
    expect(needsSecondListen(pcm, '今日中に議事録を共有します。')).toBe(false)
    expect(needsSecondListen(new Float32Array(16000), 'こんにちは。')).toBe(false)
  })

  it('聞き直して文が戻ったら、そちらを使う', () => {
    expect(preferHeard('こんにちは。', 'こんにちは。 本日中に議事録を共有します。')).toBe('本日中に議事録を共有します。')
    expect(preferHeard('こんにちは。', 'こんにち中に技術録を共有します')).toBe('こんにち中に技術録を共有します')
    expect(preferHeard('こんにちは。 本日中に議事録を共有します。', '今日中に議事録を共有します。')).toBe(
      '今日中に議事録を共有します。',
    )
    expect(preferHeard('在庫は4000本です。', '在庫は4000本です。')).toBe('在庫は4000本です。')
  })
})

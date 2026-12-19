import { describe, expect, it } from 'vitest'
import { chooseTranscript, shouldCenterRefine } from './hearReliable'

describe('構造的な聞き直し', () => {
  it('30秒未満の区間は2パス目を試す', () => {
    expect(shouldCenterRefine(16000 * 10)).toBe(true)
    expect(shouldCenterRefine(16000 * 0.2)).toBe(false)
    expect(shouldCenterRefine(16000 * 31)).toBe(false)
  })

  it('情報量の多い候補を採る', () => {
    const picked = chooseTranscript(
      16000 * 5,
      'こんにちは。',
      '今日中に議事録を共有します。',
    )
    expect(picked).toContain('議事録')
  })
})
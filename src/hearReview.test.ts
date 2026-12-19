import { describe, expect, it } from 'vitest'
import { hearReviewHeadline, reviewHeardText } from './hearReview'

describe('聞き直しと品質チェック', () => {
  it('十分な文字なら問題なしとする', () => {
    const review = reviewHeardText('初回価格は980円に決定しました。田中が来週までに広告案を出します。', 45)
    expect(review.ok).toBe(true)
    expect(review.reason).toBeNull()
    expect(hearReviewHeadline(review)).toContain('文字を押すと')
  })

  it('文字が少なすぎると確認を促す', () => {
    const review = reviewHeardText('こんにちは。', 180)
    expect(review.ok).toBe(false)
    expect(review.reason).toBe('short')
    expect(review.note).toContain('文字が少なすぎます')
    expect(hearReviewHeadline(review)).toContain('確認が必要')
  })
})

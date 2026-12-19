import { describe, expect, it } from 'vitest'
import { STYLES } from './summarize'
import { SHAPE_SPECS, getShapeSpec } from './shapes'

describe('形の仕様', () => {
  it('画面の説明は ShapeSpec と同じ文言になる', () => {
    for (const [id, spec] of Object.entries(SHAPE_SPECS)) {
      const style = STYLES[id as keyof typeof SHAPE_SPECS]
      expect(style.label, id).toBe(spec.label)
      expect(style.hint, id).toBe(spec.hint)
    }
  })

  it('報告書は3枠を持つ', () => {
    expect(getShapeSpec('report')?.slots?.map((slot) => slot.heading)).toEqual(['要旨', '本文', 'やること'])
  })

  it('見出しをつけると時系列は発話順にする', () => {
    expect(getShapeSpec('titled')?.order).toBe('speech')
    expect(getShapeSpec('timeline')?.order).toBe('speech')
  })

  it('5W1H は6枠を持つ', () => {
    expect(getShapeSpec('fivew')?.slots?.map((slot) => slot.heading)).toEqual([
      '何を',
      'なぜ',
      'いつ',
      'どこで',
      'どのように',
      '誰が',
    ])
  })
})
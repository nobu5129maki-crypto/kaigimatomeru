import { describe, expect, it } from 'vitest'
import { activeCueIndex, cueFromSamples, cuesForPlayback, estimateCues, splitCueSentences } from './cues'

describe('文字と再生位置', () => {
  it('サンプル位置をミリ秒にする', () => {
    expect(cueFromSamples(16000, 32000, 16000, '価格は980円です。')).toEqual({
      startMs: 1000,
      endMs: 2000,
      text: '価格は980円です。',
    })
  })

  it('時刻が無い行は文字数で録音に割り当てる', () => {
    const cues = estimateCues('短い。\nこちらはもっと長い行です。', 10000)
    expect(cues).toHaveLength(2)
    expect(cues[0]?.startMs).toBe(0)
    expect(cues[1]?.endMs).toBe(10000)
    expect(cues[1]!.startMs).toBeGreaterThan(cues[0]!.endMs - 1)
  })

  it('再生位置から今の行を選ぶ', () => {
    const cues = [
      { startMs: 0, endMs: 1000, text: 'はじめに' },
      { startMs: 1000, endMs: 2500, text: 'つぎに' },
    ]
    expect(activeCueIndex(cues, 0)).toBe(0)
    expect(activeCueIndex(cues, 1000)).toBe(1)
    expect(activeCueIndex(cues, 2400)).toBe(1)
  })

  it('時刻付きの行があれば推定しない', () => {
    const timed = [{ startMs: 400, endMs: 900, text: '決定しました。' }]
    expect(cuesForPlayback(timed, '別の文', 5000)).toEqual(timed)
    expect(cuesForPlayback([], '一行目\n二行目', 4000)).toHaveLength(2)
  })

  it('一つの区切りに複数文があれば文ごとに時刻を分ける', () => {
    const cues = splitCueSentences({
      startMs: 0,
      endMs: 6000,
      text: '今日は価格を決めます。来週までに資料を出します。',
    })
    expect(cues).toHaveLength(2)
    expect(cues[0]?.text).toContain('価格')
    expect(cues[1]?.text).toContain('資料')
    expect(cues[1]!.startMs).toBeGreaterThan(0)
    expect(cues[1]?.endMs).toBe(6000)
  })
})

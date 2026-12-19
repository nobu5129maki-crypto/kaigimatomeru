import { describe, expect, it } from 'vitest'
import {
  appendPiece,
  appendRecognized,
  audioFileName,
  formatClock,
  heardAlready,
  liveTranscript,
  classifyMicLabel,
  friendlyMicOption,
  inputLevelHint,
  inputLevelNote,
  inputLevelSignal,
  meetingMicConstraints,
  micChoiceNote,
  mergeHeard,
  pickRecordingFormat,
  speechCovers,
} from './capture'

describe('録音の文字', () => {
  it('聞き直しで重なった末尾を足さない', () => {
    expect(appendRecognized('価格は980円です', '980円です。粗利が薄いです')).toBe('価格は980円です。粗利が薄いです')
  })

  it('重なりがなければそのまま続ける', () => {
    expect(appendRecognized('原価は620円です。', '広告費が重いです。')).toBe('原価は620円です。広告費が重いです。')
  })

  it('認識中の言葉を文字起こし欄へ足す', () => {
    expect(liveTranscript('価格は', '980円')).toBe('価格は980円')
    expect(liveTranscript('価格は980円です', '980円です。粗利')).toBe('価格は980円です。粗利')
    expect(liveTranscript('価格は980円です', '')).toBe('価格は980円です')
  })

  it('間が空いたら段落を分ける', () => {
    expect(appendPiece('原価は620円です。', '980円だと薄いです。', 2000)).toBe('原価は620円です。\n980円だと薄いです。')
    expect(appendPiece('原価は620円です。', '980円だと薄いです。', 400)).toBe('原価は620円です。980円だと薄いです。')
  })

  it('長い会議の時刻を出す', () => {
    expect(formatClock(65)).toBe('1:05')
    expect(formatClock(3661)).toBe('1:01:01')
  })

  it('音声ファイル名から使えない文字を除く', () => {
    expect(audioFileName('発売/会議', '2026-11-21', 'webm')).toBe('発売 会議_2026-11-21.webm')
  })

  it('自分の声と重なるラジオの聞き直しは足さない', () => {
    expect(heardAlready('価格は980円に決定しました。', '980円に決定しました')).toBe(true)
    expect(heardAlready('私の声です。', '本日の会議では初回価格を980円に決定しました。')).toBe(false)
  })

  it('スピーカーの音は、自分の声の次の行に足す', () => {
    expect(mergeHeard('私の声です。', '本日は980円に決定しました。')).toBe('私の声です。\n本日は980円に決定しました。')
    expect(mergeHeard('私の声です。', '声です。続きです')).toBe('私の声です。続きです')
  })

  it('自分の声を聞いているあいだの端末内の文字は足さない', () => {
    expect(speechCovers([1000], 1500, 800)).toBe(true)
    expect(speechCovers([1000], 5000, 800)).toBe(false)
  })

  it('会議の声はマイクの雑音除去を使う', () => {
    const audio = meetingMicConstraints()
    expect(audio.echoCancellation).toBe(true)
    expect(audio.noiseSuppression).toBe(true)
    const picked = meetingMicConstraints('mic-test-id') as MediaTrackConstraints & { deviceId?: { exact: string } }
    expect(picked.deviceId?.exact).toBe('mic-test-id')
  })

  it('入力レベルに応じた案内を返す', () => {
    expect(inputLevelHint(0)).toBe('silent')
    expect(inputLevelHint(0.02)).toBe('quiet')
    expect(inputLevelSignal(0, 0.08)).toBe(0.08)
    expect(inputLevelHint(0.3)).toBe('good')
    expect(inputLevelHint(0.85)).toBe('loud')
    expect(inputLevelHint(0.98)).toBe('clip')
    expect(inputLevelNote('good')).toBe('')
    expect(inputLevelNote('quiet').length).toBeGreaterThan(4)
  })

  it('マイク名に役割の説明を添える', () => {
    expect(classifyMicLabel('Speakerphone')).toBe('speakerphone')
    expect(classifyMicLabel('Headset earpiece')).toBe('headset-call')
    expect(classifyMicLabel('Headset Microphone')).toBe('headset')
    expect(friendlyMicOption('Speakerphone')).toContain('会議用スピーカーマイク')
    expect(micChoiceNote('Headset earpiece')).toContain('通話用')
    expect(micChoiceNote('')).toContain('迷ったら')
  })

  it('録音形式を例外なく選ぶ', () => {
    const format = pickRecordingFormat()
    expect(format.extension.length).toBeGreaterThan(0)
  })
})

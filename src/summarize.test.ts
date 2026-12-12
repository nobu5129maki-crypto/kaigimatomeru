import { describe, expect, it } from 'vitest'
import { docxBuffer, fileStem, markdownDocument } from './files'
import { parseSrt, parseVtt, transcriptFromFile } from './importText'
import { SAMPLE_ATTENDEES, SAMPLE_DATE, SAMPLE_TITLE, SAMPLE_TRANSCRIPT } from './sample'
import {
  LENGTHS,
  STYLES,
  charCount,
  documentText,
  formatJapaneseDate,
  summarize,
  trimToCount,
  type LengthId,
  type StyleId,
} from './summarize'

const lengths = (Object.keys(LENGTHS) as LengthId[]).filter((id) => id !== 'point')
const styles = Object.keys(STYLES) as StyleId[]
const headings = new Set([
  '',
  '要点',
  '決まったこと',
  '論点',
  '宿題',
  '確認されたこと',
  '決定事項',
  '保留・懸念',
  '次回',
  '確認事項',
  '会議のまとめ',
  '結論',
  '経緯',
  '流れ',
  'まとまったこと',
  '残っていること',
  'ほか',
  'やること',
  '期限',
  '関連する話',
  '要旨',
  '本文',
  '何を',
  'なぜ',
  'いつ',
  'どこで',
  'どのように',
  '誰が',
  '言いたいこと',
  '分かっていること',
  'はじめに',
  '次に',
  'そのあと',
])

const ITEM_LABELS = [
  '要点',
  '結論',
  '経緯',
  'はじめに',
  '次に',
  'そのあと',
  'まとまったこと',
  '残っていること',
  'やること',
  '期限',
  '分かっていること',
  '何を',
  'なぜ',
  'いつ',
  'どこで',
  'どのように',
  '誰が',
  '要旨',
  '本文',
  'リード',
  '用件',
  '決まったこと',
  '論点',
  '宿題',
  '次回',
  '確認されたこと',
  '決定事項',
  '保留・懸念',
  '確認事項',
  '言いたいこと',
]

function spokenCores(line: string): string[] {
  return line
    .replace(/…$/g, '')
    .split('、')
    .map((part) => {
      let text = part.replace(/[。！？!?]+$/g, '').trim()
      const label = ITEM_LABELS.find((name) => text.startsWith(`${name}は`))
      if (label) text = text.slice(label.length + 1).trim()
      if (text === '会議の要点を共有します' || text === '以上です' || text === '（記載なし）') return ''
      return text
    })
    .filter((text) => charCount(text) >= 6)
}

function digitsOf(text: string): string[] {
  return [...text.matchAll(/\d[\d,]*/g)].map((match) => match[0].replace(/,/g, ''))
}

describe('文字数', () => {
  it('空白を除いて数える', () => {
    expect(charCount('あ い　う')).toBe(3)
    expect(charCount('980円')).toBe(4)
  })

  it('長い文を区切りで短くする', () => {
    const cut = trimToCount('初回価格は980円、3月1日から1,080円へ見直します。', 12)
    expect(charCount(cut)).toBeLessThanOrEqual(12)
    expect(cut.endsWith('…')).toBe(true)
  })
})

describe('日付', () => {
  it('ISOを日本語にする', () => {
    expect(formatJapaneseDate('2026-11-21')).toBe('2026年11月21日')
  })
})

describe('ファイルの読み込み', () => {
  it('VTTの時刻を除いて同じ字幕を重ねない', () => {
    const text = parseVtt(`WEBVTT

00:00:01.000 --> 00:00:03.000
価格は980円です。

00:00:03.000 --> 00:00:05.000
価格は980円です。

00:00:05.000 --> 00:00:08.000
次回は12月2日です。
`)
    expect(text).toBe('価格は980円です。\n次回は12月2日です。')
  })

  it('SRTの番号と時刻を除く', () => {
    const text = parseSrt(`1
00:00:01,000 --> 00:00:03,000
決定は980円です。

2
00:00:03,000 --> 00:00:05,000
色は保留です。
`)
    expect(text).toContain('決定は980円です。')
    expect(text).not.toContain('-->')
  })

  it('拡張子でVTTを選ぶ', () => {
    const text = transcriptFromFile('meeting.vtt', 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nこんにちは。\n')
    expect(text).toBe('こんにちは。')
  })
})

describe('まとめ', () => {
  it('空欄は原稿がないと伝える', () => {
    const doc = summarize({
      text: '   \n',
      title: '',
      date: SAMPLE_DATE,
      attendees: '',
      length: 'c200',
      style: 'memo',
    })
    expect(doc.charCount).toBe(0)
    expect(doc.note).toContain('文章がありません')
  })

  it('1時間ぶんの長さは、原稿が長ければ指定の範囲に収まる', () => {
    const lines = Array.from({ length: 160 }, (_, index) => {
      const n = index + 1
      return `佐藤：第${n}号の確認は、在庫${n * 10}本と期限${n}日です。`
    })
    const text = lines.join('\n')
    const doc = summarize({
      text,
      title: '長い会議',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'c2000',
      style: 'memo',
    })
    expect(doc.charCount).toBeGreaterThanOrEqual(doc.min)
    expect(doc.charCount).toBeLessThanOrEqual(doc.max)
    expect(doc.plain).toContain('第160号')
    for (const n of digitsOf(doc.plain)) {
      expect(text.replace(/,/g, '')).toContain(n)
    }
    const detailed = summarize({
      text,
      title: '長い会議',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'c4000',
      style: 'minutes',
    })
    expect(detailed.charCount).toBeGreaterThan(doc.charCount)
    expect(detailed.charCount).toBeLessThanOrEqual(detailed.max)
  })

  it('短い原稿に話していないことを足さない', () => {
    const doc = summarize({
      text: '佐藤：明日の会場は本社です。',
      title: '短い会議',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'a4',
      style: 'news',
    })
    expect(doc.charCount).toBeLessThan(doc.min)
    expect(doc.note).toContain('足していません')
    expect(doc.plain).toContain('本社')
    expect(doc.plain).not.toContain('980')
  })

  it('例文は長さの上限を守り、原稿にあることだけを書く', () => {
    for (const length of lengths) {
      for (const style of styles) {
        const doc = summarize({
          text: SAMPLE_TRANSCRIPT,
          title: SAMPLE_TITLE,
          date: SAMPLE_DATE,
          attendees: SAMPLE_ATTENDEES,
          length,
          style,
        })
        expect(doc.charCount, `${length}/${style}\n${doc.plain}`).toBeLessThanOrEqual(doc.max)
        expect(doc.charCount, `${length}/${style}`).toBeGreaterThan(0)
        const sheetFull = length === 'a4' && doc.blocks.some((block) => block.list)
        if (doc.charCount < doc.min && !sheetFull) {
          expect(doc.note, `${length}/${style} ${doc.charCount}`).toContain('短い')
        }
        for (const n of digitsOf(doc.plain)) {
          expect(SAMPLE_TRANSCRIPT.replace(/,/g, ''), `${length}/${style} number ${n}`).toContain(n)
        }
        if (doc.headline && !headings.has(doc.headline) && doc.headline !== SAMPLE_TITLE) {
          expect(SAMPLE_TRANSCRIPT.includes(doc.headline.replace(/…$/g, '')), doc.headline).toBe(true)
        }
        for (const block of doc.blocks) {
          expect(headings.has(block.heading) || SAMPLE_TRANSCRIPT.includes(block.heading)).toBe(true)
          for (const line of block.lines) {
            for (const core of spokenCores(line)) {
              expect(SAMPLE_TRANSCRIPT.includes(core), `${style} ${core}`).toBe(true)
            }
          }
        }
      }
    }
  })

  it('200文字の新聞は見出しがあり、980円が残る', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'news',
    })
    expect(doc.headline.length).toBeGreaterThan(0)
    expect(doc.plain).toContain('980')
    expect(doc.charCount).toBeGreaterThanOrEqual(doc.min)
  })

  it('5W1Hは六つの見出しに分け、調子と型は一つの文になる', () => {
    const once = (style: StyleId, marks: string[]) => {
      const doc = summarize({
        text: SAMPLE_TRANSCRIPT,
        title: SAMPLE_TITLE,
        date: SAMPLE_DATE,
        attendees: SAMPLE_ATTENDEES,
        length: 'c800',
        style,
      })
      expect(doc.blocks, style).toHaveLength(1)
      const line = doc.blocks[0]?.lines[0] ?? ''
      expect(line.endsWith('。'), style).toBe(true)
      expect(line.slice(0, -1).includes('。'), style).toBe(false)
      for (const mark of marks) expect(line, style).toContain(mark)
    }
    const five = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'fivew',
    })
    expect(five.blocks.map((block) => block.heading)).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
    const slot = (heading: string) => five.blocks.find((block) => block.heading === heading)?.lines.join('') ?? ''
    expect(slot('何を')).toMatch(/決定は、初回4,000本を980円/)
    expect(slot('どこで')).toMatch(/場所は本社会議室/)
    expect(slot('誰が')).toMatch(/担当は鈴木|高橋と一緒に/)
    expect(slot('どのように')).toMatch(/共有フォルダ|注釈|明記|A4/)
    expect(slot('いつ')).toMatch(/\d+月|\d+日|来週|次回/)
    expect(slot('どこで')).not.toContain('店舗向け')
    expect(five.plain).not.toContain('何をは')
    expect(five.plain).not.toContain('以上です')
    once('news', ['リードは', '本文は'])
    once('politics', ['決まったことは', '論点は', '宿題は', '次回は'])
    once('minutes', ['決定事項は', '宿題は', '次回は'])
    once('mail', ['会議の要点を共有します', '用件は', '以上です'])
    once('memo', ['要点は'])
  })

  it('5W1Hは短い長さでも六つの見出しを残す', () => {
    for (const length of ['c100', 'c200'] as LengthId[]) {
      const doc = summarize({
        text: SAMPLE_TRANSCRIPT,
        title: SAMPLE_TITLE,
        date: SAMPLE_DATE,
        attendees: SAMPLE_ATTENDEES,
        length,
        style: 'fivew',
      })
      expect(doc.blocks.map((block) => block.heading), length).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
      expect(doc.charCount, length).toBeLessThanOrEqual(doc.max)
    }
  })

  it('時系列は話した順に並び、結論からはじめると組み合わせると結論が先頭になる', () => {
    const order = (lines: string[]) => lines.map((line) => SAMPLE_TRANSCRIPT.indexOf(line.split('。')[0]))
    const timeline = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'timeline',
    })
    expect(timeline.blocks.map((block) => block.heading)).toEqual(['はじめに', '次に', 'そのあと'])
    const at = order(timeline.blocks.flatMap((block) => block.lines))
    expect(at.every((value) => value >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    const both = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'lead',
      styles: ['lead', 'timeline'],
    })
    expect(both.blocks.map((block) => block.heading)).toEqual(['結論', 'はじめに', '次に', 'そのあと'])
    expect(both.blocks[0]?.lines[0]).toContain('決定は、初回4,000本を980円')
    const conclusion = both.blocks[0]?.lines[0] ?? ''
    expect(both.blocks.slice(1).some((block) => block.lines.includes(conclusion))).toBe(false)
    const rest = order(both.blocks.slice(1).flatMap((block) => block.lines))
    expect([...rest].sort((a, b) => a - b)).toEqual(rest)
  })

  it('5W1Hと時系列を選ぶと、各見出しの中が話した順になる', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'fivew',
      styles: ['timeline', 'fivew'],
    })
    expect(doc.blocks.map((block) => block.heading)).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
    for (const block of doc.blocks) {
      const at = block.lines
        .filter((line) => line !== '（記載なし）')
        .map((line) => {
          const body = line.replace(/。$/, '')
          const whole = SAMPLE_TRANSCRIPT.indexOf(body)
          return whole >= 0 ? whole : SAMPLE_TRANSCRIPT.indexOf(body.slice(-6))
        })
      expect([...at].sort((a, b) => a - b), block.heading).toEqual(at)
    }
  })

  it('政治記者風は決まったことと論点に分ける', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'politics',
    })
    expect(doc.plain).toContain('決まったこと')
    expect(doc.plain).toMatch(/論点|保留/)
  })

  it('見出しと箇条書きは、見出しと項目になる', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'titledList',
    })
    expect(doc.headline.length).toBeGreaterThan(0)
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.heading).toBe('')
    expect(doc.blocks[0]?.list).toBe(true)
    expect(doc.blocks[0]?.lines.length).toBeGreaterThan(1)
    expect(documentText(doc)).toContain('・')
    expect(doc.plain).toContain('980')
  })

  it('音が近い語は前後の文から選び直す', () => {
    const doc = summarize({
      text: '佐藤：首都高の重大を確認しました。田中：渋滞な問題は迂回で避けます。',
      title: '道路',
      date: '2026-11-28',
      attendees: '佐藤、田中',
      length: 'c400',
      style: 'bullets',
    })
    expect(doc.plain).toContain('首都高の渋滞を確認')
    expect(doc.plain).toContain('重大な問題')
    expect(doc.plain).not.toContain('首都高の重大')
    expect(doc.plain).not.toContain('渋滞な')
    expect(doc.note).toContain('前後の文')
  })

  it('渋滞と重大は同じ文のまま残る', () => {
    const text = '佐藤：首都高は渋滞、その影響は重大です。田中：迂回路の案を明日までに出します。'
    for (const style of ['bullets', 'titled', 'fivew', 'contrast', 'lead', 'report'] as StyleId[]) {
      const doc = summarize({
        text,
        title: '道路',
        date: '2026-11-28',
        attendees: '佐藤、田中',
        length: 'c400',
        style,
      })
      const kept = doc.blocks.flatMap((block) => block.lines).some((line) => line.includes('渋滞') && line.includes('重大'))
      expect(kept, style).toBe(true)
    }
  })

  it('見出しをつけるはタイトルを一つ決め、本文は箇条書きにしない', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'titled',
    })
    expect(doc.blocks.some((block) => block.heading === '見出しの候補')).toBe(false)
    expect(doc.blocks.some((block) => block.list)).toBe(false)
    expect(doc.plain).not.toContain('このあと')
    expect(documentText(doc)).not.toContain('・')
    expect(doc.headline.length).toBeGreaterThan(0)
    expect(SAMPLE_TRANSCRIPT).toContain(doc.headline)
    for (const block of doc.blocks) {
      for (const line of block.lines) expect(line.includes('：')).toBe(false)
    }
  })

  it('見出しと読みやすいメモは、見出し付きの文章になり箇条書きにしない', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'memo',
      styles: ['titled', 'memo'],
    })
    expect(doc.headline.length).toBeGreaterThan(0)
    expect(SAMPLE_TRANSCRIPT).toContain(doc.headline)
    expect(doc.blocks.some((block) => block.list)).toBe(false)
    expect(documentText(doc)).not.toContain('・')
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.heading).toBe('')
    expect(doc.styleLabel).toContain('見出しをつける')
    expect(doc.styleLabel).toContain('読みやすいメモ')
  })

  it('形は話した文の写しではなく、その形の見出しで分かれる', () => {
    const expectShape = (style: StyleId, headings: string[]) => {
      const doc = summarize({
        text: SAMPLE_TRANSCRIPT,
        title: SAMPLE_TITLE,
        date: SAMPLE_DATE,
        attendees: SAMPLE_ATTENDEES,
        length: 'c800',
        style,
      })
      expect(doc.blocks.map((block) => block.heading), style).toEqual(headings)
      if (style !== 'todo') expect(doc.plain, style).toContain('980')
      for (const block of doc.blocks) {
        for (const line of block.lines) expect(line.includes('：'), `${style} ${line}`).toBe(false)
      }
    }
    expectShape('bullets', ['要点'])
    expectShape('lead', ['結論', '経緯'])
    expectShape('timeline', ['はじめに', '次に', 'そのあと'])
    expectShape('contrast', ['まとまったこと', '残っていること'])
    expectShape('todo', ['やること', '期限'])
    expectShape('flash', ['分かっていること'])
    expectShape('fivew', ['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
    expectShape('report', ['要旨', '本文', 'やること'])
    const listed = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'titledList',
    })
    expect(listed.headline.length).toBeGreaterThan(0)
    expect(listed.blocks).toHaveLength(1)
    expect(listed.blocks[0]?.list).toBe(true)
    expect(SAMPLE_TRANSCRIPT).toContain(listed.headline)
    const plain = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'lead',
    })
    expect(plain.headline).toBe('')
  })

  it('箇条書きは発言の全文ではなく要点だけを書く', () => {
    const text = [
      '佐藤：今日は価格と発売日を決めたいです。前回は980円と1,280円で意見が分かれました。',
      '田中：初回価格は980円、3月1日から1,080円へ見直す案で進めたいです。',
      '鈴木：パッケージの色は青と緑で保留です。資材の発注期限は11月28日です。',
      '高橋：説明文の確認は高橋と一緒に11月27日までに終えます。',
      '鈴木：販促物の直したデータは来週水曜までに共有フォルダへ置きます。',
    ].join('\n')
    const doc = summarize({
      text,
      title: '価格',
      date: SAMPLE_DATE,
      attendees: '佐藤、田中、鈴木',
      length: 'c400',
      style: 'bullets',
    })
    const lines = doc.blocks.flatMap((block) => block.lines)
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.heading).toBe('要点')
    expect(doc.blocks[0]?.list).toBe(true)
    expect(lines.length).toBeGreaterThan(1)
    const full = '初回価格は980円、3月1日から1,080円へ見直す案で進めたいです。'
    expect(doc.plain.includes(full)).toBe(false)
    expect(doc.plain.includes('今日は価格と発売日を決めたいです。前回は')).toBe(false)
    expect(doc.plain.includes('案で進めたい')).toBe(false)
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('11月27日まで')
    expect(doc.plain).not.toContain('11月27日ま。')
    for (const line of lines) for (const core of spokenCores(line)) expect(text.includes(core), core).toBe(true)
  })

  it('箇条書きは項目だけで並べる', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'bullets',
    })
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.list).toBe(true)
    expect(doc.plain).toContain('980')
  })

  it('形を複数選ぶと、それぞれの見出しで一つの原稿に並ぶ', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'bullets',
      styles: ['bullets', 'todo'],
    })
    expect(doc.charCount).toBeLessThanOrEqual(doc.max)
    expect(doc.charCount).toBeGreaterThan(0)
    expect(doc.styleLabel).toContain('箇条書き')
    expect(doc.styleLabel).toContain('やること')
    expect(doc.blocks.map((block) => block.heading)).toEqual(['やること', '期限'])
    expect(doc.blocks.every((block) => block.list)).toBe(true)
    expect(doc.plain).not.toContain('箇条書き')
    const full = '販促物の直したデータは来週水曜までに共有フォルダへ置きます。担当は鈴木です。'
    expect(doc.plain.includes(full)).toBe(false)
  })

  it('短い原稿でも、選んだ形の見出しは残る', () => {
    const doc = summarize({
      text: '初回価格は980円に決定しました。田中が来週までに広告案を出します。',
      title: '',
      date: SAMPLE_DATE,
      attendees: '',
      length: 'c400',
      style: 'bullets',
      styles: ['bullets', 'todo'],
    })
    expect(doc.blocks.length).toBeGreaterThan(0)
    expect(doc.blocks.every((block) => block.list)).toBe(true)
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('広告案')
    expect(doc.charCount).toBeLessThanOrEqual(doc.max)
  })

  it('長さ、形、文章の調子、記録の型を一つの原稿にまとめる', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'bullets',
      styles: ['bullets', 'news', 'minutes'],
    })
    expect(doc.charCount).toBeLessThanOrEqual(doc.max)
    expect(doc.charCount).toBeGreaterThan(0)
    expect(doc.blocks[0]?.heading).toBe('決定事項')
    expect(doc.blocks.map((block) => block.heading)).toContain('宿題')
    expect(doc.blocks.every((block) => block.list)).toBe(true)
    expect(doc.headline.length).toBeGreaterThan(0)
    expect(doc.styleLabel).toContain('箇条書き')
    expect(doc.styleLabel).toContain('新聞記事')
    expect(doc.styleLabel).toContain('議事録')
    expect(doc.plain).not.toContain('箇条書き')
    expect(doc.plain).toContain('980')
  })

  it('政治記者風と議事録を重ねても区分を二重にしない', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: '',
      date: SAMPLE_DATE,
      attendees: '',
      length: 'c800',
      style: 'bullets',
      styles: ['bullets', 'politics', 'minutes'],
    })
    const headings = doc.blocks.map((block) => block.heading)
    expect(new Set(headings).size).toBe(headings.length)
    expect(headings[0]).toBe('決定事項')
  })

  it('改行のない音声の原稿でも、5W1H・時系列・結論を文ごとに分ける', () => {
    const text =
      '田中です。初めに、7月10日、東京の本社会議室で説明会を行います。佐藤です。次に、新人が申請手順を覚えるため、実演を取り入れます。田中です。その後、資料をメールで配布します。佐藤です。決定事項です。説明会の運営は私が担当します。'
    const run = (styles: StyleId[]) => summarize({ title: '', date: SAMPLE_DATE, attendees: '', text, length: 'c200', style: styles[0], styles })
    const five = Object.fromEntries(run(['fivew']).blocks.map((block) => [block.heading, block.lines.join('')]))
    expect(five['いつ']).toContain('7月10日')
    expect(five['どこで']).toContain('東京の本社会議室')
    expect(five['なぜ']).toContain('覚えるため')
    expect(five['どのように']).toContain('メールで配布')
    expect(five['誰が']).toContain('私が担当')
    expect(five['何を']).toContain('説明会を行います')
    const line = run(['timeline']).blocks.flatMap((block) => block.lines)
    expect(line.length).toBeGreaterThanOrEqual(4)
    expect(line[0]).toContain('7月10日')
    const lead = run(['lead']).blocks
    expect(lead.map((block) => block.heading)).toEqual(['結論', '経緯'])
    expect(lead[0].lines.join('')).toContain('私が担当')
  })

  it('一行の原稿でも、短い事実文や中止した日付を取りこぼさない', () => {
    const run = (text: string, styles: StyleId[]) =>
      summarize({ title: '', date: SAMPLE_DATE, attendees: '', text, length: 'c200', style: styles[0], styles })
    const facts = run('受付は午後です。会場は本社です。資料をメールで配布します。', ['timeline']).plain
    expect(facts).toContain('受付は午後')
    expect(facts).toContain('会場は本社')
    const five = run('田中です。7月10日には開催せず、7月17日に開催します。田中です。会場は本社です。資料は後で配ります。', ['fivew'])
    const when = five.blocks.find((block) => block.heading === 'いつ')?.lines.join('') ?? ''
    expect(when).toBe('7月17日。')
    const moved = run('田中です。説明会は7月17日に延期します。田中です。資料は後で配ります。', ['fivew'])
    expect(moved.blocks.find((block) => block.heading === 'いつ')?.lines).toEqual(['7月17日。'])
    for (const [text, date] of [
      ['7月10日に開催予定でしたが、7月17日に延期します。', '7月17日。'],
      ['7月10日には、開催せず、7月17日に開催します。', '7月17日。'],
      ['7月10日に延期せず、予定どおり7月3日に開催します。', '7月3日。'],
      ['説明会は7月10日に開催し、懇親会は中止します。', '7月10日。'],
      ['説明会は7月10日に開催を予定していましたが、中止します。', '（記載なし）'],
      ['7月10日には7月17日分の予約受付はしません。', '（記載なし）'],
    ]) {
      const result = run(`田中です。${text}田中です。資料は後で配ります。`, ['fivew'])
      expect(result.blocks.find((block) => block.heading === 'いつ')?.lines).toEqual([date])
    }
  })

  it('短い発言だけでも5W1Hの見出しを残す', () => {
    const base = () => ({ text: SAMPLE_TRANSCRIPT, title: '', date: SAMPLE_DATE, attendees: '' })
    const short = summarize({ ...base(), text: '会場は本社。', length: 'c400', style: 'fivew', styles: ['fivew'] })
    expect(short.blocks.map((block) => block.heading)).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
    expect(short.blocks[3]?.lines).toEqual(['会場は本社。'])
    const lead = summarize({
      ...base(),
      text: '価格は1,080円に決定しました。',
      length: 'c400',
      style: 'lead',
      styles: ['lead', 'fivew'],
    })
    expect(lead.blocks.map((block) => block.heading)).toEqual(['結論', '何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
  })

  it('A4用紙一枚の箇条書きは一枚に収まる行数にする', () => {
    const base = () => ({ text: SAMPLE_TRANSCRIPT, title: '', date: SAMPLE_DATE, attendees: '' })
    const doc = summarize({ ...base(), length: 'a4', style: 'bullets', styles: ['bullets'] })
    const rows = doc.blocks.reduce(
      (sum, block) => sum + (block.heading ? 1 : 0) + block.lines.reduce((n, line) => n + Math.ceil(line.length / 45), 0),
      0,
    )
    expect(rows).toBeLessThanOrEqual(38)
    expect(doc.plain).toContain('980')
    expect(doc.note).toBe('')
  })

  it('要点の長さでも、選んだ形と調子を同じ原稿に入れる', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'point',
      style: 'bullets',
      styles: ['bullets', 'news'],
    })
    expect(doc.lengthLabel).toBe('要は、何が言いたい？')
    expect(doc.charCount).toBeLessThanOrEqual(doc.max)
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.list).toBe(true)
    expect(doc.plain).toContain('980')
  })

  it('話者は選んだ形や調子と同じ原稿に入る', () => {
    const doc = summarize({
      text: '話者1：初回価格は980円に決定しました。\n話者2：来週までに広告案を出します。',
      title: '価格',
      date: SAMPLE_DATE,
      attendees: '佐藤、田中',
      length: 'c800',
      style: 'bullets',
      styles: ['bullets', 'news', 'minutes'],
      speakers: true,
    })
    expect(doc.blocks[0]?.heading).toBe('決定事項')
    expect(doc.blocks).toHaveLength(2)
    expect(doc.plain).toContain('佐藤：')
    expect(doc.plain).toContain('田中：')
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('広告案')
    expect(doc.plain).not.toContain('話者1')
    expect(doc.plain).not.toContain('箇条書き')
  })

  it('要は何が言いたいは、長い答えだけを箇条書きにする', () => {
    const interview = `私：今日の値段、どう思いますか？
田中：えーと、そうですね。原価は1本620円です。980円だと粗利が薄いです。広告費を乗せると赤字に近づきます。要するに、初回は980円で認知を取り、3月1日から1,080円に見直すべきだと思います。色は青と緑で迷っていますが、今日は決めなくていいです。
私：色は？`
    const doc = summarize({
      text: interview,
      title: '価格のインタビュー',
      date: SAMPLE_DATE,
      attendees: '私、田中',
      length: 'c200',
      style: 'point',
    })
    expect(doc.blocks).toHaveLength(1)
    expect(doc.plain).toContain('言いたいことは')
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('要するに')
    expect(doc.plain).not.toContain('どう思いますか')
    expect(doc.plain).not.toContain('色は？')
    expect(doc.plain).not.toContain('えーと')
    expect(doc.note).toContain('田中')
    for (const core of spokenCores(doc.blocks[0]?.lines[0] ?? '')) expect(interview.includes(core), core).toBe(true)
  })

  it('議事録は決定事項を出す', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'minutes',
    })
    expect(doc.plain).toContain('決定事項')
  })

  it('清書用の本文に日付と出席者を添える', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'mail',
    })
    const full = documentText(doc)
    expect(full).toContain(SAMPLE_TITLE)
    expect(full).toContain('2026年11月21日')
    expect(full).toContain('出席：佐藤、田中、鈴木、高橋')
    expect(full).toContain('社内連絡')
    expect(markdownDocument(doc)).toContain(`# ${SAMPLE_TITLE}`)
    expect(fileStem(doc)).not.toMatch(/[\\/:*?"<>|]/)
  })
})

describe('Word', () => {
  it('Wordで開けるファイルになる', async () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'news',
    })
    const buffer = await docxBuffer(doc)
    expect(buffer[0]).toBe(0x50)
    expect(buffer[1]).toBe(0x4b)
    const xml = new TextDecoder().decode(buffer)
    expect(xml.includes(SAMPLE_TITLE) || buffer.byteLength > 1000).toBe(true)
  })
})

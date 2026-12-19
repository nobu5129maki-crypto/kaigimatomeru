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
      if (text === '会議の要点を共有します' || text === '以上です') return ''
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

  it(
    '1時間ぶんの長さは、原稿が長ければ指定の範囲に収まる',
    () => {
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
  },
    30000,
  )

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

  it(
    '例文は長さの上限を守り、原稿にあることだけを書く',
    () => {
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
        if (doc.charCount < doc.min) {
          expect(doc.note, `${length}/${style} ${doc.charCount}`).toContain('短い')
        }
        for (const n of digitsOf(doc.plain)) {
          expect(SAMPLE_TRANSCRIPT.replace(/,/g, ''), `${length}/${style} number ${n}`).toContain(n)
        }
        if (doc.headline && !headings.has(doc.headline) && doc.headline !== SAMPLE_TITLE) {
          expect(SAMPLE_TRANSCRIPT.includes(doc.headline.replace(/…$/g, '')), doc.headline).toBe(true)
        }
        const allowedHeadings = new Set([
          ...headings,
          '何を',
          'なぜ',
          'いつ',
          'どこで',
          'どのように',
          '誰が',
          '決定事項',
          '経緯',
          'やること',
          '要旨',
          '本文',
          'まとまったこと',
          '残っていること',
          '言いたいこと',
          '',
        ])
        for (const block of doc.blocks) {
          if (block.heading) {
            expect(
              allowedHeadings.has(block.heading) ||
                SAMPLE_TRANSCRIPT.includes(block.heading) ||
                block.heading === SAMPLE_TITLE,
              block.heading,
            ).toBe(true)
          }
          for (const line of block.lines) {
            const bare = line
              .replace(/^・+/, '')
              .replace(/^(担当未定|[^\s]{1,16})\s+/, '')
              .replace(/（期限：[^）]+）$/g, '')
            if (bare === 'なし') continue
            for (const core of spokenCores(bare)) {
              expect(SAMPLE_TRANSCRIPT.includes(core), `${style} ${core}`).toBe(true)
            }
          }
        }
      }
    }
  },
    45000,
  )

  it('200文字の見出し付きは、見出しがあり980円が残る', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'titled',
    })
    expect(doc.headline.length).toBeGreaterThan(0)
    expect(doc.plain).toContain('980')
    expect(doc.charCount).toBeGreaterThanOrEqual(doc.min)
  })

  it('各「形」は見出しと文字起こしの箇条書きで出す', () => {
    const bullets = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'bullets',
    })
    expect(bullets.plain).toContain('・')
    expect(bullets.plain).toContain('980')
    const five = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'fivew',
    })
    expect(five.blocks.some((block) => block.heading === '何を')).toBe(true)
    expect(five.blocks.map((block) => block.heading)).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
    expect(five.blocks.every((block) => block.lines.length > 0)).toBe(true)
    expect(five.plain).toMatch(/決定は、初回4,000本を980円/)
    const report = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'report',
    })
    expect(report.blocks.some((block) => block.heading === '要旨')).toBe(true)
  })

  it('文章の調子だけを指定しても、形は既定の5W1Hになる', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'politics',
    })
    expect(doc.styleLabel).toBe('5W1H')
    expect(doc.plain).toContain('何を')
    expect(doc.plain).not.toContain('決まったこと')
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
    expect(doc.blocks.length).toBeGreaterThan(0)
    expect(doc.blocks[0]?.lines.length).toBeGreaterThan(0)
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
    expect(doc.plain).toMatch(/首都高|渋滞|重大/)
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
      const lines = doc.blocks.flatMap((block) => block.lines)
      const kept = lines.some((line) => line.includes('渋滞') && line.includes('重大'))
      if (style === 'contrast') {
        const split = lines.some(
          (line) => (line.includes('渋滞') && !line.includes('重大')) || (line.includes('重大') && !line.includes('渋滞')),
        )
        expect(split, style).toBe(false)
        continue
      }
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

  it('形が複数指定されても調子は無視し、先頭の形だけを使う', () => {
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
    expect(documentText(doc)).not.toContain('・')
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.heading).toBe('')
    expect(doc.styleLabel).toBe('見出しをつける')
    expect(doc.plain).not.toContain('要点は')
  })

  it('形は話した文の写しではなく、その形の項目になる', () => {
    const expectShape = (style: StyleId, mark: string) => {
      const doc = summarize({
        text: SAMPLE_TRANSCRIPT,
        title: SAMPLE_TITLE,
        date: SAMPLE_DATE,
        attendees: SAMPLE_ATTENDEES,
        length: 'c800',
        style,
      })
      expect(doc.blocks.length, style).toBeGreaterThan(0)
      expect(doc.plain, style).toContain('・')
      expect(doc.plain, style).toContain(mark.replace(/は$/, ''))
      if (style !== 'todo') expect(doc.plain, style).toContain('980')
      for (const block of doc.blocks) {
        for (const line of block.lines) {
          if (style === 'todo') continue
          expect(line.replace(/（期限：[^）]+）$/g, '').includes('：'), `${style} ${line}`).toBe(false)
        }
      }
    }
    expectShape('bullets', '価格')
    expectShape('lead', '決定')
    expectShape('timeline', '価格')
    expectShape('contrast', 'まとまった')
    expectShape('todo', '期限')
    expectShape('flash', '980')
    expectShape('fivew', '何を')
    expectShape('report', '要旨')
    const listed = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c400',
      style: 'titledList',
    })
    expect(listed.headline.length).toBeGreaterThan(0)
    expect(listed.blocks.length).toBeGreaterThan(0)
    expect(listed.blocks[0]?.lines.length).toBeGreaterThan(0)
    expect(listed.plain).toContain('・')
  })

  it('賛成と懸念は2枠を必ず出し、空はなしとする', () => {
    const doc = summarize({
      text: '佐藤：今日は挨拶だけです。',
      title: '短い会',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'c200',
      style: 'contrast',
    })
    expect(doc.blocks.map((block) => block.heading)).toEqual(['まとまったこと', '残っていること'])
    expect(doc.blocks.every((block) => block.lines[0] === 'なし')).toBe(true)
  })

  it('5W1Hは該当のない枠をなしと書く', () => {
    const doc = summarize({
      text: '佐藤：980円に決定しました。',
      title: '価格',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'c400',
      style: 'fivew',
    })
    expect(doc.blocks.map((block) => block.heading)).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
    const empty = doc.blocks.filter((block) => block.lines.length === 1 && block.lines[0] === 'なし')
    expect(empty.length).toBeGreaterThan(0)
    expect(doc.plain).toContain('980')
  })

  it('各形は決めた枠と順番を守る', () => {
    const shapes = ['titled', 'bullets', 'titledList', 'lead', 'timeline', 'contrast', 'todo', 'flash', 'fivew', 'report'] as StyleId[]
    for (const style of shapes) {
      const doc = summarize({
        text: SAMPLE_TRANSCRIPT,
        title: SAMPLE_TITLE,
        date: SAMPLE_DATE,
        attendees: SAMPLE_ATTENDEES,
        length: 'c800',
        style,
      })
      if (style === 'fivew') {
        expect(doc.blocks.map((block) => block.heading)).toEqual(['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'])
      }
      if (style === 'contrast') {
        expect(doc.blocks.map((block) => block.heading)).toEqual(['まとまったこと', '残っていること'])
      }
      if (style === 'report') {
        expect(doc.blocks.map((block) => block.heading)).toEqual(['要旨', '本文', 'やること'])
      }
      if (style === 'lead') {
        expect(doc.blocks[0]?.heading).toBe('決定事項')
        expect(doc.plain).toContain('980')
      }
      if (style === 'flash') {
        const lines = doc.blocks.flatMap((block) => block.lines)
        expect(lines.length).toBeGreaterThanOrEqual(3)
        expect(lines.length).toBeLessThanOrEqual(5)
      }
      if (style === 'timeline' || style === 'bullets' || style === 'titled') {
        const lines = doc.blocks.flatMap((block) => block.lines).map((line) => line.replace(/[。！？!?]+$/g, ''))
        let last = -1
        for (const line of lines) {
          const at = SAMPLE_TRANSCRIPT.indexOf(line.slice(0, 12))
          if (at < 0) continue
          expect(at).toBeGreaterThanOrEqual(last)
          last = at
        }
      }
      if (style === 'todo') {
        expect(doc.plain).toMatch(/担当|期限/)
      }
    }
  })

  it('決定が無い結論からは決定事項なしとする', () => {
    const doc = summarize({
      text: '佐藤：今日は挨拶だけです。田中：資料を回します。',
      title: '短い会',
      date: SAMPLE_DATE,
      attendees: '佐藤、田中',
      length: 'c200',
      style: 'lead',
    })
    expect(doc.plain).toContain('決定事項：なし')
  })

  it('報告書は空でも3枠を出す', () => {
    const doc = summarize({
      text: '佐藤：今日は挨拶だけです。',
      title: '短い会',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'c200',
      style: 'report',
    })
    expect(doc.blocks.map((block) => block.heading)).toEqual(['要旨', '本文', 'やること'])
    expect(doc.blocks[0]?.lines[0]).toBe('なし')
    expect(doc.blocks[2]?.lines[0]).toBe('なし')
  })

  it('賛成と懸念は文ごとに分け、同じ発言の別文を混ぜない', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'contrast',
    })
    const agreed = doc.blocks.find((block) => block.heading === 'まとまったこと')?.lines.join('\n') ?? ''
    const issues = doc.blocks.find((block) => block.heading === '残っていること')?.lines.join('\n') ?? ''
    expect(agreed).toContain('賛成です')
    expect(agreed).toContain('決定は')
    expect(agreed).not.toContain('厳しいです')
    expect(issues).toContain('厳しいです')
    expect(issues).toContain('保留です')
    expect(issues).not.toContain('原価は1本620円です')
    expect(issues).not.toContain('今日は価格と発売日を決めたいです')
  })

  it('やることは話された作業だけを書き、入庫や閉会は入れない', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c800',
      style: 'todo',
    })
    expect(doc.plain).toContain('共有フォルダへ置きます')
    expect(doc.plain).toContain('11月27日までに終えます')
    expect(doc.plain).toContain('鈴木')
    expect(doc.plain).toContain('高橋')
    expect(doc.plain).not.toContain('大きく出します')
    expect(doc.plain).not.toContain('入庫します')
    expect(doc.plain).not.toContain('出荷できます')
    expect(doc.plain).not.toContain('今日の会議は以上です')
    expect(doc.plain).toContain('（期限：来週水曜までに）')
    expect(doc.plain).not.toContain('（期限：来週水曜までに共有フ）')
    expect(doc.plain).toContain('高橋 議事は高橋が今日中に共有フォルダへ置きます')
  })

  it('箇条書きは1行に複数文があれば文ごとに分ける', () => {
    const text = '佐藤：初回は980円です。来年は値上げを検討します。'
    const doc = summarize({
      text,
      title: '価格',
      date: SAMPLE_DATE,
      attendees: '佐藤',
      length: 'c400',
      style: 'bullets',
    })
    const lines = doc.blocks.flatMap((block) => block.lines)
    expect(lines.length).toBeGreaterThanOrEqual(2)
    expect(lines.some((line) => line.includes('980'))).toBe(true)
    expect(lines.some((line) => line.includes('値上げ'))).toBe(true)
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
    expect(lines.length).toBeGreaterThan(0)
    expect(lines[0].endsWith('。')).toBe(true)
    expect(doc.plain).toContain('・')
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('11月27日まで')
    expect(doc.plain).not.toContain('11月27日ま。')
    for (const core of spokenCores(lines[0])) expect(text.includes(core), core).toBe(true)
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
    expect(doc.blocks[0]?.lines[0].endsWith('。')).toBe(true)
    expect(doc.plain).toContain('980')
  })

  it('形が複数指定されても、先頭の1つだけを使う', () => {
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
    expect(doc.styleLabel).toBe('箇条書き')
    expect(doc.blocks).toHaveLength(1)
    expect(doc.plain).toContain('・')
    expect(doc.plain).not.toContain('やることは')
  })

  it('短い原稿でも、選んだ形の見出しは残る', () => {
    const doc = summarize({
      text: '初回価格は980円に決定しました。田中が来週までに広告案を出します。',
      title: '',
      date: SAMPLE_DATE,
      attendees: '',
      length: 'c400',
      style: 'bullets',
    })
    expect(doc.blocks).toHaveLength(1)
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('広告案')
    expect(doc.charCount).toBeLessThanOrEqual(doc.max)
  })

  it('文章の調子と記録の型はまとめに混ぜない', () => {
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
    expect(doc.blocks).toHaveLength(1)
    expect(doc.blocks[0]?.heading).toBe('')
    expect(doc.styleLabel).toBe('箇条書き')
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('・')
    expect(doc.plain).not.toContain('リードは')
    expect(doc.plain).not.toContain('決定事項は')
    expect(doc.blocks[0]?.lines[0]?.endsWith('。')).toBe(true)
  })

  it('要点の長さでは形の選択に関わらず箇条書きの要点にする', () => {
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
    expect(doc.blocks[0]?.lines.length).toBeGreaterThan(0)
    expect(doc.plain).toMatch(/980|4,000/)
  })

  it('話者は選んだ形と同じ一つの文に入る', () => {
    const doc = summarize({
      text: '話者1：初回価格は980円に決定しました。話者2：来週までに広告案を出します。',
      title: '価格',
      date: SAMPLE_DATE,
      attendees: '佐藤、田中',
      length: 'c4000',
      style: 'titled',
      speakers: true,
    })
    expect(doc.plain).toMatch(/佐藤：|田中：/)
    expect(doc.plain).toContain('980')
    expect(doc.plain).not.toContain('話者1')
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
      length: 'point',
      style: 'bullets',
    })
    expect(doc.blocks).toHaveLength(1)
    expect(doc.plain).toContain('言いたいこと')
    expect(doc.plain).toContain('・')
    expect(doc.plain).toContain('980')
    expect(doc.plain).toContain('要するに')
    expect(doc.plain).not.toContain('どう思いますか')
    expect(doc.plain).not.toContain('色は？')
    expect(doc.plain).not.toContain('えーと')
    expect(doc.note).toContain('田中')
    for (const core of spokenCores(doc.blocks[0]?.lines[0] ?? '')) expect(interview.includes(core), core).toBe(true)
  })

  it('清書用の本文に日付と出席者を添える', () => {
    const doc = summarize({
      text: SAMPLE_TRANSCRIPT,
      title: SAMPLE_TITLE,
      date: SAMPLE_DATE,
      attendees: SAMPLE_ATTENDEES,
      length: 'c200',
      style: 'lead',
    })
    const full = documentText(doc)
    expect(full).toContain(SAMPLE_TITLE)
    expect(full).toContain('2026年11月21日')
    expect(full).toContain('出席：佐藤、田中、鈴木、高橋')
    expect(full).toContain('結論からはじめる')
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

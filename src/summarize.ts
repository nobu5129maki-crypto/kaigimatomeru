import { chooseWords } from './wordChoice'

export type LengthId = 'c100' | 'c200' | 'c400' | 'c800' | 'a4' | 'c2000' | 'c4000' | 'point'
export type StyleId =
  | 'titled'
  | 'bullets'
  | 'titledList'
  | 'lead'
  | 'timeline'
  | 'contrast'
  | 'todo'
  | 'flash'
  | 'fivew'
  | 'report'
  | 'memo'
  | 'news'
  | 'politics'
  | 'minutes'
  | 'mail'
  | 'point'
export type StyleGroup = 'shape' | 'voice' | 'record' | 'live'

export const LENGTHS: Record<
  LengthId,
  { label: string; hint: string; target: number; min: number; max: number }
> = {
  c100: { label: '100文字程度', hint: '一声で伝わる長さ', target: 100, min: 70, max: 140 },
  c200: { label: '200文字程度', hint: '短い連絡に足りる長さ', target: 200, min: 150, max: 260 },
  c400: { label: '400文字程度', hint: '段落が2つほどの長さ', target: 400, min: 300, max: 500 },
  c800: { label: '800文字程度', hint: '30分までの経緯が残る長さ', target: 800, min: 620, max: 980 },
  a4: { label: 'A4用紙一枚', hint: '印刷すると1枚に収まる長さ', target: 1050, min: 820, max: 1200 },
  c2000: { label: '2,000文字程度', hint: '1時間を、読んで渡せる長さ', target: 2000, min: 1600, max: 2400 },
  c4000: { label: '4,000文字程度', hint: '論点まで残す詳しい記録', target: 4000, min: 3200, max: 4800 },
  point: { label: '要は、何が言いたい？', hint: '言いたいことを短く箇条書きにします', target: 160, min: 1, max: 260 },
}

export const STYLE_GROUPS: { id: StyleGroup; label: string }[] = [
  { id: 'shape', label: '形' },
  { id: 'voice', label: '文章の調子' },
  { id: 'record', label: '記録の型' },
]

export const STYLES: Record<StyleId, { label: string; hint: string; group: StyleGroup }> = {
  titled: { label: '見出しをつける', hint: 'タイトルを一つつけます', group: 'shape' },
  bullets: { label: '箇条書き', hint: '発言を要約し、一つのことずつ残します', group: 'shape' },
  titledList: { label: '見出しと箇条書き', hint: '見出しの下を、要約した項目で読みます', group: 'shape' },
  lead: { label: '結論からはじめる', hint: '最初に決まったこと、あとから経緯です', group: 'shape' },
  timeline: { label: '時系列', hint: '話の流れが分かる順で残します', group: 'shape' },
  contrast: { label: '賛成と懸念', hint: 'まとまったことと、残った不安を分けます', group: 'shape' },
  todo: { label: 'やること', hint: '誰が何をするかを項目にします', group: 'shape' },
  flash: { label: '速報', hint: '見出しと、いま分かっている要点です', group: 'shape' },
  fivew: { label: '5W1H', hint: '何を、なぜ、いつ、どこで、どのように、誰がに分けます', group: 'shape' },
  report: { label: '報告書', hint: '要旨、本文、やることに分けます', group: 'shape' },
  news: { label: '新聞記事', hint: '見出し、リード、本文の順です', group: 'voice' },
  politics: { label: '政治記者風', hint: '決まったこと、論点、宿題、次回に分けます', group: 'voice' },
  memo: { label: '読みやすいメモ', hint: '話した順に、要点だけを残します', group: 'voice' },
  minutes: { label: '議事録', hint: '決定・宿題・確認・次回に分けます', group: 'record' },
  mail: { label: '社内連絡', hint: '件名つきで、そのまま送れる形です', group: 'record' },
  point: { label: '要は、何が言いたい？', hint: '長い話を、言いたいことの箇条書きにします', group: 'live' },
}

export type SummarizeInput = {
  text: string
  title: string
  date: string
  attendees: string
  length: LengthId
  style: StyleId
  speakers?: boolean
}

export type SummaryBlock = {
  heading: string
  lines: string[]
  list?: boolean
}

export type SummaryResult = {
  title: string
  headline: string
  dateline: string
  attendees: string
  blocks: SummaryBlock[]
  plain: string
  charCount: number
  target: number
  min: number
  max: number
  note: string
  style: StyleId
  length: LengthId
  styleLabel: string
  lengthLabel: string
}

type Kind = 'decision' | 'action' | 'issue' | 'schedule' | 'fact'

type Unit = {
  index: number
  text: string
  kind: Kind
  score: number
}

const KIND_WEIGHT: Record<Kind, number> = {
  decision: 8,
  action: 6,
  issue: 5,
  schedule: 5,
  fact: 2,
}

export function charCount(text: string): number {
  return Array.from(text.replace(/[\s　]/g, '')).length
}

export function formatJapaneseDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!match) return iso.trim()
  return `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日`
}

export function orderStyles(styles: StyleId[]): StyleId[] {
  const rank = new Map((Object.keys(STYLES) as StyleId[]).map((id, index) => [id, index]))
  return [...styles].sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0))
}

function normalizeStyles(styles: StyleId[] | undefined, fallback: StyleId): StyleId[] {
  const list = (styles ?? []).filter((id) => id in STYLES)
  return list.length ? orderStyles(list) : [fallback]
}

export function summarize(input: SummarizeInput & { styles?: StyleId[] }): SummaryResult {
  const text = chooseWords(input.text)
  const drafted = summarizeChosen({ ...input, text })
  const stamped = input.speakers ? stampSpeakers(drafted, text, input.attendees) : drafted
  const fitted = stamped.charCount > stamped.max ? { ...stamped, ...forceTrim(stamped, stamped.max) } : stamped
  if (text === input.text || fitted.charCount === 0) return fitted
  const extra = '音の近い語は、前後の文から選びました。'
  return { ...fitted, note: fitted.note ? `${fitted.note}${extra}` : extra }
}

function summarizeChosen(input: SummarizeInput & { styles?: StyleId[] }): SummaryResult {
  const chosen = normalizeStyles(input.styles, input.style).filter((id, index, all) => all.indexOf(id) === index)
  const withPoint =
    input.length === 'point' && !chosen.includes('point') ? orderStyles([...chosen, 'point']) : chosen
  if (withPoint.some(isShape)) return summarizeShaped(input, withPoint)
  if (withPoint.length > 1) return summarizeShapes(input, withPoint)
  if (withPoint[0] === 'point' || input.length === 'point') return summarizePoint(input)
  return summarizeSingle({ ...input, style: withPoint[0] })
}

function summarizeSingle(input: SummarizeInput): SummaryResult {
  if (input.style === 'point') return summarizePoint(input)
  const length = LENGTHS[input.length]
  const style = STYLES[input.style]
  const title = input.title.trim()
  const attendees = input.attendees.trim()
  const dateline = formatJapaneseDate(input.date)
  const units = scoreUnits(splitUnits(input.text), input.style)
  const base = {
    title: title || '会議まとめ',
    dateline,
    attendees,
    target: length.target,
    min: length.min,
    max: length.max,
    style: input.style,
    length: input.length,
    styleLabel: style.label,
    lengthLabel: length.label,
  }

  if (units.length === 0) {
    return {
      ...base,
      headline: '',
      blocks: [],
      plain: '',
      charCount: 0,
      note: 'まとめられる文章がありません。録音するか、文字を貼り付けてください。',
    }
  }

  const fitted = fitUnits(units, input.style, title, length.max, length.min, length.target)
  let note = ''
  if (fitted.charCount < length.min) {
    note = '原稿が短いため、指定より短くなっています。話していないことは足していません。'
  }
  return {
    ...base,
    headline: fitted.headline,
    blocks: fitted.blocks,
    plain: fitted.plain,
    charCount: fitted.charCount,
    note,
    title: title || fitted.headline || '会議まとめ',
  }
}

function isShape(id: StyleId): boolean {
  return STYLES[id].group === 'shape'
}

const SECTION_SHAPES: StyleId[] = ['contrast', 'todo', 'flash', 'fivew', 'report']

function summarizeShaped(input: SummarizeInput, styles: StyleId[]): SummaryResult {
  const shapes = styles.filter(isShape)
  const extras = styles.filter((id) => !isShape(id))
  const point = input.length === 'point' || extras.includes('point')
  const length = LENGTHS[input.length]
  const title = input.title.trim()
  const texts = talkSentences(splitUnits(input.text)).filter((text) => !point || !isFiller(text))
  const units = scoreUnits(texts, point ? [...shapes, 'point'] : shapes)
  const base = {
    title: title || '会議まとめ',
    dateline: formatJapaneseDate(input.date),
    attendees: input.attendees.trim(),
    target: length.target,
    min: length.min,
    max: length.max,
    style: shapes[0] ?? 'memo',
    length: input.length,
    styleLabel:
      styles
        .filter((id) => !(input.length === 'point' && id === 'point'))
        .map((id) => STYLES[id].label)
        .join('、') || STYLES.point.label,
    lengthLabel: length.label,
  }
  if (units.length === 0) {
    return {
      ...base,
      headline: '',
      blocks: [],
      plain: '',
      charCount: 0,
      note: 'まとめられる文章がありません。録音するか、文字を貼り付けてください。',
    }
  }
  const chrono = shapes.includes('timeline')
  const fitted = fitUnits(units, chrono ? 'timeline' : point ? 'point' : (shapes[0] ?? 'memo'), title, length.max, length.min, length.target, {
    draw: (list) => drawShapes(shapes, extras, list, title),
    rank: !chrono && shapes.includes('fivew') ? fiveRank : undefined,
    measure: input.length === 'a4' ? sheetCount : undefined,
  })
  let note = ''
  if ((input.length === 'a4' ? sheetCount(fitted) : fitted.charCount) < length.min) {
    note = '原稿が短いため、指定より短くなっています。話していないことは足していません。'
  }
  return {
    ...base,
    headline: fitted.headline,
    blocks: fitted.blocks,
    plain: fitted.plain,
    charCount: fitted.charCount,
    note,
    title: title || fitted.headline || base.title,
  }
}

function drawShapes(
  shapes: StyleId[],
  extras: StyleId[],
  units: Unit[],
  title: string,
): { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number } {
  const has = (id: StyleId) => shapes.includes(id)
  const chrono = has('timeline')
  const gist = has('bullets') || has('titledList')
  const record: StyleId[] = extras.includes('minutes') ? ['minutes'] : extras.includes('politics') ? ['politics'] : []
  const sections = [...SECTION_SHAPES.filter(has), ...record]
  let rest = [...units].sort((a, b) => a.index - b.index)
  const blocks: SummaryBlock[] = []
  if (has('lead')) {
    const best = [...rest].sort(
      (a, b) => Number(b.kind === 'decision') - Number(a.kind === 'decision') || b.score - a.score || a.index - b.index,
    )[0]
    const conclusion = best ? faithfulLine(best.text) : ''
    if (best && conclusion) {
      blocks.push({ heading: '結論', lines: [conclusion] })
      rest = rest.filter((unit) => unit.index !== best.index)
    }
  }
  const body: SummaryBlock[] = []
  if (sections.length > 0) {
    for (const id of sections) body.push(...sectionBlocks(id, rest, chrono))
  } else if (chrono) {
    body.push(...renderTimeline(rest).blocks)
  } else if (has('lead')) {
    const lines = clausesOf(rest)
    if (lines.length > 0) body.push({ heading: '経緯', lines })
  } else if (gist) {
    const listed = renderBullets(rest, '').blocks
    body.push(...(has('titledList') ? listed.map((block) => ({ ...block, heading: '' })) : listed))
  } else {
    const lines = rest.map((unit) => faithfulLine(unit.text)).filter((line) => line.length > 0)
    if (lines.length > 0) body.push({ heading: has('titled') ? '' : '要点', lines })
  }
  blocks.push(...(gist && (sections.length > 0 || chrono || has('lead')) ? body.map(gistBlock) : body))
  const titledShape = has('titled') || has('titledList') || has('flash')
  const titledVoice = extras.includes('news') || extras.includes('politics')
  let headline = titledShape || titledVoice ? titleCandidates(units)[0] || headlineOf(units) : ''
  if (extras.includes('mail')) {
    headline = title || headline || headlineOf(units)
    blocks.unshift({ heading: '', lines: ['会議の要点を共有します。'] })
    blocks.push({ heading: '', lines: ['以上です。'] })
  }
  return finish({ headline: units.length > 0 ? headline : '', blocks })
}

function sectionBlocks(id: StyleId, units: Unit[], chrono: boolean): SummaryBlock[] {
  if (id === 'fivew') return renderFive(units, chrono).blocks
  if (id === 'contrast') return renderContrast(units).blocks
  if (id === 'todo') return renderTodo(units).blocks
  if (id === 'flash') return renderFlash(units, chrono).blocks
  if (id === 'minutes') return renderMinutes(chrono ? units : [...units].sort((a, b) => a.index - b.index)).blocks
  if (id === 'politics') return renderPolitics(units).blocks
  return renderReport(units).blocks
}

function gistBlock(block: SummaryBlock): SummaryBlock {
  if (block.heading === '結論') return block
  const lines = uniqueLines(
    block.lines.flatMap((line) => {
      const bits = line
        .split(/(?<=[。！？!?])/)
        .map((part) => part.trim())
        .filter((part) => hasWords(part))
        .flatMap((part) => gistLines(part))
      return bits.length > 0 ? bits : [line]
    }),
  )
  return { heading: block.heading, lines: lines.length > 0 ? lines : block.lines, list: true }
}

function summarizeShapes(input: SummarizeInput, shapes: StyleId[]): SummaryResult {
  const length = LENGTHS[input.length]
  const title = input.title.trim()
  const source = scoreUnits(splitUnits(input.text), shapes[0] ?? 'memo')
  const blocks: SummaryBlock[] = []
  let headline = ''
  for (const style of shapes) {
    const part = render(style, source, title)
    if (!headline && part.headline && part.headline !== title) headline = part.headline
    blocks.push(...part.blocks)
  }
  const woven = weavePiece(blocks)
  const body = woven.length ? forceTrim(finish({ headline, blocks: woven }), length.max) : finish({ headline: '', blocks: [] })
  let note = ''
  if (body.charCount > 0 && body.charCount < length.min) {
    note = '原稿が短いため、指定より短くなっています。話していないことは足していません。'
  }
  return {
    title: title || headline || '会議まとめ',
    headline,
    dateline: formatJapaneseDate(input.date),
    attendees: input.attendees.trim(),
    blocks: body.blocks,
    plain: body.plain,
    charCount: body.charCount,
    target: length.target,
    min: length.min,
    max: length.max,
    note,
    style: shapes[0] === 'point' && shapes.length > 1 ? shapes.find((id) => id !== 'point') ?? 'point' : shapes[0],
    length: input.length,
    styleLabel: shapes
      .filter((id) => !(input.length === 'point' && id === 'point'))
      .map((id) => STYLES[id].label)
      .join('、') || STYLES.point.label,
    lengthLabel: length.label,
  }
}

export function documentText(doc: SummaryResult): string {
  const lines: string[] = []
  lines.push(doc.title)
  if (doc.dateline) lines.push(doc.dateline)
  if (doc.attendees) lines.push(`出席：${doc.attendees}`)
  lines.push(`まとめ方：${doc.styleLabel}／${doc.lengthLabel}`)
  lines.push('')
  if (doc.headline && doc.headline !== doc.title) lines.push(doc.headline)
  for (const block of doc.blocks) {
    if (block.heading) {
      lines.push('')
      lines.push(block.heading)
    }
    for (const line of block.lines) lines.push(block.list ? `・${line}` : line)
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

function splitUnits(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/[ \t]+/g, ' ').trim()
  if (!cleaned) return []
  const units: string[] = []
  for (const rawLine of cleaned.split('\n')) {
    const line = rawLine.trim()
    if (!line || !hasWords(line)) continue
    if (charCount(line) <= 160) {
      units.push(line)
      continue
    }
    const speaker = line.match(/^([^：:\n]{1,16})[：:]/)?.[1]
    const parts = line.split(/(?<=[。！？!?])/).flatMap((part) => {
      if (charCount(part) <= 180 || !part.includes('、')) return [part]
      return part.split('、').map((bit, index, all) => (index < all.length - 1 ? `${bit}、` : bit))
    })
    for (const part of parts) {
      let piece = part.trim()
      if (!hasWords(piece)) continue
      if (speaker && !piece.startsWith(`${speaker}：`) && !piece.startsWith(`${speaker}:`)) {
        piece = `${speaker}：${piece}`
      }
      units.push(piece)
    }
  }
  return units.slice(0, 800)
}

const TALK_MARK = /^(?:決定事項|議題|報告|連絡|結論)(?:です)?$/

function talkSentences(lines: string[]): string[] {
  if (lines.length >= 3) return lines
  const out: string[] = []
  for (const line of lines) {
    const sentences = line.split(/(?<=[。！？!?])/).map((bit) => bit.trim()).filter(hasWords)
    if (sentences.length < 3) {
      out.push(line)
      continue
    }
    const nameOf = (sentence: string) => sentence.replace(/[。！？!?]$/, '').match(/^([一-龯々ァ-ヶー]{1,6})です$/)?.[1]
    const names = sentences.map(nameOf)
    let speaker = ''
    let mark = ''
    for (const sentence of sentences) {
      const body = sentence.replace(/[。！？!?]$/, '')
      const found = nameOf(sentence)
      const name = found && names.filter((other) => other === found).length >= 2 ? found : undefined
      if (TALK_MARK.test(body)) {
        mark = `${body}。`
        continue
      }
      if (name) {
        speaker = name
        continue
      }
      out.push(`${speaker ? `${speaker}：` : ''}${mark}${sentence}`)
      mark = ''
    }
  }
  return out.length > 0 ? out : lines
}

function hasWords(text: string): boolean {
  return /[\p{L}\p{N}]/u.test(text)
}

type TalkTurn = { speaker: string; body: string; chars: number }

function summarizePoint(input: SummarizeInput): SummaryResult {
  const title = input.title.trim()
  const attendees = input.attendees.trim()
  const dateline = formatJapaneseDate(input.date)
  const turn = longAnswer(input.text)
  const spoken = scoreUnits(pointSentences(turn.body), 'point')
  const kept = spoken.filter((unit) => !isFiller(unit.text))
  const units = kept.length > 0 ? kept : spoken
  const length = input.length === 'point' ? LENGTHS.point : null
  const base = {
    title: title || (turn.speaker ? `${turn.speaker}の話` : 'インタビュー'),
    dateline,
    attendees,
    target: length?.target ?? 160,
    min: length?.min ?? 1,
    max: length?.max ?? 260,
    style: 'point' as const,
    length: input.length,
    styleLabel: STYLES.point.label,
    lengthLabel: length?.label ?? '要点だけ',
  }
  if (units.length === 0) {
    return {
      ...base,
      headline: '',
      blocks: [],
      plain: '',
      charCount: 0,
      note: 'まとめられる文章がありません。録音するか、文字を貼り付けてください。',
    }
  }
  const fitted = fitUnits(units, 'point', base.title, base.max, base.min, base.target)
  const whose = turn.speaker ? `${turn.speaker}の話を、` : ''
  return {
    ...base,
    headline: fitted.headline,
    blocks: fitted.blocks,
    plain: fitted.plain,
    charCount: fitted.charCount,
    note: `${whose}言いたいことだけを箇条書きにしました。`,
    title: title || base.title,
  }
}

function longAnswer(text: string): TalkTurn {
  const turns = speakerTurns(text)
  if (turns.length === 0) return { speaker: '', body: '', chars: 0 }
  const answers = turns.filter((turn) => !isShortQuestion(turn.body))
  const pool = answers.length > 0 ? answers : turns
  for (let i = pool.length - 1; i >= 0; i -= 1) {
    if (pool[i].chars >= 70) return pool[i]
  }
  return pool.reduce((best, turn) => (turn.chars > best.chars ? turn : best))
}

function speakerTurns(text: string): TalkTurn[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
  if (!cleaned) return []
  const turns: TalkTurn[] = []
  for (const rawLine of cleaned.split('\n')) {
    const line = rawLine.trim()
    if (!line || !hasWords(line)) continue
    const match = /^([^：:\n]{1,16})[：:]/.exec(line)
    const speaker = match?.[1] ?? ''
    const last = turns[turns.length - 1]
    if (last && speaker && last.speaker === speaker) {
      last.body = `${last.body}\n${line}`
    } else if (last && !speaker) {
      last.body = `${last.body}\n${line}`
    } else {
      turns.push({ speaker, body: line, chars: 0 })
    }
  }
  for (const turn of turns) turn.chars = charCount(turn.body)
  return turns
}

function isShortQuestion(body: string): boolean {
  const spoken = spokenBody(body)
  return charCount(spoken) <= 40 && /[？?]$/.test(spoken)
}

function spokenBody(text: string): string {
  return text.replace(/^[^：:\n]{1,16}[：:]/, '').trim()
}

function pointSentences(body: string): string[] {
  const spoken = body
    .split('\n')
    .map((line) => spokenBody(line).trim())
    .filter((line) => hasWords(line))
    .join('')
  return spoken
    .split(/(?<=[。！？!?])/)
    .map((piece) => piece.trim())
    .filter((piece) => hasWords(piece))
}

function isFiller(text: string): boolean {
  const body = spokenBody(text).replace(/[。、！？!?\s　]/g, '')
  return /^(えーと|あのー|あの|はい|うん|ええ|そうですね)+$/.test(body)
}

function pointBonus(text: string, index: number, total: number): number {
  const body = spokenBody(text)
  let bonus = 0
  if (/要するに|つまり|結局|結論|言いたい|ポイント|一番|本音/.test(body)) bonus += 8
  if (/と思います|と考え|すべき|したい|必要|からです|だから|なんです|わけです/.test(body)) bonus += 3
  if (/\d/.test(body)) bonus += 2
  if (/[？?]$/.test(body)) bonus -= 8
  if (index === total - 1) bonus += 2
  if (/^(えーと|あの|はい|うん|そうですね)[。、！？!?]*$/.test(body)) bonus -= 8
  return bonus
}

function classify(text: string): Kind {
  const body = text.replace(/^[^：:\n]{1,16}[：:]/, '')
  if (/決定は|決定事項|に決定|を決定|で決定|承認|了承|合意|可決|賛成|進める|見直す|で売り|優先します/.test(body)) return 'decision'
  if (/宿題|担当|お願い|私が|共有|作成|修正|準備|送付|終えます|置きます|明記/.test(body)) return 'action'
  if (/課題|懸念|問題|リスク|反対|保留|難しい|未定|分かれ|厳しい|赤字|受けません|決めません|重大|重要|渋滞/.test(body)) return 'issue'
  if (/次回|来週|来月|日程|締め切り|期限|までに|出荷|入庫/.test(body)) return 'schedule'
  return 'fact'
}

function scoreUnits(texts: string[], style: StyleId | StyleId[]): Unit[] {
  const styles = Array.isArray(style) ? style : [style]
  return texts.map((text, index) => {
    const kind = classify(text)
    let score = KIND_WEIGHT[kind]
    if (styles.includes('todo') && (kind === 'action' || kind === 'schedule')) score += 5
    if (styles.includes('contrast') && (kind === 'decision' || kind === 'issue')) score += 3
    if (styles.includes('point')) score += pointBonus(text, index, texts.length)
    if (/\d/.test(text)) score += 1
    if (/決定は|決定事項|保留/.test(text)) score += 2
    if (/重大|重要|渋滞|問題|危険|影響/.test(spokenBody(text))) score += 4
    if (index >= texts.length - 2 && !styles.includes('timeline')) score += 1
    const len = charCount(text)
    if (len < 8) score -= 3
    if (len > 220) score -= 1
    if (/^(えーと|あの|はい|うん|そうですね)[。、！？!?]*$/.test(text.replace(/^[^：:]{1,16}[：:]/, ''))) {
      score -= 5
    }
    return { index, text, kind, score }
  })
}

function fitUnits(
  units: Unit[],
  style: StyleId,
  title: string,
  max: number,
  min: number,
  target: number,
  options: {
    draw?: (units: Unit[]) => { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number }
    rank?: (units: Unit[]) => Unit[]
    measure?: (body: { blocks: SummaryBlock[]; plain: string }) => number
  } = {},
): { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number } {
  const draw = options.draw ?? ((list: Unit[]) => render(style, list, title))
  const measure = options.measure ?? ((body: { plain: string }) => charCount(body.plain))
  const drawn = (list: Unit[]) => measure(draw(list))
  const ranked = options.rank
    ? options.rank(units)
    : style === 'timeline'
      ? spreadRank(units)
      : [...units].sort((a, b) => b.score - a.score || a.index - b.index)
  let chosen: Unit[] = []

  const over = (list: Unit[]) => drawn(list) > max

  for (const unit of ranked) {
    if (chosen.some((item) => tooSimilar(item.text, unit.text, max))) continue
    const trial = [...chosen, unit]
    if (over(trial)) continue
    chosen.push(unit)
    if (style === 'point' && chosen.length >= 6) break
    if (drawn(chosen) >= target) break
  }

  if (chosen.length === 0 && ranked[0]) {
    chosen = [shrinkUnit(ranked[0], draw, max)]
  }

  if (drawn(chosen) < min) {
    for (const unit of ranked) {
      if (chosen.some((item) => item.index === unit.index)) continue
      const trial = [...chosen, unit]
      if (over(trial)) continue
      chosen.push(unit)
      if (drawn(chosen) >= min) break
    }
  }

  if (drawn(chosen) < min) {
    const room = max - drawn(chosen)
    if (room >= 24) {
      for (const unit of ranked) {
        if (chosen.some((item) => item.index === unit.index)) continue
        const piece = trimToCount(ensurePeriod(unit.text), room)
        if (charCount(piece) < 16) continue
        const trial = [...chosen, { ...unit, text: piece, score: unit.score - 0.1 }]
        if (over(trial)) continue
        chosen = trial
        break
      }
    }
  }

  chosen.sort((a, b) => a.index - b.index)
  let body = draw(chosen)
  let guard = 0
  while (measure(body) > max && chosen.length > 1 && guard < 80) {
    guard += 1
    let low = 0
    for (let i = 1; i < chosen.length; i += 1) {
      if (chosen[i].score < chosen[low].score) low = i
    }
    chosen.splice(low, 1)
    chosen.sort((a, b) => a.index - b.index)
    body = draw(chosen)
  }

  if (measure(body) > max && chosen[0]) {
    chosen[0] = shrinkUnit(chosen[0], draw, max)
    body = draw(chosen)
  }
  if (charCount(body.plain) > max) body = forceTrim(body, max)
  return body
}

const SHEET_ROW = 45
const SHEET_ROWS = 38

function sheetCount(body: { blocks: SummaryBlock[]; plain: string }): number {
  const rows = body.blocks.reduce(
    (sum, block) =>
      sum +
      (block.heading ? 1 : 0) +
      block.lines.reduce((count, line) => count + Math.max(1, Math.ceil(charCount(line) / SHEET_ROW)), 0),
    0,
  )
  return Math.max(charCount(body.plain), Math.ceil((rows * LENGTHS.a4.max) / SHEET_ROWS))
}

function shrinkUnit(unit: Unit, draw: (units: Unit[]) => { plain: string }, max: number): Unit {
  const empty = draw([])
  const room = Math.max(20, max - charCount(empty.plain) - 8)
  return { ...unit, text: trimToCount(ensurePeriod(unit.text), room) }
}

function render(
  style: StyleId,
  units: Unit[],
  title: string,
): { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number } {
  const raw =
    style === 'titled'
      ? renderTitled(units)
      : style === 'news'
        ? renderNews(units)
        : style === 'bullets'
          ? renderBullets(units, '')
          : style === 'titledList'
            ? renderBullets(units, titleCandidates(units)[0] || headlineOf(units))
            : style === 'flash'
              ? renderFlash(units)
              : style === 'lead'
                ? renderLead(units)
                : style === 'timeline'
                  ? renderTimeline(units)
                  : style === 'contrast'
                    ? renderContrast(units)
                    : style === 'todo'
                      ? renderTodo(units)
                      : style === 'fivew'
                        ? renderFive(units)
                        : style === 'report'
                          ? renderReport(units)
                          : style === 'politics'
                            ? renderPolitics(units)
                            : style === 'minutes'
                              ? renderMinutes(units)
                              : style === 'mail'
                                ? renderMail(units, title)
                                : style === 'point'
                                  ? renderPoint(units)
                                  : renderMemo(units)
  return finish(sealSentence(raw, style))
}

function sealSentence(
  body: { headline: string; blocks: SummaryBlock[] },
  style: StyleId,
): { headline: string; blocks: SummaryBlock[] } {
  const parts: string[] = []
  if (style === 'mail') parts.push('会議の要点を共有します')
  for (const block of body.blocks) {
    const bits = block.lines
      .map(itemClause)
      .filter((line) => line && line !== '会議の要点を共有します' && line !== '以上です')
    if (bits.length === 0) continue
    const spoken = bits.join('、')
    parts.push(block.heading ? `${block.heading}は${spoken}` : spoken)
  }
  if (style === 'mail' && parts.length > 1) parts.push('以上です')
  if (parts.length === 0) return { headline: body.headline, blocks: [] }
  return { headline: body.headline, blocks: [{ heading: '', lines: [`${parts.join('、')}。`] }] }
}

function itemClause(line: string): string {
  const first =
    line
      .split(/[。！？!?]/)
      .map((part) => part.trim())
      .find((part) => charCount(part) >= 6) ?? line.replace(/[。！？!?…]+$/g, '').trim()
  if (!first || first === '会議の要点を共有します' || first === '以上です') return first
  if (charCount(first) <= 42) return first
  const short = pointClause(first)
  return short || first
}

const SENTENCE_LABELS = [
  '分かっていること',
  'まとまったこと',
  '残っていること',
  '確認されたこと',
  '保留・懸念',
  '決まったこと',
  '言いたいこと',
  '決定事項',
  '確認事項',
  'どのように',
  'はじめに',
  'そのあと',
  '結論',
  '経緯',
  '次に',
  '要点',
  'やること',
  '期限',
  '何を',
  'なぜ',
  'いつ',
  'どこで',
  '誰が',
  '要旨',
  '本文',
  'リード',
  '用件',
  '論点',
  '宿題',
  '次回',
]

function weavePiece(blocks: SummaryBlock[]): SummaryBlock[] {
  const opening: string[] = []
  const closing: string[] = []
  const lead: string[] = []
  const rest: string[] = []
  const seen = new Set<string>()
  const keep = (bucket: string[], text: string, loose: boolean) => {
    const core = text.trim()
    if (charCount(core) < 4 || seen.has(core)) return
    if (loose && [...seen].some((item) => item.includes(core) || core.includes(item))) return
    seen.add(core)
    bucket.push(core)
  }
  for (const block of blocks) {
    for (const line of block.lines) {
      let current: string[] | null = null
      const flush = () => {
        if (!current || current.length === 0) return
        keep(lead, current.join('、'), false)
        current = null
      }
      for (const chunk of line.replace(/[。！？!?…]+$/g, '').split('、')) {
        const text = chunk.trim()
        if (!text) continue
        if (text === '会議の要点を共有します') {
          flush()
          keep(opening, text, false)
          continue
        }
        if (text === '以上です') {
          flush()
          keep(closing, text, false)
          continue
        }
        const label = SENTENCE_LABELS.find((name) => text.startsWith(`${name}は`))
        if (label) {
          flush()
          current = [text]
          continue
        }
        if (current && charCount(`${current.join('、')}、${text}`) <= 48) {
          current.push(text)
          continue
        }
        flush()
        keep(rest, text, true)
      }
      flush()
    }
  }
  const parts = [...opening, ...lead, ...rest, ...closing]
  if (parts.length === 0) return []
  return [{ heading: '', lines: [`${parts.join('、')}。`] }]
}

function stampSpeakers(result: SummaryResult, transcript: string, attendees: string): SummaryResult {
  const blocks = result.blocks.map((block) => ({
    ...block,
    lines: block.lines.map((line) => labelSpeaker(line, transcript, attendees)),
  }))
  const next = finish({ headline: result.headline, blocks })
  return { ...result, ...next }
}

function labelSpeaker(line: string, transcript: string, attendees: string): string {
  if (line === '会議の要点を共有します。' || line === '以上です。') return line
  const named = line.replace(/話者(\d+)/g, (token, index) => displaySpeaker(`話者${index}`, attendees) || token)
  if (named !== line) return named
  const parts = named.split(/(?<=[。！？!?])/)
  const labeled = parts.map((part) => labelClause(part, transcript, attendees)).join('')
  return labeled || named
}

function labelClause(part: string, transcript: string, attendees: string): string {
  const text = part.trim()
  if (!text || /^[^：:\n]{1,16}[：:]/.test(text)) {
    const named = text.match(/^([^：:\n]{1,16})[：:]/)
    if (!named) return part
    const shown = displaySpeaker(named[1], attendees)
    return shown === named[1] ? part : part.replace(named[1], shown)
  }
  const core = text.replace(/[。！？!?…]+$/g, '').slice(0, 18)
  if (charCount(core) < 4) return part
  const row = transcript.split(/\n/).find((item) => spokenBody(item).includes(core))
  const name = row?.match(/^([^：:\n]{1,16})[：:]/)?.[1]
  if (!name) return part
  return `${displaySpeaker(name, attendees)}：${text}`
}

function displaySpeaker(name: string, attendees: string): string {
  const match = /^話者(\d+)$/.exec(name)
  if (!match) return name
  const names = attendees.split(/[、,，]/).map((item) => item.trim()).filter(Boolean)
  return names[Number(match[1]) - 1] || name
}

function finish(body: { headline: string; blocks: SummaryBlock[] }): {
  headline: string
  blocks: SummaryBlock[]
  plain: string
  charCount: number
} {
  const plain = plainFrom(body.headline, body.blocks)
  return { ...body, plain, charCount: charCount(plain) }
}

function headlineOf(units: Unit[]): string {
  const best = pickHeadlineSource(units)
  return best ? headlineFrom(best.text) : '会議のまとめ'
}

function renderTitled(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const lines = units.map((unit) => faithfulLine(unit.text)).filter((line) => line.length > 0)
  return {
    headline: titleCandidates(units)[0] || headlineOf(units),
    blocks: lines.length ? [{ heading: '', lines }] : [],
  }
}

function renderPoint(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const lines = ordered.map((unit) => spokenBody(unit.text)).filter((line) => line.length > 0)
  return {
    headline: headlineOf(units),
    blocks: lines.length ? [{ heading: '言いたいこと', lines, list: true }] : [],
  }
}

function renderBullets(units: Unit[], headline: string): { headline: string; blocks: SummaryBlock[] } {
  const lines = uniqueLines(units.flatMap((unit) => bulletLines(unit))).sort(
    (a, b) => clauseScore(b) - clauseScore(a) || charCount(a) - charCount(b),
  )
  return {
    headline,
    blocks: lines.length ? [{ heading: headline ? '' : '要点', lines, list: true }] : [],
  }
}

function bulletLines(unit: Unit): string[] {
  const body = spokenBody(unit.text)
  const sentences = body
    .split(/(?<=[。！？!?])/)
    .map((part) => part.replace(/^[^：:\n。！？!?]{1,16}[：:]/, '').trim())
    .filter((part) => hasWords(part))
  const parts = sentences.length > 0 ? sentences : [body]
  return parts.flatMap((part) => gistLines(part, unit.kind)).filter((line) => line.length > 0)
}

function gistLines(sentence: string, kind?: Kind): string[] {
  const source = sentence.trim()
  const text = polishSentence(source)
  if (!text) return []
  if (charCount(text) > 20 && text.includes('、')) {
    const bits = text
      .split('、')
      .map((bit) => bit.trim())
      .filter((bit) => charCount(bit) >= 6 && source.includes(bit))
    const lines = bits.flatMap((bit) => (charCount(bit) > 20 ? [shrinkClause(bit, source, kind)] : [bit]))
    const spoken = lines.map((bit) => closeAsSpoken(bit, source)).filter((line) => line.length > 0)
    if (spoken.length > 0) return spoken
  }
  const line = closeAsSpoken(charCount(text) > 20 ? shrinkClause(text, source, kind) : text, source)
  return line ? [line] : []
}

function polishSentence(source: string): string {
  let text = trimSpokenTail(source.replace(/[。！？!?]+$/g, '').trim().replace(/^決定(?:は|事項は)[、,]/, '').trim(), source)
  const lead = /^(?:今日は|前回は|それでは|では|また|それで|ちなみに|なお|あと(?![\d０-９]))/
  if (lead.test(text)) {
    const next = text.replace(lead, '').trim()
    if (charCount(next) >= 6 && source.includes(next)) text = next
  }
  text = trimSpokenTail(text, source)
  return charCount(text) >= 6 && source.includes(text) ? text : ''
}

function shrinkClause(text: string, source: string, kind?: Kind): string {
  const span = text.includes('、') ? salientSpan(text, source, kind) : aroundFact(text, 18)
  return charCount(span) >= 6 && source.includes(span) ? span : text
}

function trimSpokenTail(text: string, source: string): string {
  const tails = ['案で進めたいです', '案で進めたい', '案で進めます', 'と思います', 'と考えます', 'ということです', 'してください', 'しました', 'します', 'です']
  let current = text
  for (const tail of tails) {
    if (!current.endsWith(tail)) continue
    if (tail === 'しました' || tail === 'します') {
      const before = current.slice(0, -tail.length)
      const last = Array.from(before).pop() ?? ''
      if (/[\u3040-\u309f]/.test(last)) continue
    }
    const next = current.slice(0, -tail.length).replace(/[、，,\s　]+$/g, '').trim()
    if (charCount(next) >= 6 && source.includes(next)) current = next
  }
  return current
}

function salientSpan(text: string, source: string, kind?: Kind): string {
  const bits = text.split('、').map((bit) => bit.trim()).filter((bit) => bit.length > 0)
  if (bits.length <= 1) return cutAtParticle(text, 22)
  let best = ''
  let bestScore = -1
  for (let start = 0; start < bits.length; start += 1) {
    let span = ''
    for (let end = start; end < bits.length; end += 1) {
      const next = span ? `${span}、${bits[end]}` : bits[end]
      if (!source.includes(next)) break
      if (charCount(next) > 28) {
        if (end === start) {
          const cut = cutAtParticle(next, 22)
          const score = spanScore(cut, kind)
          if (score > bestScore || (score === bestScore && charCount(cut) < charCount(best))) {
            best = cut
            bestScore = score
          }
        }
        break
      }
      span = next
      const score = spanScore(span, kind)
      if (score > bestScore || (score === bestScore && charCount(span) < charCount(best))) {
        best = span
        bestScore = score
      }
    }
  }
  return best || cutAtParticle(text, 22)
}

function spanScore(span: string, kind?: Kind): number {
  const numbers = span.match(/\d[\d,]*/g)?.length ?? 0
  return clauseScore(span, kind) + numbers * 3 - (span.includes('ではなく') ? 4 : 0)
}

function cutAtParticle(text: string, limit: number): string {
  if (charCount(text) <= limit) return text
  const slice = Array.from(text).slice(0, limit).join('')
  let cut = -1
  for (let index = slice.length - 1; index >= 6; index -= 1) {
    if ('、はがをにへとで'.includes(slice[index] ?? '')) cut = index
  }
  const head = (cut > 0 ? slice.slice(0, cut) : slice).replace(/[、，,\s　]+$/g, '')
  return text.includes(head) && charCount(head) >= 6 ? head : text
}

function aroundFact(text: string, limit: number): string {
  const match = text.match(/\d[\d,]*/)
  if (!match || match.index == null) return tailClause(text, limit)
  const numberAt = match.index
  const numberEnd = numberAt + match[0].length
  let start = 0
  for (let index = numberAt - 1; index >= 0; index -= 1) {
    if (isCut(text, index)) {
      start = index + 1
      break
    }
  }
  let end = text.length
  for (let index = numberEnd; index < text.length; index += 1) {
    if (!isCut(text, index)) continue
    if (charCount(text.slice(start, index)) < 6) continue
    end = index
    break
  }
  let slice = text.slice(start, end).trim()
  if (/^月/.test(slice) && start > 0) {
    let prev = 0
    for (let index = start - 2; index >= 0; index -= 1) {
      if (isCut(text, index)) {
        prev = index + 1
        break
      }
    }
    const wider = text.slice(prev, end).trim()
    if (charCount(wider) >= 6 && charCount(wider) <= limit && text.includes(wider)) slice = wider
  }
  if (charCount(slice) >= 6 && charCount(slice) <= limit && text.includes(slice)) return slice
  if (charCount(slice) > limit) return tailClause(slice, limit)
  return charCount(text) <= limit ? text : tailClause(text, limit)
}

function tailClause(text: string, limit: number): string {
  if (charCount(text) <= limit) return text
  const chars = Array.from(text)
  const offset = Math.max(0, chars.length - limit)
  let cut = offset
  for (let index = offset; index < chars.length - 6; index += 1) {
    if (!isCut(text, index)) continue
    cut = index + 1
    break
  }
  const head = chars.slice(cut).join('').replace(/^[にでへとをがは、]+/, '')
  if (charCount(head) >= 6 && text.includes(head)) return head
  const plain = chars.slice(offset).join('').replace(/^[にでへとをがは、]+/, '')
  return charCount(plain) >= 6 && text.includes(plain) ? plain : text
}

function isCut(text: string, index: number): boolean {
  const ch = text[index] ?? ''
  if (!'はがをにへとで、'.includes(ch)) return false
  const prev = text[index - 1] ?? ''
  const prev2 = text[index - 2] ?? ''
  if (ch === 'で' && prev === 'ま') return false
  if (ch === 'に' && prev === 'で' && prev2 === 'ま') return false
  return true
}

function closeAsSpoken(text: string, source: string): string {
  const stem = text.trim().replace(/[。！？!?…]+$/g, '')
  if (charCount(stem) < 6) return ''
  if (source.includes(`${stem}。`)) return `${stem}。`
  if (source.includes(`${stem}！`)) return `${stem}！`
  if (source.includes(`${stem}？`)) return `${stem}？`
  if (source.includes(stem)) return stem
  return ''
}

function renderFlash(units: Unit[], chrono = false): { headline: string; blocks: SummaryBlock[] } {
  const lines = clausesOf([...units].sort((a, b) => (chrono ? 0 : b.score - a.score) || a.index - b.index))
  return {
    headline: titleCandidates(units)[0] || headlineOf(units),
    blocks: lines.length ? [{ heading: '分かっていること', lines, list: true }] : [],
  }
}

function renderLead(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const best = [...units].sort((a, b) => Number(b.kind === 'decision') - Number(a.kind === 'decision') || b.score - a.score)[0]
  const conclusion = best ? faithfulLine(best.text) : ''
  const rest = clausesOf(units.filter((unit) => unit.index !== best?.index).sort((a, b) => a.index - b.index))
  const blocks: SummaryBlock[] = []
  if (conclusion) blocks.push({ heading: '結論', lines: [conclusion] })
  const background = rest.filter((line) => line !== conclusion)
  if (background.length > 0) blocks.push({ heading: '経緯', lines: background })
  return { headline: titleCandidates(units)[0] || conclusion || headlineOf(units), blocks }
}

function renderTimeline(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const labels = ['はじめに', '次に', 'そのあと']
  const blocks: SummaryBlock[] = []
  const parts = Math.min(labels.length, ordered.length)
  const size = parts > 0 ? Math.ceil(ordered.length / parts) : 0
  for (let index = 0; index < parts; index += 1) {
    const lines = clausesOf(ordered.slice(index * size, (index + 1) * size))
    if (lines.length > 0) blocks.push({ heading: labels[index] ?? 'そのあと', lines, list: true })
  }
  return { headline: titleCandidates(ordered)[0] || headlineOf(ordered), blocks }
}

function renderContrast(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const blocks = kindBlocks(units, [
    ['decision', 'まとまったこと'],
    ['issue', '残っていること'],
  ])
  if (blocks.length === 0 && units.length > 0) blocks.push({ heading: '要点', lines: clausesOf(units), list: true })
  return { headline: titleCandidates(units)[0] || headlineOf(units), blocks }
}

function renderTodo(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const blocks = kindBlocks(units, [
    ['action', 'やること'],
    ['schedule', '期限'],
  ])
  if (blocks.length === 0 && units.length > 0) blocks.push({ heading: 'やること', lines: clausesOf(units), list: true })
  return { headline: titleCandidates(units)[0] || headlineOf(units), blocks }
}

const FIVE_ORDER = ['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'] as const

function fivePieces(unit: Unit): { text: string; kind: Kind }[] {
  return spokenBody(unit.text)
    .split(/[。！？!?]/)
    .map((bit) => bit.trim())
    .filter((text) => hasWords(text) && !/^(?:今日の会議は|本日は|会議は)?以上です$/.test(text))
    .map((text) => ({ text, kind: unit.kind }))
}

const FIVE_WHEN = /(?:\d+月\d+日|\d+月|\d+日|再?来週|今週|来月|今月末|月末|明日|明後日)(?:\([月火水木金土日]\))?(?:の?(?:午前|午後)?\d+時(?:\d+分|半)?)?/
const FIVE_WHERE = /([^、。]*?(?:会議室|本社|支社|支店|会場|店舗|相談室|納品先|オンライン|現地|工場|倉庫|東京|大阪|名古屋|福岡))で/
const FIVE_HOW = /メール|電話|オンライン|書面|動画|実演|チャット|郵送|配布|手順書/

function fiveFacts(text: string, kind: Kind): { slot: string; text: string }[] {
  let rest = text.replace(/^(?:初めに|はじめに|まず|次に|その後|そのあと|最後に|また)、?/, '').trim()
  if (/^(?:決定事項|議題|報告|連絡|以上)(?:です|でした)?$/.test(rest) || !hasWords(rest)) return []
  const facts: { slot: string; text: string }[] = []
  const take = (slot: string, piece: string, left: string) => {
    if (charCount(left) < 4) return false
    facts.push({ slot, text: piece })
    rest = left
    return true
  }
  const dates = [...rest.matchAll(new RegExp(FIVE_WHEN.source, 'g'))].filter((found) => /^[、に]/.test(rest.slice((found.index ?? 0) + found[0].length)))
  const dated = dates.map((found, i) => {
    const after = rest
      .slice((found.index ?? 0) + found[0].length, dates[i + 1]?.index ?? rest.length)
      .split(/(?<=[しりてきがけ]|ます|です)、/)[0]
    const moved = /^、?に(?:延期|変更)/.test(after) && !/せず|しない|しません|ではなく|見送/.test(after)
    const dropped = /せず|しない|しません|ではなく|中止|見送|予定でした|でしたが|だったが|延期|変更/.test(after) || /(?:予定|つもり)[^、]*が$/.test(after)
    return { found, moved, ok: /^[、に]/.test(after) && (moved || !dropped) }
  })
  const when = (dated.find((date) => date.moved) ?? dated.find((date) => date.ok))?.found
  if (when && when.index !== undefined) {
    const left = (rest.slice(0, when.index) + rest.slice(when.index + when[0].length).replace(/^[、に]+/, '')).trim()
    take('いつ', when[0], left)
  }
  const why = rest.match(/^(.+?(?:ため|ので))、?(.+)$/)
  if (why && charCount(why[1]) >= 4) take('なぜ', why[1], why[2])
  const where = rest.match(FIVE_WHERE)
  if (where && where.index !== undefined) {
    take('どこで', where[1].replace(/^[、\s]+/, ''), (rest.slice(0, where.index) + rest.slice(where.index + where[0].length)).replace(/^[、\s]+/, ''))
  }
  const slot = facts.length > 0 && FIVE_HOW.test(rest) ? 'どのように' : fiveSlot(rest, kind)
  facts.push({ slot: slot === '何を' && FIVE_HOW.test(rest) && !/円/.test(rest) ? 'どのように' : slot, text: rest })
  return facts
}

function fiveRank(units: Unit[]): Unit[] {
  const ranked = [...units].sort((a, b) => b.score - a.score || a.index - b.index)
  const first: Unit[] = []
  for (const slot of FIVE_ORDER) {
    const found = ranked.find(
      (unit) => !first.includes(unit) && fivePieces(unit).some((piece) => fiveFacts(piece.text, piece.kind).some((fact) => fact.slot === slot)),
    )
    if (found) first.push(found)
  }
  return [...first, ...ranked.filter((unit) => !first.includes(unit))]
}

function renderFive(units: Unit[], chrono = false): { headline: string; blocks: SummaryBlock[] } {
  const order = FIVE_ORDER
  const buckets = new Map<string, string[]>()
  const pieces: { text: string; kind: Kind }[] = []
  const seen = new Set<string>()
  const ranked = [...units].sort((a, b) => (chrono ? 0 : b.score - a.score) || a.index - b.index)
  for (const unit of ranked) {
    for (const piece of fivePieces(unit)) {
      if (seen.has(piece.text)) continue
      seen.add(piece.text)
      pieces.push(piece)
    }
  }
  for (const piece of pieces) {
    for (const fact of fiveFacts(piece.text, piece.kind)) {
      const list = buckets.get(fact.slot) ?? []
      list.push(ensurePeriod(fact.text))
      buckets.set(fact.slot, list)
    }
  }
  const loose: Record<(typeof order)[number], RegExp> = {
    誰が: /担当は|担当の|が担当|私が|と一緒に/,
    どこで: /場所は|会議室|本社会議室|会場/,
    いつ: /次回は|期限|出荷|入庫/,
    なぜ: /赤字|薄い|厳しい|保留|分かれ|難しい/,
    どのように: /注釈|フォルダ|A4|共有|明記/,
    何を: /決定|価格|売り|円/,
  }
  for (const slot of order) {
    if ((buckets.get(slot) ?? []).length > 0) continue
    const found = pieces.find((piece) => loose[slot].test(piece.text))
    if (!found) continue
    buckets.set(slot, [ensurePeriod(found.text)])
  }
  const blocks: SummaryBlock[] = []
  for (const heading of order) {
    const found = uniqueLines(buckets.get(heading) ?? [], heading === 'いつ' ? 1 : 6)
    const lines = chrono ? found : found.sort((a, b) => Number(loose[heading].test(b)) - Number(loose[heading].test(a)))
    blocks.push({ heading, lines: lines.length > 0 ? lines : ['（記載なし）'], list: true })
  }
  return { headline: titleCandidates(units)[0] || headlineOf(units), blocks }
}

function renderReport(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const best = [...units].sort((a, b) => Number(b.kind === 'decision') - Number(a.kind === 'decision') || b.score - a.score)[0]
  const later = units.filter((unit) => unit.kind === 'schedule' || unit.kind === 'action')
  const laterIds = new Set(later.map((unit) => unit.index))
  const body = [...units]
    .filter((unit) => unit.index !== best?.index && !laterIds.has(unit.index))
    .sort((a, b) => a.index - b.index)
  const blocks: SummaryBlock[] = []
  const gist = best ? faithfulLine(best.text) : ''
  if (gist) blocks.push({ heading: '要旨', lines: [gist] })
  const middle = clausesOf(body)
  if (middle.length > 0) blocks.push({ heading: '本文', lines: middle })
  const next = clausesOf(later)
  if (next.length > 0) blocks.push({ heading: 'やること', lines: next, list: true })
  return { headline: titleCandidates(units)[0] || gist || headlineOf(units), blocks }
}

function kindBlocks(units: Unit[], order: [Kind, string][]): SummaryBlock[] {
  const blocks: SummaryBlock[] = []
  for (const [kind, heading] of order) {
    const lines = clausesOf(units.filter((unit) => unit.kind === kind))
    if (lines.length > 0) blocks.push({ heading, lines, list: true })
  }
  return blocks
}

function clausesOf(units: Unit[]): string[] {
  return uniqueLines(units.map((unit) => faithfulLine(unit.text)))
}

function faithfulLine(text: string): string {
  const spoken = spokenBody(text).replace(/\s+/g, ' ').trim()
  if (!spoken) return ''
  return ensurePeriod(spoken)
}

function uniqueLines(lines: string[], min = 6): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const line of lines) {
    const text = line.trim()
    if (charCount(text) < min || seen.has(text)) continue
    seen.add(text)
    out.push(text)
  }
  return out
}

function titleCandidates(units: Unit[]): string[] {
  const ranked = [...units].sort((a, b) => b.score - a.score || a.index - b.index)
  const pool: string[] = []
  for (const unit of ranked) {
    const spoken = spokenBody(unit.text).replace(/^決定(?:は|事項は)[、,]/, '')
    for (const bit of spoken.split(/[。！？!?、]/)) pool.push(titleFrom(bit))
    pool.push(titleFrom(unit.text))
  }
  const picked: string[] = []
  for (const title of pool) {
    if (picked.length === 3) break
    if (charCount(title) < 6) continue
    if (!ranked.some((unit) => unit.text.includes(title))) continue
    if (picked.some((item) => item === title || jaccard(item, title) > 0.62)) continue
    picked.push(title)
  }
  return picked
}

function titleFrom(text: string): string {
  const clause = pointClause(text)
  if (charCount(clause) <= 24) return clause
  const chars = Array.from(clause)
  const slice = chars.slice(0, 24).join('')
  let cut = -1
  for (let index = slice.length - 1; index >= 8; index -= 1) {
    if ('、はがをにへとで'.includes(slice[index] ?? '')) cut = index
  }
  const head = (cut > 0 ? slice.slice(0, cut) : slice).replace(/[、，,\s　]+$/g, '')
  return clause.includes(head) ? head : clause
}

function pointClause(text: string, kind?: Kind): string {
  const spoken = spokenBody(text).trim()
  if (!spoken) return ''
  const body = spoken.replace(/^決定(?:は|事項は)[、,]/, '')
  const bits = body
    .split(/[。！？!?、]/)
    .map((bit) => bit.trim().replace(/(?:してください|ことです|です)$/g, '').trim())
    .filter((bit) => spoken.includes(bit) && charCount(bit) >= 6)
  if (bits.length === 0) {
    const plain = body.replace(/[。！？!?]+$/g, '').trim()
    return spoken.includes(plain) ? plain : spoken
  }
  return [...bits].sort((a, b) => clauseScore(b, kind) - clauseScore(a, kind) || charCount(b) - charCount(a))[0] ?? body
}

function clauseScore(text: string, kind?: Kind): number {
  let score = 0
  if (/\d/.test(text)) score += 3
  if (/円|決定|売り|担当|まで|出荷|保留|賛成|します|置きます|終えます/.test(text)) score += 2
  if (kind === 'issue' && /保留|懸念|反対|厳しい|赤字|難しい|決めません|分かれ/.test(text)) score += 6
  if (kind === 'schedule' && /月|まで|出荷|次回|入庫/.test(text)) score += 4
  if (kind === 'decision' && /決定|売り|円|賛成/.test(text)) score += 3
  if (kind === 'action' && /します|担当|共有|終えます|置きます|明記/.test(text)) score += 3
  const count = charCount(text)
  if (count >= 8 && count <= 28) score += 2
  if (count > 42) score -= 2
  return score
}

function fiveSlot(body: string, kind: Kind): string {
  if (/場所は|本社会議室|会議室|会場|相談室|納品先|各店/.test(body)) return 'どこで'
  if (/担当は|担当の|が担当|私が|と一緒に/.test(body)) return '誰が'
  if (/注釈に|共有フォルダへ|A4で|明記|置きます/.test(body)) return 'どのように'
  if (/近づきます|かかります|厳しい|保留|決めません|重大|渋滞|赤字|分かれ|薄い/.test(body)) return 'なぜ'
  if (!/円/.test(body) && /(次回は|出荷|入庫|期限|まで)/.test(body) && /\d+月|\d+日|来週|次回/.test(body)) return 'いつ'
  if (kind === 'issue') return 'なぜ'
  if (kind === 'schedule' && !/円/.test(body)) return 'いつ'
  if (kind === 'action') return 'どのように'
  return '何を'
}

function spreadRank(units: Unit[]): Unit[] {
  const byIndex = [...units].sort((a, b) => a.index - b.index)
  const bucketCount = Math.min(6, byIndex.length)
  if (bucketCount === 0) return []
  const size = Math.ceil(byIndex.length / bucketCount)
  const first: Unit[] = []
  const used = new Set<number>()
  for (let bucket = 0; bucket < bucketCount; bucket += 1) {
    const slice = byIndex.slice(bucket * size, (bucket + 1) * size)
    const best = [...slice].sort((a, b) => b.score - a.score)[0]
    if (!best) continue
    first.push(best)
    used.add(best.index)
  }
  const rest = units.filter((unit) => !used.has(unit.index)).sort((a, b) => b.score - a.score || a.index - b.index)
  return [...first, ...rest]
}

function renderMemo(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  return {
    headline: '',
    blocks: units.length ? [{ heading: '要点', lines: units.map((unit) => ensurePeriod(unit.text)) }] : [],
  }
}

function renderNews(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const best = pickHeadlineSource(units)
  const headline = best ? headlineFrom(best.text) : '会議のまとめ'
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const lead = best ?? ordered[0]
  const rest = lead ? ordered.filter((unit) => unit.index !== lead.index) : ordered
  const lines = [lead, ...rest].filter((unit): unit is Unit => Boolean(unit)).map((unit) => ensurePeriod(unit.text))
  const blocks: SummaryBlock[] = []
  if (lines[0]) blocks.push({ heading: 'リード', lines: [lines[0]] })
  if (lines.length > 1) blocks.push({ heading: '本文', lines: lines.slice(1) })
  return { headline, blocks }
}

function renderPolitics(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const best = pickHeadlineSource(units)
  const headline = best ? headlineFrom(best.text) : '会議のまとめ'
  const order: [Kind, string][] = [
    ['decision', '決まったこと'],
    ['issue', '論点'],
    ['action', '宿題'],
    ['schedule', '次回'],
    ['fact', '確認されたこと'],
  ]
  const blocks: SummaryBlock[] = []
  for (const [kind, heading] of order) {
    const lines = units.filter((unit) => unit.kind === kind).map((unit) => ensurePeriod(unit.text))
    if (lines.length > 0) blocks.push({ heading, lines })
  }
  if (blocks.length === 0 && units.length > 0) {
    blocks.push({ heading: '確認されたこと', lines: units.map((unit) => ensurePeriod(unit.text)) })
  }
  return { headline, blocks }
}

function renderMinutes(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const order: [Kind, string][] = [
    ['decision', '決定事項'],
    ['action', '宿題'],
    ['issue', '保留・懸念'],
    ['schedule', '次回'],
    ['fact', '確認事項'],
  ]
  const blocks: SummaryBlock[] = []
  for (const [kind, heading] of order) {
    const lines = units.filter((unit) => unit.kind === kind).map((unit) => ensurePeriod(unit.text))
    if (lines.length > 0) blocks.push({ heading, lines })
  }
  if (blocks.length === 0 && units.length > 0) {
    blocks.push({ heading: '確認事項', lines: units.map((unit) => ensurePeriod(unit.text)) })
  }
  return { headline: '', blocks }
}

function renderMail(units: Unit[], title: string): { headline: string; blocks: SummaryBlock[] } {
  const best = pickHeadlineSource(units)
  const headline = title.trim() || (best ? headlineFrom(best.text) : '会議の連絡')
  const lines = units.map((unit) => ensurePeriod(unit.text))
  return { headline, blocks: lines.length ? [{ heading: '用件', lines }] : [] }
}

function tooSimilar(a: string, b: string, max: number): boolean {
  const jac = jaccard(a, b)
  if (jac > (max <= 280 ? 0.42 : 0.78)) return true
  if (max > 280) return false
  const left = longDigits(a)
  let shared = 0
  for (const value of longDigits(b)) if (left.has(value)) shared += 1
  return shared >= 2 && jac > 0.12
}

function longDigits(text: string): Set<string> {
  return new Set(
    [...text.matchAll(/\d[\d,]*/g)].map((match) => match[0].replace(/,/g, '')).filter((value) => value.length >= 3),
  )
}

function pickHeadlineSource(units: Unit[]): Unit | undefined {
  return [...units].sort((a, b) => b.score - a.score || a.index - b.index)[0]
}

function plainFrom(headline: string, blocks: SummaryBlock[]): string {
  const parts: string[] = []
  if (headline) parts.push(headline)
  for (const block of blocks) {
    if (block.heading) parts.push(block.heading)
    parts.push(...block.lines)
  }
  return parts.join('\n').trim()
}

export function measureBody(headline: string, blocks: SummaryBlock[]): { plain: string; charCount: number } {
  const plain = plainFrom(headline, blocks)
  return { plain, charCount: charCount(plain) }
}

function forceTrim(
  body: { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number },
  max: number,
): { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number } {
  const blocks = body.blocks.map((block) => ({ heading: block.heading, lines: [...block.lines], list: block.list }))
  let headline = body.headline
  const current = () => finish({ headline, blocks })
  let guard = 0
  while (current().charCount > max && guard < 100) {
    guard += 1
    const block = [...blocks].reverse().find((item) => item.lines.length > 0)
    if (!block) {
      headline = trimToCount(headline, max)
      break
    }
    if (block.lines.length > 1) {
      block.lines.pop()
      continue
    }
    const room = Math.max(12, max - (current().charCount - charCount(block.lines[0])))
    const ended = /。$/.test(block.lines[0])
    const trimmed = trimToCount(block.lines[0], room).replace(/…$/, ended ? '。' : '…')
    if (trimmed === block.lines[0] || charCount(trimmed) >= charCount(block.lines[0])) {
      block.lines.pop()
      if (!block.heading && block.lines.length === 0) {
        const index = blocks.indexOf(block)
        if (index >= 0) blocks.splice(index, 1)
      }
      continue
    }
    block.lines[0] = trimmed
  }
  const blocksLeft = blocks.filter((block) => block.heading || block.lines.length > 0)
  return finish({ headline, blocks: blocksLeft })
}

export function trimToCount(text: string, max: number): string {
  if (charCount(text) <= max) return text
  const limit = Math.max(1, max - 1)
  const kept: string[] = []
  let count = 0
  for (const ch of Array.from(text)) {
    if (!/[\s　]/.test(ch)) count += 1
    if (count > limit) break
    kept.push(ch)
  }
  let sliced = kept.join('').replace(/[\s　]+$/g, '')
  const boundary = Math.max(sliced.lastIndexOf('、'), sliced.lastIndexOf('。'), sliced.lastIndexOf('，'))
  if (boundary >= Math.floor(Array.from(sliced).length * 0.45)) {
    sliced = sliced.slice(0, boundary)
  }
  sliced = sliced.replace(/[。！？!?…、，,\s　]+$/g, '')
  if (!sliced) return Array.from(text).slice(0, limit).join('')
  return `${sliced}…`
}

function headlineFrom(text: string): string {
  let body = text.replace(/^[^：:\n]{1,16}[：:]/, '').trim()
  body = body.replace(/[。！？!?]+$/g, '')
  body = body.replace(/^決定(?:は|事項は)[、,]/, '')
  if (charCount(body) <= 28) return body || '会議のまとめ'
  const chars = Array.from(body)
  const slice = chars.slice(0, 28).join('')
  let cut = -1
  for (let i = slice.length - 1; i >= 10; i -= 1) {
    if ('、はがをにへとで'.includes(slice[i] ?? '')) {
      cut = i
      break
    }
  }
  const head = (cut > 0 ? slice.slice(0, cut) : slice).replace(/[、，,\s　]+$/g, '')
  return head || '会議のまとめ'
}

function ensurePeriod(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  if (/[。！？!?…]$/.test(trimmed)) return trimmed
  return `${trimmed}。`
}

function jaccard(a: string, b: string): number {
  const left = bigrams(a)
  const right = bigrams(b)
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const gram of left) if (right.has(gram)) shared += 1
  return shared / (left.size + right.size - shared)
}

function bigrams(text: string): Set<string> {
  const compact = text.replace(/[\s　]/g, '')
  const grams = new Set<string>()
  const chars = Array.from(compact)
  for (let i = 0; i < chars.length - 1; i += 1) grams.add(chars[i] + chars[i + 1])
  return grams
}

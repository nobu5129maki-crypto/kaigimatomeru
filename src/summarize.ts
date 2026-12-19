import { chooseWords } from './wordChoice'
import { getShapeSpec, SHAPE_SPECS } from './shapes'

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

/** まとめ時に常に守るルール（画面にも要約して出す） */
export const SUMMARIZE_CORE_RULES =
  '文字起こしの内容だけを使い、原文にない言葉・事実・数字・担当・期限は足しません。言い回しは話された内容に近く保ち、不明な部分は「聞き取り不能」または「要確認」とします。'

const CORE_NOTE = '文字起こしに書かれた内容だけを使いました。'

export const STYLES: Record<StyleId, { label: string; hint: string; group: StyleGroup }> = {
  titled: { label: SHAPE_SPECS.titled.label, hint: SHAPE_SPECS.titled.hint, group: 'shape' },
  bullets: { label: SHAPE_SPECS.bullets.label, hint: SHAPE_SPECS.bullets.hint, group: 'shape' },
  titledList: { label: SHAPE_SPECS.titledList.label, hint: SHAPE_SPECS.titledList.hint, group: 'shape' },
  lead: { label: SHAPE_SPECS.lead.label, hint: SHAPE_SPECS.lead.hint, group: 'shape' },
  timeline: { label: SHAPE_SPECS.timeline.label, hint: SHAPE_SPECS.timeline.hint, group: 'shape' },
  contrast: { label: SHAPE_SPECS.contrast.label, hint: SHAPE_SPECS.contrast.hint, group: 'shape' },
  todo: { label: SHAPE_SPECS.todo.label, hint: SHAPE_SPECS.todo.hint, group: 'shape' },
  flash: { label: SHAPE_SPECS.flash.label, hint: SHAPE_SPECS.flash.hint, group: 'shape' },
  fivew: { label: SHAPE_SPECS.fivew.label, hint: SHAPE_SPECS.fivew.hint, group: 'shape' },
  report: { label: SHAPE_SPECS.report.label, hint: SHAPE_SPECS.report.hint, group: 'shape' },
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

/** まとめに使う「形」は1つだけ。文章の調子・記録の型は含めない。 */
export function pickOneShape(styles: StyleId[], prefer?: StyleId): StyleId[] {
  const shapes = styles.filter((id) => STYLES[id].group === 'shape')
  if (shapes.length === 0) return []
  if (prefer && STYLES[prefer].group === 'shape' && shapes.includes(prefer)) return [prefer]
  return [shapes[0]]
}

function primaryShape(input: SummarizeInput & { styles?: StyleId[] }): StyleId {
  const listed = normalizeStyles(input.styles, input.style).filter((id, index, all) => all.indexOf(id) === index)
  const picked = pickOneShape(listed, STYLES[input.style].group === 'shape' ? input.style : undefined)[0]
  if (picked) return picked
  if (STYLES[input.style].group === 'shape') return input.style
  return 'fivew'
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
  if (input.length === 'point') return summarizePoint(input)
  return summarizeSingle({ ...input, style: primaryShape(input) })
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

  const fitted = fitUnits(units, input.style, title, input.text, length.max, length.min, length.target)
  let note = CORE_NOTE
  if (fitted.charCount < length.min) {
    note = `${CORE_NOTE}原稿が短いため、指定より短くなっています。話していないことは足していません。`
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
  const fitted = fitUnits(units, 'point', base.title, input.text, base.max, base.min, base.target)
  const whose = turn.speaker ? `${turn.speaker}の話を、` : ''
  return {
    ...base,
    headline: fitted.headline,
    blocks: fitted.blocks,
    plain: fitted.plain,
    charCount: fitted.charCount,
    note: `${CORE_NOTE}${whose}言いたいことだけを箇条書きにしました。`,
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

function spokenKindBody(text: string): string {
  return text.replace(/^[^：:\n]{1,16}[：:]/, '')
}

/** 結論・報告書の要旨に使う、はっきりした決定だけ。 */
export function isClearDecision(text: string): boolean {
  const body = spokenKindBody(text)
  return /決定は|決定事項|に決定|を決定|で決定|承認しました|了承しました|合意しました|可決/.test(body)
}

function isAgreedPoint(text: string): boolean {
  const body = spokenKindBody(text)
  return isClearDecision(text) || /賛成です|賛成します|了承します|合意します/.test(body)
}

function isIssuePoint(text: string): boolean {
  const body = spokenKindBody(text)
  if (/反対意見/.test(body) && /尽きました/.test(body)) return false
  return /懸念|反対意見|反対です|保留|決めません|受けません|赤字|厳しい|分かれました/.test(body)
}

function isClearAction(text: string): boolean {
  const body = spokenKindBody(text)
  if (/担当は[^。]{1,16}です/.test(body) && !/置きます|終えます|揃えます|してください|お願いします|案を出します/.test(body)) {
    return false
  }
  return /お願いします|してください|終えます|置きます|揃えます|共有フォルダへ|明記|案を出します|資料を出します/.test(body)
}

function classify(text: string): Kind {
  const body = spokenKindBody(text)
  if (isAgreedPoint(text)) return 'decision'
  if (isClearAction(text)) return 'action'
  if (isIssuePoint(text)) return 'issue'
  if (/次回は|来週|来月|期限|までに|出荷できます|入庫します/.test(body)) return 'schedule'
  return 'fact'
}

function unitSentences(text: string): string[] {
  const speaker = text.match(/^([^：:\n]{1,16})[：:]/)?.[1]
  return spokenBody(text)
    .split(/(?<=[。！？!?])/)
    .map((part) => part.trim())
    .filter((part) => charCount(part) >= 4)
    .map((part) => (speaker ? `${speaker}：${part}` : part))
}

function unitHasClearAction(text: string): boolean {
  return unitSentences(text).some((sentence) => isClearAction(sentence))
}

function scoreUnits(texts: string[], style: StyleId): Unit[] {
  return texts.map((text, index) => {
    const kind = classify(text)
    let score = KIND_WEIGHT[kind]
    if (style === 'todo' && (kind === 'action' || kind === 'schedule')) score += 5
    if (style === 'contrast' && (kind === 'decision' || kind === 'issue')) score += 3
    if (style === 'point') score += pointBonus(text, index, texts.length)
    if (/\d/.test(text)) score += 1
    if (/決定は|決定事項|保留/.test(text)) score += 2
    if (/重大|重要|渋滞|問題|危険|影響/.test(spokenBody(text))) score += 4
    if (index >= texts.length - 2 && style !== 'timeline') score += 1
    const len = charCount(text)
    if (len < 8) score -= 3
    if (len > 220) score -= 1
    if (/^(えーと|あの|はい|うん|そうですね)[。、！？!?]*$/.test(text.replace(/^[^：:]{1,16}[：:]/, ''))) {
      score -= 5
    }
    return { index, text, kind, score }
  })
}

function rankUnits(units: Unit[], style: StyleId): Unit[] {
  const spec = getShapeSpec(style)
  if (spec?.order === 'speech') return [...units].sort((a, b) => a.index - b.index)
  if (spec?.order === 'todo' || style === 'todo') {
    return [...units]
      .filter((unit) => unitHasClearAction(unit.text))
      .sort((a, b) => a.index - b.index)
  }
  if (spec?.order === 'lead' || style === 'lead') {
    const decisions = [...units].filter((unit) => isClearDecision(unit.text)).sort((a, b) => a.index - b.index)
    const picked = decisions[decisions.length - 1]
    const rest = units.filter((unit) => unit.index !== picked?.index).sort((a, b) => a.index - b.index)
    return picked ? [picked, ...rest] : rest
  }
  return [...units].sort((a, b) => b.score - a.score || a.index - b.index)
}

function fitUnits(
  units: Unit[],
  style: StyleId,
  title: string,
  source: string,
  max: number,
  min: number,
  target: number,
): { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number } {
  let ranked = rankUnits(units, style)
  if (style === 'todo' && ranked.length === 0) ranked = []
  let chosen: Unit[] = []

  const over = (list: Unit[]) => renderedCount(style, list, title, source) > max

  for (const unit of ranked) {
    if (chosen.some((item) => tooSimilar(item.text, unit.text, max))) continue
    const trial = [...chosen, unit]
    if (over(trial)) continue
    chosen.push(unit)
    const cap = listUnitCap(style)
    if (cap < 60 && chosen.length >= cap) break
    if (style === 'point' && chosen.length >= 6) break
    if (style === 'flash' && chosen.length < 3) continue
    if (renderedCount(style, chosen, title, source) >= target) break
  }

  if (chosen.length === 0 && ranked[0] && style !== 'todo') {
    chosen = [shrinkUnit(ranked[0], style, title, source, max)]
  }

  if (renderedCount(style, chosen, title, source) < min) {
    for (const unit of ranked) {
      if (chosen.some((item) => item.index === unit.index)) continue
      const trial = [...chosen, unit]
      if (over(trial)) continue
      chosen.push(unit)
      if (renderedCount(style, chosen, title, source) >= min) break
    }
  }

  if (renderedCount(style, chosen, title, source) < min) {
    const room = max - renderedCount(style, chosen, title, source)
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
  let body = render(style, chosen, title, source)
  let guard = 0
  while (charCount(body.plain) > max && chosen.length > 1 && guard < 80) {
    guard += 1
    let low = 0
    for (let i = 1; i < chosen.length; i += 1) {
      if (chosen[i].score < chosen[low].score) low = i
    }
    chosen.splice(low, 1)
    chosen.sort((a, b) => a.index - b.index)
    body = render(style, chosen, title, source)
  }

  if (charCount(body.plain) > max && chosen[0]) {
    chosen[0] = shrinkUnit(chosen[0], style, title, source, max)
    body = render(style, chosen, title, source)
  }
  if (charCount(body.plain) > max) body = forceTrim(body, max)
  return body
}

function shrinkUnit(unit: Unit, style: StyleId, title: string, source: string, max: number): Unit {
  const empty = render(style, [], title, source)
  const room = Math.max(20, max - charCount(empty.plain) - 8)
  return { ...unit, text: trimToCount(ensurePeriod(unit.text), room) }
}

function renderedCount(style: StyleId, units: Unit[], title: string, source: string): number {
  return charCount(render(style, units, title, source).plain)
}

function render(
  style: StyleId,
  units: Unit[],
  title: string,
  source: string,
): { headline: string; blocks: SummaryBlock[]; plain: string; charCount: number } {
  const raw =
    style === 'titled'
      ? renderTitled(units, source)
      : style === 'news'
        ? renderNews(units)
        : style === 'bullets'
          ? renderBullets(units, '', source)
          : style === 'titledList'
            ? renderTitledList(units, title, source)
            : style === 'flash'
              ? renderFlash(units, source)
              : style === 'lead'
                ? renderLead(units, source)
                : style === 'timeline'
                  ? renderTimeline(units, source)
                  : style === 'contrast'
                    ? renderContrast(units, source)
                    : style === 'todo'
                      ? renderTodo(units, source)
                      : style === 'fivew'
                        ? renderFive(units, source)
                        : style === 'report'
                          ? renderReport(units, source)
                          : style === 'politics'
                            ? renderPolitics(units)
                            : style === 'minutes'
                              ? renderMinutes(units)
                              : style === 'mail'
                                ? renderMail(units, title)
                                : style === 'point'
                                  ? renderPoint(units)
                                  : renderMemo(units, source)
  return finish(guardBlocks(raw, source))
}

function normalizeSource(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function fragmentInSource(fragment: string, source: string): boolean {
  const piece = fragment.replace(/\s+/g, ' ').trim().replace(/[。！？!?…]+$/g, '')
  if (charCount(piece) < 3) return false
  const s = normalizeSource(source)
  if (s.includes(piece)) return true
  const head = Array.from(piece).slice(0, 14).join('')
  return charCount(head) >= 6 && s.includes(head)
}

function guardLine(line: string, source: string): string {
  const text = line.trim().replace(/^・+/, '')
  if (!text) return ''
  if (text === '聞き取り不能' || text === '要確認' || text === 'なし' || text.startsWith('決定事項：')) return text
  if (text === '発言に該当するToDoはありません。') return text
  if (/（期限：.+）$/.test(text)) {
    const core = text
      .replace(/（期限：[^）]+）$/, '')
      .replace(/^(担当未定|[^\s]{1,16})\s+/, '')
      .trim()
    if (fragmentInSource(core, source) || /担当未定|期限未設定/.test(text)) return text
  }
  const body = spokenBody(text).replace(/\s+/g, ' ').trim()
  if (charCount(body) < 4 || /^(えーと|あの|はい|うん|そうですね)[。、！？!?]*$/.test(body)) return '聞き取り不能'
  if (!fragmentInSource(body, source)) return '要確認'
  return ensurePeriod(body)
}

function guardBlocks(body: { headline: string; blocks: SummaryBlock[] }, source: string): {
  headline: string
  blocks: SummaryBlock[]
} {
  const headline = body.headline && fragmentInSource(body.headline, source) ? body.headline : body.headline
  const blocks = body.blocks
    .map((block) => ({
      ...block,
      lines: block.lines.map((line) => guardLine(line, source)).filter((line) => line.length > 0),
    }))
    .filter((block) => block.lines.length > 0)
  return { headline, blocks }
}

function extractDeadline(text: string, source: string): string {
  const match = text.match(
    /(\d{1,2}月\d{1,2}日まで(?:に)?|来週[月火水木金土日]曜日?まで(?:に)?|来週まで(?:に)?|次回まで(?:に)?|今日中|本日中)/,
  )
  if (!match) return ''
  return fragmentInSource(match[0], source) ? match[0] : ''
}

function nameInSource(name: string, source: string): boolean {
  return name.length > 0 && source.includes(name)
}

function spokenOwner(unitText: string, sentence: string, source: string): string {
  const assigned = `${sentence} ${spokenBody(unitText)}`.match(/担当は([^。、\s]{1,16}?)(?:です|が|$)/)
  if (assigned?.[1] && nameInSource(assigned[1], source)) return assigned[1]
  const body = spokenBody(sentence)
  const named = body.match(/^([\p{Script=Han}]{1,4})が/u) ?? body.match(/は([\p{Script=Han}]{1,4})が/u)
  if (named?.[1] && nameInSource(named[1], source)) return named[1]
  const speaker = unitText.match(/^([^：:\n]{1,16})[：:]/)?.[1]?.trim() ?? ''
  if (speaker && nameInSource(speaker, source)) return speaker
  return '担当未定'
}

function formatTodoLine(unitText: string, sentence: string, source: string): string {
  const task = faithfulLine(sentence, source)
  if (!task) return '要確認'
  const deadline = extractDeadline(spokenBody(sentence), source)
  const whoLabel = spokenOwner(unitText, sentence, source)
  const deadlineLabel = deadline || '期限未設定'
  return `${whoLabel} ${task.replace(/[。！？!?]+$/g, '')}（期限：${deadlineLabel}）`
}

function todoLines(units: Unit[], source: string): string[] {
  const lines: string[] = []
  const seen = new Set<string>()
  for (const unit of [...units].sort((a, b) => a.index - b.index)) {
    for (const sentence of unitSentences(unit.text)) {
      if (!isClearAction(sentence)) continue
      const line = formatTodoLine(unit.text, sentence, source)
      if (!line || seen.has(line)) continue
      seen.add(line)
      lines.push(line)
    }
  }
  return lines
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

function renderTitled(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const lines = [...units]
    .sort((a, b) => a.index - b.index)
    .map((unit) => faithfulLine(unit.text, source))
    .filter((line) => line.length > 0)
  const headline = pickHeadlineFromSource(units, source)
  return {
    headline,
    blocks: lines.length ? [{ heading: '', lines }] : [],
  }
}

function pickHeadlineFromSource(units: Unit[], source: string): string {
  for (const title of titleCandidates(units)) {
    if (fragmentInSource(title, source)) return title
  }
  const best = pickHeadlineSource(units)
  return best ? headlineFrom(best.text) : '会議のまとめ'
}

function renderTitledList(units: Unit[], title: string, source: string): { headline: string; blocks: SummaryBlock[] } {
  const headline = title.trim() || pickHeadlineFromSource(units, source)
  const lines = clausesOf(units, source, 'titledList')
  const blocks: SummaryBlock[] = []
  if (lines.length > 0) blocks.push({ heading: headline, lines, list: true })
  return { headline, blocks }
}

function renderPoint(units: Unit[]): { headline: string; blocks: SummaryBlock[] } {
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const lines = ordered.map((unit) => spokenBody(unit.text)).filter((line) => line.length > 0)
  return {
    headline: headlineOf(units),
    blocks: lines.length ? [{ heading: '言いたいこと', lines, list: true }] : [],
  }
}

function renderBullets(units: Unit[], headline: string, source: string): { headline: string; blocks: SummaryBlock[] } {
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const lines = clausesOf(ordered, source, 'bullets')
  return {
    headline,
    blocks: lines.length ? [{ heading: '', lines, list: true }] : [],
  }
}

function bulletLines(unit: Unit, source: string): string[] {
  const line = faithfulLine(unit.text, source)
  return line ? [line] : []
}

function sentenceLines(unit: Unit, source: string): string[] {
  const body = spokenBody(unit.text).replace(/\s+/g, ' ').trim()
  if (!body) return []
  const chunks = body
    .split(/(?<=[。！？!?])/)
    .map((part) => part.trim())
    .filter((part) => charCount(part) >= 4)
  if (chunks.length <= 1) return bulletLines(unit, source)
  const lines: string[] = []
  for (const chunk of chunks) {
    const core = chunk.replace(/[。！？!?…]+$/g, '')
    if (!core || !fragmentInSource(core, source)) continue
    lines.push(ensurePeriod(core))
  }
  return lines
}

function listUnitCap(style: StyleId): number {
  const cap = getShapeSpec(style)?.listCap
  if (cap != null) return cap
  if (style === 'memo') return 18
  return 40
}

function renderFlash(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const ordered = [...units].sort((a, b) => a.index - b.index).slice(0, 5)
  const lines = clausesOf(ordered, source, 'flash').slice(0, 5)
  return {
    headline: pickHeadlineFromSource(units, source),
    blocks: lines.length ? [{ heading: '', lines, list: true }] : [],
  }
}

function renderLead(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const decisions = units.filter((unit) => isClearDecision(unit.text)).sort((a, b) => a.index - b.index)
  const picked = decisions[decisions.length - 1]
  const spoken = picked ? faithfulLine(picked.text, source) : ''
  const conclusion = spoken ? guardLine(spoken, source) : '決定事項：なし'
  const rest = units.filter((unit) => unit.index !== picked?.index).sort((a, b) => a.index - b.index)
  const background = clausesOf(rest, source, 'lead')
  const blocks: SummaryBlock[] = [{ heading: '決定事項', lines: [conclusion] }]
  if (background.length > 0) blocks.push({ heading: '経緯', lines: background, list: true })
  return { headline: pickHeadlineFromSource(units, source), blocks }
}

function renderTimeline(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const lines = clausesOf(ordered, source, 'timeline')
  return {
    headline: pickHeadlineFromSource(ordered, source),
    blocks: lines.length ? [{ heading: '', lines, list: true }] : [],
  }
}

function renderContrast(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const slots = getShapeSpec('contrast')?.slots ?? [
    { heading: 'まとまったこと', empty: 'なし' },
    { heading: '残っていること', empty: 'なし' },
  ]
  const agreed: string[] = []
  const issues: string[] = []
  for (const unit of [...units].sort((a, b) => a.index - b.index)) {
    for (const line of sentenceLines(unit, source)) {
      if (isAgreedPoint(line)) agreed.push(line)
      else if (isIssuePoint(line)) issues.push(line)
    }
  }
  const blocks: SummaryBlock[] = [
    {
      heading: slots[0]?.heading ?? 'まとまったこと',
      lines: agreed.length > 0 ? agreed : [slots[0]?.empty ?? 'なし'],
      list: true,
    },
    {
      heading: slots[1]?.heading ?? '残っていること',
      lines: issues.length > 0 ? issues : [slots[1]?.empty ?? 'なし'],
      list: true,
    },
  ]
  return { headline: pickHeadlineFromSource(units, source), blocks }
}

function renderTodo(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const lines = todoLines(units, source)
  const blocks: SummaryBlock[] =
    lines.length > 0
      ? [{ heading: 'やること', lines, list: true }]
      : [{ heading: 'やること', lines: ['発言に該当するToDoはありません。'], list: true }]
  return { headline: pickHeadlineFromSource(units, source), blocks }
}

function renderFive(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const order = ['何を', 'なぜ', 'いつ', 'どこで', 'どのように', '誰が'] as const
  const buckets = new Map<string, string[]>()
  const pieces: { text: string; kind: Kind }[] = []
  const seen = new Set<string>()
  const ranked = [...units].sort((a, b) => b.score - a.score || a.index - b.index)
  for (const unit of ranked) {
    for (const bit of spokenBody(unit.text).split(/[。！？!?]/)) {
      const text = bit.trim()
      if (charCount(text) < 6 || seen.has(text)) continue
      seen.add(text)
      pieces.push({ text, kind: classify(text) })
    }
  }
  for (const piece of pieces) {
    if (!fragmentInSource(piece.text, source)) continue
    const slot = fiveSlot(piece.text, piece.kind)
    const list = buckets.get(slot) ?? []
    const line = faithfulLine(piece.text, source)
    if (line) list.push(line)
    buckets.set(slot, list)
  }
  const slots = getShapeSpec('fivew')?.slots ?? order.map((heading) => ({ heading, empty: 'なし' }))
  const blocks: SummaryBlock[] = []
  for (const slot of slots) {
    const lines = uniqueLines(buckets.get(slot.heading) ?? [])
    blocks.push({ heading: slot.heading, lines: lines.length > 0 ? lines : [slot.empty], list: true })
  }
  return { headline: pickHeadlineFromSource(units, source), blocks }
}

function renderReport(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const slots = getShapeSpec('report')?.slots ?? [
    { heading: '要旨', empty: 'なし' },
    { heading: '本文', empty: 'なし' },
    { heading: 'やること', empty: 'なし' },
  ]
  const decisions = [...units].filter((unit) => isClearDecision(unit.text)).sort((a, b) => a.index - b.index)
  const best = decisions[decisions.length - 1]
  const gist = best ? faithfulLine(best.text, source) : ''
  const middle = clausesOf(
    units.filter((unit) => unit.index !== best?.index),
    source,
    'report',
  ).filter((line) => !isClearAction(line))
  const next = todoLines(units, source)
  const blocks: SummaryBlock[] = [
    { heading: slots[0]?.heading ?? '要旨', lines: [gist || (slots[0]?.empty ?? 'なし')] },
    { heading: slots[1]?.heading ?? '本文', lines: middle.length > 0 ? middle : [slots[1]?.empty ?? 'なし'], list: true },
    { heading: slots[2]?.heading ?? 'やること', lines: next.length > 0 ? next : [slots[2]?.empty ?? 'なし'], list: true },
  ]
  return { headline: pickHeadlineFromSource(units, source), blocks }
}

function lineGranularity(style: StyleId): 'unit' | 'sentence' {
  if (style === 'memo') return 'sentence'
  return getShapeSpec(style)?.lineGranularity ?? 'unit'
}

function clausesOf(units: Unit[], source: string, style: StyleId): string[] {
  const granularity = lineGranularity(style)
  const ordered = [...units].sort((a, b) => a.index - b.index)
  const lines =
    granularity === 'sentence'
      ? ordered.flatMap((unit) => sentenceLines(unit, source))
      : ordered.flatMap((unit) => bulletLines(unit, source))
  return uniqueLines(lines)
}

function faithfulLine(text: string, source = ''): string {
  const spoken = spokenBody(text).replace(/\s+/g, ' ').trim()
  if (!spoken) return ''
  if (source && !fragmentInSource(spoken, source)) return ''
  return ensurePeriod(spoken)
}

function uniqueLines(lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const line of lines) {
    const text = line.trim()
    if (charCount(text) < 6 || seen.has(text)) continue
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
  if (/担当は|担当の/.test(body)) return '誰が'
  if (/注釈に|共有フォルダへ|A4で|明記|置きます/.test(body)) return 'どのように'
  if (/近づきます|かかります|厳しい|保留|決めません|重大|渋滞|赤字|分かれ|薄い/.test(body)) return 'なぜ'
  if (!/円/.test(body) && /(次回は|出荷|入庫|期限|まで)/.test(body) && /\d+月|\d+日|来週|次回/.test(body)) return 'いつ'
  if (kind === 'issue') return 'なぜ'
  if (kind === 'schedule' && !/円/.test(body)) return 'いつ'
  if (kind === 'action') return 'どのように'
  return '何を'
}

function renderMemo(units: Unit[], source: string): { headline: string; blocks: SummaryBlock[] } {
  const lines = clausesOf(units, source, 'memo')
  return {
    headline: '',
    blocks: lines.length ? [{ heading: '要点', lines, list: true }] : [],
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
    for (const line of block.lines) parts.push(block.list ? `・${line.replace(/^・+/, '')}` : line)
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

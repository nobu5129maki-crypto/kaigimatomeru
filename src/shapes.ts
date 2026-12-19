export type ShapeStyleId =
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

export type ShapeOrder = 'speech' | 'score' | 'lead' | 'todo'
export type LineGranularity = 'unit' | 'sentence'

export type ShapeHeadingSlot = {
  heading: string
  empty: string
}

export type ShapeSpec = {
  label: string
  hint: string
  order: ShapeOrder
  lineGranularity: LineGranularity
  listCap: number
  /** 必ず出す見出し（空のときは empty の1行） */
  slots?: ShapeHeadingSlot[]
}

export const SHAPE_SPECS: Record<ShapeStyleId, ShapeSpec> = {
  titled: {
    label: '見出しをつける',
    hint: '1行目にタイトル（見出し）を1つだけ書く。2行目以降に本文を書く。見出しに番号や装飾は付けない。',
    order: 'speech',
    lineGranularity: 'unit',
    listCap: 40,
  },
  bullets: {
    label: '箇条書き',
    hint: '話された要点だけを「・」で列挙する。1項目1内容。原文にない要約や解釈は入れない。',
    order: 'speech',
    lineGranularity: 'sentence',
    listCap: 20,
  },
  titledList: {
    label: '見出しと箇条書き',
    hint: '文字起こしに沿った見出しを1つ付け、その下を原文の要点で「・」列挙する。見出しも項目も新しい概念を作らない。',
    order: 'speech',
    lineGranularity: 'sentence',
    listCap: 20,
  },
  lead: {
    label: '結論からはじめる',
    hint: '最初に文字起こしで明確に決まった・合意されたこと。続けて関連する経緯を簡潔に。決まっていなければ「決定事項：なし」または「要確認」。',
    order: 'lead',
    lineGranularity: 'sentence',
    listCap: 40,
  },
  timeline: {
    label: '時系列',
    hint: '話が出てきた順に「・」で並べる。順番の入れ替えや、話されていない接続はしない。',
    order: 'speech',
    lineGranularity: 'sentence',
    listCap: 20,
  },
  contrast: {
    label: '賛成と懸念',
    hint: '■まとまったこと（合意・賛成された点）と■残った懸念・反対意見の2つに必ず分ける。該当がない場合は「なし」と書く。',
    order: 'score',
    lineGranularity: 'sentence',
    listCap: 40,
    slots: [
      { heading: 'まとまったこと', empty: 'なし' },
      { heading: '残っていること', empty: 'なし' },
    ],
  },
  todo: {
    label: 'やること',
    hint: '話された「誰が・何をするか」だけを「・」で書く。担当・期限が発言にない場合は「担当未定」「期限未設定」。発言にないToDoは作らない。',
    order: 'todo',
    lineGranularity: 'sentence',
    listCap: 40,
  },
  flash: {
    label: '速報',
    hint: '文字起こしから分かる短い見出しを1つ付け、要点だけを3〜5項目の「・」で書く。詳細な経緯や推測は入れない。',
    order: 'speech',
    lineGranularity: 'sentence',
    listCap: 5,
  },
  fivew: {
    label: '5W1H',
    hint: '■何を（What）■なぜ（Why）■いつ（When）■どこで（Where）■誰が（Who）■どのように（How）に分ける。該当がない項目は「なし」と書く。',
    order: 'score',
    lineGranularity: 'sentence',
    listCap: 40,
    slots: [
      { heading: '何を', empty: 'なし' },
      { heading: 'なぜ', empty: 'なし' },
      { heading: 'いつ', empty: 'なし' },
      { heading: 'どこで', empty: 'なし' },
      { heading: 'どのように', empty: 'なし' },
      { heading: '誰が', empty: 'なし' },
    ],
  },
  report: {
    label: '報告書',
    hint: '■要旨、■本文（経緯・議論の要点）、■やること（ToDo）の3つの見出しで必ず分ける。',
    order: 'score',
    lineGranularity: 'sentence',
    listCap: 40,
    slots: [
      { heading: '要旨', empty: 'なし' },
      { heading: '本文', empty: 'なし' },
      { heading: 'やること', empty: 'なし' },
    ],
  },
}

const SHAPE_IDS = new Set<string>(Object.keys(SHAPE_SPECS))

export function isShapeStyle(id: string): id is ShapeStyleId {
  return SHAPE_IDS.has(id)
}

export function getShapeSpec(id: string): ShapeSpec | null {
  if (!isShapeStyle(id)) return null
  return SHAPE_SPECS[id]
}
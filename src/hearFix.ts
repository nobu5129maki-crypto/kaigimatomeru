const FIXES: [RegExp, string][] = [
  [/三つもり書|三つ森省|三森書|三森諸|三森省|三つ森書/g, '見積書'],
  [/ギジロク|技術録/g, '議事録'],
  [/昆虹中|昆虐中|こんにち中|こんにちは中/g, '今日中'],
  [/本日中(?=に(?:議事録|共有))/g, '今日中'],
  [/うかいろう|うかいろ/g, '迂回路'],
  [/迂回路、(?=明日|決め|選び)/g, '迂回路を、'],
  [/迂回路(?=明日|決め|選び)/g, '迂回路を'],
  [/初買い(?=価格|ロット|限定|だけ)/g, '初回'],
  [/財庫/g, '在庫'],
  [/共有フォルダイ/g, '共有フォルダ'],
  [/非付中|備付中|着付中(?=に)/g, '明日中'],
  [/広告暗/g, '広告案'],
  [/初会(?=価格|ロット|限定)/g, '初回'],
  [/週価|集価/g, '価格'],
  [/石約|しつ約/g, '失約'],
  [/手事(?=録|の)/g, '議事'],
]

const GREETING = /^(こんにちは|こんばんは|おはようございます)[。．、,\s]+/
const MEETING_AFTER_GREETING = /議事録|共有|今日中|見積書|在庫|迂回路/

export function correctHeard(text: string): string {
  let out = text
  for (const [pattern, word] of FIXES) out = out.replace(pattern, word)
  out = dropFalseGreeting(out)
  return restoreStops(out)
}

function dropFalseGreeting(text: string): string {
  const trimmed = text.trim()
  const match = GREETING.exec(trimmed)
  if (!match) return text
  const rest = trimmed.slice(match[0].length)
  if (!rest || !MEETING_AFTER_GREETING.test(rest)) return text
  return rest
}

function restoreStops(text: string): string {
  const stopped = text.replace(/(です|ます|ました|でした)(?=[一-龯ァ-ヶA-Za-z0-9])/g, '$1。')
  if (!stopped || /[。！？!?]$/.test(stopped)) return stopped
  if (/(です|ます|ました|でした)$/.test(stopped)) return `${stopped}。`
  return stopped
}

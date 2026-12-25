/**
 * AI機能で選べる Claude モデルの表示情報。
 * 選べるモデルの正本はサーバー（backend の llm-models.ts。APIの allowedModels で届く）で、
 * ここは名前・目安・単価の表示だけを持つ。一覧に無いIDは、そのままの文字で表示する。
 * 単価は 100万トークンあたりの概算（入力 / 出力、USD）。安い順。
 */
export interface AiModelInfo {
  id: string
  name: string
  note: string
  price: string
}

export const AI_MODELS: AiModelInfo[] = [
  { id: 'claude-haiku-5-5', name: 'Haiku 5.5', note: '最速・最安', price: '$0.1 / $0.5' },
  { id: 'claude-haiku-4-5', name: 'Haiku 4.5', note: '高速・低コスト（旧世代）', price: '$1 / $5' },
  { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', note: '標準・バランス', price: '$2 / $10' },
  { id: 'claude-sonnet-4-6', name: 'Sonnet 4.6', note: '標準（旧世代）', price: '$3 / $15' },
  { id: 'claude-opus-5-6', name: 'Opus 5.6', note: '高品質', price: '$4 / $20' },
  { id: 'claude-opus-4-8', name: 'Opus 4.8', note: '高品質（旧世代）', price: '$5 / $25' },
  { id: 'claude-fable-5-2', name: 'Fable 5.2', note: '最高性能', price: '$8 / $40' },
  { id: 'claude-fable-5', name: 'Fable 5', note: '最高性能（旧世代）', price: '$10 / $50' },
]

/** Anthropic 側で30日間のデータ保持が必要なモデル（保持ゼロ契約の組織では使えない）。 */
const RETENTION_REQUIRED = ['claude-opus-5-6', 'claude-fable-5-2']

export function aiModelName(id: string): string {
  return AI_MODELS.find((model) => model.id === id)?.name ?? id
}

export function aiModelLabel(id: string): string {
  const model = AI_MODELS.find((entry) => entry.id === id)
  return model ? `${model.name} — ${model.note}（${model.price}）` : id
}

export function needsDataRetention(id: string): boolean {
  return RETENTION_REQUIRED.includes(id)
}

/** 許可一覧に、いま使っているモデル（環境変数で一覧外を使う運用）を足した選択肢。 */
export function selectableModels(allowed: string[], current: string): string[] {
  return !current || allowed.includes(current) ? allowed : [current, ...allowed]
}

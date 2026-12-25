import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AI_MODELS, aiModelLabel, aiModelName, selectableModels } from './ai-models'

describe('ai-models', () => {
  it('サーバーが許可するモデルすべてに、表示名と同じ並び順がある', () => {
    const source = readFileSync(
      resolve(__dirname, '../../../backend/src/infrastructure/services/llm-models.ts'),
      'utf8',
    )
    const ids = Array.from(source.matchAll(/id: '(claude-[a-z0-9-]+)'/g), (match) => match[1])
    expect(ids.length).toBeGreaterThan(0)
    expect(AI_MODELS.map((model) => model.id)).toEqual(ids)
  })

  it('一覧に無いモデルは、IDをそのまま見せる', () => {
    expect(aiModelName('claude-sonnet-5-6')).toBe('Sonnet 5.6')
    expect(aiModelLabel('custom-model')).toBe('custom-model')
  })

  it('一覧外のモデルを使っているときは、選択肢の先頭に残す', () => {
    expect(selectableModels(['a', 'b'], 'x')).toEqual(['x', 'a', 'b'])
    expect(selectableModels(['a', 'b'], 'a')).toEqual(['a', 'b'])
  })
})

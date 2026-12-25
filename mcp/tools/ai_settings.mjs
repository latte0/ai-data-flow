/**
 * AI設定（プロンプト・モデル）と AI使用量
 *
 * プロンプトは機能ごとに key を持ち、変更のたびに新しい版として保存される（前の版は履歴に残る）。
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';

const projectId = z.string().describe('プロジェクトID');
const key = z.string().describe('プロンプトの key（ai_prompt_get を key 省略で呼ぶと一覧できる。例: flow-from-text）');

export function registerTools(server, call) {
  server.tool(
    'ai_prompt_get',
    'AI機能ごとのプロンプトとモデルの設定を取得する。key を省略すると全機能の一覧（いまのモデル・変更の有無・' +
      '選べるモデル allowedModels）、指定するとその機能の本文・変更履歴・既定値を返す。',
    { projectId, key: key.optional() },
    wrap(({ projectId: id, key: promptKey }) =>
      promptKey
        ? call('GET', `/projects/${id}/prompts/${encodeURIComponent(promptKey)}`)
        : call('GET', `/projects/${id}/prompts`),
    ),
  );

  server.tool(
    'ai_prompt_update',
    'AI機能のモデルと本文のどちらか、または両方を変更する。渡した項目だけが変わり、新しい版として保存される。',
    {
      projectId,
      key,
      model: z.string().optional().describe('モデルID（ai_prompt_get の allowedModels から選ぶ）'),
      systemPrompt: z.string().min(1).max(20000).optional().describe('プロンプト本文（20,000文字まで）'),
    },
    wrap(({ projectId: id, key: promptKey, ...body }) =>
      call('PUT', `/projects/${id}/prompts/${encodeURIComponent(promptKey)}`, { body }),
    ),
  );

  server.tool(
    'ai_prompt_reset',
    'AI機能のモデルと本文を既定値に戻す（既定値を新しい版として保存する。それまでの版は履歴に残る）。',
    { projectId, key },
    wrap(({ projectId: id, key: promptKey }) =>
      call('POST', `/projects/${id}/prompts/${encodeURIComponent(promptKey)}/reset`),
    ),
  );

  server.tool(
    'llm_usage_get',
    'プロジェクトのAI使用量を取得する（モデル別・機能別のトークン数と概算コスト）。',
    {
      projectId,
      period: z.enum(['month', 'all']).optional().describe('month=今月（既定） / all=全期間'),
    },
    wrap(({ projectId: id, period }) => call('GET', `/projects/${id}/llm-usage`, { query: { period } })),
  );
}

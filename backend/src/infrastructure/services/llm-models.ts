/**
 * AI 機能で選べる Claude モデルの一覧と、モデルごとの呼び出し条件・単価。
 *
 * モデルを増やすときはここへ1行足す（選択肢・リクエストの組み立て・概算コストが揃う）。
 * 画面の表示名は frontend/src/lib/ai-models.ts にも同じ ID で足すこと。
 * 単価は USD / 100万トークン（2026-12 時点の公式価格）。
 */
export interface ClaudeModelSpec {
  id: string;
  /** 指定しなくても思考が動く世代か。思考も max_tokens を消費する。 */
  thinksByDefault: boolean;
  /** 安全判定で断られたとき、API 側で別モデルに引き継げるか。 */
  serverFallback: boolean;
}

/** 安い順。 */
export const CLAUDE_MODELS: readonly ClaudeModelSpec[] = [
  { id: 'claude-haiku-5-5', thinksByDefault: true, serverFallback: false },
  { id: 'claude-haiku-4-5', thinksByDefault: false, serverFallback: false },
  { id: 'claude-sonnet-5-6', thinksByDefault: true, serverFallback: true },
  { id: 'claude-sonnet-4-6', thinksByDefault: false, serverFallback: false },
  { id: 'claude-opus-5-6', thinksByDefault: true, serverFallback: true },
  { id: 'claude-opus-4-8', thinksByDefault: false, serverFallback: false },
  { id: 'claude-fable-5-2', thinksByDefault: true, serverFallback: true },
  { id: 'claude-fable-5', thinksByDefault: true, serverFallback: true },
];

export const CLAUDE_MODEL_IDS: readonly string[] = CLAUDE_MODELS.map((m) => m.id);

/** 思考に使われる分として、回答の上限に上乗せするトークン数。 */
export const THINKING_HEADROOM_TOKENS = 8192;

export const SERVER_FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/**
 * モデルの呼び出し条件。一覧に無い ID（環境変数で指定された旧モデルなど）は
 * 追加パラメータを受け付けない可能性があるため、何も足さない。
 */
export function modelSpecFor(model: string): ClaudeModelSpec {
  return (
    CLAUDE_MODELS.find((m) => m.id === model) ?? {
      id: model,
      thinksByDefault: false,
      serverFallback: false,
    }
  );
}

/** 回答に必要な上限トークン数から、API に渡す max_tokens を決める。 */
export function maxTokensFor(model: string, answerTokens: number): number {
  return modelSpecFor(model).thinksByDefault
    ? answerTokens + THINKING_HEADROOM_TOKENS
    : answerTokens;
}

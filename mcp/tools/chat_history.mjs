/**
 * プロジェクトにつないだチャット（LINE・Slack など）とメールの履歴。読むだけ。
 * ナレッジの文書などもまとめて探すときは knowledge_library_search。
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';

const values = (what) => z.array(z.string()).optional().describe(`${what}（複数可。値は view=FACETS の key で調べる）`);

export function registerTools(server, call) {
  server.tool(
    'chat_history_search',
    'プロジェクトにつないだチャットの履歴を検索する。続きは戻り値の nextCursor を cursor に渡す。',
    {
      projectId: z.string().describe('プロジェクトID'),
      view: z
        .enum(['MESSAGES', 'FACETS', 'CONTEXT'])
        .optional()
        .describe('MESSAGES=発言の一覧（既定） / FACETS=部屋・発言者ごとの件数 / CONTEXT=1つの発言の前後10件'),
      messageId: z.string().optional().describe('CONTEXT のとき必須: 発言のID（MESSAGES の戻り値の messageId）'),
      q: z.string().optional().describe('探す言葉'),
      sources: values('取り込み元'),
      platforms: values('サービス（line / slack など）'),
      roomIds: values('部屋のID'),
      authors: values('発言者'),
      from: z.string().optional().describe('この日時から（ISO 形式。例: 2026-09-01）'),
      to: z.string().optional().describe('この日時まで（ISO 形式）'),
      hasMedia: z.boolean().optional().describe('true でファイルつきの発言だけ'),
      sort: z.enum(['asc', 'desc']).optional().describe('並び順（desc=新しい順）'),
      cursor: z.string().optional().describe('続きを読むときの nextCursor'),
      limit: z.number().int().min(1).max(100).optional().describe('件数（1〜100）'),
    },
    wrap(({ projectId, view, messageId, ...query }) => {
      if (view === 'CONTEXT') {
        if (!messageId) throw new Error('CONTEXT には messageId が必要です');
        return call('GET', `/projects/${projectId}/chat-history/messages/${encodeURIComponent(messageId)}/context`);
      }
      return view === 'FACETS'
        ? call('GET', `/projects/${projectId}/chat-history/facets`, { query })
        : call('GET', `/projects/${projectId}/chat-history`, { query });
    }),
  );
}

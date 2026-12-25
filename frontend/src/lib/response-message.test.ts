import { describe, expect, it } from 'vitest';
import { responseMessage } from './response-message';

const res = (body: unknown) => ({ json: async () => body }) as Response;

describe('responseMessage（失敗した応答の説明文）', () => {
  it('サーバの日本語メッセージをそのまま使う', async () => {
    expect(await responseMessage(res({ message: 'ロール「受付」はすでにあります。' }), '失敗')).toBe(
      'ロール「受付」はすでにあります。',
    );
  });

  it('入力チェックの複数メッセージ（配列）はつなげて使う', async () => {
    expect(await responseMessage(res({ message: ['名前は2文字以上です', 'スラッグは必須です'] }), '失敗')).toBe(
      '名前は2文字以上です / スラッグは必須です',
    );
  });

  it('英語の内部メッセージ・JSON でない応答では fallback を使う', async () => {
    expect(await responseMessage(res({ message: 'Internal server error' }), '失敗')).toBe('失敗');
    expect(await responseMessage(res({ message: ['name must be a string'] }), '失敗')).toBe('失敗');
    const broken = { json: async () => { throw new Error('not json'); } } as unknown as Response;
    expect(await responseMessage(broken, '失敗')).toBe('失敗');
  });
});

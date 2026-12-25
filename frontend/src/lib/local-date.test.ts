import { describe, expect, it } from 'vitest';
import { localDateString, toDateTimeLocal } from './local-date';

describe('localDateString', () => {
  it('手元の時計の日付を返す（朝 9 時前でも前日にならない）', () => {
    expect(localDateString(new Date(2026, 8, 8, 0, 30))).toBe('2026-09-08');
    expect(localDateString(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('toDateTimeLocal', () => {
  it('入力欄に表示して保存し直しても、時刻がずれない', () => {
    const iso = new Date(2026, 8, 8, 10, 5).toISOString();
    expect(toDateTimeLocal(iso)).toBe('2026-09-08T10:05');
    expect(new Date(toDateTimeLocal(iso)).toISOString()).toBe(iso);
  });

  it('未設定・日時でない値は空', () => {
    expect(toDateTimeLocal(null)).toBe('');
    expect(toDateTimeLocal('abc')).toBe('');
  });
});

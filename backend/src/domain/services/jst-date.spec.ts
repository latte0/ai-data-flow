import { ValidationError } from '../errors';
import { jstDayStart, parseJstDay, toJstDay } from './jst-date';

const iso = (d: Date | null) => d?.toISOString() ?? null;

describe('parseJstDay（日付・日時 → 日本時間の暦日）', () => {
  it.each([
    // 日付のみは、そのままの日
    ['2026-09-08', '2026-09-08T00:00:00.000Z'],
    // 画面や API が返した値（UTC 0時）を送り返しても日が変わらない
    ['2026-09-08T00:00:00.000Z', '2026-09-08T00:00:00.000Z'],
    // 時差付きは日本時間の日に直す
    ['2026-09-08T00:00:00+09:00', '2026-09-08T00:00:00.000Z'],
    ['2026-09-07T15:00:00Z', '2026-09-08T00:00:00.000Z'],
    ['2026-09-08T23:59:59+0900', '2026-09-08T00:00:00.000Z'],
    // 時差なしの日時は日本時間とみなす
    ['2026-09-08T23:30', '2026-09-08T00:00:00.000Z'],
    // CSV の書式
    ['2026/9/8', '2026-09-08T00:00:00.000Z'],
    ['2026/09/08 18:00:00', '2026-09-08T00:00:00.000Z'],
    ['08/Sep/26 12:00 AM', '2026-09-08T00:00:00.000Z'],
  ])('%s → %s', (input, expected) => {
    expect(iso(parseJstDay(input))).toBe(expected);
  });

  it.each(['', '  ', 'abc', '2026-13-01'])('日付にならない「%s」は null', (input) => {
    expect(parseJstDay(input)).toBeNull();
  });
});

describe('jstDayStart（日本時間の 0 時）', () => {
  it('その日と、日数を足した日の 0 時を返す', () => {
    expect(iso(jstDayStart('2026-12-25'))).toBe('2026-12-24T15:00:00.000Z');
    expect(iso(jstDayStart('2026-12-31', 1))).toBe('2026-12-31T15:00:00.000Z');
  });

  it('日付のみでなければ null', () => {
    expect(jstDayStart('2026-12-25T10:00:00Z')).toBeNull();
    expect(jstDayStart('not-a-date')).toBeNull();
  });
});

describe('toJstDay（リクエストの日付項目）', () => {
  it('未指定と null（解除）は区別して返し、空文字は解除とみなす', () => {
    expect(toJstDay(undefined)).toBeUndefined();
    expect(toJstDay(null)).toBeNull();
    expect(toJstDay('')).toBeNull();
  });

  it('日付として読めない値は ValidationError', () => {
    expect(() => toJstDay('2026-W36')).toThrow(ValidationError);
  });
});

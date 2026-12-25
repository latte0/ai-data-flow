import { describe, expect, it } from 'vitest';
import type { DataObjectAnnotationDto } from '@/lib/data-objects';
import { findScopeAt, nextObjectName } from './object-map-shared';

describe('nextObjectName', () => {
  it('件数の次の番号から、使われていない名前を選ぶ', () => {
    expect(nextObjectName([])).toBe('オブジェクト1');
    expect(nextObjectName(['顧客', '受注'])).toBe('オブジェクト3');
    // 2件目を消した後など、件数+1 の名前が既にある場合
    expect(nextObjectName(['オブジェクト1', 'オブジェクト3'])).toBe('オブジェクト4');
  });
});

describe('findScopeAt', () => {
  const scope = (id: string, over: Partial<DataObjectAnnotationDto> = {}) =>
    ({ id, kind: 'SCOPE', subProjectId: 's', positionX: 0, positionY: 0, width: 100, height: 100, visible: true, ...over }) as DataObjectAnnotationDto;

  it('点を含む、領域の付いた囲みを返す', () => {
    expect(findScopeAt([scope('a', { subProjectId: null }), scope('b')], { x: 50, y: 50 })?.id).toBe('b');
    expect(findScopeAt([scope('a')], { x: 150, y: 50 })).toBeNull();
  });

  it('非表示の囲みには入れない（見えない囲みで領域が変わるのを防ぐ）', () => {
    expect(findScopeAt([scope('a', { visible: false })], { x: 50, y: 50 })).toBeNull();
  });
});

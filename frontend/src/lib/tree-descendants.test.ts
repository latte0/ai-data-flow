import { describe, expect, it } from 'vitest';
import { countDescendants } from './tree-descendants';

describe('countDescendants（一緒に削除される子孫の数）', () => {
  const rows = [
    { id: 'a', parentId: null },
    { id: 'a1', parentId: 'a' },
    { id: 'a2', parentId: 'a' },
    { id: 'a1x', parentId: 'a1' },
    { id: 'b' },
  ];

  it('孫まで数え、自分は数えない', () => {
    expect(countDescendants(rows, 'a')).toBe(3);
    expect(countDescendants(rows, 'a1')).toBe(1);
    expect(countDescendants(rows, 'b')).toBe(0);
  });

  it('親子が循環していても止まる', () => {
    const loop = [
      { id: 'x', parentId: 'y' },
      { id: 'y', parentId: 'x' },
    ];
    expect(countDescendants(loop, 'x')).toBe(1);
  });
});

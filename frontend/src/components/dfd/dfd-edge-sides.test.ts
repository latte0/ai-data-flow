import { describe, expect, it } from 'vitest';
import { edgeSides } from './dfd-edge-sides';

const at = (positionX: number, positionY: number) => ({ positionX, positionY });

describe('edgeSides', () => {
  it('接続側が未保存なら、ノードの位置関係から向かい合う辺を選ぶ', () => {
    expect(edgeSides({}, at(0, 0), at(400, 40))).toEqual({ source: 'right', target: 'left' });
    expect(edgeSides({}, at(400, 0), at(0, 40))).toEqual({ source: 'left', target: 'right' });
    expect(edgeSides({}, at(0, 0), at(40, 300))).toEqual({ source: 'bottom', target: 'top' });
    expect(edgeSides({}, at(0, 300), at(40, 0))).toEqual({ source: 'top', target: 'bottom' });
  });

  it('保存された辺はそのまま使い、片側だけなら残りを位置から選ぶ', () => {
    expect(
      edgeSides({ sourceHandle: 'top', targetHandle: 'bottom' }, at(0, 0), at(400, 0)),
    ).toEqual({ source: 'top', target: 'bottom' });
    expect(edgeSides({ sourceHandle: 'top', targetHandle: null }, at(0, 0), at(400, 0))).toEqual({
      source: 'top',
      target: 'left',
    });
  });

  it('存在しない辺の名前が保存されていても、矢印が消えないよう位置から選ぶ', () => {
    expect(
      edgeSides({ sourceHandle: 'right-source', targetHandle: '' }, at(0, 0), at(400, 0)),
    ).toEqual({ source: 'right', target: 'left' });
  });
});

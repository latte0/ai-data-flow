import { findDependencyCycle, isAncestorOf, nextSiblingOrder } from './task-graph';

const dep = (predecessorId: string, successorId: string) => ({ predecessorId, successorId });

describe('findDependencyCycle', () => {
  it('循環しなければ null', () => {
    expect(findDependencyCycle([dep('a', 'b'), dep('b', 'c')], 'a', 'c')).toBeNull();
  });

  it('直接の逆向きを検出する', () => {
    expect(findDependencyCycle([dep('a', 'b')], 'b', 'a')).toEqual(['a', 'b']);
  });

  it('間に何件挟まっていても循環を検出し、経路を返す', () => {
    const deps = [dep('a', 'b'), dep('b', 'c'), dep('c', 'd'), dep('a', 'x')];
    expect(findDependencyCycle(deps, 'd', 'a')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('既存データに循環があっても無限ループしない', () => {
    expect(findDependencyCycle([dep('a', 'b'), dep('b', 'a')], 'c', 'a')).toBeNull();
  });
});

describe('isAncestorOf', () => {
  const parentOf = new Map<string, string | null>([
    ['root', null],
    ['mid', 'root'],
    ['leaf', 'mid'],
    ['loop1', 'loop2'],
    ['loop2', 'loop1'],
  ]);
  it('何階層上でも先祖と判定する', () => {
    expect(isAncestorOf(parentOf, 'root', 'leaf')).toBe(true);
    expect(isAncestorOf(parentOf, 'leaf', 'root')).toBe(false);
    expect(isAncestorOf(parentOf, 'leaf', 'leaf')).toBe(false);
  });
  it('親子が循環した壊れたデータでも止まる', () => {
    expect(isAncestorOf(parentOf, 'root', 'loop1')).toBe(false);
  });
});

describe('nextSiblingOrder', () => {
  it('同じ親の末尾を返す（兄弟がいなければ 0）', () => {
    const tasks = [
      { parentId: null, order: 0 },
      { parentId: null, order: 4 },
      { parentId: 'p', order: 9 },
    ];
    expect(nextSiblingOrder(tasks, null)).toBe(5);
    expect(nextSiblingOrder(tasks, 'p')).toBe(10);
    expect(nextSiblingOrder(tasks, 'x')).toBe(0);
  });
});
